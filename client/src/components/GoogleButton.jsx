import React, { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Loader2 } from "./icons";
import { finishGoogleRedirect, googleSignInEnabled, isCancelled, signInWithGoogle } from "../utils/googleSignIn";
import { getErrorMessage } from "../utils/errors";
import { notify } from "../utils/notify";
import { useI18n } from "../i18n";

/** Google's "G", drawn inline (brand colours as Google publishes them for sign-in buttons). */
const GoogleG = () => (
  <svg width="18" height="18" viewBox="0 0 48 48" aria-hidden="true">
    <path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z" />
    <path fill="#FF3D00" d="m6.3 14.7 6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z" />
    <path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-8l-6.5 5C9.5 39.6 16.2 44 24 44z" />
    <path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z" />
  </svg>
);

export default function GoogleButton({ label = "Continue with Google" }) {
  const { t } = useI18n();
  const navigate = useNavigate();
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    // Coming back from a redirect sign-in (pop-ups blocked): finish it here.
    let alive = true;
    finishGoogleRedirect()
      .then((tokens) => {
        if (alive && tokens) {
          notify.success(t("Welcome!"));
          navigate("/u", { replace: true });
        }
      })
      .catch((err) => alive && !isCancelled(err) && notify.error(getErrorMessage(err)));
    return () => {
      alive = false;
    };
  }, [navigate, t]);

  if (!googleSignInEnabled) return null;

  const go = async () => {
    if (busy) return;
    setBusy(true);
    try {
      const tokens = await signInWithGoogle();
      if (tokens) {
        notify.success(t("Welcome!"));
        navigate("/u", { replace: true });
      }
    } catch (err) {
      if (!isCancelled(err)) notify.error(getErrorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="mt-5">
      <div className="mb-4 flex items-center gap-3 text-xs font-semibold text-slate-400" aria-hidden="true">
        <span className="h-px flex-1 bg-slate-200" /> {t("or")} <span className="h-px flex-1 bg-slate-200" />
      </div>
      <button
        type="button"
        onClick={go}
        disabled={busy}
        className="flex min-h-[52px] w-full items-center justify-center gap-3 rounded-2xl border border-slate-200 bg-white text-[15px] font-bold text-slate-800 transition hover:bg-slate-50 active:scale-[0.98] disabled:opacity-60 focus:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 focus-visible:ring-offset-2"
      >
        {busy ? <Loader2 size={18} className="animate-spin" /> : <GoogleG />}
        {t(label)}
      </button>
    </div>
  );
}
