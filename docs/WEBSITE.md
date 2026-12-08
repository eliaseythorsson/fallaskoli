# Fallaskóli as a website — the short version

This is the whole story for the owner. You need no Terminal and no server
knowledge. (The long, technical version is `docs/HOSTING.md`; you do not need it.)

**What it costs.** Fly.io bills by the second while the server is awake. With
the settings in `fly.toml` the server sleeps when nobody is practising and
wakes in a second or two on the next visit. Expect **about 3–7 USD a month**
(even awake day and night it is about 7 USD: the machine has 1 GB for the
writing check, `docs/HOSTING.md`). A payment card is required.

**How it works once it is set up.**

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
into the same pull request. The double-click needs the `gh` tool, signed in
(below); without it the script opens the page where you make the pull request
with one click.

Every time `main` on GitHub changes — when you merge your own pull request or
Claude's — GitHub runs the tests again, and if they pass the website is
updated by itself in about 10 minutes. The checks before the tests (the
guards, `.github/actions/guards`) include the linters, ESLint and Ruff; the
double-click runs `npm run lint` before it sends anything, when `node_modules`
is there. If a test fails, the website simply keeps the previous version. The pupils' accounts and progress are on the
website's own disk and are never touched by an update.

---

## Setting it up (once, about 20 minutes)

### 1. Make a Fly.io account

1. Go to <https://fly.io/app/sign-up> and sign up (signing up with your GitHub
   account is easiest).
2. When asked, add a payment card. (Billing → Payment methods, if it does not ask.)

### 2. Give GitHub the key to Fly.io and your password

1. Open <https://fly.io/dashboard/personal/tokens>.
2. Create a token: name it `github`, leave the type as an **organization**
   (org deploy) token, and press *Create*. Copy the long text it shows
   (it starts with `FlyV1`). It is shown only once.
3. Open <https://github.com/eliaseythorsson/fallaskoli/settings/secrets/actions/new>.
4. **Name:** `FLY_API_TOKEN` — **Secret:** paste the text — press *Add secret*.
5. Choose the password for your own administrator account: long and your own,
   for example four or five words that have nothing to do with each other
   (at least ten characters, and not only digits). Write it down or keep it in
   your password manager first — GitHub never shows a secret again.
