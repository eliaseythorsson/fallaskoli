/* Málbeiting on the screen: Villuleit (`villur`), Setningasmiðja (`smidja`)
   and Umritun (`umritun`). They register on RENDER as ui/render-more.js's
   do; their builders are tasks/malbeiting.js, their grading core/answer.js.
   Moved out of ui/render.js unchanged (#326). */

import { answer, whyBox, say, SAME_AGAIN, judgeTry } from "./answer-flow.js";
import { describeMark } from "../core/marks.js";
import { normalise } from "../core/grading.js";
import { judge, hideAnswer } from "../core/answer.js";
import { $, esc, fmt, wireKeys, cheer, CHEERS_OK, CHEERS_NO } from "./dom.js";
import { RENDER, enterToSubmit, glossedText, PUNCT, retryRightHTML, RETRY_STILL_MISS, skillTag, structureNote, wordHTML } from "./render.js";

/* ================= 12. Málbeiting ======================================
 *
 * Three questions where the child writes the Icelandic. Builders in
 * tasks/malbeiting.js, grading in core/answer.js; what is graded is always
 * a form BÍN has.
 */

/* ---------- Villuveiðar --------------------------------------------------- */

/* Two sentences, one above the other — no chat, news or game frame.
   After the verdict the text reads as it should: every error shows its right
   form, green if the child fixed it and red if it was missed. An agreement
   error mended at its other end (`g.viaAlt`) keeps its form, and the word the
   child changed is shown as they wrote it, in green. */
function huntTextHTML(t, mark = null, g = null) {
  const h = t.hunt;
  const viaAlt = new Set(g ? g.viaAlt || [] : []);
  const altKeys = new Set();
  h.lines.forEach((ln, li) => ln.toks.forEach((tk, ti) => {
    if (tk.err && tk.err.alt && viaAlt.has(`${li}:${ti}`)) altKeys.add(tk.err.alt.key);
  }));
  const tokHTML = (ln, li) => ln.toks.map((tk, ti) => {
    if (tk.punct) return esc(tk.w);
    const key = `${li}:${ti}`;
    const sp = ti === 0 ? "" : " ";
    let cls = mark ? mark(key, tk) : "";
    let shown = tk.w;
    if (mark && tk.err && !viaAlt.has(key)) shown = tk.right;
    if (mark && altKeys.has(key)) { shown = t.edits[key]; cls = "right"; }
    return `${sp}<span class="huntw ${cls}" data-k="${key}" ${mark ? "" : 'role="button" tabindex="0"'}>${esc(shown)}</span>`;
  }).join("");
  return `<div class="hunt plain">` +
    h.lines.map((ln, li) => `<p class="huntline">${tokHTML(ln, li)}</p>`).join("") + `</div>`;
}

const tokAt = (t, key) => {
  const [li, ti] = key.split(":").map(Number);
  return t.hunt.lines[li].toks[ti];
};

function renderHuntEdits(t) {
  const keys = Object.keys(t.edits);
  $("huntedits").innerHTML = keys.length
    ? keys.map((k) => `<div class="huntedit"><span class="forms">${esc(tokAt(t, k).w)}</span>
        <span class="arrow">→</span>
        <input type="text" data-k="${k}" value="${esc(t.edits[k])}" autocomplete="off"
          autocapitalize="off" spellcheck="false" aria-label="Rétt mynd orðsins ${esc(tokAt(t, k).w)}">
        <button type="button" class="ghost undo" data-k="${k}" title="Hætta við">✕</button></div>`).join("")
    : "";
  document.querySelectorAll("#huntedits input").forEach((inp) => {
    inp.oninput = () => { t.edits[inp.dataset.k] = inp.value; };
    enterToSubmit(inp, () => $("check").click());
  });
  document.querySelectorAll("#huntedits .undo").forEach((b) => {
    b.onclick = () => toggleHunt(t, b.dataset.k);
  });
}

