# SPDX-License-Identifier: GPL-2.0-or-later
"""The native program's icon: a pointed Ghost of blue steel before a disc, with a tiger in its ocean blue eye, in few, large and sharp shapes.

    python make.py [BROWSER]      writes icon.svg (from 64 pixels on), icon-medium.svg (28 to 60), icon-small.svg (up to 24), icon-512.png and icon.ico beside itself

Flat colours, no glow and no fine lines: those are what looks blurred in a taskbar. A quarter of the shell and half of the head are drawn, the rest are their mirror images. The .ico holds the
sizes Windows asks for at 100, 125, 150, 175, 200 and 250 %: one that is missing is stretched from another. Rendered by a Chromium browser without a window (Edge, unless another one is named).
Needs Pillow."""
import io
import os
import struct
import subprocess
import sys
import tempfile
from pathlib import Path

from PIL import Image, ImageFilter

HERE = Path(__file__).resolve().parent
EDGE = Path(os.environ.get('ProgramFiles(x86)', '')) / 'Microsoft/Edge/Application/msedge.exe'
SIZES = (16, 20, 24, 28, 30, 32, 36, 40, 42, 48, 56, 60, 64, 72, 80, 96, 128, 256)
SMALL, MEDIUM = 24, 60                              # pixels: up to there the simplest drawing, and the next one
NAVY, STEEL, SHADE, STRIPE, DEEP = '#0a1626', '#e3edf6', '#a9bfd3', '#2f7fc0', '#1f5f97'      # the outline; a plate in the light, in the shade; its stripe, and in the shade
DISC, RIM = '#14548f', '#3fb0ee'                                                                  # the disc behind the shell, and its rim
SEA, RING, LIGHT = '#0b3f78', '#35b8f5', '#6fdcff'                                              # the eye, its ring, and the lights between the plates
FUR, DARK, INK, BONE, IRIS = '#ff9a2b', '#dd6a14', '#14100f', '#fff6e8', '#7fe3ff'


def p(d, fill, more=''):
    return f'<path d="{d}" fill="{fill}" {more}/>'


def both(s):
    return f'<g>{s}</g><g transform="translate(1024 0) scale(-1 1)">{s}</g>'


def quarter(level, shade):
    """A corner of the shell: two plates with one broad stripe each (none on the smallest), and the gap between them."""
    line = {0: 22, 1: 30, 2: 36}[level]
    plate, stripe = (SHADE, DEEP) if shade else (STEEL, STRIPE)
    s = p('M512 12 L446 170 L314 314 L170 446 L12 512 L512 512 Z', plate, f'stroke="{NAVY}" stroke-width="{line}" stroke-linejoin="round"')
    if level < 2:
        for d in (('M418 200 Q452 232 512 204 L512 268 Q430 304 360 264 Z',) if level == 0 else ('M412 208 Q450 238 512 210 L512 300 Q420 322 346 280 Z',)):
            s += p(d, stripe) + p(d, stripe, 'transform="matrix(0 1 1 0 0 0)"')                                               # (the side plate's are the same, turned over)
        s += f'<path d="M314 314 L420 420" stroke="{NAVY}" stroke-width="{line}" fill="none"/>'
    return s


def arms(level):
    """The dark cross between the plates, with a light in each arm."""
    wide, light = {0: (52, 24), 1: (60, 30), 2: (40, 0)}[level]
    one = p(f'M512 {70 if level == 0 else 130} L{512 + wide / 2} 170 V340 H{512 - wide / 2} V170 Z', NAVY)
    if light:
        one += f'<rect x="{512 - light / 2}" y="160" width="{light}" height="130" rx="{light / 2}" fill="{LIGHT}"/>'
    return ''.join(f'<g transform="rotate({a} 512 512)">{one}</g>' for a in (0, 90, 180, 270))


def head(level):
    """Half of the tiger's head."""
    edge = {0: 24, 1: 36, 2: 0}[level]
    s = p('M512 250 L416 238 L352 176 L226 128 L176 236 L200 356 L128 500 L128 610 L214 742 L330 868 L430 930 L512 944 Z', FUR, f'stroke="{INK}" stroke-width="{edge}" stroke-linejoin="round"')
    s += p('M176 236 L200 356 L128 500 L128 610 L214 742 L330 868 L330 700 L262 560 L276 400 Z', DARK)
    s += p('M330 868 L430 930 L512 944 L512 700 L430 690 L330 664 L200 640 L214 742 Z', BONE)                              # cheek and muzzle
    if level == 0:
        s += p('M236 182 L318 218 L262 300 L222 276 Z', INK) + p('M268 446 L352 396 L440 440 L456 486 L352 446 Z', BONE)     # the ear; over the eye
    s += p('M512 236 L458 236 L484 398 L512 440 Z', INK)                                                                     # stripes: the forehead, the cheeks
    if level < 2:
        s += p('M420 236 L352 200 L392 338 L446 400 L440 320 Z', INK) + p('M150 452 L122 536 L230 534 L262 494 Z', INK) + p('M132 622 L188 706 L258 664 L286 616 Z', INK)
    s += p('M208 470 L342 446 L470 548 L456 640 L330 622 L244 566 Z', INK)                                                    # the ink round the eye, and the eye
    s += p({0: 'M250 494 L346 480 L436 566 L426 602 L332 588 Z', 1: 'M246 490 L350 474 L444 566 L430 608 L330 594 Z', 2: 'M226 476 L350 462 L462 566 L440 626 L320 604 Z'}[level], IRIS)
    if level == 0:
        s += '<circle cx="356" cy="538" r="25" fill="#06182a"/>'
    s += p('M420 716 L512 700 L512 820 L472 796 Z', INK)                                                                     # the nose, and the mouth
    return s + (p('M498 806 H512 V880 L414 896 L404 866 L498 850 Z', INK) if level < 2 else '')


