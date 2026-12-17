# Skill: tune Book view reflow

Reflow lives in `src/core/reflow.ts` and is pure. See what it does to any PDF:

```bash
npm run reflow -- book.pdf 10 20   # pages 10–20, headings as "## ", paragraphs tagged with their page
```

To fix a book that reflows badly:

1. Reproduce with synthetic items in `tests/unit/reflow.test.ts` using the `page()` helper
   (`[text, x, y, size]`, y measured from the bottom like PDF).
2. Find which stage is wrong: `splitColumns` (gutter detection), `groupLines` (items → lines), the furniture filter (headers,
   footers, page numbers), `bodySize`/heading detection, paragraph breaking, or `joinLines`.
3. Change the smallest threshold that fixes it, and keep every existing test green.

Known limits: two columns are supported, three or more are not; tables are read left-to-right by line;
footnotes are kept inline. Scanned PDFs have no text, so Book view shows a message and
Page view is the way to read them.
