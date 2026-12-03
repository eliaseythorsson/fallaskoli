// @ts-check
/* The server's log: one JSON line per event, for `fly logs` (#161).
 *
 * What may be written here is decided here, not at each call site:
 *   - an event name, counts, durations, a status, a route PATTERN, a request
 *     id, and an error's name, message and stack;
 *   - never a username, a user id, a nickname, a progress state, an answer,
 *     a text a pupil wrote, a cookie, a query string or a full URL (a URL can
 *     carry an OAuth `code`/`state`, an invitation code or a user id).
 * A request's line names its route by the pattern it matched
 * (`/^\/state\/([^/]+)$/`, not `/state/<id>`), or by `url.pathname` only
 * when no route matched.
 *
 * Every line is one `JSON.stringify` — a stack's newlines stay inside the
 * string — so one failure is one line, and `fly logs | grep '"evt":"error"'`
 * finds them all. */

import crypto from "node:crypto";

/** A short id for one request, sent back as `X-Request-Id` and written in its
    error line, so "it said error at ten past two" can be matched to a line. */
export const requestId = () => crypto.randomBytes(6).toString("base64url");

/* Two ways a message can carry what it must not: a file error names the file,
   and a pupil's progress file is `states/<user id>.json` (server/store.mjs);
   and JSON.parse quotes the text it could not read (a damaged users.json or
   progress file reaches here through store.readJSON). Node 22's shapes:
     Unexpected token 'G', "{"nickname": Gunna}" is not valid JSON
     Unexpected token 'X', ..."tir","b": Xyz, "c":""... is not valid JSON
   so everything from "Unexpected token" to the LAST "is not valid JSON" goes,
   quotes and all (greedy: the text itself may contain those words). Its other messages ("Unterminated string in JSON at position 18",
   "Expected ':' after property name…", "Unexpected end of JSON input") give
   a position, never text (tests/server/log.test.js holds each). */
export const scrub = (s) => String(s)
  .replace(/(states[\\/])[^\s'"\\/]+/g, "$1…")
  .replace(/Unexpected token [\s\S]* is not valid JSON/g, "Unexpected token … is not valid JSON");

/** What is logged about an error: its kind, its message and where it was thrown. */
export function errorFields(e) {
  if (e instanceof Error) return { error: e.name, message: scrub(e.message), stack: scrub(e.stack) };
  return { error: typeof e, message: scrub(e) };
}

/**
 * `log(evt, fields)` writes `{ t, evt, ...fields }` as one line.
 * `write` is where lines go (default: stdout for events, stderr for errors and
 * crashes); the tests hand in an array's push.
 * @param {{ write?: ((line: string) => void) | null, now?: () => Date }} [opts]
 * @returns {import("./types").Log}
 */
export function createLog({ write = null, now = () => new Date() } = {}) {
  return function log(/** @type {string} */ evt, /** @type {object} */ fields = {}) {
    const line = JSON.stringify({ t: now().toISOString(), evt, ...fields });
    if (write) return write(line);
    const loud = evt === "error" || evt === "crash";
    (loud ? process.stderr : process.stdout).write(line + "\n");
  };
}

/**
 * An unhandled rejection or an uncaught exception leaves the process in a
 * state nobody planned for. It is logged, and the process exits non-zero so
 * that Fly starts the machine again; it does not limp on.
 */
export function exitOnCrash({ proc = process, log, exit = (code) => proc.exit(code) }) {
  const crash = (kind) => (e) => {
    try { log("crash", { kind, ...errorFields(e) }); } finally { exit(1); }
  };
  proc.on("unhandledRejection", crash("unhandledRejection"));
  proc.on("uncaughtException", crash("uncaughtException"));
}
