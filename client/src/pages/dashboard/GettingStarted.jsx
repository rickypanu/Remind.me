import React, { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { BellRing, Check, Loader2, Send, X } from "../../components/icons";
import usePush from "../../utils/usePush";
import useMe from "../../hooks/useMe";
import { useSetPrefs } from "../../hooks/useProfileMutations";
import { webpushApi } from "../../api";
import notify from "../../utils/notify";
import { useI18n } from "../../i18n";

/**
 * First-run checklist: alerts on (and a test that proves they arrive), Telegram (optional), first reminder.
 * Hidden for good once all are done or the person closes it (saved on the account: onboarding_done).
 */
export default function GettingStarted({ hasTasks }) {
  const { t } = useI18n();
  const { data: me } = useMe();
  const setPrefs = useSetPrefs();
  const push = usePush(true);
  const [tested, setTested] = useState(false);
  const [testing, setTesting] = useState(false);

  const pushOn = push.pushStatus === "subscribed";
  const allDone = !!me && pushOn && tested && !!me.telegram_linked && hasTasks;
  const closed = useRef(false);
  useEffect(() => {
    // Everything done: close it for good, once.
    if (allDone && !me.onboarding_done && !closed.current) {
      closed.current = true;
      setPrefs.mutate({ onboarding_done: true });
    }
  }, [allDone, me, setPrefs]);

  if (!me || me.onboarding_done || allDone) return null;

  const finish = () => setPrefs.mutate({ onboarding_done: true });

  const sendTest = async () => {
    setTesting(true);
    try {
      await webpushApi.test();
      setTested(true);
      notify.success(t("Test sent. You should see it in a few seconds."));
    } catch (err) {
      notify.error(err, t("Could not send a test alert."));
    } finally {
      setTesting(false);
    }
  };

  const Row = ({ done, title, hint, children }) => (
    <li className="flex items-start gap-3 py-3">
      <span
        className={`mt-0.5 grid h-6 w-6 shrink-0 place-items-center rounded-full border-2 ${done ? "border-emerald-500 bg-emerald-500 text-white" : "border-slate-300"}`}
        aria-hidden="true"
      >
        {done && <Check size={14} strokeWidth={3} />}
      </span>
      <div className="min-w-0 flex-1">
        <p className={`font-semibold ${done ? "text-slate-400 line-through" : "text-slate-900"}`}>
          {title}
          <span className="sr-only">{done ? ` (${t("done")})` : ""}</span>
        </p>
        {!done && hint && <p className="mt-0.5 text-sm text-slate-500">{hint}</p>}
        {!done && children && <div className="mt-2 flex flex-wrap gap-2">{children}</div>}
      </div>
    </li>
  );

  const btn = "inline-flex min-h-[40px] items-center gap-2 rounded-xl px-3.5 text-sm font-bold transition active:scale-95 disabled:opacity-60 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500";

  return (
    <section aria-labelledby="getting-started" className="relative mb-6 rounded-[24px] border border-blue-100 bg-blue-50/60 px-5 pt-4 pb-2">
      <button
        type="button"
        onClick={finish}
        aria-label={t("Hide this checklist")}
        className="absolute right-3 top-3 grid h-9 w-9 place-items-center rounded-full text-slate-500 hover:bg-white focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
      >
        <X size={18} />
      </button>
      <h2 id="getting-started" className="pr-10 text-base font-bold text-slate-900">{t("Get set up in a minute")}</h2>
      <ol className="divide-y divide-blue-100">
        <Row
          done={pushOn && tested}
          title={t("Turn on alerts and send yourself a test")}
          hint={push.supported ? t("So you know reminders really reach this device.") : t("On iPhone, add this site to your Home Screen first.")}
        >
          {!pushOn ? (
            <button type="button" onClick={push.toggle} disabled={!push.supported || push.pushStatus === "loading"} className={`${btn} bg-blue-600 text-white hover:bg-blue-700`}>
              {push.pushStatus === "loading" ? <Loader2 size={16} className="animate-spin" /> : <BellRing size={16} />}
              {t("Turn on alerts")}
            </button>
          ) : (
            <button type="button" onClick={sendTest} disabled={testing} className={`${btn} bg-blue-600 text-white hover:bg-blue-700`}>
              {testing ? <Loader2 size={16} className="animate-spin" /> : <Send size={16} />}
              {t("Send a test")}
            </button>
          )}
        </Row>
        <Row done={!!me.telegram_linked} title={t("Connect Telegram (optional)")} hint={t("A second way to get alerts, even when the browser is closed.")}>
          <Link to="/telegram-setup" className={`${btn} border border-slate-200 bg-white text-slate-800 hover:bg-slate-50`}>{t("Connect")}</Link>
        </Row>
        <Row done={hasTasks} title={t("Add your first reminder")} hint={t('Type it like you say it: "pay rent on 5th at 10am".')} />
      </ol>
    </section>
  );
}
