#!/usr/bin/env python3
"""sheet: side-by-side (target | render) and a 50 % overlay, for checking camera match.
usage: sheet.py <target image> <render image> <out.jpg> [--overlay <overlay out.jpg>] [--width 1920]
The sheet is <width> wide (two panels of width/2). The overlay is one panel at <width>/2 x 9/16."""
import sys
from PIL import Image, ImageDraw
def main():
    a, opt, argv = [], {}, sys.argv[1:]
    i = 0
    while i < len(argv):
        if argv[i].startswith('--'): opt[argv[i][2:]] = argv[i + 1]; i += 2
        else: a.append(argv[i]); i += 1
    if len(a) != 3: print(__doc__); sys.exit(2)
    width = int(opt.get('width', 1920)); pw = width // 2; ph = pw * 9 // 16
    t = Image.open(a[0]).convert('RGB').resize((pw, ph), Image.LANCZOS); r = Image.open(a[1]).convert('RGB').resize((pw, ph), Image.LANCZOS)
    sheet = Image.new('RGB', (pw * 2 + 6, ph + 22), (16, 16, 16)); sheet.paste(t, (0, 22)); sheet.paste(r, (pw + 6, 22))
    d = ImageDraw.Draw(sheet); d.text((6, 5), 'TARGET', fill=(230, 230, 230)); d.text((pw + 12, 5), 'RENDER  ' + a[1].split('/')[-1], fill=(230, 230, 230))
    sheet.save(a[2], quality=90)
    if 'overlay' in opt: Image.blend(t, r, 0.5).save(opt['overlay'], quality=90)
main()
