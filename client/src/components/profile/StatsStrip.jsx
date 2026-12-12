import React from "react";
import { Flame, CheckCircle2, Trophy, ListTodo, AlertTriangle, CalendarDays } from "../icons";

/** One number as a small colour card (same family as the task cards). */
function Stat({ icon: Icon, value, label, tone, accent }) {
  return (
    <div className={`st-card st-card-${tone} flex min-w-0 flex-col gap-2 !rounded-[1.25rem] !px-3.5 !py-3`}>
      <span className="flex items-center justify-between gap-2">
        <span className={`text-[1.5rem] font-medium leading-none tracking-tight tabular-nums ${accent || ""}`}>{value}</span>
        <span className="st-round st-round-white h-7 w-7 text-[#1c1c1e]" aria-hidden="true">
          <Icon size={14} strokeWidth={2.2} />
        </span>
      </span>
      <span className="st-sub truncate text-[11.5px] font-semibold">{label}</span>
    </div>
  );
}

/**
 * Streaks from the server plus counts from the reminders on this device.
 * `counts` = { done, pending, overdue, week, rate } (rate is 0-100 or null). Shows dashes while loading.
 */
export default function StatsStrip({ stats, counts }) {
  const v = (n) => (typeof n === "number" ? n : "–");
  const rate = counts?.rate;
  return (
    <div>
      <div className="grid grid-cols-3 gap-2">
        <Stat icon={Flame} value={v(stats?.streak)} label="Day streak" tone="lime" />
        <Stat icon={Trophy} value={v(stats?.best_streak)} label="Best streak" tone="lav" />
        <Stat icon={CheckCircle2} value={v(stats?.completed_today)} label="Done today" tone="ink" />
        <Stat icon={ListTodo} value={v(counts?.pending)} label="Pending" tone="grey" />
        <Stat icon={CalendarDays} value={v(counts?.week)} label="This week" tone="grey" />
        <Stat icon={AlertTriangle} value={v(counts?.overdue)} label="Overdue" tone="grey" accent={counts?.overdue ? "text-rose-600" : ""} />
      </div>
      {typeof rate === "number" && (
        <div className="mt-2 rounded-[1.25rem] bg-[color:var(--st-grey)] p-3">
          <div className="mb-2 flex items-baseline justify-between text-[12px] font-semibold text-slate-600">
            <span>Completion rate</span>
            <span className="text-[13px] text-slate-900 tabular-nums">{rate}% · {v(counts?.done)} done</span>
          </div>
          <div className="h-2.5 overflow-hidden rounded-full bg-white" role="progressbar" aria-label="Completion rate" aria-valuemin={0} aria-valuemax={100} aria-valuenow={rate}>
            <span className="st-stripes block h-full rounded-full bg-[color:var(--st-lime-deep)]" style={{ width: `${Math.max(rate, 3)}%` }} />
          </div>
        </div>
      )}
    </div>
  );
}
