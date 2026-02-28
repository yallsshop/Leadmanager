import { query, mutation, internalMutation, internalQuery } from "./_generated/server";
import { v } from "convex/values";

// ── List deals with optional filters ──
export const list = query({
  args: {
    status: v.optional(v.string()),
    dealership: v.optional(v.string()),
    limit: v.optional(v.number()),
  },
  handler: async (ctx, args) => {
    let q: any = ctx.db.query("deals");

    if (args.status) {
      q = q.withIndex("by_status", (q: any) => q.eq("status", args.status!));
    }

    return await q.order("desc").take(args.limit ?? 50);
  },
});

// ── Get single deal by ID ──
export const get = query({
  args: { id: v.id("deals") },
  handler: async (ctx, args) => {
    return await ctx.db.get(args.id);
  },
});

// ── Get deal by external ID ──
export const getByExternalId = query({
  args: { externalId: v.string() },
  handler: async (ctx, args) => {
    return await ctx.db
      .query("deals")
      .withIndex("by_externalId", (q) => q.eq("externalId", args.externalId))
      .unique();
  },
});

// ── Dashboard stats ──
export const stats = query({
  args: {},
  handler: async (ctx) => {
    const allDeals = await ctx.db.query("deals").collect();

    const statusCounts: Record<string, number> = {};
    const sourceCounts: Record<string, number> = {};
    const dealershipCounts: Record<string, number> = {};
    let todayCount = 0;
    const todayStart = new Date();
    todayStart.setHours(0, 0, 0, 0);

    for (const deal of allDeals) {
      // Status distribution
      const s = deal.status || "unknown";
      statusCounts[s] = (statusCounts[s] || 0) + 1;

      // Source distribution
      const src = deal.leadSource || "unknown";
      sourceCounts[src] = (sourceCounts[src] || 0) + 1;

      // Dealership distribution
      const d = deal.dealership || "unknown";
      dealershipCounts[d] = (dealershipCounts[d] || 0) + 1;

      // Today's deals
      if (deal._creationTime >= todayStart.getTime()) {
        todayCount++;
      }
    }

    return {
      total: allDeals.length,
      today: todayCount,
      statusCounts,
      sourceCounts,
      dealershipCounts,
    };
  },
});

// ── Search deals by buyer name ──
export const search = query({
  args: { searchTerm: v.string() },
  handler: async (ctx, args) => {
    return await ctx.db
      .query("deals")
      .withSearchIndex("search_buyer", (q) =>
        q.search("buyerLastName", args.searchTerm)
      )
      .take(20);
  },
});

// ── Upsert a deal (used by sync) ──
export const upsert = internalMutation({
  args: {
    externalId: v.string(),
    data: v.any(),
    metrics: v.optional(v.object({
      dealCreatedAt: v.optional(v.number()),
      dealCreatedAtIso: v.optional(v.string()),
      lastActivityAt: v.optional(v.number()),
      firstRepResponseAt: v.optional(v.number()),
      speedToLeadMinutes: v.optional(v.number()),
      totalComments: v.number(),
      repCommentCount: v.number(),
    })),
  },
  handler: async (ctx, args) => {
    const existing = await ctx.db
      .query("deals")
      .withIndex("by_externalId", (q) => q.eq("externalId", args.externalId))
      .unique();

    const m = args.metrics;
    const dealData = {
      externalId: args.externalId,
      dealId: args.data.deal_id ?? undefined,
      status: args.data.status || "unknown",
      dealType: args.data.deal_type || undefined,
      dealership: args.data.dealership || undefined,
      leadSource: args.data.lead_source || undefined,
      assignmentMethod: args.data.assignment_method || undefined,
      isAutoAssigned: args.data.is_auto_assigned ?? undefined,
      buyerFirstName: args.data.buyer_first_name || undefined,
      buyerLastName: args.data.buyer_last_name || undefined,
      buyerMiddleName: args.data.buyer_middle_name || undefined,
      buyerEmail: args.data.buyer_email || undefined,
      buyerMobile: args.data.buyer_mobile || undefined,
      buyerPrimaryPhone: args.data.buyer_primary_phone || undefined,
      buyerAddress: args.data.buyer_address || undefined,
      buyerCity: args.data.buyer_city || undefined,
      buyerState: args.data.buyer_state || undefined,
      buyerZip: args.data.buyer_zip || undefined,
      vehicleVin: args.data.vehicle_vin || undefined,
      vehicleMake: args.data.vehicle_make || undefined,
      vehicleModel: args.data.vehicle_model || undefined,
      vehicleYear: args.data.vehicle_year || undefined,
      vehicleTrim: args.data.vehicle_trim || undefined,
      vehicleStockNumber: args.data.vehicle_stock_number || undefined,
      vehicleCondition: args.data.vehicle_condition || undefined,
      salesPerson1Name: args.data.sales_person_1_name || undefined,
      salesPerson1FirstName: args.data.sales_person_1_first_name || undefined,
      salesPerson1LastName: args.data.sales_person_1_last_name || undefined,
      salesPerson1Email: args.data.sales_person_1_email || undefined,
      hasTradeIn: args.data.has_trade_in ?? undefined,
      tradeMake: args.data.trade_make || undefined,
      tradeModel: args.data.trade_model || undefined,
      tradeYear: args.data.trade_year || undefined,
      customerInShowroom: args.data.customer_in_showroom ?? undefined,
      steps: args.data.steps || undefined,
      communications: args.data.communications || undefined,
      aiScore: args.data.ai_score ?? undefined,
      aiRiskLevel: args.data.ai_risk_level || undefined,
      aiRecommendations: args.data.ai_recommendations || undefined,
      aiScoredDate: args.data.ai_scored_date || undefined,
      // Authoritative timestamps from API
      dealCreatedAt: m?.dealCreatedAt ?? undefined,
      dealCreatedAtIso: m?.dealCreatedAtIso ?? undefined,
      originalCreatedDate: args.data.original_created_date || undefined,
      externalUpdatedDate: args.data.updated_date || undefined,
      createdBy: args.data.created_by || undefined,
      // Activity metrics computed from comments
      lastActivityAt: m?.lastActivityAt ?? undefined,
      firstRepResponseAt: m?.firstRepResponseAt ?? undefined,
      speedToLeadMinutes: m?.speedToLeadMinutes ?? undefined,
      totalComments: m?.totalComments ?? 0,
      repCommentCount: m?.repCommentCount ?? 0,
      rawData: args.data,
    };

    if (existing) {
      const hasChanged =
        existing.externalUpdatedDate !== dealData.externalUpdatedDate ||
        existing.status !== dealData.status ||
        existing.totalComments !== dealData.totalComments;

      if (hasChanged) {
        await ctx.db.patch(existing._id, dealData);
        return { action: "updated" as const, id: existing._id, changed: true };
      }
      return { action: "unchanged" as const, id: existing._id, changed: false };
    } else {
      const id = await ctx.db.insert("deals", dealData);
      return { action: "inserted" as const, id, changed: true };
    }
  },
});