def icon(level=0):
    r = {0: 226, 1: 252, 2: 262}[level]                                                                                       # the eye: larger where there are few pixels
    ring = {0: 28, 1: 36, 2: 0}[level]
    shell = both(quarter(level, False)) + f'<g transform="translate(0 1024) scale(1 -1)">{both(quarter(level, True))}</g>' + arms(level)
    eye = f'<circle cx="512" cy="512" r="{r}" fill="{SEA}" stroke="{NAVY}" stroke-width="{ {0: 30, 1: 40, 2: 44}[level]}"/>'
    if ring:
        eye += f'<circle cx="512" cy="512" r="{r - 15 - ring / 2}" fill="none" stroke="{RING}" stroke-width="{ring}"/>'
    k = (r - {0: 66, 1: 54, 2: 18}[level]) / 412
    disc = f'<circle cx="512" cy="512" r="{ {0: 388, 1: 394, 2: 400}[level]}" fill="{DISC}" stroke="{NAVY}" stroke-width="{ {0: 30, 1: 46, 2: 60}[level]}"/>'      # behind the shell, whose points stand out over it
    if level < 2:
        disc += f'<circle cx="512" cy="512" r="{ {0: 356, 1: 354}[level]}" fill="none" stroke="{RIM}" stroke-width="{ {0: 18, 1: 26}[level]}"/>'
    return f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1024 1024">{disc}{shell}{eye}<g transform="translate(512 512) scale({k:.4f}) translate(-512 -548)">{both(head(level))}</g></svg>'


def render(svg, browser):
    """The drawing as a picture of 1024 pixels with a clear ground."""
    with tempfile.TemporaryDirectory(ignore_cleanup_errors=True) as tmp:
        page, shot = Path(tmp) / 'page.html', Path(tmp) / 'shot.png'
        page.write_text(f'<style>body{{margin:0;background:transparent}}svg{{width:1024px;height:1024px;display:block}}</style>{svg}', encoding='utf-8')
        subprocess.run([browser, '--headless=new', '--disable-gpu', '--hide-scrollbars', '--default-background-color=00000000', '--force-device-scale-factor=1', '--window-size=1024,1024',
                        f'--user-data-dir={tmp}/profile', f'--screenshot={shot}', page.as_uri()], timeout=60, capture_output=True, check=True)
        return Image.open(shot).convert('RGBA')


def sized(im, s):
    """In that size, and the small ones with their edges drawn a little firmer."""
    out = im.resize((s, s), Image.Resampling.LANCZOS)
    return out.filter(ImageFilter.UnsharpMask(radius=0.7, percent=70, threshold=0)) if s <= MEDIUM else out


def bitmap(im):
    """A size of the .ico as Windows has always read it: 32 bits, from the bottom up, with a mask."""
    w, h = im.size
    mask, alpha, row = bytearray(), im.getchannel('A').load(), (w + 31) // 32 * 4
    for y in range(h - 1, -1, -1):
        bits = bytearray(row)
        for x in range(w):
            if alpha[x, y] < 128:
                bits[x // 8] |= 0x80 >> x % 8
        mask += bits
    colours = im.transpose(Image.Transpose.FLIP_TOP_BOTTOM).tobytes('raw', 'BGRA')
    return struct.pack('<IiiHHIIiiII', 40, w, 2 * h, 1, 32, 0, len(colours) + len(mask), 0, 0, 0, 0) + colours + bytes(mask)


def png(im):
    out = io.BytesIO()
    im.save(out, 'PNG', optimize=True)
    return out.getvalue()


def ico(drawings):
    frames = [sized(drawings[2 if s <= SMALL else 1 if s <= MEDIUM else 0], s) for s in SIZES]
    data = [png(f) if f.width >= 96 else bitmap(f) for f in frames]
    head_, at = struct.pack('<HHH', 0, 1, len(frames)), 6 + 16 * len(frames)
    for f, d in zip(frames, data):
        head_ += struct.pack('<BBBBHHII', f.width % 256, f.height % 256, 0, 0, 1, 32, len(d), at)
        at += len(d)
    return head_ + b''.join(data)


def main():
    browser = sys.argv[1] if len(sys.argv) > 1 else str(EDGE)
    for level, name in enumerate(('icon', 'icon-medium', 'icon-small')):
        (HERE / f'{name}.svg').write_text(icon(level) + '\n', encoding='utf-8', newline='\n')
    drawings = [render(icon(level), browser) for level in range(3)]
    sized(drawings[0], 512).save(HERE / 'icon-512.png', optimize=True)
    (HERE / 'icon.ico').write_bytes(ico(drawings))


if __name__ == '__main__':
    main()
