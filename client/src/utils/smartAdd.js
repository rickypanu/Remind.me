// Quick add, all layers together: the rule parser (quickParse.js) reads date, time, repeat and category, then the
// title is cleaned up and a short note is written (titleRewrite.js). Same input, same output, a few milliseconds.
import { parseQuick } from "./quickParse";
import { acronymsIn, noteFor, rewriteTitle } from "./titleRewrite";
import { getAcronyms } from "./learning";

export function smartParse(text, now = Date.now(), habits = {}) {
  const parsed = parseQuick(text, now, habits);
  if (!parsed?.payload?.title) return parsed;
  const typed = acronymsIn(text);
  const title = rewriteTitle(parsed.payload.title, { acronyms: [...getAcronyms(), ...typed], source: text });
  const note = parsed.payload.description || noteFor(title, parsed.payload.category) || null;
  return { ...parsed, payload: { ...parsed.payload, title, description: note }, typedAcronyms: typed, rawTitle: parsed.payload.title };
}
