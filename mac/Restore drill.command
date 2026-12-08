#!/bin/bash
# Double-click this file to rehearse a restore from a backup file, on this
# Mac only. It asks for the backup file and its passphrase, restores it into
# a temporary folder, starts a local copy to log in to, and deletes the
# restored copy when you close it. The website is never touched
# (docs/WEBSITE.md, "Restoring").
cd "$(dirname "$0")/.."
bash scripts/restore-drill.sh
echo
read -r -p "Press Enter to close this window. " _
