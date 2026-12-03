/* "Skrifaðu þrjár setningar um …" — the pupil's own sentences.
 *
 * Every other task is a sentence the program wrote. Once a week this one asks
 * the pupil for three of their own, on an everyday topic. Where the group's
 * teacher has switched it on and the server has GreynirCorrect, the text is
 * read over there and its remarks come back for the pupil to fix one by one;
 * anywhere else (a file, a plain host, a group that has not opted in, a
 * server without the checker) the task is offered all the same, with a short
 * list to read one's own text against and no checking.
 *
 * This module is the part both sides share, and it is pure:
 *   - the limits (`WRITING`) the server holds and the form shows;
 *   - the topics and which one a week gets (`topicFor`);
 *   - tidying and counting a text (`cleanText`, `countSentences`);
 *   - what an annotation from the checker may look like (`cleanAnnotations`);
 *   - following the annotations while the pupil edits (`followEdit`), which
 *     is what lets them be fixed one at a time in the app;
 *   - the one thing remembered in the progress: the Monday of the last week
 *     the task was finished (`settings.writingDone`). Never the text.
 *
 * The server side (routes, the worker, what is kept) is server/writing.mjs;
 * the screen is ui/writing.js; the privacy decision docs/PRIVACY.md §1f. */

export const WRITING = {
  /** Sentences asked for. */
  sentences: 3,
  /** The longest text the form takes and the server checks — three good
      sentences are 150–300 characters; this leaves room and no more. */
  maxChars: 600,
  /** The request body the server reads at all (JSON, escapes included). */
  maxBody: 4096,
  /** How long the server waits for the checker on one text (ms). */
  timeoutMs: 8000,
  /** Checks one account may ask for in an hour. */
  perHour: 30,
  /** Kept texts (only where the teacher switched keeping on): days, and how
      many per pupil at most. */
  keepDays: 60,
  keepPerPupil: 12,
  /** The most remarks returned for one text. */
  maxNotes: 40,
};

/* ---------- the topics ---------------------------------------------------------
 * Each follows "Skrifaðu þrjár setningar um" and is therefore in the
 * accusative. Everyday things a pupil of 13–16 can write about without
 * special words and without telling anything private. Every word form checked
 * in BÍN, and every prompt run through GreynirCorrect with nothing flagged
 * (a native reader should still read them once).
 * "ferðalag sem þig langar að fara í" was left out on purpose: correct, but
 * GreynirCorrect flags *þig langar*, and a pupil who echoes the prompt would
 * be told it is wrong. Order is fixed: a week's topic depends on it. */
export const TOPICS = [
  "skólann þinn",
  "fjölskylduna þína",
  "veðrið í dag",
  "það sem þú gerðir um síðustu helgi",
  "matinn sem þér finnst bestur",
  "gæludýr sem þú átt eða vildir eiga",
  "það sem þú gerir á morgnana",
  "staðinn þar sem þú átt heima",
  "íþrótt eða áhugamál sem þú stundar",
  "bók eða kvikmynd sem þér fannst skemmtileg",
  "ferðalag sem þú vilt fara í",
  "árstíðina sem þér finnst best",
  "hvernig þú kemst í skólann",
  "manneskju sem þú lítur upp til",
];

const DAY = /^\d{4}-\d{2}-\d{2}$/;

/** The topic of the week that starts on Monday `week` ("YYYY-MM-DD", as
    core/social.js `weekKey` gives it). Every pupil of a class gets the same
    one that week, so it can be talked about in class. */
export function topicFor(week) {
  const w = DAY.test(String(week)) ? String(week) : "2026-01-05";
  const n = Math.floor(Date.UTC(+w.slice(0, 4), +w.slice(5, 7) - 1, +w.slice(8, 10)) / (7 * 86400000));
  return TOPICS[((n % TOPICS.length) + TOPICS.length) % TOPICS.length];
}

/** The whole instruction, as the pupil reads it. */
export const promptFor = (week) => `Skrifaðu ${WRITING.sentences === 3 ? "þrjár" : WRITING.sentences} setningar um ${topicFor(week)}.`;

/* ---------- the text -------------------------------------------------------------- */

/** A text as it may be checked: control characters out, runs of spaces and
    line breaks one space, ends trimmed. Not cut: a text over the limit is
    refused, not shortened — the pupil decides what goes. */