// ── List all deals (for metric recalculation) ──
export const listAll = internalQuery({
  args: {},
  handler: async (ctx) => {
    return await ctx.db.query("deals").collect();
  },
});

// ── Patch activity metrics only (for recalc action) ──
export const updateMetrics = internalMutation({
  args: {
    id: v.id("deals"),
    dealCreatedAt: v.optional(v.number()),
    dealCreatedAtIso: v.optional(v.string()),
    lastActivityAt: v.optional(v.number()),
    firstRepResponseAt: v.optional(v.number()),
    speedToLeadMinutes: v.optional(v.number()),
    totalComments: v.number(),
    repCommentCount: v.number(),
  },
  handler: async (ctx, args) => {
    const { id, ...fields } = args;
    await ctx.db.patch(id, fields);
  },
});

// ── Update deal status ──
export const updateStatus = mutation({
  args: { id: v.id("deals"), status: v.string() },
  handler: async (ctx, args) => {
    await ctx.db.patch(args.id, { status: args.status });
  },
});

// ── Dashboard stats: deal type breakdown + rep leaderboard ──
export const dashboardStats = query({
  args: {},
  handler: async (ctx) => {
    const allDeals = await ctx.db.query("deals").collect();

    // Deal type breakdown
    const typeMap: Record<string, { total: number; sold: number }> = {};
    for (const d of allDeals) {
      const t = d.dealType || "unknown";
      if (!typeMap[t]) typeMap[t] = { total: 0, sold: 0 };
      typeMap[t].total++;
      if (d.status === "sold") typeMap[t].sold++;
    }

    // Rep leaderboard — internet leads only
    const repMap: Record<string, {
      name: string;
      email: string;
      total: number;
      sold: number;
      speedSum: number;
      speedCount: number;
    }> = {};

    for (const d of allDeals) {
      if (d.dealType !== "internet") continue;
      const email = d.salesPerson1Email || "unassigned";
      const name = [d.salesPerson1FirstName, d.salesPerson1LastName].filter(Boolean).join(" ") || email;
      if (!repMap[email]) repMap[email] = { name, email, total: 0, sold: 0, speedSum: 0, speedCount: 0 };
      repMap[email].total++;
      if (d.status === "sold") repMap[email].sold++;
      if (d.speedToLeadMinutes != null) {
        repMap[email].speedSum += d.speedToLeadMinutes;
        repMap[email].speedCount++;
      }
    }

    const repLeaderboard = Object.values(repMap)
      .map((r) => ({
        name: r.name,
        email: r.email,
        total: r.total,
        sold: r.sold,
        conversionRate: r.total > 0 ? Math.round((r.sold / r.total) * 100) : 0,
        avgSpeedToLead: r.speedCount > 0 ? Math.round(r.speedSum / r.speedCount) : null,
      }))
      .sort((a, b) => b.total - a.total)
      .slice(0, 10);

    return { typeBreakdown: typeMap, repLeaderboard };
  },
});
