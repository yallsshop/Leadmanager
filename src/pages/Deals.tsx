import { useState } from "react";
import { useQuery } from "convex/react";
import { api } from "../../convex/_generated/api";
import { timeAgo, formatEasternShort, formatSpeedToLead } from "../lib/time";
import { Search, Activity, Clock, ChevronDown, ChevronUp } from "lucide-react";
import clsx from "clsx";
import { DealDrawer } from "../components/DealDrawer";
import { useStore, MY_EMAIL } from "../store/useStore";
import { applyGlobalFilters, isSold, isFuture, isActive } from "../lib/filters";

type SortKey = "lastActivityAt" | "dealCreatedAt" | "speedToLeadMinutes";
type StatusTab = "active" | "sold" | "future";

const STATUS_STYLES: Record<string, string> = {
  sold:        "bg-emerald-50 text-emerald-700 border-emerald-200",
  closed_won:  "bg-emerald-50 text-emerald-700 border-emerald-200",
  pending:     "bg-amber-50  text-amber-700  border-amber-200",
  appointment: "bg-blue-50   text-blue-700   border-blue-200",
  future:      "bg-purple-50 text-purple-700 border-purple-200",
  archived:    "bg-slate-100 text-slate-500  border-slate-200",
  unsold:      "bg-rose-50   text-rose-700   border-rose-200",
};

const TABS: { key: StatusTab; label: string }[] = [
  { key: "active", label: "Active"  },
  { key: "sold",   label: "Sold"    },
  { key: "future", label: "Future"  },
];

function matchesTab(status: string | undefined, tab: StatusTab): boolean {
  if (tab === "sold")   return isSold(status);
  if (tab === "future") return isFuture(status);
  return isActive(status);
}

