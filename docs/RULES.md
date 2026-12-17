# Rules

1. **Tests first, with a verifiable criterion.** Every feature in FEATURES.md names how it is checked. Write or extend the test, see it fail, then build.
2. **Pure logic lives in `src/core/`** (no DOM, no Electron). Unit test it with Vitest. The renderer only wires DOM to core.
3. **End-to-end tests drive the real app** through Playwright's Electron driver against `tests/fixtures/sample-book.pdf`. Never mock pdf.js in e2e.
4. **Look at it.** After UI changes run `npm run shots` and view the images. Tests prove behaviour, not beauty.
5. **No new dependency without a reason** written in the PR. Current runtime dependency: pdfjs-dist only.
6. **Local and private.** No network calls, no telemetry, no accounts. Data lives in one JSON file in the user data folder.
7. **Never lose the reader's place.** Any change touching navigation must keep the F3 resume test green.
8. **Every 10th conclusion is a cleanup pass** (see WORKFLOW.md): delete dead code, collapse needless abstractions, shrink.
9. **PRs are small and self-merging**: CI green → squash-merge. Update HANDOFF.md and CONCLUSIONS.md in the same PR.
10. **Security defaults stay on**: contextIsolation, sandbox, no nodeIntegration, CSP in index.html, main process only reads `.pdf` files.
