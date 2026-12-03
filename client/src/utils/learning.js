// What quick add learns from this person, in one place:
//   - personal categories (categoryModel.js): "DSA lab file" was filed under Assignment
//   - usual times (timeHabits.js, stored by habits.js): "gym" is usually 6 am
//   - short forms they type in capitals (titleRewrite.js): DBMS, CN, VLSI
//
// It works on this device first (localStorage, instant, offline) and is copied to the account in the background
// (encrypted on the server, see server/app/services/quick_memory.py), so a new browser or phone starts out knowing
// the same things. "Forget" clears all three, here and on the server.
import { emptyPersonal, getPersonal, learnCategory, setPersonal } from "./categoryModel";
import { loadHabits, saveHabits } from "./habits";
import { userApi } from "../api/user";
import { isLoggedIn } from "./auth";

const KEY = "rm-learn-v1";
const ACRONYM_KEY = "rm-acronyms-v1";
const MAX_ACRONYMS = 60;
// Word weights uploaded in all, whatever the number of categories: about 55 KB with 300 titles, under the server's 96 KB.
const MAX_FEATURES_TOTAL = 3000;
export const LEARNING_EVENT = "rm-learning-changed";

const read = (key, fallback) => {
  try {
    return JSON.parse(localStorage.getItem(key) || "null") ?? fallback;
  } catch {
    return fallback;
  }
};
const write = (key, value) => {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    /* blocked storage: the memory lasts until the tab closes */
  }
};

{
  const saved = read(KEY, null);
  if (saved) setPersonal(saved);
}
let acronyms = read(ACRONYM_KEY, []);
export const getAcronyms = () => acronyms;

const changed = () => {
  if (typeof window !== "undefined") window.dispatchEvent(new Event(LEARNING_EVENT));
  scheduleUpload();
};

/** The person filed `title` under `category` (a form choice, or a fix after quick add). */
export function rememberCategory(title, category) {
  if (!title || !category) return;
  const next = learnCategory(getPersonal(), title, category);
  setPersonal(next);
  write(KEY, next);
  changed();
}

/** Short forms seen in what the person typed ("DBMS"), lower-case. */
export function rememberAcronyms(list) {
  const fresh = (list || []).filter((w) => w && !acronyms.includes(w));
  if (!fresh.length) return;
  acronyms = [...acronyms, ...fresh].slice(-MAX_ACRONYMS);
  write(ACRONYM_KEY, acronyms);
  changed();
}

/** Usual times changed (useQuickAdd saves them itself); only the upload is needed. */
export function habitsChanged() {
  scheduleUpload();
}

/** Forget everything quick add learned, on this device and on the account. */
export async function forgetLearning() {
  setPersonal(emptyPersonal());
  acronyms = [];
  try {
    localStorage.removeItem(KEY);
    localStorage.removeItem(ACRONYM_KEY);
  } catch {
    /* ignore */
  }
  saveHabits({});
  clearTimeout(uploadTimer);
  if (typeof window !== "undefined") window.dispatchEvent(new Event(LEARNING_EVENT));
  if (isLoggedIn()) await userApi.forgetQuickMemory().catch(() => {});
}

// ---- account copy ----------------------------------------------------------------------------------------------

/** The memory as uploaded: the biggest word weights only, so it stays small. */
export function snapshot() {
  const p = getPersonal();
  const counts = {};
  const totals = {};
  const all = [];
  for (const [cat, feats] of Object.entries(p.counts || {})) for (const [f, w] of Object.entries(feats)) all.push([cat, f, w]);
  all.sort((a, b) => b[2] - a[2]);
  for (const [cat, f, w] of all.slice(0, MAX_FEATURES_TOTAL)) {
    (counts[cat] ||= {})[f] = Math.round(w * 100) / 100;
    totals[cat] = Math.round(((totals[cat] || 0) + w) * 100) / 100;
  }
  return { v: 1, titles: p.titles || {}, counts, totals, habits: loadHabits(), acronyms };
}

/** Two memories made one: titles and habits by entry (this device wins a tie), word weights by the larger value. */
export function mergeMemory(local, remote) {
  if (!remote || remote.v !== 1) return local;
  const counts = {};
  for (const cat of new Set([...Object.keys(local.counts || {}), ...Object.keys(remote.counts || {})])) {
    const a = local.counts?.[cat] || {};
    const b = remote.counts?.[cat] || {};
    counts[cat] = {};
    for (const f of new Set([...Object.keys(a), ...Object.keys(b)])) counts[cat][f] = Math.max(a[f] || 0, b[f] || 0);
  }
  const totals = Object.fromEntries(Object.entries(counts).map(([c, m]) => [c, Object.values(m).reduce((s, w) => s + w, 0)]));
  const habits = { ...(remote.habits || {}) };
  for (const [k, h] of Object.entries(local.habits || {})) if (!habits[k] || (h?.n || 0) >= (habits[k]?.n || 0)) habits[k] = h;
  return {
    v: 1,
    titles: { ...(remote.titles || {}), ...(local.titles || {}) },
    counts,
    totals,
    habits,
    acronyms: [...new Set([...(remote.acronyms || []), ...(local.acronyms || [])])].slice(-MAX_ACRONYMS),
  };
}

let uploadTimer;
let pulled = false;

/** Logout, or another account on this browser: forget this device's copy and read the next account's own. */
function resetLocalLearning() {
  clearTimeout(uploadTimer);
  pulled = false;
  setPersonal(emptyPersonal());
  acronyms = [];
  try {
    localStorage.removeItem(KEY);
    localStorage.removeItem(ACRONYM_KEY);
  } catch {
    /* ignore */
  }
  saveHabits({});
  if (typeof window !== "undefined") window.dispatchEvent(new Event(LEARNING_EVENT));
}
if (typeof window !== "undefined") window.addEventListener("rm-account-data-wiped", resetLocalLearning);
function scheduleUpload() {
  if (!pulled || !isLoggedIn()) return; // never overwrite the account copy before it has been read once
  clearTimeout(uploadTimer);
  uploadTimer = setTimeout(() => {
    userApi.saveQuickMemory(snapshot()).catch(() => {
      /* offline or the server is asleep: the next change tries again */
    });
  }, 4000);
}

/**
 * Read the account copy once per page load and merge it into this device. Call when the signed-in user is known.
 * If this device learned something the account did not have, the merged result is uploaded.
 */
export async function syncLearning() {
  if (pulled || !isLoggedIn()) return;
  try {
    const { memory } = await userApi.getQuickMemory();
    const local = snapshot();
    const merged = mergeMemory(local, memory);
    setPersonal({ v: 1, titles: merged.titles, counts: merged.counts, totals: merged.totals });
    write(KEY, getPersonal());
    acronyms = merged.acronyms || [];
    write(ACRONYM_KEY, acronyms);
    saveHabits(merged.habits || {});
    pulled = true;
    if (typeof window !== "undefined") window.dispatchEvent(new Event(LEARNING_EVENT));
    if (JSON.stringify(memory) !== JSON.stringify(snapshot())) scheduleUpload();
  } catch {
    /* offline: try again on the next page load; learning keeps working on this device */
  }
}
