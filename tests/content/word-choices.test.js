/* Which explanation a word is shown with.
 *
 * ÍNO's first sense of the first entry is not always the one a pupil meets:
 * *villa* was "stórt og glæsilegt einbýlishús", *kisa* someone who feels the
 * cold. content/ordabok/merkingar.tsv is where a person chooses another, leaves
 * it out or writes one. tools/ino.mjs puts the choices into data/ino.json,
 * pipeline/definitions.py holds the two against each other. The first half
 * runs the converter on a small dictionary, the second reads what is shipped. */

import { test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

import { parseTsv } from "../../tools/review.mjs";
import { DATA } from "../../data/data_bundle.js";

const ROOT = fileURLToPath(new URL("../..", import.meta.url));
const COLUMNS = ["orð", "flokkur", "val", "færsla", "skýring", "dæmi", "ástæða"];

/* ---------- the converter, on a dictionary of its own ---------- */

const text = (s) => `<text language="isl">${s}</text>`;
const def = (s) => `<SemanticDefinition>${text(s)}</SemanticDefinition>`;
const ex = (s) => `<SenseExample>${text(s)}</SenseExample>`;
const entry = (id, lemma, pos, senses, gender) => `<LexicalEntry id="isord_${id}">
  <feat att="partOfSpeech" val="${pos}"/><Lemma><feat att="writtenForm" val="${lemma}"/></Lemma>
  ${gender ? `<WordForm><feat att="writtenForm" val="${lemma}"/><feat att="grammaticalGender" val="${gender}"/></WordForm>` : ""}
  ${senses.map((s) => `<Sense>${s}</Sense>`).join("\n")}</LexicalEntry>`;

const XML = `<LexicalResource><Lexicon>${[
  entry(1, "villa", "noun", [def("stórt og glæsilegt einbýlishús")], "f"),
  entry(2, "villa", "noun", [
    def("mistök, skekkja") + ex("þetta er rangt") + ex("hann gerði þrjár villur á prófinu") + ex("villan var falin"),
    `<Definition language="isl">rökvilla</Definition>`], "f"),
  entry(3, "nögl", "noun", [def("hornmyndun á fingri")
    + `<SemanticIdiomaticity>${text("skera við nögl")}${def("skammta naumt")}${ex("maturinn var ekki skorinn við nögl")}</SemanticIdiomaticity>`], "f"),
  entry(4, "svara", "verb", [def("veita svar") + `<VerbPhrase>${text("svara + þgf")}${ex("ertu búinn að svara póstinum?")}</VerbPhrase>`]),
  entry(5, "bráðum", "adverb", [def("innan skamms tíma, brátt") + ex("hún kemur bráðum")]),
  entry(6, "brátt", "adverb", [`<Definition language="isl">bráðum</Definition>` + ex("hann birtist brátt")]),
  entry(7, "gætinn", "adjective", [def("aðgætinn, varfærinn") + ex("hún er gætin í orðum")]),
  entry(8, "varkár", "adjective", [`<Definition language="isl">gætinn</Definition>` + ex("vertu varkár")]),
  entry(9, "skera", "verb", [def("taka (e-ð) sundur með hnífi") + ex("ég sker brauð")]),
  entry(10, "skorinn", "adjective", [`<feat att="reference" val="isord_9"/>`]),
  entry(11, "báðir", "pronoun", [def("óákveðið fornafn") + def("allir af tveimur") + ex("þeir komu báðir")]),
  entry(12, "kisa", "noun", [def("sá sem er viðkvæmur fyrir kulda")], "f"),
].join("\n")}</Lexicon></LexicalResource>`;
const LEX = { orders: {}, w: [
  ["villa", "kvk", "villa;villu;villur;villan"], ["nögl", "kvk", "nögl;nöglina"], ["svara", "so", "svara;svaraði"],
  ["bráðum", "ao", "bráðum"], ["brátt", "ao", "brátt"], ["gætinn", "lo", "gætinn;gætin"], ["varkár", "lo", "varkár"],
  ["skera", "so", "skera;sker"], ["skorinn", "lo", "skorinn"], ["báðir", "fn", "báðir"], ["kisa", "kvk", "kisa"],
].map(([o, c, f], k) => ({ i: k + 1, o, c, f, r: 1 })) };

const dir = fs.mkdtempSync(path.join(os.tmpdir(), "ino-val-"));
fs.writeFileSync(path.join(dir, "d.xml"), XML);
fs.writeFileSync(path.join(dir, "lex.json"), JSON.stringify(LEX));

function convert(lines) {
  fs.writeFileSync(path.join(dir, "val.tsv"), [COLUMNS, ...lines].map((l) => l.join("\t")).join("\n") + "\n");
  const r = spawnSync("node", [path.join(ROOT, "tools", "ino.mjs"), path.join(dir, "d.xml"),
    "--ordasafn", path.join(dir, "lex.json"), "--merkingaval", path.join(dir, "val.tsv"),
    "--ut", path.join(dir, "ino.json"), "--skyrsla", path.join(dir, "report.json")], { encoding: "utf8" });
  if (r.status) return { status: r.status, err: r.stderr };
  const entries = JSON.parse(fs.readFileSync(path.join(dir, "ino.json"), "utf8")).entries;
  return { status: 0, of: (o) => Object.values(entries).find((e) => e.lemma === o) };
}

test("with no line, the first sense; and an example has the word in it", () => {
  const { of } = convert([]);
  assert.equal(of("villa").def, "stórt og glæsilegt einbýlishús");
  assert.equal(of("nögl").example, null, "the idiom's example says nothing about a nail");
  assert.equal(of("svara").example, "ertu búinn að svara póstinum?");
  assert.equal(of("brátt").example, "hann birtist brátt", "its own example, not the synonym's");
  assert.equal(of("báðir").def, "allir af tveimur", "the meaning, not the class label before it");
});

test("a synonym's explanation is not borrowed when it only leads back to the word", () => {
  const { of } = convert([]);
  assert.equal(of("varkár").def, "aðgætinn, varfærinn");
  assert.equal(of("brátt").def, "bráðum");
});

test("a reference is not followed to a word of another class", () => {
  assert.equal(convert([]).of("skorinn"), undefined);
});

test("velja: another entry, another sense, a one-word explanation, a numbered example or none", () => {
  const pick = (d, x) => convert([["villa", "kvk", "velja", "isord_2", d, x]]).of("villa");
  let v = pick("mistök, skekkja", "");
  assert.deepEqual([v.def, v.example, v.chosen], ["mistök, skekkja", "hann gerði þrjár villur á prófinu", "isord_2"]);
  assert.equal(pick("mistök, skekkja", "3").example, "villan var falin");
  assert.equal(pick("mistök, skekkja", "-").example, null);
  v = pick("rökvilla", "");
  assert.deepEqual([v.def, v.example], ["rökvilla", null]);
});

test("eigin and sleppa: ÍNO's explanation does not reach the program", () => {
  const { of } = convert([["kisa", "kvk", "eigin", "", "köttur", ""], ["nögl", "kvk", "sleppa"]]);
  for (const [o, chosen] of [["kisa", "eigin"], ["nögl", "sleppa"]]) {
    assert.equal(of(o).def, undefined, o);
    assert.equal(of(o).chosen, chosen);
  }
});

test("the conversion stops, and names the line, when a choice is no longer in ÍNO", () => {
  for (const [line, why] of [
    [["villa", "kvk", "velja", "isord_2", "mistök", ""], /no explanation "mistök"/],
    [["villa", "kvk", "velja", "isord_99", "mistök, skekkja", ""], /no entry isord_99/],
    [["villa", "kvk", "velja", "isord_2", "mistök, skekkja", "1"], /no example 1 with the word/],
    [["vilja", "so", "sleppa"], /not in the vocabulary/],
  ]) {
    const r = convert([line]);
    assert.equal(r.status, 1, line.join(" "));
    assert.match(r.err, why);
    assert.match(r.err, /val\.tsv:2/);
  }
});

/* ---------- what is shipped ---------- */

const lines = parseTsv(fs.readFileSync(path.join(ROOT, "content/ordabok/merkingar.tsv"), "utf8")).rows.map((r) => r.cells);
const word = (o, c) => DATA.lex.w.find((w) => w.o === o && w.c === c);

test("every line of merkingar.tsv is what the program shows", () => {
  assert.ok(lines.length > 200);
  for (const r of lines) {
    const w = word(r["orð"], r.flokkur), where = `${r["orð"]} (${r.flokkur})`;
    assert.ok(w, where);
    if (r.val === "sleppa") assert.deepEqual([w.d, w.ds], [undefined, undefined], where);
    else assert.deepEqual([w.d, w.ds], [r["skýring"], r.val === "eigin" ? "hand" : "ino"], where);
    if (r["dæmi"] === "-") assert.equal(w.x, "", where);
    if (r.val === "eigin") {
      assert.ok(r["skýring"].length <= 60, `${where}: ${r["skýring"].length} letters`);
      assert.equal(w.x, r["dæmi"], where);
    }
  }
});

test("the words it was made for", () => {
  assert.match(word("villa", "kvk").d, /mistök/);
  assert.match(word("kisa", "kvk").d, /köttur/);
  assert.match(word("bera", "so").d, /halda á/);
  assert.equal(word("öfuguggi", "kk").d, undefined);
});

test("every example shown has a form of its word in it", () => {
  const without = DATA.lex.w.filter((w) => w.x).filter((w) => {
    const forms = new Set([w.o, ...w.f.split(/[;|]/)].map((f) => f.toLowerCase()));
    return !(w.x.toLowerCase().match(/[\p{L}-]+/gu) || []).some((t) => forms.has(t));
  });
  assert.deepEqual(without.map((w) => `${w.o}: ${w.x}`), []);
});

const py = ["python3", "python"].find((p) => spawnSync(p, ["-c", "import sys; sys.exit(sys.version_info < (3, 8))"]).status === 0);
test("the build stops when data/ino.json was not written with the choices in the file", { skip: py ? false : "no Python 3" }, () => {
  const r = spawnSync(py, ["-c", `
import sys, json; sys.path.insert(0, "pipeline")
import definitions as D
words = json.load(open("data/lexicon.json", encoding="utf-8"))["w"]
ino = json.load(open("data/ino.json", encoding="utf-8"))["entries"]
out = [D.mismatches(words, ino)]
villa = next(e for e in ino.values() if e["lemma"] == "villa" and e["cls"] == "kvk")
villa["def"] = "einbýlishús"; out.append(D.mismatches(words, ino))
del D.CHOICES[("villa", "kvk")]; out.append(D.mismatches(words, ino))
print(json.dumps(out))`], { cwd: ROOT, encoding: "utf8", env: { ...process.env, PYTHONDONTWRITEBYTECODE: "1", PYTHONIOENCODING: "utf-8" } });
  assert.equal(r.status, 0, r.stderr);
  const [fine, changed, gone] = JSON.parse(r.stdout);
  assert.deepEqual(fine, []);
  assert.equal(changed.length, 1);
  assert.match(changed[0], /merkingar\.tsv:\d+: villa/);
  assert.equal(gone.length, 1);
});
