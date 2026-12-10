/* The drill controller: the two short runs of questions on
   one thing that went wrong.

   * The rescue drill (core/wordhealth.js): a few questions on one word
     in trouble, offered after a question outside a session, or started from
     the collection or the skill map. It has no summary; its result is shown
     on its own strip (ui/drill.js).
   * "Þrjár í röð" (core/streak.js): after a diagnosed miss in a
     session, the rule and three questions on its error pattern — inside the
     session, outside its count.

   Like every controller its fields and methods are mixed into `app` (app.js),
   so `this` is the app. `next` and `finish` in app.js call `drillNext`,
   `streakNext`, `streakAnswered` and `drillAnswered` at their turn. */

import { featureOn, eventOK } from "../ui/feature-gate.js";
import { notePractice } from "../core/guide-record.js";
import { todayKey, effectivePolicy, grantXp } from "../core/state.js";
import { drillTask, makeView, applyEffects, streakTasks, wordStreakTasks } from "../tasks/index.js";
import { queuePattern } from "../core/review.js";
import { STREAK_N, streakPattern, startStreak, startWordStreak, stepStreak, streakEntry, streakLine } from "../core/streak.js";
import { statusOf, weakWords, drillable, startDrill, drillStep, settleDrill } from "../core/wordhealth.js";
import { renderTask } from "../ui/render.js";
import { renderDrillBar } from "../ui/drill.js";
import { renderRunBar, usable, showStreakOffer, renderStreakIntro } from "../ui/session.js";
import { showStreakEnd } from "../ui/verdict.js";
import { rng } from "./rng.js";
import { wordRecord } from "../core/wordknowledge.js";
import { streaksOffered, noteRescueWords } from "../core/run.js";

