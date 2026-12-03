## What and why

<!-- One or two sentences. Link the item number from the improvement list if there is one (e.g. "#78"). -->

## How it was checked

- [ ] `npm test` passes (and `npm run test:all` if the change reaches what a slow test covers)
- [ ] `node tools/build.mjs` builds, and I opened `dist/fallaskoli-v*.html`
- [ ] If the data changed: `./scripts/build.sh --accept` was run and the parse-diff read
- [ ] An entry under `## Unreleased` in CHANGES.md

## Anything the reviewer should look at closely
