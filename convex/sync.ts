import { action, internalAction } from "./_generated/server";
import { internal } from "./_generated/api";

const BASE44_API = "https://base44.app/api/apps/6900d8f18678d0668840afe5/entities/Deal?sort=-created_date&limit=10000";
const APP_ID = "6900d8f18678d0668840afe5";

// ── Poll Base44 for deals and sync to Convex ──
export const pollDeals = internalAction({
  args: {},
  handler: async (ctx) => {
    const startedAt = Date.now();

    // Log sync start
    await ctx.runMutation(internal.syncLog.create, {
      startedAt,
      status: "running",
    });

    try {
      const apiToken = process.env.BASE44_API_TOKEN;
      if (!apiToken) {
        throw new Error("BASE44_API_TOKEN is not set in Convex environment variables.");
      }

      // Fetch from Base44 with auth
      const response = await fetch(BASE44_API, {
        headers: {
          "accept": "application/json",
          "authorization": `Bearer ${apiToken}`,
          "x-app-id": APP_ID,
        },
      });
      if (!response.ok) {
        throw new Error(`Base44 API returned ${response.status}`);
      }

      const deals = await response.json();
      let added = 0;
      let updated = 0;

      // Upsert each deal
      for (const deal of deals) {
        const result = await ctx.runMutation(internal.deals.upsert, {
          externalId: deal.id,
          data: deal,
        });

        if (result.action === "inserted") {
          added++;
          // Create AI notification for new deals
          await ctx.runMutation(internal.aiActions.createForNewDeal, {
            dealId: result.id,
            externalDealId: deal.id,
            deal,
          });
        } else if (result.action === "updated" && result.changed) {
          updated++;
          // Create AI notification for changed deals  
          await ctx.runMutation(internal.aiActions.createForUpdatedDeal, {
            dealId: result.id,
            externalDealId: deal.id,
            deal,
          });
        }
      }

      // Log sync completion
      await ctx.runMutation(internal.syncLog.complete, {
        startedAt,
        status: "success",
        dealsFound: deals.length,
        dealsAdded: added,
        dealsUpdated: updated,
      });

      console.log(`✅ Sync complete: ${deals.length} found, ${added} added, ${updated} updated`);
    } catch (error: any) {
      await ctx.runMutation(internal.syncLog.complete, {
        startedAt,
        status: "error",
        errorMessage: error.message,
      });
      console.error("❌ Sync failed:", error.message);
    }
  },
});

// ── Manual trigger for testing ──
export const triggerSync = action({
  args: {},
  handler: async (ctx) => {
    await ctx.runAction(internal.sync.pollDeals);
    return { success: true };
  },
});
