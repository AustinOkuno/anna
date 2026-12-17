"""Draw anna's app icon (build/icon.png, 1024px): an open book on a warm tile.
Run: python3 scripts/make_icon.py"""
import os
from PIL import Image, ImageDraw

S = 1024
OUT = os.path.join(os.path.dirname(__file__), "..", "build", "icon.png")
img = Image.new("RGBA", (S, S), (0, 0, 0, 0))
d = ImageDraw.Draw(img)
m = 80
d.rounded_rectangle([m, m, S - m, S - m], radius=200, fill=(138, 90, 43))           # tile
# open book: two pages meeting at a spine
paper, line = (255, 250, 240), (205, 190, 165)
cx, top, bot = S // 2, 300, 740
d.polygon([(cx, top + 40), (230, top), (230, bot - 40), (cx, bot)], fill=paper)
d.polygon([(cx, top + 40), (S - 230, top), (S - 230, bot - 40), (cx, bot)], fill=paper)
d.line([(cx, top + 40), (cx, bot)], fill=line, width=10)
for i in range(5):  # text lines
    y = top + 110 + i * 62
    d.line([(280, y - 18), (cx - 50, y + 10)], fill=line, width=16)
    d.line([(cx + 50, y + 10), (S - 280, y - 18)], fill=line, width=16)
img.save(OUT)
print("wrote", OUT)
