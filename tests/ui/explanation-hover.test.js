/* A word's explanation opens a moment after the pointer comes to rest on it
   (src/js/ui/dom.js `wireGlossary`). If the next question is drawn in that
   moment, the word is gone and nothing may open. */
import { test } from "node:test";
import assert from "node:assert/strict";

test("an explanation waits for the hover, and does not open for a word that has left the page", async (t) => {
  t.mock.timers.enable({ apis: ["setTimeout"] });
  const on = {};
  const tips = [];
  const g = /** @type {any} */ (globalThis);
  const had = { document: g.document, window: g.window };
  g.document = {
    addEventListener: (type, fn) => { (on[type] ||= []).push(fn); },
    createElement: () => { const el = { style: {}, dataset: {}, hidden: true, offsetHeight: 10 }; tips.push(el); return el; },
    body: { appendChild() {} },
  };
  g.window = { addEventListener() {}, innerWidth: 1000, scrollX: 0, scrollY: 0 };
  try {
    const { wireGlossary, hideTip } = await import("../../src/js/ui/dom.js");
    wireGlossary();
    const word = (key) => {
      const el = {
        isConnected: true,
        dataset: { dfn: JSON.stringify({ nm: key, q: key, def: "skýring" }), dfnKey: key },
        closest: (sel) => (sel.includes(".dfn") && !sel.includes("button") ? el : null),
        getBoundingClientRect: () => ({ left: 0, top: 100, bottom: 120, width: 50 }),
      };
      return el;
    };
    const hover = (el) => on.mouseover.forEach((fn) => fn({ target: el }));

    const stays = word("hestur|kk");
    hover(stays);
    t.mock.timers.tick(2000);
    assert.equal(tips[0]?.hidden, false, "the explanation opens for a word that is still there");
    assert.equal(tips[0].dataset.for, "dfn:hestur|kk");
    hideTip();

    const leaves = word("ganga|so");
    hover(leaves);
    leaves.isConnected = false;       // the next question is drawn
    t.mock.timers.tick(2000);
    assert.equal(tips[0].hidden, true, "nothing opens over the next question");
  } finally {
    for (const k of ["document", "window"]) if (had[k] === undefined) delete g[k]; else g[k] = had[k];
  }
});
