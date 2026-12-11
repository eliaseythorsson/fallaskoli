/* A pupil led along Námsleiðin through the real chooser — the shared helper
   of the guide's tests (tests/core/guide-gate.test.js).

   Not a test file itself (no `.test.js`): any test imports it.

   `guidePupil(year)` makes a new pupil of that year with a guide record.
   `session(p, …)` plays one session exactly as the session controller does
   (control/session.js): core/run.js `withGuide` and `newRun`,
   tasks/session.js `nextQuestion`, and at the end core/guide-record.js
   `noteSession`. What ui/render.js does when it draws a question — the
   worked example of a first meeting is shown and written down
   (core/examples.js) — is done here too, and counted.

   Every session is returned with what it showed, so a test can hold it to
   the limits. */

import { DATA } from "../data/data_bundle.js";
import { buildLexicon } from "../src/js/core/lexicon.js";
import { blankState, newSession, fullPolicy, effectivePolicy } from "../src/js/core/state.js";
import { SKILL_IDS } from "../src/js/core/skills.js";
import { presetPolicy, sanitisePolicy } from "../src/js/core/policy.js";
import { seeded } from "../src/js/core/duel.js";
import { TOPIC, withGuide } from "../src/js/core/run.js";
import { planToday, planSitting } from "../src/js/core/today.js";
import { firstMeeting, markTypeSeen, exampleKind } from "../src/js/core/examples.js";
import { startGuide, standing, noteSession, markExplained, metTypes } from "../src/js/core/guide-record.js";
import { CATALOGUE } from "../src/js/core/catalogue.js";
import { askable } from "../src/js/core/guide.js";
import { LIMITS } from "../src/js/core/guide-tuning.js";
import { practise } from "./helpers.js";
import { giveWords } from "./learner.js";

export const lex = buildLexicon(DATA);
const RENDERER = new Map(CATALOGUE.map((t) => [t.id, t.renderer]));

/** "2027-01-04" + k days. */
export function dayPlus(day, k) {
  const d = new Date(Date.UTC(+day.slice(0, 4), +day.slice(5, 7) - 1, +day.slice(8, 10)) + k * 86400000);
  return d.toISOString().slice(0, 10);
}

/** A new pupil of a year (the year as the administrator's ceiling, every
    skill switched on), with a guide record from `day`. */
export function guidePupil(year, day = "2027-01-04", seed = 280) {
  const S = blankState();
  SKILL_IDS.forEach((id) => { S.enabled[id] = true; });
  S.allowed = sanitisePolicy(presetPolicy(year));
  giveWords(S, null, day);
  startGuide(S, day);
  return { S, sess: newSession(S, day), day, random: seeded(seed), log: [] };
}

/** A new day (and a new visit). */
export function nextDay(p, k = 1) {
  p.day = dayPlus(p.day, k);
  p.sess = newSession(p.S, p.day);
  return p.day;
}

/**
 * One session, played to the end (or `limit` answers, then left).
 *   topic  TOPIC.GUIDE: the next guided sitting (core/today.js `planSitting`);
 *          anything else: a session the pupil chose
 * Returns what it showed: { topic, guide, before (types met when it began),
 * types (shown, in order), examples ([typeId, kind] of every worked example
 * shown), layouts (answer layouts not met before), noted (`noteSession`),
 * tasks, run }.
 */
export function session(p, topic, { n = undefined, opts = {}, limit = Infinity, answer = () => true } = {}) {
  const { S } = p;
  /* A sitting is as long as the tuning file says; another session, ten. */
  if (n === undefined) n = topic === TOPIC.GUIDE ? LIMITS.questionsPerSitting : 10;
  const before = new Set(metTypes(S) || []);
  let plan = null;
  if (topic === TOPIC.GUIDE) {
    plan = planSitting(S, fullPolicy(S), p.day, { n });
    if (!plan) return null;
    opts = { ...opts, guide: plan.guide };
  } else {
    if (topic === TOPIC.TODAY) {
      const P = effectivePolicy(S);
      plan = planToday(S, P, p.day, { n, canType: (id) => askable(P, CATALOGUE.find((t) => t.id === id)) });
    }
    opts = withGuide(S, topic, n, opts, p.day);
  }
  const examples = [];
  const { tasks, run } = practise({ lex, S, sess: p.sess, topic, n, opts, plan, today: p.day, random: p.random, limit,
    answer(t, i) {
      /* ui/render.js: the worked example of a first meeting. */
      if (firstMeeting(S, t)) {
        examples.push([t.typeId, exampleKind(t)]);
        markTypeSeen(S, t.typeId, p.day, exampleKind(t));
      }
      return answer(t, i);
    } });
  const early = run.i < run.n;
  const noted = noteSession(S, run, p.day, { early });
  const types = tasks.map((t) => t.typeId);
  const met = [...before].map((t) => RENDERER.get(t));
  const out = { topic, day: p.day, guide: run.guide, before, types, examples, noted, tasks, run,
    layouts: [...new Set(types.map((t) => RENDERER.get(t)).filter((r) => !met.includes(r)))] };
  p.log.push(out);
  return out;
}

/** The next guided sitting with its beats: the moment before, the practice,
    the moment after (shown, so explained). */
export function sitting(p, o = {}) {
  const st = standing(p.S, fullPolicy(p.S), p.day);
  if (!st.next) return null;
  for (const m of st.owed) markExplained(p.S, m, p.day);
  if (st.next.before) markExplained(p.S, st.next.before, p.day);
  const out = session(p, TOPIC.GUIDE, o);
  if (out && out.noted && out.noted.kind === "sitting" && !out.noted.away && st.next.after)
    markExplained(p.S, st.next.after, p.day);
  if (out) out.standing = st;
  return out;
}
