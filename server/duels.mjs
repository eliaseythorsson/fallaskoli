// @ts-check
/* Duels between two pupils, on the server (core/duel.js has the rules).
 *
 * Who may be challenged is the leaderboard's own rule: `visibleStates`, so
 * only somebody in the same group who has chosen to be shown — and only by
 * somebody who has chosen the same. The tidy-up (`pruneDuels`) runs inside
 * every read and write: a void duel is gone the next time anybody looks,
 * and no job has to run at midnight. The only limit is `DUEL.maxOpen`
 * open duels per person, which is what keeps the file small.
 *
 * THE SERVER GRADES. A browser gets its seeds when the pupil presses
 * play (`/start`), builds its questions, and posts its ANSWERS; the server
 * builds the same questions from the same seeds and judges them with the
 * same code. What the browser says the score was is not asked for. What
 * this does and does not stop is written out in docs/API.md.
 *
 * Moved out of server.mjs unchanged (#318). Routes: GET + POST /duels,
 * POST /duels/:id/start, POST /duels/:id/result. */

import crypto from "node:crypto";
import { DUEL, validTopic, validSize, duelSkills, duelTypes, duelLevel, topicLevel, sideOf, duelStatus,
         openCount, prune as pruneDuels, viewFor, duelTasks, gradeDuel, signature, ANSWER_LIMITS }
  from "../src/js/core/duel.js";
import { createPolicy } from "../src/js/core/policy.js";
import { chosenPolicy } from "../src/js/core/state.js";
import { featureOpen, metTypes } from "../src/js/core/guide-record.js";
import { TEXTS as GUIDE_TEXTS } from "../src/js/core/guide-tuning.js";
import { setInUpdate } from "./store.mjs";

/**
 * @param {object} o
 * @param {import("./types").Store} o.store
 * @param {() => import("../src/js/types").Lexicon} o.lexFor  the lexicon duels are built from
 * @param {object} o.deps  the builders, as server/live.mjs
 * @param {typeof import("../src/js/core/answer.js").judge} o.judge
 * @param {(user: import("./types").Account) => string} o.groupOf
 * @param {(viewer: import("./types").Account) => Promise<any[]>} o.visibleStates  the leaderboard's rule
 * @param {(user: import("./types").Account) => { board: boolean, minutes: boolean }} o.shareOf
 * @param {(userId: string) => Promise<any>} o.ceilingFor
 * @param {string} o.dataPrint  the fingerprint of the data the questions come from
 */
