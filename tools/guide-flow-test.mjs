/* Námsleiðin as a new pupil meets it (src/js/ui/sitting.js, #282), in a real
   browser, on the built file — at 390 px (a phone, touch) and at 1280 px.

   One brand-new pupil of year 8 is driven through the whole of it:

     * the first run: welcome → the year → the map of the journey → the
       first sitting. No placement round; `startGuide` has been called;
     * the home screen of a pupil on the guide: the compact map, ONE main
       button ("Kynningaráfangi N af M: flokkur"), free practice below it from what is
       open, and what is not open named with the sitting that opens it;
     * sittings 1–4, three beats each: the moment before (spotlights on the
       real screen), the offer of the flokkur's Lesefni page BOTH ways
       ("Lesa fyrst" and back, "Beint í æfingu"), the practice with the new
       types first and their worked example, "Kynningaráfangi N af M" in the line, the
       summary with one way on, the moment after where the result landed;
     * the first question's parts are pointed at, once;
     * a flokkur's first sitting places it;
     * leaving midway does not advance, and the sitting played again shows
       the worked example again; a poor result advances all the same;
     * the gate holds in free practice between sittings;
     * the map advances; the Færnikort says "Opnast í kynningaráfanga N" and "Nýr flokkur";
     * after a long break the next sitting says it is a refresher;
     * a pupil with progress from before the guide sees no guide, and a saved
       state with the old `tour` record loads.

   And the whole path, every kynningaráfangi to the closing card and Ný tegund í dag
   after it (`whole`), for a pupil of year 8 at both sizes, and of years 9
   and 10 (`whole9`, `whole10`: year 10 has 20 kynningaráfangar, with Setningafræði
   and Setningagerðir) at 1280 px; at 390 px too with `FLOW=all` or when
   named (`FLOW=whole10`, or one size: `FLOW=whole10@390`).

   Run with:  node tools/guide-flow-test.mjs [path/to/file.html]
   `BT_TRACE=1` prints every check; `FLOW_TIMES=1` how long each part took;
   `FLOW=firstScreen,flow` runs only those parts. `GUIDE_SHOTS=/some/folder` saves a
   picture of every screen of the flow at both sizes, to be looked at by a
   person: whether it is clear and good to look at is not something a check
   can say.
   Exit code 2: no Chromium, or no built file (skipped).                     */

