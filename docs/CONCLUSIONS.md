# Conclusion log

Numbered decisions. Every 10th is a cleanup pass.

| # | Conclusion | Why / evidence |
|---|---|---|
| 1 | Ship two views: faithful **Page view** and reflowed **Book view** | Scans and figures can't reflow; prose reads better reflowed (KOReader, Liquid Mode). See RESEARCH.md |
| 2 | Electron + TypeScript + pdf.js, esbuild, Vitest, Playwright; no UI framework | Same engine on every OS, testable headless; UI is small |
| 3 | Generate a fixture book with reportlab that has running headers, page numbers, hyphenation, outline, wide margins | Reflow must be tested against the real pain points |
| 4 | Reflow heuristics: repeated-margin furniture removal, char-weighted body size, indent/gap/terminal paragraph breaks | 9 unit tests; e2e checks no header text in Book view |
| 5 | Book view paginates with CSS columns and tracks an anchor block, not a scroll offset | Position survives font/size/window changes |
| 6 | BookView takes `startBlock`; never report position during construction | e2e F7 failed: view reset reading page to 0 |
| 7 | In spreads the current page is the left page | Matches printed books; tests re-anchor |
| 8 | Replace unicode toolbar glyphs with inline SVG icons | Screenshot showed ◐ and ⌕ rendering as dots |
| 9 | Package with electron-builder (dmg/zip, nsis, AppImage) via a Release workflow; own app icon; pdf.js moved to devDependencies since esbuild bundles it; coalesce Book view relayouts per frame | Owner needs an installable app. Perf probe on a 600-page book: first page 1.0 s, full text indexed 3.3 s, Book view 0.7 s, font change relayout ~0.9 s |
| 10 | **Cleanup pass**: one `renderCanvas` helper replaces three copies of canvas rendering; positioned text is dropped after reflow instead of living for the whole session; removed duplicate WPM default and unused search hit index; untangled a comma-expression in zoom | Karpathy-style pass. No behaviour change: 36 unit + 12 e2e green |
| 11 | Reflow reads two-column pages column by column (gutter detection over the middle band; rows that meet across the gutter stay whole) and measures indentation per page and column so mirrored book margins don't split every line | Real PDF (pdf.js tracemonkey paper) came out interleaved across columns; now reads correctly. 4 new unit tests; `npm run reflow` CLI for tuning |
| 12 | Navigation like a browser: clickable PDF links, back/forward stack over every jump, Ctrl/⌘+wheel zoom, remembered window bounds | Book PDFs have linked contents pages and cross references; jumping without a way back loses the reader's place (Sioyek/Zathura have this). e2e F16–F18 |
| 13 | Read aloud (system voices via Web Speech, paragraph by paragraph, view follows) and a "Continue reading" button | Liquid Mode, Edge and Moon+ all offer read-aloud; most launches are "resume the last book". Read aloud fails soft with a notice when no voices exist (CI) |
| 14 | Page layout (fit, zoom, spread, crop) is remembered per book; new books start from the last layout used | KOReader keeps per-book settings; a scanned book needs cropping, a novel doesn't. e2e F23 with two books |
| 15 | Act on an independent review agent's 10 findings: views now fully tear down (listeners, ResizeObservers) when a book closes; a newer open always wins; removing the open book closes it; crop toggles and renders use generation counters; eviction never drops on-screen pages; Book view position no longer drifts forward; stale highlight selection cleared; read-aloud ignores old chains; sync save on close; unreadable store is kept, not overwritten; file opens queue until the renderer is ready | Review report; 2 new e2e regressions (book switching, removing the open book) |
| 16 | Release v0.2.0 and stop iterating here: the remaining ideas (page text layer, figures in Book view, EPUB, OCR, signing) are each a new project-sized step and are listed in HANDOFF.md for the owner to choose | Asked "is there nothing else to iterate on?": the reading loop the owner asked for is complete and tested; further work changes scope |
