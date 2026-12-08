// @ts-check
/* The text reader's GreynirCorrect plug (server/reader.mjs; moved here from
 * server/writing.mjs in #47, unchanged in what it does).
 *
 * GreynirCorrect is Python and needs ~300 MB and a few seconds to load, so it
 * runs as ONE long-lived child process (server/greynir_worker.py) started on
 * the first need and kept, speaking one JSON line per text over stdin/stdout:
 *   → { id, text }      ← { id, sentences, annotations } | { id, error }
 * The timeout, the queue and the quote check are the reader's; this file is
 * the worker:
 *   - `start()` gets it running (at most `startMs`); one that cannot start
 *     (no Python, the package missing — as in the default Docker image)
 *     leaves the plug unavailable, and it is tried again after RETRY_MS;
 *   - the worker parses one text at a time, so the plug is `serial`: the
 *     reader keeps the line and hands it one text at a time, each with its
 *     own time from when it is sent (#172);
 *   - when the reader's timeout aborts a text, the worker is KILLED — a parse
 *     that runs away cannot hold the next pupil's text hostage — and the
 *     next text starts a fresh one. Only that one text is in the worker, so
 *     only it fails;
 *   - the text goes over a pipe; the worker's stderr is thrown away, so
 *     nothing it prints can carry a text into a log.
 * What it does tell the log (#161, server/log.mjs): a start, how long the
 * worker took to be ready, and a crash or a kill — counts and durations,
 * never a text. */

import { spawn, execFile } from "node:child_process";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { fault } from "./reader.mjs";
import { veto as vetoed } from "./greynir-veto.mjs";

/** @typedef {import("./types").ReaderFinding} ReaderFinding */
/** @typedef {import("./types").PlugAnswer} PlugAnswer */
/** @typedef {"off"|"idle"|"starting"|"ready"|"failed"} WorkerState */

const HERE = path.dirname(fileURLToPath(import.meta.url));
/** The Python that has GreynirCorrect: FALLASKOLI_WRITING_PYTHON, or python3.
    The check runs on a package set of its own (requirements/writing.txt), not
    on the build's, so on a computer that has both this names the check's. The
    server, tools/greynir-corpus.mjs, tools/server-test.mjs and the tests that
    start the real worker all take it from here. */
export const WRITING_PYTHON = process.env.FALLASKOLI_WRITING_PYTHON || "python3";
const START_MS = 90_000;          // loading GreynirCorrect the first time
const RETRY_MS = 5 * 60_000;      // after a failed start, before trying again
const LINE_MAX = 1 << 20;         // a line longer than this from the worker is a fault

/**
 * The worker, as a plug. Findings are GreynirCorrect's annotations
 * ({ start, end, quote, code, msg, detail, suggest }) that the veto
 * (server/greynir-veto.mjs, #134) lets through; the answer also carries
 * `sentences`. `veto: false` hands over every annotation with the worker's
 * `facts`, for tools/greynir-corpus.mjs only.
 * @param {object} [opts]
 * @param {string} [opts.command]  the Python to run
 * @param {string[]} [opts.args]
 * @param {number} [opts.startMs]  the longest a start may take
 * @param {boolean} [opts.off]     never start (the plug answers "off")
 * @param {(event: string, fields: object) => void} [opts.log]  counts and durations, never a text (server/log.mjs)
 * @param {boolean} [opts.veto]
 */
