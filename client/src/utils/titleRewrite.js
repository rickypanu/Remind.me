// Layer 3 of quick add: turn what was said into a clean reminder title, and write a short note for it.
//
//   "kal sham 6 baje dbms ka assignment jama karna hai"  ->  title "Submit DBMS assignment"
//   "mujhe accenture interview ki tayari karni hai"      ->  title "Prepare for Accenture interview"
//   "mom ko call karna"                                   ->  title "Call mom"
//
// Plain rules, no model download and no network: it runs in well under a millisecond, works offline and costs
// nothing on the server. Short forms (DBMS, OS, GATE ...) come from a built-in list, from words with no vowels,
// and from what this person has typed in capitals before (their "acronyms", kept in the quick-add memory).
// Titles in Devanagari or other non-Latin scripts are left as they are.

/** Short forms that are always written in capitals. */
const KNOWN_ACRONYMS = new Set(
  (
    'dbms os cn dsa oop oops daa coa cao sql api hr cv ppt pdf gate jee neet upsc ssc iit nit iiit gd oa pyq pyqs ml ai dl nlp ' +
    'cse ece eee ee vlsi dsp esd ui ux aws gcp mst cat mba bca mca btech mtech bsc msc phd ict iot rtos arm ' +
    'tcs tnp t&p dsp dc ac emi emt mpmc mp ic bjt fet adc dac fpga plc scada eda nptel sgpa cgpa atm gst pan upi ' +
    'otp sms url seo crm erp hod usa uk ipl ncc nss ngo kyc'
  ).split(/\s+/)
);

/**
 * Spoken (Hindi / Hinglish) verb phrases at the end of a title, longest first, and the English verb that leads the
 * clean title. `null` means "drop the verb, keep the rest" (a generic "karna").
 */
const ENGLISH_VERBS =
  'update|edit|fix|review|send|email|mail|print|download|install|deploy|push|commit|register|renew|order|cancel|confirm|share|attend|join|start|record|test|debug|backup|clean|wash|iron|pack|print|scan|sign|verify|fill|plan|draft|follow up|reply|post|publish|schedule|charge|return|collect|pick up|drop';

const VERB_PHRASES = [
  [/\b(jama|submit|upload)\s+(kar(na|ni|ne|o|do|dena|deni|na\s+hai)|krna|krni|kr\s+do|karo)$/, 'Submit'],
  [/\b(tayari|taiyari|tyari|preparation|prepare)\s+(kar(na|ni|ne|o)|krna|krni)$/, 'Prepare for'],
  [/\b(revise|revision|dohrana)\s*(kar(na|ni|o)|krna|krni)?$/, 'Revise'],
  [/\b(padhna|padhni|padhai\s+(karna|karni)|padhai|study\s+(karna|karni))$/, 'Study'],
  [/\b(call|phone|ring)\s+(kar(na|ni|o)|krna|krni|lagana)$/, 'Call'],
  [/\b(practice|practise|abhyas)\s+(kar(na|ni|o)|krna|krni)$/, 'Practise'],
  [/\b(complete|pura|poora|khatam|finish)\s+(kar(na|ni|o)|krna|krni)$/, 'Finish'],
  [/\b(check|dekh)\s+(kar(na|ni|o)|krna|krni|lena)$/, 'Check'],
  [/\b(apply)\s+(kar(na|ni|o)|krna|krni)$/, 'Apply for'],
  [/\b(book)\s+(kar(na|ni|o)|krna|krni)$/, 'Book'],
  [/\b(pay|payment|bharna|bharni|bhar\s+(do|dena))(\s+(kar(na|ni)|krna))?$/, 'Pay'],
  [/\b(recharge)\s+(kar(na|ni|o)|krna|krni)$/, 'Recharge'],
  [/\b(clean|saaf|safai)\s+(kar(na|ni|o)|krna|krni)$/, 'Clean'],
  [/\b(kharidna|khareedna|kharidni|lena|leni|le\s+aana|lana|lani)$/, 'Buy'],
  [/\b(bhejna|bhejni|send\s+(karna|karni))$/, 'Send'],
  [/\b(likhna|likhni|write\s+(karna|karni))$/, 'Write'],
  [/\b(milna|milni|meet\s+(karna|karni))$/, 'Meet'],
  [/\b(dekhna|dekhni|watch\s+(karna|karni))$/, 'Watch'],
  [/\b(banana|banani)$/, 'Make'],
  [/\b(exam|test|oa|quiz|viva|paper|interview|assessment)\s+(dena|deni|de\s+dena)$/, 'Take', 1],
  [/\b(dena|deni|de\s+dena)$/, 'Give'],
  [new RegExp(`\\b(${ENGLISH_VERBS})\\s+(kar(na|ni|o)|krna|krni|kr\\s+do)$`), 'english'],
  [/\b(kar(na|ni|o)|krna|krni|kr\s+do|karna\s+hai)$/, null],
];

