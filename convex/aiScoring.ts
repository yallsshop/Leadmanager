import { internalAction, internalMutation, internalQuery } from "./_generated/server";
import { internal } from "./_generated/api";
import { v } from "convex/values";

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

// ── Query: get unscored deals ──
export const getUnscoredDeals = internalQuery({
  args: {},
  handler: async (ctx): Promise<any[]> => {
    const all = await ctx.db.query("deals").collect();
    return all.filter((d) => !d.aiScoredAt).slice(0, 50);
  },
});

// ── Score up to 15 unscored deals per run ──
export const scoreDeals = internalAction({
  args: {},
  handler: async (ctx) => {
    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) {
      console.error("GEMINI_API_KEY not set in Convex environment");
      return;
    }

    const allDeals: any[] = await ctx.runQuery(internal.aiScoring.getUnscoredDeals, {});
    const batch = allDeals.slice(0, 15);

    if (batch.length === 0) return;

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
    console.log(`AI scoring: scored ${scored}/${batch.length} deals`);
  },
});

async function scoreDealWithGemini(deal: any, apiKey: string) {
  const prompt = buildPrompt(deal);

  const res = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash-preview-05-20:generateContent?key=${apiKey}`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        contents: [{ parts: [{ text: prompt }] }],
        generationConfig: {
          responseMimeType: "application/json",
          temperature: 0.1,
        },
      }),
    }
  );

  if (!res.ok) {
    throw new Error(`Gemini API error: ${res.status} ${await res.text()}`);
  }

  const json = await res.json();
  const text = json.candidates?.[0]?.content?.parts?.[0]?.text;
  if (!text) throw new Error("No response from Gemini");

  const parsed = JSON.parse(text);

  return {
    aiTemperature: (parsed.temperature as "hot" | "warm" | "cold") ?? "cold",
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

  return `You are a car dealership CRM analyst. Score this lead based on the data below.

Deal info:
- Status: ${deal.status}
- Type: ${deal.dealType}
- Customer in showroom: ${deal.customerInShowroom}
- Has trade-in: ${deal.hasTradeIn}
- Vehicle selected: ${deal.vehicleMake ? `${deal.vehicleYear} ${deal.vehicleMake} ${deal.vehicleModel}` : "none"}
- Steps: ${JSON.stringify(deal.steps ?? {})}
- Total comments: ${deal.totalComments ?? 0}
- Rep comment count: ${deal.repCommentCount ?? 0}
- Speed to lead (min): ${deal.speedToLeadMinutes ?? "N/A"}
- Last 10 comments:
${comments || "None"}

Respond ONLY with valid JSON matching this schema exactly:
{
  "temperature": "hot" | "warm" | "cold",
  "dealRank": 1-10,
  "hasCarSelected": true | false,
  "hasTradeSubmitted": true | false,
  "hasAppointment": true | false,
  "reason": "one sentence explaining the temperature rating"
}

Rules:
- hot = actively engaged, in showroom, or appointment set
- warm = has interacted, responded to reps, or shown vehicle interest
- cold = no engagement, no response, or abandoned
- hasAppointment = true if comments or steps indicate an appointment is set
- hasTradeSubmitted = true if trade-in info is present
- hasCarSelected = true if a specific vehicle is on the deal`;
}
