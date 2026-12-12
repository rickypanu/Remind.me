import React, { useMemo } from "react";
import { Sun, CalendarDays, CheckCircle2, AlertTriangle } from "../../components/icons";
import { parseDueDate } from "../../utils/date";
import { useI18n } from "../../i18n/index.jsx";

const WEEK_MS = 7 * 24 * 60 * 60 * 1000;

/**
 * Three small colour cards under the greeting: today's progress, the next 7 days, and overdue (or everything done).
 * Each card is a shortcut: it opens that list.
 */
export default function GlanceCards({ today, doneToday, upcoming, missed, completed, onToday, onUpcoming, onOverdue, onDone }) {
  const { t } = useI18n();
  const week = useMemo(() => {
    const end = Date.now() + WEEK_MS;
    return upcoming.filter((task) => {
      const due = parseDueDate(task.due_date);
      return due && due.getTime() <= end;
    }).length;
  }, [upcoming]);

  const total = today + doneToday;
  const pct = total ? Math.round((doneToday / total) * 100) : 0;
  const hasOverdue = missed > 0;

  return (
    <div className="st-glance mb-3">
      <button type="button" onClick={onToday} className="st-card-lime focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500">
        <span className="st-glance-top">
          <b>{total ? `${doneToday}/${total}` : 0}</b>
          <span aria-hidden="true"><Sun size={14} strokeWidth={2.2} /></span>
        </span>
        <small>{t("Today")}</small>
        <span className="block h-1.5 overflow-hidden rounded-full bg-black/10" aria-hidden="true">
          <span className="block h-full rounded-full bg-[#1c1c1e]" style={{ width: `${total ? Math.max(pct, 6) : 0}%` }} />
        </span>
      </button>

      <button type="button" onClick={onUpcoming} className="st-card-lav focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500">
        <span className="st-glance-top">
          <b>{week}</b>
          <span aria-hidden="true"><CalendarDays size={14} strokeWidth={2.2} /></span>
        </span>
        <small>{t("Next 7 days")}</small>
      </button>

      {hasOverdue ? (
        <button type="button" onClick={onOverdue} className="st-card-ink focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500">
          <span className="st-glance-top">
            <b className="text-[#ff8a95]">{missed}</b>
            <span aria-hidden="true"><AlertTriangle size={14} strokeWidth={2.2} /></span>
          </span>
          <small>{t("Overdue")}</small>
        </button>
      ) : (
        <button type="button" onClick={onDone} className="st-card-ink focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500">
          <span className="st-glance-top">
            <b>{completed}</b>
            <span aria-hidden="true"><CheckCircle2 size={14} strokeWidth={2.2} /></span>
          </span>
          <small>{t("Done")}</small>
        </button>
      )}
    </div>
  );
}
