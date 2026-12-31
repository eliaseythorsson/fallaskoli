#!/bin/bash
# Fallaskóli — full build.
#
# Regenerates every byte of data from pinned sources, validates every parse
# against BÍN and the government table, runs the tests, and refuses to finish
# if the data changed since the last accepted build.
#
#   ./scripts/build.sh            build and verify
#   ./scripts/build.sh --accept   accept a reviewed change to the data (manifest)
#
# Needs Python 3.10+ (PYTHON=/path/to/python3 to choose one), Node 22+, and
# for the browser checks a Chromium (CHROME_PATH=/path/to/chrome).
set -euo pipefail
cd "$(dirname "$0")/.."   # the repository root, wherever this is run from

ACCEPT=""
[ "${1:-}" = "--accept" ] && ACCEPT="--accept"
export PYTHONHASHSEED=0        # so the build is reproducible word for word

echo "── 1. dependencies ─────────────────────────────────────────────────"
py_ok() { "$1" -c 'import sys; sys.exit(0 if sys.version_info >= (3,10) else 1)' 2>/dev/null; }
PY=""
if [ -n "${PYTHON:-}" ]; then
  py_ok "$PYTHON" || { echo "  PYTHON=$PYTHON is not Python 3.10 or newer." >&2; exit 1; }
  PY="$PYTHON"
else
  for candidate in python3.14 python3.13 python3.12 python3.11 python3.10 python3 python; do
    command -v "$candidate" >/dev/null 2>&1 || continue
    if py_ok "$candidate"; then PY="$candidate"; break; fi
  done
fi
if [ -z "$PY" ]; then
  echo "  This build needs Python 3.10 or newer (macOS ships 3.9: install one" >&2
  echo "  from python.org or Homebrew, then open a new terminal)." >&2
  exit 1
fi
echo "  python: $("$PY" -c 'import platform,sys;print(platform.python_version(),"—",sys.executable)')"

"$PY" -m pip --version >/dev/null 2>&1 || "$PY" -m ensurepip --upgrade >/dev/null 2>&1 || true
"$PY" -m pip --version >/dev/null 2>&1 || {
  echo "  $PY has no pip (Debian/Ubuntu: apt install -y python3-pip)." >&2; exit 1; }
if [ "$(uname -s)" = "Linux" ] && [ "$(uname -m)" = "aarch64" ]; then
  echo "  NOTE: islenska/reynir ship no ARM Linux wheels; pip will compile them." >&2
fi
PIP_FLAGS=""
"$PY" -m pip install --help 2>/dev/null | grep -q -- "--break-system-packages" && PIP_FLAGS="--break-system-packages"
"$PY" -m pip install -r requirements/build.txt $PIP_FLAGS -q
npm ci --no-audit --no-fund --silent 2>/dev/null || npm install --no-audit --no-fund --silent

echo "── 2. frequency list, ÍNO and LÍNO-2 (committed, not fetched) ──────"
# Every file in sources/ has its checksum beside it, checked here before any of
# it is read: the frequency list, the counts of written Icelandic
# (igc_forms.tsv, made by tools/igc-forms.py, issue #137), ÍNO (the dictionary
# pipeline/build_freq.py reads its register labels from) and LÍNO-2.
# LÍNO-2 (issue #9) is not in the repository until the owner adds it once.
# Without it the build warns and goes on as if the list were empty (the data
# is what it was before LÍNO-2); with it, its checksum is required.
SUMS="freq_raw.sha256 igc_forms.sha256 islensk_nutimamalsordabok_2026-02.sha256"
if [ -f sources/lino2.csv ]; then
  [ -f sources/lino2.sha256 ] || {
    echo "  sources/lino2.csv is there but sources/lino2.sha256 is not:" >&2
    echo "    (cd sources && sha256sum lino2.csv > lino2.sha256)" >&2; exit 1; }
  SUMS="$SUMS lino2.sha256"
