import { action, mutation, query } from "./_generated/server";
import { v } from "convex/values";
import { api } from "./_generated/api";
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

// ── AI Chat Action using Gemini ──
export const chatWithGemini = action({
  args: { 
    message: v.string(), 
    dealContextId: v.optional(v.id("deals")) 
  },
  handler: async (ctx, args) => {
    // Save user message first to give immediate feedback.
    await ctx.runMutation(api.chat.send, {
      role: "user",
      content: args.message,
      dealContext: args.dealContextId,
    });

    try {
      const apiKey = process.env.GEMINI_API_KEY;
      if (!apiKey) {
        throw new Error("GEMINI_API_KEY is not set in Convex environment variables.");
      }

      const ai = new GoogleGenAI({ apiKey });
      
      let systemPrompt = `You are an expert AI sales assistant for a dealership CRM. Your goal is to help the sales rep close deals, draft emails/SMS, and analyze leads. If the user asks you to "contact the customer", generate a professional and persuasive draft email/SMS tailored to the deal context. Don't mention you are an AI, act as if you are drafting it for the sales rep. Use a highly premium and professional tone.`;

      let dealInfo = "";
      if (args.dealContextId) {
        // Fetch deal context
        const deal = await ctx.runQuery(api.deals.get, { id: args.dealContextId });
        if (deal) {
          dealInfo = `
Current Deal Context:
- Buyer: ${deal.buyerFirstName || ''} ${deal.buyerLastName || ''}
- Phone: ${deal.buyerPrimaryPhone || 'N/A'}
- Email: ${deal.buyerEmail || 'N/A'}
- Vehicle: ${deal.vehicleYear || ''} ${deal.vehicleMake || ''} ${deal.vehicleModel || ''}
- Status: ${deal.status || 'N/A'}
- Lead Source: ${deal.leadSource || 'N/A'}

Use this information to personalize your response.`;
        }
      }

      const response = await ai.models.generateContent({
        model: "gemini-3-flash-preview",
        contents: `${systemPrompt}\n\n${dealInfo}\n\nSales Rep (User): ${args.message}`
      });

      const reply = response.text || "I'm sorry, I couldn't process that request at this moment.";

      // Save assistant reply
      await ctx.runMutation(api.chat.send, {
        role: "assistant",
        content: reply,
        dealContext: args.dealContextId,
      });

      return reply;
    } catch (e: any) {
      console.error("Gemini AI Action failed: ", e);
      const errorMessage = e.message || "An error occurred while contacting AI.";
      await ctx.runMutation(api.chat.send, {
        role: "assistant",
        content: `Error: ${errorMessage}`,
        dealContext: args.dealContextId,
      });
      return `Error: ${errorMessage}`;
    }
  }
});
