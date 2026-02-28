import { internalMutation, mutation, query } from "./_generated/server";
import { v } from "convex/values";

// ── Create AI notification for a new deal ──
export const createForNewDeal = internalMutation({
  args: {
    dealId: v.id("deals"),
    externalDealId: v.string(),
    deal: v.any(),
  },
  handler: async (ctx, args) => {
    const d = args.deal;
    const buyerName = [d.buyer_first_name, d.buyer_last_name]
      .filter(Boolean)
      .join(" ") || "Unknown";
    const vehicle = [d.vehicle_year, d.vehicle_make, d.vehicle_model]
      .filter(Boolean)
      .join(" ") || "Unknown vehicle";
    const source = d.lead_source || "Unknown source";

    // Determine priority based on deal characteristics
    let priority = "medium";
    if (d.customer_in_showroom) priority = "urgent";
    else if (d.deal_type === "showroom") priority = "high";
    else if (d.lead_source?.toLowerCase().includes("digital deal")) priority = "high";

    await ctx.db.insert("aiActions", {
      dealId: args.dealId,
      externalDealId: args.externalDealId,
      actionType: "new_lead",
      priority,
      title: `🆕 New ${d.deal_type || "internet"} lead: ${buyerName}`,
      summary: `${buyerName} is interested in a ${vehicle} via ${source}. ${
        d.buyer_primary_phone ? `Phone: ${d.buyer_primary_phone}` : ""
      } ${d.buyer_email ? `Email: ${d.buyer_email}` : ""}`.trim(),
      suggestedAction: d.customer_in_showroom
        ? "Customer is in showroom — engage immediately!"
        : `Reach out to ${buyerName} within 5 minutes for best conversion.`,
      status: "pending",
      metadata: {
        buyerPhone: d.buyer_primary_phone,
        buyerEmail: d.buyer_email,
        vehicleVin: d.vehicle_vin,
        dealType: d.deal_type,
        dealership: d.dealership,
      },
    });
  },
});

// ── Create AI notification for an updated deal ──
export const createForUpdatedDeal = internalMutation({
  args: {
    dealId: v.id("deals"),
    externalDealId: v.string(),
    deal: v.any(),
  },
  handler: async (ctx, args) => {
    const d = args.deal;
    const buyerName = [d.buyer_first_name, d.buyer_last_name]
      .filter(Boolean)
      .join(" ") || "Unknown";

    await ctx.db.insert("aiActions", {
      dealId: args.dealId,
      externalDealId: args.externalDealId,
      actionType: "status_change",
      priority: d.status === "sold" ? "high" : "medium",
      title: `🔄 Deal updated: ${buyerName} → ${d.status}`,
      summary: `${buyerName}'s deal status changed to "${d.status}".`,
      suggestedAction:
        d.status === "pending"
          ? "Follow up to confirm deal details and schedule delivery."
          : d.status === "sold"
            ? "Congratulations! Update records and schedule delivery."
            : "Review the deal and determine next steps.",
      status: "pending",
      metadata: { newStatus: d.status, dealType: d.deal_type },
    });
  },
});

// ── List pending AI actions ──
export const listPending = query({
  args: {},
  handler: async (ctx) => {
    return await ctx.db
      .query("aiActions")
      .withIndex("by_status", (q) => q.eq("status", "pending"))
      .order("desc")
      .take(50);
  },
});

// ── List all AI actions ──
export const list = query({
  args: { limit: v.optional(v.number()) },
  handler: async (ctx, args) => {
    return await ctx.db
      .query("aiActions")
      .order("desc")
      .take(args.limit ?? 30);
  },
});

// ── Dismiss / approve an action ──
export const updateStatus = mutation({
  args: {
    id: v.id("aiActions"),
    status: v.string(),
  },
  handler: async (ctx, args) => {
    await ctx.db.patch(args.id, {
      status: args.status,
      executedAt: args.status === "executed" ? Date.now() : undefined,
    });
  },
});
