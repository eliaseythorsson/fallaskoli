#!/bin/bash
# Double-click this file to bring this folder and GitHub in step — and with
# them the website.
#
#   1. Changes made on GitHub (a merged pull request, Claude's work) come down
#      into this folder.
#   2. Changes you made in this folder go up to GitHub.
#   3. GitHub then tests the new version and, if every test passes, puts it on
#      the website by itself (about 10 minutes). If a test fails, the website
#      keeps the previous version and nothing breaks.
#
# The pupils' accounts and progress live on the website's own disk; nothing
# here touches them. Running this when nothing has changed is harmless.
set -uo pipefail
cd "$(dirname "$0")/.." || exit 1
REPO_URL="https://github.com/eliaseythorsson/fallaskoli"

bold() { printf '\n\033[1m%s\033[0m\n' "$*"; }
green() { printf '\033[32m%s\033[0m\n' "$*"; }
stop() {
  printf '\n\033[31mSTOPPED:\033[0m %s\n' "$*" >&2
  read -r -p "Press Enter to close this window. " _
  exit 1
}

command -v git >/dev/null || stop "git is missing. Install it by typing 'xcode-select --install' in Terminal, then try again."
[ -d .git ] || stop "This folder is not linked to GitHub (no .git folder)."
# Use the GitHub login that the 'gh' tool already has, if it is installed.
command -v gh >/dev/null && gh auth setup-git >/dev/null 2>&1

branch="$(git rev-parse --abbrev-ref HEAD)"
if [ "$branch" != "main" ]; then
  if [ -z "$(git status --porcelain)" ]; then
    bold "Switching this folder back to main (it was on '$branch')"
    git switch -q main || stop "Could not switch to main."
  else
    stop "This folder is on the branch '$branch' (not main) and has unsaved changes. Nothing was changed. To bring them to main, follow docs/WEBSITE.md, \"If Update website stops\": in Terminal, in this folder, type  n=\$(git stash list | wc -l); git stash push -u -m update-website && [ \"\$(git stash list | wc -l)\" -gt \"\$n\" ] && git switch main && git stash pop  — then double-click this again."
  fi
fi

bold "1. Your changes in this folder"
# Only files git already knows are sent without asking. A NEW file goes to the
# public GitHub only when you say so: a file that lands in this folder by
# accident — a list of pupils, a backup, a test with real names — must never
# be published by a double-click.
new_files="$(git ls-files --others --exclude-standard)"
if [ -n "$new_files" ]; then
  echo "  New files that have never been sent to GitHub:"
  printf '%s\n' "$new_files" | sed 's/^/    /'
  echo
  echo "  Everything sent to GitHub is public. Send these new files too?"
  read -r -p "  Type yes to send them, or press Enter to leave them out: " answer
  if [ "$answer" = "yes" ]; then
    git add -A
    green "  the new files will be sent"
  else
    echo "  left out: the new files stay in this folder and are not sent"
  fi
fi
git add -u
if ! git diff --cached --quiet; then
  git diff --cached --stat
  echo
  read -r -p "In a few words, what did you change? (Enter = 'Changes from my Mac') " msg
  [ -n "$msg" ] || msg="Changes from my Mac"
  git commit -q -m "$msg" || stop "Could not save the changes."
  green "  saved: $msg"
else
  echo "  none"
fi

bold "2. Changes from GitHub"
if ! git pull -q --rebase origin main; then
  git rebase --abort >/dev/null 2>&1
  stop "Your changes and the ones on GitHub touch the same lines. Nothing was lost and nothing was sent. To merge them, type  git pull --rebase origin main  in Terminal in this folder and follow docs/WEBSITE.md, \"If Update website stops\"."
fi
green "  this folder now has everything that is on GitHub"

bold "3. Sending to GitHub"
if [ "$(git rev-list --count origin/main..main)" != "0" ]; then
  # The deploy runs ESLint among its guards (.github/actions/guards): a lint
  # error would stop the website from updating, so look for one here first.
  if [ -d node_modules ] && command -v npm >/dev/null; then
    echo "  checking the code with ESLint (npm run lint) …"
    npm run -s lint || stop "ESLint found problems (listed above), so nothing was sent: the website would not have updated. Your changes are saved in this folder. Type  npm run lint -- --fix  in Terminal in this folder (it mends most of them; the rest are listed with file and line), then double-click this again."
    green "  ESLint: no problems"
  else
    echo "  (ESLint not checked: node_modules is missing here — run  npm ci  once to check before sending."
    echo "   If it finds something on GitHub, the website keeps the previous version.)"
  fi
fi
if [ "$(git rev-list --count origin/main..main)" = "0" ]; then
  echo "  nothing new to send"
  echo
  green "Everything is up to date."
else
  git push -q origin main || stop "Could not send to GitHub. If it asked for a password: run  gh auth login  in Terminal once (see docs/WEBSITE.md), then try again."
  green "  sent"
  echo
  green "Done. The website updates itself in about 10 minutes."
  echo "To watch it happen, look at: $REPO_URL/actions"
fi
echo
read -r -p "Press Enter to close this window. " _
