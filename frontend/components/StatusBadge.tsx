const CONFIG: Record<string, { label: string; className: string; dot: string; pulse?: boolean }> = {
  waiting: { label: "Waiting", className: "bg-amber-400/15 text-amber-300 ring-1 ring-amber-400/30", dot: "bg-amber-400", pulse: true },
  active: { label: "Live", className: "bg-emerald-400/15 text-emerald-300 ring-1 ring-emerald-400/30", dot: "bg-emerald-400", pulse: true },
  completed: { label: "Finished", className: "bg-violet-400/15 text-violet-300 ring-1 ring-violet-400/30", dot: "bg-violet-400" },
  cancelled: { label: "Cancelled", className: "bg-slate-400/15 text-slate-400 ring-1 ring-slate-400/30", dot: "bg-slate-400" },
};

export default function StatusBadge({ status }: { status: string }) {
  const cfg = CONFIG[status] ?? CONFIG.cancelled;
  return (
    <span className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold uppercase tracking-wide ${cfg.className}`}>
      <span className={`relative flex h-2 w-2 rounded-full ${cfg.dot}`}>
        {cfg.pulse && <span className={`absolute inline-flex h-full w-full animate-ping rounded-full ${cfg.dot} opacity-75`} />}
      </span>
      {cfg.label}
    </span>
  );
}
