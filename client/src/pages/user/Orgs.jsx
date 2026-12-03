import React, { useCallback, useEffect, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { Briefcase, Check, ChevronDown, Clipboard as Copy, Loader2, LogOut, Megaphone, Plus, RefreshCw, Share, Shield, Trash2 as Trash, UserPlus, X } from "../../components/icons";
import AppPage from "../../components/AppPage";
import usePageMeta from "../../utils/usePageMeta";
import { orgsApi, refreshOrgs } from "../../api/orgs";
import { getErrorMessage } from "../../utils/errors";
import { notify } from "../../utils/notify";
import { useI18n } from "../../i18n";

const card = "rounded-[24px] bg-white shadow-[0_1px_2px_rgba(20,22,31,.04),0_10px_30px_-12px_rgba(20,22,31,.12)]";
const input = "h-12 w-full rounded-2xl border border-slate-200 bg-white px-4 text-[15px] text-slate-900 placeholder:text-slate-400 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/15";
const primary = "inline-flex h-12 shrink-0 items-center justify-center gap-2 rounded-2xl bg-blue-600 px-5 text-sm font-bold text-white shadow-md shadow-blue-500/25 transition hover:bg-blue-700 active:scale-[0.98] disabled:opacity-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 focus-visible:ring-offset-2";
const ghost = "inline-flex items-center gap-1.5 rounded-xl px-3 py-2 text-[13px] font-bold transition focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 disabled:opacity-50";

export const ORG_TYPES = [
  ["college", "College / University"],
  ["school", "School"],
  ["coaching", "Coaching centre"],
  ["company", "Company"],
  ["ngo", "NGO / Community"],
  ["hostel", "Hostel / PG"],
  ["club", "Club / Society"],
  ["other", "Other"],
];
const TYPE_LABEL = Object.fromEntries(ORG_TYPES);
const ROLE_LABEL = { owner: "Owner", admin: "Admin", member: "Member" };
const joinLink = (code) => `${window.location.origin}/orgs?code=${code}`;

const pct = (v) => (v == null ? "–" : `${Math.round(v)}%`);

/** Owners and admins: per group, how many reminders went out and how many members saw / finished them. */
function OrgDashboard({ org, t }) {
  const [days, setDays] = useState(30);
  const [stats, setStats] = useState(null);
  useEffect(() => {
    let alive = true;
    setStats(null);
    orgsApi
      .stats(org.id, days)
      .then((s) => alive && setStats(s))
      .catch((err) => alive && notify.error(getErrorMessage(err)));
    return () => {
      alive = false;
    };
  }, [org.id, days]);

  return (
    <section aria-labelledby={`dash-${org.id}`}>
      <div className="mb-2 flex items-center justify-between gap-2">
        <h3 id={`dash-${org.id}`} className="text-[12px] font-bold text-slate-500">{t("Dashboard")}</h3>
        <label className="sr-only" htmlFor={`days-${org.id}`}>{t("Period")}</label>
        <select id={`days-${org.id}`} value={days} onChange={(e) => setDays(Number(e.target.value))} className="h-9 rounded-xl border border-slate-200 bg-white px-2 text-[13px]">
          <option value={7}>{t("Last 7 days")}</option>
          <option value={30}>{t("Last 30 days")}</option>
          <option value={180}>{t("Last 6 months")}</option>
        </select>
      </div>
      {!stats ? (
        <Loader2 size={18} className="animate-spin text-slate-400" />
      ) : (
        <>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            {[
              [t("Members"), stats.members],
              [t("Reminders sent"), stats.posts],
              [t("Seen"), pct(stats.seen_pct)],
              [t("Done"), pct(stats.done_pct)],
            ].map(([label, value]) => (
              <div key={label} className="rounded-2xl bg-slate-50 px-3 py-2.5">
                <p className="text-xl font-bold text-slate-900">{value}</p>
                <p className="text-[12px] font-semibold text-slate-500">{label}</p>
              </div>
            ))}
          </div>
          {stats.groups.length > 0 && (
            <div className="mt-3 overflow-x-auto">
              <table className="w-full min-w-[420px] text-left text-[13px]">
                <caption className="sr-only">{t("Groups")}</caption>
                <thead className="text-[11px] uppercase tracking-wide text-slate-500">
                  <tr>
                    <th scope="col" className="py-1.5">{t("Group")}</th>
                    <th scope="col">{t("Members")}</th>
                    <th scope="col">{t("Sent")}</th>
                    <th scope="col">{t("Seen")}</th>
                    <th scope="col">{t("Done")}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {stats.groups.map((g) => (
                    <tr key={g.id} className={g.archived ? "text-slate-400" : "text-slate-800"}>
                      <th scope="row" className="py-1.5 font-semibold" data-no-translate>{g.name}</th>
                      <td>{g.members}</td>
                      <td>{g.posts}</td>
                      <td className={g.seen_pct != null && g.seen_pct < 50 ? "font-semibold text-rose-600" : ""}>{pct(g.seen_pct)}</td>
                      <td>{pct(g.done_pct)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </>
      )}
    </section>
  );
}

function OrgCard({ org, open, onToggle, onChanged, onGone, t }) {
  const [detail, setDetail] = useState(null);
  const [groupName, setGroupName] = useState("");
  const [busy, setBusy] = useState(null);
  const [confirm, setConfirm] = useState(null); // "leave" | "delete"
  const [rollover, setRollover] = useState(false);
  const admin = org.status === "active" && (org.role === "owner" || org.role === "admin");

  const load = useCallback(async () => {
    try {
      setDetail(await orgsApi.detail(org.id));
    } catch (err) {
      notify.error(getErrorMessage(err));
    }
  }, [org.id]);
  useEffect(() => {
    if (open && org.status === "active") load();
  }, [open, org.status, load]);

  const act = async (key, fn, msg) => {
    setBusy(key);
    try {
      await fn();
      if (msg) notify.success(msg);
      await load();
      onChanged();
    } catch (err) {
      notify.error(getErrorMessage(err));
    } finally {
      setBusy(null);
    }
  };

  const share = async () => {
    const text = t("Join {name} on GetRemindMe for reminders from your college or team. Code: {code} {link}", { name: org.name, code: org.code, link: joinLink(org.code) });
    if (navigator.share) navigator.share({ title: org.name, text }).catch(() => {});
    else {
      await navigator.clipboard.writeText(text).catch(() => {});
      notify.success(t("Invite copied. Paste it in your class or team group."));
    }
  };

  const addGroup = (e) => {
    e.preventDefault();
    if (groupName.trim().length < 2) return;
    act("group", () => orgsApi.createGroup(org.id, groupName.trim()), t("Group created. Members can join it from here.")).then(() => setGroupName(""));
  };

  const leaveOrDelete = async () => {
    try {
      if (confirm === "delete") await orgsApi.remove(org.id);
      else await orgsApi.leave(org.id);
      notify.success(confirm === "delete" ? t("Organization deleted.") : t("You left the organization."));
      onGone();
    } catch (err) {
      notify.error(getErrorMessage(err));
    } finally {
      setConfirm(null);
    }
  };

  const pending = org.status === "pending";

  return (
    <li className={`${card} overflow-hidden`}>
      <button type="button" onClick={onToggle} aria-expanded={open} className="flex w-full items-center gap-3 px-5 py-4 text-left focus:outline-none focus-visible:bg-slate-50">
        <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-indigo-50 text-indigo-600"><Briefcase size={20} strokeWidth={2.3} /></span>
        <span className="min-w-0 flex-1">
          <span className="block truncate text-[16px] font-bold text-slate-900" data-no-translate>{org.name}</span>
          <span className="block text-[13px] text-slate-500">
            {t(TYPE_LABEL[org.type] || "Other")} · {pending ? <span className="font-semibold text-amber-700">{t("Waiting for approval")}</span> : <>{t(ROLE_LABEL[org.role])} · {t("{n} members", { n: org.member_count })}</>}
          </span>
        </span>
        {admin && org.pending_count > 0 && (
          <span className="rounded-full bg-amber-100 px-2.5 py-1 text-[12px] font-bold text-amber-800">{t("{n} to approve", { n: org.pending_count })}</span>
        )}
        <ChevronDown size={18} className={`shrink-0 text-slate-400 transition-transform ${open ? "rotate-180" : ""}`} aria-hidden="true" />
      </button>

      {open && pending && (
        <div className="space-y-3 border-t border-slate-100 px-5 py-5">
          <p className="text-sm text-slate-600">{t("Your request was sent. An admin of {name} will approve it; then its groups open up here.", { name: org.name })}</p>
          <button type="button" onClick={() => act("cancel", () => orgsApi.cancel(org.id)).then(onGone)} className={`${ghost} text-slate-600 hover:bg-slate-100`}>
            <X size={15} /> {t("Cancel request")}
          </button>
        </div>
      )}

      {open && !pending && (
        <div className="space-y-6 border-t border-slate-100 px-5 py-5">
          {admin && org.code && (
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-[13px] font-semibold text-slate-500">{t("Join code")}</span>
              <code className="rounded-xl bg-[color:var(--rm-soft)] px-3 py-1.5 text-lg font-bold tracking-[0.18em] text-slate-900" data-no-translate>{org.code}</code>
              <button type="button" onClick={() => navigator.clipboard.writeText(org.code).then(() => notify.success(t("Code copied.")), () => {})} className={`${ghost} text-slate-700 hover:bg-slate-100`}><Copy size={15} /> {t("Copy")}</button>
              <button type="button" onClick={share} className={`${ghost} text-blue-700 hover:bg-blue-50`}><Share size={15} /> {t("Invite")}</button>
              <button type="button" disabled={busy === "code"} onClick={() => act("code", () => orgsApi.newCode(org.id), t("New code made. The old one stops working."))} className={`${ghost} text-slate-500 hover:bg-slate-100`} title={t("Make a new code if the old one was shared too widely")}>
                <RefreshCw size={15} /> {t("New code")}
              </button>
              <p className="w-full text-[12.5px] text-slate-500">{t("Anyone with the code can ask to join. Nobody gets in until you approve them.")}</p>
            </div>
          )}

          {admin && <OrgDashboard org={org} t={t} />}

          {admin && detail?.requests?.length > 0 && (
            <section aria-labelledby={`req-${org.id}`}>
              <div className="mb-2 flex items-center justify-between gap-2">
                <h3 id={`req-${org.id}`} className="text-[12px] font-bold text-slate-500">{t("Requests to join ({n})", { n: detail.requests.length })}</h3>
                <button type="button" disabled={busy === "all"} onClick={() => act("all", () => orgsApi.approveAll(org.id), t("Everyone approved."))} className={`${ghost} text-emerald-700 hover:bg-emerald-50`}>
                  <Check size={15} /> {t("Approve all")}
                </button>
              </div>
              <ul className="max-h-80 divide-y divide-slate-100 overflow-y-auto">
                {detail.requests.map((r) => (
                  <li key={r.id} className="flex items-center gap-2 py-2.5">
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-[14px] font-semibold text-slate-800" data-no-translate>{r.username}</span>
                      <span className="block truncate text-[12.5px] text-slate-500" data-no-translate>{r.note || "—"}</span>
                    </span>
                    <button type="button" disabled={!!busy} onClick={() => act(r.id, () => orgsApi.approve(org.id, r.id))} className={`${ghost} bg-emerald-600 text-white hover:bg-emerald-700`} aria-label={t("Approve {name}", { name: r.username })}>
                      <Check size={14} /> {t("Approve")}
                    </button>
                    <button type="button" disabled={!!busy} onClick={() => act(r.id, () => orgsApi.reject(org.id, r.id))} className={`${ghost} text-rose-600 hover:bg-rose-50`} aria-label={t("Reject {name}", { name: r.username })}>
                      <X size={14} />
                    </button>
                  </li>
                ))}
              </ul>
            </section>
          )}

          <section aria-labelledby={`grp-${org.id}`}>
            <h3 id={`grp-${org.id}`} className="mb-2 text-[12px] font-bold text-slate-500">{t("Groups")}</h3>
            {!detail ? (
              <Loader2 size={18} className="animate-spin text-slate-400" />
            ) : detail.groups.length === 0 ? (
              <p className="text-sm text-slate-500">{admin ? t("No groups yet. Make one for each class section, department or team.") : t("No groups yet. Your admin will add them.")}</p>
            ) : (
              <ul className="divide-y divide-slate-100">
                {detail.groups.filter((g) => admin || !g.archived || g.joined).map((g) => (
                  <li key={g.id} className={`flex items-center gap-2 py-2.5 ${g.archived ? "opacity-60" : ""}`}>
                    <Megaphone size={16} className="shrink-0 text-blue-600" aria-hidden="true" />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-[14px] font-semibold text-slate-800" data-no-translate>{g.name}</span>
                      <span className="block text-[12.5px] text-slate-500">
                        {t("{n} members", { n: g.member_count })}
                        {g.archived && <> · {t("Archived")}</>}
                      </span>
                    </span>
                    {admin && (
                      <button
                        type="button"
                        disabled={busy === `a-${g.id}`}
                        onClick={() => act(`a-${g.id}`, () => orgsApi.archiveGroup(org.id, g.id, !g.archived), g.archived ? t("Group active again.") : t("Group archived."))}
                        className={`${ghost} text-slate-500 hover:bg-slate-100`}
                      >
                        {g.archived ? t("Un-archive") : t("Archive")}
                      </button>
                    )}
                    {g.archived && !g.joined ? null : g.joined ? (
                      <Link to={`/groups`} className={`${ghost} text-emerald-700 hover:bg-emerald-50`}><Check size={14} /> {t("Joined")}</Link>
                    ) : (
                      <button type="button" disabled={busy === g.id} onClick={() => act(g.id, () => orgsApi.joinGroup(org.id, g.id), t("You joined {name}.", { name: g.name }))} className={`${ghost} bg-blue-600 text-white hover:bg-blue-700`}>
                        {busy === g.id ? <Loader2 size={14} className="animate-spin" /> : <UserPlus size={14} />} {t("Join")}
                      </button>
                    )}
                  </li>
                ))}
              </ul>
            )}
            {admin && detail?.groups?.some((g) => !g.archived) && (
              <div className="mt-3 rounded-xl bg-amber-50 px-3 py-2.5 text-[13px]">
                {rollover ? (
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-semibold text-amber-900">{t("Archive every group now? Reminders already sent stay with everyone.")}</span>
                    <button type="button" disabled={busy === "roll"} onClick={() => act("roll", () => orgsApi.archiveAll(org.id), t("All groups archived. Make the new semester's groups below.")).then(() => setRollover(false))} className={`${ghost} bg-amber-600 text-white hover:bg-amber-700`}>{t("Yes, archive all")}</button>
                    <button type="button" onClick={() => setRollover(false)} className={`${ghost} text-slate-700 hover:bg-white`}>{t("Cancel")}</button>
                  </div>
                ) : (
                  <button type="button" onClick={() => setRollover(true)} className="font-bold text-amber-800 hover:underline focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-500 rounded">
                    {t("New semester? Archive all groups")}
                  </button>
                )}
              </div>
            )}
            {admin && (
              <form onSubmit={addGroup} className="mt-3 flex gap-2">
                <label htmlFor={`ng-${org.id}`} className="sr-only">{t("New group name")}</label>
                <input id={`ng-${org.id}`} className={input} value={groupName} onChange={(e) => setGroupName(e.target.value)} placeholder={t("e.g. ECE 7th sem B, HR team")} maxLength={60} />
                <button type="submit" disabled={busy === "group" || groupName.trim().length < 2} className={primary}>
                  {busy === "group" ? <Loader2 size={16} className="animate-spin" /> : <Plus size={16} />} {t("Add")}
                </button>
              </form>
            )}
          </section>

          {admin && detail?.members?.length > 0 && (
            <section aria-labelledby={`mem-${org.id}`}>
              <h3 id={`mem-${org.id}`} className="mb-2 text-[12px] font-bold text-slate-500">{t("Members")}</h3>
              <ul className="max-h-80 divide-y divide-slate-100 overflow-y-auto">
                {detail.members.map((m) => (
                  <li key={m.id} className="flex items-center gap-2 py-2">
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-[14px] font-semibold text-slate-800" data-no-translate>{m.username}</span>
                      {m.note && <span className="block truncate text-[12px] text-slate-500" data-no-translate>{m.note}</span>}
                    </span>
                    <span className="text-[12px] font-bold text-slate-400">{t(ROLE_LABEL[m.role])}</span>
                    {org.role === "owner" && m.role !== "owner" && (
                      <button
                        type="button"
                        onClick={() => act(m.id, () => orgsApi.setRole(org.id, m.id, m.role === "admin" ? "member" : "admin"), t("Role updated."))}
                        className={`${ghost} text-blue-700 hover:bg-blue-50`}
                        aria-label={m.role === "admin" ? t("Remove admin") : t("Make admin")}
                        title={m.role === "admin" ? t("Remove admin") : t("Make admin")}
                      >
                        <Shield size={14} />
                      </button>
                    )}
                    {(org.role === "owner" ? m.role !== "owner" : m.role === "member") && (
                      <button type="button" onClick={() => act(m.id, () => orgsApi.removeMember(org.id, m.id), t("Member removed."))} className={`${ghost} text-rose-600 hover:bg-rose-50`} aria-label={t("Remove from organization")} title={t("Remove from organization")}>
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
                  {confirm === "delete" ? t("Delete this organization? Its groups stay as normal groups.") : t("Leave this organization and its groups?")}
                </span>
                <button type="button" onClick={leaveOrDelete} className={`${ghost} bg-rose-600 text-white hover:bg-rose-700`}>{t("Yes")}</button>
                <button type="button" onClick={() => setConfirm(null)} className={`${ghost} text-slate-700 hover:bg-slate-100`}>{t("Cancel")}</button>
              </>
            ) : (
              <>
                <button type="button" onClick={() => setConfirm("leave")} className={`${ghost} text-slate-600 hover:bg-slate-100`}><LogOut size={15} /> {t("Leave")}</button>
                {org.role === "owner" && (
                  <button type="button" onClick={() => setConfirm("delete")} className={`${ghost} text-rose-600 hover:bg-rose-50`}><Trash size={15} /> {t("Delete organization")}</button>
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
 * Organizations: a college, company, NGO or club. People ask to join with the code and an admin approves them
 * (no automatic entry). Approved members join the organization's groups with one tap. Personal reminders stay private.
 */
export default function Orgs() {
  const { t } = useI18n();
  const [params] = useSearchParams();
  const navigate = useNavigate();
  usePageMeta({ title: "Organizations", description: "Your college, company, NGO or club on GetRemindMe.", noindex: true });
  const [orgs, setOrgs] = useState(null);
  const [openId, setOpenId] = useState(null);
  const [code, setCode] = useState((params.get("code") || "").toUpperCase());
  const [note, setNote] = useState("");
  const [name, setName] = useState("");
  const [type, setType] = useState("college");
  const [showCreate, setShowCreate] = useState(false);
  const [busy, setBusy] = useState(null);

  const load = useCallback(
    () =>
      refreshOrgs()
        .then(setOrgs)
        .catch((err) => {
          setOrgs([]);
          notify.error(getErrorMessage(err));
        }),
    []
  );
  useEffect(() => {
    load();
  }, [load]);

  const join = async (e) => {
    e.preventDefault();
    if (code.trim().length < 4) return;
    setBusy("join");
    try {
      const o = await orgsApi.join(code.trim(), note.trim());
      setCode("");
      setNote("");
      notify.success(o.status === "pending" ? t("Request sent to {name}. You will get in once an admin approves.", { name: o.name }) : t("You are already in {name}.", { name: o.name }));
      if (params.get("code")) navigate("/orgs", { replace: true });
      await load();
      setOpenId(o.id);
    } catch (err) {
      notify.error(getErrorMessage(err));
    } finally {
      setBusy(null);
    }
  };

  const create = async (e) => {
    e.preventDefault();
    if (name.trim().length < 2) return;
    setBusy("create");
    try {
      const o = await orgsApi.create(name.trim(), type);
      setName("");
      setShowCreate(false);
      notify.success(t("Created. Share the code; you approve who gets in."));
      await load();
      setOpenId(o.id);
    } catch (err) {
      notify.error(getErrorMessage(err));
    } finally {
      setBusy(null);
    }
  };

  return (
    <AppPage title={t("Organizations")} subtitle={t("Your college, company, NGO or club. Join with a code; an admin approves you.")} backTo="/u" backLabel={t("Dashboard")}>
      <form onSubmit={join} className={`${card} p-4`}>
        <h2 className="mb-2 flex items-center gap-2 text-[14px] font-bold text-slate-900">
          <UserPlus size={17} className="text-blue-600" aria-hidden="true" /> {t("Ask to join")}
        </h2>
        <div className="grid gap-2 sm:grid-cols-[180px_1fr_auto]">
          <label className="sr-only" htmlFor="org-code">{t("Organization code")}</label>
          <input id="org-code" className={`${input} font-bold uppercase tracking-[0.14em]`} value={code} onChange={(e) => setCode(e.target.value.toUpperCase())} placeholder="ABCD2345" maxLength={16} autoCapitalize="characters" autoComplete="off" />
          <label className="sr-only" htmlFor="org-note">{t("Who are you? (for the admin)")}</label>
          <input id="org-note" className={input} value={note} onChange={(e) => setNote(e.target.value)} placeholder={t("Who are you? e.g. ECE 2023, roll 23101")} maxLength={120} />
          <button type="submit" disabled={busy === "join" || code.trim().length < 4} className={primary}>
            {busy === "join" ? <Loader2 size={16} className="animate-spin" /> : t("Send request")}
          </button>
        </div>
        <p className="mt-2 text-[12.5px] text-slate-500">{t("The admin sees your name and this note, and approves you. Your own reminders stay private.")}</p>
      </form>

      <div className="mt-3">
        {showCreate ? (
          <form onSubmit={create} className={`${card} p-4`}>
            <h2 className="mb-2 flex items-center gap-2 text-[14px] font-bold text-slate-900">
              <Briefcase size={17} className="text-indigo-600" aria-hidden="true" /> {t("Create an organization")}
            </h2>
            <div className="grid gap-2 sm:grid-cols-[1fr_200px_auto]">
              <label className="sr-only" htmlFor="org-name">{t("Name")}</label>
              <input id="org-name" className={input} value={name} onChange={(e) => setName(e.target.value)} placeholder={t("e.g. UIET Panjab University")} maxLength={80} />
              <label className="sr-only" htmlFor="org-type">{t("Type")}</label>
              <select id="org-type" className={input} value={type} onChange={(e) => setType(e.target.value)}>
                {ORG_TYPES.map(([id, label]) => (
                  <option key={id} value={id}>{t(label)}</option>
                ))}
              </select>
              <button type="submit" disabled={busy === "create" || name.trim().length < 2} className={primary}>
                {busy === "create" ? <Loader2 size={16} className="animate-spin" /> : t("Create")}
              </button>
            </div>
          </form>
        ) : (
          <button type="button" onClick={() => setShowCreate(true)} className={`${ghost} text-indigo-700 hover:bg-indigo-50`}>
            <Plus size={15} /> {t("Create an organization (for a CR, teacher, HR or NGO lead)")}
          </button>
        )}
      </div>

      <h2 className="mb-3 mt-8 px-1 text-[12px] font-bold text-slate-500">{t("Your organizations")}</h2>
      {orgs === null ? (
        <div className="flex justify-center py-10"><Loader2 size={22} className="animate-spin text-slate-400" /></div>
      ) : orgs.length === 0 ? (
        <div className={`${card} px-6 py-10 text-center`}>
          <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-indigo-50 text-indigo-600"><Briefcase size={22} /></span>
          <p className="mt-3 text-base font-bold text-slate-900">{t("Not in any organization yet")}</p>
          <p className="mx-auto mt-1 max-w-sm text-sm text-slate-500">{t("Get the code from your CR, teacher, HR or NGO lead and ask to join. Personal reminders work without one.")}</p>
        </div>
      ) : (
        <ul className="space-y-3">
          {orgs.map((o) => (
            <OrgCard
              key={o.id}
              org={o}
              t={t}
              open={openId === o.id}
              onToggle={() => setOpenId((id) => (id === o.id ? null : o.id))}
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
