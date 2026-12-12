import React, { useState } from "react";
import { MessageCircle, Loader2, X } from "../../components/icons";
import { feedbackApi } from "../../api";
import notify from "../../utils/notify";
import { useI18n } from "../../i18n";

const KEY = "rm-feedback-asked"; // set once answered or closed: the question is asked one time per device
const AFTER = 5; // finished reminders before we ask

function alreadyAsked() {
  try {
    return localStorage.getItem(KEY) === "1";
  } catch {
    return true; // storage blocked: don't nag every visit
  }
}

/** After someone has finished a few reminders: one question, one text box, gone for good once answered or closed. */
export default function FeedbackAsk({ doneCount }) {
  const { t } = useI18n();
  const [asked, setAsked] = useState(alreadyAsked);
  const [text, setText] = useState("");
  const [sending, setSending] = useState(false);

  if (asked || doneCount < AFTER) return null;

  const close = () => {
    try {
      localStorage.setItem(KEY, "1");
    } catch {
      /* ignore */
    }
    setAsked(true);
  };

  const send = async (e) => {
    e.preventDefault();
    const value = text.trim();
    if (value.length < 2) return;
    setSending(true);
    try {
      await feedbackApi.send(value, window.location.pathname);
      notify.success(t("Thank you! This really helps."));
      close();
    } catch (err) {
      notify.error(err, t("Couldn't send that. Please try again."));
    } finally {
      setSending(false);
    }
  };

  return (
    <form onSubmit={send} className="st-tile-lav relative mb-3 rounded-[1.25rem] p-3.5">
      <button
        type="button"
        onClick={close}
        aria-label={t("No thanks")}
        className="absolute right-2 top-2 grid h-7 w-7 place-items-center rounded-full text-slate-600 hover:bg-black/5 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
      >
        <X size={14} strokeWidth={2.4} />
      </button>
      <label htmlFor="rm-feedback" className="flex items-center gap-2 pr-8 text-[13.5px] font-semibold text-slate-900">
        <MessageCircle size={16} strokeWidth={2.2} aria-hidden="true" className="shrink-0" />
        {t("You've finished {n} reminders. What's one thing that annoyed you?", { n: doneCount })}
      </label>
      <div className="mt-2.5 flex items-center gap-2">
        <input
          id="rm-feedback"
          value={text}
          onChange={(e) => setText(e.target.value)}
          maxLength={600}
          placeholder={t("Anything: slow, confusing, missing...")}
          className="h-10 min-w-0 flex-1 rounded-full border-0 bg-white px-4 text-[14px] text-slate-900 outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
        />
        <button
          type="submit"
          disabled={sending || text.trim().length < 2}
          className="inline-flex h-10 shrink-0 items-center gap-1.5 rounded-full bg-[#1c1c1e] px-4 text-[13px] font-bold text-white disabled:opacity-50 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
        >
          {sending && <Loader2 size={13} className="animate-spin" />}
          {t("Send")}
        </button>
      </div>
      <p className="mt-1.5 px-1 text-[11.5px] text-slate-500">{t("Sent without your name or email.")}</p>
    </form>
  );
}
