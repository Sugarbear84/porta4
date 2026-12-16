"""Draws the app icons (a cassette on the brown deck finish). Run: python3 scripts/make-icons.py"""
from PIL import Image, ImageDraw
BG, SHELL, WIN, HUB, ACC = (74, 50, 34), (26, 23, 21), (12, 11, 10), (236, 230, 216), (240, 138, 36)

def cassette(size, pad):
    S = 1024; im = Image.new('RGB', (S, S), BG); d = ImageDraw.Draw(im)
    s = (S - 2 * pad) / S
    def r(x0, y0, x1, y1): return [pad + x0 * s, pad + y0 * s, pad + x1 * s, pad + y1 * s]
    d.rounded_rectangle(r(110, 250, 914, 774), radius=60 * s, fill=SHELL)
    d.rounded_rectangle(r(150, 290, 874, 420), radius=18 * s, fill=ACC)
    d.rounded_rectangle(r(250, 470, 774, 690), radius=40 * s, fill=WIN)
    for cx in (370, 654):
        d.ellipse(r(cx - 78, 580 - 78, cx + 78, 580 + 78), fill=HUB)
        d.ellipse(r(cx - 30, 580 - 30, cx + 30, 580 + 30), fill=WIN)
    for x in (300, 724):
        d.ellipse(r(x - 18, 728 - 18, x + 18, 728 + 18), fill=WIN)
    return im.resize((size, size), Image.LANCZOS)

cassette(180, 40).save('app/icons/icon-180.png')
cassette(192, 40).save('app/icons/icon-192.png')
cassette(512, 40).save('app/icons/icon-512.png')
cassette(512, 150).save('app/icons/icon-maskable-512.png')  # artwork inside the 80% maskable safe zone
print('icons written')
