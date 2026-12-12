import React, { useEffect } from "react";
import { NavLink } from "react-router-dom";
import { Home, CalendarDays, FileText, CircleUser } from "./icons";
import { useI18n } from "../i18n";

const ITEMS = [
  { to: "/u", label: "Home", Icon: Home, end: true },
  { to: "/activity", label: "Notifications", Icon: CalendarDays },
  { to: "/report", label: "Report", Icon: FileText },
  { to: "/profile", label: "Profile", Icon: CircleUser },
];

/**
 * Floating dark pill at the bottom of every signed-in page: the four places people go most.
 * The page gets bottom padding while it is shown (body.st-has-nav) so nothing hides behind it.
 */
export default function BottomNav() {
  const { t } = useI18n();
  useEffect(() => {
    document.body.classList.add("st-has-nav");
    return () => document.body.classList.remove("st-has-nav");
  }, []);

  return (
    <nav className="st-nav" aria-label={t("Main")}>
      {ITEMS.map(({ to, label, Icon, end }) => (
        <NavLink key={to} to={to} end={end} title={t(label)}>
          <Icon size={21} strokeWidth={2} aria-hidden="true" />
          <span className="st-nav-label">{t(label)}</span>
        </NavLink>
      ))}
    </nav>
  );
}
