# The Fallaskóli server

This is the reference for the server itself: trying it on your own computer,
its settings, where it keeps its data, what it does by itself, and what is true
about its security. **Putting it on the internet** — on Fly.io, on a machine of
your own, or the single file on any web host without a server — and backups,
restoring and keeping an eye on it are in **`docs/HOSTING.md`**. What you are
responsible for towards the families is in `docs/PRIVACY.md`; every route the
server answers is in `docs/API.md`.

This document is written for somebody who **does not write code**. It is not a
code snippet with commentary around it — it is a sequence of steps. Each step
says what you type, what you should see, and what to do if you do not see it.

You do not need to understand anything that happens underneath. You need to be
able to copy a line, paste it, and read the answer.

**Time:** part one (on your own computer) takes ten minutes.

---

## Part 0 — what the server adds, in one sentence

Without it a pupil opens a file. With it they open a **URL**, log in with a
username, and their progress lives on a machine that is always running — so it
follows them between phone and computer and is not lost if the browser storage
is cleared.

Three things come with it that were not possible before: a **leaderboard**,
**badge rarity** (which needs more than one user to exist at all) and your
**admin page**.

---

## Part 1 — try it on your own computer first

Do not start on the internet. Start here, because here a mistake costs nothing.

### 1.1 Get Node

You need a program called **Node.js**, version 22 or newer. Download it from
`https://nodejs.org` and install it like any other program (next, next, done).

To check that it worked, open a **command window**:

- **Mac:** press ⌘ + space, type `Terminal`, press Enter.
- **Windows:** press the Windows key, type `PowerShell`, press Enter.

Type:

```
node --version
```

**You should see** something like `v22.11.0`. If you see `command not found` the
installation did not work — install Node again and open a **new** command window
(the old one does not know about the new program).

### 1.2 Get Python

The build also needs **Python, version 3.10 or newer**. In the same command
window, type:

```
python3 --version
```

**You should see** `Python 3.10.x` or higher.

On a Mac you will very likely see `Python 3.9.6` instead, or
`command not found`. The Python that comes with macOS is too old — the
Icelandic grammar libraries the build uses are not published for it, and the
build will stop with a confusing complaint that a library version "could not be
found". Install a current Python from `https://www.python.org/downloads/`
(next, next, done), open a **new** command window, and check again.

You do not need to do anything else with Python. The build finds it by itself.

### 1.3 Go to the folder and build the program

```
cd <the path to the fallaskoli folder>
./scripts/build.sh
```

This takes a few minutes the first time. **You should see** the line
`built dist/fallaskoli-v<version>.html` at the end (the version is in
`package.json`). If it stops, the message says why: a
missing Python, a data change waiting for `--accept`, or a failing test.

### 1.4 Create your administrator account

```
node server/admin.mjs nyr <your-username> --umsjon
```

(The subcommands of this tool are in Icelandic: `nyr` = new, `listi` = list,
`opna` = admit, `loka` = block, `lykilord` = new password. They are the tool's
interface, not documentation, so they have been left alone.)

**You should see** four lines, and the second one is your password:

```
Búinn til: jon  (admin)
Lykilorð:  hestur-tunga-máfur-diskur-gluggi-4821
Skrifaðu það niður — það birtist ekki aftur.
Við fyrstu innskráningu velur notandinn sér nýtt.
```

Write it down **now**. It is not stored anywhere in readable form and it will not
appear again. If you lose it, make a new one with
`node server/admin.mjs lykilord <username>`.

> The password is five Icelandic words and a number rather than a random string on purpose:
> it should be possible to read it aloud down the phone and write it on paper.

### 1.5 Start the server

```
node server/server.mjs
```

**You should see** (with your version, folder and time):

```
Fallaskóli <version> þjónar á http://localhost:8080
  notendur: 1   Google: nei   gögn: /home/you/fallaskoli/server/data
{"t":"<time>","evt":"start","version":"<version>","build":"…","dataWritable":true,"greynir":true,"privacyReady":true}
```

Two kinds of line come out, for two readers:

- **The Icelandic lines** are for the person who started the server, in a
  command window. They are written once, at start-up (and, while it runs, a
  line when old accounts are erased, *varðveisla*, or the difficulty table
  changes, *kvörðun*), and say what to do next: *ATH: keyrir sem root*,
  *ATH: persónuverndaryfirlýsingin er ómerkt* (set `FALLASKOLI_CONTROLLER` and
  `FALLASKOLI_CONTACT`), *Enginn notandi er til* (create the administrator,
  1.4). They name the data folder, which the log never does.
- **The lines in braces** are the log, one JSON record per event
  (`server/log.mjs`), for `fly logs` and `grep`: `start`, `stop`, `error`,
  `crash` and the rest. They hold no names, usernames or progress, and
  `docs/HOSTING.md` §4.2 (*Reading the log*) says what each `evt` means. A program
  that watches the server should read only these; the Icelandic lines may
  change wording.

Open `http://localhost:8080` in a browser. **You should see a login screen.** Log
in with the name and password from 1.4.

To stop the server: press `Ctrl` + `C` in the command window.

### 1.6 Create an account for the child

Three routes, all correct. Each one records **who consented** to the account,
because for anybody under sixteen that has to be a parent or guardian
(`docs/PRIVACY.md` §3).

