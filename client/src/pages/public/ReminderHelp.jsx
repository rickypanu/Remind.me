import React, { useState } from "react";
import { Link } from "react-router-dom";
import { Smartphone, Bell, Send, Globe, CheckCircle, ChevronDown } from "../../components/icons";
import AppPage from "../../components/AppPage";
import usePageMeta from "../../utils/usePageMeta";
import { isLoggedIn } from "../../utils/auth";
import { useI18n } from "../../i18n";

/**
 * "My reminder did not ring": the fixes, by device. Most missed reminders are the phone saving battery or a
 * notification permission, not the server, so this page walks people through their own settings.
 */
const SECTIONS = [
  {
    id: "android",
    Icon: Smartphone,
    title: "Android phone",
    lead: "Android stops apps in the background to save battery. Samsung, Xiaomi, Redmi, Realme, Oppo, Vivo and OnePlus do it the most.",
    steps: [
      "Open Settings → Apps → Chrome (or GetRemindMe if you installed it) → Notifications, and turn them on.",
      "In the same app page, open Battery and choose Unrestricted (or “No restrictions”).",
      "Xiaomi / Redmi / Poco: Settings → Apps → Manage apps → Chrome → Autostart on, Battery saver → No restrictions.",
      "Samsung: Settings → Battery → Background usage limits → Never sleeping apps → add Chrome.",
      "Do not swipe the app away from recent apps every time; some phones treat that as “stop this app”.",
    ],
  },
  {
    id: "iphone",
    Icon: Smartphone,
    title: "iPhone / iPad",
    lead: "On iPhone, websites can only send notifications after they are added to the Home Screen (iOS 16.4 or newer).",
    steps: [
      "Open GetRemindMe in Safari.",
      "Tap Share → Add to Home Screen → Add.",
      "Open GetRemindMe from the new Home Screen icon (not from Safari) and sign in.",
      "Go to Profile → Notifications and tap Turn on alerts, then Allow.",
      "Also check Settings → Focus: if a Focus mode is on, allow GetRemindMe there. For the most reliable alerts on iPhone, connect Telegram too.",
    ],
  },
  {
    id: "desktop",
    Icon: Globe,
    title: "Laptop / desktop browser",
    lead: "Browser alerts work while the browser is running, even if the GetRemindMe tab is closed.",
    steps: [
      "Click the lock or tune icon next to the address bar → Notifications → Allow.",
      "Windows: Settings → System → Notifications → turn on notifications for Chrome / Edge. Turn off Do not disturb.",
      "Mac: System Settings → Notifications → Chrome / Safari → Allow notifications.",
      "If the browser is fully closed, alerts wait until you open it again. Telegram does not have this limit.",
    ],
  },
  {
    id: "telegram",
    Icon: Send,
    title: "Telegram (the backup that always works)",
    lead: "Telegram messages arrive like any chat message, on every phone, with no battery settings to change.",
    steps: [
      "Go to Profile → Notifications → Telegram and tap Connect.",
      "Telegram opens the GetRemindMe bot: tap Start.",
      "Done. Every reminder now also comes as a Telegram message.",
    ],
  },
];

function Section({ s, open, onToggle, t }) {
  const { Icon } = s;
  return (
    <section id={s.id} className="overflow-hidden rounded-[24px] bg-white shadow-[0_1px_2px_rgba(20,22,31,.04),0_10px_30px_-12px_rgba(20,22,31,.12)]">
      <button
        type="button"
        aria-expanded={open}
        aria-controls={`${s.id}-body`}
        onClick={onToggle}
        className="flex w-full items-center gap-3 px-5 py-4 text-left focus:outline-none focus-visible:bg-slate-50"
      >
        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-blue-50 text-blue-600"><Icon size={19} strokeWidth={2.3} /></span>
        <span className="min-w-0 flex-1">
          <span className="block text-[16px] font-bold text-slate-900">{t(s.title)}</span>
          <span className="block text-[13px] leading-snug text-slate-500">{t(s.lead)}</span>
        </span>
        <ChevronDown size={18} className={`shrink-0 text-slate-400 transition-transform ${open ? "rotate-180" : ""}`} aria-hidden="true" />
      </button>
      {open && (
        <ol id={`${s.id}-body`} className="space-y-3 border-t border-slate-100 px-5 py-4">
          {s.steps.map((step, i) => (
            <li key={i} className="flex gap-3 text-[14.5px] leading-relaxed text-slate-700">
              <span className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-blue-600 text-xs font-bold text-white" data-no-translate>{i + 1}</span>
              <span>{t(step)}</span>
            </li>
          ))}
        </ol>
      )}
    </section>
  );
}

export default function ReminderHelp() {
  const { t } = useI18n();
  usePageMeta({ title: "Reminder did not ring?", description: "Fix missed reminders on Android, iPhone, laptop and Telegram, step by step." });
  const [open, setOpen] = useState(() => {
    const hash = typeof window !== "undefined" ? window.location.hash.slice(1) : "";
    if (SECTIONS.some((s) => s.id === hash)) return hash;
    return /iPhone|iPad/.test(navigator.userAgent) ? "iphone" : /Android/.test(navigator.userAgent) ? "android" : "desktop";
  });
  const member = isLoggedIn();

  return (
    <AppPage
      title={t("Reminder did not ring?")}
      subtitle={t("Almost always it is a phone or browser setting. Pick your device and follow the steps.")}
      backTo={member ? "/notifications" : "/"}
      backLabel={member ? t("Notifications") : t("Home")}
    >
      <div className="mb-5 flex items-start gap-3 rounded-[20px] bg-blue-50 px-4 py-3.5 text-[14px] leading-snug text-blue-900">
        <Bell size={18} className="mt-0.5 shrink-0" aria-hidden="true" />
        <p>
          {t("Quick check: open Profile → Notifications and press “Send a test”. If the test arrives, your settings are fine.")}{" "}
          {member && <Link to="/notifications" className="font-bold underline">{t("Open Notifications")}</Link>}
        </p>
      </div>
      <div className="space-y-3">
        {SECTIONS.map((s) => (
          <Section key={s.id} s={s} t={t} open={open === s.id} onToggle={() => setOpen((o) => (o === s.id ? null : s.id))} />
        ))}
      </div>
      <div className="mt-6 flex items-start gap-3 rounded-[20px] bg-white px-4 py-4 text-[14px] leading-snug text-slate-600 ring-1 ring-slate-200">
        <CheckCircle size={18} className="mt-0.5 shrink-0 text-emerald-600" aria-hidden="true" />
        <p>
          {t("Still missing reminders after these steps? Write to us with your phone model and the reminder time, and we will look into it.")}{" "}
          <Link to="/about#contact" className="font-bold text-blue-700 underline">{t("Contact us")}</Link>
        </p>
      </div>
    </AppPage>
  );
}
