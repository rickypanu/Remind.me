import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { BellRing, BellOff, Loader2, Send, X } from "../../components/icons";
import usePush from "../../utils/usePush";
import useMe from "../../hooks/useMe";
import { webpushApi } from "../../api";
import notify from "../../utils/notify";
import { useI18n } from "../../i18n";

const HIDE_KEY = "rm-alerts-nudge-hidden-until";
const HIDE_DAYS = 3;

function hiddenNow() {
  try {
    return Number(localStorage.getItem(HIDE_KEY) || 0) > Date.now();
  } catch {
    return false;
  }
}

/**
 * Where reminders will ring, in one line, so people trust the app:
 *   on:      "Rings on this device · Telegram"  + a test button
 *   blocked: a warning with the fix
 *   off:     right after the first reminder, a short ask to turn alerts on (can be hidden for 3 days)
 * Hidden while the first-run checklist (GettingStarted) is still showing, because it asks the same thing.
 */
export default function AlertsStatus({ hasPending }) {
  const { t } = useI18n();
  const { data: me } = useMe();
  const push = usePush(true);
  const [settled, setSettled] = useState(false); // the browser's own subscription check takes a moment
  const [hidden, setHidden] = useState(hiddenNow);
  const [testing, setTesting] = useState(false);

  useEffect(() => {
    const id = setTimeout(() => setSettled(true), 1500);
    return () => clearTimeout(id);
  }, []);

  if (!me || !me.onboarding_done || !hasPending) return null;

  const pushOn = push.pushStatus === "subscribed";
  const telegram = !!me.telegram_linked;
  const blocked = push.permission === "denied";

  if (pushOn || telegram) {
    const where = [pushOn && t("this device"), telegram && "Telegram"].filter(Boolean).join(" · ");
    const test = async () => {
      setTesting(true);
      try {
        await webpushApi.test();
        notify.success(t("Test sent. You should see it in a few seconds."));
      } catch (err) {
        notify.error(err, t("Could not send a test alert."));
      } finally {
        setTesting(false);
      }
    };
    return (
      <div className="mb-3 flex items-center gap-2 rounded-full bg-[color:var(--st-grey)] py-1 pl-3 pr-1 text-[12.5px] font-semibold text-slate-700">
        <BellRing size={14} strokeWidth={2.2} className="shrink-0" aria-hidden="true" />
        <span className="min-w-0 flex-1 truncate">
          {t("Rings on")} <span className="text-slate-900">{where}</span>
          {!pushOn && blocked && <span className="text-rose-600"> · {t("blocked here")}</span>}
        </span>
        {pushOn && (
          <button
            type="button"
            onClick={test}
            disabled={testing}
            className="inline-flex h-7 shrink-0 items-center gap-1 rounded-full bg-white px-3 text-[12px] font-bold text-slate-800 hover:bg-[color:var(--st-grey-2)] disabled:opacity-60 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
          >
            {testing ? <Loader2 size={12} className="animate-spin" /> : <Send size={12} strokeWidth={2.2} />}
            {t("Test")}
          </button>
        )}
      </div>
    );
  }

  if (!settled) return null;

  if (blocked) {
    return (
      <div role="status" className="mb-3 rounded-[1.25rem] bg-rose-50 p-3 text-rose-900">
        <p className="flex items-center gap-2 text-[13.5px] font-semibold">
          <BellOff size={16} strokeWidth={2.2} className="shrink-0" aria-hidden="true" />
          {t("Alerts are blocked on this device")}
        </p>
        <p className="mt-1 text-[12.5px] text-rose-800">{t("Your reminders won't ring here until you allow notifications.")}</p>
        <div className="mt-2.5 flex flex-wrap gap-2">
          <Link to="/help/reminders" className="inline-flex h-9 items-center rounded-full bg-[#1c1c1e] px-4 text-[12.5px] font-bold text-white focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500">
            {t("How to fix")}
          </Link>
          <Link to="/telegram-setup" className="inline-flex h-9 items-center rounded-full bg-white px-4 text-[12.5px] font-bold text-slate-800 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500">
            {t("Use Telegram instead")}
          </Link>
        </div>
      </div>
    );
  }

  if (hidden || !push.supported) return null;

  const hide = () => {
    try {
      localStorage.setItem(HIDE_KEY, String(Date.now() + HIDE_DAYS * 864e5));
    } catch {
      /* storage blocked: hide for this visit only */
    }
    setHidden(true);
  };

  return (
    <div role="status" className="st-tile-lime relative mb-3 rounded-[1.25rem] p-3 pr-10">
      <button
        type="button"
        onClick={hide}
        aria-label={t("Hide for now")}
        className="absolute right-2 top-2 grid h-7 w-7 place-items-center rounded-full text-slate-600 hover:bg-black/5 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
      >
        <X size={14} strokeWidth={2.4} />
      </button>
      <p className="text-[13.5px] font-semibold text-slate-900">{t("Want your reminders to ring on this phone?")}</p>
      <p className="mt-0.5 text-[12.5px] text-slate-600">{t("Right now they only show inside the app.")}</p>
      <div className="mt-2.5 flex flex-wrap gap-2">
        <button
          type="button"
          onClick={push.toggle}
          disabled={push.pushStatus === "loading"}
          className="inline-flex h-9 items-center gap-1.5 rounded-full bg-[#1c1c1e] px-4 text-[12.5px] font-bold text-white disabled:opacity-60 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
        >
          {push.pushStatus === "loading" ? <Loader2 size={13} className="animate-spin" /> : <BellRing size={13} strokeWidth={2.2} />}
          {t("Turn on alerts")}
        </button>
        <Link to="/telegram-setup" className="inline-flex h-9 items-center rounded-full bg-white px-4 text-[12.5px] font-bold text-slate-800 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500">
          Telegram
        </Link>
      </div>
    </div>
  );
}