import puppeteer from "puppeteer-core";
import path from "node:path";
import { existsSync, mkdirSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { htmlPath } from "../lib/version.mjs";
import { sleep } from "./lib.mjs";
import { TEXTS, LIMITS, QUESTION_PARTS } from "../src/js/core/guide-tuning.js";
import { FEATURES } from "../src/js/core/features.js";
import { momentId, computePath } from "../src/js/core/guide.js";
import { createPolicy, presetPolicy, sanitisePolicy } from "../src/js/core/policy.js";
import { blankState, fullPolicy, todayKey } from "../src/js/core/state.js";
import { SKILL_IDS } from "../src/js/core/skills.js";
import { catalogueEntry } from "../src/js/core/catalogue.js";
import { startGuide, standing } from "../src/js/core/guide-record.js";

const root = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const BUILT = process.argv[2] ? path.join(root, process.argv[2]) : htmlPath();
const FILE = "file://" + BUILT;
const CHROME = process.env.CHROME_PATH || "/usr/bin/google-chrome";
if (!existsSync(BUILT)) { console.error("No built file:", BUILT, "(run node tools/build.mjs first)"); process.exit(2); }
if (!existsSync(CHROME)) { console.error("Chrome not found:", CHROME, "(set CHROME_PATH)"); process.exit(2); }

const problems = [];
let checks = 0;
const TRACE = process.env.BT_TRACE === "1";
let where = "";
const ok = (cond, msg) => {
  checks++;
  if (TRACE) console.error(`  [${String(checks).padStart(3)}] ${cond ? "ok  " : "FAIL"} ${where} ${msg}`);
  if (!cond) problems.push(`${where} ${msg}`);
};
const SHOTS = process.env.GUIDE_SHOTS || null;
if (SHOTS) mkdirSync(SHOTS, { recursive: true });
const shot = async (page, vp, name) => {
  if (!SHOTS) return;
  await sleep(320);                       // the ring and the card have settled
  await page.screenshot({ path: path.join(SHOTS, `${vp.name}-${name}.png`) });
};

const browser = await puppeteer.launch({
  executablePath: CHROME, headless: "new",
  protocolTimeout: Number(process.env.BT_PROTOCOL_MS || 180000),
  args: ["--no-sandbox", "--disable-dev-shm-usage", "--allow-file-access-from-files"],
});

const PHONE = { name: "390", width: 390, height: 844, isMobile: true, hasTouch: true, deviceScaleFactor: 1 };
const DESK = { name: "1280", width: 1280, height: 900, isMobile: false, hasTouch: false, deviceScaleFactor: 1 };
const SEED = Number(process.env.SEED || 20250818);
const KEY = "fallaskoli.v5.local";

/** A browser of its own (its own storage). `saved`: progress put into the
    storage before the page loads. */
async function open(vp, { saved = null } = {}) {
  const ctx = await browser.createBrowserContext();
  const page = await ctx.newPage();
  page.on("pageerror", (e) => problems.push(`[${vp.name}] pageerror: ${e.message}`));
  page.on("console", (m) => {
    if (m.type() === "error" && !/favicon|fonts\.g|Failed to load resource/.test(m.text()))
      problems.push(`[${vp.name}] console.error: ${m.text()}`);
  });
  const { name: _name, ...viewport } = vp;
  await page.setViewport(viewport);
  await page.evaluateOnNewDocument((seed, key, saved) => {
    if (saved && !localStorage.getItem(key)) localStorage.setItem(key, saved);
    let s = seed >>> 0;
    Math.random = () => {
      s = (s + 0x6D2B79F5) >>> 0;
      let t = s;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }, SEED, KEY, saved);
  await page.goto(FILE, { waitUntil: "domcontentloaded" });
  await page.waitForFunction(
    "window.FALLASKOLI && window.FALLASKOLI.sess && window.FALLASKOLI.sitting && document.querySelector('#task .card')",
    { timeout: 20000 });
  return { ctx, page, vp };
}

/* ---------- what is on the screen ------------------------------------------------- */

const click = (page, sel) => page.evaluate((s) => {
  const el = document.querySelector(s);
  if (!el) throw new Error("nothing to click: " + s);
  el.click();
}, sel);
const text = (page, sel) => page.evaluate((s) => { const el = document.querySelector(s); return el ? el.textContent.replace(/\s+/g, " ").trim() : null; }, sel);
const shown = (page, sel) => page.evaluate((s) => {
  const el = document.querySelector(s);
  if (!el) return false;
  const r = el.getBoundingClientRect();
  return r.width > 0 && r.height > 0 && getComputedStyle(el).visibility !== "hidden";
}, sel);
const waitFor = async (page, fn, what, ms = 6000) => {
  try { await page.waitForFunction(fn, { timeout: ms }); return true; }
  catch { ok(false, `timed out waiting for ${what}`); return false; }
};
/** What the player is showing: null, or { kind, title, text, count, ring }. */
const beat = (page) => page.evaluate(() => {
  const g = document.getElementById("guide");
  const d = g && g.querySelector("[role=dialog]");
  if (!d) return null;
  const t = (s) => { const e = d.querySelector(s); return e ? e.textContent.replace(/\s+/g, " ").trim() : ""; };
  const ring = g.querySelector(".gring");
  const r = ring ? ring.getBoundingClientRect() : null;
  return { kind: d.classList.contains("gtip") ? "spotlight" : d.dataset.kind || "card", title: t("h2"), text: t(".gtext"),
    count: t(".geyebrow b"), next: t(".gnext"), alt: t(".galt"),
    ring: r ? { x: r.left, y: r.top, w: r.width, h: r.height } : null,
    inside: (() => { const b = d.getBoundingClientRect(); return b.left >= -1 && b.top >= -1 && b.right <= innerWidth + 1 && b.bottom <= innerHeight + 1; })() };
});
const waitBeat = (page, what) => waitFor(page, "document.querySelector('#guide [role=dialog]')", what);
const waitNoBeat = (page) => waitFor(page, "!document.getElementById('guide')", "the player to put its beat away");
const guideNext = (page) => click(page, "#guide .gnext");
/** Press the main button of every beat that is up, one after the other;
    returns their titles. `check(b, k)`: looked at before each is put away. */
async function through(page, check = null, max = 12) {
  const titles = [];
  for (let k = 0; k < max; k++) {
    const b = await beat(page);
    if (!b) { await sleep(120); if (!(await beat(page))) break; continue; }
    if (check) await check(b, titles.length);
    if (SHOTS && through.vp) await shot(page, through.vp, `beat-${String(++through.k).padStart(3, "0")}-${b.title.replace(/[^A-Za-zÀ-ÿðþæöÐÞÆÖ]+/g, "-").slice(0, 30)}`);
    titles.push(b.title);
    await guideNext(page);
    await sleep(160);
  }
  return titles;
}
/** The state of the guide, read off the program. */
const state = (page) => page.evaluate(() => {
  const A = window.FALLASKOLI, S = A.S, g = S.guide;
  return {
    guide: g ? { on: g.on, done: Object.keys(g.done), told: Object.keys(g.told) } : null,
    tour: "tour" in S ? S.tour : "absent",
    run: A.run ? { topic: A.run.topic, n: A.run.n, i: A.run.i, guide: A.run.guide, exampled: A.run.exampled || [] } : null,
    placing: A.sess.placing ? { ...A.sess.placing } : null,
    levels: Object.fromEntries(Object.entries(S.difficulty || {}).map(([k, v]) => [k, v.d])),
    runs: (S.runs || []).map((r) => r.topic),
    view: ["map", "practice", "lessons", "progress", "class", "settings"].find((v) => !document.getElementById("view-" + v).hidden),
    answers: S.totalAnswers || 0,
  };
});
const closeBadges = async (page) => {
  for (let i = 0; i < 80 && (await page.$(".scrim")); i++) {
    await page.evaluate(() => { const b = document.getElementById("badgeok"); if (b) b.click(); });
    await sleep(30);
  }
};

/** Every `data-feature` surface on the screen (outside the player) whose
    feature is not open for this pupil: what a new pupil must not see. A
    feature is open when it starts open, or its moment (its leader's) is
    written down as shown — core/guide-record.js `featureOpen`. */
const MOMENT_OF = Object.fromEntries(FEATURES.map((f) => [f.id, f.start ? null : momentId(f.id, FEATURES)]));
const closedShown = (page) => page.evaluate((MOMENT_OF) => {
  const g = window.FALLASKOLI.S.guide;
  if (!g || !g.on) return [];
  const told = new Set(Object.keys(g.told || {}));
  return [...document.querySelectorAll("[data-feature]")].filter((e) => {
    if (e.closest("#guide")) return false;
    const r = e.getBoundingClientRect();
    if (!(r.width > 0 && r.height > 0) || getComputedStyle(e).visibility === "hidden") return false;
    const m = MOMENT_OF[e.dataset.feature];
    return m !== null && !told.has(m || `feature:${e.dataset.feature}`);
  }).map((e) => `${e.dataset.feature}:${(e.id || e.textContent.replace(/\s+/g, " ").trim()).slice(0, 30)}`);
}, MOMENT_OF);

/* ---------- answering -------------------------------------------------------------- */

/** Answer the question on the board, right or wrong, through its own
    controls, and stay on the verdict. Returns the question's type id. */
async function answer(page, correct) {
  await closeBadges(page);
  const t = await page.evaluate(() => {
    const c = window.FALLASKOLI.cur;
    return { type: c.type, typeId: c.typeId, answers: c.answers || null, options: c.options || null, answer: c.answer || null,
      second: c.second ? { options: c.second.options, answer: c.second.answer } : null };
  });
  if (["fill", "verb", "verbslot", "gap"].includes(t.type)) {
    await page.type("#ans", correct ? t.answers[0] : "xxrangt");
  } else if (t.type === "table") {
    const n = await page.$$eval("table.decl input", (els) => els.length);
    for (let i = 0; i < n; i++) {
      const forms = await page.evaluate((idx) => {
        const e = document.querySelectorAll("table.decl input")[idx];
        return e.disabled || e.readOnly ? null : window.FALLASKOLI.cur.w.forms[e.dataset.m];
      }, i);
      if (forms) await (await page.$$("table.decl input"))[i].type(correct ? forms[0] : "xx");
    }
  } else if (t.type === "choice") {
    await page.evaluate((halves, correct) => {
      const boxes = [...document.querySelectorAll("#task .opts")];
      halves.forEach((h, n) => {
        const btns = [...boxes[n].querySelectorAll("button")];
        const k = h.options.indexOf(h.answer);
        (correct || n ? btns[k] : btns.find((_, j) => j !== k)).click();
      });
    }, (t.second ? [t, t.second] : [t]).map((h) => ({ options: h.options, answer: h.answer })), correct);
  } else if (t.type === "kenni") {
    await page.evaluate((opts, ans, correct) => {
      const c = window.FALLASKOLI.cur;
      if (c.askGen) document.getElementById("ans").value = correct ? c.gen[0] : "xxrangt";
      const btns = [...document.querySelectorAll("#task .opts button")];
      const k = opts.indexOf(ans);
      (correct ? btns[k] : btns.find((_, j) => j !== k)).click();
    }, t.options, t.answer, correct);
  } else {
    ok(false, `this test cannot answer a question of the shape "${t.type}" (${t.typeId})`);
    return t.typeId;
  }
  await click(page, "#check");
  await waitFor(page, "document.querySelector('#verdict .verdict')", "the verdict");
  /* A wrong written answer is offered a second try first: give up, which reveals it. */
  if (!correct && await page.$("#reveal")) {
    await click(page, "#reveal");
    await waitFor(page, "!document.querySelector('#reveal') && !document.querySelector('#verdict .retry')", "the answer to be revealed");
  }
  return t.typeId;
}

/** On from a verdict: the next question, or the summary. */
async function onward(page) {
  await sleep(430);                       // Áfram ignores the first 400 ms
  await click(page, "#check");
}

/** Play the session on the board to its end. `right(i)`: is answer i right?
    Returns the type ids asked, in order. Puts away the pointers at the
    parts of a question if they come. */
async function playOut(page, right = () => true, limit = Infinity) {
  const asked = [];
  for (let k = 0; k < 60; k++) {
    const r = await page.evaluate(() => { const A = window.FALLASKOLI; return A.run ? { i: A.run.i, n: A.run.n } : null; });
    if (!r || asked.length >= limit) break;
    while (await page.$("#guide")) { await guideNext(page); await sleep(60); }
    asked.push(await answer(page, right(r.i)));
    await sleep(60);
    while (await page.$("#guide")) { await guideNext(page); await sleep(60); }
    if (asked.length >= limit) break;
    await onward(page);
    await sleep(40);
  }
  return asked;
}

/* ---------- the flow ----------------------------------------------------------------- */

const L = TEXTS.labels, H = TEXTS.home, ST = TEXTS.sitting;
const fill = (s, v) => s.replace(/\{(\w+)\}/g, (_, k) => String(v[k]));

through.k = 0;
through.vp = null;

async function flow(vp, { poor }) {
  where = `[${vp.name}]`;
  through.vp = vp;
  const { ctx, page } = await open(vp);

  /* ---- 1. the first run: welcome → year → map → Kynningaráfangi 1 ---- */
  await waitBeat(page, "the welcome");
  let b = await beat(page);
  ok(b && b.kind === "card" && b.title === TEXTS.welcome.title, `the first thing a new pupil sees is the welcome, got ${JSON.stringify(b)}`);
  ok(await page.$$eval("#guide .gyear", (els) => els.length) === 4, "the welcome asks the year: three years and “I don't know”");
  ok(b && b.inside, "the welcome is inside the window");
  let s = await state(page);
  ok(s.guide && s.guide.on && !s.guide.done.length, "startGuide was called as the welcome opened");
  ok(!s.run, "no placement round, no session, runs under the welcome");
  let leak = await closedShown(page);
  ok(!leak.length, `nothing closed is on the screen behind the welcome (review I1): ${leak.join(", ")}`);
  await shot(page, vp, "01-welcome");
  await click(page, '#guide .gyear[data-year="8"]');
  await waitFor(page, "document.querySelector('#guide [data-kind=map]')", "the map of the journey");
  b = await beat(page);
  const M = await page.evaluate(() => window.FALLASKOLI.guide && document.querySelectorAll("#guide .gstop").length);
  ok(M > 10, `the map shows the sittings of the path (${M})`);
  ok(b.title === TEXTS.welcome.mapTitle && b.text.includes(TEXTS.features.namsleidin.text), "the map explains what Námsleiðin is");
  ok(b.text.includes(`${M} kynningaráfanga `), `the number of sittings in the text is the path's own (${M}): ${b.text}`);
  ok(b.next === fill(TEXTS.welcome.start, { n: 1 }), `the map's button starts the first sitting: ${b.next}`);
  ok(await page.evaluate(() => window.FALLASKOLI.S.enabled.setningafraedi === false), "the year chosen set the pupil's material to year 8");
  await shot(page, vp, "02-map");
  await guideNext(page);

  /* ---- 2. sitting 1: straight into the practice ---- */
  await waitFor(page, "window.FALLASKOLI.run && window.FALLASKOLI.cur", "the first sitting's first question");
  s = await state(page);
  ok(s.run.topic === "leid" && s.run.guide.kind === "sitting" && s.run.guide.n === 1, "the first sitting is a guided sitting");
  ok(s.guide.told.includes("feature:namsleidin"), "the map's explanation is written down as shown");
  ok(s.placing && s.placing.skill === "nafnord" && s.placing.from === 2, `the flokkur's first sitting places it, from year 8's start: ${JSON.stringify(s.placing)}`);
  const line = await page.$eval("#runbar .runline", (e) => e.getAttribute("aria-label"));
  ok(line.startsWith(fill(L.sitting, { n: 1, m: M })), `the session's line says “Kynningaráfangi 1 af ${M}”: ${line}`);
  ok(await shown(page, "#task .workedex"), "the new type opens with its worked example");
  leak = await closedShown(page);
  ok(!leak.length, `nothing closed is on the first question — no “þyngd N” before Þyngd is explained (review M2): ${leak.join(", ")}`);
  /* The parts of a question, pointed at once. */
  await waitBeat(page, "the pointers at the parts of a question");
  const parts = [];
  for (let k = 0; k < 6 && (b = await beat(page)); k++) {
    parts.push(b.title);
    ok(b.kind === "spotlight" && b.ring && b.ring.w > 10, `“${b.title}” is a spotlight with a ring round a real element`);
    ok(b.inside, `“${b.title}”: its explanation is inside the window`);
    if (k === 0) await shot(page, vp, "03-question-parts");
    await guideNext(page);
    await sleep(120);
  }
  const round = (r, when = "before") => QUESTION_PARTS.filter((x) => x.round === r && x.when === when).map((x) => TEXTS.parts[x.id].nm);
  ok(parts.join("|") === round(1).join("|") && parts.length <= 2,
    `the first question's parts are pointed at, no more than two before the first answer (review M1): ${parts.join(", ")}`);
  ok(2 + parts.length <= LIMITS.dialogsBeforeAnswer, `sitting 1: the welcome, the map and ${parts.length} pointers before the first answer (review N3)`);
  await waitNoBeat(page);
  const first = await answer(page, true);
  ok(first === "fill", `the sitting's new type comes first (${first})`);
  await waitBeat(page, "the pointer at the explanation");
  b = await beat(page);
  ok(b && b.title === TEXTS.parts.explain.nm && b.ring, "after the first answer the explanation is pointed at");
  await shot(page, vp, "04-question-explained");
  await guideNext(page);
  await waitNoBeat(page);
  s = await state(page);
  ok(s.guide.told.includes("feature:_parts"), "the pointers are written down: once, on any device");
  ok(s.levels.nafnord === 3, `a right answer in the placing sitting is a whole step up: ${s.levels.nafnord}`);

  /* ---- 3. leaving midway does not advance ---- */
  await onward(page);
  await playOut(page, () => true, 2);
  ok(!(await page.$("#guide")), "no pointer comes on a later question");
  await click(page, "#runstop");
  await waitFor(page, "document.querySelector('#runquit-yes')", "the confirmation");
  await click(page, "#runquit-yes");
  await waitFor(page, "document.querySelector('#task .summary')", "the summary of a sitting that was left");
  ok((await text(page, "#task .summary .guideline")) === ST.quit, "the summary says the sitting does not count until it is finished");
  ok((await text(page, "#task .summary .nextrow")) === `${ST.back} →`, "its one way on is back to Námsleiðin");
  await shot(page, vp, "05-left-midway");
  await click(page, "#task .summary [data-next=guide]");
  await waitFor(page, "document.getElementById('guidestart')", "the home screen");
  s = await state(page);
  ok(!s.guide.done.length, "leaving midway met no type");
  ok(!s.placing, "the placement ended with the session");

  /* ---- 4. the home screen of a pupil on the guide ---- */
  const home = () => page.evaluate(() => ({
    go: [...document.querySelectorAll("#task button.go")].map((x) => x.textContent.replace(/\s+/g, " ").trim()),
    main: document.getElementById("guidestart").textContent.replace(/\s+/g, " ").trim(),
    mini: (document.querySelector("#guidemap .gmini") || {}).textContent || "",
    note: (document.querySelector("#task .guidenote") || {}).textContent || "",
    topics: [...document.querySelectorAll("#task .topic")].map((x) => x.dataset.topic),
    picker: (() => { const e = document.querySelector("#task .ownpick"); return !!e && e.getBoundingClientRect().height > 0; })(),
    tabs: [...document.querySelectorAll("nav.tabs button")].filter((x) => x.getBoundingClientRect().width > 0).map((x) => x.dataset.view),
    later: [...document.querySelectorAll("#task .laterlist li")].map((x) => x.textContent.replace(/\s+/g, " ").trim()),
    today: !!document.getElementById("todaystart"),
    wide: document.documentElement.scrollWidth > innerWidth + 1,
    focus: document.activeElement && document.activeElement.id,
  }));
  let h = await home();
  ok(h.go.length === 1, `ONE main button on the home screen, got ${JSON.stringify(h.go)}`);
  ok(h.main.includes(fill(H.go, { n: 1, m: M, what: "Nafnorð" })), `the main button names the sitting and its flokkur: ${h.main}`);
  ok(h.mini.includes(fill(L.sitting, { n: 1, m: M })), `the compact map is over it: ${h.mini}`);
  ok(/Settu orðið í rétta mynd/.test(h.note), `the button's note says what is new: ${h.note}`);
  ok(!h.picker, "the picker is not on the screen before “Að velja lotu” has been explained");
  ok(h.tabs.length === 0, `no tab is on the screen before the first has been explained: ${h.tabs}`);
  ok(!h.today, "Lota dagsins is not offered before the path opens it");
  ok(h.later.length >= 8 && h.later[0].includes("Lýsingarorð") && h.later[0].includes(fill(H.opens, { n: 4 })),
    `what is not open is named with the sitting that opens it: ${h.later[0]}`);
  /* …and the flokkur's name is whole beside or above it, on a phone too. */
  const was = page.viewport();
  for (const width of [320, 375, 700, 1000]) {
    await page.setViewport({ ...was, width });
    const cut = await page.evaluate(() => [...document.querySelectorAll("#task .laterlist b")]
      .filter((x) => x.scrollWidth > x.clientWidth + 1).map((x) => x.textContent));
    ok(!cut.length, `at ${width} px these names are cut short in what opens later: ${cut}`);
  }
  await page.setViewport(was);
  ok(!h.later.some((x) => /Setningafræði|Setningagerðir/.test(x)), "a flokkur year 8 does not have is not promised");
  ok(!h.wide, "the home screen does not scroll sideways");
  ok(h.focus === "guidestart", "the main button has the focus");
  await shot(page, vp, "06-home-lota-1");
  /* The compact map opens the whole map. */
  await click(page, "#guidemap .gmini");
  await waitFor(page, "document.querySelector('#guide [data-kind=map]')", "the whole map from the home screen");
  await shot(page, vp, "07-whole-map");
  await page.keyboard.press("Escape");
  await waitNoBeat(page);

  /* ---- 5. sitting 1 again, to the end ---- */
  await click(page, "#guidestart");
  await waitFor(page, "window.FALLASKOLI.run && window.FALLASKOLI.cur", "sitting 1, again");
  ok(await shown(page, "#task .workedex"), "played again, the type that is not met yet opens with its worked example again");
  ok(!(await page.$("#guide")), "the pointers at the parts of a question do not come twice");
  s = await state(page);
  ok(s.placing && s.placing.fast === false, "a sitting played again goes on from where the level stands, without the fast climb");
  let asked = await playOut(page, (i) => !poor || i % 5 === 4);
  ok(asked.slice(0, 4).every((t) => t === "fill"), `the new type is asked first, several times: ${asked.join(" ")}`);
  await waitFor(page, "document.querySelector('#task .summary')", "the summary of sitting 1");
  await closeBadges(page);
  ok((await text(page, "#task .summary .eyebrow span")).includes(fill(ST.done, { n: 1, m: M })), "the summary says which sitting is done");
  ok((await text(page, "#task .summary .guideline")).includes("Settu orðið í rétta mynd"), "…and what the pupil has now met");
  ok((await text(page, "#task .summary .nextrow")) === `${ST.onward} →`, "it has one way on");
  s = await state(page);
  ok(s.guide.done.includes("type:fill"), `the sitting played to the end met its type${poor ? ", poor result and all" : ""}`);
  ok(s.runs[s.runs.length - 1] === "leid", "the sitting is in the list of sessions");
  await shot(page, vp, "08-summary-lota-1");
  /* After: where the result landed. */
  await click(page, "#task .summary [data-next=guide]");
  await waitBeat(page, "the moment after sitting 1");
  b = await beat(page);
  s = await state(page);
  ok(b.title === TEXTS.features.faernikort.nm && b.kind === "spotlight" && b.ring, `the after-moment is a spotlight: ${JSON.stringify(b)}`);
  ok(s.view === "map", "…on the Færnikort itself");
  await sleep(350);                       // the ring has settled on it
  const lane = await page.evaluate(() => {
    const box = (e) => { const r = e.getBoundingClientRect(); return { x: r.left, y: r.top, w: r.width, h: r.height }; };
    return { head: box(document.querySelector('#skillmap .smlane[data-skill="nafnord"] .smhead')), ring: box(document.querySelector("#guide .gring")) };
  });
  ok(Math.abs(lane.ring.x - lane.head.x) < 14 && Math.abs(lane.ring.y - lane.head.y) < 14 && lane.head.y >= 0 && lane.head.y < vp.height,
    `…with the ring round the flokkur just practised, on the screen: ${JSON.stringify(lane)}`);
  ok(b.inside, "its explanation is inside the window");
  await shot(page, vp, "09-after-faernikort");
  const fkBeats = await through(page, (x) => ok(!!x.ring && x.inside, `“${x.title}”: a ring on the real screen, the words inside the window`));
  ok(fkBeats.length === 3, `the Færnikort is shown in three beats: the flokkur, a ring of it, the tab (${fkBeats.join(" | ")})`);
  await waitFor(page, "document.getElementById('guidestart') && !document.getElementById('guide')", "the home screen after sitting 1");
  s = await state(page);
  ok(s.guide.told.includes("feature:faernikort"), "the moment is written down as explained");
  ok(s.view === "practice", "then back to the home screen");
  h = await home();
  ok(h.main.includes(fill(H.go, { n: 2, m: M, what: "Nafnorð" })), `the map has advanced: ${h.main}`);
  ok(h.tabs.join() === "map,practice", `the Færnikort has its tab now, and no other has come: ${h.tabs}`);
  ok(/Síðustu lotur/.test(await text(page, "#task .runhist")) && (await text(page, "#task .runhist")).includes(ST.name), "the sitting has a name among the last sessions");
  await shot(page, vp, "10-home-lota-2");

  /* ---- 6. the Færnikort of a pupil on the guide ---- */
  await page.evaluate(() => window.FALLASKOLI.openView("map"));
  const fk = await page.evaluate(() => ({
    waits: [...document.querySelectorAll("#skillmap .smlane.waits")].map((x) => [x.dataset.skill, x.querySelector(".smwait").textContent.replace(/\s+/g, " ").trim()]),
    fresh: [...document.querySelectorAll("#skillmap .smfresh")].map((x) => x.closest(".smlane").dataset.skill),
    off: [...document.querySelectorAll("#skillmap .smlane.off")].map((x) => x.dataset.skill),
    later: [...document.querySelectorAll('#skillmap .smlane[data-skill="nafnord"] .smnode.later small')].map((x) => x.textContent),
    order: [...document.querySelectorAll("#skillmap .smlane")].map((x) => x.dataset.skill),
  }));
  ok(fk.waits.length >= 8 && fk.waits[0][0] === "lysingarord" && fk.waits[0][1].includes(fill(TEXTS.skillmap.opens, { n: 4 })),
    `a flokkur that waits is locked with the sitting that opens it: ${JSON.stringify(fk.waits[0])}`);
  ok(!fk.waits.some(([id]) => fk.off.includes(id)), "…and is not called switched off");
  ok(fk.off.includes("setningafraedi") && !fk.waits.some(([id]) => id === "setningafraedi"), "a flokkur the year does not have is switched off, not promised");
  ok(fk.fresh.length === 1 && fk.fresh[0] === "nafnord", `the flokkur that has just opened is marked new: ${fk.fresh}`);
  ok(fk.later.length > 0 && fk.later.every((x) => x === TEXTS.skillmap.later), "a node whose types are still to come says so");
  ok(fk.order[0] === "nafnord", "what is open comes first");
  /* Þyngd is explained in sitting 4: until then the map says nothing of it (review M2). */
  const th = await page.evaluate(() => {
    const m = document.getElementById("skillmap");
    const said = [m.innerText, ...[...m.querySelectorAll("[aria-label],[title]")].filter((e) => !e.closest("[hidden]")).map((e) => `${e.getAttribute("aria-label") || ""} ${e.getAttribute("title") || ""}`)].join(" ");
    const node = m.querySelector('.smlane[data-skill="nafnord"] .smnode:not(.locked):not(.later)');
    node.click();
    const sheet = document.querySelector(".sheetmodal");
    const panel = sheet ? sheet.innerText : "";
    if (sheet) sheet.querySelector(".sheetx").click();
    return { opened: !!sheet, map: (/[^.]{0,30}þyngd[^.]{0,30}/i.exec(said) || [""])[0], panel: (/[^.]{0,30}þyngd[^.]{0,30}/i.exec(panel) || [""])[0] };
  });
  ok(!th.map, `the Færnikort says nothing of þyngd before it is explained: “${th.map}”`);
  ok(th.opened && !th.panel, `…nor does a node's panel: “${th.panel}” (opened: ${th.opened})`);
  ok(!(await closedShown(page)).length, `nothing closed is on the Færnikort: ${(await closedShown(page)).join(", ")}`);
  await page.keyboard.press("Escape");
  /* A node of a year the pupil's material does not have, in a lane that
     waits, promises no sitting (review M5). */
  const offNode = await page.evaluate(async () => {
    const b = document.querySelector("#skillmap .smlane.waits .smnode.off");
    if (!b) return null;
    b.click();
    await new Promise((r) => setTimeout(r, 100));   // in the page
    const sheet = document.querySelector(".sheetmodal");
    const t = sheet ? sheet.innerText.replace(/\s+/g, " ") : "";
    if (sheet) sheet.querySelector(".sheetx").click();
    return { node: b.dataset.node, text: t };
  });
  ok(offNode && !/Opnast í kynningaráfanga/.test(offNode.text) && /lokað í námsefninu/.test(offNode.text),
    `an off-year node in a waiting lane says it is switched off, not when it opens: ${JSON.stringify(offNode)}`);
  await page.keyboard.press("Escape");
  await shot(page, vp, "11-faernikort");
  await page.evaluate(() => window.FALLASKOLI.openView("practice"));

  /* ---- 7. the gate holds in free practice between sittings ---- */
  await page.evaluate(() => window.FALLASKOLI.startChosen("nafnord", 10));
  await waitFor(page, "window.FALLASKOLI.run && window.FALLASKOLI.cur", "a free session");
  asked = await playOut(page, () => true, 3);
  ok(asked.every((t) => t === "fill"), `free practice between sittings asks only what is met: ${asked.join(" ")}`);
  s = await state(page);
  ok(s.run.topic === "nafnord" && !s.placing, "it is an ordinary session, and places nothing");
  await click(page, "#runstop");
  await waitFor(page, "document.querySelector('#runquit-yes')", "the confirmation");
  await click(page, "#runquit-yes");
  await waitFor(page, "document.querySelector('#task .summary [data-next=pick]')", "the summary of a free session");
  await click(page, "#task .summary [data-next=pick]");
  await waitFor(page, "document.getElementById('guidestart')", "the home screen");
  ok((await home()).main.includes(fill(L.sitting, { n: 2, m: M })), "a free session does not advance the path");

  /* ---- 8. sitting 2: the tabs and Lesefni before, then “Lesa fyrst” ---- */
  await click(page, "#guidestart");
  await waitBeat(page, "the moment before sitting 2");
  const before = [];
  for (let k = 0; k < 8 && (b = await beat(page)) && b.kind === "spotlight"; k++) {
    before.push(b.title);
    ok(!!b.ring && b.inside, `“${b.title}” is a spotlight on the real screen, inside the window`);
    if (k === 0) await shot(page, vp, "12-before-tabs");
    await guideNext(page);
    await sleep(150);
  }
  const TABS = TEXTS.shows.flipar;
  ok(before.join("|") === ["intro", "practice", "lessons", "progress", "class", "settings"].map((k) => TABS[k].nm).join("|"),
    `before sitting 2, a tour of the tabs: ${before.join(", ")}`);
  await waitFor(page, "document.querySelector('#guide [data-kind=card]')", "the offer of the Lesefni page");
  b = await beat(page);
  ok(b.title.startsWith("Lesefni:") && b.next === TEXTS.player.read && b.alt === TEXTS.player.skip, `the Lesefni page is offered, never forced: ${JSON.stringify(b)}`);
  ok(await page.evaluate(() => {
    const go = document.querySelector("#guide .gnext"), alt = document.querySelector("#guide .galt");
    return go.classList.contains("go") && alt.classList.contains("ghost");
  }), "“Lesa fyrst” is the main button and “Beint í æfingu” the small one");
  await shot(page, vp, "13-lesefni-offer");
  await guideNext(page);
  await waitFor(page, "document.getElementById('sitbar') && !document.getElementById('guide')", "the Lesefni page with the sitting waiting");
  s = await state(page);
  ok(s.view === "lessons" && !s.run, "“Lesa fyrst” opens the page; the practice has not begun");
  ok((await text(page, "#lsn-title")) === "Nafnorð" || (await text(page, ".lsnpage .eyebrow b")) === "Nafnorð", "it is the flokkur's own page");
  ok((await text(page, "#sitbar")).includes(fill(L.sitting, { n: 2, m: M })) && await shown(page, "#sitbar-go"), "a line on the page waits to start the practice");
  await shot(page, vp, "14-reading");
  await click(page, "#sitbar-go");
  await waitFor(page, "window.FALLASKOLI.run && window.FALLASKOLI.cur", "sitting 2 after reading");
  s = await state(page);
  ok(s.view === "practice" && s.run.guide.n === 2 && !(await page.$("#sitbar")), "…and returns to the sitting afterwards");
  ok(s.guide.told.includes("feature:flipar"), "the moment before is written down");
  ok(!s.placing, "the flokkur's second sitting places nothing");
  ok(await shown(page, "#task .workedex"), "its new type opens with the worked example");
  /* Sitting 2 has had the tour of the tabs and the Lesefni offer: the rest
     of the parts of a question wait for a sitting with nothing before it
     (review N3). */
  await sleep(500);
  ok(!(await beat(page)), "no pointers on sitting 2's first question: it has had its tour");
  ok(before.length + 1 <= LIMITS.dialogsBeforeAnswer,
    `sitting 2: ${before.length + 1} dialogs before the first answer, at most ${LIMITS.dialogsBeforeAnswer} (review N3: it was 9)`);
  await shot(page, vp, "15-question-lota-2");
  asked = await playOut(page, (i) => !poor || i % 3 === 0);
  ok(asked[0] === "no_val" && asked.filter((t) => t === "no_val").length >= 3, `sitting 2's new type first: ${asked.join(" ")}`);
  ok(asked.every((t) => ["no_val", "fill"].includes(t)), "the rest is what is met");
  await waitFor(page, "document.querySelector('#task .summary')", "the summary of sitting 2");
  await closeBadges(page);
  await click(page, "#task .summary [data-next=guide]");
  /* Sitting 2 has no moment after it — so there is room for ONE that waited:
     the badges won since the tabs were shown bring the explanation of Merki. */
  await waitFor(page, "document.getElementById('guidestart')", "home after sitting 2");
  await sleep(250);
  const waited = await through(page, (x) => ok(x.inside, `“${x.title}”: inside the window`));
  s = await state(page);
  ok(waited.length <= 3 && (waited.length === 0 || s.guide.told.includes("feature:merki")), `at rest, at most one moment that waited: ${waited.join(" | ")}`);
  await waitFor(page, "document.getElementById('guidestart') && !document.getElementById('guide')", "home after sitting 2 and what waited");
  ok((await home()).main.includes(fill(L.sitting, { n: 3, m: M })), "sitting 3 is next");

  /* ---- 9. sitting 3: no beat before, so the rest of the parts of a
     question on its first question (review N3); XP after, on the summary ---- */
  await click(page, "#guidestart");
  await waitFor(page, "window.FALLASKOLI.run && window.FALLASKOLI.cur", "sitting 3 (nothing before it)");
  await waitBeat(page, "the pointers of sitting 3's first question");
  const parts2 = [];
  for (let k = 0; k < 6 && (b = await beat(page)); k++) {
    parts2.push(b.title);
    ok(b.kind === "spotlight" && b.ring && b.inside, `“${b.title}” is a spotlight on a real element, inside the window`);
    if (k === 0) await shot(page, vp, "15b-question-parts-lota-3");
    await guideNext(page);
    await sleep(120);
  }
  ok(parts2.join("|") === round(2).join("|"), `sitting 3's first question points at the rest of its parts: ${parts2.join(", ")}`);
  ok(parts2.length <= LIMITS.dialogsBeforeAnswer, `sitting 3: ${parts2.length} dialogs before the first answer`);
  await waitNoBeat(page);
  asked = await playOut(page, (i) => !poor || i % 2 === 0);
  ok(asked[0] === "tbl_no", `sitting 3's new type first: ${asked.join(" ")}`);
  await waitFor(page, "document.querySelector('#task .summary')", "the summary of sitting 3");
  await closeBadges(page);
  await click(page, "#task .summary [data-next=guide]");
  await waitBeat(page, "the moment after sitting 3");
  b = await beat(page);
  ok(b.title === TEXTS.shows.xp.earned.nm && b.kind === "spotlight" && !!b.ring, `XP is explained on the summary's own XP figure: ${JSON.stringify(b)}`);
  ok(/\d+ XP/.test(b.text), `…with the pupil's own number: ${b.text}`);
  await shot(page, vp, "16-after-xp");
  const xpBeats = await through(page, (x) => ok(!!x.ring && x.inside, `“${x.title}”: a ring on the real screen`));
  ok(xpBeats.length === 3, `XP in three beats: earned, the total, the level (${xpBeats.join(" | ")})`);
  await waitFor(page, "document.getElementById('guidestart') && !document.getElementById('guide')", "home after sitting 3");
  h = await home();
  ok(h.main.includes(fill(H.go, { n: 4, m: M, what: "Lýsingarorð" })), `the next flokkur is next: ${h.main}`);
  ok(!h.picker, "the picker is still not on the screen");
  await shot(page, vp, "17-home-lota-4");

  /* ---- 10. sitting 4: “Beint í æfingu”; a new flokkur is placed near the first ---- */
  const general = (await state(page)).levels.nafnord;
  await click(page, "#guidestart");
  await waitFor(page, "document.querySelector('#guide [data-kind=card]')", "the offer of Lesefni: Lýsingarorð");
  await click(page, "#guide .galt");
  await waitFor(page, "window.FALLASKOLI.run && window.FALLASKOLI.cur && !document.getElementById('guide')", "sitting 4, straight into the practice");
  s = await state(page);
  ok(s.view === "practice" && s.run.guide.n === 4, "“Beint í æfingu” skips the page");
  ok(s.placing && s.placing.skill === "lysingarord", "the new flokkur's first sitting places it");
  ok(s.placing.from <= general && s.placing.from >= Math.max(1, general - 1), `…starting near the pupil's general level (${s.placing.from} beside ${general})`);
  asked = await playOut(page, () => true);
  ok(new Set(asked.slice(0, 6)).size === 2 && asked.slice(0, 6).every((t) => t.startsWith("lo_")), `two new types, each several times, first: ${asked.join(" ")}`);
  await waitFor(page, "document.querySelector('#task .summary')", "the summary of sitting 4");
  await closeBadges(page);
  await shot(page, vp, "18-summary-lota-4");
  await click(page, "#task .summary [data-next=guide]");
  await waitBeat(page, "the moment after sitting 4");
  b = await beat(page);
  ok(b.title === TEXTS.features.thyngd.nm && !!b.ring, `Þyngd is explained after the new flokkur's first sitting: ${b.title}`);
  await shot(page, vp, "19-after-thyngd");
  await through(page);
  await waitFor(page, "document.getElementById('guidestart') && !document.getElementById('guide')", "home after sitting 4");
  h = await home();
  ok(h.main.includes(fill(L.sitting, { n: 5, m: M })), "sitting 5 is next");
  ok(h.topics.join() === "nafnord,lysingarord" && !h.picker, `the picker would offer the two open flokkar, and is not on the screen yet: ${h.topics}`);
  ok(!h.later.some((x) => x.includes("Lýsingarorð")), "…and the one that opened no longer waits");
  s = await state(page);
  ok(s.guide.done.length === 5, `five types met in four sittings: ${s.guide.done}`);
  await shot(page, vp, "20-home-lota-5");

  /* ---- 11. after a long break the next sitting is a refresher ---- */
  await page.evaluate(() => {
    const A = window.FALLASKOLI, S = A.S;
    const back = (d) => new Date(Date.parse(d + "T12:00:00Z") - 20 * 86400000).toISOString().slice(0, 10);
    S.days = Object.fromEntries(Object.entries(S.days).map(([d, v]) => [back(d), v]));
    S.lastActive = back(S.lastActive);
    S.guide.last = back(S.guide.last);
    A.next();
  });
  ok(await page.evaluate(() => document.getElementById("guidehome").classList.contains("away")), "after a long break the home screen marks the next sitting");
  ok((await text(page, "#task .guidenote")) === H.refresher, "…and says kindly that it is a refresher");
  await shot(page, vp, "21-home-refresher");
  await click(page, "#guidestart");
  await waitFor(page, "window.FALLASKOLI.run && window.FALLASKOLI.cur", "the refresher");
  s = await state(page);
  ok(s.run.guide.away === true && s.run.guide.types.length === 0 && !s.placing, "the refresher has nothing new");
  ok(!(await page.$("#task .workedex")), "…and no worked example");
  asked = await playOut(page, () => true);
  await waitFor(page, "document.querySelector('#task .summary')", "the refresher's summary");
  await closeBadges(page);
  ok((await text(page, "#task .summary .guideline")) === ST.refreshed, "its summary says so too");
  await shot(page, vp, "22-summary-refresher");
  await click(page, "#task .summary [data-next=guide]");
  await waitFor(page, "document.getElementById('guidestart') && !document.getElementById('guide')", "home after the refresher");
  h = await home();
  ok(h.main.includes(fill(L.sitting, { n: 5, m: M })) && h.note !== H.refresher, "the refresher did not advance, and the sitting itself is next");

  /* ---- 12. reloaded, the pupil is where they were, and is not welcomed again ---- */
  await page.evaluate(() => window.FALLASKOLI.save(true));
  await page.reload({ waitUntil: "domcontentloaded" });
  await page.waitForFunction("window.FALLASKOLI && window.FALLASKOLI.sess && document.querySelector('#task .card')", { timeout: 20000 });
  await sleep(300);
  ok(!(await page.$("#guide")), "a pupil on the guide is not welcomed again after a reload");
  ok(await page.$("#guidestart"), "…and finds the next sitting on the home screen");
  await ctx.close();
}

/** A pupil with progress from before the guide existed, saved with the old
    `tour` record: loads, loses nothing, and sees no guide. */
async function before(vp) {
  where = `[${vp.name} before]`;
  const old = JSON.stringify({
    v: 11, profile: { id: "local", name: "" }, xp: 120, totalAnswers: 14, totalCorrect: 11,
    days: { "2026-11-24": { a: 14, c: 11, xp: 120, ms: 0, nw: 5, sk: { nafnord: 14 }, g: 10, lg: 0, wg: 4 } },
    skills: { nafnord: { xp: 120, c: 11, w: 3, bestRun: 4 } },
    runs: [{ at: 1795400000000, d: "2026-11-24", topic: "nafnord", n: 10, c: 8, j: 10, xp: 90, top: [] }],
    lastActive: "2026-11-24",
    tour: { st: "done", at: 1795300000000, d: "2026-11-24", placed: 1, year: 8, after: 2, pointers: ["mine", "duel"] },
  });
  const { ctx, page } = await open(vp, { saved: old });
  await sleep(400);
  const s = await state(page);
  ok(s.guide === null, "a pupil with progress from before has no guide record");
  ok(s.tour === "absent", `the old tour record is dropped on load: ${JSON.stringify(s.tour)}`);
  ok(s.answers === 14 && s.runs.join() === "nafnord", "their progress is all there");
  ok(!(await page.$("#guide")) && !(await page.$("#guidehome")), "no welcome and no guide on the home screen");
  ok(await page.$("#todaystart"), "Lota dagsins is theirs as before");
  ok((await page.$$eval("#task .topic", (els) => els.length)) > 5, "the picker offers every flokkur");
  await page.evaluate(() => window.FALLASKOLI.openView("map"));
  ok(!(await page.$("#skillmap .smlane.waits")) && !(await page.$("#skillmap .smfresh")) && !(await page.$("#skillmap .smnode.later")),
    "the Færnikort has nothing locked");
  await page.evaluate(() => window.FALLASKOLI.openView("settings"));
  ok(!(await page.$("#tour-again")), "“Sýna kynninguna aftur” is gone");
  await shot(page, vp, "30-pupil-from-before");
  /* Saved again, the record is gone from the storage too. */
  await page.evaluate(() => window.FALLASKOLI.save(true));
  ok(!(await page.evaluate((k) => localStorage.getItem(k), KEY)).includes('"tour"'), "…and is not written back");
  await ctx.close();
}


/* ---------- the whole guided part (#283) ----------------------------------------------- */

const SEEN = new Map();          // moment → the viewports it was looked at in

/** Every feature with its gate, its target and its moment, for the page. */
const FEATS = FEATURES.map((f) => ({ id: f.id, target: f.target, moment: momentId(f.id), start: !!f.start }));

/** What of a feature that has NOT been explained is on the screen now:
    its `data-feature` elements and its spotlight target. Empty: nothing. */
const leaks = (page) => page.evaluate((feats) => {
  const A = window.FALLASKOLI, g = A.S.guide;
  if (!g || !g.on || g.open) return [];
  const told = new Set(Object.keys(g.told));
  const vis = (el) => { const r = el.getBoundingClientRect(); return r.width > 0 && r.height > 0 && getComputedStyle(el).visibility !== "hidden"; };
  const view = ["map", "practice", "lessons", "progress", "class", "settings"].find((v) => !document.getElementById("view-" + v).hidden);
  const bad = [];
  for (const f of feats) {
    if (f.start || told.has(f.moment)) continue;
    for (const el of document.querySelectorAll(`[data-feature="${f.id}"]`)) if (vis(el)) bad.push(`${f.id}: <${el.tagName.toLowerCase()} ${el.id ? "#" + el.id : "." + el.className}> on ${view}`);
    /* The bar of tabs is on the screen from the first tab (the Færnikort's). */
    if (f.target === "tabs") continue;
    for (const el of document.querySelectorAll(`[data-guide="${f.target}"]`)) if (vis(el)) bad.push(`${f.id}: its target ${f.target} on ${view}`);
  }
  return bad;
}, FEATS);

/** Look at every tab that is on the screen, and come back to Æfa. */
async function leaksEverywhere(page) {
  const out = [...await leaks(page)];
  const tabs = await page.evaluate(() => [...document.querySelectorAll("nav.tabs button")].filter((x) => x.getBoundingClientRect().width > 0).map((x) => x.dataset.view));
  for (const v of tabs.filter((x) => x !== "practice")) {
    await page.evaluate((view) => window.FALLASKOLI.openView(view), v);
    out.push(...await leaks(page));
    /* Every pane of the fourth tab whose button is there. */
    if (v === "progress") {
      const panes = await page.evaluate(() => [...document.querySelectorAll("#panepick button")].filter((x) => x.getBoundingClientRect().width > 0).map((x) => x.dataset.pane));
      for (const p of panes) { await click(page, `#panepick button[data-pane="${p}"]`); out.push(...await leaks(page)); }
    }
  }
  if (tabs.length) await page.evaluate(() => window.FALLASKOLI.openView("practice"));
  return out;
}

/** One question answered by script (the session's own `finish` and `next`). */
const scripted = (page, correct = true) => page.evaluate((c) => { const A = window.FALLASKOLI; A.finish({ correct: c }); A.next(); }, correct);

/** The flokkar of year 8's path: a flokkur outside it is one only a later
    year has (year 10: Setningafræði, Setningagerðir). */
const YEAR8_SKILLS = new Set(computePath(createPolicy(null, { ...presetPolicy(8) })).skills.map((x) => x.id));

/**
 * A new pupil of a year (8, 9 or 10) through ALL the sittings of the path,
 * answering by script, with what #283 promises held at every step. The
 * year is chosen on the welcome, as a pupil chooses it; the path the walk
 * expects is the one core/guide.js computes for that year's material.
 */
async function whole(vp, { year = 8 } = {}) {
  /* Pictures and messages of another year are named for it ("1280-y10-…"). */
  if (year !== 8) vp = { ...vp, name: `${vp.name}-y${year}` };
  where = `[${vp.name} whole]`;
  through.vp = vp;
  const { ctx, page } = await open(vp);
  const PD = TEXTS.practiceDuel, C = TEXTS.closing;
  const want = computePath(createPolicy(null, { ...presetPolicy(year) }));
  await waitBeat(page, "the welcome");
  if (year !== 8) {
    /* The welcome with the year about to be chosen: the button has the focus. */
    await page.focus(`#guide .gyear[data-year="${year}"]`);
    await shot(page, vp, "00-welcome-year");
  }
  await click(page, `#guide .gyear[data-year="${year}"]`);
  await waitFor(page, "document.querySelector('#guide [data-kind=map]')", "the map of the journey");
  const M = await page.evaluate(() => document.querySelectorAll("#guide .gstop").length);
  ok(M === want.m, `the map shows year ${year}'s path: ${M} kynningaráfangar, computed ${want.m}`);
  const mat = await page.evaluate(() => { const S = window.FALLASKOLI.S; return { enabled: { ...S.enabled }, levels: S.policy && S.policy.levels ? { ...S.policy.levels } : {} }; });
  ok(want.skills.every((x) => mat.enabled[x.id] !== false), `every flokkur of year ${year}'s path is switched on: ${JSON.stringify(mat.enabled)}`);
  await shot(page, vp, "00-map");
  await guideNext(page);
  await waitFor(page, "window.FALLASKOLI.run && window.FALLASKOLI.cur", "the first sitting");

  const snap = () => page.evaluate(() => {
    const A = window.FALLASKOLI, g = A.S.guide;
    const d = document.querySelector("#guide [role=dialog]");
    return {
      beat: !!d, run: A.run ? { i: A.run.i, n: A.run.n, sitting: !!(A.run.guide && A.run.guide.kind === "sitting"), no: A.run.guide && A.run.guide.n } : null,
      cur: A.cur ? { type: A.cur.type, typeId: A.cur.typeId, retrying: !!A.cur.retrying } : null,
      duel: A.duelRun ? { practice: !!A.duelRun.practice, i: A.duelRun.i, n: A.duelRun.tasks.length } : null,
      practiceDone: A.practiceDone || null,
      summary: !!document.querySelector("#task .summary"), start: !!document.getElementById("guidestart"),
      picker: !!document.querySelector("#task .runpick"), scrim: !!document.querySelector(".scrim"),
      told: Object.keys(g.told), met: Object.keys(g.done).length, log: A.sitting.log(),
      verdict: !!document.querySelector("#verdict .verdict:not(.neutral)"),
    };
  });

  let retried = false, duelPlayed = false, closed = false, leaked = 0, sittings = 0, lastNo = 0, readOne = false, midMap = false;
  const shotSkills = new Set();
  const titles = [];
  for (let step = 0; step < 1500 && !closed; step++) {
    const s = await snap();
    if (s.scrim) { await closeBadges(page); continue; }
    if (s.beat) {
      const b = await beat(page);
      if (!b) continue;
      /* The map is a page of its own that scrolls; everything else fits. */
      if (b.kind !== "map" && !(await page.$("#guide [data-kind=map]"))) ok(b.inside, `“${b.title}”: its words are inside the window`);
      titles.push(b.title);
      await shot(page, vp, `beat-${String(titles.length).padStart(3, "0")}-${b.title.replace(/[^A-Za-zÀ-ÿðþæöÐÞÆÖ]+/g, "-").slice(0, 28)}`);
      if (b.title === C.title) {
        /* The end of the guide. */
        ok(b.kind === "map" || (await page.$("#guide [data-kind=map]")), "the closing card is on the finished map");
        ok(b.text.includes(C.more.slice(0, 40)), `it says that new types keep arriving: ${b.text.slice(0, 160)}`);
        ok(b.text.includes("Leiðin á enda"), "…and names the one badge of Námsleiðin");
        ok(b.text.includes(C.text[0]), `…and says that every kynningaráfangi is done: ${b.text.slice(0, 80)}`);
        await shot(page, vp, "closing");
        closed = true;
      }
      /* The Lesefni page is offered, never forced: straight into the practice.
         The practice duel is offered: take it. */
      if (b.alt === TEXTS.player.skip || b.alt === TEXTS.year.no) await click(page, "#guide .galt");
      else await guideNext(page);
      await sleep(170);
      continue;
    }
    if (s.duel) {
      ok(s.duel.practice, "the only duel on the way is the practice duel");
      if (!duelPlayed) {
        duelPlayed = true;
        const strip = await text(page, "#duelbar .drillstrip");
        ok(strip.includes(PD.strip) && strip.includes(PD.rule), `the practice duel says it is practice: ${strip}`);
        ok(s.duel.n === 5, `five questions: ${s.duel.n}`);
        const types = await page.evaluate(() => { const A = window.FALLASKOLI; const met = new Set(Object.keys(A.S.guide.done).map((x) => x.slice(5))); return A.duelRun.tasks.map((t) => [t.typeId || t.type, met.has(t.typeId || t.type)]); });
        ok(types.every(([, m]) => m), `it draws only on types the pupil has met: ${JSON.stringify(types)}`);
        await shot(page, vp, "practice-duel-question");
      }
      await scripted(page, s.duel.i !== 1);
      continue;
    }
    if (s.practiceDone) {
      const d = s.practiceDone;
      const strip = await text(page, "#practicedone");
      ok(strip.includes(fill(PD.score, d)), `the practice duel's result is on the strip: ${strip}`);
      ok(await page.evaluate(() => Object.keys(window.FALLASKOLI.S.duels || {}).length === 0 && !window.FALLASKOLI.duelSent), "it settled nothing and sent nothing");
      ok(await page.evaluate(() => { const d = new Date(); return window.FALLASKOLI.S.guide.last === `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`; }),
        "a duel is practice: the day counts for the 14-day rule");
      await shot(page, vp, "practice-duel-result");
      await click(page, "#practiceclose");
      await sleep(60);
      continue;
    }
    if (s.run && s.cur) {
      if (s.run.sitting && s.run.no !== lastNo) {
        lastNo = s.run.no; sittings++;
        const sk = await page.evaluate(() => window.FALLASKOLI.run.guide.skill || null);
        const planned = want.sittings[lastNo - 1];
        ok(planned && sk === planned.skill, `kynningaráfangi ${lastNo} is the path's own: ${sk}, computed ${planned && planned.skill}`);
        if (sk && !YEAR8_SKILLS.has(sk) && !shotSkills.has(sk)) {
          shotSkills.add(sk);
          await sleep(200);
          await shot(page, vp, `new-flokkur-${lastNo}-${sk}`);
          const types = await page.evaluate(() => window.FALLASKOLI.run.guide.types || []);
          ok(planned && types.join() === planned.types.join(), `kynningaráfangi ${lastNo} (${sk}) brings its new types: ${types}`);
          ok(await shown(page, "#task .workedex"), `kynningaráfangi ${lastNo} (${sk}): its new type opens with its worked example`);
        }
      }
      if (s.run.i === 1 || s.run.i === 6) {
        const bad = await leaks(page);
        if (bad.length) { leaked++; ok(false, `in a question of sitting ${lastNo}, unexplained on the screen: ${bad.slice(0, 4).join("; ")}`); }
      }
      /* Once: a written answer that is wrong, through the question's own
         controls — the second try is explained right there, under the verdict. */
      if (!retried && lastNo >= 2 && s.cur.type === "fill" && !s.verdict && s.run.i >= 4) {
        retried = true;
        await page.type("#ans", "xxrangt");
        await click(page, "#check");
        await waitFor(page, "document.querySelector('#guide [role=dialog]') || document.querySelector('#verdict .verdict')", "the verdict of a wrong answer");
        await sleep(250);
        const b = await beat(page);
        ok(b && b.title === TEXTS.features.annad_taekifaeri.nm && !!b.ring, `Annað tækifæri is explained where it is offered, with a ring on the offer: ${JSON.stringify(b && b.title)}`);
        ok(await shown(page, "#verdict .retry"), "…with the offer itself on the board");
        continue;
      }
      if (s.cur.retrying) { await click(page, "#reveal"); await sleep(80); await onward(page); continue; }
      await scripted(page, true);
      continue;
    }
    if (s.summary) {
      const bad = await leaks(page);
      if (bad.length) { leaked++; ok(false, `on the summary of sitting ${lastNo}, unexplained on the screen: ${bad.slice(0, 4).join("; ")}`); }
      const btn = await page.$("#task .summary [data-next=guide]");
      await click(page, btn ? "#task .summary [data-next=guide]" : "#task .summary [data-next=pick]");
      await sleep(200);
      continue;
    }
    if (s.picker) {
      await sleep(260);                                   // what waited comes now, if anything
      if ((await snap()).beat) continue;
      const bad = await leaksEverywhere(page);
      if (bad.length) { leaked++; ok(false, `at home before sitting ${lastNo + 1}, unexplained on the screen: ${[...new Set(bad)].slice(0, 5).join("; ")}`); }
      /* Once the tabs are there: a Lesefni page read to its end, which wins
         a badge (the app's own `onRead`). Its window does not open — Merki
         has not been explained — and back home the explanation is due. */
      if (!readOne && lastNo >= 2) {
        readOne = true;
        const won = await page.evaluate(() => {
          const A = window.FALLASKOLI;
          const before = Object.keys(A.S.badges).length;
          A.openView("lessons");
          const link = document.querySelector("#lsnindex [data-lesson]");
          const id = link ? link.dataset.lesson : null;
          A.openView("practice");
          if (id) { A.S.read[id] = true; A.onRead(id); }
          return { won: Object.keys(A.S.badges).length - before, window: !!document.querySelector(".scrim"), pend: Object.keys(A.S.guide.pend || {}) };
        });
        ok(won.won >= 1 && !won.window, `a badge won before Merki is explained is kept, and its window does not open: ${JSON.stringify(won)}`);
        ok(won.pend.includes("feature:merki"), `…and the explanation of Merki is in the queue: ${won.pend}`);
      }
      await page.evaluate(() => { const A = window.FALLASKOLI; if (!A.run && !A.duelRun) A.next(); });
      await sleep(260);
      if ((await snap()).beat) continue;
      /* Halfway: the Færnikort as the pupil has it then (a picture only). */
      if (SHOTS && !midMap && lastNo >= Math.floor(M / 2) && s.start) {
        midMap = true;
        await page.evaluate(() => window.FALLASKOLI.openView("map"));
        await sleep(300);
        await shot(page, vp, `faernikort-after-${lastNo}`);
        await page.evaluate(() => window.FALLASKOLI.openView("practice"));
        await sleep(200);
      }
      if (s.start) { await click(page, "#guidestart"); await sleep(200); continue; }
      /* No next sitting and the closing has been shown. */
      break;
    }
    await sleep(120);
  }

  /* ---- what the walk showed ---- */
  const end = await page.evaluate(() => {
    const A = window.FALLASKOLI;
    const st = A.sitting.journey ? true : false;
    return { told: Object.keys(A.S.guide.told), log: A.sitting.log(), badges: Object.keys(A.S.badges || {}), journey: st,
      home: !!document.getElementById("guidehome"), mini: !!document.querySelector("#task .gmini"),
      fresh: (document.getElementById("newtoday") || {}).textContent || "", today: !!document.getElementById("todaystart"),
      map: !!(A.sitting.journey && A.sitting.journey({ compact: true })) };
  });
  ok(sittings === M, `all ${M} sittings of the path were played (${sittings})`);
  ok(closed, "the closing card came when the last sitting was done");
  ok(leaked === 0, `nothing of a feature that was not yet explained was ever on the screen (${leaked} times something was)`);
  ok(retried && duelPlayed, `the second try was explained in place (${retried}) and the practice duel was played (${duelPlayed})`);
  /* Every feature with a place on the path is explained by the end. */
  const path = FEATURES.filter((f) => !f.eventOnly).map((f) => momentId(f.id));
  ok(path.every((m) => end.told.includes(m)), `every feature is explained by the end; missing: ${path.filter((m) => !end.told.includes(m)).join(", ")}`);
  /* Never during a question; at most two a sitting. */
  ok(end.log.every((e) => !e.question), `no moment was shown during a question: ${JSON.stringify(end.log.filter((e) => e.question))}`);
  const per = {};
  for (const e of end.log) {
    /* A sitting's own moment belongs to that sitting; one that waited or was
       asked for, to the sitting that was next when it was shown. */
    const key = e.scheduled ? `own ${e.moment}` : `n${e.n}`;
    per[key] = (per[key] || 0) + 1;
  }
  const most = Math.max(0, ...Object.entries(per).filter(([k]) => k.startsWith("n")).map(([, v]) => v));
  ok(most <= LIMITS.momentsPerSitting - LIMITS.scheduledPerSitting, `at most one moment that waited or was asked for in a sitting, beside its own: ${JSON.stringify(per)}`);
  ok(end.log.filter((e) => !e.scheduled).length >= 2, `events brought moments earlier than their place (${end.log.filter((e) => !e.scheduled).map((e) => e.moment)})`);
  ok(end.badges.includes("namsleid"), "the badge for completing Námsleiðin is in the cabinet");
  ok(!end.home && !end.mini, "the compact map has left the home screen");
  ok(end.map, "…and the sitting hands the map to whoever holds it next (`journey`)");
  ok(end.fresh.startsWith(TEXTS.newToday.line.split("{")[0]) && /„.+“/.test(end.fresh), `Ný tegund í dag announces the next types on the home screen: ${end.fresh}`);
  await shot(page, vp, "home-after-the-guide");
  /* …and over the session that carries them. */
  if (end.today) {
    /* As the button does, without the Orðakort that is due before a
       session the pupil chooses (#15: it cannot be skipped, and is not what
       this looks at). */
    await page.evaluate(() => { const A = window.FALLASKOLI; A.startRun("dagsins", A.todayPlan().n); });
    await waitFor(page, "window.FALLASKOLI.run && window.FALLASKOLI.cur", "Lota dagsins after the guide");
    await sleep(200);
    while (await beat(page)) { await guideNext(page); await sleep(150); }
    const r = await page.evaluate(() => { const A = window.FALLASKOLI; return { g: A.run.guide, line: (document.querySelector("#runbar .newtoday") || {}).textContent || "", first: A.cur.typeId }; });
    ok(r.g && r.g.kind === "today" && r.g.types.length > 0, `Lota dagsins carries the day's new types: ${JSON.stringify(r.g)}`);
    ok(r.line.includes(TEXTS.newToday.line.split("{")[0]), `the session says so over its first question: ${r.line}`);
    ok(r.g.types.includes(r.first), `…and the new type comes first (${r.first})`);
    /* …and the line names THAT type, the one whose worked example is under it
       (it named only the types still to come, and nothing at all when the
       day brought one: year 10's first, "Sterkt eða veikt nafnorð"). */
    const nm = (catalogueEntry(r.first) || {}).nm;
    ok(!!nm && r.line.includes(`„${nm}“`), `the line names the type on the screen, „${nm}“: ${r.line}`);
    await shot(page, vp, "new-type-in-session");
  } else ok(false, "Lota dagsins is on the home screen after the guide");
  /* A reload in the middle of nothing: no welcome, no closing again. */
  await page.evaluate(() => { const A = window.FALLASKOLI; A.run = null; A.cur = null; return A.save(true); });
  await page.reload({ waitUntil: "domcontentloaded" });
  await page.waitForFunction("window.FALLASKOLI && window.FALLASKOLI.sess && document.querySelector('#task .card')", { timeout: 20000 });
  await sleep(500);
  ok(!(await page.$("#guide")), "after a reload nothing of the guide comes again");
  for (const t of titles) SEEN.set(t, [...(SEEN.get(t) || []), vp.name]);
  await ctx.close();
}

/* ---------- a teacher's assignment (review I5) -------------------------------------------- */

/** A pupil one sitting in gets an assignment from the teacher (a stand-in
    server). It is never held back: it is on the home screen at once, and
    explained there, once, the moment it arrives — even on Stafsetning, a
    flokkur the pupil has not met. It can be played; its question types
    come with their worked examples, and are met afterwards. */
async function assignment(vp) {
  where = `[${vp.name} assignment]`;
  through.vp = vp;
  const { ctx, page } = await open(vp);
  const F = TEXTS.features, W = TEXTS.shows;
  await waitBeat(page, "the welcome");
  await click(page, '#guide .gyear[data-year="8"]');
  await waitFor(page, "document.querySelector('#guide [data-kind=map]')", "the map of the journey");
  await page.keyboard.press("Escape");
  await waitNoBeat(page);
  const path = computePath(createPolicy(null, { ...presetPolicy(8) }));
  const one = path.sittings[0];
  await page.evaluate((steps, moments) => {
    const A = window.FALLASKOLI, S = A.S, g = S.guide;
    const d = new Date(), day = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
    for (const id of steps) g.done[id] = { d: day, by: "sitting" };
    for (const m of moments) g.told[m] = day;
    g.told["feature:_parts"] = day;
    S.totalAnswers = 10; S.totalCorrect = 8;
    A.next();
  }, one.steps, [...path.start, one.before, one.after].filter(Boolean));
  await sleep(300);
  ok(!(await beat(page)), "at rest after the first sitting nothing is owed");
  const stafsetning = path.sittings.filter((x) => x.skill === "stafsetning").flatMap((x) => x.types);
  const deliver = (list) => page.evaluate(async (list) => {
    const A = window.FALLASKOLI;
    const was = A.server;
    A.server = { assignments: async () => ({ assignments: list }) };
    try { await A.loadAssignments(); } finally { A.server = was; }
  }, list);
  const due = new Date(Date.now() + 3 * 86400000).toISOString().slice(0, 10);
  const a1 = { id: "a1", open: true, target: { kind: "skill", id: "stafsetning" }, n: 6, due, mine: null };

  /* 1. It arrives: on the board, and explained there at once. */
  await deliver([a1]);
  await waitBeat(page, "the explanation of the assignment");
  const b = await beat(page);
  ok(b && b.kind === "spotlight" && b.title === F.verkefni.nm && b.text === W.verkefni.strip.text,
    `the first assignment is explained as it arrives: ${JSON.stringify(b && [b.kind, b.title])}`);
  ok(b && b.inside && await shown(page, '#task [data-guide="practice.assign"] [data-assign="a1"]'),
    "the ring is on the assignment's own box, with its button, and the words are inside the window");
  await shot(page, vp, "feature-verkefni");
  await guideNext(page);
  await waitNoBeat(page);
  const told = () => page.evaluate(() => Object.keys(window.FALLASKOLI.S.guide.told));
  ok((await told()).includes("feature:verkefni"), "it is written down");

  /* 2. Once: drawn again, or another assignment, explains nothing. */
  await page.evaluate(() => window.FALLASKOLI.next());
  await deliver([a1, { ...a1, id: "a2", target: { kind: "skill", id: "fornofn" } }]);
  await sleep(500);
  ok(!(await beat(page)), "a second assignment, or the home screen drawn again, is not explained again");
  ok(await page.evaluate(() => window.FALLASKOLI.sitting.log().filter((e) => e.moment === "feature:verkefni").length === 1), "…it was shown once");

  /* 3. It is played, all of it: its types are not held back, each new one
     opens with its worked example, and afterwards they are met. */
  const metBefore = await page.evaluate(() => Object.keys(window.FALLASKOLI.S.guide.done).map((x) => x.slice(5)));
  ok(!stafsetning.some((t) => metBefore.includes(t)), "before it, no type of Stafsetning is met");
  await click(page, '#task [data-assign="a1"]');
  await waitFor(page, "window.FALLASKOLI.run && window.FALLASKOLI.cur", "the assignment's session");
  const asked = [], fresh = [];
  for (let k = 0; k < 40; k++) {
    const r = await page.evaluate(() => { const A = window.FALLASKOLI; return A.run && A.cur ? { assignment: !!A.run.assignment, type: A.cur.typeId, ex: !!document.querySelector("#task .workedex"), i: A.run.i } : null; });
    if (!r) break;
    if (await beat(page)) { await through(page); continue; }
    ok(r.assignment, "the session is the assignment's");
    if (!asked.includes(r.type)) { asked.push(r.type); fresh.push([r.type, r.ex]); }
    if (k === 0) await shot(page, vp, "assignment-question");
    await scripted(page, true);
    await sleep(80);
  }
  await closeBadges(page);
  ok(asked.length > 0 && asked.every((t) => !metBefore.includes(t)), `it asked types the pupil had not met: ${asked.join(", ")}`);
  ok(fresh.every(([, ex]) => ex), `each new type opened with its worked example: ${JSON.stringify(fresh)}`);
  const after = await page.evaluate(() => window.FALLASKOLI.S.guide.done);
  ok(asked.every((t) => after[`type:${t}`] && after[`type:${t}`].by === "assignment"), `its types are met, through the assignment: ${asked.map((t) => `${t}:${after[`type:${t}`] && after[`type:${t}`].by}`).join(", ")}`);
  ok((await page.evaluate(() => window.FALLASKOLI.sitting.log().filter((e) => e.moment === "feature:verkefni").length)) === 1,
    "the assignment was not explained again on its way");
  await ctx.close();
}

/* ---------- a narrow ceiling: the tail, then the closing (review M7) --------------------- */

/** Two flokkar on: the types run out before the features do. After the last
    sitting the features left (the path's `tail`) are explained at rest, a
    day's share at a time, in order; the map says every Lota is done and
    names what is left, not "Námsleiðinni er lokið"; the closing card comes
    only once the tail is explained. A new day is made by forgetting the
    day's count of moments shown (`S.guide.trig`), as tomorrow would. */
async function narrowTail(vp) {
  where = `[${vp.name} tail]`;
  through.vp = vp;
  const { ctx, page } = await open(vp);
  const C = TEXTS.closing, PD = TEXTS.practiceDuel;
  const ON = ["nafnord", "stafsetning"];
  await waitBeat(page, "the welcome");
  await click(page, '#guide .gyear[data-year="8"]');
  await waitFor(page, "document.querySelector('#guide [data-kind=map]')", "the map of the journey");
  await page.keyboard.press("Escape");
  await waitNoBeat(page);
  /* The same pupil worked out here: their path, their tail. */
  const S0 = blankState();
  SKILL_IDS.forEach((id) => { S0.enabled[id] = ON.includes(id); });
  S0.allowed = sanitisePolicy(presetPolicy(8));
  startGuide(S0, "2027-01-04");
  const path = standing(S0, fullPolicy(S0), "2027-01-04").path;
  const tail = path.tail;
  ok(tail.length > LIMITS.momentsPerSitting, `two flokkar leave a tail longer than a day's share (${tail.length})`);
  await page.evaluate((on, steps, moments) => {
    const A = window.FALLASKOLI, S = A.S, g = S.guide;
    for (const id of Object.keys(S.enabled)) S.enabled[id] = on.includes(id);
    const d = new Date(Date.now() - 86400000);
    const day = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
    for (const id of steps) g.done[id] = { d: day, by: "sitting" };
    for (const m of moments) g.told[m] = day;
    g.told["feature:_parts"] = day; g.told["feature:_parts2"] = day; g.told["feature:_year"] = day;
    S.totalAnswers = 90; S.totalCorrect = 70;
    A.refresh();
  }, ON, path.sittings.flatMap((x) => x.steps), [...path.start, ...path.sittings.flatMap((x) => [x.before, x.after])].filter(Boolean));
  const told = () => page.evaluate(() => Object.keys(window.FALLASKOLI.S.guide.told));
  const label = () => page.evaluate(() => {
    const el = window.FALLASKOLI.sitting.journey({ compact: true });
    return el ? el.textContent.replace(/\s+/g, " ").trim() : "";
  });
  let closedAt = -1, shownTail = [], wrapped = false;
  for (let day = 1; day <= 10 && closedAt < 0; day++) {
    /* The compact map's "Næst: …" is never cut short on a narrow screen
       (review nit): a long one wraps, whole, inside the box. */
    if (day === 2 && !wrapped) {
      wrapped = true;
      const fit = await page.evaluate(() => {
        const n = document.querySelector("#guidemap .gmini-next");
        if (!n) return null;
        const was = n.textContent;
        n.textContent = "Næst: Einvígi, Stigatafla, Markmið hópsins og Bekkjarfélagar";
        const box = n.closest(".gmini").getBoundingClientRect(), r = n.getBoundingClientRect();
        const out = { cut: n.scrollWidth > n.clientWidth + 1, inside: r.right <= box.right + 1 && r.left >= box.left - 1, page: document.documentElement.scrollWidth <= innerWidth + 1 };
        n.textContent = was;
        return out;
      });
      ok(fit && !fit.cut && fit.inside && fit.page, `a long "Næst: …" on the compact map wraps whole, inside its box: ${JSON.stringify(fit)}`);
    }
    const before = (await page.evaluate(() => window.FALLASKOLI.sitting.log().length));
    await page.evaluate(() => { const A = window.FALLASKOLI; delete A.S.guide.trig; A.openView("practice"); if (!A.run) A.next(); });
    await sleep(400);
    for (let k = 0; k < 30; k++) {
      if (await page.$(".scrim")) { await closeBadges(page); continue; }
      const b = await beat(page);
      if (!b) { await sleep(300); if (!(await beat(page))) break; continue; }
      if (b.title === C.title) {
        const t = await told();
        ok(tail.every((m) => t.includes(m)), `day ${day}: the closing card comes only once the tail is explained; still to come: ${tail.filter((m) => !t.includes(m))}`);
        ok(b.kind === "map" || (await page.$("#guide [data-kind=map]")), "the closing card is on the finished map");
        /* Review N6: it promises more types only if any are still to come. */
        const Sx = await page.evaluate(() => JSON.parse(JSON.stringify(window.FALLASKOLI.S)));
        const queue = standing(Sx, fullPolicy(Sx), todayKey()).queue.length;
        ok(queue ? b.text.includes(C.more.slice(0, 40)) : !b.text.includes(C.more.slice(0, 40)) && b.text.includes(C.all),
          `the closing card says what is really ahead (${queue} types to come): ${b.text.slice(0, 200)}`);
        await shot(page, vp, "tail-closing");
        closedAt = day;
      } else if (day === 1 && k === 0) await shot(page, vp, "tail-first-at-rest");
      /* The practice duel of Einvígi is offered: not now. */
      if (b.alt && b.next === PD.go) await click(page, "#guide .galt");
      else await guideNext(page);
      await sleep(180);
    }
    const log = await page.evaluate(() => window.FALLASKOLI.sitting.log());
    const today = log.slice(before).filter((e) => !e.scheduled);
    ok(today.length <= LIMITS.momentsPerSitting, `day ${day}: ${today.length} moments at rest (at most ${LIMITS.momentsPerSitting})`);
    shownTail.push(...today.map((e) => e.moment).filter((m) => tail.includes(m)));
    const t = await told();
    const left = tail.filter((m) => !t.includes(m));
    const l = await label();
    if (left.length) {
      const home = await page.evaluate(() => { const e = document.querySelector("#guidehome #guidemap"); return e ? e.textContent.replace(/\s+/g, " ").trim() : ""; });
      ok(home.includes(fill(path.m % 10 === 1 && path.m % 100 !== 11 ? TEXTS.map.allDoneOne : TEXTS.map.allDone, { m: path.m })) && !(await page.$("#guidestart")),
        `day ${day}: the home screen keeps the compact map, with no sitting to start: ${home.slice(0, 100)}`);
      ok(l.includes(fill(path.m % 10 === 1 && path.m % 100 !== 11 ? TEXTS.map.allDoneOne : TEXTS.map.allDone, { m: path.m })) && !l.includes(TEXTS.map.finished),
        `day ${day}: with ${left.length} of the tail still to explain the map says every Lota is done, not that the guide is over: ${l.slice(0, 120)}`);
      if (day === 1) { await page.evaluate(() => scrollTo(0, 0)); await shot(page, vp, "tail-home-day-1"); }
    }
    const bad = await closedShown(page);
    ok(!bad.length, `day ${day}: nothing closed on the screen: ${bad.join("; ")}`);
  }
  ok(closedAt > 1, `the tail took more than one day, and the closing came at its end (day ${closedAt})`);
  ok(JSON.stringify(shownTail) === JSON.stringify(tail.filter((m) => shownTail.includes(m))), `the tail came in its order: ${shownTail}`);
  ok(tail.every((m) => shownTail.includes(m)), `every moment of the tail was shown at rest: missing ${tail.filter((m) => !shownTail.includes(m))}`);
  const end = await label();
  ok(end === "" || end.includes(TEXTS.map.finished), `after the closing the map says the guide is over: ${end.slice(0, 80)}`);
  await page.evaluate(() => { const A = window.FALLASKOLI; A.guide.close(); A.openView("practice"); if (!A.run) A.next(); });
  await sleep(300);
  ok(!(await page.$("#guidehome")), "after the closing the compact map has left the home screen");
  await ctx.close();
}

/* ---------- the first screen: nothing closed behind the welcome (review I1) ----------- */

/** A new pupil's first screen, and the screen left when the welcome is
    closed with Esc or ×: no surface of a feature that is not open. */
async function firstScreen(vp) {
  for (const how of ["Escape", "close"]) {
    where = `[${vp.name} first screen, ${how}]`;
    const { ctx, page } = await open(vp);
    await waitBeat(page, "the welcome");
    let leak = await closedShown(page);
    ok(!leak.length, `nothing closed is on the screen behind the welcome: ${leak.join(", ")}`);
    ok(await page.evaluate(() => document.querySelector("nav.tabs").hidden), "the bar of tabs is not there behind the welcome");
    if (how === "Escape") await page.keyboard.press("Escape");
    else await click(page, "#guide .gclose");
    await waitNoBeat(page);
    await sleep(300);
    leak = await closedShown(page);
    ok(!leak.length, `nothing closed is on the screen after the welcome is closed: ${leak.join(", ")}`);
    ok(await page.evaluate(() => document.querySelector("nav.tabs").hidden), "the bar of tabs stays away after the welcome is closed");
    await page.reload({ waitUntil: "domcontentloaded" });
    await waitBeat(page, "the welcome again after a reload");
    leak = await closedShown(page);
    ok(!leak.length, `nothing closed is on the screen after a reload: ${leak.join(", ")}`);
    await ctx.close();
  }
}

/* ---------- Lesefni's "Æfa þetta" waits for the page's types (review I4) ---------------- */

/** A year-8 pupil one sitting in: "Æfa þetta" only on a page with a met
    type, naming only those; elsewhere one line saying when it opens (or,
    for a type the year never has, nothing); never while a session runs. */
async function lesefni(vp) {
  where = `[${vp.name} lesefni]`;
  const { ctx, page } = await open(vp);
  await waitBeat(page, "the welcome");
  await click(page, '#guide .gyear[data-year="8"]');
  await waitFor(page, "document.querySelector('#guide [data-kind=map]')", "the map of the journey");
  await page.keyboard.press("Escape");
  await waitNoBeat(page);
  const path = computePath(createPolicy(null, { ...presetPolicy(8) }));
  const [one, two] = path.sittings;
  await page.evaluate((steps, moments) => {
    const A = window.FALLASKOLI, S = A.S, g = S.guide;
    const d = new Date(), day = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
    for (const id of steps) g.done[id] = { d: day, by: "sitting" };
    for (const m of moments) g.told[m] = day;
    S.totalAnswers = 20; S.totalCorrect = 16;
    A.refresh(); A.next();
  }, [...one.steps, ...two.steps], [...path.start, one.before, one.after, two.before, two.after].filter(Boolean));
  await sleep(300);
  await page.keyboard.press("Escape");
  const pageNow = (id) => page.evaluate((id) => {
    window.FALLASKOLI.openView("lessons", id);
    const b = document.getElementById("lsnbody");
    return { buttons: b.querySelectorAll("[data-practice]").length, list: (b.querySelector("section.lsnpractice p") || {}).textContent || "",
      later: (b.querySelector("[data-practice-later]") || {}).textContent || "" };
  }, id);
  const metNames = [...one.types, ...two.types];
  const foll = await pageNow("foll");
  ok(foll.buttons === 2, `a page with met types offers "Æfa þetta": ${JSON.stringify(foll)}`);
  ok(!/Beygingartafla/.test(foll.list), `…and names only the met types (${metNames.join(", ")}), not tbl_no: ${foll.list}`);
  const lo = await pageNow("samraemi");
  const n = path.typeAt.lo_samr.n;
  ok(lo.buttons === 0, `a page whose types are not met offers no "Æfa þetta": ${JSON.stringify(lo)}`);
  ok(lo.later === TEXTS.lessons.opens.replace("{n}", n), `…but says when it opens (lota ${n}): ${JSON.stringify(lo.later)}`);
  const off = await pageNow("samsettar-tidir");
  ok(off.buttons === 0 && !off.later, `a page of a type year 8 never has says nothing of when: ${JSON.stringify(off)}`);
  /* While a session runs, reading does not replace it. */
  await page.evaluate(() => window.FALLASKOLI.startRun("nafnord", 10));
  await sleep(300);
  const mid = await pageNow("foll");
  ok(mid.buttons === 0, `no "Æfa þetta" while a session is running: ${JSON.stringify(mid)}`);
  await shot(page, vp, "lesefni-mid-session");
  await page.evaluate(() => { window.FALLASKOLI.endRun(true); window.FALLASKOLI.runDone = null; });
  await pageNow("samraemi");
  await page.evaluate(() => document.querySelector("[data-practice-later]").scrollIntoView({ block: "center" }));
  await shot(page, vp, "lesefni-opens-later");
  await ctx.close();
}

/* ---------- without a server: nothing announced that cannot happen (review M6) ---------- */

/** Opened from a file there is no server, so no classmates and no group:
    the explanations of Einvígi and of Skólastofan say so, and the practice
    duel is still offered. */
async function noServer(vp) {
  where = `[${vp.name} no server]`;
  const { ctx, page } = await open(vp);
  await waitBeat(page, "the welcome");
  await page.keyboard.press("Escape");
  await waitNoBeat(page);
  const said = await page.evaluate(() => {
    const A = window.FALLASKOLI;
    const texts = (bs) => (bs || []).map((b) => b.text);
    return { server: !!A.server, einvigi: texts(A.sitting.shows("einvigi")), flipar: texts(A.sitting.shows("flipar")),
      offer: (A.sitting.shows("einvigi") || []).some((b) => b.offer === "practice") };
  });
  const W = TEXTS.shows;
  ok(!said.server, "opened from a file, there is no server");
  ok(said.einvigi[0] === W.einvigi.roomAlone.text && !said.einvigi.includes(W.einvigi.room.text),
    `Einvígi does not promise classmates without a server: ${JSON.stringify(said.einvigi)}`);
  ok(said.offer && said.einvigi.some((t) => t.startsWith(W.einvigi.practiceAlone.text.slice(0, 20))) && !said.einvigi.some((t) => /stigatöflu|hópsins/.test(t)),
    `…the practice duel is still offered, with no word of a leaderboard or the group's goals: ${JSON.stringify(said.einvigi)}`);
  ok(said.flipar.includes(W.flipar.classAlone.text) && !said.flipar.includes(W.flipar.class.text),
    `Skólastofan does not announce a group without a server: ${JSON.stringify(said.flipar)}`);
  await ctx.close();
}

/* ---------- Skólastofan: the leaderboard and the group's goal (review I5) ------------------ */

/** Two sittings in, the tabs explained: Skólastofan is there, but its
    leaderboard and the group's goal wait for the duels' explanation, which
    on a server shows them (the practice duel's card last). */
async function classroom(vp) {
  where = `[${vp.name} classroom]`;
  const F = TEXTS.features, W = TEXTS.shows;
  const path = computePath(createPolicy(null, { ...presetPolicy(8) }));
  const [one, two] = path.sittings;
  const GOAL = { goal: { kind: "rett", n: 500 }, progress: { kind: "rett", done: 120, target: 500 } };
  /** A new page, two sittings in: the welcome done, Merki explained or not,
      and a stand-in server (with or without a goal for the group) or none. */
  const start = async ({ server, goal = null, merki = false }) => {
    const { ctx, page } = await open(vp);
    await waitBeat(page, "the welcome");
    await click(page, '#guide .gyear[data-year="8"]');
    await waitFor(page, "document.querySelector('#guide [data-kind=map]')", "the map of the journey");
    await page.keyboard.press("Escape");
    await waitNoBeat(page);
    await page.evaluate((steps, moments, server, goal) => {
      const A = window.FALLASKOLI, S = A.S, g = S.guide;
      const d = new Date(), day = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
      for (const id of steps) g.done[id] = { d: day, by: "sitting" };
      for (const m of moments) g.told[m] = day;
      g.told["feature:_parts"] = day; g.told["feature:_parts2"] = day;
      if (server) {
        A.server = { duels: async () => ({ duels: [] }), teamDuels: async () => ({ duels: [] }),
          classGoal: async () => A.classGoal, assignments: async () => ({ assignments: [] }) };
        A.duelLoadedAt = Date.now();
        A.classGoal = goal;
        A.roster = [{ id: "u2", name: "Bekkjarfélagi", badgeIds: ["first"] }];
      }
      A.refresh(); A.next();
    }, [...one.steps, ...two.steps], [...path.start, one.before, one.after, two.before, two.after, ...(merki ? ["feature:merki"] : [])].filter(Boolean),
    server, goal);
    await sleep(300);
    await page.keyboard.press("Escape");
    return { ctx, page };
  };
  const told = (page) => page.evaluate(() => Object.keys(window.FALLASKOLI.S.guide.told));
  /** The explanation of Einvígi, as its place on the path shows it, played
      through; the practice duel it offers is declined. Its titles. */
  const playEinvigi = async (page) => {
    await page.evaluate(() => { window.FALLASKOLI.sitting.showMoment("feature:einvigi"); });
    await waitBeat(page, "the explanation of Einvígi");
    const titles = [];
    for (let k = 0; k < 12; k++) {
      const b = await beat(page);
      if (!b) { await sleep(150); if (!(await beat(page))) break; continue; }
      titles.push(b.title);
      if (b.title === F.stigatafla.nm) ok(await shown(page, '[data-guide="class.board"]'), "the leaderboard is on the screen while it is pointed at");
      if (b.title === F.hopmarkmid.nm) ok(await shown(page, '[data-guide="class.goal"]'), "the group's goal is on the screen while it is pointed at");
      if (b.title === W.einvigi.roster.nm) ok(await shown(page, '[data-guide="class.roster"]'), "Bekkjarfélagar is on the screen while it is pointed at");
      await click(page, b.alt && /æfingaeinvígi/i.test(b.title) ? "#guide .galt" : "#guide .gnext");
      await sleep(160);
    }
    await waitNoBeat(page);
    return titles;
  };

  /* 1. No server: before the duels are explained the room says only what
        will come — the duels, and not a leaderboard or a goal there will
        never be (review N6). */
  {
    const { ctx, page } = await start({ server: false });
    await page.evaluate(() => window.FALLASKOLI.openView("class"));
    await sleep(200);
    const leak = await closedShown(page);
    ok(!leak.length, `Skólastofan shows nothing closed before the duels are explained: ${leak.join(", ")}`);
    ok(!(await shown(page, '[data-guide="class.board"]')), "the leaderboard waits for its explanation");
    ok((await shown(page, "#classwait")) && (await text(page, "#classwait")) === TEXTS.classroom.waitsAlone,
      "…and one line says what will come — with no server, only the duels");
    await shot(page, vp, "class-before-einvigi");
    const titles = await playEinvigi(page);
    ok(!titles.includes(F.stigatafla.nm) && !titles.includes(F.hopmarkmid.nm),
      `with no server the duels' explanation shows no leaderboard and no goal: ${titles.join(" > ")}`);
    const t = await told(page);
    ok(t.includes("feature:einvigi") && !t.includes("feature:stigatafla") && !t.includes("feature:hopmarkmid"),
      `…and neither is written down as explained (review N1): ${t.filter((x) => /einvigi|stigatafla|hopmarkmid/.test(x))}`);
    await page.evaluate(() => window.FALLASKOLI.openView("class"));
    await sleep(200);
    ok(!(await shown(page, '[data-guide="class.board"]')) && !(await shown(page, "#classwait")),
      "the room has the duels, no leaderboard, and no line that something will come");
    const leak2 = await closedShown(page);
    ok(!leak2.length, `…and nothing closed: ${leak2.join(", ")}`);
    await ctx.close();
  }

  /* 2. A server and a goal, Merki explained: the duels' explanation points
        at the leaderboard, the goal and Bekkjarfélagar, and the leaderboard
        and the goal are written down as explained by it. */
  {
    const { ctx, page } = await start({ server: true, goal: GOAL, merki: true });
    await page.evaluate(() => window.FALLASKOLI.openView("class"));
    await sleep(200);
    ok((await text(page, "#classwait")) === TEXTS.classroom.waits, "on a server the line names the leaderboard and the goal");
    ok(!(await shown(page, '[data-guide="class.roster"]')), "Bekkjarfélagar waits for the room's explanation");
    const leak = await closedShown(page);
    ok(!leak.length, `nothing closed before the duels are explained: ${leak.join(", ")}`);
    const titles = await playEinvigi(page);
    ok(titles.includes(F.stigatafla.nm) && titles.includes(F.hopmarkmid.nm) && titles.includes(W.einvigi.roster.nm)
      && titles.indexOf(W.einvigi.practice.nm) === titles.length - 1,
      `on a server the duels' explanation shows the leaderboard, the goal and Bekkjarfélagar, the practice duel last: ${titles.join(" > ")}`);
    const t = await told(page);
    ok(["feature:einvigi", "feature:stigatafla", "feature:hopmarkmid"].every((x) => t.includes(x)), "…and all three are written down");
    await page.evaluate(() => window.FALLASKOLI.openView("class"));
    await sleep(400);
    ok(!(await beat(page)), "Skólastofan opened again explains nothing again");
    ok(await shown(page, '[data-guide="class.board"]') && await shown(page, '[data-guide="class.goal"]') && await shown(page, '[data-guide="class.roster"]'),
      "the leaderboard, the goal and Bekkjarfélagar are on the screen");
    await shot(page, vp, "class-after-einvigi");
    await ctx.close();
  }

  /* 3. A server, no goal when the duels are explained (the usual case early
        on): the goal is not written down then; it is explained the first
        time it is drawn, once, on its own card. */
  {
    const { ctx, page } = await start({ server: true, goal: null });
    const titles = await playEinvigi(page);
    ok(titles.includes(F.stigatafla.nm) && !titles.includes(F.hopmarkmid.nm) && !titles.includes(W.einvigi.roster.nm),
      `no goal, Merki not explained: the leaderboard only: ${titles.join(" > ")}`);
    let t = await told(page);
    ok(t.includes("feature:stigatafla") && !t.includes("feature:hopmarkmid"), "the goal is not written down as explained");
    await page.evaluate((goal) => { const A = window.FALLASKOLI; A.classGoal = goal; A.openView("class"); }, GOAL);
    await waitBeat(page, "the explanation of the group's goal");
    const b = await beat(page);
    ok(b && b.kind === "spotlight" && b.title === F.hopmarkmid.nm && b.text === W.hopmarkmid.goal.text,
      `the first goal drawn is explained there: ${JSON.stringify(b && [b.kind, b.title])}`);
    ok(b && b.ring && await shown(page, '[data-guide="class.goal"]'), "…with the ring on the goal's card");
    await shot(page, vp, "class-goal-explained");
    await guideNext(page);
    await waitNoBeat(page);
    t = await told(page);
    ok(t.includes("feature:hopmarkmid"), "…and written down");
    await page.evaluate(() => window.FALLASKOLI.openView("practice"));
    await page.evaluate(() => window.FALLASKOLI.openView("class"));
    await sleep(400);
    ok(!(await beat(page)), "drawn again, it is not explained again");
    ok((await page.evaluate(() => window.FALLASKOLI.sitting.log().filter((e) => e.moment === "feature:hopmarkmid").length)) === 1, "…it was shown once");
    const leak = await closedShown(page);
    ok(!leak.length, `nothing closed on the screen: ${leak.join(", ")}`);
    await ctx.close();
  }
}

/* ---------- the year, offered once after the first three flokkar ------------------------ */

/** A pupil who said year 8 and whose first three flokkar went very well is
    offered year 9's material, once: a card at rest, declined or taken. */
async function yearOffer(vp, { take }) {
  where = `[${vp.name} year]`;
  through.vp = vp;
  const { ctx, page } = await open(vp);
  const Y = TEXTS.year;
  await waitBeat(page, "the welcome");
  await click(page, '#guide .gyear[data-year="8"]');
  await waitFor(page, "document.querySelector('#guide [data-kind=map]')", "the map of the journey");
  await page.keyboard.press("Escape");
  await waitNoBeat(page);
  /* The first three flokkar done, and done well: written as the sittings write it. */
  const path = computePath(createPolicy(null, { ...presetPolicy(8) }));
  const upTo = path.skills[2].done;
  const first = path.sittings.filter((x) => x.n <= upTo);
  const before = await page.evaluate((steps, moments, skills) => {
    const A = window.FALLASKOLI, S = A.S, g = S.guide;
    const d = new Date(), day = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
    for (const id of steps) g.done[id] = { d: day, by: "sitting" };
    for (const m of moments) g.told[m] = day;
    for (const sk of skills) S.difficulty[sk] = { ...(S.difficulty[sk] || {}), d: 7, h: "111111111111" };
    S.totalAnswers = 80; S.totalCorrect = 76;
    A.next();
    return { m: document.querySelectorAll("#guidemap .gmini").length, off: !!(S.policy && S.policy.levels && S.policy.levels[6] === false) };
  }, first.flatMap((x) => x.steps), [...path.start, ...first.flatMap((x) => [x.before, x.after]).filter(Boolean)], path.skills.slice(0, 3).map((x) => x.id));
  /* Years 8 and 9 have the same flokkar; year 9 adds þyngd 6 (core/policy.js:
     only what is switched OFF is stored). */
  ok(before.off, "the pupil's material is year 8's");
  await waitBeat(page, "the offer of the year");
  const b = await beat(page);
  ok(b.kind === "card" && b.title === fill(Y.higherTitle, { y: 9 }), `the year above is offered at rest, once the first three flokkar are done: ${JSON.stringify(b && b.title)}`);
  ok(b.next === fill(Y.higherYes, { y: 9 }) && b.alt === Y.no, `it is an offer with two answers: ${b.next} / ${b.alt}`);
  ok(b.text.startsWith(fill(Y.higherText, { y: 9 })) && !b.text.includes(Y.change),
    `it does not point at Stillingar before Stillingar has been explained: ${b.text}`);
  ok(b.inside, "the card is inside the window");
  await shot(page, vp, "year-offer");
  if (take) await guideNext(page); else await click(page, "#guide .galt");
  await waitNoBeat(page);
  await sleep(300);
  const after = await page.evaluate(() => {
    const A = window.FALLASKOLI;
    return { on: !(A.S.policy && A.S.policy.levels && A.S.policy.levels[6] === false), told: Object.keys(A.S.guide.told), main: (document.getElementById("guidestart") || {}).textContent || "" };
  });
  ok(after.told.includes("feature:_year"), "the offer is written down: it is made once");
  ok(after.on === take, take ? "taken: the material is year 9's now" : "declined: the material stays year 8's");
  const mNow = Number((/af (\d+)/.exec(after.main) || [])[1]);
  const want = take ? computePath(createPolicy(null, { ...presetPolicy(9) })).m : path.m;
  ok(mNow === want, `the path is computed for the material chosen (M ${path.m} → ${mNow}, expected ${want})`);
  ok(new RegExp(`Kynningaráfangi ${upTo + 1} af`).test(after.main), `…and the pupil goes on from where they are: ${after.main.trim()}`);
  /* Home again: it is not offered a second time. */
  await page.evaluate(() => window.FALLASKOLI.next());
  await sleep(400);
  const again = await beat(page);
  ok(!again || !/bekkjar/.test(again.title), `the year is not offered twice: ${again && again.title}`);
  await ctx.close();
}

/* ---------- what a teacher starts, and what a classmate sends ---------------------------- */

/** A pupil one sitting in. A classmate's challenge stays off the screen (duels
    are not explained yet, and their needs are not met); a team duel the
    teacher sets is explained at rest, on its own strip; a live round the
    teacher opens is explained as it arrives. */
async function teacherStarts(vp) {
  where = `[${vp.name} teacher]`;
  through.vp = vp;
  const { ctx, page } = await open(vp);
  const F = TEXTS.features, W = TEXTS.shows;
  await waitBeat(page, "the welcome");
  await click(page, '#guide .gyear[data-year="8"]');
  await waitFor(page, "document.querySelector('#guide [data-kind=map]')", "the map of the journey");
  await page.keyboard.press("Escape");
  await waitNoBeat(page);
  const path = computePath(createPolicy(null, { ...presetPolicy(8) }));
  const one = path.sittings[0];
  await page.evaluate((steps, moments) => {
    const A = window.FALLASKOLI, S = A.S, g = S.guide;
    const d = new Date(), day = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
    for (const id of steps) g.done[id] = { d: day, by: "sitting" };
    for (const m of moments) g.told[m] = day;
    S.totalAnswers = 10; S.totalCorrect = 8;
    A.next();
  }, one.steps, [...path.start, one.before, one.after].filter(Boolean));
  await sleep(300);
  ok(!(await beat(page)), "at rest after the first sitting nothing is owed");
  const told = () => page.evaluate(() => Object.keys(window.FALLASKOLI.S.guide.told));

  /* 1. A classmate's challenge: kept underneath, not shown, not explained. */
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
  ok(!(await beat(page)), "a challenge before duels can be explained brings no explanation");
  ok(!/skorar á þig/.test((await text(page, "#duelbar")) || ""), "…and is not on the screen");
  ok(await page.evaluate(() => (window.FALLASKOLI.duelList || []).some((v) => v.id === "d1")), "…though it is kept underneath");
  ok(!(await told()).includes("feature:einvigi"), "duels are not written down as explained");
  await page.evaluate(() => window.FALLASKOLI.startDuel("d1"));
  await sleep(150);
  ok(await page.evaluate(() => !window.FALLASKOLI.duelRun && !window.FALLASKOLI.duelStarting), "…and it cannot be started by any way in");

  /* 2. The teacher sets a team duel: explained at rest, on the strip itself. */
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
  await waitBeat(page, "the explanation of the team duel");
  let b = await beat(page);
  ok(b && b.kind === "spotlight" && b.title === F.lidaeinvigi.nm && b.text === W.lidaeinvigi.strip.text,
    `the team duel is explained when the teacher first sets one: ${JSON.stringify(b && [b.kind, b.title])}`);
  ok(b && b.inside && await shown(page, '#duelbar [data-guide="practice.teamduel"]'), "the ring is on the strip of the duel itself, and the words are inside the window");
  await shot(page, vp, "feature-lidaeinvigi");
  await guideNext(page);
  await waitNoBeat(page);
  ok((await told()).includes("feature:lidaeinvigi"), "it is written down");
  ok(await shown(page, '#duelbar [data-guide="practice.teamduel"]'), "the strip stays once explained");

  /* 3. The teacher opens a live round: explained as it arrives. */
  await page.evaluate(async () => {
    const A = window.FALLASKOLI;
    const server = A.server, profile = A.profile;
    A.server = { live: async () => ({ round: { id: "r1", name: "8. A", n: 8, secs: 30, players: 3, phase: "lobby", joined: false } }) };
    A.profile = { role: "learner" };
    try { await A.loadLive(); } finally { A.server = server; A.profile = profile; }
  });
  await waitBeat(page, "the explanation of the live round");
  b = await beat(page);
  ok(b && b.kind === "spotlight" && b.title === F.lifandi_umferd.nm && b.text === W.lifandi_umferd.strip.text,
    `the live round is explained when the teacher first opens one: ${JSON.stringify(b && [b.kind, b.title])}`);
  ok(b && b.inside && await shown(page, '[data-guide="practice.live"]'), "the ring is on the round's own strip");
  await shot(page, vp, "feature-lifandi-umferd");
  await guideNext(page);
  await waitNoBeat(page);
  ok((await told()).includes("feature:lifandi_umferd"), "it is written down");
  ok(await shown(page, '[data-guide="practice.live"]'), "the strip stays once explained");
  await ctx.close();
}

/* Years 9 and 10, the same whole walk (each a part of its own, so that
   `FLOW=whole10` runs one year alone). */
const whole9 = (vp) => whole(vp, { year: 9 });
const whole10 = (vp) => whole(vp, { year: 10 });

/* `FLOW=firstScreen,flow` runs only those parts (the default set when
   unset; `FLOW=all` every part). Not in the default set: year 9 at 390 px
   and year 10 at 390 px (`EXTRA`), each another whole walk. */
const EXTRA = new Set(["whole9@390", "whole10@390"]);
const ALL = process.env.FLOW === "all";
const ONLY = process.env.FLOW && !ALL ? new Set(process.env.FLOW.split(",")) : null;
const run = async (fn, vp, ...a) => {
  const id = `${fn.name}@${vp.name}`;
  if (ONLY ? ONLY.has(fn.name) || ONLY.has(id) : ALL || !EXTRA.has(id)) {
    const t0 = Date.now();
    await fn(vp, ...a);
    if (process.env.FLOW_TIMES) console.error(`  ${id}: ${((Date.now() - t0) / 1000).toFixed(0)} s`);
  }
};
try {
  await run(firstScreen, PHONE);
  await run(firstScreen, DESK);
  await run(noServer, DESK);
  await run(classroom, PHONE);
  await run(classroom, DESK);
  await run(lesefni, PHONE);
  await run(lesefni, DESK);
  await run(assignment, PHONE);
  await run(assignment, DESK);
  await run(narrowTail, PHONE);
  await run(narrowTail, DESK);
  await run(teacherStarts, PHONE);
  await run(teacherStarts, DESK);
  await run(yearOffer, PHONE, { take: false });
  await run(yearOffer, DESK, { take: true });
  await run(whole, PHONE);
  await run(whole, DESK);
  await run(whole9, DESK);
  await run(whole10, DESK);
  await run(whole9, PHONE);
  await run(whole10, PHONE);
  await run(flow, PHONE, { poor: true });
  await run(flow, DESK, { poor: false });
  await run(before, PHONE);
  await run(before, DESK);
} catch (e) {
  problems.push(`${where} the flow stopped: ${e && e.stack ? e.stack.split("\n").slice(0, 3).join(" | ") : e}`);
}
await browser.close();

if (problems.length) {
  console.error(`\nguide-flow-test: ${problems.length} problem(s) in ${checks} checks:`);
  for (const p of problems) console.error("  ✗ " + p);
  process.exit(1);
}
console.log(`guide-flow-test: all ${checks} checks passed.`);
