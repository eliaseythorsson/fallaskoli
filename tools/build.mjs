/* The build: ES modules -> one HTML file that works on a double click.

   esbuild resolves the imports; none of that leaks into the document. The
   result is a single file that makes no network request at all: the
   typefaces are inside it too (src/fonts/, as data: URLs) rather than
   fetched from Google on every visit.                            */

import { build } from "esbuild";
import { readFile, writeFile, stat, mkdir } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import path from "node:path";
import { htmlPath, VERSION } from "../lib/version.mjs";
import { pwaFiles } from "../lib/pwa.mjs";

const root = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const p = (...x) => path.join(root, ...x);

const OUT = process.argv[2] || htmlPath();

/* ---------- the paradigms, written short (#188) ----------
   data/data_bundle.js stays as the pipeline wrote it; what the page carries of
   it is the same object with each word's forms written relative to its lemma
   (`pf` in place of `f`, src/js/core/paradigm.js). Only the page: the server
   and the tests import the file itself. A word whose forms would not come back
   exactly keeps `f`, and nothing else in the bundle changes — not a key of
   DATA.lex (core/duel.js `dataPrint` counts them). */
function packLexicon() {
  const BUNDLE = p("data/data_bundle.js");
  const HEAD = "export const DATA=";
  return {
    name: "pack-lexicon",
    setup(b) {
      b.onLoad({ filter: /[\\/]data[\\/]data_bundle\.js$/ }, async (args) => {
        if (path.resolve(args.path) !== BUNDLE) return undefined;
        const src = await readFile(BUNDLE, "utf8");
        const end = src.indexOf(";\nexport default DATA;");
        if (!src.startsWith(HEAD) || end < 0)
          throw new Error("data/data_bundle.js is not `export const DATA={…};` any more — see packLexicon in tools/build.mjs.");
        const DATA = JSON.parse(src.slice(HEAD.length, end));
        const { packWords } = await import("../src/js/core/paradigm.js");
        DATA.lex.w = packWords(DATA.lex);
        return { contents: HEAD + JSON.stringify(DATA) + src.slice(end), loader: "js" };
      });
    },
  };
}

const result = await build({
  entryPoints: [p("src/js/app.js")],
  bundle: true,
  format: "iife",
  target: ["es2022"],
  charset: "utf8",
  legalComments: "none",
  minify: process.env.FALLASKOLI_MINIFY === "1",
  write: false,
  logLevel: "warning",
  define: { __APP_VERSION__: JSON.stringify(VERSION) },
  plugins: [packLexicon()],
});

const js = result.outputFiles[0].text;

if (js.includes("</script")) {
  throw new Error("The bundled script contains </script — that would close the block too early.");
}

/* ---------- the typefaces, inlined ----------
   One @font-face per file in this table. The families and weights are the ones
   the stylesheet asks for (`--display`, `--body`, `--mono` in src/head.html).
   Latin subset only: it covers Icelandic; anything else falls back to the
   system font, as it did when the fonts came from a CDN. */
const FONTS = [
  { family: "Bricolage Grotesque", file: "bricolage-grotesque-latin-opsz-normal.woff2",
    weight: "200 800", style: "normal", variable: true },
  { family: "Public Sans", file: "public-sans-latin-wght-normal.woff2",
    weight: "100 900", style: "normal", variable: true },
  { family: "Public Sans", file: "public-sans-latin-wght-italic.woff2",
    weight: "100 900", style: "italic", variable: true },
  { family: "IBM Plex Mono", file: "ibm-plex-mono-latin-400-normal.woff2", weight: "400", style: "normal" },
  { family: "IBM Plex Mono", file: "ibm-plex-mono-latin-500-normal.woff2", weight: "500", style: "normal" },
  { family: "IBM Plex Mono", file: "ibm-plex-mono-latin-600-normal.woff2", weight: "600", style: "normal" },
];

async function fontCSS() {
  const rules = [];
  for (const f of FONTS) {
    const data = (await readFile(p("src/fonts", f.file))).toString("base64");
    rules.push(`@font-face{font-family:"${f.family}";font-style:${f.style};font-weight:${f.weight};`
      + `font-display:swap;src:url(data:font/woff2;base64,${data}) `
      + `format("${f.variable ? "woff2-variations" : "woff2"}")}`);
  }
  return rules.join("\n");
}

const FONT_MARK = "/*@@FONTS@@*/";
const headRaw = await readFile(p("src/head.html"), "utf8");
if (!headRaw.includes(FONT_MARK))
  throw new Error("src/head.html has lost its " + FONT_MARK + " marker — the fonts have nowhere to go.");
const head = headRaw.replace(FONT_MARK, await fontCSS());
if (/fonts\.(googleapis|gstatic)\.com/.test(head + js))
  throw new Error("The page asks Google for fonts again. They are bundled; see src/fonts/.");
const body = await readFile(p("src/body.html"), "utf8");
const tail = await readFile(p("src/tail.html"), "utf8");

await mkdir(path.dirname(OUT), { recursive: true });
const html = head + body + js + "\n" + tail;
await writeFile(OUT, html, "utf8");

const { size } = await stat(OUT);
console.log(`built ${path.relative(root, OUT)} — ${(size / 1024).toFixed(0)} KB`);

/* ---------- dist/web/: the same program, installable ----------
   The HTML above stays the one file that opens by a double click. Beside it,
   a folder for a web host: the same bytes as index.html, with the manifest,
   the icons and the service worker (lib/pwa.mjs, src/sw.js). Put the
   folder's contents anywhere on the web and the program can be installed and
   opened offline. Written only for the normal build, not for a build to a
   path of one's own (`node tools/build.mjs some/where.html`). */
if (!process.argv[2]) {
  const WEB = path.join(path.dirname(OUT), "web");
  await mkdir(WEB, { recursive: true });
  await writeFile(path.join(WEB, "index.html"), html, "utf8");
  const { build: stamp, files } = pwaFiles(Buffer.from(html, "utf8"));
  for (const [name, buf] of files) await writeFile(path.join(WEB, name), buf);
  console.log(`built ${path.relative(root, WEB)}/ — index.html + ${files.size} files, worker ${stamp}`);
}
