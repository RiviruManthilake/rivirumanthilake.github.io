#!/usr/bin/env python3
"""Content Studio: a local tool for adding work, awards/moments and testimonials.
Run from the project folder:  python3 studio.py
Needs only Python 3. It listens on this computer only."""
import json, mimetypes, os, re, secrets, subprocess, sys, threading, time, webbrowser, html, ipaddress, socket, urllib.error, urllib.request
from datetime import date
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import parse_qs, quote, urljoin, urlparse

ROOT = Path(__file__).resolve().parent
PUBLIC = (ROOT / 'public').resolve()
CONTENT = ROOT / 'src' / 'content'
DIRS = {'work': 'work', 'moment': 'moments', 'testimonial': 'testimonials'}
IMG = {'.avif', '.webp', '.jpg', '.jpeg', '.png', '.gif', '.svg'}
VID = {'.mp4', '.m4v', '.webm', '.mov', '.ogv'}
TYPES = ['post', 'video', 'website', 'branding', 'other']
MAX_UPLOAD = 100 * 1024 * 1024
TOKEN = secrets.token_urlsafe(24)
SLUG = re.compile(r'[a-z0-9]+(?:-[a-z0-9]+)*')
URL = re.compile(r'^https?://\S+$')
mimetypes.add_type('image/avif', '.avif')

FIELDS = {
    'work': [('title', 's'), ('type', 's'), ('cover', 's'), ('folder', 's'), ('gallery', 'a'), ('date', 'd'), ('client', 's'), ('collab', 's'), ('collabUrl', 's'),
             ('description', 's'), ('skills', 'a'), ('videoUrl', 's'), ('videoRatio', 's'), ('sourceUrl', 's'), ('liveUrl', 's'), ('featured', 'b')],
    'moment': [('title', 's'), ('category', 's'), ('event', 's'), ('date', 'd'), ('images', 'a'), ('folder', 's'), ('cover', 's'), ('caption', 's'), ('draft', 'b')],
    'testimonial': [('name', 's'), ('role', 's'), ('org', 's'), ('quote', 's'), ('photo', 's'), ('date', 'd'), ('draft', 'b')],
}
PATHS = {'cover', 'folder', 'gallery', 'images', 'photo'}


# ---------- paths ----------
def pub(rel):
    p = (PUBLIC / str(rel or '/').strip().lstrip('/')).resolve()
    if p != PUBLIC and PUBLIC not in p.parents:
        raise ValueError('That location is outside the public folder.')
    return p

def rel_of(p):
    r = p.resolve().relative_to(PUBLIC).as_posix()
    return '/' if r == '.' else '/' + r

def nat(s):
    return [int(t) if t.isdigit() else t.lower() for t in re.split(r'(\d+)', s)]   # 2 comes before 10

def tree(rel):
    d = pub(rel)
    if not d.is_dir():
        raise ValueError('That is not a folder.')
    dirs, files = [], []
    for e in sorted(d.iterdir(), key=lambda x: nat(x.name)):
        if e.name.startswith('.'):
            continue
        if e.is_dir():
            dirs.append(e.name)
        elif e.suffix.lower() in IMG | VID:
            files.append({'name': e.name, 'size': e.stat().st_size, 'kind': 'video' if e.suffix.lower() in VID else 'image'})
    return {'path': rel_of(d), 'dirs': dirs, 'files': files}


# ---------- markdown front matter ----------
def scalar(v):
    v = v.strip()
    if v[:1] == '"':
        try:
            return json.JSONDecoder().raw_decode(v)[0]
        except Exception:
            return v.strip('"')
    if v[:1] == "'":
        m = re.match(r"'((?:[^']|'')*)'", v)
        return m.group(1).replace("''", "'") if m else v.strip("'")
    v = re.split(r'\s+#', v)[0].strip()
    return True if v == 'true' else False if v == 'false' else v

def flow(v):
    try:
        return json.JSONDecoder().raw_decode(v)[0]
    except Exception:
        inner = re.split(r'\]\s*(?:#|$)', v[1:])[0]
        return [scalar(x) for x in inner.split(',') if x.strip()]

def parse_md(text):
    m = re.match(r'^---[ \t]*\r?\n(.*?)\r?\n---[ \t]*\r?\n?(.*)$', text, re.S)
    if not m:
        return {}, text
    data, key = {}, None
    for line in m.group(1).splitlines():
        if not line.strip() or line.lstrip().startswith('#'):
            continue
        li = re.match(r'^\s+-\s+(.*)$', line)
        if li and key is not None and isinstance(data.get(key), list):
            data[key].append(scalar(li.group(1)))
            continue
        km = re.match(r'^([A-Za-z_][\w-]*):\s*(.*)$', line)
        if not km:
            continue
        key, val = km.group(1), km.group(2).strip()
        data[key] = [] if val == '' else flow(val) if val[0] == '[' else scalar(val)
    return data, m.group(2)

def dump_md(kind, d, body):
    q = lambda s: json.dumps(str(s), ensure_ascii=False)
    out = ['---']
    for k, t in FIELDS[kind]:
        v = d.get(k)
        if t == 's' and v:
            out.append(f'{k}: {q(v)}')
        elif t == 'a' and v:
            out.append(f'{k}: [' + ', '.join(q(x) for x in v) + ']')
        elif t == 'd' and v:
            out.append(f'{k}: {v}')
        elif t == 'b' and v:
            out.append(f'{k}: true')
    out.append('---')
    return '\n'.join(out) + '\n' + (body or '').lstrip('\n')

def norm(kind, raw):
    d = {}
    for k, t in FIELDS[kind]:
        v = raw.get(k)
        if t in 'sd':
            d[k] = v if isinstance(v, str) else (str(v) if isinstance(v, (int, float)) and not isinstance(v, bool) else '')
        elif t == 'a':
            d[k] = [str(x) for x in v] if isinstance(v, list) else []
        else:
            d[k] = v is True
    return d

def cleanstr(v):
    return re.sub(r'\s+', ' ', str(v or '')).strip()

def clean(kind, raw):
    d = norm(kind, raw)
    fix = lambda p: p.strip() if re.match(r'https?://', p.strip(), re.I) else (('/' + p.strip().lstrip('/')) if p.strip() else '')
    for k, t in FIELDS[kind]:
        if t == 's':
            d[k] = cleanstr(d[k])
        if t == 'a':
            d[k] = [cleanstr(x) for x in d[k] if cleanstr(x)]
        if k in PATHS:
            d[k] = [fix(x) for x in d[k]] if t == 'a' else fix(d[k])
    if kind == 'work':
        d['type'] = re.sub(r'\s+', ' ', d['type'].lower()).strip()
    if d.get('folder'):
        d['folder'] = d['folder'].rstrip('/')
        if kind == 'work':
            d['gallery'] = []
        if kind == 'moment':
            d['images'] = []
    elif kind == 'moment':
        d['cover'] = ''
    if kind == 'moment' and not d['category']:
        d['category'] = 'Moment'
    return d


# ---------- validation (same rules the site build enforces) ----------
def check_media(kind, d, errs):
    cover = d.get('cover') or ''

    def bad_cover():
        if URL.match(cover):
            return None
        try:
            c = pub(cover)
        except ValueError as e:
            return str(e)
        if not c.is_file() or c.suffix.lower() not in IMG:
            return 'The cover must be an image inside public/, or a web link.'
        return None

    if d.get('folder'):
        try:
            p = pub(d['folder'])
            if not p.is_dir():
                errs.append(f'The folder {d["folder"]} does not exist.')
            elif cover:
                msg = bad_cover()
                if msg:
                    errs.append(msg)
            elif not any(f.suffix.lower() in IMG for f in p.iterdir() if f.is_file()):
                errs.append(f'The folder {d["folder"]} has no image to use as the thumbnail.')
        except ValueError as e:
            errs.append(str(e))
        return
    files = ([cover] if kind == 'work' else []) + list(d.get('gallery' if kind == 'work' else 'images') or [])
    files = [f for f in files if f]
    if not files:
        errs.append('Choose a folder, or at least one image.')
        return
    for f in files:
        if URL.match(f):
            continue
        try:
            if not pub(f).is_file():
                errs.append(f'File not found: {f}')
        except ValueError as e:
            errs.append(str(e))
    if not URL.match(files[0]) and Path(files[0]).suffix.lower() not in IMG:
        errs.append('The first file is the thumbnail, so it must be an image, not a video.')

def has_video(d):
    names = []
    if d.get('folder'):
        try:
            names = [f.name for f in pub(d['folder']).iterdir()]
        except Exception:
            pass
    names += [d.get('cover', '')] + list(d.get('gallery', []))
    return any(Path(n).suffix.lower() in VID for n in names if n)

