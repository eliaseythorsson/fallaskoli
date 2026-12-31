// @ts-check
/* Administration from the command line.
 *
 * There is an admin page inside the program, but the first account cannot be
 * created there — creating a user requires somebody to be logged in, and at the
 * start nobody is. This is that somebody.
 *
 *   node server/admin.mjs nyr <username> --umsjon
 *   node server/admin.mjs nyr <username> --umsjon --lesa-lykilord   < password
 *   node server/admin.mjs nyr <username> --16
 *   node server/admin.mjs nyr <username> --forsja="Nafn foreldris"
 *   node server/admin.mjs listi
 *   node server/admin.mjs fjoldi
 *   node server/admin.mjs opna <username>
 *   node server/admin.mjs loka <username>
 *   node server/admin.mjs lykilord <username>
 *
 * The admin page does all of this too (Umsjón → Nýr notandi), and
 * this tool is needed for exactly two things: the very first account, and
 * getting back in when the administrator's own password is lost.
 *
 * A learner's account needs to say who consented to it: `--16` (the user is
 * sixteen or older and answers for themselves) or `--forsja="..."` (the
 * parent or guardian who agreed). See docs/PRIVACY.md.
 *
 * The subcommands and the printed output stay in Icelandic: this is a tool for
 * whoever runs the server, not developer documentation.
 *
 * `nyr` and `lykilord` GENERATE the password and print it once. That is
 * deliberate: a password somebody picks in a hurry for a child ends up being
 * "1234", and a password printed once gets written down and kept.
 *
 * One exception, for one case: `--lesa-lykilord` with `nyr … --umsjon`. The
 * GitHub workflow "Set up website (once)" creates the first administrator
 * account with a password chosen beforehand and kept as the GitHub secret
 * ADMIN_PASSWORD — because whatever that workflow prints lands in a public
 * log. The password comes on standard input (the first line), never as an
 * argument a process list or a log could show, must pass `passwordProblem`,
 * and is not printed. It is refused for a learner, and from a terminal, where
 * the typing would be on the screen.
 *
 * A printed password is handed over, so the account is marked to choose its
 * own at the first login (#273). `--prufa` leaves that mark off, for the test
 * accounts that scripts/test-together.sh makes and keeps in a list.
 *
 * `fjoldi` prints how many accounts there are and nothing else: the same
 * workflow asks it whether an administrator still has to be made, without a
 * single username in its log.
 */

import path from "node:path";
import { fileURLToPath } from "node:url";
import { createStore } from "./store.mjs";
import { hashPassword, newId, makePassword, passwordProblem } from "./auth.mjs";
import { PRIVACY_VERSION } from "./privacy.mjs";
import { dropPrivileges } from "./privs.mjs";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const DATA_DIR = process.env.FALLASKOLI_DATA || path.join(HERE, "data");
/* Before a single file is touched: become the user the server runs as. */
await dropPrivileges(DATA_DIR);
const store = createStore(DATA_DIR);
await store.init();

const [cmd, name, ...flags] = process.argv.slice(2);
const users = structuredClone(await store.users());   // edited below: the store's own copy is frozen
const find = (n) => users.find((u) => u.username === String(n || "").toLowerCase());

async function setPassword(user, pw = makePassword()) {
  const { salt, hash } = await hashPassword(pw);
  user.salt = salt; user.hash = hash;
  return pw;
}

/* The first line of standard input, for `--lesa-lykilord`. It does not wait
   for the end of the input — over `fly ssh console` that can be slow to come —
   only for the line's end, and it gives up on anything longer than a
   password. */
async function passwordFromStdin() {
  let text = "";
  process.stdin.setEncoding("utf8");
  for await (const chunk of process.stdin) {
    text += chunk;
    if (text.includes("\n") || text.length > 1024) break;
  }
  return text.split(/\r?\n/)[0];
}

