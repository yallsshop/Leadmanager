import { useState, useMemo } from "react";
import { useQuery, useMutation, useAction } from "convex/react";
import { api } from "../../convex/_generated/api";
import { MY_EMAIL } from "../store/useStore";
import {
  Sparkles, Phone, Mail, MessageSquare, Link2, Voicemail,
  RefreshCw, RefreshCcw, ChevronDown, ChevronUp, Check,
  X, Copy, CheckCheck, AlertCircle, Clock, Loader2
} from "lucide-react";
import clsx from "clsx";

// ── Constants ──────────────────────────────────────────────

const PRIORITY_META = {
  urgent: { label: "URGENT", bar: "bg-rose-500",    badge: "bg-rose-100 text-rose-700 border-rose-200",    border: "border-l-rose-500"  },
  high:   { label: "HIGH",   bar: "bg-amber-500",   badge: "bg-amber-100 text-amber-700 border-amber-200", border: "border-l-amber-500" },
  medium: { label: "MED",    bar: "bg-blue-500",    badge: "bg-blue-100 text-blue-600 border-blue-200",    border: "border-l-blue-400"  },
  low:    { label: "LOW",    bar: "bg-slate-400",   badge: "bg-slate-100 text-slate-500 border-slate-200", border: "border-l-slate-300" },
} as const;

const TYPE_META: Record<string, { icon: React.ElementType; label: string; color: string }> = {
  call:      { icon: Phone,       label: "Call",       color: "text-emerald-600 bg-emerald-50" },
  email:     { icon: Mail,        label: "Email",      color: "text-indigo-600  bg-indigo-50"  },
  sms:       { icon: MessageSquare,label:"Text",       color: "text-violet-600  bg-violet-50"  },
  linkedin:  { icon: Link2,       label: "LinkedIn",   color: "text-blue-600    bg-blue-50"    },
  voicemail: { icon: Voicemail,   label: "Voicemail",  color: "text-amber-600   bg-amber-50"   },
  follow_up: { icon: RefreshCw,   label: "Follow-up",  color: "text-slate-600   bg-slate-100"  },
  recycle:   { icon: RefreshCcw,  label: "Recycle",    color: "text-rose-600    bg-rose-50"    },
};

const PRIORITY_ORDER: Record<string, number> = { urgent: 0, high: 1, medium: 2, low: 3 };

// ── Task Card ───────────────────────────────────────────────

