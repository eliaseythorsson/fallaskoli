/* #178 — the privacy page is fetched and drawn inside the app (ui/dom.js
 * wirePrivacyLinks). stripActive takes out what could run there: scripts and
 * other embedded active content, on* attributes and javascript: links. */
import { test } from "node:test";
import assert from "node:assert/strict";
import { stripActive } from "../../src/js/ui/dom.js";

/** A small stand-in for a parsed document: elements with a tag and attributes. */
function fakeDoc(spec) {
  const els = spec.map(([tag, attrs = {}]) => {
    const el = {
      tag, gone: false,
      attributes: Object.entries(attrs).map(([name, value]) => ({ name, value })),
      remove() { el.gone = true; },
      removeAttribute(n) { el.attributes = el.attributes.filter((a) => a.name !== n); },
    };
    return el;
  });
  return {
    els,
    querySelectorAll(sel) {
      const live = els.filter((e) => !e.gone);
      if (sel === "*") return live;
      const tags = sel.split(",").map((s) => s.trim());
      return live.filter((e) => tags.includes(e.tag));
    },
  };
}
const attrs = (el) => Object.fromEntries(el.attributes.map((a) => [a.name, a.value]));

test("scripts, frames and other active elements are removed", () => {
  const d = fakeDoc([["p"], ["script"], ["iframe"], ["object"], ["embed"], ["style"], ["form"], ["h2"]]);
  stripActive(d);
  assert.deepEqual(d.els.filter((e) => !e.gone).map((e) => e.tag), ["p", "h2"]);
});

test("event handlers and javascript: links go; ordinary attributes stay", () => {
  const d = fakeDoc([
    ["a", { href: "https://example.is/", class: "x", onclick: "steal()" }],
    ["a", { href: " JaVa\tScript:alert(1)", title: "t" }],
    ["img", { src: "data:text/html,<b>", ONERROR: "x()", alt: "mynd" }],
    ["a", { href: "#kafli" }],
  ]);
  stripActive(d);
  assert.deepEqual(attrs(d.els[0]), { href: "https://example.is/", class: "x" });
  assert.deepEqual(attrs(d.els[1]), { title: "t" });
  assert.deepEqual(attrs(d.els[2]), { alt: "mynd" });
  assert.deepEqual(attrs(d.els[3]), { href: "#kafli" });
});
