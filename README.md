# anna

**A calm desktop reader for whole books that come as PDFs.**

PDFs are made for printing, not reading. anna keeps the faithful page when you need it and
turns the text into a real e-book page when you don't.

## Features

- **Book view**: reflows the PDF's text into comfortable pages: joins broken lines, undoes
  hyphenation, removes running headers and page numbers, keeps chapter headings, and reads
  two-column pages in the right order.
- **Typography**: serif/sans/mono, size, line spacing, line width, justification.
- **Page view**: continuous scroll, fit width / fit page / zoom (also Ctrl/⌘+wheel), two-page book spread, automatic margin cropping, all remembered per book.
- **Themes**: light, sepia, dark, black (pages are smart-inverted in dark themes).
- **Never lose your place**: every book reopens where you left it, in the view you left it.
- **Library** with covers, progress and a one-click "Continue reading".
- **Contents** sidebar from the PDF outline, **full-text search** (accent-insensitive), **go to page** by printed page label.
- **Progress**: page or screen, percent, and time left in the chapter, learned from your reading speed.
- **Highlights with notes and bookmarks**, exported to Markdown.
- **Reading ruler** to keep your eye on the line, and **read aloud** with your system's voices.
- **Links and back/forward**: links inside the PDF work, and `Alt+←` takes you back after any jump.
- **Keyboard first**: press `?` for every shortcut.

Private by design: no accounts, no network, one local data file.

## Install

Download the installer for your system from the
[Releases page](https://github.com/AustinOkuno/anna/releases) (`.dmg` for macOS, `.exe` for
Windows, `.AppImage` for Linux). The builds are unsigned: on macOS, right-click anna → Open the
first time; on Windows, choose "More info → Run anyway".

anna registers as a PDF viewer, so you can also use "Open with → anna".

## Run from source

Requires Node.js 22+.

```bash
git clone https://github.com/AustinOkuno/anna
cd anna
npm ci
npm start                 # or: npm start -- /path/to/book.pdf
```

## Shortcuts (most used)

| Key | Action |
|---|---|
| `→` / `←`, `j` / `k` | next / previous page |
| `Space` / `Shift+Space` | next / previous screen |
| `b` | switch Page ↔ Book view |
| `t` | contents and notes sidebar |
| `Ctrl/⌘+F` | search |
| `p` | go to page |
| `m` | bookmark page |
| `+` / `-` | zoom (Page view) or text size (Book view) |
| `d` / `c` | two-page spread / crop margins |
| `n` | cycle theme |
| `r` | reading ruler |
| `a` | read aloud |
| `Alt+←` / `Alt+→` | back / forward after a jump |
| `?` | all shortcuts |

## Development

```bash
npm run check   # typecheck + unit tests + end-to-end tests
npm run shots   # screenshots of the main screens to /tmp/anna-shots
npm run dist    # build an installer for this OS into release/
```

Publishing: push a tag such as `v0.2.0` and the Release workflow builds macOS, Windows and Linux installers.

Code map: `src/core/` pure logic (reflow, search, progress, library, settings, keys, crop,
annotations) with unit tests; `src/renderer/` the UI; `src/main/` the Electron shell.

How this project is built and how to continue it: [HANDOFF.md](HANDOFF.md),
[docs/WORKFLOW.md](docs/WORKFLOW.md), [docs/RULES.md](docs/RULES.md).
Why these features: [docs/RESEARCH.md](docs/RESEARCH.md), [docs/FEATURES.md](docs/FEATURES.md).

## License

MIT
