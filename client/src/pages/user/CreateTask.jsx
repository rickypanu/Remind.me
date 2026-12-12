import React, { useState, useRef, useEffect, useMemo } from "react";
import { useNavigate } from "react-router-dom";
import {
  Calendar,
  AlignLeft,
  Type,
  Tag,
  Loader2,
  CheckCircle2,
  AlertCircle,
  PenTool,
  Clock,
  Repeat,
  CalendarClock,
  CalendarDays,
  Sparkles,
  Mic,
  MicOff,
  ChevronDown,
  Plus,
} from "../../components/icons";
import { createTask } from "../../offline/taskStore";
import AppPage from "../../components/AppPage";
import notify from "../../utils/notify";
import usePageMeta from "../../utils/usePageMeta";
import { getIstNowInputValue, istInputToUtcIso, utcToIstInput } from "../../utils/date";
import { smartParse } from "../../utils/smartAdd";
import useSpeechRecognition from "../../hooks/useSpeechRecognition";
import { useI18n } from "../../i18n/index.jsx";
import { dateLocale } from "../../i18n/languages";
import TaskExtrasFields from "../../components/TaskExtrasFields";
import { cleanAlerts, cleanSteps } from "../../utils/taskExtras";

const SCHEDULES = [
  { id: "once", label: "Specific date", icon: CalendarClock },
  { id: "daily", label: "Every day", icon: Repeat },
  { id: "weekly", label: "Every week", icon: CalendarDays },
];

// Backend weekday numbers: 0 = Monday ... 6 = Sunday
const WEEKDAYS = [
  { n: 0, short: "Mon", long: "Monday" },
  { n: 1, short: "Tue", long: "Tuesday" },
  { n: 2, short: "Wed", long: "Wednesday" },
  { n: 3, short: "Thu", long: "Thursday" },
  { n: 4, short: "Fri", long: "Friday" },
  { n: 5, short: "Sat", long: "Saturday" },
  { n: 6, short: "Sun", long: "Sunday" },
];

// One-tap times for a one-time reminder. Values are IST wall-clock "YYYY-MM-DDTHH:mm" (what the picker holds).
const IST_MS = 330 * 60000;
const istValue = (ms) => new Date(ms + IST_MS).toISOString().slice(0, 16);
const atIstClock = (dayOffset, h, m = 0) => {
  const start = Math.floor((Date.now() + IST_MS) / 86400000) * 86400000 - IST_MS; // IST midnight today
  return istValue(start + dayOffset * 86400000 + (h * 60 + m) * 60000);
};
const TIME_PRESETS = [
  { label: "In 1 hour", value: () => istValue(Date.now() + 3600000) },
  { label: "Tonight 9pm", value: () => atIstClock(0, 21), onlyIfAhead: true },
  { label: "Tomorrow 9am", value: () => atIstClock(1, 9) },
  { label: "Tomorrow 6pm", value: () => atIstClock(1, 18) },
  { label: "In 3 days", value: () => atIstClock(3, 9) },
];

const CLOCK_PRESETS = [
  ["07:00", "7 am"],
  ["09:00", "9 am"],
  ["13:00", "1 pm"],
  ["18:00", "6 pm"],
  ["21:00", "9 pm"],
];
const CATEGORIES = ["Assignment", "Project", "Exam / Quiz", "Placement / Internship", "Extracurricular", "Personal"];
const voiceLang = (lang) => (lang === "en" ? "en-IN" : lang === "hinglish" ? "hi-IN" : dateLocale(lang));
// Fields the sentence in the title box can fill in. Once the person changes one by hand, the sentence leaves it alone.
const AUTO = ["schedule", "due_date", "time_of_day", "weekdays", "category"];

const fieldBase =
  "w-full pl-10 pr-4 py-2.5 bg-slate-100/70 border border-transparent rounded-xl text-sm text-slate-900 placeholder-slate-500 focus:bg-white focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/10 transition-all font-normal min-h-[44px]";

