import { action, mutation, query, internalQuery } from "./_generated/server";
import { v } from "convex/values";
import { api, internal } from "./_generated/api";
import { GoogleGenAI } from "@google/genai";

// ── Send a chat message locally ──
export const send = mutation({
  args: {
    role: v.string(),
    content: v.string(),
    dealContext: v.optional(v.id("deals")),
    metadata: v.optional(v.any()),
  },
  handler: async (ctx, args) => {
    return await ctx.db.insert("chatMessages", {
      role: args.role,
      content: args.content,
      dealContext: args.dealContext,
      metadata: args.metadata,
    });
  },
});

// ── Get chat history ──
export const list = query({
  args: { limit: v.optional(v.number()) },
  handler: async (ctx, args) => {
    return await ctx.db
      .query("chatMessages")
      .order("asc")
      .take(args.limit ?? 100);
  },
});

// ── Clear chat ──
export const clear = mutation({
  args: {},
  handler: async (ctx) => {
    const messages = await ctx.db.query("chatMessages").collect();
    for (const msg of messages) {
      await ctx.db.delete(msg._id);
    }
  },
});

// ── Internal query: build live data context for AI ──
export const buildDataContext = internalQuery({
  args: {},
  handler: async (ctx) => {
    const allDeals = await ctx.db.query("deals").collect();

    const todayStart = new Date();
    todayStart.setHours(0, 0, 0, 0);
    const todayMs = todayStart.getTime();

    const yesterdayStart = todayMs - 86_400_000;
    const yesterdayEnd   = todayMs;

    const monthStart = new Date();
    monthStart.setDate(1);
    monthStart.setHours(0, 0, 0, 0);
    const monthMs = monthStart.getTime();

    // ── Status counts ──
    const statusCounts: Record<string, number> = {};
    for (const d of allDeals) {
      const raw = (d.status || "unknown").toLowerCase();
      const s = raw === "closed_won" ? "sold" : raw;
      statusCounts[s] = (statusCounts[s] || 0) + 1;
    }

    // ── Dealership stats ──
    const dealerMap: Record<string, { active: number; soldMonth: number; total: number }> = {};
    for (const d of allDeals) {
      const dealer = d.dealership || "Unknown";
      if (!dealerMap[dealer]) dealerMap[dealer] = { active: 0, soldMonth: 0, total: 0 };
      dealerMap[dealer].total++;
      const s = (d.status || "").toLowerCase();
      const isSoldStatus = s === "sold" || s === "closed_won";
      if (!isSoldStatus && s !== "future") dealerMap[dealer].active++;
      if (isSoldStatus && (d.dealCreatedAt ?? 0) >= monthMs) dealerMap[dealer].soldMonth++;
    }

    // ── Rep stats (internet leads) ──
    const repMap: Record<string, { name: string; total: number; sold: number; active: number }> = {};
    for (const d of allDeals) {
      if (d.dealType !== "internet") continue;
      const email = d.salesPerson1Email || "unassigned";
      const name  = [d.salesPerson1FirstName, d.salesPerson1LastName].filter(Boolean).join(" ") || email;
      if (!repMap[email]) repMap[email] = { name, total: 0, sold: 0, active: 0 };
      repMap[email].total++;
      const s = (d.status || "").toLowerCase();
      const isSoldStatus = s === "sold" || s === "closed_won";
      if (isSoldStatus) repMap[email].sold++;
      if (!isSoldStatus && s !== "future") repMap[email].active++;
    }
    const reps = Object.values(repMap).sort((a, b) => b.total - a.total).slice(0, 15);

    // ── Yesterday's activity ──
    const createdYesterday = allDeals.filter(
      (d) => (d.dealCreatedAt ?? 0) >= yesterdayStart && (d.dealCreatedAt ?? 0) < yesterdayEnd
    );
    const activeYesterday = allDeals.filter(
      (d) => (d.lastActivityAt ?? 0) >= yesterdayStart && (d.lastActivityAt ?? 0) < yesterdayEnd
    );
    const soldYesterday = allDeals.filter((d) => {
      const s = (d.status || "").toLowerCase();
      return (s === "sold" || s === "closed_won") &&
             (d.lastActivityAt ?? 0) >= yesterdayStart && (d.lastActivityAt ?? 0) < yesterdayEnd;
    });

    // ── Today's activity ──
    const createdToday = allDeals.filter((d) => (d.dealCreatedAt ?? 0) >= todayMs);
    const activeToday  = allDeals.filter((d) => (d.lastActivityAt ?? 0) >= todayMs);

    // ── Sold this month ──
    const soldThisMonth = allDeals.filter((d) => {
      const s = (d.status || "").toLowerCase();
      return (s === "sold" || s === "closed_won") && (d.dealCreatedAt ?? 0) >= monthMs;
    });

    // ── Recent deals (last 30 active) ──
    const recentActive = allDeals
      .filter((d) => {
        const s = (d.status || "").toLowerCase();
        return s !== "sold" && s !== "closed_won" && s !== "future";
      })
      .sort((a, b) => (b.lastActivityAt ?? b.dealCreatedAt ?? 0) - (a.lastActivityAt ?? a.dealCreatedAt ?? 0))
      .slice(0, 30);

    const fmt = (ts: number | undefined) => {
      if (!ts) return "unknown";
      return new Date(ts).toLocaleDateString("en-US", { month: "short", day: "numeric" });
    };

    const todayStr     = new Date().toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric", year: "numeric" });
    const yesterdayStr = new Date(yesterdayStart).toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric" });

    // ── Build context string ──
    const lines: string[] = [
      `LIVE DEALERSHIP CRM DATA`,
      `Today: ${todayStr}`,
      `Total deals in database: ${allDeals.length}`,
      ``,
      `=== PIPELINE STATUS ===`,
      ...Object.entries(statusCounts)
        .sort((a, b) => b[1] - a[1])
        .map(([s, n]) => `${s}: ${n}`),
      ``,
      `=== THIS MONTH'S SALES (${monthStart.toLocaleDateString("en-US", { month: "long" })}) ===`,
      `Sold units: ${soldThisMonth.length}`,
      soldThisMonth.map((d) =>
        `  - ${d.buyerFirstName || ""} ${d.buyerLastName || ""} | ${d.vehicleYear || ""} ${d.vehicleMake || ""} ${d.vehicleModel || ""} | ${d.dealership || ""} | Rep: ${d.salesPerson1FirstName || ""} ${d.salesPerson1LastName || ""}`
      ).join("\n"),
      ``,
      `=== BY DEALERSHIP ===`,
      ...Object.entries(dealerMap)
        .sort((a, b) => b[1].total - a[1].total)
        .map(([dealer, s]) => `${dealer}: ${s.total} total | ${s.active} active | ${s.soldMonth} sold this month`),
      ``,
      `=== INTERNET LEAD REPS ===`,
      ...reps.map((r) => `${r.name}: ${r.total} leads | ${r.active} active | ${r.sold} sold`),
      ``,
      `=== YESTERDAY (${yesterdayStr}) ===`,
      `New leads created: ${createdYesterday.length}`,
      `Leads with activity/comments: ${activeYesterday.length}`,
      `Sold/delivered: ${soldYesterday.length}`,
      createdYesterday.length > 0
        ? `Yesterday's new leads:\n` + createdYesterday.map((d) =>
            `  - ${d.buyerFirstName || ""} ${d.buyerLastName || ""} | ${d.vehicleYear || ""} ${d.vehicleMake || ""} ${d.vehicleModel || ""} | Source: ${d.leadSource || d.dealType || "?"} | Rep: ${d.salesPerson1FirstName || "unassigned"} | Dealership: ${d.dealership || "?"} | Status: ${d.status}`
          ).join("\n")
        : `No new leads were created yesterday.`,
      ``,
      `=== TODAY SO FAR ===`,
      `New leads created: ${createdToday.length}`,
      `Leads with activity: ${activeToday.length}`,
      ``,
      `=== ACTIVE PIPELINE (most recent 30 deals) ===`,
      ...recentActive.map((d) =>
        `- ${d.buyerFirstName || "Unknown"} ${d.buyerLastName || ""} | ${d.vehicleYear || ""} ${d.vehicleMake || ""} ${d.vehicleModel || ""} | Status: ${d.status} | Rep: ${d.salesPerson1FirstName || "?"} ${d.salesPerson1LastName || ""} | Dealership: ${d.dealership || "?"} | Source: ${d.leadSource || d.dealType || "?"} | Created: ${fmt(d.dealCreatedAt)} | Last activity: ${fmt(d.lastActivityAt)}`
      ),
    ];

    return lines.join("\n");
  },
});

