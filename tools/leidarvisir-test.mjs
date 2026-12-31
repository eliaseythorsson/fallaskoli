/* Leiðarvísir (src/js/ui/leidarvisir.js, #284) in a real browser, on the
   built file — at 390 px (a phone, touch) and at 1280 px (a desktop).

   What is held here, because only a browser can say it:

     * EVERY PUPIL REACHES IT: one with no guide record, one in the middle
       of Námsleiðin (the administrator's throwaway pupil,
       `app.guidePreview.enter(8, n)`), one who has finished it and one who
       opened everything — from the header's button, from the top of
       Stillingar and from `app.leidarvisir.open({ section })`;
     * every declared feature and every question type the pupil's policy
       allows is on the page exactly once, with the declarations' own names;
     * the states are said in words: "Opnast í kynningaráfanga N" / "Kemur í kynningaráfanga N"
       for a pupil on the guide, nothing for a pupil nothing is held back
       for; the map section says "Kynningaráfangi N af M" or "Námsleiðinni er lokið"
       and is absent for a pupil who never had a guide;
     * "Sýna dæmi" shows a REAL question (the type's own card, on a board,
       with its worked example), also of a type the pupil has not met — and
       leaves the pupil's state and what is saved byte for byte as it was;
     * "Sýna mér" leaves the page, goes to the feature's place and plays
       its explanation, and the record is unchanged; a feature that is not
       open has no such button and is not played;
     * the search filters features and types, says how many it found, and
       says so when it finds nothing;
     * the flokkar fold and unfold, by mouse and by keyboard; every control
       is a real button or input with a name, reached with Tab; headings
       and lists are real ones;
     * text is at 4.5:1 or better against what is behind it; nothing
       scrolls sideways; on a phone no button is lower than 24 px.

   Run with:  node tools/leidarvisir-test.mjs [path/to/file.html]
   `BT_TRACE=1` prints every check. `LV_SHOTS=/some/folder` saves pictures
   (the top, a flokkur opened, an example, a search, the map, a pupil
   without a guide) at both sizes, to be looked at by a person.
   Exit code 2: no Chromium, or no built file (skipped).                     */

