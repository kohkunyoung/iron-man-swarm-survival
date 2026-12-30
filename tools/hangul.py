"""Check or refresh the offline Korean glyphs after dialogue edits.

Requires fonttools[woff] for authoring only. The game always uses the WOFF2
embedded in arcade.css, with the notice and SIL OFL copied there.
"""
import argparse
import base64
import io
import re
from pathlib import Path

from fontTools import subset, ttLib

ROOT = Path(__file__).resolve().parents[1]
CSS = ROOT / 'fonts/arcade.css'
NAME = 'Rift Hangul'
FONT = Path('/usr/share/fonts/opentype/noto/NotoSansCJK-Bold.ttc')
SOURCE = [ROOT / 'index.html', ROOT / 'style.css', *(ROOT / 'js').glob('*.js')]
COMMENTS = re.compile(r'(?s:/\*.*?\*/)|(?m:^\s*//.*$)')


def glyphs():
    result = set()
    for file in SOURCE:
        text = file.read_text(encoding='utf8')
        if re.search('[가-힣]', text):
            result.update(map(ord, re.findall('[가-힣]', COMMENTS.sub('', text))))
    return result


def missing(data, required):
    font = ttLib.TTFont(io.BytesIO(data))
    return ''.join(map(chr, sorted(required - set(font.getBestCmap()))))


def generate(required, path):
    font = ttLib.TTFont(path, fontNumber=1, recalcTimestamp=False)
    if font['name'].getDebugName(1) != 'Noto Sans CJK KR' or font['name'].getDebugName(2) != 'Bold':
        raise SystemExit('Expected Noto Sans CJK KR Bold in collection face 1')
    notice = font['name'].getDebugName(0)
    options = subset.Options()
    options.layout_features = []
    options.name_IDs += [13, 14]
    cutter = subset.Subsetter(options=options)
    cutter.populate(unicodes=required)
    cutter.subset(font)
    names = {1: NAME, 2: 'Bold', 3: 'RiftHangulBold-1.0', 4: NAME+' Bold',
             6: 'RiftHangul-Bold', 16: NAME, 17: 'Bold'}
    for n in font['name'].names:
        if n.nameID in names:
            n.string = names[n.nameID].encode(n.getEncoding())
    cff = font['CFF '].cff
    cff.fontNames[0] = names[6]
    cff.topDictIndex[0].FamilyName = NAME
    cff.topDictIndex[0].FullName = names[4]
    font.flavor = 'woff2'
    b = io.BytesIO()
    font.save(b)
    return b.getvalue(), notice


def main():
    a = argparse.ArgumentParser(description=__doc__)
    a.add_argument('--refresh', action='store_true', help='Regenerate the WOFF2 in arcade.css')
    a.add_argument('--font', type=Path, default=FONT)
    args = a.parse_args()
    required = glyphs()
    css = CSS.read_text()
    prefix, tail = css.split('/* Rift Hangul ·', 1)
    style, encoded = tail.split(';base64,', 1)
    encoded, suffix = encoded.split(')', 1)
    if args.refresh:
        data, notice = generate(required, args.font)
        if notice not in style:
            raise SystemExit('Check the font copyright notice and OFL in arcade.css before replacing the face.')
    else:
        data = base64.b64decode(encoded, validate=True)
    absent = missing(data, required)
    if absent:
        raise SystemExit('Missing Hangul syllables: '+absent)
    if args.refresh:
        text = prefix+'/* Rift Hangul ·'+style+';base64,'+base64.b64encode(data).decode()+')'+suffix
        CSS.write_text(text, encoding='utf8')
    print(f'Korean text covered · {len(required)} syllables · {len(data)} bytes')


if __name__ == '__main__':
    main()
