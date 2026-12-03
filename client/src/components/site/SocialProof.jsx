import React, { useEffect, useState } from "react";
import { updatesApi } from "../../api/updates";
import { STATS_MIN, TESTIMONIALS } from "../../data/testimonials.data";

const fmt = (n) => new Intl.NumberFormat("en-IN").format(n);

/**
 * Real numbers (rounded down by the server) and real quotes only. Renders nothing until there is something true
 * worth showing, so a new site never shows "0 students" or made-up reviews.
 */
export default function SocialProof() {
  const [stats, setStats] = useState(null);
  useEffect(() => {
    let alive = true;
    updatesApi
      .stats()
      .then((s) => alive && setStats(s))
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, []);

  const showStudents = stats?.students >= STATS_MIN.students;
  const showSent = stats?.reminders_sent_30d >= STATS_MIN.reminders_sent_30d;
  if (!showStudents && !showSent && TESTIMONIALS.length === 0) return null;

  return (
    <section className="rs-sec" aria-label="Who uses GetRemindMe">
      <div className="rs-wrap">
        {(showStudents || showSent) && (
          <ul className="flex flex-wrap justify-center gap-x-12 gap-y-4 text-center">
            {showStudents && (
              <li>
                <span className="block text-3xl font-bold text-slate-900">{fmt(stats.students)}+</span>
                <span className="text-sm text-slate-600">students signed up</span>
              </li>
            )}
            {showSent && (
              <li>
                <span className="block text-3xl font-bold text-slate-900">{fmt(stats.reminders_sent_30d)}+</span>
                <span className="text-sm text-slate-600">reminders delivered in the last 30 days</span>
              </li>
            )}
          </ul>
        )}
        {TESTIMONIALS.length > 0 && (
          <ul className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {TESTIMONIALS.slice(0, 6).map((q, i) => (
              <li key={i}>
                <figure className="h-full rounded-[20px] bg-white p-5 shadow-sm">
                  <blockquote className="text-[15px] leading-relaxed text-slate-700">“{q.quote}”</blockquote>
                  <figcaption className="mt-3 text-sm font-semibold text-slate-900">
                    {q.name}
                    {q.detail && <span className="font-normal text-slate-500"> · {q.detail}</span>}
                  </figcaption>
                </figure>
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  );
}