function toggleHunt(t, key) {
  if (t.done) return;
  const el = document.querySelector(`.huntw[data-k="${key}"]`);
  if (key in t.edits) { delete t.edits[key]; el?.classList.remove("sel"); }
  else { t.edits[key] = tokAt(t, key).w; el?.classList.add("sel"); }
  renderHuntEdits(t);
  const inp = document.querySelector(`#huntedits input[data-k="${key}"]`);
  if (inp) { inp.focus(); inp.select(); }
}

/* The instruction under Villuveiðar. Generated sentences carry a planted case
   or agreement error, and say so. A hand-banked item (`hunt.source === "bank"`,
   tasks/malbeiting.js) may hold any kind of error — spelling, word choice,
   word order — so it must not claim "í falli eða samræmi"; it only says there
   is something wrong and what to do about it. */
export function huntHint(t, n) {
  if (t.hunt.source === "bank")
    return `Í setningunum ${n === 1 ? "er ein villa" : `eru ${n} villur, ein í hvorri`}. ` +
      "Finndu orðið sem er rangt, smelltu á það og skrifaðu það rétt.";
  return `Í setningunum ${n === 1 ? "er ein villa" : `eru ${n} villur, ein í hvorri`} í falli eða samræmi.
      Smelltu á orðið sem er rangt og skrifaðu það rétt. Ef tvö orð passa ekki saman
      er nóg að breyta öðru þeirra.`;
}

RENDER.villur = function (app) {
  const t = app.cur;
  const n = t.hunt.errors;
  $("task").innerHTML = `
  <div class="card">
    <p class="eyebrow"><span>Villuveiðar</span>${skillTag(t)}<b data-feature="thyngd">þyngd ${t.lvl}</b></p>
    ${huntTextHTML(t)}
    <p class="gloss">${huntHint(t, n)}</p>
    <div id="huntedits" class="huntedits"></div>
    <div class="keys" id="keys"></div>
    <div class="answer"><button class="go" id="check">Athuga</button></div>
    <div id="verdict"></div>
  </div>`;
  wireKeys();
  renderHuntEdits(t);
  document.querySelectorAll(".huntw").forEach((el) => {
    el.onclick = () => toggleHunt(t, el.dataset.k);
    el.onkeydown = (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); toggleHunt(t, el.dataset.k); } };
  });
  $("check").onclick = () => submitHunt(app);
};