import puppeteer from "puppeteer-core";
import path from "node:path";
import { existsSync, mkdirSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { htmlPath } from "../lib/version.mjs";
import { sleep } from "./lib.mjs";
import { FEATURES } from "../src/js/core/features.js";
import { CATALOGUE } from "../src/js/core/catalogue.js";
import { TEXTS } from "../src/js/core/guide-tuning.js";
import { previewPoints } from "../src/js/core/guide-control.js";

const root = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const BUILT = process.argv[2] ? path.join(root, process.argv[2]) : htmlPath();
const FILE = "file://" + BUILT;
const CHROME = process.env.CHROME_PATH || "/usr/bin/google-chrome";
if (!existsSync(BUILT)) { console.error("No built file:", BUILT, "(run node tools/build.mjs first)"); process.exit(2); }
if (!existsSync(CHROME)) { console.error("Chrome not found:", CHROME, "(set CHROME_PATH)"); process.exit(2); }

const L = TEXTS.lookup;
const problems = [];
let checks = 0;
const TRACE = process.env.BT_TRACE === "1";
const ok = (cond, msg) => {
  checks++;
  if (TRACE) console.error(`  [${String(checks).padStart(3)}] ${cond ? "ok  " : "FAIL"} ${msg}`);
  if (!cond) problems.push(msg);
};
const SHOTS = process.env.LV_SHOTS || null;
if (SHOTS) mkdirSync(SHOTS, { recursive: true });
const shot = async (page, vp, name) => {
  if (!SHOTS) return;
  await sleep(120);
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
const M8 = previewPoints(8).m;

/** A browser of its own: a pupil with no guide record (the first run is
    switched off, as for every pupil with progress from before the guide). */
async function pupil(vp) {
  const ctx = await browser.createBrowserContext();
  const page = await ctx.newPage();
  page.on("pageerror", (e) => problems.push(`[${vp.name}] pageerror: ${e.message}`));
  page.on("console", (m) => {
    if (m.type() === "error" && !/favicon|fonts\.g|Failed to load resource/.test(m.text()))
      problems.push(`[${vp.name}] console.error: ${m.text()}`);
  });
  const { name: _name, ...viewport } = vp;
  await page.setViewport(viewport);
  await page.evaluateOnNewDocument((seed) => {
    window.FALLASKOLI_NO_GUIDE = true;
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
  await page.waitForFunction(
    "window.FALLASKOLI && window.FALLASKOLI.sess && window.FALLASKOLI.leidarvisir && document.querySelector('#task .card')",
    { timeout: 20000 });
  for (let i = 0; i < 80 && (await page.$(".scrim")); i++) {
    await page.evaluate(() => { const b = document.getElementById("badgeok"); if (b) b.click(); });
    await sleep(30);
  }
  return { ctx, page };
}

/** The pupil's state and what the browser has saved, as text. */
const stateNow = (page) => page.evaluate(() => JSON.stringify({ S: window.FALLASKOLI.S,
  saved: Object.keys(localStorage).sort().map((k) => [k, localStorage.getItem(k)]) }));
const visibleView = (page) => page.evaluate(() => [...document.querySelectorAll("section.view")].filter((v) => !v.hidden).map((v) => v.id).join(","));
const dialog = (page) => page.evaluate(() => {
  const d = document.querySelector("#guide [role=dialog]");
  if (!d) return null;
  return { title: d.querySelector("h2").textContent, text: d.querySelector(".gtext").textContent,
    kind: d.getAttribute("data-kind") || (d.classList.contains("gtip") ? "tip" : ""), target: d.getAttribute("data-target"),
    preview: !!d.querySelector(".gpreview .blackboard .card"), example: !!d.querySelector(".gpreview .example, .gpreview [class*=example]"),
    question: (d.querySelector(".gpreview .card") || { textContent: "" }).textContent.trim().length,
    ids: d.querySelectorAll(".gpreview [id]").length,
    live: [...d.querySelectorAll(".gpreview button, .gpreview input, .gpreview select, .gpreview textarea")].filter((x) => !x.disabled).length,
    next: (d.querySelector(".gnext") || {}).textContent || "", alt: (d.querySelector(".galt") || {}).textContent || "",
    ring: !!document.querySelector("#guide .gring") };
});
const waitDialog = (page) => page.waitForSelector("#guide [role=dialog]", { timeout: 5000 });
const waitNoDialog = (page) => page.waitForFunction("!document.getElementById('guide')", { timeout: 5000 });
/** What the page lists, read off the screen. */
const listed = (page) => page.evaluate(() => ({
  features: [...document.querySelectorAll("#lookup [data-lv]")].map((x) => x.dataset.lv),
  types: [...document.querySelectorAll("#lookup li[data-type]")].map((x) => x.dataset.type),
  names: Object.fromEntries([...document.querySelectorAll("#lookup [data-lv], #lookup li[data-type]")]
    .map((x) => [x.dataset.lv || x.dataset.type, x.querySelector(".lv-name span").textContent])),
  model: (() => { const m = window.FALLASKOLI.leidarvisir.model();
    return { guide: m.guide, features: m.features.flatMap((g) => g.features.map((f) => f.id)), types: m.skills.flatMap((s) => s.types.map((t) => t.id)),
      skills: m.skills.map((s) => s.skill), map: m.map ? m.map.label : null }; })(),
  sections: [...document.querySelectorAll("#lookup section.lv-sec")].map((s) => s.id),
  states: [...document.querySelectorAll("#lookup .lv-state")].length,
  sideways: document.documentElement.scrollWidth - document.documentElement.clientWidth,
}));
const lum = (c) => {
  const [r, g, b] = c.match(/[\d.]+/g).slice(0, 3).map((v) => { const x = v / 255; return x <= 0.03928 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4; });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
const contrast = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); };
/** Colour and the first solid background behind, for the first visible element of each selector. */
const pairs = (page, sels) => page.evaluate((list) => {
  const out = {};
  for (const sel of list) {
    const el = [...document.querySelectorAll(sel)].find((x) => x.getBoundingClientRect().width > 0);
    if (!el) { out[sel] = null; continue; }
    let bg = null;
    for (let x = el; x && !bg; x = x.parentElement) {
      const c = getComputedStyle(x).backgroundColor;
      if (c && !/rgba\(.*,\s*0\)$/.test(c) && c !== "transparent") bg = c;
    }
    out[sel] = [getComputedStyle(el).color, bg || "rgb(231, 236, 240)"];
  }
  return out;
}, sels);
const sameSet = (a, b) => a.length === b.length && [...a].sort().join() === [...b].sort().join();

for (const vp of [PHONE, DESK]) {
  const tag = `[${vp.name}]`;

  /* ============ 1. a pupil with no guide record ============ */
  {
    const { ctx, page } = await pupil(vp);
    const head = await page.evaluate(() => {
      const b = document.getElementById("lookup-open"), r = b.getBoundingClientRect();
      return { text: b.textContent.trim(), w: r.width, h: r.height, pressed: b.getAttribute("aria-pressed"), guide: b.dataset.guide,
        record: window.FALLASKOLI.S.guide, tabs: document.querySelectorAll("nav.tabs button").length,
        sideways: document.documentElement.scrollWidth - document.documentElement.clientWidth };
    });
    ok(head.record == null, `${tag} the plain pupil should have no guide record`);
    ok(head.w > 0 && head.h >= 24 && head.text.endsWith(L.open) && head.pressed === "false" && head.guide === "header.lookup",
      `${tag} the header's button: ${JSON.stringify(head)}`);
    ok(head.tabs === 6 && head.sideways <= 0, `${tag} the header: six tabs and nothing sideways: ${JSON.stringify(head)}`);
    await shot(page, vp, "0-home-with-button");
    const before = await stateNow(page);

    await page.click("#lookup-open");
    const opened = await page.evaluate(() => ({ focus: document.activeElement && document.activeElement.id,
      pressed: document.getElementById("lookup-open").getAttribute("aria-pressed"),
      selected: document.querySelectorAll("nav.tabs button[aria-selected=true]").length, y: scrollY }));
    ok((await visibleView(page)) === "view-lookup" && opened.focus === "lv-title" && opened.pressed === "true" && opened.selected === 0,
      `${tag} no record: the header's button opens the page, its heading has the focus: ${JSON.stringify(opened)}`);
    await shot(page, vp, "1-top-no-guide");

    const a = await listed(page);
    ok(a.model.guide === "none", `${tag} no record: the model says "${a.model.guide}"`);
    ok(sameSet(a.features, FEATURES.map((f) => f.id)) && new Set(a.features).size === a.features.length,
      `${tag} no record: the features on the page are not the declared ones, once each: ${a.features.length} of ${FEATURES.length}`);
    ok(sameSet(a.types, a.model.types) && new Set(a.types).size === a.types.length && a.types.length > 40,
      `${tag} no record: the types on the page are not the model's, once each: ${a.types.length} of ${a.model.types.length}`);
    ok(a.types.every((id) => CATALOGUE.some((t) => t.id === id)), `${tag} a type on the page is not in the catalogue`);
    ok(FEATURES.every((f) => a.names[f.id] === TEXTS.features[f.id].nm), `${tag} a feature's name is not TEXTS.features'`);
    ok(a.types.every((id) => a.names[id] === CATALOGUE.find((t) => t.id === id).nm), `${tag} a type's name is not the catalogue's`);
    ok(a.sections.join() === "lv-app,lv-types" && a.states === 0,
      `${tag} no record: sections ${a.sections.join()} (no map), ${a.states} state labels (none)`);
    ok(a.sideways <= 0, `${tag} no record: the page scrolls sideways by ${a.sideways}px`);

    /* Real headings, real lists, named controls. */
    const sem = await page.evaluate(() => {
      const q = (s) => [...document.querySelectorAll("#lookup " + s)];
      const named = (x) => !!((x.getAttribute("aria-label") || x.textContent || "").trim() || (x.labels && x.labels.length));
      const ctl = q(":is(button, input, a, [tabindex='0'])");
      return { h2: q("h2").map((x) => x.textContent), h3: q("h3").map((x) => x.textContent), h4: q("h4").length, h5: q("h5").length,
        lists: q("ul.lv-list").length, stray: q(".lv-list > :not(li)").length,
        notReal: ctl.filter((x) => !/^(BUTTON|INPUT)$/.test(x.tagName)).length, unnamed: ctl.filter((x) => !named(x)).length,
        label: !!document.querySelector("label[for=lv-q]"), status: document.getElementById("lv-found").getAttribute("role"),
        nav: document.getElementById("lv-jump").getAttribute("aria-label"),
        jump: q("#lv-jump button").filter((x) => !x.hidden).map((x) => x.textContent),
        folds: q(".lv-fold").map((x) => [x.getAttribute("aria-expanded"), document.getElementById(x.getAttribute("aria-controls")).hidden]),
        acts: q("[data-show]").length, ex: q("[data-example]").length };
    });
    ok(sem.h2.join() === L.title && sem.h3.join() === [L.sections.app, L.sections.types].join() && sem.h4 >= FEATURES.length && sem.h5 === a.types.length,
      `${tag} headings: ${JSON.stringify([sem.h2, sem.h3, sem.h4, sem.h5])}`);
    ok(sem.lists > 5 && sem.stray === 0 && sem.notReal === 0 && sem.unnamed === 0 && sem.label && sem.status === "status" && sem.nav === L.jump,
      `${tag} lists and controls: ${JSON.stringify(sem)}`);
    ok(sem.jump.join() === [L.sections.app, L.sections.types].join(), `${tag} no record: the jump row offers ${sem.jump.join()}`);
    ok(sem.folds.length === a.model.skills.length && sem.folds.every(([e, hid]) => e === "false" && hid === true),
      `${tag} the flokkar should be folded at first`);
    ok(sem.acts === FEATURES.length && sem.ex === a.types.length, `${tag} no record: ${sem.acts} "Sýna mér" and ${sem.ex} "Sýna dæmi"`);

    /* A flokkur unfolds and folds; "Opna alla flokka" does them all. */
    await page.click('[data-skill="lysingarord"] .lv-fold');
    const un = await page.evaluate(() => { const s = document.querySelector('[data-skill="lysingarord"]');
      s.scrollIntoView({ block: "start" });
      return { e: s.querySelector(".lv-fold").getAttribute("aria-expanded"), shown: !s.querySelector("ul").hidden,
        h: s.querySelector("ul").getBoundingClientRect().height, items: s.querySelectorAll("li").length }; });
    ok(un.e === "true" && un.shown && un.h > 50 && un.items >= 3, `${tag} a flokkur unfolds: ${JSON.stringify(un)}`);
    await shot(page, vp, "2-flokkur-open-no-guide");
    await page.click("#lv-all");
    const allOpen = await page.evaluate(() => ({ n: [...document.querySelectorAll("#lookup .lv-fold")].filter((x) => x.getAttribute("aria-expanded") === "true").length,
      t: document.getElementById("lv-all").textContent, focus: document.activeElement.id }));
    ok(allOpen.n === sem.folds.length && allOpen.t === L.closeAll && allOpen.focus === "lv-all", `${tag} "Opna alla flokka": ${JSON.stringify(allOpen)}`);
    await page.click("#lv-all");
    const allShut = await page.evaluate(() => [...document.querySelectorAll("#lookup .lv-fold")].filter((x) => x.getAttribute("aria-expanded") === "true").length);
    ok(allShut === 0, `${tag} "Loka öllum flokkum" left ${allShut} open`);

    /* The keyboard: Tab from the search box walks the page's controls; Enter unfolds. */
    await page.focus("#lv-q");
    const walked = [];
    for (let i = 0; i < 6; i++) {
      await page.keyboard.press("Tab");
      walked.push(await page.evaluate(() => { const x = document.activeElement; return x.dataset.section || x.dataset.show || x.id || x.tagName; }));
    }
    ok(walked[0] === "app" && walked[1] === "types" && walked.slice(2).every((w) => FEATURES.some((f) => f.id === w)),
      `${tag} keyboard: Tab from the search box goes ${walked.join(" → ")}`);
    await page.evaluate(() => document.querySelector('[data-skill="nafnord"] .lv-fold').focus());
    await page.keyboard.press("Enter");
    await page.keyboard.press("Tab");
    const kb = await page.evaluate(() => ({ e: document.querySelector('[data-skill="nafnord"] .lv-fold').getAttribute("aria-expanded"),
      at: document.activeElement.dataset.example || "", ring: getComputedStyle(document.activeElement).outlineStyle }));
    ok(kb.e === "true" && kb.at && kb.ring !== "none", `${tag} keyboard: Enter unfolds a flokkur and Tab reaches its first "Sýna dæmi" with a focus ring: ${JSON.stringify(kb)}`);

    /* "Sýna dæmi": a real question, and nothing changed. */
    const exId = kb.at;
    await page.keyboard.press("Enter");
    await waitDialog(page);
    const d1 = await dialog(page);
    const nm = CATALOGUE.find((t) => t.id === exId);
    ok(d1.kind === "card" && d1.title === nm.nm && d1.text.includes(nm.ds) && d1.preview && d1.question > 10 && d1.ids === 0 && d1.live === 0,
      `${tag} "Sýna dæmi" (${exId}): ${JSON.stringify(d1)}`);
    ok(d1.next === L.back && d1.alt === L.another, `${tag} the example's buttons: ${d1.next} / ${d1.alt}`);
    await shot(page, vp, "3-example");
    await page.click("#guide .galt");
    await sleep(150);
    const d2 = await dialog(page);
    ok(d2 && d2.preview && d2.title === nm.nm, `${tag} "Annað dæmi" shows another card: ${JSON.stringify(d2)}`);
    await page.click("#guide .gnext");
    await waitNoDialog(page);
    const afterEx = await page.evaluate(() => ({ view: !document.getElementById("view-lookup").hidden, focus: document.activeElement.dataset.example || "" }));
    ok(afterEx.view && afterEx.focus === exId, `${tag} after the example the page is still there and the focus is back on its button: ${JSON.stringify(afterEx)}`);
    ok((await stateNow(page)) === before, `${tag} no record: "Sýna dæmi" changed the pupil's state or what is saved`);

    /* The search. */
    await page.click("#lv-q");
    await page.keyboard.type("einvígi");
    const s1 = await page.evaluate(() => ({ features: [...document.querySelectorAll("#lookup [data-lv]")].map((x) => x.dataset.lv),
      found: document.getElementById("lv-found").textContent, types: document.querySelectorAll("#lookup li[data-type]").length,
      clear: !document.querySelector(".lv-clear").hidden, path: !!document.getElementById("lv-path") }));
    ok(s1.features.includes("einvigi") && s1.features.includes("lidaeinvigi") && !s1.features.includes("xp") && s1.features.length < 8,
      `${tag} search "einvígi": ${s1.features.join(",")}`);
    ok(/^\d+ niðurstöður$|^\d*1 niðurstaða$/.test(s1.found) && s1.clear, `${tag} search: "${s1.found}", clear ${s1.clear}`);
    await shot(page, vp, "4-search");
    await page.evaluate(() => { const i = document.getElementById("lv-q"); i.value = "lysingarord"; i.dispatchEvent(new Event("input", { bubbles: true })); });
    const s2 = await page.evaluate(() => ({ skills: [...document.querySelectorAll("#lookup .lv-skill")].map((x) => x.dataset.skill),
      open: [...document.querySelectorAll("#lookup .lv-fold")].every((x) => x.getAttribute("aria-expanded") === "true"),
      shown: [...document.querySelectorAll("#lookup li[data-type]")].every((x) => x.getBoundingClientRect().height > 0),
      n: document.querySelectorAll("#lookup li[data-type]").length }));
    ok(s2.skills.includes("lysingarord") && s2.open && s2.shown && s2.n >= 3, `${tag} search "lysingarord" (folded letters) shows the flokkur unfolded: ${JSON.stringify(s2)}`);
    await page.evaluate(() => { const i = document.getElementById("lv-q"); i.value = "zzzzqq"; i.dispatchEvent(new Event("input", { bubbles: true })); });
    const s3 = await page.evaluate(() => ({ found: document.getElementById("lv-found").textContent, n: document.querySelectorAll("#lookup [data-lv], #lookup li[data-type]").length }));
    ok(s3.found === L.none && s3.n === 0, `${tag} search with no match: ${JSON.stringify(s3)}`);
    await page.click(".lv-clear");
    const s4 = await page.evaluate(() => ({ q: document.getElementById("lv-q").value, n: document.querySelectorAll("#lookup [data-lv]").length,
      found: document.getElementById("lv-found").textContent, focus: document.activeElement.id }));
    ok(s4.q === "" && s4.n === FEATURES.length && s4.found === "" && s4.focus === "lv-q", `${tag} "Hreinsa leit": ${JSON.stringify(s4)}`);

    /* Contrast, and the size of what a finger presses. */
    await page.evaluate(() => { document.querySelector('[data-skill="nafnord"] .lv-fold').scrollIntoView(); });
    const pr = await pairs(page, [".lv-lead", ".lv-search label", ".lv-sub", ".lv-name", ".lv-text", ".lv-where", ".lv-fold-n", ".lv-fold-c",
      ".lv-act", ".lv-jumpb", "#lookup-open", ".lv-h", ".lv-title"]);
    for (const [sel, p] of Object.entries(pr)) {
      if (!p) { ok(false, `${tag} contrast: nothing matches ${sel}`); continue; }
      const c = contrast(p[0], p[1]);
      ok(c >= 4.5, `${tag} contrast ${sel}: ${c.toFixed(2)}:1 (${p[0]} on ${p[1]}) — WCAG AA wants 4.5:1`);
    }
    const ph = await page.evaluate(() => { const i = document.getElementById("lv-q"); return [getComputedStyle(i, "::placeholder").color, getComputedStyle(i).backgroundColor]; });
    ok(contrast(ph[0], ph[1]) >= 4.5, `${tag} contrast of the search box's hint: ${contrast(ph[0], ph[1]).toFixed(2)}:1`);
    const small = await page.evaluate(() => [...document.querySelectorAll("#lookup button, #lookup input, #lookup-open")]
      .filter((x) => x.getBoundingClientRect().width > 0).map((x) => Math.round(x.getBoundingClientRect().height)).sort((p, q) => p - q)[0]);
    ok(small >= (vp.hasTouch ? 28 : 24), `${tag} the lowest control is ${small}px high`);

    /* "Sýna mér": leaves the page, goes there, plays; nothing changed. */
    await page.evaluate(() => document.querySelector('[data-show="lotuval"]').click());
    await waitDialog(page);
    await sleep(350);
    const sm = await dialog(page);
    /* What plays is the feature's own explanation (ui/guide-shows.js, #283):
       its first beat, on the real element, with words of its own. */
    ok((await visibleView(page)) === "view-practice" && sm.kind === "tip" && sm.ring && !!sm.title && !!sm.text,
    `${tag} "Sýna mér" (lotuval): view ${await visibleView(page)}, ${JSON.stringify(sm)}`);
    await shot(page, vp, "5-syna-mer");
    await page.keyboard.press("Escape");
    await waitNoDialog(page);
    /* A feature in a pane: the tab and the pane are opened. */
    await page.evaluate(() => { window.__r = window.FALLASKOLI.leidarvisir.replay("ordin_min"); });
    await waitDialog(page);
    const pane = await page.evaluate(() => ({ view: !document.getElementById("view-progress").hidden, pane: !document.getElementById("pane-words").hidden }));
    ok(pane.view && pane.pane, `${tag} "Sýna mér" (ordin_min) opens Merki og framvinda › Orðasafn: ${JSON.stringify(pane)}`);
    await page.keyboard.press("Escape");
    await waitNoDialog(page);
    ok((await page.evaluate(() => window.__r)) === true, `${tag} replay resolves true when it played`);
    ok((await stateNow(page)) === before, `${tag} no record: "Sýna mér" changed the pupil's state or what is saved`);

    /* The other way in: the top of Stillingar. And close() goes back. */
    await page.evaluate(() => window.FALLASKOLI.openView("settings"));
    const ent = await page.evaluate(() => { const e = document.getElementById("lookup-entry"), s = document.getElementById("view-settings");
      return { first: s.firstElementChild === e, h: e.querySelector("h2").textContent, btn: e.querySelector("button").textContent, top: e.getBoundingClientRect().height > 30 }; });
    ok(ent.first && ent.h === L.settingsTitle && ent.btn === L.settingsGo && ent.top, `${tag} the entry at the top of Stillingar: ${JSON.stringify(ent)}`);
    await page.evaluate(() => scrollTo(0, 0));
    await shot(page, vp, "6-stillingar-entry");
    await page.click("#lookup-entry-go");
    ok((await visibleView(page)) === "view-lookup", `${tag} the entry in Stillingar opens the page`);
    await page.evaluate(() => window.FALLASKOLI.leidarvisir.close());
    ok((await visibleView(page)) === "view-settings", `${tag} close() goes back to where the pupil came from: ${await visibleView(page)}`);
    /* Every tab still opens, and the button says the page is closed. */
    const tabsOk = await page.evaluate(() => { const out = [];
      for (const b of document.querySelectorAll("nav.tabs button")) { b.click(); out.push(!document.getElementById("view-" + b.dataset.view).hidden && document.getElementById("view-lookup").hidden); }
      return out.every(Boolean) && document.getElementById("lookup-open").getAttribute("aria-pressed") === "false"; });
    ok(tabsOk, `${tag} a tab opened after Leiðarvísir does not put the page away`);
    await ctx.close();
  }

  /* ============ 2. a pupil in the middle of Námsleiðin ============ */
  {
    const { ctx, page } = await pupil(vp);
    const entered = await page.evaluate(() => window.FALLASKOLI.guidePreview.enter(8, 7));
    ok(entered.ok, `${tag} the preview could not put a pupil at sitting 7: ${JSON.stringify(entered)}`);
    const before = await stateNow(page);
    await page.evaluate(() => window.FALLASKOLI.leidarvisir.open());
    const a = await listed(page);
    ok(a.model.guide === "on" && a.model.map === `Kynningaráfangi 8 af ${M8}`, `${tag} mid-guide: the model says ${a.model.guide}, ${a.model.map}`);
    ok(sameSet(a.features, FEATURES.map((f) => f.id)) && sameSet(a.types, a.model.types) && a.types.length > 40,
      `${tag} mid-guide: every feature and type is listed: ${a.features.length}, ${a.types.length}`);
    ok(a.sections.join() === "lv-app,lv-types,lv-path" && a.sideways <= 0, `${tag} mid-guide: sections ${a.sections.join()}, sideways ${a.sideways}`);
    await shot(page, vp, "7-top-mid-guide");
    const st = await page.evaluate(() => {
      const m = window.FALLASKOLI.leidarvisir.model();
      const groups = m.features.map((g) => ({ moment: g.moment, state: g.state, text: g.stateText, ids: g.features.map((f) => f.id) }));
      const dom = (id) => { const el = document.querySelector(`#lookup [data-lv="${id}"]`); return { btn: !!el.querySelector("[data-show]"),
        state: (el.closest(".lv-group").querySelector(".lv-state") || {}).textContent || "" }; };
      const types = m.skills.flatMap((s) => s.types);
      const tdom = (id) => { const el = document.querySelector(`#lookup li[data-type="${id}"]`); return { btn: !!el.querySelector("[data-example]"), state: (el.querySelector(".lv-state") || {}).textContent || "" }; };
      return { groups: groups.map((g) => ({ ...g, dom: dom(g.ids[0]) })), types: types.map((t) => ({ id: t.id, state: t.state, text: t.stateText, met: t.met, dom: tdom(t.id) })),
        counts: [...document.querySelectorAll("#lookup .lv-fold-c")].map((x) => x.textContent) };
    });
    ok(st.groups.every((g) => g.dom.state === g.text && g.dom.btn === (g.state === "explained")),
      `${tag} mid-guide: a feature's state on the page is not the model's, or "Sýna mér" is offered for one that is not open`);
    ok(st.groups.some((g) => g.state === "explained") && st.groups.some((g) => g.state === "sitting" && /^Opnast í kynningaráfanga \d+/.test(g.text)) &&
      st.groups.some((g) => g.state === "event"), `${tag} mid-guide: the three states of a feature are not all there`);
    ok(st.types.every((t) => t.dom.state === t.text && t.dom.btn), `${tag} mid-guide: a type's state on the page is not the model's, or it has no "Sýna dæmi"`);
    ok(st.types.some((t) => t.state === "met") && st.types.some((t) => t.state === "sitting" && /^Kemur í kynningaráfanga \d+$/.test(t.text)) &&
      st.types.some((t) => t.state === "today") && st.types.some((t) => t.state === "door"), `${tag} mid-guide: the states of a type are not all there`);
    ok(st.counts.every((c) => /(komnar|komin)$/.test(c)), `${tag} mid-guide: a flokkur's line does not say how many have come: ${st.counts[0]}`);
    const chip = await pairs(page, [".lv-state.is-open", ".lv-state.is-later"]);
    for (const [sel, p] of Object.entries(chip)) ok(p && contrast(p[0], p[1]) >= 4.5, `${tag} contrast ${sel}: ${p ? contrast(p[0], p[1]).toFixed(2) : "none"}:1`);

    /* Reading ahead: the example of a type the pupil has NOT met. */
    const unmet = st.types.find((t) => t.state === "sitting");
    await page.evaluate((id) => { const b = document.querySelector(`[data-example="${id}"]`); b.closest(".lv-skill").querySelector(".lv-fold").click();
      b.scrollIntoView({ block: "center" }); }, unmet.id);
    await shot(page, vp, "8-flokkur-open-mid-guide");
    await page.evaluate((id) => document.querySelector(`[data-example="${id}"]`).click(), unmet.id);
    await waitDialog(page);
    const du = await dialog(page);
    ok(du.kind === "card" && du.preview && du.question > 10 && du.title === CATALOGUE.find((t) => t.id === unmet.id).nm,
      `${tag} mid-guide: the example of an unmet type (${unmet.id}): ${JSON.stringify(du)}`);
    await shot(page, vp, "9-example-unmet-type");
    await page.keyboard.press("Escape");
    await waitNoDialog(page);
    const still = await page.evaluate((id) => ({ met: !!window.FALLASKOLI.S.guide.done["type:" + id],
      state: window.FALLASKOLI.leidarvisir.model().skills.flatMap((s) => s.types).find((t) => t.id === id).state }), unmet.id);
    ok(!still.met && still.state === "sitting", `${tag} mid-guide: looking at an example made the type met: ${JSON.stringify(still)}`);
    ok((await stateNow(page)) === before, `${tag} mid-guide: "Sýna dæmi" of an unmet type changed the pupil's state (the record, or the examples seen)`);

    /* "Sýna mér" of an open feature plays and the record is as it was; one
       that is not open is not played. */
    const openF = st.groups.find((g) => g.state === "explained" && g.ids[0] !== "namsleidin").ids[0];
    const shut = st.groups.find((g) => g.state === "sitting").ids[0];
    await page.evaluate((id) => document.querySelector(`[data-show="${id}"]`).click(), openF);
    await waitDialog(page);
    const dm = await dialog(page);
    ok(!!dm.title && !!dm.text && (await visibleView(page)) !== "view-lookup", `${tag} mid-guide: "Sýna mér" (${openF}): ${JSON.stringify(dm)}, view ${await visibleView(page)}`);
    await page.keyboard.press("Escape");
    await waitNoDialog(page);
    const no = await page.evaluate(async (id) => ({ r: await window.FALLASKOLI.leidarvisir.replay(id), dialog: !!document.getElementById("guide") }), shut);
    ok(no.r === false && !no.dialog, `${tag} mid-guide: a feature that is not open (${shut}) was played: ${JSON.stringify(no)}`);
    /* Going to the feature's place is an ordinary visit (the Færnikort notes
       which þyngd each lane shows); the record of the guide and everything
       else stay as they were. */
    const sameBut = (x) => { const o = JSON.parse(x); delete o.S.mapBand; return JSON.stringify(o); };
    ok(sameBut(await stateNow(page)) === sameBut(before), `${tag} mid-guide: "Sýna mér" changed the record`);

    /* The map section, and open({ section }). */
    await page.evaluate(() => window.FALLASKOLI.leidarvisir.open({ section: "path" }));
    const mp = await page.evaluate(() => { const s = document.getElementById("lv-path"), hd = document.getElementById("lv-h-path");
      return { focus: document.activeElement === hd, top: Math.round(hd.getBoundingClientRect().top), line: s.querySelector(".gmap-line b").textContent,
        next: s.querySelectorAll(".gstop.is-next").length, current: s.querySelectorAll('[aria-current="step"]').length, stops: s.querySelectorAll(".gstop").length,
        done: s.querySelectorAll(".gstop.is-done").length, lists: s.querySelectorAll("ol").length, img: s.querySelectorAll("[role=img]").length,
        h: [...s.querySelectorAll("h4")].length, sideways: document.documentElement.scrollWidth - document.documentElement.clientWidth }; });
    ok(mp.focus && mp.top >= 0 && mp.top < 200, `${tag} open({ section: "path" }) puts the map's heading at the top with the focus: ${JSON.stringify(mp)}`);
    ok(mp.line === `Kynningaráfangi 8 af ${M8}` && mp.next === 1 && mp.current === 1 && mp.stops === M8 && mp.done === 7 && mp.lists > 3 && mp.img === 0 && mp.h > 3 && mp.sideways <= 0,
      `${tag} the map section: ${JSON.stringify(mp)}`);
    await shot(page, vp, "10-map-mid-guide");
    /* The jump row has all three, and goes there. */
    await page.evaluate(() => document.querySelector('#lv-jump [data-section="types"]').click());
    const jumped = await page.evaluate(() => ({ focus: document.activeElement.id, n: [...document.querySelectorAll("#lv-jump button")].filter((x) => !x.hidden).length }));
    ok(jumped.focus === "lv-h-types" && jumped.n === 3, `${tag} the jump row: ${JSON.stringify(jumped)}`);

    /* ============ 3. finished, and everything opened ============ */
    await page.evaluate((m) => window.FALLASKOLI.guidePreview.enter(8, m), M8);
    await page.evaluate(() => window.FALLASKOLI.leidarvisir.open({ section: "path" }));
    const fin = await page.evaluate(() => { const m = window.FALLASKOLI.leidarvisir.model(), s = document.getElementById("lv-path");
      return { guide: m.guide, line: s.querySelector(".gmap-line b").textContent, next: s.querySelectorAll(".gstop.is-next").length,
        features: document.querySelectorAll("#lookup [data-lv]").length, types: document.querySelectorAll("#lookup li[data-type]").length, mt: m.counts.types,
        shows: document.querySelectorAll("#lookup [data-show]").length }; });
    ok(fin.guide === "finished" && fin.line === TEXTS.map.finished && fin.next === 0 && fin.features === FEATURES.length && fin.types === fin.mt,
      `${tag} finished: ${JSON.stringify(fin)}`);
    ok(fin.shows === FEATURES.filter((f) => !f.eventOnly).length, `${tag} finished: "Sýna mér" on every feature but those that wait for their event: ${fin.shows}`);
    await shot(page, vp, "11-map-finished");

    const op = await page.evaluate(() => { const A = window.FALLASKOLI; A.S.guide.open = "2020-01-01"; A.reloadPolicy(); A.leidarvisir.open();
      const m = A.leidarvisir.model(), s = document.getElementById("lv-path");
      return { guide: m.guide, note: s ? s.querySelector(".lv-note").textContent : "", map: !!document.querySelector("#lookup .gmap"),
        states: document.querySelectorAll("#lookup .lv-state").length, shows: document.querySelectorAll("#lookup [data-show]").length }; });
    ok(op.guide === "opened" && op.note === L.opened && !op.map && op.states === 0 && op.shows === FEATURES.length, `${tag} everything opened: ${JSON.stringify(op)}`);
    await shot(page, vp, "12-opened-everything");
    await ctx.close();
  }
}

await browser.close();

console.log(`\nleidarvisir test: ${checks} checks, ${problems.length} problem${problems.length === 1 ? "" : "s"}`);
for (const p of problems) console.log("  ✗ " + p);
process.exit(problems.length ? 1 : 0);
