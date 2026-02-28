import { useState, useRef, useEffect } from "react";
import { useQuery, useMutation, useAction } from "convex/react";
import { api } from "../../convex/_generated/api";
import { Send, Bot, Sparkles, X } from "lucide-react";
import clsx from "clsx";
import { formatDistanceToNow } from "date-fns";

export default function Chat() {
  const [dealContextId, setDealContextId] = useState<string | null>(null);
  const [input, setInput] = useState("");
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const [isTyping, setIsTyping] = useState(false);

  const messages = useQuery(api.chat.list, {}) || [];
  const deals = useQuery(api.deals.list, { limit: 100 }) || [];
  const chatWithGemini = useAction(api.chat.chatWithGemini);
  const clearChat = useMutation(api.chat.clear);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!input.trim() || isTyping) return;

    const messageContent = input;
    setInput("");
    setIsTyping(true);

    try {
      await chatWithGemini({
        message: messageContent,
        dealContextId: (dealContextId as any) || undefined,
      });
    } catch (error) {
      console.error("Failed to send message:", error);
    } finally {
      setIsTyping(false);
    }
  };

  const selectedDeal = deals.find((d: any) => d._id === dealContextId);

  return (
    <div className="flex flex-col h-full bg-slate-50 relative">
      <div className="bg-white border-b border-slate-200 px-6 py-4 flex items-center justify-between z-10 sticky top-0">
        <div className="flex items-center space-x-3">
          <div className="bg-indigo-100 p-2 rounded-lg">
            <Sparkles className="w-5 h-5 text-indigo-600" />
          </div>
          <div>
            <h2 className="text-lg font-bold text-slate-900 leading-tight">Gemini Assistant</h2>
            <p className="text-xs text-slate-500 font-medium">Draft emails, analyze risks, find next steps</p>
          </div>
        </div>
        <div className="flex items-center space-x-2">
          {deals.length > 0 && (
            <select
              value={dealContextId || ''}
              onChange={(e) => setDealContextId(e.target.value)}
              className="bg-slate-50 border border-slate-200 text-slate-700 text-sm rounded-lg focus:ring-indigo-500 focus:border-indigo-500 block px-3 py-1.5"
            >
              <option value="">No context (General analysis)</option>
              {deals.map((deal: any) => (
                <option key={deal._id} value={deal._id}>
                  {deal.buyerFirstName} {deal.buyerLastName} - {deal.vehicleMake}
                </option>
              ))}
            </select>
          )}
          <button 
            onClick={() => clearChat()}
            className="text-xs px-3 py-1.5 bg-slate-100 text-slate-600 hover:bg-slate-200 rounded-lg transition-colors font-medium ml-2"
          >
            Clear History
          </button>
        </div>
      </div>

      {selectedDeal && (
        <div className="bg-indigo-50/50 border-b border-indigo-100 px-6 py-2 flex items-center justify-between text-xs">
          <div className="flex items-center space-x-2 text-indigo-700 font-medium">
            <span>Context:</span>
            <span className="bg-white px-2 py-0.5 rounded shadow-sm border border-indigo-100">
               {selectedDeal.buyerFirstName} {selectedDeal.buyerLastName} ({selectedDeal.status})
            </span>
          </div>
          <button onClick={() => setDealContextId(null)} className="text-indigo-400 hover:text-indigo-600">
             <X className="w-4 h-4" />
          </button>
        </div>
      )}

      <div className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-6">
        {!Array.isArray(messages) || messages.length === 0 ? (
          <div className="h-full flex flex-col items-center justify-center text-slate-400 space-y-4 max-w-sm mx-auto text-center">
            <div className="w-16 h-16 bg-slate-100 rounded-2xl flex items-center justify-center">
              <Bot className="w-8 h-8 text-indigo-400" />
            </div>
            <p className="font-medium text-slate-600">How can I help you close today?</p>
            <p className="text-sm">Try asking: "Draft an email to John Smith following up on his test drive."</p>
          </div>
        ) : (
          (messages || []).map((message) => (
            <div key={message._id} className={clsx("flex items-start max-w-3xl", message.role === 'user' ? "ml-auto" : "mr-auto")}>
              {message.role === 'assistant' && (
                <div className="w-8 h-8 rounded-full bg-indigo-100 flex items-center justify-center flex-shrink-0 mr-3 mt-1 shadow-sm border border-indigo-200">
                  <Bot className="w-4 h-4 text-indigo-600" />
                </div>
              )}
              
              <div className="flex flex-col">
                <div className={clsx(
                  "p-4 rounded-2xl text-[15px] leading-relaxed",
                  message.role === 'user' 
                    ? "bg-indigo-600 text-white rounded-tr-sm shadow-sm" 
                    : (message as any).error 
                      ? "bg-rose-50 text-rose-700 rounded-tl-sm border border-rose-200"
                      : "bg-white text-slate-800 rounded-tl-sm shadow-sm border border-slate-200 whitespace-pre-wrap"
                )}>
                  {message.content}
                </div>
                <span className={clsx("text-[10px] text-slate-400 font-medium mt-1.5", message.role === 'user' ? "text-right" : "text-left")}>
                  {formatDistanceToNow(message._creationTime, { addSuffix: true })}
                </span>
              </div>
            </div>
          ))
        )}
        
        {isTyping && (
          <div className="flex items-start max-w-3xl mr-auto animate-pulse">
            <div className="w-8 h-8 rounded-full bg-indigo-100 flex items-center justify-center flex-shrink-0 mr-3 shadow-sm border border-indigo-200">
              <Bot className="w-4 h-4 text-indigo-600" />
            </div>
            <div className="bg-white p-4 rounded-2xl rounded-tl-sm shadow-sm border border-slate-200">
               <div className="flex space-x-1.5 items-center h-4">
                 <div className="w-1.5 h-1.5 bg-indigo-400 rounded-full animate-bounce"></div>
                 <div className="w-1.5 h-1.5 bg-indigo-400 rounded-full animate-bounce" style={{ animationDelay: "0.2s" }}></div>
                 <div className="w-1.5 h-1.5 bg-indigo-400 rounded-full animate-bounce" style={{ animationDelay: "0.4s" }}></div>
               </div>
            </div>
          </div>
        )}
        <div ref={messagesEndRef} />
      </div>

      <div className="p-4 sm:p-6 bg-white border-t border-slate-200 z-10">
        <form onSubmit={handleSubmit} className="flex space-x-3 max-w-3xl mx-auto">
          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder={dealContextId ? "Ask Gemini to analyze this specific deal..." : "Ask Gemini about your deals..."}
            className="flex-1 bg-slate-50 border border-slate-200 text-slate-900 text-sm rounded-xl focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 block w-full p-3.5 transition-colors"
            disabled={isTyping}
          />
          <button
            type="submit"
            disabled={!input.trim() || isTyping}
            className="flex items-center justify-center p-3.5 bg-indigo-600 text-white rounded-xl hover:bg-indigo-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors shadow-sm"
          >
            <Send className="w-5 h-5" />
            <span className="sr-only">Send</span>
          </button>
        </form>
      </div>
    </div>
  );
}
