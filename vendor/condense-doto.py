"""Makes fonts/Doto-Black-Condensed.ttf: Doto with its dots set closer together sideways.

Each dot keeps its shape and only moves, so dots stay round. Needs fontTools:
  python vendor/condense-doto.py Doto-Black-Round.ttf fonts/Doto-Black-Condensed.ttf
"""
import sys

from fontTools.ttLib import TTFont

SQUEEZE = 0.86

font = TTFont(sys.argv[1])
glyf, metrics = font['glyf'], font['hmtx']
for name in font.getGlyphOrder():
    glyph = glyf[name]
    advance = metrics[name][0]
    if glyph.numberOfContours > 0:
        start = 0
        for end in glyph.endPtsOfContours:
            xs = [glyph.coordinates[i][0] for i in range(start, end + 1)]
            centre = (min(xs) + max(xs)) / 2
            shift = round(centre * SQUEEZE - centre)
            for i in range(start, end + 1):
                x, y = glyph.coordinates[i]
                glyph.coordinates[i] = (x + shift, y)
            start = end + 1
    elif glyph.isComposite():
        for part in glyph.components:
            part.x = round(part.x * SQUEEZE)
    glyph.recalcBounds(glyf)
    metrics[name] = (round(advance * SQUEEZE), getattr(glyph, 'xMin', 0))
# Hinting and variation data no longer match the moved points.
for table in ('fpgm', 'prep', 'cvt ', 'hdmx', 'LTSH', 'VDMX', 'gvar'):
    if table in font:
        del font[table]
font.save(sys.argv[2])