function TaskCard({ task }: { task: any }) {
  const [expanded, setExpanded] = useState(false);
  const [draftLoading, setDraftLoading] = useState<"email" | "sms" | null>(null);
  const [copied, setCopied] = useState(false);

  const markDone    = useMutation(api.tasks.markDone);
  const dismiss     = useMutation(api.tasks.dismiss);
  const genDraft    = useAction(api.tasks.generateDraft);

  const p = PRIORITY_META[task.priority as keyof typeof PRIORITY_META] ?? PRIORITY_META.low;
  const t = TYPE_META[task.taskType] ?? TYPE_META.follow_up;
  const TypeIcon = t.icon;

  const handleDraft = async (type: "email" | "sms") => {
    setDraftLoading(type);
    try {
      await genDraft({ taskId: task._id, draftType: type });
    } finally {
      setDraftLoading(null);
    }
  };

  const handleCopy = () => {
    if (!task.aiDraft) return;
    navigator.clipboard.writeText(task.aiDraft);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className={clsx(
      "bg-white rounded-xl border border-slate-200 shadow-sm border-l-4 transition-all",
      p.border
    )}>
      {/* Collapsed row */}
      <div
        className="flex items-start gap-3 p-4 cursor-pointer select-none"
        onClick={() => setExpanded((e) => !e)}
      >
        {/* Priority bar accent + type icon */}
        <div className={clsx("flex-shrink-0 w-9 h-9 rounded-lg flex items-center justify-center text-sm font-bold", t.color)}>
          <TypeIcon className="w-4 h-4" />
        </div>

        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 flex-wrap mb-0.5">
            <span className={clsx("text-[10px] font-bold px-1.5 py-0.5 rounded border", p.badge)}>
              {p.label}
            </span>
            <span className="text-[11px] text-slate-400 font-medium">{t.label}</span>
            <span className="text-[11px] text-slate-300">·</span>
            <span className="text-[11px] text-slate-500 font-medium truncate">{task.dealership}</span>
          </div>
          <p className="font-semibold text-slate-900 text-sm leading-snug truncate">{task.title}</p>
          <p className="text-xs text-slate-500 mt-0.5 truncate">
            {task.buyerName} &nbsp;·&nbsp; {task.vehicleSummary}
          </p>
        </div>

        <div className="flex-shrink-0 flex items-center gap-2">
          {task.dueText && (
            <div className="hidden sm:flex items-center gap-1 text-[11px] text-slate-400">
              <Clock className="w-3 h-3" />
              {task.dueText}
            </div>
          )}
          <button
            onClick={(e) => { e.stopPropagation(); markDone({ taskId: task._id }); }}
            className="flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold rounded-lg bg-emerald-50 text-emerald-700 hover:bg-emerald-100 transition-colors border border-emerald-200"
          >
            <Check className="w-3 h-3" /> Done
          </button>
          {expanded ? <ChevronUp className="w-4 h-4 text-slate-400" /> : <ChevronDown className="w-4 h-4 text-slate-400" />}
        </div>
      </div>

      {/* Expanded detail */}
      {expanded && (
        <div className="px-4 pb-4 space-y-4 border-t border-slate-100">
          {/* Description */}
          <p className="text-sm text-slate-700 leading-relaxed pt-3">{task.description}</p>

          {/* Reasoning */}
          {task.reasoning && (
            <div className="flex items-start gap-2 bg-amber-50 border border-amber-100 rounded-lg px-3 py-2">
              <AlertCircle className="w-4 h-4 text-amber-500 flex-shrink-0 mt-0.5" />
              <p className="text-xs text-amber-800 leading-relaxed">{task.reasoning}</p>
            </div>
          )}

          {/* Suggested Steps */}
          {task.suggestedSteps?.length > 0 && (
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-slate-400 mb-2">Suggested Steps</p>
              <ol className="space-y-1.5">
                {task.suggestedSteps.map((step: string, i: number) => (
                  <li key={i} className="flex items-start gap-2 text-sm text-slate-700">
                    <span className="flex-shrink-0 w-5 h-5 rounded-full bg-indigo-100 text-indigo-700 text-[11px] font-bold flex items-center justify-center mt-0.5">
                      {i + 1}
                    </span>
                    {step}
                  </li>
                ))}
              </ol>
            </div>
          )}

          {/* Draft Generation */}
          <div className="space-y-3">
            <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">Generate Outreach</p>
            <div className="flex gap-2 flex-wrap">
              <button
                onClick={() => handleDraft("email")}
                disabled={!!draftLoading}
                className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg bg-indigo-50 text-indigo-700 hover:bg-indigo-100 border border-indigo-200 disabled:opacity-50 transition-colors"
              >
                {draftLoading === "email" ? <Loader2 className="w-3 h-3 animate-spin" /> : <Mail className="w-3 h-3" />}
                {draftLoading === "email" ? "Writing…" : "Email Draft"}
              </button>
              <button
                onClick={() => handleDraft("sms")}
                disabled={!!draftLoading}
                className="flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg bg-violet-50 text-violet-700 hover:bg-violet-100 border border-violet-200 disabled:opacity-50 transition-colors"
              >
                {draftLoading === "sms" ? <Loader2 className="w-3 h-3 animate-spin" /> : <MessageSquare className="w-3 h-3" />}
                {draftLoading === "sms" ? "Writing…" : "Text Draft"}
              </button>
            </div>

            {/* Draft output */}
            {task.aiDraft && (
              <div className="space-y-1">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] text-slate-400 font-medium">
                    {task.aiDraftType === "sms" ? "Text message draft" : "Email draft"}
                  </span>
                  <button
                    onClick={handleCopy}
                    className="flex items-center gap-1 text-[11px] text-slate-500 hover:text-slate-700 transition-colors"
                  >
                    {copied ? <CheckCheck className="w-3 h-3 text-emerald-500" /> : <Copy className="w-3 h-3" />}
                    {copied ? "Copied!" : "Copy"}
                  </button>
                </div>
                <pre className="text-xs text-slate-700 bg-slate-50 border border-slate-200 rounded-lg p-3 whitespace-pre-wrap font-sans leading-relaxed max-h-48 overflow-y-auto">
                  {task.aiDraft}
                </pre>
              </div>
            )}
          </div>

          {/* Actions */}
          <div className="flex gap-2 pt-1 border-t border-slate-100">
            <button
              onClick={() => markDone({ taskId: task._id })}
              className="flex items-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-lg bg-emerald-600 text-white hover:bg-emerald-700 transition-colors"
            >
              <Check className="w-3.5 h-3.5" /> Mark Done
            </button>
            <button
              onClick={() => dismiss({ taskId: task._id })}
              className="flex items-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-lg bg-slate-100 text-slate-600 hover:bg-slate-200 transition-colors"
            >
              <X className="w-3.5 h-3.5" /> Dismiss
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

// ── Priority Group ──────────────────────────────────────────

function PriorityGroup({ priority, tasks }: { priority: string; tasks: any[] }) {
  const p = PRIORITY_META[priority as keyof typeof PRIORITY_META];
  if (!tasks.length) return null;

  return (
    <section className="space-y-3">
      <div className="flex items-center gap-2">
        <div className={clsx("w-2 h-2 rounded-full", p.bar)} />
        <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500">{p.label}</h3>
        <span className="text-xs text-slate-400">({tasks.length})</span>
      </div>
      <div className="space-y-2">
        {tasks.map((task) => <TaskCard key={task._id} task={task} />)}
      </div>
    </section>
  );
}

// ── Main Page ───────────────────────────────────────────────

export default function Tasks() {
  const tasks     = useQuery(api.tasks.listForRep, { repEmail: MY_EMAIL }) ?? [];
  const doneTasks = useQuery(api.tasks.listDoneForRep, { repEmail: MY_EMAIL }) ?? [];
  const repDebug  = useQuery(api.tasks.debugRepData, {});
  const generate  = useAction(api.tasks.generateForRep);

  const [isGenerating, setIsGenerating] = useState(false);
  const [generateError, setGenerateError] = useState<string | null>(null);
  const [lastGenResult, setLastGenResult] = useState<number | null>(null);
  const [showDone, setShowDone] = useState(false);

  const grouped = useMemo(() => {
    const sorted = [...tasks].sort((a, b) => {
      const pa = PRIORITY_ORDER[a.priority] ?? 4;
      const pb = PRIORITY_ORDER[b.priority] ?? 4;
      if (pa !== pb) return pa - pb;
      return b.priorityScore - a.priorityScore;
    });

    const out: Record<string, any[]> = { urgent: [], high: [], medium: [], low: [] };
    for (const t of sorted) {
      const p = t.priority as keyof typeof out;
      if (out[p]) out[p].push(t); else out.low.push(t);
    }
    return out;
  }, [tasks]);

  const handleGenerate = async () => {
    setIsGenerating(true);
    setGenerateError(null);
    setLastGenResult(null);
    try {
      const result = await generate({ repEmail: MY_EMAIL });
      const r = result as any;
      setLastGenResult(r.tasksCreated ?? 0);
      if ((r.dealsFound ?? r.tasksCreated ?? 1) === 0) {
        setGenerateError("No active deals found for your account. Make sure your deals are assigned to 'Tyler Nicheols' or 'tnicheols'.");
      }
    } catch (e: any) {
      setGenerateError(e.message ?? "Generation failed");
    } finally {
      setIsGenerating(false);
    }
  };

  const totalPending = tasks.length;
  const urgentCount  = grouped.urgent.length;

  return (
    <div className="p-4 sm:p-6 lg:p-8 w-full max-w-3xl mx-auto space-y-6">
      {/* Header */}
      <div className="flex items-start justify-between gap-4 flex-wrap">
        <div>
          <h2 className="text-2xl font-bold text-slate-900 tracking-tight">My Tasks</h2>
          <p className="text-slate-500 text-sm mt-1">
            AI-generated action list for your active deals
            {totalPending > 0 && (
              <span className="ml-2">
                — <span className="font-semibold text-slate-700">{totalPending} pending</span>
                {urgentCount > 0 && (
                  <span className="ml-1 text-rose-600 font-semibold">({urgentCount} urgent)</span>
                )}
              </span>
            )}
          </p>
        </div>

        <button
          onClick={handleGenerate}
          disabled={isGenerating}
          className={clsx(
            "flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-semibold transition-all shadow-sm",
            isGenerating
              ? "bg-indigo-400 text-white cursor-not-allowed"
              : "bg-indigo-600 text-white hover:bg-indigo-700"
          )}
        >
          {isGenerating
            ? <><Loader2 className="w-4 h-4 animate-spin" /> Analyzing deals…</>
            : <><Sparkles className="w-4 h-4" /> Generate AI Tasks</>
          }
        </button>
      </div>

      {/* Status messages */}
      {generateError && (
        <div className="flex items-center gap-2 bg-rose-50 border border-rose-200 text-rose-700 rounded-xl px-4 py-3 text-sm">
          <AlertCircle className="w-4 h-4 flex-shrink-0" />
          {generateError}
        </div>
      )}
      {lastGenResult !== null && (
        <div className="flex items-center gap-2 bg-emerald-50 border border-emerald-200 text-emerald-700 rounded-xl px-4 py-3 text-sm">
          <Check className="w-4 h-4 flex-shrink-0" />
          Generated {lastGenResult} tasks from your active deals.
        </div>
      )}

      {/* Empty state */}
      {totalPending === 0 && !isGenerating && lastGenResult === null && (
        <div className="text-center py-16 space-y-4">
          <div className="w-16 h-16 bg-slate-100 rounded-2xl flex items-center justify-center mx-auto">
            <Sparkles className="w-8 h-8 text-slate-300" />
          </div>
          <div>
            <p className="font-semibold text-slate-700">No tasks yet</p>
            <p className="text-sm text-slate-400 mt-1">Click "Generate AI Tasks" to analyze your active deals and create a prioritized action list.</p>
          </div>
        </div>
      )}

      {/* Debug: show rep data when 0 tasks returned after generation */}
      {lastGenResult === 0 && repDebug && repDebug.length > 0 && (
        <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 space-y-2">
          <p className="text-xs font-bold text-slate-500 uppercase tracking-wider">Rep names found in database (top 20):</p>
          <p className="text-xs text-slate-400">Looking for: email=tnicheols@collinsautogroup.com or firstName=tyler/tnicheols</p>
          <div className="space-y-1 max-h-48 overflow-y-auto">
            {repDebug.map((r, i) => (
              <div key={i} className="text-xs font-mono bg-white border border-slate-100 rounded px-2 py-1 text-slate-700">
                email={r.email ?? "null"} | first={r.firstName ?? "null"} | last={r.lastName ?? "null"} | name={r.name ?? "null"} ({r.count})
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Grouped task lists */}
      {(["urgent", "high", "medium", "low"] as const).map((p) => (
        <PriorityGroup key={p} priority={p} tasks={grouped[p]} />
      ))}

      {/* Completed tasks toggle */}
      {doneTasks.length > 0 && (
        <div className="pt-2 border-t border-slate-100">
          <button
            onClick={() => setShowDone((s) => !s)}
            className="text-xs text-slate-400 hover:text-slate-600 flex items-center gap-1 transition-colors"
          >
            {showDone ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />}
            {doneTasks.length} completed task{doneTasks.length !== 1 ? "s" : ""}
          </button>
          {showDone && (
            <div className="mt-3 space-y-2 opacity-60">
              {doneTasks.map((task) => (
                <div key={task._id} className="flex items-center gap-3 bg-white border border-slate-200 rounded-xl px-4 py-3">
                  <Check className="w-4 h-4 text-emerald-500 flex-shrink-0" />
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium text-slate-500 line-through truncate">{task.title}</p>
                    <p className="text-xs text-slate-400 truncate">{task.buyerName} · {task.vehicleSummary}</p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
