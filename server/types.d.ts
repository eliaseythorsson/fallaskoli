/* The shapes the server keeps about people, for the type-checked server
 * modules (docs/TYPES.md, "The server"). The app's own shapes (the saved
 * progress `State` and the rest) are in src/js/types.d.ts; this file names
 * what the server adds around them: the account, the session, the stored
 * record a pupil's progress lives in, and a finding of the text reader.
 *
 * tsc only: a module names these in JSDoc,
 *   /** @typedef {import("./types").Account} Account *\/
 * and nothing imports the file at run time (tests/build/typecheck.test.js). */

import type { State } from "../src/js/types";

/** "admin": the one administrator. "guardian": a group's teacher or
    guardian. "learner": a pupil. */
export type Role = "admin" | "guardian" | "learner";

/** Who agreed to the account being kept, and when (docs/PRIVACY.md). */
export interface Consent {
  /** "self" (16 or older) or the name of the parent or guardian */
  by: string;
  over16: boolean;
  /** ISO time */
  at: string;
  /** "register" | "invite" | "admin" | … : the form it was given in */
  how: string;
  /** PRIVACY_VERSION (server/privacy.mjs) of the notice agreed to */
  notice?: string;
  invite?: string;
  /** the administrator who recorded it, when it was given on paper or in person */
  recordedBy?: string;
}

/** One entry of users.json (server/store.mjs `users`). */
export interface Account {
  id: string;
  username: string;
  /** the nickname others see */
  name: string;
  role: Role;
  /** "pending": signed up, waiting for a teacher; "blocked": closed by an
      administrator (`POST /admin/users/:id`, `node server/admin.mjs loka`) */
  status: "active" | "pending" | "blocked";
  group?: string;
  /** scrypt, hex (server/auth.mjs `hashPassword`); absent for a Google-only account */
  salt?: string;
  hash?: string;
  /** Google's opaque id (`sub`), the only thing kept from Google */
  google?: string;
  consent?: Consent;
  /** ISO time */
  created: string;
  /** the day, YYYY-MM-DD */
  lastSeen: string;
  share?: { board?: boolean; minutes?: boolean };
  /** held off the leaderboard for a look (server/guard.mjs `suspicion`) */
  review?: { at: string; why: string };
  /** counted in the anonymous statistics (server/calibrate.mjs); unset = not chosen */
  stats?: boolean;
  /** Icelandic as a second language, switched on by the teacher (server/secondlang.mjs) */
  l2?: boolean;
  /** The password was handed over by somebody else (made or reset in Umsjón,
      or by `server/admin.mjs`): the user chooses their own at the next login,
      and this is cleared then (#273). */
  mustChange?: boolean;
}

/** One session, stored under the SHA-256 of its token (server/auth.mjs
    `hashToken`), never the token itself. */
export interface Session {
  userId: string;
  /** when it ends, ms since the epoch */
  exp: number;
}

/** sessions.json: token hash → session. */
export type Sessions = Record<string, Session>;

/** One write remembered with a state (#157): the page's own name for it
    ("-" for none), the revision it became, and when (ms). */
export interface WriteMark {
  id: string;
  rev: number;
  /** absent in a hand-edited or very old file: kept until the next prune */
  t?: number;
}

/** A pupil's progress as stored, states/<id>.json (server/store.mjs). */
export interface StateRecord {
  rev: number;
  /** ISO time of the write; null for a file from before v6.3 */
  at: string | null;
  state: State;
  /** the revision of the last reset, once there has been one */
  reset?: number;
  /** the writes of the last 30 days; absent in a file from before v6.3 */
  w?: WriteMark[];
}

/** What an administrator's reset leaves (`deleteState(id, { reset: true })`):
    the revision, which goes on counting, and nothing about the pupil. */
export interface ResetRecord {
  rev: number;
  at: string | null;
  state: null;
  reset: number;
  w: WriteMark[];
}

export type StoredRecord = StateRecord | ResetRecord;

/** `putState`'s answer. Refused: what is stored (null after a reset), and
    `reset` when the write was counted from progress that is gone; `gone` when
    the account itself is. */
export type PutResult =
  | { ok: true; rev: number }
  | { ok: false; rev: number; state: State | null; reset?: number | null; gone?: boolean };

/* ---------- the text reader (server/reader.mjs) ---------- */

/** What every reader's finding may carry: the piece of the pupil's text it
    is about, as words (`quote`) and/or a range [start, end). The quote
    check (`checkQuotes`) holds both to the text. */
export interface FindingPlace {
  quote?: string;
  start?: number | null;
  end?: number | null;
}

/** A GreynirCorrect remark that the veto let through (server/greynir-veto.mjs). */
export interface RemarkFinding extends FindingPlace {
  kind?: undefined;
  code: string;
  msg?: string;
  detail?: string | null;
  suggest?: string | null;
}

/** A sentence GreynirCorrect could not read (#195): a neutral note, not an
    error. Its range and quote, and nothing of what the checker said. */
export interface UnreadFinding extends FindingPlace {
  kind: "unread";
  code: string;
}

/** A rubric point as Claude found it (server/reader-claude.mjs): met or not,
    with the pupil's words that show it. */
export interface RubricFinding extends FindingPlace {
  point: string;
  met: boolean;
  /** the server's own finding that the thing asked for is not in the text
      at all (#135: the word is not in the sentence); the model was not asked */
  absent?: boolean;
}

export type ReaderFinding = RemarkFinding | UnreadFinding | RubricFinding;

export type ReaderFault = "off" | "unavailable" | "busy" | "timeout" | "failed" | "cancelled";

/** A plug's answer: its findings and whatever else it adds (Greynir:
    `sentences`). */
export interface PlugAnswer {
  findings: ReaderFinding[];
  [extra: string]: unknown;
}

/** A plug in the reader's socket. */
export interface Plug {
  read(text: string, opts: { context?: unknown; signal?: AbortSignal }): Promise<PlugAnswer>;
  start?(): Promise<void>;
  serial?: boolean;
}

/** `reader.read`'s answer: never a throw. A fault carries nothing else, and
    an answer no fault, so `if (out.fault)` tells the two apart. */
export type ReadResult = (PlugAnswer & { fault?: undefined }) | { fault: ReaderFault; findings?: undefined };

/* ---------- the log (server/log.mjs) ---------- */

/** `log(evt, fields)`: one JSON line. Fields are counts, durations, route
    patterns and error details — never a name, an id or a pupil's text. */
export type Log = (evt: string, fields?: object) => void;

/* ---------- what server.mjs lends its feature modules ---------- */

/** The data folder's API (server/store.mjs). */
export type Store = ReturnType<typeof import("./store.mjs").createStore>;

/** server.mjs `audit`: who did what, by id. Never throws (a failed write is logged). */
export type Audit = (by: string, act: string, target?: string | null, note?: string | null) => Promise<unknown>;

/** A request as server.mjs handles it: `route` is the pattern it matched,
    once one has — what the log names instead of the URL (server/log.mjs). */
export type Request = import("node:http").IncomingMessage & { route?: string };
