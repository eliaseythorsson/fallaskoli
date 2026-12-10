# Putting Fallaskóli on the internet with Fly.io

> **The owner's short version is `docs/WEBSITE.md`**: the app, its disk, the first
> deploy and the administrator account are made by the GitHub workflow *Set up
> website (once)*, and every change to `main` is deployed by *Deploy website*.
> This file is the manual way and the reference behind it.

This replaces Part 2 of `docs/SERVER.md` (renting a machine and looking after it
yourself). It is written the same way: what you type, what you should see, what
to do if you do not.

**Why Fly.io.** Of the hosts that run a program for you and give it a disk that
survives restarts, it is the cheapest for something this small: you pay for one
small machine by the second and 15 US cents a month for the disk. With the
settings in `fly.toml` the machine sleeps when nobody is practising, so a
family's use costs well under the always-on price of about **7 USD a month**
(1 GB machine ≈ 6.70, 1 GB disk 0.15; European regions can be slightly more —
check <https://fly.io/pricing>). There is no free tier; a payment card is needed.

**Why 1 GB.** `fly.toml` builds the image with the writing check (the
`greynir` target of the `Dockerfile`): GreynirCorrect reads
pupils' own texts. Its worker holds about 380 MB once started and the server
about 230 MB — measured for #155 — which is more than 512 MB together. Since
#134 the worker also parses the pupil's sentence without corrections, to veto
remarks on correct Icelandic: about 420 MB once started and about 540 MB after
500 texts (470 MB before #134). With GreynirCorrect 4.4.0 (#249) the worker
holds about 300 MB once started and about 410 MB after 500 texts. With the
server at its peak that is about 785 MB, still more than 512 MB, and `fly.toml`
gives the machine 512 MB of swap (`swap_size_mb`). Without
the writing check (delete the `target` line under `[build]`), 512 MB
(≈ 3.70 USD always on) is enough for a family or a couple of classes.

**What you give up.** Fly.io is an American company. The data stays in
Amsterdam, but that makes Fly a processor outside the EEA in the legal sense.
`docs/PRIVACY.md` §4 says what that requires of you (a signed data processing
agreement — it takes five minutes).

**Time:** about half an hour the first time.

---

## 0. Before you start

1. Build the program on your own computer, as in `docs/SERVER.md` Part 1:

   ```
   ./scripts/build.sh
   ```

   **You should see** `built dist/fallaskoli-v<version>.html` at the end (the version is in `package.json`). Nothing is built
   on Fly: the container only carries this file and the server.

2. Decide two things you will be asked for:
   - **Your name and an email address** people can reach you at. They are
     printed in the privacy notice. Consider an address made for this
     (`fallaskoli@…`) rather than your personal one.
   - **A name for the app**, lowercase, no spaces, unique on Fly — for example
     `fallaskoli-jonsson`. The address becomes `https://fallaskoli-jonsson.fly.dev`.

## 1. Install the Fly tool and make an account

Follow <https://fly.io/docs/flyctl/install/> for your computer, then in a **new**
command window:

```
fly auth signup
```

(or `fly auth login` if you already have an account). A browser window opens;
add a payment card when asked.

## 2. Fill in `fly.toml`

Open `fly.toml` in the Fallaskóli folder with a text editor and change four
lines:

```
app = "fallaskoli-jonsson"

  FALLASKOLI_CONTROLLER = "Jón Jónsson"
  FALLASKOLI_CONTACT = "fallaskoli@example.is"
```

and read the `FALLASKOLI_HOSTING` line — it is the sentence about hosting that
appears in the privacy notice. Leave it unless you change region.

## 3. Create the app and its disk

In the Fallaskóli folder:

```
fly apps create fallaskoli-jonsson
fly volumes create fallaskoli_data --region ams --size 1
```

Answer `y` when it warns that one volume means one machine. That is intended:
all the data is files on this one disk.

## 4. Send it up

```
fly deploy --ha=false
```

`--ha=false` matters: without it Fly starts **two** machines, and the second
would have its own empty disk. This takes a few minutes. **You should see**
`Visit your newly deployed app at https://fallaskoli-jonsson.fly.dev/`.

Check it:

```
fly status
```

**You should see** exactly one machine. Then open
`https://fallaskoli-jonsson.fly.dev/health` in a browser. **You should see**
`"ok":true` and `"privacy":true`. If it says `"privacy":false`, the two lines in
step 2 are empty — fill them in and run `fly deploy --ha=false` again.

## 5. Create your administrator account

```
fly ssh console -C "node server/admin.mjs nyr <your-username> --umsjon"
```

**You should see** three lines; the middle one is your password. Write it down
now — it is not shown again. (Lost it later? The same command with `lykilord
<your-username>` instead of `nyr … --umsjon`.)

Open `https://fallaskoli-jonsson.fly.dev`, log in, and go to **Stillingar og
námsefni → Umsjón**. Everything else is done from there:

| What you want | Where |
|---|---|
| Let a family in | *Boðskóðar* → make a code, give it to the **parent** |
| Make an account yourself | *Notendur* → *Nýr notandi* |
| A forgotten password | *Notendur* → *Meira* → *Nýtt lykilorð* |
| Keep classes or families apart | *Hópar*, then move people under *Meira* |
| "What do you hold about my child?" | *Meira* → *Sækja gögn* |
| "Delete my child" | *Meira* → *Eyða alveg* |
| A backup | *Öryggisafrit* |
| Who did what | *Atburðaskrá* |

Make a **second administrator** now (create a user, then *Meira* → *Hlutverk* →
*umsjón*) for somebody you trust, or for yourself with a different password
kept somewhere else. Two is the maximum, and one is one lost password away from
needing step 5 again.

## 6. Before you invite anybody

Work through the list at the top of `docs/PRIVACY.md`. The two that cannot wait:
read `https://<your-app>.fly.dev/personuvernd` and check it is true for you, and
sign Fly's data processing agreement.

---

## Day to day

| What you want | What you type |
|---|---|
| Is it up? | open `/health` in a browser |
| What happened? | `fly logs` |
| Restart | `fly apps restart fallaskoli-jonsson` |
| A new version | `./scripts/build.sh`, then a snapshot of the disk (`fly volumes list` for its id, `fly volumes snapshots create <id>`), then `fly deploy --ha=false` — *Deploy website* does all three by itself |
| Take it offline at once | `fly scale count 0` (and `fly scale count 1` to bring it back) |
| More than ~150 pupils practising at the same time | `memory = "2gb"` under `[[vm]]` in `fly.toml`, then deploy (1 GB holds the writing check and about 150 at once, `docs/SERVER.md` §4.4) |

**A new version does not touch the data.** The disk is separate from the
program; `fly deploy` replaces the program only. (This is the step that needed
a `cp -r` you must not forget, in the old instructions.)

**A deploy does not cut a save off.** Fly asks the old server to stop
(`kill_signal` in `fly.toml`) and waits `kill_timeout` before it kills it. The
server takes no new visitors, gives the saves it is in the middle of up to 4
seconds to finish, writes one line to `fly logs` and goes; it is gone within 8
seconds whatever happens (`server/shutdown.mjs`). `kill_timeout = 10` leaves
room for that. The line looks like
`{"evt":"stop","signal":"SIGINT","inHand":0,"storeQueue":false,"ms":12}`:
`inHand` above 0, or a `forced` field, means a save was still on its way when
the server stopped. Nothing is lost by it — the page keeps the answers and
sends them again — but if it is common, tell whoever maintains the program.

### Your own domain (optional)

```
fly certs add fallaskoli.is
```

It prints the DNS records to create at your registrar. The padlock is automatic.

### Keeping the machine awake

With the settings as shipped, the first visit after a quiet spell takes a second
or two while the machine wakes. To keep it awake always, change two lines in
`fly.toml` and deploy:

```
  auto_stop_machines = "off"
  min_machines_running = 1
```

## Backups

Two kinds, and you want both.

1. **Fly's snapshots of the disk** — one every day, automatic, and one more
   just before every deploy (*Deploy website* takes it and deploys nothing if
   it fails, except on a disk no machine has used yet, which Fly cannot
   snapshot: it is empty or made from a snapshot), each kept 30 days
   (`snapshot_retention` in `fly.toml`). They
   protect against a mistake, and the one from before a deploy undoes exactly
   what that deploy did to the data. Restore:
   `fly volumes snapshots list <volume-id>`, then
   `fly volumes create fallaskoli_data --snapshot-id <id> --region ams` and
   deploy. It does not protect against losing the Fly account.

2. **Your own encrypted copy** — *Umsjón → Öryggisafrit*, once a month or so.
   You choose a passphrase; the file is useless without it and it is stored
   nowhere, so keep the passphrase somewhere other than the file. Delete copies
   older than 30 days: they still contain people who have since deleted their
   accounts, and the privacy notice promises those are gone within 30 days.

   To restore one onto a server:

   ```
   fly ssh sftp shell
   put fallaskoli-afrit-2026-12-01.json /data/afrit.json
   ```

   (Ctrl-D to leave), then

   ```
   fly ssh console -C "sh -c 'FALLASKOLI_BACKUP_KEY=\"your passphrase\" node server/backup.mjs lesa /data/afrit.json && rm /data/afrit.json'"
   fly apps restart <app>
   ```

   (`<app>` is the `app` name in `fly.toml`.) The restart is not optional: the running server holds everybody's progress
   in memory and would write the old picture back over the restored one.

3. **A weekly encrypted copy outside Fly** — `.github/workflows/backup.yml`
   runs `node server/backup.mjs taka` on the server every Monday (so it is
   encrypted there, with the Fly secret `FALLASKOLI_BACKUP_KEY`), fetches the
   file over `fly ssh sftp` and uploads it to a private Cloudflare R2 bucket.
   Each run deletes copies older than `FALLASKOLI_BACKUP_DAYS` − 8 days
   (22 with the default), so none outlives the notice; the bucket's own
   lifecycle rule is the safety net. Setting it up: `docs/WEBSITE.md`,
   "Backup outside Fly". A copy from the bucket restores like the one above.

## Settings

All optional except the first two. Set them under `[env]` in `fly.toml`.

| Name | What it does | Default |
|---|---|---|
| `FALLASKOLI_CONTROLLER` | Who is responsible, in the privacy notice | — (required) |
| `FALLASKOLI_CONTACT` | How to reach them | — (required) |
| `FALLASKOLI_HOSTING` | The sentence about hosting in the notice | generic |
| `FALLASKOLI_INACTIVE_MONTHS` | An account unused this long is erased | 18 |
| `FALLASKOLI_PENDING_DAYS` | An unanswered request for access is erased | 30 |
| `FALLASKOLI_BACKUP_DAYS` | What the notice says about backups; keep equal to `snapshot_retention` | 30 |
| `FALLASKOLI_OPEN_REGISTRATION` | `1` lets anybody ask for an account without an invitation; they wait for you | off |
| `FALLASKOLI_CALIBRATION` | `0` switches off the anonymous counting of answers and the weekly adjustment of difficulty; `strict` counts only consent given to the notice that describes it (`docs/SERVER.md` §4.3) | on |
| `FALLASKOLI_SAMPLES` | `0` forbids the sample of wrong answers a teacher can otherwise switch on for their group | allowed |
| `FALLASKOLI_DATA` | Where the data lives | `/data` in the container |
| `FALLASKOLI_TRUST_PROXY` | Believe the proxy about the visitor's address: `fly` (Fly-Client-IP, which Fly's edge sets), `1` (one proxy such as Caddy or nginx: the last X-Forwarded-For entry). Unset, the headers are ignored | `fly` in fly.toml; unset in the container |
| `FALLASKOLI_UID` | The user the server becomes after starting | `1000` in the container |
| `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` | Google login. Use `fly secrets set`, not `[env]`. Not recommended for children — see `docs/PRIVACY.md` §4 | off |
| `ANTHROPIC_API_KEY` | Claude reads explanations in a pupil's own words, for pupils the administrator switches on one by one (#37). A secret: `fly secrets set ANTHROPIC_API_KEY=…`, never in `[env]` or a file. **Read `docs/PRIVACY.md` §1h first** (zero data retention, the notice, the processor) | off |
| `FALLASKOLI_CLAUDE_MODEL` | `opus` (Claude Opus 5.5) or `fable` (Claude Fable 5.2, which cannot be used under zero data retention) | `opus` |
| `FALLASKOLI_CLAUDE_EFFORT` | `low`, `medium` or `high` | `low` |

## If something goes wrong

| What you see | What it means |
|---|---|
| `"privacy":false` on `/health`, a red warning on the admin page | `FALLASKOLI_CONTROLLER` / `FALLASKOLI_CONTACT` are empty in `fly.toml` |
| Two machines in `fly status` | It was deployed without `--ha=false`. `fly scale count 1`, then check both show the same users |
| Everybody has to log in again after upgrading from v6.2 | Expected, once: sessions are stored differently from v6.3 |
| `Forritsskráin fannst ekki` | `./scripts/build.sh` was not run before `fly deploy`, or the version in `package.json` has no matching `fallaskoli-v….html` |
| A user is missing from the leaderboard | In order: they have not switched themselves on (*Aðgangurinn minn*); they are in another group; you took them off; or the row says *í yfirferð* — the server saw a number practice does not produce, and waits for you (*Meira* → *Ljúka yfirferð*) |
| `Hér þarf boðskóða` | Correct: nobody registers without an invitation |

I have not been able to run these `fly` commands against a real account while
writing this; they follow Fly's documentation as of November 2026. If a command
has changed, `fly help <command>` shows the current form — the files
(`Dockerfile`, `fly.toml`) are what matter, and the server in them has been run
and tested exactly as the container runs it.