def validate(kind, d, slug, editing):
    e, w = [], []
    if editing:
        if not re.fullmatch(r'[\w.-]+', slug or '') or '..' in slug:
            e.append('Bad file name.')
    elif not SLUG.fullmatch(slug or ''):
        e.append('The file name may only use lowercase letters, numbers and hyphens, for example my-project.')
    elif (CONTENT / DIRS[kind] / f'{slug}.md').exists():
        e.append(f'"{slug}" already exists. Pick another file name, or open it from the Existing tab.')

    def need(k, label):
        if not d.get(k):
            e.append(f'{label} is required.')

    def url(k, label):
        if d.get(k) and not URL.match(d[k]):
            e.append(f'{label} must be a full web address starting with https://')

    def dt(req):
        v = d.get('date', '')
        if not v:
            if req:
                e.append('Date is required.')
            return
        try:
            date.fromisoformat(v)
        except ValueError:
            e.append('Date must look like 2026-06-01.')

    if kind == 'work':
        need('title', 'Title'); need('description', 'Description'); dt(True)
        if not re.fullmatch(r'[a-z0-9][a-z0-9 -]{0,30}', d['type'] or ''):
            e.append('Type may only use letters, numbers, spaces and hyphens (up to 31 characters).')
        check_media(kind, d, e)
        url('videoUrl', 'Video link'); url('sourceUrl', 'Original post link'); url('liveUrl', 'Live website link')
        url('collabUrl', 'Collaborator link')
        if d.get('collabUrl') and not d.get('collab'):
            e.append("Add the collaborator's name, or remove their link.")
        if d['videoRatio'] and not re.fullmatch(r'\d+/\d+', d['videoRatio']):
            e.append('Video shape is invalid.')
        if d['type'] == 'video' and not d['videoUrl'] and not has_video(d):
            w.append('The type is Video, but there is no video link or video file, so visitors will only see images.')
        if d['type'] == 'website' and not d['liveUrl']:
            w.append('The type is Website, but there is no live website link.')
    elif kind == 'moment':
        need('title', 'Title'); dt(True); check_media(kind, d, e)
    else:
        need('name', 'Name'); need('quote', 'Quote'); dt(False)
        if d.get('photo'):
            try:
                p = pub(d['photo'])
                if not p.is_file() or p.suffix.lower() not in IMG:
                    e.append('The photo must be an image inside public/.')
            except ValueError as ex:
                e.append(str(ex))
        w.append('Only publish a testimonial with the person\'s permission.')
    return e, w


# ---------- actions ----------
def list_entries():
    out = []
    for kind, folder in DIRS.items():
        for f in (CONTENT / folder).glob('*.md'):
            try:
                raw, _ = parse_md(f.read_text(encoding='utf-8'))
            except Exception:
                continue
            d = norm(kind, raw)
            out.append({'kind': kind, 'slug': f.stem, 'title': d.get('title') or d.get('name') or f.stem,
                        'date': d.get('date', ''), 'draft': d.get('draft', False), 'featured': d.get('featured', False)})
    out.sort(key=lambda x: x['date'], reverse=True)
    return out

def known_types():
    found = set(TYPES)
    for f in (CONTENT / 'work').glob('*.md'):
        try:
            t = parse_md(f.read_text(encoding='utf-8'))[0].get('type')
            if isinstance(t, str) and t.strip():
                found.add(t.strip().lower())
        except Exception:
            pass
    return sorted(found - {'other'}) + ['other']

def entry_path(kind, slug):
    if kind not in DIRS or not re.fullmatch(r'[\w.-]+', slug or '') or '..' in slug:
        raise ValueError('Not found.')
    return CONTENT / DIRS[kind] / f'{slug}.md'

def get_entry(kind, slug):
    f = entry_path(kind, slug)
    if not f.exists():
        raise ValueError('Not found.')
    raw, body = parse_md(f.read_text(encoding='utf-8'))
    return {'data': norm(kind, raw), 'body': body}

def save(b):
    kind, slug, editing = b.get('kind'), b.get('slug', ''), bool(b.get('editing'))
    if kind not in DIRS:
        raise ValueError('Unknown kind.')
    d = clean(kind, b.get('data', {}))
    errs, warns = validate(kind, d, slug, editing)
    if errs:
        return {'ok': False, 'errors': errs}
    f = entry_path(kind, slug)
    f.parent.mkdir(parents=True, exist_ok=True)
    f.write_text(dump_md(kind, d, b.get('body', '')), encoding='utf-8')
    return {'ok': True, 'path': str(f.relative_to(ROOT)), 'warnings': warns}

def delete(kind, slug):
    f = entry_path(kind, slug)
    if not f.exists():
        raise ValueError('Not found.')
    trash = ROOT / '.studio-trash'
    trash.mkdir(exist_ok=True)
    f.rename(trash / f'{int(time.time())}-{kind}-{slug}.md')
    return {'ok': True}

def upload(rel, name, data):
    d = pub(rel)
    ext = Path(name).suffix.lower()
    if ext == '.avi':
        raise ValueError('.avi cannot play in browsers. Convert it first: ffmpeg -i in.avi -c:v libx264 -crf 23 -c:a aac out.mp4')
    if ext not in IMG | VID:
        raise ValueError(f'{ext or "That file"} is not an image or video the site can use.')
    stem = re.sub(r'[^A-Za-z0-9._-]+', '-', Path(name).stem).strip('-.') or 'file'
    d.mkdir(parents=True, exist_ok=True)
    target, i = d / (stem + ext), 2
    while target.exists():
        target = d / f'{stem}-{i}{ext}'
        i += 1
    target.write_bytes(data)
    return {'path': rel_of(target), 'size': len(data)}

def mkdir(rel, name):
    name = re.sub(r'[^A-Za-z0-9_-]+', '-', name or '').strip('-')
    if not name:
        raise ValueError('Use letters, numbers and hyphens for the folder name.')
    p = pub(rel) / name
    p.mkdir(parents=True, exist_ok=True)
    return {'path': rel_of(p)}

# ---------- thumbnails from video links ----------
UA = 'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36'
FB_UA = 'facebookexternalhit/1.1 (+http://www.facebook.com/externalhit_uatext.php)'
CONVERT_JS = r"""const sharp=require('sharp');const [out,w,fmt]=process.argv.slice(1);const c=[];
process.stdin.on('data',x=>c.push(x)).on('end',async()=>{try{
let p=sharp(Buffer.concat(c),{failOn:'none'}).rotate().resize({width:+w,withoutEnlargement:true});
p=fmt==='webp'?p.webp({quality:80}):p.avif({quality:55,effort:4});
await p.toFile(out);}catch(e){console.error(e.message);process.exit(1)}});"""

def safe_url(u):
    p = urlparse(u or '')
    if p.scheme not in ('http', 'https') or not p.hostname:
        raise ValueError('That is not a web address.')
    try:
        for info in socket.getaddrinfo(p.hostname, None):
            ip = ipaddress.ip_address(info[4][0].split('%')[0])
            if ip.is_private or ip.is_loopback or ip.is_link_local or ip.is_reserved:
                raise ValueError('That address points to a private network.')
    except socket.gaierror:
        raise ValueError('Could not find that website.')
    return u

def http_get(url, ua=UA, limit=20 * 1024 * 1024, timeout=20):
    safe_url(url)
    req = urllib.request.Request(url, headers={'User-Agent': ua, 'Accept-Language': 'en-US,en;q=0.9'})
    try:
        with urllib.request.urlopen(req, timeout=timeout) as r:
            data = r.read(limit + 1)
            if len(data) > limit:
                raise ValueError('That file is too big.')
            return data, r.headers.get('Content-Type', ''), r.geturl()
    except urllib.error.HTTPError as e:
        raise ValueError(f'The website answered with an error ({e.code}).')
    except urllib.error.URLError:
        raise ValueError('Could not reach that website.')
    except OSError:
        raise ValueError('The download failed or timed out.')

def fetch_image(url):
    data, ct, _ = http_get(url)
    if not ct.lower().startswith('image/'):
        raise ValueError('That link is not an image.')
    return data, ct

def og_image(page, base):
    for tag in re.findall(r'<meta\b[^>]*>', page, re.I):
        m = re.search(r'(?:property|name)\s*=\s*["\'](og:image(?::secure_url|:url)?|twitter:image(?::src)?)["\']', tag, re.I)
        c = re.search(r'content\s*=\s*["\']([^"\']+)["\']', tag, re.I)
        if m and c:
            return urljoin(base, html.unescape(c.group(1)))
    return None