/** Words that carry no meaning in a title. */
const FILLER = new Set(
  'ka ki ke ko se mujhe mujhko mere mera meri hai hain h tha thi he please pls plz zaroor jaroor jarur yaad wala wali wale ek apna apni apne aur bhi'.split(' ')
);
const LEADING = /^(remind\s+me\s+(to|about)|reminder\s+(to|for)|don'?t\s+forget\s+(to)?|i\s+(have|need|want)\s+to|i\s+should|i\s+must|need\s+to|have\s+to|yaad\s+dilana)\s+/i;

const isLatin = (s) => /^[\p{Script=Latin}\p{N}\s&'.,/+-]+$/u.test(s);

/** Is this word written as a short form (DBMS, CN, VLSI)? */
export function isAcronym(word, mine = []) {
  const w = word.toLowerCase();
  if (KNOWN_ACRONYMS.has(w) || mine.includes(w)) return true;
  // 2-5 letters with no vowel at all reads as a short form: "dsp", "cn", "mpmc". "hw" and "pls" are fillers anyway.
  return /^[b-df-hj-np-tv-xz]{2,5}$/.test(w) && !['hw', 'pls', 'plz', 'hmm', 'mrng'].includes(w);
}

/** Short forms the person typed in capitals ("DBMS lab", "CN viva"), lower-case, so the next titles keep them. */
export function acronymsIn(text) {
  return [...new Set((String(text || '').match(/\b[A-Z][A-Z0-9&]{1,7}\b/g) || []).map((w) => w.toLowerCase()))].filter(
    (w) => !['i', 'am', 'pm', 'ok'].includes(w)
  );
}

/**
 * A cleaner title. Returns the input unchanged when it is not in a Latin script, or when the rules would leave
 * fewer than two letters.
 */
export function rewriteTitle(title, { acronyms = [], source = '' } = {}) {
  const original = String(title || '').trim().replace(/\s+/g, ' ');
  if (!original || !isLatin(original)) return original;

  let text = original.replace(LEADING, '').replace(/[.!?]+$/, '').trim();
  let lead = null;
  const lower = () => text.toLowerCase();
  for (const [re, verb, keepFirst] of VERB_PHRASES) {
    const m = lower().match(re);
    if (!m) continue;
    if (verb === 'english') {
      lead = m[1].charAt(0).toUpperCase() + m[1].slice(1);
      text = text.slice(0, m.index).trim();
    } else if (keepFirst) {
      // "amazon oa dena": the object ("OA") stays, only the verb goes
      text = text.slice(0, m.index + m[1].length + 1).trim();
      lead = verb;
    } else {
      text = text.slice(0, m.index).trim();
      lead = verb;
    }
    break;
  }

  // Remember how each word was written, so names keep their capital letters ("Accenture", "Riya").
  let words = text.split(' ').filter(Boolean);
  words = words.filter((w, i) => !(FILLER.has(w.toLowerCase()) && words.length > 1 && !(i > 0 && /^\d/.test(w))));
  // "of" / "for" left dangling at the end ("Prepare for interview of") reads badly
  while (words.length > 1 && /^(of|for|to|the|a|an|ka|ki|ke)$/i.test(words[words.length - 1])) words.pop();
  if (!words.length && !lead) return original;

  const cased = words.map((w) => (isAcronym(w, acronyms) ? w.toUpperCase() : w));
  if (lead) {
    // The parser capitalises the first word, so after a verb it goes back to lower case ("Call mom"),
    // unless it is a short form or looks like a name ("Prepare for Accenture interview").
    if (cased.length && !isAcronym(words[0], acronyms) && !keepCapital(words[0], source, lead)) {
      cased[0] = cased[0].charAt(0).toLowerCase() + cased[0].slice(1);
    }
    return `${lead} ${cased.join(' ')}`.trim().replace(/\s+/g, ' ');
  }
  const out = cased.join(' ');
  if (out.replace(/[^\p{L}]/gu, '').length < 2) return original;
  return out.charAt(0).toUpperCase() + out.slice(1);
}

/**
 * Keep the capital of the first word after the verb? The parser capitalises every title, so a capital is only trusted
 * when the person typed it, when it is a well-known company, or when it names a person after Call / Meet.
 */
function keepCapital(word, source, lead) {
  if (!word || !/^[A-Z]/.test(word)) return false;
  const w = word.toLowerCase();
  if (source && new RegExp(`\\b${word.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`).test(source)) return true;
  if (BRANDS.has(w)) return true;
  return (lead === 'Call' || lead === 'Meet') && !COMMON.has(w);
}
const BRANDS = new Set(
  'amazon google microsoft accenture infosys wipro tcs flipkart myntra deloitte cognizant capgemini adobe oracle ibm intel samsung zomato swiggy paytm razorpay zoho hcl uber ola greyb linkedin github leetcode codeforces unstop naukri internshala'.split(' ')
);
const COMMON = new Set(
  'mom mummy mumma maa papa dad bhai bhaiya didi sister brother friend friends nani nana dadi dada uncle aunty chacha mausi sir maam teacher doctor'.split(' ')
);

/** A short, useful note for a reminder, from its category and verb. '' when there is nothing worth adding. */
export function noteFor(title, category) {
  const t = String(title || '').toLowerCase();
  if (/^submit\b/.test(t)) return 'Check the format and file name, then submit before the deadline.';
  if (/^prepare for\b.*\binterview\b/.test(t) || (category === 'Placement / Internship' && /\binterview\b/.test(t)))
    return 'Revise your resume, the company basics and two or three answers you want to give.';
  if (/^(revise|study)\b/.test(t) || category === 'Exam / Quiz') return 'Go over your notes, then try a few previous-year questions.';
  if (/^apply for\b/.test(t)) return 'Keep your resume and documents ready before you open the form.';
  if (/^pay\b|\b(bill|fees?|rent|recharge)\b/.test(t)) return 'Keep the payment receipt.';
  if (category === 'Project') return 'Note the next small step before you start.';
  return '';
}
