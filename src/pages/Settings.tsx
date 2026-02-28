import { useStore } from "../store/useStore";
import type { DealerGoal } from "../store/useStore";
import { Target, User, Building2 } from "lucide-react";
import clsx from "clsx";

const DEALERS: { key: keyof ReturnType<typeof useStore.getState>["goals"]; label: string; color: string }[] = [
  { key: "personal", label: "My Goals (Tyler Nicheols)",  color: "border-indigo-200 bg-indigo-50/50" },
  { key: "ford",     label: "Collins Ford",               color: "border-blue-200 bg-blue-50/50"    },
  { key: "lincoln",  label: "Collins Lincoln",            color: "border-slate-200 bg-slate-50/50"  },
  { key: "nissan",   label: "Collins Nissan",             color: "border-rose-200 bg-rose-50/50"    },
];

function GoalCard({
  label,
  color,
  goal,
  onChange,
}: {
  label: string;
  color: string;
  goal: DealerGoal;
  onChange: (field: keyof DealerGoal, value: number) => void;
}) {
  return (
    <div className={clsx("rounded-2xl border p-5 space-y-4", color)}>
      <div className="flex items-center gap-2">
        <Target className="w-4 h-4 text-slate-500" />
        <span className="font-semibold text-slate-800 text-sm">{label}</span>
      </div>
      <div className="grid grid-cols-2 gap-4">
        <div>
          <label className="block text-xs font-medium text-slate-500 mb-1">Monthly Leads Goal</label>
          <input
            type="number"
            min={0}
            value={goal.monthlyLeads || ""}
            onChange={(e) => onChange("monthlyLeads", Number(e.target.value))}
            placeholder="e.g. 50"
            className="w-full px-3 py-2 rounded-lg border border-slate-200 bg-white text-sm focus:outline-none focus:ring-2 focus:ring-indigo-400"
          />
        </div>
        <div>
          <label className="block text-xs font-medium text-slate-500 mb-1">Monthly Sales Goal</label>
          <input
            type="number"
            min={0}
            value={goal.monthlySales || ""}
            onChange={(e) => onChange("monthlySales", Number(e.target.value))}
            placeholder="e.g. 10"
            className="w-full px-3 py-2 rounded-lg border border-slate-200 bg-white text-sm focus:outline-none focus:ring-2 focus:ring-indigo-400"
          />
        </div>
      </div>
      {(goal.monthlyLeads > 0 || goal.monthlySales > 0) && (
        <p className="text-xs text-slate-400">
          {goal.monthlyLeads > 0 && <span>{goal.monthlyLeads} leads/mo</span>}
          {goal.monthlyLeads > 0 && goal.monthlySales > 0 && <span> · </span>}
          {goal.monthlySales > 0 && <span>{goal.monthlySales} sales/mo</span>}
          {goal.monthlyLeads > 0 && goal.monthlySales > 0 && (
            <span> · {Math.round((goal.monthlySales / goal.monthlyLeads) * 100)}% target conv.</span>
          )}
        </p>
      )}
    </div>
  );
}

export default function Settings() {
  const { goals, setGoal } = useStore();

  return (
    <div className="p-4 sm:p-6 lg:p-8 w-full max-w-3xl mx-auto space-y-8">
      <div>
        <h2 className="text-2xl font-bold text-slate-900 tracking-tight">Settings</h2>
        <p className="text-slate-500 text-sm mt-1">Set monthly goals for yourself and each dealership.</p>
      </div>

      {/* Goals */}
      <section className="space-y-4">
        <div className="flex items-center gap-2">
          <User className="w-4 h-4 text-slate-400" />
          <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-400">Monthly Goals</h3>
        </div>
        <div className="space-y-4">
          {DEALERS.map(({ key, label, color }) => (
            <GoalCard
              key={key}
              label={label}
              color={color}
              goal={goals[key]}
              onChange={(field, value) => setGoal(key, field, value)}
            />
          ))}
        </div>
      </section>

      <section className="rounded-2xl border border-slate-200 bg-white p-5">
        <div className="flex items-center gap-2 mb-3">
          <Building2 className="w-4 h-4 text-slate-400" />
          <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-400">About</h3>
        </div>
        <p className="text-sm text-slate-500">
          Goals are saved locally in your browser. They're used to display progress on the dashboard.
          Changes take effect immediately.
        </p>
      </section>
    </div>
  );
}
