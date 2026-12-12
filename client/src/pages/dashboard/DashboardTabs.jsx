import React from "react";

/**
 * Today / Upcoming as pill chips with a round count (WAI-ARIA tabs: only the selected tab is in the tab order and
 * the arrow keys move between tabs). `panelId` is the id of the element that shows the selected list.
 * `extra` renders more chips after the tabs (they are plain buttons, not tabs).
 */
export default function DashboardTabs({ tabs, active, onChange, panelId, extra = null }) {
  const move = (event, index) => {
    const delta = event.key === "ArrowRight" ? 1 : event.key === "ArrowLeft" ? -1 : 0;
    if (!delta) return;
    event.preventDefault();
    const next = tabs[(index + delta + tabs.length) % tabs.length];
    onChange(next.id);
    document.getElementById(`tab-${next.id}`)?.focus();
  };

  return (
    <div className="scrollbar-hide -mx-1 flex items-center gap-2 overflow-x-auto px-1 py-0.5">
      <div role="tablist" aria-label="Reminder lists" className="flex items-center gap-2">
        {tabs.map((tab, index) => {
          const isActive = active === tab.id;
          return (
            <button
              key={tab.id}
              id={`tab-${tab.id}`}
              type="button"
              role="tab"
              aria-selected={isActive}
              aria-controls={panelId}
              tabIndex={isActive || (active == null && index === 0) ? 0 : -1}
              onClick={() => onChange(tab.id)}
              onKeyDown={(event) => move(event, index)}
              className="st-chip select-none focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
            >
              <span className="truncate">{tab.label}</span>
              <span className="st-count" aria-hidden="true">{tab.count}</span>
            </button>
          );
        })}
      </div>
      {extra}
    </div>
  );
}
