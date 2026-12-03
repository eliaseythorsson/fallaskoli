/* Installing the program, from the page's side (item 54).

   Served over http(s) with the worker's files beside it (dist/web/ on a web
   host, or server/server.mjs), the page registers src/sw.js, links the
   manifest, and offers a new version when one is published. Opened from a
   file, none of this happens: `installable()` is false and the page is the
   same single file it has always been — no worker, no manifest link, not a
   single request.

   A web host that carries only the HTML file (no sw.js beside it) is the
   same as before too: the registration fails quietly and nothing is linked. */

import { $ } from "./dom.js";

export const installable = () =>
  typeof location !== "undefined" && /^https?:$/.test(location.protocol) &&
  typeof navigator !== "undefined" && "serviceWorker" in navigator;

/* Head links added only once the worker is known to be there, so a host with
   just the HTML file is not asked for a manifest it does not have. */
function linkHead() {
  if (document.querySelector('link[rel="manifest"]')) return;
  const add = (tag, attrs) => {
    const el = document.createElement(tag);
    for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, v);
    document.head.appendChild(el);
  };
  add("link", { rel: "manifest", href: "manifest.webmanifest" });
  add("link", { rel: "apple-touch-icon", href: "apple-touch-icon.png" });
  add("meta", { name: "theme-color", content: "#22392F" });
}

/* How often a page with a new version waiting looks for a safe moment, and
   how long it waits for one before it shows the button after all. */
export const CHECK_MS = 2000;
export const FALLBACK_MS = 30 * 60000;
/* After a reload asked for by the version rule, another is not asked for
   this soon: a server that went BACK a version must not set off a loop. */
const AGAIN_MS = 10 * 60000;
const UPGRADED = "fallaskoli.upgradedAt";

const realTimers = {
  setTimeout: (f, ms) => setTimeout(f, ms), clearTimeout: (id) => clearTimeout(id),
  setInterval: (f, ms) => setInterval(f, ms), clearInterval: (id) => clearInterval(id),
  now: () => Date.now(),
};
const sessionStore = () => { try { return sessionStorage; } catch { return null; } };

/**
 * Taking a new version at a safe moment (#157, owner's decision Q11b).
 *
 * `waiting()` is called when a new worker has installed and waits. From then
 * on the page looks every CHECK_MS for a safe moment (`safeNow`, built on
 * core/safemoment.js) and takes the new version by itself: `beforeReload`
 * (the store's flush), then the worker is asked to take over and the page
 * reloads. Only a page that has found no safe moment for FALLBACK_MS shows
 * the old button ("Ný útgáfa er tilbúin — endurhlaða").
 *
 * `upgrade()` is the version rule's request (core/server.js: the stored state
 * is newer than this page): look for the new version at once and take it at
 * the next safe moment. If there is no newer version to take — the server went
 * back a version — the page stays as it is, its answers kept on the device.
 *
 * `build(b)` is told the build the server runs (X-Build, core/server.js); a
 * different build from the first one seen means a deploy, so the page looks
 * for the new worker now rather than at the hourly check.
 *
 * Without a worker (`ready` gives null) a new version is a plain reload, at
 * the same safe moments.
 */
