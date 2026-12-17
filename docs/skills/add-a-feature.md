# Skill: add a feature

1. Add a row to `docs/FEATURES.md` with a **verifiable success criterion**.
2. If it has logic, put it in `src/core/<name>.ts` and write `tests/unit/<name>.test.ts` first.
3. Add an e2e step in `tests/e2e/app.spec.ts` (tests run in order and share one app session; keep state changes at the end of each test predictable).
4. Wire UI in `src/renderer/` (toolbar button in `index.html`, handler in `app.ts`, shortcut in `src/core/keys.ts` — the help dialog reads KEYMAP automatically).
5. `npm run check`, then `npm run shots` and look at the images.
6. Log the decision in `docs/CONCLUSIONS.md`; if you learned something surprising, add it to `docs/LEARNINGS.md`.
