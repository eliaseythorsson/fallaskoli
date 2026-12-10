/* The guided first run, in a real browser, on the built
   file — at 390 px (a phone, touch) and at 1280 px (a desktop).

   What is held here, because only a browser can say it:

     * a pupil with nothing answered is met by the welcome, once; the whole
       first run can be completed with real clicks and real typing — the
       year, the placement round, what it found, a pointer at each tab in
       the order of the tabs (Skólastofan only on a server, where the pupil
       has a class) — and goes on in the pupil's first Lota dagsins: a
       pointer at each part its first question has (the worked example, 📖,
       Vísbending, 🚩), one more at the explanation once it is answered,
       and then the session is played to its summary, which is where the
       badges held through all of it are shown (#151); after the summary's
       badge windows, a pointer at the summary, at what changed on
       Færnikort, at what was won, and a last card (#152) — for a pupil who
       left that session, after the first Lota dagsins finished later, on
       any device;
     * the placement round moves up after a right answer and down after a
       wrong one, offers no second try and no "Þrjár í röð", opens no badge
       window, and writes every level with the source "placement";
     * every pointer points at an element that is on the screen, the ring is
       round that element, and the small board beside it is inside the
       viewport and not on top of it;
     * "Sleppa kynningunni" works on every screen, Escape does the same, and
       skipped or done it does not come back after a reload;
     * a pupil with progress from before it existed is not met by it, and
       can start it from Stillingar;
     * the keyboard stays inside the dialog, the page behind is inert, and
       nothing is animated for a pupil who asked for no motion;
     * nothing scrolls sideways on any of its screens;
     * on a server: a new account is met by it, a teacher is not, and the
       record comes back from the server after a login on another device.

   Run with:  CHROME_PATH=/usr/bin/google-chrome node tools/tour-test.mjs
   `BT_TRACE=1` prints every check. `TOUR_SHOTS=/some/folder` saves a picture
   of every screen at both sizes, to be looked at by a person: whether it is
   clear and good to look at is not something a check can say.
   Exit code 2: no Chromium (skipped).                                         */

import puppeteer from "puppeteer-core";
import path from "node:path";
import { htmlPath } from "../lib/version.mjs";
import { fileURLToPath } from "node:url";
import { existsSync } from "node:fs";
import fs from "node:fs/promises";
import os from "node:os";
import { createApp } from "../server/server.mjs";
import { hashPassword, newId } from "../server/auth.mjs";
import { PLACEMENT_SKIP, MIN_QUESTIONS, MAX_QUESTIONS, TOUR_STEPS, QUESTION_STEPS, AFTER_STEPS } from "../src/js/core/placement.js";
import { TEXT } from "../src/js/ui/tour.js";
import { overallLevel, overallNeed } from "../src/js/core/progress.js";
import { ENDLESS } from "../src/js/core/run.js";
import { TASKS } from "../src/js/tasks/index.js";
import { sleep } from "./lib.mjs";
/* Requests the server was still handling when a test took it down and
   waited for them (`app.settle`, #215): shown, not counted as a problem. */
const inHand = (left) => { if (left.length) console.log("  (still in hand at cleanup: " + left.join(", ") + ")"); };

const root = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const FILE = "file://" + (process.argv[2] ? path.join(root, process.argv[2]) : htmlPath());
const CHROME = process.env.CHROME_PATH ||
  "/home/claude/.cache/puppeteer/chrome/linux-131.0.6778.204/chrome-linux64/chrome";
if (!existsSync(CHROME)) { console.error("Chrome not found:", CHROME); process.exit(2); }

const problems = [];
let checks = 0;
const TRACE = process.env.BT_TRACE === "1";
const ok = (cond, msg) => {
  checks++;
  if (TRACE) console.error(`  [${String(checks).padStart(3)}] ${cond ? "ok  " : "FAIL"} ${msg}`);
  if (!cond) problems.push(msg);
};
const SHOTS = process.env.TOUR_SHOTS || null;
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
/* The pointers once more where there is least room: a small phone, and a
   phone on its side. */
const SMALL = { name: "360", width: 360, height: 640, isMobile: true, hasTouch: true, deviceScaleFactor: 1 };
const SIDE = { name: "740x360", width: 740, height: 360, isMobile: true, hasTouch: true, deviceScaleFactor: 1 };

/* The same fixed seed as tools/browser-test.mjs, for the same reason: the
   same questions on every run, so a failure can be met again. */
const SEED = Number(process.env.SEED || 20250818);

/* The pointers a pupil without a class meets: every one but Skólastofan's.
   On a server (section 6) the pupil has a class and meets all of them. */
/* Námsleiðin (core/intro.js): a new pupil — on the path — meets the path's
   bar, the Færnikort, Stillingar and the line of "Lota 1 af 20"; the other
   tabs come with Kynning 2. A pupil off the path (a replay by a pupil from
   before it) meets the tabs as before. */
const PATH_STEPS = TOUR_STEPS.filter((id) => ["path", "map", "settings", "line"].includes(id));
const LOCAL_STEPS = PATH_STEPS;
const OFF_STEPS = TOUR_STEPS.filter((id) => id !== "path" && id !== "class");

/** A whole-hour time zone where the local time is now `hour` o'clock: the
    Etc/GMT zones run from UTC−12 to UTC+14, so every hour has one (their
    sign is the POSIX one, the reverse of the offset). */
function zoneAt(hour) {
  let off = (((hour - new Date().getUTCHours()) % 24) + 24) % 24;
  if (off > 14) off -= 24;
  return off === 0 ? "Etc/GMT" : off > 0 ? `Etc/GMT-${off}` : `Etc/GMT+${-off}`;
}

/** A browser of its own (its own storage): a pupil nobody has seen before —
    or one with the saved state given. `hour`: the pupil's clock is put in a
    time zone where it is that hour now (the badges about the clock, and so
    what a first answer wins, follow the hour; see `zoneAt`). */