**An invitation — the normal one.** On the admin page (**Stillingar og
námsefni → Umsjón → Boðskóðar**) you make a code and give it to the parent. On
the login screen they choose *Ég er með boðskóða*; a child under sixteen gets no
further until the parent has typed their own name and ticked the box.

> **Inviting a whole class.** The server takes at most **ten registrations an
> hour from one address**, whatever the code allows, and every attempt counts,
> also one that failed. (It is what makes guessing at codes hopeless.) A school
> or a home is usually one address, so a class that registers together in the
> classroom stops at the tenth with *Of margar tilraunir. Reyndu aftur eftir
> klukkustund.* Let the families register at home, or make the accounts
> yourself (below): that has no such limit. Logging in to an account that
> exists is not affected.

**You make it, on the admin page.** *Notendur → Nýr notandi*. You enter the
guardian's name (or tick "16 or older") and get a password to hand over. It
works once: at the first login the child chooses their own, and nothing else
opens until they have (#273). A reset on the admin page works the same way.

**You make it, from the command window.**

```
node server/admin.mjs nyr <the-child's-name> --forsja="The parent's name"
```

Nobody can register without an invitation. A program for children should not be
open to whoever finds the URL.

### 1.7 Move across the progress that already exists

**Progress made in the file is always moved by hand.** A browser keeps the
progress of a file opened from the disk (`file:`) apart from that of a website,
so the server's page cannot see it, not even in the same browser. Open the old
file where the pupil practised, go to **Stillingar → Færa milli tækja** and press
**Afrita framvindu** (the progress is copied as text; to take it to another
computer, save it in a file). Then log in on the server, open the same place and
press **Líma inn framvindu** or **Lesa inn skrá** with it. What is pasted
replaces the progress that is there, so do it before the pupil has practised on
the server.

It happens **by itself** in one case only: the pupil practised, in the same
browser, **at the same web address** the server now has (the program was there
as a plain page before the server was). The first time they log in, that progress
moves up to the server if nothing is saved there yet, and the local copy is left
untouched.

Do this **before** you start using the server in earnest. Moving progress is the
only operation in the whole program that can lose data, and it is simple while
there is little to move.

---

## Part 2 — settings

The server is set up with **environment variables**: named values it reads
when it starts. Every one is optional except the first two. Where you write
them depends on where the server runs:

- **On Fly.io:** under `[env]` in `fly.toml`, then deploy. A secret (a key or a
  passphrase) never goes in `fly.toml` or any other file: `fly secrets set
  NAME=…` (`docs/HOSTING.md` §2).
- **On a machine of your own:** an `Environment=` line each in the service file
  (`docs/HOSTING.md` §5.6), then `systemctl daemon-reload && systemctl restart fallaskoli`.
- **On your own computer:** before the command, for example
  `FALLASKOLI_OPEN_REGISTRATION=1 node server/server.mjs`.

The server reads them only when it starts: restart it after a change.

| Name | What it does | Default |
|---|---|---|
| `FALLASKOLI_CONTROLLER` | Who is responsible, in the privacy notice | — (required) |
| `FALLASKOLI_CONTACT` | How to reach them | — (required) |
| `FALLASKOLI_HOSTING` | The sentence about hosting in the notice | generic |
| `FALLASKOLI_INACTIVE_MONTHS` | An account unused this long is erased | 18 |
| `FALLASKOLI_PENDING_DAYS` | An unanswered request for access is erased | 30 |
| `FALLASKOLI_BACKUP_DAYS` | What the notice says about backups; keep equal to `snapshot_retention` in `fly.toml` (and to the repository variable of the same name, `docs/HOSTING.md` §3.2) | 30 |
| `FALLASKOLI_BACKUP_KEY` | The passphrase `node server/backup.mjs` encrypts and reads backups with (Part 3). A secret: `fly secrets set`, never in a file | — |
| `FALLASKOLI_OPEN_REGISTRATION` | `1` lets anybody ask for an account without an invitation; they wait for you | off |
| `FALLASKOLI_CALIBRATION` | `0` switches off the anonymous counting of answers and the weekly adjustment of difficulty; `strict` counts only consent given to the notice that describes it (§4.3) | on |
| `FALLASKOLI_SAMPLES` | `0` forbids the sample of wrong answers a teacher can otherwise switch on for their group (§4.3) | allowed |
| `FALLASKOLI_WRITING`, `FALLASKOLI_WRITING_PYTHON`, `FALLASKOLI_WRITING_WORKER`, `FALLASKOLI_WRITING_TIMEOUT_MS` | The writing check (§4.6) | see §4.6 |
| `PORT` | The port the server answers on | `8080` |
| `FALLASKOLI_HOST` | The network address the server listens on. Unset: every address. `127.0.0.1`: this computer only, which is what `scripts/test-together.sh` uses behind a tunnel so nobody can go around it | every address |
| `FALLASKOLI_FORCE_SECURE` | `1` marks the login cookie `Secure` on every answer. Only for a proxy that ends https but sends no forwarding header (`X-Forwarded-Proto`, `Forwarded` or `X-Forwarded-Ssl`); Caddy, nginx and Fly all send one, and then the server works it out by itself | off |
| `FALLASKOLI_INSECURE` | `1` sends the login cookie without `Secure`, even over https. A safety switch turned off: right only on a laptop. The start-up log warns while it is set | off |
| `FALLASKOLI_ORIGIN_CHECK` | `0` stops the server refusing writing requests that come from another site (the second lock beside `SameSite=Lax`). A safety switch turned off: right only for a test tool that sends a foreign `Origin`. The start-up log warns while it is set | on |
| `FALLASKOLI_DATA` | Where the data lives (Part 3) | `server/data/` in the program folder; `/data` in the container |
| `FALLASKOLI_TRUST_PROXY` | Believe the proxy about the visitor's address: `fly` (Fly-Client-IP, which Fly's edge sets), `1` (one proxy such as Caddy or nginx: the last X-Forwarded-For entry). Unset, the headers are ignored | `fly` in fly.toml; unset in the container |
| `FALLASKOLI_UID` | The user the server becomes after starting (`FALLASKOLI_GID`, its group, is the same number unless set) | `1000` in the container |
| `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` | Google login (2.1). Secrets: `fly secrets set`, not `[env]`. Not recommended for children — see `docs/PRIVACY.md` §4 | off |
| `ANTHROPIC_API_KEY` | Claude reads explanations in a pupil's own words, for pupils the administrator switches on one by one (#37). A secret: `fly secrets set ANTHROPIC_API_KEY=…`, never in `[env]` or a file. **Read `docs/PRIVACY.md` §1h first** (zero data retention, the notice, the processor) | off |
| `FALLASKOLI_CLAUDE_MODEL` | `opus` (Claude Opus 5.5) or `fable` (Claude Fable 5.2, which cannot be used under zero data retention) | `opus` |
| `FALLASKOLI_CLAUDE_EFFORT` | `low`, `medium` or `high` | `low` |

