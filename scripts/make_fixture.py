"""Generate tests/fixtures/sample-book.pdf: a small 'book' with the traits
that make PDF reflow hard: running headers, page numbers, hyphenated line
breaks, chapter headings, an outline, and wide margins.
Run: python3 scripts/make_fixture.py"""
import os
from reportlab.lib.pagesizes import letter
from reportlab.pdfgen import canvas

OUT = os.path.join(os.path.dirname(__file__), "..", "tests", "fixtures", "sample-book.pdf")
W, H = letter
LEFT, TOP, LINE = 144, H - 150, 16

CHAPTERS = [
    ("Chapter One: The Lighthouse", [
        "The keeper climbed the narrow stairs every evening before the sun went down, carrying a "
        "lantern and a small notebook in which he recorded the weather, the ships, and the moods of the sea.",
        "Nobody in the village remembered a time before the lighthouse. It stood on the black rocks like a "
        "patient question, and every night it answered the darkness with the same steady light.",
    ]),
    ("Chapter Two: The Storm", [
        "The storm arrived without warning on a Tuesday. Waves broke over the harbour wall and the fishing "
        "boats strained against their ropes like restless horses waiting to be released.",
        "Inside the tower the keeper trimmed the wick and wrote a single word in his notebook: extraordinary. "
        "Then he sat down to wait for the morning, listening to the wind.",
    ]),
    ("Chapter Three: The Letter", [
        "A letter came in spring, addressed in a careful hand he did not recognise. The envelope smelled of "
        "cedar and salt, as if it had travelled a very long way to find him.",
        "He read it twice by the window and then once more by the lamp, and when he finally folded it away "
        "he understood that the quiet years were over.",
    ]),
]

def wrap(text, width_chars=56):
    """Greedy wrap that deliberately hyphenates long words at line ends."""
    words, lines, cur = text.split(), [], ""
    for w in words:
        cand = (cur + " " + w).strip()
        if len(cand) <= width_chars:
            cur = cand
            continue
        room = width_chars - len(cur) - 2
        if len(w) >= 9 and room >= 4:
            lines.append(cur + " " + w[:room] + "-")
            cur = w[room:]
        else:
            lines.append(cur)
            cur = w
    if cur:
        lines.append(cur)
    return lines

def main():
    c = canvas.Canvas(OUT, pagesize=letter, invariant=1)
    c.setTitle("The Keeper's Notebook")
    c.setAuthor("anna test fixture")
    page = 1
    for ci, (title, paras) in enumerate(CHAPTERS):
        for rep in range(3):  # 3 pages per chapter
            c.setFont("Times-Italic", 9)
            c.drawCentredString(W / 2, H - 70, "THE KEEPER'S NOTEBOOK")
            y = TOP
            if rep == 0:
                c.bookmarkPage(f"ch{ci}")
                c.addOutlineEntry(title, f"ch{ci}", level=0)
                c.setFont("Times-Bold", 20)
                c.drawString(LEFT, y, title)
                y -= 40
            c.setFont("Times-Roman", 11)
            for p in paras:
                for i, line in enumerate(wrap(p)):
                    c.drawString(LEFT + (18 if i == 0 else 0), y, line)
                    y -= LINE
                y -= LINE * 0.6
            if page == 1:  # an internal link, like a printed book's contents page
                c.setFont("Times-Roman", 11)
                c.drawString(LEFT, 120, "Skip ahead to the storm.")
                c.linkRect("", "ch1", (LEFT, 115, LEFT + 130, 132), relative=0)
            c.setFont("Times-Roman", 9)
            c.drawCentredString(W / 2, 60, str(page))
            c.showPage()
            page += 1
    c.save()

if __name__ == "__main__":
    main()
