/* The session controller: practice in sessions —
   starting one, drawing its questions, counting its answers and ending it with
   its summary — and the ways in: the picker, "Lota dagsins", an
   assignment, "Æfa þetta" on a Lesefni page, a node of
   the skill map and the placement round of the first run.

   What a session IS is pure and lives in core/run.js; this file is the part
   that touches the screen and the other controllers. Its fields and methods
   are mixed into `app` (app.js), so `this` is the app and everything else in
   the program goes on calling `app.startRun(…)`, `app.run` and so on as
   before. */

import { todayKey, effectivePolicy, fullPolicy, newSession, serverGradingNow } from "../core/state.js";
import { applyEffects, planOpening, scheduleReask, nextQuestion, typeById, enabled, TASKS } from "../tasks/index.js";
import { planToday, planPath } from "../core/today.js";
import { noteIntroSession, openedLine, pathState, feature, PATH_SIZE } from "../core/intro.js";
import { visitLevels } from "../core/difficulty.js";
import { fillLearning, wordsInLearning, learningLevel, nextToLearn, owesCard, LEARNING_SIZE } from "../core/wordknowledge.js";
import { cardDone, cardOf, saveCard, addToCard } from "../core/wordcard.js";
import { buildCard, revisitCard } from "../tasks/wordcard.js";
import { settle } from "../core/answer.js";
import { serverQuestion, noReader } from "./serverask.js";
import { openWordCard, openRevisit } from "../ui/wordcard.js";
import { SKILL_IDS } from "../core/skills.js";
import { scopeOf } from "../core/assignment.js";
import { lessonById, lessonPractice, practiceSkills, PRACTICE_SIZE } from "../core/lessons.js";
import { nodeSession } from "../core/skillmap.js";
import { nodeById } from "../core/curriculum.js";
import { badgeWindows } from "../core/rarity.js";
import * as RUN from "../core/run.js";
import { $, queueBadges, toast } from "../ui/dom.js";
import { renderTask } from "../ui/render.js";
import { renderDrillBar } from "../ui/drill.js";
import { armNext } from "../ui/verdict.js";
import { renderPicker, renderRunBar, renderSummary, confirmQuit, usable,
  MINE, MIXED, ASSIGNED } from "../ui/session.js";
import { rng } from "./rng.js";