export default function Deals() {
  const deals = useQuery(api.deals.list, { limit: 500 });
  const [search, setSearch] = useState("");
  const [sortKey, setSortKey] = useState<SortKey>("lastActivityAt");
  const [sortAsc, setSortAsc] = useState(false);
  const [selectedDeal, setSelectedDeal] = useState<any>(null);
  const [statusTab, setStatusTab] = useState<StatusTab>("active");
  const { myDealsMode, conditionFilter, brandFilter } = useStore();

  const toggleSort = (key: SortKey) => {
    if (sortKey === key) setSortAsc((a) => !a);
    else { setSortKey(key); setSortAsc(false); }
  };

  const filtered = applyGlobalFilters(
    (deals ?? []).filter((d: any) => {
      if (!matchesTab(d.status, statusTab)) return false;
      if (myDealsMode && d.salesPerson1Email?.toLowerCase() !== MY_EMAIL) return false;
      if (!search) return true;
      const q = search.toLowerCase();
      return (
        [d.buyerFirstName, d.buyerLastName, d.buyerEmail, d.buyerPrimaryPhone,
         d.vehicleMake, d.vehicleModel, d.leadSource, d.salesPerson1FirstName]
          .some((v) => v?.toLowerCase().includes(q))
      );
    })
    .sort((a: any, b: any) => {
      const av = sortKey === "lastActivityAt"
        ? (a.lastActivityAt ?? a.dealCreatedAt ?? 0)
        : (a[sortKey] ?? 0);
      const bv = sortKey === "lastActivityAt"
        ? (b.lastActivityAt ?? b.dealCreatedAt ?? 0)
        : (b[sortKey] ?? 0);
      return sortAsc ? av - bv : bv - av;
    }),
    conditionFilter,
    brandFilter
  );

  const SortHeader = ({ label, k, className }: { label: string; k: SortKey; className?: string }) => (
    <th
      className={clsx("px-4 py-3 cursor-pointer select-none hover:bg-slate-100 transition-colors", className)}
      onClick={() => toggleSort(k)}
    >
      <div className="flex items-center gap-1">
        {label}
        {sortKey === k ? (sortAsc ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />) : null}
      </div>
    </th>
  );

  return (
    <div className="p-4 lg:p-6 space-y-4 max-w-7xl mx-auto">
      <div className="flex items-center justify-between gap-3 flex-wrap">
        <div>
          <h2 className="text-xl font-bold text-slate-900">{myDealsMode ? "My Leads" : "All Leads"}</h2>
          <p className="text-slate-400 text-xs mt-0.5">{filtered.length} deals</p>
        </div>

        {/* Status tabs */}
        <div className="flex items-center border border-slate-200 rounded-lg bg-slate-50 p-0.5 gap-0.5">
          {TABS.map(({ key, label }) => {
            // Count for each tab (ignoring search but respecting rep/global filters)
            const tabCount = applyGlobalFilters(
              (deals ?? []).filter((d: any) => {
                if (!matchesTab(d.status, key)) return false;
                if (myDealsMode && d.salesPerson1Email?.toLowerCase() !== MY_EMAIL) return false;
                return true;
              }),
              conditionFilter,
              brandFilter
            ).length;

            return (
              <button
                key={key}
                onClick={() => setStatusTab(key)}
                className={clsx(
                  "px-3 py-1.5 rounded-md text-xs font-semibold transition-all",
                  statusTab === key
                    ? "bg-white text-slate-900 shadow-sm border border-slate-200"
                    : "text-slate-400 hover:text-slate-600"
                )}
              >
                {label}
                <span className={clsx(
                  "ml-1.5 px-1.5 py-0.5 rounded-full text-[10px]",
                  statusTab === key ? "bg-indigo-100 text-indigo-700" : "bg-slate-200 text-slate-500"
                )}>
                  {tabCount}
                </span>
              </button>
            );
          })}
        </div>

        <div className="relative flex-1 min-w-[200px] max-w-xs">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search name, vehicle, rep..."
            className="pl-9 pr-4 py-2 bg-white border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 w-full"
          />
        </div>
      </div>

      <div className="bg-white border border-slate-200 rounded-2xl shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-50 text-slate-500 text-[11px] font-semibold uppercase tracking-wider border-b border-slate-200">
              <tr>
                <th className="px-4 py-3">Customer</th>
                <th className="px-4 py-3 hidden sm:table-cell">Vehicle</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3 hidden md:table-cell">Last Comment</th>
                <SortHeader label="Activity" k="lastActivityAt" className="hidden lg:table-cell" />
                <SortHeader label="Created"  k="dealCreatedAt"  className="hidden lg:table-cell" />
                <SortHeader label="Speed"    k="speedToLeadMinutes" className="hidden xl:table-cell" />
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {!deals ? (
                <tr><td colSpan={7} className="px-4 py-10 text-center text-slate-400">Loading...</td></tr>
              ) : filtered.length === 0 ? (
                <tr><td colSpan={7} className="px-4 py-10 text-center text-slate-400">No deals found</td></tr>
              ) : (
                filtered.map((deal: any) => {
                  const statusStyle = STATUS_STYLES[deal.status?.toLowerCase()] ?? "bg-slate-100 text-slate-700 border-slate-200";
                  const lastComment = deal.rawData?.comments?.slice(-1)?.[0];
                  return (
                    <tr
                      key={deal._id}
                      onClick={() => setSelectedDeal(deal)}
                      className="hover:bg-indigo-50/40 transition-colors cursor-pointer group"
                    >
                      <td className="px-4 py-3">
                        <div className="font-semibold text-slate-900 group-hover:text-indigo-700 transition-colors text-sm">
                          {deal.buyerFirstName || "Unknown"} {deal.buyerLastName || ""}
                        </div>
                        <div className="text-xs text-slate-400 mt-0.5 truncate max-w-[140px]">
                          {deal.leadSource || deal.dealType || "—"}
                        </div>
                      </td>
                      <td className="px-4 py-3 text-slate-600 text-sm hidden sm:table-cell">
                        <span className="font-medium text-slate-800">{deal.vehicleMake}</span>
                        {deal.vehicleModel ? ` ${deal.vehicleModel}` : ""}
                        {deal.vehicleYear ? <span className="text-slate-400 ml-1 text-xs">{deal.vehicleYear}</span> : null}
                        {!deal.vehicleMake && <span className="text-slate-300 italic text-xs">No vehicle</span>}
                      </td>
                      <td className="px-4 py-3">
                        <span className={clsx("px-2 py-0.5 rounded-full text-xs font-medium border", statusStyle)}>
                          {deal.status || "new"}
                        </span>
                      </td>
                      <td className="px-4 py-3 hidden md:table-cell max-w-[240px]">
                        {lastComment ? (
                          <div>
                            <p className="text-xs text-slate-600 truncate leading-relaxed">{lastComment.text?.slice(0, 90)}{lastComment.text?.length > 90 ? "…" : ""}</p>
                            <p className="text-[11px] text-slate-400 mt-0.5">{lastComment.created_by_name} · {timeAgo(deal.lastActivityAt)}</p>
                          </div>
                        ) : <span className="text-xs text-slate-300 italic">No comments</span>}
                      </td>
                      <td className="px-4 py-3 hidden lg:table-cell">
                        <div className="flex items-center gap-1 text-xs text-slate-500">
                          <Activity className="w-3 h-3" />
                          {timeAgo(deal.lastActivityAt)}
                        </div>
                      </td>
                      <td className="px-4 py-3 text-xs text-slate-400 hidden lg:table-cell">
                        {formatEasternShort(deal.dealCreatedAt)}
                      </td>
                      <td className="px-4 py-3 hidden xl:table-cell">
                        <div className="flex items-center gap-1 text-xs text-amber-600">
                          <Clock className="w-3 h-3" />
                          {formatSpeedToLead(deal.speedToLeadMinutes)}
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {selectedDeal && <DealDrawer deal={selectedDeal} onClose={() => setSelectedDeal(null)} />}
    </div>
  );
}
