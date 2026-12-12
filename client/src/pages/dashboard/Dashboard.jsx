import React, { useCallback, useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Link } from "react-router-dom";
import { Coffee, Sun, CalendarDays, X, Search, Plus } from "../../components/icons";
import { APP_TIMEZONE, formatDueIst, formatIstDayLabel, getIstHour } from "../../utils/date";
import TaskCard from "../tasks/TaskCard";
import Header from "../components/Header";
import notify from "../../utils/notify";
import { isLoggedIn } from "../../utils/auth";
import usePageMeta from "../../utils/usePageMeta";
import useOfflineTasks from "../../offline/useOfflineTasks";
import { createTask } from "../../offline/taskStore";
import confetti from "../../utils/confetti";
import { takePendingInvite } from "../../utils/invite";
import { socialApi } from "../../api";
import { PENDING_KEY } from "../../components/site/TryIt";
import { syncLearning } from "../../utils/learning";
import useMe, { userIdOf } from "../../hooks/useMe";
import useDashboardTasks from "../../hooks/useDashboardTasks";
import { filterByIstDate, greetingForHour } from "./buckets";
import CompletedArchive from "./CompletedArchive";
import DashboardTabs from "./DashboardTabs";
import CalendarPopover from "./CalendarPopover";
import CategoryBar from "../../components/CategoryBar";
import { categoryCounts, dayCounts } from "../../utils/taskExtras";
import EmptyState from "./EmptyState";
import MagicAddForm from "./MagicAddForm";
import TaskGroups from "./TaskGroups";
import OverdueBanner from "./OverdueBanner";
import NextUp from "./NextUp";
import WeekStrip from "./WeekStrip";
import GlanceCards from "./GlanceCards";
import AlertsStatus from "./AlertsStatus";
import FeedbackAsk from "./FeedbackAsk";
import GettingStarted from "./GettingStarted";
import TaskSkeleton from "./TaskSkeleton";
import { useI18n } from "../../i18n/index.jsx";

const EMPTY_STATES = {
  today: { Icon: Coffee, title: "Nothing due today", body: "You're all caught up. Enjoy your break!", cta: "Add a reminder" },
  upcoming: { Icon: CalendarDays, title: "Nothing planned yet", body: "Add a reminder to plan ahead.", cta: "Add a reminder" },
};

/** Nothing left for today: a bell that wiggles, a few floating dots and one clear next step. */
function TodayEmpty({ done, t }) {
  return (
    <section className="tp-empty relative overflow-hidden rounded-[1.5rem] bg-white px-5 py-7 text-center shadow-[0_1px_2px_rgba(20,22,31,.04),0_10px_30px_-12px_rgba(20,22,31,.12)]">
      <span aria-hidden="true" className="tp-dot tp-dot--a" />
      <span aria-hidden="true" className="tp-dot tp-dot--b" />
      <span aria-hidden="true" className="tp-dot tp-dot--c" />
      <span aria-hidden="true" className="tp-dot tp-dot--d" />
      <svg viewBox="0 0 64 64" width="54" height="54" aria-hidden="true" className="tp-bell mx-auto">
        <path d="M32 8c-9 0-15 7-15 16v9l-5 8h40l-5-8v-9c0-9-6-16-15-16Z" className="fill-blue-600" />
        <path d="M25 47a7 7 0 0 0 14 0Z" className="fill-blue-400" />
        <circle cx="32" cy="8" r="3" className="fill-blue-600" />
      </svg>
      <h2 className="mt-3 text-[19px] font-bold leading-tight tracking-tight text-slate-900">
        {done ? t("All done for today") : t("A fresh day. Make it count.")}
      </h2>
      <p className="mx-auto mt-1.5 max-w-[26ch] text-sm font-medium leading-snug text-slate-500">
        {done ? t("You're all caught up. Enjoy your break!") : t("Your day is a blank page. Let's fill it.")}
      </p>
      <Link
        to="/create-task"
        className="tp-cta mt-5 inline-flex items-center gap-1.5 rounded-full bg-blue-600 px-5 py-2.5 text-sm font-bold text-white shadow-md shadow-blue-500/25 hover:bg-blue-700 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 focus-visible:ring-offset-2"
      >
        <Plus size={16} strokeWidth={2.5} aria-hidden="true" />
        {t("Add a reminder")}
      </Link>
    </section>
  );
}