export function cleanText(text) {
  if (typeof text !== "string") return "";
  return text.normalize("NFC")
    // eslint-disable-next-line no-control-regex -- strips control characters from a pupil's text on purpose
    .replace(/[\u0000-\u0008\u000B-\u001F\u007F\u200B-\u200F\u2028\u2029\uFEFF]/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

/** How many sentences a text has, roughly: a stretch of words ended by . ! ?
    or by the end of the text. Enough to say "two more to go" — the checker
    does the real splitting. */
export function countSentences(text) {
  const t = cleanText(text);
  if (!t) return 0;
  /* No lookbehind: Safari before 16.4 throws on one (tools/browser-test.mjs). */
  return t.split(/[.!?…]+\s+/u).filter((s) => /\p{L}/u.test(s)).length;
}

/* ---------- the annotations ------------------------------------------------------------ */

/* A sentence GreynirCorrect could not read (its E001, "could not parse") is
   not an error: it falls on correct sentences too (*hvor öðrum*). Yet
   silence would read as "correct", so it is shown as a neutral note of its
   own (#195), in these words: no fix offered, not counted. */
export const UNREAD = "unread";
export const UNREAD_MSG = "Yfirlesturinn náði ekki að lesa þessa setningu. Það þýðir ekki að hún sé röng, en það er gott að lesa hana aftur yfir.";

/** Is this the note on a sentence the checker could not read? */
export const isUnread = (a) => !!a && a.kind === UNREAD;

const str = (x, max) => (typeof x === "string" ? x.slice(0, max) : "");

/**
 * What the checker said, as the app may trust it: offsets inside the text
 * (or none, when a remark could not be placed), short strings, at most
 * `WRITING.maxNotes` remarks (and, counted apart, as many notes, so that
 * notes never push a remark out), in the order they appear. Anything else
 * is dropped.
 *
 *   { start, end, code, msg, detail, suggest }   a remark; start/end:
 *                                                 [start, end) in the text, or null
 *   { start, end, code, kind: "unread", msg: UNREAD_MSG, detail: null, suggest: null }
 *                                                 a sentence the checker could
 *                                                 not read (#195): always placed,
 *                                                 dropped where it points at nothing
 * An E001 without `kind` (a server from before #190 sent it as a remark) is
 * taken as the note too.
 */
export function cleanAnnotations(list, text) {
  const len = typeof text === "string" ? text.length : 0;
  if (!Array.isArray(list)) return [];
  const out = [];
  let remarks = 0, notes = 0;
  for (const a of list) {
    if (!a || typeof a !== "object") continue;
    let start = Number.isInteger(a.start) ? a.start : null;
    let end = Number.isInteger(a.end) ? a.end : null;
    if (start === null || end === null || start < 0 || end > len || end <= start) { start = null; end = null; }
    const code = str(a.code, 40);
    if (a.kind === UNREAD || code === "E001") {
      if (start === null || notes >= WRITING.maxNotes) continue;
      notes += 1;
      out.push({ start, end, code: code || "E001", kind: UNREAD, msg: UNREAD_MSG, detail: null, suggest: null });
    } else {
      const msg = str(a.msg, 300);
      if (!msg || remarks >= WRITING.maxNotes) continue;
      remarks += 1;
      out.push({ start, end, code, msg, detail: str(a.detail, 400) || null, suggest: str(a.suggest, 120) || null });
    }
  }
  return out.sort((x, y) => (x.start ?? 1e9) - (y.start ?? 1e9));
}

/**
 * The pupil edited the text: carry the remarks along. The edit is found as
 * the stretch between the common beginning and the common end of the two
 * texts; a remark wholly before it stays, one wholly after it moves by the
 * change in length, and one the edit touches is marked `touched` — that is
 * the pupil fixing it (or changing their mind), and the app moves on.
 *
 * @param {object[]} notes   from `cleanAnnotations`, possibly already followed
 * @returns {object[]} new objects; the input is not changed
 */
/** The one edit between two texts: the stretch [p, editEnd) of `a` that
    became something else, and the change in length. */
function editOf(a, b) {
  let p = 0;
  const min = Math.min(a.length, b.length);
  while (p < min && a[p] === b[p]) p += 1;
  let s = 0;
  while (s < min - p && a[a.length - 1 - s] === b[b.length - 1 - s]) s += 1;
  return { p, editEnd: a.length - s, delta: b.length - a.length };
}

export function followEdit(notes, before, after) {
  const a = String(before ?? ""), b = String(after ?? "");
  if (a === b) return notes.map((n) => ({ ...n }));
  const { p, editEnd, delta } = editOf(a, b);
  return notes.map((n) => {
    if (n.start === null || n.end === null) return { ...n };
    /* An insertion exactly at a remark's edge belongs to it when it is
       inside the word (typing a missing letter at the end of *skólan*). */
    if (n.end < p || (n.end === p && editEnd > p)) return { ...n };
    if (n.start >= editEnd && !(n.start === editEnd && p === editEnd && p > 0 && /\S/.test(a[p - 1] || " ")))
      return { ...n, start: n.start + delta, end: n.end + delta };
    return { ...n, touched: true, start: null, end: null };
  });
}

/**
 * The same for the notes on sentences the checker could not read (#195),
 * which go only when the edit is inside their sentence: unlike a remark on
 * a word, typing on after the sentence (or before it) leaves the note. An
 * edit that overlaps [start, end), or an insertion strictly inside it,
 * drops the note; one after it leaves it, one before it moves it.
 */
export function followUnread(notes, before, after) {
  const a = String(before ?? ""), b = String(after ?? "");
  if (a === b) return notes.map((n) => ({ ...n }));
  const { p, editEnd, delta } = editOf(a, b);
  const out = [];
  for (const n of notes) {
    if (n.start === null || n.end === null) continue;
    const inside = p === editEnd ? n.start < p && p < n.end : p < n.end && editEnd > n.start;
    if (inside) continue;
    out.push(p >= n.end ? { ...n } : { ...n, start: n.start + delta, end: n.end + delta });
  }
  return out;
}

/** The index of the first remark still to look at (not touched, not
    skipped), from `from` on; -1 when there is none. */
export function nextOpen(notes, from = 0) {
  for (let i = Math.max(0, from); i < notes.length; i++)
    if (!notes[i].touched && !notes[i].skipped) return i;
  return -1;
}

/* ---------- what the progress remembers ------------------------------------------------- */

/** Has the task been finished in the week starting on Monday `week`? */
export const writingDone = (S, week) =>
  !!(S && S.settings && S.settings.writingDone === week && DAY.test(week));

/** Mark it finished: the Monday, and nothing else — not the text, not the
    topic, not how many remarks there were. A setting, so it is a short
    string the server's guard keeps (server/guard.mjs) and a merge takes. */
export function markWritingDone(S, week) {
  if (!S || !DAY.test(String(week))) return;
  (S.settings ||= {}).writingDone = week;
}
