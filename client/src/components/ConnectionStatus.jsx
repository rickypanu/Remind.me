import React, { useEffect, useRef, useState } from "react";
import { WifiOff } from "./icons";
import useSyncStatus from "../offline/useSyncStatus";
import notify from "../utils/notify";

const STUCK_MS = 3 * 60 * 1000; // online, but changes still not uploaded after this long: say so, once
const LABEL_MS = 4000; // the offline label shrinks to an icon after this long

/**
 * Syncing is invisible: changes save on the device at once and upload in the background, with no
 * "Syncing..." / "Saved to cloud" / "Back online" messages. The person only hears about it when it matters:
 *
 * 1. Offline: a small "Offline · changes are saved" label near the top, which shrinks to a small icon after a
 *    few seconds (tap it to read it again). It disappears when the connection is back.
 * 2. Online but changes still not uploaded after a few minutes (the server keeps failing): one quiet message.
 *    A change the server REJECTS is still reported at once (offline/sync.js), because that change is lost.
 * Mounted once in App.jsx.
 */
export default function ConnectionStatus() {
  const s = useSyncStatus();
  const [expanded, setExpanded] = useState(true);
  const stuckSince = useRef(null);
  const warned = useRef(false);

  // Offline label: show the words briefly, then only the icon
  useEffect(() => {
    if (s.online) return undefined;
    setExpanded(true);
    const id = setTimeout(() => setExpanded(false), LABEL_MS);
    return () => clearTimeout(id);
  }, [s.online]);

  // Long-stuck upload: one message, then quiet until everything has synced again
  useEffect(() => {
    if (!s.online || s.pending === 0) {
      stuckSince.current = null;
      if (s.pending === 0) warned.current = false;
      return undefined;
    }
    if (stuckSince.current === null) stuckSince.current = Date.now();
    const wait = Math.max(0, stuckSince.current + STUCK_MS - Date.now());
    const id = setTimeout(() => {
      if (!warned.current && s.lastResult?.type === "error") {
        warned.current = true;
        notify.info("Some changes haven't reached the cloud yet. They're safe on this device and we'll keep trying.", {
          id: "rm-sync-stuck",
          duration: 6000,
        });
      }
    }, wait);
    return () => clearTimeout(id);
  }, [s.online, s.pending, s.lastResult]);

  if (s.online) return null;

  const label = "Offline · changes are saved";
  return (
    <div
      className="pointer-events-none fixed inset-x-0 z-[60] flex justify-center px-4"
      style={{ top: "calc(env(safe-area-inset-top, 0px) + 62px)" }}
    >
      <button
        type="button"
        role="status"
        aria-live="polite"
        aria-label={label}
        title={label}
        onClick={() => setExpanded((v) => !v)}
        className="rm-pill-in pointer-events-auto inline-flex max-w-full items-center gap-1.5 rounded-full px-2.5 py-1.5 text-[11.5px] font-semibold shadow-md ring-1 ring-black/5 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
        style={{ background: "var(--rm-toast-bg)", color: "var(--rm-toast-fg)" }}
      >
        <WifiOff size={13} strokeWidth={2.5} className="shrink-0" aria-hidden="true" />
        {expanded && <span className="truncate pr-0.5">{label}</span>}
      </button>
    </div>
  );
}
