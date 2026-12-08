/* #171 — GreynirCorrect's remarks are placed in UTF-16 code units.
 *
 * Python indexes a str by code point, JavaScript by UTF-16 unit: an emoji or
 * any other character outside the Basic Multilingual Plane is one of the
 * first and two of the second. The worker (server/greynir_worker.py) finds
 * its tokens with Python, the browser cuts the text with `slice`
 * (ui/writing.js markedHTML) and selects it with setSelectionRange, so every
 * such character before a remark used to move its mark one unit to the left.
 * The quote check (server/reader.mjs) then fell back to the first place the
 * quote occurs: the right word if it occurs once, the wrong one if not.
 *
 * Here the worker's own offsets are held, before the quote check could
 * repair them: first with a stand-in for GreynirCorrect (needs python3 only),
 * then, when reynir-correct is installed, with the real thing. The browser
 * round trip is in tools/server-test.mjs. */

import { test, before, after } from "node:test";
import assert from "node:assert/strict";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { greynirPlug, WRITING_PYTHON } from "../../server/reader-greynir.mjs";
import { createChecker } from "../../server/writing.mjs";
import { slow } from "../slow.js";

const HERE = path.dirname(path.dirname(fileURLToPath(import.meta.url))); // tests/
const SERVER = path.join(HERE, "..", "server");
let alive;
before(() => { alive = setInterval(() => {}, 1000); });
after(() => clearInterval(alive));

const has = (code) => {
  try { execFileSync(WRITING_PYTHON, ["-I", "-c", code], { stdio: "ignore", timeout: 60000 }); return true; }
  catch { return false; }
};
const HAVE_PY = has("import sys");
const HAVE_GC = HAVE_PY && has("import reynir_correct");

/* The worker's check() with a stand-in for check_with_stats: each case is
   a text, its tokens in order, and remarks as [first token, last token]. */
const STUB = `
import json, sys
sys.path.insert(0, sys.argv[1])
import greynir_worker as w

class O:
    def __init__(self, **k): self.__dict__.update(k)

sys.stdout.reconfigure(encoding="utf-8")  # as the plug runs it: PYTHONIOENCODING=utf-8
out = []
for case in json.load(sys.stdin):
    toks = [O(original=t, txt=t) for t in case["tokens"]]
    notes = [O(start=a, end=b, code="X", text="", detail=None, suggest=None) for a, b in case["marks"]]
    sent = O(tokens=toks, annotations=notes)
    out.append(w.check(lambda text: {"sentences": [sent]}, case["text"])["annotations"])
w.say(out)  # the worker's own line writer
`;

const CASES = [
  /* [text, tokens, remarks as [first token, last token], the words each must mark] */
  ["Mér langar að fara í sund.", ["Mér", "langar", "að", "fara", "í", "sund", "."], [[0, 0], [5, 5]], ["Mér", "sund"]],
  ["😀 Mér langar í sund.", ["😀", "Mér", "langar", "í", "sund", "."], [[1, 1], [4, 4]], ["Mér", "sund"]],
  ["Ég 🎉 vill fá 🐶🐱 svarið.", ["Ég", "🎉", "vill", "fá", "🐶🐱", "svarið", "."], [[0, 2], [5, 5]], ["Ég 🎉 vill", "svarið"]],
  ["Hún fór til 😀læknirs😀 í morgun.", ["Hún", "fór", "til", "😀", "læknirs", "😀", "í", "morgun", "."], [[4, 4], [7, 7]], ["læknirs", "morgun"]],
  ["Mér 𐐀 sá 𝔄lfa. Mér langar.", ["Mér", "𐐀", "sá", "𝔄lfa", ".", "Mér", "langar", "."], [[3, 3], [5, 5]], ["𝔄lfa", "Mér"]],
  /* A lone surrogate (JSON can carry one) is one unit in JavaScript too, and
     the worker can write it back, here inside a quote. */
  ["\ud83dMér langar.", ["\ud83d", "Mér", "langar", "."], [[1, 1]], ["Mér"]],
  ["Ég sá \ud83dhest\udc00 í gær.", ["Ég", "sá", "\ud83dhest\udc00", "í", "gær", "."], [[2, 2], [4, 4]], ["\ud83dhest\udc00", "gær"]],
];

test("worker: start and end are UTF-16 offsets, so text.slice(start, end) is the quote", { skip: !HAVE_PY && "python3 is not installed" }, () => {
  const input = JSON.stringify(CASES.map(([text, tokens, marks]) => ({ text, tokens, marks })));
  const out = JSON.parse(execFileSync(WRITING_PYTHON, ["-I", "-c", STUB, SERVER], { input, encoding: "utf8", timeout: 60000 }));
  CASES.forEach(([text, , , words], i) => {
    assert.equal(out[i].length, words.length, text);
    out[i].forEach((n, k) => {
      assert.equal(n.quote, words[k], `${text}: the quote`);
      assert.equal(text.slice(n.start, n.end), words[k], `${text}: [${n.start}, ${n.end})`);
    });
  });
  /* The second "Mér", not the first, which the quote check's indexOf finds. */
  const [, n] = out[4];
  assert.equal(n.start, CASES[4][0].lastIndexOf("Mér"));
});

/* ---------- the real thing ---------- */

const REAL = [
  /* [text, a word that must be marked where it is, at the n-th occurrence] */
  ["Mér langar að fara í sund.", "Mér", 0],
  ["😀 Mér langar að fara í sund.", "Mér", 0],
  ["Ég á hund 🐶. Mér finnst gaman. Mér langar að fara í sund.", "Mér", 1],
  ["Mamma 😀 leifði mér 🎉 að vaka. Ég vill 𝔄 fá svarið.", "leifði", 0],
  ["Mamma 😀 leifði mér 🎉 að vaka. Ég vill 𝔄 fá svarið.", "vill", 0],
  ["Hún fór til 😀læknirs😀 í morgun.", "læknirs", 0],
  ["Hann 𐐀 sá. Mér langar í sund.", "Mér", 0],
];
const nth = (text, word, n) => {
  let at = -1;
  for (let k = 0; k <= n; k++) at = text.indexOf(word, at + 1);
  return at;
};

test("GreynirCorrect: emoji and non-BMP letters move no remark", slow({ skip: !HAVE_GC && "reynir-correct is not installed", timeout: 300000 }), async () => {
  const plug = greynirPlug({ veto: false, startMs: 300000 });
  try {
    for (const [text, word, n] of REAL) {
      const { findings } = await plug.read(text);
      const placed = findings.filter((f) => f.start !== null);
      assert.ok(placed.length, text);
      /* The worker's own answer, before the quote check could repair it. */
      for (const f of placed) assert.equal(text.slice(f.start, f.end), f.quote, `${text}: ${f.code} [${f.start}, ${f.end})`);
      const at = nth(text, word, n);
      assert.ok(placed.some((f) => f.start === at && f.end === at + word.length), `${text}: «${word}» at ${at}`);
    }
  } finally { plug.stop(); }
  /* And through the whole server path (veto, quote check). */
  const ck = createChecker({ timeoutMs: 30000 });
  try {
    const text = REAL[2][0];
    const { annotations } = await ck.check(text);
    const at = nth(text, "Mér", 1);
    assert.ok(annotations.some((a) => a.start === at && a.end === at + 3), JSON.stringify(annotations));
  } finally { ck.stop(); }
});
