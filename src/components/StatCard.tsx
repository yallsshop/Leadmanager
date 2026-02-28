import type { LucideIcon } from "lucide-react";
import clsx from "clsx";

interface StatCardProps {
  title: string;
  value: string | number;
  icon: LucideIcon;
  trend?: {
    value: string;
    isPositive: boolean;
  };
  subtitle?: string;
  colorClass?: string;
}

export function StatCard({ title, value, icon: Icon, trend, subtitle, colorClass = "text-indigo-500 bg-indigo-50" }: StatCardProps) {
  return (
    <div className="bg-white rounded-2xl p-6 shadow-sm border border-slate-100 flex flex-col hover:shadow-md transition-shadow">
      <div className="flex items-start justify-between mb-4">
        <div className={clsx("p-3 rounded-xl", colorClass)}>
          <Icon className="w-6 h-6" />
        </div>
        {trend && (
          <span className={clsx(
            "text-sm font-semibold px-2 py-1 rounded-full",
            trend.isPositive ? "bg-green-50 text-green-700" : "bg-rose-50 text-rose-700"
          )}>
            {trend.isPositive ? "+" : "-"}{trend.value}
          </span>
        )}
      </div>
      <h3 className="text-slate-500 font-medium text-sm mb-1">{title}</h3>
      <div className="text-3xl font-bold text-slate-900">{value}</div>
      {subtitle && (
        <p className="text-xs text-slate-400 mt-2 font-medium">{subtitle}</p>
      )}
    </div>
  );
}
