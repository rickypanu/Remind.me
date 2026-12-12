import React, { useEffect, useMemo, useState } from "react";
import { ArrowRight, Clock } from "../../components/icons";
import { formatDueIst } from "../../utils/date";
import { formatLeft } from "./NextDeadline";
import { useI18n } from "../../i18n/index.jsx";

/**
 * Dark pill at the top of the dashboard: the closest pending reminder, its time, and a lime arrow that jumps to it.
 * Renders nothing when nothing is pending.
 */
export default function NextUp({ tasks }) {
  const { t } = useI18n();
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 30000);
    return () => clearInterval(id);
  }, []);

  const next = useMemo(() => {
    let best = null;
    for (const task of tasks) {
      if (task.deleted || task.status === "completed" || !task.due_date) continue;
      const due = Date.parse(task.due_date);
      if (Number.isNaN(due) || due < now - 3600000) continue;
      if (!best || due < best.due) best = { task, due };
    }
    return best;
  }, [tasks, now]);

  if (!next) return null;
  const ms = next.due - now;
  const jump = () => {
    const el = document.getElementById(`task-${next.task.id}`);
    if (el) {
      el.scrollIntoView({ behavior: "smooth", block: "center" });
      el.focus({ preventScroll: true });
    }
  };

  return (
    <section aria-label={t("Next deadline")} className="st-next mb-3">
      <span className="st-round st-next-icon h-11 w-11" aria-hidden="true">
        <Clock size={24} strokeWidth={2} />
      </span>
      <div className="min-w-0 flex-1">
        <p className="st-next-k text-[12px] font-medium">{ms < 0 ? t("Was due {t} ago", { t: formatLeft(ms) }) : t("Next up · in {t}", { t: formatLeft(ms) })}</p>
        <h2 data-no-translate className="truncate text-[15.5px] font-semibold leading-tight tracking-tight">{next.task.title}</h2>
        <p className="st-next-k mt-0.5 flex items-center gap-1.5 text-[12.5px]" data-no-translate>
          <Clock size={12} strokeWidth={2} className="text-[color:var(--st-lime)]" aria-hidden="true" /> {formatDueIst(next.task.due_date)}
        </p>
      </div>
      <button type="button" onClick={jump} aria-label={t("Show this reminder")} className="st-round st-round-lime h-12 w-12 focus:outline-none focus-visible:ring-2 focus-visible:ring-[color:var(--st-lime)]">
        <ArrowRight size={26} strokeWidth={1.75} />
      </button>
    </section>
  );
}
