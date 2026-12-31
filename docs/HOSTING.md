# Putting Fallaskóli online

The one guide for putting Fallaskóli on the internet, and for looking after it
once it is there. It is written like `docs/SERVER.md`: what you type, what you
should see, what to do if you do not. The server itself — its settings, where
it keeps its data, what it does by itself — is described in `docs/SERVER.md`;
what running it for other people's children asks of you is in
`docs/PRIVACY.md`.

| You want | Read |
|---|---|
| Pupils practise on their own devices, with no accounts and no server | §1 |
| Accounts, groups, a leaderboard, duels and a teacher's view, on Fly.io (the documented way) | §2, then §3 and §4 |
| The same on a machine you rent and look after yourself | §5, then §3 and §4 |
| Something is wrong | §6 |
| The owner's own website, and how changes reach it | §7 |

Try the server on your own computer first (`docs/SERVER.md` Part 1): there a
mistake costs nothing.

---

## 1. Without a server: any web host

The program is one HTML file, `dist/fallaskoli-v<version>.html`, built by
`./scripts/build.sh` (or `node tools/build.mjs`) and attached to every release
on GitHub. It makes no request to anybody, so any plain web host will do: a
hosted page, GitHub Pages, Netlify, a folder on a school server. Put the file
there and open its address.

- **Progress lives in each browser** (`localStorage`). The host stores nothing
  about the pupils. For one child on several devices this is the simplest
  way: open the same link everywhere; **Stillingar → Færa milli
  tækja** moves the progress between devices as a small JSON file.
- **To install it as an app** on a phone or a Chromebook, put the contents of
  `dist/web/` on the host instead of the single file (each release also has it
  as `fallaskoli-v<version>-vefur.zip`). How the installed program updates
  itself is in `docs/BUILDING.md`, *Installing it*.
- **A new version** is the new file (or folder) in place of the old one.

What a host without the server cannot give: accounts, a leaderboard, duels,
the teacher's part of Skólastofan, and anything graded on the server. For
those, §2.

---

## 2. With the server on Fly.io

**Why Fly.io.** Of the hosts that run a program for you and give it a disk that
survives restarts, it is the cheapest for something this small: you pay for one
small machine by the second and 15 US cents a month for the disk, and there is
no machine to rent, patch or keep running yourself. There is no free tier; a
payment card is needed.

**What you give up.** Fly.io is an American company. The data stays in
Amsterdam, but that makes Fly a processor outside the EEA in the legal sense.
`docs/PRIVACY.md` §4 says what that requires of you (a signed data processing
agreement — it takes five minutes).

**ONE machine, always.** All the data is files on one disk (`docs/SERVER.md`
Part 3), and a second machine would have its own, empty disk. Every deploy is
`--ha=false`, and never `fly scale count 2`.

**Time:** about half an hour the first time. (`fly` and `flyctl` are two names
for the same Fly tool.)

### 2.1 What it costs, and why 1 GB

With the settings in `fly.toml` the machine sleeps when nobody is practising
and wakes in a second or two on the next visit; you pay for the minutes it is
awake. Expect **about 3–7 USD a month**. Awake day and night it is about
**7 USD a month** (1 GB machine ≈ 6.70, 1 GB disk 0.15; European regions can be
slightly more — check <https://fly.io/pricing>).

**Why 1 GB.** `fly.toml` builds the image with the writing check (the
`greynir` target of the `Dockerfile`, `docs/SERVER.md` §4.6): GreynirCorrect
reads pupils' own texts. Its worker and the server together need more than
512 MB — about 785 MB with the server at its peak (the measurements are in
`docs/SERVER.md` §4.4 and §4.6) — and `fly.toml` gives the machine 512 MB of
swap as well (`swap_size_mb`), so a busy moment is slower, not killed.

| If | Then |
|---|---|
| No teacher will switch the writing check on | Delete the `build-target` line under `[build]` in `fly.toml`: 512 MB (≈ 3.70 USD always on) is enough for a family or a couple of classes |
| More than about 150 pupils practise at the same time, or the log shows the machine swapping often | `memory = "2gb"` under `[[vm]]` in `fly.toml`, then deploy |
| Your `fly.toml` has no `build-target` line and you want the writing check | Put `build-target = "greynir"` under `[build]` and `memory = "1gb"` under `[[vm]]` (for one deploy by hand: `fly deploy --build-target greynir`, and `fly scale memory 1024`; the next deploy from `fly.toml` undoes them) |

### 2.2 Fill in `fly.toml`

Whichever way you set it up, first open `fly.toml` in the Fallaskóli folder
with a text editor. It carries the owner's name; put yours in its place:

```
app = "fallaskoli-jonsson"

  FALLASKOLI_CONTROLLER = "Jón Jónsson"
  FALLASKOLI_CONTACT = "fallaskoli@example.is"
```

- **`app`** is a name for the app, lowercase, no spaces, unique on Fly. The
  address becomes `https://fallaskoli-jonsson.fly.dev`. (*Set up website*, in
  §2.3, writes this line for you.)
- **`FALLASKOLI_CONTROLLER` and `FALLASKOLI_CONTACT`** are your name and an
  email address people can reach you at. They are printed in the privacy
  notice. Consider an address made for this (`fallaskoli@…`) rather than your
  personal one.
- Read the **`FALLASKOLI_HOSTING`** line — it is the sentence about hosting
  that appears in the privacy notice. It names Amsterdam and the weekly copy
  at Cloudflare (§3.2); change it if you change region or do not set that copy
  up.

Every other setting is optional; they are all, with where each one goes on
Fly.io, in `docs/SERVER.md` Part 2.

On GitHub, commit the change to `main` before §2.3: the workflows read
`fly.toml` from there.

### 2.3 Setting it up from GitHub (the workflows)

The repository has two GitHub workflows that do everything for you:

- **Set up website (once)** (`.github/workflows/setup-website.yml`), run by
  hand: it creates the app on Fly.io and its disk (if they are not there yet),
  runs the tests, builds the program and sends it up with `--ha=false`, waits
  for `/health`, and creates your administrator account with the password
  you saved as a secret — without ever printing it: the run's log is public.
- **Deploy website** (`.github/workflows/deploy.yml`), on every change to
  `main`: the guards CI runs on a pull request (`.github/actions/guards`: no
  personal data or built files, the data manifest, the type check, the
  linters ESLint and Ruff), then the tests, the build, a **snapshot of the
  data disk** (if it fails, nothing is deployed), `flyctl deploy --ha=false`,
  and a check that `/health` answers. If a test fails, nothing is sent and the
  website keeps the previous version. Before the website exists it runs only
  the guards and stays green, with a note that there is no `FLY_API_TOKEN`, or
  no app yet. It can also be run by hand (*Run workflow*) to deploy `main`
  again; on any other branch it fails and deploys nothing.

The pupils' accounts and progress are on the website's own disk and are never
touched by an update.

1. **A Fly.io account.** Sign up at <https://fly.io/app/sign-up> (signing up
   with your GitHub account is easiest). When asked, add a payment card.
   (Billing → Payment methods, if it does not ask.)
