// ESLint for the JavaScript (#178): `npm run lint`, and a step in CI's guards.
//
// eslint's `recommended` rules, plus eslint-plugin-no-unsanitized, which
// insists that what goes into innerHTML, outerHTML, insertAdjacentHTML and
// document.write is a literal or passes through one of the escapers named
// below. Dev-only: nothing here is bundled or run by the server.
//
// A rule that is wrong for this code is switched off HERE, with its reason,
// not with scattered eslint-disable comments.
import js from "@eslint/js";
import nounsanitized from "eslint-plugin-no-unsanitized";
import globals from "globals";

export default [
  {
    // Generated (data/*.js by ./scripts/build.sh), built (dist/) or installed.
    ignores: ["data/**", "dist/**", "node_modules/**", "**/node_modules/**"],
  },
  js.configs.recommended,
  {
    languageOptions: { ecmaVersion: 2024, sourceType: "module" },
    linterOptions: { reportUnusedDisableDirectives: "error" },
    rules: {
      // A leading underscore marks a name kept on purpose (a skipped
      // parameter, a destructured slot); { a, ...rest } drops a on purpose.
      "no-unused-vars": ["error", {
        argsIgnorePattern: "^_", varsIgnorePattern: "^_",
        caughtErrorsIgnorePattern: "^_", destructuredArrayIgnorePattern: "^_",
        ignoreRestSiblings: true,
      }],
      // Off: the code's way of guarding a call that may throw is
      // `let x = fallback; try { x = f(); } catch { x = fallback; }`, and this
      // rule reports the first fallback each time (31 places, none a bug).
      "no-useless-assignment": "off",
    },
  },
  // The app: browser modules.
  {
    files: ["src/**/*.js"],
    languageOptions: { globals: { ...globals.browser } },
  },
  {
    files: ["src/sw.js"],
    languageOptions: { globals: { ...globals.serviceworker } },
  },
  // Node: the server, the tools, the tests, lib/ and this file.
  {
    files: ["server/**/*.mjs", "tools/**/*.mjs", "tests/**/*.js", "tests/**/*.mjs", "lib/**/*.mjs", "*.mjs"],
    languageOptions: { globals: { ...globals.node } },
  },
  // The real-browser checks drive Chrome with puppeteer: the functions they
  // hand to page.evaluate() run in the page, where document and window exist.
  {
    files: ["tools/browser-test.mjs", "tools/guide-test.mjs", "tools/guide-flow-test.mjs", "tools/leidarvisir-test.mjs", "tools/server-test.mjs", "tools/smoke-test.mjs"],
    languageOptions: { globals: { ...globals.browser, ...globals.node } },
  },
  // innerHTML and friends in the app. What goes in must be a literal, a
  // const holding one, or esc(...) from core/html.js; anything else (a
  // number, a ternary, the output of a function that builds HTML) is
  // reported. The app builds its screens as template strings, so ~220 sinks
  // were reported when this went in (#178). Spot-checks of the risky ones
  // (names, server messages, teacher-written text) found every one escaped,
  // and rewriting all of them is a project of its own. They are recorded,
  // per file, in eslint-suppressions.json: a file may not gain a sink this
  // rule cannot see is safe, and when one goes the count must come down
  // with it (`npx eslint --prune-suppressions`, which ESLint asks for).
  // The ratchet counts per file and per rule, not per line: a sink moved or
  // swapped inside a file passes unseen, and raising a count lets new ones
  // in. So any change to eslint-suppressions.json deserves a reviewer's look.
  {
    files: ["src/**/*.js"],
    plugins: { "no-unsanitized": nounsanitized },
    rules: {
      "no-unsanitized/property": ["error", { escape: { methods: ["esc"] } }],
      "no-unsanitized/method": ["error", { escape: { methods: ["esc"] } }],
    },
  },
];
