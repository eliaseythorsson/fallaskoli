# LÍNO-2, first batch: what is left (#24)

**In development.** Everything that needs no key is done and checked against
the data as it is now (Greynir 4.4, 31 December 2026). Two steps call the
Claude API and wait for an `ANTHROPIC_API_KEY`. Nothing here has reached
`content/`, `data/` or a pupil.

| | |
|---|---|
| First pass | done: 139 pairs of a word and a frame, for 65 nouns. Claude Opus 5.5 answered the tool's prompt in a Claude Code session, not through the API (`opus-agent/`) |
| Parse | done: **127 pass**, 12 refused. Nine frames take no other word since the bank changed; three have *heiti* read as *heit* |
| Written Icelandic (Icegrams) | done: 41 of the 127 never seen there, so they come first in the queue |
| **Second opinion** (Fable 5.2) | **waits for a key.** 63 calls; well under $1 |
| The owner's queue | made by the step above: about 61 sentences (the 41, a sample of 20, and every *no*) |
| **New sentences** (#23, Fable 5.2) | **waits for a key.** 184 words with fewer than 5 sentences; estimate $12–44 |

`accept.mjs` refuses a batch whose second opinion is not from the API. That is
on purpose: leave it so.

## The steps, in order

The Python with Greynir (`requirements/build.lock.txt`) must be first on
`PATH`. Give the key in the shell only; never write it in a file here.

```
export ANTHROPIC_API_KEY=…
B=review/lino-rammar/1ea0754103aa7832-v1

# 1. the second opinion, and the queue
node tools/lino-frames/check.mjs --candidates $B/opus-agent/candidates.tsv --icegrams-counts $B/icegrams.tsv
node tools/review.mjs                 # dist/review.html, "LÍNO-2: pör til yfirferðar"
#    write já or nei on every line of $B/yfirferd.tsv

# 2. take the pairs in
node tools/lino-frames/accept.mjs --by "eigandi, <dags.>" --dry-run
node tools/lino-frames/accept.mjs --by "eigandi, <dags.>"
./scripts/build.sh                    # stops at the manifest: read the parse-diff

# 3. new sentences, once the pairs are built (a word that has reached 5 drops out)
node tools/lino-frames/fillin.mjs --words "$(cat $B/opus-agent/fillin-words.txt)" --dry-run    # the estimate, free
node tools/lino-frames/fillin.mjs --words "$(cat $B/opus-agent/fillin-words.txt)"
node tools/review.mjs                 # "LÍNO-2: nýjar setningar til yfirferðar"
node tools/lino-frames/fillin-accept.mjs --by "eigandi, <dags.>"
./scripts/build.sh
```

If the bank or the parser has changed before step 1, run the free part again
first: `node tools/lino-frames/check.mjs --no-second --icegrams --candidates $B/opus-agent/candidates.tsv`.