export function createDuels(o) {
  const { store, lexFor, deps, judge, groupOf, visibleStates, shareOf, ceilingFor, dataPrint } = o;

  /* One player's questions, with their signature. Building them is a few
     hundred builder calls, so the last ones are remembered: built when the
     pupil starts, used again when the answers arrive. Nothing depends on the
     memory — after a restart they are simply built again. */
  const duelBuilt = new Map();
  const DUEL_BUILT_MAX = 200;
  function questionsFor(d, side) {
    const k = `${d.id}/${side}`;
    let q = duelBuilt.get(k);
    if (!q) {
      const tasks = duelTasks(lexFor(), { ...d, side, key: d.keys[side] }, deps);
      q = { tasks, sig: signature(tasks) };
      duelBuilt.set(k, q);
      if (duelBuilt.size > DUEL_BUILT_MAX) duelBuilt.delete(duelBuilt.keys().next().value);
    }
    return q;
  }
  const newSeed = () => crypto.randomBytes(4).readUInt32BE(0);

  async function duelNames(viewer) {
    const users = await store.users();
    const out = {};
    users.filter((x) => groupOf(x) === groupOf(viewer)).forEach((x) => { out[x.id] = x.name || x.username; });
    return out;
  }

  async function myDuels(u, now = Date.now()) {
    let list = await store.duels();
    const kept = pruneDuels(list, now);
    if (kept.length !== list.length) {
      list = (await store.updateDuels((cur) => {
        const k = pruneDuels(cur, now);
        return k.length !== cur.length ? k : null;
      })) || kept;
    }
    const names = await duelNames(u);
    /* viewFor is null exactly for a duel `u` is not in (sideOf). */
    return list.flatMap((d) => { const v = viewFor(d, u.id, names, now); return v ? [v] : []; })
      .sort((x, y) => y.created - x.created);
  }

  /* A pupil's progress as the guide reads it: the stored state with the
     ceiling (and the teacher's decisions in it) the server holds. */
  /** @returns {Promise<any>} */
  const guideView = async (id, st) => ({ guide: (st && st.guide) || null, allowed: await ceilingFor(id) });

  /** @param {{ on: Function, json: Function, readBody: Function, needUser: Function }} h */
  function routes({ on, json, readBody, needUser }) {
    on("GET", "/duels", async (req, res) => {
      const u = await needUser(req, res);
      if (!u) return;
      const share = shareOf(u).board;
      const others = [];
      if (share) for (const x of (await visibleStates(u)).filter((y) => y.id !== u.id)) {
        /* Not somebody whose duels have not opened on Námsleiðin yet. */
        if (!featureOpen(await guideView(x.id, x.state), "einvigi")) continue;
        others.push({ id: x.id, name: x.user.name || x.user.username });
      }
      return json(res, 200, {
        duels: await myDuels(u), canChallenge: others, shown: share, review: !!u.review,
        sizes: DUEL.sizes, hours: DUEL.hours, maxOpen: DUEL.maxOpen,
      });
    });

    on("POST", "/duels", async (req, res) => {
      const u = await needUser(req, res);
      if (!u) return;
      const body = await readBody(req);
      const topic = String(body?.topic || ""), n = Number(body?.n), opp = String(body?.opponent || "");
      if (!validTopic(topic)) return json(res, 400, { error: "Óþekkt efni." });
      if (!validSize(n)) return json(res, 400, { error: `Einvígi er ${DUEL.sizes.join(", ")} spurningar.` });
      if (!shareOf(u).board) return json(res, 403, { error: "Til að skora á aðra þarftu sjálf(ur) að vera á stigatöflunni." });
      if (opp === u.id) return json(res, 400, { error: "Þú getur ekki skorað á sjálfa(n) þig." });
      const target = (await visibleStates(u)).find((x) => x.id === opp);
      if (!target) return json(res, 404, { error: "Þessi notandi er ekki á stigatöflunni í hópnum þínum." });
      const mine = await store.stateRec(u.id);
      /* Only what BOTH players have on: each one's ceiling AND choice. */
      const polOf = async (id, st) => createPolicy(await ceilingFor(id), st ? chosenPolicy(st) : null);
      let skills = duelSkills(topic, await polOf(u.id, mine && mine.state), await polOf(opp, target.state));
      if (!skills.length) return json(res, 400, { error: "Þetta efni er ekki í námsefni ykkar beggja." });
      /* Námsleiðin (#283): nobody is challenged before duels have been
         explained to them — no duel is made, so nothing is forfeited — and a
         duel draws only on the question types BOTH have met, read here from
         each one's stored progress (core/duel.js `duelTypes`). A pupil with
         no guide record has met them all. */
      const meG = await guideView(u.id, mine && mine.state), themG = await guideView(opp, target.state);
      if (!featureOpen(meG, "einvigi")) return json(res, 409, { error: GUIDE_TEXTS.practiceDuel.notYetMe, reason: "guide" });
      if (!featureOpen(themG, "einvigi")) return json(res, 409, { error: GUIDE_TEXTS.practiceDuel.notYet, reason: "guide" });
      const both = duelTypes(skills, metTypes(meG), metTypes(themG));
      if (both.common < DUEL.minCommon || (both.types && !both.types.length))
        return json(res, 409, { error: GUIDE_TEXTS.practiceDuel.few, reason: "common" });
      skills = both.skills;
      const now = Date.now();
      let problem = /** @type {string|null} */ (null);   // set in the update (see `clash` above)
      let made = /** @type {Record<string, any>|null} */ (null);
      await store.updateDuels((cur) => {
        const list = pruneDuels(cur, now);
        if (openCount(list, u.id, now) >= DUEL.maxOpen) {
          problem = `Þú ert með ${DUEL.maxOpen} opin einvígi. Kláraðu eitthvert þeirra fyrst.`; return null;
        }
        if (openCount(list, opp, now) >= DUEL.maxOpen) {
          problem = "Þessi notandi er með of mörg opin einvígi í augnablikinu."; return null;
        }
        made = {
          id: crypto.randomBytes(9).toString("base64url"), a: u.id, b: opp, topic, n, skills,
          ...(both.types ? { types: both.types } : {}),
          /* `seed` makes the plan both share; `keys` each player's own
             questions. None of the three leaves the server before its player
             presses play. */
          seed: newSeed(), keys: { a: newSeed(), b: newSeed() },
          level: duelLevel(mine ? mine.state : null, target.state, topic),
          /* Each player's own level, for the handicap (core/duel.js). */
          lv: { a: topicLevel(mine ? mine.state : null, topic), b: topicLevel(target.state, topic) },
          data: dataPrint,
          created: now, deadline: now + DUEL.hours * 3600000,
          res: { a: null, b: null },
        };
        return [...list, made];
      });
      if (problem) return json(res, 409, { error: problem });
      return json(res, 200, { ok: true, duel: viewFor(made, u.id, await duelNames(u), now) });
    });

    /* A pupil presses play: the seeds of THEIR questions, and no sooner. The
       moment is written down (`started`), once; pressing play again — after a
       reload, on another device — gives the same seeds and the same questions. */
    on("POST", /^\/duels\/([A-Za-z0-9_-]{6,40})\/start$/, async (req, res, { params }) => {
      const u = await needUser(req, res);
      if (!u) return;
      const id = params[0];
      const now = Date.now();
      /* Set in the update (see `clash` above). */
      let problem = /** @type {[number, string]|null} */ (null);
      let duel = /** @type {Record<string, any>|null} */ (null);
      let side = /** @type {string|null|undefined} */ (null);
      await store.updateDuels((cur) => {
        const list = pruneDuels(cur, now);
        const d = list.find((x) => x.id === id);
        side = d && sideOf(d, u.id);
        if (!side) { problem = [404, "Einvígið er ekki til."]; return null; }
        if (duelStatus(d, now) !== "open") { problem = [409, "Einvígið er búið."]; return null; }
        if (d.res[side]) { problem = [409, "Þú hefur þegar skilað í þessu einvígi."]; return null; }
        duel = d;
        if (d.keys && d.started && d.started[side]) return null;      // nothing new to write
        /* A duel made before duels had keys has none of its own yet. */
        d.keys ||= { a: newSeed(), b: newSeed() };
        (d.started ||= {})[side] ||= now;
        return list;
      });
      if (problem) return json(res, problem[0], { error: problem[1] });
      const started = setInUpdate(duel), mySide = setInUpdate(side);
      const q = questionsFor(started, mySide);
      return json(res, 200, {
        ok: true, duel: viewFor(started, u.id, await duelNames(u), now),
        seed: started.seed, key: started.keys[mySide],
        /* What the server will grade. A browser that built something else
           (an old tab after an update) can say so before the first question. */
        sig: q.sig,
      });
    });

    /* The answers. `{ answers: [response | null, …], sig }` — one response per
       question, in order, in the shapes core/answer.js lists; `sig` is the
       signature of the questions the browser asked. The score is worked out
       here and nowhere else. The answers are graded and dropped, never stored. */
    on("POST", /^\/duels\/([A-Za-z0-9_-]{6,40})\/result$/, async (req, res, { params }) => {
      const u = await needUser(req, res);
      if (!u) return;
      const id = params[0];
      /* Twenty answers of at most ANSWER_LIMITS.bytes each, and the wrapping. */
      const body = await readBody(req, 20 * ANSWER_LIMITS.bytes + 4096);
      const answers = body?.answers;
      const sig = typeof body?.sig === "string" ? body.sig.slice(0, 40) : null;
      if (!Array.isArray(answers) || !sig) {
        /* A browser still running a program from before the server graded duels sends a score. */
        return json(res, 400, { error: "Ógild niðurstaða. Endurhladdu síðuna (F5) og spilaðu einvígið aftur." });
      }
      const now = Date.now();
      /** @param {Record<string, any>[]} list
          @returns {{ problem: [number, string], d?: undefined, side?: undefined }
            |{ problem?: undefined, d: Record<string, any>, side: "a"|"b" }} */
      const open = (list) => {
        const d = list.find((x) => x.id === id);
        const side = d && sideOf(d, u.id);
        if (!side) return { problem: [404, "Einvígið er ekki til."] };
        if (duelStatus(d, now) !== "open") return { problem: [409, "Einvígið er búið."] };
        if (d.res[side]) return { problem: [409, "Þú hefur þegar skilað í þessu einvígi."] };
        /* Nobody can have answered questions they were never given. */
        if (!d.keys || !d.started || !d.started[side]) return { problem: [409, "Einvígið er ekki hafið."] };
        if (answers.length > d.n) return { problem: [400, "Ógild niðurstaða."] };
        return { d, side };
      };
      const first = open(pruneDuels(await store.duels(), now));
      if (first.problem) return json(res, first.problem[0], { error: first.problem[1] });
      const q = questionsFor(first.d, first.side);
      if (sig !== q.sig) {
        /* The browser asked other questions than these (other data, an old
           tab). Grading its answers against ours would be noise, so nothing is
           stored and the duel can be played again. */
        return json(res, 409, { error: "Spurningarnar stemma ekki við þjóninn. Endurhladdu síðuna (F5) og spilaðu einvígið aftur." });
      }
      const { c, n } = gradeDuel(q.tasks, answers, judge);
      let problem = /** @type {[number, string]|null} */ (null);   // set in the update (see `clash` above)
      let view = /** @type {Record<string, any>|null} */ (null);
      await store.updateDuels((cur) => {
        const list = pruneDuels(cur, now);
        /* Asked again inside the write: the other tab may have got here first. */
        const again = open(list);
        if (again.problem) { problem = again.problem; return null; }
        again.d.res[again.side] = { c, n, at: now };
        view = again.d;
        return list;
      });
      if (problem) return json(res, problem[0], { error: problem[1] });
      duelBuilt.delete(`${id}/${first.side}`);
      return json(res, 200, { ok: true, duel: viewFor(view, u.id, await duelNames(u), now) });
    });
  }

  return { routes };
}
