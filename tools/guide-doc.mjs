/* Writes the computed path of Námsleiðin into docs/GUIDE.md, between marker
 * comments: the sittings for years 8, 9 and 10 as tables, what remains as
 * Ný tegund í dag (one group a session after the guide), and the features
 * with their needs. Everything in the
 * tables comes from `computePath` (src/js/core/guide.js), so a change to a
 * question type, a feature or src/js/core/guide-tuning.js shows as a diff of
 * that document.
 *
 *     node tools/guide-doc.mjs          rewrite the tables in place
 *     node tools/guide-doc.mjs --check  exit 1 if they are out of date
 *
 * The prose around the tables is written by hand and is never touched.
 * tests/core/guide-doc.test.js runs the same check on every test run. */

import { readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { computePath, DECLARATIONS } from "../src/js/core/guide.js";
import { createPolicy, presetPolicy } from "../src/js/core/policy.js";
import { YEARS } from "../src/js/core/curriculum.js";
import { catalogueEntry } from "../src/js/core/catalogue.js";
import { skillName } from "../src/js/core/skills.js";
import { FEATURES, featureById } from "../src/js/core/features.js";
import { LIMITS, TEXTS } from "../src/js/core/guide-tuning.js";

const DOC = fileURLToPath(new URL("../docs/GUIDE.md", import.meta.url));

const cell = (s) => String(s).replace(/\|/g, "\\|");
const row = (cells) => `| ${cells.map(cell).join(" | ")} |`;
const table = (head, rows) => [row(head), row(head.map(() => "---")), ...rows.map(row)].join("\n");

const featureName = (id) => (TEXTS.features[id] || {}).nm || id;
const typeCell = (id) => `${(catalogueEntry(id) || {}).nm || id} (\`${id}\`)`;
const typesCell = (ids) => (ids.length ? ids.map(typeCell).join("; ") : "nothing new");

/** The policy a year's table is computed for: the year's preset, no ceiling,
    no server grading. */
export const yearPolicy = (year) => createPolicy(null, presetPolicy(year));

/** A moment, by the names of the features it explains. */
function momentCell(path, id) {
  if (!id) return "";
  const m = path.moments.find((x) => x.id === id);
  return m ? m.features.map(featureName).join(" and ") : id;
}

/** One year: its sittings, then what remains — one row for each session
    after the guide that brings a group (core/guide-record.js `standing`). */
export function yearSection(year) {
  const path = computePath(yearPolicy(year));
  const sittings = table(
    ["Kynningaráfangi", "Skill (flokkur)", "Before", "New question types", "New answer layout", "After"],
    path.sittings.map((s) => [
      `${s.n} of ${path.m}`,
      s.skill ? skillName(s.skill) + (s.opens ? " (opens)" : "") + (s.closes ? " (guided types done)" : "") : "",
      [...(s.n === 1 ? path.start.map((id) => momentCell(path, id)) : []), momentCell(path, s.before),
        s.read ? `Lesefni: ${skillName(s.read)}` : ""].filter(Boolean).join("; "),
      typesCell(s.types), s.layouts.map((x) => `\`${x}\``).join(", "), momentCell(path, s.after)]));
  const rest = path.rest.length
    ? table(["Session", "Skill (flokkur)", "New question types", "New answer layout"],
      path.rest.map((g, k) => [k + 1, skillName(g.skill), typesCell(g.types), g.layouts.map((x) => `\`${x}\``).join(", ")]))
    : "Nothing remains.";
  const lines = [
    `### ${year}. bekkur: ${path.m} sittings, then ${path.rest.length} sessions of Ný tegund í dag after the guide`,
    "", sittings,
  ];
  if (path.tail.length)
    lines.push("", "The types ran out first; explained at rest after the last sitting: " +
      path.tail.map((id) => momentCell(path, id)).join("; ") + ".");
  lines.push("", `#### ${year}. bekkur: Ný tegund í dag`, "", rest);
  if (path.waiting.length)
    lines.push("", "Behind a door, arriving when the pupil's þyngd reaches it: " +
      path.waiting.map((w) => `${typeCell(w.type)} at þyngd ${w.thyngd} in ${skillName(w.skill)}`).join("; ") + ".");
  if (path.never.length)
    lines.push("", "Never asked inside a session: " + path.never.map(typeCell).join("; ") + ".");
  if (path.unplaced.features.length || path.unplaced.types.length)
    lines.push("", "**Could not be placed:** " + [...path.unplaced.features.map(featureName), ...path.unplaced.types.map(typeCell)].join("; ") + ".");
  return lines.join("\n");
}

export const yearsSection = () => YEARS.map(yearSection).join("\n\n");

/** Every feature: what it needs, its beat, its event. */
export function featureTable() {
  const order = (f) => {
    const lead = f.with || f.id;
    const k = DECLARATIONS.featureOrder.indexOf(lead);
    const L = featureById(lead) || f;
    return (L.start ? 0 : L.eventOnly ? 2000 : 1000 + (k < 0 ? 999 : k)) + (f.with ? 0.5 : 0);
  };
  const place = (f) => {
    if (f.with) return `with ${featureName(f.with)}`;
    if (f.start) return "at the start";
    if (f.eventOnly) return "on its event only";
    return String(DECLARATIONS.featureOrder.indexOf(f.id) + 1);
  };
  return table(
    ["Feature", "id", "Place in the order", "Beat", "Needs", "Explained earlier on", "Spotlight target"],
    [...FEATURES].sort((a, b) => order(a) - order(b)).map((f) => [
      featureName(f.id), `\`${f.id}\``, place(f), f.beat,
      f.needs.length ? f.needs.map((n) => `\`${n}\``).join(", ") : "",
      f.event ? `\`${f.event}\`` : "", `\`${f.target}\``]));
}

/** The limits, as the tuning file has them. */
export function limitsTable() {
  return table(["Limit", "Value"], Object.entries(LIMITS).map(([k, v]) => [`\`${k}\``, v]));
}

export const MARKERS = {
  limits: { start: "<!-- guide:limits:start -->", end: "<!-- guide:limits:end -->", make: limitsTable },
  years: { start: "<!-- guide:years:start -->", end: "<!-- guide:years:end -->", make: yearsSection },
  features: { start: "<!-- guide:features:start -->", end: "<!-- guide:features:end -->", make: featureTable },
};

/** The document with every generated block brought up to date. */
export function fill(doc) {
  let out = doc;
  for (const m of Object.values(MARKERS)) {
    const a = out.indexOf(m.start), b = out.indexOf(m.end);
    if (a < 0 || b < a) throw new Error("marker missing in docs/GUIDE.md: " + m.start);
    out = out.slice(0, a + m.start.length) + "\n" + m.make() + "\n" + out.slice(b);
  }
  return out;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const doc = readFileSync(DOC, "utf8");
  const next = fill(doc);
  if (process.argv.includes("--check")) {
    if (next !== doc) { console.error("docs/GUIDE.md is out of date: run node tools/guide-doc.mjs"); process.exit(1); }
    console.log("docs/GUIDE.md is up to date");
  } else {
    writeFileSync(DOC, next);
    console.log("docs/GUIDE.md: tables rewritten");
  }
}
