/* Námsleiðin in the teacher's part of Skólastofan (#285, spec #278 section 6).

   One line per pupil of the group who is on Námsleiðin — "Kynningaráfangi 7 af 19 ·
   Næst: Sagnorð", the line of the pupil's own map — and beside it what a
   teacher or guardian can decide for that pupil:

     Færa flokk fremst            one flokkur comes next, as soon as it can
                                  (for one pupil, or for the whole group at
                                  once); the question says in which sitting
                                  ("í kynningaráfanga N", core/guide-control.js
                                  `frontSays`), before anything is sent
     Opna allt                    everything open for a pupil who does not
                                  need the guide
     Setja aftur á Námsleiðina    for a pupil for whom everything is open,
                                  whoever opened it. It HOLDS: the pupil
                                  cannot open everything again until a
                                  teacher or guardian lifts it
     Leyfa nemandanum að velja    only for a pupil put back: the way back
     sjálfur aftur                is lifted, and the pupil's own "Opna allt
                                  efni núna" is offered again (the owner's D6)

   Every control ASKS before anything is sent: the row unfolds a question
   with its own "Já, …" and "Hætta við" (no `confirm()`: a hosted page runs
   in a frame where dialogs are ignored).

   A pupil with no record of the guide has no row, and when nobody in the
   group has one the whole section is empty: the page is then exactly as it
   was before the guide existed. What is shown of a pupil is what the server
   sent (server/guidecontrol.mjs): the line, whether everything is open, the
   flokkur in front. No day, and never anything the pupil wrote.

   Which controls are shown comes from the server too (`may`). The server
   has one role for the adult of a group, so a class's teacher and a
   family's guardian see the same four.

   The words are TEXTS.control.teacher (core/guide-tuning.js). The page is
   built with elements, never from strings. */

import { $ } from "./dom.js";
import { TEXTS } from "../core/guide-tuning.js";
import { fillText, fillCount } from "../core/guide.js";
import { FRONT_SKILLS, skillName, frontSays } from "../core/guide-control.js";

const T = TEXTS.control.teacher;

/** An element: `class`, `text`, `on<event>`, else an attribute. */
function h(tag, attrs = {}, ...kids) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (v == null || v === false) continue;
    if (k === "class") el.className = v;
    else if (k === "text") el.textContent = v;
    else if (k.startsWith("on")) el.addEventListener(k.slice(2), v);
    else el.setAttribute(k, v === true ? "" : String(v));
  }
  for (const kid of kids) if (kid) el.append(kid);
  return el;
}

const QUESTION = { front: T.askFront, back: T.askBack, open: T.askOpen, free: T.askFree };
const YES = { front: T.yesFront, back: T.yesBack, open: T.yesOpen, free: T.yesFree };
const NAME = { front: T.doFront, back: T.doBack, open: T.doOpen, free: T.doFree };

/** The list of flokkar, "none" first. @param {?string} chosen @param {string} label */
function skillPicker(chosen, label) {
  const sel = h("select", { "aria-label": label, class: "tgd-pick" },
    h("option", { value: "", text: T.noFront }),
    ...FRONT_SKILLS.map((id) => h("option", { value: id, text: skillName(id) })));
  sel.value = chosen || "";
  return sel;
}

/**
 * The section, as an element; null when no pupil of the group has a record.
 *
 * @param {{ may?: string[], pupils: Array<{ id: string, name: string, guide: ?{ on: boolean, opened: boolean,
 *           line: string, front: ?string, n: number, held?: boolean, lands?: Record<string, number> } }> }} data   what GET /teacher/guide answered
 * @param {(form: { pupil?: string, all?: true, action: string, skill?: ?string }) => void} act
 *   called when a decision has been confirmed
 * @param {?(who: string) => Promise<any[]>} [landsOf]  where each flokkur would come if moved
 *   to the front, asked for only when the picker opens (the owner's D14): `who` is a pupil id
 *   or "all"; resolves to the pupils as GET /teacher/guide?lands= answers them
 * @returns {?HTMLElement}
 */
