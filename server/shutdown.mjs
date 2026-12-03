// @ts-check
/* Stopping when asked to (#220): a deploy, or Fly putting the machine to sleep.
 *
 * Fly sends the process a signal and, after `kill_timeout` (fly.toml), kills
 * it. Between the two, a pupil's save may be half-way through the server —
 * often the keepalive save a closing page sends (#197). So, on the first
 * SIGINT or SIGTERM:
 *
 *   1. no new connections (`server.close`), the idle keep-alive ones are
 *      closed at once (`closeIdleConnections`), and every answer from now on
 *      says `Connection: close` — the one being written for a request in
 *      hand too — so a proxy cannot keep sending requests down a connection
 *      that was busy when the signal came;
 *   2. the requests still in hand, and the writes queued at the store, are
 *      given up to `settleMs` to finish (`app.settle`, #215);
 *   3. the GreynirCorrect worker is stopped (its own `stop`: it is killed),
 *      after the requests, so a check in hand is not cut off — the server's
 *      own "close" hook would stop it as soon as the connections are gone,
 *      so it is taken off first (`app.keepWorkerOnClose`);
 *   4. one `stop` line in the log — counts only, never a route or a user —
 *      and the process exits.
 *
 * Whatever happens in 2, the process is gone `hardMs` after the signal: a
 * handler that never ends cannot keep it alive. A second signal exits at once
 * (someone pressing Ctrl-C twice means it).
 *
 * The exit code is 0 every time: the process was asked to stop, and it did.
 * Exit 1 means it crashed (server/log.mjs `exitOnCrash`). What was cut off is
 * in the line: `inHand` and `storeQueue`, and `forced` when the hard limit or
 * a second signal ended it. Every write is atomic (server/store.mjs), so a
 * cut-off save is a save not made, never a damaged file; the page's journal
 * sends it again (#197). */

/** How long the requests in hand are given after the first signal, and when
    the process is gone whatever happens (ms). Exported for the tests. */
export const SETTLE_MS = 4000;
export const HARD_MS = 8000;

/** @typedef {{ server: import("node:http").Server,
 *    settle: (o?: { within?: number }) => Promise<string[]>,
 *    keepWorkerOnClose?: () => void,
 *    writing?: { checker?: { stop?: () => void } } }} Stoppable */

/**
 * Listens for SIGINT and SIGTERM on `proc` and stops `app` as above.
 * @param {{ app: Stoppable, log: (evt: string, fields?: object) => void,
 *   proc?: NodeJS.EventEmitter, exit?: (code: number) => void,
 *   settleMs?: number, hardMs?: number, now?: () => number }} o
 * @returns {(signal: string) => Promise<void>} the stop itself (for tests)
 */
export function stopOnSignal({ app, log, proc = process, exit = (code) => process.exit(code),
  settleMs = SETTLE_MS, hardMs = HARD_MS, now = Date.now }) {
  const { server } = app;
  /** @type {number|null} */
  let since = null;
  let gone = false;
  /** @type {NodeJS.Timeout|undefined} */
  let hard;

  /* The answers being written when the signal comes: they get
     `Connection: close` then. First in line, before the app's own handler
     can begin to answer. */
  /** @type {Set<import("node:http").ServerResponse>} */
  const open = new Set();
  /** @param {import("node:http").ServerResponse} res */
  const closing = (res) => { if (!res.headersSent) res.setHeader("Connection", "close"); };
  server.prependListener("request", (req, res) => {
    if (since !== null) closing(res);
    else { open.add(res); res.on("close", () => open.delete(res)); }
    /* A connection whose request has just finished is idle: closed now,
       not left for a proxy to send the next request down. */
    res.on("finish", () => { if (since !== null) server.closeIdleConnections?.(); });
  });

  /** @param {object} fields */
  const leave = (fields) => {
    if (gone) return;
    gone = true;
    clearTimeout(hard);
    try { app.writing?.checker?.stop?.(); } catch { /* the worker is already gone */ }
    try { log("stop", { ...fields, ms: since === null ? 0 : now() - since }); } finally { exit(0); }
  };

  /** @param {string} signal */
  const stop = async (signal) => {
    if (since !== null) return leave({ signal, forced: "second signal" });
    since = now();
    /* Not unref'd: this timer is the promise that the process ends. */
    hard = setTimeout(() => leave({ signal, forced: "hard limit" }), hardMs);
    for (const res of open) closing(res);
    open.clear();
    app.keepWorkerOnClose?.();
    server.close();
    server.closeIdleConnections?.();
    /** @type {string[]} */
    let left;
    try { left = await app.settle({ within: settleMs }); } catch { return leave({ signal, forced: "settle failed" }); }
    const storeQueue = left.includes("store queue");
    leave({ signal, inHand: left.length - (storeQueue ? 1 : 0), storeQueue });
  };
  proc.on("SIGINT", () => { stop("SIGINT"); });
  proc.on("SIGTERM", () => { stop("SIGTERM"); });
  return stop;
}
