/* An ESLint formatter for CI (#178): each problem as a GitHub annotation, so a
 * red run's summary names the file and line, as tools/ci-annotate.mjs does
 * for the tests. Used by .github/actions/guards:
 *
 *   npx eslint . --format ./tools/eslint-github.mjs
 *
 * Locally `npm run lint` keeps ESLint's own output. */

/** GitHub's escaping for a workflow command's properties and its message. */
const data = (s) => String(s).replace(/%/g, "%25").replace(/\r/g, "%0D").replace(/\n/g, "%0A");
const prop = (s) => data(s).replace(/:/g, "%3A").replace(/,/g, "%2C");

/**
 * @param {Array<{ filePath: string, messages: Array<{ ruleId: string | null, severity: number,
 *   message: string, line?: number, column?: number }> }>} results
 * @param {{ cwd: string }} context
 * @returns {string}
 */
export default function format(results, context) {
  const out = [];
  let n = 0;
  for (const r of results) {
    const file = r.filePath.startsWith(context.cwd + "/") ? r.filePath.slice(context.cwd.length + 1) : r.filePath;
    for (const m of r.messages) {
      n++;
      const kind = m.severity === 2 ? "error" : "warning";
      const where = [`file=${prop(file)}`];
      if (m.line) where.push(`line=${m.line}`);
      if (m.column) where.push(`col=${m.column}`);
      where.push(`title=${prop(m.ruleId || "eslint")}`);
      out.push(`::${kind} ${where.join(",")}::${data(m.message)}`);
    }
  }
  out.push(n ? `${n} problem${n === 1 ? "" : "s"} (npm run lint shows them on your computer)` : "ESLint: no problems");
  return out.join("\n");
}
