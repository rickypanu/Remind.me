import React, { useEffect, useState } from "react";
import { cachedOrgs, refreshOrgs } from "../../api/orgs";
import { useI18n } from "../../i18n";

const KEY = "rm.scope";
export const readScope = () => {
  try {
    return localStorage.getItem(KEY) || "all";
  } catch {
    return "all";
  }
};

/** "all" | "personal" | an organization id. Personal = reminders no organization sent you. */
export function inScope(task, scope) {
  if (scope === "all") return true;
  if (scope === "personal") return !task.org_id;
  return task.org_id === scope;
}

/**
 * All · Personal · <each organization>. Shown only once the person is an approved member of an organization.
 * Organizations only ever tag the reminders their own groups sent; personal reminders are never shared.
 */
export default function ScopeSwitcher({ scope, onChange }) {
  const { t } = useI18n();
  const [orgs, setOrgs] = useState(() => cachedOrgs().filter((o) => o.status === "active"));

  useEffect(() => {
    if (typeof navigator !== "undefined" && !navigator.onLine) return;
    let alive = true;
    refreshOrgs()
      .then((list) => alive && setOrgs(list.filter((o) => o.status === "active")))
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, []);

  // A scope that no longer exists (left the organization): back to everything.
  useEffect(() => {
    if (scope !== "all" && scope !== "personal" && orgs.length && !orgs.some((o) => o.id === scope)) onChange("all");
  }, [orgs, scope, onChange]);

  if (orgs.length === 0) return null;
  const options = [["all", t("All")], ["personal", t("Personal")], ...orgs.map((o) => [o.id, o.name])];
  const pick = (id) => {
    try {
      localStorage.setItem(KEY, id);
    } catch {
      /* storage blocked */
    }
    onChange(id);
  };

  return (
    <div role="radiogroup" aria-label={t("Show reminders from")} className="scrollbar-hide -mx-1 mb-4 flex gap-2 overflow-x-auto px-1 pb-0.5">
      {options.map(([id, label]) => {
        const on = scope === id;
        return (
          <button
            key={id}
            type="button"
            role="radio"
            aria-checked={on}
            onClick={() => pick(id)}
            data-no-translate={id !== "all" && id !== "personal" ? "" : undefined}
            className={`max-w-[60vw] shrink-0 truncate rounded-full border px-3.5 py-1.5 text-[13px] font-semibold transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 active:scale-95 ${
              on ? "border-slate-900 bg-slate-900 text-white" : "border-slate-200 bg-white text-slate-700 hover:border-slate-400"
            }`}
          >
            {label}
          </button>
        );
      })}
    </div>
  );
}