function submitHunt(app) {
  const t = app.cur;
  if (t.done) return;
  const j = judge(t, { edits: t.edits }, app);
  t.done = true;
  const { g, fixed, total: n } = j.detail;
  const xp = j.xp;

  const marked = huntTextHTML(t, (key, tk) => {
    if (tk.err) return g.viaAlt.includes(key) ? "" : g.fixed.includes(key) ? "right" : "missed";
    return g.falseAlarm.includes(key) ? "wrongpick" : "";
  }, g);
  const list = [];
  t.hunt.lines.forEach((ln, li) => ln.toks.forEach((tk, ti) => {
    if (!tk.err) return;
    const key = `${li}:${ti}`;
    const typed = t.edits[key];
    const state = g.fixed.includes(key) ? "✓" : g.wrongFix.includes(key) ? "✗" : "—";
    const alt = tk.err.alt;
    if (alt && g.viaAlt.includes(key)) {
      list.push(`<li><span class="mk ok">✓</span>
        <span class="forms">${esc(alt.w)}</span> → <span class="forms">${esc(t.edits[alt.key])}</span>
        <span class="faint">— þú lagaðir hitt orðið, og það er líka rétt. Hin leiðin:
        <span class="forms">${esc(tk.w)}</span> → <span class="forms">${esc(tk.err.answers[0])}</span>.</span>
        <br><span class="huntwhy">${fmt(tk.err.why)}</span></li>`);
      return;
    }
    list.push(`<li><span class="mk ${state === "✓" ? "ok" : "no"}">${state}</span>
      <span class="forms">${esc(tk.w)}</span> → <span class="forms">${esc(tk.err.answers.slice(0, 2).join(" / "))}</span>
      ${state === "✗" ? ` <span class="faint">(þú skrifaðir ${esc(typed)})</span>` : ""}
      ${state === "✓" && typed && normalise(typed) !== normalise(tk.err.answers[0])
        ? ` <span class="faint">(þú skrifaðir ${esc(typed)}, sem er líka rétt)</span>` : ""}
      <br><span class="huntwhy">${fmt(tk.err.why)}</span>
      ${alt && state !== "✓" && tk.err.altWhy ? `<br><span class="huntwhy">${fmt(tk.err.altWhy)}</span>` : ""}</li>`);
  }));
  const alarmList = g.falseAlarm.map((k) => {
    const tk = tokAt(t, k);
    return `<li><span class="mk no">!</span> <span class="forms">${esc(tk.w)}</span> var rétt —
      þú breyttir því í <span class="forms">${esc(t.edits[k])}</span>.</li>`;
  });
  answer(app, t, j, () => {
    document.querySelector("#task .hunt").outerHTML = marked;
    $("huntedits").innerHTML = "";
    $("verdict").innerHTML = `<div class="verdict ${g.ok ? "ok" : "no"}">${xp ? `<span class="xpop">+${xp} XP</span>` : ""}
    <h3>${g.ok ? cheer(CHEERS_OK) : `Þú lagaðir ${fixed} af ${n} ${n === 1 ? "villu" : "villum"}`}</h3>
    <ul class="huntlist">${list.join("")}${alarmList.join("")}</ul>
    ${g.ok ? "" : `<p class="streakline">Textinn stendur nú réttur. Grænt: villa sem þú lagaðir. Rautt: villa sem stóð eftir. Yfirstrikað: rétt orð sem þú breyttir.</p>`}
    <p class="streakline">Enter fyrir næstu.</p></div>`;
  });
}

/* ---------- Setningasmiðja ------------------------------------------------ */

const cardHTML = (c, state = "") =>
  `<span class="wcard ${state}">${esc(c.text)}${c.tags.length
    ? `<small>${c.tags.map((x) => fmt(x)).join(", ")}</small>` : ""}</span>`;

RENDER.smidja = function (app) {
  const t = app.cur;
  $("task").innerHTML = `
  <div class="card">
    <p class="eyebrow"><span>Setningasmiðja</span>${skillTag(t)}<b data-feature="thyngd">þyngd ${t.lvl}</b></p>
    <div class="wcards">${t.cards.map((c) => cardHTML(c)).join('<span class="wdash">–</span>')}</div>
    <p class="gloss">Búðu til eina setningu úr orðunum, í þessari röð. Beygðu hvert orð svo það passi
      í setninguna. Tíð sagnarinnar og tala nafnorðanna standa á spjöldunum; fallið þarft þú að finna.</p>
    <div class="answer">
      <input type="text" id="ans" autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="skrifaðu setninguna…">
      <button class="go" id="check">Athuga</button></div>
    <div class="keys" id="keys"></div><div id="verdict"></div>
  </div>`;
  wireKeys();
  const inp = $("ans");
  inp.focus();
  enterToSubmit(inp, () => submitWorkshop(app));
  $("check").onclick = () => submitWorkshop(app);
};

function submitWorkshop(app) {
  const t = app.cur;
  const val = $("ans").value;
  if (!val.trim() || t.done) return;
  const response = { text: val };
  const j = judgeTry(app, t, response);
  if (j.verdict === "same") return say(t, SAME_AGAIN);
  if (j.pending) return;
  const draw = () => drawWorkshop(app, t, j);
  /* The cards whose word is not
     right go red, and that is all — not the form, not the case. The pupil
     then writes those forms from nothing, as in a cloze's second try. */
  const { g, right, total } = j.detail;
  answer(app, t, j, draw, {
    response, why: "",
    prompt: "Lagaðu orðin á rauðu spjöldunum og skrifaðu setninguna aftur.",
    note: `<div class="why"><b>athugið</b>Þú beygðir ${right} af ${total} orðum rétt.${g.extra.length
      ? ` Þetta átti ekki heima í setningunni: ${g.extra.map(esc).join(", ")}.` : ""}</div>`,
    inputs: [$("ans")],
    onMiss: () => { document.querySelector("#task .wcards").innerHTML = t.cards.map((c, k) =>
      cardHTML(c, !c.fixed && !g.per[k].ok ? "wrongpick" : "")).join('<span class="wdash">–</span>'); },
  });
}

