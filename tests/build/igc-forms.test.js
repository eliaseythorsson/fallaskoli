/* The Icegrams counts (sources/igc_forms.tsv, issue #137) are made once by
   tools/igc-forms.py from the subtitle list and BÍN, and read by every build.
   Its header names what it was made from: if the subtitle list or the BÍN
   version moves without the file being made again, the forms of a lemma new
   to the list are missing and that lemma reads as rare in writing. The build
   only warns (pipeline/build_freq.py); here it fails. */
import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { createHash } from "node:crypto";
import { fileURLToPath } from "node:url";

const ROOT = path.dirname(path.dirname(path.dirname(fileURLToPath(import.meta.url))));
const read = (f) => fs.readFileSync(path.join(ROOT, f), "utf8");
const text = read("sources/igc_forms.tsv");
const head = text.split("\n").filter((l) => l.startsWith("#"));
const rows = text.split("\n").filter((l) => l && !l.startsWith("#"));

test("igc_forms.tsv was made from this subtitle list and this BÍN", () => {
  const raw = createHash("sha256").update(fs.readFileSync(path.join(ROOT, "sources/freq_raw.txt"))).digest("hex");
  assert.ok(head.includes(`# freq_raw.txt sha256 ${raw}`),
    "sources/freq_raw.txt changed: run tools/igc-forms.py again");
  const bin = /^islenska==(.+)$/m.exec(read("requirements/build.txt"))[1];
  assert.ok(head.includes(`# islenska ${bin}`),
    `requirements/build.txt has islenska ${bin}: run tools/igc-forms.py again`);
});

test("igc_forms.tsv is one form and a positive count a line, sorted, each form once", () => {
  assert.ok(rows.length > 100000, `only ${rows.length} forms`);
  let prev = "";
  for (const r of rows) {
    const [w, c, ...rest] = r.split("\t");
    assert.equal(rest.length, 0, r);
    assert.match(c, /^[1-9]\d*$/, r);
    assert.equal(w, w.toLowerCase(), `${w}: the counts are of lower-case forms`);
    assert.ok(prev < w, `${w} after ${prev}: not sorted, or twice`);
    prev = w;
  }
});
