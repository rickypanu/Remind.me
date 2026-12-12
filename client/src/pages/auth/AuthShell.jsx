import React from "react";
import { Link } from "react-router-dom";
import Logo from "../../components/Logo";
import ThemeToggle from "../../components/ThemeToggle";
import { ArrowRight, Check } from "../../components/icons";
import { useI18n } from "../../i18n";

/** A little "checklist" drawn with plain shapes (no image to load). */
function ChecklistArt() {
  const row = (done, tone, w) => (
    <div className="flex items-center gap-3">
      <span
        className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full"
        style={{ background: done ? tone : "transparent", boxShadow: done ? "none" : "inset 0 0 0 2px rgb(255 255 255 / .45)" }}
      >
        {done && <Check size={15} strokeWidth={2.75} className="text-[#1c1c1e]" />}
      </span>
      <span className="h-2.5 rounded-full bg-white/35" style={{ width: w }} />
    </div>
  );
  return (
    <div aria-hidden="true" className="relative mx-auto w-[15rem] rotate-[-4deg] rounded-[1.75rem] bg-white/10 p-6 shadow-[0_30px_60px_-20px_rgba(0,0,0,.6)] backdrop-blur-sm">
      <div className="space-y-4">
        {row(true, "var(--st-lime)", "9rem")}
        {row(true, "var(--st-lav)", "7rem")}
        {row(false, "", "8rem")}
      </div>
    </div>
  );
}

/** Page frame shared by the account screens: on wide screens a dark grainy story panel beside the form card. */
export default function AuthShell({ children }) {
  const { t } = useI18n();
  return (
    <div className="rm-display relative min-h-screen bg-[color:var(--rm-page)] lg:grid lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
      <aside className="st-grain relative hidden overflow-hidden bg-[#1c1c1e] text-white lg:flex lg:flex-col lg:justify-between m-4 rounded-[2.25rem] p-10">
        <div className="st-on-dark flex items-center gap-2"><Logo to="/" /></div>
        <ChecklistArt />
        <div className="rounded-[1.75rem] bg-white/[.06] p-7">
          <h2 className="st-title text-[2.25rem] leading-[1.1] tracking-tight text-white">{t("Never miss a deadline again")}</h2>
          <p className="mt-3 max-w-sm text-[15px] leading-relaxed text-white/65">
            {t("Type it like you say it. GetRemindMe rings on your phone, your laptop and Telegram, even offline.")}
          </p>
          <Link to="/" className="mt-6 inline-flex items-center gap-3 rounded-full bg-white/10 py-1.5 pl-6 pr-1.5 text-sm font-semibold text-white hover:bg-white/15">
            {t("See how it works")}
            <span className="st-round st-round-lime h-11 w-11"><ArrowRight size={20} strokeWidth={1.9} /></span>
          </Link>
        </div>
      </aside>

      <div className="relative flex min-h-screen items-center justify-center px-4 pt-24 pb-10">
        <div className="absolute inset-x-0 top-0 z-10 flex items-center justify-between px-4 py-4 sm:px-6">
          <span className="lg:invisible"><Logo /></span>
          <ThemeToggle />
        </div>
        <main id="main" className="rm-rise relative w-full max-w-md rounded-[2rem] bg-white p-6 shadow-[0_2px_6px_rgba(20,20,22,.04),0_24px_48px_-24px_rgba(20,20,22,.18)] sm:p-9">
          {children}
        </main>
      </div>
    </div>
  );
}