function drawWorkshop(app, t, j) {
  t.done = true;
  const { g, right, total } = j.detail;
  const ok = j.ok, xp = j.xp;
  $("ans").disabled = true;
  document.querySelector("#task .wcards").innerHTML = t.cards.map((c, k) =>
    cardHTML(c, c.fixed ? "" : g.per[k].ok ? "right" : "wrongpick")).join('<span class="wdash">–</span>');
  const model = t.answers[0];
  const misses = t.cards.map((c, k) => (!c.fixed && !g.per[k].ok)
    ? `<li><span class="forms">${esc(c.text)}</span> → <span class="forms">${esc(c.answers.slice(0, 2).join(" / "))}</span>
       ${g.per[k].misformed ? `<span class="faint">(þú skrifaðir <span class="forms">${esc(g.per[k].typed)}</span> — rangt beygt)</span>` : ""}
       <span class="faint">${fmt(describeMark(c.m, c.e && ["kk", "kvk", "hk"].includes(c.e.c) ? "nafnorð" : null))}</span></li>` : "").join("");
  const slips = g.per.filter((p) => p.ok && p.slip);
  const head = ok && j.retry ? retryRightHTML(xp)
    : `${xp ? `<span class="xpop">+${xp} XP</span>` : ""}
    <h3>${ok ? cheer(CHEERS_OK) : `Þú beygðir ${right} af ${total} orðum rétt`}</h3>`;
  $("verdict").innerHTML = `<div class="verdict ${ok ? "ok" : "no"}">${head}
    <p>${ok && g.inOrder && !j.retry ? "" : "Rétt: "}<b>${esc(model)}</b></p>
    ${ok && !g.inOrder ? `<p class="streakline">Öll orðin eru rétt beygð. Röðin hér að ofan er sú sem spjöldin sýndu.</p>` : ""}
    ${misses ? `<ul class="huntlist">${misses}</ul>` : ""}
    ${slips.length ? `<p class="streakline">Gáðu að broddunum: ${slips.map((p) => `<span class="forms">${esc(p.typed)}</span> → <span class="forms">${esc(p.form)}</span>`).join(", ")}</p>` : ""}
    ${g.extra.length ? `<p class="streakline">Þetta átti ekki heima í setningunni: ${g.extra.map(esc).join(", ")}.</p>` : ""}
    ${whyBox(structureNote(t.s), "bygging")}
    ${ok && j.retry ? RETRY_STILL_MISS : ""}
    <p class="streakline">Enter fyrir næstu.</p></div>`;
}

/* ---------- Umritun ------------------------------------------------------- */

