import { action, internalAction, internalMutation, internalQuery } from "./_generated/server";
import { internal } from "./_generated/api";
import { v } from "convex/values";

const GEMINI_MODEL = "gemini-3-flash-preview";
const BATCH_SIZE = 30;

// ── Patch AI score fields onto a deal ──
export const patchAiScore = internalMutation({
  args: {
    id: v.id("deals"),
    aiTemperature: v.string(),
    aiDealRank: v.number(),
    aiHasCarSelected: v.boolean(),
    aiHasTradeSubmitted: v.boolean(),
    aiHasAppointment: v.boolean(),
    aiTemperatureReason: v.string(),
    aiScoredAt: v.number(),
  },
  handler: async (ctx, args) => {
    const { id, ...fields } = args;
    await ctx.db.patch(id, fields);
  },
});

// ── Reset all AI scores (so deals get re-scored) ──
export const resetAllScores = internalMutation({
  args: {},
  handler: async (ctx) => {
    const all = await ctx.db.query("deals").collect();
    let count = 0;
    for (const deal of all) {
      if (deal.aiScoredAt !== undefined) {
        await ctx.db.patch(deal._id, { aiScoredAt: undefined });
        count++;
      }
    }
    console.log(`Reset AI scores on ${count} deals`);
    return count;
  },
});

// ── Query: get all unscored deals ──
export const getUnscoredDeals = internalQuery({
  args: {},
  handler: async (ctx): Promise<any[]> => {
    const all = await ctx.db.query("deals").collect();
    return all.filter((d) => !d.aiScoredAt);
  },
});

// ── Score a batch of unscored deals (used by cron + chain mode) ──
export const scoreDeals = internalAction({
  args: {
    chain: v.optional(v.boolean()), // if true, schedules itself until all deals are scored
  },
  handler: async (ctx, args) => {
    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) {
      console.error("GEMINI_API_KEY not set in Convex environment");
      return;
    }

    const unscored: any[] = await ctx.runQuery(internal.aiScoring.getUnscoredDeals, {});
    const batch = unscored.slice(0, BATCH_SIZE);

    if (batch.length === 0) {
      console.log("AI scoring: all deals scored ✓");
      return;
    }

    let scored = 0;
    for (const deal of batch) {
      try {
        const result = await scoreDealWithGemini(deal, apiKey);
        await ctx.runMutation(internal.aiScoring.patchAiScore, {
          id: deal._id,
          ...result,
          aiScoredAt: Date.now(),
        });
        scored++;
      } catch (err) {
        console.error(`Failed to score deal ${deal._id}:`, err);
      }
    }

    const remaining = unscored.length - batch.length;
    console.log(`AI scoring: scored ${scored}/${batch.length}, ${remaining} remaining`);

    // Chain: keep going until all deals are scored
    if (args.chain && remaining > 0) {
      await ctx.scheduler.runAfter(3000, internal.aiScoring.scoreDeals, { chain: true });
    }
  },
});

// ── Public action: reset all scores + chain-score every deal ──
// Trigger from Convex dashboard: Functions > aiScoring > scoreAllDeals > Run
export const scoreAllDeals = action({
  args: {},
  handler: async (ctx) => {
    const count: number = await ctx.runMutation(internal.aiScoring.resetAllScores, {});
    await ctx.scheduler.runAfter(500, internal.aiScoring.scoreDeals, { chain: true });
    console.log(`Bulk scoring started: ${count} deals queued`);
    return { message: `Scoring started for ${count} deals. Check Convex logs for progress.` };
  },
});

// ── Gemini API call ──
async function scoreDealWithGemini(deal: any, apiKey: string) {
  const prompt = buildPrompt(deal);

  const res = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/${GEMINI_MODEL}:generateContent?key=${apiKey}`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        contents: [{ parts: [{ text: prompt }] }],
        generationConfig: {
          responseMimeType: "application/json",
          // temperature: do NOT set — Gemini 3 defaults to 1.0, changing it degrades performance
          thinkingConfig: {
            thinkingLevel: "low", // fast classification, doesn't need deep reasoning
          },
        },
      }),
    }
  );

  if (!res.ok) {
    throw new Error(`Gemini API error: ${res.status} ${await res.text()}`);
  }

  const json = await res.json();
  const text = json.candidates?.[0]?.content?.parts?.[0]?.text;
  if (!text) throw new Error("No response text from Gemini");

  const parsed = JSON.parse(text);

  return {
    aiTemperature: (["hot", "warm", "cold"].includes(parsed.temperature) ? parsed.temperature : "cold") as string,
    aiDealRank: Math.min(10, Math.max(1, Number(parsed.dealRank) || 5)),
    aiHasCarSelected: Boolean(parsed.hasCarSelected),
    aiHasTradeSubmitted: Boolean(parsed.hasTradeSubmitted),
    aiHasAppointment: Boolean(parsed.hasAppointment),
    aiTemperatureReason: String(parsed.reason ?? "").slice(0, 500),
  };
}

function buildPrompt(deal: any): string {
  const comments = (deal.rawData?.comments ?? [])
    .slice(-10)
    .map((c: any) => `[${c.created_by_name}]: ${c.text?.slice(0, 200)}`)
    .join("\n");

  return `You are a car dealership CRM analyst. Score this lead.

Deal info:
- Status: ${deal.status}
- Type: ${deal.dealType}
- Customer in showroom: ${deal.customerInShowroom}
- Has trade-in: ${deal.hasTradeIn}
- Vehicle: ${deal.vehicleMake ? `${deal.vehicleYear} ${deal.vehicleMake} ${deal.vehicleModel}` : "none selected"}
- Steps completed: ${JSON.stringify(deal.steps ?? {})}
- Total comments: ${deal.totalComments ?? 0}
- Rep comment count: ${deal.repCommentCount ?? 0}
- Speed to lead (min): ${deal.speedToLeadMinutes ?? "N/A"}
- Last 10 comments:
${comments || "None"}

Respond ONLY with valid JSON:
{
  "temperature": "hot" | "warm" | "cold",
  "dealRank": 1-10,
  "hasCarSelected": true | false,
  "hasTradeSubmitted": true | false,
  "hasAppointment": true | false,
  "reason": "one sentence explaining temperature"
}

Rules:
- hot = in showroom, appointment set, or actively negotiating
- warm = engaged, responded to reps, or expressed interest in a vehicle
- cold = no engagement, ghosted, or very new with zero rep interaction
- hasAppointment = true if steps or comments mention an appointment
- hasTradeSubmitted = true if trade-in data is present
- hasCarSelected = true if a specific vehicle is on the deal`;
}
