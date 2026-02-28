import { action, internalMutation, internalQuery, mutation, query } from "./_generated/server";
import { v } from "convex/values";
import { api, internal } from "./_generated/api";
import { GoogleGenAI } from "@google/genai";

// ─────────────────────────────────────────────────────────────
// DIAGNOSTIC — see what rep values exist in the deals table
// ─────────────────────────────────────────────────────────────

export const debugRepData = query({
  args: {},
  handler: async (ctx) => {
    const all = await ctx.db.query("deals").collect();
    const seen = new Map<string, number>();
    for (const d of all) {
      const key = JSON.stringify({
        email: d.salesPerson1Email ?? null,
        firstName: d.salesPerson1FirstName ?? null,
        lastName: d.salesPerson1LastName ?? null,
        name: d.salesPerson1Name ?? null,
      });
      seen.set(key, (seen.get(key) ?? 0) + 1);
    }
    return Array.from(seen.entries())
      .map(([k, count]) => ({ ...JSON.parse(k), count }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 20);
  },
});

// ─────────────────────────────────────────────────────────────
// QUERIES
// ─────────────────────────────────────────────────────────────

export const listForRep = query({
  args: { repEmail: v.string() },
  handler: async (ctx, { repEmail }) => {
    return ctx.db
      .query("tasks")
      .withIndex("by_rep_status", (q) => q.eq("repEmail", repEmail).eq("status", "pending"))
      .collect();
  },
});

export const listDoneForRep = query({
  args: { repEmail: v.string() },
  handler: async (ctx, { repEmail }) => {
    return ctx.db
      .query("tasks")
      .withIndex("by_rep_status", (q) => q.eq("repEmail", repEmail).eq("status", "done"))
      .collect();
  },
});

export const countPending = query({
  args: { repEmail: v.string() },
  handler: async (ctx, { repEmail }) => {
    const tasks = await ctx.db
      .query("tasks")
      .withIndex("by_rep_status", (q) => q.eq("repEmail", repEmail).eq("status", "pending"))
      .collect();
    return tasks.length;
  },
});

export const getById = query({
  args: { taskId: v.id("tasks") },
  handler: async (ctx, { taskId }) => ctx.db.get(taskId),
});

// ─────────────────────────────────────────────────────────────
// MUTATIONS (public — client can call)
// ─────────────────────────────────────────────────────────────

export const markDone = mutation({
  args: { taskId: v.id("tasks") },
  handler: async (ctx, { taskId }) => {
    await ctx.db.patch(taskId, { status: "done", completedAt: Date.now() });
  },
});

export const dismiss = mutation({
  args: { taskId: v.id("tasks") },
  handler: async (ctx, { taskId }) => {
    await ctx.db.patch(taskId, { status: "dismissed" });
  },
});

export const saveDraft = mutation({
  args: { taskId: v.id("tasks"), draft: v.string(), draftType: v.string() },
  handler: async (ctx, { taskId, draft, draftType }) => {
    await ctx.db.patch(taskId, { aiDraft: draft, aiDraftType: draftType });
  },
});

// ─────────────────────────────────────────────────────────────
// INTERNAL MUTATIONS (only callable from actions)
// ─────────────────────────────────────────────────────────────

export const clearPendingForRep = internalMutation({
  args: { repEmail: v.string() },
  handler: async (ctx, { repEmail }) => {
    const tasks = await ctx.db
      .query("tasks")
      .withIndex("by_rep_status", (q) => q.eq("repEmail", repEmail).eq("status", "pending"))
      .collect();
    for (const t of tasks) await ctx.db.delete(t._id);
  },
});

export const insertTask = internalMutation({
  args: {
    dealId: v.id("deals"),
    repEmail: v.string(),
    buyerName: v.string(),
    vehicleSummary: v.string(),
    dealStatus: v.string(),
    dealership: v.optional(v.string()),
    title: v.string(),
    description: v.string(),
    reasoning: v.optional(v.string()),
    taskType: v.string(),
    priority: v.string(),
    priorityScore: v.number(),
    dueText: v.optional(v.string()),
    suggestedSteps: v.optional(v.array(v.string())),
  },
  handler: async (ctx, args) => {
    await ctx.db.insert("tasks", { ...args, status: "pending" });
  },
});

// ─────────────────────────────────────────────────────────────
// INTERNAL QUERY
// ─────────────────────────────────────────────────────────────

export const getRepDeals = internalQuery({
  args: { repEmail: v.string() },
  handler: async (ctx, { repEmail }) => {
    // Try by email index first
    const byEmail = await ctx.db
      .query("deals")
      .withIndex("by_salesPerson", (q) => q.eq("salesPerson1Email", repEmail))
      .collect();

    // Also scan all deals for name-based matches (covers cases where email isn't set)
    const allDeals = await ctx.db.query("deals").collect();
    const byName = allDeals.filter((d) => {
      const fname = (d.salesPerson1FirstName ?? "").toLowerCase().trim();
      const lname = (d.salesPerson1LastName ?? "").toLowerCase().trim();
      const fullName = (d.salesPerson1Name ?? "").toLowerCase().trim();
      return (
        (fname === "tyler" && lname.includes("nicheols")) ||
        fname === "tnicheols" ||
        lname === "tnicheols" ||
        fullName.includes("tyler nicheols") ||
        fullName.includes("tnicheols")
      );
    });

    // Merge, deduplicate by _id, filter to active only
    const seen = new Set<string>();
    const merged = [];
    for (const d of [...byEmail, ...byName]) {
      if (!seen.has(d._id)) {
        seen.add(d._id);
        merged.push(d);
      }
    }

    return merged.filter((d) => {
      const s = (d.status ?? "").toLowerCase();
      return s !== "sold" && s !== "closed_won" && s !== "future";
    });
  },
});

// ─────────────────────────────────────────────────────────────
// ACTION: Generate Draft for a single task
// ─────────────────────────────────────────────────────────────

export const generateDraft = action({
  args: { taskId: v.id("tasks"), draftType: v.string() },
  handler: async (ctx, { taskId, draftType }) => {
    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) throw new Error("GEMINI_API_KEY not set");

    const task = await ctx.runQuery(api.tasks.getById, { taskId });
    if (!task) throw new Error("Task not found");

    const deal = await ctx.runQuery(api.deals.get, { id: task.dealId });
    if (!deal) throw new Error("Deal not found");

    const comments = ((deal.rawData as any)?.comments ?? []) as any[];
    const recentComments = comments
      .slice(-5)
      .map((c: any) => `[${c.created_by_name ?? "?"}]: ${(c.text ?? "").slice(0, 200)}`)
      .join("\n");

    const isSms = draftType === "sms";

    const prompt = `You are drafting a ${isSms ? "text message" : "professional email"} for Tyler Nicheols, a car salesperson at Collins Auto Group.

TASK: ${task.title}
${task.description}

DEAL INFO:
Customer: ${deal.buyerFirstName ?? ""} ${deal.buyerLastName ?? ""}
Phone: ${deal.buyerPrimaryPhone ?? deal.buyerMobile ?? "N/A"}
Email: ${deal.buyerEmail ?? "N/A"}
Vehicle of interest: ${deal.vehicleYear ?? ""} ${deal.vehicleMake ?? ""} ${deal.vehicleModel ?? ""}
Condition: ${deal.vehicleCondition ?? "?"}
Dealership: ${deal.dealership ?? "Collins Auto Group"}
Status: ${deal.status}
Days since lead created: ${deal.dealCreatedAt ? Math.round((Date.now() - deal.dealCreatedAt) / 86_400_000) : "?"}

Recent conversation history:
${recentComments || "No previous contact"}

Write a ${isSms ? "short, casual text (2-3 sentences max)" : "professional email with SUBJECT: line then body"} that Tyler can send directly. Reference the specific vehicle. Include a clear call to action. Sound human, not like a template. Output only the message text, nothing else.`;

    const ai = new GoogleGenAI({ apiKey });
    const response = await ai.models.generateContent({
      model: "gemini-2.0-flash",
      contents: prompt,
    });

    const draft = response.text ?? "";
    await ctx.runMutation(api.tasks.saveDraft, { taskId, draft, draftType });
    return draft;
  },
});