if (cmd === "nyr") {
  if (!name) { console.error("vantar notandanafn"); process.exit(1); }
  if (find(name)) { console.error("notandanafnið er þegar til"); process.exit(1); }
  const admin = flags.includes("--umsjon") || flags.includes("--admin");
  /* Two at most: the one who runs it, and one who can get back in when the
     first has lost the password. */
  if (admin && users.filter((u) => u.role === "admin").length >= 2) {
    console.error("Tveir umsjónarreikningar eru þegar til. Þeir eiga ekki að vera fleiri.");
    process.exit(1);
  }
  const over16 = flags.includes("--16");
  const guardian = (flags.find((f) => f.startsWith("--forsja=")) || "").slice(9).trim();
  if (!admin && !over16 && guardian.length < 3) {
    console.error(`Hver samþykkti aðganginn?
  --16                     notandinn er 16 ára eða eldri og samþykkir sjálfur
  --forsja="Nafn"          foreldri eða forsjáraðili sem samþykkti`);
    process.exit(1);
  }
  /** @type {string|null} */
  let chosen = null;
  if (flags.includes("--lesa-lykilord")) {
    if (!admin) { console.error("--lesa-lykilord er aðeins fyrir umsjónarreikning (--umsjon)."); process.exit(1); }
    if (process.stdin.isTTY) {
      console.error("--lesa-lykilord les lykilorðið úr stdin, ekki af lyklaborði: þá sæist það á skjánum.");
      process.exit(1);
    }
    chosen = await passwordFromStdin();
    if (!chosen) { console.error("Ekkert lykilorð barst á stdin."); process.exit(1); }
    const problem = passwordProblem(chosen);
    if (problem) { console.error(problem); process.exit(1); }
  }
  /** @type {import("./types").Account} */
  const user = {
    id: newId(), username: String(name).toLowerCase(), name: String(name),
    role: admin ? "admin" : "learner", status: "active", group: "default",
    created: new Date().toISOString(), lastSeen: new Date().toISOString().slice(0, 10),
    ...(admin ? {} : { consent: {
      by: over16 ? "self" : guardian, over16, at: new Date().toISOString(),
      how: "admin", notice: PRIVACY_VERSION } }),
  };
  const pw = await setPassword(user, chosen ?? undefined);
  /* A password this prints is handed over: the user chooses their own at the
     first login (#273). One they typed in themselves (--lesa-lykilord) is theirs. */
  if (!chosen && !flags.includes("--prufa")) user.mustChange = true;
  users.push(user);
  await store.saveUsers(users);
  console.log(`Búinn til: ${user.username}  (${user.role})`);
  if (chosen) {
    console.log("Lykilorðið er það sem þú valdir.");
  } else {
    console.log(`Lykilorð:  ${pw}`);
    console.log("Skrifaðu það niður — það birtist ekki aftur.");
    if (user.mustChange) console.log("Við fyrstu innskráningu velur notandinn sér nýtt.");
  }
} else if (cmd === "lykilord") {
  const u = find(name);
  if (!u) { console.error("notandi fannst ekki"); process.exit(1); }
  const pw = await setPassword(u);
  u.mustChange = true;   // chosen by the user at the next login (#273)
  await store.saveUsers(users);
  /* Whoever was logged in with the old one is logged out. */
  await store.updateSessions((s) => {
    for (const [k, v] of Object.entries(s)) if (v.userId === u.id) delete s[k];
    return s;
  });
  console.log(`Nýtt lykilorð fyrir ${u.username}: ${pw}`);
  console.log("Við næstu innskráningu velur notandinn sér sitt eigið.");
} else if (cmd === "opna" || cmd === "loka") {
  const u = find(name);
  if (!u) { console.error("notandi fannst ekki"); process.exit(1); }
  u.status = cmd === "opna" ? "active" : "blocked";
  await store.saveUsers(users);
  console.log(`${u.username}: ${u.status}`);
} else if (cmd === "fjoldi") {
  console.log(String(users.length));
} else if (cmd === "listi") {
  if (!users.length) console.log("engir notendur");
  users.forEach((u) => console.log(
    `${u.username.padEnd(20)} ${u.role.padEnd(9)} ${u.status.padEnd(8)} ${
      (u.google ? "google" : "lykilorð").padEnd(9)} ${
      u.role !== "learner" ? "" : u.consent ? "samþykki: " + (u.consent.by === "self" ? "sjálf(ur)" : u.consent.by)
        : "SAMÞYKKI VANTAR"}`));
} else {
  console.log(`Umsjón Fallaskóla

  node server/admin.mjs nyr <notandanafn> --umsjon     nýr umsjónarreikningur
  node server/admin.mjs nyr <notandanafn> --umsjon --lesa-lykilord
                                                       sama, með lykilorði sem er lesið úr stdin
  node server/admin.mjs nyr <notandanafn> --16         nýr notandi, 16 ára eða eldri
  node server/admin.mjs nyr <notandanafn> --forsja="Nafn"   nýr notandi, samþykkt af forsjáraðila
                                     … --prufa         prófunaraðgangur: heldur lykilorðinu sem prentast
  node server/admin.mjs listi                          allir notendur
  node server/admin.mjs fjoldi                         fjöldi notenda, ekkert annað
  node server/admin.mjs opna <notandanafn>             hleypa inn
  node server/admin.mjs loka <notandanafn>             útiloka
  node server/admin.mjs lykilord <notandanafn>         nýtt lykilorð`);
}