export function createUpdater({ reg = null, ready = null, safeNow = () => false,
  beforeReload = async () => {}, reload = () => location.reload(), offer = (go) => showUpdate(go),
  timers = realTimers, session = sessionStore() } = {}) {
  const whenReady = ready || Promise.resolve(reg);
  whenReady.then((r) => { reg = r; }, () => {});
  let since = null, ticker = null, offered = false, firstBuild = null, plain = false;
  const u = {
    /** True once the page has asked the new worker to take over. */
    applying: false,
    waiting() {
      if (since == null) since = timers.now();
      if (!ticker) ticker = timers.setInterval(() => u.tick(), CHECK_MS);
      u.tick();
    },
    tick() {
      if (since == null || u.applying) return;
      let safe = false;
      try { safe = !!safeNow(); } catch { safe = false; }
      if (safe) { u.apply(); return; }
      if (!offered && timers.now() - since >= FALLBACK_MS) { offered = true; offer(() => u.apply()); }
    },
    async apply() {
      if (u.applying) return;
      u.applying = true;
      if (ticker) { timers.clearInterval(ticker); ticker = null; }
      try { await beforeReload(); } catch { /* the reload saves what it can */ }
      if (!plain && reg && reg.waiting) reg.waiting.postMessage({ type: "skip-waiting" });
      else reload();
    },
    /** A plain reload at the next safe moment, not a new version: the
        session ended and the page must go to the login (storage/index.js). */
    reloadWhenSafe() { plain = true; u.waiting(); },
    upgrade() {
      whenReady.then(async (r) => {
        const last = Number(session?.getItem(UPGRADED) || 0);
        if (last && timers.now() - last < AGAIN_MS) return;
        const mark = () => { try { session?.setItem(UPGRADED, String(timers.now())); } catch { /* ignore */ } };
        if (!r) { mark(); u.waiting(); return; }
        if (!r.waiting) await r.update().catch(() => {});
        if (r.waiting) { mark(); u.waiting(); return; }
        const w = r.installing;
        if (w) w.addEventListener("statechange", () => {
          if (w.state === "installed") { mark(); u.waiting(); }
        });
      });
    },
    look() { whenReady.then((r) => { if (r) r.update().catch(() => {}); else u.waiting(); }); },
    build(b) {
      if (!b) return;
      if (firstBuild == null) { firstBuild = b; return; }
      if (b !== firstBuild) { firstBuild = b; u.look(); }
    },
  };
  return u;
}

/**
 * Register the worker and watch for a new version.
 *
 * `beforeReload` is awaited before the page reloads into the new version
 * (the program passes its store's `flush`), so the last answer is saved first.
 * `safeNow` says whether this is a safe moment to do it (#157). Returns the
 * updater (`createUpdater`), or null where there is no worker.
 */
export function startPWA({ beforeReload = async () => {}, safeNow = () => false } = {}) {
  if (!installable()) return null;
  const sw = navigator.serviceWorker;
  const registered = sw.register("sw.js").catch(() => null);
  const updater = createUpdater({ ready: registered, safeNow, beforeReload });
  /* The worker takes over the page in two cases: the very first install
     (clients.claim — nothing to reload, the page already IS that version)
     and after this page asked for the new version. Only the second reloads. */
  sw.addEventListener("controllerchange", () => { if (updater.applying) location.reload(); });

  registered.then((reg) => {
    if (!reg) return;
    linkHead();
    /* A version found on an earlier visit and not yet taken. */
    if (reg.waiting && sw.controller) updater.waiting();
    reg.addEventListener("updatefound", () => {
      const w = reg.installing;
      if (!w) return;
      w.addEventListener("statechange", () => {
        /* With no controller this is the first install, not an update. */
        if (w.state === "installed" && sw.controller) updater.waiting();
      });
    });
    /* The browser looks for a new worker when a page is opened. A tab left
       open all week also looks when it comes back into view, and hourly —
       and at once when the server names a new build (`updater.build`). */
    const look = () => reg.update().catch(() => {});
    document.addEventListener("visibilitychange", () => {
      if (document.visibilityState === "visible") look();
      updater.tick();
    });
    setInterval(look, 60 * 60000);
  });
  return updater;
}

/**
 * The moment as core/safemoment.js judges it, read off the program and the
 * page: what is running, what is on the board, what is open, what is typed.
 * @returns {import("../core/safemoment.js").Moment}
 */