export function sessionControl() {
  return {
    /* ---- practice sessions (ui/session.js) ----
       `run` is the session in progress: its topic (a skill, "blandad" or
       "villur"), its size, how far it has got, and what the error diagnosis
       found on the way. `runDone` is the summary of the one just finished,
       shown until the child picks something else. Neither is saved; a finished
       session is written into `S.runs`. */
    run: null,
    runDone: null,
    runNotice: null,

    /* ---- assignments (core/assignment.js) ----
       `assignments` is the server's last answer to GET /assignments: the open
       homework of this pupil's group, each with the pupil's own result. Only on
       a server — a pupil with no server has no teacher. `assignmentPending` is
       a result that could not be sent, retried on the next load. */
    assignments: [],
    assignmentPending: null,

    /** Fetch the open assignments; redraw the picker if it is on the screen. */
    async loadAssignments() {
      if (!this.server) return;
      if (this.assignmentPending) await this.sendAssignment(this.assignmentPending);
      let list;
      try { list = (await this.server.assignments()).assignments || []; }
      catch { return; }
      const changed = JSON.stringify(list) !== JSON.stringify(this.assignments);
      this.assignments = list;
      /* The picker is on the board when nothing else is; drawn again only if
         something changed, so a look every five minutes moves nothing. */
      if (changed && !this.run && !this.drill && !this.duelRun && !this.liveRun && !this.runDone && !this.cur) renderPicker(this);
    },

    /** One tap on an assignment: a session of its size, narrowed to its material. */
    startAssignment(id) {
      const a = (this.assignments || []).find((x) => x.id === id);
      const scope = a && scopeOf(a.target);
      if (!scope) return;
      /* No opening reviews: the teacher's questions are all about the material. */
      this.startRun(ASSIGNED.id, a.n, scope.focus, { review: false, assignment: { id: a.id, target: a.target, scope } });
    },

    /** Send a finished (or abandoned) assignment's numbers; kept and retried if
        the network fails. A refusal (deadline passed) is not retried.
        @returns "ok", "retry" or "refused" — the summary says which. */
    async sendAssignment(p) {
      try {
        const r = await this.server.assignmentResult(p.id, { i: p.i, j: p.j, c: p.c });
        this.assignmentPending = null;
        const k = (this.assignments || []).findIndex((x) => x.id === p.id);
        if (k >= 0 && r && r.assignment) this.assignments[k] = r.assignment;
        return "ok";
      } catch (err) {
        const refused = !!(err && err.status && err.status < 500);
        this.assignmentPending = refused ? null : p;
        return refused ? "refused" : "retry";
      }
    },

    /**
     * Today's session, planned (core/today.js): the due reviews, the active
     * error patterns, then new material, about 3 / 4 / 3 of ten — under the
     * whole curriculum policy, with the registry saying which question types
     * may be asked.
     */
    todayPlan(n = 10) {
      const P = effectivePolicy(this.S);
      return planToday(this.S, P, todayKey(), {
        n, canType: (id) => { const t = typeById(id); return !!t && enabled(P, t); },
      });
    },

    /** Námsleiðin (core/intro.js): where the pupil stands on it today. */
    pathNow() { return pathState(this.S, fullPolicy(this.S), todayKey()); },

    /** Is a feature open (core/intro.js FEATURES)? Everything is, off the path. */
    featureOpen(id) { return !this.S || feature(this.S, fullPolicy(this.S), id); },

    /**
     * "Lota N af 20": Námsleiðin's own session — its step's new types first,
     * the rest from what is open (core/today.js `planPath`); after a long
     * break, a review of what is open with nothing new. A new room is
     * introduced first, with a card (ui/tour.js `beforePath`).
     */
    startPath() {
      const st = this.pathNow();
      if (!st.onPath || this.run) return;
      const go = () => {
        const path = { step: st.next, away: st.away, types: st.nextTypes.slice() };
        const P = RUN.runPolicy(this.S, /** @type {any} */ ({ path }));
        const plan = planPath(this.S, P, todayKey(), st.nextTypes, {
          n: PATH_SIZE, canType: (id) => { const t = typeById(id); return !!t && enabled(P, t); },
        });
        this.startRun(RUN.TOPIC.PATH, PATH_SIZE, null, { path, plan });
      };
      if (this.tour && this.tour.beforePath && this.tour.beforePath(st, go)) return;
      go();
    },

    /**
     * Keep six words in learning (#12, core/wordknowledge.js `fillLearning`),
     * chosen at Námsorð's saved þyngd (`learningLevel`). Called when the app loads
     * and when a session starts; does nothing while the six are full. A word
     * enters only when its Orðakort is done (#15): the filling stops at the
     * first word without one, and `withCard` shows that card.
     */
    fillLearning() {
      if (!this.S || !this.lex) return;
      /* Námsleiðin: the words wait for Kynning 3 (core/intro.js FEATURES.words). */
      if (!this.featureOpen("words")) return;
      fillLearning(this.S, this.lex, { level: learningLevel(this.S), today: todayKey(),
        ready: (word) => cardDone(this.S, word) });
    },

    /* ---- the Orðakort (#15, tasks/wordcard.js, ui/wordcard.js) ----
       `cardOpen` is true while a card is on the screen. */
    cardOpen: false,

    /** The word whose card is due: first a word that came back to the six
        because it was hard (#17, core/wordknowledge.js `comeBack`) and has
        not done its card again — if a card can be made for it — then the
        next word to enter the six, when there is room for it and its card
        is not done. A `wordKey` or null. */
    cardDue() {
      if (!this.S || !this.lex || !this.featureOpen("words")) return null;
      const done = (w) => { const c = cardOf(this.S, w); return c ? c.n : 0; };
      const back = wordsInLearning(this.S).find((w) => owesCard(this.S, w, done(w))
        && !!buildCard(this.lex, w));
      if (back) return back;
      if (wordsInLearning(this.S).length >= LEARNING_SIZE) return null;
      const word = nextToLearn(this.S, this.lex, learningLevel(this.S));
      return word && !cardDone(this.S, word) ? word : null;
    },

    /**
     * The card of the word that is due, and then `then`; straight to `then`
     * when no card is due. ONE card at a time: a pupil does one before a
     * session they chose, so a new pupil's six words arrive over six sessions
     * (and sooner from "Orðin mín", which offers the next card). The card
     * cannot be left (ui/wordcard.js); when it is finished it is saved, the
     * word enters the six, and `then` runs.
     */
    withCard(then, { session = false } = {}) {
      if (this.cardOpen) return;
      this.fillLearning();
      const word = this.cardDue();
      /* #37, #38: with server grading on for this pupil (the administrator's
         switch, and a grader that is up), steps 3–5 are free text read by
         the server: the explanation, my sentence, three related words. The
         card asks the policy's switch, not the types' own: the card is not
         optional, and step 5 is never skipped. With the grader down, or
         lost this visit, the card is the structured one (#126). */
      const free = !!word && serverGradingNow(this.S);
      const card = word ? buildCard(this.lex, word, { free }) : null;
      if (!card) { then(); return; }
      /* #153: before a session the pupil chose (`session`), the first card
         has a pointer first (ui/tour.js `beforeCard`); when it is put away,
         this runs again and opens the card. */
      if (session && this.tour && this.tour.beforeCard && this.tour.beforeCard(() => this.withCard(then))) return;
      this.cardOpen = true;
      openWordCard(card, (done) => {
        this.cardOpen = false;
        saveCard(this.S, word, done, todayKey());
        this.fillLearning();
        this.save(true);          // a finished card is written at once
        then();
      }, {
        /* The free-text step: the same waiting, and the same one settle, as
           a server-graded question in a session (control/serverask.js). It
           is settled into a session of its own: the card comes before the
           session the pupil chose. */
        ask: (task) => serverQuestion(task, { read: this.serverRead || noReader, pupil: this }),
        settle: (task, j) => settle(this.S, newSession(this.S), task, j),
      });
    },

    /**
     * The pupil's own card, back after a review of a learned word (#18): the
     * review was marked `revisit` when it was built (tasks/review.js, one in
     * REVISIT_RATE). Called first thing in `next` (app.js): once the question
     * has been answered, the card opens instead of the next question, and
     * when the pupil goes on what they added is kept and `next` runs again.
     * True when the card was opened.
     */
    revisitNext() {
      const t = this.cur;
      if (!t || !t.revisit || !t.closed || t.revisited || this.cardOpen || !this.lex) return false;
      t.revisited = true;
      const word = t.revisit;
      const view = revisitCard(this.lex, word, cardOf(this.S, word));
      if (!view) return false;
      this.cardOpen = true;
      openRevisit(view, (add) => {
        this.cardOpen = false;
        if (add && addToCard(this.S, word, add, todayKey())) this.save(true);
        this.next();
      });
      return true;
    },

    /** A session the pupil chose — the picker, Lota dagsins, "again" on the
        summary: the Orðakort that is due comes first (#15). Assignments,
        lesson practice, the placement round, duels and live rounds start
        with `startRun` and have no card. Same arguments as `startRun`. */
    startChosen(topic, n, focus = null, opts = {}) {
      this.withCard(() => this.startRun(topic, n, focus, opts), { session: true });
    },

    /**
     * Begin a session. `focus`: pattern ids, for a session aimed at them.
     * `opts.review: false` starts it without the reviews a session otherwise
     * opens with (core/review.js) — for a caller whose few questions are all
     * spoken for. `opts.types` (with `opts.skills`, `opts.attrs`) narrows the
     * session to exactly those question types, and `opts.label` names it in
     * the bar — "Æfa þetta" on a Lesefni page (`practiceLesson`).
     * `opts.review` may also be a list of review keys: the session opens with
     * exactly those (a node of the skill map opens with its own).
     * `opts.endless`: Endalaus lota (#147) — only once it is open to the
     * pupil (core/run.js `endlessOpen`); before that, a session of `n`.
     * The record itself is core/run.js `newRun`.
     */
    startRun(topic, n, focus = null, opts = {}) {
      if (this.duelRun || this.liveRun) { this.openView("practice"); return; }
      if (opts.endless && !RUN.endlessOpen(this.S)) { const { endless, ...rest } = opts; opts = rest; }
      this.drill = null; this.drillOffer = null; this.drillDone = null;
      /* #150: words left from the offer after Endalaus lota were offered
         once; a new session sets them aside (control/drill.js). */
      this.rescueLeft = [];
      this.runDone = null;
      /* A tab left open overnight: today is a new visit, and each skill starts
         half a step below where it was left (core/difficulty.js). */
      if (this.sess && this.sess.visitDay !== todayKey())
        Object.assign(this.sess, visitLevels(this.S, todayKey()));
      this.streak = null; this.streakOffer = null;
      this.fillLearning();
      /* Today's session is planned slot by slot: its reviews are the
         opening, and `plan` is what each question after them is about. */
      const today = topic === RUN.TOPIC.TODAY ? this.todayPlan(n) : opts.plan || null;
      this.run = RUN.newRun(this.S, topic, n, focus, opts, today,
        (run) => planOpening(this.S, todayKey(), RUN.blockSize(run), RUN.reviewPolicy(this.S, run), run.focus),
        Date.now());
      RUN.notePick(this.S, topic, this.run.n, opts);
      /* #152: where the rings stand, if the steps after this session are owed. */
      this.tour.runStarted(this.run);
      this.save();
      this.openView("practice");
      this.next();
    },

    /** The curriculum policy, narrowed to what this session is about
        (core/run.js `runPolicy`). */
    runPolicy() { return RUN.runPolicy(this.S, this.run); },

    /** The policy a review is asked under (core/run.js `reviewPolicy`). */
    reviewPolicy() { return RUN.reviewPolicy(this.S, this.run); },

    /** The question ends after its second try, not in `finish`. */
    armNext() {
      const rearm = armNext(this);
      const r = this.run, b = $("check");
      if (r && r.i >= r.n && b) b.textContent = "Sjá samantekt →";
      /* #151: a second try ends here, not in `finish` (ui/tour.js). */
      this.tour.questionEnded();
      return rearm;
    },

    /**
     * A wrong cloze: its noun comes back three to five questions on, not at
     * once. Called by the cloze's renderer, which says under
     * the verdict which of the two it will be. True if the session is long
     * enough; otherwise the review queue has it for tomorrow.
     */
    planReask(task) {
      if (!this.run || this.drill || this.duelRun || this.liveRun || !task || !task.inRun) return false;
      return scheduleReask(this.run, task, rng);
    },

    /**
     * The next question of a session: tasks/session.js `nextQuestion`
     * decides (issue #124); this draws it. The placement round of the first
     * run asks what its staircase says (ui/tour.js).
     */
    pickTask() {
      if (this.run.placement) return this.tour.pick();
      const out = nextQuestion({ lex: this.lex, S: this.S, sess: this.sess, run: this.run, rng,
        cal: this.viewCal() });
      this.run = out.run;
      this.policy = out.policy;
      applyEffects(this, out.effects);
      return out.task;
    },

    /**
     * The last part of `next` (app.js), when no live round, duel, drill or
     * "Þrjár í röð" has taken the board: the session's next question, or —
     * with none running — the summary of the last one, or the picker.
     */
    runNext() {
      renderDrillBar(this);
      renderRunBar(this);
      /* Practice comes in sessions. With none running, the board shows
         the summary of the last one, or the picker. */
      if (this.run) {
        if (this.run.i >= this.run.n) { this.endRun(); return; }
        const t = this.pickTask();
        if (!t) { this.endRun(false, true); return; }
        t.inRun = true;
        this.cur = t;
        renderTask(this);
        renderRunBar(this);
        this.clock.mark();
        return;
      }
      this.policy = null;
      this.cur = null;
      if (this.runDone) renderSummary(this);
      else renderPicker(this);
    },

    /**
     * Part of `finish` (app.js): a question of the session has ended. It is
     * counted once (core/run.js `countAnswer`), the bar moves, and the last
     * one turns Áfram into the way to the summary.
     * @returns {boolean} was it a question of the session, counted now
     */
    runAnswered(correct, findings, chances) {
      const r = this.run;
      if (!RUN.countAnswer(r, this.cur, correct, chances, findings)) return false;
      /* One step of the placement staircase (ui/tour.js). */
      if (r.placement) this.tour.answered(correct ?? null);
      renderRunBar(this);
      if (r.i >= r.n) {
        const b = $("check");
        if (b) queueMicrotask(() => { if (b.textContent.startsWith("Áfram")) b.textContent = "Sjá samantekt →"; });
      }
      return true;
    },

    /** A session is over: write it down and show the summary. */
    endRun(early = false, empty = false) {
      const r = this.run;
      /* #151: the first run went on in this session and ends with it; the
         badges it held join the session's own for the summary (ui/tour.js). */
      this.tour.runOver(r);
      this.run = null;
      this.policy = null;
      this.streak = null; this.streakOffer = null;
      if (!r) return;
      this.flushAnswers();
      /* The placement round has no summary of the usual kind — the
         first run says what it found and goes on (ui/tour.js). */
      if (r.placement) { this.tour.placementOver(r); return; }
      if (!r.i) {
        this.runDone = null;
        if (empty) this.runNotice = "Engin spurning fannst í þessu efni með þeim stillingum sem eru á. " +
          "Kveiktu á fleiri tegundum spurninga eða þyngdarstigum undir Stillingar.";
        this.next();
        /* #151: badges put into it from outside (the first run's, ui/tour.js
           `runOver` and `end`) are in the cabinet already; with no summary
           to show them, their windows open now. */
        if (r.badges.length) {
          const { show, quiet } = badgeWindows(r.badges, this.badgeStats);
          if (show.length) queueBadges(show, () => document.querySelector("#todaystart, #runstart")?.focus(), quiet);
        }
        return;
      }
      const report = RUN.reportOf(r, this.S, TASKS);
      const xp = RUN.writeRun(this.S, r, report, todayKey(), Date.now());
      /* The introduction of a new pupil (core/intro.js): the session counts,
         and may open a new room or new kinds of question. */
      const opened = noteIntroSession(this.S, fullPolicy(this.S), { ...r, early: !!(early || empty) }, todayKey());
      this.save();
      /* #147: Endalaus lota has no summary. One line says how it went, and
         the board goes back to the picker, where the session is now the
         newest of the recent ones. Its badges had their windows after the
         questions they were won on (app.js `finish`); any still held for a
         right answer wait for one, as outside a session. */
      if (r.endless) {
        this.runDone = null;
        /* #150: the words hard in it, offered the rescue drill at the picker. */
        this.offerRescue(r.rescue);
        this.next();
        toast(RUN.endlessLine(r, xp) + (opened ? ` · ${openedLine(opened)}` : ""));
        return;
      }
      /* The teacher gets the numbers — answered, graded, right — and
         nothing else. Sent whether or not the pupil finished: how far they
         got is worth knowing too (core/assignment.js `better`). */
      const sending = r.assignment && this.server
        ? this.sendAssignment({ id: r.assignment.id, i: r.i, j: r.j, c: r.c }) : null;
      this.runDone = RUN.summaryOf(r, report, xp, early || empty, Date.now());
      const done = this.runDone;
      done.opened = opened;
      /* Owner feedback 6.14: badges won outside the session (a duel, a live
         round, a rescue drill) and held for a right answer open their windows
         over this summary. They are named apart, so a pupil does not take
         them for the session's own. */
      done.earlier = (this.sess.heldBadges || []).filter((h) => !r.badges.some((b) => b.id === h.id));
      /* The summary says whether the teacher has the result; drawn again when
         the server has answered, if it is still on the board. */
      if (sending) sending.then((sent) => {
        done.assignment.sent = sent;
        if (this.runDone === done && !this.run && !this.cur) renderSummary(this);
      });
      this.next();
      /* The one celebration of the session. The summary is on the
         screen and lists every badge the session won; the windows come now, over
         it, within the usual ceiling (`badgeWindows`: the rare ones all, then two
         more) and the rest are named on the last. Badges still held from a
         rescue drill outside any session go with them, once. */
      const held = this.sess.heldBadges || [];
      this.sess.heldBadges = [];
      const all = [...r.badges, ...held.filter((h) => !r.badges.some((b) => b.id === h.id))];
      if (all.length) {
        const { show, quiet } = badgeWindows(all, this.badgeStats);
        queueBadges(show, () => {
          document.querySelector("#task .summary .nextrow button")?.focus();
        }, quiet);
      }
      /* #152: the first finished Lota dagsins of a pupil who met the intro:
         what changed, what was won, and tomorrow — after the windows. */
      this.tour.afterRun(r, done);
    },

    quitRun() {
      if (!this.run) return;
      if (this.run.placement) { this.tour.quitPlacement(); return; }
      confirmQuit(this, () => { if (this.run) this.endRun(true); });
    },

    /**
     * "Æfa þetta" on a Lesefni page: five questions on exactly the
     * question types of that page's curriculum nodes (core/lessons.js
     * lessonPractice), without the reviews a session opens with — all five
     * are the page's.
     */
    practiceLesson(id) {
      const p = lessonPractice(id);
      const page = lessonById(id);
      if (!p || !page) return;
      this.startRun(page.skill, PRACTICE_SIZE, null, {
        review: false, types: p.types, attrs: p.attrs, skills: practiceSkills(p, TASKS),
        label: "Lesefni: " + page.nm, lesson: id,
      });
    },

    /* ---- the skill map (core/skillmap.js, ui/skillmap.js) -------- */

    /** The policy a session on these types runs under (core/run.js). */
    typesPolicy(on) { return RUN.typesPolicy(this.S, on); },

    /** Can a session on this node ask anything at all? (core/run.js) */
    canPractiseNode(id) { return RUN.canPractiseNode(this.S, id, TASKS); },

    /**
     * The button of an opened node: ten questions on exactly its question
     * types (and, where the node is one feature of them, that feature),
     * opening with the node's own reviews that are due.
     */
    practiseNode(id) {
      const node = nodeById(id);
      const s = nodeSession(node, this.S);
      if (!s) return;
      this.startRun(SKILL_IDS.includes(node.cat) ? node.cat : MIXED.id, s.n, null, {
        review: s.review, types: s.types, attrs: s.attrs, skills: practiceSkills(s, TASKS),
        label: s.label, lesson: s.lesson,
      });
    },

    /** "Æfa" beside an error pattern that belongs to no node of the map. */
    patternUsable(id) { return usable(this, [id]); },
    practisePattern(id) { this.startRun(MINE.id, 10, [id]); },
  };
}
