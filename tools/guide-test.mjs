/* Námsleiðin's player (src/js/ui/guide.js, #281), in a real browser, on the
   built file — at 390 px (a phone, touch) and at 1280 px (a desktop).

   What is held here, because only a browser can say it:

     * EVERY SPOTLIGHT TARGET EXISTS. Each key a feature declares
       (src/js/core/features.js `target`) is an element of the built page,
       on the screen, in the state src/js/ui/guide-targets.js says it needs.
       This is the check that lets a layout change without anybody editing
       the guide: the attribute `data-guide` moves with its element, and if
       it is lost the failure names the key. `REACH` below has one way of
       bringing each state about, with the program's own controllers;
     * a spotlight's ring is round its element, its explanation is inside
       the window and not on top of the element, and the screen behind is
       only dimmed slightly;
     * it is a named dialog; the page behind is inert; the main button has
       the focus; Tab stays inside; Escape closes it; the focus goes back to
       where it was;
     * called again, the SAME ring moves on (and the first call resolves
       "moved"); with reduced motion nothing glides or settles;
     * a target that is not on the screen comes as a card, with no ring;
     * a card's question is the type's own: drawn by its renderer, on a
       board, with no ids, every control off, and the pupil's state, the
       board and the question on it exactly as they were;
     * the map is real lists with its states in words, one stop marked as
       the current step, its road reachable by keyboard, its "later" text at
       4.5:1 or better, compact and full, and nothing scrolls sideways;
     * `play` shows its beats in order, counts a run of spotlights, stops
       when one is closed, and a second play waits for the first;
     * without `?guide=preview` nothing of the player is on a pupil's page;
     * the administrator's preview (#285) puts a throwaway pupil at a point
       of a year's path and takes it away again, and what is saved in the
       browser is byte for byte what it was — while it is on, too;
     * "Opna allt efni núna" (#285) is at the very bottom of Stillingar only
       for a pupil the guide holds things back for; it asks twice, the
       button that keeps the guide is the one with the focus on both
       cards, leaving at either step changes nothing, and only the second
       confirmation opens everything, saved.

   Run with:  node tools/guide-test.mjs [path/to/file.html]
   `BT_TRACE=1` prints every check. `GUIDE_SHOTS=/some/folder` saves pictures
   of the map (compact and full), a spotlight and a card at both sizes, to
   be looked at by a person: whether it is clear and good to look at is not
   something a check can say.
   Exit code 2: no Chromium, or no built file (skipped).                     */