// ─────────────────────────────────────────────────────────────
// ACTION: Batch-generate tasks for a rep
// ─────────────────────────────────────────────────────────────

const SALES_RULES = `
SALES PROCESS RULES — use these to determine the right task and priority for each deal:

PHASE 1 — SPEED TO LEAD:
• You are 100x more likely to reach a lead called within 5 minutes vs 1 hour
• repCommentCount === 0 AND hoursOld < 24: URGENT — first human contact needed immediately
• speedToLeadMinutes > 5 or null AND hoursOld < 48: note the slow start, push harder

PHASE 2 — FIRST 72 HOURS (front-loaded contact):
• Hours 0-2, no rep contact: URGENT — call + personalized email about specific vehicle
• Hours 2-8, still no response: HIGH — text message + second call
• Day 2 (24-48 hrs): MEDIUM-HIGH — send LinkedIn connection request (no message)
• Day 3 (48-72 hrs): HIGH — phone call + 25-second voicemail

PHASE 3 — ONGOING FOLLOW-UP:
• 3-7 days since last activity, repCommentCount < 5: MEDIUM — multi-channel touch
• 7-14 days, repCommentCount < 10: LOW — keep in rotation, scheduled check-in
• 10+ rep touches with no sale response: LOW — "Recycle" task (move to long-term nurture drip)

APPOINTMENT STATUS: Always HIGH or URGENT — confirm, prepare deal materials, follow up

PRIORITY SCORING GUIDE (1-100):
• 90-100: New lead < 2 hrs, zero contact; appointment due today
• 70-89: No first contact after 8-48 hrs; hot/appointment status
• 50-69: 3-7 days since activity, need multi-channel follow-up
• 30-49: 7-14 days, some touches made, low response
• 10-29: Recycle/long-term candidates

TASK TYPES:
• call — make a phone call
• email — send an email
• sms — send a text message
• linkedin — send LinkedIn connection request
• voicemail — call specifically to leave a voicemail
• follow_up — multi-channel outreach (call + email + text)
• recycle — move to long-term nurture sequence

SACRED RULE: Every suggested steps list must end with "Log all contact attempts and set the next activity date in the CRM."`;

