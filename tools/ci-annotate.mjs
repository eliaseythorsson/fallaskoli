/* The failing tests of a `node --test` run as GitHub annotations (#206), so a
 * red run's summary names them; before, it said only "Process completed with
 * exit code 1" and the cause was somewhere in the log.
 *
 * The workflows ask node --test for TAP (--test-reporter=tap): "not ok N -
 * name", then a YAML block with the test's `location` and its `error`. The workflows tee that
 * output to a file and, if the run failed, hand the file to this script:
 *
 *   node tools/ci-annotate.mjs tests.tap [--root /src] [--max 20] [--if-any]
 *
 * It prints one `::error file=…,line=…,title=<test>::<first line of the
 * error>` per failing test, at most --max (GitHub shows ten error
 * annotations per step), and a last one saying how many more there are. A
 * suite that failed only because a test in it failed is not counted again.
 * The file is made relative to --root (default: the working folder; the build
 * container mounts the repository at /src). If no failing test is found, it
 * says so in one annotation, unless --if-any (the data rebuild can fail
 * before or after its tests). With GITHUB_STEP_SUMMARY set, it
 * also writes every failing test to the run's summary. It always exits 0: the
 * test step has already failed the job.
 *
 * Used by .github/workflows/ci.yml, deploy.yml, release.yml and reproducible.yml;
 * tests/tools/ci-annotate.test.js. */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

/**
 * The failing tests in TAP text.
 * @param {string} tap
 * @param {string} root the folder the files are named from
 * @returns {{ name: string, file: string, line: number, error: string }[]}
 */
export function failures(tap, root) {
  const lines = tap.split(/\r?\n/);
  const names = [];          // the open "# Subtest:" names, by depth
  const out = [];
  for (let i = 0; i < lines.length; i++) {
    const sub = /^( *)# Subtest: (.*)$/.exec(lines[i]);
    if (sub) { names.length = sub[1].length / 4; names.push(untap(sub[2])); continue; }
    const head = /^( *)not ok \d+ - (.*)$/.exec(lines[i]);
    if (!head || /\s# (TODO|SKIP)\b/i.test(head[2])) continue;
    const depth = head[1].length / 4;
    const own = untap(head[2]);
    /* The YAML block under it, up to its "...". */
    const fields = {};
    let error = "";
    for (let j = i + 1; j < lines.length && !/^ *\.\.\.$/.test(lines[j]); j++) {
      const f = /^ *(location|failureType|error): ?(.*)$/.exec(lines[j]);
      if (!f) continue;
      if (f[1] === "error" && /^[|>][-+]?$/.test(f[2])) {
        /* A block scalar: its first line with text. */
        for (let k = j + 1; k < lines.length && !error; k++) {
          if (lines[k].trim() === "") continue;
          if (/^ *[A-Za-z_]+:( |$)/.test(lines[k]) && indent(lines[k]) <= indent(lines[j])) break;
          error = lines[k].trim();
        }
      } else if (f[1] === "error") error = unquote(f[2]).split("\n").find((l) => l.trim()) ?? "";
      else fields[f[1]] = unquote(f[2]);
    }
    if (fields.failureType === "subtestsFailed") continue;
    const at = /^(?:file:\/\/)?(.*?):(\d+):\d+$/.exec(fields.location ?? "");
    let file = at ? at[1] : /\.[cm]?js$/.test(own) ? own : "";
    if (file && path.isAbsolute(file)) file = path.relative(root, file);
    const parents = names.slice(0, depth).filter(Boolean);
    out.push({ name: [...parents, own].join(" › "), file: file.split(path.sep).join("/"),
      line: at ? Number(at[2]) : 0, error: error.trim() || "failed" });
  }
  return out;
}

/* node's TAP reporter escapes a test name: \\, \# and the control characters
   (\n …). Undone here, so the title shows the name as written; Node 22 escapes
   a line break before it doubles the backslashes, so one arrives as \\n and is
   shown as "\n". */
const UNESCAPE = { n: "\n", t: "\t", r: "\r", b: "\b", f: "\f", v: "\v" };
const untap = (s) => s.replace(/\\(.)/g, (_, c) => UNESCAPE[c] ?? c);

const indent = (s) => s.length - s.trimStart().length;

/** A YAML flow scalar as node --test writes it: 'single', "double" or plain. */
function unquote(s) {
  s = s.trim();
  if (/^'.*'$/.test(s)) return s.slice(1, -1).replace(/''/g, "'");
  if (/^".*"$/.test(s)) { try { return JSON.parse(s); } catch { return s.slice(1, -1); } }
  return s;
}

/* The escaping GitHub's workflow commands need: in the message, %, CR and LF;
   in a property (file, title) also ":" and ",". */
const data = (s) => s.replace(/%/g, "%25").replace(/\r/g, "%0D").replace(/\n/g, "%0A");
const prop = (s) => data(s).replace(/:/g, "%3A").replace(/,/g, "%2C");

/**
 * The annotation lines for the failures, at most `max` and one more for the rest.
 * @param {ReturnType<typeof failures>} list
 * @param {number} max
 */
export function annotations(list, max = 20) {
  const lines = list.slice(0, max).map((f) => {
    const props = [f.file && `file=${prop(f.file)}`, f.file && f.line && `line=${f.line}`,
      `title=${prop(f.name)}`].filter(Boolean).join(",");
    return `::error ${props}::${data(f.error)}`;
  });
  if (list.length > max)
    lines.push(`::error title=${prop(`${list.length - max} more failing tests`)}::${list.length} tests failed in all; the run's summary and its log list every one.`);
  return lines;
}

/** Every failure, as Markdown for the run's summary page. */
export function summary(list) {
  const cell = (s) => s.replace(/\|/g, "\\|").replace(/`/g, "'");
  return [`### ${list.length} failing test${list.length === 1 ? "" : "s"}`, "",
    "| Test | File | First line of the error |", "| --- | --- | --- |",
    ...list.map((f) => `| ${cell(f.name)} | ${f.file ? `\`${f.file}${f.line ? ":" + f.line : ""}\`` : ""} | ${cell(f.error)} |`),
    ""].join("\n");
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const args = process.argv.slice(2);
  const opt = (n, d) => { const i = args.indexOf(n); return i >= 0 ? args.splice(i, 2)[1] : d; };
  const root = path.resolve(opt("--root", process.cwd()));
  const max = Number(opt("--max", "20"));
  const ifAny = args.includes("--if-any");
  if (ifAny) args.splice(args.indexOf("--if-any"), 1);
  const file = args[0];
  if (!file) { console.error("usage: node tools/ci-annotate.mjs <tap file> [--root dir] [--max n] [--if-any]"); process.exit(2); }
  const list = failures(fs.existsSync(file) ? fs.readFileSync(file, "utf8") : "", root);
  if (!list.length && !ifAny) console.log("::error title=Tests failed::no failing test found in the output (a crash before the tests ran?); the log says why.");
  for (const l of annotations(list, max)) console.log(l);
  if (list.length && process.env.GITHUB_STEP_SUMMARY) fs.appendFileSync(process.env.GITHUB_STEP_SUMMARY, summary(list) + "\n");
}
