import { action, internalAction } from "./_generated/server";
import { internal } from "./_generated/api";

const BASE44_API = "https://base44.app/api/apps/6900d8f18678d0668840afe5/entities/Deal?sort=-created_date&limit=10000";

// Emails that are system/automated/non-rep — excluded from speed-to-lead
const SYSTEM_EMAILS = new Set([
  "system@caroogocrm.com",    // Import System, Duplicate Prevention
  "system@adf-import",        // ADF Import
  "brianh@elysianonline.com", // External eLead system account
  "dmartin@collinsautogroup.com", // IT — not a sales rep
]);

// Detect system/automated comments (eLead Parser, service accounts, etc.)
// Exported so recalcAllMetrics can use the same logic
export function isSystemComment(comment: any): boolean {
  const emailRaw: string = comment.created_by || "";
  const email = emailRaw.toLowerCase();
  const name = (comment.created_by_name || "").toLowerCase();
  const text: string = comment.text || "";

  return (
    // Email-based checks (case-insensitive)
    email.includes("no-reply.base44.com") ||
    email.startsWith("service+") ||
    email.startsWith("system@") ||
    SYSTEM_EMAILS.has(emailRaw) ||

    // Name-based exact match (case-insensitive)
    name === "elead parser" ||
    name === "import system" ||
    name === "duplicate prevention" ||
    name === "adf import" ||
    name === "system" ||

    // Name partial match — catches variations like "Duplicate Prevention System"
    name.includes("duplicate prevention") ||
    name.includes("elead") ||

    // Text-based fallback — catches system bots regardless of author field values
    text.startsWith("⚠️ DUPLICATE") ||
    text.includes("DUPLICATE LEAD BLOCKED") ||
    text === "Created by eLead Parser application" ||
    text.startsWith("Created by eLead Parser") ||
    text.startsWith("Created by ADF")
  );
}

// ── Timezone helpers ──
// Base44 API inconsistency:
//   deal.created_date / updated_date  → UTC (no Z suffix)
//   comment.created_date              → local Eastern time (no offset suffix)

/** Parse a deal-level date (UTC, no Z) → ms */
function parseDealDate(iso: string | null | undefined): number | undefined {
  if (!iso) return undefined;
  // Force UTC interpretation by appending Z
  const ms = new Date(iso.replace(" ", "T") + "Z").getTime();
  return isNaN(ms) ? undefined : ms;
}

/** Determine if an Eastern date is in DST (EDT = UTC-4) or standard (EST = UTC-5) */
function easternOffset(utcMs: number): string {
  const d = new Date(utcMs);
  const year = d.getUTCFullYear();
  // DST start: second Sunday in March at 2 AM local
  const marchFirst = new Date(Date.UTC(year, 2, 1));
  const dstStart = new Date(Date.UTC(year, 2, 8 + ((7 - marchFirst.getUTCDay()) % 7), 7)); // 2 AM EST = 7 AM UTC
  // DST end: first Sunday in November at 2 AM local
  const novFirst = new Date(Date.UTC(year, 10, 1));
  const dstEnd = new Date(Date.UTC(year, 10, 1 + ((7 - novFirst.getUTCDay()) % 7), 6)); // 2 AM EDT = 6 AM UTC
  return d >= dstStart && d < dstEnd ? "-04:00" : "-05:00";
}

/** Parse a comment-level date (local Eastern, no offset) → ms */
function parseCommentDate(iso: string | null | undefined): number | undefined {
  if (!iso) return undefined;
  const clean = iso.replace(" ", "T");
  // First pass: treat as UTC to approximate the date for DST lookup
  const approxUtcMs = new Date(clean + "Z").getTime();
  if (isNaN(approxUtcMs)) return undefined;
  // Second pass: re-parse with correct Eastern offset
  const offset = easternOffset(approxUtcMs);
  const ms = new Date(clean + offset).getTime();
  return isNaN(ms) ? undefined : ms;
}

// Compute activity metrics from a deal's comments array
function computeMetrics(deal: any) {
  const createdAtIso: string = deal.created_date || "";
  // Deal date is UTC (no Z), comment dates are local Eastern — parse accordingly
  const dealCreatedAt = parseDealDate(createdAtIso);
  const comments: any[] = Array.isArray(deal.comments) ? deal.comments : [];

  let lastActivityAt: number | undefined;
  let firstRepResponseAt: number | undefined;
  let repCommentCount = 0;

  // Sort comments chronologically using Eastern-aware parsing
  const sorted = [...comments].sort((a, b) => {
    return (parseCommentDate(a.created_date) ?? 0) - (parseCommentDate(b.created_date) ?? 0);
  });

  for (const c of sorted) {
    const ts = parseCommentDate(c.created_date);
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
    if (speedToLeadMinutes < 0) speedToLeadMinutes = 0; // clamp clock skew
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
    commentAt: parseCommentDate(c.created_date) ?? 0, // Eastern → UTC ms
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

// ── Recalculate speed-to-lead + rep metrics for ALL deals from stored rawData ──
// Run from Convex dashboard: Functions > sync > recalcAllMetrics > Run
// Use this after fixing isSystemComment to repair historical incorrect values.
export const recalcAllMetrics = action({
  args: {},
  handler: async (ctx) => {
    const allDeals: any[] = await ctx.runQuery(internal.deals.listAll, {});
    let updated = 0;
    for (const deal of allDeals) {
      if (!deal.rawData) continue;
      const metrics = computeMetrics(deal.rawData);
      await ctx.runMutation(internal.deals.updateMetrics, {
        id: deal._id,
        dealCreatedAt: metrics.dealCreatedAt,
        dealCreatedAtIso: metrics.dealCreatedAtIso,
        lastActivityAt: metrics.lastActivityAt,
        firstRepResponseAt: metrics.firstRepResponseAt,
        speedToLeadMinutes: metrics.speedToLeadMinutes,
        totalComments: metrics.totalComments,
        repCommentCount: metrics.repCommentCount,
      });
      updated++;
    }
    console.log(`Recalculated metrics for ${updated} deals`);
    return { updated };
  },
});
