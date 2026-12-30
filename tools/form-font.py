"""Makes src/editor/fonts/form.woff2 from game.otf, for the preview of data-driven forms: every letter takes half a pixel less, a space is
three wide, and the j is as narrow as there. Both fonts have the SIL Open Font License 1.1, see public/licenses/game-font-OFL.txt.

    pip install fonttools brotli && python3 tools/form-font.py
"""
from pathlib import Path

from fontTools.fontBuilder import FontBuilder
from fontTools.pens.transformPen import TransformPen
from fontTools.pens.ttGlyphPen import TTGlyphPen
from fontTools.ttLib import TTFont

FONTS = Path(__file__).parent.parent / "src/editor/fonts"
K = 100  # the font has 18 units, two for each pixel. That is too few for a TrueType font
old = TTFont(FONTS / "game.otf")
names, chars, shapes = old.getGlyphOrder(), old.getBestCmap(), old.getGlyphSet()
glyphs, steps = {}, {}
for name in names:
    pen = TTGlyphPen(None)
    step, left = old["hmtx"][name]
    if name == chars[ord("j")]:
        for x0, y0, x1, y1 in ((5, 12, 7, 14), (5, 0, 7, 10), (1, -2, 5, 0)):
            pen.moveTo((x0 * K, y0 * K))
            for point in ((x0, y1), (x1, y1), (x1, y0)):
                pen.lineTo((point[0] * K, point[1] * K))
            pen.closePath()
        step, left = 8, 1
    else:
        shapes[name].draw(TransformPen(pen, (K, 0, 0, K, 0, 0)))
        step = 6 if name == chars[ord(" ")] else step - step % 2
    glyphs[name], steps[name] = pen.glyph(), (step * K, left * K)

new, line, sizes = FontBuilder(18 * K, isTTF=True), old["hhea"], old["OS/2"]
new.setupGlyphOrder(names)
new.setupCharacterMap(chars)
new.setupGlyf(glyphs)
new.setupHorizontalMetrics(steps)
new.setupHorizontalHeader(ascent=line.ascent * K, descent=line.descent * K, lineGap=line.lineGap * K)
new.setupOS2(**{k: getattr(sizes, k) * K for k in ("sTypoAscender", "sTypoDescender", "sTypoLineGap", "usWinAscent", "usWinDescent")})
new.setupNameTable({"familyName": "Sponge form letters", "styleName": "Regular", "copyright": "Changed for Sponge from the letters of Idrees Hassan. SIL Open Font License 1.1"})
new.setupPost()
new.font.flavor = "woff2"
new.save(FONTS / "form.woff2")
