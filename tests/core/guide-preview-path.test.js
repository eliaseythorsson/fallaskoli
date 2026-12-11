/* The administrator's preview of Námsleiðin (Stillingar → Forskoða
   Námsleiðina) stands a throwaway pupil at a point of the path
   (core/guide-control.js `throwawayPupil`), built by marking the record. A
   pupil gets there by playing the sittings. If the two drift, the owner tunes
   the guide against a path no pupil gets (#308).

   Here a pupil plays every guided sitting of years 8, 9 and 10 through the
   real chooser (tests/guide-sim.js: core/today.js `planSitting`, the session,
   core/guide-record.js `noteSession`), and after each step the preview at
   the same point must agree: the same question types met, the same next
   sitting, the same "Áfangi N af M". */
import { test } from "node:test";
import assert from "node:assert/strict";
import { guidePupil, sitting, nextDay } from "../guide-sim.js";
import { throwawayPupil } from "../../src/js/core/guide-control.js";
import { standing, metTypes } from "../../src/js/core/guide-record.js";
import { fullPolicy } from "../../src/js/core/state.js";

const where = (S, day) => {
  const st = standing(S, fullPolicy(S), day);
  return { met: [...metTypes(S)].sort(), next: st.next ? st.next.sitting.id : null, n: st.n, m: st.m };
};

for (const year of [8, 9, 10]) {
  test(`year ${year}: the preview stands where a pupil who played the sittings stands, at every step`, () => {
    const p = guidePupil(year);
    let steps = 0;
    for (;;) {
      const played = where(p.S, p.day);
      const preview = where(throwawayPupil(year, steps, p.day).S, p.day);
      assert.deepEqual(preview, played, `year ${year}, after ${steps} sittings`);
      if (!played.next) break;
      assert.ok(sitting(p), `year ${year}: sitting ${steps + 1} could be played`);
      nextDay(p);
      steps++;
      assert.ok(steps <= 60, "the guided part ends");
    }
    assert.ok(steps > 10, `year ${year}: a whole path was walked (${steps} sittings)`);
  });
}
