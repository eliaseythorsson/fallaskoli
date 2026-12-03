/* A stand-in for server/greynir_worker.py in tests (tests/server/writing.test.js):
   the same line protocol, no Python, one text at a time as the real worker
   reads them. Remarks on the word "skólan"; a text containing "SOFÐU" is
   never answered and holds the worker for 10 s, as a runaway parse does (the
   timeout); "BÍDDU" is answered after 200 ms of work (#172); "HRUNDU" kills
   the worker (a crash). "hestana" gets the remark the real worker makes on
   *Ég sá hestana*, facts and all, which the veto drops (#134); "Þeir hjálpuðu
   hvor öðrum." gets the "could not parse" the veto passes on as a neutral
   note (#195). Run with node,
   as FALLASKOLI_WRITING_PYTHON=node. */
import readline from "node:readline";

process.stdout.write(JSON.stringify({ ready: true }) + "\n");
const rl = readline.createInterface({ input: process.stdin });
rl.on("line", (line) => {
  let req;
  try { req = JSON.parse(line); } catch { return; }
  const text = String(req.text || "");
  const hold = (ms) => Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, ms);
  if (text.includes("SOFÐU")) { hold(10_000); return; }
  if (text.includes("HRUNDU")) process.exit(1);
  if (text.includes("BÍDDU")) hold(200);
  const annotations = [];
  let at = text.indexOf("skólan");
  while (at >= 0) {
    if (text[at + 6] !== "n") annotations.push({ start: at, end: at + 6, code: "N4NN-END",
      msg: "Stafsetningarvilla: 'skólan' -> 'skólann'", detail: null, suggest: "skólann" });
    at = text.indexOf("skólan", at + 1);
  }
  const h = text.indexOf("hestana");
  if (h >= 0) annotations.push({ start: h, end: h + 7, quote: "hestana", code: "N4NN-END",
    msg: "Stafsetningarvilla: 'hestana' -> 'hestanna'", detail: null, suggest: "hestanna",
    facts: { word: "hestana", forms: ["hestur|ÞFFTgr"], suggest: ["hestur"], known: true, parsed: "hestur", ngram: [0, 0] } });
  /* GreynirCorrect's "could not parse" over the sentence (#195), as the
     real worker sends it for *hvor öðrum*. */
  const hv = text.indexOf("Þeir hjálpuðu hvor öðrum.");
  if (hv >= 0) annotations.push({ start: hv, end: hv + 25, quote: "Þeir hjálpuðu hvor öðrum.", code: "E001",
    msg: "Ekki tókst að þátta setningu; mögulega felst villa í henni", detail: "Þáttun brást í kringum 4. tóka",
    suggest: null, facts: null });
  annotations.push({ start: 9999, end: 10000, code: "X", msg: "utan textans" });
  process.stdout.write(JSON.stringify({ id: req.id, sentences: text.split(". ").length, annotations }) + "\n");
});
