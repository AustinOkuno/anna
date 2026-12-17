# anna feature conclusion

Each feature has a verifiable success criterion. ✅ = shipped and tested.

## Must have (v1)
| # | Feature | Success criterion |
|---|---|---|
| ✅ F1 | Open PDF (dialog, drag-and-drop, CLI arg) | Opening a fixture PDF renders page 1 |
| ✅ F2 | Library of recent books with progress | Reopening the app lists the book with its % read |
| ✅ F3 | Resume position per book | Reopening a book returns to the last page/view |
| ✅ F4 | Page view: continuous scroll, fit width / fit page, zoom | Zoom changes rendered width; scroll changes current page |
| ✅ F5 | Two-page spread (book mode) | In spread mode two pages render side by side |
| ✅ F6 | Auto-crop margins | Cropped page width < uncropped for a page with wide margins |
| ✅ F7 | **Book view (reflow)** with paragraph join, de-hyphenation, header/footer/page-number removal, heading detection | Unit tests on synthetic text items; fixture book shows no running headers |
| ✅ F8 | Typography: font family, size, line height, column width, justify | Changing a control updates CSS variables and persists |
| ✅ F9 | Themes: light, sepia, dark, black (page view uses smart invert) | Theme class applied and persisted |
| ✅ F10 | Table of contents sidebar from the PDF outline | Clicking an entry jumps to its page |
| ✅ F11 | Progress bar, page x of y, % and time left estimate | Estimator unit-tested; footer shows values |
| ✅ F12 | Full-text search with next/previous | Searching a fixture word finds the right page |
| ✅ F13 | Bookmarks and highlights with notes; export to Markdown | Export contains the highlighted text and page |
| ✅ F14 | Keyboard shortcuts + help overlay | Key presses navigate; `?` opens help |
| ✅ F15 | Reading ruler (Sioyek-style line focus) in Book view | Ruler toggles and follows the line |

## Later / maybe
Text-to-speech, EPUB support, OCR for scans, sync. Out of scope for a
personal offline reader v1.

## Tech decision
**Electron + TypeScript + pdf.js**, bundled with esbuild, tested with Vitest
(logic) and Playwright's Electron driver (end-to-end). Reasons: pdf.js is the
most battle-tested open PDF engine with text extraction and outlines (needed
for reflow and TOC); Electron runs the same on macOS, Windows and Linux and is
fully testable headless in CI. Tauri would be lighter but uses different
webviews per OS, and WebKit on macOS renders pdf.js canvases less predictably.
No UI framework: the UI is small, and plain DOM modules keep the code lean.
