import React, { useCallback, useEffect, useState } from "react";
import { Navigate } from "react-router-dom";
import AppPage from "../../components/AppPage";
import AnnounceCard from "./AnnounceCard";
import { Loader2, RefreshCw } from "../../components/icons";
import useMe from "../../hooks/useMe";
import usePageMeta from "../../utils/usePageMeta";
import { adminApi } from "../../api/admin";
import { getErrorMessage } from "../../utils/errors";
import { notify } from "../../utils/notify";

const card = "rounded-[28px] bg-white p-5 shadow-[0_1px_2px_rgba(20,22,31,.04),0_18px_40px_-24px_rgba(20,22,31,.18)]";
const CHANNEL = { push: "Browser push", telegram: "Telegram", mail: "Backup e-mail" };
const pct = (v) => (v == null ? "–" : `${Math.round(v)}%`);
const when = (iso) => (iso ? new Date(iso).toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" }) : "");

/** Admin view: are reminders getting through, what is breaking in browsers, English only. */
export default function Admin() {
  usePageMeta({ title: "Admin", noindex: true });
  const { data: me, isLoading } = useMe();
  const [days, setDays] = useState(7);
  const [data, setData] = useState(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    setBusy(true);
    try {
      setData(await adminApi.overview(days));
    } catch (err) {
      notify.error(getErrorMessage(err));
    } finally {
      setBusy(false);
    }
  }, [days]);

  useEffect(() => {
    if (me?.is_admin) load();
  }, [me, load]);

  if (isLoading) return null;
  if (!me?.is_admin) return <Navigate to="/u" replace />;

  const d = data?.deliveries || {};
  const errors = data?.client_errors || [];
  return (
    <AppPage title="Admin">
      <div className="mb-4 flex flex-wrap items-center gap-2" data-no-translate>
        <label htmlFor="admin-days" className="text-sm font-semibold text-slate-600">Period</label>
        <select id="admin-days" value={days} onChange={(e) => setDays(Number(e.target.value))} className="h-11 rounded-full border-0 bg-[color:var(--st-grey)] px-4 text-sm font-semibold">
          <option value={1}>Last day</option>
          <option value={7}>Last 7 days</option>
          <option value={30}>Last 30 days</option>
        </select>
        <button type="button" onClick={load} disabled={busy} className="inline-flex h-11 items-center gap-2 rounded-full bg-gray-900 px-5 text-sm font-semibold text-white hover:bg-black disabled:opacity-60 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 focus-visible:ring-offset-2">
          {busy ? <Loader2 size={15} className="animate-spin" /> : <RefreshCw size={15} />} Refresh
        </button>
      </div>

      <div className="mb-5"><AnnounceCard /></div>

      {!data ? (
        <p className="text-slate-500" data-no-translate>{busy ? "Loading…" : "No data."}</p>
      ) : (
        <div className="space-y-5" data-no-translate>
          <dl className="grid grid-cols-3 gap-3">
            {[
              ["Sent", d.sent ?? 0, "st-card-lime"],
              ["Success", pct(d.success_pct), "st-card-lav"],
              ["Users", data.users ?? 0, "st-card-ink"],
            ].map(([k, v, tone]) => (
              <div key={k} className={`st-card ${tone} flex flex-col-reverse !rounded-[1.4rem] !px-4 !py-3.5`}>
                <dt className="st-sub mt-1 text-xs font-semibold">{k}</dt>
                <dd className="text-[1.6rem] font-medium leading-none tracking-tight">{v}</dd>
              </div>
            ))}
          </dl>
          {(data.funnel || []).length > 0 && (
            <section className={card} aria-labelledby="adm-fun">
              <h2 id="adm-fun" className="st-title text-xl text-slate-900">Where people drop off</h2>
              <p className="mt-1 text-sm text-slate-500">Counted from accounts and reminders. The biggest drop between two steps is the next thing to fix.</p>
              <ol className="mt-4 space-y-2.5">
                {data.funnel.map((step, i) => {
                  const top = data.funnel[0].users || 1;
                  const prev = i ? data.funnel[i - 1].users : null;
                  const kept = prev ? Math.round((step.users / prev) * 100) : null;
                  return (
                    <li key={step.key}>
                      <div className="mb-1 flex items-baseline justify-between gap-3 text-sm">
                        <span className="font-semibold text-slate-800">{step.label}</span>
                        <span className="shrink-0 tabular-nums text-slate-600">
                          <b className="text-slate-900">{step.users}</b>
                          {kept != null && <span className={kept < 50 ? "ml-2 font-semibold text-rose-600" : "ml-2"}>{kept}% of previous</span>}
                        </span>
                      </div>
                      <div className="h-3 overflow-hidden rounded-full bg-[color:var(--st-grey)]">
                        <span className="st-stripes block h-full rounded-full bg-[color:var(--st-lime-deep)]" style={{ width: `${Math.max(2, Math.round((step.users / top) * 100))}%` }} />
                      </div>
                    </li>
                  );
                })}
              </ol>
            </section>
          )}

          {(data.feedback || []).length > 0 && (
            <section className={card} aria-labelledby="adm-fb">
              <h2 id="adm-fb" className="st-title text-xl text-slate-900">What annoyed people</h2>
              <ul className="mt-3 space-y-2">
                {data.feedback.map((f, i) => (
                  <li key={i} className="rounded-2xl bg-[color:var(--st-grey)] px-4 py-3 text-sm text-slate-800">
                    <p className="whitespace-pre-wrap break-words">{f.text}</p>
                    <p className="mt-1 text-xs text-slate-500">{f.path || "/"} · {f.created_at ? new Date(f.created_at).toLocaleString() : ""}</p>
                  </li>
                ))}
              </ul>
            </section>
          )}

          <section className={card} aria-labelledby="adm-del">
            <h2 id="adm-del" className="st-title text-xl text-slate-900">Delivery by channel</h2>
            <div className="mt-4 overflow-x-auto">
              <table className="w-full min-w-[520px] text-left text-sm">
                <caption className="sr-only">Delivery by channel</caption>
                <thead className="text-xs uppercase tracking-wide text-slate-500">
                  <tr>
                    <th scope="col" className="py-2">Channel</th>
                    <th scope="col">Attempts</th>
                    <th scope="col">Sent</th>
                    <th scope="col">Failed</th>
                    <th scope="col">Skipped</th>
                    <th scope="col">On time (≤1 min)</th>
                    <th scope="col">Median late</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {Object.entries(d.channels || {}).map(([ch, s]) => (
                    <tr key={ch}>
                      <th scope="row" className="py-2 font-semibold text-slate-800">{CHANNEL[ch] || ch}</th>
                      <td>{s.attempts}</td>
                      <td>{s.sent}</td>
                      <td className={s.failed ? "font-semibold text-rose-600" : ""}>{s.failed}</td>
                      <td>{s.skipped}</td>
                      <td>{pct(s.on_time_pct)}</td>
                      <td>{s.median_late_s == null ? "–" : `${s.median_late_s}s`}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>

          <section className={card} aria-labelledby="adm-err">
            <h2 id="adm-err" className="st-title flex items-center gap-2 text-xl text-slate-900">Browser errors <span className="inline-flex h-7 min-w-7 items-center justify-center rounded-full bg-[color:var(--st-lime)] px-2 text-sm font-semibold text-[#1c1c1e]">{errors.length}</span></h2>
            {errors.length === 0 ? (
              <p className="mt-2 text-sm text-slate-500">None reported.</p>
            ) : (
              <ul className="mt-3 divide-y divide-slate-100">
                {errors.map((e, i) => (
                  <li key={i} className="py-2.5">
                    <p className="break-words font-mono text-[13px] text-slate-800">{e.message}</p>
                    <p className="text-xs text-slate-400">{e.path} · {e.release} · {when(e.created_at)}</p>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>
      )}
    </AppPage>
  );
}