RENDER.umritun = function (app) {
  const t = app.cur;
  /* Some kinds show something other than the bank sentence — a
     passive (`from`), two sentences to join (`lines`), a quotation. */
  const shown = t.lines ? t.lines.map((l, k) => glossedText(l, t.linesTok && t.linesTok[k])).join("<br>")
    : t.from ? glossedText(t.from, t.fromTok) : t.s.tok.map((tok, j) => {
    if (PUNCT.has(tok.w)) return tok.w;
    const sp = j === 0 ? "" : " ";
    const inside = t.focus && j >= t.focus.from && j <= t.focus.to;
    return sp + (inside ? `<span class="clausemark">${wordHTML(tok)}</span>` : wordHTML(tok));
  }).join("");
  $("task").innerHTML = `
  <div class="card">
    <p class="eyebrow"><span>${esc(t.title || "Umritun · " + (TRANSFORM_NAME[t.kind] || ""))}</span>${skillTag(t)}<b data-feature="thyngd">þyngd ${t.lvl}</b></p>
    <p class="sentence">${shown}</p>
    <p class="gloss">${fmt(t.instruction)}</p>
    <div class="answer">
      <input type="text" id="ans" autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="${esc(t.placeholder || "skrifaðu alla setninguna…")}">
      <button class="go" id="check">Athuga</button>
      <button class="ghost" id="hint">Vísbending</button></div>
    <div class="keys" id="keys"></div><div id="verdict"></div>
  </div>`;
  wireKeys();
  const inp = $("ans");
  inp.focus();
  enterToSubmit(inp, () => submitTransform(app));
  $("check").onclick = () => submitTransform(app);
  $("hint").onclick = () => {
    t.hinted = true;
    $("hint").disabled = true;
    $("verdict").innerHTML = `<div class="verdict neutral"><h3>Vísbending</h3>
      <p>${fmt(t.hint || TRANSFORM_HINT[t.kind] || "")}</p>
      <p class="streakline">Vísbending gefur helmingi minna XP — hún telst ekki sem villa.</p></div>`;
  };
};

const TRANSFORM_NAME = {
  past: "þátíð", plural: "fleirtala", passive: "þolmynd",
  igaer: "Í gær …", amorgun: "Á morgun …",
  active: "germynd", question: "spurning", join: "tenging", indirect: "óbein ræða",
};
const TRANSFORM_HINT = {
  past: "Finndu sagnirnar sem beygjast í persónu og settu þær í þátíð. Annað breytist ekki.",
  plural: "Frumlagið fer í fleirtölu. Hvaða orð laga sig að því? Sögnin gerir það alltaf, og lýsingarorð eða fornöfn sem standa með því.",
  passive: "Andlagið verður frumlag og stendur fremst. Svo koma *vera*, í sömu tíð og sögnin var, og lýsingarháttur þátíðar.",
  igaer: "Í fullyrðingarsetningu er sögnin sem beygist í öðru sæti. Ef *Í gær* er fremst, hvar lendir þá frumlagið? Og í hvaða tíð er sögnin?",
  amorgun: "Í fullyrðingarsetningu er sögnin sem beygist í öðru sæti. Ef *Á morgun* er fremst, hvar lendir þá frumlagið? Um framtíð notum við oftast nútíð.",
  active: "Hver gerði það? Sá sem stendur á eftir *af* verður frumlag og fer í nefnifall. Sögnin beygist sjálf, í sömu tíð og *er* eða *var*.",
  question: "Í já/nei-spurningu kemur sögnin fremst og frumlagið strax á eftir. Annað stendur óbreytt.",
  join: "Á eftir aukatengingu (*þegar, ef, áður en* …) stendur frumlagið á undan sögninni. Ef aukasetningin er fremst kemur sögnin í aðalsetningunni strax á eftir henni.",
  indirect: "Byrjaðu á *… að* og slepptu gæsalöppunum. Sögnin fer í viðtengingarhátt, og *ég* verður sá sem talaði.",
};

/** The model answer with the words that differ from the original in bold. */
function changedHTML(model, original) {
  const orig = new Set(normalise(original).split(" "));
  return model.split(" ").map((w) =>
    orig.has(normalise(w)) ? esc(w) : `<b>${esc(w)}</b>`).join(" ");
}

function submitTransform(app) {
  const t = app.cur;
  const val = $("ans").value;
  if (!val.trim() || t.done) return;
  const response = { text: val, hinted: !!t.hinted };
  const j = judgeTry(app, t, response);
  if (j.verdict === "same") return say(t, SAME_AGAIN);
  if (j.pending) return;
  if (j.ok === false) (t.tries ||= []).push({ typed: val });
  const draw = () => drawTransform(app, t, j, val);
  /* The rule is the kind's own (the hint's text), and the note on
     what this rewrite got wrong (`transformNote`) — not `t.why`, which
     explains the answer by quoting it. */
  answer(app, t, j, draw, {
    response, why: t.hint || TRANSFORM_HINT[t.kind] || "", label: "regla",
    note: j.detail.note ? `<div class="why"><b>athugið</b>${fmt(hideAnswer(j.detail.note, t))}</div>` : "",
    inputs: [$("ans")], lock: [$("hint")],
  });
}

