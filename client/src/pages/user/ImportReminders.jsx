import React, { useMemo, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Upload, ListChecks, Loader2, AlertTriangle } from "../../components/icons";
import AppPage from "../../components/AppPage";
import usePageMeta from "../../utils/usePageMeta";
import { readReminders, MAX_ROWS } from "../../utils/importReminders";
import { CATEGORIES } from "../../utils/categoryModel";
import { createTask } from "../../offline/taskStore";
import { formatDueIst } from "../../utils/date";
import { notify } from "../../utils/notify";
import { useI18n } from "../../i18n";

const card = "rounded-[24px] bg-white shadow-[0_1px_2px_rgba(20,22,31,.04),0_10px_30px_-12px_rgba(20,22,31,.12)]";
const EXAMPLE = "DBMS exam 12 dec 10am\nCOA exam 15 dec 2pm\nEmbedded systems viva 18 dec 11am\nevery monday 9am DSP lecture";

const whenOf = (p) => (p.schedule_type === "once" ? formatDueIst(p.due_date) : `${p.schedule_type === "daily" ? "Daily" : "Weekly"} · ${p.time_of_day}`);

/** Add a whole date sheet or timetable at once: paste lines or pick a CSV file, check the preview, add. */
export default function ImportReminders() {
  const { t } = useI18n();
  const navigate = useNavigate();
  usePageMeta({ title: "Import reminders", description: "Add a date sheet or timetable in one go.", noindex: true });
  const [text, setText] = useState("");
  const [rows, setRows] = useState(null);
  const [category, setCategory] = useState("auto");
  const [busy, setBusy] = useState(false);
  const fileRef = useRef(null);

  const preview = (value) => setRows(readReminders(value));
  const onFile = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    if (/\.(xlsx?|ods)$/i.test(file.name)) {
      notify.error(t("Excel files: open it, choose File → Download / Save as → CSV, then pick that file."));
      return;
    }
    if (file.size > 512 * 1024) {
      notify.error(t("That file is too large. Keep it under 500 KB."));
      return;
    }
    const content = await file.text();
    setText(content);
    preview(content);
  };

  const chosen = useMemo(() => (rows || []).filter((r) => r.keep && r.payload), [rows]);
  const toggle = (i) => setRows((list) => list.map((r, j) => (j === i && r.payload ? { ...r, keep: !r.keep } : r)));

  const addAll = async () => {
    if (!chosen.length || busy) return;
    setBusy(true);
    let added = 0;
    try {
      for (const r of chosen) {
        const payload = category === "auto" ? r.payload : { ...r.payload, category };
        await createTask(payload, { silent: true, learn: false });
        added += 1;
      }
      notify.success(t("{n} reminders added.", { n: added }));
      navigate("/u");
    } catch {
      notify.error(t("Added {n}, then something went wrong. Check your list.", { n: added }));
    } finally {
      setBusy(false);
    }
  };

  return (
    <AppPage title={t("Import reminders")} subtitle={t("Paste your date sheet or timetable, one reminder per line, or pick a CSV file.")} backTo="/u" backLabel={t("Dashboard")}>
      <section className={`${card} p-4 sm:p-5`}>
        <label htmlFor="import-text" className="mb-2 block text-[13px] font-bold text-slate-600">{t("One reminder per line")}</label>
        <textarea
          id="import-text"
          value={text}
          onChange={(e) => setText(e.target.value)}
          rows={7}
          placeholder={EXAMPLE}
          className="w-full resize-y rounded-2xl border border-slate-200 bg-white px-4 py-3 text-[15px] leading-relaxed text-slate-900 placeholder:text-slate-400 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-500/15"
        />
        <p className="mt-2 text-[12.5px] leading-snug text-slate-500">
          {t("Works like quick add: dates, times and “every monday” are understood. A CSV needs columns like title, date, time (and category, note).")}
        </p>
        <div className="mt-3 flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => preview(text)}
            disabled={!text.trim()}
            className="inline-flex h-11 items-center gap-2 rounded-2xl bg-blue-600 px-5 text-sm font-bold text-white shadow-md shadow-blue-500/25 transition hover:bg-blue-700 disabled:opacity-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 focus-visible:ring-offset-2"
          >
            <ListChecks size={16} strokeWidth={2.5} /> {t("Preview")}
          </button>
          <button
            type="button"
            onClick={() => fileRef.current?.click()}
            className="inline-flex h-11 items-center gap-2 rounded-2xl bg-white px-5 text-sm font-bold text-slate-700 ring-1 ring-slate-200 transition hover:bg-slate-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
          >
            <Upload size={16} strokeWidth={2.5} /> {t("Pick a CSV file")}
          </button>
          <input ref={fileRef} type="file" accept=".csv,.tsv,.txt,text/csv,text/plain,.xlsx,.xls" className="hidden" onChange={onFile} />
        </div>
      </section>

      {rows && (
        <section className="mt-6">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2 px-1">
            <h2 className="text-[12px] font-bold text-slate-500">
              {t("{n} of {total} selected", { n: chosen.length, total: rows.length })}
              {rows.length >= MAX_ROWS && ` · ${t("only the first {n} lines are read", { n: MAX_ROWS })}`}
            </h2>
            <label className="flex items-center gap-2 text-[13px] font-semibold text-slate-600">
              {t("Category")}
              <select value={category} onChange={(e) => setCategory(e.target.value)} className="h-9 rounded-xl border border-slate-200 bg-white px-2 text-[13px] font-semibold text-slate-800">
                <option value="auto">{t("Pick for each")}</option>
                {CATEGORIES.map((c) => <option key={c} value={c}>{t(c)}</option>)}
              </select>
            </label>
          </div>
          {rows.length === 0 ? (
            <p className="px-1 text-sm text-slate-500">{t("Nothing to import. Add at least one line.")}</p>
          ) : (
            <ul className={`${card} divide-y divide-slate-100 overflow-hidden`}>
              {rows.map((r, i) => (
                <li key={i}>
                  <label className={`flex items-start gap-3 px-4 py-3 ${r.payload ? "cursor-pointer hover:bg-slate-50" : "opacity-70"}`}>
                    <input type="checkbox" className="mt-1 h-4 w-4 accent-blue-600" checked={r.keep} disabled={!r.payload} onChange={() => toggle(i)} />
                    <span className="min-w-0 flex-1">
                      {r.payload ? (
                        <>
                          <span className="block truncate text-[15px] font-bold text-slate-900" data-no-translate>{r.payload.title}</span>
                          <span className="block text-[12.5px] text-slate-500">
                            <span data-no-translate>{whenOf(r.payload)}</span> · {t(category === "auto" ? r.payload.category : category)}
                          </span>
                        </>
                      ) : (
                        <span className="block truncate text-[14px] text-slate-600" data-no-translate>{r.source}</span>
                      )}
                      {(r.error || r.warning) && (
                        <span className="mt-0.5 flex items-center gap-1 text-[12px] font-semibold text-amber-700">
                          <AlertTriangle size={12} /> {t(r.error || r.warning)}
                        </span>
                      )}
                    </span>
                  </label>
                </li>
              ))}
            </ul>
          )}
          {chosen.length > 0 && (
            <button
              type="button"
              onClick={addAll}
              disabled={busy}
              className="mt-5 flex min-h-[50px] w-full items-center justify-center gap-2 rounded-2xl bg-blue-600 text-[15px] font-bold text-white shadow-md shadow-blue-500/25 transition hover:bg-blue-700 active:scale-[0.98] disabled:opacity-60 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 focus-visible:ring-offset-2"
            >
              {busy && <Loader2 size={16} className="animate-spin" />} {t("Add {n} reminders", { n: chosen.length })}
            </button>
          )}
        </section>
      )}
    </AppPage>
  );
}
