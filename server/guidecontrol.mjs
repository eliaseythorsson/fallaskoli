// @ts-check
/* Námsleiðin on the server: what a teacher or guardian decides for a pupil
 * (spec #278 section 6, #285).
 *
 * The rules — what a decision is, what it does and whether it changed
 * anything — are src/js/core/guide-control.js. This file is who may decide,
 * where the decision is kept, and the routes; kept apart from server.mjs,
 * which lends it the helpers that say who teaches whom (as
 * server/classgoal.mjs).
 *
 *   GET  /teacher/guide?group=g   one line per pupil of the group who is on
 *                                 Námsleiðin: where they stand
 *        …&lands=ID | all         the same, and for that pupil (or every
 *                                 pupil on the guide) where each flokkur
 *                                 would come if moved to the front
 *                                 (`lands`); asked only when the teacher
 *                                 opens the "Færa flokk fremst" picker
 *                                 (the owner's D14): working it out is a
 *                                 road per flokkur per pupil
 *   POST /teacher/guide           { group?, pupil | all: true, action, skill? }
 *                                 action "back":  back on the guide
 *                                        "front": ONE flokkur moved to the
 *                                                 front (`skill`; none clears it)
 *                                        "open":  everything opened
 *                                        "free":  the pupil may choose for
 *                                                 themselves again (lifts a
 *                                                 "back"; nothing without one)
 *
 * WHO: `needTeacher` (server.mjs), the one check every teacher route uses —
 * the guardian of the group (a class's teacher, a family's parent) for their
 * OWN group, the administrator for any. `pupil` must be an active learner
 * of that group; anybody else — another group's pupil, a guardian, somebody
 * blocked, an id that does not exist — gets one and the same 404, as the
 * pupil's skill map does. `all: true` is every active learner of the group.
 * The server has ONE role for the adult of a group, so a teacher and a
 * guardian can do the same four things here; `mayDo` is the one place to
 * narrow that if the two are ever told apart.
 *
 * A "back" HOLDS (the owner's D6): while it is kept, the pupil's own
 * "Opna allt efni núna" is not offered and an opening in their progress
 * opens nothing, whatever its day. Only "open" or "free" lifts it.
 *
 * WHERE: on the pupil's own user record, as `guide` ({ back, front, open, free },
 * core/guide-control.js `cleanControl`) — never in a ceiling
 * (`policies.json`), which a guardian can also write, and never in the
 * pupil's progress, which only the pupil's devices write. It goes with the
 * account when the account is erased. `controlOf` hands it to server.mjs
 * `ceilingFor`, which delivers it to the pupil's device with the ceiling
 * (`S.allowed.guide`): on the pupil's next GET /policy (every start of the
 * program) and in every state the server stores.
 *
 * WHAT the teacher is shown of a pupil: the line of the pupil's own map
 * ("Kynningaráfangi 7 af 19 · Næst: Fornöfn", core/guide-control.js `pupilLine`),
 * whether everything is open and who opened it, the flokkur in front, and
 * — only when asked for (`lands=`) — for each flokkur the sitting it would
 * come in if moved to the front (`lands`, so the question can say "í
 * kynningaráfanga N"). The line itself names where the flokkur in front comes
 * ("· Frásögn í kynningaráfanga 3"), which needs that one flokkur only.
 * No day, and nothing the pupil wrote. A pupil with no record of the guide
 * has `guide: null`: nothing is shown for them.
 *
 * A decision is written to the audit trail, by id — but ONLY when it
 * changed what is kept: a second press writes nothing and audits nothing.
 */

import { ACTIONS, FRONT_SKILLS, cleanControl, applyControl, pupilLine, skillName, frontLands } from "../src/js/core/guide-control.js";
import { migrate, fullPolicy } from "../src/js/core/state.js";
import { byName } from "../src/js/core/classview.js";
import { utcDay } from "../src/js/core/calendar.js";

/** What the audit trail says of each decision. */
const ACT = {
  back: "setti nemanda aftur á Námsleiðina",
  front: "færði flokk fremst á Námsleiðinni",
  open: "opnaði allt efni á Námsleiðinni",
  free: "leyfði nemanda að velja sjálfur aftur á Námsleiðinni",
};

/**
 * @param {{ store: any, groupOf: (u: any) => string, audit: Function,
 *           ceilingFor: (userId: string, known?: { user?: any, policies?: any }) => Promise<any>,
 *           today?: () => string }} deps
 *   today  the day a decision is dated ("YYYY-MM-DD"); the server's, for a test to set
 */