def video_thumb(url):
    u = urlparse(url)
    host = re.sub(r'^(www|m|web)\.', '', (u.hostname or '').lower())
    q = parse_qs(u.query)
    vid = None
    if host == 'youtu.be':
        vid = u.path.strip('/').split('/')[0]
    elif host.endswith('youtube.com'):
        vid = (q.get('v') or [None])[0]
        m = re.match(r'^/(?:shorts|embed|live)/([\w-]+)', u.path)
        if not vid and m:
            vid = m.group(1)
    if vid and re.fullmatch(r'[\w-]+', vid):
        for name in ('maxresdefault', 'sddefault', 'hqdefault'):
            cand = f'https://img.youtube.com/vi/{vid}/{name}.jpg'
            try:
                fetch_image(cand)
                return {'source': 'YouTube', 'url': cand, 'stable': True}
            except Exception:
                continue
        raise ValueError('YouTube has no thumbnail for that link. Is the video public?')
    if host == 'vimeo.com' or host.endswith('.vimeo.com'):
        data, _, _ = http_get('https://vimeo.com/api/oembed.json?width=1280&url=' + quote(url, safe=''))
        t = json.loads(data).get('thumbnail_url')
        if not t:
            raise ValueError('Vimeo did not share a thumbnail. Is the video public?')
        return {'source': 'Vimeo', 'url': t, 'stable': True}
    if host == 'drive.google.com':
        m = re.search(r'/file/d/([\w-]+)', u.path)
        fid = m.group(1) if m else (q.get('id') or [None])[0]
        if not fid:
            raise ValueError('That Google Drive link has no file in it.')
        cand = f'https://drive.google.com/thumbnail?id={fid}&sz=w1600'
        try:
            fetch_image(cand)
        except Exception:
            raise ValueError('Google Drive would not share a preview. Set the file to "Anyone with the link" and try again.')
        return {'source': 'Google Drive', 'url': cand, 'stable': False}
    if re.search(r'\.(mp4|webm|mov|m4v|ogv)$', u.path, re.I):
        raise ValueError('A direct video file has no thumbnail to grab. Add a screenshot instead.')
    names = {'facebook.com': 'Facebook', 'fb.watch': 'Facebook', 'instagram.com': 'Instagram', 'tiktok.com': 'TikTok'}
    for ua in (FB_UA, UA):
        try:
            data, _, final = http_get(url, ua=ua, limit=3 * 1024 * 1024)
            img = og_image(data.decode('utf-8', 'replace'), final)
            if img:
                fetch_image(img)
                return {'source': names.get(host, host), 'url': img, 'stable': False}
        except Exception:
            continue
    raise ValueError('Could not find a thumbnail on that page. It may be private, or the site blocks this. Add a screenshot instead.')

def thumb_save(b):
    fmt = b.get('format') if b.get('format') in ('avif', 'webp') else 'avif'
    width = max(400, min(int(b.get('width') or 1600), 3000))
    data, _ = fetch_image(b.get('url', ''))
    d = pub(b.get('folder', ''))
    if d == PUBLIC:
        raise ValueError('Pick a folder inside public/, not public itself.')
    d.mkdir(parents=True, exist_ok=True)
    stem = re.sub(r'[^a-z0-9]+', '-', str(b.get('name') or 'video-thumb').lower()).strip('-') or 'video-thumb'
    target, i = d / f'{stem}.{fmt}', 2
    while target.exists():
        target = d / f'{stem}-{i}.{fmt}'
        i += 1
    try:
        r = subprocess.run(['node', '-e', CONVERT_JS, str(target), str(width), fmt], input=data, cwd=ROOT, capture_output=True, timeout=90)
    except FileNotFoundError:
        raise ValueError('Node.js was not found, so the image could not be converted.')
    if r.returncode:
        raise ValueError('Could not convert the image: ' + (r.stderr.decode('utf-8', 'replace').strip() or 'unknown error')[:300])
    return {'path': rel_of(target), 'size': target.stat().st_size, 'original': len(data)}

def run(cmd, timeout=120):
    try:
        r = subprocess.run(cmd, cwd=ROOT, capture_output=True, text=True, timeout=timeout,
                           env={**os.environ, 'GIT_TERMINAL_PROMPT': '0', 'NO_COLOR': '1', 'CI': '1'})
        out = re.sub(r'\x1b\[[0-9;]*[A-Za-z]', '', (r.stdout + r.stderr).strip())
        return r.returncode, out
    except FileNotFoundError:
        return 127, f'{cmd[0]} was not found on this computer.'
    except subprocess.TimeoutExpired:
        return 124, 'Timed out.'

def publish(msg):
    msg, log = cleanstr(msg) or 'content: update', []
    for cmd in (['git', 'add', '-A'], ['git', 'commit', '-m', msg], ['git', 'push']):
        code, out = run(cmd, 180)
        log.append('$ ' + ' '.join(cmd[:2]) + '\n' + out)
        if code and cmd[1] == 'commit' and 'nothing to commit' in out:
            continue
        if code:
            return {'ok': False, 'log': '\n\n'.join(log)}
    return {'ok': True, 'log': '\n\n'.join(log)}

def ensure_ignored():
    g = ROOT / '.gitignore'
    t = g.read_text() if g.exists() else ''
    if '.studio-trash' not in t:
        g.write_text(t.rstrip('\n') + '\n.studio-trash/\n')


# ---------- server ----------
class H(BaseHTTPRequestHandler):
    def log_message(self, *a):
        pass

    def reply(self, code, body, ctype='application/json'):
        if isinstance(body, (dict, list)):
            body = json.dumps(body).encode()
        elif isinstance(body, str):
            body = body.encode()
        self.send_response(code)
        self.send_header('Content-Type', ctype)
        self.send_header('Content-Length', str(len(body)))
        self.send_header('Cache-Control', 'no-store')
        self.end_headers()
        self.wfile.write(body)

    def host_ok(self):
        return self.headers.get('Host', '').split(':')[0] in ('127.0.0.1', 'localhost')

    def authed(self, q):
        return secrets.compare_digest(self.headers.get('X-Token') or (q.get('t') or [''])[0], TOKEN)

    def do_GET(self):
        if not self.host_ok():
            return self.reply(403, 'Forbidden', 'text/plain')
        u = urlparse(self.path)
        q = parse_qs(u.query)
        if u.path == '/':
            return self.reply(200, PAGE.replace('__TOKEN__', TOKEN), 'text/html; charset=utf-8')
        if not self.authed(q):
            return self.reply(401, {'error': 'Not authorised'})
        try:
            if u.path == '/api/thumb':
                return self.reply(200, video_thumb(q['url'][0]))
            if u.path == '/api/img':
                data, ct = fetch_image(q['url'][0])
                return self.reply(200, data, ct.split(';')[0])
            if u.path == '/api/tree':
                return self.reply(200, tree(q.get('path', ['/'])[0]))
            if u.path == '/api/types':
                return self.reply(200, known_types())
            if u.path == '/api/list':
                return self.reply(200, list_entries())
            if u.path == '/api/entry':
                return self.reply(200, get_entry(q['kind'][0], q['slug'][0]))
            if u.path == '/api/status':
                code, out = run(['git', 'status', '--short'])
                return self.reply(200, {'out': out or 'Nothing has changed.'})
            if u.path == '/file':
                p = pub(q['path'][0])
                if not p.is_file():
                    return self.reply(404, 'Not found', 'text/plain')
                return self.reply(200, p.read_bytes(), mimetypes.guess_type(p.name)[0] or 'application/octet-stream')
        except Exception as e:
            return self.reply(400, {'error': str(e)})
        self.reply(404, {'error': 'Not found'})

    def do_POST(self):
        if not self.host_ok():
            return self.reply(403, 'Forbidden', 'text/plain')
        u = urlparse(self.path)
        q = parse_qs(u.query)
        if not self.authed(q):
            return self.reply(401, {'error': 'Not authorised'})
        n = int(self.headers.get('Content-Length') or 0)
        try:
            if u.path == '/api/upload':
                if n > MAX_UPLOAD:
                    return self.reply(413, {'error': 'That file is over 100 MB, which GitHub does not accept.'})
                return self.reply(200, upload(q['dir'][0], q['name'][0], self.rfile.read(n)))
            b = json.loads(self.rfile.read(n) or b'{}')
            if u.path == '/api/thumb-save':
                return self.reply(200, thumb_save(b))
            if u.path == '/api/save':
                return self.reply(200, save(b))
            if u.path == '/api/delete':
                return self.reply(200, delete(b['kind'], b['slug']))
            if u.path == '/api/mkdir':
                return self.reply(200, mkdir(b['path'], b['name']))
            if u.path == '/api/publish':
                return self.reply(200, publish(b.get('message', '')))
            if u.path == '/api/build':
                code, out = run(['npm', 'run', 'build'], 600)
                return self.reply(200, {'ok': code == 0, 'log': out[-3500:]})
            self.reply(404, {'error': 'Not found'})
        except Exception as e:
            self.reply(400, {'error': str(e)})


