## What and why

<!-- One or two sentences. Link the item number from the improvement list if there is one (e.g. "#78"). -->

## How it was checked

- [ ] `npm test` passes (and `npm run test:all` if the change reaches what a slow test covers)
- [ ] `npm run typecheck` and `npm run lint` are clean (and Ruff, if a `*.py` file changed)
- [ ] `node tools/build.mjs` builds, and I opened `dist/fallaskoli-v*.html`
- [ ] If the data was meant to change: the parse-diff was read and is explained above, and only then was
      `./scripts/build.sh --accept` run (an agent: only if the task allowed it). If it was not meant to change,
      `--accept` was not run
- [ ] An entry under `## Unreleased` in CHANGES.md

## Anything the reviewer should look at closely
