"""A company's logo for the home page's Trusted by strip (index.html, .hm-trust), from the file that company sent.

Intel's (img/trusted/intel.webp, intel-white.webp) was made from the file Intel sent Leo on Dec 4, 2026 (Ryan passed it
on). The artwork is cropped to its own edges and lifted off its white background (each pixel's alpha recovered against
white), nothing else changed: the full-colour mark as sent, for light pages, and the same mark reversed to white, for
dark ones (Intel's guidelines allow a white mark reversed out of a dark background). Written at 3x the 34px it shows at.
For another company, check its own rules first (colours, a white version, size, clear space).

Usage: python3 -I _tools/trusted-logo.py SOURCE.png OUT_DIR   (writes intel.webp and intel-white.webp: rename to suit)
"""
import sys
from pathlib import Path

from PIL import Image

SHOW_H = 34          # px on the page
SCALE = 3            # written at 3x


def lift(src):
    """RGB on white -> RGBA: alpha from how far each pixel is from white, colour un-blended from the white."""
    rgb = src.convert('RGB')
    w, h = rgb.size
    out = Image.new('RGBA', (w, h))
    sp, op = rgb.load(), out.load()
    for y in range(h):
        for x in range(w):
            r, g, b = sp[x, y]
            a = 255 - min(r, g, b)
            if a <= 2:
                op[x, y] = (0, 0, 0, 0)
                continue
            k = a / 255
            un = lambda c: max(0, min(255, round((c - (1 - k) * 255) / k)))
            op[x, y] = (un(r), un(g), un(b), a)
    return out


def main(source, out_dir):
    out_dir = Path(out_dir)
    out_dir.mkdir(parents=True, exist_ok=True)
    im = lift(Image.open(source))
    box = im.getchannel('A').point(lambda v: 255 if v > 2 else 0).getbbox()
    im = im.crop(box)
    print('artwork', box, im.size)
    h = SHOW_H * SCALE
    w = round(im.width * h / im.height)
    full = im.convert('RGBa').resize((w, h), Image.LANCZOS).convert('RGBA')   # (premultiplied: no fringes)
    white = Image.new('RGBA', full.size, (255, 255, 255, 0))
    white.putalpha(full.getchannel('A'))
    for name, img in (('intel.webp', full), ('intel-white.webp', white)):
        path = out_dir / name
        img.save(path, 'WEBP', lossless=True, quality=100, method=6)
        print(name, img.size, path.stat().st_size, 'bytes')


if __name__ == '__main__':
    main(sys.argv[1], sys.argv[2])
