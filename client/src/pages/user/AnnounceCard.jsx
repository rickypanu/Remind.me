import React, { useCallback, useEffect, useRef, useState } from "react";
import { Loader2, Send, RefreshCw } from "../../components/icons";
import { adminApi } from "../../api/admin";
import { getErrorMessage } from "../../utils/errors";
import { notify } from "../../utils/notify";

const card = "rounded-[28px] bg-white p-5 shadow-[0_1px_2px_rgba(20,22,31,.04),0_18px_40px_-24px_rgba(20,22,31,.18)]";
const STATUS = {
  queued: ["Starting", "bg-slate-100 text-slate-700"],
  sending: ["Sending", "bg-[color:var(--st-lime-soft)] text-slate-900"],
  done: ["Done", "bg-[color:var(--st-lime)] text-[#1c1c1e]"],
  paused: ["Paused (daily limit)", "bg-amber-100 text-amber-900"],
  failed: ["Stopped", "bg-rose-100 text-rose-800"],
};
const when = (iso) => (iso ? new Date(iso).toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" }) : "");

function Check({ id, checked, onChange, disabled, label, hint }) {
  return (
    <label htmlFor={id} className={`flex items-start gap-3 rounded-2xl bg-[color:var(--st-grey)] px-4 py-3 ${disabled ? "opacity-55" : "cursor-pointer"}`}>
      <input id={id} type="checkbox" checked={checked} disabled={disabled} onChange={(e) => onChange(e.target.checked)} className="mt-0.5 h-5 w-5 shrink-0 accent-[#1c1c1e]" />
      <span className="min-w-0">
        <span className="block text-sm font-semibold text-slate-900">{label}</span>
        <span className="block text-xs text-slate-500">{hint}</span>
      </span>
    </label>
  );
}

/** Admin: write one update and send it to the Updates page, Telegram and e-mail. English only (admin page). */
export default function AnnounceCard() {
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [to, setTo] = useState({ updates: true, telegram: true, email: true });
  const [aud, setAud] = useState(null);
  const [jobs, setJobs] = useState([]);
  const [busy, setBusy] = useState(""); // "", "test", "send"
  const [confirming, setConfirming] = useState(false);
  const timer = useRef(null);

  const refresh = useCallback(async () => {
    try {
      const [a, j] = await Promise.all([adminApi.audience(), adminApi.jobs()]);
      setAud(a);
      setJobs(j);
      return j;
    } catch (err) {
      notify.error(getErrorMessage(err));
      return [];
    }
  }, []);

  // While something is sending, check every 4 s
  const watch = useCallback(async () => {
    clearTimeout(timer.current);
    const j = await refresh();
    if (j.some((x) => x.status === "sending" || x.status === "queued")) timer.current = setTimeout(watch, 4000);
  }, [refresh]);

  useEffect(() => {
    watch();
    return () => clearTimeout(timer.current);
  }, [watch]);

  const valid = title.trim().length >= 3 && body.trim().length >= 3;
  const emailOff = aud && !aud.email_ready;
  const tgOff = aud && !aud.telegram_ready;
  const picked = { updates: to.updates, telegram: to.telegram && !tgOff, email: to.email && !emailOff };
  const sendingNow = jobs.some((x) => x.status === "sending" || x.status === "queued");

  const test = async () => {
    setBusy("test");
    try {
      const r = await adminApi.testAnnouncement(title.trim(), body.trim());
      notify.success(`Test sent to you: e-mail ${r.email}, Telegram ${r.telegram}.`);
    } catch (err) {
      notify.error(getErrorMessage(err));
    } finally {
      setBusy("");
    }
  };

  const send = async () => {
    setConfirming(false);
    setBusy("send");
    try {
      await adminApi.announce({ title: title.trim(), body: body.trim(), ...picked });
      notify.success("Sending started. You can leave this page; it keeps going.");
      setTitle("");
      setBody("");
      watch();
    } catch (err) {
      notify.error(getErrorMessage(err));
    } finally {
      setBusy("");
    }
  };

  const resume = async (id) => {
    try {
      await adminApi.resumeAnnouncement(id);
      notify.success("Sending to the rest.");
      watch();
    } catch (err) {
      notify.error(getErrorMessage(err));
    }
  };

  const emailCount = aud?.email ?? 0;
  const overLimit = picked.email && aud && emailCount > aud.email_limit;

  return (
    <section className={card} aria-labelledby="adm-ann" data-no-translate>
      <div className="flex items-start justify-between gap-3">
        <div>
          <h2 id="adm-ann" className="st-title text-xl text-slate-900">Send an update to everyone</h2>
          <p className="mt-1 text-sm text-slate-500">Plain text. Leave an empty line between paragraphs. Links and HTML are not allowed.</p>
        </div>
        <button type="button" onClick={refresh} aria-label="Refresh" className="grid h-10 w-10 shrink-0 place-items-center rounded-full bg-[color:var(--st-grey)] hover:bg-[color:var(--st-grey-2)] focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500">
          <RefreshCw size={15} />
        </button>
      </div>

      <div className="mt-4 space-y-3">
        <div>
          <label htmlFor="ann-title" className="mb-1 block text-sm font-semibold text-slate-700">Title (also the e-mail subject)</label>
          <input id="ann-title" value={title} onChange={(e) => setTitle(e.target.value)} maxLength={150} placeholder="GetRemindMe got a big update" className="h-12 w-full rounded-2xl border-0 bg-[color:var(--st-grey)] px-4 text-[15px] text-slate-900 outline-none focus-visible:ring-2 focus-visible:ring-blue-500" />
        </div>
        <div>
          <label htmlFor="ann-body" className="mb-1 block text-sm font-semibold text-slate-700">Message</label>
          <textarea id="ann-body" value={body} onChange={(e) => setBody(e.target.value)} maxLength={5000} rows={7} placeholder={"What's new:\n• Swipe a reminder to finish it or move it\n• Done and Snooze right on the notification\n\nUpdate by opening the app."} className="w-full resize-y rounded-2xl border-0 bg-[color:var(--st-grey)] px-4 py-3 text-[15px] leading-relaxed text-slate-900 outline-none focus-visible:ring-2 focus-visible:ring-blue-500" />
          <p className="mt-1 text-right text-xs text-slate-400">{body.length}/5000</p>
        </div>

        <fieldset className="grid gap-2 sm:grid-cols-3">
          <legend className="mb-1 text-sm font-semibold text-slate-700">Send to</legend>
          <Check id="ann-up" checked={to.updates} onChange={(v) => setTo({ ...to, updates: v })} label="Updates page" hint="Shown in the app right away" />
          <Check id="ann-tg" checked={picked.telegram} disabled={tgOff} onChange={(v) => setTo({ ...to, telegram: v })} label={`Telegram${aud ? ` (${aud.telegram})` : ""}`} hint={tgOff ? "Not set up on the server" : "Everyone with a linked chat"} />
          <Check id="ann-em" checked={picked.email} disabled={emailOff} onChange={(v) => setTo({ ...to, email: v })} label={`E-mail${aud ? ` (${emailCount})` : ""}`} hint={emailOff ? "Not set up on the server" : "Everyone who did not turn update e-mails off"} />
        </fieldset>

        {overLimit && (
          <p className="rounded-2xl bg-amber-50 px-4 py-3 text-sm text-amber-900">
            {emailCount} people will get the e-mail, but at most {aud.email_limit} go out per run (your e-mail plan's daily limit). The rest wait; press “Send to the rest” tomorrow.
          </p>
        )}

        <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <button type="button" onClick={test} disabled={!valid || !!busy} className="inline-flex h-12 items-center justify-center gap-2 rounded-full bg-[color:var(--st-grey)] px-5 text-sm font-semibold text-slate-900 hover:bg-[color:var(--st-grey-2)] disabled:opacity-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500">
            {busy === "test" && <Loader2 size={15} className="animate-spin" />} Send a test to me
          </button>
          <button type="button" onClick={() => setConfirming(true)} disabled={!valid || !!busy || sendingNow || !Object.values(picked).some(Boolean)} className="inline-flex h-12 items-center justify-center gap-2 rounded-full bg-gray-900 px-6 text-sm font-semibold text-white hover:bg-black disabled:opacity-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 focus-visible:ring-offset-2">
            {busy === "send" ? <Loader2 size={15} className="animate-spin" /> : <Send size={15} />} Send to everyone
          </button>
        </div>
        {sendingNow && <p className="text-right text-xs text-slate-500">Another update is still being sent.</p>}
      </div>

      {confirming && (
        <div role="alertdialog" aria-labelledby="ann-confirm-t" className="mt-4 rounded-2xl bg-[color:var(--st-lime-soft)] p-4">
          <p id="ann-confirm-t" className="font-semibold text-slate-900">Send “{title.trim()}” now?</p>
          <p className="mt-1 text-sm text-slate-700">
            {[picked.updates && "the Updates page", picked.telegram && `${aud?.telegram ?? 0} Telegram chats`, picked.email && `${emailCount} e-mail addresses`].filter(Boolean).join(", ")}. This cannot be undone.
          </p>
          <div className="mt-3 flex gap-2">
            <button type="button" onClick={send} autoFocus className="h-10 rounded-full bg-gray-900 px-5 text-sm font-semibold text-white focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 focus-visible:ring-offset-2">Yes, send</button>
            <button type="button" onClick={() => setConfirming(false)} className="h-10 rounded-full bg-white px-5 text-sm font-semibold text-slate-800 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500">Cancel</button>
          </div>
        </div>
      )}

      {jobs.length > 0 && (
        <div className="mt-5">
          <h3 className="mb-2 text-sm font-semibold text-slate-700">Recent updates</h3>
          <ul className="space-y-2">
            {jobs.map((j) => {
              const [label, tone] = STATUS[j.status] || [j.status, "bg-slate-100 text-slate-700"];
              const total = j.email_total || 0;
              const done = (j.email_sent || 0) + (j.email_failed || 0);
              return (
                <li key={j.id} className="rounded-2xl bg-[color:var(--st-grey)] px-4 py-3 text-sm">
                  <div className="flex items-start justify-between gap-3">
                    <p className="min-w-0 font-semibold text-slate-900 break-words">{j.title}</p>
                    <span className={`shrink-0 rounded-full px-2.5 py-0.5 text-xs font-bold ${tone}`}>{label}</span>
                  </div>
                  <p className="mt-1 text-xs text-slate-500">{when(j.created_at)}</p>
                  <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs text-slate-700">
                    {j.channels?.updates && <span>Updates page ✓</span>}
                    {j.channels?.telegram && <span>Telegram: {j.telegram_sent ?? "…"} sent{j.telegram_failed ? `, ${j.telegram_failed} failed` : ""}</span>}
                    {j.channels?.email && <span>E-mail: {j.email_sent} of {total} sent{j.email_failed ? `, ${j.email_failed} failed` : ""}{j.email_left ? `, ${j.email_left} waiting` : ""}</span>}
                  </div>
                  {j.channels?.email && total > 0 && (
                    <div className="mt-2 h-2 overflow-hidden rounded-full bg-white">
                      <span className="block h-full rounded-full bg-[color:var(--st-lime-deep)]" style={{ width: `${Math.min(100, Math.round((done / total) * 100))}%` }} />
                    </div>
                  )}
                  {(j.status === "paused" || j.status === "failed") && (
                    <button type="button" onClick={() => resume(j.id)} className="mt-2 h-9 rounded-full bg-gray-900 px-4 text-xs font-bold text-white focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500">
                      Send to the rest
                    </button>
                  )}
                </li>
              );
            })}
          </ul>
        </div>
      )}
    </section>
  );
}