export const generateForRep = action({
  args: { repEmail: v.string() },
  handler: async (ctx, { repEmail }) => {
    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) throw new Error("GEMINI_API_KEY not set");

    const deals = await ctx.runQuery(internal.tasks.getRepDeals, { repEmail });
    if (deals.length === 0) return { tasksCreated: 0, dealsFound: 0 };

    const now = Date.now();

    // Build compact deal summaries (limit to 75 most recent to stay within token budget)
    const sorted = [...deals].sort(
      (a, b) => (b.lastActivityAt ?? b.dealCreatedAt ?? 0) - (a.lastActivityAt ?? a.dealCreatedAt ?? 0)
    ).slice(0, 75);

    const summaries = sorted.map((d) => {
      const createdMs  = d.dealCreatedAt ?? d._creationTime;
      const actMs      = d.lastActivityAt ?? createdMs;
      const hoursOld   = Math.round((now - createdMs) / 3_600_000);
      const daysOld    = Math.round((now - createdMs) / 86_400_000);
      const hoursSince = Math.round((now - actMs) / 3_600_000);
      const daysSince  = Math.round((now - actMs) / 86_400_000);

      const comments   = ((d.rawData as any)?.comments ?? []) as any[];
      const lastCmt    = comments.slice(-1)[0];
      const lastCmtStr = lastCmt
        ? `${lastCmt.created_by_name ?? "?"}: ${(lastCmt.text ?? "").slice(0, 120)}`
        : "No comments yet";

      return {
        externalId: d.externalId,
        buyer: `${d.buyerFirstName ?? "Unknown"} ${d.buyerLastName ?? ""}`.trim(),
        vehicle: `${d.vehicleYear ?? ""} ${d.vehicleMake ?? ""} ${d.vehicleModel ?? ""}`.trim() || "No vehicle",
        vehicleCondition: d.vehicleCondition ?? "?",
        leadSource: d.leadSource ?? d.dealType ?? "?",
        status: d.status,
        dealership: d.dealership ?? "?",
        hoursOld,
        daysOld,
        speedToLeadMinutes: d.speedToLeadMinutes ?? null,
        hoursSinceLastActivity: hoursSince,
        daysSinceLastActivity: daysSince,
        repCommentCount: d.repCommentCount ?? 0,
        totalComments: d.totalComments ?? 0,
        aiTemperature: d.aiTemperature ?? "?",
        customerInShowroom: d.customerInShowroom ?? false,
        buyerPhone: d.buyerPrimaryPhone ?? d.buyerMobile ?? "N/A",
        buyerEmail: d.buyerEmail ?? "N/A",
        lastComment: lastCmtStr,
      };
    });

    const prompt = `You are a CRM task generator for Tyler Nicheols, a car salesperson at Collins Auto Group.

${SALES_RULES}

Analyze every deal below and create ONE task per deal — the single most important next action needed RIGHT NOW.

DEALS (${summaries.length} active deals):
${JSON.stringify(summaries, null, 1)}

Return ONLY a valid JSON array. No markdown, no code fences, no explanation. Each element must have exactly these fields:
{
  "externalId": "the deal's externalId string",
  "title": "Action verb + specific detail, max 8 words",
  "description": "What to do and why. 2-3 sentences. Reference the vehicle and customer name.",
  "reasoning": "One sentence: why this is the right task right now, citing specific data (hours old, comment count, etc.)",
  "taskType": "call|email|sms|linkedin|voicemail|follow_up|recycle",
  "priority": "urgent|high|medium|low",
  "priorityScore": 75,
  "dueText": "Human-readable deadline e.g. 'Today, within 1 hour' or 'By end of day'",
  "suggestedSteps": ["Step 1 with specific detail (include phone/email if available)", "Step 2", "Step 3", "Log all contact attempts and set the next activity date in the CRM."]
}`;

    const ai = new GoogleGenAI({ apiKey });
    const response = await ai.models.generateContent({
      model: "gemini-2.0-flash",
      contents: prompt,
    });

    const raw = (response.text ?? "").trim();
    // Strip markdown code fences if present
    const clean = raw.replace(/^```(?:json)?\n?/m, "").replace(/\n?```$/m, "").trim();

    let parsed: any[] = [];
    try {
      parsed = JSON.parse(clean);
      if (!Array.isArray(parsed)) parsed = [];
    } catch {
      // Try extracting JSON array with regex as fallback
      const match = clean.match(/\[[\s\S]*\]/);
      if (match) {
        try { parsed = JSON.parse(match[0]); } catch { parsed = []; }
      }
    }

    // Clear old pending tasks, then insert new ones
    await ctx.runMutation(internal.tasks.clearPendingForRep, { repEmail });

    const dealMap = new Map(sorted.map((d) => [d.externalId, d]));
    let inserted = 0;

    for (const t of parsed) {
      const deal = dealMap.get(t.externalId);
      if (!deal || !t.title) continue;

      const steps: string[] = Array.isArray(t.suggestedSteps) ? t.suggestedSteps.slice(0, 6) : [];

      await ctx.runMutation(internal.tasks.insertTask, {
        dealId: deal._id,
        repEmail,
        buyerName: `${deal.buyerFirstName ?? "Unknown"} ${deal.buyerLastName ?? ""}`.trim(),
        vehicleSummary: `${deal.vehicleYear ?? ""} ${deal.vehicleMake ?? ""} ${deal.vehicleModel ?? ""}`.trim() || "No vehicle",
        dealStatus: deal.status,
        dealership: deal.dealership,
        title: String(t.title).slice(0, 80),
        description: String(t.description ?? "").slice(0, 400),
        reasoning: t.reasoning ? String(t.reasoning).slice(0, 200) : undefined,
        taskType: String(t.taskType ?? "follow_up"),
        priority: ["urgent", "high", "medium", "low"].includes(t.priority) ? t.priority : "medium",
        priorityScore: Math.min(100, Math.max(1, Number(t.priorityScore) || 50)),
        dueText: t.dueText ? String(t.dueText).slice(0, 60) : undefined,
        suggestedSteps: steps,
      });
      inserted++;
    }

    return { tasksCreated: inserted };
  },
});
