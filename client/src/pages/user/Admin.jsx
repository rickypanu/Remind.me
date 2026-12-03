import React, { useCallback, useEffect, useState } from "react";
import { Navigate } from "react-router-dom";
import AppPage from "../../components/AppPage";
import { Loader2, RefreshCw } from "../../components/icons";
import useMe from "../../hooks/useMe";
import usePageMeta from "../../utils/usePageMeta";
import { adminApi } from "../../api/admin";
import { getErrorMessage } from "../../utils/errors";
import { notify } from "../../utils/notify";

const card = "rounded-[24px] bg-white p-5 shadow-[0_1px_2px_rgba(20,22,31,.04),0_10px_30px_-12px_rgba(20,22,31,.12)]";
const CHANNEL = { push: "Browser push", telegram: "Telegram", mail: "Backup e-mail" };
const pct = (v) => (v == null ? "–" : `${Math.round(v)}%`);
const when = (iso) => (iso ? new Date(iso).toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" }) : "");

/** Admin view: are reminders getting through, what is breaking in browsers, which groups were reported. English only. */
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

  const act = async (fn, msg) => {
    try {
      await fn();
      notify.success(msg);
      load();
    } catch (err) {
      notify.error(getErrorMessage(err));
    }
  };

  const d = data?.deliveries;
  return (
    <AppPage title="Admin">
      <div className="mb-4 flex flex-wrap items-center gap-2" data-no-translate>
        <label htmlFor="admin-days" className="text-sm font-semibold text-slate-600">Period</label>
        <select id="admin-days" value={days} onChange={(e) => setDays(Number(e.target.value))} className="h-10 rounded-xl border border-slate-200 bg-white px-3 text-sm">
          <option value={1}>Last day</option>
          <option value={7}>Last 7 days</option>
          <option value={30}>Last 30 days</option>
        </select>
        <button type="button" onClick={load} disabled={busy} className="inline-flex h-10 items-center gap-2 rounded-xl px-3 text-sm font-bold text-blue-700 hover:bg-blue-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500">
          {busy ? <Loader2 size={15} className="animate-spin" /> : <RefreshCw size={15} />} Refresh
        </button>
      </div>

      {!data ? (
        <p className="text-slate-500" data-no-translate>{busy ? "Loading…" : "No data."}</p>
      ) : (
        <div className="space-y-5" data-no-translate>
          <section className={card} aria-labelledby="adm-del">
            <h2 id="adm-del" className="text-lg font-bold text-slate-900">Reminder delivery</h2>
            <p className="mt-1 text-sm text-slate-500">
              {d.sent} sent · success {pct(d.success_pct)} · {data.users} users · {data.groups} groups
            </p>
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

          <section className={card} aria-labelledby="adm-rep">
            <h2 id="adm-rep" className="text-lg font-bold text-slate-900">Reported groups ({data.group_reports.length})</h2>
            {data.group_reports.length === 0 ? (
              <p className="mt-2 text-sm text-slate-500">No open reports.</p>
            ) : (
              <ul className="mt-3 divide-y divide-slate-100">
                {data.group_reports.map((r) => (
                  <li key={r.id} className="py-3">
                    <p className="font-semibold text-slate-900">{r.group_name || r.group_id}</p>
                    <p className="text-sm text-slate-600">{r.reason}</p>
                    <p className="text-xs text-slate-400">{when(r.created_at)}</p>
                    <div className="mt-2 flex gap-2">
                      <button type="button" onClick={() => act(() => adminApi.setGroupDisabled(r.group_id, true), "Group paused.")} className="rounded-xl bg-rose-600 px-3 py-1.5 text-sm font-bold text-white hover:bg-rose-700">Pause group</button>
                      <button type="button" onClick={() => act(() => adminApi.setGroupDisabled(r.group_id, false), "Group active again.")} className="rounded-xl px-3 py-1.5 text-sm font-bold text-slate-700 hover:bg-slate-100">Un-pause</button>
                      <button type="button" onClick={() => act(() => adminApi.dismissReport(r.id), "Report dismissed.")} className="rounded-xl px-3 py-1.5 text-sm font-bold text-slate-700 hover:bg-slate-100">Dismiss</button>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section className={card} aria-labelledby="adm-err">
            <h2 id="adm-err" className="text-lg font-bold text-slate-900">Browser errors (latest {data.client_errors.length})</h2>
            {data.client_errors.length === 0 ? (
              <p className="mt-2 text-sm text-slate-500">None reported.</p>
            ) : (
              <ul className="mt-3 divide-y divide-slate-100">
                {data.client_errors.map((e, i) => (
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