const savedOfflineNote = (t) => (navigator.onLine ? "" : " " + t("Saved on this device."));

export default function Dashboard() {
  const { t, locale } = useI18n();
  const navigate = useNavigate();
  usePageMeta({
    title: "Dashboard",
    description: "Your reminders for today and upcoming days, including daily and weekly repeats.",
    noindex: true,
  });

  const [activeTab, setActiveTab] = useState("today");
  const [selectedDate, setSelectedDate] = useState(null); // "YYYY-MM-DD" (an IST day) or null
  const [catFilter, setCatFilter] = useState(null);
  const [searching, setSearching] = useState(false);
  const [query, setQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");

  // Auth guard (expired sessions are handled globally by the API client)
  useEffect(() => {
    if (!isLoggedIn()) navigate("/login", { replace: true });
  }, [navigate]);

  // Profile: network first, then the copy saved on this device (so the greeting works offline)
  const me = useMe();
  const userInfo = me.data || null;
  const userId = me.isPending ? undefined : userIdOf(userInfo);

  // Reminders: read from IndexedDB, written to IndexedDB first, uploaded in the background
  const { tasks, ready, toggleTask, editTask, removeTask } = useOfflineTasks(userId);
  const isOffline = typeof navigator !== "undefined" && !navigator.onLine;
  const { missed, today, upcoming, upcomingGroups, completed, doneTodayCount } = useDashboardTasks(tasks);

  // A reminder typed into the public home-page demo is saved here once the person has signed in.
  useEffect(() => {
    if (!userId) return;
    let raw = null;
    try { raw = sessionStorage.getItem(PENDING_KEY); sessionStorage.removeItem(PENDING_KEY); } catch { /* storage blocked */ }
    if (!raw) return;
    try {
      const { payload, savedAt } = JSON.parse(raw);
      if (payload?.title && Date.now() - savedAt < 24 * 3600 * 1000) {
        createTask(payload).then(() => notify.success(t("Your reminder was added.")), () => {});
      }
    } catch { /* ignore a malformed value */ }
  }, [userId, t]);

  // What quick add learned on other devices (encrypted on the account) is merged in once per visit.
  useEffect(() => {
    if (userId) syncLearning();
  }, [userId]);

  // A friend's invite link (/join/CODE) is used once the person is signed in.
  useEffect(() => {
    if (!userId) return;
    const code = takePendingInvite();
    if (!code) return;
    socialApi.join(code).then(
      (res) => notify.success(res.message),
      (error) => notify.error(error, "That invite code could not be used."),
    );
  }, [userId]);


  const handleToggle = useCallback(
    async (task) => {
      const result = await toggleTask(task);
      const next = result?.task;
      if (next) {
        if (task.status !== "completed" && (next.status === "completed" || next.schedule_type !== "once")) {
          // Everything due today is now done: the big one. Otherwise a small burst.
          const lastOne = today.filter((x) => x.id !== task.id && x.status !== "completed").length === 0 && today.some((x) => x.id === task.id);
          confetti({ big: lastOne });
        }
        let message = next.status === "completed" ? t("Task marked complete!") : t("Task moved back to pending");
        if (next.schedule_type !== "once" && task.status !== "completed") {
          message =
            next.status === "pending" && next.due_date
              ? `Done! Next reminder: ${formatDueIst(next.due_date)} IST`
              : "Done! That was the last reminder in this series.";
        }
        // A one-time reminder can be taken back for a few seconds (repeating ones already moved on to the next date).
        if (next.status === "completed" && next.schedule_type === "once" && task.status !== "completed") {
          notify.undo(message + savedOfflineNote(t), () => { toggleTask(next).catch(() => {}); }, { label: t("Undo") });
        } else {
          notify.success(message + savedOfflineNote(t));
        }
      }
      return result;
    },
    [toggleTask, t, today]
  );

  // "Remind me later": moves a one-time reminder (its alerts are re-armed on the server); Undo puts the time back.
  const handleSnooze = useCallback(
    async (task, at) => {
      const before = task.due_date;
      try {
        await editTask(task.id, { due_date: at });
        notify.undo(`${t("Moved to")} ${formatDueIst(at)}` + savedOfflineNote(t), () => { editTask(task.id, { due_date: before }).catch(() => {}); }, { label: t("Undo") });
      } catch {
        notify.error(t("Couldn't move that reminder. Please try again."));
      }
    },
    [editTask, t]
  );

  const handleDelete = useCallback(
    async (task) => {
      await removeTask(task);
      notify.success(t("Reminder deleted.") + savedOfflineNote(t));
    },
    [removeTask, t]
  );

  const cardProps = (task) => ({ task, onToggle: handleToggle, onDelete: handleDelete, onEdit: editTask, onSnooze: handleSnooze });

  const greeting = useMemo(() => greetingForHour(getIstHour()), []);
  const tabs = useMemo(
    () => [
      { id: "today", label: t("Today"), count: today.length, icon: Sun },
      { id: "upcoming", label: t("Upcoming"), count: upcoming.length, icon: CalendarDays },
    ],
    [today.length, upcoming.length, t]
  );
  const categories = useMemo(() => categoryCounts(tasks), [tasks]);
  useEffect(() => {
    if (catFilter && !categories.some((c) => c.name === catFilter)) setCatFilter(null);
  }, [categories, catFilter]);
  const byCat = useCallback((list) => (catFilter ? list.filter((x) => x.category === catFilter) : list), [catFilter]);
  const titles = useMemo(() => [...new Set(tasks.map((x) => x.title).filter(Boolean))].slice(0, 200), [tasks]);
  // Quick chips from the person's own habits: one-time reminders they have added at least twice
  const myQuick = useMemo(() => {
    const seen = new Map();
    for (const x of tasks) {
      if (x.deleted || !x.title || (x.schedule_type && x.schedule_type !== "once")) continue;
      const key = x.title.trim().toLowerCase();
      const row = seen.get(key) || { title: x.title.trim(), n: 0 };
      row.n += 1;
      seen.set(key, row);
    }
    return [...seen.values()].filter((r) => r.n >= 2 && r.title.length <= 40).sort((a, b) => b.n - a.n).slice(0, 4).map((r) => r.title);
  }, [tasks]);
  const counts = useMemo(() => dayCounts(tasks), [tasks]);
  const needle = query.trim().toLowerCase();
  const searchHits = useMemo(() => {
    if (!searching || !needle) return [];
    return byCat(tasks.filter((x) => !x.deleted && `${x.title} ${x.category || ""} ${x.description || ""}`.toLowerCase().includes(needle)))
      .filter((x) => (statusFilter === "done" ? x.status === "completed" : statusFilter === "pending" ? x.status !== "completed" : true));
  }, [searching, needle, tasks, byCat, statusFilter]);
  const displayedTasks = byCat(activeTab === "upcoming" ? upcoming : today);
  const filteredUpcomingGroups = useMemo(
    () => upcomingGroups.map((g) => ({ ...g, tasks: byCat(g.tasks) })).filter((g) => g.tasks.length),
    [upcomingGroups, byCat]
  );
  const empty = EMPTY_STATES[activeTab];

  // Calendar filter: every reminder due on the picked IST day, replacing the Today / Upcoming list until cleared.
  const dateLabel = useMemo(() => (selectedDate ? formatIstDayLabel(selectedDate) : ""), [selectedDate]);
  const dateMatches = useMemo(() => (selectedDate ? byCat(filterByIstDate(tasks, selectedDate)) : []), [tasks, selectedDate, byCat]);
  const dateGroups = useMemo(() => [{ key: "picked", label: dateLabel, tasks: dateMatches }], [dateLabel, dateMatches]);
  const jump = useCallback((id) => {
    requestAnimationFrame(() => document.getElementById(id)?.scrollIntoView({ behavior: "smooth", block: "start" }));
  }, []);
  const changeTab = useCallback((id) => {
    setSelectedDate(null); // choosing Today / Upcoming leaves the date filter
    setActiveTab(id);
  }, []);


  // Opened from a notification (/u#task-<id>): show that reminder, scroll to it and flash it once.
  useEffect(() => {
    if (!ready) return undefined;
    const show = () => {
      const m = /^#task-([\w-]+)$/.exec(window.location.hash || "");
      if (!m) return;
      const id = m[1];
      if (upcoming.some((x) => String(x.id) === id) && activeTab !== "upcoming") changeTab("upcoming");
      let tries = 0;
      const find = () => {
        const el = document.getElementById(`task-${id}`);
        if (el) {
          el.scrollIntoView({ behavior: "smooth", block: "center" });
          el.classList.remove("st-flash");
          void el.offsetWidth; // restart the animation
          el.classList.add("st-flash");
          el.focus?.({ preventScroll: true });
          window.history.replaceState(null, "", window.location.pathname + window.location.search);
        } else if (tries++ < 10) {
          setTimeout(find, 120);
        }
      };
      requestAnimationFrame(find);
    };
    show();
    window.addEventListener("hashchange", show);
    return () => window.removeEventListener("hashchange", show);
  }, [ready, upcoming, activeTab, changeTab]);

  return (
    <div className="min-h-screen bg-[color:var(--rm-page)] pb-6 text-slate-900 antialiased relative overflow-x-clip">
      <Header />

      <main id="main" className="mx-auto max-w-3xl px-4 sm:px-6">
        {/* Greeting: calm, light headline (Studio look) */}
        <div className="pt-1 pb-3">
          <p className="text-[12.5px] font-medium text-slate-500 mb-0.5">
            {new Date().toLocaleDateString(locale, { weekday: "long", month: "long", day: "numeric", timeZone: APP_TIMEZONE })}
          </p>
          <h1 className="st-title text-[1.625rem] sm:text-[2.125rem] leading-[1.12] text-slate-900 tracking-tight text-balance">
            {t(greeting)},{" "}
            <span data-no-translate>{userInfo?.username ? userInfo.username.split(" ")[0] : t("there")}</span>
          </h1>
          {ready && (
            <p className="mt-1 text-[13.5px] font-medium text-slate-500">
              {today.length > 0 ? t("{n} to do today", { n: today.length }) : doneTodayCount > 0 ? t("All done for today") : t("Nothing due today")}
              {missed.length > 0 && <span className="text-rose-600"> · {t("{n} overdue", { n: missed.length })}</span>}
            </p>
          )}
        </div>

        {ready && <AlertsStatus hasPending={today.length + upcoming.length > 0} />}

        {ready && tasks.some((x) => !x.deleted) && (
          <GlanceCards
            today={today.length}
            doneToday={doneTodayCount}
            upcoming={upcoming}
            missed={missed.length}
            completed={completed.length}
            onToday={() => { changeTab("today"); jump("task-panel"); }}
            onUpcoming={() => { changeTab("upcoming"); jump("task-panel"); }}
            onOverdue={() => jump("overdue-anchor")}
            onDone={() => jump("archive-anchor")}
          />
        )}

        {ready && <NextUp tasks={tasks} />}

        {ready && <GettingStarted hasTasks={tasks.some((x) => !x.deleted)} />}

        <MagicAddForm isOffline={isOffline} titles={titles} quick={myQuick} isNew={ready && !tasks.some((x) => !x.deleted)} />

        {ready && <FeedbackAsk doneCount={completed.length} />}

        <div id="overdue-anchor" className="scroll-mt-20"><OverdueBanner tasks={byCat(missed)} cardProps={cardProps} /></div>

        <div className="mb-3 flex items-center gap-1.5">
          <div className="min-w-0 flex-1">
            <DashboardTabs
              tabs={tabs}
              active={selectedDate ? null : activeTab}
              onChange={changeTab}
              panelId="task-panel"
            />
          </div>
          <CalendarPopover value={selectedDate} label={dateLabel} counts={counts} onChange={setSelectedDate} />
          <button
            type="button"
            onClick={() => { setSearching((x) => !x); setQuery(""); }}
            aria-pressed={searching}
            aria-label={t("Search reminders")}
            title={t("Search reminders")}
            className={`st-round h-10 w-10 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 ${searching ? "st-round-ink" : "bg-[color:var(--st-grey)] text-slate-700 hover:bg-[color:var(--st-grey-2)]"}`}
          >
            <Search size={18} strokeWidth={2} aria-hidden="true" />
          </button>
        </div>

        {ready && <WeekStrip counts={counts} value={selectedDate} onChange={setSelectedDate} />}


        {searching && (
          <div className="mb-4">
            <input
              type="search"
              autoFocus
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={t("Search your reminders…")}
              aria-label={t("Search your reminders…")}
              className="min-h-[46px] w-full rounded-2xl border border-slate-200 bg-white px-4 text-[15px] text-slate-900 placeholder-slate-500 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/10"
            />
            <div className="mt-2 flex gap-2">
              {[["all", "All"], ["pending", "To do"], ["done", "Done"]].map(([id, label]) => (
                <button key={id} type="button" aria-pressed={statusFilter === id} onClick={() => setStatusFilter(id)} className={`h-8 rounded-full px-3.5 text-[13px] font-bold focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 ${statusFilter === id ? "bg-blue-600 text-white" : "bg-slate-200/60 text-slate-600"}`}>
                  {t(label)}
                </button>
              ))}
            </div>
          </div>
        )}

        {categories.length > 1 && <CategoryBar categories={categories} value={catFilter} onChange={setCatFilter} />}

        {selectedDate && (
          <div className="mb-4 flex items-center justify-between gap-3 rounded-2xl border border-blue-100 bg-blue-50 px-4 py-2.5">
            <p className="min-w-0 text-xs font-semibold text-blue-900" role="status">
              {t("Showing reminders for")} <span className="font-bold">{dateLabel}</span> · {dateMatches.length}
            </p>
            <button
              type="button"
              onClick={() => setSelectedDate(null)}
              className="inline-flex shrink-0 items-center gap-1 rounded-full bg-white px-2.5 py-1 text-[11px] font-bold text-slate-700 shadow-sm hover:text-slate-900 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
            >
              <X size={12} strokeWidth={3} aria-hidden="true" />
              {t("Clear")}
            </button>
          </div>
        )}

        <div
          className="scroll-mt-20"
          id="task-panel"
          role="tabpanel"
          {...(selectedDate ? { "aria-label": t("Reminders for {date}", { date: dateLabel }) } : { "aria-labelledby": `tab-${activeTab}` })}
          tabIndex={-1}
        >
          {!ready ? (
            <div className="grid gap-2.5 mb-5" aria-busy="true" aria-label={t("Loading tasks")}>
              <TaskSkeleton />
              <TaskSkeleton />
              <TaskSkeleton />
            </div>
          ) : searching && needle ? (
            <div className="mb-5">
              {searchHits.length === 0 ? (
                <EmptyState Icon={Search} title={t("No matches")} body={t("Try a different word.")} cta={t("Add a reminder")} />
              ) : (
                <TaskGroups groups={[{ key: "search", label: `${searchHits.length} ${t("found")}`, tasks: searchHits }]} cardProps={cardProps} />
              )}
            </div>
          ) : selectedDate ? (
            <div className="mb-5">
              {dateMatches.length === 0 ? (
                <EmptyState Icon={CalendarDays} title={t("Nothing on {date}", { date: dateLabel })} body={t("No reminders are set for that day.")} cta={t("Add a reminder")} />
              ) : (
                <TaskGroups groups={dateGroups} cardProps={cardProps} />
              )}
            </div>
          ) : activeTab === "upcoming" && filteredUpcomingGroups.length > 0 ? (
            <div className="mb-5">
              <TaskGroups groups={filteredUpcomingGroups} cardProps={cardProps} />
            </div>
          ) : (
            <div className="grid gap-2.5 mb-5">
              {displayedTasks.length === 0 && activeTab === "today" && !catFilter ? (
                <TodayEmpty done={doneTodayCount > 0} t={t} />
              ) : displayedTasks.length === 0 ? (
                <EmptyState Icon={empty.Icon} title={t(empty.title)} body={t(empty.body)} cta={t(empty.cta)} />
              ) : (
                displayedTasks.map((task) => <TaskCard key={task.id} {...cardProps(task)} isPrevious={false} />)
              )}
            </div>
          )}
        </div>

        <div id="archive-anchor" className="scroll-mt-20"><CompletedArchive tasks={completed} cardProps={cardProps} /></div>
      </main>
    </div>
  );
}
