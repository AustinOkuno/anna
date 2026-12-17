# Handoff

_Last updated: 2026-12-17 by the orchestrator (session 1)._

## State
- v0.1 reader works end to end: library, page view (zoom, fit, spread, crop), Book view
  (reflow, typography, ruler), themes, TOC, search, bookmarks, highlights with notes,
  Markdown export, shortcuts, resume.
- Tests: 36+ unit (Vitest) and 12 e2e (Playwright + Electron), all green. CI in `.github/workflows/ci.yml`.
- Conclusions logged: see `docs/CONCLUSIONS.md` (next number is in that file).

## Next steps (in order)
1. Packaging: electron-builder config and a release workflow so the owner can install anna on macOS/Windows/Linux.
2. Conclusion #10: cleanup pass (dead code, bloat).
3. Real-book hardening: test reflow on a long public-domain PDF (e.g. a Project Gutenberg PDF), measure open time and extraction time on 500+ pages.
4. Polish: page-view text selection layer, smooth page transitions, remember window size.

## How to resume
`npm ci && npm run check`, read `docs/WORKFLOW.md`, continue with Next steps.
