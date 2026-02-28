import { useQuery } from "convex/react";
import { api } from "../../convex/_generated/api"; // Force Vite to restart
import { timeAgo, formatEasternShort } from "../lib/time";
import { Search, Filter, Mail, Phone } from "lucide-react";
import clsx from "clsx";

export default function Deals() {
  const deals = useQuery(api.deals.list, { limit: 200 });

  return (
    <div className="p-4 sm:p-6 lg:p-8 w-full max-w-7xl mx-auto space-y-6 animate-in fade-in slide-in-from-bottom-4 duration-500">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-2xl font-bold text-slate-900 tracking-tight">All Deals</h2>
          <p className="text-slate-500 text-sm mt-1">Manage and track your pipeline.</p>
        </div>

        <div className="flex items-center space-x-2">
          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input 
              type="text" 
              placeholder="Search..." 
              className="pl-9 pr-4 py-2 bg-white border border-slate-200 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500 w-full sm:w-64"
            />
          </div>
          <button className="p-2 bg-white border border-slate-200 rounded-lg text-slate-600 hover:bg-slate-50 transition-colors">
            <Filter className="w-4 h-4" />
          </button>
        </div>
      </div>

      <div className="bg-white border border-slate-200 rounded-2xl shadow-sm overflow-hidden overflow-x-auto">
        <table className="w-full text-left text-sm whitespace-nowrap">
          <thead className="bg-slate-50 text-slate-600 uppercase font-semibold text-[11px] tracking-wider border-b border-slate-200">
            <tr>
              <th className="px-6 py-4">Customer</th>
              <th className="px-6 py-4">Vehicle</th>
              <th className="px-6 py-4">Status</th>
              <th className="px-6 py-4">Source</th>
              <th className="px-6 py-4">Assigned To</th>
              <th className="px-6 py-4">Created</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {!deals ? (
               <tr><td colSpan={6} className="px-6 py-8 text-center text-slate-400">Loading deals...</td></tr>
            ) : deals.length === 0 ? (
               <tr><td colSpan={6} className="px-6 py-8 text-center text-slate-400">No deals found</td></tr>
            ) : (
              deals.map((deal: any) => (
                <tr key={deal._id} className="hover:bg-slate-50/50 transition-colors cursor-pointer group">
                  <td className="px-6 py-4">
                    <div className="font-medium text-slate-900 group-hover:text-indigo-600 transition-colors">
                      {deal.buyerFirstName || 'Unknown'} {deal.buyerLastName || ''}
                    </div>
                    <div className="flex items-center space-x-3 mt-1 text-slate-400">
                      {deal.buyerEmail && <Mail className="w-3 h-3" />}
                      {deal.buyerPrimaryPhone && <Phone className="w-3 h-3" />}
                    </div>
                  </td>
                  <td className="px-6 py-4 text-slate-600">
                    {deal.vehicleYear && <span className="mr-1">{deal.vehicleYear}</span>}
                    {deal.vehicleMake && <span className="font-medium text-slate-800">{deal.vehicleMake}</span>}
                    {deal.vehicleModel && <span className="ml-1">{deal.vehicleModel}</span>}
                    {!deal.vehicleYear && !deal.vehicleMake && <span className="text-slate-400 italic">No vehicle specified</span>}
                  </td>
                  <td className="px-6 py-4">
                    <span className={clsx(
                      "px-2.5 py-1 rounded-full text-xs font-medium border",
                      deal.status?.toLowerCase() === 'sold' ? "bg-emerald-50 text-emerald-700 border-emerald-200" :
                      deal.status?.toLowerCase() === 'pending' ? "bg-amber-50 text-amber-700 border-amber-200" :
                      "bg-slate-100 text-slate-700 border-slate-200"
                    )}>
                      {deal.status || 'New'}
                    </span>
                  </td>
                  <td className="px-6 py-4 text-slate-500">
                    {deal.leadSource || '-'}
                  </td>
                  <td className="px-6 py-4">
                    <div className="flex items-center space-x-2">
                       <div className="w-6 h-6 rounded-full bg-indigo-100 flex items-center justify-center text-indigo-700 font-bold text-[10px]">
                         {(deal.salesPerson1FirstName?.[0] || 'U')}
                       </div>
                       <span className="text-slate-600">{deal.salesPerson1FirstName || 'Unassigned'}</span>
                    </div>
                  </td>
                  <td className="px-6 py-4 text-slate-500 text-xs text-right sm:text-left" title={formatEasternShort(deal.dealCreatedAt)}>
                    {timeAgo(deal.dealCreatedAt ?? deal._creationTime)}
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