export function greynirPlug({
  command = WRITING_PYTHON, args = [path.join(HERE, "greynir_worker.py")],
  startMs = START_MS, off = false, log = () => {}, veto = true,
} = {}) {
  /** @type {import("node:child_process").ChildProcessByStdio<import("node:stream").Writable, import("node:stream").Readable, null>|null}
      spawned with stdin and stdout piped, so neither is null */
  let child = null;
  /** @type {Promise<void>|null} */
  let ready = null;
  /** @type {WorkerState} */
  let state = off ? "off" : "idle";
  let failedAt = 0;
  let starts = 0, crashes = 0, startedAt = 0, readyAt = 0;
  /** @type {Record<string, string>|null} */
  let versions = null;
  /** @param {string} why */
  const failStart = (why) => log("greynir", { event: "start-failed", why, ms: Date.now() - startedAt, starts });
  let buf = "", seq = 0;
  /** @type {Map<number, { resolve: (a: PlugAnswer) => void, reject: (e: Error) => void }>} */
  const pending = new Map();

  /** @param {import("./types").ReaderFault} code */
  const failAll = (code) => {
    for (const [, p] of pending) p.reject(fault(code));
    pending.clear();
  };

  /** @param {WorkerState} [next] */
  function kill(next = "idle") {
    const c = child;
    child = null; ready = null; buf = "";
    state = next;
    if (next === "failed") failedAt = Date.now();
    failAll("failed");
    if (c) { try { c.kill("SIGKILL"); } catch { /* already gone */ } }
  }

  /** @returns {Promise<void>} */
  function start() {
    if (state === "off") return Promise.reject(fault("off"));
    if (state === "failed" && Date.now() - failedAt < RETRY_MS) return Promise.reject(fault("unavailable"));
    if (ready) return ready;
    state = "starting";
    starts++; startedAt = Date.now(); readyAt = 0;
    log("greynir", { event: starts > 1 ? "restart" : "start", starts, crashes });
    ready = new Promise((resolve, reject) => {
      let c;
      try {
        c = spawn(command, args, {
          /* stderr is thrown away: nothing a worker prints may carry a text
             into a log. A minimal environment, and Python told to speak UTF-8. */
          stdio: ["pipe", "pipe", "ignore"],
          env: { PATH: process.env.PATH || "/usr/bin:/bin", PYTHONIOENCODING: "utf-8",
            PYTHONDONTWRITEBYTECODE: "1", HOME: process.env.HOME || "/tmp" },
        });
      } catch { failStart("spawn"); kill("failed"); reject(fault("unavailable")); return; }
      child = c;
      /* The worker must never keep the server (or a test) alive by itself. */
      c.unref(); c.stdin.unref?.(); c.stdout.unref?.();
      const startTimer = setTimeout(() => { if (state === "starting") { failStart("timeout"); kill("failed"); reject(fault("unavailable")); } }, startMs);
      startTimer.unref?.();
      c.on("error", () => { clearTimeout(startTimer); if (child === c) { failStart("spawn"); kill("failed"); } reject(fault("unavailable")); });
      c.on("exit", () => {
        clearTimeout(startTimer);
        if (child !== c) return;
        const wasStarting = state === "starting";
        if (wasStarting) failStart("exit");
        else { crashes++; log("greynir", { event: "crash", upMs: Date.now() - readyAt, crashes }); }
        kill(wasStarting ? "failed" : "idle");
        if (wasStarting) reject(fault("unavailable"));
      });
      c.stdin.on("error", () => { /* a dead pipe: the exit handler answers */ });
      c.stdout.setEncoding("utf8");
      c.stdout.on("data", (chunk) => {
        if (child !== c) return;
        buf += chunk;
        if (buf.length > LINE_MAX) { log("greynir", { event: "killed", why: "line-too-long" }); kill("idle"); return; }
        let nl;
        while ((nl = buf.indexOf("\n")) >= 0) {
          const line = buf.slice(0, nl); buf = buf.slice(nl + 1);
          let msg;
          try { msg = JSON.parse(line); } catch { continue; }
          if (state === "starting" && "ready" in msg) {
            clearTimeout(startTimer);
            if (msg.ready === true) {
              state = "ready"; readyAt = Date.now(); versions = msg.versions || null; resolve();
              log("greynir", { event: "ready", ms: readyAt - startedAt, starts });
            } else { failStart("not-ready"); kill("failed"); reject(fault("unavailable")); }
            continue;
          }
          const p = pending.get(msg.id);
          if (!p) continue;
          pending.delete(msg.id);
          if (msg.error) p.reject(fault("failed"));
          else {
            const all = Array.isArray(msg.annotations) ? msg.annotations : [];
            p.resolve({ sentences: Number(msg.sentences) || 0, findings: veto ? vetoed(all) : all });
          }
        }
      });
    });
    ready.catch(() => {});
    return ready;
  }

  /**
   * @param {string} text @param {{ signal?: AbortSignal }} [opts]
   * @returns {Promise<PlugAnswer>}
   */
  async function read(text, { signal } = {}) {
    await start();
    const c = child;
    if (!c) throw fault("unavailable");
    const id = ++seq;
    return new Promise((resolve, reject) => {
      pending.set(id, { resolve, reject });
      /* The reader's timeout: a runaway parse is killed, so the next text is
         not stuck behind it. */
      signal?.addEventListener("abort", () => {
        if (!pending.delete(id)) return;
        reject(fault("timeout"));
        log("greynir", { event: "killed", why: "timeout", upMs: Date.now() - readyAt });
        kill("idle");
      }, { once: true });
      try { c.stdin.write(JSON.stringify({ id, text }) + "\n"); }
      catch { pending.delete(id); kill("idle"); reject(fault("failed")); }
    });
  }

  return {
    start, read,
    /** One text at a time: the reader queues the rest (server/reader.mjs). */
    serial: true,
    /** "off" | "idle" | "starting" | "ready" | "failed" @returns {WorkerState} */
    get state() { return state; },
    /** The worker's package versions, once it is ready (the corpus report names them).
        @returns {Record<string, string>|null} */
    get versions() { return versions; },
    /** Start the worker in the background if it is not running. */
    warm() { if (state === "idle" || (state === "failed" && Date.now() - failedAt >= RETRY_MS)) start().catch(() => {}); },
    /** Is it up (true), down (false), or not known yet (null)? @returns {boolean|null} */
    available() { return state === "ready" ? true : state === "off" || state === "failed" ? false : null; },
    stop() { if (state !== "off") kill("idle"); },
    /** For the start-up line: can this Python find GreynirCorrect at all?
        Looks the package up without loading it (seconds, not 300 MB).
        @returns {Promise<boolean>} */
    probe() {
      if (state === "off") return Promise.resolve(false);
      return new Promise((resolve) => {
        execFile(command, ["-c", "import importlib.util,sys; sys.exit(0 if importlib.util.find_spec('reynir_correct') else 1)"],
          { timeout: 10_000, env: { PATH: process.env.PATH || "/usr/bin:/bin" } },
          (err) => resolve(!err));
      });
    },
  };
}
