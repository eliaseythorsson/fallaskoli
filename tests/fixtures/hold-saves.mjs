/* Loaded with `node --import` into a real server by tests/server/shutdown.test.js
   (#220): holds every write of a pupil's progress file at its rename — the
   last step of server/store.mjs `writeAtomic` — so that a save is still in
   hand when the test sends the signal.

   HOLD_SAVES_MS: how long each is held; "forever" for a handler that never
   ends. The server writes "hold-saves: held" to stderr when one is reached. */
import fs from "node:fs/promises";

const hold = process.env.HOLD_SAVES_MS;
const rename = fs.rename;
fs.rename = async (from, to) => {
  if (hold && /[\\/]states[\\/][^\\/]+\.json$/.test(String(to))) {
    process.stderr.write("hold-saves: held\n");
    await new Promise((r) => { if (hold !== "forever") setTimeout(r, Number(hold)); });
  }
  return rename(from, to);
};
