# Domain docs

What to read about the program's domain before exploring the code, and how to
keep it in step.

## Before exploring, read these

- **`CONTEXT.md`** at the repository root: the glossary. One context, one file.
- **`docs/adr/`**: the decisions on record. Read those that touch the area you
  are about to work in.

`README.md` says where everything is; `docs/ARCHITECTURE.md` how the parts fit.

## Use the glossary's vocabulary

When your output names a domain concept (an issue title, a proposal, a test
name), use the term as `CONTEXT.md` defines it, not a synonym it avoids.

If the concept you need is not in the glossary, either you are inventing
language the project does not use (reconsider), or there is a real gap: add the
term to `CONTEXT.md` in the same change, or say so in the PR.

## Flag ADR conflicts

If your change contradicts an ADR, say so explicitly rather than silently
overriding it:

> _Contradicts ADR 0004 (server grading off unless switched on), but worth
> reopening because…_

A new decision that later work must respect gets a new numbered file in
`docs/adr/`, next to the existing ones.
