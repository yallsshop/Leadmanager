import { defineSchema, defineTable } from "convex/server";
import { v } from "convex/values";

export default defineSchema({
  // ── Deals from Base44 ──
  deals: defineTable({
    externalId: v.string(), // Base44 `id` field
    dealId: v.optional(v.number()),
    status: v.string(),
    dealType: v.optional(v.string()),
    dealership: v.optional(v.string()),
    leadSource: v.optional(v.string()),
    assignmentMethod: v.optional(v.string()),
    isAutoAssigned: v.optional(v.boolean()),

    // Buyer info
    buyerFirstName: v.optional(v.string()),
    buyerLastName: v.optional(v.string()),
    buyerMiddleName: v.optional(v.string()),
    buyerEmail: v.optional(v.string()),
    buyerMobile: v.optional(v.string()),
    buyerPrimaryPhone: v.optional(v.string()),
    buyerAddress: v.optional(v.string()),
    buyerCity: v.optional(v.string()),
    buyerState: v.optional(v.string()),
    buyerZip: v.optional(v.string()),

    // Vehicle info
    vehicleVin: v.optional(v.string()),
    vehicleMake: v.optional(v.string()),
    vehicleModel: v.optional(v.string()),
    vehicleYear: v.optional(v.string()),
    vehicleTrim: v.optional(v.string()),
    vehicleStockNumber: v.optional(v.string()),
    vehicleCondition: v.optional(v.string()),

    // Sales team
    salesPerson1Name: v.optional(v.string()),
    salesPerson1FirstName: v.optional(v.string()),
    salesPerson1LastName: v.optional(v.string()),
    salesPerson1Email: v.optional(v.string()),

    // Trade-in
    hasTradeIn: v.optional(v.boolean()),
    tradeMake: v.optional(v.string()),
    tradeModel: v.optional(v.string()),
    tradeYear: v.optional(v.string()),

    // Deal progress
    customerInShowroom: v.optional(v.boolean()),
    steps: v.optional(v.any()),
    comments: v.optional(v.any()),      // raw from API (kept for legacy docs)
    communications: v.optional(v.any()),

    // AI fields
    aiScore: v.optional(v.number()),
    aiRiskLevel: v.optional(v.string()),
    aiRecommendations: v.optional(v.any()),
    aiScoredDate: v.optional(v.string()),
    aiTemperature: v.optional(v.string()),       // "hot" | "warm" | "cold"
    aiDealRank: v.optional(v.number()),          // 1-10 score
    aiHasCarSelected: v.optional(v.boolean()),
    aiHasTradeSubmitted: v.optional(v.boolean()),
    aiHasAppointment: v.optional(v.boolean()),
    aiTemperatureReason: v.optional(v.string()),
    aiScoredAt: v.optional(v.number()),          // ms timestamp

    // Timestamps from API (authoritative)
    dealCreatedAt: v.optional(v.number()),       // ms — from API `created_date`
    dealCreatedAtIso: v.optional(v.string()),    // ISO string for display
    originalCreatedDate: v.optional(v.string()), // API `original_created_date` (local format)
    externalCreatedDate: v.optional(v.string()), // legacy field kept for existing docs
    externalUpdatedDate: v.optional(v.string()),
    createdBy: v.optional(v.string()),

    // Activity metrics (computed from comments)
    lastActivityAt: v.optional(v.number()),        // ms — most recent comment timestamp
    firstRepResponseAt: v.optional(v.number()),    // ms — first human rep comment timestamp
    speedToLeadMinutes: v.optional(v.number()),    // minutes from creation to first rep response
    totalComments: v.optional(v.number()),
    repCommentCount: v.optional(v.number()),

    // Raw JSON backup
    rawData: v.optional(v.any()),
  })
    .index("by_externalId", ["externalId"])
    .index("by_status", ["status"])
    .index("by_dealership", ["dealership"])
    .index("by_salesPerson", ["salesPerson1Email"])
    .index("by_lastActivity", ["lastActivityAt"])
    .index("by_speedToLead", ["speedToLeadMinutes"])
    .searchIndex("search_buyer", {
      searchField: "buyerLastName",
      filterFields: ["status", "dealership"],
    }),

  // ── Communications (individual comments per deal) ──
  communications: defineTable({
    dealId: v.id("deals"),
    externalDealId: v.string(),
    text: v.string(),
    commentAt: v.number(),        // ms timestamp
    commentAtIso: v.string(),     // original ISO string from API
    authorName: v.string(),
    authorEmail: v.string(),
    isSystem: v.boolean(),        // true = eLead Parser / automated
    editHistory: v.optional(v.any()),
  })
    .index("by_deal", ["dealId"])
    .index("by_externalDeal", ["externalDealId"])
    .index("by_date", ["commentAt"]),

  // ── Sync log ──
  syncLog: defineTable({
    startedAt: v.number(),
    completedAt: v.optional(v.number()),
    status: v.string(), // "running" | "success" | "error"
    dealsFound: v.optional(v.number()),
    dealsAdded: v.optional(v.number()),
    dealsUpdated: v.optional(v.number()),
    errorMessage: v.optional(v.string()),
  }).index("by_status", ["status"]),

  // ── AI notifications / actions ──
  aiActions: defineTable({
    dealId: v.id("deals"),
    externalDealId: v.string(),
    actionType: v.string(), // "new_lead" | "status_change" | "follow_up" | "hot_lead"
    priority: v.string(),   // "urgent" | "high" | "medium" | "low"
    title: v.string(),
    summary: v.string(),
    suggestedAction: v.optional(v.string()),
    status: v.string(), // "pending" | "approved" | "executed" | "dismissed"
    executedAt: v.optional(v.number()),
    metadata: v.optional(v.any()),
  })
    .index("by_status", ["status"])
    .index("by_dealId", ["dealId"])
    .index("by_priority", ["priority"]),

  // ── AI-generated tasks for reps ──
  tasks: defineTable({
    dealId: v.id("deals"),
    repEmail: v.string(),
    // Quick-display snapshot (no extra query needed in list)
    buyerName: v.string(),
    vehicleSummary: v.string(),
    dealStatus: v.string(),
    dealership: v.optional(v.string()),
    // Task content
    title: v.string(),
    description: v.string(),
    reasoning: v.optional(v.string()),
    taskType: v.string(),    // call|email|sms|linkedin|voicemail|follow_up|recycle
    priority: v.string(),    // urgent|high|medium|low
    priorityScore: v.number(), // 1-100
    dueText: v.optional(v.string()),
    suggestedSteps: v.optional(v.array(v.string())),
    // AI draft
    aiDraft: v.optional(v.string()),
    aiDraftType: v.optional(v.string()), // email|sms
    // Lifecycle
    status: v.string(),      // pending|done|dismissed
    completedAt: v.optional(v.number()),
  })
    .index("by_rep_status", ["repEmail", "status"])
    .index("by_deal", ["dealId"]),

  // ── Chat messages (AI assistant) ──
  chatMessages: defineTable({
    role: v.string(), // "user" | "assistant" | "system"
    content: v.string(),
    dealContext: v.optional(v.id("deals")),
    metadata: v.optional(v.any()),
  }),
});