### 2.1 Google login (optional)

A username and password are enough. If you want Google as well:

1. Go to `https://console.cloud.google.com` and create a project.
2. **APIs & Services -> Credentials -> Create OAuth client ID -> Web application.**
3. Under *Authorized redirect URIs* type exactly your own address followed by
   `/auth/google/callback`, for example
   `https://fallaskoli.is/auth/google/callback`
4. You get a **Client ID** and a **Client secret**.
5. Give them to the server as `GOOGLE_CLIENT_ID` and `GOOGLE_CLIENT_SECRET`.
   On Fly.io:

   ```
   fly secrets set GOOGLE_CLIENT_ID=<what you were given> GOOGLE_CLIENT_SECRET=<the other thing you were given>
   ```

   On a machine of your own, add them to the service file
   (`/etc/systemd/system/fallaskoli.service`), under `Environment=PORT=8080`:

   ```
   Environment=GOOGLE_CLIENT_ID=<what you were given>
   Environment=GOOGLE_CLIENT_SECRET=<the other thing you were given>
   ```

6. On a machine of your own: `systemctl daemon-reload && systemctl restart fallaskoli`.
   (`fly secrets set` restarts the server by itself.)

Google login **also** yields `pending` — you admit people as before. If this is
not configured, the program says so plainly instead of breaking.

---

## Part 3 — the data

All the data — users, progress, badges — is in **one folder**,
the one `FALLASKOLI_DATA` names: `server/data/` on your own computer, `/data`
(the disk) on Fly.io, `/var/lib/fallaskoli` on a machine of your own set up as
in `docs/HOSTING.md` §5. That is deliberate: a backup plan you can actually
carry out is one that says "copy a folder". On Fly.io and on a machine of your
own it is kept outside the program folder, so a new version replaces the
program and does not touch the data.

A plain copy of that folder is every child's progress and every password hash,
unprotected. The copy that should **leave the machine** is the encrypted one:
one file, encrypted with a passphrase you choose (AES-256-GCM). Two ways to
make one:

- on the admin page, **Umsjón → Öryggisafrit**: choose a passphrase and download;
- on the machine, with the passphrase in `FALLASKOLI_BACKUP_KEY`:

  ```
  node server/backup.mjs taka <file>      make a backup
  node server/backup.mjs lesa <file>      restore one (replaces the data)
  ```

  Stop the server before `lesa`, or restart it straight after.

How often, where the copies are kept, how long, and restoring on each kind of
host (and why the restart matters): `docs/HOSTING.md` §3.

And one thing that should be reassuring: **the data is in one folder.** If
everything else goes wrong — the machine, the domain, the upgrade — that folder
(or one encrypted backup of it) is all you need to start again somewhere else.

---

## Part 4 — what the server does

What the server does for the people using it and by itself, and where each
thing is switched on or off.

### 4.1 The admin page

It is the **Umsjón** section of **Stillingar** and **only you can see it**. It holds:

- **Users** — everyone, with a status. *Hleypa inn* (admit), *Útiloka* (block),
  *Taka af stigatöflu* (hide from the leaderboard). Blocking takes nothing away
  from the progress; it waits intact.

| What you want | Where |
|---|---|
| Let a family in | *Boðskóðar* → make a code, give it to the **parent** |
| Make an account yourself | *Notendur* → *Nýr notandi* |
| A forgotten password | *Notendur* → *Meira* → *Nýtt lykilorð* |
| Admit, block, take off the leaderboard, erase | *Notendur*, under *Meira* on each row |
| Keep classes or families apart | *Hópar*, then move people under *Meira* |
| "What do you hold about my child?" | *Meira* → *Sækja gögn* |
| "Delete my child" | *Meira* → *Eyða alveg* |
| A backup | *Öryggisafrit* (Part 3) |
| Who did what | *Atburðaskrá* |

