import { useQuery } from "convex/react";
import { api } from "../../convex/_generated/api";
import { Flame, Sun, Snowflake } from "lucide-react";
import clsx from "clsx";
import { useState } from "react";
import { timeAgo } from "../lib/time";
import { DealDrawer } from "../components/DealDrawer";

function classifyTemp(deal: any): "hot" | "warm" | "cold" {
  if (deal.aiTemperature) return deal.aiTemperature;
  if (deal.customerInShowroom || deal.status === "appointment") return "hot";
  if ((deal.repCommentCount ?? 0) > 0 && (deal.lastActivityAt ?? 0) > Date.now() - 48 * 3600_000) return "warm";
  return "cold";
}

const TEMP_CONFIG = {
  hot:  { label: "Hot",  icon: Flame,    bg: "bg-rose-50",  border: "border-rose-200",  text: "text-rose-600",  badge: "bg-rose-500" },
  warm: { label: "Warm", icon: Sun,      bg: "bg-amber-50", border: "border-amber-200", text: "text-amber-600", badge: "bg-amber-500" },
  cold: { label: "Cold", icon: Snowflake,bg: "bg-sky-50",   border: "border-sky-200",   text: "text-sky-600",   badge: "bg-sky-500" },
};

function DealCard({ deal, onClick }: { deal: any; onClick: () => void }) {
  const lastComment = deal.rawData?.comments?.slice(-1)?.[0];
  return (
    <div onClick={onClick} className="bg-white rounded-xl border border-slate-200 p-3 cursor-pointer hover:border-indigo-300 hover:shadow-sm transition-all">
      <div className="flex justify-between items-start mb-1">
        <span className="font-semibold text-sm text-slate-900">
          {deal.buyerFirstName} {deal.buyerLastName}
        </span>
        <span className="text-[10px] text-slate-400 shrink-0 ml-1">{timeAgo(deal.lastActivityAt)}</span>
      </div>
      <p className="text-xs text-slate-500 mb-1 truncate">
        {[deal.vehicleYear, deal.vehicleMake, deal.vehicleModel].filter(Boolean).join(" ") || "No vehicle"}
      </p>
      {lastComment && (
        <p className="text-[11px] text-slate-400 italic truncate border-t border-slate-50 pt-1 mt-1">
          {lastComment.text?.slice(0, 70)}…
        </p>
      )}
    </div>
  );
}

export default function Pipeline() {
  const deals = useQuery(api.deals.list, { limit: 500 });
  const [selected, setSelected] = useState<any>(null);

  const hot: any[] = [], warm: any[] = [], cold: any[] = [];
  for (const d of deals ?? []) {
    const t = classifyTemp(d);
    if (t === "hot") hot.push(d);
    else if (t === "warm") warm.push(d);
    else cold.push(d);
  }
  const cols: ["hot","warm","cold"] = ["hot","warm","cold"];
  const data = { hot, warm, cold };

  return (
    <div className="p-4 lg:p-6 max-w-7xl mx-auto">
      <h2 className="text-xl font-bold text-slate-900 mb-4">Pipeline</h2>
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        {cols.map((temp) => {
          const cfg = TEMP_CONFIG[temp];
          const Icon = cfg.icon;
          const list = data[temp];
          return (
            <div key={temp} className={clsx("rounded-2xl border flex flex-col", cfg.bg, cfg.border)}>
              <div className={clsx("px-4 py-3 flex items-center justify-between border-b", cfg.border)}>
                <div className={clsx("flex items-center gap-2 font-semibold", cfg.text)}>
                  <Icon className="w-4 h-4" /> {cfg.label}
                </div>
                <span className={clsx("text-white text-xs font-bold px-2 py-0.5 rounded-full", cfg.badge)}>
                  {list.length}
                </span>
              </div>
              <div className="p-3 space-y-2 overflow-y-auto max-h-[70vh]">
                {list.slice(0, 25).map((d) => (
                  <DealCard key={d._id} deal={d} onClick={() => setSelected(d)} />
                ))}
                {list.length > 25 && (
                  <p className="text-xs text-center text-slate-400 py-1">+ {list.length - 25} more</p>
                )}
              </div>
            </div>
          );
        })}
      </div>
      {selected && <DealDrawer deal={selected} onClose={() => setSelected(null)} />}
    </div>
  );
}
