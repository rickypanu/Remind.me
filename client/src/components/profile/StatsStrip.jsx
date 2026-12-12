import React from "react";
import { Flame, CheckCircle2, Trophy } from "../icons";

/** One number as a small colour card (same family as the task cards). */
function Stat({ icon: Icon, value, label, tone }) {
  return (
    <div className={`st-card st-card-${tone} flex flex-col gap-3 !rounded-[1.5rem] !p-4`}>
      <span className="st-round st-round-white h-10 w-10 text-[#1c1c1e]" aria-hidden="true">
        <Icon size={19} strokeWidth={2} />
      </span>
      <span className="min-w-0 text-left">
        <span className="block text-[1.75rem] font-medium leading-none tracking-tight tabular-nums">{value}</span>
        <span className="st-sub mt-1.5 block text-[12px] font-semibold">{label}</span>
      </span>
    </div>
  );
}

/** Current streak, best streak and today's completions. Shows dashes while the numbers load or are unavailable. */
export default function StatsStrip({ stats }) {
  const v = (n) => (typeof n === "number" ? n : "–");
  return (
    <div className="grid grid-cols-3 gap-2 sm:gap-3">
      <Stat icon={Flame} value={v(stats?.streak)} label="Day streak" tone="lime" />
      <Stat icon={Trophy} value={v(stats?.best_streak)} label="Best streak" tone="lav" />
      <Stat icon={CheckCircle2} value={v(stats?.completed_today)} label="Done today" tone="ink" />
    </div>
  );
}
