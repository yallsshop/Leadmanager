import { action, internalAction } from "./_generated/server";
import { internal } from "./_generated/api";

const BASE44_API = "https://base44.app/api/apps/6900d8f18678d0668840afe5/entities/Deal?sort=-created_date&limit=10000";

// Detect system/automated comments (eLead Parser, service accounts, etc.)
function isSystemComment(comment: any): boolean {
  const email: string = comment.created_by || "";
  const name: string = comment.created_by_name || "";
  return (
    email.includes("no-reply.base44.com") ||
    email.startsWith("service+") ||
    name === "eLead Parser" ||
    name === "System"
  );
}

// Parse ISO date string → ms timestamp (returns undefined if invalid)
function parseIso(iso: string | null | undefined): number | undefined {
  if (!iso) return undefined;
  const ms = new Date(iso).getTime();
  return isNaN(ms) ? undefined : ms;
}

// Compute activity metrics from a deal's comments array
function computeMetrics(deal: any) {
  const createdAtIso: string = deal.created_date || "";
  const dealCreatedAt = parseIso(createdAtIso);
  const comments: any[] = Array.isArray(deal.comments) ? deal.comments : [];

  let lastActivityAt: number | undefined;
  let firstRepResponseAt: number | undefined;
  let repCommentCount = 0;

  // Sort comments chronologically
  const sorted = [...comments].sort((a, b) => {
    return (parseIso(a.created_date) ?? 0) - (parseIso(b.created_date) ?? 0);
  });

  for (const c of sorted) {
    const ts = parseIso(c.created_date);
    if (!ts) continue;

    // Track most recent comment
    if (!lastActivityAt || ts > lastActivityAt) {
      lastActivityAt = ts;
    }

    // Track first real rep response
    if (!isSystemComment(c)) {
      repCommentCount++;
      if (!firstRepResponseAt) {
        firstRepResponseAt = ts;
      }
    }
  }

  let speedToLeadMinutes: number | undefined;
  if (dealCreatedAt && firstRepResponseAt) {
    speedToLeadMinutes = Math.round(((firstRepResponseAt - dealCreatedAt) / 60000) * 10) / 10;
    // Clamp negative values (clock skew) to 0
    if (speedToLeadMinutes < 0) speedToLeadMinutes = 0;
  }

  return {
    dealCreatedAt,
    dealCreatedAtIso: createdAtIso || undefined,
    lastActivityAt,
    firstRepResponseAt,
    speedToLeadMinutes,
    totalComments: comments.length,
    repCommentCount,
  };
}

// Build communication records for bulk insert
function buildCommunications(dealId: any, externalDealId: string, deal: any) {
  const comments: any[] = Array.isArray(deal.comments) ? deal.comments : [];
  return comments.map((c) => ({
    dealId,
    externalDealId,
    text: c.text || "",
    commentAt: parseIso(c.created_date) ?? 0,
    commentAtIso: c.created_date || "",
    authorName: c.created_by_name || "Unknown",
    authorEmail: c.created_by || "",
    isSystem: isSystemComment(c),
    editHistory: c.edit_history ?? undefined,
  }));
}

// ── Poll Base44 for deals and sync to Convex ──
export const pollDeals = internalAction({
  args: {},
  handler: async (ctx) => {
    const startedAt = Date.now();

    await ctx.runMutation(internal.syncLog.create, {
      startedAt,
      status: "running",
    });

    try {
      const response = await fetch(BASE44_API, {
        headers: { accept: "application/json" },
      });
      if (!response.ok) {
        throw new Error(`Base44 API returned ${response.status}`);
      }

      const deals: any[] = await response.json();
      let added = 0;
      let updated = 0;

      for (const deal of deals) {
        const externalId: string = deal.id;
        const metrics = computeMetrics(deal);

        const result = await ctx.runMutation(internal.deals.upsert, {
          externalId,
          data: deal,
          metrics,
        });

        if (result.action === "inserted") {
          added++;

          // Sync communications for new deals
          const comms = buildCommunications(result.id, externalId, deal);
          if (comms.length > 0) {
            await ctx.runMutation(internal.communications.bulkInsert, { records: comms });
          }

          await ctx.runMutation(internal.aiActions.createForNewDeal, {
            dealId: result.id,
            externalDealId: externalId,
            deal,
          });
        } else if (result.action === "updated" && result.changed) {
          updated++;

          // Re-sync communications when deal changed
          await ctx.runMutation(internal.communications.deleteByDeal, { externalDealId: externalId });
          const comms = buildCommunications(result.id, externalId, deal);
          if (comms.length > 0) {
            await ctx.runMutation(internal.communications.bulkInsert, { records: comms });
          }

          await ctx.runMutation(internal.aiActions.createForUpdatedDeal, {
            dealId: result.id,
            externalDealId: externalId,
            deal,
          });
        }
      }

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