import puppeteer from "puppeteer-core";
import path from "node:path";
import { existsSync, mkdirSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { htmlPath } from "../lib/version.mjs";
import { sleep } from "./lib.mjs";
import { FEATURES } from "../src/js/core/features.js";
import { TEXTS } from "../src/js/core/guide-tuning.js";
import { TARGETS, WHEN } from "../src/js/ui/guide-targets.js";

const root = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const BUILT = process.argv[2] ? path.join(root, process.argv[2]) : htmlPath();
const FILE = "file://" + BUILT;
const CHROME = process.env.CHROME_PATH || "/usr/bin/google-chrome";
if (!existsSync(BUILT)) { console.error("No built file:", BUILT, "(run node tools/build.mjs first)"); process.exit(2); }
if (!existsSync(CHROME)) { console.error("Chrome not found:", CHROME, "(set CHROME_PATH)"); process.exit(2); }

const problems = [];
let checks = 0;
const TRACE = process.env.BT_TRACE === "1";
const ok = (cond, msg) => {
  checks++;
  if (TRACE) console.error(`  [${String(checks).padStart(3)}] ${cond ? "ok  " : "FAIL"} ${msg}`);
  if (!cond) problems.push(msg);
};
const SHOTS = process.env.GUIDE_SHOTS || null;
if (SHOTS) mkdirSync(SHOTS, { recursive: true });
const shot = async (page, vp, name) => {
  if (SHOTS) await page.screenshot({ path: path.join(SHOTS, `${vp.name}-${name}.png`) });
};

const browser = await puppeteer.launch({
  executablePath: CHROME, headless: "new",
  protocolTimeout: Number(process.env.BT_PROTOCOL_MS || 180000),
  args: ["--no-sandbox", "--disable-dev-shm-usage", "--allow-file-access-from-files"],
});

const PHONE = { name: "390", width: 390, height: 844, isMobile: true, hasTouch: true, deviceScaleFactor: 1 };
const DESK = { name: "1280", width: 1280, height: 900, isMobile: false, hasTouch: false, deviceScaleFactor: 1 };
const SMALL = { name: "360", width: 360, height: 640, isMobile: true, hasTouch: true, deviceScaleFactor: 1 };

/* The same fixed seed as tools/browser-test.mjs: the same questions on every run. */
const SEED = Number(process.env.SEED || 20250818);

/** A browser of its own (its own storage): a pupil nobody has seen before,
    with the preview of the player on (`?guide=preview`) unless `plain`. */
async function pupil(vp, { reducedMotion = false, plain = false } = {}) {
  const ctx = await browser.createBrowserContext();
  const page = await ctx.newPage();
  page.on("pageerror", (e) => problems.push(`[${vp.name}] pageerror: ${e.message}`));
  page.on("console", (m) => {
    if (m.type() === "error" && !/favicon|fonts\.g|Failed to load resource/.test(m.text()))
      problems.push(`[${vp.name}] console.error: ${m.text()}`);
  });
  const { name: _name, ...viewport } = vp;
  await page.setViewport(viewport);
  if (reducedMotion) await page.emulateMediaFeatures([{ name: "prefers-reduced-motion", value: "reduce" }]);
  await page.evaluateOnNewDocument((seed, noTour) => {
    if (noTour) window.FALLASKOLI_NO_GUIDE = true;
    let s = seed >>> 0;
    Math.random = () => {
      s = (s + 0x6D2B79F5) >>> 0;
      let t = s;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }, SEED, plain);
  await page.goto(FILE + (plain ? "" : "?guide=preview"), { waitUntil: "domcontentloaded" });
  await page.waitForFunction(
    "window.FALLASKOLI && window.FALLASKOLI.sess && window.FALLASKOLI.guide && document.querySelector('#task .card')",
    { timeout: 20000 });
  /* The preview's own panel is looked at in its own section. */
  if (!plain) await page.evaluate(() => { document.querySelector(".gpv").hidden = true; });
  return { ctx, page, vp };
}

const closeBadges = async (page) => {
  for (let i = 0; i < 80 && (await page.$(".scrim")); i++) {
    await page.evaluate(() => { const b = document.getElementById("badgeok"); if (b) b.click(); });
    await sleep(30);
  }
};

/** Back to rest: nothing running, the picker on the board, the Æfa tab. */
const toRest = (page) => page.evaluate(() => {
  const A = window.FALLASKOLI;
  A.guide.close();
  A.run = null; A.runDone = null; A.streak = null; A.streakOffer = null;
  A.drill = null; A.drillDone = null; A.drillOffer = null;
  A.openView("practice");
  A.next();
});

/** A noun cloze on the board (a `fill` question about a masculine noun), in a
    session on Nafnorð. As tools/browser-test.mjs `forceNounCloze`. */
async function nounCloze(page, lemma = "bíll") {
  await page.evaluate(() => { const A = window.FALLASKOLI; if (!A.run) A.startRun("nafnord", 20); });
  for (let i = 0; i < 80; i++) {
    const hit = await page.evaluate((w) => {
      const A = window.FALLASKOLI;
      A.run.reask = [{ at: A.run.i, w: w + "|kk", c: null, avoid: null }];
      const was = A.sess.diff.nafnord;
      A.sess.diff.nafnord = Math.min(was, 2);
      try { A.next(); } finally { A.sess.diff.nafnord = was; }
      const c = A.cur;
      return !!(c && c.type === "fill" && c.n && c.n.o === w && !c.extra);
    }, lemma);
    if (hit) return true;
    await closeBadges(page);
  }
  return false;
}

/** Answer the noun cloze with the same noun in another case: a diagnosed miss. */
async function wrongCase(page) {
  const other = await page.evaluate(() => {
    const c = window.FALLASKOLI.cur;
    const m = /^(NF|ÞF|ÞGF|EF)(.*)$/.exec(c.cell);
    const right = new Set(c.answers.map((x) => x.toLowerCase()));
    return ["ÞF", "ÞGF", "EF", "NF"].filter((f) => f !== m[1])
      .map((f) => (c.n.forms[f + m[2]] || [])[0]).find((w) => w && !right.has(w.toLowerCase()));
  });
  await page.type("#ans", other);
  await page.evaluate(() => document.getElementById("check").click());
  await page.waitForSelector("#verdict .verdict", { timeout: 4000 });
  await closeBadges(page);
}

/* ---------- how each state of ui/guide-targets.js `WHEN` is brought about ----------

   With the program's own controllers and renderers, so that what is found is
   what a pupil would have on the screen. Where the state comes from a
   server (a team duel, a live round) the server's answer is stood in for
   and the program's own loader draws it. Each returns nothing; the keys are
   then looked for by the player itself (`guide.goTo`, `guide.find`). */
/** The compact map of the preview's year and point, put where the home
    screen has it (over the board): the player's own `mapElement`, with the
    whole map behind it. The preview panel no longer draws one of its own —
    the home screen of a pupil on the guide does (#283). */
const mountMini = (page, year, done) => page.evaluate((y, d) => {
  const A = window.FALLASKOLI, G = A.guidePreview;
  G.set(y, d);
  let box = document.getElementById("gt-mini");
  if (!box) {
    box = document.createElement("div");
    box.id = "gt-mini";
    const board = document.querySelector("#view-practice .blackboard");
    board.parentNode.insertBefore(box, board);
  }
  box.replaceChildren(A.guide.mapElement(G.path, G.standing, { compact: true, onOpen: () => G.showMap() }));
}, year, done);

const REACH = {
  rest: toRest,
  async guide(page) { await toRest(page); await mountMini(page, 8, 4); },
  async due(page) {
    await toRest(page);
    await page.evaluate(() => {
      const A = window.FALLASKOLI;
      const d = new Date();
      const today = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
      A.S.review = { items: [{ k: "f:mynd|ÞGFFT|bíll|kk", t: "fill", sk: "nafnord", p: null, c: "ÞGFFT", w: "bíll|kk",
        i: null, s: 0, due: today, add: today, last: today, l: 1, ok: 0 }], stats: {} };
      A.refresh();
    });
  },
  async thyngd(page) {
    await toRest(page);
    await page.evaluate(() => {
      const A = window.FALLASKOLI;
      A.S.byType.fill = { n: 12, c: 9, h: "AAAaAAAaAAAa", at: Date.now() };
      A.openView("map");
    });
  },
  async patterns(page) {
    await page.evaluate(() => {
      const A = window.FALLASKOLI;
      const d = new Date();
      const today = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
      A.S.diag.thf_thgf = { n: 14, w: 10, h: "0000000000", last: today, ex: [] };
    });
    await toRest(page);
  },
  async carddue(page) {
    await toRest(page);
    await page.evaluate(() => window.FALLASKOLI.openView("progress"));
  },
  async rescue(page) {
    await toRest(page);
    await page.evaluate(() => {
      const A = window.FALLASKOLI;
      A.drillOffer = { key: "hestur|kk", lemma: "hestur" };
      A.next();
    });
  },
  async teamduel(page) {
    await toRest(page);
    await page.evaluate(async () => {
      const A = window.FALLASKOLI;
      const was = A.server;
      A.server = {
        duels: async () => ({ duels: [] }),
        teamDuels: async () => ({ duels: [{ id: "t1", team: true, status: "open", mine: null, n: 10, name: "Nafnorð",
          topic: "nafnord", myTeam: "8. A", opponent: { name: "8. B" }, deadline: Date.now() + 3 * 86400000,
          us: { played: 2, of: 12 } }] }),
      };
      try { await A.loadDuels(); } finally { A.server = was; }
    });
  },
  async live(page) {
    await toRest(page);
    await page.evaluate(async () => {
      const A = window.FALLASKOLI;
      const server = A.server, profile = A.profile;
      A.server = { live: async () => ({ round: { id: "r1", name: "8. A", n: 8, secs: 30, players: 3, phase: "lobby", joined: false } }) };
      A.profile = { role: "learner" };
      try { await A.loadLive(); } finally { A.server = server; A.profile = profile; }
    });
  },
  /* A teacher's assignment, as the server sends it (GET /assignments),
     drawn at the top of the home screen (ui/session.js `assignmentsHTML`). */
  async assign(page) {
    await toRest(page);
    await page.evaluate(async () => {
      const A = window.FALLASKOLI;
      const was = A.server;
      A.server = { assignments: async () => ({ assignments: [{ id: "a1", open: true, target: { kind: "skill", id: "stafsetning" },
        n: 10, due: new Date(Date.now() + 3 * 86400000).toISOString().slice(0, 10), mine: null }] }) };
      try { await A.loadAssignments(); } finally { A.server = was; }
    });
  },
  /* The group's goal this week, as the server sends it (GET /classgoal),
     drawn by Skólastofan's own renderer. */
  async classgoal(page) {
    await toRest(page);
    await page.evaluate(() => {
      const A = window.FALLASKOLI;
      const was = A.server;
      /* Every call of the stand-in server answers nothing. */
      A.server = new Proxy({}, { get: () => async () => ({}) });
      A.classGoal = { goal: { kind: "rett", n: 500 }, progress: { kind: "rett", done: 120, target: 500 } };
      /* The goal is drawn first (ui/panels.js `renderClass`); the room of
         duels drawn after it needs more of a server than this stands in for. */
      try { A.openView("class"); } catch { /* the duel room, not the goal */ } finally { A.server = was; }
    });
  },
  /* A question nobody has answered, of a type the pupil meets for the first
     time: it has all four parts Námsleiðin points at — the worked example,
     the link to Lesefni, the hint and the flag. */
  async question(page) {
    await toRest(page);
    await page.evaluate(() => {
      const A = window.FALLASKOLI;
      delete A.S.seenTypes.fill;
      A.startRun("nafnord", 10, null, { types: ["fill"], skills: ["nafnord"], review: false });
    });
    await page.waitForSelector("#task #ans", { timeout: 4000 });
  },
  /* …and the same question answered: its verdict is under it. */
  async verdict(page) {
    if (!(await page.$("#task #ans:not([disabled])"))) await REACH.question(page);
    await page.type("#ans", await page.evaluate(() => window.FALLASKOLI.cur.answers[0]));
    await page.evaluate(() => document.getElementById("check").click());
    await page.waitForSelector("#verdict .verdict", { timeout: 4000 });
    await closeBadges(page);
  },
  async retry(page) {
    await toRest(page);
    if (!(await nounCloze(page))) { problems.push("could not draw a noun cloze: the states inside a session cannot be reached"); return; }
    await wrongCase(page);
  },
  async three(page) {
    /* The same miss: a diagnosed wrong case is offered both a second try and the three. */
    if (!(await page.$("#verdict .verdict.retry"))) await REACH.retry(page);
  },
  async hardword(page) {
    await toRest(page);
    if (!(await nounCloze(page, "hestur"))) { problems.push("could not draw a noun cloze on hestur"); return; }
    await page.type("#ans", "xxxx");
    await page.evaluate(() => document.getElementById("check").click());
    await page.waitForSelector("#verdict .verdict", { timeout: 4000 });
    await closeBadges(page);
    /* Making a word hard by real answers takes three misses on three days;
       the detection is handed to the controller as `finish` hands it over. */
    await page.evaluate(() => {
      const A = window.FALLASKOLI;
      A.streakOffer = null;
      document.querySelector("#verdict .streakoffer")?.remove();
      A.streakAnswered(false, [], true, [{ word: "hestur|kk", action: "streak", times: 1, why: "" }]);
    });
  },
  async summary(page) {
    await toRest(page);
    if (!(await nounCloze(page))) { problems.push("could not draw a noun cloze: no session to end"); return; }
    await wrongCase(page);
    await page.evaluate(() => { const A = window.FALLASKOLI; A.streakOffer = null; A.endRun(true); });
    await closeBadges(page);
  },
};

/** The order the states are visited in: those at rest first, a session last. */
const ORDER = ["guide", "rest", "due", "thyngd", "patterns", "carddue", "rescue", "teamduel", "live", "assign", "classgoal",
  "question", "verdict", "retry", "three", "hardword", "summary"];

const KEYS = Object.keys(TARGETS);
const featureOf = (key) => FEATURES.find((f) => f.target === key);

/** A spotlight on `key`, measured, and closed again. */
async function measureSpot(page, key, text) {
  page.evaluate((k, t) => { window.__spot = window.FALLASKOLI.guide.spotlight(k, t); }, key, text);
  await page.waitForSelector("#guide [role=dialog]", { timeout: 4000 });
  await sleep(380);                       // the glide and the settling are over
  const m = await page.evaluate((k) => {
    const el = window.FALLASKOLI.guide.find(k);
    const ring = document.querySelector("#guide .gring"), tip = document.querySelector("#guide .gtip");
    const box = (x) => { if (!x) return null; const r = x.getBoundingClientRect(); return { l: r.left, t: r.top, r: r.right, b: r.bottom, w: r.width, h: r.height }; };
    return { el: box(el), ring: box(ring), tip: box(tip), vw: document.documentElement.clientWidth, vh: innerHeight,
      sideways: document.documentElement.scrollWidth - document.documentElement.clientWidth,
      card: !!document.querySelector("#guide .gcard") };
  }, key);
  return m;
}
const closeSpot = async (page) => {
  await page.keyboard.press("Escape");
  await page.evaluate(() => window.__spot);
};

/* ============ 1. every declared target is in the built page ============ */

for (const vp of [DESK, PHONE]) {
  const { ctx, page } = await pupil(vp);
  ok(FEATURES.every((f) => TARGETS[f.target]), `[${vp.name}] a feature's target is missing from ui/guide-targets.js`);
  for (const when of ORDER) {
    const keys = KEYS.filter((k) => TARGETS[k].when === when);
    if (!keys.length) continue;
    await REACH[when](page);
    await sleep(60);
    for (const key of keys) {
      const f = featureOf(key);
      const found = await page.evaluate((k) => {
        const G = window.FALLASKOLI.guide;
        const there = G.goTo(k);
        const el = G.find(k);
        return { there, tag: el ? el.tagName.toLowerCase() : null, where: G.where(k),
          attr: document.querySelectorAll(`[data-guide="${k}"]`).length };
      }, key);
      ok(found.there && found.tag,
        `[${vp.name}] SPOTLIGHT TARGET "${key}" (${f ? `feature ${f.id}` : "a part of a question or a beat of an explanation"}) is not on the screen — state "${when}": ${WHEN[when]}. ` +
        (found.attr ? "An element carries data-guide but is hidden or empty." : `No element carries data-guide="${key}": the attribute was lost from ${TARGETS[key].built}.`));
      if (!found.there) continue;
      ok(found.where.view === TARGETS[key].view && found.where.here, `[${vp.name}] where("${key}") is wrong: ${JSON.stringify(found.where)}`);
      /* …and a spotlight on it is a ring round it and an explanation beside it. */
      /* A feature's words, or those of a part of a question ("question.hint"). */
      /* …or of a beat of a feature's own explanation (ui/guide-shows.js). */
      const w = f ? TEXTS.features[f.id] : TEXTS.parts[key.split(".")[1]] || (key === "header.lookup" ? { nm: TEXTS.lookup.title, text: TEXTS.lookup.lead } : { nm: key, text: "Einn hluti af útskýringu: hringurinn á að setjast á þennan stað." });
      const m = await measureSpot(page, key, { title: w.nm, text: w.text });
      if (m.card || !m.ring || !m.tip || !m.el) {
        ok(false, `[${vp.name}] "${key}": the spotlight came as a card, or without ring or explanation: ${JSON.stringify(m)}`);
      } else {
        const near = (a, b) => Math.abs(a - b) <= 12;
        ok(m.ring.l <= m.el.l + 1 && m.ring.t <= m.el.t + 1 && m.ring.r >= Math.min(m.el.r, m.vw - 4) - 1 && m.ring.b >= Math.min(m.el.b, m.vh - 4) - 1
          && near(m.ring.l, Math.max(4, m.el.l)) && near(m.ring.t, Math.max(4, m.el.t)),
        `[${vp.name}] "${key}": the ring is not round its element: ring ${JSON.stringify(m.ring)}, element ${JSON.stringify(m.el)}`);
        ok(m.tip.l >= 0 && m.tip.t >= 0 && m.tip.r <= m.vw + 0.5 && m.tip.b <= m.vh + 0.5,
          `[${vp.name}] "${key}": the explanation hangs out of the window: ${JSON.stringify(m.tip)}`);
        const covered = !(m.tip.r <= m.el.l || m.tip.l >= m.el.r || m.tip.b <= m.el.t || m.tip.t >= m.el.b);
        /* An element taller than the window has nowhere to put the explanation but over its lower part. */
        ok(!covered || m.el.h + m.tip.h + 40 > m.vh, `[${vp.name}] "${key}": the explanation covers its element: tip ${JSON.stringify(m.tip)}, element ${JSON.stringify(m.el)}`);
        ok(m.sideways <= 0, `[${vp.name}] "${key}": the page scrolls sideways under the spotlight (${m.sideways}px)`);
      }
      await closeSpot(page);
    }
  }
  await ctx.close();
}

/* ============ 2. the spotlight: dialog, focus, keyboard, glide ============ */

for (const vp of [DESK, PHONE, SMALL]) {
  const { ctx, page } = await pupil(vp);
  await toRest(page);
  /* The pupil's focus is on a button of the picker; it must come back there. */
  await page.evaluate(() => document.getElementById("runstart").focus());
  page.evaluate(() => { window.__a = window.FALLASKOLI.guide.spotlight("tab.map", { title: "Færnikort", text: "Texti eitt.", alt: "Seinna", count: "1 af 2" }); });
  await page.waitForSelector("#guide .gtip");
  await sleep(380);
  const d = await page.evaluate(() => {
    const tip = document.querySelector("#guide .gtip");
    const wrap = document.querySelector(".wrap");
    const label = document.getElementById(tip.getAttribute("aria-labelledby"));
    const desc = document.getElementById(tip.getAttribute("aria-describedby"));
    const ring = document.querySelector("#guide .gring");
    ring.dataset.mark = "first";
    const dim = getComputedStyle(ring).boxShadow;
    return { role: tip.getAttribute("role"), modal: tip.getAttribute("aria-modal"),
      label: label && label.textContent, desc: desc && desc.textContent.trim(),
      inert: wrap.inert, hidden: wrap.getAttribute("aria-hidden"),
      focus: document.activeElement && document.activeElement.className, inTip: tip.contains(document.activeElement),
      close: tip.querySelector(".gclose").getAttribute("aria-label"), count: tip.querySelector(".geyebrow b").textContent,
      dim, ringHidden: ring.getAttribute("aria-hidden"), busy: window.FALLASKOLI.guide.busy() };
  });
  ok(d.role === "dialog" && d.modal === "true" && d.label === "Færnikort" && d.desc === "Texti eitt.",
    `[${vp.name}] the spotlight is not a named, described dialog: ${JSON.stringify(d)}`);
  ok(d.inert && d.hidden === "true", `[${vp.name}] the page behind the spotlight is not inert`);
  ok(d.inTip && /gnext/.test(d.focus), `[${vp.name}] the main button does not have the focus (${d.focus})`);
  ok(d.close === TEXTS.player.close && d.count === "1 af 2" && d.ringHidden === "true" && d.busy,
    `[${vp.name}] close label, count, ring or busy(): ${JSON.stringify(d)}`);
  /* "Dims slightly": the shade round the ring is well under half black. */
  const alpha = Number((/rgba\(18, 25, 34, ([\d.]+)\)/.exec(d.dim) || [])[1]);
  ok(alpha > 0.15 && alpha <= 0.45, `[${vp.name}] the screen is not dimmed slightly (shade alpha ${alpha}; ${d.dim})`);
  await shot(page, vp, "spotlight");

  /* Tab goes round inside the explanation, both ways. */
  const seen = [];
  for (let i = 0; i < 4; i++) {
    await page.keyboard.press("Tab");
    seen.push(await page.evaluate(() => (document.activeElement.closest("#guide .gtip") ? document.activeElement.className : "OUT")));
  }
  ok(!seen.includes("OUT") && new Set(seen).size === 3, `[${vp.name}] Tab does not stay inside the explanation: ${seen.join(" | ")}`);
  await page.keyboard.down("Shift"); await page.keyboard.press("Tab"); await page.keyboard.up("Shift");
  ok(await page.evaluate(() => !!document.activeElement.closest("#guide .gtip")), `[${vp.name}] Shift+Tab left the explanation`);

  /* Called again: the same ring goes to the next element, the first call resolves "moved". */
  page.evaluate(() => { window.__b = window.FALLASKOLI.guide.spotlight("practice.picker", { title: "Að velja lotu", text: "Texti tvö." }); });
  const first = await page.evaluate(() => window.__a);
  ok(first.how === "moved" && first.found === true, `[${vp.name}] the first spotlight did not resolve "moved": ${JSON.stringify(first)}`);
  await sleep(40);
  const mid = await page.evaluate(() => {
    const ring = document.querySelector("#guide .gring");
    const cs = getComputedStyle(ring);
    return { same: ring.dataset.mark === "first", rings: document.querySelectorAll("#guide .gring").length,
      tips: document.querySelectorAll("#guide .gtip").length, title: document.querySelector("#guide .gtip h2").textContent,
      transition: cs.transitionDuration, settle: ring.classList.contains("settle") };
  });
  ok(mid.same && mid.rings === 1 && mid.tips === 1 && mid.title === "Að velja lotu",
    `[${vp.name}] the ring did not move on to the next target: ${JSON.stringify(mid)}`);
  ok(parseFloat(mid.transition) > 0 && !mid.settle, `[${vp.name}] the ring does not glide (transition ${mid.transition}, settle ${mid.settle})`);
  await sleep(380);
  const at = await page.evaluate(() => {
    const r = document.querySelector("#guide .gring").getBoundingClientRect();
    const e = document.querySelector('[data-guide="practice.picker"]').getBoundingClientRect();
    return { ring: [r.left, r.top], el: [e.left, e.top] };
  });
  ok(Math.abs(at.ring[0] - Math.max(4, at.el[0] - 6)) <= 2 && Math.abs(at.ring[1] - Math.max(4, at.el[1] - 6)) <= 2,
    `[${vp.name}] after the glide the ring is not at the second element: ${JSON.stringify(at)}`);

  /* Escape closes; nothing is left; the focus is back where it was. */
  await page.keyboard.press("Escape");
  const second = await page.evaluate(() => window.__b);
  const after = await page.evaluate(() => ({ root: !!document.getElementById("guide"), inert: document.querySelector(".wrap").inert,
    hidden: document.querySelector(".wrap").getAttribute("aria-hidden"), focus: document.activeElement && document.activeElement.id,
    busy: window.FALLASKOLI.guide.busy() }));
  ok(second.how === "closed", `[${vp.name}] Escape did not close the spotlight: ${JSON.stringify(second)}`);
  ok(!after.root && !after.inert && after.hidden === null && !after.busy, `[${vp.name}] something of the spotlight was left behind: ${JSON.stringify(after)}`);
  ok(after.focus === "runstart", `[${vp.name}] the focus did not return to where it was (now on #${after.focus})`);

  /* The buttons say how it ended; the ✕ closes. */
  for (const [sel, how] of [[".gnext", "next"], [".galt", "alt"], [".gclose", "closed"]]) {
    page.evaluate(() => { window.__c = window.FALLASKOLI.guide.spotlight("tabs", { title: "Fliparnir", text: "Texti.", alt: "Seinna" }); });
    await page.waitForSelector("#guide .gtip");
    await page.evaluate((s) => document.querySelector("#guide " + s).click(), sel);
    const r = await page.evaluate(() => window.__c);
    ok(r.how === how && !(await page.$("#guide")), `[${vp.name}] ${sel} should end the spotlight with "${how}": ${JSON.stringify(r)}`);
  }

  /* A target that is not on the screen (the offer of a second try, at rest)
     comes as a card, with no ring, and says so. */
  page.evaluate(() => { window.__d = window.FALLASKOLI.guide.spotlight("question.retry", { title: "Annað tækifæri", text: "Texti." }); });
  await page.waitForSelector("#guide [role=dialog]");
  const lost = await page.evaluate(() => ({ card: !!document.querySelector("#guide .gcard"), ring: !!document.querySelector("#guide .gring"),
    where: window.FALLASKOLI.guide.where("question.retry") }));
  ok(lost.card && !lost.ring && lost.where.here === false && lost.where.view === "practice" && lost.where.when === "retry",
    `[${vp.name}] a target that is not on the screen should come as a card, and where() should say where it is: ${JSON.stringify(lost)}`);
  await page.evaluate(() => document.querySelector("#guide .gnext").click());
  const lostR = await page.evaluate(() => window.__d);
  ok(lostR.found === false && lostR.how === "next", `[${vp.name}] the result should say the target was not found: ${JSON.stringify(lostR)}`);

  /* An element may be handed over instead of a key. */
  page.evaluate(() => { window.__e = window.FALLASKOLI.guide.spotlight(document.getElementById("s-xp"), { title: "XP", text: "Texti." }); });
  await page.waitForSelector("#guide .gtip");
  await sleep(350);
  const byEl = await page.evaluate(() => {
    const r = document.querySelector("#guide .gring").getBoundingClientRect(), e = document.getElementById("s-xp").getBoundingClientRect();
    return r.left <= e.left && r.right >= e.right && r.top <= e.top && r.bottom >= e.bottom;
  });
  ok(byEl, `[${vp.name}] a spotlight on an element (not a key) does not ring it`);
  await closeSpot(page).catch(() => {});
  await page.evaluate(() => window.__e);
  await ctx.close();
}

/* ---- reduced motion: the ring just appears ---- */
{
  const { ctx, page } = await pupil(PHONE, { reducedMotion: true });
  await toRest(page);
  page.evaluate(() => { window.__a = window.FALLASKOLI.guide.spotlight("tab.map", { title: "Færnikort", text: "Texti." }); });
  await page.waitForSelector("#guide .gtip");
  const still = await page.evaluate(() => {
    const cs = getComputedStyle(document.querySelector("#guide .gring"));
    const r = document.querySelector("#guide .gring").getBoundingClientRect(), e = document.querySelector('[data-guide="tab.map"]').getBoundingClientRect();
    return { transition: cs.transitionDuration, animation: cs.animationName, calm: document.getElementById("guide").classList.contains("calm"),
      placed: Math.abs(r.left - Math.max(4, e.left - 6)) <= 2 };
  });
  ok(still.transition.split(",").every((x) => parseFloat(x) === 0) && still.animation === "none" && still.calm && still.placed,
    `reduced motion: the ring should neither glide nor settle, and be in place at once: ${JSON.stringify(still)}`);
  page.evaluate(() => { window.__b = window.FALLASKOLI.guide.spotlight("tab.lessons", { title: "Lesefni", text: "Texti." }); });
  await page.evaluate(() => window.__a);
  /* No waiting: with no motion the ring is at the second element in the same frame. */
  const moved = await page.evaluate(() => {
    const r = document.querySelector("#guide .gring").getBoundingClientRect(), e = document.querySelector('[data-guide="tab.lessons"]').getBoundingClientRect();
    return Math.abs(r.left - Math.max(4, e.left - 6)) <= 2 && Math.abs(r.top - Math.max(4, e.top - 6)) <= 2;
  });
  ok(moved, "reduced motion: the ring did not jump straight to the next target");
  page.evaluate(() => window.FALLASKOLI.guide.close());
  await page.evaluate(() => window.__b);
  page.evaluate(() => { window.__c = window.FALLASKOLI.guide.card({ title: "Spjald", text: "Texti." }); });
  await page.waitForSelector("#guide .gcard");
  const cardAnim = await page.evaluate(() => getComputedStyle(document.querySelector("#guide .gcard")).animationName);
  ok(cardAnim === "none", `reduced motion: a card should not move in (animation ${cardAnim})`);
  await page.keyboard.press("Escape");
  await ctx.close();
}

/* ============ 3. the card, with a real question ============ */

for (const vp of [DESK, PHONE]) {
  const { ctx, page } = await pupil(vp);
  /* A question on the board, mid-session: the preview must not disturb it. */
  await page.evaluate(() => window.FALLASKOLI.startRun("nafnord", 10));
  await page.waitForFunction("window.FALLASKOLI.cur");
  const snap = () => page.evaluate(() => {
    const A = window.FALLASKOLI;
    return { state: JSON.stringify(A.S), sess: JSON.stringify(A.sess.seen || null) + JSON.stringify(A.sess.diff),
      cur: A.cur && A.cur.type, board: document.getElementById("task").innerHTML.length,
      tasks: document.querySelectorAll("#task").length, focus: document.activeElement && document.activeElement.id };
  });
  const before = await snap();
  for (const type of ["fill", "tbl_no", "lo_samr", "verbslot", "parse", "govern", "umritun", "les_adal", "fr_rod"]) {
    page.evaluate((t, T) => {
      window.__c = window.FALLASKOLI.guide.card({ title: "Ný tegund spurninga", text: ["Fyrri málsgrein.", "Seinni málsgrein."],
        preview: { type: t }, next: T.read, alt: T.skip });
    }, type, TEXTS.player);
    await page.waitForSelector("#guide .gcard");
    const c = await page.evaluate(() => {
      const card = document.querySelector("#guide .gcard"), pv = card.querySelector(".gpreview");
      const board = pv && pv.querySelector(".blackboard");
      return { role: card.getAttribute("role"), paras: card.querySelectorAll(".gtext p").length,
        buttons: [...card.querySelectorAll(".gactions button")].map((b) => b.textContent),
        preview: !!pv, type: pv && pv.dataset.type, question: !!(board && board.querySelector(".card")),
        text: board ? board.textContent.trim().length : 0,
        example: !!(board && board.querySelector(".workedex")),
        ids: board ? board.querySelectorAll("[id]").length : -1,
        live: board ? [...board.querySelectorAll("button, input, select, textarea")].filter((x) => !x.disabled).length : -1,
        controls: board ? board.querySelectorAll("button, input, select, textarea").length : 0,
        caption: pv ? pv.querySelector("figcaption").textContent : "",
        focus: document.activeElement && document.activeElement.className,
        out: (() => { const r = card.getBoundingClientRect(); return r.left < 0 || r.right > document.documentElement.clientWidth + 0.5; })(),
        sideways: document.documentElement.scrollWidth - document.documentElement.clientWidth };
    });
    ok(c.role === "dialog" && c.paras === 2 && c.buttons.join("|") === `${TEXTS.player.read}|${TEXTS.player.skip}` && /gnext/.test(c.focus),
      `[${vp.name}] card (${type}): dialog, paragraphs, buttons or focus: ${JSON.stringify(c)}`);
    ok(c.preview && c.type === type && c.question && c.text > 20 && c.caption.includes(TEXTS.player.preview),
      `[${vp.name}] card (${type}): no real question of the type is shown: ${JSON.stringify(c)}`);
    ok(c.ids === 0 && c.live === 0, `[${vp.name}] card (${type}): the preview has ids (${c.ids}) or live controls (${c.live} of ${c.controls})`);
    ok(!c.out && c.sideways <= 0, `[${vp.name}] card (${type}): the card hangs out of the window or the page scrolls sideways`);
    if (type === "fill") {
      ok(c.example, `[${vp.name}] card (fill): the worked example is not on the previewed question`);
      await sleep(300);
      await shot(page, vp, "card");
    }
    await page.evaluate(() => document.querySelector("#guide .galt").click());
    const r = await page.evaluate(() => window.__c);
    ok(r.how === "alt", `[${vp.name}] card (${type}): the second button should resolve "alt": ${JSON.stringify(r)}`);
  }
  const after = await snap();
  ok(JSON.stringify(after) === JSON.stringify(before),
    `[${vp.name}] showing question previews changed the pupil's state, the session, the board or the focus: ` +
    Object.keys(before).filter((k) => before[k] !== after[k]).join(", "));
  /* `example: false` leaves the worked example out; an unknown type gives a card without a question. */
  page.evaluate(() => { window.__c = window.FALLASKOLI.guide.card({ title: "Án dæmis", text: "Texti.", preview: { type: "fill", example: false } }); });
  await page.waitForSelector("#guide .gcard");
  ok(await page.evaluate(() => !!document.querySelector("#guide .gpreview .card") && !document.querySelector("#guide .gpreview .workedex")),
    `[${vp.name}] preview with example:false still shows the worked example`);
  await page.keyboard.press("Escape");
  page.evaluate(() => { window.__c = window.FALLASKOLI.guide.card({ title: "Engin spurning", text: "Texti.", preview: { type: "no_such_type" } }); });
  await page.waitForSelector("#guide .gcard");
  ok(await page.evaluate(() => !document.querySelector("#guide .gpreview")), `[${vp.name}] an unknown type should give a card without a preview`);
  await page.keyboard.press("Escape");
  /* A plain card, nothing else. Text is text: markup in it is shown, not read. */
  page.evaluate(() => { window.__c = window.FALLASKOLI.guide.card({ title: "<b>Titill</b>", text: "<img src=x onerror=alert(1)> texti" }); });
  await page.waitForSelector("#guide .gcard");
  const plain = await page.evaluate(() => ({ h: document.querySelector("#guide .gcard h2").textContent,
    img: document.querySelectorAll("#guide .gcard img, #guide .gcard h2 b").length, buttons: document.querySelectorAll("#guide .gactions button").length }));
  ok(plain.h === "<b>Titill</b>" && plain.img === 0 && plain.buttons === 1, `[${vp.name}] a plain card: ${JSON.stringify(plain)}`);
  await page.keyboard.press("Escape");
  await ctx.close();
}

/* ============ 4. the map ============ */

/** WCAG contrast of two "rgb(…)" colours. */
const lum = (c) => {
  const [r, g, b] = c.match(/[\d.]+/g).slice(0, 3).map((v) => { const x = v / 255; return x <= 0.03928 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4; });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
const contrast = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };

for (const vp of [DESK, PHONE, SMALL]) {
  const { ctx, page } = await pupil(vp);
  await toRest(page);
  await mountMini(page, 8, 4);
  const m = await page.evaluate(() => ({ m: window.FALLASKOLI.guidePreview.path.m }));

  /* compact: one line and a thin bar, a button that opens the whole map */
  const mini = await page.evaluate(() => {
    const el = document.querySelector(".gmini");
    const line = el.querySelector(".gmini-line"), bar = el.querySelector(".gbar");
    const r = el.getBoundingClientRect();
    return { tag: el.tagName, text: line.textContent, lineH: line.getBoundingClientRect().height, barH: bar.getBoundingClientRect().height,
      fill: bar.firstElementChild.getBoundingClientRect().width / bar.getBoundingClientRect().width,
      sr: el.querySelector(".gmini-open .sr-only").textContent, guide: el.dataset.guide,
      inside: r.left >= 0 && r.right <= document.documentElement.clientWidth + 0.5, h: r.height,
      sideways: document.documentElement.scrollWidth - document.documentElement.clientWidth,
      nextColor: getComputedStyle(el.querySelector(".gmini-next")).color, bg: getComputedStyle(el).backgroundColor };
  });
  ok(mini.tag === "BUTTON" && mini.guide === "guide.map" && mini.text.includes(`Kynningaráfangi 5 af ${m.m}`) && mini.text.includes("Næst: Lýsingarorð") && mini.sr === TEXTS.map.open,
    `[${vp.name}] the compact map does not say where the pupil is: ${JSON.stringify(mini)}`);
  ok(mini.lineH <= 26 && mini.barH <= 6 && mini.h <= 60 && mini.inside && mini.sideways <= 0,
    `[${vp.name}] the compact map is not one line and a thin bar inside the window: ${JSON.stringify(mini)}`);
  ok(Math.abs(mini.fill - 4 / m.m) < 0.03, `[${vp.name}] the compact map's bar is not at 4 of ${m.m} (${mini.fill})`);
  ok(contrast(mini.nextColor, mini.bg) >= 4.5, `[${vp.name}] compact map: "Næst: …" is below 4.5:1 (${contrast(mini.nextColor, mini.bg).toFixed(2)})`);
  await page.evaluate(() => scrollTo(0, 0));
  await shot(page, vp, "map-compact");

  /* …opened with the keyboard */
  await page.focus(".gmini");
  await page.keyboard.press("Enter");
  await page.waitForSelector("#guide .gcard .gmap");
  await sleep(300);
  const full = await page.evaluate(() => {
    const card = document.querySelector("#guide .gcard"), map = card.querySelector(".gmap"), box = card.querySelector(".gmapbox");
    const stops = [...map.querySelectorAll(".gstop")];
    const state = (s) => (s.classList.contains("is-done") ? "done" : s.classList.contains("is-next") ? "next" : "later");
    const bgOf = (el) => { for (let x = el; x; x = x.parentElement) { const c = getComputedStyle(x).backgroundColor; if (!/rgba\(0, 0, 0, 0\)|transparent/.test(c)) return c; } return "rgb(255, 255, 255)"; };
    const pair = (el) => [getComputedStyle(el).color, bgOf(el)];
    const later = map.querySelector(".gstop.is-later"), next = map.querySelector(".gstop.is-next"), done = map.querySelector(".gstop.is-done");
    const nb = next.getBoundingClientRect(), bb = box.getBoundingClientRect(), cr = card.getBoundingClientRect();
    const bar = map.querySelector(".gbar");
    return {
      role: card.getAttribute("role"), label: document.getElementById(card.getAttribute("aria-labelledby")).textContent,
      mapRole: map.getAttribute("role"), mapLabel: map.getAttribute("aria-label"), guide: map.dataset.guide,
      line: map.querySelector(".gmap-line").textContent,
      road: map.querySelector(".groad").tagName, groups: [...map.querySelectorAll(".groad > li.ggroup")].length,
      heads: [...map.querySelectorAll(".ggroup > h3 .ggroup-n")].map((h) => h.textContent.trim()).slice(0, 3),
      headIcons: [...map.querySelectorAll(".ggroup > h3 .gico")].every((i) => i.getAttribute("aria-hidden") === "true"),
      lists: [...map.querySelectorAll(".ggroup")].every((g) => g.querySelector(":scope > ol.gstops > li.gstop")),
      states: stops.map(state).join(","), stateWords: stops.map((s) => s.querySelector(".gstate").textContent).join(","),
      current: stops.filter((s) => s.getAttribute("aria-current") === "step").map((s) => s.dataset.n).join(),
      titles: map.querySelectorAll("[title]").length, imgs: map.querySelectorAll("[role=img], img, svg").length,
      dots: [...map.querySelectorAll(".gdot")].every((d) => d.getAttribute("aria-hidden") === "true"),
      firstStop: [...stops[0].querySelectorAll(".gstop-b p")].map((x) => x.textContent.replace(/\s+/g, " ").trim()).join(" / "),
      bar: { role: bar.getAttribute("role"), now: bar.getAttribute("aria-valuenow"), max: bar.getAttribute("aria-valuemax"), text: bar.getAttribute("aria-valuetext") },
      boxTab: box.getAttribute("tabindex"), boxLabel: box.getAttribute("aria-label"), scrolls: box.scrollHeight > box.clientHeight,
      nextInView: nb.top >= bb.top - 1 && nb.bottom <= bb.bottom + 1,
      lineInView: map.querySelector(".gmap-line").getBoundingClientRect().top >= cr.top,
      contrast: { laterHead: pair(later.querySelector(".gstop-h b")), laterState: pair(later.querySelector(".gstate")),
        laterText: pair(later.querySelector(".gstop-t, .gstop-f")), laterDot: pair(later.querySelector(".gdot")),
        nextText: pair(next.querySelector(".gstop-t, .gstop-f")), nextState: pair(next.querySelector(".gstate")),
        doneState: pair(done.querySelector(".gstate")), doneText: pair(done.querySelector(".gstop-t, .gstop-f")),
        after: map.querySelector(".gmap-after") ? pair(map.querySelector(".gmap-after")) : null,
        lineNext: pair(map.querySelector(".gmap-line span")) },
      cardIn: cr.left >= 0 && cr.right <= document.documentElement.clientWidth + 0.5 && cr.top >= 0 && cr.bottom <= innerHeight + 0.5,
      sideways: document.documentElement.scrollWidth - document.documentElement.clientWidth,
      boxSideways: box.scrollWidth - box.clientWidth,
      after: (map.querySelector(".gmap-after") || {}).textContent || "",
    };
  });
  ok(full.role === "dialog" && full.label === TEXTS.labels.guide && full.guide === "guide.map" && full.mapRole !== "img" && full.mapLabel === TEXTS.labels.guide,
    `[${vp.name}] the map dialog: ${JSON.stringify({ role: full.role, label: full.label, mapRole: full.mapRole })}`);
  ok(full.line.includes(`Kynningaráfangi 5 af ${m.m}`) && full.line.includes("Næst: Lýsingarorð") && full.lineInView,
    `[${vp.name}] the map does not say "Kynningaráfangi N af M" and what comes next: "${full.line}"`);
  ok(full.road === "OL" && full.groups >= 10 && full.lists && full.heads[0] === "Nafnorð" && full.heads[1] === "Lýsingarorð" && full.headIcons,
    `[${vp.name}] the map is not lists of stops under a heading per flokkur: ${JSON.stringify({ road: full.road, groups: full.groups, heads: full.heads })}`);
  const want = Array.from({ length: m.m }, (_, i) => (i < 4 ? "done" : i === 4 ? "next" : "later"));
  ok(full.states === want.join(","), `[${vp.name}] the stops' states are wrong: ${full.states}`);
  ok(full.stateWords === want.map((s) => ({ done: TEXTS.map.done, next: TEXTS.map.now, later: TEXTS.map.later }[s])).join(","),
    `[${vp.name}] a stop does not say its state in words: ${full.stateWords}`);
  ok(full.current === "5", `[${vp.name}] exactly the next stop should be aria-current="step" (got ${full.current})`);
  ok(full.titles === 0 && full.imgs === 0 && full.dots, `[${vp.name}] the map says something by title, image or an unhidden decoration only: ${JSON.stringify({ titles: full.titles, imgs: full.imgs, dots: full.dots })}`);
  ok(/^Kynningaráfangi 1 Lokið \/ Ný tegund spurninga: .+ \/ Nýtt í forritinu: ./.test(full.firstStop), `[${vp.name}] a stop does not name its question type and its feature in text: "${full.firstStop}"`);
  ok(full.bar.role === "progressbar" && full.bar.now === "4" && full.bar.max === String(m.m) && full.bar.text === `4 af ${m.m} kynningaráföngum lokið`,
    `[${vp.name}] the progress bar is not labelled: ${JSON.stringify(full.bar)}`);
  ok(full.boxTab === "0" && full.boxLabel && full.scrolls && full.nextInView, `[${vp.name}] the road's box should scroll, be reachable by keyboard and open at the next stop: ${JSON.stringify({ tab: full.boxTab, scrolls: full.scrolls, next: full.nextInView })}`);
  for (const [what, pr] of Object.entries(full.contrast)) {
    if (!pr) continue;
    const c = contrast(pr[0], pr[1]);
    ok(c >= 4.5, `[${vp.name}] map contrast, ${what}: ${c.toFixed(2)}:1 (${pr[0]} on ${pr[1]}) — WCAG AA wants 4.5:1`);
  }
  ok(full.cardIn && full.sideways <= 0 && full.boxSideways <= 0, `[${vp.name}] the map hangs out of the window or scrolls sideways: ${JSON.stringify({ cardIn: full.cardIn, sideways: full.sideways, box: full.boxSideways })}`);
  ok(full.after === TEXTS.map.after, `[${vp.name}] the map does not say what comes after the last stop`);
  await shot(page, vp, "map-full");

  /* keyboard: Tab reaches the road's box and it scrolls with the keys */
  const reach = [];
  for (let i = 0; i < 4; i++) { await page.keyboard.press("Tab"); reach.push(await page.evaluate(() => document.activeElement.className)); }
  ok(reach.some((c) => /gmapbox/.test(c)), `[${vp.name}] Tab does not reach the road: ${reach.join(" | ")}`);
  await page.focus("#guide .gmapbox");
  const y0 = await page.evaluate(() => document.querySelector("#guide .gmapbox").scrollTop);
  await page.keyboard.press("End");
  await sleep(150);
  const y1 = await page.evaluate(() => document.querySelector("#guide .gmapbox").scrollTop);
  ok(y1 > y0, `[${vp.name}] the road does not scroll with the keyboard (${y0} → ${y1})`);
  await shot(page, vp, "map-full-end");
  await page.keyboard.press("Escape");
  await sleep(50);
  ok(await page.evaluate(() => !document.getElementById("guide") && document.activeElement.classList.contains("gmini")),
    `[${vp.name}] after the map closes the focus is not back on the compact map`);

  /* a new pupil, and a finished one */
  await mountMini(page, 8, 0);
  ok(await page.evaluate(() => document.querySelector(".gmini-line").textContent.includes("Kynningaráfangi 1 af") &&
      document.querySelector(".gmini .gbar i").getBoundingClientRect().width === 0), `[${vp.name}] a new pupil's compact map is not at "Kynningaráfangi 1" with an empty bar`);
  await mountMini(page, 8, m.m);
  page.evaluate(() => { window.FALLASKOLI.guidePreview.showMap(); });
  await page.waitForSelector("#guide .gmap");
  const fin = await page.evaluate(() => ({ line: document.querySelector("#guide .gmap-line").textContent, cur: document.querySelectorAll("#guide [aria-current]").length,
    done: document.querySelectorAll("#guide .gstop.is-done").length, all: document.querySelectorAll("#guide .gstop").length,
    cls: document.querySelector("#guide .gmap").classList.contains("is-finished") }));
  ok(fin.line.includes(TEXTS.map.finished) && fin.line.includes(TEXTS.labels.newToday) && fin.cur === 0 && fin.done === fin.all && fin.cls,
    `[${vp.name}] the finished map: ${JSON.stringify(fin)}`);
  await sleep(300);
  await shot(page, vp, "map-finished");
  await page.keyboard.press("Escape");

  /* on a page of its own (no dialog): the whole road, labelled, nothing sideways */
  const own = await page.evaluate(() => {
    const P = window.FALLASKOLI.guidePreview;
    P.set(9, 3);
    const el = window.FALLASKOLI.guide.mapElement(P.path, P.standing, { level: 2 });
    const host = document.createElement("div");
    host.id = "ownmap"; host.style.cssText = "background:#fff;padding:12px";
    document.querySelector("#view-practice").prepend(host);
    host.appendChild(el);
    const r = { h2: el.querySelector("h2.gmap-title").textContent, labelled: el.getAttribute("aria-labelledby") === el.querySelector("h2").id,
      box: !!el.querySelector(".gmapbox"), roadLabel: el.querySelector(".groad").getAttribute("aria-label"),
      sideways: document.documentElement.scrollWidth - document.documentElement.clientWidth,
      wide: el.getBoundingClientRect().right <= document.documentElement.clientWidth + 0.5, stops: el.querySelectorAll(".gstop").length, m: P.path.m };
    host.remove();
    return r;
  });
  ok(own.h2 === TEXTS.labels.guide && own.labelled && !own.box && own.roadLabel === TEXTS.map.road && own.stops === own.m && own.sideways <= 0 && own.wide,
    `[${vp.name}] the map on a page of its own: ${JSON.stringify(own)}`);
  await ctx.close();
}

/* ============ 5. play: one after another ============ */

for (const vp of [DESK, PHONE]) {
  const { ctx, page } = await pupil(vp);
  await toRest(page);
  await page.evaluate(() => {
    const A = window.FALLASKOLI, P = A.guidePreview;
    document.getElementById("runstart").focus();
    window.__log = [];
    window.__p1 = A.guide.play([
      { kind: "card", title: "Fyrst", text: "Spjald." },
      { kind: "spotlight", target: "tab.map", title: "Eitt", text: "A." },
      { kind: "spotlight", target: "tab.lessons", title: "Tvö", text: "B." },
      { kind: "map", path: P.path, standing: P.standing, title: "Kortið" },
      { kind: "spotlight", target: "practice.today", title: "Þrjú", text: "C." },
    ]).then((r) => { window.__log.push("p1"); return r; });
    /* asked for while the first is showing: it waits */
    window.__p2 = A.guide.play([{ kind: "card", title: "Seinna spilið", text: "D." }]).then((r) => { window.__log.push("p2"); return r; });
    window.__p3 = A.guide.card({ title: "Stakt spjald", text: "E." }).then((r) => { window.__log.push("p3"); return r; });
  });
  const title = () => page.evaluate(() => { const h = document.querySelector("#guide [role=dialog] h2"); return h ? h.textContent : null; });
  const dialogs = () => page.evaluate(() => document.querySelectorAll("#guide [role=dialog]").length);
  const press = () => page.evaluate(() => document.querySelector("#guide .gnext").click());
  const seen = [];
  for (let i = 0; i < 5; i++) {
    await page.waitForSelector("#guide [role=dialog]");
    await sleep(30);
    const t = await title();
    seen.push(t);
    ok((await dialogs()) === 1, `[${vp.name}] play: more than one thing is showing at "${t}"`);
    if (t === "Eitt" || t === "Tvö" || t === "Þrjú") {
      const cnt = await page.evaluate(() => (document.querySelector("#guide .geyebrow b") || {}).textContent || "");
      ok(cnt === `${["Eitt", "Tvö", "Þrjú"].indexOf(t) + 1} af 3`, `[${vp.name}] play: a run of spotlights should count itself (at "${t}": "${cnt}")`);
    }
    if (t === "Eitt") await page.evaluate(() => { document.querySelector("#guide .gring").dataset.mark = "p"; });
    if (t === "Tvö") ok(await page.evaluate(() => document.querySelector("#guide .gring").dataset.mark === "p"), `[${vp.name}] play: the ring should glide from one spotlight to the next, not be made anew`);
    if (t === "Kortið") ok(await page.evaluate(() => !document.querySelector("#guide .gring") && !!document.querySelector("#guide .gmap")), `[${vp.name}] play: the map beat still has a ring, or no map`);
    ok((await page.evaluate(() => window.__log.length)) === 0, `[${vp.name}] play: something resolved before its turn at "${t}"`);
    await press();
  }
  ok(seen.join(",") === "Fyrst,Eitt,Tvö,Kortið,Þrjú", `[${vp.name}] play: the beats did not come in order: ${seen.join(",")}`);
  const r1 = await page.evaluate(() => window.__p1);
  ok(r1.done === true && r1.at === 5 && r1.results.length === 5 && r1.results.every((x) => x.how === "next"), `[${vp.name}] play: the result of a play played through: ${JSON.stringify(r1)}`);
  /* the second play only now */
  await page.waitForSelector("#guide [role=dialog]");
  ok((await title()) === "Seinna spilið" && (await page.evaluate(() => window.__log.join())) === "p1", `[${vp.name}] play: the second play did not wait for the first`);
  await page.keyboard.press("Escape");
  const r2 = await page.evaluate(() => window.__p2);
  ok(r2.done === false && r2.at === 0 && r2.how === "closed", `[${vp.name}] play: a closed beat should end the play: ${JSON.stringify(r2)}`);
  await page.waitForSelector("#guide [role=dialog]");
  ok((await title()) === "Stakt spjald", `[${vp.name}] play: a card asked for meanwhile did not wait its turn`);
  await press();
  await page.evaluate(() => window.__p3);
  const end = await page.evaluate(() => ({ root: !!document.getElementById("guide"), busy: window.FALLASKOLI.guide.busy(),
    focus: document.activeElement && document.activeElement.id, inert: document.querySelector(".wrap").inert, log: window.__log.join() }));
  ok(!end.root && !end.busy && !end.inert && end.log === "p1,p2,p3", `[${vp.name}] play: after everything, something is left: ${JSON.stringify(end)}`);
  ok(end.focus === "runstart", `[${vp.name}] play: the focus did not return (now #${end.focus})`);

  /* closing in the middle stops the rest; close() does the same from outside */
  page.evaluate(() => {
    window.__p4 = window.FALLASKOLI.guide.play([
      { kind: "spotlight", target: "tab.map", title: "Eitt", text: "A." },
      { kind: "card", title: "Kemur ekki", text: "B." }]);
  });
  await page.waitForSelector("#guide .gtip");
  await page.evaluate(() => window.FALLASKOLI.guide.close());
  const r4 = await page.evaluate(() => window.__p4);
  await sleep(50);
  ok(r4.done === false && r4.at === 0 && !(await page.$("#guide")), `[${vp.name}] play: close() should end the play at once: ${JSON.stringify(r4)}`);
  const empty = await page.evaluate(() => window.FALLASKOLI.guide.play([]));
  ok(empty.done === true && !(await page.$("#guide")), `[${vp.name}] play: an empty play should resolve at once`);
  await ctx.close();
}

/* ============ 6. the preview entry, and a pupil's page without it ============ */
{
  const { ctx, page } = await pupil(DESK);
  await page.evaluate(() => { document.querySelector(".gpv").hidden = false; });
  const pv = await page.evaluate(() => ({ panel: !!document.querySelector(".gpv"), tools: document.querySelectorAll(".gpv-tools button").length,
    home: !document.querySelector(".gpv-home"), years: document.querySelectorAll(".gpv select")[0].options.length }));
  ok(pv.panel && pv.tools === 3 && pv.home && pv.years === 3, `the preview panel: ${JSON.stringify(pv)}`);
  /* "a spotlight on each declared target in turn" */
  await page.evaluate(() => [...document.querySelectorAll(".gpv-tools button")][1].click());
  const titles = [];
  for (let i = 0; i < FEATURES.length; i++) {
    await page.waitForSelector("#guide [role=dialog]");
    titles.push(await page.evaluate(() => document.querySelector("#guide [role=dialog] h2").textContent));
    await page.evaluate(() => document.querySelector("#guide .gnext").click());
    await sleep(15);
  }
  ok(titles.join("|") === FEATURES.map((f) => TEXTS.features[f.id].nm).join("|"), `the preview does not show a spotlight for every feature, in order: ${titles.length} of ${FEATURES.length}`);
  await sleep(60);
  ok(!(await page.$("#guide")), "the preview's run of spotlights left something on the screen");
  await page.evaluate(() => [...document.querySelectorAll(".gpv-tools button")][2].click());
  await page.waitForSelector("#guide .gcard .gpreview .card");
  await page.keyboard.press("Escape");
  await ctx.close();
}
{
  /* On a phone the panel folds to a small chip (review nit: unfolded it
     covers about a third of a 390 px screen), and unfolds again. */
  const { ctx, page } = await pupil(PHONE);
  await page.evaluate(() => { document.querySelector(".gpv").hidden = false; });
  const area = () => page.evaluate(() => { const r = document.querySelector(".gpv").getBoundingClientRect(); return { w: r.width, h: r.height, share: (r.width * r.height) / (innerWidth * innerHeight) }; });
  const open = await area();
  await page.click(".gpv-fold");
  await sleep(50);
  const chip = await area();
  const said = await page.evaluate(() => ({ fold: document.querySelector(".gpv-fold").textContent, exp: document.querySelector(".gpv-fold").getAttribute("aria-expanded"),
    head: document.querySelector(".gpv-head b").innerText.trim() }));
  ok(chip.share < 0.03 && chip.w < 220 && chip.h < 52 && said.fold === "Stækka" && said.exp === "false" && said.head === "forskoðun",
    `folded, the preview panel is a small chip: ${JSON.stringify({ open, chip, said })}`);
  if (process.env.GUIDE_SHOTS) await page.screenshot({ path: `${process.env.GUIDE_SHOTS}/390-preview-chip.png` });
  await page.click(".gpv-fold");
  await sleep(50);
  const again = await area();
  ok(Math.abs(again.h - open.h) < 2 && await page.evaluate(() => document.querySelector(".gpv-fold").getAttribute("aria-expanded")) === "true",
    `unfolded, it is the whole panel again: ${JSON.stringify(again)}`);
  await ctx.close();
}
{
  /* A page whose first run is switched off (as every test about something
     else switches it): nothing of the player shows. What a new pupil meets
     is held by tools/guide-flow-test.mjs. */
  const ctx = await browser.createBrowserContext();
  const page = await ctx.newPage();
  page.on("pageerror", (e) => problems.push(`[plain] pageerror: ${e.message}`));
  await page.setViewport({ width: 1280, height: 900 });
  await page.evaluateOnNewDocument(() => { window.FALLASKOLI_NO_GUIDE = true; });
  await page.goto(FILE, { waitUntil: "domcontentloaded" });
  await page.waitForFunction("window.FALLASKOLI && window.FALLASKOLI.guide && document.querySelector('#task .card')", { timeout: 20000 });
  await sleep(200);
  const plain = await page.evaluate(() => ({ guide: !!document.getElementById("guide"), panel: !!document.querySelector(".gpv"),
    mini: !!document.querySelector(".gmini, .gmap"), record: window.FALLASKOLI.S.guide,
    preview: window.FALLASKOLI.guidePreview.shown || !!window.FALLASKOLI.guidePreview.active,
    busy: window.FALLASKOLI.guide.busy(),
    /* …and nothing of the controls: no record of the guide, no administrator (#285). */
    controls: document.getElementById("guide-controls").childElementCount }));
  ok(!plain.guide && !plain.panel && !plain.mini && !plain.preview && !plain.busy, `without ?guide=preview something of the player is on a pupil's page: ${JSON.stringify(plain)}`);
  ok(plain.controls === 0, "a pupil with no record of the guide has something of it at the bottom of Stillingar");
  ok(plain.record === null, "with the first run switched off a new pupil was still put on the guide");
  await ctx.close();
}

/* ============ 7. the administrator's preview: a throwaway pupil (#285) ============ */

/** Everything the browser has saved, as one string. */
const savedNow = (page) => page.evaluate(() => JSON.stringify(Object.keys(localStorage).sort().map((k) => [k, localStorage.getItem(k)])));

for (const vp of [DESK, PHONE]) {
  const { ctx, page } = await pupil(vp);
  await toRest(page);
  await page.evaluate(() => { document.querySelector(".gpv").hidden = false; });
  /* Real progress, saved: this is what must come through untouched. */
  await page.evaluate(async () => { const A = window.FALLASKOLI; A.S.xp = 77; A.S.goal = 23; await A.save(true); });
  const before = await savedNow(page);
  ok(before.includes('\\"xp\\":77'), `[${vp.name}] preview: the real progress was not saved to begin with`);

  const pts = await page.evaluate(() => window.FALLASKOLI.guidePreview.points(8));
  await page.select(".gpv select[aria-label='Bekkur']", "8");
  const opts = await page.evaluate(() => [...document.querySelector(".gpv-point").options].map((o) => o.textContent));
  ok(opts.length === pts.max + 1 && opts[0] === `Kynningaráfangi 1 af ${pts.m}` && opts[pts.m] === `Ný tegund í dag, 1. hópur af ${pts.extra}` && /Allt komið/.test(opts[pts.max]),
    `[${vp.name}] preview: the points of year 8 are not 0…${pts.max}: ${opts.length}, "${opts[0]}", "${opts[pts.m]}", "${opts[pts.max]}"`);
  await page.select(".gpv-point", "4");
  await shot(page, vp, "preview-panel");
  await page.click(".gpv-enter");
  await page.waitForFunction("window.FALLASKOLI.guidePreview.active", { timeout: 10000 });
  const on = await page.evaluate(() => {
    const A = window.FALLASKOLI, P = A.guidePreview;
    A.openView("practice");
    return { active: P.active, xp: A.S.xp, guide: !!A.S.guide, met: Object.keys(A.S.guide.done).length, told: Object.keys(A.S.guide.told).length,
      open: A.S.guide.open, panelOn: document.querySelector(".gpv").classList.contains("is-on"), status: document.querySelector(".gpv-status").textContent,
      play: !document.querySelector(".gpv-play").hidden, leave: !document.querySelector(".gpv-leave").hidden,
      topics: [...document.querySelectorAll("#task [data-topic]")].map((b) => b.dataset.topic),
      sideways: document.documentElement.scrollWidth - document.documentElement.clientWidth };
  });
  ok(on.active && on.active.year === 8 && on.active.n === 4 && on.active.m === pts.m && on.xp === 0 && on.guide && on.met >= 4 && on.told >= 4 && !on.open,
    `[${vp.name}] preview: the program does not hold a year-8 pupil four sittings in: ${JSON.stringify(on)}`);
  ok(on.panelOn && on.status.includes("8. bekkur") && on.status.includes(`Kynningaráfangi 5 af ${pts.m}`) && on.status.includes("Ekkert vistast") && on.play && on.leave,
    `[${vp.name}] preview: the panel does not say whose progress is on the screen: ${JSON.stringify(on)}`);
  /* The gate is that pupil's: only the flokkar met so far can be picked. */
  ok(on.topics.includes("nafnord") && !on.topics.includes("fallstjorn") && !on.topics.includes("stafsetning"),
    `[${vp.name}] preview: the picker is not the throwaway pupil's: ${on.topics.join(",")}`);
  ok(on.sideways <= 0, `[${vp.name}] preview: the page scrolls sideways by ${on.sideways}px with the panel up`);
  await page.evaluate(() => scrollTo(0, 0));
  await shot(page, vp, "preview-on");

  /* The sitting that is next can be played, from its first beat as a pupil
     has it (the moment before, the Lesefni offer), then its new types first. */
  await page.click(".gpv-play");
  const beforeBeats = [];
  for (let k = 0; k < 40 && !(await page.evaluate(() => !!(window.FALLASKOLI.run && window.FALLASKOLI.cur))); k++) {
    const t = await page.evaluate(() => { const d = document.querySelector("#guide [role=dialog]"); return d ? (d.querySelector("h2") || {}).textContent || "?" : null; });
    if (t) { if (!beforeBeats.includes(t)) beforeBeats.push(t); await page.evaluate(() => { const b = document.querySelector("#guide .galt") || document.querySelector("#guide .gnext"); if (b) b.click(); }); }
    await sleep(200);
  }
  await page.waitForFunction("window.FALLASKOLI.run && window.FALLASKOLI.cur", { timeout: 10000 });
  ok(beforeBeats.includes(TEXTS.features.annad_taekifaeri.nm),
    `[${vp.name}] preview: "Spila næsta kynningaráfanga" did not play sitting 5's moment before (Annað tækifæri): ${JSON.stringify(beforeBeats)}`);
  const run = await page.evaluate(() => { const A = window.FALLASKOLI; return { topic: A.run.topic, n: A.run.guide && A.run.guide.n, kind: A.run.guide && A.run.guide.kind,
    types: A.run.guide ? A.run.guide.types : [], cur: A.cur.typeId }; });
  ok(run.topic === "leid" && run.kind === "sitting" && run.n === 5 && run.types.length >= 1 && run.types.includes(run.cur),
    `[${vp.name}] preview: "Spila næsta kynningaráfanga" did not start sitting 5 with its new type first: ${JSON.stringify(run)}`);
  /* Whatever the program saves meanwhile, nothing reaches the storage. */
  await page.evaluate(async () => { const A = window.FALLASKOLI; A.S.xp = 5; A.S.lastActive = "2030-01-01"; await A.save(true); await A.save(); });
  await sleep(700);
  ok((await savedNow(page)) === before, `[${vp.name}] preview: something was saved while the throwaway pupil was on`);

  /* Moved to another point without leaving: Ný tegund í dag, year 9. */
  const p9 = await page.evaluate(() => window.FALLASKOLI.guidePreview.points(9));
  const moved = await page.evaluate(async (n) => { const A = window.FALLASKOLI; const r = await A.guidePreview.enter(9, n);
    return { r, run: !!A.run, status: document.querySelector(".gpv-status").textContent }; }, p9.m + 1);
  ok(moved.r.ok && moved.r.year === 9 && moved.r.extra === 1 && !moved.run && moved.status.includes("9. bekkur") && moved.status.includes("Ný tegund í dag, 2. hópur"),
    `[${vp.name}] preview: moving to a day of Ný tegund í dag: ${JSON.stringify(moved)}`);
  await page.click(".gpv-play");
  await page.waitForFunction("window.FALLASKOLI.run && window.FALLASKOLI.cur", { timeout: 10000 });
  const day = await page.evaluate(() => { const A = window.FALLASKOLI; return { topic: A.run.topic, kind: A.run.guide && A.run.guide.kind, types: A.run.guide ? A.run.guide.types.length : 0 }; });
  ok(day.topic === "blandad" && day.kind === "today" && day.types >= 1, `[${vp.name}] preview: past the guided part "Spila næstu lotu" should carry Ný tegund í dag: ${JSON.stringify(day)}`);
  const bad = await page.evaluate(() => window.FALLASKOLI.guidePreview.enter(7, 0));
  ok(bad.ok === false && bad.why === "year", `[${vp.name}] preview: a year that does not exist: ${JSON.stringify(bad)}`);

  /* Leaving: the real progress is back, exactly, and saving works again. */
  await page.click(".gpv-leave");
  const off = await page.evaluate(async () => {
    const A = window.FALLASKOLI;
    return { active: A.guidePreview.active, xp: A.S.xp, goal: A.S.goal, guide: A.S.guide, last: A.S.lastActive, run: !!A.run,
      panelOn: document.querySelector(".gpv").classList.contains("is-on"), leave: document.querySelector(".gpv-leave").hidden,
      card: !!document.querySelector("#task .card") };
  });
  ok(off.active === null && off.xp === 77 && off.goal === 23 && off.guide === null && off.last !== "2030-01-01" && !off.run && !off.panelOn && off.leave && off.card,
    `[${vp.name}] preview: leaving did not restore the real progress: ${JSON.stringify(off)}`);
  ok((await savedNow(page)) === before, `[${vp.name}] preview: the saved progress changed across the preview`);
  ok(await page.evaluate(() => window.FALLASKOLI.guidePreview.leave()) === false, `[${vp.name}] preview: leave() with nothing on should say so`);
  await page.evaluate(async () => { const A = window.FALLASKOLI; A.S.xp = 78; await A.save(true); });
  ok((await savedNow(page)).includes('\\"xp\\":78'), `[${vp.name}] preview: after leaving, the real progress is no longer saved`);

  /* A page reloaded in the middle of a preview starts from what is saved. */
  await page.evaluate(() => window.FALLASKOLI.guidePreview.enter(10, 3));
  await page.reload({ waitUntil: "domcontentloaded" });
  await page.waitForFunction("window.FALLASKOLI && window.FALLASKOLI.sess && document.querySelector('#task .card')", { timeout: 20000 });
  const again = await page.evaluate(() => ({ xp: window.FALLASKOLI.S.xp, guide: window.FALLASKOLI.S.guide, active: window.FALLASKOLI.guidePreview.active }));
  ok(again.xp === 78 && again.guide === null && again.active === null, `[${vp.name}] preview: a reload did not come back to the real progress: ${JSON.stringify(again)}`);
  /* Closing the panel leaves a preview that is on. */
  await page.evaluate(() => window.FALLASKOLI.guidePreview.enter(8, 1));
  await page.evaluate(() => document.querySelector(".gpv-shut").click());
  const shut = await page.evaluate(() => ({ panel: !!document.querySelector(".gpv"), home: false, active: window.FALLASKOLI.guidePreview.active, xp: window.FALLASKOLI.S.xp }));
  ok(!shut.panel && !shut.home && shut.active === null && shut.xp === 78, `[${vp.name}] preview: closing the panel should end the preview: ${JSON.stringify(shut)}`);
  await ctx.close();
}

/* ============ 7b. the preview shows what a pupil sees (review I3) ============
   The throwaway pupil meets the guide exactly as a pupil does: the welcome
   at point 0, an explanation fired by an event, a classmate's challenge
   held back until Einvígi is open, the closing card after the last sitting.
   Only saving is off (section 7). */

/** What the player shows now: { kind, title } or null. */
const beatNow = (page) => page.evaluate(() => {
  const d = document.querySelector("#guide [role=dialog]");
  if (!d) return null;
  const h = d.querySelector("h2");
  return { kind: d.classList.contains("gtip") ? "spotlight" : d.dataset.kind || "card", title: h ? h.textContent.trim() : "" };
});
/** Wait for a beat whose title is `title`, pressing on through others. */
async function waitTitle(page, title, ms = 8000) {
  const end = Date.now() + ms;
  const seen = [];
  while (Date.now() < end) {
    const b = await beatNow(page);
    if (b && b.title === title) return { ok: true, seen };
    if (b && !seen.includes(b.title)) seen.push(b.title);
    await sleep(120);
  }
  return { ok: false, seen };
}
const putAway = async (page) => { for (let i = 0; i < 20 && (await beatNow(page)); i++) { await page.keyboard.press("Escape"); await sleep(150); } };

for (const vp of [DESK, PHONE]) {
  const { ctx, page } = await pupil(vp);
  await toRest(page);
  ok(!(await beatNow(page)), `[${vp.name}] preview: the tester's own page is welcomed: the panel would be covered`);

  /* Point 0: the welcome, as a new pupil has it. */
  await page.evaluate(() => window.FALLASKOLI.guidePreview.enter(8, 0));
  let w = await waitTitle(page, TEXTS.welcome.title);
  ok(w.ok, `[${vp.name}] preview at point 0: the welcome does not play (saw ${JSON.stringify(w.seen)})`);
  await sleep(400);                       // the card has faded in
  await shot(page, vp, "preview-welcome");
  await putAway(page);

  /* An event fires its explanation: a wrong case in sitting 4 is the first
     Annað tækifæri. */
  await page.evaluate(() => window.FALLASKOLI.guidePreview.enter(8, 3));
  await putAway(page);
  await toRest(page);
  const told0 = await page.evaluate(() => Object.keys(window.FALLASKOLI.S.guide.told));
  ok(!told0.includes("feature:annad_taekifaeri"), `[${vp.name}] preview: Annað tækifæri is already explained at point 3`);
  ok(await nounCloze(page), `[${vp.name}] preview: no noun cloze could be put on the board`);
  await wrongCase(page);
  w = await waitTitle(page, TEXTS.features.annad_taekifaeri.nm);
  ok(w.ok, `[${vp.name}] preview: the first second try does not fire its explanation (saw ${JSON.stringify(w.seen)})`);
  await putAway(page);
  ok((await page.evaluate(() => Object.keys(window.FALLASKOLI.S.guide.told))).includes("feature:annad_taekifaeri"),
    `[${vp.name}] preview: the explanation fired by the event is not written down`);

  /* A classmate's challenge before Einvígi is open: kept underneath, not shown. */
  await page.evaluate(() => window.FALLASKOLI.guidePreview.enter(8, 1));
  await putAway(page);
  await toRest(page);
  await page.evaluate(async () => {
    const A = window.FALLASKOLI;
    const was = A.server;
    A.server = {
      duels: async () => ({ duels: [{ id: "d1", status: "open", mine: null, n: 10, topic: "nafnord", challenger: false,
        opponent: { id: "u2", name: "Anna" }, deadline: Date.now() + 86400000, handicap: { mine: 0, theirs: 0 } }] }),
      teamDuels: async () => ({ duels: [] }),
    };
    try { await A.loadDuels(); } finally { A.server = was; }
  });
  await sleep(400);
  const bar = await page.evaluate(() => { const e = document.getElementById("duelbar"); return e && !e.hidden ? e.textContent : ""; });
  ok(!/skorar á þig/.test(bar), `[${vp.name}] preview: a classmate's challenge is on the screen before Einvígi is open: ${bar.trim().slice(0, 80)}`);

  /* A point past the year and the first rounds of pointers: at rest nothing
     comes that a pupil standing there has already had (the year again). */
  await page.evaluate(() => window.FALLASKOLI.guidePreview.enter(8, 12));
  await toRest(page);
  await sleep(700);
  const quiet = await beatNow(page);
  ok(!quiet, `[${vp.name}] preview at point 12: at rest something a pupil there has had already: ${JSON.stringify(quiet)}`);
  await putAway(page);

  /* After the last sitting: the closing card at rest. */
  const m = await page.evaluate(() => window.FALLASKOLI.guidePreview.points(8).m);
  await page.evaluate((n) => window.FALLASKOLI.guidePreview.enter(8, n), m);
  w = await waitTitle(page, TEXTS.closing.title);
  ok(w.ok, `[${vp.name}] preview after the last sitting: no closing card (saw ${JSON.stringify(w.seen)})`);
  await sleep(400);                       // the card has faded in
  await shot(page, vp, "preview-closing");
  await putAway(page);
  /* A day of Ný tegund í dag: the closing has been shown; the day's line is on the home screen. */
  await page.evaluate((n) => window.FALLASKOLI.guidePreview.enter(8, n), m + 2);
  await toRest(page);
  await sleep(700);
  const day3 = { beat: await beatNow(page), line: await page.evaluate(() => (document.getElementById("newtoday") || {}).textContent || "") };
  ok(!day3.beat && day3.line.length > 10, `[${vp.name}] preview on day 3 of Ný tegund í dag: ${JSON.stringify(day3)}`);
  await putAway(page);
  await page.evaluate(() => window.FALLASKOLI.guidePreview.leave());
  await ctx.close();
}

/* ============ 8. "Opna allt efni núna": the pupil's way out, behind two warnings (#285) ============ */

for (const vp of [DESK, PHONE]) {
  const { ctx, page } = await pupil(vp, { plain: true });
  await toRest(page);
  const B = TEXTS.control.bypass;
  /* No record: nothing. Then a pupil on the guide, as `startGuide` makes one. */
  await page.evaluate(() => window.FALLASKOLI.openView("settings"));
  ok(!(await page.$("#guide-bypass")), `[${vp.name}] bypass: offered to a pupil with no record of the guide`);
  const today = await page.evaluate(async () => {
    const A = window.FALLASKOLI;
    const d = new Date(), day = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
    A.S.guide = { on: true, from: day, done: {}, told: {}, last: null, open: null };
    A.reloadPolicy();
    await A.save(true);
    A.openView("practice"); A.next();
    return day;
  });
  const topics = () => page.evaluate(() => [...document.querySelectorAll("#task [data-topic]")].map((b) => b.dataset.topic));
  const held = await topics();
  ok(held.length <= 1, `[${vp.name}] bypass: a pupil on the guide with nothing met can pick ${held.join(",")}`);
  await page.evaluate(() => window.FALLASKOLI.openView("settings"));
  const link = await page.evaluate(() => {
    const b = document.getElementById("guide-bypass"), view = document.getElementById("view-settings");
    const r = b.getBoundingClientRect();
    const below = [...view.querySelectorAll("h2, button, details, input, select")].filter((x) => x !== b && x.checkVisibility() && x.getBoundingClientRect().height > 0 && x.getBoundingClientRect().top > r.top);
    const cs = getComputedStyle(b);
    return { text: b.textContent, below: below.length, last: view.lastElementChild.id, quiet: cs.borderTopWidth === "0px" && /rgba\(0, 0, 0, 0\)|transparent/.test(cs.backgroundColor),
      h: r.height, admin: !!document.getElementById("guide-preview-open") };
  });
  ok(link.text === B.link && link.below === 0 && link.last === "guide-controls" && link.quiet && !link.admin,
    `[${vp.name}] bypass: not a quiet link at the very bottom of Stillingar: ${JSON.stringify(link)}`);
  ok(vp.hasTouch ? link.h >= 28 : true, `[${vp.name}] bypass: the link is only ${link.h}px tall for a finger`);
  const before = await savedNow(page);
  const card = () => page.evaluate(() => {
    const d = document.querySelector("#guide [role=dialog]");
    if (!d) return null;
    const f = document.activeElement;
    return { title: d.querySelector("h2").textContent, text: [...d.querySelectorAll("p")].map((x) => x.textContent).join(" "),
      main: d.querySelector(".gnext").textContent, alt: d.querySelector(".galt").textContent, focus: f ? f.textContent : null,
      focusMain: f === d.querySelector(".gnext"), count: (d.querySelector(".geyebrow b") || {}).textContent || "",
      inside: d.getBoundingClientRect().left >= 0 && d.getBoundingClientRect().right <= innerWidth + 0.5 && d.getBoundingClientRect().bottom <= innerHeight + 0.5 };
  });
  const unchanged = async (what) => {
    await sleep(120);
    const now = await page.evaluate(() => ({ open: window.FALLASKOLI.S.guide.open, dialog: !!document.querySelector("#guide"), link: !!document.getElementById("guide-bypass"),
      focus: document.activeElement && document.activeElement.id }));
    ok(now.open === null && !now.dialog && now.link && (await savedNow(page)) === before, `[${vp.name}] bypass: ${what} changed something: ${JSON.stringify(now)}`);
    ok(now.focus === "guide-bypass", `[${vp.name}] bypass: after ${what} the focus is not back on the link (#${now.focus})`);
  };
  const openLink = async () => { await page.focus("#guide-bypass"); await page.keyboard.press("Enter"); await page.waitForSelector("#guide [role=dialog]"); await sleep(250); };
  const second = async () => { await page.evaluate(() => document.querySelector("#guide .galt").click());
    await page.waitForFunction((t) => { const h = document.querySelector("#guide [role=dialog] h2"); return h && h.textContent === t; }, {}, B.second.title); await sleep(250); };

  /* step 1: the fire hydrant, and what the guide gives; the main button keeps the guide */
  await openLink();
  const c1 = await card();
  ok(c1.title === B.first.title && c1.text.includes("brunahana") && c1.text.includes("Námsleiðinni") && c1.main === B.keep && c1.alt === B.first.go && c1.count === "1 af 2",
    `[${vp.name}] bypass: the first warning: ${JSON.stringify(c1)}`);
  ok(c1.focusMain && c1.inside, `[${vp.name}] bypass: on the first warning the focus is on "${c1.focus}", not on the button that keeps the guide (or the card is off the screen)`);
  await shot(page, vp, "bypass-step1");
  await page.keyboard.press("Escape");
  await unchanged("Escape at the first warning");
  await openLink();
  await page.keyboard.press("Enter");                    // the button with the focus
  await unchanged("Enter at the first warning");
  await openLink();
  await page.evaluate(() => document.querySelector("#guide .gclose, #guide [aria-label='Loka']")?.click());
  await sleep(100);
  if (await page.$("#guide")) await page.keyboard.press("Escape");
  await unchanged("closing the first warning");

  /* step 2: only if you have used the app before; everything opens at once */
  await openLink();
  await second();
  const c2 = await card();
  ok(c2.title === B.second.title && c2.text.includes("notað Fallaskóla áður") && c2.text.includes("allir flokkar, allar tegundir spurninga og allir hlutar forritsins") &&
    c2.main === B.keep && c2.alt === B.second.go && c2.count === "2 af 2", `[${vp.name}] bypass: the second warning: ${JSON.stringify(c2)}`);
  ok(c2.focusMain && c2.inside, `[${vp.name}] bypass: on the second warning the focus is on "${c2.focus}", not on the button that keeps the guide (or the card is off the screen)`);
  ok((await page.evaluate(() => window.FALLASKOLI.S.guide.open)) === null, `[${vp.name}] bypass: everything was opened before the second confirmation`);
  await shot(page, vp, "bypass-step2");
  await page.keyboard.press("Enter");
  await unchanged("Enter at the second warning");
  await openLink();
  await second();
  await page.keyboard.press("Escape");
  await unchanged("Escape at the second warning");

  /* both confirmed: everything opens, at once, saved */
  await openLink();
  await second();
  await page.evaluate(() => document.querySelector("#guide .galt").click());
  await page.waitForFunction("window.FALLASKOLI.S.guide.open", { timeout: 5000 });
  await sleep(300);
  const done = await page.evaluate(() => ({ open: window.FALLASKOLI.S.guide.open, link: !!document.getElementById("guide-bypass"), dialog: !!document.getElementById("guide"),
    note: (document.getElementById("guide-bypass-note") || {}).textContent || "", focus: document.activeElement && document.activeElement.id,
    record: Object.keys(window.FALLASKOLI.S.guide.done).length }));
  ok(done.open === today && !done.link && !done.dialog && done.note === B.done && done.focus === "guide-bypass-note",
    `[${vp.name}] bypass: after both confirmations: ${JSON.stringify(done)}`);
  ok((await savedNow(page)).includes(`\\"open\\":\\"${today}\\"`), `[${vp.name}] bypass: the opening was not saved`);
  await page.evaluate(() => { window.FALLASKOLI.openView("practice"); });
  const free = await topics();
  ok(free.length > 8 && free.includes("fallstjorn") && free.includes("blandad"), `[${vp.name}] bypass: everything is not open in the picker afterwards: ${free.join(",")}`);
  /* Put back by a teacher today (it arrives with the ceiling): held again,
     the link is gone and one calm line says why (she had opened everything). */
  const back = await page.evaluate((day) => { const A = window.FALLASKOLI; A.S.allowed = { ...(A.S.allowed || {}), guide: { back: day } }; A.reloadPolicy();
    A.next(); const n = document.querySelectorAll("#task [data-topic]").length; A.openView("settings");
    return { n, link: !!document.getElementById("guide-bypass"), held: (document.getElementById("guide-bypass-held") || {}).textContent || "" }; }, today);
  ok(back.n <= 1 && !back.link && back.held === B.held, `[${vp.name}] bypass: put back today: ${JSON.stringify(back)}`);
  /* It HOLDS (the owner's D6): on a later day, with an opening of her own dated later still, no link and nothing opened. */
  const later = await page.evaluate(() => { const A = window.FALLASKOLI; A.S.allowed.guide.back = "2020-01-01"; A.S.guide.open = "2999-12-31"; A.reloadPolicy(); A.openView("settings");
    return { link: !!document.getElementById("guide-bypass"), held: !!document.getElementById("guide-bypass-held") }; });
  ok(!later.link && later.held, `[${vp.name}] bypass: a teacher's "back" should hold whatever day the pupil's own opening has: ${JSON.stringify(later)}`);
  /* Let choose again by the teacher: the link is back, the line gone, nothing reopened by itself. */
  const freed = await page.evaluate((day) => { const A = window.FALLASKOLI; A.S.allowed.guide = { free: day }; A.S.guide.open = "2020-01-01"; A.reloadPolicy(); A.openView("settings");
    return { link: !!document.getElementById("guide-bypass"), held: !!document.getElementById("guide-bypass-held") }; }, today);
  ok(freed.link && !freed.held, `[${vp.name}] bypass: let choose again: ${JSON.stringify(freed)}`);
  await ctx.close();
}

await browser.close();

console.log(`\nguide test: ${checks} checks, ${problems.length} problem${problems.length === 1 ? "" : "s"}`);
for (const p of problems) console.log("  ✗ " + p);
process.exit(problems.length ? 1 : 0);
