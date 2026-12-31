/* One zip with everything: code, data, tests, tools, documents and the built
 * HTML file. Never `server/data` (users, password hashes, progress), nor
 * anything else a commit may not hold (tools/guard-commit.mjs).
 *
 *   node tools/pack.mjs
 */
import { mkdir, rm, cp, readFile } from "node:fs/promises";
import { existsSync } from "node:fs";
import { execSync } from "node:child_process";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { FORBIDDEN } from "./guard-commit.mjs";

const root = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const p = (...x) => path.join(root, ...x);
const pkg = JSON.parse(await readFile(p("package.json"), "utf8"));
const name = `fallaskoli-v${pkg.version.split(".").slice(0, 2).join(".")}`;

/* Not node_modules (npm ci fetches those) and not .git. */
export const INCLUDE = [
  "scripts", "requirements", "docker", "mac", "package.json", "package-lock.json",
  "README.md", "CHANGES.md", "CONTRIBUTING.md", "CLAUDE.md", "LICENSE", "CONTEXT.md", "docs", "src", "tests", "tools", "lib", "server",
  "Dockerfile", ".dockerignore", "fly.toml",
  /* the Python half of the build, its two fixed sources
     and the generated data; the hand-written content is read by
     pipeline/content_io.py */
  "pipeline", "sources", "content", "data",
  /* the LÍNO-2 batches waiting for a reader (tools/lino-frames) */
  "review",
  "tsconfig.json", ".gitattributes",
  /* ./scripts/build.sh runs every test, and they read these */
  ".github", ".gitignore", ".nvmrc", ".editorconfig",
  "eslint.config.mjs", "eslint-suppressions.json", "ruff.toml",
  `dist/${name}.html`,
];

/** Copy `include` from one folder to another, without what may never leave
    this computer. Returns the names that were not there. */
export async function stageFiles(from, to, include = INCLUDE) {
  const missing = [];
  for (const f of include) {
    if (!existsSync(path.join(from, f))) { missing.push(f); continue; }
    await cp(path.join(from, f), path.join(to, f), { recursive: true, filter: (src) => {
      const rel = path.relative(from, src).split(path.sep).join("/");
      return rel === f || !(rel.split("/").includes("__pycache__") || FORBIDDEN.test(rel) || FORBIDDEN.test(rel + "/"));
    } });
  }
  return missing;
}

async function main() {
  const stage = p("dist", name);
  /* Only our own staging folder and an older zip of the same name: dist/ also
     holds the built HTML file, which must survive. */
  await rm(stage, { recursive: true, force: true });
  await rm(p("dist", `${name}-src.zip`), { force: true });
  await mkdir(stage, { recursive: true });

  const missing = await stageFiles(root, stage);
  if (missing.length) {
    console.error("MISSING from the zip: " + missing.join(", ") +
      "\nRun ./scripts/build.sh first — a zip with no artefact cannot be tried.");
    process.exit(3);
  }

  const zip = `${name}-src.zip`;
  execSync(`cd ${JSON.stringify(p("dist"))} && zip -qr ${JSON.stringify(zip)} ${JSON.stringify(name)}`);
  await rm(stage, { recursive: true, force: true });

  const size = execSync(`du -h ${JSON.stringify(p("dist", zip))} | cut -f1`).toString().trim();
  console.log(`dist/${zip} — ${size}`);
  console.log(`  inside: code, data, ${INCLUDE.includes(`dist/${name}.html`) ? "the built HTML file, " : ""}tests, manifest, README.md`);
}

if (process.argv[1] === fileURLToPath(import.meta.url)) await main();