async function pupil(vp, { state = null, reducedMotion = false, hour = null } = {}) {
  const ctx = await browser.createBrowserContext();
  const page = await ctx.newPage();
  page.on("pageerror", (e) => problems.push(`[${vp.name}] pageerror: ${e.message}`));
  page.on("console", (m) => {
    if (m.type() === "error" && !/favicon|fonts\.g|Failed to load resource/.test(m.text()))
      problems.push(`[${vp.name}] console.error: ${m.text()}`);
  });
  const { name, ...viewport } = vp;
  await page.setViewport(viewport);
  if (hour !== null) await page.emulateTimezone(zoneAt(hour));
  if (reducedMotion) await page.emulateMediaFeatures([{ name: "prefers-reduced-motion", value: "reduce" }]);
  await page.evaluateOnNewDocument((seed) => {
    let s = seed >>> 0;
    Math.random = () => {
      s = (s + 0x6D2B79F5) >>> 0;
      let t = s;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }, SEED);
  await page.goto(FILE, { waitUntil: "domcontentloaded" });
  if (state) {
    await page.evaluate((s) => localStorage.setItem("fallaskoli.v5.local", JSON.stringify(s)), state);
    await page.reload({ waitUntil: "domcontentloaded" });
  }
  await ready(page);
  return { ctx, page, vp };
}

const ready = (page) => page.waitForFunction(
  "window.FALLASKOLI && window.FALLASKOLI.sess && window.FALLASKOLI.tour && document.querySelector('#task .card')",
  { timeout: 20000 });

/** A real click, at the real place: the element is scrolled to and the mouse
    is pressed on its middle. (Not `page.click`: see tools/browser-test.mjs.) */
async function clickHandle(page, h, what) {
  const at = await h.evaluate((el) => {
    if (!el) return null;
    el.scrollIntoView({ block: "center", inline: "center" });
    /* An inline element that wraps (a sentence to pick) has its box's middle
       between its lines, on nothing: its first line's middle is on it. */
    const rs = el.getClientRects();
    const r = rs.length ? rs[0] : el.getBoundingClientRect();
    if (r.width === 0 || r.height === 0) return null;
    /* What is really under that point? A click that would land on something
       else (a board lying over the button) is the bug this test is for. */
    const x = r.left + r.width / 2, y = r.top + r.height / 2;
    const top = document.elementFromPoint(x, y);
    return { x, y, hit: !!top && (top === el || el.contains(top) || top.contains(el)) };
  });
  if (!at) throw new Error("nothing to click: " + what);
  if (!at.hit) throw new Error("something lies over " + what);
  await page.mouse.click(at.x, at.y);
}
const click = async (page, sel) => clickHandle(page, await page.$(sel), sel);
const clickWhere = async (page, fn, ...args) =>
  clickHandle(page, await page.evaluateHandle(fn, ...args), String(fn).slice(0, 60));

/** Does the page scroll sideways, or does anything of the tour hang out of
    the window? */
async function noSideways(page, where) {
  const m = await page.evaluate(() => {
    const W = document.documentElement.clientWidth;
    const out = [...document.querySelectorAll("#tour .tourcard, #tour .tourtip, #tour .tourring")]
      .map((e) => e.getBoundingClientRect()).filter((r) => r.left < -0.5 || r.right > W + 0.5).length;
    return { sw: document.documentElement.scrollWidth, cw: W, iw: window.innerWidth, out };
  });
  ok(m.sw <= m.cw && m.iw <= m.cw + 20, `${where}: the page scrolls sideways (${m.sw} > ${m.cw})`);
  ok(m.out === 0, `${where}: part of the first run is outside the window`);
}

/** The dialog on the screen: is it one, is the page behind it inert, and is
    the keyboard inside it? */
async function dialogOK(page, where) {
  const d = await page.evaluate(() => {
    const dlg = document.querySelector("#tour [role=dialog]");
    const wrap = document.querySelector(".wrap");
    const lab = dlg && document.getElementById(dlg.getAttribute("aria-labelledby"));
    const desc = dlg && document.getElementById(dlg.getAttribute("aria-describedby"));
    return {
      dlg: !!dlg, modal: dlg && dlg.getAttribute("aria-modal"),
      label: lab ? lab.textContent.trim() : "", desc: desc ? desc.textContent.trim().length : 0,
      inert: !!wrap.inert, hidden: wrap.getAttribute("aria-hidden"),
      focusIn: !!dlg && dlg.contains(document.activeElement),
      lang: document.documentElement.lang,
    };
  });
  ok(d.dlg && d.modal === "true", `${where}: no modal dialog`);
  /* At least three letters: the shortest label is a tab's name, "Æfa". */
  ok(d.label.length >= 3 && d.desc > 20, `${where}: the dialog has no label or no description`);
  ok(d.inert && d.hidden === "true", `${where}: the page behind the dialog is not inert`);
  ok(d.focusIn, `${where}: the keyboard focus is not inside the dialog`);
}

const tourGone = (page) => page.evaluate(() => {
  const wrap = document.querySelector(".wrap");
  return !document.getElementById("tour") && !wrap.inert && !wrap.hasAttribute("aria-hidden");
});
const tourRec = (page) => page.evaluate(() => window.FALLASKOLI.S.tour);
const waitCard = (page, title) => page.waitForFunction(
  (t) => (document.querySelector("#tour .tourcard h2")?.textContent || "").includes(t), { timeout: 8000 }, title);
const waitStep = (page, id) => page.waitForFunction(
  (id) => document.getElementById("tour")?.dataset.step === id && !!document.querySelector("#tour .tourtip"),
  { timeout: 8000 }, id);

/* ---------- answering a question of the round, for real --------------------- */

const PLACEMENT_RENDERERS = new Set(TASKS.filter((t) => !PLACEMENT_SKIP.has(t.renderer) && !t.anyOf).map((t) => t.renderer));

/** Answer the question on the board, right or wrong, with the mouse and the
    keyboard, and stop at the verdict. Returns the question's type. */
async function answer(page, correct) {
  const t = await page.evaluate(() => {
    const c = window.FALLASKOLI.cur;
    return {
      type: c.type, typeId: c.typeId, skill: c.skill,
      answers: c.answers || null, rows: c.rows ? c.rows.map((r) => ({ key: r.key, answer: r.answer })) : null,
      fall: c.fall || null, answer: c.answer || null,
      options: c.options || null, targets: c.targets || null,
      second: c.second ? { options: c.second.options, answer: c.second.answer } : null,
      items: c.items ? c.items.map((x) => x.cls) : null,
      good: c.s && c.askRole ? c.s.tok.map((x, j) => (x.r === c.askRole ? j : -1)).filter((j) => j >= 0) : [],
      askGen: !!c.askGen, gen: c.gen || null,
      slots: c.slots ? c.slots.map((s) => s.accepted[0]) : null,
    };
  });
  const type = async (sel, text) => { await click(page, sel); await page.keyboard.type(text); };
  const pickIn = (box, value, right) => clickWhere(page, (box, value, right) => {
    const btns = [...document.querySelectorAll(box + " button")];
    const hit = btns.find((b) => b.dataset.v === value);
    return right ? hit : btns.find((b) => b !== hit) || hit;
  }, box, value, right);
  const pickNth = (boxIndex, k, right) => clickWhere(page, (boxIndex, k, right) => {
    const btns = [...document.querySelectorAll("#task .opts")[boxIndex].querySelectorAll("button")];
    return right ? btns[k] : btns.find((_, j) => j !== k);
  }, boxIndex, k, right);

  if (["fill", "verb", "verbslot", "gap"].includes(t.type)) {
    await type("#ans", correct ? t.answers[0] : "xxrangt");
  } else if (t.type === "smidja" || t.type === "umritun") {
    await type("#ans", correct ? t.answers[0] : "xxrangt orð hér");
  } else if (t.type === "parse") {
    await pickIn('.opts[data-q="fl"]', t.rows[0].answer, correct);
    await click(page, "#check");
    for (let k = 1; k < t.rows.length; k++) {
      await page.waitForSelector(`.opts[data-q="${t.rows[k].key}"]`, { timeout: 3000 });
      await pickIn(`.opts[data-q="${t.rows[k].key}"]`, t.rows[k].answer, true);
    }
    if (await page.evaluate(() => !window.FALLASKOLI.cur.parseDone)) await click(page, "#check");
    await page.waitForSelector("#verdict .verdict", { timeout: 4000 });
    return t;
  } else if (t.type === "govern" || t.type === "indecl" || t.type === "clause") {
    await pickIn("#task .opts", t.type === "govern" ? t.fall : t.answer, correct);
  } else if (t.type === "syntax") {
    await clickWhere(page, (good, right) => {
      const words = [...document.querySelectorAll(".pickw")];
      const hit = words.find((w) => good.includes(+w.dataset.j));
      return right ? hit : words.find((w) => w !== hit) || hit;
    }, t.good, correct);
  } else if (t.type === "choice" || t.type === "hver") {
    const halves = t.second ? [t, t.second] : [t];
    for (let n = 0; n < halves.length; n++)
      await pickNth(n, halves[n].options.indexOf(halves[n].answer), correct || n > 0);
  } else if (t.type === "kenni") {
    if (t.askGen) await type("#ans", correct ? t.gen[0] : "xxrangt");
    await pickNth(0, t.options.indexOf(t.answer), correct);
  } else if (t.type === "slots") {
    const n = await page.$$eval("table.slotbox input", (els) => els.length);
    for (let k = 0; k < n; k++) {
      await clickWhere(page, (k) => document.querySelectorAll("table.slotbox input")[k], k);
      await page.keyboard.type(correct || t.options || k ? t.slots[k] : "xxrangt");
    }
    if (t.options) await clickWhere(page, (k, right) => {
      const btns = [...document.querySelectorAll("#task .opts button")];
      return right ? btns[k] : btns.find((_, j) => j !== k);
    }, t.options.indexOf(t.answer), correct);
  } else if (t.type === "table") {
    /* Each open cell typed into, as a pupil would; the cells the table
       gives (data-given) have nothing to type. Wrong: the first cell only. */
    const cells = await page.$$eval("table.decl input", (els) => els.map((el, k) =>
      (el.disabled || el.readOnly || el.dataset.given !== undefined ? null : { k, forms: window.FALLASKOLI.cur.w.forms[el.dataset.m] || null }))
      .filter(Boolean));
    if (!cells.length || cells.some((c) => !c.forms)) throw new Error("a table with a cell the helper has no form for: " + t.typeId);
    for (const [n, c] of cells.entries()) {
      await clickWhere(page, (k) => document.querySelectorAll("table.decl input")[k], c.k);
      await page.keyboard.type(correct || n ? c.forms[0] : "xxrangt");
    }
  } else if (t.type === "tap") {
    const picks = correct ? t.targets : [await page.evaluate((targets) =>
      [...document.querySelectorAll(".pickw")].map((w) => +w.dataset.j).find((j) => !targets.includes(j)), t.targets)];
    for (const j of picks) await clickWhere(page, (j) => document.querySelector(`.pickw[data-j="${j}"]`), j);
  } else if (t.type === "sort") {
    for (let k = 0; k < t.items.length; k++) await clickWhere(page, (k, v, right) => {
      const btns = [...document.querySelectorAll(".sortrow .opts")[k].querySelectorAll("button")];
      const hit = btns.find((b) => b.dataset.v === v);
      return right ? hit : btns.find((b) => b !== hit) || hit;
    }, k, t.items[k], correct);
  } else {
    throw new Error("the round asked a shape it should leave out: " + t.type + "/" + t.typeId);
  }
  await click(page, "#check");
  await page.waitForSelector("#verdict .verdict", { timeout: 4000 });
  return t;
}

/** The whole round, answered `pattern(i)` right or wrong. Checks every
    question on the way. Returns what was asked. */
async function playRound(page, vp, pattern) {
  const W = `[${vp.name}] the round`;
  const asked = [];
  for (let i = 0; i < 20; i++) {
    const st = await page.evaluate(() => {
      const A = window.FALLASKOLI, r = A.run;
      return r && r.placement ? { i: r.i, n: r.n, level: r.placement.st.level, type: A.cur && A.cur.type,
        skill: A.cur && A.cur.skill, live: A.cur ? A.sess.diff[A.cur.skill] : null,
        line: document.querySelector("#runbar .runline")?.textContent.replace(/\s+/g, " ").trim(),
        insession: document.body.classList.contains("insession") } : null;
    });
    if (!st) break;
    if (i === 0) {
      ok(st.n >= MIN_QUESTIONS && st.n <= MAX_QUESTIONS, `${W} has ${st.n} questions, not ${MIN_QUESTIONS}–${MAX_QUESTIONS}`);
      ok(/Byrjunarstaður/.test(st.line || "") && new RegExp(`1\\s*/\\s*${st.n}`).test(st.line || ""),
        `${W}: the slim line does not name the round and its length: ${st.line}`);
      ok(st.insession, `${W} does not have the screen to itself (body.insession)`);
      await noSideways(page, W + ", first question");
      await shot(page, vp, "3-round-first-question");
    }
    ok(PLACEMENT_RENDERERS.has(st.type), `${W} asked a ${st.type} question`);
    const right = pattern(i);
    let t;
    try { t = await answer(page, right); }
    catch (e) { problems.push(`${W}: question ${i + 1} (${st.type}) could not be answered: ${e.message}`); break; }
    asked.push({ ...st, right, typeId: t.typeId });
    const after = await page.evaluate(() => {
      const A = window.FALLASKOLI, r = A.run;
      return {
        level: r.placement.st.level, i: r.i, n: r.n, hist: r.placement.st.hist.length,
        lo: r.placement.st.lo, hi: r.placement.st.hi,
        retry: !!document.querySelector("#reveal, #verdict .retry"),
        streak: !!document.querySelector(".streakoffer"),
        scrim: !!document.querySelector(".scrim"),
        btn: document.getElementById("check")?.textContent || "",
        verdict: document.querySelector("#verdict .verdict")?.className || "",
      };
    });
    ok(after.hist === i + 1, `${W}: answer ${i + 1} did not reach the staircase`);
    ok(new RegExp(right ? "\\bok\\b" : "\\bno\\b").test(after.verdict) || /slip/.test(after.verdict),
      `${W}: question ${i + 1} (${t.typeId}) was meant ${right ? "right" : "wrong"} and the verdict is "${after.verdict}"`);
    if (right) ok(after.level > st.level || st.level >= after.hi, `${W}: a right answer did not raise the level (${st.level} → ${after.level})`);
    else ok(after.level < st.level || st.level <= after.lo, `${W}: a wrong answer did not lower the level (${st.level} → ${after.level})`);
    ok(!after.retry, `${W}: a wrong answer was offered a second try (${t.typeId})`);
    ok(!after.streak, `${W}: "Þrjár í röð" was offered`);
    ok(!after.scrim, `${W}: a window opened over question ${i + 1}`);
    if (after.i >= after.n) ok(/Sjá byrjunarstaðinn/.test(after.btn), `${W}: the last button says "${after.btn}"`);
    if (i === 2) await shot(page, vp, "3-round-wrong-answer");
    if (after.i >= after.n) await shot(page, vp, "3-round-last-answer");
    await click(page, "#check");
    await page.waitForFunction((i) => {
      const A = window.FALLASKOLI;
      return !A.run || (A.run.i === i + 1 && A.cur && !A.cur.closed);
    }, { timeout: 6000 }, i);
  }
  return asked;
}

/** One pointer: at the right element, on the screen, with its board beside it.
    `steps`: the pointers this pupil meets, for its "2 af 6". */
async function pointerOK(page, vp, id, steps = LOCAL_STEPS) {
  const W = `[${vp.name}] pointer "${id}"`;
  await sleep(350);                     // the ring glides to its place
  const m = await page.evaluate((id) => {
    const A = window.FALLASKOLI;
    /* A tab's pointer is round the tab, with the tab's view open behind it. */
    const target = id === "line" ? document.querySelector("#runbar .runline")
      : id === "path" ? document.querySelector("#task .pathbar .pathsegs")
      : document.querySelector(`nav.tabs button[data-view="${id}"]`);
    const view = id === "line" || id === "path" ? "practice" : id;
    const rect = (e) => { const r = e.getBoundingClientRect(); return { l: r.left, t: r.top, r: r.right, b: r.bottom, w: r.width, h: r.height }; };
    const ring = document.querySelector("#tour .tourring"), tip = document.querySelector("#tour .tourtip");
    const css = target ? getComputedStyle(target) : null;
    return {
      has: !!target, T: target && rect(target), R: ring && rect(ring), P: tip && rect(tip),
      shown: !!target && css.visibility !== "hidden" && css.display !== "none" && target.offsetParent !== null,
      viewOpen: !document.getElementById("view-" + view).hidden,
      mapPane: id === "line" || id === "path" || target?.getAttribute("aria-selected") === "true",
      title: document.querySelector("#tour h2")?.textContent || "",
      tabName: id === "line" || id === "path" ? null : target?.textContent.trim(),
      scrim: !!document.querySelector(".scrim"),
      vw: document.documentElement.clientWidth, vh: window.innerHeight,
      count: document.querySelector("#tour .toureyebrow b")?.textContent || "",
      run: A.run ? A.run.topic : null,
      arrow: getComputedStyle(document.querySelector("#tour .tourarrow")).display,
    };
  }, id);
  ok(m.has && m.shown && m.T.w > 0 && m.T.h > 0, `${W}: its element is not on the page`);
  if (!m.has || !m.R || !m.P) return;
  ok(m.viewOpen && m.mapPane, `${W}: the part of the app it is about is not open`);
  ok(m.T.t >= 0 && m.T.b <= m.vh && m.T.l >= 0 && m.T.r <= m.vw,
    `${W}: its element is outside the window (${JSON.stringify(m.T)}, window ${m.vw}×${m.vh})`);
  ok(Math.abs(m.R.l - m.T.l) <= 10 && Math.abs(m.R.t - m.T.t) <= 10 && Math.abs(m.R.r - m.T.r) <= 10 && Math.abs(m.R.b - m.T.b) <= 10,
    `${W}: the ring is not round its element (ring ${JSON.stringify(m.R)}, element ${JSON.stringify(m.T)})`);
  ok(m.P.l >= 0 && m.P.r <= m.vw && m.P.t >= 0 && m.P.b <= m.vh, `${W}: its board is outside the window (${JSON.stringify(m.P)})`);
  const overlap = !(m.P.r <= m.T.l || m.P.l >= m.T.r || m.P.b <= m.T.t || m.P.t >= m.T.b);
  ok(!overlap, `${W}: its board lies over the element it points at`);
  ok(m.arrow !== "none", `${W}: the board has no arrow towards its element`);
  ok(m.count === `${steps.indexOf(id) + 1} af ${steps.length}`, `${W}: says "${m.count}"`);
  if (m.tabName) ok(m.title === m.tabName, `${W}: is titled "${m.title}", not with its tab's name "${m.tabName}"`);
  ok(!m.scrim, `${W}: a window (a badge?) opened over it`);
  if (id === "line") ok(m.run === (steps === OFF_STEPS ? "dagsins" : "leid"),
    `${W}: no ${steps === OFF_STEPS ? "Lota dagsins" : "path session"} is running under it (${m.run})`);
  await dialogOK(page, W);
  await noSideways(page, W);
  await shot(page, vp, `5-pointer-${TOUR_STEPS.indexOf(id) + 1}-${id}`);
}

/* The parts of a question the pointers of #151 point at (ui/tour.js
   QUESTION_TARGETS). */
const QUESTION_SEL = {
  example: "#task .card .workedex",
  lesson: "#task .eyebrow .lessonlink",
  hint: "#task #hint:not([disabled])",
  flag: "#task .eyebrow .reportflag",
  explain: "#verdict .verdict",
};

/** One pointer on the first question: round its part, on the screen, the
    page behind it inert. */
async function questionPointerOK(page, vp, id) {
  const W = `[${vp.name}] question pointer "${id}"`;
  await sleep(350);
  const m = await page.evaluate((sel) => {
    const A = window.FALLASKOLI;
    const target = document.querySelector(sel);
    const rect = (e) => { const r = e.getBoundingClientRect(); return { l: r.left, t: r.top, r: r.right, b: r.bottom, w: r.width, h: r.height }; };
    const ring = document.querySelector("#tour .tourring"), tip = document.querySelector("#tour .tourtip");
    return {
      has: !!target, T: target && rect(target), R: ring && rect(ring), P: tip && rect(tip),
      vw: document.documentElement.clientWidth, vh: window.innerHeight,
      eyebrow: document.querySelector("#tour .toureyebrow span")?.textContent || "",
      scrim: !!document.querySelector(".scrim"),
      run: A.run ? A.run.topic : null, active: A.tour.active(),
    };
  }, QUESTION_SEL[id]);
  ok(m.has && m.T.w > 0 && m.T.h > 0, `${W}: its element is not on the page`);
  if (!m.has || !m.R || !m.P) return;
  /* A part taller than the window (a long worked example) is ringed as far
     as the window goes. */
  const cut = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
  ok(Math.abs(m.R.l - m.T.l) <= 10 && Math.abs(m.R.r - m.T.r) <= 10
    && Math.abs(m.R.t - cut(m.T.t, 0, m.vh)) <= 10 && Math.abs(m.R.b - cut(m.T.b, 0, m.vh)) <= 10,
    `${W}: the ring is not round its element (ring ${JSON.stringify(m.R)}, element ${JSON.stringify(m.T)})`);
  ok(m.P.l >= 0 && m.P.r <= m.vw && m.P.t >= 0 && m.P.b <= m.vh, `${W}: its board is outside the window (${JSON.stringify(m.P)})`);
  /* Only where there is room for both: a wide part in a low window (a
     phone on its side) leaves the board no side to stand on, and it then
     stands at the bottom of the window, over part of it. */
  const shownH = cut(m.T.b, 0, m.vh) - cut(m.T.t, 0, m.vh);
  const room = shownH + m.P.h + 40 <= m.vh || m.T.w + m.P.w + 40 <= m.vw;
  if (room) {
    /* Against the part of the element on the screen: a tall one runs on
       under the window's edge. */
    const top = cut(m.T.t, 0, m.vh), bottom = cut(m.T.b, 0, m.vh);
    const overlap = !(m.P.r <= m.T.l || m.P.l >= m.T.r || m.P.b <= top || m.P.t >= bottom);
    ok(!overlap, `${W}: its board lies over the element it points at`);
  }
  ok(m.eyebrow === "Fyrsta spurningin", `${W}: the board says "${m.eyebrow}"`);
  ok(m.run === "leid" && m.active, `${W}: it is not in the first run's path session (${m.run})`);
  ok(!m.scrim, `${W}: a window (a badge?) opened over it`);
  await dialogOK(page, W);
  await noSideways(page, W);
  await shot(page, vp, `6-question-${QUESTION_STEPS.indexOf(id) + 1}-${id}`);
}

/** After "Byrja að æfa": the pointers on the first question, in order, each
    part the question has and none it has not. Returns the ids met. */
async function questionPointers(page, vp) {
  const W = `[${vp.name}] the first question`;
  await page.waitForFunction(() => document.getElementById("tour")?.dataset.step && document.querySelector("#tour .tourtip")
    || (window.FALLASKOLI.cur && !document.getElementById("tour")), { timeout: 8000 });
  const has = await page.evaluate((sel) => Object.fromEntries(Object.entries(sel).map(([id, s]) => {
    const e = document.querySelector(s); const r = e && e.getBoundingClientRect();
    return [id, !!r && r.width > 0 && r.height > 0];
  })), QUESTION_SEL);
  const want = QUESTION_STEPS.filter((id) => id !== "explain" && has[id]);
  const met = [];
  for (let k = 0; k < 6; k++) {
    const id = await page.evaluate(() => document.getElementById("tour")?.dataset.step || null);
    if (!id) break;
    met.push(id);
    await questionPointerOK(page, vp, id);
    const count = await page.$eval("#tour .toureyebrow b", (e) => e.textContent).catch(() => "");
    ok(count === `${k + 1} af ${want.length + 1}`, `${W}: pointer "${id}" says "${count}"`);
    if (k === 1) {
      /* Til baka, then on again. */
      await click(page, "#tour-prev");
      await waitStep(page, met[0]);
      await click(page, "#tour-next");
      await waitStep(page, id);
    }
    const btn = await page.$eval("#tour-next", (e) => e.textContent);
    if (k === want.length - 1) ok(/Svara spurningunni/.test(btn), `${W}: the last pointer before the answer says "${btn}"`);
    await click(page, "#tour-next");
    await sleep(150);
  }
  ok(JSON.stringify(met) === JSON.stringify(want), `${W}: pointers ${JSON.stringify(met)}, but the question has ${JSON.stringify(want)}`);
  return met;
}


/* ---------- #152: the steps after the first finished Lota dagsins ------------- */

/* What each of them points at (ui/tour.js AFTER_TARGETS), as the page shows it. */
const AFTER_TARGET = {
  summary: () => document.querySelector("#task .summary .sumhead"),
  changed: () => document.querySelector("#skillmap .smlane.fresh .smhead")
    || document.querySelector("#skillmap .smlane.rising .smhead, #skillmap .smlane.playing .smhead, #skillmap .smlane.risen .smhead")
    || document.querySelector("#skillmap .smnode.tourmoved") || document.querySelector("#skillmap .smboardhead"),
  won: () => document.querySelector("#mycard .mycard"),
};
const AFTER_VIEW = { summary: "practice", changed: "map", won: "progress" };

/** One pointer after the first Lota dagsins: round its element, in its view,
    the page behind it inert. Returns its text. */
async function afterPointerOK(page, vp, id) {
  const W = `[${vp.name}] after the first lota, pointer "${id}"`;
  await sleep(350);
  const m = await page.evaluate((src, view) => {
    const target = new Function("return (" + src + ")()")();
    const rect = (e) => { const r = e.getBoundingClientRect(); return { l: r.left, t: r.top, r: r.right, b: r.bottom, w: r.width, h: r.height }; };
    const ring = document.querySelector("#tour .tourring"), tip = document.querySelector("#tour .tourtip");
    return {
      has: !!target, T: target && rect(target), R: ring && rect(ring), P: tip && rect(tip),
      vw: document.documentElement.clientWidth, vh: window.innerHeight,
      viewOpen: !document.getElementById("view-" + view).hidden,
      text: document.querySelector("#tour .tourtext")?.textContent || "",
      count: document.querySelector("#tour .toureyebrow b")?.textContent || "",
      scrim: !!document.querySelector(".scrim"), active: window.FALLASKOLI.tour.active(),
      skip: !!document.querySelector("#tour [data-skip]"),
      moved: document.querySelectorAll("#skillmap .smnode.tourmoved").length,
      rise: !!document.querySelector("#skillmap .smlane.rising, #skillmap .smlane.playing, #skillmap .smlane.risen"),
    };
  }, String(AFTER_TARGET[id]), AFTER_VIEW[id]);
  ok(m.has && m.T.w > 0 && m.T.h > 0, `${W}: its element is not on the page`);
  if (!m.has || !m.R || !m.P) return m;
  ok(m.viewOpen, `${W}: the part of the app it is about is not open`);
  const cut = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
  ok(Math.abs(m.R.l - m.T.l) <= 10 && Math.abs(m.R.r - m.T.r) <= 10
    && Math.abs(m.R.t - cut(m.T.t, 0, m.vh)) <= 10 && Math.abs(m.R.b - cut(m.T.b, 0, m.vh)) <= 10,
    `${W}: the ring is not round its element (ring ${JSON.stringify(m.R)}, element ${JSON.stringify(m.T)})`);
  ok(m.P.l >= 0 && m.P.r <= m.vw && m.P.t >= 0 && m.P.b <= m.vh, `${W}: its board is outside the window (${JSON.stringify(m.P)})`);
  ok(m.count === `${AFTER_STEPS.indexOf(id) + 1} af ${AFTER_STEPS.length}`, `${W}: says "${m.count}"`);
  ok(m.active && !m.scrim && m.skip, `${W}: not the intro's, a window over it, or no "Sleppa kynningunni"`);
  await dialogOK(page, W);
  await noSideways(page, W);
  await shot(page, vp, `10-after-${AFTER_STEPS.indexOf(id) + 1}-${id}`);
  return m;
}

/** The summary of a finished Lota dagsins is on the board: its badge windows
    are closed as a pupil would, and the steps after it are walked through to
    the last card, left with "Ljúka kynningunni" or "Velja efni". */
async function afterSteps(page, vp, W, { leave = "finish" } = {}) {
  for (let k = 0; k < 20 && await page.$("#badgeok"); k++) { await click(page, "#badgeok"); await sleep(150); }
  ok(await page.evaluate(() => window.FALLASKOLI.tour.active()), `${W}: the steps after the first Lota dagsins are not owed at its summary`);
  const sum = await page.evaluate(() => ({ xp: document.querySelector("#task .summary .sumscore.xp b")?.textContent,
    badges: window.FALLASKOLI.runDone && window.FALLASKOLI.runDone.badges.length }));
  const said = {};
  for (const id of AFTER_STEPS.slice(0, -1)) {
    await waitStep(page, id).catch(() => {});
    ok(await page.evaluate((id) => document.getElementById("tour")?.dataset.step === id, id), `${W}: pointer "${id}" did not come`);
    const m = await afterPointerOK(page, vp, id);
    said[id] = m.text;
    if (id === "changed") {
      /* One line, and it fits what the map shows: a rise, marked rings, or
         nothing — which is said too. */
      const C = TEXT.steps.changed;
      /* Námsleiðin: the first path session opened Nafnorð, and the line says so. */
      const kind = /er nú opin stofa/.test(m.text) ? "room" : /^Þyngdin/.test(m.text) ? "rise" : m.text === C.moved ? "moved" : m.text === C.practised ? "practised"
        : m.text === C.none ? "none" : null;
      ok(kind, `${W}: Færnikort says something unknown: ${m.text}`);
      if (kind === "rise") ok(m.rise, `${W}: a rise is named and none is on the map`);
      if (kind === "room") ok(await page.evaluate(() => !!document.querySelector("#skillmap .smlane.fresh .smnew")),
        `${W}: a room is said to be open and the map has no "Ný stofa" mark`);
      if (kind === "moved" || kind === "practised") ok(m.moved > 0, `${W}: rings are said to be marked and none is`);
      if (kind === "none") ok(!m.rise && m.moved === 0, `${W}: "nothing changed" over a map that shows a change`);
      said.kind = kind;
      if (id === AFTER_STEPS[1]) {
        /* Til baka, then on again. */
        await click(page, "#tour-prev");
        await waitStep(page, "summary");
        await click(page, "#tour-next");
        await waitStep(page, "changed");
      }
    }
    if (id === "won") {
      const level = overallLevel(await page.evaluate(() => window.FALLASKOLI.S.xp)).level;
      ok(/\d+ XP/.test(m.text) && new RegExp(`stigi ${level}\\b`).test(m.text), `${W}: Merki og framvinda does not say what was won: ${m.text}`);
      ok(m.text.includes(`fékkstu ${String(sum.xp).replace("+", "")} XP`), `${W}: Merki og framvinda and the summary disagree on XP (${sum.xp}): ${m.text}`);
      ok(sum.badges ? m.text.includes(sum.badges === 1 ? "eitt merki" : `${sum.badges} merki`) : !/merki/.test(m.text),
        `${W}: Merki og framvinda and the summary disagree on badges (${sum.badges}): ${m.text}`);
      /* #147: below level 4, when Endalaus lota opens; nothing about it after. */
      ok(level < ENDLESS.level ? m.text.includes(`opnast á stigi ${ENDLESS.level}`) && /Endalaus lota/.test(m.text)
        : !/Endalaus|opnast/.test(m.text), `${W}: Endalaus lota at level ${level}: ${m.text}`);
    }
    await click(page, "#tour-next");
  }
  await waitCard(page, TEXT.steps.tomorrow.title);
  await sleep(300);
  await dialogOK(page, `${W} the last card`);
  await noSideways(page, `${W} the last card`);
  await shot(page, vp, "10-after-4-tomorrow");
  ok(await page.$("#tour [data-skip]") !== null && await page.$("#tour-pick") !== null, `${W}: the last card has no skip, or no way on to Lota 2`);
  await click(page, leave === "pick" ? "#tour-pick" : "#tour-go");
  await sleep(250);
  const a = await page.evaluate(() => ({ rec: window.FALLASKOLI.S.tour, active: window.FALLASKOLI.tour.active(),
    summary: !!document.querySelector("#task .summary"), picker: !!document.querySelector("#task .runpick"),
    practice: !document.getElementById("view-practice").hidden,
    run: window.FALLASKOLI.run && window.FALLASKOLI.run.topic, label: window.FALLASKOLI.run && window.FALLASKOLI.run.path && window.FALLASKOLI.run.path.step }));
  ok(await tourGone(page) && !a.active, `${W}: the intro did not end with its last card`);
  ok(a.rec && a.rec.st === "done" && a.rec.after === 2, `${W}: the record does not say they were shown: ${JSON.stringify(a.rec)}`);
  /* "Lota 2 →" starts the next path session (core/intro.js). */
  ok(a.practice && (leave === "pick" ? a.run === "leid" && a.label === 2 : a.summary), `${W}: "${leave}" left the pupil at the wrong place: ${JSON.stringify(a)}`);
  return said;
}

/** Answer the session on the board, right, to its summary. False if a
    question could not be answered. */
async function finishSession(page, W) {
  for (let k = 0; k < 40; k++) {
    const st = await page.evaluate(() => {
      const A = window.FALLASKOLI;
      window.__was = A.cur;
      return { run: !!A.run, closed: /^(Áfram|Sjá samantekt)/.test(document.getElementById("check")?.textContent || ""),
        summary: !!document.querySelector("#task .summary") };
    });
    if (st.summary || !st.run) return st.summary;
    /* A pointer of the intro's own (the explanation's): on past it. */
    if (await page.$("#tour .tourtip")) { await sleep(300); await click(page, "#tour-next"); await sleep(150); continue; }
    if (st.closed) {
      await sleep(450);
      await click(page, "#check");
      await page.waitForFunction(() => { const A = window.FALLASKOLI; return !A.run || A.cur !== window.__was || document.querySelector("#task .summary"); }, { timeout: 6000 });
      continue;
    }
    try { await answer(page, true); }
    catch (e) { problems.push(`${W}: a question could not be answered: ${e.message}`); return false; }
  }
  return false;
}

/* ============ 1. the whole first run, at both sizes ========================== */

for (const [vp, year] of [[PHONE, 8], [DESK, null]]) {
  const W = `[${vp.name}]`;
  const { ctx, page } = await pupil(vp);

  /* -- the welcome -- */
  await page.waitForSelector("#tour .tourcard", { timeout: 8000 }).catch(() => {});
  ok(await page.$("#tour .tourcard") !== null, `${W} a new pupil is not met by the welcome`);
  ok(/Velkomin/.test(await page.$eval("#tour h2", (e) => e.textContent).catch(() => "")), `${W} the welcome does not say so`);
  ok((await tourRec(page))?.st === "open", `${W} the first run is not written down as begun`);
  await sleep(350);
  await dialogOK(page, `${W} welcome`);
  await noSideways(page, `${W} welcome`);
  await shot(page, vp, "1-welcome");
  const years = await page.$$eval("#tour .touryear", (els) => els.map((e) => e.textContent.replace(/\s+/g, " ").trim()));
  ok(years.length === 4 && /8\./.test(years[0]) && /10\./.test(years[2]) && /veit/.test(years[3]),
    `${W} the welcome does not offer three years and "Ég veit það ekki": ${years}`);
  ok(await page.$("#tour [data-skip]") !== null, `${W} the welcome cannot be skipped`);
  /* No badge window over it, though the first login has won one or more. */
  ok(await page.$(".scrim") === null, `${W} a badge window opened over the welcome`);

  if (!vp.isMobile) {
    /* The keyboard alone: Tab stays inside the dialog, round and round … */
    const seen = new Set();
    for (let k = 0; k < 9; k++) {
      await page.keyboard.press("Tab");
      const where = await page.evaluate(() => {
        const a = document.activeElement;
        return { inside: !!a.closest("#tour"), what: (a.textContent || "").replace(/\s+/g, " ").trim().slice(0, 24) };
      });
      ok(where.inside, `${W} Tab left the welcome (${where.what})`);
      seen.add(where.what);
    }
    ok(seen.size === 5, `${W} Tab does not reach the five controls of the welcome: ${[...seen]}`);
    await page.keyboard.down("Shift"); await page.keyboard.press("Tab"); await page.keyboard.up("Shift");
    ok(await page.evaluate(() => !!document.activeElement.closest("#tour")), `${W} Shift+Tab left the welcome`);
    /* … and "Ég veit það ekki" is chosen with it. */
    await page.evaluate(() => document.querySelector("#tour .tourcard").focus());
    for (let k = 0; k < 4; k++) await page.keyboard.press("Tab");
    ok(/veit/.test(await page.evaluate(() => document.activeElement.textContent)), `${W} the fourth Tab stop is not "Ég veit það ekki"`);
    await page.keyboard.press("Enter");
  } else {
    await click(page, `#tour .touryear[data-year="${year}"]`);
  }

  /* -- the round's introduction -- */
  await waitCard(page, "Finnum réttan byrjunarstað");
  await sleep(350);
  await dialogOK(page, `${W} introduction`);
  await noSideways(page, `${W} introduction`);
  await shot(page, vp, "2-introduction");
  const intro = await page.$eval("#tour .tourtext", (e) => e.textContent);
  ok(/ekki próf/.test(intro) && /réttan byrjunarstað/.test(intro) && /\d+ stuttar spurningar/.test(intro),
    `${W} the introduction does not frame the round gently: ${intro.slice(0, 120)}`);
  ok(!/XP/.test(intro), `${W} the introduction talks about XP`);
  const preset = await page.evaluate(() => {
    const S = window.FALLASKOLI.S;
    return { l6: (S.policy.levels || {})["6"], l5: (S.policy.levels || {})["5"], setn: S.enabled.setningafraedi, year: S.tour && S.tour.year };
  });
  if (year === 8) ok(preset.l6 === false && preset.l5 !== false && preset.setn === false,
    `${W} choosing 8. bekkur did not set the year-8 preset: ${JSON.stringify(preset)}`);
  else ok(preset.l6 !== false, `${W} "Ég veit það ekki" changed the curriculum: ${JSON.stringify(preset)}`);

  /* -- the round -- */
  if (!vp.isMobile) await page.keyboard.press("Enter");       // "Byrja →" has the focus
  else await click(page, "#tour-go");
  await page.waitForFunction("window.FALLASKOLI.run && window.FALLASKOLI.run.placement && window.FALLASKOLI.cur", { timeout: 8000 });
  ok(await tourGone(page), `${W} the board is not free for the round's questions`);
  if (!vp.isMobile) ok(await page.evaluate(() => !!document.activeElement.closest("#task")),
    `${W} the keyboard is not at the first question`);
  const xp0 = await page.evaluate(() => window.FALLASKOLI.S.xp);
  /* Two right for every one wrong. */
  const asked = await playRound(page, vp, (i) => i % 3 !== 2);
  ok(asked.length >= MIN_QUESTIONS, `${W} only ${asked.length} questions were answered`);
  /* A new pupil's round asks the first rooms of the introduction only —
     nouns, adjectives, verbs (core/intro.js PLACEMENT_REACH). */
  const roundSkills = [...new Set(asked.map((a) => a.skill))].sort().join(",");
  ok(roundSkills === "lysingarord,nafnord,sagnord", `${W} the round asked about ${roundSkills}, not the first three rooms`);

  /* -- what it found -- */
  await waitCard(page, "Byrjunarstaðurinn er fundinn");
  await sleep(350);
  await dialogOK(page, `${W} result`);
  await noSideways(page, `${W} result`);
  await shot(page, vp, "4-result");
  const res = await page.evaluate(() => {
    const A = window.FALLASKOLI, S = A.S;
    const on = Object.keys(S.enabled).filter((k) => S.enabled[k]);
    return {
      on, rows: document.querySelectorAll("#tour .tourlevels li").length,
      src: on.map((k) => (S.difficulty[k] || {}).src), levels: on.map((k) => (S.difficulty[k] || {}).d),
      live: on.map((k) => A.sess.diff[k]), runs: (S.runs || []).length, run: !!A.run, xp: S.xp,
      scrim: !!document.querySelector(".scrim"), tour: S.tour,
      yearButtons: document.querySelectorAll("#tour .touryear").length,
      pressed: document.querySelector('#tour .touryear[aria-pressed="true"]')?.dataset.year || null,
      tagged: [...document.querySelectorAll("#tour .touryear")].filter((b) => b.querySelector("em")).map((b) => b.dataset.year),
      picker: !!document.querySelector("#task .runpick"),
    };
  });
  ok(res.rows === res.on.length, `${W} the result shows ${res.rows} levels for ${res.on.length} categories`);
  ok(res.src.every((s) => s === "placement"), `${W} not every level was written by the round: ${res.src}`);
  ok(res.levels.some((d) => d > 1) && new Set(res.levels).size > 1, `${W} the round placed every skill alike: ${res.levels}`);
  ok(JSON.stringify(res.live) === JSON.stringify(res.levels), `${W} the levels do not take effect at once: ${res.live} / ${res.levels}`);
  ok(res.runs === 0 && !res.run && res.picker, `${W} the round was saved as a session, or its board was not cleared`);
  ok(res.xp > xp0, `${W} the round's right answers earned nothing`);
  ok(!res.scrim, `${W} a badge window opened over the result`);
  ok(res.tour && res.tour.st === "open" && res.tour.placed === 1, `${W} the record does not say a placement was made: ${JSON.stringify(res.tour)}`);
  if (year) ok(res.yearButtons === 0 || res.pressed === String(year), `${W} the year the pupil said is not the one pressed`);
  else {
    ok(res.yearButtons === 3 && res.tagged.length === 1 && res.pressed === res.tagged[0],
      `${W} no year is suggested to a pupil who did not say one: ${JSON.stringify(res)}`);
    /* The pupil may take another: press 9. bekkur, then go on. */
    await click(page, '#tour .touryear[data-year="9"]');
    ok(await page.$eval('#tour .touryear[data-year="9"]', (b) => b.getAttribute("aria-pressed")) === "true",
      `${W} another year cannot be pressed on the result`);
  }
  await click(page, "#tour-go");

  /* -- a pointer per tab, Skólastofan passed over (no class here) -- */
  const met = [];
  for (const id of LOCAL_STEPS) {
    await waitStep(page, id).catch(() => {});
    ok(await page.evaluate((id) => document.getElementById("tour")?.dataset.step === id, id), `${W} pointer "${id}" did not come`);
    met.push(await page.evaluate(() => document.getElementById("tour")?.dataset.step));
    await pointerOK(page, vp, id);
    if (id === "map") {
      /* Back and forth: "Til baka" goes to the pointer before. */
      await click(page, "#tour-prev");
      await waitStep(page, "path");
      await pointerOK(page, vp, "path");
      await click(page, "#tour-next");
      await waitStep(page, "map");
      /* Námsleiðin: every room on the map, none open yet. */
      const lanes = await page.evaluate(() => ({ all: document.querySelectorAll("#skillmap .smlane").length,
        closed: document.querySelectorAll("#skillmap .smlane.closed").length }));
      ok(lanes.all > 10 && lanes.closed === lanes.all, `${W} the map before Lota 1 is not all closed rooms: ${JSON.stringify(lanes)}`);
    }
    if (id === "settings") {
      await click(page, "#tour-prev");
      await waitStep(page, "map");
      await pointerOK(page, vp, "map");
      await click(page, "#tour-next");
      await waitStep(page, "settings");
    }
    if (id !== "line") await click(page, "#tour-next");
  }
  ok(JSON.stringify(met) === JSON.stringify(LOCAL_STEPS), `${W} the pointers came in this order: ${met}`);
  ok(!met.includes("class") && !met.includes("practice"), `${W} a pupil on the path was shown the tabs of Kynning 2`);
  if (!year) ok(await page.evaluate(() => (window.FALLASKOLI.S.policy.levels || {})["7"] === false && (window.FALLASKOLI.S.policy.levels || {})["6"] !== false),
    `${W} the year pressed on the result (9. bekkur) was not set`);

  /* -- the end: the pupil's first Lota dagsins, played to its summary (#151) -- */
  await click(page, "#tour-next");                     // "Byrja að æfa →"
  const firstQ = await page.evaluate(() => window.FALLASKOLI.cur && window.FALLASKOLI.cur.typeId);
  const metQ = await questionPointers(page, vp);
  ok(metQ.length >= 1 && metQ.includes("flag"), `${W} the first question had no pointers: ${metQ}`);
  await sleep(200);
  ok(await tourGone(page), `${W} the pointers did not go away for the answer`);
  const end = await page.evaluate(() => {
    const A = window.FALLASKOLI;
    return { tour: A.S.tour, run: A.run && { topic: A.run.topic, i: A.run.i, badges: A.run.badges.length },
      won: Object.keys(A.S.badges), scrim: !!document.querySelector(".scrim"), active: A.tour.active(),
      focus: !!document.activeElement.closest("#task"), cur: A.cur && A.cur.typeId };
  });
  ok(end.tour && end.tour.st === "done" && end.tour.placed === 1, `${W} the first run is not written down as done: ${JSON.stringify(end.tour)}`);
  ok(end.run && end.run.topic === "leid" && end.run.i === 0 && end.cur === firstQ, `${W} the pupil is not at the first question of Lota 1 af 20`);
  ok(["fill", "no_val"].includes(firstQ), `${W} Lota 1 did not open with a noun type: ${firstQ}`);
  ok(end.active, `${W} the first run ended before the session it goes on in`);
  ok(!end.scrim, `${W} a badge window opened over the first question`);
  if (!vp.isMobile) ok(end.focus, `${W} the keyboard is not at the question when the pointers go`);
  await noSideways(page, `${W} at the first question`);
  await shot(page, vp, "6-question-answer");

  /* The first answer: a pointer at the explanation under the verdict. */
  let played = 0, stuck = null;
  try { await answer(page, true); played++; }
  catch (e) { stuck = e.message; }
  if (!stuck) {
    await waitStep(page, "explain").catch(() => {});
    ok(await page.evaluate(() => document.getElementById("tour")?.dataset.step === "explain"), `${W} no pointer at the explanation after the first answer`);
    await questionPointerOK(page, vp, "explain");
    const c = await page.$eval("#tour .toureyebrow b", (e) => e.textContent).catch(() => "");
    ok(c === `${metQ.length + 1} af ${metQ.length + 1}`, `${W} the explanation's pointer says "${c}"`);
    await click(page, "#tour-next");                   // "Halda áfram →"
    await sleep(200);
    ok(await tourGone(page), `${W} the explanation's pointer did not go away`);
    const f = await page.evaluate(() => ({ id: document.activeElement.id, active: window.FALLASKOLI.tour.active() }));
    if (!vp.isMobile) ok(f.id === "check", `${W} the keyboard is not on Áfram after the last pointer (${f.id})`);
    ok(f.active, `${W} the first run ended before the session's summary`);
  }
  /* … and the rest of the session, to its summary. */
  for (let k = 0; k < 25 && !stuck; k++) {
    const st = await page.evaluate(() => {
      const A = window.FALLASKOLI;
      window.__was = A.cur;
      return { run: !!A.run, closed: /^(Áfram|Sjá samantekt)/.test(document.getElementById("check")?.textContent || ""),
        summary: !!document.querySelector("#task .summary"), tour: !!document.getElementById("tour"),
        step: document.getElementById("tour")?.dataset.step || "", h: document.querySelector("#tour h2")?.textContent || "" };
    });
    /* At the summary the steps after it may come at once: on the path no
       badge window waits before them (core/intro.js FEATURES.badges). */
    if (st.summary || !st.run) break;
    ok(!st.tour, `${W} a pointer came after the first question: ${st.step} ${st.h}`);
    if (st.closed) {
      await sleep(450);                                 // Áfram reads nothing in its first 400 ms
      await click(page, "#check");
      await page.waitForFunction(() => { const A = window.FALLASKOLI; return !A.run || A.cur !== window.__was || document.querySelector("#task .summary"); }, { timeout: 6000 });
      continue;
    }
    try { await answer(page, true); played++; }
    catch (e) { stuck = e.message; }
    /* An answer the helper cannot give (the board still asks): stop here. */
    if (!stuck && await page.evaluate(() => (document.getElementById("check")?.textContent || "").startsWith("Athuga")))
      stuck = "no answer taken: " + await page.evaluate(() => window.FALLASKOLI.cur.typeId);
  }
  if (stuck) {
    /* A shape the test cannot answer: the session is left with its ×, which
       also ends in the summary. */
    console.error(`${W} note: the session was left after ${played} answers (${stuck.slice(0, 80)})`);
    if (played) {
      await click(page, "#runstop");
      await page.waitForSelector("#runquit-yes", { timeout: 4000 });
      await click(page, "#runquit-yes");
    }
  }
  if (played) {
    await page.waitForSelector("#task .summary", { timeout: 8000 }).catch(() => {});
    const sum = await page.evaluate((before) => {
      const A = window.FALLASKOLI, d = A.runDone;
      return { summary: !!document.querySelector("#task .summary"), active: A.tour.active(), tour: !!document.getElementById("tour"),
        /* The session's own, and those named apart as won before it (control/session.js `endRun`). */
        missing: before.filter((id) => ![...(d && d.badges || []), ...(d && d.earlier || [])].some((b) => b.id === id)),
        rec: A.S.tour && A.S.tour.st, scrim: !!document.querySelector(".scrim") };
    }, end.won);
    ok(sum.summary, `${W} the first Lota dagsins did not end in its summary (${played} answered; ${await page.evaluate(() => {
      const A = window.FALLASKOLI; return JSON.stringify({ run: A.run && [A.run.i, A.run.n], cur: A.cur && A.cur.typeId, drill: !!A.drill, check: document.getElementById("check")?.textContent, task: document.querySelector("#task")?.textContent.slice(0, 120) });
    })})`);
    /* The badges' windows come first, over the summary (#152 waits for them). */
    ok(!sum.tour || !sum.scrim, `${W} a pointer and a badge window at once at the summary`);
    ok(sum.missing.length === 0, `${W} badges held through the first run are not in the summary: ${sum.missing}`);
    ok(sum.rec === "done", `${W} the record at the summary says ${sum.rec}`);
    await shot(page, vp, "6-summary");
    if (stuck) {
      /* Left early: the steps after it wait for a finished Lota dagsins. */
      const r = await page.evaluate(() => ({ after: window.FALLASKOLI.S.tour.after, active: window.FALLASKOLI.tour.active() }));
      ok(r.after === 1 && !r.active, `${W} a Lota dagsins left early played the steps after it: ${JSON.stringify(r)}`);
    } else {
      /* #152: what changed, what was won, and tomorrow. */
      await afterSteps(page, vp, `${W} after the first lota`, { leave: vp.isMobile ? "pick" : "finish" });
    }
  } else problems.push(`${W} the first question after the tour could not be answered: ${stuck}`);

  /* -- and never again -- */
  await page.evaluate(() => window.FALLASKOLI.save(true));
  await page.reload({ waitUntil: "domcontentloaded" });
  await ready(page);
  await sleep(300);
  ok(await page.$("#tour") === null, `${W} the first run opened a second time after a reload`);
  ok((await tourRec(page))?.st === "done", `${W} the record did not survive a reload`);
  ok(await page.evaluate(() => window.FALLASKOLI.S.difficulty.nafnord.src === "placement" || window.FALLASKOLI.S.difficulty.nafnord.src === "play"),
    `${W} the placed levels did not survive a reload`);
  await ctx.close();
}

/* ============ 2. skipping, on every screen ==================================== */

/* How to reach each screen from the welcome, as a pupil would. */
const toIntro = async (page) => { await click(page, '#tour .touryear[data-year="9"]'); await waitCard(page, "Finnum réttan"); };
const toSteps = async (page, n, steps = LOCAL_STEPS) => {
  await toIntro(page);
  await click(page, "#tour-pass");                    // "Sleppa spurningunum"
  await waitStep(page, steps[0]);
  for (let k = 1; k <= n; k++) { await click(page, "#tour-next"); await waitStep(page, steps[k]); }
};
const toResult = async (page) => {
  await toIntro(page);
  await click(page, "#tour-go");
  await page.waitForFunction("window.FALLASKOLI.run && window.FALLASKOLI.run.placement && window.FALLASKOLI.cur", { timeout: 8000 });
  await answer(page, true);
  await click(page, "#check");
  await page.waitForFunction("window.FALLASKOLI.run && window.FALLASKOLI.run.i === 1 && window.FALLASKOLI.cur && !window.FALLASKOLI.cur.closed", { timeout: 6000 });
  /* The × of the round's line: its own question, not the session's. */
  await click(page, "#runstop");
  await page.waitForSelector("#tourquit-yes", { timeout: 4000 });
  const said = await page.$eval(".sheetbody", (e) => e.textContent);
  ok(/svarað 1 af \d+ spurningum/.test(said) && /of lítið/.test(said), `the × of the round does not say what leaving means: ${said.slice(0, 100)}`);
  await shot(page, PHONE, "7-round-quit");
  await click(page, "#tourquit-yes");
  await waitCard(page, "Þá byrjum við á byrjuninni");
};

const SKIPS = [
  { at: "the welcome", go: async () => {}, how: "click" },
  { at: "the welcome (Escape)", go: async () => {}, how: "esc", vp: DESK },
  { at: "the introduction", go: toIntro, how: "click" },
  { at: "the result", go: toResult, how: "click", result: true },
  ...LOCAL_STEPS.map((id, k) => ({ at: `pointer "${id}"`, go: (page) => toSteps(page, k), how: id === "line" ? "later" : "click", step: id })),
  { at: 'pointer "map" (Escape)', go: (page) => toSteps(page, LOCAL_STEPS.indexOf("map")), how: "esc", vp: DESK },
  { at: 'pointer "line" (Escape)', go: (page) => toSteps(page, LOCAL_STEPS.indexOf("line")), how: "esc", step: "line" },
];

/* ============ 2a. skipping on the first question (#151) ======================= */

/* At its first pointer (with the button, and with Escape) and at the
   explanation's: the intro ends for good, the session the pupil started
   goes on, and the badges held till then wait for its summary. */
for (const how of ["click", "esc", "explain"]) {
  const vp = how === "esc" ? DESK : PHONE;
  const W = `[${vp.name}] skipping on the first question (${how})`;
  const { ctx, page } = await pupil(vp);
  try {
    await page.waitForSelector("#tour .tourcard", { timeout: 8000 });
    await sleep(300);
    await toSteps(page, LOCAL_STEPS.indexOf("line"));
    await click(page, "#tour-next");                   // "Byrja að æfa →"
    await page.waitForFunction(() => document.getElementById("tour")?.dataset.step && document.querySelector("#tour .tourtip"), { timeout: 8000 });
    if (how === "explain") {
      while (await page.$("#tour .tourtip")) { await click(page, "#tour-next"); await sleep(150); }
      await answer(page, true);
      await waitStep(page, "explain");
    }
    const held = await page.evaluate(() => Object.keys(window.FALLASKOLI.S.badges));
    if (how === "esc") await page.keyboard.press("Escape");
    else await click(page, "#tour [data-skip]");
    await sleep(250);
    ok(await tourGone(page), `${W}: the first run is still on the screen`);
    const a = await page.evaluate(() => {
      const A = window.FALLASKOLI;
      return { rec: A.S.tour && A.S.tour.st, run: A.run && A.run.topic, active: A.tour.active(),
        badges: A.run ? A.run.badges.map((b) => b.id) : [], scrim: !!document.querySelector(".scrim"),
        notice: document.getElementById("notice").textContent };
    });
    ok(a.rec === "skipped" && !a.active, `${W}: the intro did not end for good: ${a.rec}, active ${a.active}`);
    ok(a.run === "leid", `${W}: the session the pupil started was taken away`);
    ok(held.every((id) => a.badges.includes(id)) && !a.scrim, `${W}: the badges held are not kept for the summary`);
    ok(/Sýna kynninguna aftur/.test(a.notice), `${W}: nothing says where the first run can be found again`);
    await page.evaluate(() => window.FALLASKOLI.save(true));
    await page.reload({ waitUntil: "domcontentloaded" });
    await ready(page);
    await sleep(300);
    ok(await page.$("#tour") === null, `${W}: it came back after a reload`);
  } catch (e) {
    problems.push(`${W}: ${e.message}`);
  }
  await ctx.close();
}

/* ============ 2f. the helper answers what a Lota dagsins can ask ============== */

/* The placement round leaves tables out (PLACEMENT_SKIP), but a Lota dagsins
   after it does not: a session that met one and could not answer it left
   the sections after this one depending on which questions the day drew. */
{
  const vp = PHONE;
  const W = `[${vp.name}] the helper`;
  const { ctx, page } = await pupil(vp);
  try {
    await page.waitForSelector("#tour .tourcard", { timeout: 8000 });
    await sleep(300);
    await click(page, "#tour [data-skip]");
    await sleep(250);
    const drawn = await page.evaluate(() => {
      const A = window.FALLASKOLI;
      /* A Fornöfn session by its topic: past the introduction (core/intro.js). */
      A.S.intro = { n: 18, all: 1 }; A.reloadPolicy();
      A.startRun("fornofn", 10);
      for (let i = 0; i < 600; i++) { if (A.cur && A.cur.type === "table") return A.cur.typeId; A.next(); }
      return null;
    });
    ok(!!drawn, `${W}: could not draw a table in a Fornöfn session`);
    if (drawn) {
      await answer(page, true);
      const v = await page.evaluate(() => ({ right: !!document.querySelector("#verdict .verdict.ok"),
        verdict: document.querySelector("#verdict")?.textContent.slice(0, 80) }));
      ok(v.right, `${W}: a table (${drawn}) answered right is not taken as right: ${v.verdict}`);
    }
  } catch (e) {
    problems.push(`${W}: ${e.message}`);
  }
  await ctx.close();
}

/* ============ 2g. Námsleiðin: the path, its rooms and its gates (core/intro.js) == */

/* A new pupil who skips the first run: Æfa is the path's box alone — its bar
   and "Lota 1 af 20" — with no Lota dagsins, no topics and no other sizes;
   the Færnikort shows every room closed. Lota 1 asks nouns, and its summary
   says Nafnorð opened; then Nafnorð is a topic and its lane is open with
   the "Ný stofa" mark, and Lota 2 is next. "Opna allt efni núna" opens it
   all. */
{
  const vp = PHONE;
  const W = `[${vp.name}] Námsleiðin`;
  const { ctx, page } = await pupil(vp);
  try {
    await page.waitForSelector("#tour .tourcard", { timeout: 8000 });
    await sleep(300);
    await click(page, "#tour [data-skip]");
    await sleep(250);
    const board = () => page.evaluate(() => ({
      topics: [...document.querySelectorAll("#task .topic")].map((b) => b.dataset.topic),
      bar: !!document.querySelector("#task .pathbar"),
      go: document.querySelector("#pathstart")?.textContent.trim() || "",
      today: !!document.querySelector("#todaystart"),
      sizes: [...document.querySelectorAll("#task .sizeb")].map((b) => b.dataset.size),
      writing: !!document.querySelector("#task .writebox"),
    }));
    let b = await board();
    ok(b.bar && /Lota 1 af 20/.test(b.go), `${W}: no path box with "Lota 1 af 20": ${JSON.stringify(b)}`);
    ok(!b.topics.length && !b.today && !b.sizes.length && !b.writing, `${W}: more than the path before Lota 1: ${JSON.stringify(b)}`);
    await page.evaluate(() => window.FALLASKOLI.openView("map"));
    await sleep(200);
    const lanes = await page.evaluate(() => ({ all: document.querySelectorAll("#skillmap .smlane").length,
      closed: document.querySelectorAll("#skillmap .smlane.closed").length,
      nodes: document.querySelectorAll("#skillmap .smlane.closed .smnode").length }));
    ok(lanes.all > 10 && lanes.closed === lanes.all && lanes.nodes === 0, `${W}: the map before Lota 1 is not all closed: ${JSON.stringify(lanes)}`);
    await page.evaluate(() => window.FALLASKOLI.openView("practice"));
    await click(page, "#pathstart");
    const first = await page.evaluate(() => ({ topic: window.FALLASKOLI.run && window.FALLASKOLI.run.topic,
      type: window.FALLASKOLI.cur && window.FALLASKOLI.cur.typeId, n: window.FALLASKOLI.run && window.FALLASKOLI.run.n }));
    ok(first.topic === "leid" && first.n === 10 && ["fill", "no_val"].includes(first.type), `${W}: Lota 1 is not ten noun questions: ${JSON.stringify(first)}`);
    if (await finishSession(page, `${W}, Lota 1`)) {
      const said = await page.evaluate(() => document.querySelector("#task .sumopened")?.textContent || "");
      ok(/Ný stofa opnaðist: Nafnorð/.test(said), `${W}: the summary of Lota 1 does not say Nafnorð opened: "${said}"`);
      ok(await page.evaluate(() => !!document.querySelector("#task .summary .pathbar") && /Lota 2 af 20/.test(document.querySelector('#task [data-next="path"]')?.textContent || "")),
        `${W}: the summary has no bar or no "Lota 2 af 20" button`);
      await page.evaluate(() => { const A = window.FALLASKOLI; A.runDone = null; A.next(); });
      await sleep(200);
      b = await board();
      ok(b.topics.join(",") === "nafnord" && !b.today && b.sizes.length === 0 && /Lota 2 af 20/.test(b.go),
        `${W}: after Lota 1 Æfa is not the path and Nafnorð: ${JSON.stringify(b)}`);
      await page.evaluate(() => window.FALLASKOLI.openView("map"));
      await sleep(200);
      const m = await page.evaluate(() => ({
        noun: document.querySelector('#skillmap .smlane[data-skill="nafnord"]')?.className || "",
        mark: !!document.querySelector('#skillmap .smlane[data-skill="nafnord"] .smnew'),
        adj: document.querySelector('#skillmap .smlane[data-skill="lysingarord"] .smclosed')?.textContent || "",
      }));
      ok(!/closed/.test(m.noun) && /fresh/.test(m.noun) && m.mark, `${W}: Nafnorð's lane is not open with its mark: ${JSON.stringify(m)}`);
      ok(/Opnast í lotu 3/.test(m.adj), `${W}: Lýsingarorð does not say when it opens: "${m.adj}"`);
    }
    await page.evaluate(() => window.FALLASKOLI.openView("settings"));
    await sleep(200);
    ok(await page.evaluate(() => !document.getElementById("introset").hidden), `${W}: Stillingar has no Námsleiðin and "Opna allt efni núna"`);
    await click(page, "#intro-all");
    await sleep(200);
    await page.evaluate(() => window.FALLASKOLI.openView("practice"));
    await sleep(200);
    b = await board();
    ok(b.topics.includes("sagnord") && b.topics.includes("blandad") && b.topics.length >= 10 && b.today && !b.bar && b.sizes.includes("20"),
      `${W}: "Opna allt" left Æfa with ${JSON.stringify(b)}`);
  } catch (e) {
    problems.push(`${W}: ${e.message}`);
  }
  await ctx.close();
}

/* ============ 2h. Námsleiðin's Kynning 2 and Kynning 3 (core/intro.js) ======= */

/* A pupil nine path sessions in: the tenth, played to its end, brings
   Kynning 2 after its badge windows, which opens the tabs and the longer
   sessions; nineteen in, the last brings Kynning 3 — the words — and the
   path ends. Each is written once, and does not come again. */
{
  const vp = PHONE;
  const W = `[${vp.name}] Námsleiðin's modules`;
  const day = (() => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`; })();
  const state = { tour: { st: "done", at: Date.now() - 86400000, d: "2026-10-01", placed: 0, year: 8, after: 2 },
    intro: { n: 9, d: day } };
  const { ctx, page } = await pupil(vp, { state });
  try {
    await sleep(400);
    ok(await page.evaluate(() => /Lota 10 af 20/.test(document.querySelector("#pathstart")?.textContent || "")),
      `${W}: Æfa does not offer Lota 10 af 20`);
    ok(await page.evaluate(() => !!document.querySelector("#todaystart") && !document.querySelector('#task .sizeb[data-size="20"]')),
      `${W}: before Kynning 2 Lota dagsins is missing or 20 questions are offered`);
    for (const [k, first, last] of [["k2", "k2intro", "k2end"], ["k3", "k3intro", "k3end"]]) {
      await page.evaluate(() => { const A = window.FALLASKOLI; A.runDone = null; A.startPath(); });
      /* A room's first session opens with its card (ui/tour.js beforePath). */
      if (await page.$('#tour[data-step="room"]')) { await click(page, "#tour-next"); await sleep(200); }
      if (!await finishSession(page, `${W}, the session before ${k}`)) { problems.push(`${W}: the session before ${k} could not be finished`); break; }
      for (let j = 0; j < 30 && await page.$("#badgeok"); j++) { await click(page, "#badgeok"); await sleep(150); }
      await page.waitForFunction((id) => document.getElementById("tour")?.dataset.step === id, { timeout: 8000 }, first).catch(() => {});
      ok(await page.evaluate((id) => document.getElementById("tour")?.dataset.step === id, first), `${W}: ${k} did not begin with ${first}`);
      await dialogOK(page, `${W} ${first}`);
      await noSideways(page, `${W} ${first}`);
      const met = [];
      for (let j = 0; j < 12 && await page.$("#tour"); j++) {
        met.push(await page.evaluate(() => document.getElementById("tour")?.dataset.step));
        await click(page, "#tour-next");
        await sleep(250);
      }
      ok(met[met.length - 1] === last, `${W}: ${k} did not end with ${last}: ${met}`);
      if (k === "k2") ok(met.includes("k2progress") && met.includes("k2lessons") && met.includes("k2sizes"), `${W}: Kynning 2 left something out: ${met}`);
      const rec = await page.evaluate(() => window.FALLASKOLI.S.intro);
      ok(rec && rec[k] === 1, `${W}: ${k} is not written as shown: ${JSON.stringify(rec)}`);
      await page.evaluate(() => window.FALLASKOLI.save(true));
      await page.reload({ waitUntil: "domcontentloaded" });
      await ready(page);
      await sleep(600);
      ok(await page.$("#tour") === null, `${W}: ${k} came again after a reload`);
      if (k === "k2") {
        ok(await page.evaluate(() => !!document.querySelector('#task .sizeb[data-size="20"]')), `${W}: after Kynning 2 there are no longer sessions`);
        /* On to the last path session. */
        await page.evaluate(() => { const A = window.FALLASKOLI; A.S.intro = { ...A.S.intro, n: 19 }; A.save(true); });
        await page.reload({ waitUntil: "domcontentloaded" });
        await ready(page);
        await sleep(400);
      } else {
        const end = await page.evaluate(() => ({ bar: !!document.querySelector("#task .pathbox"),
          words: (window.FALLASKOLI.S.tour.pointers || []).includes("words") }));
        ok(!end.bar && end.words, `${W}: after Kynning 3 the path is still on Æfa, or the Orðakort is still owed its pointer: ${JSON.stringify(end)}`);
      }
    }
  } catch (e) {
    problems.push(`${W}: ${e.message}`);
  }
  await ctx.close();
}

/* ============ 2d. left in the first lota: the steps come after a later one (#152) == */

/* The pupil leaves the intro's Lota dagsins with its × before answering.
   Nothing more is shown then; after a reload, a session of another topic
   finished brings nothing either; the first Lota dagsins finished brings
   the steps after it — once. */
{
  const vp = PHONE;
  const W = `[${vp.name}] left in the first lota`;
  const { ctx, page } = await pupil(vp);
  try {
    await page.waitForSelector("#tour .tourcard", { timeout: 8000 });
    await sleep(300);
    await toSteps(page, LOCAL_STEPS.indexOf("line"));
    await click(page, "#tour-next");                   // "Byrja að æfa →"
    await page.waitForFunction(() => document.getElementById("tour")?.dataset.step && document.querySelector("#tour .tourtip"), { timeout: 8000 });
    while (await page.$("#tour .tourtip")) { await click(page, "#tour-next"); await sleep(150); }
    await click(page, "#runstop");
    await page.waitForSelector("#runquit-yes", { timeout: 4000 });
    await click(page, "#runquit-yes");
    for (let k = 0; k < 20 && await page.$("#badgeok"); k++) { await click(page, "#badgeok"); await sleep(150); }
    await sleep(200);
    let a = await page.evaluate(() => ({ rec: window.FALLASKOLI.S.tour, active: window.FALLASKOLI.tour.active(), run: !!window.FALLASKOLI.run }));
    ok(!a.run && !a.active && a.rec.st === "done" && a.rec.after === 1, `${W}: the steps after it are not owed: ${JSON.stringify(a)}`);
    await page.evaluate(() => window.FALLASKOLI.save(true));
    await page.reload({ waitUntil: "domcontentloaded" });
    await ready(page);
    await sleep(300);
    ok(await page.$("#tour") === null, `${W}: something of the intro opened after a reload`);

    /* Another topic, finished: not a Lota dagsins, nothing. */
    await page.evaluate(() => window.FALLASKOLI.startRun("nafnord", 2));
    if (await finishSession(page, W + ", Nafnorð")) {
      for (let k = 0; k < 20 && await page.$("#badgeok"); k++) { await click(page, "#badgeok"); await sleep(150); }
      await sleep(200);
      a = await page.evaluate(() => ({ after: window.FALLASKOLI.S.tour.after, active: window.FALLASKOLI.tour.active(), tour: !!document.getElementById("tour") }));
      ok(a.after === 1 && !a.active && !a.tour, `${W}: a session of one topic played the steps: ${JSON.stringify(a)}`);
    }
    /* A Lota dagsins, finished. */
    await page.evaluate(() => { const A = window.FALLASKOLI; A.runDone = null; A.startPath(); });
    if (await finishSession(page, W + ", Lota dagsins")) {
      const said = await afterSteps(page, vp, W, { leave: "finish" });
      console.error(`${W}: Færnikort said "${said.kind}"`);
      /* … once: the next one brings nothing. */
      await page.evaluate(() => { const A = window.FALLASKOLI; A.runDone = null; A.startPath(); });
      if (await finishSession(page, W + ", the next Lota dagsins")) {
        for (let k = 0; k < 20 && await page.$("#badgeok"); k++) { await click(page, "#badgeok"); await sleep(150); }
        await sleep(200);
        ok(await page.$("#tour") === null && !await page.evaluate(() => window.FALLASKOLI.tour.active()),
          `${W}: the steps after the first Lota dagsins came twice`);
      }
    }
  } catch (e) {
    problems.push(`${W}: ${e.message}`);
  }
  await ctx.close();
}

/* ============ 2e. skipping the steps after the first lota (#152) ============== */
/* "Sleppa kynningunni" on the first of them ends them for good. */
{
  const vp = DESK;
  const W = `[${vp.name}] skipping after the first lota`;
  const { ctx, page } = await pupil(vp);
  try {
    await page.waitForSelector("#tour .tourcard", { timeout: 8000 });
    await sleep(300);
    await toSteps(page, LOCAL_STEPS.indexOf("line"));
    await click(page, "#tour-next");
    await page.waitForFunction(() => document.getElementById("tour")?.dataset.step && document.querySelector("#tour .tourtip"), { timeout: 8000 });
    while (await page.$("#tour .tourtip")) { await click(page, "#tour-next"); await sleep(150); }
    /* The intro's own session, cut short to two questions so it ends soon. */
    await page.evaluate(() => { window.FALLASKOLI.run.n = 2; });
    const done = await finishSession(page, W);
    if (done) {
      for (let k = 0; k < 20 && await page.$("#badgeok"); k++) { await click(page, "#badgeok"); await sleep(150); }
      await waitStep(page, "summary");
      await page.keyboard.press("Escape");
      await sleep(250);
      const a = await page.evaluate(() => ({ rec: window.FALLASKOLI.S.tour, active: window.FALLASKOLI.tour.active(),
        summary: !!document.querySelector("#task .summary") }));
      ok(await tourGone(page) && !a.active, `${W}: Escape did not end them`);
      ok(a.rec.after === 2 && a.rec.st === "done" && a.rec.year === 9, `${W}: the record: ${JSON.stringify(a.rec)}`);
      ok(a.summary, `${W}: the summary is gone`);
    } else problems.push(`${W}: the intro's Lota dagsins could not be finished`);
  } catch (e) {
    problems.push(`${W}: ${e.message}`);
  }
  await ctx.close();
}

/* ============ 2c. left before the first answer, and a reload mid-session ===== */

/* The session left with its × before its first answer has no summary: the
   badges the first run held open at once (control/session.js `endRun`) —
   whether the pupil was answering ("answer") or had skipped the intro on a
   pointer ("skip"). And a reload in the middle of the session does not
   start the first run over ("reload"). */
for (const how of ["answer", "skip", "reload"]) {
  const vp = PHONE;
  const W = `[${vp.name}] the first Lota dagsins (${how})`;
  /* What the round's one answer wins depends on the clock: in the day,
     nothing (the badges a first answer can win are the night's, the
     evening's, the weekend's, a holiday's). So the pupil's clock says
     three in the night, whenever this runs: Náttugla is won and held. */
  const { ctx, page } = await pupil(vp, { hour: 3 });
  try {
    await page.waitForSelector("#tour .tourcard", { timeout: 8000 });
    await sleep(300);
    /* One answer in the round, so that something is won and held. */
    await toResult(page);
    await click(page, "#tour-go");
    for (const id of LOCAL_STEPS) { await waitStep(page, id); await click(page, "#tour-next"); }
    await page.waitForFunction(() => document.getElementById("tour")?.dataset.step && document.querySelector("#tour .tourtip"), { timeout: 8000 });
    if (how === "skip") await click(page, "#tour [data-skip]");
    else while (await page.$("#tour .tourtip")) { await click(page, "#tour-next"); await sleep(150); }
    await sleep(200);
    const before = await page.evaluate(() => ({ held: Object.keys(window.FALLASKOLI.S.badges).length,
      active: window.FALLASKOLI.tour.active(), i: window.FALLASKOLI.run && window.FALLASKOLI.run.i,
      hour: new Date().getHours() }));
    ok(before.hour >= 0 && before.hour < 7, `${W}: the pupil's clock is not in the night (${before.hour} o'clock)`);
    ok(before.i === 0, `${W}: not at the first question`);
    if (how === "reload") {
      ok(before.active, `${W}: the first run is not going on in the session`);
      await page.evaluate(() => window.FALLASKOLI.save(true));
      await page.reload({ waitUntil: "domcontentloaded" });
      await ready(page);
      await sleep(400);
      const a = await page.evaluate(() => ({ rec: window.FALLASKOLI.S.tour && window.FALLASKOLI.S.tour.st,
        active: window.FALLASKOLI.tour.active(), tour: !!document.getElementById("tour") }));
      ok(a.rec === "done" && !a.active && !a.tour, `${W}: a reload in the session started the first run again: ${JSON.stringify(a)}`);
    } else {
      ok(before.held > 0, `${W}: nothing was won in the first run, so this tests nothing`);
      await click(page, "#runstop");
      await page.waitForSelector("#runquit-yes", { timeout: 4000 });
      await click(page, "#runquit-yes");
      await page.waitForSelector(".scrim", { timeout: 4000 }).catch(() => {});
      const a = await page.evaluate(() => ({ run: !!window.FALLASKOLI.run, active: window.FALLASKOLI.tour.active(),
        scrim: !!document.querySelector(".scrim"), rec: window.FALLASKOLI.S.tour && window.FALLASKOLI.S.tour.st }));
      ok(!a.run && !a.active, `${W}: the session or the first run is still going on after ×: ${JSON.stringify(a)}`);
      ok(a.rec === (how === "skip" ? "skipped" : "done"), `${W}: the record says ${a.rec}`);
      /* Námsleiðin (core/intro.js FEATURES.badges): on the path the windows
         wait for Kynning 2; the badges are kept all the same. */
      const kept = await page.evaluate(() => Object.keys(window.FALLASKOLI.S.badges).length);
      ok(!a.scrim && kept >= before.held, `${W}: a badge window opened on the path, or the badges were lost (${kept})`);
    }
  } catch (e) {
    problems.push(`${W}: ${e.message}`);
  }
  await ctx.close();
}

for (const s of SKIPS) {
  const vp = s.vp || PHONE;
  const W = `[${vp.name}] skipping at ${s.at}`;
  const { ctx, page } = await pupil(vp);
  try {
    await page.waitForSelector("#tour .tourcard", { timeout: 8000 });
    await sleep(300);
    await s.go(page);
    await sleep(300);
    if (s.result) {
      /* Left after one answer: nothing is placed, and the levels are as they were. */
      const r = await page.evaluate(() => ({ d: window.FALLASKOLI.S.difficulty, rows: document.querySelectorAll("#tour .tourlevels li").length,
        live: window.FALLASKOLI.sess.diff.nafnord }));
      ok(Object.keys(r.d).length === 0 && r.rows === 0 && r.live === 1, `${W}: one answer placed something: ${JSON.stringify(r)}`);
      await noSideways(page, W);
      await shot(page, vp, "7-result-nothing-placed");
    }
    if (s.step) await pointerOK(page, vp, s.step);
    if (s.how === "esc") await page.keyboard.press("Escape");
    else if (s.how === "later") await click(page, "#tour-later");
    else {
      ok(await page.$("#tour [data-skip]") !== null, `${W}: no "Sleppa kynningunni" on this screen`);
      await click(page, "#tour [data-skip]");
    }
    await sleep(250);
    ok(await tourGone(page), `${W}: the first run is still on the screen`);
    const a = await page.evaluate(() => {
      const A = window.FALLASKOLI;
      return { tour: A.S.tour, run: !!A.run, picker: !!document.querySelector("#task .runpick"),
        practice: !document.getElementById("view-practice").hidden, insession: document.body.classList.contains("insession"),
        notice: document.getElementById("notice").textContent, seen: Object.keys(A.S.seenTypes || {}).length,
        focus: document.activeElement && document.activeElement.id };
    });
    const want = s.how === "later" ? "done" : "skipped";
    ok(a.tour && a.tour.st === want, `${W}: the record says ${JSON.stringify(a.tour)}, not ${want}`);
    ok(!a.run && a.picker && a.practice && !a.insession, `${W}: the pupil is not left at the picker: ${JSON.stringify(a)}`);
    if (want === "skipped") ok(/Sýna kynninguna aftur/.test(a.notice), `${W}: nothing says where the first run can be found again`);
    if (s.step === "line") ok(a.seen === 0, `${W}: the question shown behind the pointer counts as a type the pupil has met`);
    await noSideways(page, W + " (after)");
    if (s.at === "the introduction") await shot(page, vp, "8-skipped");
    await page.evaluate(() => window.FALLASKOLI.save(true));
    await page.reload({ waitUntil: "domcontentloaded" });
    await ready(page);
    await sleep(300);
    ok(await page.$("#tour") === null, `${W}: it came back after a reload`);
  } catch (e) {
    problems.push(`${W}: ${e.message}`);
  }
  await ctx.close();
}

/* ============ 2b. the cards and the pointers where there is least room ======== */
for (const vp of [SMALL, SIDE]) {
  const W = `[${vp.name}]`;
  const { ctx, page } = await pupil(vp);
  try {
    await page.waitForSelector("#tour .tourcard", { timeout: 8000 });
    await sleep(350);
    await noSideways(page, `${W} welcome`);
    await shot(page, vp, "1-welcome");
    /* Every control of the welcome can be reached: the card scrolls if it
       is taller than the window (`clickHandle` scrolls to each, and fails
       if something lies over it). */
    ok(await page.evaluate(() => {
      const sc = document.querySelector("#tour .tourscrim");
      return sc.scrollHeight <= sc.clientHeight || getComputedStyle(sc).overflowY === "auto";
    }), `${W} a welcome taller than the window cannot be scrolled`);
    await click(page, "#tour .touryear.wide");                 // "Ég veit það ekki"
    await waitCard(page, "Finnum réttan");
    await sleep(350);
    await noSideways(page, `${W} introduction`);
    await click(page, "#tour-pass");
    for (const id of LOCAL_STEPS) {
      await waitStep(page, id);
      await pointerOK(page, vp, id);
      if (id !== "line") await click(page, "#tour-next");
    }
    await click(page, "#tour-next");
    await questionPointers(page, vp);
    await sleep(200);
    ok(await tourGone(page) && (await tourRec(page))?.st === "done", `${W} the first run cannot be finished at this size`);
  } catch (e) {
    problems.push(`${W} ${e.message}`);
  }
  await ctx.close();
}

/* ============ 3. a reload in the middle offers it again ======================= */
{
  const { ctx, page } = await pupil(PHONE);
  await page.waitForSelector("#tour .tourcard", { timeout: 8000 });
  await toIntro(page);
  await page.evaluate(() => window.FALLASKOLI.save(true));
  await page.reload({ waitUntil: "domcontentloaded" });
  await ready(page);
  await page.waitForSelector("#tour .tourcard", { timeout: 8000 }).catch(() => {});
  ok(/Velkomin/.test(await page.$eval("#tour h2", (e) => e.textContent).catch(() => "")),
    "a first run that was begun and not ended is not offered again after a reload");
  await ctx.close();
}

/* ============ 4. a pupil from before it existed ================================ */
{
  /* Forty answers, some XP, a level set by playing — and no record of any
     first run, as every state saved before this version. */
  const old = {
    v: 11, xp: 420, totalAnswers: 40, totalCorrect: 31, bestLevel: 3,
    skills: { nafnord: { xp: 300, c: 25, w: 6, bestRun: 7 }, sagnord: { xp: 120, c: 6, w: 3, bestRun: 3 } },
    days: { "2026-10-01": { a: 40, c: 31, xp: 420, ms: 900000, nw: 12, sk: { nafnord: 31, sagnord: 9 } } },
    difficulty: { nafnord: { d: 3, r: 0, h: "110111", at: 1790000000000, src: "play" } },
    lastActive: "2026-10-01",
  };
  const { ctx, page, vp } = await pupil(DESK, { state: old });
  const W = "[1280] a pupil with progress";
  await sleep(500);
  ok(await page.$("#tour") === null, `${W} is walked through the first run`);
  ok((await tourRec(page)) === null, `${W} has a first-run record nobody made`);
  /* A badge of the day may be on the screen; close it as a pupil would. */
  for (let k = 0; k < 12 && await page.$("#badgeok"); k++) { await click(page, "#badgeok"); await sleep(120); }

  /* Stillingar → "Sýna kynninguna aftur", with a real click. */
  await click(page, 'nav.tabs button[data-view="settings"]');
  ok(await page.$("#tour-again") !== null, `${W}: Stillingar has no "Sýna kynninguna aftur"`);
  ok(/Sýna kynninguna aftur/.test(await page.$eval("#tour-again", (e) => e.textContent)), `${W}: the button is not named "Sýna kynninguna aftur"`);
  await click(page, "#tour-again");
  await waitCard(page, "Kynning á Fallaskóla");
  await sleep(300);
  await dialogOK(page, `${W}, the replay`);
  await noSideways(page, `${W}, the replay`);
  await shot(page, vp, "9-replay");
  ok(await page.$("#tour .touryear") === null, `${W}: a replay asks for the year again`);
  await click(page, "#tour-go");
  await waitStep(page, "map");
  await pointerOK(page, vp, "map", OFF_STEPS);
  await page.keyboard.press("Escape");
  await sleep(200);
  ok(await tourGone(page), `${W}: Escape does not close a replay`);
  ok((await tourRec(page)) === null, `${W}: leaving a replay wrote a record`);
  ok(await page.evaluate(() => window.FALLASKOLI.S.difficulty.nafnord.d === 3 && window.FALLASKOLI.S.difficulty.nafnord.src === "play"),
    `${W}: a replay changed the levels without being asked`);

  /* The round again, because the pupil asks: it is offered, it starts, and
     leaving it early puts the levels back exactly as they were. */
  await click(page, 'nav.tabs button[data-view="settings"]');
  await click(page, "#tour-again");
  await waitCard(page, "Kynning á Fallaskóla");
  await click(page, "#tour-again2");                   // "Finna byrjunarstaðinn aftur"
  await waitCard(page, "Finnum réttan");
  ok(await page.$("#tour-back") === null, `${W}: the replay's round offers to go back to a welcome it does not have`);
  await click(page, "#tour-go");
  await page.waitForFunction("window.FALLASKOLI.run && window.FALLASKOLI.run.placement && window.FALLASKOLI.cur", { timeout: 8000 });
  await answer(page, false);
  await click(page, "#check");
  await page.waitForFunction("window.FALLASKOLI.run && window.FALLASKOLI.run.i === 1 && window.FALLASKOLI.cur && !window.FALLASKOLI.cur.closed", { timeout: 6000 });
  /* While the round runs, the button under Stillingar says to finish first. */
  await page.evaluate(() => window.FALLASKOLI.openView("settings"));
  await click(page, "#tour-again");
  ok(/Ljúktu fyrst/.test(await page.$eval("#tour-note", (e) => e.textContent)) && await page.$("#tour") === null,
    `${W}: "Sýna kynninguna aftur" during a session neither starts nor says why not`);
  await click(page, 'nav.tabs button[data-view="practice"]');
  await click(page, "#runstop");
  await page.waitForSelector("#tourquit-yes", { timeout: 4000 });
  ok(/eins og hún var/.test(await page.$eval(".sheetbody", (e) => e.textContent)), `${W}: the × of a replayed round says the levels go back to 1`);
  await click(page, "#tourquit-yes");
  await waitCard(page, "Þyngdin er óbreytt");
  ok(await page.$("#tour .touryear") === null, `${W}: a replayed round suggests a year`);
  ok(await page.evaluate(() => { const d = window.FALLASKOLI.S.difficulty; return d.nafnord.d === 3 && d.nafnord.src === "play" && Object.keys(d).length === 1; }),
    `${W}: a round left after one answer changed the levels: ${JSON.stringify(await page.evaluate(() => window.FALLASKOLI.S.difficulty))}`);
  await click(page, "#tour [data-skip]");
  await sleep(200);
  ok(await tourGone(page), `${W}: the replay did not close`);
  await ctx.close();
}

/* ============ 5. no motion for a pupil who asked for none ===================== */
{
  const { ctx, page } = await pupil(PHONE, { reducedMotion: true });
  await page.waitForSelector("#tour .tourcard", { timeout: 8000 });
  const card = await page.$eval("#tour .tourcard", (e) => getComputedStyle(e).animationName);
  ok(card === "none", `prefers-reduced-motion: the welcome is animated (${card})`);
  await toSteps(page, 0);
  const m = await page.evaluate(() => {
    const ring = document.querySelector("#tour .tourring");
    return { pulse: getComputedStyle(ring, "::after").animationName,
      glide: getComputedStyle(ring).transitionDuration, behavior: getComputedStyle(document.documentElement).scrollBehavior };
  });
  ok(m.pulse === "none", `prefers-reduced-motion: the ring pulses (${m.pulse})`);
  ok(/^0s(, 0s)*$/.test(m.glide), `prefers-reduced-motion: the ring glides (${m.glide})`);
  ok(m.behavior !== "smooth", "prefers-reduced-motion: the page scrolls smoothly");
  await ctx.close();
}
{
  /* … and with motion allowed there is some, so the check above is not empty. */
  const { ctx, page } = await pupil(PHONE);
  await page.waitForSelector("#tour .tourcard", { timeout: 8000 });
  await toSteps(page, 0);
  const pulse = await page.evaluate(() => getComputedStyle(document.querySelector("#tour .tourring"), "::after").animationName);
  ok(pulse === "tourpulse", `with motion allowed the ring does not pulse (${pulse})`);
  await ctx.close();
}

/* ============ 7. one pointer per feature, when it becomes relevant (#153) ===== */

/* A pupil whose intro is done (or skipped), with some progress: the state
   such a pupil has some days after the first run. */
const TODAY_KEY = (() => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`; })();
const laterPupil = ({ st = "done", pattern = false } = {}) => ({
  v: 11, xp: 420, totalAnswers: 40, totalCorrect: 31, bestLevel: 3,
  skills: { nafnord: { xp: 300, c: 25, w: 6, bestRun: 7 }, sagnord: { xp: 120, c: 6, w: 3, bestRun: 3 } },
  days: { "2026-10-01": { a: 40, c: 31, xp: 420, ms: 900000, nw: 12, sk: { nafnord: 31, sagnord: 9 } } },
  difficulty: { nafnord: { d: 3, r: 0, h: "110111", at: 1790000000000, src: "play" } },
  lastActive: "2026-10-01",
  tour: { st, at: Date.now() - 3 * 86400000, d: "2026-10-01", placed: 1, year: 8, ...(st === "done" ? { after: 2 } : {}) },
  ...(pattern ? { diag: { thf_thgf: { n: 12, w: 6, h: "010101010101", last: TODAY_KEY, ex: [] } } } : {}),
});
const PATTERN = (today) => ({ n: 12, w: 6, h: "010101010101", last: today, ex: [] });

/** The badge windows a pupil meets on opening the page, closed as a pupil
    would — and while one is open, no pointer is on the screen. */
async function closeBadges(page, W) {
  for (let k = 0; k < 20 && await page.$("#badgeok"); k++) {
    ok(await page.$("#tour") === null, `${W}: a pointer is on the screen with a badge window`);
    await click(page, "#badgeok");
    await sleep(150);
  }
}

/** A pointer at a feature: round its element, in its view, the board inside
    the window, a dialog, the intro active (no new version is loaded under
    it), and written in the record at once. */
async function featurePointerOK(page, vp, id, sel, view) {
  const W = `[${vp.name}] pointer "${id}"`;
  await waitStep(page, id);
  await sleep(350);
  const m = await page.evaluate((sel, view) => {
    const t = document.querySelector(sel);
    const rect = (e) => { const r = e.getBoundingClientRect(); return { l: r.left, t: r.top, r: r.right, b: r.bottom, w: r.width, h: r.height }; };
    const ring = document.querySelector("#tour .tourring"), tip = document.querySelector("#tour .tourtip");
    return {
      T: t && rect(t), R: ring && rect(ring), P: tip && rect(tip),
      vw: document.documentElement.clientWidth, vh: window.innerHeight,
      viewOpen: !document.getElementById("view-" + view).hidden,
      title: document.querySelector("#tour h2")?.textContent || "",
      scrim: !!document.querySelector(".scrim"), active: window.FALLASKOLI.tour.active(),
      skip: !!document.querySelector("#tour [data-skip]"),
      run: !!window.FALLASKOLI.run, cur: !!window.FALLASKOLI.cur,
      rec: window.FALLASKOLI.S.tour,
    };
  }, sel, view);
  ok(m.T && m.T.w > 0 && m.T.h > 0, `${W}: its element (${sel}) is not on the page`);
  if (!m.T || !m.R || !m.P) return m;
  ok(m.viewOpen, `${W}: ${view} is not open`);
  ok(m.title === TEXT.steps[id].title, `${W}: titled "${m.title}"`);
  const cut = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
  ok(Math.abs(m.R.l - m.T.l) <= 10 && Math.abs(m.R.r - m.T.r) <= 10
    && Math.abs(m.R.t - cut(m.T.t, 0, m.vh)) <= 10 && Math.abs(m.R.b - cut(m.T.b, 0, m.vh)) <= 10,
    `${W}: the ring is not round its element (ring ${JSON.stringify(m.R)}, element ${JSON.stringify(m.T)})`);
  ok(m.P.l >= 0 && m.P.r <= m.vw && m.P.t >= 0 && m.P.b <= m.vh, `${W}: its board is outside the window (${JSON.stringify(m.P)})`);
  ok(m.active && !m.scrim && m.skip && !m.run && !m.cur, `${W}: not the intro's, over a window or a question, or no "Sleppa kynningunni": ${JSON.stringify(m)}`);
  ok((m.rec.pointers || []).includes(id), `${W}: not written in the record when shown: ${JSON.stringify(m.rec)}`);
  await dialogOK(page, W);
  await noSideways(page, W);
  await shot(page, vp, `11-pointer-${id}`);
  return m;
}

/* 7a. Villurnar mínar: not while a session runs, nor over its summary; at the
   picker once the first error pattern is there; once. */
for (const vp of [PHONE, DESK]) {
  const W = `[${vp.name}] Villurnar mínar`;
  const { ctx, page } = await pupil(vp, { state: laterPupil() });
  try {
    await closeBadges(page, W);
    await sleep(600);
    ok(await page.$("#tour") === null, `${W}: a pointer with nothing to point at`);
    /* The first error pattern comes in the middle of a session. */
    await page.evaluate(() => window.FALLASKOLI.startRun("nafnord", 2));
    await page.evaluate((p) => { const A = window.FALLASKOLI; A.S.diag = { ...(A.S.diag || {}), thf_thgf: p }; A.tour.atRest(); }, PATTERN(TODAY_KEY));
    await sleep(500);
    ok(await page.$("#tour") === null, `${W}: a pointer over a question`);
    if (await finishSession(page, W)) {
      await closeBadges(page, W);
      await sleep(500);
      ok(await page.$("#tour") === null, `${W}: a pointer over the summary`);
    }
    await page.evaluate(() => { const A = window.FALLASKOLI; A.runDone = null; A.next(); });
    await featurePointerOK(page, vp, "mine", "#task .runpick .topic.mine", "practice");
    await click(page, "#tour-next");
    await sleep(250);
    const a = await page.evaluate(() => ({ rec: window.FALLASKOLI.S.tour, active: window.FALLASKOLI.tour.active(),
      picker: !!document.querySelector("#task .runpick"), practice: !document.getElementById("view-practice").hidden }));
    ok(await tourGone(page) && !a.active && a.picker && a.practice, `${W}: "${TEXT.ok}" did not put it away: ${JSON.stringify(a)}`);
    ok(JSON.stringify(a.rec.pointers) === '["mine"]' && a.rec.st === "done" && a.rec.after === 2, `${W}: the record: ${JSON.stringify(a.rec)}`);
    /* One a visit: the Orðakort's, due at the next session, waits. */
    await click(page, "#todaystart");
    await page.waitForSelector(".okort", { timeout: 6000 }).catch(() => {});
    ok(await page.$(".okort") !== null && await page.$("#tour") === null, `${W}: a second pointer in the same visit`);
    ok(JSON.stringify((await tourRec(page)).pointers) === '["mine"]', `${W}: a second pointer was written: ${JSON.stringify(await tourRec(page))}`);
    await page.evaluate(() => window.FALLASKOLI.save(true));
    await page.reload({ waitUntil: "domcontentloaded" });
    await ready(page);
    await closeBadges(page, W);
    await sleep(800);
    ok(await page.$("#tour") === null, `${W}: came again after a reload`);
  } catch (e) {
    problems.push(`${W}: ${e.message}`);
  }
  await ctx.close();
}

/* 7a'. Endalaus lota (#147): at the picker once ∞ is open (level 4), round
   the chip; once; and the chip then starts a session that has no end. */
for (const vp of [PHONE, DESK]) {
  const W = `[${vp.name}] Endalaus lota`;
  const { ctx, page } = await pupil(vp, { state: { ...laterPupil(), xp: overallNeed(ENDLESS.level) + 20 } });
  try {
    await closeBadges(page, W);
    await page.evaluate(() => { const A = window.FALLASKOLI; A.runDone = null; A.next(); });
    await featurePointerOK(page, vp, "endless", "#task .runpick .sizeb.endless", "practice");
    await click(page, "#tour-next");
    await sleep(250);
    const a = await page.evaluate(() => ({ rec: window.FALLASKOLI.S.tour, active: window.FALLASKOLI.tour.active(),
      chip: !!document.querySelector("#task .runpick .sizeb.endless:not([disabled])") }));
    ok(await tourGone(page) && !a.active && a.chip, `${W}: "${TEXT.ok}" did not put it away: ${JSON.stringify(a)}`);
    ok(JSON.stringify(a.rec.pointers) === '["endless"]', `${W}: the record: ${JSON.stringify(a.rec)}`);
    await page.evaluate(() => window.FALLASKOLI.save(true));
    await page.reload({ waitUntil: "domcontentloaded" });
    await ready(page);
    await closeBadges(page, W);
    await sleep(800);
    ok(await page.$("#tour") === null, `${W}: came again after a reload`);
  } catch (e) {
    problems.push(`${W}: ${e.message}`);
  }
  await ctx.close();
}

/* 7b. Orðakort: not from "Kynnast nýju orði" under Orðin mín (no session
   follows); before the first session the pupil chooses, a card in the
   middle of the screen, then the Orðakort; and the next time the card
   comes alone. */
async function wordsCardOK(page, vp, W) {
  await page.waitForFunction(() => document.getElementById("tour")?.dataset.step === "words" && !!document.querySelector("#tour .tourcard"), { timeout: 8000 });
  await sleep(300);
  const m = await page.evaluate(() => ({
    title: document.querySelector("#tour h2")?.textContent || "", ring: !!document.querySelector("#tour .tourring"),
    okort: !!document.querySelector(".okort"), run: !!window.FALLASKOLI.run, active: window.FALLASKOLI.tour.active(),
    skip: !!document.querySelector("#tour [data-skip]"), next: document.getElementById("tour-next")?.textContent,
    rec: window.FALLASKOLI.S.tour,
  }));
  ok(m.title === TEXT.steps.words.title && !m.ring, `${W}: not the Orðakort's card, or a ring: ${JSON.stringify(m)}`);
  ok(!m.okort && !m.run && m.active && m.skip && m.next === TEXT.next, `${W}: the card, a session, or no way on under it: ${JSON.stringify(m)}`);
  ok((m.rec.pointers || []).includes("words"), `${W}: not written when shown: ${JSON.stringify(m.rec)}`);
  await dialogOK(page, W);
  await noSideways(page, W);
  await shot(page, vp, "11-pointer-words");
}
{
  const vp = DESK;
  const W = `[${vp.name}] Orðakort`;
  const { ctx, page } = await pupil(vp, { state: laterPupil() });
  try {
    await closeBadges(page, W);
    await sleep(500);
    ok(await page.evaluate(() => !!window.FALLASKOLI.cardDue()), `${W}: no card is due, so this tests nothing`);
    ok(await page.$("#tour") === null, `${W}: a pointer before the card is about to open`);
    /* Orðin mín: "Kynnast nýju orði" opens the card, and no pointer. */
    await click(page, 'nav.tabs button[data-view="progress"]');
    await click(page, '#panepick button[data-pane="words"]');
    await click(page, "#mywordnew");
    await page.waitForSelector(".okort", { timeout: 6000 }).catch(() => {});
    ok(await page.$(".okort") !== null && await page.$("#tour") === null, `${W}: from Orðin mín, a pointer or no card`);
    ok(!("pointers" in (await tourRec(page))), `${W}: from Orðin mín, written: ${JSON.stringify(await tourRec(page))}`);
    await page.reload({ waitUntil: "domcontentloaded" });
    await ready(page);
    await closeBadges(page, W);
    await click(page, "#todaystart");
    await wordsCardOK(page, vp, W);
    await click(page, "#tour-next");
    await page.waitForSelector(".okort", { timeout: 6000 }).catch(() => {});
    ok(await page.$(".okort") !== null && await tourGone(page), `${W}: the card did not come after the pointer`);
    ok(JSON.stringify((await tourRec(page)).pointers) === '["words"]', `${W}: the record: ${JSON.stringify(await tourRec(page))}`);
    await page.evaluate(() => window.FALLASKOLI.save(true));
    await page.reload({ waitUntil: "domcontentloaded" });
    await ready(page);
    await closeBadges(page, W);
    await click(page, "#todaystart");
    await page.waitForSelector(".okort", { timeout: 6000 }).catch(() => {});
    ok(await page.$(".okort") !== null && await page.$("#tour") === null, `${W}: the next card did not come alone`);
  } catch (e) {
    problems.push(`${W}: ${e.message}`);
  }
  await ctx.close();
}

/* 7e. A pointer that cannot be drawn is put away at once: the page is not
   left inert, and it is not tried again. */
{
  const vp = PHONE;
  const W = `[${vp.name}] a pointer that fails to draw`;
  const { ctx, page } = await pupil(vp, { state: laterPupil() });
  try {
    await closeBadges(page, W);
    await sleep(400);
    await page.evaluate((p) => {
      window.__siv = Element.prototype.scrollIntoView;
      Element.prototype.scrollIntoView = () => { throw new Error("test: scrollIntoView"); };
      const A = window.FALLASKOLI;
      A.S.diag = { ...(A.S.diag || {}), thf_thgf: p };
      A.next();
    }, PATTERN(TODAY_KEY));
    await sleep(800);
    const a = await page.evaluate(() => ({ active: window.FALLASKOLI.tour.active(), rec: window.FALLASKOLI.S.tour,
      gate: !!document.querySelector(".wrap").inert }));
    ok(await tourGone(page) && !a.active && !a.gate, `${W}: the page is left inert or the pointer up: ${JSON.stringify(a)}`);
    ok(JSON.stringify(a.rec.pointers) === '["mine"]', `${W}: the record: ${JSON.stringify(a.rec)}`);
    /* The page still works: the picker answers a tap. */
    await page.evaluate(() => { Element.prototype.scrollIntoView = window.__siv; });
    await click(page, "#todaystart");
    await page.waitForSelector(".okort", { timeout: 6000 }).catch(() => {});
    ok(await page.$(".okort") !== null, `${W}: the picker no longer works`);
  } catch (e) {
    problems.push(`${W}: ${e.message}`);
  }
  await ctx.close();
}

/* 7c. A pupil who skipped the intro: no pointer, at any trigger. */
{
  const vp = PHONE;
  const W = `[${vp.name}] the intro skipped`;
  const { ctx, page } = await pupil(vp, { state: laterPupil({ st: "skipped", pattern: true }) });
  try {
    await closeBadges(page, W);
    await sleep(800);
    ok(await page.$("#task .runpick .topic.mine") !== null, `${W}: no Villurnar mínar, so this tests nothing`);
    ok(await page.$("#tour") === null, `${W}: a pointer at Villurnar mínar`);
    await click(page, "#todaystart");
    await page.waitForSelector(".okort", { timeout: 6000 }).catch(() => {});
    ok(await page.$(".okort") !== null && await page.$("#tour") === null, `${W}: a pointer before the Orðakort`);
    ok(!("pointers" in (await tourRec(page))), `${W}: the record: ${JSON.stringify(await tourRec(page))}`);
  } catch (e) {
    problems.push(`${W}: ${e.message}`);
  }
  await ctx.close();
}

/* 7d. Escape puts one away; "Sleppa kynningunni" all of them — and what
   waited for the pointer (the card) still comes. */
{
  const vp = PHONE;
  const W = `[${vp.name}] leaving a pointer`;
  const { ctx, page } = await pupil(vp, { state: laterPupil({ pattern: true }) });
  try {
    await closeBadges(page, W);
    await waitStep(page, "mine");
    await sleep(300);
    await page.keyboard.press("Escape");
    await sleep(250);
    ok(await tourGone(page), `${W}: Escape did not put it away`);
    ok(JSON.stringify((await tourRec(page)).pointers) === '["mine"]', `${W}: Escape: ${JSON.stringify(await tourRec(page))}`);
    /* A new visit: one pointer a visit. */
    await page.evaluate(() => window.FALLASKOLI.save(true));
    await page.reload({ waitUntil: "domcontentloaded" });
    await ready(page);
    await closeBadges(page, W);
    await click(page, "#todaystart");
    await page.waitForFunction(() => document.getElementById("tour")?.dataset.step === "words", { timeout: 8000 });
    await sleep(300);
    await click(page, "#tour [data-skip]");
    await page.waitForSelector(".okort", { timeout: 6000 }).catch(() => {});
    ok(await page.$(".okort") !== null && await tourGone(page), `${W}: the card did not come after "Sleppa kynningunni"`);
    const rec = await tourRec(page);
    ok(JSON.stringify(rec.pointers) === JSON.stringify(["today", "mine", "duel", "words", "endless", "writing"]) && rec.st === "done",
      `${W}: "Sleppa kynningunni" did not end all of them: ${JSON.stringify(rec)}`);
  } catch (e) {
    problems.push(`${W}: ${e.message}`);
  }
  await ctx.close();
}

/* ============ 6. on a server ==================================================== */
/* The same file served by server/server.mjs, behind a login: the first run
   meets a new pupil's account and not a teacher's; what it wrote is stored
   by the server (server/guard.mjs keeps the record and the levels), so a
   second device that logs in is not walked through it again. */
{
  const HTML = process.argv[2] ? path.join(root, process.argv[2]) : htmlPath();
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), "fallaskoli-tour-"));
  const app = createApp({ dataDir: dir, htmlFile: HTML, secureCookies: false, env: {} });
  await app.store.init();
  const mkUser = async (username, role, board = false) => {
    const { salt, hash } = await hashPassword("lykilordid-mitt");
    await app.store.updateUsers((users) => {
      users.push({ id: newId(), username, name: username, role, status: "active", salt, hash,
        group: "default", share: { board, minutes: false },
        consent: { by: "self", over16: true, at: new Date().toISOString(), how: "admin" } });
      return users;
    });
  };
  await mkUser("nyr", "learner");
  await mkUser("nyr2", "learner");
  await mkUser("nyr3", "learner");
  await mkUser("nyr4", "learner");
  await mkUser("einvigi1", "learner", true);
  await mkUser("einvigi2", "learner", true);
  await mkUser("ritun1", "learner");
  await mkUser("einvigi3", "learner", true);
  await mkUser("kennari", "teacher");
  await new Promise((r) => app.server.listen(0, r));
  const BASE = "http://127.0.0.1:" + app.server.address().port;
  const device = async (username, vp = DESK) => {
    const ctx = await browser.createBrowserContext();
    const page = await ctx.newPage();
    page.on("pageerror", (e) => problems.push(`[server] pageerror: ${e.message}`));
    page.on("console", (m) => {
      if (m.type() === "error" && !/favicon|fonts\.g|Failed to load resource/.test(m.text()))
        problems.push(`[server] console.error: ${m.text()}`);
    });
    const { name, ...viewport } = vp;
    await page.setViewport(viewport);
    await page.goto(BASE + "/", { waitUntil: "domcontentloaded" });
    await page.waitForSelector("#lg-user", { timeout: 15000 });
    await page.type("#lg-user", username);
    await page.type("#lg-pass", "lykilordid-mitt");
    await click(page, "#lg-in");
    await ready(page);
    return { ctx, page };
  };
  try {
    const A = await device("nyr", PHONE);
    await A.page.waitForSelector("#tour .tourcard", { timeout: 8000 }).catch(() => {});
    ok(/Velkomin/.test(await A.page.$eval("#tour h2", (e) => e.textContent).catch(() => "")),
      "[server] a new pupil's account is not met by the welcome");
    await sleep(600);                         // the server's picture has arrived by now
    ok(await A.page.$(".scrim") === null, "[server] a window opened over the welcome");
    await dialogOK(A.page, "[server] welcome");
    await noSideways(A.page, "[server] welcome");
    /* The card is drawn under the server's content policy: it has its
       colours and its frame (no style was refused). */
    const look = await A.page.$eval("#tour .tourcard", (e) => {
      const c = getComputedStyle(e); return { bg: c.backgroundColor, border: c.borderTopWidth };
    });
    ok(look.bg !== "rgba(0, 0, 0, 0)" && look.border === "7px", `[server] the welcome is not styled: ${JSON.stringify(look)}`);
    /* Year 9, no questions, through the pointers to the end. A new pupil
       is on the path (core/intro.js): Skólastofan, though the pupil has a
       class, waits for Kynning 2. */
    await toSteps(A.page, 0, PATH_STEPS);
    for (const id of PATH_STEPS) {
      if (id !== PATH_STEPS[0]) { await click(A.page, "#tour-next"); await waitStep(A.page, id); }
      await pointerOK(A.page, PHONE, id, PATH_STEPS);
    }
    await click(A.page, "#tour-later");
    await sleep(200);
    ok(await tourGone(A.page), "[server] the first run did not end");
    await A.page.evaluate(() => window.FALLASKOLI.save(true));
    await sleep(300);
    await A.ctx.close();

    /* Skipping at the path's pointer, with the button and with Escape. */
    for (const [who, how] of [["nyr2", "click"], ["nyr3", "esc"]]) {
      const W = `[server] skipping at pointer "path" (${how === "esc" ? "Escape" : "Sleppa kynningunni"})`;
      const C = await device(who, PHONE);
      await C.page.waitForSelector("#tour .tourcard", { timeout: 8000 });
      await sleep(300);
      await toSteps(C.page, PATH_STEPS.indexOf("path"), PATH_STEPS);
      await pointerOK(C.page, PHONE, "path", PATH_STEPS);
      if (how === "esc") await C.page.keyboard.press("Escape");
      else await click(C.page, "#tour [data-skip]");
      await sleep(250);
      ok(await tourGone(C.page), `${W}: the first run is still on the screen`);
      ok((await tourRec(C.page))?.st === "skipped", `${W}: the record says ${JSON.stringify(await tourRec(C.page))}`);
      await C.ctx.close();
    }

    /* Another device, the same account. */
    const B = await device("nyr");
    await sleep(500);
    ok(await B.page.$("#tour") === null, "[server] the first run opened again on a second device");
    const rec = await tourRec(B.page);
    ok(rec && rec.st === "done" && rec.year === 9, `[server] the server did not keep the record: ${JSON.stringify(rec)}`);
    ok(await B.page.evaluate(() => (window.FALLASKOLI.S.policy.levels || {})["7"] === false),
      "[server] the year chosen in the first run did not reach the second device");
    await B.ctx.close();

    /* #152: left in the first lota on the phone, finished a Lota dagsins on
       the laptop: the steps after it play there, and the server keeps that
       they were shown, so a third device does not play them again. */
    {
      const W = "[server] left in the first lota on one device";
      const P = await device("nyr4", PHONE);
      await P.page.waitForSelector("#tour .tourcard", { timeout: 8000 });
      await sleep(300);
      await toSteps(P.page, PATH_STEPS.indexOf("line"), PATH_STEPS);
      await click(P.page, "#tour-next");
      await P.page.waitForFunction(() => document.getElementById("tour")?.dataset.step && document.querySelector("#tour .tourtip"), { timeout: 8000 });
      while (await P.page.$("#tour .tourtip")) { await click(P.page, "#tour-next"); await sleep(150); }
      await click(P.page, "#runstop");
      await P.page.waitForSelector("#runquit-yes", { timeout: 4000 });
      await click(P.page, "#runquit-yes");
      await P.page.evaluate(() => window.FALLASKOLI.save(true));
      await sleep(600);
      await P.ctx.close();

      const L = await device("nyr4");
      await sleep(500);
      ok(await L.page.$("#tour") === null, `${W}: the intro opened on the second device`);
      ok((await tourRec(L.page))?.after === 1, `${W}: the second device does not know the steps are owed: ${JSON.stringify(await tourRec(L.page))}`);
      for (let k = 0; k < 20 && await L.page.$("#badgeok"); k++) { await click(L.page, "#badgeok"); await sleep(150); }
      await L.page.evaluate(() => { const A = window.FALLASKOLI; A.runDone = null; A.startPath(); });
      if (await finishSession(L.page, W)) await afterSteps(L.page, DESK, W + ", on the second device");
      await L.page.evaluate(() => window.FALLASKOLI.save(true));
      await sleep(600);
      await L.ctx.close();

      const X = await device("nyr4", PHONE);
      await sleep(500);
      ok((await tourRec(X.page))?.after === 2, `${W}: the third device does not know they were shown: ${JSON.stringify(await tourRec(X.page))}`);
      await X.ctx.close();
    }

    /* #153: Einvígi, once there is somebody to challenge — on one device,
       and so on none other; Ritun vikunnar, once the teacher switches the
       check on for the group. */
    {
      const ready153 = async (D) => {
        /* A pupil from before Námsleiðin (core/intro.js): no path record. */
        await D.page.evaluate((rec) => { const A = window.FALLASKOLI; A.S.tour = rec; A.S.intro = null; A.save(true); },
          { st: "done", at: Date.now() - 86400000, d: "2026-10-01", placed: 0, year: null, after: 2 });
        await sleep(600);
        await D.page.reload({ waitUntil: "domcontentloaded" });
        await ready(D.page);
      };
      /* The other side is on the board (share.board, set when the user was made). */
      const O = await device("einvigi2");
      await ready153(O);
      await O.ctx.close();
      const D = await device("einvigi1", PHONE);
      await ready153(D);
      await D.page.waitForFunction(() => document.getElementById("tour")?.dataset.step === "duel" || document.querySelector("#badgeok"), { timeout: 10000 }).catch(() => {});
      await closeBadges(D.page, "[server] Einvígi");
      await featurePointerOK(D.page, PHONE, "duel", "#duelroom .duelform", "class");
      await click(D.page, "#tour-next");
      await sleep(250);
      ok(await tourGone(D.page) && await D.page.evaluate(() => !document.getElementById("view-practice").hidden),
        "[server] Einvígi: put away, the pupil is not back on Æfa");
      await D.page.evaluate(() => window.FALLASKOLI.save(true));
      await sleep(600);
      await D.ctx.close();
      const D2 = await device("einvigi1");
      await sleep(1500);
      await closeBadges(D2.page, "[server] Einvígi, another device");
      await sleep(800);
      ok(await D2.page.$("#tour") === null, "[server] Einvígi: the pointer came again on another device");
      ok(((await tourRec(D2.page))?.pointers || []).includes("duel"), `[server] Einvígi: the server did not keep it: ${JSON.stringify(await tourRec(D2.page))}`);
      await D2.ctx.close();

      const R = await device("ritun1", PHONE);
      await ready153(R);
      await closeBadges(R.page, "[server] Ritun vikunnar, off");
      await sleep(1000);
      ok(await R.page.$("#tour") === null, "[server] Ritun vikunnar: a pointer while the check is off");
      await R.ctx.close();
      await app.store.updateGroups((g) => {
        g.default = { ...(g.default || { name: "default" }), writing: { check: true, keep: false } };
        return g;
      });
      const R2 = await device("ritun1", PHONE);
      await R2.page.waitForFunction(() => document.getElementById("tour")?.dataset.step === "writing" || document.querySelector("#badgeok"), { timeout: 10000 }).catch(() => {});
      await closeBadges(R2.page, "[server] Ritun vikunnar");
      await featurePointerOK(R2.page, PHONE, "writing", "#task .runpick .writebox", "practice");
      await click(R2.page, "#tour-next");
      await sleep(250);
      ok(await tourGone(R2.page), "[server] Ritun vikunnar: not put away");
      await R2.page.reload({ waitUntil: "domcontentloaded" });
      await ready(R2.page);
      await closeBadges(R2.page, "[server] Ritun vikunnar, again");
      await sleep(1200);
      ok(await R2.page.$("#tour") === null, "[server] Ritun vikunnar: came again after a reload");
      await R2.ctx.close();

      /* Owed two (Einvígi and Ritun): one this visit, the other the next. */
      const E = await device("einvigi3", PHONE);
      await ready153(E);
      await E.page.waitForFunction(() => document.getElementById("tour")?.dataset.step === "duel" || document.querySelector("#badgeok"), { timeout: 10000 }).catch(() => {});
      await closeBadges(E.page, "[server] one a visit");
      await featurePointerOK(E.page, PHONE, "duel", "#duelroom .duelform", "class");
      await click(E.page, "#tour-next");
      await sleep(300);
      await E.page.evaluate(() => { window.FALLASKOLI.next(); window.FALLASKOLI.loadDuels(); });
      await sleep(1500);
      ok(await E.page.$("#tour") === null, "[server] one a visit: Ritun vikunnar came in the same visit as Einvígi");
      await E.page.evaluate(() => window.FALLASKOLI.save(true));
      await sleep(500);
      await E.page.reload({ waitUntil: "domcontentloaded" });
      await ready(E.page);
      await E.page.waitForFunction(() => document.getElementById("tour")?.dataset.step === "writing" || document.querySelector("#badgeok"), { timeout: 10000 }).catch(() => {});
      await closeBadges(E.page, "[server] one a visit, the next");
      await featurePointerOK(E.page, PHONE, "writing", "#task .runpick .writebox", "practice");
      await E.ctx.close();
      await app.store.updateGroups((g) => { g.default = { ...g.default, writing: { check: false, keep: false } }; return g; });
    }

    /* A teacher is not a pupil to be placed. */
    const T = await device("kennari");
    await sleep(500);
    ok(await T.page.$("#tour") === null, "[server] a teacher is walked through the pupils' first run");
    ok(await tourRec(T.page) === null, "[server] a teacher has a first-run record");
    await T.ctx.close();
  } catch (e) {
    problems.push("[server] " + e.message);
  }
  await new Promise((r) => app.server.close(r));
  inHand(await app.settle());  // a save in hand, before its folder goes (#215)
  await fs.rm(dir, { recursive: true, force: true });
}

await browser.close();

console.log(`\n${checks} checks, ${problems.length} problem${problems.length === 1 ? "" : "s"} (the guided first run)`);
problems.forEach((p) => console.log("  ✗ " + p));
process.exit(problems.length ? 1 : 0);
