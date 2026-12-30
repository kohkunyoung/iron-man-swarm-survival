"""Generate the public update manifest, and optionally the portable HTML/ZIP."""
import argparse
import base64
import hashlib
import json
from pathlib import Path
import re
import zipfile

ROOT = Path(__file__).resolve().parents[1]
INDEX = (ROOT/'index.html').read_text()
VERSION = re.search(r'<meta name="roster-version" content="([0-9.]+)"', INDEX)[1]
LINK = r'<link rel="stylesheet" href="([^"?]+)\?v=[\d.]+">'
SCRIPT = r'<script src="(js/[^"?]+)\?v=[\d.]+"></script>'
ART = r"'(art/[^']+?\.webp)'"

def manifest(check):
    paths = ['index.html', *re.findall(LINK, INDEX), *re.findall(SCRIPT, INDEX),
             *re.findall(ART, (ROOT/'js/stages.js').read_text())]
    # Report possible leftovers, never delete files as a build side effect.
    # Includes fallback art and every script in the offline load order.
    for folder, pattern, label in [('art', '*.webp', 'art'), ('js', '*.js', 'script')]:
        files = {p.relative_to(ROOT).as_posix() for p in (ROOT/folder).rglob(pattern)}
        unused = files - set(paths)
        if unused:
            raise SystemExit(f'Unregistered game {label}: ' + ', '.join(sorted(unused)))
    hashes = {name: hashlib.sha256((ROOT/name).read_bytes()).hexdigest() for name in paths[1:]}
    meta = '<script type="application/json" data-rr-base>'+json.dumps(hashes,separators=(',',':'))+'</script>'
    index = re.sub(r'<script type="application/json" data-rr-base>.*?</script>', lambda _:meta, INDEX)
    if index != INDEX:
        if check:
            raise SystemExit('Update index hashes with python3 tools/release.py')
        (ROOT/'index.html').write_text(index)
    hashes['index.html'] = hashlib.sha256(index.encode()).hexdigest()
    return json.dumps(dict(version=VERSION, files=hashes), indent=2)+'\n'

def portable(dest):
    def inline(m):
        body = (ROOT/m[1]).read_text()
        if '</script' in body.lower():
            raise ValueError('Unexpected closing script tag in '+m[1])
        return '<script data-file="'+m[1]+'">\n'+body+'</script>'
    page = re.sub(LINK, lambda m: '<style data-file="'+m[1]+'">\n'+(ROOT/m[1]).read_text()+'</style>', INDEX)
    page = re.sub(SCRIPT, inline, page)
    art = {name:'data:image/webp;base64,'+base64.b64encode((ROOT/name).read_bytes()).decode()
           for name in re.findall(ART,(ROOT/'js/stages.js').read_text())}
    marker = '<script type="application/json" data-rr-base>'
    page = page.replace(marker, '<script>window.RRImages='+json.dumps(art)+'</script>'+marker, 1)
    dest.mkdir(parents=True,exist_ok=True)
    name = 'Roster-Rift.html'
    (dest/name).write_text(page)
    with zipfile.ZipFile(dest/'Roster-Rift-Play.zip','w',zipfile.ZIP_DEFLATED) as archive:
        archive.write(dest/name, name)

if __name__=='__main__':
    cli = argparse.ArgumentParser(description=__doc__)
    cli.add_argument('--out',type=Path)
    cli.add_argument('--check',action='store_true')
    args = cli.parse_args()
    path=ROOT/'release.json'
    if args.check:
        if path.read_text()!=manifest(True):
            raise SystemExit('Run python3 tools/release.py before publishing')
    else:
        path.write_text(manifest(False))
    if args.out:
        INDEX = (ROOT/"index.html").read_text()
        portable(args.out)
    print('ROSTER RIFT', VERSION)
