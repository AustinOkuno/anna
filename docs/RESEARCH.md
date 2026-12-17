# Research: what makes a PDF *book* pleasant to read

Goal: anna is a personal desktop reader for whole books that arrive as PDFs.
PDFs are fixed-layout, so the best readers either (a) make the page itself
calmer (crop, spread, themes, navigation) or (b) pull the text out and reflow
it like an e-book. We surveyed the readers people recommend most for that job
and kept only the features that clearly earn their place.

## Readers surveyed

| Reader | What it does best (the "golden" parts) | What we skip |
|---|---|---|
| **KOReader** (e-ink, open source) | Reflow of PDFs via k2pdfopt, automatic margin cropping, page-turn reading with strong progress info (pages left in chapter, time left), per-book settings remembered | Device-oriented menus, very deep option trees |
| **Sioyek** (desktop, open source) | Keyboard-first navigation, reading **ruler** that highlights the current line, searchable TOC, quick-open of recent files, named marks and bookmarks, highlights you can search | Academic extras (portals, smart jump to references) that matter less for novels and non-fiction |
| **Adobe Acrobat – Liquid Mode** | Turns a PDF into a reflowed reading view with adjustable font size, spacing and a collapsible outline | Cloud/AI dependency, account requirement |
| **Apple Books / Kindle** | Typography controls (font, size, line height, margins), themes (white, sepia, gray, dark), progress as % and "time left in chapter", library with covers and reading state | Store, sync |
| **Zotero 7 reader** | Clean sidebar for TOC and annotations, highlights with notes, export annotations to Markdown, dark appearance for pages | Research library management |
| **Foliate / Readest** | Beautiful paginated e-book layout, two-column spreads on wide windows, smooth themes | EPUB-specific features |
| **Okular / Zathura / SumatraPDF** | Fast, distraction-free, two-page "book" spreads, invert colors, remembering last position, full keyboard control | Editing, forms |
| **PDF Reflow / ReadEra / Moon+** | De-hyphenation and header/footer/page-number removal when reflowing | Mobile UI |

Sources: [Sioyek](https://github.com/ahrm/sioyek),
[KOReader wiki](https://github.com/koreader/koreader/wiki/),
[k2pdfopt options](https://willus.com/k2pdfopt/help/options.shtml),
[Adobe Liquid Mode](https://www.adobe.com/acrobat/hub/what-is-adobe-liquid-mode),
[TechRadar best ebook readers 2026](https://www.techradar.com/best/best-free-ebook-reader),
[Zotero forum on Sioyek features](https://forums.zotero.org/discussion/comment/422612).

## Reasoning

1. **Two views beat one.** Scanned or image-heavy books can't be reflowed, and
   tables/figures break under reflow. So anna keeps a faithful **Page view**
   and adds a **Book view** (reflow). Switching keeps your place.
2. **Reflow quality is the whole game.** The cheap version (dump text) is
   unreadable. The details that matter, learned from KOReader/k2pdfopt and
   PDF Reflow: join lines into paragraphs, rejoin hyphenated words, drop
   running headers/footers and page numbers that repeat across pages, detect
   headings by font size.
3. **Comfort features are cheap and high value**: themes (light, sepia, dark,
   black), font/size/line-height/width controls, auto-crop margins in page
   view, two-page spread.
4. **Never lose your place.** Every reader that people love remembers position
   per book, shows progress honestly, and estimates time left.
5. **Keyboard first, mouse friendly.** Sioyek and Zathura prove readers stay in
   flow when everything is a keystroke away.
6. **Annotations should leave the app.** Zotero's Markdown export is the model.
7. **Personal use = local, offline, no accounts.**

## Conclusion → see [FEATURES.md](FEATURES.md)