6. Open the same page again
   (<https://github.com/eliaseythorsson/fallaskoli/settings/secrets/actions/new>).
   **Name:** `ADMIN_PASSWORD` — **Secret:** your password — press *Add secret*.

The setup in step 3 gives this password to your account without ever printing
it: the run's log is public, and the password is not in it.

### 3. Press the button that builds the website

1. Open <https://github.com/eliaseythorsson/fallaskoli/actions/workflows/setup-website.yml>.
2. Press **Run workflow** (on the right). Leave the two boxes as they are
   (website name `fallaskoli-elias`, username `elias`) unless you want
   something else, and press the green **Run workflow**.
3. Wait about 10 minutes. Refresh the page; when the run has a green ✓, your
   website is online. You log in with the username (`elias`) and the password
   you saved as `ADMIN_PASSWORD`.
4. Swap the Fly.io key for one that can do less. The key from step 2 can do
   anything in your whole Fly.io account; from now on GitHub only needs to
   update this one website. In Terminal (with the Fly tool installed,
   <https://fly.io/docs/flyctl/install/>, and `fly auth login` done once):

   ```
   fly tokens create deploy -a fallaskoli-elias
   ```

   Copy the text it prints (it starts with `FlyV1`), open
   <https://github.com/eliaseythorsson/fallaskoli/settings/secrets/actions>,
   press the pencil beside `FLY_API_TOKEN`, paste it in place of the old one
   and press *Update secret*. Then delete the token named `github` at
   <https://fly.io/dashboard/personal/tokens>.

Running the setup again is harmless: it keeps what exists, and it makes no
second administrator once there is an account. It still needs the secret
`ADMIN_PASSWORD` to be there, so leave it in place.

If it stops with a red ✗, click the step with the ✗: the last lines say what is
wrong in plain words (most often: the name is taken — run it again with another
name, e.g. `fallaskoli-elias-2`).

### 4. Log in and check two things

1. Open <https://fallaskoli-elias.fly.dev> and log in. Everything else
   (inviting families, making accounts, groups, backups) is under
   **Stillingar → Umsjón**.
2. Read <https://fallaskoli-elias.fly.dev/personuvernd> (the privacy notice
   pupils and parents see) and check it is true for you.
3. Fly.io holds data about children for you, so the law wants a signed data
   processing agreement with them. It takes five minutes: `docs/PRIVACY.md` §4.

---

## Backup outside Fly (once, about 15 minutes)

Fly keeps a copy of the disk every day, but inside the same Fly account. Once a
week (Monday morning) GitHub also puts an **encrypted** copy in a private
Cloudflare R2 bucket (`.github/workflows/backup.yml`). The server encrypts it
with a passphrase only you and the server know; GitHub and Cloudflare only ever
see the encrypted file. Copies older than 22 days are deleted at each run, so
the bucket holds the last four weeks and none older than the privacy notice's
30 days. Until the steps below are done, the weekly run does nothing and stays
green, with a note saying which secret is missing.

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
5. **Four GitHub secrets.** Open
   <https://github.com/eliaseythorsson/fallaskoli/settings/secrets/actions/new>
   four times:

   | Name | Secret |
   |---|---|
   | `R2_ACCOUNT_ID` | the account ID |
   | `R2_ACCESS_KEY_ID` | the Access Key ID |
   | `R2_SECRET_ACCESS_KEY` | the Secret Access Key |
   | `R2_BUCKET` | `fallaskoli-backup` |

6. **The passphrase.** Choose a long one: five or six words that have nothing to
   do with each other (at least twelve characters). **Write it down on paper and
   keep that at home, and put it in your password manager** — not in the
   bucket, not in an email, not on GitHub. Without it no backup can ever be
   read; nobody can recover it. Then, in Terminal:

   ```
   fly secrets set FALLASKOLI_BACKUP_KEY='your passphrase' -a fallaskoli-elias
   ```

   (Fly restarts the server once; that takes a few seconds.)
7. **Try it.** Open
   <https://github.com/eliaseythorsson/fallaskoli/actions/workflows/backup.yml>,
   press **Run workflow**. It should be green in a minute or two, and the
   bucket should now have a file `afrit/fallaskoli-afrit-<date>.json`.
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

To restore from one: download the file from the bucket (click it → *Download*)
and follow "Your own encrypted copy" under *Backups* in `docs/HOSTING.md`, with
this passphrase. If you ever change `FALLASKOLI_BACKUP_DAYS`, set a repository
variable of the same name (*Settings → Secrets and variables → Actions →
Variables*) to the same number. A bucket made **without** the EU jurisdiction
needs the variable `R2_ENDPOINT` = `https://<account ID>.r2.cloudflarestorage.com`.
GitHub pauses a weekly workflow in a repository nobody has changed for 60 days
and sends you an email; press *Enable workflow* on the page above.

---

## Day to day

| You want to… | Do this |
|---|---|
| Put changes from your Mac on the website | Double-click **mac/Update website.command** in the project folder, then **Squash and merge** on the page it opens once the check is green |
| Get Claude's/GitHub's latest changes into your Mac folder | The same double-click (it does both directions) |
| See whether an update went through | <https://github.com/eliaseythorsson/fallaskoli/actions> — green ✓ = live |
| Check the website is up | Open <https://fallaskoli-elias.fly.dev/health> — it should say `"ok":true` |
| Let a family in | **Umsjón → Boðskóðar** → make a code, give it to the parent |
| A forgotten password | **Umsjón → Notendur → Meira → Nýtt lykilorð** |
| A backup you keep yourself | **Umsjón → Öryggisafrit**, about once a month (Fly also keeps daily copies of the disk for 30 days, and GitHub puts a weekly encrypted copy in R2: "Backup outside Fly" above) |
| See the bill | <https://fly.io/dashboard/personal/billing> |

The project folder on your Mac is `~/Projects/fallaskoli` (in Finder:
your home folder → *Projects* → *fallaskoli*). The old folder in *Documents*
is only an archive.

**The `gh` tool** opens your pull requests for you. Install it once with
`brew install gh` (or from <https://cli.github.com>). **If it, or
"mac/Update website.command", asks for a GitHub password**, open Terminal once
and type `gh auth login`, then choose GitHub.com → HTTPS → *Login with a web
browser*. After that it never asks again.

## If something goes wrong

| What you see | What to do |
|---|---|
| A red ✗ on GitHub → Actions under *Deploy website* | Nothing is broken: the website kept the previous version. Click the ✗, then the red step: its log names the check or test that failed. The same checks run on your Mac with `npm test` and `npm run lint` (`CONTRIBUTING.md`, "Checks before every PR"). |
| The website does not open | Open `/health` (above). If that fails too, look at <https://fly.io/dashboard> → *fallaskoli-elias* → *Monitoring*, and read the log (below). |
| You lost your own administrator password | One command in Terminal, with the Fly tool (installed in "Press the button that builds the website", step 4): `fly ssh console -a fallaskoli-elias -C "node server/admin.mjs lykilord <your-username>"`. It prints one line, *Nýtt lykilorð fyrir <your-username>: …*, with the new password at the end; it is not shown again (`docs/HOSTING.md` step 5). |
| You want your own address (e.g. fallaskoli.is) | Possible at any time: `docs/HOSTING.md`, "Your own domain". |
| Someone says "it said there was an error" | Read the log (below). Every answer from the server carries a short code, its *request id*; the error line has the same one. |

### If "Update website" stops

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

### Reading the log

The server writes one line for each thing worth knowing, and nothing about who
was using it: no names, no usernames, no progress, no answers, no web
addresses with codes in them. Two ways to read it:

- **In the browser:** <https://fly.io/dashboard> → *fallaskoli-elias* →
  *Monitoring*. The newest lines are at the bottom.
- **In Terminal:** `fly logs -a fallaskoli-elias` shows lines as they come
  (Ctrl-C stops it). To see only errors:
  `fly logs -a fallaskoli-elias | grep '"evt":"error"'`.

Each line is a short record in braces. The part after `"evt":` says what it is:

| `evt` | What it means |
|---|---|
| `start` | The server started. `dataWritable` and `privacyReady` should both be `true`; `greynir` says whether the writing check can run. |
| `precompressed` | The program has been compressed for sending, a second or two after `start`: its size (`bytes`), compressed sizes (`gzip`, `br`) and how long that took (`ms`). Until then visitors get the gzip copy, which is ready first. |
| `error` | Something failed while answering. `route` is which kind of page, `message` what went wrong, `id` the request id the browser was given. One failure, one line. |
| `crash` | Something failed outside any request. The server stops on purpose and Fly starts it again within seconds. One now and then is not a worry; many in a row are: open an issue on GitHub (*Issues → New issue*) and paste the line. |
| `greynir` | The writing check's helper started, became ready (`ms` = how long it took), was stopped after a slow text, or crashed. |

How many errors there have been since the last start is on `/admin/health`
(`errors5xx`), when you are logged in as administrator. It counts every answer
the server could not give, including the writing check's "too many at once,
try again" (busy) and "took too long" answers: a few of those on a busy
afternoon are normal; a number that keeps climbing on a quiet day is not. When you report an
error, paste the whole line: it holds nothing private.
