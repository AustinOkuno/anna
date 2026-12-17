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
- **Packaging**: esbuild bundles pdf.js into `dist/`, so it is a devDependency; electron-builder then ships only `dist/` and the icon. Unsigned macOS builds need right-click → Open the first time.
- **Perf baseline** (600-page synthetic book, CI-class Linux box): first page 1.0 s, text indexed 3.3 s, Book view build 0.7 s. Probe: `BIG_PDF=/path npx playwright test -c tests/visual perf`.
- **E2E races**: opening the sidebar resizes Page view, which rebuilds its slots; measuring a slot mid-rebuild returns width 0. Wait for a stable, non-zero layout before measuring.
- **Real PDFs split lines into fragments** at arbitrary points (font changes, kerning). A gutter test must treat two fragments that meet across the gutter with only a word gap as one spanning line.
- **CI is slower than the dev box**: Playwright assertions use a 15 s timeout.
- **Waiting for an open in e2e**: two copies of the fixture share a title, so wait on something that differs (the page number), not the title.
- **Views share root elements across books.** Anything a view attaches to a shared root (listeners, observers) must be removed in `destroy()`; use an `AbortController` signal for listeners. Leaked listeners silently wrote the old book's position into the new one.
- **Async work needs a generation check.** Rendering, cropping, opening a file and speech all finish late; compare a generation number after each await and drop stale results.
- **A second-opinion review agent pays off.** One read-only reviewer found 10 real bugs the tests didn't cover. Do one before each release.
