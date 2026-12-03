import React, { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { CalendarDays, Download, ExternalLink } from "./icons";
import { downloadICS, googleCalendarUrl } from "../utils/calendar";
import { useI18n } from "../i18n";

/** Small "add to calendar" button for one reminder: Google Calendar, or an .ics file for Apple Calendar / Outlook. */
export default function CalendarMenu({ task, className = "" }) {
  const { t } = useI18n();
  const [open, setOpen] = useState(false);
  const [pos, setPos] = useState(null);
  const box = useRef(null);
  const menu = useRef(null);
  const google = googleCalendarUrl(task);

  useEffect(() => {
    if (!open) return undefined;
    const away = (e) => !box.current?.contains(e.target) && !menu.current?.contains(e.target) && setOpen(false);
    const esc = (e) => e.key === "Escape" && setOpen(false);
    const close = () => setOpen(false);
    document.addEventListener("pointerdown", away);
    document.addEventListener("keydown", esc);
    window.addEventListener("scroll", close, true);
    window.addEventListener("resize", close);
    return () => {
      document.removeEventListener("pointerdown", away);
      document.removeEventListener("keydown", esc);
      window.removeEventListener("scroll", close, true);
      window.removeEventListener("resize", close);
    };
  }, [open]);

  if (!google) return null;
  const item = "flex w-full items-center gap-2.5 px-3.5 py-2.5 text-left text-[13.5px] font-semibold text-slate-800 hover:bg-slate-50 focus:outline-none focus-visible:bg-slate-50";

  return (
    <div ref={box} className={`relative ${className}`}>
      <button
        type="button"
        aria-label={`${t("Add to calendar")}: ${task.title}`}
        title={t("Add to calendar")}
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={(e) => {
          // The menu is drawn on <body> (cards and dialogs clip their overflow), placed under this button.
          const r = e.currentTarget.getBoundingClientRect();
          const below = window.innerHeight - r.bottom > 130;
          setPos({ right: Math.max(8, window.innerWidth - r.right), top: below ? r.bottom + 6 : undefined, bottom: below ? undefined : window.innerHeight - r.top + 6 });
          setOpen((o) => !o);
        }}
        className="text-slate-500 hover:text-blue-600 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 p-2.5 rounded-xl hover:bg-blue-50 transition-all"
      >
        <CalendarDays size={17} strokeWidth={2.5} />
      </button>
      {open && pos && createPortal(
        <div ref={menu} role="menu" style={{ position: "fixed", ...pos }} className="z-[90] w-56 overflow-hidden rounded-2xl bg-white py-1 shadow-[0_12px_40px_-12px_rgba(20,22,31,.35)] ring-1 ring-slate-200">
          <a role="menuitem" href={google} target="_blank" rel="noopener noreferrer" onClick={() => setOpen(false)} className={item}>
            <ExternalLink size={15} strokeWidth={2.4} className="text-blue-600" /> {t("Google Calendar")}
          </a>
          <button
            role="menuitem"
            type="button"
            onClick={() => {
              downloadICS([task], (task.title || "reminder").replace(/[^\p{L}\p{N}]+/gu, "-").slice(0, 40));
              setOpen(false);
            }}
            className={item}
          >
            <Download size={15} strokeWidth={2.4} className="text-blue-600" /> {t("Apple / Outlook (.ics)")}
          </button>
        </div>,
        document.body,
      )}
    </div>
  );
}
