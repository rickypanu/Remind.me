import React, { useCallback, useEffect, useMemo, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { Megaphone, UserPlus, Clipboard as Copy, Share, Send, Loader2, ChevronDown, Trash2 as Trash, LogOut, Shield, X, Pencil, ShieldAlert as Flag } from "../../components/icons";
import AppPage from "../../components/AppPage";
import usePageMeta from "../../utils/usePageMeta";
import { groupsApi } from "../../api/groups";
import { cachedOrgs } from "../../api/orgs";
import { getErrorMessage } from "../../utils/errors";
import { notify } from "../../utils/notify";
import { smartParse } from "../../utils/smartAdd";
import { readReminders } from "../../utils/importReminders";
import { formatDueIst } from "../../utils/date";
import { syncNow } from "../../offline/sync";
import { useI18n } from "../../i18n";

const card = "rounded-[24px] bg-white shadow-[0_1px_2px_rgba(20,22,31,.04),0_10px_30px_-12px_rgba(20,22,31,.12)]";
const input = "h-12 w-full rounded-2xl border border-slate-200 bg-white px-4 text-[15px] text-slate-900 placeholder:text-slate-400 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/15";
const primary = "inline-flex h-12 shrink-0 items-center justify-center gap-2 rounded-2xl bg-blue-600 px-5 text-sm font-bold text-white shadow-md shadow-blue-500/25 transition hover:bg-blue-700 active:scale-[0.98] disabled:opacity-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 focus-visible:ring-offset-2";
const ghost = "inline-flex items-center gap-1.5 rounded-xl px-3 py-2 text-[13px] font-bold transition focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500";

const orgName = (id) => cachedOrgs().find((o) => o.id === id)?.name || "";
const ROLE_LABEL = { owner: "Owner", admin: "Admin", member: "Member" };
const DAY_NAMES = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
/** "Fri 5:00 pm" for one-time posts, "Every day 9:00" / "Every Mon, Wed 9:00" for repeating ones. */
function whenOf(p, t) {
  if (!p.schedule_type || p.schedule_type === "once") return p.due_date ? formatDueIst(p.due_date) : "";
  if (p.schedule_type === "daily") return `${t("Every day")} ${p.time_of_day || ""}`;
  const days = (p.weekdays || []).map((d) => t(DAY_NAMES[d] || "")).join(", ");
  return `${t("Every")} ${days} ${p.time_of_day || ""}`;
}
const toLocalInput = (iso) => {
  if (!iso) return "";
  const d = new Date(iso);
  const pad = (n) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
};

/** One sent reminder: done count, and (for the owner/admins) fix or take back. */
function PostRow({ post, group, canPost, onChanged, onRemoved, t }) {
  const [mode, setMode] = useState(null); // "edit" | "delete"
  const [title, setTitle] = useState(post.title);
  const [note, setNote] = useState(post.note || "");
  const [due, setDue] = useState(toLocalInput(post.due_date));
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState(null); // who ticked / saw / has not seen (owner and admins)
  const [statusOpen, setStatusOpen] = useState(false);
  const once = !post.schedule_type || post.schedule_type === "once";
  const toggleStatus = async () => {
    if (statusOpen) return setStatusOpen(false);
    setStatusOpen(true);
    try {
      setStatus(await groupsApi.postStatus(group.id, post.id));
    } catch (err) {
      notify.error(getErrorMessage(err));
      setStatusOpen(false);
    }
  };

  const save = async (e) => {
    e.preventDefault();
    if (busy || !title.trim()) return;
    setBusy(true);
    try {
      const body = { title: title.trim(), note: note.trim() || null };
      if (once && due) body.due_date = new Date(due).toISOString();
      const updated = await groupsApi.editPost(group.id, post.id, body);
      notify.success(t("Updated for everyone."));
      setMode(null);
      syncNow({ force: true }).catch(() => {});
      onChanged(updated);
    } catch (err) {
      notify.error(getErrorMessage(err));
    } finally {
      setBusy(false);
    }
  };
  const remove = async () => {
    setBusy(true);
    try {
      await groupsApi.deletePost(group.id, post.id);
      notify.success(t("Removed from everyone's list."));
      syncNow({ force: true }).catch(() => {});
      onRemoved(post.id);
    } catch (err) {
      notify.error(getErrorMessage(err));
      setBusy(false);
    }
  };

  if (mode === "edit") {
    return (
      <li className="py-3">
        <form onSubmit={save} className="space-y-2" aria-label={t("Edit group reminder")}>
          <label className="sr-only" htmlFor={`pt-${post.id}`}>{t("Title")}</label>
          <input id={`pt-${post.id}`} className={input} value={title} onChange={(e) => setTitle(e.target.value)} maxLength={200} />
          {once && (
            <>
              <label className="sr-only" htmlFor={`pd-${post.id}`}>{t("Date and time")}</label>
              <input id={`pd-${post.id}`} type="datetime-local" className={input} value={due} onChange={(e) => setDue(e.target.value)} />
            </>
          )}
          <label className="sr-only" htmlFor={`pn-${post.id}`}>{t("Note")}</label>
          <input id={`pn-${post.id}`} className={input} value={note} onChange={(e) => setNote(e.target.value)} placeholder={t("Note for everyone (optional)")} maxLength={500} />
          <div className="flex gap-2">
            <button type="submit" disabled={busy} className={`${ghost} bg-blue-600 text-white hover:bg-blue-700`}>{busy ? <Loader2 size={14} className="animate-spin" /> : null}{t("Save for everyone")}</button>
            <button type="button" onClick={() => setMode(null)} className={`${ghost} text-slate-700 hover:bg-slate-100`}>{t("Cancel")}</button>
          </div>
        </form>
      </li>
    );
  }

  return (
    <li className="py-2.5">
      <div className="flex items-start gap-2">
        <div className="min-w-0 flex-1">
          <p className="text-[14.5px] font-bold text-slate-900" data-no-translate>{post.title}</p>
          <p className="text-[12.5px] text-slate-500">
            <span data-no-translate>{whenOf(post, t)} · {post.author}</span> · {t("to {n}", { n: post.sent_to })}
            {post.sending && <span className="font-semibold text-amber-700"> · {t("Sending…")}</span>}
            {post.assigned ? <span className="font-semibold text-indigo-700"> · {t("for {n} chosen", { n: post.assigned })}</span> : null}
            {post.kind === "event" && (
              <span className="font-semibold text-emerald-700">
                {" · "}
                {post.capacity ? t("{going}/{capacity} spots taken", { going: post.going, capacity: post.capacity }) : t("{n} going", { n: post.going })}
                {post.maybe > 0 && <> · {t("{n} maybe", { n: post.maybe })}</>}
              </span>
            )}
            {canPost && typeof post.done === "number" && post.sent_to > 0 && (
              <span className="font-semibold text-emerald-700"> · {t("{done}/{total} done", { done: post.done, total: post.sent_to })}</span>
            )}
            {canPost && post.sent_to > 0 && (
              <span className="font-semibold text-blue-700"> · {t("{seen}/{total} seen", { seen: post.seen || 0, total: post.sent_to })}</span>
            )}
          </p>
          {post.note && <p className="mt-0.5 text-[13px] text-slate-600" data-no-translate>{post.note}</p>}
          {canPost && post.sent_to > 1 && (
            <button type="button" onClick={toggleStatus} aria-expanded={statusOpen} className="mt-1 text-[12.5px] font-bold text-blue-700 hover:underline focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 rounded">
              {statusOpen ? t("Hide") : post.kind === "event" ? t("Who is coming?") : t("Who has seen it?")}
            </button>
          )}
          {statusOpen && (
            <div className="mt-2 space-y-2 rounded-xl bg-slate-50 p-3 text-[13px]">
              {!status ? (
                <Loader2 size={16} className="animate-spin text-slate-400" />
              ) : (
                [
                  ["going", t("Going"), "text-emerald-700"],
                  ["maybe", t("Maybe"), "text-amber-700"],
                  ["declined", t("Can't"), "text-slate-600"],
                  ["not_seen", t("Not seen yet"), "text-rose-700"],
                  ["seen", t("Seen"), "text-blue-700"],
                  ["done", t("Done"), "text-emerald-700"],
                  ["removed", t("Deleted it"), "text-slate-500"],
                ]
                  .filter(([key]) => status[key]?.length)
                  .map(([key, label, color]) => (
                    <p key={key}>
                      <b className={color}>{label} ({status[key].length}):</b>{" "}
                      <span data-no-translate className="text-slate-700">{status[key].map((x) => x.username).join(", ")}</span>
                    </p>
                  ))
              )}
            </div>
          )}
        </div>
        {canPost && mode !== "delete" && (
          <div className="flex shrink-0">
            <button type="button" onClick={() => setMode("edit")} className={`${ghost} text-slate-600 hover:bg-slate-100`} aria-label={t("Edit for everyone")} title={t("Edit for everyone")}>
              <Pencil size={14} />
            </button>
            <button type="button" onClick={() => setMode("delete")} className={`${ghost} text-rose-600 hover:bg-rose-50`} aria-label={t("Delete for everyone")} title={t("Delete for everyone")}>
              <Trash size={14} />
            </button>
          </div>
        )}
      </div>
      {mode === "delete" && (
        <div className="mt-2 flex flex-wrap items-center gap-2" role="alert">
          <span className="text-[13px] font-semibold text-slate-600">{t("Remove it from every member's list? Ones already ticked stay.")}</span>
          <button type="button" disabled={busy} onClick={remove} className={`${ghost} bg-rose-600 text-white hover:bg-rose-700`}>{t("Yes")}</button>
          <button type="button" onClick={() => setMode(null)} className={`${ghost} text-slate-700 hover:bg-slate-100`}>{t("Cancel")}</button>
        </div>
      )}
    </li>
  );
}

/** Members can report a group that sends spam or abuse; an admin reviews it. */
function ReportGroup({ group, t }) {
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);
  const submit = async (e) => {
    e.preventDefault();
    if (reason.trim().length < 3 || busy) return;
    setBusy(true);
    try {
      await groupsApi.report(group.id, reason.trim());
      notify.success(t("Thanks. We will look into it."));
      setOpen(false);
      setReason("");
    } catch (err) {
      notify.error(getErrorMessage(err));
    } finally {
      setBusy(false);
    }
  };
  if (!open) {
    return (
      <button type="button" onClick={() => setOpen(true)} className={`${ghost} text-slate-500 hover:bg-slate-100`}>
        <Flag size={15} /> {t("Report group")}
      </button>
    );
  }
  return (
    <form onSubmit={submit} className="w-full space-y-2">
      <label className="block text-[13px] font-bold text-slate-600" htmlFor={`r-${group.id}`}>{t("What is wrong with this group?")}</label>
      <textarea id={`r-${group.id}`} rows={2} className={`${input} h-auto py-3`} value={reason} onChange={(e) => setReason(e.target.value)} maxLength={500} placeholder={t("e.g. spam, abuse, not my class")} />
      <div className="flex gap-2">
        <button type="submit" disabled={busy || reason.trim().length < 3} className={`${ghost} bg-slate-900 text-white hover:bg-slate-700 disabled:opacity-50`}>{t("Send report")}</button>
        <button type="button" onClick={() => setOpen(false)} className={`${ghost} text-slate-700 hover:bg-slate-100`}>{t("Cancel")}</button>
      </div>
    </form>
  );
}

