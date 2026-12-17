# Workflow: the recursive loop

anna is built by an orchestrator agent that loops until the app is done.

```
input (idea, bug, test failure, screenshot)
  → reflect: what is the most valuable next step? what could go wrong?
  → gather: read code, docs, run the app, search the web if the answer can change
  → conclude: one decision, written as a numbered entry in CONCLUSIONS.md
  → act: test first, then code; run `npm run check`; look at `npm run shots`
  → the result becomes the next input
```

## Cadence
- **Each conclusion** gets a line in [CONCLUSIONS.md](CONCLUSIONS.md): number, decision, why, evidence.
- **Every 10th conclusion** is a cleanup pass in the spirit of Karpathy's "delete code" habit:
  find unused exports (`npx tsc --noEmit` with `noUnusedLocals`, grep for callers), remove
  features nobody uses, inline one-use helpers, flatten abstractions that add no value, and
  record lines removed.
- **Before stopping**, ask: "Is there nothing else to iterate on or improve?" If something remains, keep going.

## Review
Before a release, run one read-only review agent over `src/` asking for ranked correctness bugs with repro and fix. Turn each confirmed bug into a regression test where possible.

## Branches and PRs
- Branch per cycle: `claude/<short-topic>`.
- PR body: what changed, the conclusion numbers it implements, test evidence.
- Merge when CI is green (squash). Then update HANDOFF.md.

## Parallel work
Core modules in `src/core/` are independent and can be built by parallel agents in separate
worktrees, each with its own unit tests. Renderer wiring (`src/renderer/app.ts`) is a single
integration point: one agent at a time.

## Pausing
The owner may stop a session to save usage and later say "go". On "go": read HANDOFF.md,
run `npm ci && npm run check`, and continue with "Next steps".