2. **A key for GitHub.** Open <https://fly.io/dashboard/personal/tokens>.
   Create a token: name it `github`, leave the type as an **organization**
   (org deploy) token, and press *Create*. Copy the long text it shows
   (it starts with `FlyV1`). It is shown only once.
3. **Two GitHub secrets.** In the repository on GitHub: *Settings → Secrets
   and variables → Actions → New repository secret*.
   - **Name:** `FLY_API_TOKEN` — **Secret:** the text from step 2 — *Add secret*.
   - Choose the password for your own administrator account: long and your
     own, for example four or five words that have nothing to do with each
     other (at least ten characters, and not only digits). Write it down or
     keep it in your password manager first — GitHub never shows a secret
     again. **Name:** `ADMIN_PASSWORD` — **Secret:** your password — *Add secret*.
4. **Run it.** *Actions → Set up website (once) → Run workflow* (on the
   right). It asks for the website name (the `app` name, which becomes
   `https://NAME.fly.dev`) and your administrator username; if the name
   differs from `fly.toml`, the run saves it there (a commit to `main`). Press
   the green **Run workflow** and wait about 10 minutes. When the run has a
   green ✓, the website is online: log in with the username and the password
   you saved as `ADMIN_PASSWORD`.
5. **Swap the key for one that can do less.** The key from step 2 can do
   anything in your whole Fly.io account; from now on GitHub only needs to
   update this one website. In Terminal (with the Fly tool installed,
   <https://fly.io/docs/flyctl/install/>, and `fly auth login` done once):

   ```
   fly tokens create deploy -a <app>
   ```

   Copy the text it prints (it starts with `FlyV1`); in *Settings → Secrets and
   variables → Actions* press the pencil beside `FLY_API_TOKEN`, paste it in
   place of the old one and press *Update secret*. Then delete the token named
   `github` at <https://fly.io/dashboard/personal/tokens>.
6. Go on with §2.5.

Running the setup again is harmless: it keeps the app and the disk (and
everything on it), and it makes no second administrator once there is an
account. It still needs the secret `ADMIN_PASSWORD` to be there, so leave it
in place.

If it stops with a red ✗, click the step with the ✗: the last lines say what is
wrong in plain words (most often: the name is taken — run it again with another
name, e.g. `<app>-2`).

### 2.4 Or by hand, with the Fly tool

The same as §2.3, typed yourself.

1. **Build the program** on your own computer, as in `docs/SERVER.md` Part 1:

   ```
   ./scripts/build.sh
   ```

   **You should see** `built dist/fallaskoli-v<version>.html` at the end (the
   version is in `package.json`). Nothing is built on Fly: the container only
   carries this file and the server.

2. **Install the Fly tool and make an account.** Follow
   <https://fly.io/docs/flyctl/install/> for your computer, then in a **new**
   command window:

   ```
   fly auth signup
   ```

   (or `fly auth login` if you already have an account). A browser window opens;
   add a payment card when asked.

3. **Create the app and its disk.** With `fly.toml` filled in (§2.2), in the
   Fallaskóli folder:

   ```
   fly apps create fallaskoli-jonsson
   fly volumes create fallaskoli_data --region ams --size 1
   ```

   Answer `y` when it warns that one volume means one machine. That is intended:
   all the data is files on this one disk.

4. **Send it up.**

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
   §2.2 are empty — fill them in and run `fly deploy --ha=false` again.

5. **Create your administrator account.**

   ```
   fly ssh console -C "node server/admin.mjs nyr <your-username> --umsjon"
   ```

   **You should see** four lines; the second one is your password. Write it down
   now — it is not shown again, and you choose your own at the first login. (Lost it later? §6.)

The workflows run these commands in the same form (`flyctl apps create`,
`volumes create`, `deploy --ha=false`, `ssh console`, `volumes snapshots
create`, `ssh sftp get`) and set up the owner's website on 9 December 2026,
and keep it updated and backed up. The other `fly` commands in this guide
follow Fly's documentation as of November 2026 and have not all been run
against a real account. If a command has changed, `fly help <command>` shows
the current form — the files (`Dockerfile`, `fly.toml`) are what matter, and
the server in them has been run and tested exactly as the container runs it.

### 2.5 Before you invite anybody

1. Open `https://<app>.fly.dev`, log in, and go to **Stillingar →
   Umsjón**. Everything else — inviting families, making accounts, groups,
   backups — is done from there (`docs/SERVER.md` §4.1).
2. Decide whether there is to be a second administrator, and write the answer
   in the list at the top of `docs/PRIVACY.md`. A second one is optional:
   `docs/SERVER.md` §4.1 says what it is for and what you accept without one.
   (The owner's own website has none: §7.)
3. Work through the rest of that list. The two that cannot
   wait: read `https://<app>.fly.dev/personuvernd` (the privacy notice pupils
   and parents see) and check it is true for you, and sign Fly's data
   processing agreement (`docs/PRIVACY.md` §4).
4. Set up the weekly copy outside Fly (§3.2) and the check that the website
   is up (§4.1).

### 2.6 Day to day

`<app>` is the `app` name in `fly.toml`. Inside the Fallaskóli folder the Fly
tool reads it from there, so `-a <app>` can be left out.

| What you want | What you type |
|---|---|
| Is it up? | open `/health` in a browser (§4) |
| What happened? | `fly logs` (§4.2) |
| Restart | `fly apps restart <app>` |
| A new version | Merge into `main`: *Deploy website* does the rest. By hand: `./scripts/build.sh`, then a snapshot of the disk (`fly volumes list` for its id, `fly volumes snapshots create <id>`), then `fly deploy --ha=false` |
| Take it offline at once | `fly scale count 0` (and `fly scale count 1` to bring it back) |
| More pupils at once | §2.1 |
| A setting | `docs/SERVER.md` Part 2 says where each one goes |

**A new version does not touch the data.** The disk is separate from the
program; `fly deploy` replaces the program only. It does end every live round
that is running (`docs/SERVER.md` §4.2): deploy outside lessons.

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

#### Your own domain (optional)

Possible at any time (e.g. `fallaskoli.is`):

```
fly certs add fallaskoli.is
```

It prints the DNS records to create at your registrar. The padlock is automatic.

#### Keeping the machine awake

With the settings as shipped, the first visit after a quiet spell takes a second
or two while the machine wakes. To keep it awake always, change two lines in
`fly.toml` and deploy:

```
  auto_stop_machines = "off"
  min_machines_running = 1
```

---

## 3. Backup and restore

**What has been rehearsed, and what has not (#164).**

- **Done, 9 December 2026: the rehearsal of §3.3 with a real file from R2.**
  On the owner's website a test pupil (`profun`) played a round, a backup was
  run by hand, and the file it put in the bucket was downloaded and opened on
  the owner's Mac with `mac/Restore drill.command` and the passphrase written
  down offline; `profun` logged in at `http://localhost:8099` and the progress
  was there. That proves the weekly copy and its passphrase work, and it is
  step 1 of Case 2. The rest of Case 2 (§3.5, steps 2–4: putting the file on a
  new Fly app) has not been run against a real Fly account.
- **Not yet done: Case 1 (§3.4).** Its commands are written from Fly's
  documentation and have not been run. Run it once on the live website while
  only test accounts exist, and correct that section if a step differs.

A backup nobody has restored is a hope, not a backup. "Disk" below is what Fly
calls a *volume*: the one place the accounts and the progress are kept
(`docs/SERVER.md` Part 3). A *snapshot* is Fly's copy of that disk.

### 3.1 Three copies, and you want all three

1. **Fly's snapshots of the disk** — one every day, automatic, and one more
   just before every deploy (*Deploy website* takes it and deploys nothing if
   it fails, except on a disk no machine has used yet, which Fly cannot
   snapshot: it is empty or made from a snapshot), each kept 30 days
   (`snapshot_retention` in `fly.toml`). They
   protect against a mistake, and the one from before a deploy undoes exactly
   what that deploy did to the data (Case 1, §3.4). They are in the same Fly
   account, so they do not protect against losing it.
2. **A weekly encrypted copy outside Fly** — `.github/workflows/backup.yml`
   runs every Monday at 03:17 UTC. It runs `node server/backup.mjs taka` on the
   server, so the copy is encrypted there, with the Fly secret
   `FALLASKOLI_BACKUP_KEY` — the passphrase never reaches GitHub, and GitHub and
   Cloudflare only ever see the encrypted file. It fetches the file over
   `flyctl ssh sftp`, checks it is an encrypted backup and nothing else, and
   uploads it to a private Cloudflare R2 bucket as
   `afrit/fallaskoli-afrit-<date>.json`. Each run deletes copies older than
   `FALLASKOLI_BACKUP_DAYS` − 8 days (22 with the default), so the bucket holds
   the last four weeks and none outlives the privacy notice's 30 days; the
   bucket's own lifecycle rule is the safety net. The run wakes a sleeping
   machine; that is fine. Setting it up: §3.2.
3. **Your own encrypted copy** — *Umsjón → Öryggisafrit*, once a month or so.
   You choose a passphrase; the file is useless without it and it is stored
   nowhere, so keep the passphrase somewhere other than the file. Delete copies
   older than 30 days: they still contain people who have since deleted their
   accounts, and the privacy notice promises those are gone within 30 days.

### 3.2 Setting up the weekly copy outside Fly (once, about 15 minutes)

Until the steps below are done, the weekly run does nothing and stays green,
with a note saying which secret is missing.

1. **Cloudflare account.** Sign up at <https://dash.cloudflare.com/sign-up>.
   In the menu on the left choose **R2 Object Storage** and turn it on
   (it asks for a payment card; a few small files a week are within the free tier).
2. **The bucket.** *R2 Object Storage → Create bucket*. **Name:**
   `fallaskoli-backup`. **Location:** *Specify jurisdiction* → **European Union (EU)**.
   Leave everything else as it is (public access stays off) and press *Create bucket*.
3. **A safety net for old copies — required.** In the bucket: *Settings → Object lifecycle
   rules → Add rule*. Name it `30 dagar`, limit it to the prefix `afrit/`, and
   choose *Delete uploaded objects after* **28 days**. The weekly run deletes
   old copies itself; this rule does it even in a week the run did not happen.
   The run cannot see whether the rule is there (its key only reads and writes
   files), so do not skip this step.
4. **A key for that bucket only.** *R2 Object Storage → Manage API tokens →
   Create Account API token*. **Permissions:** *Object Read & Write*.
   **Specify bucket(s):** *Apply to specific buckets only* → `fallaskoli-backup`.
   **TTL:** *Forever*. Press *Create*. The next page shows an **Access Key ID**,
   a **Secret Access Key** and, under the S3 address, your **account ID** (the
   long hexadecimal part of `https://<account ID>.eu.r2.cloudflarestorage.com`).
   The secret is shown only once: keep the page open for the next step.
5. **Four GitHub secrets.** *Settings → Secrets and variables → Actions → New
   repository secret*, four times:

   | Name | Secret |
   |---|---|
   | `R2_ACCOUNT_ID` | the account ID |
   | `R2_ACCESS_KEY_ID` | the Access Key ID |
   | `R2_SECRET_ACCESS_KEY` | the Secret Access Key |
   | `R2_BUCKET` | `fallaskoli-backup` |

   (The run also uses `FLY_API_TOKEN`, from §2.3.)
6. **The passphrase.** Choose a long one: five or six words that have nothing to
   do with each other (at least twelve characters). **Write it down on paper and
   keep that at home, and put it in your password manager** — not in the
   bucket, not in an email, not on GitHub. Without it no backup can ever be
   read; nobody can recover it. Then, in Terminal:

   ```
   fly secrets set FALLASKOLI_BACKUP_KEY='your passphrase' -a <app>
   ```

   (Fly restarts the server once; that takes a few seconds.)
7. **Try it.** *Actions → Backup → Run workflow*. It should be green in a minute
   or two, and the bucket should now have a file
   `afrit/fallaskoli-afrit-<date>.json`.
8. **Cloudflare's data processing agreement.** Cloudflare now holds (encrypted)
   data about children for you. Their Customer Data Processing Addendum is part
   of the terms you accepted: save a copy of
   <https://www.cloudflare.com/cloudflare-customer-dpa/> with your papers
   (`docs/PRIVACY.md` §4).
9. **Tell the privacy notice.** The notice names who holds the data in one
   sentence of your own, `FALLASKOLI_HOSTING` in `fly.toml`. Add Cloudflare to
   it, for example: *„Vikulegt öryggisafrit, dulkóðað áður en það fer af
   þjóninum, er geymt hjá Cloudflare, Inc. innan Evrópusambandsins og eytt
   innan 30 daga.“* A new processor is something families should hear about:
   decide whether to move `PRIVACY_VERSION` in `server/privacy.mjs` and send
   them a message (`docs/PRIVACY.md` §3, "If you change the notice").

If you ever change `FALLASKOLI_BACKUP_DAYS`, set a repository variable of the
same name (*Settings → Secrets and variables → Actions → Variables*) to the
same number. A bucket made **without** the EU jurisdiction needs the variable
`R2_ENDPOINT` = `https://<account ID>.r2.cloudflarestorage.com`. GitHub pauses
a weekly workflow in a repository nobody has changed for 60 days and sends you
an email; press *Enable workflow* on the workflow's page.

### 3.3 Rehearse it on your own computer (changes nothing online)

This proves that a backup file opens with the passphrase you wrote down, and
that the accounts and progress in it are real.

1. Get a backup file: **Umsjón → Öryggisafrit** on the website, or, in the
   Cloudflare dashboard, *R2 → your bucket → afrit/* → the newest file →
   *Download*.
2. Double-click **mac/Restore drill.command** in the project folder (on a Mac),
   or type `./scripts/restore-drill.sh` in the project folder. Drag the
   file into the window when it asks, press Enter, and type the passphrase
   (it is not shown).
3. It says how many accounts the backup holds, then prints an address,
   `http://localhost:8099`. Open it, log in as a test pupil with the password
   that pupil had when the backup was made, and see that the progress is
   there.
4. Press Ctrl + C in the window. The restored copy is deleted from the computer
   at once: it is real accounts and real progress, unencrypted, and must not
   lie around.

If it says *Röng lykilsetning*, the passphrase is not the one the backup was
made with. For a file from the bucket that is the Fly secret
`FALLASKOLI_BACKUP_KEY` (§3.2, step 6); find the right one now, while nothing
is lost.

`./scripts/restore-drill.sh --check <file>` does steps 2 and 3 without
starting anything: it only says whether the file opens and who is in it.

### 3.4 Case 1: the disk is wrong (a bad deploy, a mistake)

Fly is fine, but the data is not what it was this morning. Go back to a
snapshot. In Terminal, with the Fly tool:

```
fly volumes list -a <app>
```

One line, one disk, named `fallaskoli_data`. Copy its ID (`vol_…`), then:

```
fly volumes snapshots list vol_…
```

Choose the snapshot from before the trouble by its time (the times are UTC,
the same as Icelandic time) and copy its ID (`vs_…`). Make a new disk from it:

```
fly volumes create fallaskoli_data --snapshot-id vs_… -s 1 -r ams --snapshot-retention 30 -a <app>
```

Now there are two disks, and the server is still on the old one. Take the
server off it, and remove the old disk (Fly keeps a deleted disk's snapshots
for their 30 days, and lists the disk under `fly volumes list --all` for a
day):

```
fly machine list -a <app>
fly machine destroy <the machine's ID> --force -a <app>
fly volumes destroy <the OLD disk's ID> -a <app>
```

Then start the server again on the disk that is left: GitHub → *Actions →
Deploy website → Run workflow*. (It
refuses to deploy while there are two disks named `fallaskoli_data`, which is
why the old one goes first.) When it is green, open `/health` and log in.
Everything written after the snapshot's time is gone; that is what going back
means.

### 3.5 Case 2: Fly is gone (the account, the app or the region)

The newest file in the R2 bucket is the website's data, at most a week old.
Step 3 is also how any backup file — one you downloaded yourself, too — is put
on a running website.

1. Rehearse it as in §3.3 first: that shows which file and which passphrase
   work.
2. Make the website again: §2.3 (or §2.4), with a new app if the old name is
   not available.
3. Put the backup on it. In Terminal, in the folder where the file is:

   ```
   fly ssh sftp shell -a <app>
   put fallaskoli-afrit-2026-12-01.json /data/afrit.json
   ```

   (Ctrl + D to leave; use the file's real name), then

   ```
   fly ssh console -a <app> -C "sh -c 'FALLASKOLI_BACKUP_KEY=\"your passphrase\" node server/backup.mjs lesa /data/afrit.json && rm /data/afrit.json'"
   fly apps restart <app>
   ```

   The restart is not optional: the running server holds everybody's progress
   in memory and would write the old picture back over the restored one.
4. Everybody has to log in again; their passwords are the ones in the backup.
   Set `FALLASKOLI_BACKUP_KEY` and the GitHub secrets again (§3.2), so that
   next Monday's backup works.

On a machine of your own: §5.9.

---

## 4. Monitoring

### 4.1 Is it up?

- **`/health`.** Open `https://<app>.fly.dev/health` in a browser. It should
  say `"ok":true` and `"privacy":true`. It needs no login and says nothing about
  who uses the server (`docs/API.md`, *Health*).
- **A watcher that emails you.** A free UptimeRobot account with one HTTP
  monitor on `https://<app>.fly.dev/health`, **every 60 minutes** (more often
  would keep the sleeping machine awake around the clock and cost more), with a
  timeout of 30 s so a cold start is not counted as down. Alert by email.
- **Failed workflows.** GitHub emails you when a workflow fails — a deploy, a
  setup or the weekly backup — if *Settings → Notifications → Actions* in your
  GitHub account says so (it normally does).
- **Did an update go through?** The repository's *Actions* page: a green ✓ under
  *Deploy website* means that version is live.
- **On Fly.io:** <https://fly.io/dashboard> → your app → *Monitoring*.
- **Progress files that cannot be read:** `/admin/health` (`damaged`, normally 0).
  Only those pupils are stopped, and nothing is written over the file. Put a
  whole copy in its place in `states/` (the server reads it again by itself),
  or reset the pupil's progress. No backup is made until it is settled.
- **Errors since the last start:** `/admin/health` (`errors5xx`), when you are
  logged in as administrator. It counts every answer the server could not give,
  including the writing check's "too many at once, try again" (busy) and "took
  too long" answers: a few of those on a busy afternoon are normal; a number
  that keeps climbing on a quiet day is not.

### 4.2 Reading the log

The server writes one line for each thing worth knowing, and nothing about who
was using it: no names, no usernames, no progress, no answers, no web
addresses with codes in them. Two ways to read it:

- **In the browser:** <https://fly.io/dashboard> → your app →
  *Monitoring*. The newest lines are at the bottom.
- **In Terminal:** `fly logs -a <app>` shows lines as they come
  (Ctrl-C stops it). To see only errors:
  `fly logs -a <app> | grep '"evt":"error"'`.

(On a machine of your own: `journalctl -u fallaskoli -n 50`, §5.10.)

Each line is a short record in braces. The part after `"evt":` says what it is:

| `evt` | What it means |
|---|---|
| `start` | The server started. `dataWritable` and `privacyReady` should both be `true`; `greynir` says whether the writing check can run. |
| `precompressed` | The program has been compressed for sending, a second or two after `start`: its size (`bytes`), compressed sizes (`gzip`, `br`) and how long that took (`ms`). Until then visitors get the gzip copy, which is ready first. |
| `error` | Something failed while answering. `route` is which kind of page, `message` what went wrong, `id` the request id the browser was given. One failure, one line. |
| `crash` | Something failed outside any request. The server stops on purpose and Fly starts it again within seconds. One now and then is not a worry; many in a row are: open an issue on GitHub (*Issues → New issue*) and paste the line. |
| `greynir` | The writing check's helper started, became ready (`ms` = how long it took), was stopped after a slow text, or crashed. |
| `stop` | The server was asked to stop (a deploy, a restart, the machine going to sleep): §2.6. |

Every answer from the server carries a short code, its *request id*; the error
line has the same one. When you report an error, paste the whole line: it
holds nothing private.

---

## 5. On a machine of your own

Instead of Fly.io: a machine you rent and look after yourself. Three things
are needed: a **machine that is always running**, a **name** and a
**certificate** (that is the `https` padlock). Part of the work Fly.io does for
you — keeping it running, patching it, copying the disk — is then yours.
Backups and monitoring are as in §3 and §4, except where this section says
otherwise. Time: about an hour the first time.

### 5.1 Choose a machine

The cheapest option is enough. For a family or a class, the **smallest
VPS on offer** (5 dollars a month, 1 GB of memory) is enough, with the writing
check too: the server and its worker together need about 785 MB at the
busiest (§2.1). Fallaskóli writes a few kilobytes a day.

Names that work: Hetzner, DigitalOcean, Vultr, Linode, 1984 Hosting (Icelandic).
Choose **Ubuntu 24.04** when asked about an operating system. Choose a machine in
Europe — the response is quicker and the data stays inside GDPR.

Two more choices on that page matter, and both are easy to get wrong, because
the wrong answer is usually the cheaper one:

- **Processor: choose Intel or AMD — not ARM.** Hosts now also sell ARM
  machines (Hetzner calls them CAX; elsewhere they say "Ampere" or "Arm64")
  and they cost a euro or two less. The Icelandic grammar libraries the build
  needs are published ready-made for Intel and AMD only. On ARM the build has
  to compile them itself, which takes a long time and often fails.
- **Do not pick an older Ubuntu or Debian.** 24.04 is right. Debian 12 also
  works. Debian 11 and Ubuntu 20.04 carry a Python that is too old, and
  `./scripts/build.sh` in 5.4 will stop and say so.

You get an **IP address** by email, something like `203.0.113.45`. Keep it.

### 5.2 Get onto the machine

```
ssh root@203.0.113.45
```

(with your own IP address). The first time it asks whether you trust the machine
— answer `yes`. **You should see** a command line ending in `#`. You are in.

### 5.3 Install Node and Python

The program runs on Node. The build that produces it also needs Python — the
Icelandic word forms and the grammar checking are done there. Ubuntu has Python
already, but not the part that installs libraries, so ask for that too.

Paste these in order:

```
apt update && apt install -y nodejs npm git python3 python3-pip
node --version
python3 --version
```

**You should see** two version numbers: Node **22 or higher**, and Python
**3.10 or higher**.

If Node is lower:

```
curl -fsSL https://deb.nodesource.com/setup_22.x | bash - && apt install -y nodejs
```

If Python is lower than 3.10, the machine is running an operating system older
than the one asked for in 5.1. The simplest cure is to throw the machine away
and make a new one with Ubuntu 24.04 — you have not put anything on it yet.

For the writing check, install GreynirCorrect as `docs/SERVER.md` §4.6 says.

### 5.4 Get the program there

The easiest way is to copy across the zip file you were given. On **your own
computer**, in a new command window:

```
scp fallaskoli-v<version>-src.zip root@203.0.113.45:/opt/   # the zip you were given
```

Then, back on the machine:

```
cd /opt && apt install -y unzip && unzip fallaskoli-v<version>-src.zip
mv fallaskoli-v<version> fallaskoli && cd fallaskoli && ./scripts/build.sh
```

The build takes a few minutes. **You should see** `built dist/fallaskoli-v<version>.html`.

### 5.5 Try it

```
node server/admin.mjs nyr <your-name> --umsjon
node server/server.mjs
```

Open `http://203.0.113.45:8080` in a browser. **You should see** the login. Do
not admit anybody yet — the padlock is still to come.

Stop it with `Ctrl` + `C`. This account is in the program folder's own
`server/data`, for the try-out only; the real one is made in 5.6.

### 5.6 Make it start by itself

Right now the server only runs while the command window is open. That needs
fixing — otherwise the program goes dark when you close your laptop, and again
every time the machine restarts.

First a user for it to run as, and a folder for the data that is **not** inside
the program folder — so that an upgrade replaces the program and cannot touch
the data:

```
useradd --system --home /var/lib/fallaskoli --create-home fallaskoli
chmod 700 /var/lib/fallaskoli
```

Then create the file with **this single command** (paste everything from `cat`
to the line that says only END), with your own name and address in the two
lines that have them:

```
cat > /etc/systemd/system/fallaskoli.service <<'END'
[Unit]
Description=Fallaskoli
After=network.target

[Service]
WorkingDirectory=/opt/fallaskoli
ExecStart=/usr/bin/node server/server.mjs
Environment=PORT=8080
Environment=FALLASKOLI_DATA=/var/lib/fallaskoli
Environment=FALLASKOLI_TRUST_PROXY=1
Environment="FALLASKOLI_CONTROLLER=Your Name"
Environment=FALLASKOLI_CONTACT=you@example.is
Restart=always
User=fallaskoli
NoNewPrivileges=true
ProtectSystem=strict
ReadWritePaths=/var/lib/fallaskoli
PrivateTmp=true

[Install]
WantedBy=multi-user.target
END
```

(`/opt/fallaskoli` is the folder from 5.4, renamed from `fallaskoli-v<version>` so the
name does not change with every version.) Every other setting is an
`Environment=` line like these (`docs/SERVER.md` Part 2).

`FALLASKOLI_TRUST_PROXY=1` tells the server that Caddy (5.8) stands in front of
it, so the login limit counts each visitor's own address — the last entry of
`X-Forwarded-For`, the one Caddy adds — and not Caddy's, which is the same for
everybody. Leave the line out if nothing stands in front of the server: then a
visitor could type that header themselves. (On Fly.io the value is `fly`;
fly.toml sets it.)

Run the admin tool as the same user and with the same data folder, and make
your administrator account there:

```
sudo -u fallaskoli FALLASKOLI_DATA=/var/lib/fallaskoli node server/admin.mjs nyr <your-name> --umsjon
sudo -u fallaskoli FALLASKOLI_DATA=/var/lib/fallaskoli node server/admin.mjs listi
```

Then:

```
systemctl enable --now fallaskoli
systemctl status fallaskoli
```

**You should see** the words `active (running)` in green. Press `q` to get out.

From here on the server starts on every reboot and restarts itself if it falls
over.

### 5.7 The name

An IP address works but cannot be remembered, and it is not enough for `https`.
Buy a domain (`isnic.is` for `.is`, `namecheap.com` for `.com` — 1,500-3,000 ISK
a year).

In the domain's control panel you create one record:

| Field | Value |
|---|---|
| Type | `A` |
| Name | `@` (or `fallaskoli`) |
| Value | your IP address |

It takes anything from a few minutes to a few hours to take effect. Check with
`ping fallaskoli.is` — **you should see** your IP address in the answer.

### 5.8 The padlock (https) — and this one is not optional

Without `https` the children's passwords travel across the internet **unlocked**.
This must not be skipped, and fortunately it has become easy and free.

```
apt install -y caddy
```

```
cat > /etc/caddy/Caddyfile <<'EOF'
fallaskoli.is {
    reverse_proxy localhost:8080
}
EOF
```

(put your own domain in place of `fallaskoli.is`). Then:

```
systemctl restart caddy
```

Caddy fetches the certificate itself, installs it itself and renews it itself
every three months without you doing anything.

Open `https://fallaskoli.is`. **You should see** a padlock in the address bar and
the login. Then you are done.

> **Why Caddy and not nginx:** nginx requires you to set up `certbot`, understand
> what `server_name` means and fix the configuration when the certificate
> expires. Caddy is three lines and never forgets to renew.

### 5.9 Backups on your own machine

There are no Fly snapshots and no weekly workflow here (`backup.yml` works
with Fly only). Download your own encrypted copy as in §3.1 (3). To read one
back in:

```
systemctl stop fallaskoli
sudo -u fallaskoli FALLASKOLI_DATA=/var/lib/fallaskoli FALLASKOLI_BACKUP_KEY='your passphrase' node /opt/fallaskoli/server/backup.mjs lesa afrit.json
systemctl start fallaskoli
```

A daily copy on the machine itself protects against mistakes (not against the
machine disappearing), kept for 30 days and readable only by root:

```
(crontab -l 2>/dev/null; echo "0 3 * * * umask 077; tar czf /root/fallaskoli-\$(date +\%F).tgz /var/lib/fallaskoli && find /root -name 'fallaskoli-*.tgz' -mtime +30 -delete") | crontab -
```

### 5.10 Day to day, and a new version

| What you want | What you type |
|---|---|
| See whether everything is fine | open `https://fallaskoli.is/health` in a browser |
| Restart | `systemctl restart fallaskoli` |
| See what happened | `journalctl -u fallaskoli -n 50` |
| A new version | below |

A new version, with the service file from 5.6:

```
systemctl stop fallaskoli
cd /opt && unzip -o fallaskoli-v<version>-src.zip
rm -rf /opt/fallaskoli && mv /opt/fallaskoli-v<version> /opt/fallaskoli
cd /opt/fallaskoli && ./scripts/build.sh
systemctl start fallaskoli
```

The data is in `/var/lib/fallaskoli` and is not touched. (Coming from an older
setup where it was in `server/data` inside the program folder: copy that
folder's contents to `/var/lib/fallaskoli` once, before the `rm`, and run
`chown -R fallaskoli: /var/lib/fallaskoli`.) What changes for the people using
it is in `docs/SERVER.md` Part 5.

---

## 6. If something goes wrong

What the server itself says — on start, at the login, in the build — is in
`docs/SERVER.md`, *If something goes wrong*.

| What you see | What it means, and what to do |
|---|---|
| `"privacy":false` on `/health`, a red warning on the admin page | `FALLASKOLI_CONTROLLER` / `FALLASKOLI_CONTACT` are empty in `fly.toml` (§2.2) |
| The website does not open | Open `/health`. If that fails too, look at <https://fly.io/dashboard> → your app → *Monitoring*, and read the log (§4.2) |
| Two machines in `fly status` | It was deployed without `--ha=false`. `fly scale count 1`, then check both show the same users |
| A red ✗ on GitHub → Actions under *Deploy website* | Nothing is broken: the website kept the previous version. Click the ✗, then the red step: its log names the check or test that failed. The same checks run on your own computer with `npm test` and `npm run lint` (`CONTRIBUTING.md`, "Checks before every PR") |
| *Deploy website* shows the notice *No snapshot: the disk has never been used* (`unable to perform backup against uninitialized volume`) | The disk exists but no machine has mounted it yet: a first setup that stopped half-way, or a new disk made from a snapshot (§3.4). Nothing on it can be lost (it is empty, or made from a snapshot that is still there), so the deploy notes it and goes on without a snapshot (#270, `scripts/fly-snapshot.sh`); deploys after that take their snapshot as usual. Any other snapshot failure still stops the deploy |
| *No snapshot, no deploy: Expected exactly one disk named fallaskoli_data* | Two disks, or none, of that name. After Case 1 (§3.4) the old one must be destroyed first; `fly volumes list -a <app>` shows them |
| *Website not set up yet* on a deploy | There is no `FLY_API_TOKEN` secret, or no app of the name in `fly.toml`: §2.3 |
| *Fly.io did not answer: nothing was deployed*, or *The Fly.io key cannot see the website* | The website keeps the previous version. Fly's own message is in the red step's log. Most often the key has expired or belongs to something else: make a new one (§2.3 step 2), put it in the secret `FLY_API_TOKEN`, and run the workflow again. If Fly itself was down (<https://status.flyio.net>), just run it again |
| *Backup not set up yet* on the weekly backup | The secrets it names are missing: §3.2 |
| *No backup* … *is FALLASKOLI_BACKUP_KEY set* | `fly secrets set FALLASKOLI_BACKUP_KEY=…` (§3.2, step 6) |
| You lost your own administrator password | One command in Terminal, with the Fly tool: `fly ssh console -a <app> -C "node server/admin.mjs lykilord <your-username>"`. It prints *Nýtt lykilorð fyrir <your-username>: …*, with the new password at the end; it is not shown again. Log in with it, and the website asks you to choose your own straight away (#273). On a machine of your own: the same `node server/admin.mjs lykilord` with `sudo -u` as in 5.6 |
| Someone says "it said there was an error" | Read the log (§4.2): find the line with their request id |
| The page does not load (own machine) | `systemctl status fallaskoli` — is it `active (running)`? |
| `502 Bad Gateway` (own machine) | Caddy is running but the server is not. `systemctl restart fallaskoli` |
| No padlock in the address bar (own machine) | The domain does not point at the machine yet. Wait and try `ping` |

---

## 7. The owner's website

This section is the owner's own: one website, run from a Mac, with no Terminal
needed day to day. Everything above applies to it; here are its names, what
has been done, and how changes from the Mac reach it.

| | |
|---|---|
| The website | <https://fallaskoli-elias.fly.dev> (`app = "fallaskoli-elias"`; `<app>` above) |
| The administrator | `elias` |
| The repository | <https://github.com/eliaseythorsson/fallaskoli> |
| The project folder on the Mac | `~/Projects/fallaskoli` (in Finder: your home folder → *Projects* → *fallaskoli*). The old folder in *Documents* is only an archive |

**What has been done.**

- **Online since 9 December 2026** (#156), set up with *Set up website (once)*
  as in §2.3; the Fly.io key is the deploy token for this app only.
- **The weekly copy outside Fly** (#162): the bucket `fallaskoli-backup` in the
  EU jurisdiction, its four GitHub secrets, `FALLASKOLI_BACKUP_KEY` set with
  `fly secrets set` and written down offline, and one run by hand.
- **The watcher** (#163): UptimeRobot checks `/health` every hour, as in §4.1.
- **The restore rehearsal on the Mac** (#164), 9 December 2026: a backup of
  the live website, with the test pupil `profun` in it, downloaded from R2 and
  opened with `mac/Restore drill.command` (§3.3); `profun` logged in at
  `localhost:8099` with the progress intact.
- **No second administrator**, decided 6 December 2026 (`docs/PRIVACY.md` §0):
  the owner alone. If you are away or locked out, nobody else can reset a
  password or erase a family's data; answer requests when you are back, within
  the month the law allows (`docs/PRIVACY.md` §5).
- **Not yet done** (#164): Case 1 (§3.4), a new disk from a Fly snapshot, on
  the live website while only test accounts exist.

**The direct links.**

| What | Where |
|---|---|
| A new GitHub secret | <https://github.com/eliaseythorsson/fallaskoli/settings/secrets/actions/new> |
| The secrets (to change one) | <https://github.com/eliaseythorsson/fallaskoli/settings/secrets/actions> |
| *Set up website (once)* | <https://github.com/eliaseythorsson/fallaskoli/actions/workflows/setup-website.yml> |
| *Backup* | <https://github.com/eliaseythorsson/fallaskoli/actions/workflows/backup.yml> |
| Did an update go through? | <https://github.com/eliaseythorsson/fallaskoli/actions> — green ✓ = live |
| Is it up? | <https://fallaskoli-elias.fly.dev/health> — it should say `"ok":true` |
| The privacy notice | <https://fallaskoli-elias.fly.dev/personuvernd> |
| Fly.io tokens | <https://fly.io/dashboard/personal/tokens> |
| The log, in the browser | <https://fly.io/dashboard> → *fallaskoli-elias* → *Monitoring* |
| The bill | <https://fly.io/dashboard/personal/billing> |

### 7.1 How changes reach the website

```
 your Mac folder ── double-click "mac/Update website.command" ──▶ a pull request on GitHub
                                                                    │
                                        tests pass, you click "Squash and merge"
                                                                    ▼
                                                         main ──▶ https://fallaskoli-elias.fly.dev
```

The double-click sends your changes to GitHub as a **pull request**: a page that
shows what changed and where GitHub tests it, before it can reach `main`. The
script opens that page for you. When its check is green (about 7 minutes),
click **Squash and merge**. Changes you send again before you have merged go
into the same pull request. The double-click runs `npm run lint` before it
sends anything, when `node_modules` is there. It needs the `gh` tool, signed
in (below); without it the script opens the page where you make the pull
request with one click.

Every time `main` on GitHub changes — when you merge your own pull request or
Claude's — *Deploy website* (§2.3) puts it on the website in about 10 minutes.

| You want to… | Do this |
|---|---|
| Put changes from your Mac on the website | Double-click **mac/Update website.command** in the project folder, then **Squash and merge** on the page it opens once the check is green |
| Get Claude's/GitHub's latest changes into your Mac folder | The same double-click (it does both directions) |
| Let a family in, a forgotten password, anything about accounts | **Stillingar → Umsjón** (`docs/SERVER.md` §4.1) |

**The `gh` tool** opens your pull requests for you. Install it once with
`brew install gh` (or from <https://cli.github.com>). **If it, or
"mac/Update website.command", asks for a GitHub password**, open Terminal once
and type `gh auth login`, then choose GitHub.com → HTTPS → *Login with a web
browser*. After that it never asks again.

### 7.2 If "Update website" stops

`mac/Update website.command` stops, and changes nothing, in three cases. Each
fix is typed in Terminal, in the project folder (`cd ~/Projects/fallaskoli`);
double-click the file again afterwards.

- **"on the branch '…' (not main) and has unsaved changes".** Carry the
  changes, new files included, over to main:

  ```
  n=$(git stash list | wc -l); git stash push -u -m update-website && [ "$(git stash list | wc -l)" -gt "$n" ] && git switch main && git stash pop
  ```

  It switches and brings the changes back only if it really put them aside
  (a plain `git stash` skips new files, and when it has nothing to save,
  `git stash pop` would bring back an older, unrelated stash). If
  `git stash pop` reports a conflict, the changes are still kept
  (`git stash list`): mend the files it names as in the next point, then
  `git add` them and `git stash drop`.
- **"Your changes and the ones on GitHub touch the same lines".** Your
  changes are saved in this folder. Type `git pull --rebase origin main`; git
  names the files in conflict. In each, a conflict is marked by three lines:
  `<<<<<<<`, `=======` and `>>>>>>>`. During this kind of pull the part above
  `=======` (marked `HEAD`) is GitHub's version and the part below it is
  yours. Keep the right text and delete the three marker lines, then type
  `git add <file>` for each and `GIT_EDITOR=true git rebase --continue`.
  `git rebase --abort` goes back to where you were before the pull.
- **"ESLint found problems".** `npm run lint -- --fix` mends most of them
  (spacing, quotes); the rest are listed with file and line, and
  `npm run lint` shows whether any are left.
