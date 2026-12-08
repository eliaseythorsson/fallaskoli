/* The paradigms the page carries written short (#188, core/paradigm.js) are
   the same paradigms: every word comes back exactly, and the lexicon built
   from the short bundle is the lexicon built from data/data_bundle.js. */

import test from "node:test";
import assert from "node:assert/strict";
import { DATA } from "../../data/data_bundle.js";
import { packForms, unpackForms, packWords } from "../../src/js/core/paradigm.js";
import { buildLexicon } from "../../src/js/core/lexicon.js";
import { dataPrint } from "../../src/js/core/duel.js";
import { ordKey } from "../../src/js/core/marks.js";

const packed = { ...DATA, lex: { ...DATA.lex, w: packWords(DATA.lex) } };

test("a paradigm written short reads back exactly", () => {
  const f = "maður;mann;manni;manns;maðurinn;manninn;manninum;mannsins;menn;menn;mönnum;manna;"
    + "mennirnir;mennina;mönnunum;mannanna";
  const pf = packForms("maður", f);
  assert.equal(pf, "0;3nn;3nni;3nns;inn;3nninn;3nninum;3nnsins;4enn;4enn;4önnum;3nna;"
    + "4ennirnir;4ennina;4önnunum;3nnanna");
  assert.equal(unpackForms("maður", pf), f);
  /* empty cells and variants keep their places */
  assert.equal(unpackForms("góður", packForms("góður", "góður;;góðan|góðann")), "góður;;góðan|góðann");
  assert.equal(unpackForms("x", packForms("x", "x;|y")), "x;|y");
  /* a form the number could swallow is not written short */
  assert.equal(packForms("x", "x;x2"), null);
});

test("every word of the bundle comes back exactly, and nearly all are written short", () => {
  let short = 0, inflected = 0;
  packed.lex.w.forEach((w, i) => {
    const orig = DATA.lex.w[i];
    if (DATA.lex.orders[ordKey(orig.c)]) inflected++;
    if (w.pf == null) { assert.equal(w.f, orig.f, orig.o); return; }
    short++;
    assert.equal(w.f, undefined);
    assert.equal(unpackForms(w.o, w.pf), orig.f, orig.o);
  });
  assert.ok(short >= inflected * 0.99, `${short} of ${inflected} inflected words written short`);
});

test("the lexicon from the short bundle is the lexicon from the data file", () => {
  const a = buildLexicon(DATA), b = buildLexicon(packed);
  assert.equal(a.all.length, b.all.length);
  a.all.forEach((w, i) => {
    assert.equal(b.all[i].f, w.f, w.o);
    assert.deepEqual(b.all[i].forms, w.forms, w.o);
    assert.equal(b.all[i].pf, undefined);
  });
  assert.deepEqual(JSON.parse(JSON.stringify(b.all.slice(0, 50))), JSON.parse(JSON.stringify(a.all.slice(0, 50))));
  assert.deepEqual(b.analyse("mönnum"), a.analyse("mönnum"));
});

test("a duel's data fingerprint is the same in the page and on the server", () => {
  assert.deepEqual(Object.keys(packed.lex), Object.keys(DATA.lex));
  assert.equal(dataPrint(packed), dataPrint(DATA));
});

test("the forms of a word are read when asked for, once", () => {
  const w = buildLexicon(packed).all.find((x) => x.o === "maður" && x.c === "kk");
  assert.equal(typeof Object.getOwnPropertyDescriptor(w, "forms").get, "function");
  assert.equal(w.forms, w.forms);
  assert.deepEqual(w.forms.ÞGFFT, ["mönnum"]);
});
