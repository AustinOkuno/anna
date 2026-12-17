# Learnings

- **pdf.js v6**: `PDFDocumentProxy.destroy()` is gone; use `doc.loadingTask.destroy()`. `page.render` takes `{ canvas, viewport }`.
- **Text item size**: `item.height` can be 0 in some PDFs; fall back to `Math.hypot(transform[0], transform[1])`.
- **Electron as root** (CI containers) needs `--no-sandbox`; the e2e launcher always passes it.
- **Book view anchor**: a view must not report a position while it is being constructed. BookView takes `startBlock` so its first `onPosition` is the real one; otherwise it overwrote the reading page with 0.
- **Hidden views have zero width**: BookView skips layout while hidden and re-lays out from its anchor block when the ResizeObserver fires.
- **Two-page spreads**: the current page is the left page of the row. Tests that switch views after a spread must re-anchor.
- **Unicode toolbar glyphs** (◐ ⌕ ☆) render tiny or missing with some system fonts. Use inline SVG.
- **CSS columns pagination**: set the flow element's width to exactly N columns + gaps and a fixed height; overflow columns extend to the right, and one "screen" is `width + gap`. Snap height to whole lines so no line is cut.
- **Reflow heuristics that matter most**: drop margin lines that repeat (digits normalized) on ≥30% of pages; body size = char-weighted most common size; new paragraph on indent, big vertical gap, or short line ending in terminal punctuation; undo hyphenation only before a lowercase letter.
