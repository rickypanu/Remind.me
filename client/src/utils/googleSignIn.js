// "Continue with Google" through Firebase Authentication.
//
// Firebase only runs the Google pop-up and hands back an ID token; our own server verifies that token
// (server/app/services/google_auth.py) and returns the usual GetRemindMe session. Firebase is loaded on demand,
// the first time the button is pressed, so it adds nothing to the normal page load.
//
// Set in client/.env (all public values, from Firebase console → Project settings → Your apps → Web app):
//   VITE_FIREBASE_API_KEY, VITE_FIREBASE_AUTH_DOMAIN, VITE_FIREBASE_PROJECT_ID, VITE_FIREBASE_APP_ID
// Without them the Google button is not shown.
import { authApi } from "../api/auth";
import { setSession } from "./auth";

const config = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY,
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN,
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID,
  appId: import.meta.env.VITE_FIREBASE_APP_ID,
};

export const googleSignInEnabled = Boolean(config.apiKey && config.authDomain && config.projectId);

let authPromise = null;
function firebaseAuth() {
  authPromise ||= Promise.all([import("firebase/app"), import("firebase/auth")]).then(([app, auth]) => {
    const instance = app.getApps()[0] || app.initializeApp(config);
    return { auth: auth.getAuth(instance), lib: auth };
  });
  return authPromise;
}

/** Errors the person caused themselves (closed the pop-up): no error message for those. */
export const isCancelled = (err) => ["auth/popup-closed-by-user", "auth/cancelled-popup-request", "auth/user-cancelled"].includes(err?.code);

/**
 * Open the Google pop-up, then trade the Firebase token for a GetRemindMe session.
 * Falls back to a full-page redirect where pop-ups are blocked (some in-app browsers).
 */
export async function signInWithGoogle() {
  const { auth, lib } = await firebaseAuth();
  const provider = new lib.GoogleAuthProvider();
  provider.setCustomParameters({ prompt: "select_account" });
  let result;
  try {
    result = await lib.signInWithPopup(auth, provider);
  } catch (err) {
    if (err?.code === "auth/popup-blocked" || err?.code === "auth/operation-not-supported-in-this-environment") {
      await lib.signInWithRedirect(auth, provider);
      return null; // the page navigates away; finishGoogleRedirect() completes it on return
    }
    throw err;
  }
  return exchange(result.user, lib, auth);
}

/** After a redirect sign-in, finish it (called once on the login page). Null when there was none. */
export async function finishGoogleRedirect() {
  if (!googleSignInEnabled) return null;
  const { auth, lib } = await firebaseAuth();
  const result = await lib.getRedirectResult(auth).catch(() => null);
  return result?.user ? exchange(result.user, lib, auth) : null;
}

async function exchange(user, lib, auth) {
  const idToken = await user.getIdToken();
  const tokens = await authApi.google(idToken);
  if (!tokens?.access_token || !tokens?.refresh_token) throw new Error("No token returned");
  setSession(tokens);
  // GetRemindMe keeps its own session; the Firebase one is not needed any more.
  lib.signOut(auth).catch(() => {});
  return tokens;
}
