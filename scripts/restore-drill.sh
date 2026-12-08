#!/usr/bin/env bash
# Fallaskóli — rehearse a restore, on this computer, without touching the website.
#
#   ./scripts/restore-drill.sh <backup file>          restore it into a new folder and start a
#                                                     local server on it, to log in and look
#   ./scripts/restore-drill.sh --check <backup file>  only say what is in it, and stop
#
# The backup file is the encrypted one from *Umsjón → Öryggisafrit* or from the
# Cloudflare R2 bucket (afrit/fallaskoli-afrit-<date>.json). The passphrase is
# asked for and not shown (or taken from FALLASKOLI_BACKUP_KEY).
#
# A backup that nobody has restored is a hope, not a backup (#164). This is
# the rehearsal: it proves the file opens with the passphrase you have, and
# that the accounts and the progress in it are what you expect.
#
# What it never does: it does not read or write the website, Fly or the
# project's own server/data. The restored data goes into a new folder made
# with mktemp -d, outside the project, and that folder is DELETED when the
# script ends: it holds real accounts and real children's progress, and a
# forgotten copy of that on a laptop is what the backup's encryption exists
# to prevent (docs/PRIVACY.md).
#
# Stop the local server with Ctrl + C.

set -u
cd "$(dirname "$0")/.."

say()  { printf '%s\n' "$*"; }
fail() { printf '\nSTOPP: %s\n' "$*" >&2; exit 1; }

CHECK_ONLY=""
[ "${1:-}" = "--check" ] && { CHECK_ONLY=1; shift; }
FILE="${1:-}"
if [ -z "$FILE" ]; then
  say "Drag the backup file into this window and press Enter:"
  read -r FILE
  # A dragged path arrives quoted or with backslashes before spaces.
  FILE="${FILE%\"}"; FILE="${FILE#\"}"; FILE="${FILE%\'}"; FILE="${FILE#\'}"; FILE="${FILE//\\ / }"
fi
[ -f "$FILE" ] || fail "There is no file at: $FILE"
FILE="$(cd "$(dirname "$FILE")" && pwd -P)/$(basename "$FILE")"

command -v node >/dev/null 2>&1 || fail "Node is not installed. Get version 22 from https://nodejs.org and open a NEW Terminal window."

# Is it a backup at all? (Says its size and date, nothing of what is in it.)
node tools/offsite-backup.mjs check "$FILE" || fail "That file is not an encrypted Fallaskóli backup."

if [ -z "${FALLASKOLI_BACKUP_KEY:-}" ]; then
  printf 'The backup passphrase (it is not shown as you type): '
  read -r -s FALLASKOLI_BACKUP_KEY; printf '\n'
fi
export FALLASKOLI_BACKUP_KEY

DRILL_DIR="$(mktemp -d "${TMPDIR:-/tmp}/fallaskoli-restore.XXXXXX")" || fail "Could not make a temporary folder."
DRILL_DIR="$(cd "$DRILL_DIR" && pwd -P)"
case "$DRILL_DIR/" in
  "$PWD"/*) rmdir "$DRILL_DIR"; fail "The temporary folder is inside the project; set TMPDIR to a folder outside it." ;;
esac
chmod 700 "$DRILL_DIR"
SERVER_PID=""
cleanup() {
  [ -n "$SERVER_PID" ] && kill "$SERVER_PID" 2>/dev/null && wait "$SERVER_PID" 2>/dev/null
  # Only ever the folder this run made: its name is checked before it goes.
  case "$DRILL_DIR" in
    */fallaskoli-restore.??????) rm -rf -- "$DRILL_DIR"; say; say "The restored copy is deleted from this computer ($DRILL_DIR)." ;;
  esac
}
trap cleanup EXIT
trap 'exit 130' INT TERM

export FALLASKOLI_DATA="$DRILL_DIR/data"
mkdir -p "$FALLASKOLI_DATA"

say
node server/backup.mjs lesa "$FILE" || fail "The backup could not be read. A wrong passphrase is the usual reason; the file and the website are untouched."
unset FALLASKOLI_BACKUP_KEY

# Who is in it, by role: names stay out of what is printed.
node --input-type=module -e '
  import fs from "node:fs";
  const users = JSON.parse(fs.readFileSync(process.env.FALLASKOLI_DATA + "/users.json", "utf8"));
  const by = {};
  for (const u of users) by[u.role] = (by[u.role] || 0) + 1;
  console.log("In the backup: " + (Object.entries(by).map(([r, n]) => n + " " + r).join(", ") || "no accounts") + ".");
' || fail "The restored folder has no readable users.json."

if [ -n "$CHECK_ONLY" ]; then
  say "The backup opens with this passphrase and restores. Nothing else was done."
  exit 0
fi

HTML="dist/$(node -e 'import("./lib/version.mjs").then(m=>console.log(m.HTML_NAME))')"
[ -f "$HTML" ] || node tools/build.mjs >/dev/null || fail "The program could not be built (node tools/build.mjs)."

export PORT="${PORT:-8099}"
export FALLASKOLI_CONTROLLER="Endurheimtaræfing (ekki vefurinn)"
export FALLASKOLI_CONTACT="þetta er afrit á tölvu umsjónarmanns"
say
say "Starting a local server on the restored copy. Open:"
say "    http://localhost:$PORT"
say "Log in as a test pupil with the password it had when the backup was made,"
say "and see that the progress is there. Then press Ctrl + C here."
say
node server/server.mjs &
SERVER_PID=$!
wait "$SERVER_PID"