export default function CreateTask() {
  const navigate = useNavigate();
  usePageMeta({
    title: "New reminder",
    description: "Create a specific, daily or weekly reminder and get notified on Telegram and in your browser.",
    noindex: true,
  });

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const [formData, setFormData] = useState({
    title: "",
    description: "",
    category: "Assignment",
    due_date: atIstClock(1, 9), // a sensible default: one tap less for most reminders
    time_of_day: "09:00",
    ends_on: "",
  });
  const [scheduleType, setScheduleType] = useState("once");
  const [weekdays, setWeekdays] = useState([]);
  const [intervalDays, setIntervalDays] = useState(1);
  const [extras, setExtras] = useState({ priority: "normal", subtasks: [], alertOffsets: null });

  const [customCategory, setCustomCategory] = useState("");
  const { lang, t } = useI18n();
  const titleRef = useRef(null);
  const [moreOpen, setMoreOpen] = useState(false);
  // Which fields the person set by hand (the sentence never overwrites those) and which the sentence filled.
  const touched = useRef(new Set());
  const [autoFilled, setAutoFilled] = useState([]);
  const touch = (key) => touched.current.add(key);
  const customInputRef = useRef(null);

  // `min` for the picker must be IST wall-clock time (toISOString() alone is UTC, 5h30m behind)
  const now = getIstNowInputValue();
  const todayIst = now.slice(0, 10);

  useEffect(() => {
    if (formData.category === "Other" && customInputRef.current) {
      customInputRef.current.focus();
    }
  }, [formData.category]);

  const handleChange = (e) => {
    const { name, value } = e.target;
    if (name !== "title") touch(name === "category" ? "category" : name);
    setFormData((f) => ({ ...f, [name]: value }));
    setError("");
  };

  // "DBMS assignment friday 5pm" in the title box fills in the date, repeat and category by itself.
  const parsed = useMemo(() => {
    const text = formData.title.trim();
    if (text.length < 3) return null;
    const r = smartParse(text);
    const p = r?.payload;
    if (!p?.title) return null;
    const when = (r.found || []).some((f) => ["date", "time", "relative", "repeat", "part"].includes(f));
    return { p, when, title: p.title };
  }, [formData.title]);

  useEffect(() => {
    if (!parsed) {
      setAutoFilled([]);
      return;
    }
    const { p, when } = parsed;
    const filled = [];
    const free = (k) => !touched.current.has(k);
    if (when && free("schedule") && p.schedule_type && p.schedule_type !== scheduleType) {
      setScheduleType(p.schedule_type);
    }
    if (when) filled.push("schedule");
    const next = {};
    if (when && p.schedule_type === "once" && p.due_date && free("due_date")) {
      next.due_date = utcToIstInput(p.due_date);
      filled.push("due_date");
    }
    if (when && p.schedule_type !== "once" && p.time_of_day && free("time_of_day")) {
      next.time_of_day = p.time_of_day;
      filled.push("time_of_day");
    }
    if (when && p.schedule_type === "weekly" && free("weekdays") && p.weekdays?.length) {
      setWeekdays(p.weekdays);
      filled.push("weekdays");
    }
    if (CATEGORIES.includes(p.category) && free("category")) {
      next.category = p.category;
      filled.push("category");
    }
    if (Object.keys(next).length) setFormData((f) => ({ ...f, ...next }));
    setAutoFilled(filled);
    // scheduleType is read only to avoid a needless update; parsing reruns when the title changes
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [parsed]);

  const { listening, toggle: toggleMic } = useSpeechRecognition({
    lang: voiceLang(lang),
    getBaseText: () => formData.title,
    onText: (text) => setFormData((f) => ({ ...f, title: text.slice(0, 200) })),
    onUnsupported: () => notify.error("Voice input is not supported in this browser. Try Chrome, or type your reminder instead."),
    onError: () => notify.error("Couldn't use the microphone. Allow mic access in your browser settings and try again."),
  });
  const auto = (key) =>
    autoFilled.includes(key) ? (
      <span className="ml-1.5 inline-flex items-center gap-0.5 text-[11px] font-semibold text-blue-600">
        <Sparkles size={11} /> from your text
      </span>
    ) : null;

  const toggleDay = (n) => {
    touch("weekdays");
    setWeekdays((prev) => (prev.includes(n) ? prev.filter((d) => d !== n) : [...prev, n].sort()));
    setError("");
  };

  const fail = (message) => {
    setError(message);
    notify.error(message);
    setLoading(false);
  };

  const addAnother = useRef(false);
  const handleSubmit = async (e) => {
    e.preventDefault();
    if (loading) return;
    const again = addAnother.current;
    addAnother.current = false;
    setLoading(true);
    setError("");

    if (!formData.title.trim()) return fail("Please enter a title for your reminder.");
    if (formData.category === "Other" && !customCategory.trim()) {
      return fail("Please specify your custom category.");
    }

    // When the sentence held a date or time, save the clean title ("DBMS assignment"), not the whole sentence.
    const title = (parsed?.when && parsed.title) || formData.title.trim();
    const payload = {
      title: title.slice(0, 100),
      description: formData.description.trim() || null,
      category: formData.category === "Other" ? customCategory.trim() : formData.category,
      status: "pending",
      schedule_type: scheduleType,
      priority: extras.priority === "high" ? "high" : "normal",
      subtasks: cleanSteps(extras.subtasks),
      alert_offsets: cleanAlerts(extras.alertOffsets),
    };

    if (scheduleType === "once") {
      // The picker value is IST wall-clock time -> convert to UTC for storage
      const isoDate = istInputToUtcIso(formData.due_date);
      if (!isoDate) return fail("Please choose a valid due date and time.");
      if (new Date(isoDate) <= new Date()) return fail("Pick a date and time in the future.");
      payload.due_date = isoDate;
    } else {
      if (!formData.time_of_day) return fail("Please choose a time for the reminder.");
      payload.time_of_day = formData.time_of_day; // HH:MM in IST
      if (scheduleType === "daily" && intervalDays > 1) payload.interval_days = intervalDays;
      if (scheduleType === "weekly") {
        if (weekdays.length === 0) return fail("Pick at least one day of the week.");
        payload.weekdays = weekdays;
      }
      if (formData.ends_on) payload.ends_on = formData.ends_on;
    }

    try {
      // Saved to this device first (works with no connection), then uploaded in the background.
      await createTask(payload);
      const created =
        scheduleType === "once" ? "Reminder created." : scheduleType === "daily" ? "Daily reminder created." : "Weekly reminder created.";
      notify.success(navigator.onLine ? created : `${created} Saved on this device. It will sync when you're back online.`);
      if (again) {
        // Keep the schedule and category (lists of similar reminders), clear the rest.
        touched.current = new Set();
        setFormData((f) => ({ ...f, title: "", description: "" }));
        setExtras({ priority: "normal", subtasks: [], alertOffsets: null });
        setLoading(false);
        titleRef.current?.focus();
        return;
      }
      navigate("/u");
    } catch (err) {
      console.error("Could not save reminder locally", err);
      const message = "Couldn't save the reminder on this device. Please check your browser storage and try again.";
      setError(message);
      notify.error(message);
      setLoading(false);
    }
  };

  return (
    <AppPage title="New reminder" subtitle="One time, every day, or on the days you choose." backTo="/u" backLabel="Dashboard" width="narrow">
        <div className="bg-white/80 backdrop-blur-md rounded-2xl border border-slate-200/60 p-5 sm:p-8 shadow-[0_2px_12px_rgba(0,0,0,0.03)]">
          {error && (
            <div role="alert" className="mb-6 p-3 px-4 rounded-xl bg-rose-50 border border-rose-100 text-rose-700 flex items-start gap-2.5 text-sm font-medium">
              <AlertCircle size={16} className="shrink-0 text-rose-500 mt-0.5" />
              <span className="min-w-0 break-words">{error}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-5" noValidate>
            {/* Title: one line, read like the quick-add box */}
            <div>
              <label htmlFor="title" className="block text-xs font-medium text-slate-500 mb-1.5 ml-0.5">
                What and when
              </label>
              <div className="relative group">
                <Type className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-500 group-focus-within:text-blue-600 transition-colors" size={17} />
                <input
                  id="title"
                  ref={titleRef}
                  type="text"
                  name="title"
                  maxLength="200"
                  placeholder="e.g. DBMS assignment friday 5pm"
                  value={formData.title}
                  onChange={handleChange}
                  required
                  autoFocus
                  autoComplete="off"
                  aria-describedby="title-hint"
                  className={`${fieldBase} pr-12`}
                />
                <button
                  type="button"
                  onClick={toggleMic}
                  aria-pressed={listening}
                  aria-label={listening ? "Stop listening" : "Speak your reminder"}
                  className={`absolute right-1.5 top-1/2 -translate-y-1/2 grid h-9 w-9 place-items-center rounded-lg transition focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 ${listening ? "bg-rose-500 text-white" : "text-slate-500 hover:bg-white hover:text-blue-600"}`}
                >
                  {listening ? <MicOff size={17} /> : <Mic size={17} />}
                </button>
              </div>
              <p id="title-hint" className="mt-1.5 ml-0.5 text-xs text-slate-500" aria-live="polite">
                {parsed?.when
                  ? t("Saved as “{title}”. Date and time are filled in below.", { title: parsed.title })
                  : t("Write the date and time in the same line, or pick them below. Press Enter to save.")}
              </p>
            </div>

            {/* Schedule type */}
            <fieldset>
              <legend className="block text-xs font-medium text-slate-500 mb-1.5 ml-0.5">When should it remind you?{auto("schedule")}</legend>
              <div className="grid grid-cols-3 gap-1.5 p-1 rounded-xl bg-slate-100/80" role="radiogroup">
                {SCHEDULES.map(({ id, label, icon: Icon }) => {
                  const active = scheduleType === id;
                  return (
                    <button
                      key={id}
                      type="button"
                      role="radio"
                      aria-checked={active}
                      onClick={() => {
                        touch("schedule");
                        setScheduleType(id);
                        setError("");
                      }}
                      className={`flex flex-col sm:flex-row items-center justify-center gap-1 sm:gap-1.5 rounded-lg px-1.5 py-2 text-[12px] sm:text-sm font-semibold min-h-[44px] transition-all focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 ${
                        active ? "bg-white text-blue-700 shadow-sm" : "text-slate-500 hover:text-slate-800"
                      }`}
                    >
                      <Icon size={16} className="shrink-0" />
                      <span className="leading-tight text-center">{label}</span>
                    </button>
                  );
                })}
              </div>
            </fieldset>

            {/* Specific date */}
            {scheduleType === "once" && (
              <div>
                <label htmlFor="due_date" className="block text-xs font-medium text-slate-500 mb-1.5 ml-0.5">
                  Date &amp; time (IST){auto("due_date")}
                </label>
                <div className="relative group w-full">
                  <Calendar className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-500 group-focus-within:text-blue-600 transition-colors pointer-events-none z-10" size={17} />
                  <input
                    id="due_date"
                    type="datetime-local"
                    name="due_date"
                    min={now}
                    value={formData.due_date}
                    onChange={handleChange}
                    required
                    className={`${fieldBase} block pr-3 cursor-pointer appearance-none text-left`}
                  />
                </div>
                <div className="scrollbar-hide -mx-1 mt-2.5 flex gap-2 overflow-x-auto px-1 pb-0.5">
                  {TIME_PRESETS.filter((p) => !p.onlyIfAhead || p.value() > now).map((preset) => (
                    <button
                      key={preset.label}
                      type="button"
                      onClick={() => {
                        touch("due_date");
                        setFormData((f) => ({ ...f, due_date: preset.value() }));
                        setError("");
                      }}
                      className={`shrink-0 rounded-full border px-3 py-1.5 text-[12.5px] font-semibold transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 active:scale-95 ${
                        formData.due_date === preset.value()
                          ? "border-blue-600 bg-blue-600 text-white"
                          : "border-slate-200 bg-white text-slate-700 hover:border-blue-300 hover:text-blue-700"
                      }`}
                    >
                      {preset.label}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* Daily / weekly */}
            {scheduleType !== "once" && (
              <div className="space-y-4">
                {scheduleType === "daily" && (
                  <div className="flex items-center gap-3">
                    <span className="text-xs font-medium text-slate-500 ml-0.5">Repeat</span>
                    <button type="button" aria-label="Fewer days between reminders" onClick={() => setIntervalDays((n) => Math.max(1, n - 1))} className="h-9 w-9 rounded-full border border-slate-200 bg-white text-lg font-bold text-slate-700 hover:bg-slate-50">-</button>
                    <span className="min-w-[8rem] text-center text-sm font-bold text-slate-900" aria-live="polite">{intervalDays > 1 ? `Every ${intervalDays} days` : "Every day"}</span>
                    <button type="button" aria-label="More days between reminders" onClick={() => setIntervalDays((n) => Math.min(30, n + 1))} className="h-9 w-9 rounded-full border border-slate-200 bg-white text-lg font-bold text-slate-700 hover:bg-slate-50">+</button>
                  </div>
                )}
                {scheduleType === "weekly" && (
                  <fieldset>
                    <legend className="block text-xs font-medium text-slate-500 mb-1.5 ml-0.5">Repeat on{auto("weekdays")}</legend>
                    <div className="flex flex-wrap gap-2">
                      {WEEKDAYS.map(({ n, short, long }) => {
                        const on = weekdays.includes(n);
                        return (
                          <button
                            key={n}
                            type="button"
                            onClick={() => toggleDay(n)}
                            aria-pressed={on}
                            aria-label={long}
                            className={`h-11 min-w-11 flex-1 sm:flex-none px-3 rounded-xl text-sm font-semibold border transition-all focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 ${
                              on
                                ? "bg-blue-600 border-blue-600 text-white shadow-sm"
                                : "bg-white border-slate-200 text-slate-600 hover:border-blue-300 hover:text-blue-700"
                            }`}
                          >
                            {short}
                          </button>
                        );
                      })}
                    </div>
                  </fieldset>
                )}

                <div className="scrollbar-hide -mx-1 flex gap-2 overflow-x-auto px-1 pb-0.5" role="group" aria-label="Quick times">
                  {CLOCK_PRESETS.map(([value, label]) => (
                    <button
                      key={value}
                      type="button"
                      aria-pressed={formData.time_of_day === value}
                      onClick={() => {
                        touch("time_of_day");
                        setFormData((f) => ({ ...f, time_of_day: value }));
                      }}
                      className={`shrink-0 rounded-full border px-3 py-1.5 text-[12.5px] font-semibold transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 active:scale-95 ${
                        formData.time_of_day === value ? "border-blue-600 bg-blue-600 text-white" : "border-slate-200 bg-white text-slate-700 hover:border-blue-300 hover:text-blue-700"
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label htmlFor="time_of_day" className="block text-xs font-medium text-slate-500 mb-1.5 ml-0.5">
                      Time (IST){auto("time_of_day")}
                    </label>
                    <div className="relative group">
                      <Clock className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-500 group-focus-within:text-blue-600 transition-colors pointer-events-none" size={17} />
                      <input
                        id="time_of_day"
                        type="time"
                        name="time_of_day"
                        value={formData.time_of_day}
                        onChange={handleChange}
                        required
                        className={`${fieldBase} block cursor-pointer appearance-none text-left`}
                      />
                    </div>
                  </div>
                  <div>
                    <label htmlFor="ends_on" className="block text-xs font-medium text-slate-500 mb-1.5 ml-0.5">
                      Ends on <span className="text-slate-500 font-normal">(optional)</span>
                    </label>
                    <div className="relative group">
                      <Calendar className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-500 group-focus-within:text-blue-600 transition-colors pointer-events-none" size={17} />
                      <input
                        id="ends_on"
                        type="date"
                        name="ends_on"
                        min={todayIst}
                        value={formData.ends_on}
                        onChange={handleChange}
                        className={`${fieldBase} block cursor-pointer appearance-none text-left`}
                      />
                    </div>
                  </div>
                </div>
                <p className="text-xs text-slate-500 leading-relaxed">
                  {scheduleType === "daily"
                    ? intervalDays > 1 ? `You'll be reminded every ${intervalDays} days at this time until you delete it.` : "You'll be reminded every day at this time until you delete it."
                    : "You'll be reminded at this time on each chosen day until you delete it."}{" "}
                  Ticking it off only finishes that day&apos;s reminder.
                </p>
              </div>
            )}

            {/* Everything optional sits here, closed: most reminders need only the line above */}
            <div className="rounded-xl border border-slate-200/80">
              <button
                type="button"
                onClick={() => setMoreOpen((o) => !o)}
                aria-expanded={moreOpen}
                aria-controls="more-options"
                className="flex w-full items-center justify-between gap-2 px-4 py-3 text-left text-sm font-semibold text-slate-700 min-h-[44px] focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 rounded-xl"
              >
                <span>
                  More options
                  <span className="ml-2 font-normal text-slate-500">
                    {formData.category === "Other" ? customCategory || "Other" : formData.category}
                    {extras.priority === "high" ? " · Important" : ""}
                    {formData.description.trim() ? " · Note" : ""}
                  </span>
                </span>
                <ChevronDown size={17} className={`shrink-0 text-slate-400 transition-transform ${moreOpen ? "rotate-180" : ""}`} aria-hidden="true" />
              </button>
              {moreOpen && (
                <div id="more-options" className="space-y-5 border-t border-slate-100 px-4 pb-4 pt-4">
            {/* Category */}
            <div className="space-y-3">
              <div>
                <label htmlFor="category" className="block text-xs font-medium text-slate-500 mb-1.5 ml-0.5">
                  Category{auto("category")}
                </label>
                <div className="relative group">
                  <Tag className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-500 group-focus-within:text-blue-600 transition-colors pointer-events-none" size={17} />
                  <select
                    id="category"
                    name="category"
                    value={formData.category}
                    onChange={handleChange}
                    className={`${fieldBase} pr-8 cursor-pointer`}
                  >
                    <option value="Assignment">Assignment</option>
                    <option value="Project">Project</option>
                    <option value="Exam / Quiz">Exam / Quiz</option>
                    <option value="Placement / Internship">Placement / Internship</option>
                    <option value="Extracurricular">Extracurricular</option>
                    <option value="Personal">Personal</option>
                    <option value="Other">Other (specify)</option>
                  </select>
                </div>
              </div>

              {formData.category === "Other" && (
                <div className="relative group">
                  <PenTool className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-500 group-focus-within:text-blue-600 transition-colors" size={17} />
                  <input
                    type="text"
                    ref={customInputRef}
                    maxLength="40"
                    aria-label="Custom category name"
                    placeholder="Custom category name"
                    value={customCategory}
                    onChange={(e) => {
                      setCustomCategory(e.target.value);
                      setError("");
                    }}
                    className={fieldBase}
                  />
                </div>
              )}
            </div>

            {/* Description */}
            <div>
              <label htmlFor="description" className="block text-xs font-medium text-slate-500 mb-1.5 ml-0.5">
                Notes <span className="text-slate-500 font-normal">(optional)</span>
              </label>
              <div className="relative group">
                <AlignLeft className="absolute left-3.5 top-3 text-slate-500 group-focus-within:text-blue-600 transition-colors" size={17} />
                <textarea
                  id="description"
                  name="description"
                  maxLength="500"
                  placeholder="Add details or links"
                  value={formData.description}
                  onChange={handleChange}
                  rows="3"
                  className={`${fieldBase} resize-none`}
                ></textarea>
              </div>
            </div>

                  <TaskExtrasFields value={extras} onChange={setExtras} />
                </div>
              )}
            </div>

            {/* Action Bar */}
            <div className="pt-4 flex flex-col-reverse gap-3 sm:flex-row sm:items-center">
              <button
                type="button"
                disabled={loading}
                onClick={(e) => {
                  // Not a submit button: Enter in the title box must stay "save and go back".
                  addAnother.current = true;
                  e.currentTarget.form?.requestSubmit();
                }}
                className="w-full sm:w-auto whitespace-nowrap px-5 py-2.5 bg-slate-100 hover:bg-slate-200/80 text-slate-700 font-semibold rounded-full text-sm transition-all active:scale-[0.98] disabled:opacity-50 flex items-center justify-center gap-1.5 min-h-[48px]"
              >
                <Plus size={16} /> Save &amp; add another
              </button>

              <button
                type="submit"
                disabled={loading}
                className="w-full sm:flex-1 py-2.5 px-5 bg-blue-600 hover:bg-blue-700 text-white font-semibold rounded-full text-[15px] transition-all active:scale-[0.98] disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-1.5 min-h-[52px]"
              >
                {loading ? (
                  <>
                    <Loader2 className="animate-spin" size={18} />
                    <span>Saving…</span>
                  </>
                ) : (
                  <>
                    <CheckCircle2 size={16} strokeWidth={2.2} />
                    <span>Create Reminder</span>
                  </>
                )}
              </button>
            </div>
          </form>
        </div>
    </AppPage>
  );
}
