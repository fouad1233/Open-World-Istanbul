#!/usr/bin/env python3
"""Two pictures from one camera, one below the other with their labels, for a phone.

  compare.py without.png with.png out.jpg --title "Hacimsel ışık" [--number 10] [--zoom x,y,w,h] [--labels KAPALI,AÇIK]

--zoom is given in pixels of the input pictures; the same detail of both is enlarged side by side at the bottom.
"""
import argparse
from pathlib import Path

from PIL import Image, ImageDraw, ImageFont

WIDTH, BAR, GAP = 1280, 72, 6
FONTS = ('/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf', '/usr/share/fonts/truetype/liberation/LiberationSans-Bold.ttf', 'DejaVuSans-Bold.ttf')


def font(size):
    for name in FONTS:
        try:
            return ImageFont.truetype(name, size)
        except OSError:
            continue
    raise SystemExit('No font with Turkish letters found.')


def label(picture, text, size=30):
    draw = ImageDraw.Draw(picture, 'RGBA')
    f = font(size)
    box = draw.textbbox((0, 0), text, font=f)
    draw.rounded_rectangle((14, 14, 14 + box[2] + 24, 14 + size + 20), 8, fill=(12, 14, 18, 205))
    draw.text((26, 22), text, font=f, fill=(255, 255, 255))


def compare(without, with_, title, number=None, zoom=None, labels=('KAPALI', 'AÇIK')):
    sources = [Image.open(p).convert('RGB') for p in (without, with_)]
    height = round(sources[0].height * WIDTH / sources[0].width)
    rows = [s.resize((WIDTH, height), Image.LANCZOS) for s in sources]
    details = []
    if zoom:
        x, y, w, h = zoom
        half = (WIDTH - GAP) // 2
        tall = round(h * half / w)
        # Nearest keeps what a pixel shows when the detail is small.
        details = [s.crop((x, y, x + w, y + h)).resize((half, tall), Image.LANCZOS) for s in sources]
    total = BAR + 2 * height + GAP + (GAP + details[0].height if details else 0)
    out = Image.new('RGB', (WIDTH, total), (10, 11, 14))
    draw = ImageDraw.Draw(out)
    head = f'{number} · {title}' if number else title
    draw.text((24, BAR // 2), head, font=font(34), fill=(240, 240, 240), anchor='lm')
    for i, row in enumerate(rows):
        label(row, labels[i])
        out.paste(row, (0, BAR + i * (height + GAP)))
    for i, detail in enumerate(details):
        label(detail, labels[i], 22)
        out.paste(detail, (i * (detail.width + GAP), BAR + 2 * height + 2 * GAP))
    return out


def main():
    a = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    a.add_argument('without')
    a.add_argument('with_')
    a.add_argument('out')
    a.add_argument('--title', required=True)
    a.add_argument('--number', type=int)
    a.add_argument('--zoom', type=lambda t: tuple(int(v) for v in t.split(',')))
    a.add_argument('--labels', type=lambda t: tuple(t.split(',')), default=('KAPALI', 'AÇIK'))
    o = a.parse_args()
    Path(o.out).parent.mkdir(parents=True, exist_ok=True)
    compare(o.without, o.with_, o.title, o.number, o.zoom, o.labels).save(o.out, quality=88)
    print(o.out)


if __name__ == '__main__':
    main()
