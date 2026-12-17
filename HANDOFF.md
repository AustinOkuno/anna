# Handoff

_Last updated: 2026-12-17 by the orchestrator (session 1). Version 0.2.0._

## State
anna is feature complete for v0.2 and released through GitHub Actions (push a `v*` tag).

- **Reading**: Page view (scroll, fit, zoom, Ctrl+wheel, spread, crop) and Book view (reflow with
  headers/page numbers removed, de-hyphenation, two-column pages, typography, ruler, read aloud).
- **Navigation**: TOC, search, go to page label, PDF links, back/forward, progress bar seek, time left.
- **Library**: covers, progress, continue reading, per-book position, view and page layout.
- **Notes**: bookmarks, highlights with notes, Markdown export.
- **Tests**: 40 unit, 16 e2e, CI on every PR. Perf probe: 600 pages index in ~3 s.
- **Conclusions** 1–15 in `docs/CONCLUSIONS.md`. Next cleanup pass is #20.

## Next steps (only if the owner wants more)
1. Page-view text layer (select and copy text, show search hits and highlights on the page itself).
2. Figures in Book view (placeholders that link back to the page, or cropped images).
3. EPUB support (the Book view renderer already handles reflowable text).
4. OCR for scanned PDFs (Tesseract.js) so they can use Book view and search.
5. Signed macOS/Windows builds (needs the owner's certificates).

## How to resume
Read `CLAUDE.md`, then `npm ci && npm run check` (prefix e2e with `xvfb-run -a` on headless Linux).
Follow `docs/WORKFLOW.md`. Log each decision in `docs/CONCLUSIONS.md`.
