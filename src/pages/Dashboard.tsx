import { useQuery } from "convex/react";
import { api } from "../../convex/_generated/api"; // Force Vite to restart
import { StatCard } from "../components/StatCard";
import { TrendingUp, Clock, Target, Flame, Snowflake, Sun, Users } from "lucide-react";
import clsx from "clsx";

export default function Dashboard() {
  const stats = useQuery(api.deals.stats);
  const deals = useQuery(api.deals.list, { limit: 100 });

  // Compute categorizations in UI for now based on available data
  const hotDeals = deals?.filter((d: any) => d.customerInShowroom || d.status?.toLowerCase() === 'showroom' || d.aiRiskLevel === 'low') || [];
  const warmDeals = deals?.filter((d: any) => !hotDeals.includes(d) && (d.status?.toLowerCase() === 'pending' || d.status?.toLowerCase() === 'contacted')) || [];
  const coldDeals = deals?.filter((d: any) => !hotDeals.includes(d) && !warmDeals.includes(d) && (d.status?.toLowerCase() === 'new' || !d.status)) || [];

  return (
    <div className="p-4 sm:p-6 lg:p-8 w-full max-w-7xl mx-auto space-y-8 animate-in fade-in slide-in-from-bottom-4 duration-500">
      <div>
        <h2 className="text-2xl font-bold text-slate-900 tracking-tight">Overview</h2>
        <p className="text-slate-500 text-sm mt-1">Real-time metrics and pacing for this month.</p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-6">
        <StatCard
          title="Units Sold"
          value={stats?.statusCounts?.['sold'] || 0}
          icon={TrendingUp}
          colorClass="text-emerald-500 bg-emerald-50"
          trend={{ value: "12%", isPositive: true }}
          subtitle="vs last month"
        />
        <StatCard
          title="Pacing to Goal"
          value="85%"
          icon={Target}
          colorClass="text-indigo-500 bg-indigo-50"
          subtitle="Target: 100 units"
        />
        <StatCard
          title="Speed to Lead"
          value="4m 12s"
          icon={Clock}
          colorClass="text-amber-500 bg-amber-50"
          trend={{ value: "1m", isPositive: true }}
          subtitle="Average first response"
        />
        <StatCard
          title="Total Active Deals"
          value={stats?.total || 0}
          icon={Users}
          colorClass="text-blue-500 bg-blue-50"
          subtitle="Across all statuses"
        />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Hot Deals */}
        <DealColumn title="Hot Deals" icon={Flame} colorClass="text-rose-500 bg-rose-50 border-rose-200" deals={hotDeals} />
        
        {/* Warm Deals */}
        <DealColumn title="Warm Deals" icon={Sun} colorClass="text-amber-500 bg-amber-50 border-amber-200" deals={warmDeals} />
        
        {/* Cold Deals */}
        <DealColumn title="Cold Deals" icon={Snowflake} colorClass="text-blue-500 bg-blue-50 border-blue-200" deals={coldDeals} />
      </div>
    </div>
  );
}



// Internal component for the Temperature columns
function DealColumn({ title, icon: Icon, colorClass, deals }: { title: string, icon: any, colorClass: string, deals: any[] }) {
  return (
    <div className="bg-white rounded-2xl shadow-sm border border-slate-200 flex flex-col h-[600px] overflow-hidden">
      <div className={clsx("p-4 border-b flex items-center justify-between", colorClass)}>
        <div className="flex items-center space-x-2">
          <Icon className="w-5 h-5" />
          <h3 className="font-semibold">{title}</h3>
        </div>
        <span className="bg-white/50 px-2 py-0.5 rounded-full text-sm font-bold">
          {deals.length}
        </span>
      </div>
      
      <div className="p-4 overflow-y-auto flex-1 space-y-3 bg-slate-50/50">
        {deals.length === 0 ? (
          <div className="h-full flex flex-col items-center justify-center text-slate-400">
            <p>No deals here</p>
          </div>
        ) : (
          deals.map(deal => (
            <div key={deal._id} className="bg-white p-3 rounded-xl shadow-sm border border-slate-100 hover:border-indigo-200 transition-colors cursor-pointer group">
              <div className="flex justify-between items-start mb-2">
                <span className="font-medium text-sm text-slate-900">
                  {deal.buyerFirstName} {deal.buyerLastName}
                </span>
                <span className="text-xs bg-slate-100 text-slate-600 px-2 py-0.5 rounded-full outline outline-1 outline-slate-200">
                  {deal.status || "new"}
                </span>
              </div>
              <p className="text-xs text-slate-500 mb-2 truncate">
                {deal.vehicleYear} {deal.vehicleMake} {deal.vehicleModel}
              </p>
              <div className="flex justify-between items-center mt-2 pt-2 border-t border-slate-50">
                <span className="text-xs text-slate-400">{deal.leadSource || 'Walk-in'}</span>
                {deal.aiRiskLevel && (
                  <span className={clsx(
                    "text-[10px] uppercase font-bold tracking-wider",
                    deal.aiRiskLevel === 'high' ? 'text-rose-500' : 'text-emerald-500'
                  )}>
                    Risk: {deal.aiRiskLevel}
                  </span>
                )}
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