A **second administrator** is optional (create a user, then *Meira* →
*Hlutverk* → *umsjón*): somebody you trust, or yourself with a different
password kept somewhere else. Two is the maximum. With one, a lost password
means the command line again (1.4, or `docs/HOSTING.md` §6 on a hosted server),
and while you are away nobody else can reset a password or erase a family's
data. Either answer is fine; record it in `docs/PRIVACY.md` §0. (The owner's
own website has one administrator, by decision: `docs/HOSTING.md` §7.)

You cannot lock yourself out or remove your own administrator rights — the server
refuses. Otherwise nobody could get in to undo it.

### 4.2 A teacher for a class (v6.14)

Make a group for the class, and an account for the teacher with the role
**forsjáraðili eða kennari** in that group (*Nýr notandi*, or *Meira → Hlutverk*).
That account then has a part of its own at the top of **Skólastofan**:

- **Verkefni** — homework for the group: a category, an error pattern, a node
  of the curriculum map or all of a year's material; 5–30 questions; a
  deadline up to 60 days ahead; a short note. The pupils see it at the top of
  *Æfa* and start it with one tap. The teacher sees who finished, their
  scores, and the class's patterns on that material. At most 12 open at once
  per group; each is erased 30 days after its deadline, results and all.
- **Villumynstur hópsins** — every pupil of the group down the side, the error
  patterns across the top (the class's worst first), the share of recent
  answers that went wrong in each cell, and a *CSV* download for a
  spreadsheet.
- **Lifandi umferð** — a round of 5, 10 or 15 questions on the projector,
  answered by the whole class at once on their own devices, 20–90 seconds a
  question. The teacher opens it (*Opna á skjávarpanum*), the pupils press
  *Vera með* on the strip that appears above their question, and the teacher
  starts. After each question the wall shows how many got it right, the answer
  and the top five; at the end the podium and the class's commonest error with
  its rule. Pupils who have not chosen to be on the leaderboard appear on the
  wall as *Leikmaður 1, 2 …*. A round lives in the server's memory only — see
  below.
- **Bekkjareinvígi** — the group split into two even teams, or the group
  against another group (whose teacher must accept). Each pupil plays it on
  their own within 1–7 days; the team with the higher mean of right answers
  wins.

**A live round and the server.** A round is held in the server's memory and
never written to disk, so **restarting the server, or deploying a new version,
ends every round that is running** — the teacher simply starts a new one. Do
upgrades outside lessons. The screens follow the round over a long-lived
connection (*server-sent events*). Caddy (`docs/HOSTING.md` §5.8) passes these on as they come,
and so does Fly.io; nginx does too, because the server sends
`X-Accel-Buffering: no`. If you put some other proxy in front, it must not
buffer `text/event-stream` responses. One round of 30 pupils is about 35 open
connections; the server allows 40 rounds and 800 connections at once.

**Námsleiðin.** When a pupil of the group is on Námsleiðin (the guide that
leads a new pupil in a little at a time), the teacher's part has a section of
that name: one line per such pupil, "Kynningaráfangi 7 af 19 · Næst: Sagnorð", and four
controls. *Færa flokk fremst* makes one flokkur the pupil's next sitting — for
one pupil, or for the whole group when the class is studying it now. *Opna
allt* opens everything at once for a pupil who does not need the guide.
*Setja aftur á Námsleiðina* is offered for a pupil for whom everything is open
— also when the pupil opened it themselves, at the bottom of Stillingar, where
they are warned twice first. It holds: the pupil cannot open everything again
until a teacher or guardian allows it, with *Opna allt* or with *Leyfa
nemandanum að velja sjálfur aftur*, which is shown for a pupil who was put
back. Each control asks before anything happens, and a
decision that changed something is written to the audit trail. The decision is
kept on the pupil's account (`users.json`, the field `guide`) and reaches the
pupil **the next time they open the program**, not in the middle of a session.
A pupil who is put back keeps everything they have done. A pupil with
progress from before the guide existed has no line: the guide is not for them.

As the administrator you also have *Forskoða Námsleiðina* at the very bottom
of Stillingar: a panel that puts a throwaway pupil of year 8, 9 or 10 at any
sitting of the guide, so that you can play exactly that sitting. Nothing of it
is saved or sent to the server, and *Hætta forskoðun* (or reloading the page)
brings your own progress back.

A guardian sees **only their own group**. You, the administrator, see the same
part for every group (a group picker appears). What a teacher sees, and what
they do not, is in `docs/PRIVACY.md` §1 and in the notice; the pupils' own
account page names their group's teacher.

**Before you upgrade:** look at who has the guardian role in each group. A
parent you made guardian of a group of several families will, from v6.14, see
the patterns of every child in it. If that is not what the families agreed to,
give each family its own group, or change the role.

### 4.3 Difficulty that sets itself (v6.14)

**You do not have to do anything in this section, ever.** It is here so that
you know what the server is doing on its own, and where the off switch is.

The levels of the questions were set by hand, and the hardness of each word
and inflection cell was measured on the paradigm. Neither knows what pupils
actually find hard. So the server now counts, **anonymously**, how often each
kind of question is answered right — per question type, level (þyngd), cell
and irregularity score — and once a week it works out from those counts
whether something is harder or easier than it was labelled, and adjusts:

| What is adjusted | How far it can ever move |
|---|---|
| A question type's place on the level scale (a type pupils at þyngd 3 find harder than the other þyngd-3 questions is built for them as if they were a little lower) | a quarter of a level per week; never more than **one level** from where it was built |
| How hard an inflection cell counts (e.g. genitive plural) on the 1–5 scale | a quarter of a point per week; never more than **one point** |
| What an irregularity score (1–5) is worth | the same |

The browser fetches the small table of adjustments when the program loads and
applies it. A browser with no server (the file opened from disk, a hosted
page), or a server with too little data, uses the built-in values exactly as
before — the table only ever *adjusts*; no question is created or changed by
it. Duels ignore it, so both sides always get the same questions.

**Why it is safe to leave alone:**

- *Few answers change little.* Every estimate is pulled towards the built-in
  value with the weight of 40–60 answers, nothing moves on fewer than 40–60
  answers or on a difference that could be chance, and each thing is compared
  with the **typical** other question at that level (the median), so one odd
  type cannot drag the others.
- *One pupil is not a measurement.* Nothing is adjusted unless at least **3**
  different pupils contributed to that number on one day and at least 3
  counted pupils have been active in the last two weeks. A family server with
  one or two children therefore never adjusts anything — that is intended;
  the per-pupil difficulty (their own level per category) already handles it.
- *A flood cannot move it far.* One account can contribute at most 400
  answers a day, and towards any one number only 12 (a type and level) or 8
  (a cell) a day. Someone sending ten thousand wrong answers is counted as
  one pupil having a bad day. An account held for implausible numbers
  (*í yfirferð*) is not counted at all, and neither are you or the teachers.
- *Old answers fade.* Each week every count is multiplied by 0.85, so last
  term's pupils do not decide this term's difficulty, and the file stays small
  (at most 8,000 keys).

**The record.** *Umsjón → Sjálfvirk kvörðun og villugreining* shows the last
runs: when, how many pupils, how many new answers, and each value that moved
(*spurningagerð fill, þyngd 3: 0 → −0,25*). A run that changed something is
also a line in *Atburðaskrá* (`kerfi — kvörðun`). It is a log, not a to-do
list.

**The off switch.** Two settings (in `fly.toml` under `[env]`, or the
`Environment=` lines of the systemd unit), then restart:

| Setting | Effect |
|---|---|
| `FALLASKOLI_CALIBRATION=0` | Nothing is counted, no table is handed out — every browser is back on the built-in values at its next load — and no answers are sampled. What is already stored stays in `calibration.json`; delete that file if you want it gone. |
| `FALLASKOLI_CALIBRATION=strict` | As normal, but only pupils whose consent was recorded for the privacy notice of 2026-11-16 or later (or who ticked the box themselves under *Aðgangurinn minn*) are counted. See `docs/PRIVACY.md` §1b. |
| `FALLASKOLI_SAMPLES=0` | The sample of wrong answers (below) cannot be switched on by anybody. |

**Whose answers are counted.** Learners with a consent record, unless they
untick *Telja svörin mín með í nafnlausri talningu* under *Aðgangurinn minn*.
Only fresh questions of ordinary practice: not reviews, rescue drills, "Þrjár
í röð", duels, second tries or hinted answers.

**The files** (in the data folder): `calibration.json` (counts, the table, the
log — no account in it), `calibration-quota.json` (how much each account has
contributed *today*; replaced every day, not in backups), `samples.json`.

#### The sample of wrong answers (off unless a teacher turns it on)

The error diagnosis (*villugreining*) was only ever tested on mistakes somebody
made up. To check it against what pupils really write, a **teacher can switch
on, for their own group**, an anonymous sample of wrong inflected forms:
*Skólastofan → Fyrir kennarann → Sýni af röngum svörum*. It is **off by
default**, because it is the one place where something a child typed is kept.
What is kept, at most 500 in all: the word asked about, the form expected, the
form typed (one word, and only if it resembles a form of that word — a name or
a sentence is dropped), and how the diagnosis classified it. No account, no
group, no date beyond the month; a sample expires after 12 months.

The server then checks the diagnosis **by itself**: every sampled answer is
compared with all the forms of its word, and *Sjálfvirk kvörðun og
villugreining* shows, per error pattern, how often that comparison disagrees
with what the pupil was told, how often the form was ambiguous, and how many
answers the diagnosis could not read. *Sækja sýnið* downloads the sample; saved
as `tests/fixtures/wrong-answers.json` it becomes part of the test suite.
*Eyða sýninu* empties it.

**Before a teacher switches it on, the families of that group should be told**
(`docs/PRIVACY.md` §1b).

### 4.4 How many pupils one server carries (v6.14)

**In one sentence:** one server carries **500 pupils practising in the
same few minutes** with every answer saved in a tenth of a second; 1,000 at
once is the edge, where nothing fails but a save can take half a second. Only pupils
practising *at the same time* count — a school of 1,000 whose classes practise
in different lessons is a few hundred at once. These are pupils with up to three
months of practice; with longer progress (108 KB each) 300 at once opened the
program in 0.7 s at p95, where 0.2 s is usual. What it means for the size of the
machine is in `docs/HOSTING.md` §2.1.

**How it was measured.** `node tools/load-test.mjs` (the method is written at
the top of that file) starts the real server on a fresh temporary data folder,
with N pupils in classes of 25 and a teacher for each class, every pupil with a
real state made by the program's own simulator (38 KB on average: three weeks
to three months of practice). Everybody logs in; then **all N practise at
once**: each opens the program at a random moment in the first minute (the
eleven requests a page load makes), answers a question every 12 seconds or so
(each answer saves the state), sends the anonymous calibration counts, ends a
session every ten answers (the board, the class goal and the assignments again,
the assignment result, and one time in five a duel with a classmate), while the
teachers look at their class page. It reports how long every kind of request
took, every error, the server's CPU and memory, and how the data folder grew.

