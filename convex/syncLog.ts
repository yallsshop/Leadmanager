import { internalMutation, query } from "./_generated/server";
import { v } from "convex/values";

// ── Create sync log entry ──
export const create = internalMutation({
  args: {
    startedAt: v.number(),
    status: v.string(),
  },
  handler: async (ctx, args) => {
    return await ctx.db.insert("syncLog", {
      startedAt: args.startedAt,
      status: args.status,
    });
  },
});

// ── Complete sync log ──
export const complete = internalMutation({
  args: {
    startedAt: v.number(),
    status: v.string(),
    dealsFound: v.optional(v.number()),
    dealsAdded: v.optional(v.number()),
    dealsUpdated: v.optional(v.number()),
    errorMessage: v.optional(v.string()),
  },
  handler: async (ctx, args) => {
    // Find the running sync log
    const running = await ctx.db
      .query("syncLog")
      .withIndex("by_status", (q) => q.eq("status", "running"))
      .first();

    if (running) {
      await ctx.db.patch(running._id, {
        completedAt: Date.now(),
        status: args.status,
        dealsFound: args.dealsFound,
        dealsAdded: args.dealsAdded,
        dealsUpdated: args.dealsUpdated,
        errorMessage: args.errorMessage,
      });
    }
  },
});

// ── Get recent sync history ──
export const recent = query({
  args: {},
  handler: async (ctx) => {
    return await ctx.db
      .query("syncLog")
      .order("desc")
      .take(10);
  },
});
