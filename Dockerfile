# Fallaskóli — the server, as a container.
#
# Nothing is BUILT here. The program (fallaskoli-v*.html) is built on your own
# computer with ./scripts/build.sh, where Python and the grammar libraries are; this
# image only carries the result. That is why it needs no Python, no npm install
# and no particular processor: the server uses nothing but Node itself.
#
#   ./scripts/build.sh          on your computer, first
#   fly deploy          then this file is used        (docs/HOSTING.md)

# Every stage is built on the build container's own pinned images
# (docker/build.Dockerfile): the exact Node and Python versions, each by digest,
# so a re-pushed tag cannot change what is deployed. They are named here
# because Docker reads an ARG in a FROM line only from before the first FROM.
ARG PYTHON_IMAGE=python:3.13.18-slim-bookworm@sha256:f0fa218d5b06f9b9235024fa061cde2cb141f726de52134471053d2d9b5324a3
ARG NODE_IMAGE=node:22.23.4-bookworm-slim@sha256:5ec23b7c622b00547753bc6ffd78085dd868a68aeb41c8e0a1418f033e13d96d

# The plain image is Debian slim, like the `greynir` target that is built on
# it: one Node, the same one the data and the tests were built with.
FROM ${NODE_IMAGE} AS plain

WORKDIR /app

# Exactly what `node server/server.mjs` imports, and no more:
COPY package.json ./
COPY server/*.mjs ./server/
COPY src/js/core ./src/js/core
# The question builders and the hand-written exercises: the server builds a
# duel's questions itself to grade the answers (v6.13, src/js/core/duel.js).
COPY src/js/tasks ./src/js/tasks
# core/examples.js (the worked example of a question type) reads its texts here.
COPY src/js/content/examples.js ./src/js/content/examples.js
# The skill map of one pupil for their teacher (item 83, core/skillmap.js) is
# computed on the server by the very function the pupil's own map is drawn
# from, and that function reads the Lesefni pages for a node's rule.
COPY src/js/content/lessons.js ./src/js/content/lessons.js
# The Orðakort's sense rules (#37): the server looks up the definition an
# explanation is graded against with the card's own function
# (tasks/wordcard.js), which reads these two lists.
COPY src/js/content/wordcards.js src/js/content/syllables.js ./src/js/content/
COPY data/data_bundle.js data/exercises.js ./data/
# lib/: run-time code the server shares with the build — the version (which
# HTML file to serve) and, for installing the program (item 54), the manifest,
# the icons and the service worker made from the HTML it serves. src/sw.js is
# the worker's text, read (not imported) by lib/pwa.mjs.
COPY lib ./lib
COPY src/sw.js ./src/sw.js
# The built program (dist/ is git-ignored; ./scripts/build.sh makes it). The server
# serves the one whose number matches package.json.
COPY dist/fallaskoli-v*.html ./dist/

# FALLASKOLI_TRUST_PROXY is deliberately not set here: an image run with
# nothing in front of it must not believe forwarding headers a visitor can
# write. fly.toml sets it to "fly"; behind Caddy or nginx set it to 1
# (server/auth.mjs `clientIp`, docs/HOSTING.md).
ENV NODE_ENV=production \
    PORT=8080 \
    FALLASKOLI_DATA=/data \
    FALLASKOLI_UID=1000 \
    FALLASKOLI_GID=1000

# No `USER node` here, on purpose. The process STARTS as root for one reason —
# a freshly attached Fly volume is mounted at /data owned by root, and a
# non-root process could not write to it — takes ownership of /data for uid
# 1000 (the image's `node` user) and gives root up before it reads a single
# request: `dropPrivileges` in server/privs.mjs, called first thing by
# server/server.mjs (and by admin.mjs and backup.mjs, run over
# `flyctl ssh console` as root). A `USER node` line would make that first
# start fail on an empty volume.
EXPOSE 8080
CMD ["node", "server/server.mjs"]

# ---------------------------------------------------------------------------
# Optional (critique item 46): the same server WITH the writing check.
#
#   docker build --target greynir -t fallaskoli:greynir .
#
# fly.toml builds this target (`target = "greynir"` under [build]) on a 1 GB
# machine: the checker alone holds ~400 MB.
#
# This target adds Python, GreynirCorrect (`reynir-correct`) and the grammar
# libraries under it: the image is several hundred MB larger, and the checker
# holds ~400 MB of memory while it runs. That is why it is a separate target
# and not the default: a server whose teachers never switch the check on does
# not need it, and without it the app offers the weekly task unchecked. server/writing.mjs starts server/greynir_worker.py
# the first time a group with the check on needs it (docs/SERVER.md).
#
# Pinned like the build container (docker/build.Dockerfile, item 80), and on the very
# same images: Python 3.13.18 and Node 22.23.4, exact, on x86_64. The Python
# packages are installed by hash, wheels only — the build's own lock
# (requirements/build.lock.txt: reynir, islenska, tokenizer and what they pull in)
# together with the writing check's (requirements/writing.lock.txt) —
# so GreynirCorrect cannot move the grammar libraries, and the checker reads
# a text with exactly the parser the data was built with.
# (PYTHON_IMAGE and NODE_IMAGE are declared at the top of this file: Docker
# reads an ARG in a FROM line only from before the first FROM.)
# hadolint ignore=DL3029
FROM --platform=linux/amd64 ${NODE_IMAGE} AS greynir-node
# hadolint ignore=DL3029
FROM --platform=linux/amd64 ${PYTHON_IMAGE} AS greynir
COPY --from=greynir-node /usr/local/bin/node /usr/local/bin/node
COPY requirements/build.lock.txt /tmp/req/requirements-build.txt
COPY requirements/writing.lock.txt /tmp/req/requirements-writing-build.txt
RUN pip install --no-cache-dir --disable-pip-version-check \
      --require-hashes --only-binary=:all: \
      -r /tmp/req/requirements-build.txt -r /tmp/req/requirements-writing-build.txt \
 && rm -rf /tmp/req /root/.cache
# The server drops root for uid/gid 1000 (`node` in the plain image); Debian's
# python image has no such user, so it is made here with the same numbers.
RUN groupadd -g 1000 node && useradd -u 1000 -g 1000 -M -s /usr/sbin/nologin node
WORKDIR /app
COPY --from=plain /app /app
COPY server/greynir_worker.py ./server/greynir_worker.py
ENV NODE_ENV=production \
    PORT=8080 \
    FALLASKOLI_DATA=/data \
    FALLASKOLI_UID=1000 \
    FALLASKOLI_GID=1000 \
    FALLASKOLI_WRITING_PYTHON=python3 \
    PYTHONHASHSEED=0 \
    PYTHONDONTWRITEBYTECODE=1
EXPOSE 8080
CMD ["node", "server/server.mjs"]

# The default image is the plain one above, unchanged: the last stage is what
# `docker build` and `fly deploy` build when no target is named.
FROM plain
