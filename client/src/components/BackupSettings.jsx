import React from "react";
import useMe from "../hooks/useMe";
import { useSetPrefs } from "../hooks/useProfileMutations";
import notify from "../utils/notify";
import { useI18n } from "../i18n";

function Switch({ on, onChange, label, hint, disabled }) {
  return (
    <label className="flex cursor-pointer items-start justify-between gap-4 border-b border-slate-100 p-4 last:border-0">
      <span>
        <span className="block font-semibold text-slate-900">{label}</span>
        <span className="mt-0.5 block text-sm leading-snug text-slate-500">{hint}</span>
      </span>
      <span className="relative mt-0.5 inline-flex shrink-0">
        <input type="checkbox" role="switch" className="peer sr-only" checked={on} disabled={disabled} onChange={(e) => onChange(e.target.checked)} />
        <span className="h-7 w-12 rounded-full bg-slate-300 transition peer-checked:bg-blue-600 peer-focus-visible:ring-2 peer-focus-visible:ring-blue-500 peer-focus-visible:ring-offset-2 peer-disabled:opacity-50" />
        <span className="absolute left-1 top-1 h-5 w-5 rounded-full bg-white shadow transition peer-checked:translate-x-5" />
      </span>
    </label>
  );
}

/** Backup e-mail for reminders that did not get through, and the Sunday summary. */
export default function BackupSettings() {
  const { t } = useI18n();
  const { data: me } = useMe();
  const setPrefs = useSetPrefs();
  const save = (prefs) => setPrefs.mutate(prefs, { onError: () => notify.error(t("Could not save that. Check your connection and try again.")) });

  return (
    <div>
      <h3 className="mb-2 px-3 text-[11px] font-bold uppercase tracking-wider text-gray-500">{t("Backup and summary")}</h3>
      <div className="overflow-hidden rounded-[24px] bg-white shadow-[0_1px_2px_rgba(20,22,31,.04),0_10px_30px_-12px_rgba(20,22,31,.12)]">
        <Switch
          on={!!me?.email_backup}
          disabled={!me}
          onChange={(v) => save({ email_backup: v })}
          label={t("E-mail me if an alert does not get through")}
          hint={me?.email ? t("Sent to {email}, only when browser and Telegram alerts both fail.", { email: me.email }) : t("Only when browser and Telegram alerts both fail.")}
        />
        <Switch
          on={me ? me.weekly_summary !== false : true}
          disabled={!me}
          onChange={(v) => save({ weekly_summary: v })}
          label={t("Sunday summary")}
          hint={t("Sunday evening: what you finished last week and what is due this week.")}
        />
        <Switch
          on={me ? me.email_updates !== false : true}
          disabled={!me}
          onChange={(v) => save({ email_updates: v })}
          label={t("Update e-mails")}
          hint={t("A few e-mails a year about big new features. Your reminders are not affected.")}
        />
      </div>
    </div>
  );
}