export function teacherGuideView(data, act, landsOf = null) {
  const rows = (data.pupils || []).filter((p) => p.guide);
  if (!rows.length) return null;
  const may = new Set(data.may || []);
  let openAsk = null;

  /** Unfold the question under a row (one at a time). */
  const ask = (host, action, name, form, chosen) => {
    if (openAsk) openAsk.replaceChildren();
    openAsk = host;
    const pick = action === "front" ? skillPicker(chosen, T.pick) : null;
    const text = form.all ? T.askFrontAll : fillText(QUESTION[action], { name });
    const close = () => { host.replaceChildren(); openAsk = null; };
    const yes = h("button", { type: "button", class: "go small tgd-yes", text: YES[action],
      onclick: () => { close(); act({ ...form, action, ...(pick ? { skill: pick.value || null } : {}) }); } });
    const no = h("button", { type: "button", class: "ghost small tgd-no", text: T.cancel, onclick: close });
    /* Where the flokkur chosen will really come, said before anything is
       sent (review N4), and again whenever the choice changes. */
    const land = pick ? h("p", { class: "sub tgd-land", "aria-live": "polite" }) : null;
    const say = () => {
      if (!pick || !land) return;
      const who = form.all ? rows : rows.filter((p) => p.id === form.pupil);
      land.textContent = frontSays(pick.value || null, who, { all: !!form.all });
    };
    if (pick) {
      pick.addEventListener("change", say);
      say();
      /* Worked out on the server only now, for whom the question is about. */
      const who = form.all ? "all" : form.pupil;
      const missing = (form.all ? rows : rows.filter((p) => p.id === form.pupil)).some((p) => p.guide.on && !p.guide.lands);
      if (landsOf && who && missing) {
        landsOf(who).then((pupils) => {
          for (const q of pupils || []) {
            const row = rows.find((p) => p.id === q.id);
            if (row && q.guide && q.guide.lands) row.guide.lands = q.guide.lands;
          }
          if (land && land.isConnected) say();
        }).catch(() => {});
      }
    }
    host.replaceChildren(h("p", { class: "tgd-q", text }),
      h("div", { class: "tgd-answer" }, pick, yes, no), land);
    (pick || no).focus();
  };

  const control = (action, host, name, form, chosen) => h("button", { type: "button", class: "ghost small",
    "data-act": action, text: form.all ? T.doFrontAll : NAME[action],
    /* Its question is about this pupil: said for a screen reader, whose
       list of buttons would otherwise read "Opna allt" once per pupil. */
    "aria-label": form.all ? null : `${NAME[action]}: ${name}`,
    onclick: () => ask(host, action, name, form, chosen) });

  const list = h("ul", { class: "tgd-list" }, ...rows.map((p) => {
    const g = p.guide;
    const host = h("div", { class: "tgd-ask" });
    const form = { pupil: p.id };
    return h("li", { class: `tgd-row${g.on ? "" : " is-open"}`, "data-pupil": p.id },
      h("div", { class: "tgd-who" },
        h("b", { class: "tgd-name", text: p.name }),
        h("span", { class: "tgd-line", text: g.line }),
        g.front ? h("span", { class: "tgd-front", text: fillText(T.front, { skill: skillName(g.front) }) }) : null),
      h("div", { class: "tgd-acts" },
        g.on && may.has("front") ? control("front", host, p.name, form, g.front) : null,
        g.on && may.has("open") ? control("open", host, p.name, form) : null,
        g.opened && may.has("back") ? control("back", host, p.name, form) : null,
        g.held && may.has("free") ? control("free", host, p.name, form) : null),
      host);
  }));

  const allHost = h("div", { class: "tgd-ask" });
  return h("section", { class: "tgd", "aria-labelledby": "tgd-h" },
    h("h3", { class: "sec2", id: "tgd-h", text: T.heading }),
    h("p", { class: "sub", text: T.intro }),
    list,
    may.has("front") ? h("div", { class: "tgd-all" }, control("front", allHost, "", { all: true }), allHost) : null,
    h("div", { class: "tgd-msg", id: "tc-guide-msg", role: "status" }));
}

/** Draw the section into `#tc-guide` (ui/teacher.js) and wire it. */
export async function drawTeacherGuide(app, group) {
  const box = $("tc-guide");
  if (!box || !app.server || !app.server.teacherGuide) return;
  const say = (text, kind) => {
    const msg = $("tc-guide-msg");
    if (msg) msg.replaceChildren(h("div", { class: `verdict ${kind}` }, h("p", { text })));
  };
  const draw = (data) => {
    const view = teacherGuideView(data, async (form) => {
      try {
        const r = await app.server.setTeacherGuide({ group, ...form });
        draw({ ...data, pupils: r.pupils });
        say(!r.changed ? T.unchanged : form.all ? fillCount(r.changed, T.changedAllOne, T.changedAll, { n: r.changed }) : T.changed, "good");
      } catch (e) { say(e.message, "bad"); }
    }, async (who) => (await app.server.teacherGuide(group, who)).pupils);
    box.replaceChildren(...(view ? [view] : []));
  };
  let data;
  try { data = await app.server.teacherGuide(group); }
  catch { box.replaceChildren(); return; }
  draw(data);
}