// ── AI Chat Action using Gemini ──
export const chatWithGemini = action({
  args: {
    message: v.string(),
    dealContextId: v.optional(v.id("deals")),
  },
  handler: async (ctx, args) => {
    // Save user message immediately
    await ctx.runMutation(api.chat.send, {
      role: "user",
      content: args.message,
      dealContext: args.dealContextId,
    });

    try {
      const apiKey = process.env.GEMINI_API_KEY;
      if (!apiKey) throw new Error("GEMINI_API_KEY is not set in Convex environment variables.");

      const ai = new GoogleGenAI({ apiKey });

      // Always load live CRM data
      const dataContext = await ctx.runQuery(internal.chat.buildDataContext, {});

      const systemPrompt = `You are an AI assistant embedded in a dealership CRM called DealOS for Collins Auto Group. You have DIRECT ACCESS to live, real-time data from the CRM database. The data below is the actual current state of the dealership pipeline — do NOT invent, estimate, or guess any numbers. Only report what is in the data.

IMPORTANT RULES:
- Only use the numbers and deals listed in the LIVE DEALERSHIP CRM DATA section below.
- If the data shows 0 deals yesterday, say so — do not fabricate deals.
- When you don't know something, say "I don't see that in the current data."
- You can help draft emails, analyze individual deals, and give coaching advice — always grounded in real data.
- Do not mention brands like BMW, Mercedes, Porsche, etc. unless they appear in the actual deal data.

${dataContext}`;

      // If a specific deal is selected, add detailed context for it
      let dealSection = "";
      if (args.dealContextId) {
        const deal = await ctx.runQuery(api.deals.get, { id: args.dealContextId });
        if (deal) {
          const comments = (deal.rawData?.comments ?? []) as any[];
          const recentComments = comments.slice(-5).map((c: any) =>
            `  [${c.created_by_name ?? "?"}]: ${(c.text ?? "").slice(0, 200)}`
          ).join("\n");

          dealSection = `
=== SELECTED DEAL (user is focusing on this specific deal) ===
Customer: ${deal.buyerFirstName || ""} ${deal.buyerLastName || ""}
Email: ${deal.buyerEmail || "N/A"} | Phone: ${deal.buyerPrimaryPhone || "N/A"}
Vehicle: ${deal.vehicleYear || ""} ${deal.vehicleMake || ""} ${deal.vehicleModel || ""} ${deal.vehicleTrim || ""}
Condition: ${deal.vehicleCondition || "?"} | Stock #: ${deal.vehicleStockNumber || "?"}
Status: ${deal.status} | Dealership: ${deal.dealership || "?"}
Lead Source: ${deal.leadSource || deal.dealType || "?"} | Rep: ${deal.salesPerson1FirstName || ""} ${deal.salesPerson1LastName || ""}
Customer in showroom: ${deal.customerInShowroom ? "Yes" : "No"}
Total comments: ${deal.totalComments ?? 0} | Rep comments: ${deal.repCommentCount ?? 0}
AI score: ${deal.aiScore ?? "not scored"} | AI temperature: ${deal.aiTemperature ?? "?"}
Recent comments:\n${recentComments || "  None"}`;
        }
      }

      const fullPrompt = dealSection
        ? `${systemPrompt}\n${dealSection}\n\nUser: ${args.message}`
        : `${systemPrompt}\n\nUser: ${args.message}`;

      const response = await ai.models.generateContent({
        model: "gemini-2.0-flash",
        contents: fullPrompt,
      });

      const reply = response.text || "I'm sorry, I couldn't process that request.";

      await ctx.runMutation(api.chat.send, {
        role: "assistant",
        content: reply,
        dealContext: args.dealContextId,
      });

      return reply;
    } catch (e: any) {
      console.error("Gemini AI Action failed:", e);
      const errorMessage = e.message || "An error occurred while contacting AI.";
      await ctx.runMutation(api.chat.send, {
        role: "assistant",
        content: `Error: ${errorMessage}`,
        dealContext: args.dealContextId,
      });
      return `Error: ${errorMessage}`;
    }
  },
});