```
node tools/load-test.mjs --pupils 30,300 --seconds 150 --arrive 60
node tools/load-test.mjs --pupils 1000 --profile      # where the CPU goes
```

**What it measured** (22 December 2026; a container with 2 CPUs, Node 22.24.0,
`--seconds 150 --arrive 60`, one run of each size, so read the table as sizes):

| pupils at once | errors | saving an answer, p95 | opening the program, p95 | server CPU, mean / busiest second | memory, peak |
|---:|---:|---:|---:|---:|---:|
| 30 | 0 | 16 ms | 0.08 s | 4% / 71% | 374 MB |
| 150 | 0 | 28 ms | 0.1 s | 12% / 55% | 419 MB |
| 300 | 0 | 55 ms | 0.1 s | 22% / 82% | 509 MB |
| 500 | 0 | 75 ms | 0.2 s | 32% / 101% | 753 MB |
| 500, Node's heap capped at 512 MB | 0 | 72 ms | 0.1 s | 31% / 96% | 491 MB |
| 1,000 | 0 | 0.4 s | 0.4 s | 61% / 111% | 983 MB |

(Saving: after everybody had arrived. Opening: all eleven requests of a page
load. CPU: of one core — Node answers on one thread, so a second at 100% is a
second in which everybody waits. Memory: Node takes what it is given before it
clears up, so the peak is lower where there is less, as the capped run shows.)

