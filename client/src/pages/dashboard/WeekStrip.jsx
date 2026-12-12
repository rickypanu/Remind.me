import React, { useMemo } from "react";
import { istDateKey } from "../../utils/date";
import { useI18n } from "../../i18n/index.jsx";

const DAY = 86400000;

/**
 * The next seven days as round chips (like a week calendar). A dot = something is due that day.
 * Tapping a day filters the list to it; tapping it again clears the filter.
 */
export default function WeekStrip({ counts, value, onChange }) {
  const { locale, t } = useI18n();
  const days = useMemo(() => {
    const now = Date.now();
    return Array.from({ length: 7 }, (_, i) => {
      const at = now + i * DAY;
      const d = new Date(at);
      return {
        key: istDateKey(at),
        letter: d.toLocaleDateString(locale, { weekday: "narrow", timeZone: "Asia/Kolkata" }),
        long: d.toLocaleDateString(locale, { weekday: "long", day: "numeric", month: "long", timeZone: "Asia/Kolkata" }),
        num: d.toLocaleDateString("en-IN", { day: "numeric", timeZone: "Asia/Kolkata" }),
      };
    });
  }, [locale]);

  return (
    <div className="mb-5 grid grid-cols-7 gap-1" role="group" aria-label={t("Next 7 days")}>
      {days.map((d, i) => {
        const n = counts[d.key] || 0;
        const on = value === d.key;
        return (
          <button
            key={d.key}
            type="button"
            className="st-day rounded-2xl py-1 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
            aria-pressed={on}
            data-today={i === 0}
            data-has={n > 0}
            aria-label={`${d.long}${n ? `, ${n}` : ""}`}
            onClick={() => onChange(on ? null : d.key)}
          >
            <i aria-hidden="true">{d.letter}</i>
            <span aria-hidden="true" data-no-translate>{d.num}</span>
          </button>
        );
      })}
    </div>
  );
}