else
  BAR='!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!!'
  { echo "$BAR"; echo "WARNING: LÍNO-2 IS NOT IN THE BUILD. It goes on as if the list were empty."
    "$PY" -c 'import sys; sys.path.insert(0,"pipeline"); import lino; sys.stderr.write(lino.MISSING)'
    echo "$BAR"; } >&2
fi
# (a checksum names its file without a folder, so it is checked from inside sources/)
for SUM in $SUMS; do
  if command -v sha256sum >/dev/null 2>&1; then (cd sources && sha256sum -c "$SUM")
  elif command -v shasum >/dev/null 2>&1; then (cd sources && shasum -a 256 -c "$SUM")
  else echo "  Neither sha256sum nor shasum found." >&2; exit 1; fi
done

echo "── 3. data ─────────────────────────────────────────────────────────"
# The parse guard and the content reader first, on their own (standard library
# only, a second): a mistake there should not wait for Greynir (issue #181).
"$PY" -m unittest discover -s pipeline/tests -q
# The Python modules are in pipeline/; each finds data/, content/ and
# sources/ from its own place, so the working folder does not matter (#181).
"$PY" pipeline/build_freq.py        # repair encoding, blend two sources, rank lemmas -> data/freq_lemmas.json
"$PY" pipeline/build_lexicon.py     # paradigms out of BÍN           -> data/lexicon.json
"$PY" pipeline/build_sentences.py   # parse + guard every token      -> data/sentences.json
"$PY" pipeline/build_bundle.py      # lexicon + sentences + classes + definitions -> data/data_bundle.js
"$PY" pipeline/build_exercises.py   # content/*/*.tsv, every form looked up in BÍN -> data/exercises.js
"$PY" pipeline/build_word_parts.py  # the two parts of each LÍNO-2 compound (#139) -> data/word_parts.js
node tools/licenses.mjs    # requirements/build.txt + package.json -> data/licenses.js
node tools/coverage.mjs --json | tail -14

echo "── 4. manifest ─────────────────────────────────────────────────────"
node tools/manifest.mjs $ACCEPT

echo "── 5. tests ────────────────────────────────────────────────────────"
node --test "tests/**/*.test.js"
npm run -s typecheck          # tsc over the // @ts-check modules (docs/TYPES.md)

echo "── 6. bundle ───────────────────────────────────────────────────────"
node tools/build.mjs          # ES modules -> dist/fallaskoli-v<version>.html
node tools/review.mjs         # every hand-written item on one page -> dist/review.html

echo "── 7. real Chromium on the built file ──────────────────────────────"
# The browser test exits 2 when, and only when, no Chromium is available.
set +e; node tools/browser-test.mjs; RC=$?; set -e
if [ "$RC" = "2" ]; then echo "  (skipped: no Chromium — set CHROME_PATH)"
elif [ "$RC" != "0" ]; then echo "  THE BROWSER TEST FAILED (code $RC)."; exit "$RC"; fi

# A new pupil's first run and first sittings (Námsleiðin) have a test of
# their own: the browser test above starts from a new pupil hundreds of
# times to check other things.
set +e; node tools/guide-flow-test.mjs; RC=$?; set -e
if [ "$RC" = "2" ]; then echo "  (skipped: no Chromium — set CHROME_PATH)"
elif [ "$RC" != "0" ]; then echo "  THE FIRST-RUN TEST FAILED (code $RC)."; exit "$RC"; fi

echo "── 8. the server and the app together ──────────────────────────────"
set +e; node tools/server-test.mjs; RC=$?; set -e
if [ "$RC" = "2" ]; then echo "  (skipped: no Chromium — set CHROME_PATH)"
elif [ "$RC" != "0" ]; then echo "  THE SERVER TEST FAILED (code $RC)."; exit "$RC"; fi

echo
echo "built dist/$(node --input-type=module -e 'import {HTML_NAME} from "./lib/version.mjs"; process.stdout.write(HTML_NAME)')"
