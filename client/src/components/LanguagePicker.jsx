import React, { useState } from "react";
import { Check, ChevronDown } from "./icons";
import { useI18n } from "../i18n";

const SHOWN = 6; // English, Hindi, Hinglish + three more; the rest open with "Show all"

/**
 * Language tiles for the Profile page: each language in its own script with the English name under it.
 * A radio group, so arrow keys and screen readers work like a normal choice list.
 */
export default function LanguagePicker() {
  const { lang, setLang, languages, t } = useI18n();
  const selectedIndex = languages.findIndex((l) => l.code === lang);
  const [open, setOpen] = useState(selectedIndex >= SHOWN);
  const list = open ? languages : languages.slice(0, SHOWN);
  const current = languages[selectedIndex] || languages[0];

  const onKey = (e, i) => {
    const step = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key];
    if (!step) return;
    e.preventDefault();
    const next = (i + step + list.length) % list.length;
    setLang(list[next].code);
    e.currentTarget.parentElement?.children[next]?.focus();
  };

  return (
    <div className="rounded-[1.5rem] bg-white p-3 shadow-[0_1px_2px_rgba(20,20,22,.04),0_18px_40px_-24px_rgba(20,20,22,.18)]">
      <div className="mb-2.5 flex items-center justify-between gap-2 px-1">
        <p className="text-[13px] font-medium text-slate-500">
          {t("Showing the app in")} <span className="font-semibold text-slate-900" data-no-translate>{current.label}</span>
        </p>
        <span className="rounded-full bg-[color:var(--st-grey)] px-2.5 py-1 text-[11px] font-semibold text-slate-600" data-no-translate>
          {languages.length}
        </span>
      </div>

      <div role="radiogroup" aria-label={t("Language")} className="grid grid-cols-3 gap-1.5">
        {list.map((l, i) => {
          const on = l.code === lang;
          return (
            <button
              key={l.code}
              type="button"
              role="radio"
              aria-checked={on}
              tabIndex={on || (!list.some((x) => x.code === lang) && i === 0) ? 0 : -1}
              onClick={() => setLang(l.code)}
              onKeyDown={(e) => onKey(e, i)}
              lang={l.code === "hinglish" ? "hi-Latn" : l.code}
              dir={l.dir || "ltr"}
              data-no-translate
              className={`relative flex min-h-[3.5rem] min-w-0 flex-col items-start justify-center rounded-[1.1rem] px-3 py-2 text-left transition active:scale-[.97] focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 ${
                on ? "st-lang-on" : "bg-[color:var(--st-grey)] hover:bg-[color:var(--st-grey-2)]"
              }`}
            >
              <span className="block max-w-full truncate text-[15px] font-semibold leading-tight">{l.label}</span>
              {l.english !== l.label && <span className="mt-0.5 block max-w-full truncate text-[11px] font-medium opacity-70">{l.english}</span>}
              {on && (
                <span className="st-lang-check absolute right-1.5 top-1.5 flex h-[1.125rem] w-[1.125rem] items-center justify-center rounded-full" aria-hidden="true">
                  <Check size={11} strokeWidth={3} />
                </span>
              )}
            </button>
          );
        })}
      </div>

      {languages.length > SHOWN && (
        <button
          type="button"
          onClick={() => setOpen((v) => !v)}
          aria-expanded={open}
          className="mt-2 flex w-full items-center justify-center gap-1.5 rounded-full py-2 text-[13px] font-semibold text-slate-600 hover:bg-[color:var(--st-grey)] focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
        >
          {open ? t("Show fewer") : t("Show all languages")}
          <ChevronDown size={15} className={`transition-transform ${open ? "rotate-180" : ""}`} />
        </button>
      )}
    </div>
  );
}
