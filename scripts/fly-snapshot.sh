#!/usr/bin/env bash
# Fallaskóli — ask Fly for a snapshot of the website's data disk, for
# .github/workflows/deploy.yml ("A snapshot of the data disk").
#
#   scripts/fly-snapshot.sh <volume id> <app>
#
# Exit status:
#   0  the snapshot is scheduled; deploy.yml then waits until it is made.
#   3  Fly refused because no machine has ever mounted this disk
#      ("unable to perform backup against uninitialized volume"). Nothing on
#      it can be lost: it is empty, or it was made from a snapshot that is
#      still there. So deploy.yml goes on without a snapshot (#270). This happens only on a brand-new disk: a first setup that
#      stopped half-way, or a new disk made from a snapshot (docs/WEBSITE.md,
#      "Restoring", case 1).
#   1  anything else went wrong: no snapshot, so no deploy.
#
# Only that one message, from a command that failed, lets the deploy through.
# Fly's own words are printed as they came (they hold no secret: the key is
# in FLY_API_TOKEN, which flyctl does not print and GitHub masks).

set -u

vol="${1:?volume id}"
app="${2:?app name}"
UNINITIALIZED='unable to perform backup against uninitialized volume'

status=0
out="$(flyctl volumes snapshots create "$vol" -a "$app" 2>&1)" || status=$?
[ -z "$out" ] || printf '%s\n' "$out"

if [ "$status" -eq 0 ]; then
  exit 0
fi
if grep -qF -- "$UNINITIALIZED" <<<"$out"; then
  echo "::notice title=No snapshot: the disk has never been used::Fly cannot snapshot $vol because no machine has mounted it yet, so nothing on it can be lost (it is empty, or made from a snapshot). Deploying without a snapshot (docs/WEBSITE.md, \"If something goes wrong\")."
  exit 3
fi
echo "::error title=No snapshot, no deploy::Fly could not take a snapshot of $vol (flyctl exit status $status; its message is above). The website keeps the previous version."
exit 1
