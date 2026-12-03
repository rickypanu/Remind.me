import React, { useState } from "react";
import { Loader2 } from "./icons";
import { groupsApi } from "../api/groups";
import { syncNow } from "../offline/sync";
import { getErrorMessage } from "../utils/errors";
import notify from "../utils/notify";
import { useI18n } from "../i18n/index.jsx";

const ANSWERS = [
  ["going", "Going", "border-emerald-600 bg-emerald-600 text-white"],
  ["maybe", "Maybe", "border-amber-500 bg-amber-500 text-white"],
  ["no", "Can't", "border-slate-700 bg-slate-700 text-white"],
];

/** Going / Maybe / Can't on an event a group sent (a club meet, an NGO drive, a volunteer shift with spots). */
export default function RsvpButtons({ task }) {
  const { t } = useI18n();
  const [answer, setAnswer] = useState(task.rsvp || null);
  const [busy, setBusy] = useState(null);
  const [spots, setSpots] = useState(null);
  if (task.group_kind !== "event" || !task.group_post_id) return null;
  const current = answer ?? task.rsvp;

  const pick = async (value) => {
    if (busy || value === current) return;
    setBusy(value);
    try {
      const out = await groupsApi.rsvp(task.id, value);
      setAnswer(out.answer);
      if (out.capacity) setSpots(`${out.going}/${out.capacity}`);
      syncNow({ force: true }).catch(() => {});
    } catch (err) {
      notify.error(getErrorMessage(err));
    } finally {
      setBusy(null);
    }
  };

  return (
    <div className="mt-2.5 flex flex-wrap items-center gap-2" role="radiogroup" aria-label={t("Will you come?")}>
      {ANSWERS.map(([value, label, on]) => (
        <button
          key={value}
          type="button"
          role="radio"
          aria-checked={current === value}
          onClick={() => pick(value)}
          disabled={!!busy}
          className={`inline-flex min-h-[36px] items-center gap-1.5 rounded-xl border px-3 text-[12.5px] font-bold transition active:scale-95 disabled:opacity-60 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 ${
            current === value ? on : "border-slate-200 bg-white text-slate-700 hover:border-slate-400"
          }`}
        >
          {busy === value && <Loader2 size={13} className="animate-spin" />} {t(label)}
        </button>
      ))}
      {spots && <span className="text-[12px] font-semibold text-slate-500">{t("{spots} spots taken", { spots })}</span>}
    </div>
  );
}
