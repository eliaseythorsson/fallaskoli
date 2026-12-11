#!/bin/bash
# Double-click this file to bring this folder and GitHub in step — and with
# them the website.
#
#   1. Changes made on GitHub (a merged pull request, Claude's work) come down
#      into this folder.
#   2. Changes you made in this folder go up to GitHub as a pull request: a
#      page that shows what changed, where GitHub tests it first.
#   3. When the test on that page is green, you click "Squash and merge".
#      GitHub then puts it on the website by itself (about 10 minutes). If a
#      test fails, nothing reaches main or the website.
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
    stop "This folder is on the branch '$branch' (not main) and has unsaved changes. Nothing was changed. To bring them to main, follow docs/HOSTING.md §7.2, \"If Update website stops\": in Terminal, in this folder, type  n=\$(git stash list | wc -l); git stash push -u -m update-website && [ \"\$(git stash list | wc -l)\" -gt \"\$n\" ] && git switch main && git stash pop  — then double-click this again."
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

# The pull request this script opened last time, if any: "<branch> <commit>".
# It lives inside .git, so it is never sent anywhere.
PENDING=".git/fallaskoli-update-pr"
pr_state() { command -v gh >/dev/null && gh pr view "$1" --repo "$REPO_URL" --json state -q .state 2>/dev/null; }

bold "2. Changes from GitHub"
git fetch -q --prune origin || stop "Could not reach GitHub. Check the internet connection and try again."
pending_branch=""
if [ -f "$PENDING" ]; then
  read -r pending_branch pending_sha < "$PENDING"
  state="$(pr_state "$pending_branch")"
  case "$state" in
    MERGED)
      # The pull request is in main now; main's copy of it replaces this folder's.
      if [ "$(git rev-parse main)" = "$pending_sha" ]; then
        git reset -q --hard origin/main
      elif ! git rebase -q --onto origin/main "$pending_sha" main; then
        git rebase --abort >/dev/null 2>&1
        stop "Your newest changes and the ones on GitHub touch the same lines. Nothing was lost and nothing was sent. Follow docs/HOSTING.md §7.2, \"If Update website stops\"."
      fi
      green "  your last pull request ($pending_branch) is merged"
      rm -f "$PENDING"; pending_branch="" ;;
    OPEN)
      echo "  your last pull request ($pending_branch) is still open; new changes are added to it" ;;
    CLOSED)
      echo "  your last pull request ($pending_branch) was closed without merging;"
      echo "  your changes are still in this folder and go into a new one"
      rm -f "$PENDING"; pending_branch="" ;;
    *)
      rm -f "$PENDING"; pending_branch="" ;;
  esac
fi
if ! git pull -q --rebase origin main; then
  git rebase --abort >/dev/null 2>&1
  stop "Your changes and the ones on GitHub touch the same lines. Nothing was lost and nothing was sent. To merge them, type  git pull --rebase origin main  in Terminal in this folder and follow docs/HOSTING.md §7.2, \"If Update website stops\"."
fi
green "  this folder now has everything that is on GitHub"

bold "3. Sending to GitHub"
ahead="$(git rev-list --count origin/main..main)"
if [ "$ahead" = "0" ]; then
  rm -f "$PENDING"
  echo "  nothing new to send"
  echo
  green "Everything is up to date."
  echo
  read -r -p "Press Enter to close this window. " _
  exit 0
fi
# The tests on GitHub run ESLint among their guards (.github/actions/guards):
# look for a lint error here first, so the pull request is green first time.
if [ -d node_modules ] && command -v npm >/dev/null; then
  echo "  checking the code with ESLint (npm run lint) …"
  npm run -s lint || stop "ESLint found problems (listed above), so nothing was sent. Your changes are saved in this folder. Type  npm run lint -- --fix  in Terminal in this folder (it mends most of them; the rest are listed with file and line), then double-click this again."
  green "  ESLint: no problems"
else
  echo "  (ESLint not checked: node_modules is missing here — run  npm ci  once to check before sending.)"
fi

if [ -n "$pending_branch" ] && [ "$(git rev-parse main)" = "$pending_sha" ] \
   && [ "$(git rev-parse "origin/$pending_branch" 2>/dev/null)" = "$pending_sha" ]; then
  url="$(gh pr view "$pending_branch" --repo "$REPO_URL" --json url -q .url 2>/dev/null)"
  echo "  nothing new: your pull request is waiting for you to merge it"
  echo "  ${url:-$REPO_URL/pulls}"
  echo
  read -r -p "Press Enter to close this window. " _
  exit 0
fi

branch_name="${pending_branch:-mac/$(date +%Y-%m-%d-%H%M)}"
git push -q --force-with-lease origin "main:refs/heads/$branch_name" \
  || stop "Could not send to GitHub. If it asked for a password: run  gh auth login  in Terminal once (see docs/HOSTING.md §7.1), then try again."
echo "$branch_name $(git rev-parse main)" > "$PENDING"
green "  sent to the branch $branch_name"

if [ -n "$pending_branch" ]; then
  url="$(gh pr view "$branch_name" --repo "$REPO_URL" --json url -q .url 2>/dev/null)"
  green "  the open pull request now has these changes too"
elif command -v gh >/dev/null; then
  if [ "$ahead" = "1" ]; then title="$(git log -1 --format=%s main)"; else title="Changes from my Mac ($(date +%Y-%m-%d))"; fi
  url="$(gh pr create --repo "$REPO_URL" --base main --head "$branch_name" --title "$title" \
    --body "Sent by mac/Update website.command. $(git log --format='- %s' origin/main..main)" 2>/dev/null)" \
    || url=""
fi
[ -n "${url:-}" ] || url="$REPO_URL/compare/main...$branch_name?expand=1"
echo
green "Done. One step left for you, on GitHub:"
echo "  $url"
echo "  When the check on that page is green (about 7 minutes), click \"Squash and merge\"."
echo "  The website then updates itself in about 10 minutes."
command -v open >/dev/null && open "$url"
echo
read -r -p "Press Enter to close this window. " _
