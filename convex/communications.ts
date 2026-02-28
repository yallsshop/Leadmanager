import { internalMutation, query } from "./_generated/server";
import { v } from "convex/values";

// ── List communications for a deal ──
export const listByDeal = query({
  args: { dealId: v.id("deals") },
  handler: async (ctx, args) => {
    return await ctx.db
      .query("communications")
      .withIndex("by_deal", (q) => q.eq("dealId", args.dealId))
      .order("asc")
      .collect();
  },
});

// ── List recent communications across all deals ──
export const listRecent = query({
  args: { limit: v.optional(v.number()) },
  handler: async (ctx, args) => {
    return await ctx.db
      .query("communications")
      .withIndex("by_date")
      .order("desc")
      .take(args.limit ?? 50);
  },
});

// ── Delete all communications for a deal (used before re-sync) ──
export const deleteByDeal = internalMutation({
  args: { externalDealId: v.string() },
  handler: async (ctx, args) => {
    const existing = await ctx.db
      .query("communications")
      .withIndex("by_externalDeal", (q) => q.eq("externalDealId", args.externalDealId))
      .collect();
    for (const record of existing) {
      await ctx.db.delete(record._id);
    }
  },
});

// ── Bulk insert communications for a deal ──
export const bulkInsert = internalMutation({
  args: {
    records: v.array(v.object({
      dealId: v.id("deals"),
      externalDealId: v.string(),
      text: v.string(),
      commentAt: v.number(),
      commentAtIso: v.string(),
      authorName: v.string(),
      authorEmail: v.string(),
      isSystem: v.boolean(),
      editHistory: v.optional(v.any()),
    })),
  },
  handler: async (ctx, args) => {
    for (const record of args.records) {
      await ctx.db.insert("communications", record);
    }
  },
});
