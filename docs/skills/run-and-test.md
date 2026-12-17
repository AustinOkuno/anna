# Skill: run and test anna

```bash
npm ci                         # install (downloads Electron)
npm start                      # build and launch the app
npm run typecheck              # strict TypeScript
npm test                       # unit tests (Vitest, src/core)
xvfb-run -a npm run test:e2e   # end-to-end on Linux without a display (drop xvfb-run on a desktop)
xvfb-run -a npm run shots      # screenshots of the main screens → /tmp/anna-shots
npm run fixture                # regenerate tests/fixtures/sample-book.pdf (needs python3 + reportlab)
```

Data folder: the app stores `anna.json` in Electron's userData. Set `ANNA_DATA_DIR` to isolate it (tests do).

Debugging the renderer: add `page.on('console', m => console.log(m.text()))` in a Playwright spec, or open DevTools from View → Toggle Developer Tools.
