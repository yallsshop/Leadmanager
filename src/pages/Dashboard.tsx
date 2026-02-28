import { useQuery } from "convex/react";
import { api } from "../../convex/_generated/api";
import { Flame, Snowflake, Sun, Globe, Phone, Building2, Users, ArrowUpDown, ArrowUp, ArrowDown } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { useState, useMemo } from "react";
import { formatSpeedToLead } from "../lib/time";
import clsx from "clsx";
import { useStore, MY_EMAIL } from "../store/useStore";
import { applyGlobalFilters, isActive } from "../lib/filters";

function classifyTemp(deal: any): "hot" | "warm" | "cold" {
  if (deal.aiTemperature) return deal.aiTemperature;
  if (deal.customerInShowroom || deal.status === "appointment") return "hot";
  if ((deal.repCommentCount ?? 0) > 0 && (deal.lastActivityAt ?? 0) > Date.now() - 48 * 3600_000) return "warm";
  return "cold";
}

type LeaderSortKey = "total" | "sold" | "conversionRate" | "avgSpeedToLead";

export default function Dashboard() {
  const navigate = useNavigate();
  const deals = useQuery(api.deals.list, { limit: 500 });
  const dashStats = useQuery(api.deals.dashboardStats);
  const [leaderSort, setLeaderSort] = useState<LeaderSortKey>("total");
  const [leaderAsc, setLeaderAsc] = useState(false);
  const { myDealsMode, conditionFilter, brandFilter } = useStore();

  // Apply all active filters
  const visibleDeals = useMemo(() => {
    let d = deals ?? [];
    if (myDealsMode) d = d.filter((x: any) => x.salesPerson1Email?.toLowerCase() === MY_EMAIL);
    return applyGlobalFilters(d, conditionFilter, brandFilter);
  }, [deals, myDealsMode, conditionFilter, brandFilter]);

  // Active pipeline only — exclude sold (incl. closed_won) and future
  const activeDeals = useMemo(
    () => visibleDeals.filter((d: any) => isActive(d.status)),
    [visibleDeals]
  );

  const tempCounts = useMemo(() => {
    const counts = { hot: 0, warm: 0, cold: 0 };
    for (const d of activeDeals) {
      counts[classifyTemp(d)]++;
    }
    return counts;
  }, [activeDeals]);

  // Type breakdown: client-side when myDealsMode, server otherwise
  const tb = useMemo(() => {
    if (!myDealsMode) return dashStats?.typeBreakdown ?? {};
    const map: Record<string, { total: number; sold: number }> = {};
    for (const d of visibleDeals) {
      const t = (d as any).dealType || "unknown";
      if (!map[t]) map[t] = { total: 0, sold: 0 };
      map[t].total++;
      if ((d as any).status === "sold") map[t].sold++;
    }
    return map;
  }, [myDealsMode, visibleDeals, dashStats]);

  // Sorted leaderboard
  const sortedLeaderboard = useMemo(() => {
    const rows = dashStats?.repLeaderboard ?? [];
    return [...rows].sort((a, b) => {
      const av = a[leaderSort] ?? (leaderAsc ? Infinity : -Infinity);
      const bv = b[leaderSort] ?? (leaderAsc ? Infinity : -Infinity);
      return leaderAsc ? (av as number) - (bv as number) : (bv as number) - (av as number);
    });
  }, [dashStats, leaderSort, leaderAsc]);

  const toggleSort = (key: LeaderSortKey) => {
    if (leaderSort === key) setLeaderAsc((a) => !a);
    else { setLeaderSort(key); setLeaderAsc(false); }
  };

  const SortIcon = ({ k }: { k: LeaderSortKey }) => {
    if (leaderSort !== k) return <ArrowUpDown className="w-3 h-3 opacity-40" />;
    return leaderAsc ? <ArrowUp className="w-3 h-3" /> : <ArrowDown className="w-3 h-3" />;
  };

  const typeCards = [
    { key: "internet",  label: "Internet",  icon: Globe,     color: "text-indigo-600 bg-indigo-50 border-indigo-200" },
    { key: "phone",     label: "Phone",     icon: Phone,     color: "text-emerald-600 bg-emerald-50 border-emerald-200" },
    { key: "showroom",  label: "Showroom",  icon: Building2, color: "text-amber-600 bg-amber-50 border-amber-200" },
    { key: "referral",  label: "Referral",  icon: Users,     color: "text-purple-600 bg-purple-50 border-purple-200" },
  ];

  return (
    <div className="p-4 sm:p-6 lg:p-8 w-full max-w-7xl mx-auto space-y-8">
      <div>
        <h2 className="text-2xl font-bold text-slate-900 tracking-tight">Dashboard</h2>
        <p className="text-slate-500 text-sm mt-1">
          {myDealsMode ? "Showing your deals — Tyler Nicheols" : "Real-time metrics across all leads."}
        </p>
      </div>

      {/* Hot / Warm / Cold badges */}
      <section>
        <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-400 mb-3">Pipeline Temperature</h3>
        <div className="grid grid-cols-3 gap-4">
          {([
            { key: "hot",  label: "Hot",  icon: Flame,     ring: "border-rose-300  bg-rose-50  text-rose-600",  num: "text-rose-600"  },
            { key: "warm", label: "Warm", icon: Sun,       ring: "border-amber-300 bg-amber-50 text-amber-600", num: "text-amber-600" },
            { key: "cold", label: "Cold", icon: Snowflake, ring: "border-sky-300   bg-sky-50   text-sky-600",   num: "text-sky-600"   },
          ] as const).map(({ key, label, icon: Icon, ring, num }) => (
            <button
              key={key}
              onClick={() => navigate("/pipeline")}
              className={clsx(
                "flex flex-col items-center justify-center gap-1 rounded-2xl border-2 py-5 px-4 cursor-pointer transition-all hover:scale-105 hover:shadow-md",
                ring
              )}
            >
              <Icon className="w-6 h-6" />
              <span className={clsx("text-3xl font-bold", num)}>
                {deals !== undefined ? tempCounts[key] : "—"}
              </span>
              <span className="text-xs font-semibold uppercase tracking-wider">{label}</span>
            </button>
          ))}
        </div>
      </section>

      {/* Deal type breakdown */}
      <section>
        <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-400 mb-3">Leads by Source</h3>
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          {typeCards.map(({ key, label, icon: Icon, color }) => {
            const data = tb[key] ?? { total: 0, sold: 0 };
            const conv = data.total > 0 ? Math.round((data.sold / data.total) * 100) : 0;
            return (
              <div key={key} className={clsx("rounded-2xl border p-4 flex flex-col gap-1", color)}>
                <div className="flex items-center gap-2 mb-1">
                  <Icon className="w-4 h-4" />
                  <span className="text-sm font-semibold">{label}</span>
                </div>
                <div className="text-2xl font-bold">{data.total}</div>
                <div className="text-xs opacity-70">{data.sold} sold · {conv}% conv.</div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Rep leaderboard */}
      <section>
        <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-400 mb-3">Rep Leaderboard — Internet Leads</h3>
        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden">
          <div className="overflow-x-auto max-h-80 overflow-y-auto">
            <table className="w-full text-sm text-left">
              <thead className="sticky top-0 bg-slate-50 text-slate-500 text-[11px] font-semibold uppercase tracking-wider border-b border-slate-200">
                <tr>
                  <th className="px-4 py-3">#</th>
                  <th className="px-4 py-3">Rep</th>
                  {(
                    [
                      { key: "total",           label: "Leads"    },
                      { key: "sold",            label: "Sales"    },
                      { key: "conversionRate",  label: "Conv %"   },
                      { key: "avgSpeedToLead",  label: "Avg Speed"},
                    ] as { key: LeaderSortKey; label: string }[]
                  ).map(({ key, label }) => (
                    <th
                      key={key}
                      className="px-4 py-3 cursor-pointer hover:bg-slate-100 transition-colors"
                      onClick={() => toggleSort(key)}
                    >
                      <div className="flex items-center gap-1">
                        {label}
                        <SortIcon k={key} />
                      </div>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {!dashStats ? (
                  <tr><td colSpan={7} className="px-4 py-8 text-center text-slate-400">Loading…</td></tr>
                ) : sortedLeaderboard.length === 0 ? (
                  <tr><td colSpan={7} className="px-4 py-8 text-center text-slate-400">No internet leads yet</td></tr>
                ) : (
                  sortedLeaderboard.map((rep, i) => {
                    const isMe = rep.email?.toLowerCase() === MY_EMAIL;
                    return (
                    <tr key={rep.email} className={clsx(
                      "transition-colors",
                      isMe ? "bg-indigo-50 hover:bg-indigo-100/60" : "hover:bg-indigo-50/30"
                    )}>
                      <td className="px-4 py-3 text-slate-400 font-mono text-xs">{i + 1}</td>
                      <td className="px-4 py-3">
                        <div className={clsx("font-semibold", isMe ? "text-indigo-700" : "text-slate-900")}>
                          {rep.name}{isMe ? " 👤" : ""}
                        </div>
                      </td>
                      <td className="px-4 py-3 font-semibold text-slate-800">{rep.total}</td>
                      <td className="px-4 py-3 text-emerald-700 font-semibold">{rep.sold}</td>
                      <td className="px-4 py-3">
                        <span className={clsx(
                          "px-2 py-0.5 rounded-full text-xs font-semibold",
                          rep.conversionRate >= 20 ? "bg-emerald-100 text-emerald-700" :
                          rep.conversionRate >= 10 ? "bg-amber-100 text-amber-700" :
                          "bg-slate-100 text-slate-600"
                        )}>
                          {rep.conversionRate}%
                        </span>
                      </td>
                      <td className="px-4 py-3 text-slate-500 text-xs">
                        {rep.avgSpeedToLead != null ? formatSpeedToLead(rep.avgSpeedToLead) : "—"}
                      </td>
                    </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>
      </section>
    </div>
  );
}
