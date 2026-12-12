import React from "react";
import { Link, useNavigate } from "react-router-dom";
import { ArrowLeft } from "./icons";

/**
 * Title block used at the top of every inner page: optional back link, page title, subtitle and an
 * optional action on the right. One component = every page has the same spacing and type scale.
 *   backTo="/profile"  -> goes to that page
 *   backTo={true}      -> goes back in history
 */
export default function PageHeader({ title, subtitle, backTo, backLabel = "Back", actions }) {
  const navigate = useNavigate();
  const backClass =
    "inline-flex items-center gap-1.5 -ml-2 min-h-10 rounded-lg px-2 text-sm font-semibold text-slate-500 transition-colors hover:text-slate-900 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500";

  return (
    <header className="mb-4 sm:mb-6">
      {backTo === true ? (
        <button type="button" onClick={() => navigate(-1)} className={backClass}>
          <ArrowLeft size={16} strokeWidth={2.5} /> {backLabel}
        </button>
      ) : backTo ? (
        <Link to={backTo} className={backClass}>
          <ArrowLeft size={16} strokeWidth={2.5} /> {backLabel}
        </Link>
      ) : null}

      {title && (
      <div className="mt-2 flex items-end justify-between gap-4">
        <div className="min-w-0">
          <h1 className="st-title text-[1.625rem] sm:text-[2rem] leading-tight tracking-tight text-slate-900 text-balance">{title}</h1>
          {subtitle && <p className="mt-1 max-w-xl text-[13.5px] sm:text-[15px] leading-relaxed text-slate-500">{subtitle}</p>}
        </div>
        {actions && <div className="shrink-0">{actions}</div>}
      </div>
      )}
    </header>
  );
}