**What changed since November 2026.** Then 500 at once opened the program in
1.1 s, and at 1,000 about 3,100 requests failed and 14% of the pupils could not
open it. Three costs that grew with the number of pupils are gone:

- every request made a full copy of the list of users and the list of sessions;
  both are now handed out frozen and nothing is copied (#343);
- every write, whatever the file, waited in one queue; now each file has its own
  (`serial` in `server/store.mjs`, #351);
- badge rarity was added up over everybody on each page load; now the counts are
  kept, and a save changes only that pupil's part (`createTally` in
  `src/js/core/rarity.js`).

**What gives way first now.** The processor: at 1,000 pupils it is busy
two-thirds of the time, and the profile (`--profile`) has no single large cost
left. The data folder grows by the size of the states (≈ 40 KB per pupil after a
few months; 1,000 pupils ≈ 40 MB), not by the number of answers.

**Memory is the first thing to watch on a small machine.** The server holds
every pupil's state in memory along with what it works out from them (the
board, rarity): about 250 MB for the program and its vocabulary, and roughly
0.7–1 MB more per pupil practising. The writing check's worker (§4.6) comes on
top of that.

**When the limit comes near:** SQLite, when a school wants more than one
server's worth of pupils at once, or the JSON files pass a few hundred
megabytes. (The cheaper fixes that stood here first are done, above.) The plan:

- `node:sqlite`, which is built into Node (no package to install; check
  its status in the Node version of the day — it was still marked
  experimental in Node 22). One file, `fallaskoli.db`, in the same data
  folder, in WAL mode. Tables: users, sessions, states (id, rev, at, json),
  duels, assignments, groups, policies, invites, audit, reports, calibration,
  the calibration quota and the samples — one per JSON file today.
- `server/store.mjs` is the only file that changes: everything the server
  does with data already passes through it, and its functions keep their
  names and promises, so the whole test suite runs unchanged against it.
  A save becomes one synchronous transaction (well under a millisecond);
  the revision check becomes `UPDATE … WHERE rev = ?`.
- Moving over: on the first start with no `fallaskoli.db`, everything in
  the JSON files is read in one transaction, and the files are renamed
  `*.pre-sqlite` and deleted after 30 days (the privacy notice's promise
  about copies). Backups keep their format (`backup.mjs` goes through
  `exportAll`/`importAll`), so an old backup restores into the new store.
- Still one machine and one process: SQLite does not change
  "never `fly scale count 2`".
- Then `tools/load-test.mjs` again, with 1,000 at once on 1 GB as the
  target, and this section rewritten with what it measures.

### 4.5 Íslenska sem annað mál (v6.14)

