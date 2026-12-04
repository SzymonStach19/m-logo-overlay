#!/usr/bin/env python3
"""tools/m-logo.png -> apps/szs_mlogo/logo_px.js: the logo the renderer draws, as one rgba8 asset.

The logo is scaled to LOGO_H px high (the largest size the app draws, so the shader only ever scales it down),
its colour bled into the transparent pixels around it (bilinear sampling of straight alpha then never pulls in
black at the edges), and stored as deflated RGBA in base64 (Node 8's zlib inflates it at start).
Run it again after changing tools/m-logo.png:  python3 tools/make-logo.py
"""
import base64
import os
import zlib

from PIL import Image, ImageFilter

HERE = os.path.dirname(os.path.abspath(__file__))
SRC = os.path.join(HERE, 'm-logo.png')
OUT = os.path.join(HERE, '..', 'apps', 'szs_mlogo', 'logo_px.js')
LOGO_H = 128
PAD = 2   # transparent px around the drawn logo, so its edge is never clamped by the texture's border


def main():
    im = Image.open(SRC).convert('RGBA')
    bb = im.split()[3].getbbox()
    im = im.crop(bb)
    w = round(im.width * (LOGO_H - 2 * PAD) / im.height)
    im = im.resize((w, LOGO_H - 2 * PAD), Image.LANCZOS)
    canvas = Image.new('RGBA', (w + 2 * PAD, LOGO_H), (0, 0, 0, 0))
    canvas.paste(im, (PAD, PAD))
    # bleed: each transparent pixel takes the colour of the nearest drawn one (a few max-filter passes on the
    # alpha-weighted colour), alpha unchanged
    px = canvas.load()
    W, H = canvas.size
    rgb = Image.new('RGB', (W, H))
    rp = rgb.load()
    for y in range(H):
        for x in range(W):
            r, g, b, a = px[x, y]
            rp[x, y] = (r, g, b) if a > 0 else (0, 0, 0)
    mask = canvas.split()[3].point(lambda a: 255 if a > 0 else 0)
    for _ in range(6):
        grown = rgb.filter(ImageFilter.MaxFilter(3))
        rgb = Image.composite(rgb, grown, mask)
        mask = mask.filter(ImageFilter.MaxFilter(3))
    rp = rgb.load()
    raw = bytearray()
    for y in range(H):
        for x in range(W):
            a = px[x, y][3]
            r, g, b = px[x, y][:3] if a > 0 else rp[x, y]
            raw += bytes((r, g, b, a))
    b64 = base64.b64encode(zlib.compress(bytes(raw), 9)).decode('ascii')
    lines = [b64[i:i + 120] for i in range(0, len(b64), 120)]
    with open(OUT, 'w', newline='\n') as f:
        f.write("'use strict';\n")
        f.write('/** The M logo, rgba8 %d x %d, straight alpha, deflated (tools/make-logo.py from tools/m-logo.png). */\n' % (W, H))
        f.write('module.exports = { w: %d, h: %d, pad: %d, deflated: [\n' % (W, H, PAD))
        f.write(',\n'.join("    '%s'" % l for l in lines))
        f.write(",\n].join('') };\n")
    print('logo %d x %d, %d B raw, %d B deflated -> %s' % (W, H, len(raw), len(b64) * 3 // 4, os.path.relpath(OUT)))


if __name__ == '__main__':
    main()
