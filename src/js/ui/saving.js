/* The quiet line about saving (#157).
 *
 * A deploy makes the server unreachable for 10–30 s. The pupil is told
 * nothing about that: the answers are kept on the device and sent when the
 * server is back (storage/index.js). Only when saving has failed for about a
 * minute does one quiet line say so, and it goes as soon as a write succeeds.
 * Not a warning and not a button: there is nothing for the pupil to do. */

export const QUIET_AFTER = 60000;
export const QUIET_TEXT = "Svörin þín eru geymd í tækinu og verða vistuð um leið og samband næst.";
/* A save the server will never take (413/400): said at once, plainly. The
   answers stay on the device. */
export const REFUSED_TEXT = "Ekki tókst að vista framvinduna. Svörin eru geymd í tækinu — láttu umsjónarmanninn vita.";

function showLine(text = QUIET_TEXT) {
  if (typeof document === "undefined") return;
  const old = document.getElementById("savebar");
  if (old) { old.textContent = text; return; }
  const bar = document.createElement("div");
  bar.id = "savebar";
  bar.className = "savebar";
  bar.setAttribute("role", "status");
  bar.textContent = text;
  document.body.appendChild(bar);
}
function hideLine() {
  if (typeof document !== "undefined") document.getElementById("savebar")?.remove();
}

const realTimers = { setTimeout: (f, ms) => setTimeout(f, ms), clearTimeout: (id) => clearTimeout(id),
  now: () => Date.now() };

/**
 * The store's `onStatus` handler: `{ unsaved, since }` in, the line out — but
 * only once `since` is QUIET_AFTER old and saving still fails.
 */
export function createQuietLine({ timers = realTimers, show = showLine, hide = hideLine } = {}) {
  let timer = null, on = false;
  return function status({ unsaved, since, problem = null }) {
    if (unsaved && problem === "refused") {
      if (timer) { timers.clearTimeout(timer); timer = null; }
      on = true; show(REFUSED_TEXT);
      return;
    }
    if (!unsaved) {
      if (timer) { timers.clearTimeout(timer); timer = null; }
      if (on) { on = false; hide(); }
      return;
    }
    if (on || timer) return;
    const wait = Math.max(0, (since ?? timers.now()) + QUIET_AFTER - timers.now());
    timer = timers.setTimeout(() => { timer = null; on = true; show(QUIET_TEXT); }, wait);
  };
}
