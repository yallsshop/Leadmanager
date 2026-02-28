import { useQuery } from "convex/react";
import { api } from "../../convex/_generated/api";
import { X, Phone, Mail, Car, Clock, User, MessageSquare, TrendingUp } from "lucide-react";
import clsx from "clsx";
import { formatEasternFull, formatSpeedToLead, timeAgo } from "../lib/time";

const STATUS_STYLES: Record<string, string> = {
  sold: "bg-emerald-50 text-emerald-700 border-emerald-200",
  pending: "bg-amber-50 text-amber-700 border-amber-200",
  appointment: "bg-blue-50 text-blue-700 border-blue-200",
  future: "bg-purple-50 text-purple-700 border-purple-200",
  archived: "bg-slate-100 text-slate-500 border-slate-200",
  unsold: "bg-rose-50 text-rose-700 border-rose-200",
};

function InfoRow({ label, value }: { label: string; value?: string | null }) {
  if (!value) return null;
  return (
    <div className="flex gap-2 text-sm">
      <span className="text-slate-400 w-28 shrink-0">{label}</span>
      <span className="text-slate-800 font-medium break-all">{value}</span>
    </div>
  );
}

export function DealDrawer({ deal, onClose }: { deal: any; onClose: () => void }) {
  const communications = useQuery(api.communications.listByDeal, { dealId: deal._id });

  const statusStyle = STATUS_STYLES[deal.status?.toLowerCase()] ?? "bg-slate-100 text-slate-700 border-slate-200";
  const buyerName = [deal.buyerFirstName, deal.buyerLastName].filter(Boolean).join(" ") || "Unknown";
  const vehicle = [deal.vehicleYear, deal.vehicleMake, deal.vehicleModel, deal.vehicleTrim].filter(Boolean).join(" ");

  return (
    <>
      {/* Backdrop */}
      <div className="fixed inset-0 bg-slate-900/40 z-40" onClick={onClose} />

      {/* Drawer */}
      <div className="fixed right-0 top-0 bottom-0 w-full max-w-lg bg-white z-50 shadow-2xl flex flex-col overflow-hidden animate-in slide-in-from-right duration-300">
        {/* Header */}
        <div className="px-5 py-4 border-b border-slate-200 flex items-start justify-between shrink-0">
          <div>
            <div className="flex items-center gap-2 mb-1">
              <h2 className="text-lg font-bold text-slate-900">{buyerName}</h2>
              <span className={clsx("px-2 py-0.5 rounded-full text-xs font-semibold border", statusStyle)}>
                {deal.status || "new"}
              </span>
            </div>
            <p className="text-sm text-slate-500">{vehicle || "No vehicle specified"}</p>
          </div>
          <button onClick={onClose} className="p-2 text-slate-400 hover:text-slate-600 hover:bg-slate-100 rounded-lg shrink-0 ml-2">
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Scrollable content */}
        <div className="flex-1 overflow-y-auto">

          {/* Speed to Lead + Activity */}
          <div className="px-5 py-4 border-b border-slate-100 grid grid-cols-2 gap-4">
            <div className="bg-amber-50 rounded-xl p-3">
              <div className="flex items-center gap-1.5 text-amber-600 mb-1">
                <Clock className="w-3.5 h-3.5" />
                <span className="text-xs font-semibold uppercase tracking-wide">Speed to Lead</span>
              </div>
              <p className="text-xl font-bold text-amber-700">{formatSpeedToLead(deal.speedToLeadMinutes)}</p>
            </div>
            <div className="bg-slate-50 rounded-xl p-3">
              <div className="flex items-center gap-1.5 text-slate-500 mb-1">
                <MessageSquare className="w-3.5 h-3.5" />
                <span className="text-xs font-semibold uppercase tracking-wide">Last Activity</span>
              </div>
              <p className="text-xl font-bold text-slate-700">{timeAgo(deal.lastActivityAt)}</p>
            </div>
          </div>

          {/* Buyer Info */}
          <section className="px-5 py-4 border-b border-slate-100">
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-400 mb-3 flex items-center gap-1.5">
              <User className="w-3.5 h-3.5" /> Buyer
            </h3>
            <div className="space-y-2">
              <InfoRow label="Name" value={buyerName} />
              <InfoRow label="Email" value={deal.buyerEmail} />
              <InfoRow label="Phone" value={deal.buyerPrimaryPhone || deal.buyerMobile} />
              <InfoRow label="Address" value={[deal.buyerAddress, deal.buyerCity, deal.buyerState, deal.buyerZip].filter(Boolean).join(", ")} />
            </div>
            {(deal.buyerEmail || deal.buyerPrimaryPhone) && (
              <div className="flex gap-2 mt-3">
                {deal.buyerEmail && (
                  <a href={`mailto:${deal.buyerEmail}`} className="flex items-center gap-1.5 text-xs px-3 py-1.5 bg-indigo-50 text-indigo-700 rounded-lg font-medium hover:bg-indigo-100 transition-colors">
                    <Mail className="w-3.5 h-3.5" /> Email
                  </a>
                )}
                {(deal.buyerPrimaryPhone || deal.buyerMobile) && (
                  <a href={`tel:${deal.buyerPrimaryPhone || deal.buyerMobile}`} className="flex items-center gap-1.5 text-xs px-3 py-1.5 bg-emerald-50 text-emerald-700 rounded-lg font-medium hover:bg-emerald-100 transition-colors">
                    <Phone className="w-3.5 h-3.5" /> Call
                  </a>
                )}
              </div>
            )}
          </section>

          {/* Deal Info */}
          <section className="px-5 py-4 border-b border-slate-100">
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-400 mb-3 flex items-center gap-1.5">
              <TrendingUp className="w-3.5 h-3.5" /> Deal
            </h3>
            <div className="space-y-2">
              <InfoRow label="Type" value={deal.dealType} />
              <InfoRow label="Lead Source" value={deal.leadSource} />
              <InfoRow label="Dealership" value={deal.dealership} />
              <InfoRow label="Assigned To" value={[deal.salesPerson1FirstName, deal.salesPerson1LastName].filter(Boolean).join(" ")} />
              <InfoRow label="Created" value={formatEasternFull(deal.dealCreatedAt)} />
              <InfoRow label="Comments" value={`${deal.totalComments ?? 0} total, ${deal.repCommentCount ?? 0} from reps`} />
            </div>
          </section>

          {/* Vehicle */}
          {vehicle && (
            <section className="px-5 py-4 border-b border-slate-100">
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-400 mb-3 flex items-center gap-1.5">
                <Car className="w-3.5 h-3.5" /> Vehicle
              </h3>
              <div className="space-y-2">
                <InfoRow label="Vehicle" value={vehicle} />
                <InfoRow label="VIN" value={deal.vehicleVin} />
                <InfoRow label="Stock #" value={deal.vehicleStockNumber} />
                <InfoRow label="Condition" value={deal.vehicleCondition} />
                {deal.hasTradeIn && <InfoRow label="Trade-In" value={[deal.tradeYear, deal.tradeMake, deal.tradeModel].filter(Boolean).join(" ") || "Yes"} />}
              </div>
            </section>
          )}

          {/* AI Scores (when available) */}
          {deal.aiTemperature && (
            <section className="px-5 py-4 border-b border-slate-100">
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-400 mb-3">AI Analysis</h3>
              <div className="flex flex-wrap gap-2 mb-2">
                <span className={clsx(
                  "px-2.5 py-1 rounded-full text-xs font-bold uppercase tracking-wide",
                  deal.aiTemperature === "hot" ? "bg-rose-100 text-rose-700" :
                  deal.aiTemperature === "warm" ? "bg-amber-100 text-amber-700" :
                  "bg-blue-100 text-blue-700"
                )}>{deal.aiTemperature}</span>
                {deal.aiDealRank && <span className="px-2.5 py-1 rounded-full text-xs font-bold bg-slate-100 text-slate-700">Rank {deal.aiDealRank}/10</span>}
                {deal.aiHasAppointment && <span className="px-2.5 py-1 rounded-full text-xs font-bold bg-green-100 text-green-700">📅 Appt</span>}
                {deal.aiHasCarSelected && <span className="px-2.5 py-1 rounded-full text-xs font-bold bg-green-100 text-green-700">🚗 Car Selected</span>}
                {deal.aiHasTradeSubmitted && <span className="px-2.5 py-1 rounded-full text-xs font-bold bg-green-100 text-green-700">🔄 Trade In</span>}
              </div>
              {deal.aiTemperatureReason && <p className="text-sm text-slate-600 italic">{deal.aiTemperatureReason}</p>}
            </section>
          )}

          {/* Communications */}
          <section className="px-5 py-4">
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-400 mb-3 flex items-center gap-1.5">
              <MessageSquare className="w-3.5 h-3.5" /> Activity ({communications?.length ?? 0})
            </h3>
            {!communications ? (
              <p className="text-sm text-slate-400">Loading...</p>
            ) : communications.length === 0 ? (
              <p className="text-sm text-slate-400 italic">No comments yet.</p>
            ) : (
              <div className="space-y-3">
                {[...communications].reverse().map((c) => (
                  <div key={c._id} className={clsx(
                    "rounded-xl p-3 text-sm",
                    c.isSystem ? "bg-slate-50 border border-slate-100" : "bg-indigo-50 border border-indigo-100"
                  )}>
                    <div className="flex items-center justify-between mb-1 gap-2">
                      <span className={clsx("font-semibold text-xs", c.isSystem ? "text-slate-500" : "text-indigo-700")}>
                        {c.authorName}
                        {c.isSystem && <span className="ml-1 text-slate-400 font-normal">(system)</span>}
                      </span>
                      <span className="text-[11px] text-slate-400 shrink-0">{timeAgo(c.commentAt)}</span>
                    </div>
                    <p className="text-slate-700 whitespace-pre-wrap leading-relaxed">{c.text}</p>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>
      </div>
    </>
  );
}