export function drillControl() {
  return {
    /* ---- the rescue drill (core/wordhealth.js) ----
       `drill` is the drill in progress, `drillOffer` a word offered for one,
       `drillDone` the result of the last one, shown until it is closed. None of
       it is saved: a drill abandoned by closing the tab is simply not counted. */
    drill: null,
    drillOffer: null,
    drillDone: null,
    drillOffered: new Set(),
    /* #150: words offered after Endalaus lota (`offerRescue`). Kept apart
       from `drillOffered`, so they do not use up the three offers a visit
       makes on its own (`considerOffer`); and the words of that offer not
       yet drilled, put back when a drill on one of them ends. */
    rescueOffered: new Set(),
    rescueLeft: [],

    /* ---- "Þrjár í röð" (core/streak.js) ----
       `streakOffer` is the offer under the verdict just shown, with its three
       questions already built (it is only made when all three can be);
       `streak` the three in progress. Neither is saved: what is answered is in
       the state like any answer, and the pattern goes into the review queue
       when the three end. */
    streak: null,
    streakOffer: null,

    /** Begin a rescue drill on one word, from the offer or from the collection. */
    startDrill(key) {
      if (this.duelRun || this.liveRun) return;
      /* Námsleiðin: whatever the way in — the offer, Orðasafn, the
         Færnikort, a summary — no rescue drill before it is explained. */
      if (!featureOn(this, "bjorgun")) return;
      const [lemma, cls] = String(key).split("|");
      const entry = this.lex.lookup(lemma, cls);
      if (!entry) return;
      /* #150: a word picked from the offer after Endalaus lota — the others
         wait for this drill to end (`restoreRescue`). */
      const o = this.drillOffer;
      if (o && o.words && o.words.some((w) => w.key === key))
        this.rescueLeft = o.words.filter((w) => w.key !== key);
      this.drill = { ...startDrill(key, wordRecord(this.S, key)), entry, turn: 0 };
      this.policy = null;
      this.drillOffer = null;
      this.drillDone = null;
      if (this.openView) this.openView("practice");
      this.next();
    },

    /** Leave a drill half-way. Nothing is lost and nothing is awarded. */
    stopDrill() {
      this.drill = null;
      this.restoreRescue();
      renderDrillBar(this);
      this.next();
    },

    /** After a question: offer a drill on a word in trouble, sparingly. */
    considerOffer() {
      if (this.duelRun || this.liveRun || this.run) return;
      if (this.drill || this.drillOffer || this.drillOffered.size >= 3) return;
      const fresh = (k) => !this.drillOffered.has(k) && !this.rescueOffered.has(k);
      /* The word just answered, if it is in trouble … */
      const cur = this.cur && this.cur.word;
      let pick = null;
      if (cur && fresh(cur) && statusOf(wordRecord(this.S, cur)).status === "weak") {
        const [lemma, cls] = cur.split("|");
        if (drillable(this.lex, this.lex.lookup(lemma, cls))) pick = { key: cur, lemma };
      }
      /* … otherwise, every fifteen questions, the worst word there is. */
      this.sinceOffer = (this.sinceOffer || 0) + 1;
      if (!pick && this.sinceOffer >= 15) {
        this.sinceOffer = 0;
        const w = weakWords(this.S, this.lex).find((x) => x.drillable && fresh(x.key));
        if (w) pick = { key: w.key, lemma: w.lemma };
      }
      if (!pick) return;
      this.drillOffered.add(pick.key);
      this.drillOffer = pick;
    },

    /**
     * `next` (app.js), the drill's turn: its next question.
     * @returns {boolean} drawn — nothing else is to be
     */
    drillNext() {
      if (this.drill) {
        const b = drillTask(this.lex, makeView({
          S: this.S, sess: this.sess, policy: (this.policy ||= effectivePolicy(this.S)), inRun: !!this.run,
        }), rng, this.drill.entry, this.drill.turn++);
        if (b) {
          applyEffects(this, b.effects);
          this.cur = b.task;
          renderDrillBar(this);
          renderRunBar(this);
          renderTask(this);
          this.clock.mark();
          return true;
        }
        /* Nothing can be asked about this word with what is switched on. The
           drill ends without counting for or against anybody. */
        this.drill = null;
      }
      return false;
    },

    /**
     * `finish` (app.js), the drill's turn: one question further, and settled
     * when it is over. A question with no right answer (`correct: null`) does
     * not count.
     * @returns the settled drill (core/wordhealth.js `settleDrill`) when this
     *   answer ended one, for the badges; otherwise null
     */
    drillAnswered(correct) {
      let drill = null;
      if (this.drill && this.cur && this.cur.drill &&
          (correct === true || correct === false)) {
        drillStep(this.drill, correct);
        if (this.drill.done) {
          drill = settleDrill(this.S, this.drill, wordRecord(this.S, this.drill.key), todayKey());
          grantXp(this.S, drill.xp);
          /* A day with a drill in it is a day with practice (Námsleiðin's 14-day rule). */
          notePractice(this.S, todayKey());
          this.drillDone = { ...drill, lemma: this.drill.entry.o };
          this.drill = null;
          /* Under the result, until it is closed (ui/drill.js). */
          this.restoreRescue();
        }
      }
      return drill;
    },

    /* ---- "Þrjár í röð" (core/streak.js) ---------------- */

    /**
     * After a diagnosed wrong answer in a session: offer three questions on its
     * pattern, under the verdict. Made only when all three can be built now —
     * under the session's own topic if it can, else under the whole policy —
     * so the offer never turns into two questions, or none.
     */
    offerStreak(findings) {
      const r = this.run, from = this.cur;
      if (!streaksOffered(r) || !from || this.streak || this.drill || this.duelRun || this.liveRun) return;
      const p = streakPattern(findings, false,
        { done: r.streaked, canPractise: (id) => usable(this, [id]) });
      if (!p) return;
      const three = (policy) => streakTasks(this.lex,
        makeView({ S: this.S, sess: this.sess, policy }), rng, p, from, STREAK_N);
      const tasks = three(this.reviewPolicy()) || three(effectivePolicy(this.S));
      if (!tasks) return;
      /* Námsleiðin: offered with its explanation, or not yet. */
      if (!eventOK(this, "threeinrow.offered")) return;
      this.streakOffer = { p, tasks, t: from.typeId || from.type, sk: from.skill || null };
      showStreakOffer(this);
    },

    /**
     * #17: the first time a word is hard (core/wordknowledge.js `noteHard`,
     * reported by `settle` as `hard`), three questions on that word, offered
     * under the verdict like the pattern's — the same offer, the same line,
     * nothing that says "hard". Made only when all three can be built; a
     * word is offered once per session.
     * @returns {boolean} offered
     */
    offerWordStreak(word) {
      const r = this.run;
      if (!streaksOffered(r) || !word || this.streak || this.drill || this.duelRun || this.liveRun) return false;
      if (r.streaked.includes(`w:${word}`)) return false;
      const [lemma, cls] = String(word).split("|");
      const entry = this.lex.lookup(lemma, cls);
      if (!entry) return false;
      const three = (policy) => wordStreakTasks(this.lex,
        makeView({ S: this.S, sess: this.sess, policy, inRun: true }), rng, entry, STREAK_N);
      const tasks = three(this.reviewPolicy()) || three(effectivePolicy(this.S));
      if (!tasks) return false;
      /* Námsleiðin: offered with its explanation, or not yet. */
      if (!eventOK(this, "hardword.first")) return false;
      this.streakOffer = { p: null, w: word, nm: entry.o, tasks };
      showStreakOffer(this);
      return true;
    },

    /** The offer taken: the rule first (`next` draws it), then the three.
        On a word (#17) there is no rule: straight to the first question. */
    startStreak() {
      const o = this.streakOffer;
      if (!o || !this.run || this.streak) return;
      this.streakOffer = null;
      if (o.w) {
        this.run.streaked.push(`w:${o.w}`);
        this.streak = { ...startWordStreak(o.w, o.nm), queue: o.tasks };
      } else {
        this.run.streaked.push(o.p);
        this.streak = { ...startStreak(o.p, { t: o.t, sk: o.sk }), queue: o.tasks };
      }
      this.next();
    },

    /** From the rule to the first question. */
    beginStreak() {
      if (!this.streak) return;
      this.streak.intro = false;
      this.next();
    },

    /**
     * The three are over — done, stopped with the ×, or skipped at the rule.
     * Whatever was answered sends the pattern to the review queue for
     * tomorrow, and is noted for the session's summary. Safe to call twice.
     */
    endStreak() {
      const st = this.streak;
      if (!st) return;
      if (!st.queued) {
        st.queued = true;
        const e = streakEntry(st);
        if (e) {
          queuePattern(this.S, e, todayKey());
          if (this.run) this.run.streaks.push({ p: st.p, c: st.c, n: st.i });
          this.save();
        } else if (st.w && st.i > 0 && this.run) {
          /* On a word (#17): nothing to queue — the miss already is. */
          this.run.streaks.push({ p: null, w: st.nm, c: st.c, n: st.i });
        }
      }
      if (st.done) return;          // the last verdict is still on the screen
      this.streak = null;
    },

    /** The × on the line of the three: back to the session, nothing lost. */
    stopStreak() {
      if (!this.streak) return;
      this.streak.done = false;
      this.endStreak();
      this.streak = null;
      this.next();
    },

    /**
     * `next` (app.js), the turn of "Þrjár í röð": the rule, or the next of
     * the three. An offer under the last verdict lapses here either way.
     * @returns {boolean} drawn — nothing else is to be
     */
    streakNext() {
      /* An offer under the last verdict lapses when the child goes on. */
      this.streakOffer = null;
      /* "Þrjár í röð" — the rule, then three questions on one error
         pattern, inside the session but outside its count (core/streak.js). */
      if (this.streak && this.run) {
        const st = this.streak;
        if (st.intro) {
          this.cur = null;
          renderDrillBar(this);
          renderRunBar(this);
          renderStreakIntro(this);
          return true;
        }
        const b = !st.done && st.queue.shift();
        if (b) {
          applyEffects(this, b.effects);
          this.cur = b.task;
          renderDrillBar(this);
          renderTask(this);
          renderRunBar(this);
          this.clock.mark();
          return true;
        }
        st.done = false;
        this.endStreak();
        this.streak = null;
      } else this.streak = null;
      return false;
    },

    /**
     * `finish` (app.js), the turn of "Þrjár í röð": one of the three answered
     * — or a diagnosed miss in the session (`runQuestion`: it was counted
     * there just now), which may offer them.
     */
    streakAnswered(correct, findings, runQuestion, hard = []) {
      const r = this.run;
      const st = this.streak;
      /* #150: Endalaus lota offers no "Þrjár í röð". The pattern's name is
         under the verdict already (ui/verdict.js `showFindings`); a word hard
         for the first time is kept for the rescue offer after quit. */
      if (r && r.endless) { noteRescueWords(r, hard); return; }
      if (st && this.cur && this.cur.streak && !this.cur.closed &&
          (correct === true || correct === false)) {
        this.cur.closed = true;
        stepStreak(st, correct);
        renderRunBar(this);
        if (st.done) {
          this.endStreak();
          showStreakEnd(streakLine(st), r && r.i >= r.n);
        }
      } else if (runQuestion && correct === false) {
        /* A word hard for the first time (#17) comes before the pattern:
           it is rarer, and it is the word itself that is the trouble. */
        const first = (hard || []).find((h) => h.action === "streak");
        if (!(first && this.offerWordStreak(first.word))) this.offerStreak(findings);
      } else if (!r && !st && correct === false) this.offerHardDrill(hard);
    },

    /**
     * #17 outside a session, where there is no "Þrjár í röð": a word hard
     * for the first time is offered as the rescue drill on it (the same
     * offer `considerOffer` makes), if nothing is offered already.
     */
    offerHardDrill(hard) {
      if (this.duelRun || this.liveRun || this.drill || this.drillOffer) return;
      const first = (hard || []).find((h) => h.action === "streak");
      if (!first || this.drillOffered.has(first.word) || this.rescueOffered.has(first.word)) return;
      const [lemma, cls] = String(first.word).split("|");
      if (!drillable(this.lex, this.lex.lookup(lemma, cls))) return;
      this.drillOffered.add(first.word);
      this.drillOffer = { key: first.word, lemma };
    },

    /**
     * #150: Endalaus lota is over (control/session.js `endRun`). The words
     * that were hard in it (`run.rescue`, core/run.js `noteRescueWords`)
     * would each have had "Þrjár í röð" once; instead they get the rescue
     * drill offer, all in one strip at the picker (ui/drill.js), each word
     * once — never as a window, so never over a badge's.
     * @param {string[]} [words]
     */
    offerRescue(words) {
      if (this.duelRun || this.liveRun || this.drill) return;
      const list = [];
      for (const key of words || []) {
        if (this.drillOffered.has(key) || this.rescueOffered.has(key)) continue;
        const [lemma, cls] = String(key).split("|");
        if (!drillable(this.lex, this.lex.lookup(lemma, cls))) continue;
        this.rescueOffered.add(key);
        list.push({ key, lemma });
      }
      if (!list.length) return;
      this.drillOffer = { ...list[0], words: list };
    },

    /** #150: a drill on a word of that offer has ended (done or stopped):
        the words not yet drilled are offered again. Only "Ekki núna"
        drops them. */
    restoreRescue() {
      const left = this.rescueLeft || [];
      this.rescueLeft = [];
      if (!left.length || this.drill || this.drillOffer) return;
      this.drillOffer = { ...left[0], words: left };
    },
  };
}
