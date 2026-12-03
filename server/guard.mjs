// @ts-check
/* What the server will store as somebody's progress, and what it will believe.
 *
 * The state is written by a browser the server does not control. Until v6.3
 * whatever arrived was stored: 8 MB of anything, an XP figure typed in by
 * hand. Two different defences live here and they must not be confused:
 *
 *   `cleanState`  SHAPE. Rebuilds the state field by field, so nothing but
 *                 progress can be stored and its size is bounded. Things that
 *                 do not fit are dropped, not rejected — a child's real
 *                 progress must never be refused because of one odd key.
 *
 *   `suspicion`   PLAUSIBILITY. The server cannot replay the answers, so it
 *                 cannot PROVE a number is false. It can notice numbers that
 *                 practice does not produce. A state that trips this is still
 *                 stored — but its owner is held off the leaderboard until the
 *                 administrator has looked. Nothing is taken from the child;
 *                 what is withheld is the audience.
 *
 * Honest limit: somebody who edits their progress *plausibly* is not caught by
 * this. That needs the server to see every answer, which is a different
 * program.
 */

import { migrate } from "../src/js/core/state.js";
import { cleanContext, cleanSlices } from "../src/js/core/slices.js";
import { isObj } from "../src/js/core/slicerules.js";
import { XP_MAX } from "../src/js/core/progress.js";

/** @typedef {import("../src/js/types").State} State */

export const MAX_STATE_BYTES = 2 * 1024 * 1024;

/**
 * The size of the largest progress file and its share of MAX_STATE_BYTES, for
 * /admin/health (#44; on the public /health until #155). Word knowledge keeps
 * every entry (core/wordknowledge.js ENTRIES_MAX), so a pupil's file only
 * grows; this is how whoever runs the server hears of it years before saving would start to
 * fail. Bytes as the browser sends them (the JSON of the state), which is
 * what `readBody(req, MAX_STATE_BYTES)` limits. Counts only: no id, no name.
 * The size of a state is worked out once per revision, so asking often costs
 * nothing.
 * Takes the store, not the states: reading progress is counted per place in
 * server/ (tests/server/own-text-privacy.test.js), and this is one more place, kept here.
 * @param {{ allStates: () => Promise<{id:string, rev:number, state:object}[]> }} store
 * @returns {() => Promise<{ largestBytes: number, maxBytes: number, share: number }>}
 */
export function progressSizeWatch(store) {
  /** @type {Map<string, { rev: number, bytes: number }>} */
  const known = new Map();
  return async function largestProgress() {
    const all = await store.allStates();
    const seen = new Set();
    let largest = 0;
    for (const { id, rev, state } of all) {
      seen.add(id);
      let k = known.get(id);
      if (!k || k.rev !== rev) known.set(id, k = { rev, bytes: Buffer.byteLength(JSON.stringify(state)) });
      if (k.bytes > largest) largest = k.bytes;
    }
    for (const id of known.keys()) if (!seen.has(id)) known.delete(id);
    return { largestBytes: largest, maxBytes: MAX_STATE_BYTES, share: Math.round(largest / MAX_STATE_BYTES * 1000) / 1000 };
  };
}

/* An active day is 150–250 XP (core/progress.js). These are far above what
   practice produces and far below what somebody showing off would type.
   The two day limits are kept in step: an answer is worth about 5–16 XP
   before multipliers (tables count every cell as an answer), so 3000 answers
   is about 36 000 XP. Until v6.10 the XP limit was 4000 — a keen pupil
   reached it in one weekend day (~330 questions) and was held for review. */
export const LIMITS = {
  dayAnswers: 3000,      // answers in one day
  dayXp: 3000 * 12,      // XP in one day — in step with dayAnswers
  dayMs: 16 * 3600000,   // time at the screen in one day
  xpTotal: XP_MAX,       // the most XP a state may hold (core/progress.js)
  lateDays: 21,          // a day older than this should no longer be growing
};

/**
 * Rebuild a state out of what arrived. Never throws on odd content; returns
 * null only when what arrived is not a state at all.
 *
 * `migrate` brings it to the current shape, then every slice checks itself
 * (core/slices.js: each slice's `clean`, in the module that owns it, told the
 * server's date — tomorrow is allowed, for time zones; the day after is not a
 * day yet). What is left here reads more than one slice.
 * @param {unknown} raw  what a browser sent
 * @param {{ today?: Date }} [opts]
 * @returns {State|null}
 */
export function cleanState(raw, { today = new Date() } = {}) {
  if (!isObj(raw)) return null;
  const S = migrate(raw);
  cleanSlices(S, cleanContext(today));

  /* Across slices: the showcase holds only badges the pupil has (an id the
     program does not have is already gone: core/social.js `showcaseSlice`). */
  S.showcase = S.showcase.filter((id) => S.badges[id]);
  return S;
}

/** The format a state was saved in (`S.v`, core/slices.js STATE_VERSION), or
    0. `PUT /state` refuses a write in an older format than the stored one
    (#157): the page that sent it would drop what it does not know.
    @param {any} s @returns {number} */
export const formatOf = (s) => (isObj(s) && typeof s.v === "number" && Number.isFinite(s.v) ? s.v : 0);

/* ---- checks across slices ----------------------------------------------
 *
 * What follows reads more than one slice, so it belongs to no slice's
 * `clean` (core/slices.js) and stays here: XP may not rise faster than the
 * days' records, and old days may not grow. (In `cleanState` above, the
 * showcase is held to the badges the pupil has, for the same reason.) */

/** @param {State|null} S @returns {number} */
const sumDays = (S) => Object.values(S?.days || {}).reduce((a, d) => a + (d.xp || 0), 0);

/**
 * Does this state look like practice? Returns null if so, otherwise a short
 * reason for the administrator (in Icelandic; it is shown on the admin page).
 * `prev` is what was stored before, or null on a first upload.
 * @param {State} next @param {State|null} prev @param {{ today?: Date }} [opts]
 * @returns {string|null}
 */
export function suspicion(next, prev, { today = new Date() } = {}) {
  for (const [k, d] of Object.entries(next.days || {})) {
    if (d.xp > LIMITS.dayXp) return `${d.xp} XP á einum degi (${k})`;
    if (d.a > LIMITS.dayAnswers) return `${d.a} svör á einum degi (${k})`;
    if (d.ms > LIMITS.dayMs) return `meira en 16 klst. á einum degi (${k})`;
  }
  if (!prev) return null;

  /* XP is only ever earned through a day record (core/state.js `record`), and
     the one bonus outside it is small. So XP may not rise faster than the days
     do. Fading (`applyDecay`) only lowers it, which this never objects to. */
  const rise = (next.xp || 0) - (prev.xp || 0);
  const earned = sumDays(next) - sumDays(prev);
  if (rise > Math.max(0, earned) + 200) return `XP hækkaði um ${rise} en dagarnir um ${Math.max(0, earned)}`;

  /* History does not grow. A device that was offline for a while may bring a
     few late days with it; one that rewrites last spring does not. */
  const cut = new Date(today.getTime() - LIMITS.lateDays * 86400000).toISOString().slice(0, 10);
  for (const [k, d] of Object.entries(next.days || {})) {
    if (k >= cut) continue;
    const was = (prev.days || {})[k];
    if ((d.xp || 0) > ((was && was.xp) || 0) + 50) return `gamall dagur (${k}) hækkaði um ${(d.xp || 0) - ((was && was.xp) || 0)} XP`;
  }
  return null;
}