export function momentOf(app) {
  const doc = document;
  const tourOn = !!(app.tour && app.tour.active && app.tour.active());
  const writing = !!(app.writing && doc.getElementById("wr-text"));
  const busy = !!(app.run || app.drill || app.streak || app.duelRun || app.liveRun || app.cur) || tourOn || writing;
  const el = doc.activeElement;
  const isText = (x) => !!x && (x.tagName === "TEXTAREA" || x.isContentEditable ||
    (x.tagName === "INPUT" && /^(text|search|password|email|number|)$/.test(x.type || "")));
  const typed = [...doc.querySelectorAll("#task textarea, #task input[type=text]")].some((x) => x.value && x.offsetParent !== null);
  /* #147: the line Endalaus lota ends with (ui/dom.js `toast`) is that
     session's only summary; it is read before the page may reload. */
  const modal = !!doc.querySelector(".scrim, [role=dialog], #toast");
  const views = [...doc.querySelectorAll("section.view")];
  const open = views.find((v) => !v.hidden);
  return {
    busy, typing: isText(el) || typed, modal,
    hidden: doc.visibilityState === "hidden",
    view: open ? open.id.replace(/^view-/, "") : "",
    board: app.cur ? "question" : app.runDone ? "summary" : doc.querySelector("#task #runstart, #task .picker") ? "picker" : "other",
  };
}

function showUpdate(go) {
  if (document.getElementById("updatebar")) return;
  const bar = document.createElement("div");
  bar.id = "updatebar";
  bar.className = "updatebar";
  bar.setAttribute("role", "status");
  bar.innerHTML = `<button type="button" id="update-go">Ný útgáfa er tilbúin — endurhlaða</button>`;
  document.body.appendChild(bar);
  $("update-go").onclick = () => {
    $("update-go").disabled = true;
    go();
  };
}

/* ---------- a server that cannot be reached ----------

   On a Fallaskóli server the pupil's progress lives on the server. Opened
   offline (from the worker's cache), the program cannot reach it — and the
   start-up used to read "no server answered" as "this is a plain web host"
   and quietly start a separate progress in this browser, which the account
   would never see. Now the program remembers that this address IS a server
   (a mark in this browser, nothing personal in it) and says so instead. */

const MARK = "fallaskoli.server";

export function rememberServer(yes) {
  try { yes ? localStorage.setItem(MARK, "1") : localStorage.removeItem(MARK); }
  catch { /* storage refused: the program then behaves as before */ }
}

export function wasServer() {
  try { return localStorage.getItem(MARK) === "1"; } catch { return false; }
}

/* A server restarting for a deploy is away for 10–30 s; a sleeping machine
   wakes in a few. The card asks again by itself, quickly at first. */
export const OFFLINE_RETRY = [2000, 4000, 8000, 15000, 30000];

/**
 * Ask `probe()` again after each of `delays` until it finds the server
 * (`server: true`, or an answer that is not "nobody there"), then call
 * `onBack()` once. Returns a function that stops it.
 */
export function retryUntilBack({ probe, onBack, delays = OFFLINE_RETRY, timers = realTimers }) {
  let i = 0, timer = null, done = false;
  const next = () => {
    if (done || i >= delays.length) return;
    timer = timers.setTimeout(async () => {
      timer = null;
      let r = null;
      try { r = await probe(); } catch { r = null; }
      if (done) return;
      if (r && (r.server || !r.offline)) { done = true; onBack(); return; }
      next();
    }, delays[i++]);
  };
  next();
  return () => { done = true; if (timer) timers.clearTimeout(timer); };
}

/** The card shown instead of the login or the program. Tries again by
    itself for about a minute (`retryUntilBack`), and when the browser says
    the network is back. */
export function renderOffline({ probe = null } = {}) {
  $("task").innerHTML = `
  <div class="card" id="offline">
    <p class="eyebrow"><span>Ekkert samband</span></p>
    <p>Ekki næst samband við þjóninn. Framvindan þín er geymd þar, svo það
      þarf netsamband til að æfa.</p>
    <p class="gloss">Forritið reynir aftur um leið og netið kemst á.</p>
    <div class="answer"><button class="go" id="offline-retry">Reyna aftur</button></div>
  </div>`;
  $("offline-retry").onclick = () => location.reload();
  addEventListener("online", () => location.reload(), { once: true });
  if (probe) retryUntilBack({ probe, onBack: () => location.reload() });
}