export function createGuideControl({ store, groupOf, audit, ceilingFor, today = () => utcDay() }) {
  /** What is kept for this user, as it may be trusted; null: nothing.
      @param {any} user */
  const controlOf = (user) => cleanControl(user && user.guide);

  /** Which decisions this teacher may make. One role, so all of them. */
  const mayDo = (/** @type {any} */ _me) => ACTIONS;

  const learnersOf = async (/** @type {string} */ group) => (await store.users()).filter((/** @type {any} */ u) =>
    u.role === "learner" && u.status === "active" && groupOf(u) === group);

  /** Where each flokkur would come for the pupil if moved to the front now
      ("Kynningaráfangi N"; core/guide-control.js `frontLands`), so that the teacher's
      question can say it before anything is sent (review N4). A flokkur with
      nothing ahead is left out. @param {any} S @param {any} P */
  const landsOf = (S, P) => {
    /** @type {Record<string, number>} */ const out = {};
    for (const skill of FRONT_SKILLS) { const n = frontLands(S, P, skill); if (n) out[skill] = n; }
    return out;
  };

  /** The pupils of a group, each with their line (null without a record).
      `lands`: the pupil id whose `lands` to work out, "all" for everybody
      on the guide, null (the default) for nobody. */
  async function linesOf(/** @type {string} */ group, /** @type {?string} */ lands = null) {
    const out = [];
    /* Read once for the whole group, not once a pupil. */
    const policies = await store.policies();
    for (const u of await learnersOf(group)) {
      const rec = await store.stateRec(u.id);
      /** @type {any} */ let guide = null;
      if (rec && rec.state && rec.state.guide) {
        const S = migrate(rec.state);
        /* The ceiling as the pupil's device will next get it, not as the
           stored state last cached it. */
        S.allowed = await ceilingFor(u.id, { user: u, policies });
        const P = fullPolicy(S);
        const l = pupilLine(S, P);
        if (l) {
          guide = { on: l.on, opened: l.opened, openedBy: l.openedBy, line: l.line, n: l.n, m: l.m,
            finished: l.finished, front: l.front, held: l.held };
          if (lands === "all" || lands === u.id) guide.lands = l.on ? landsOf(S, P) : {};
        }
      }
      out.push({ id: u.id, name: u.name || u.username, guide });
    }
    return out.sort(byName);
  }

  /** @param {{ on: Function, json: Function, readBody: Function, needTeacher: Function }} h */
  function routes({ on, json, readBody, needTeacher }) {
    on("GET", "/teacher/guide", async (/** @type {any} */ req, /** @type {any} */ res, /** @type {any} */ { url }) => {
      const t = await needTeacher(req, res, url.searchParams.get("group"));
      if (!t) return;
      /* `lands`: one pupil of this group, or the whole group. An id that is
         not an active learner here gets the same 404 as everywhere. */
      const lands = url.searchParams.get("lands");
      if (lands != null && lands !== "all" && !(await learnersOf(t.group)).some((/** @type {any} */ u) => u.id === lands))
        return json(res, 404, { error: "Nemandinn er ekki í þessum hópi." });
      return json(res, 200, { group: { id: t.group, name: t.name }, may: mayDo(t.me), pupils: await linesOf(t.group, lands) });
    });

    on("POST", "/teacher/guide", async (/** @type {any} */ req, /** @type {any} */ res) => {
      const body = await readBody(req, 2048);
      const t = await needTeacher(req, res, body && body.group ? String(body.group) : null);
      if (!t) return;
      const action = String((body && body.action) || "");
      if (!mayDo(t.me).includes(action)) return json(res, 400, { error: "Þessi aðgerð er ekki til." });
      const all = !!body && body.all === true;
      const pupil = body && typeof body.pupil === "string" ? body.pupil : "";
      if (all === !!pupil) return json(res, 400, { error: "Veldu einn nemanda eða allan hópinn." });
      const skill = body && body.skill != null && body.skill !== "" ? body.skill : null;
      const day = today();
      /* Refused before anybody is looked up: a flokkur that does not exist. */
      const probe = applyControl(null, action, { today: day, skill });
      if (probe.error) return json(res, 400, { error: probe.error === "skill" ? "Þessi flokkur er ekki til." : "Þetta gekk ekki." });

      const ids = new Set((await learnersOf(t.group)).map((/** @type {any} */ u) => u.id));
      if (!all && !ids.has(pupil)) return json(res, 404, { error: "Nemandinn er ekki í þessum hópi." });
      const targets = all ? ids : new Set([pupil]);
      /** @type {string[]} */ let changed = [];
      await store.updateUsers((/** @type {any[]} */ users) => {
        changed = [];
        for (const u of users) {
          /* Checked again inside the write: somebody may have moved group
             or been blocked since the list was read. */
          if (!targets.has(u.id) || u.role !== "learner" || u.status !== "active" || groupOf(u) !== t.group) continue;
          const r = applyControl(u.guide, action, { today: day, skill });
          if (r.error || !r.changed) continue;
          if (r.next) u.guide = r.next; else delete u.guide;
          changed.push(u.id);
        }
        return changed.length ? users : null;
      });
      if (changed.length) {
        const what = action === "front" ? (skill ? skillName(skill) : "enginn flokkur fremst") : null;
        if (all) await audit(t.me.id, ACT[/** @type {"back"|"front"|"open"|"free"} */ (action)], null,
          [what, `allur hópurinn ${t.group}: ${changed.length}`].filter(Boolean).join(" · "));
        else await audit(t.me.id, ACT[/** @type {"back"|"front"|"open"|"free"} */ (action)], pupil, what);
      }
      return json(res, 200, { ok: true, changed: changed.length, pupils: await linesOf(t.group) });
    });
  }

  return { routes, controlOf, linesOf };
}
