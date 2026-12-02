/* What must never be in a commit: accounts, password hashes and children's
 * progress (server/data/, _prufa/, database files, .env and every .env.*,
 * as .gitignore has it — .env.example included: none is wanted, and if one
 * ever is, it is let in here and in .gitignore together), and built files
 * (dist/, a fallaskoli-v*.html anywhere, the old history folders).
 *
 * .gitignore keeps them out of `git add`; this catches what got past it
 * (`git add -f`, a moved folder, a renamed ignore file). It runs in CI on every
 * pull request and on every push to main before a deploy, through
 * .github/actions/guards/action.yml.
 *
 *   node tools/guard-commit.mjs      # exit 1 and the list, if any tracked file matches
 */
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";

export const FORBIDDEN =
  /^(server\/data\/|_prufa\/|dist\/|_backup\/|_to_delete\/|_archive\/)|(^|\/)fallaskoli-v[0-9.]+\.html$|\.env$|(^|\/)\.env\.[^/]+$|\.(sqlite3?|db)$/;

/** The paths among `files` that must not be committed. */
export function forbidden(files) {
  return files.filter((f) => FORBIDDEN.test(f));
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const files = execFileSync("git", ["ls-files", "-z"], { encoding: "utf8" }).split("\0").filter(Boolean);
  const bad = forbidden(files);
  if (bad.length) {
    console.log("These must not be committed (personal data or built files):");
    for (const f of bad) console.log("  " + f);
    process.exit(1);
  }
  console.log(`guard: none of ${files.length} tracked files is personal data or a built file`);
}