/** A whole date sheet or timetable: one line per reminder, checked before anything is sent. */
function ManyAtOnce({ group, onSent, t }) {
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const rows = useMemo(() => (text.trim() ? readReminders(text) : []), [text]);
  const good = rows.filter((r) => r.keep && r.payload?.title).slice(0, 30);

  const send = async (e) => {
    e.preventDefault();
    if (!good.length || busy) return;
    setBusy(true);
    try {
      const items = good.map(({ payload: p }) => {
        const item = { title: p.title, category: p.category || "Shared", schedule_type: p.schedule_type || "once" };
        if (item.schedule_type === "once") item.due_date = p.due_date;
        else {
          item.time_of_day = p.time_of_day;
          if (item.schedule_type === "weekly") item.weekdays = p.weekdays || [];
        }
        return item;
      });
      const posts = await groupsApi.postMany(group.id, items);
      notify.success(t("{n} reminders sent to the group.", { n: posts.length }));
      setText("");
      syncNow({ force: true }).catch(() => {});
      posts.slice().reverse().forEach(onSent);
    } catch (err) {
      notify.error(getErrorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <form onSubmit={send} className="space-y-3">
      <label className="block text-[13px] font-bold text-slate-600" htmlFor={`m-${group.id}`}>
        {t("Paste the date sheet or timetable: one line per reminder")}
      </label>
      <textarea
        id={`m-${group.id}`}
        rows={5}
        className={`${input} h-auto py-3 leading-relaxed`}
        value={text}
        onChange={(e) => setText(e.target.value)}
        placeholder={"DBMS exam 12 Dec 10am\nCOA exam 15 Dec 10am\nLab viva every monday 2pm"}
      />
      {rows.length > 0 && (
        <ul className="max-h-56 space-y-1 overflow-y-auto rounded-xl bg-slate-50 p-3 text-[13px]" aria-label={t("Preview")}>
          {rows.slice(0, 60).map((r, i) => (
            <li key={i} className={r.keep ? "text-slate-800" : "text-rose-700"}>
              {r.keep && r.payload ? (
                <>
                  ✓ <b data-no-translate>{r.payload.title}</b> · <span data-no-translate>{whenOf(r.payload, t)}</span>
                </>
              ) : (
                <>
                  ✗ <span data-no-translate>{r.source}</span> · {t(r.error || r.warning || "Not understood")}
                </>
              )}
            </li>
          ))}
        </ul>
      )}
      {rows.length > 30 && <p className="text-[12.5px] text-amber-700">{t("Only the first 30 lines are sent at once.")}</p>}
      <button type="submit" disabled={!good.length || busy} className={`${primary} w-full`}>
        {busy ? <Loader2 size={16} className="animate-spin" /> : <Send size={16} strokeWidth={2.5} />}
        {t("Send {n} reminders to {members} members", { n: good.length, members: group.member_count })}
      </button>
    </form>
  );
}

/** "Send to everyone": one reminder, or a whole date sheet at once. */
function Broadcast({ group, onSent, t }) {
  const [many, setMany] = useState(false);
  return (
    <div>
      <div className="mb-3 inline-flex rounded-xl bg-slate-100 p-1" role="radiogroup" aria-label={t("How many reminders")}>
        {[[false, t("One reminder")], [true, t("Many at once")]].map(([value, label]) => (
          <button
            key={String(value)}
            type="button"
            role="radio"
            aria-checked={many === value}
            onClick={() => setMany(value)}
            className={`rounded-lg px-3 py-1.5 text-[13px] font-semibold transition focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 ${many === value ? "bg-white text-blue-700 shadow-sm" : "text-slate-600"}`}
          >
            {label}
          </button>
        ))}
      </div>
      {many ? <ManyAtOnce group={group} onSent={onSent} t={t} /> : <OneReminder group={group} onSent={onSent} t={t} />}
    </div>
  );
}

const joinLink = (code) => `${window.location.origin}/groups/join/${code}`;

/** "Send to everyone": one line of plain text, read by quick add, with a preview before it goes out. */
function OneReminder({ group, onSent, t }) {
  const [text, setText] = useState("");
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const [event, setEvent] = useState(false); // ask Going / Maybe / Can't
  const [spots, setSpots] = useState(""); // events: limited spots (a volunteer shift)
  const [chooseOpen, setChooseOpen] = useState(false);
  const [chosen, setChosen] = useState([]); // member ids; empty = everyone
  const members = group.members || [];
  const toggleChosen = (id) => setChosen((list) => (list.includes(id) ? list.filter((x) => x !== id) : [...list, id]));
  const parsed = useMemo(() => (text.trim().length > 2 ? smartParse(text.trim()) : null), [text]);
  const p = parsed?.payload;
  const ready = p?.title && (p.schedule_type === "once" ? p.due_date : p.time_of_day);

  const send = async (e) => {
    e.preventDefault();
    if (!ready || busy) return;
    setBusy(true);
    try {
      const body = { title: p.title, note: note.trim() || null, category: p.category || "Shared", schedule_type: p.schedule_type || "once" };
      if (body.schedule_type === "once") body.due_date = p.due_date;
      else {
        body.time_of_day = p.time_of_day;
        if (body.schedule_type === "weekly") body.weekdays = p.weekdays || [];
      }
      if (event) {
        body.kind = "event";
        const n = parseInt(spots, 10);
        if (n > 0) body.capacity = n;
      }
      if (chooseOpen && chosen.length) body.assignees = chosen;
      const post = await groupsApi.post(group.id, body);
      notify.success(post.sending ? t("Sending to everyone. Big groups take a minute.") : t("Sent to {n} members.", { n: post.sent_to }));
      setText("");
      setNote("");
      setChosen([]);
      setSpots("");
      syncNow({ force: true }).catch(() => {});
      onSent(post);
    } catch (err) {
      notify.error(getErrorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <form onSubmit={send} className="space-y-3">
      <label className="block text-[13px] font-bold text-slate-600" htmlFor={`b-${group.id}`}>
        {t("Send a reminder to everyone")}
      </label>
      <input
        id={`b-${group.id}`}
        className={input}
        value={text}
        onChange={(e) => setText(e.target.value)}
        placeholder={t("e.g. DBMS assignment submit friday 5pm")}
        autoComplete="off"
        maxLength={200}
      />
      {p && (
        <p className="rounded-xl bg-slate-50 px-3 py-2 text-[13.5px] text-slate-700">
          {ready ? (
            <>
              <b data-no-translate>{p.title}</b> · <span data-no-translate>{whenOf(p, t)}</span>
            </>
          ) : (
            t("Add a date and time, like “friday 5pm”.")
          )}
        </p>
      )}
      <input className={input} value={note} onChange={(e) => setNote(e.target.value)} placeholder={t("Note for everyone (optional)")} maxLength={500} />

      <div className="space-y-2 rounded-xl border border-slate-200 p-3">
        <label className="flex cursor-pointer items-center gap-2 text-[13.5px] font-semibold text-slate-700">
          <input type="checkbox" checked={event} onChange={(e) => setEvent(e.target.checked)} className="h-4 w-4 accent-blue-600" />
          {t("It's an event: ask Going / Maybe / Can't")}
        </label>
        {event && (
          <div className="flex items-center gap-2 pl-6">
            <label htmlFor={`sp-${group.id}`} className="text-[13px] text-slate-600">{t("Spots (optional, e.g. 10 volunteers)")}</label>
            <input id={`sp-${group.id}`} type="number" min="1" max="5000" inputMode="numeric" value={spots} onChange={(e) => setSpots(e.target.value)} className="h-10 w-24 rounded-xl border border-slate-200 px-3 text-[14px]" />
          </div>
        )}
        {(group.members || []).length > 1 && (
          <label className="flex cursor-pointer items-center gap-2 text-[13.5px] font-semibold text-slate-700">
            <input type="checkbox" checked={chooseOpen} onChange={(e) => { setChooseOpen(e.target.checked); setChosen([]); }} className="h-4 w-4 accent-blue-600" />
            {t("Only for chosen people (a task for one person or a few)")}
          </label>
        )}
        {chooseOpen && (
          <fieldset className="max-h-48 overflow-y-auto pl-6">
            <legend className="sr-only">{t("Choose people")}</legend>
            {members.map((m) => (
              <label key={m.id} className="flex cursor-pointer items-center gap-2 py-1 text-[13.5px] text-slate-800">
                <input type="checkbox" checked={chosen.includes(m.id)} onChange={() => toggleChosen(m.id)} className="h-4 w-4 accent-blue-600" />
                <span data-no-translate>{m.username}</span>
              </label>
            ))}
          </fieldset>
        )}
      </div>

      <button type="submit" disabled={!ready || busy || (chooseOpen && !chosen.length)} className={`${primary} w-full`}>
        {busy ? <Loader2 size={16} className="animate-spin" /> : <Send size={16} strokeWidth={2.5} />}
        {chooseOpen ? t("Send to {n} chosen", { n: chosen.length }) : t("Send to {n} members", { n: group.member_count })}
      </button>
    </form>
  );
}

function GroupCard({ group, open, onToggle, onChanged, onGone, t }) {
  const [detail, setDetail] = useState(null);
  const [posts, setPosts] = useState([]);
  const [confirm, setConfirm] = useState(null); // "leave" | "delete"
  const canPost = group.role === "owner" || group.role === "admin";

  const load = useCallback(async () => {
    try {
      const [d, p] = await Promise.all([groupsApi.detail(group.id), groupsApi.posts(group.id)]);
      setDetail(d);
      setPosts(p);
    } catch (err) {
      notify.error(getErrorMessage(err));
    }
  }, [group.id]);

  useEffect(() => {
    if (open) load();
  }, [open, load]);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(group.code);
      notify.success(t("Code copied."));
    } catch {
      notify.error(t("Could not copy. Select the code and copy it."));
    }
  };
  const share = async () => {
    const text = t("Join {name} on GetRemindMe to get class reminders: {link}", { name: group.name, link: joinLink(group.code) });
    if (navigator.share) {
      navigator.share({ title: group.name, text }).catch(() => {});
    } else {
      await navigator.clipboard.writeText(text).catch(() => {});
      notify.success(t("Invite copied. Paste it in your class group."));
    }
  };
  const act = async (fn, msg) => {
    try {
      await fn();
      if (msg) notify.success(msg);
      load();
      onChanged();
    } catch (err) {
      notify.error(getErrorMessage(err));
    }
  };
  const leaveOrDelete = async () => {
    try {
      if (confirm === "delete") await groupsApi.remove(group.id);
      else await groupsApi.leave(group.id);
      notify.success(confirm === "delete" ? t("Group deleted.") : t("You left the group."));
      onGone();
    } catch (err) {
      notify.error(getErrorMessage(err));
    } finally {
      setConfirm(null);
    }
  };

  return (
    <li className={`${card} overflow-hidden`}>
      <button type="button" onClick={onToggle} aria-expanded={open} className="flex w-full items-center gap-3 px-5 py-4 text-left focus:outline-none focus-visible:bg-slate-50">
        <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-blue-50 text-blue-600"><Megaphone size={20} strokeWidth={2.3} /></span>
        <span className="min-w-0 flex-1">
          <span className="block truncate text-[16px] font-bold text-slate-900" data-no-translate>{group.name}</span>
          <span className="block text-[13px] text-slate-500">
            {t(ROLE_LABEL[group.role])} · {t("{n} members", { n: group.member_count })}
            {group.org_id && orgName(group.org_id) && <span data-no-translate> · {orgName(group.org_id)}</span>}
            {group.archived && <span className="font-semibold text-slate-400"> · {t("Archived")}</span>}
          </span>
        </span>
        <ChevronDown size={18} className={`shrink-0 text-slate-400 transition-transform ${open ? "rotate-180" : ""}`} aria-hidden="true" />
      </button>

      {open && (
        <div className="space-y-5 border-t border-slate-100 px-5 py-5">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-[13px] font-semibold text-slate-500">{t("Group code")}</span>
            <code className="rounded-xl bg-[color:var(--rm-soft)] px-3 py-1.5 text-lg font-bold tracking-[0.18em] text-slate-900" data-no-translate>{group.code}</code>
            <button type="button" onClick={copy} className={`${ghost} text-slate-700 hover:bg-slate-100`}><Copy size={15} /> {t("Copy")}</button>
            <button type="button" onClick={share} className={`${ghost} text-blue-700 hover:bg-blue-50`}><Share size={15} /> {t("Invite")}</button>
          </div>

          {group.disabled && (
            <p role="status" className="rounded-xl bg-rose-50 px-3 py-2 text-[13.5px] font-semibold text-rose-700">
              {t("This group was paused after reports. New reminders cannot be sent for now.")}
            </p>
          )}
          {group.archived && (
            <p role="status" className="rounded-xl bg-slate-100 px-3 py-2 text-[13.5px] font-semibold text-slate-600">
              {t("This group is archived (an earlier semester). Its reminders stay; new ones go to the new group.")}
            </p>
          )}
          {canPost && !group.disabled && !group.archived && <Broadcast group={detail || group} t={t} onSent={(post) => setPosts((list) => [post, ...list])} />}

          <section>
            <h3 className="mb-2 text-[12px] font-bold text-slate-500">{t("Recent group reminders")}</h3>
            {posts.length === 0 ? (
              <p className="text-sm text-slate-500">{canPost ? t("Nothing sent yet. Your first reminder goes to every member.") : t("Nothing sent yet. Reminders from the group show up in your list automatically.")}</p>
            ) : (
              <ul className="divide-y divide-slate-100">
                {posts.slice(0, 8).map((p) => (
                  <PostRow
                    key={p.id}
                    post={p}
                    group={group}
                    canPost={canPost}
                    t={t}
                    onChanged={(u) => setPosts((list) => list.map((x) => (x.id === u.id ? u : x)))}
                    onRemoved={(id) => setPosts((list) => list.filter((x) => x.id !== id))}
                  />
                ))}
              </ul>
            )}
          </section>

          {detail?.members?.length > 0 && (
            <section>
              <h3 className="mb-2 text-[12px] font-bold text-slate-500">{t("Members")}</h3>
              <ul className="max-h-72 divide-y divide-slate-100 overflow-y-auto">
                {detail.members.map((m) => (
                  <li key={m.id} className="flex items-center gap-2 py-2">
                    <span className="min-w-0 flex-1 truncate text-[14px] font-semibold text-slate-800" data-no-translate>{m.username}</span>
                    <span className="text-[12px] font-bold text-slate-400">{t(ROLE_LABEL[m.role])}</span>
                    {group.role === "owner" && m.role !== "owner" && (
                      <button
                        type="button"
                        onClick={() => act(() => groupsApi.setRole(group.id, m.id, m.role === "admin" ? "member" : "admin"), t("Role updated."))}
                        className={`${ghost} text-blue-700 hover:bg-blue-50`}
                        aria-label={m.role === "admin" ? t("Remove admin") : t("Make admin")}
                        title={m.role === "admin" ? t("Remove admin") : t("Make admin")}
                      >
                        <Shield size={14} />
                      </button>
                    )}
                    {(group.role === "owner" ? m.role !== "owner" : group.role === "admin" && m.role === "member") && (
                      <button
                        type="button"
                        onClick={() => act(() => groupsApi.removeMember(group.id, m.id), t("Member removed."))}
                        className={`${ghost} text-rose-600 hover:bg-rose-50`}
                        aria-label={t("Remove from group")}
                        title={t("Remove from group")}
                      >
                        <X size={14} />
                      </button>
                    )}
                  </li>
                ))}
              </ul>
            </section>
          )}

          <div className="flex flex-wrap gap-2 border-t border-slate-100 pt-4">
            {confirm ? (
              <>
                <span className="self-center text-[13px] font-semibold text-slate-600">
                  {confirm === "delete" ? t("Delete this group for everyone?") : t("Leave this group?")}
                </span>
                <button type="button" onClick={leaveOrDelete} className={`${ghost} bg-rose-600 text-white hover:bg-rose-700`}>{t("Yes")}</button>
                <button type="button" onClick={() => setConfirm(null)} className={`${ghost} text-slate-700 hover:bg-slate-100`}>{t("Cancel")}</button>
              </>
            ) : (
              <>
                <button type="button" onClick={() => setConfirm("leave")} className={`${ghost} text-slate-600 hover:bg-slate-100`}><LogOut size={15} /> {t("Leave group")}</button>
                {group.role !== "owner" && <ReportGroup group={group} t={t} />}
                {group.role === "owner" && (
                  <button type="button" onClick={() => setConfirm("delete")} className={`${ghost} text-rose-600 hover:bg-rose-50`}><Trash size={15} /> {t("Delete group")}</button>
                )}
              </>
            )}
          </div>
        </div>
      )}
    </li>
  );
}

/**
 * Groups: a class section, club or hostel floor. One person (the CR, a club head) sends a reminder once and it
 * lands in every member's own list, where each member can tick, snooze or delete it like their own.
 */
export default function Groups() {
  const { t } = useI18n();
  const [params] = useSearchParams();
  const codeFromLink = params.get("code") || "";
  const navigate = useNavigate();
  usePageMeta({ title: "Groups", description: "Share reminders with your class, club or hostel.", noindex: true });
  const [groups, setGroups] = useState(null);
  const [openId, setOpenId] = useState(null);
  const [name, setName] = useState("");
  const [code, setCode] = useState(codeFromLink || "");
  const [busy, setBusy] = useState(null);

  const load = useCallback(() => groupsApi.mine().then(setGroups).catch((err) => { setGroups([]); notify.error(getErrorMessage(err)); }), []);
  useEffect(() => {
    load();
  }, [load]);

  const create = async (e) => {
    e.preventDefault();
    if (name.trim().length < 2) return;
    setBusy("create");
    try {
      const g = await groupsApi.create(name.trim());
      setName("");
      notify.success(t("Group created. Share the code with your class."));
      await load();
      setOpenId(g.id);
    } catch (err) {
      notify.error(getErrorMessage(err));
    } finally {
      setBusy(null);
    }
  };
  const join = async (e) => {
    e?.preventDefault?.();
    if (code.trim().length < 4) return;
    setBusy("join");
    try {
      const g = await groupsApi.join(code.trim());
      setCode("");
      notify.success(t("You joined {name}.", { name: g.name }));
      if (codeFromLink) navigate("/groups", { replace: true });
      await load();
      setOpenId(g.id);
    } catch (err) {
      notify.error(getErrorMessage(err));
    } finally {
      setBusy(null);
    }
  };

  return (
    <AppPage title={t("Groups")} subtitle={t("Your class, club or hostel. One reminder from the CR reaches everyone.")} backTo="/u" backLabel={t("Dashboard")}>
      <div className="grid gap-3 sm:grid-cols-2">
        <form onSubmit={join} className={`${card} p-4`}>
          <label htmlFor="join-code" className="mb-2 flex items-center gap-2 text-[14px] font-bold text-slate-900">
            <UserPlus size={17} className="text-blue-600" /> {t("Join with a code")}
          </label>
          <div className="flex gap-2">
            <input
              id="join-code"
              className={`${input} font-bold uppercase tracking-[0.14em]`}
              value={code}
              onChange={(e) => setCode(e.target.value.toUpperCase())}
              placeholder="ABCD2345"
              maxLength={16}
              autoCapitalize="characters"
              autoComplete="off"
            />
            <button type="submit" disabled={busy === "join" || code.trim().length < 4} className={primary}>
              {busy === "join" ? <Loader2 size={16} className="animate-spin" /> : t("Join")}
            </button>
          </div>
        </form>
        <form onSubmit={create} className={`${card} p-4`}>
          <label htmlFor="group-name" className="mb-2 flex items-center gap-2 text-[14px] font-bold text-slate-900">
            <Megaphone size={17} className="text-blue-600" /> {t("Create a group")}
          </label>
          <div className="flex gap-2">
            <input id="group-name" className={input} value={name} onChange={(e) => setName(e.target.value)} placeholder={t("e.g. ECE 7th sem B")} maxLength={60} />
            <button type="submit" disabled={busy === "create" || name.trim().length < 2} className={primary}>
              {busy === "create" ? <Loader2 size={16} className="animate-spin" /> : t("Create")}
            </button>
          </div>
        </form>
      </div>

      <p className="mt-3 px-1 text-[13px] text-slate-500">
        {t("Whole college, company or NGO?")}{" "}
        <a href="/orgs" onClick={(e) => { e.preventDefault(); navigate("/orgs"); }} className="font-semibold text-indigo-700 underline-offset-2 hover:underline">{t("Use an organization")}</a>
      </p>

      <h2 className="mb-3 mt-8 px-1 text-[12px] font-bold text-slate-500">{t("Your groups")}</h2>
      {groups === null ? (
        <div className="flex justify-center py-10"><Loader2 size={22} className="animate-spin text-slate-400" /></div>
      ) : groups.length === 0 ? (
        <div className={`${card} px-6 py-10 text-center`}>
          <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-blue-50 text-blue-600"><Megaphone size={22} /></span>
          <p className="mt-3 text-base font-bold text-slate-900">{t("No groups yet")}</p>
          <p className="mx-auto mt-1 max-w-sm text-sm text-slate-500">{t("Ask your CR for the group code, or create one for your section and share it.")}</p>
        </div>
      ) : (
        <ul className="space-y-3">
          {groups.map((g) => (
            <GroupCard
              key={g.id}
              group={g}
              t={t}
              open={openId === g.id}
              onToggle={() => setOpenId((id) => (id === g.id ? null : g.id))}
              onChanged={load}
              onGone={() => {
                setOpenId(null);
                load();
              }}
            />
          ))}
        </ul>
      )}
    </AppPage>
  );
}
