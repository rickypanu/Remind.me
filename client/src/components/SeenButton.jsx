import React, { useState } from "react";
import { Check, Eye, Loader2 } from "./icons";
import { groupsApi } from "../api/groups";
import { syncNow } from "../offline/sync";
import notify from "../utils/notify";
import { useI18n } from "../i18n/index.jsx";

/**
 * On a reminder that came from a group (a CR, teacher or team lead sent it): "Seen" tells the sender you got it.
 * Ticking the reminder off counts as seen too.
 */
export default function SeenButton({ task }) {
  const { t } = useI18n();
  const [busy, setBusy] = useState(false);
  const [seen, setSeen] = useState(Boolean(task.seen_at));
  if (!task.group_post_id || task.status === "completed" || task.group_kind === "event") return null;
  if (seen || task.seen_at) {
    return (
      <span className="mt-2 inline-flex items-center gap-1 text-[12px] font-semibold text-emerald-700">
        <Check size={13} strokeWidth={2.75} aria-hidden="true" /> {t("Seen")}
      </span>
    );
  }
  const mark = async () => {
    if (busy) return;
    setBusy(true);
    try {
      await groupsApi.seen(task.id);
      setSeen(true);
      syncNow({ force: true }).catch(() => {});
    } catch {
      notify.error(t("Could not reach the server. Try again when you are online."));
    } finally {
      setBusy(false);
    }
  };
  return (
    <button
      type="button"
      onClick={mark}
      disabled={busy}
      className="mt-2 inline-flex min-h-[36px] items-center gap-1.5 rounded-xl border border-blue-200 bg-blue-50 px-3 text-[12.5px] font-bold text-blue-700 transition hover:bg-blue-100 active:scale-95 disabled:opacity-60 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
    >
      {busy ? <Loader2 size={14} className="animate-spin" /> : <Eye size={14} />} {t("Mark as seen")}
    </button>
  );
}