PAGE = r'''<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Content Studio</title>
<style>
:root{--bg:#09090b;--s:#121214;--line:#2e2e35;--t:#f5f5f4;--m:#bcbcc7;--o:#ff8a1f;--r:#ff3d2e;--g:linear-gradient(135deg,#ff3d2e,#ff8a1f)}
*{box-sizing:border-box;margin:0}[hidden]{display:none!important}
body{background:var(--bg);color:var(--t);font:15px/1.55 system-ui,-apple-system,"Segoe UI",sans-serif}
header{position:sticky;top:0;z-index:5;display:flex;flex-wrap:wrap;gap:.6rem;align-items:center;padding:.7rem 1.2rem;background:rgba(9,9,11,.92);backdrop-filter:blur(10px);border-bottom:1px solid var(--line)}
.brand{background:var(--g);-webkit-background-clip:text;background-clip:text;color:transparent;font-size:1.1rem;margin-right:.8rem}
#tabs{display:flex;gap:.3rem;flex-wrap:wrap}
#tabs button{font:inherit;font-size:.9rem;color:var(--m);background:transparent;border:1px solid transparent;border-radius:999px;padding:.4rem .9rem;cursor:pointer}
#tabs button:hover{color:var(--t)}#tabs button.on{color:var(--t);border-color:var(--line);background:var(--s)}
.sp{flex:1}
main{max-width:860px;margin:0 auto;padding:1.6rem 1.2rem 6rem}
h1{font-size:1.7rem}.head{display:flex;justify-content:space-between;align-items:center;gap:1rem;margin-bottom:1.2rem}
h2{font-size:1.1rem;margin:1.8rem 0 .6rem}h2 small{color:var(--m);font-weight:400}
.f{margin:0 0 1.2rem}.f>label{display:block;margin-bottom:.35rem;font-weight:600;font-size:.9rem}.f i{color:var(--o);font-style:normal}
input,textarea,select{width:100%;font:inherit;color:var(--t);background:var(--s);border:1px solid var(--line);border-radius:12px;padding:.65rem .85rem}
input:focus,textarea:focus,select:focus{outline:0;border-color:var(--o)}
textarea{min-height:90px;resize:vertical}
.grid3{display:grid;grid-template-columns:1fr 1fr 1fr;gap:1rem}.grid2{display:grid;grid-template-columns:1fr 1fr;gap:1rem}
@media(max-width:700px){.grid3,.grid2{grid-template-columns:1fr}}
.hint{color:var(--m);font-size:.85rem;margin-top:.4rem}
.b{font:inherit;font-size:.9rem;color:var(--t);background:transparent;border:1px solid #ffffff63;border-radius:999px;padding:.5rem 1rem;cursor:pointer}
.b:hover{border-color:var(--o)}.b.p{background:var(--g);color:#140a05;border-color:transparent;font-weight:600}
.b.sm{padding:.3rem .8rem;font-size:.85rem}.b.danger:hover{border-color:var(--r);color:var(--r)}.b:disabled{opacity:.4;pointer-events:none}
.seg{display:inline-flex;border:1px solid var(--line);border-radius:999px;overflow:hidden;margin-bottom:.8rem}
.seg button{font:inherit;font-size:.88rem;color:var(--m);background:none;border:0;padding:.4rem 1rem;cursor:pointer}.seg .on{background:var(--g);color:#140a05;font-weight:600}
.drop{width:100%;padding:1.3rem;border:1.5px dashed var(--line);border-radius:14px;background:transparent;color:var(--m);cursor:pointer;font:inherit}.drop:hover{border-color:var(--o);color:var(--t)}
.strip{display:flex;flex-wrap:wrap;gap:.6rem}
figure{position:relative;width:110px;height:110px;border-radius:12px;overflow:hidden;background:var(--s);border:1px solid var(--line)}
figure img,.tile img{width:100%;height:100%;object-fit:cover;display:block}figure.cov{border-color:var(--o)}
figure span{position:absolute;left:6px;top:6px;background:var(--g);color:#140a05;font-size:.7rem;font-weight:700;border-radius:999px;padding:.05rem .5rem}
.ctl{position:absolute;inset:auto 0 0 0;display:flex;justify-content:center;gap:2px;padding:3px;background:rgba(0,0,0,.72)}
.ctl button{font:inherit;font-size:.72rem;color:var(--t);background:none;border:0;padding:.1rem .4rem;cursor:pointer}.ctl button:hover{color:var(--o)}
.add{width:110px;height:110px;border:1.5px dashed var(--line);border-radius:12px;background:none;color:var(--m);cursor:pointer;font:inherit}.add:hover{border-color:var(--o);color:var(--t)}
.vt{display:grid;place-items:center;align-content:center;width:100%;height:100%;color:var(--o);font-size:1.6rem;text-align:center}.vt small{font-size:.62rem;color:var(--m);word-break:break-all;padding:0 .3rem}
.folder{display:flex;justify-content:space-between;gap:1rem;align-items:center;padding:.8rem 1rem;border:1px solid var(--line);border-radius:12px;background:var(--s);margin-bottom:.8rem}.folder small{display:block;color:var(--m)}
.tagbox{display:flex;flex-wrap:wrap;gap:.4rem;align-items:center;padding:.45rem;border:1px solid var(--line);border-radius:12px;background:var(--s)}
#chips{display:contents}.tagbox input{flex:1;min-width:150px;border:0;background:transparent;padding:.25rem .4rem}
.tag{display:inline-flex;gap:.3rem;align-items:center;padding:.15rem .3rem .15rem .7rem;border-radius:999px;border:1px solid var(--line);font-size:.85rem}
.tag button{font:inherit;color:var(--m);background:none;border:0;cursor:pointer;padding:0 .3rem}.tag button:hover{color:var(--r)}
.check{display:flex;gap:.7rem;align-items:flex-start}.check input{width:auto;margin-top:.3rem}.check label{margin:0;font-weight:400}
.note{margin-top:.5rem;font-size:.85rem;color:var(--m)}.note.ok{color:#7ee0a0}.bad{color:#ff8a7a}
.alert{padding:.9rem 1.1rem;border-radius:14px;border:1px solid var(--line);margin-bottom:1.2rem;background:var(--s)}.alert.bad{border-color:var(--r);color:var(--t)}.alert.ok{border-color:#3fbf7a}.alert ul{margin:.4rem 0 0 1.2rem}
.slug{padding-top:.6rem;border-top:1px solid var(--line)}
.rows{display:grid;gap:.5rem}.row{display:flex;justify-content:space-between;align-items:center;gap:1rem;padding:.7rem 1rem;border:1px solid var(--line);border-radius:12px;background:var(--s)}
.row small{display:block;color:var(--m)}.row em{color:var(--o);font-style:normal}.row div:last-child{display:flex;gap:.4rem}
.ov{position:fixed;inset:0;z-index:20;background:rgba(5,5,7,.78);backdrop-filter:blur(6px);display:grid;place-items:center;padding:1rem}
.box{width:min(900px,100%);max-height:92vh;display:flex;flex-direction:column;background:#121214;border:1px solid var(--line);border-radius:20px;overflow:hidden}.box.sm{width:min(640px,100%)}
.bh{display:flex;justify-content:space-between;align-items:center;padding:1rem 1.2rem;border-bottom:1px solid var(--line)}
.bh button{font:inherit;color:var(--m);background:none;border:0;cursor:pointer;font-size:1.1rem}.bh button:hover{color:var(--t)}
.crumbs{padding:.6rem 1.2rem 0;display:flex;gap:.3rem;flex-wrap:wrap;color:var(--m)}.crumbs button{background:none;border:0;color:var(--t);cursor:pointer;font:inherit}.crumbs button:hover{color:var(--o)}
.tb{display:flex;gap:.5rem;align-items:center;flex-wrap:wrap;padding:.7rem 1.2rem}.tb span{color:var(--m);font-size:.85rem}
.pg {
    padding: .2rem 1.2rem 1rem;
    overflow-y: auto;
    overflow-x: hidden;
    flex: 1;
    min-height: 0;
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(120px, 1fr));
    gap: .6rem;
    align-content: start;
}
.tile {
    position: relative;
    min-width: 0;
    width: 100%;
    aspect-ratio: 1;
    border-radius: 12px;
    overflow: hidden;
    border: 1px solid var(--line);
    background: var(--s);
    color: var(--t);
    cursor: pointer;
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    gap: .6rem;
    font: inherit;
    padding: .75rem;
    text-align: center;
}

.tile.dir {
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
}

.tile small {
    display: block;
    width: 100%;
    line-height: 1.35;
    overflow-wrap: anywhere;
}
.tile:disabled{cursor:default;opacity:.55}.tile.sel{border-color:var(--o);box-shadow:0 0 0 2px var(--o)}
.chk{position:absolute;right:6px;top:6px;width:22px;height:22px;display:grid;place-items:center;border-radius:50%;background:var(--g);color:#140a05;font-size:.8rem}
.bf{display:flex;justify-content:flex-end;align-items:center;gap:.6rem;padding:.9rem 1.2rem;border-top:1px solid var(--line)}.bf .hint{margin:0 auto 0 0;max-width:46ch}
.pad{padding:1.2rem}pre{white-space:pre-wrap;word-break:break-word;font:12.5px/1.5 ui-monospace,monospace;background:#0b0b0d;border:1px solid var(--line);border-radius:12px;padding:.8rem 1rem;margin:.8rem 0;max-height:300px;overflow:auto}
#toast{position:fixed;left:50%;bottom:1.2rem;transform:translate(-50%,160%);z-index:50;max-width:min(560px,92vw);padding:.7rem 1.2rem;border-radius:999px;background:#1a1a1e;border:1px solid var(--line);transition:transform .5s cubic-bezier(.22,1,.36,1)}
#toast.show{transform:translate(-50%,0)}#toast.bad{border-color:var(--r)}
/* File picker grid layout */
.p{align-content: start;align-items: stretch;gap: .6rem;min-height: 0;overflow-y: auto;overflow-x: hidden;}
.pg .tile {width: 100%;height: 140px;min-height: 140px;aspect-ratio: auto;box-sizing: border-box;}
.pg .tile.dir {display: flex;flex-direction: column;justify-content: center;align-items: center;gap: .6rem;padding: .75rem;font-size: 2rem;}
.pg .tile.dir small {position: static;display: block;width: 100%;max-width: 100%;padding: 0;background: none;font-size: .78rem;line-height: 1.35;text-align: center;white-space: normal;overflow-wrap: anywhere;}
</style></head><body>
<header><b class="brand">Content Studio</b>
<nav id="tabs"><button data-act="tab" data-tab="work">New work</button><button data-act="tab" data-tab="moment">New award / moment</button><button data-act="tab" data-tab="testimonial">New testimonial</button><button data-act="tab" data-tab="list">Existing</button></nav>
<span class="sp"></span><button class="b sm" data-act="buildOpen">Check build</button><button class="b sm p" data-act="pubOpen">Publish…</button></header>
<main id="main"></main><div id="modal"></div><div id="toast"></div>
<script>
const T='__TOKEN__';
const $=(s,r=document)=>r.querySelector(s);
const esc=s=>String(s==null?'':s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const nice={work:'work',moment:'award / moment',testimonial:'testimonial'},base={work:'work',moment:'moments',testimonial:'testimonials'};
const VIDX=/\.(mp4|m4v|webm|mov|ogv)$/i;
const furl=p=>'/file?path='+encodeURIComponent(p)+'&t='+T;
async function api(p,o={}){const r=await fetch(p,{...o,headers:{'X-Token':T,...(o.headers||{})}});const j=await r.json().catch(()=>({error:'Bad response'}));if(!r.ok)throw new Error(j.error||('Error '+r.status));return j}
const post=(p,b)=>api(p,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(b)});
let tt;function toast(m,bad){const e=$('#toast');e.textContent=m;e.className='show'+(bad?' bad':'');clearTimeout(tt);tt=setTimeout(()=>e.className='',bad?6500:3200)}

const STATES={};let S,tab='work',P=null;
let TYPES=['post','video','website','branding','other'];
async function loadTypes(){try{TYPES=await api('/api/types')}catch{}}
const today=()=>new Date().toISOString().slice(0,10);
const mk=k=>({kind:k,editing:false,body:'',slug:'',slugTouched:false,d:{type:'post',date:today(),category:'',featured:false,draft:false,skills:[],videoRatio:''},m:{mode:'folder',folder:'',files:[],info:null}});
const slugify=s=>s.normalize('NFKD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-+|-+$/g,'').slice(0,60);
function go(t){tab=t;if(t!=='list')S=STATES[t]||(STATES[t]=mk(t));render()}

function embedInfo(u){let x;try{x=new URL(u)}catch{return null}
 if(!/^https?:$/.test(x.protocol))return null;const h=x.hostname.replace(/^(www|m|web)\./,'');
 if(h==='youtu.be')return{embed:1,name:'YouTube'};
 if(h.endsWith('youtube.com'))return{embed:!!(x.searchParams.get('v')||/^\/(shorts|embed|live)\//.test(x.pathname)),name:'YouTube'};
 if(h==='vimeo.com')return{embed:/\d/.test(x.pathname),name:'Vimeo'};
 if(h==='facebook.com'||h==='fb.watch')return{embed:1,name:'Facebook'};
 if(h==='drive.google.com')return{embed:/\/file\/d\//.test(x.pathname),name:'Google Drive'};
 if(/\.(mp4|webm|mov)$/i.test(x.pathname))return{embed:1,name:'A direct video file'};
 return{embed:0,name:h}}
function videoUI(){const n=$('#vnote');if(!n)return;const u=(S.d.videoUrl||'').trim(),r=$('#ratiof');
 if(!u){n.className='note';n.textContent='Optional. Paste a link if the video lives somewhere else. Nothing gets uploaded to GitHub.';r.hidden=true;return}
 const i=embedInfo(u);
 if(!i){n.className='note bad';n.textContent='That does not look like a web address. It should start with https://';r.hidden=true;return}
 r.hidden=!i.embed;n.className='note '+(i.embed?'ok':'');
 n.textContent=i.embed?`✓ ${i.name}: plays inside the viewer, plus an “Open original video” button. The thumbnail is the image you chose above. (It only plays if the original is public.)`:`ℹ ${i.name} cannot play inside the page. Visitors see your thumbnail and a “Watch video” button that opens this link.`}

const thumb=p=>/^https?:/i.test(p)?`<img loading="lazy" src="/api/img?url=${encodeURIComponent(p)}&t=${T}" alt="">`:VIDX.test(p)?`<div class="vt">▶<small>${esc(p.split('/').pop())}</small></div>`:`<img loading="lazy" src="${furl(p)}" alt="">`;
async function loadInfo(){const m=S.m;if(m.mode!=='folder'||!m.folder){m.info=null;return}
 try{const t=await api('/api/tree?path='+encodeURIComponent(m.folder));m.info={images:t.files.filter(f=>f.kind==='image').map(f=>f.name),videos:t.files.filter(f=>f.kind==='video').length}}catch{m.info={images:[],videos:0,missing:true}}}

function mediaHTML(){const m=S.m,one=S.kind==='work'?'thumbnail (the cover)':'first image';
 let h=`<div class="f"><label>Images <i>*</i></label><div class="seg"><button class="${m.mode==='folder'?'on':''}" data-act="mode" data-v="folder">Use a folder</button><button class="${m.mode==='files'?'on':''}" data-act="mode" data-v="files">Pick files</button></div>`;
 if(m.mode==='folder'){
  if(!m.folder)h+=`<button class="drop" data-act="pickFolder">📁 Choose a folder inside public/</button><p class="hint">Every image in it is used, sorted A–Z. The first becomes the thumbnail, so name files <b>01-…</b>, <b>02-…</b> to control the order. Videos in the folder play as extra slides.</p>`;
  else{const i=m.info;h+=`<div class="folder"><div><b>${esc(m.folder)}</b>${i?`<small>${i.missing?'Folder not found':`${i.images.length} image(s)${i.videos?`, ${i.videos} video(s)`:''}`}</small>`:''}</div><button class="b sm" data-act="pickFolder">Change</button></div>`;
   if(i&&i.images.length){const cn=S.thumb?'':S.d.cover&&i.images.includes(S.d.cover.split('/').pop())?S.d.cover.split('/').pop():i.images[0];
    h+=`<div class="strip">${i.images.slice(0,60).map(n=>`<figure class="${n===cn?'cov':''}" data-act="setCover" data-p="${esc(m.folder+'/'+n)}" title="Click to make this the cover" style="cursor:pointer">${thumb(m.folder+'/'+n)}${n===cn?'<span>Cover</span>':''}</figure>`).join('')}</div><p class="hint">Click any image to make it the cover.${i.images.length>60?` Showing the first 60 of ${i.images.length}.`:''}</p>${S.d.cover?'<button type="button" class="b sm" data-act="resetCover">Use the first image (A–Z) instead</button>':''}`}
   else if(i)h+=`<p class="note bad">This folder has no image to use as the thumbnail.</p>`}
 }else{
  h+=`<div class="strip">${m.files.map((p,x)=>`<figure class="${x||S.thumb?'':'cov'}">${thumb(p)}${x||S.thumb?'':'<span>Cover</span>'}<div class="ctl">${x?`<button data-act="mkCover" data-i="${x}" title="Make this the cover">★</button>`:''}<button data-act="mv" data-i="${x}" data-d="-1">◀</button><button data-act="mv" data-i="${x}" data-d="1">▶</button><button data-act="rm" data-i="${x}">✕</button></div></figure>`).join('')}<button class="add" data-act="addFiles">+ Add</button></div><p class="hint">The first one is the ${one}. Press ★ to make one the cover, or use ◀ ▶ to change the order.</p>`}
 return h+'</div>'}

const DEF_DIR='/work/thumbnails';
function thRefresh(){const tb=$('#thumbbox');if(tb)tb.innerHTML=thumbHTML()}
function thumbHTML(){const u=(S.d.videoUrl||'').trim();if(S.kind!=='work'||!/^https?:\/\/\S+$/i.test(u))return'';
 const th=S.th||(S.th={});
 if(S.thumb){const web=/^https?:/i.test(S.thumb);
  return `<div class="f"><label>Cover from the video link</label><div class="strip"><figure class="cov">${thumb(S.thumb)}<span>Cover</span><div class="ctl"><button type="button" data-act="thRemove">✕</button></div></figure></div><p class="hint">${web?'Loaded from the video site whenever the page opens. Nothing is stored in GitHub.':'Saved as '+esc(S.thumb)+'.'}</p></div>`}
 if(!th.info)return `<div class="f"><label>Thumbnail</label><button type="button" class="b sm" data-act="thGrab" ${th.busy?'disabled':''}>${th.busy?'Looking…':'Grab the thumbnail from this link'}</button>${th.err?`<p class="note bad">${esc(th.err)}</p>`:`<p class="hint">Optional. Fetches the video's own thumbnail, so there is nothing to screenshot, download or convert.</p>`}</div>`;
 const i=th.info,mode=i.stable?(th.mode||'link'):'save',dir=th.dir||localStorage.getItem('studio.thumbDir')||DEF_DIR;
 let h=`<div class="f"><label>Thumbnail from ${esc(i.source)}</label><div class="strip"><figure class="cov">${thumb(i.url)}</figure></div>`;
 if(i.stable)h+=`<div class="seg"><button type="button" class="${mode==='link'?'on':''}" data-act="thMode" data-v="link">Use the link</button><button type="button" class="${mode==='save'?'on':''}" data-act="thMode" data-v="save">Save a compressed copy</button></div>`;
 else h+=`<p class="hint">${esc(i.source)} thumbnail links expire after a few days, so a compressed copy is saved instead.</p>`;
 if(mode==='link')h+=`<p class="hint">Nothing is stored in GitHub: the site loads this image from ${esc(i.source)}. If the video is removed, the thumbnail goes with it.</p><button type="button" class="b sm p" data-act="thUse">Use this as the cover</button>`;
 else h+=`<div class="folder"><div><b>${esc(dir)}</b><small>The compressed copy is saved in this folder</small></div><button type="button" class="b sm" data-act="thDir">Change folder</button></div><div class="grid2"><div class="f"><label>Format</label><select data-thfmt><option value="avif" ${(th.fmt||'avif')==='avif'?'selected':''}>AVIF (smallest)</option><option value="webp" ${th.fmt==='webp'?'selected':''}>WebP (most compatible)</option></select></div><div class="f"><label>Max width</label><select data-thw>${[1200,1600,2000].map(w=>`<option value="${w}" ${+(th.w||1600)===w?'selected':''}>${w} px</option>`).join('')}</select></div></div><button type="button" class="b sm p" data-act="thSave" ${th.busy?'disabled':''}>${th.busy?'Saving…':'Download, compress and use as the cover'}</button>`;
 if(th.err)h+=`<p class="note bad">${esc(th.err)}</p>`;
 return h+` <button type="button" class="b sm" data-act="thBack">Cancel</button></div>`}
function typeUI(){const d=S.d,list=(S.newType||!d.type||TYPES.includes(d.type))?TYPES:[...TYPES,d.type],cur=S.newType?'__new__':d.type;
 return `<select data-typesel>${list.map(o=>`<option value="${esc(o)}" ${cur===o?'selected':''}>${esc(o[0].toUpperCase()+o.slice(1))}</option>`).join('')}<option value="__new__" ${S.newType?'selected':''}>＋ New type…</option></select>`
  +(S.newType?`<input id="newtype" data-f="type" value="${esc(d.type||'')}" placeholder="e.g. logo, illustration, photography" autocomplete="off" style="margin-top:.5rem"><p class="hint">It also becomes a filter button on the Work page. Letters, numbers, spaces and hyphens only.</p>`:'')}
function formHTML(){const k=S.kind,d=S.d,ed=S.editing;
 const inp=(f,o={})=>`<input data-f="${f}" type="${o.t||'text'}" value="${esc(d[f]||'')}" placeholder="${esc(o.ph||'')}" autocomplete="off" ${o.list?`list="${o.list}"`:''}>`;
 const fld=(l,inner,hint,req)=>`<div class="f"><label>${l}${req?' <i>*</i>':''}</label>${inner}${hint?`<p class="hint">${hint}</p>`:''}</div>`;
 const area=(f,ph)=>`<textarea data-f="${f}" placeholder="${esc(ph||'')}">${esc(d[f]||'')}</textarea>`;
 const chk=(f,t,h)=>`<div class="f check"><input type="checkbox" id="c_${f}" data-f="${f}" ${d[f]?'checked':''}><label for="c_${f}"><b>${t}</b><span class="hint"> ${h}</span></label></div>`;
 let h=`<div class="head"><h1>${ed?'Editing':'New'} ${nice[k]}</h1>${ed?'<button class="b sm" data-act="newForm">+ Start a new one</button>':''}</div><div id="errs"></div>`;
 if(k==='work'){
  h+=fld('Title',inp('title',{ph:'e.g. Kingswood Media Network website'}),'',1);
  h+=`<div class="grid3">`+fld('Type',typeUI(),'',1)+fld('Date',inp('date',{t:'date'}),'',1)+fld('Client',inp('client'),'Optional.')+`</div>`;
  h+=`<div class="grid2">`+fld('In collaboration with',inp('collab',{ph:'e.g. Dahama Bandara'}),'Optional. Shown on the work with a small collaboration icon.')+fld('Their link',inp('collabUrl',{ph:'https://…'}),'Optional. Their Instagram, portfolio or LinkedIn. Opens in a new tab.')+`</div>`;
  h+=fld('Description',area('description','One or two sentences about the work and what you did.'),'',1);
  h+=fld('Skills and tools',`<div class="tagbox"><span id="chips"></span><input id="tagin" placeholder="Type a skill, press Enter"></div>`,'Optional. Shown as small tags.');
  h+=mediaHTML();
  h+=fld('Video link',inp('videoUrl',{ph:'https://…  (YouTube, Facebook, Vimeo, Google Drive, Instagram…)'}),'')
   +`<p class="note" id="vnote"></p><div class="f" id="ratiof" hidden><label>Video shape</label><select data-f="videoRatio">${[['','Normal (landscape)'],['9/16','Vertical (reels, shorts)'],['1/1','Square'],['4/5','Portrait']].map(([v,l])=>`<option value="${v}" ${d.videoRatio===v?'selected':''}>${l}</option>`).join('')}</select><p class="hint">Only matters for vertical or square videos.</p></div>`+`<div id="thumbbox">${thumbHTML()}</div>`;
  h+=`<div class="grid2">`+fld('Original post link',inp('sourceUrl',{ph:'https://…'}),'Optional. Adds a “View original post” button.')+fld('Live website link',inp('liveUrl',{ph:'https://…'}),'Optional. Adds a “Visit website” button.')+`</div>`;
  h+=chk('featured','Featured','Eligible for the home page (the newest 8 featured works are shown).');
 }else if(k==='moment'){
  h+=fld('Title',inp('title',{ph:'e.g. Computer Technician of the Year'}),'',1);
  h+=`<div class="grid3">`+fld('Category',inp('category',{list:'cats',ph:'Award'}),'Competition, Award, Event…')+fld('Event',inp('event',{ph:'Kingswood awards 2025'}),'Optional.')+fld('Date',inp('date',{t:'date'}),'',1)+`</div><datalist id="cats"><option>Competition</option><option>Award</option><option>Event</option><option>Achievement</option><option>Workshop</option></datalist>`;
  h+=fld('Caption',area('caption','What happened.'),'Optional.');
  h+=mediaHTML();
  h+=chk('draft','Draft','Hidden on the live site, visible while you run npm run dev.');
 }else{
  h+=`<div class="grid2">`+fld('Name',inp('name',{ph:'Full name'}),'',1)+fld('Role',inp('role',{ph:'Teacher in charge'}),'Optional.')+`</div>`;
  h+=fld('Organisation',inp('org',{ph:'Kingswood Media Network'}),'Optional.');
  h+=fld('Quote',area('quote','Their words. Only publish this with their permission.'),'',1);
  h+=`<div class="f"><label>Photo</label>${d.photo?`<div class="strip"><figure class="cov">${thumb(d.photo)}<div class="ctl"><button data-act="rmPhoto">✕</button></div></figure></div>`:'<button class="drop" data-act="pickPhoto">+ Choose a photo from public/</button>'}<p class="hint">Optional. Without one, the initials are shown.</p></div>`;
  h+=fld('Date',inp('date',{t:'date'}),'Optional.');
  h+=chk('draft','Draft','Hidden on the live site.');
 }
 h+=`<div class="f slug"><label>File name <i>*</i></label><input id="slug" value="${esc(S.slug)}" ${ed?'disabled':''} autocomplete="off"><p class="hint">It becomes the web address: <b>/${base[k]}/<span id="slugv">${esc(S.slug||'…')}</span>/</b>. It can't change later without breaking links you have already shared.</p></div>`;
 return h+`<button class="b p" data-act="save">${ed?'Save changes':'Save'}</button>`}

function drawTags(){const c=$('#chips');if(c)c.innerHTML=S.d.skills.map((s,i)=>`<span class="tag">${esc(s)}<button data-act="rmTag" data-i="${i}">✕</button></span>`).join('')}
function addTags(el){el.value.split(',').map(s=>s.trim()).filter(Boolean).forEach(s=>{if(!S.d.skills.includes(s))S.d.skills.push(s)});el.value='';drawTags()}
function render(){document.querySelectorAll('#tabs [data-tab]').forEach(b=>b.classList.toggle('on',b.dataset.tab===tab));
 if(tab==='list')return renderList();$('#main').innerHTML=formHTML();drawTags();videoUI()}

async function renderList(){$('#main').innerHTML='<p class="hint">Loading…</p>';
 const L=await api('/api/list'),names={work:'Work',moment:'Awards and moments',testimonial:'Testimonials'};let h='<div class="head"><h1>Existing content</h1></div>';
 for(const k of['work','moment','testimonial']){const rows=L.filter(x=>x.kind===k);
  h+=`<h2>${names[k]} <small>${rows.length}</small></h2>`+(rows.length?`<div class="rows">${rows.map(x=>`<div class="row"><div><b>${esc(x.title)}</b><small>${esc(x.slug)} · ${esc(x.date||'no date')}${x.draft?' · <em>draft</em>':''}${x.featured?' · <em>featured</em>':''}</small></div><div><button class="b sm" data-act="edit" data-k="${k}" data-s="${esc(x.slug)}">Edit</button><button class="b sm danger" data-act="del" data-k="${k}" data-s="${esc(x.slug)}">Delete</button></div></div>`).join('')}</div>`:'<p class="hint">Nothing yet.</p>')}
 $('#main').innerHTML=h}

async function edit(k,s){const r=await api(`/api/entry?kind=${k}&slug=${encodeURIComponent(s)}`);
 const st=mk(k);st.editing=true;st.slug=s;st.slugTouched=true;st.body=r.body||'';st.d={...st.d,...r.data};
 if(!st.d.date&&k!=='testimonial')st.d.date=today();
 if(k!=='testimonial'){if(k==='work'&&/^https?:\/\//i.test(st.d.cover||'')){st.thumb=st.d.cover;st.d.cover=''}const list=k==='work'?[st.d.cover,...st.d.gallery].filter(Boolean):st.d.images.slice();
  if(st.d.folder){st.m.mode='folder';st.m.folder=st.d.folder}else{st.m.mode='files';st.m.files=list}}
 STATES[k]=st;S=st;tab=k;await loadInfo();render()}

function collect(){const d={...S.d},m=S.m,k=S.kind;
 if(k!=='testimonial'){
  if(m.mode==='folder'){d.folder=m.folder;if(k==='work')d.gallery=[];else d.images=[];if(S.thumb)d.cover=S.thumb}
  else{d.folder='';d.cover='';
   if(k==='work'){if(S.thumb){d.cover=S.thumb;d.gallery=m.files.filter(f=>f!==S.thumb)}else{d.cover=m.files[0]||'';d.gallery=m.files.slice(1)}}
   else d.images=m.files}}
 return d}
async function save(){const r=await post('/api/save',{kind:S.kind,slug:S.slug,editing:S.editing,data:collect(),body:S.body}),box=$('#errs');
 if(!r.ok){box.innerHTML=`<div class="alert bad"><b>Fix these first:</b><ul>${r.errors.map(e=>`<li>${esc(e)}</li>`).join('')}</ul></div>`;box.scrollIntoView({behavior:'smooth',block:'center'});return}
 S.editing=true;render();
 $('#errs').innerHTML=`<div class="alert ok"><b>Saved</b> <code>${esc(r.path)}</code><br>Check it with <code>npm run dev</code>, then press Publish when you are happy.${r.warnings.length?`<ul>${r.warnings.map(w=>`<li>${esc(w)}</li>`).join('')}</ul>`:''}</div>`;
 window.scrollTo({top:0,behavior:'smooth'})}

/* ----- picker ----- */
const openModal=h=>{$('#modal').innerHTML=`<div class="ov">${h}</div>`},closeModal=()=>{$('#modal').innerHTML='';P=null};
async function pick(mode,cb){P={mode,path:'/',sel:[],cb,data:null};await browse('/')}
async function browse(path){P.data=await api('/api/tree?path='+encodeURIComponent(path));P.path=P.data.path;drawPicker()}
function drawPicker(){const d=P.data,parts=d.path.split('/').filter(Boolean),sel=new Set(P.sel),pre=d.path==='/'?'':d.path;
 const crumbs=[`<button data-act="crumb" data-p="/">public</button>`].concat(parts.map((x,i)=>`<button data-act="crumb" data-p="/${esc(parts.slice(0,i+1).join('/'))}">${esc(x)}</button>`)).join('<span>/</span>');
 const dirs=d.dirs.map(n=>`<button class="tile dir" data-act="open" data-p="${esc(pre+'/'+n)}">📁<small>${esc(n)}</small></button>`).join('');
 const files=d.files.map(f=>{const p=pre+'/'+f.name,can=P.mode!=='folder',big=f.kind==='image'&&f.size>1048576;
  return `<button class="tile ${sel.has(p)?'sel':''}" ${can?`data-act="toggle" data-p="${esc(p)}"`:'disabled'}>${thumb(p)}<small>${esc(f.name)}${big?` <em>${(f.size/1048576).toFixed(1)} MB</em>`:''}</small>${sel.has(p)?'<b class="chk">✓</b>':''}</button>`}).join('');
 const nimg=d.files.filter(f=>f.kind==='image').length;
 const title={folder:'Choose a folder',files:'Choose images or videos',file:'Choose an image'}[P.mode];
 const foot=P.mode==='folder'?`<button class="b" data-act="close">Cancel</button><button class="b p" data-act="useFolder">Use this folder${nimg?` (${nimg} image${nimg>1?'s':''})`:''}</button>`
  :P.mode==='files'?`<button class="b" data-act="close">Cancel</button><button class="b p" data-act="confirmFiles" ${P.sel.length?'':'disabled'}>Add ${P.sel.length||''} file${P.sel.length===1?'':'s'}</button>`:`<button class="b" data-act="close">Cancel</button>`;
 openModal(`<div class="box"><div class="bh"><b>${title}</b><button data-act="close">✕</button></div><div class="crumbs">${crumbs}</div>
 <div class="tb"><button class="b sm" data-act="up" ${d.path==='/'?'disabled':''}>↑ Up</button><button class="b sm" data-act="mkdir">+ New folder</button><button class="b sm" data-act="upload">⬆ Upload here</button><input type="file" id="fin" multiple hidden accept="image/*,video/*,.avif"><span id="ust">or drop files anywhere in this window</span></div>
 <div class="pg">${dirs}${files||(dirs?'':'<p class="hint">Empty. Upload files here or go back.</p>')}</div>
 <div class="bf"><p class="hint">Big images slow the site down: compress them (AVIF or WebP) first. .avi videos can't play in browsers, convert to .mp4.</p>${foot}</div></div>`)}
async function upload(files){if(!P)return;for(const f of files){const s=$('#ust');if(s)s.textContent='Uploading '+f.name+'…';
 try{const r=await fetch('/api/upload?dir='+encodeURIComponent(P.path)+'&name='+encodeURIComponent(f.name),{method:'POST',headers:{'X-Token':T},body:f});const j=await r.json();if(!r.ok)throw new Error(j.error)}catch(e){toast(f.name+': '+e.message,true)}}
 await browse(P.path)}

/* ----- publish and build ----- */
async function publishOpen(){const s=await api('/api/status');
 openModal(`<div class="box sm"><div class="bh"><b>Publish to the live site</b><button data-act="close">✕</button></div><div class="pad"><p class="hint">This commits everything that changed in the project (not only content) and pushes it to GitHub. The site updates a minute or two later.</p><pre>${esc(s.out)}</pre><div class="f"><label>Commit message</label><input id="cmsg" value="content: update"></div></div><div class="bf"><button class="b" data-act="close">Cancel</button><button class="b p" data-act="publishGo">Publish</button></div></div>`)}
async function publishGo(){const b=$('[data-act=publishGo]');b.disabled=true;b.textContent='Publishing…';
 const r=await post('/api/publish',{message:$('#cmsg').value});
 openModal(`<div class="box sm"><div class="bh"><b>${r.ok?'Published ✓':'Something went wrong'}</b><button data-act="close">✕</button></div><div class="pad"><p class="${r.ok?'note ok':'note bad'}">${r.ok?'Pushed. Watch the Actions tab on GitHub for the green tick.':'Nothing was published. Read the log below.'}</p><pre>${esc(r.log)}</pre></div><div class="bf"><button class="b" data-act="close">Close</button></div></div>`)}
async function buildRun(){openModal(`<div class="box sm"><div class="bh"><b>Checking the build…</b></div><div class="pad"><p class="hint">This runs <code>npm run build</code> and takes about a minute. It catches mistakes before they reach the live site.</p></div></div>`);
 const r=await post('/api/build',{});
 openModal(`<div class="box sm"><div class="bh"><b>${r.ok?'Build passed ✓':'Build failed'}</b><button data-act="close">✕</button></div><div class="pad"><pre>${esc(r.log)}</pre></div><div class="bf"><button class="b" data-act="close">Close</button></div></div>`)}

/* ----- events ----- */
document.addEventListener('click',async e=>{const b=e.target.closest('[data-act]');if(!b)return;const a=b.dataset.act,d=b.dataset;
 try{switch(a){
  case'tab':go(d.tab);break;
  case'mode':S.m.mode=d.v;if(d.v==='folder')await loadInfo();render();break;
  case'pickFolder':pick('folder',async p=>{S.m.folder=p;S.d.cover='';await loadInfo();render()});break;
  case'addFiles':pick('files',ps=>{ps.forEach(p=>{if(!S.m.files.includes(p))S.m.files.push(p)});render()});break;
  case'pickPhoto':pick('file',p=>{S.d.photo=p;render()});break;
  case'rmPhoto':S.d.photo='';render();break;
  case'thGrab':{const th=S.th||(S.th={});th.busy=true;th.err='';thRefresh();
   try{th.info=await api('/api/thumb?url='+encodeURIComponent(S.d.videoUrl.trim()));th.mode=th.info.stable?'link':'save'}catch(er){th.err=er.message}
   th.busy=false;thRefresh();break}
  case'thMode':S.th.mode=d.v;thRefresh();break;
  case'thBack':S.th={};thRefresh();break;
  case'thDir':pick('folder',p=>{S.th.dir=p;localStorage.setItem('studio.thumbDir',p);thRefresh()});break;
  case'thUse':S.thumb=S.th.info.url;S.th={};render();break;
  case'thSave':{const th=S.th;th.busy=true;th.err='';thRefresh();
   try{const r=await post('/api/thumb-save',{url:th.info.url,folder:th.dir||localStorage.getItem('studio.thumbDir')||DEF_DIR,name:(S.slug||slugify(S.d.title||'')||'video')+'-thumb',format:th.fmt||'avif',width:+(th.w||1600)});
    S.thumb=r.path;S.th={};toast('Saved '+Math.round(r.size/1024)+' KB (the original was '+Math.round(r.original/1024)+' KB)');render()}
   catch(er){th.err=er.message;th.busy=false;thRefresh()}break}
  case'thRemove':S.thumb='';thRefresh();break;
  case'setCover':{S.thumb='';const first=S.m.info&&S.m.info.images[0];S.d.cover=(first&&d.p.split('/').pop()===first)?'':d.p;render();break}
  case'resetCover':S.d.cover='';S.thumb='';render();break;
  case'mkCover':{S.thumb='';const i=+d.i;S.m.files.unshift(S.m.files.splice(i,1)[0]);render();break}
  case'rm':S.m.files.splice(+d.i,1);render();break;
  case'mv':{const i=+d.i,j=i+ +d.d;if(j>=0&&j<S.m.files.length){[S.m.files[i],S.m.files[j]]=[S.m.files[j],S.m.files[i]];render()}break}
  case'rmTag':S.d.skills.splice(+d.i,1);drawTags();break;
  case'save':await save();break;
  case'newForm':STATES[S.kind]=mk(S.kind);S=STATES[S.kind];render();break;
  case'edit':await edit(d.k,d.s);break;
  case'del':if(confirm(`Delete "${d.s}"?\nIt moves to the .studio-trash folder, so you can still get it back.`)){await post('/api/delete',{kind:d.k,slug:d.s});toast('Moved to .studio-trash');renderList()}break;
  case'pubOpen':await publishOpen();break;
  case'publishGo':await publishGo();break;
  case'buildOpen':await buildRun();break;
  case'close':closeModal();break;
  case'crumb':case'open':await browse(d.p);break;
  case'up':await browse(P.path.split('/').slice(0,-1).join('/')||'/');break;
  case'toggle':{if(P.mode==='file'){if(VIDX.test(d.p))return toast('Pick an image here',true);const cb=P.cb;closeModal();cb(d.p);break}
   const i=P.sel.indexOf(d.p);i<0?P.sel.push(d.p):P.sel.splice(i,1);drawPicker();break}
  case'useFolder':{if(P.path==='/')return toast('Choose a folder inside public, not public itself',true);const cb=P.cb,p=P.path;closeModal();cb(p);break}
  case'confirmFiles':{const cb=P.cb,s=P.sel.slice();closeModal();cb(s);break}
  case'mkdir':{const n=prompt('New folder name (letters, numbers, hyphens):');if(!n)break;const r=await post('/api/mkdir',{path:P.path,name:n});await browse(r.path);break}
  case'upload':$('#fin').click();break;
 }}catch(err){toast(err.message,true)}});
document.addEventListener('input',e=>{const t=e.target;if(!S)return;
 if(t.id==='slug'){S.slug=t.value.toLowerCase().replace(/[^a-z0-9-]+/g,'-');S.slugTouched=true;$('#slugv').textContent=S.slug||'…';return}
 const f=t.dataset&&t.dataset.f;if(!f)return;S.d[f]=t.type==='checkbox'?t.checked:t.value;
 if(!S.slugTouched&&!S.editing&&(f==='title'||f==='name')){S.slug=slugify(t.value);const el=$('#slug'),v=$('#slugv');if(el)el.value=S.slug;if(v)v.textContent=S.slug||'…'}
 if(f==='videoUrl'){videoUI();S.th={};thRefresh()}});
document.addEventListener('change',e=>{const t=e.target;if(t.id==='fin')upload(Array.from(t.files));
 if(t.matches&&t.matches('[data-typesel]')){if(t.value==='__new__'){S.newType=true;S.d.type='';render();const n=$('#newtype');if(n)n.focus()}else{S.newType=false;S.d.type=t.value}}});
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&$('#modal').innerHTML)closeModal();
 if(e.target.id==='tagin'&&(e.key==='Enter'||e.key===',')){e.preventDefault();addTags(e.target)}});
document.addEventListener('focusout',e=>{if(e.target.id==='tagin')addTags(e.target)});
document.addEventListener('dragover',e=>{if(P)e.preventDefault()});
document.addEventListener('drop',e=>{if(P){e.preventDefault();upload(Array.from(e.dataTransfer.files))}});
document.addEventListener('change',e=>{const t=e.target;if(!S||!S.th||!t.matches)return;if(t.matches('[data-thfmt]'))S.th.fmt=t.value;if(t.matches('[data-thw]'))S.th.w=t.value});
loadTypes().then(()=>{if(tab!=='list')render()});go('work');
</script></body></html>'''


def main():
    if not CONTENT.is_dir():
        sys.exit('Run this from the portfolio project folder (it needs src/content).')
    ensure_ignored()
    srv = None
    for port in range(4747, 4760):
        try:
            srv = ThreadingHTTPServer(('127.0.0.1', port), H)
            break
        except OSError:
            continue
    if not srv:
        sys.exit('Could not find a free port.')
    url = f'http://localhost:{port}/'
    print(f'\n  Content Studio is running at {url}\n  Leave this window open while you work. Press Ctrl+C to stop.\n')
    threading.Timer(0.6, lambda: webbrowser.open(url)).start()
    try:
        srv.serve_forever()
    except KeyboardInterrupt:
        print('\n  Stopped.')


if __name__ == '__main__':
    main()