function drawTransform(app, t, j, val) {
  const { slip, short } = j.detail;
  /* Right, but unusual in everyday speech (`t.odd`, Sameina og skipta): the
     pupil's own sentence is shown, and the note under it holds the usual
     one — so the model is not printed a second time. */
  const odd = !!j.detail.unusual;
  const ok = j.ok, xp = j.xp;
  t.done = true;
  $("ans").disabled = true;
  $("hint").disabled = true;
  const model = t.model || t.answers[0];
  /* Issue #29: an answer that is not on the list of an open task (`t.open`,
     Sameina og skipta). Not right, not wrong, and said so: the model beside
     what the pupil wrote, and the other answers the list holds. */
  if (j.verdict === "unjudged") {
    const others = t.answers.filter((a) => a !== model).slice(0, 3);
    $("verdict").innerHTML = `<div class="verdict neutral">
    <h3>Berðu svarið saman við fyrirmyndina</h3>
    <p>Þú skrifaðir <span class="forms">${esc(val.trim())}</span>${/[.?!]$/.test(val.trim()) ? "" : "."}</p>
    <p>Fyrirmynd: <b>${esc(model)}</b></p>
    ${others.length ? `<p class="streakline">Líka rétt: ${others.map((a) => `<span class="forms">${esc(a)}</span>`).join(" · ")}</p>` : ""}
    ${j.detail.note ? `<p class="streakline">${fmt(j.detail.note)}</p>` : ""}
    <p class="streakline">Forritið þekkir ekki þetta svar og getur ekki metið það. Það telst hvorki rétt né rangt.</p>
    ${whyBox(t.why)}
    <p class="streakline">Enter fyrir næstu.</p></div>`;
    return;
  }
  const other = t.kind === "passive"
    ? `<p class="streakline">${fmt("Gerandinn (*af* …) má fylgja eða falla brott: hvort tveggja er rétt.")}</p>` : "";
  /* After a second try, every sentence the pupil wrote that was wrong. */
  const wrote = t.retried ? (t.tries || []).map((x) => x.typed.trim()) : [val.trim()];
  const head = ok && j.retry ? retryRightHTML(xp)
    : `${xp ? `<span class="xpop">+${xp} XP</span>` : ""}
    <h3>${ok ? (slip ? "Rétt — en gáðu að broddunum" : cheer(CHEERS_OK)) : cheer(CHEERS_NO)}</h3>`;
  $("verdict").innerHTML = `<div class="verdict ${ok ? (slip ? "near" : "ok") : "no"}">${head}
  ${ok && !slip && !short && !j.retry && !odd ? "" : wrote.map((w) => `<p>Þú skrifaðir <span class="forms">${esc(w)}</span>${/[.?!]$/.test(w) ? "" : "."}</p>`).join("")}
  ${ok && j.retry && (slip || short || odd) ? `<p>Seinna svarið: <span class="forms">${esc(val.trim())}</span></p>` : ""}
  ${odd ? "" : `<p>${ok && !slip ? "" : "Rétt: "}${changedHTML(model, t.from || t.s.t)}</p>`}
  ${j.detail.note ? `<p class="streakline">${fmt(j.detail.note)}</p>` : ""}
  ${short ? `<p class="streakline">${fmt("Afgangurinn af setningunni breytist ekki, svo það er í lagi að sleppa honum.")}</p>` : ""}
  ${other}
  ${whyBox(t.why)}
  ${ok && j.retry ? RETRY_STILL_MISS : ""}
  <p class="streakline">Enter fyrir næstu.</p></div>`;
}
