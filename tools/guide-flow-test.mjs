/* Námsleiðin as a new pupil meets it (src/js/ui/sitting.js, #282), in a real
   browser, on the built file — at 390 px (a phone, touch) and at 1280 px.

   One brand-new pupil of year 8 is driven through the whole of it:

     * the first run: welcome → the year → the map of the journey → the
       first sitting. No placement round; `startGuide` has been called;
     * the home screen of a pupil on the guide: the compact map, ONE main
       button ("Lota N af M: flokkur"), free practice below it from what is
       open, and what is not open named with the sitting that opens it;
     * sittings 1–4, three beats each: the moment before (spotlights on the
       real screen), the offer of the flokkur's Lesefni page BOTH ways
       ("Lesa fyrst" and back, "Beint í æfingu"), the practice with the new
       types first and their worked example, "Lota N af M" in the line, the
       summary with one way on, the moment after where the result landed;
     * the first question's parts are pointed at, once;
     * a flokkur's first sitting places it;
     * leaving midway does not advance, and the sitting played again shows
       the worked example again; a poor result advances all the same;
     * the gate holds in free practice between sittings;
     * the map advances; the Færnikort says "Opnast í lotu N" and "Nýr flokkur";
     * after a long break the next sitting says it is a refresher;
     * a pupil with progress from before the guide sees no guide, and a saved
       state with the old `tour` record loads.

   Run with:  node tools/guide-flow-test.mjs [path/to/file.html]
   `BT_TRACE=1` prints every check. `GUIDE_SHOTS=/some/folder` saves a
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
import { TEXTS } from "../src/js/core/guide-tuning.js";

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

async function flow(vp, { poor }) {
  where = `[${vp.name}]`;
  const { ctx, page } = await open(vp);

  /* ---- 1. the first run: welcome → year → map → Lota 1 ---- */
  await waitBeat(page, "the welcome");
  let b = await beat(page);
  ok(b && b.kind === "card" && b.title === TEXTS.welcome.title, `the first thing a new pupil sees is the welcome, got ${JSON.stringify(b)}`);
  ok(await page.$$eval("#guide .gyear", (els) => els.length) === 4, "the welcome asks the year: three years and “I don't know”");
  ok(b && b.inside, "the welcome is inside the window");
  let s = await state(page);
  ok(s.guide && s.guide.on && !s.guide.done.length, "startGuide was called as the welcome opened");
  ok(!s.run, "no placement round, no session, runs under the welcome");
  await shot(page, vp, "01-welcome");
  await click(page, '#guide .gyear[data-year="8"]');
  await waitFor(page, "document.querySelector('#guide [data-kind=map]')", "the map of the journey");
  b = await beat(page);
  const M = await page.evaluate(() => window.FALLASKOLI.guide && document.querySelectorAll("#guide .gstop").length);
  ok(M > 10, `the map shows the sittings of the path (${M})`);
  ok(b.title === TEXTS.welcome.mapTitle && b.text.includes(TEXTS.features.namsleidin.text), "the map explains what Námsleiðin is");
  ok(b.text.includes(`${M} lotur`), `the number of sittings in the text is the path's own (${M}): ${b.text}`);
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
  ok(line.startsWith(fill(L.sitting, { n: 1, m: M })), `the session's line says “Lota 1 af ${M}”: ${line}`);
  ok(await shown(page, "#task .workedex"), "the new type opens with its worked example");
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
  ok(parts[0] === TEXTS.parts.example.nm && parts.includes(TEXTS.parts.flag.nm), `the first question's parts are pointed at: ${parts.join(", ")}`);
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
    later: [...document.querySelectorAll("#task .laterlist li")].map((x) => x.textContent.replace(/\s+/g, " ").trim()),
    today: !!document.getElementById("todaystart"),
    wide: document.documentElement.scrollWidth > innerWidth + 1,
    focus: document.activeElement && document.activeElement.id,
  }));
  let h = await home();
  ok(h.go.length === 1, `ONE main button on the home screen, got ${JSON.stringify(h.go)}`);
  ok(h.main.includes(fill(H.go, { n: 1, m: M, what: "Nafnorð" })), `the main button names the sitting and its flokkur: ${h.main}`);
  ok(h.mini.includes(fill(L.sitting, { n: 1, m: M })), `the compact map is over it: ${h.mini}`);
  ok(/Settu orðið í rétt horf/.test(h.note), `the button's note says what is new: ${h.note}`);
  ok(h.topics.length === 1 && h.topics[0] === "nafnord", `free practice offers only what is open: ${h.topics}`);
  ok(!h.today, "Lota dagsins is not offered before the path opens it");
  ok(h.later.length >= 8 && h.later[0].includes("Lýsingarorð") && h.later[0].includes(fill(H.opens, { n: 4 })),
    `what is not open is named with the sitting that opens it: ${h.later[0]}`);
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
  ok((await text(page, "#task .summary .guideline")).includes("Settu orðið í rétt horf"), "…and what the pupil has now met");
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
  await guideNext(page);
  await waitFor(page, "document.getElementById('guidestart') && !document.getElementById('guide')", "the home screen after sitting 1");
  s = await state(page);
  ok(s.guide.told.includes("feature:faernikort"), "the moment is written down as explained");
  ok(s.view === "practice", "then back to the home screen");
  h = await home();
  ok(h.main.includes(fill(H.go, { n: 2, m: M, what: "Nafnorð" })), `the map has advanced: ${h.main}`);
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
  await shot(page, vp, "11-faernikort");
  await page.evaluate(() => window.FALLASKOLI.openView("practice"));

  /* ---- 7. the gate holds in free practice between sittings ---- */
  await click(page, "#runstart");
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
  for (let k = 0; k < 4 && (b = await beat(page)) && b.kind === "spotlight"; k++) {
    before.push(b.title);
    ok(!!b.ring && b.inside, `“${b.title}” is a spotlight on the real screen, inside the window`);
    if (k === 0) await shot(page, vp, "12-before-tabs");
    await guideNext(page);
    await sleep(150);
  }
  ok(before.join("|") === `${TEXTS.features.flipar.nm}|${TEXTS.features.lesefni.nm}`, `before sitting 2: ${before.join(", ")}`);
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
  await shot(page, vp, "15-question-lota-2");
  asked = await playOut(page, (i) => !poor || i % 3 === 0);
  ok(asked[0] === "no_val" && asked.filter((t) => t === "no_val").length >= 3, `sitting 2's new type first: ${asked.join(" ")}`);
  ok(asked.every((t) => ["no_val", "fill"].includes(t)), "the rest is what is met");
  await waitFor(page, "document.querySelector('#task .summary')", "the summary of sitting 2");
  await closeBadges(page);
  await click(page, "#task .summary [data-next=guide]");
  await waitFor(page, "document.getElementById('guidestart') && !document.getElementById('guide')", "home after sitting 2 (it has no moment after)");
  ok((await home()).main.includes(fill(L.sitting, { n: 3, m: M })), "sitting 3 is next");

  /* ---- 9. sitting 3: no beat before; XP after, on the summary ---- */
  await click(page, "#guidestart");
  await waitFor(page, "window.FALLASKOLI.run && window.FALLASKOLI.cur", "sitting 3 (nothing before it)");
  asked = await playOut(page, (i) => !poor || i % 2 === 0);
  ok(asked[0] === "tbl_no", `sitting 3's new type first: ${asked.join(" ")}`);
  await waitFor(page, "document.querySelector('#task .summary')", "the summary of sitting 3");
  await closeBadges(page);
  await click(page, "#task .summary [data-next=guide]");
  await waitBeat(page, "the moment after sitting 3");
  b = await beat(page);
  ok(b.title === TEXTS.features.xp.nm && b.kind === "spotlight" && !!b.ring, `XP is explained on the summary's own XP figure: ${JSON.stringify(b)}`);
  await shot(page, vp, "16-after-xp");
  await guideNext(page);
  await waitFor(page, "document.getElementById('guidestart') && !document.getElementById('guide')", "home after sitting 3");
  h = await home();
  ok(h.main.includes(fill(H.go, { n: 4, m: M, what: "Lýsingarorð" })), `the next flokkur is next: ${h.main}`);
  ok(h.topics.join() === "nafnord", "the picker still offers only the open flokkur");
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
  ok(b.title === TEXTS.features.thyngd.nm, `Þyngd is explained after the new flokkur's first sitting: ${b.title}`);
  await shot(page, vp, "19-after-thyngd");
  await guideNext(page);
  await waitFor(page, "document.getElementById('guidestart') && !document.getElementById('guide')", "home after sitting 4");
  h = await home();
  ok(h.main.includes(fill(L.sitting, { n: 5, m: M })), "sitting 5 is next");
  ok(h.topics.join() === "nafnord,lysingarord", `the picker now offers the two open flokkar: ${h.topics}`);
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

try {
  await flow(PHONE, { poor: true });
  await flow(DESK, { poor: false });
  await before(PHONE);
  await before(DESK);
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