Nothing to set up. A pupil can switch the second-language mode on under
*Stillingar*; a teacher can switch it on for a pupil in *Skólastofan →
Íslenska sem annað mál* (a box beside each name). It gives a gloss on every
word of the sentence (ÍNO's definitions, already in the program), a slower
climb in difficulty and the generated kind of error hunt, and reads the
sentence aloud **if the pupil's device has an Icelandic voice of its own**
(some do and many do not; the button simply does not appear without one, and
a voice that would send the text to a company to be spoken is not used). Nothing is sent anywhere to be spoken. Agree with the
pupil and the family before switching it on for them (`docs/PRIVACY.md` §1e).

### 4.6 Ritun vikunnar — the writing check (v6.14)

Once a week every pupil is offered "Skrifaðu þrjár setningar um …" on an
everyday topic. Without anything set up it works offline: the pupil writes,
reads their text against a short checklist and finishes. Nothing is sent.

A teacher can switch on **yfirlestur** for their group in *Skólastofan →
Ritun vikunnar*. Then the text is read over on this server by
**GreynirCorrect** (Miðeind's open-source checker, `reynir-correct`), and the
pupil fixes its remarks one by one. A second box, **geyma textana**, keeps
the checked texts for the teacher to read (at most 12 per pupil, 60 days;
switching it off deletes them all). Both are off by default; read
`docs/PRIVACY.md` §1f before switching keeping on, and tell the families.

**The checker has to be installed** — it is Python, like the build, but in
a Python of its own:

```
python3 -m venv ~/.venvs/fallaskoli-writing
~/.venvs/fallaskoli-writing/bin/pip install -r requirements/writing.txt
export FALLASKOLI_WRITING_PYTHON=~/.venvs/fallaskoli-writing/bin/python
```

`requirements/writing.txt` is the check's whole set of packages: GreynirCorrect
works with one minor version of Greynir (reynir-correct 4.4.0 with reynir
4.4.x). Since #250 the data is built with the same Greynir, reynir 4.4.0 with
islenska 2.3.0, islenska-data 5.0.1 and tokenizer 3.7.0, so the checker
reads a pupil's text with the parser the sentence bank was built with, and the
two locks name the same files for those four (`tests/server/writing.test.js`
holds them equal). It is still a Python of its own: the check needs packages
the build does not (reynir-correct, icegrams), and moving the build's Greynir
is a reviewed change to the data, which a server install should not be able to
make by the way. The server,
`tools/greynir-corpus.mjs`, `tools/server-test.mjs` and the tests that start
the real worker all read `FALLASKOLI_WRITING_PYTHON`.

How it runs, so you know what to expect from the machine:

- `server/writing.mjs` (through the text reader, `server/reader.mjs`, and its
  GreynirCorrect plug, `server/reader-greynir.mjs`) starts **one** Python process, `server/greynir_worker.py`,
  the first time a group with the check on needs it, and keeps it. It holds
  about **300 MB** of memory once started (about 410 MB after 500 texts)
  and takes a few seconds to start; after that a text takes a few hundredths
  of a second.
- Not every remark reaches the pupil. GreynirCorrect also marks correct
  Icelandic as wrong now and then (*svo að ég komst ekki inn*, *Bækurnar voru
  út um allt*, any sentence it cannot parse; before 4.4.0 also *Ég sá
  hestana*), so `server/greynir-veto.mjs` drops a
  remark when BÍN, a plain Greynir parse of the pupil's own sentence or the
  n-gram model shows the pupil's word is right; it never adds or changes one.
  One remark is Fallaskóli's own: since 4.4.0 GreynirCorrect leaves *út*
  alone after a verb of motion, so *Við fórum út í garðinum* got no remark.
  The worker proposes one (`F_DIR_LOC`: „út í garðinn“ eða „úti í garðinum“)
  and the veto keeps it only after a listed verb of motion and before a
  listed outdoor place in the dative (`MOTION_VERBS` and `PLACES` in
  `server/greynir-veto.mjs`); a place that is not listed gets no remark.
  `node tools/greynir-corpus.mjs` runs GreynirCorrect over all of
  Fallaskóli's own text and writes `tests/fixtures/greynir-corpus.txt`: every
  remark on correct text and the rule that drops it, and how many Villuveiðar
  errors are caught at the word. Run it after moving `reynir-correct`, and
  read the change like the build's parse-diff (`tests/tools/greynir-corpus.test.js`
  fails until it is accepted).
- Every text has a strict limit: 600 characters, 8 seconds. A text that takes
  longer gets "tók of langan tíma", and the worker is killed and started
  again for the next one, so one odd text cannot hold up the class. At most
  four texts are taken at once (more get "reyndu aftur eftir smástund");
  they wait in line in Node and the worker reads one at a time, each with
  its own 8 seconds from when the worker gets it, so a text that runs out
  of time fails alone (#172). A text that has not had its turn within
  24 seconds gets "reyndu aftur eftir smástund" too, and a text whose pupil
  has left (the connection closed) is dropped before its turn. One account
  may ask 30 times an hour.
- If Python or the package is missing, the teacher's card says the check is
  not installed, and pupils simply write without it. The server tries again
  five minutes later.
- The text is passed to the worker over a pipe and is written to no file and
  no log; the worker's own error output is thrown away.

Settings (environment variables, all optional):

| variable | default | |
|---|---|---|
| `FALLASKOLI_WRITING` | on | `off` switches the check off on this server whatever teachers choose |
| `FALLASKOLI_WRITING_PYTHON` | `python3` | the Python that has `reynir-correct` |
| `FALLASKOLI_WRITING_WORKER` | `server/greynir_worker.py` | the worker script |
| `FALLASKOLI_WRITING_TIMEOUT_MS` | `8000` | per text, at most 60000 |

**In a container** (Fly.io, or any container host) the default image is
Debian slim with Node only, without Python: Python and GreynirCorrect add
several hundred MB. The Dockerfile has a second target with them, `greynir`,
and that is the one `fly.toml` builds; what it asks of the machine is in
`docs/HOSTING.md` §2.1. Without the target everything else works, and the
weekly task is offered unchecked.

That target is pinned like the build container (`docker/build.Dockerfile`): the same
exact Python and Node images on x86_64, and the Python packages installed by
hash from `requirements/writing.lock.txt` alone, which is the check's whole
set. To move GreynirCorrect, change
`requirements/writing.txt` and `requirements/writing.lock.txt`
together (the hashes come from `pip download`, as the file says);
`tests/server/writing.test.js` holds them together.

---

## Part 5 — upgrading from an older version

How to put a new version online — on Fly.io or on a machine of your own — is
in `docs/HOSTING.md` (§2.6 and §5.10). A new version does not touch the data
(Part 3). What changes for the people using it, by version:

**Coming to v6.14:** a guardian now sees the error patterns and assignment
results of the learners in their own group (§4.2). The privacy notice has a new
version; read §3 of `docs/PRIVACY.md` and tell the families.

**Coming from v6.2:** everybody logs in again once (sessions are stored
differently); nobody is on the leaderboard until they switch themselves on; and
the user list marks existing accounts *samþykki vantar* until you record who
consented to each.

---

## Part 6 — what is true about the security

So that you know what you are putting on the internet, without varnish:

**What is done:**
- Passwords are **never stored**, only scrypt hashes with a per-user salt.
- The session token is in an **HttpOnly** cookie that javascript cannot reach,
  and on the server only its hash is kept.
- Login attempts are limited **per address**, so guessing is slow and nobody can
  lock a child out by guessing badly. Registration is limited too, and needs an
  invitation.
- A child can reach **only its own state**, checked on every request.
- **Nobody is shown to anybody by default.** The board and the roster hold only
  people who switched themselves on, and only for their own group.
- The server stores only what is **shaped like progress**, at most 2 MB, and
  holds implausible numbers off the board until you have looked.
- Two devices **merge** instead of overwriting each other.
- The page loads **nothing from anybody else** — fonts included — and the server
  tells the browser to refuse anything that tries.
- The server **does not run as root**.
- Backups you download are **encrypted** with a passphrase only you have.
- Unused accounts are **erased automatically**; deleting an account removes
  every trace.

**What is not done, and which you should know about:**
- **No two-factor authentication.** Give the administrator account a long
  password used nowhere else.
- **No email.** A forgotten password is reset by you with one button. That also
  means nobody can break in through a "forgot password" flow.
- **The guardian's consent is a typed name and a tick**, not a verified
  identity. What makes it reasonable is that you give the invitation to the
  parent yourself.
- **A child who edits their own progress plausibly is not caught.**

---

## If something goes wrong

| What you see | What it means |
|---|---|
| `Forritsskráin fannst ekki` | `./scripts/build.sh` was not run in this folder (or, for an image, before `fly deploy`), or the version in `package.json` has no matching `fallaskoli-v….html` |
| `Beðið eftir samþykki` | Correct behaviour — admit them under **Umsjón → Notendur** (*Hleypa inn*) |
| `Of margar tilraunir. Reyndu aftur eftir klukkustund.` when registering | More than ten attempts to register from the same address within an hour, a class in one room for example. See 1.6 |
| `Hér þarf boðskóða` | Correct: nobody registers without an invitation |
| A user is missing from the leaderboard | In order: they have not switched themselves on (*Aðgangurinn minn*); they are in another group; you took them off; or the row says *í yfirferð* — the server saw a number practice does not produce, and waits for you (*Meira* → *Ljúka yfirferð*) |
| The login clears itself and nothing happens, no error | The password was right — the browser threw away the login cookie because the server marked it "https only" while you are on plain `http`. Safari does this; Chrome does not. Fixed in `server/server.mjs`: stop the server with `Ctrl` + `C` and start it again. If it persists, try the same login in Chrome to confirm that is what you are looking at |
| A pupil cannot see their progress | Did they log into the right account? See 1.7 |
| The projector says *Tengist…* and nothing moves, or the pupils' screens lag a question behind | Something between the browser and the server holds the live round's events back. Caddy and Fly.io do not; another proxy must not buffer `text/event-stream` (4.2) |
| A live round vanished in the middle of a lesson | The server was restarted (a deploy, a crash, the machine slept). Rounds live in memory only: start a new one |
| `command not found: node` | Node is not installed, or the window was opened before it was |
| `permission denied: ./scripts/build.sh` | The file lost its right to run (this happens when it is downloaded). Type `chmod +x scripts/build.sh` once, then try again |
| `pip: command not found` | An old copy of `scripts/build.sh`. The one in this folder no longer uses that command |
| `Could not find a version that satisfies the requirement reynir==...` | Python is too old, **not** a broken version number. See 1.2 (your computer) or `docs/HOSTING.md` §5.3 (a machine of your own). Do not change `requirements/build.txt` |
| `This build needs Python 3.10 or newer` | The same thing, said properly. Install a current Python and open a **new** command window |

What goes wrong with the hosting — Fly.io, a deploy, the machine, the padlock —
is in `docs/HOSTING.md` §6.
