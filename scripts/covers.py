"""Book covers and page pictures for the library (optional: the results are committed).
Needs Python 3 with Pillow.   python scripts/covers.py
- Reads which books we have from public/data/*.json
- Lists the open image banks (global-asp/pb-imagebank for Pratham Books, global-asp/gsn-imagebank for the African Storybook)
- Keeps only pictures whose licence line says CC BY
- Saves small covers to public/covers/, the sample book's pages to public/books/, and writes data/images.json"""
import json, os, re, io, time, urllib.request
from PIL import Image

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
UA = {'User-Agent': 'book-covers/1.0'}
SAMPLES = ['0064', '0156']  # books whose page pictures are shown


def get(url, binary=False):
    for k in range(3):
        try:
            with urllib.request.urlopen(urllib.request.Request(url, headers=UA), timeout=40) as r:
                b = r.read()
                return b if binary else b.decode('utf-8')
        except Exception as e:
            if k == 2:
                raise
            time.sleep(2)


def tree(repo):
    path = f'repos/global-asp/{repo}/git/trees/master?recursive=1'
    try:  # the GitHub CLI, if it is installed and signed in, avoids the anonymous rate limit
        import subprocess
        d = json.loads(subprocess.run(['gh', 'api', path], capture_output=True, text=True, check=True, encoding='utf-8').stdout)
    except Exception:
        d = json.loads(get('https://api.github.com/' + path))
    return [x['path'] for x in d['tree'] if x['type'] == 'blob']


def small(b, width):
    im = Image.open(io.BytesIO(b)).convert('RGB')
    if im.width > width:
        im = im.resize((width, round(im.height * width / im.width)), Image.LANCZOS)
    out = io.BytesIO()
    im.save(out, 'JPEG', quality=80, optimize=True, progressive=True)
    return out.getvalue()


nums = {'pb': set(), 'asp': set()}
for lang in ['en', 'es', 'hi', 'bn', 'mr']:
    for b in json.load(open(os.path.join(ROOT, 'public', 'data', f'{lang}.json'), encoding='utf-8'))['books']:
        kind, n = b['id'].split('-')
        nums[kind].add(n)

IMAGES = os.path.join(ROOT, 'data', 'images.json')
out = json.load(open(IMAGES, encoding='utf-8')) if os.path.exists(IMAGES) else {'pb': {}, 'asp': {}}  # books fetched before are kept
out['fetched'] = time.strftime('%Y-%m-%d')
os.makedirs(os.path.join(ROOT, 'public', 'covers'), exist_ok=True)

pb = tree('pb-imagebank')
for n in sorted(nums['pb'] - set(out['pb'])):
    files = sorted(p for p in pb if p.startswith(f'medium/{n}/') and p.endswith('.jpg'))
    if not files:
        continue
    meta = get(f'https://raw.githubusercontent.com/global-asp/pb-imagebank/master/metadata/{n}.md')
    ok, who = [], set()
    for row in meta.splitlines():
        m = re.match(r'(\d\d)\.jpg \| [^|]* \| ([^|]*) \| (.*)$', row.strip())
        if m and 'CC-BY' in m.group(3) and 'NC' not in m.group(3) and 'ND' not in m.group(3) and 'SA' not in m.group(3):
            ok.append(int(m.group(1)))
            who.add(m.group(2).strip())
    out['pb'][n] = {'n': len(files), 'ok': ok, 'by': sorted(who)}
    if 1 in ok:
        b = get(f'https://raw.githubusercontent.com/global-asp/pb-imagebank/master/medium/{n}/01.jpg', True)
        open(os.path.join(ROOT, 'public', 'covers', f'pb-{n}.jpg'), 'wb').write(small(b, 240))
    if n in SAMPLES:
        os.makedirs(os.path.join(ROOT, 'public', 'books', f'pb-{n}'), exist_ok=True)
        for k in ok:
            b = get(f'https://raw.githubusercontent.com/global-asp/pb-imagebank/master/medium/{n}/{k:02d}.jpg', True)
            open(os.path.join(ROOT, 'public', 'books', f'pb-{n}', f'{k:02d}.jpg'), 'wb').write(small(b, 640))
    print('pb', n, len(files), 'pictures,', len(ok), 'CC BY', flush=True)
    time.sleep(.3)

gsn = tree('gsn-imagebank')
for n in sorted(nums['asp'] - (set(out['asp']) if os.path.isdir(os.path.join(ROOT, 'public', 'books', 'asp-0156')) else set(out['asp']) - {'0156'})):
    files = sorted(p for p in gsn if p.startswith(f'{n}/') and p.endswith('.jpg'))
    if not files:
        continue
    out['asp'][n] = {'n': len(files), 'ok': list(range(1, len(files) + 1)), 'by': []}
    b = get(f'https://raw.githubusercontent.com/global-asp/gsn-imagebank/master/{files[0]}', True)
    open(os.path.join(ROOT, 'public', 'covers', f'asp-{n}.jpg'), 'wb').write(small(b, 240))
    if n in SAMPLES:
        os.makedirs(os.path.join(ROOT, 'public', 'books', f'asp-{n}'), exist_ok=True)
        for k, f in enumerate(files, 1):
            b = get(f'https://raw.githubusercontent.com/global-asp/gsn-imagebank/master/{f}', True)
            open(os.path.join(ROOT, 'public', 'books', f'asp-{n}', f'{k:02d}.jpg'), 'wb').write(small(b, 640))
    print('asp', n, len(files), 'pictures', flush=True)
    time.sleep(.3)

json.dump(out, open(os.path.join(ROOT, 'data', 'images.json'), 'w', encoding='utf-8'), indent=1)
print('covers:', len(os.listdir(os.path.join(ROOT, 'public', 'covers'))))
