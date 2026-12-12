"""Türkçe sayfalardan /en/ sürümünü üretir.
Kullanım: python build_en.py <site_klasoru> <i18n_klasoru>
- assets/js/i18n-en.js : sözlük (window.I18N)
- en/*.html : lang="en", varlık yolları ../assets, durağan metin + öznitelikler çevrilmiş,
  çevrilen tek-metinli öğelere data-orig (özgün metin), değersiz <option>'lara value=özgün metin.
  Sayfa betiklerinin sonradan ürettiği metinleri i18n.js aynı sözlükle çevirir.
Çıktı: çevrilemeyen metinler missing.txt"""
import os, re, sys, json, html, glob

SITE, I18N = sys.argv[1], sys.argv[2]
keys = json.load(open(os.path.join(I18N, 'keys.json'), encoding='utf-8'))
D = {}
for f in sorted(glob.glob(os.path.join(I18N, 'en*.txt'))):
    for line in open(f, encoding='utf-8'):
        line = line.rstrip('\n')
        if not line.strip(): continue
        i, t = line.split('\t', 1)
        if t != '=': D[keys[int(i)]] = t
# ek sözlük (sonradan eklenenler)
extra = os.path.join(I18N, 'extra.txt')
if os.path.exists(extra):
    for line in open(extra, encoding='utf-8'):
        if '\t' in line:
            a, b = line.rstrip('\n').split('\t', 1); D[a] = b

for k, v in list(D.items()):
    mk, mv = re.match(r'^\*\*(.+?)\*\*\s*(.+)$', k), re.match(r'^\*\*(.+?)\*\*\s*(.+)$', v)
    if mk and mv: D.setdefault(mk[1], mv[1]); D.setdefault(mk[2], mv[2])
LET = re.compile(r'[A-Za-zÇĞİÖŞÜçğıöşü]')
TRCH = re.compile(r'[ÇĞİÖŞÜçğıöşü]')
PATS = []
for k, v in D.items():
    if re.search(r'\{\d\}', k) and LET.search(re.sub(r'\{\d\}', '', k)):
        order = []
        def g(m): order.append(int(m.group(1))); return '(.+?)'
        rx = re.compile('^' + re.sub(r'\\\{(\d)\\\}', g, re.escape(k)) + '$')
        PATS.append((len(k), rx, order, v))
PATS.sort(key=lambda p: -p[0])

MON = dict(Ocak='January', Şubat='February', Mart='March', Nisan='April', Mayıs='May', Haziran='June', Temmuz='July', Ağustos='August', Eylül='September', Ekim='October', Kasım='November', Aralık='December')
DAY = dict(Pazartesi='Monday', Salı='Tuesday', Çarşamba='Wednesday', Perşembe='Thursday', Cumartesi='Saturday', Cuma='Friday', Pazar='Sunday')
UNIT = dict(sn='s', saniye='second', dk='min', dakika='minute', saat='hour', gün='day', hafta='week', ay='month', yıl='year')
def pl(n, u): return u if len(u) <= 3 or n == '1' else u + 's'
def rules(t):
    if NUMU.match(t): return re.sub(r'(\d)B\b', r'\1K', num(t))
    m = re.match(r'^(\d+) (sn|saniye|dk|dakika|saat|gün|hafta|ay|yıl) önce$', t)
    if m: return f'{m[1]} {pl(m[1], UNIT[m[2]])} ago'
    m = re.match(r'^(\d+) (sn|saniye|dk|dakika|saat|gün|hafta|ay|yıl) sonra$', t)
    if m: return f'in {m[1]} {pl(m[1], UNIT[m[2]])}'
    m = re.match(r'^(\d+) (sn|saniye|dk|dakika|saat|gün|hafta|ay|yıl)$', t)
    if m: return f'{m[1]} {pl(m[1], UNIT[m[2]])}'
    if t == 'az önce': return 'just now'
    if re.search('|'.join(list(MON) + list(DAY)), t):
        r = re.sub('|'.join(sorted(list(MON) + list(DAY), key=len, reverse=True)), lambda m: MON.get(m[0]) or DAY[m[0]], t)
        if not LET.search(re.sub('|'.join(sorted(list(MON) + list(DAY), key=len, reverse=True)), '', t)): return r
    return None

def num(s):
    s = re.sub(r'(\d),(\d{1,2})(?!\d)', '\\1\x01\\2', s)
    s = re.sub(r'(\d)\.(?=\d{3}(?!\d))', '\\1,', s)
    s = s.replace('\x01', '.')
    return re.sub(r'%(\d+(?:\.\d+)?)', r'\1%', s)
NUMU = re.compile(r'^[\d.,%+\-–:/× ]*\d[\d.,%+\-–:/× ]*(M|B|K|XP|TL|MB|GB)?\+?$')

SEPS = [' · ', ' – ', ' — ', ' - ', ' | ', ': ', ', ']
CACHE = {}
NL = r'[^\w]'  # harf/rakam dışı (Python \w Unicode harfleri kapsar)
def core(t, depth=0):
    if t in CACHE: return CACHE[t]
    r = core0(t, depth); CACHE[t] = r; return r
def core0(t, depth):
    if t in D: return D[t]
    for _, rx, order, out in PATS:
        m = rx.match(t)
        if m:
            def rep(mm):
                v = m.group(order.index(int(mm.group(1))) + 1); tv = v.strip()
                return v.replace(tv, core(tv, depth + 1) or tv)
            return re.sub(r'\{(\d)\}', rep, out)
    r = rules(t)
    if r is not None: return r
    if depth > 6: return None
    if t.endswith(':'):
        r = D.get(t[:-1].strip())
        if r is not None: return re.sub(r':?$', ':', r, count=1)
    elif t + ':' in D: return re.sub(r':$', '', D[t + ':'])
    m = re.match(r'^([^\w]+)(\S.*)$', t, re.S)
    if m and not re.fullmatch(r'[_]+', m[1]):
        r = core(m[2], depth + 1)
        if r is not None: return m[1] + r
    m = re.match(r'^(.*?\w.*?)(\s*[^\w\s.!?:)]+)$', t, re.S)
    if m:
        r = core(m[1], depth + 1)
        if r is not None: return r + m[2]
    m = re.match(r'^(.*?\S)\s*\(([\d.,+%]+)\)$', t, re.S)
    if m:
        r = core(m[1], depth + 1)
        if r is not None: return r + ' (' + num(m[2]) + ')'
    for sep in SEPS:
        if sep not in t: continue
        parts = t.split(sep, 1) if sep == ': ' else t.split(sep)
        changed = False; out = []
        for p in parts:
            q = p.strip()
            if not q: out.append(p); continue
            x = core(q, depth + 1) if LET.search(q) else num(q)
            if x is not None and x != q: changed = True; out.append(p.replace(q, x))
            else: out.append(p)
        if changed: return sep.join(out)
    return None

missing = {}
def tr(s, where):
    if not s: return s
    if not LET.search(s): return num(s) if re.search(r'\d[.,]\d|%\d', s) else s
    m = re.match(r'^(\s*)(.*?)(\s*)$', s, re.S)
    t = re.sub(r'\s+', ' ', m[2])
    r = core(t)
    if r is None:
        if TRCH.search(t) or t in ():
            missing.setdefault(t, set()).add(where)
        return s
    return m[1] + r + m[3]

TOK = re.compile(r'(<!--.*?-->|<script\b.*?</script\s*>|<style\b.*?</style\s*>|<textarea\b.*?</textarea\s*>|<[^>]+>|[^<]+)', re.S | re.I)
ATTR = re.compile(r'\b(placeholder|title|aria-label|alt|data-tip)="([^"]*)"')
VOID = {'br', 'img', 'input', 'meta', 'link', 'hr', 'source', 'wbr', 'area', 'col', 'embed'}
def esc_text(s): return s.replace('&', '&amp;').replace('<', '&lt;').replace('>', '&gt;')
def esc_attr(s): return esc_text(s).replace('"', '&quot;')

def tagname(t):
    m = re.match(r'<\s*(/?)\s*([a-zA-Z0-9-]+)', t); return (m[1], m[2].lower()) if m else ('', '')

PHR = []
for l in open(os.path.join(I18N, 'phrases.tsv'), encoding='utf-8'):
    a, b = l.rstrip('\n').split('\t', 1)
    PHR.append((re.compile(r'\s+'.join(re.escape(w) for w in a.split())), b))
phr_hits = {}
def build(src, name):
    for rx, en in PHR:
        src, k = rx.subn(lambda m: en, src)
        if k: phr_hits[rx.pattern] = phr_hits.get(rx.pattern, 0) + k
    toks = TOK.findall(src)
    out = []
    for i, tk in enumerate(toks):
        if tk.startswith('<'):
            low = tk[:9].lower()
            if low.startswith(('<script', '<style', '<!--')):
                out.append(tk); continue
            if low.startswith('<textarea'):
                m = re.match(r'(<textarea\b[^>]*>)(.*?)(</textarea\s*>)', tk, re.S | re.I)
                head = ATTR.sub(lambda a: f'{a[1]}="{esc_attr(tr(html.unescape(a[2]), name))}"', m[1])
                out.append(head + m[2] + m[3]); continue
            t = ATTR.sub(lambda a: f'{a[1]}="{esc_attr(tr(html.unescape(a[2]), name))}"', tk)
            if re.match(r'<meta\b', t, re.I) and re.search(r'name="(description|og:description)"', t):
                t = re.sub(r'content="([^"]*)"', lambda a: f'content="{esc_attr(tr(html.unescape(a[1]), name))}"', t)
            if re.match(r'<input\b', t, re.I) and re.search(r'type="(button|submit)"', t):
                t = re.sub(r'\bvalue="([^"]*)"', lambda a: f'value="{esc_attr(tr(html.unescape(a[1]), name))}"', t)
            out.append(t); continue
        # metin düğümü
        orig = html.unescape(tk)
        new = tr(orig, name)
        if new == orig:
            out.append(tk); continue
        out.append(esc_text(new))
        # tek-metinli öğe: özgün metni data-orig olarak sakla
        prev = out[-2] if len(out) >= 2 else ''
        nxt = toks[i + 1] if i + 1 < len(toks) else ''
        pc, pn = tagname(prev); nc, nn = tagname(nxt)
        if prev.startswith('<') and not pc and pn and pn not in VOID and nc == '/' and nn == pn and 'data-orig=' not in prev and pn not in ('title',):
            extra = f' data-orig="{esc_attr(orig.strip())}"'
            if pn == 'option' and not re.search(r'\bvalue=', prev):
                extra += f' value="{esc_attr(orig.strip())}"'
            out[-2] = re.sub(r'\s*/?>$', lambda m: extra + m.group(0), prev, count=1)
    res = ''.join(out)
    res = re.sub(r'<html lang="tr"', '<html lang="en"', res, count=1)
    res = re.sub(r'((?:src|href)=")assets/', r'\1../assets/', res)
    res = re.sub(r'(<meta charset="UTF-8">)', r'\1\n<script src="../assets/js/i18n-en.js"></script>\n<script src="../assets/js/i18n.js"></script>', res, count=1, flags=re.I)
    assert '../assets/js/i18n.js' in res, name
    return res

os.makedirs(os.path.join(SITE, 'en'), exist_ok=True)
with open(os.path.join(SITE, 'assets/js/i18n-en.js'), 'w', encoding='utf-8', newline='\n') as f:
    f.write('/* Oyun Dünyası – İngilizce sözlük (build_en.py üretir; elle düzenlemeyin) */\nwindow.I18N = ')
    json.dump(D, f, ensure_ascii=False, separators=(',', ':'), sort_keys=True)
    f.write(';\n')
n = 0
for p in sorted(glob.glob(os.path.join(SITE, '*.html'))):
    name = os.path.basename(p)
    out = build(open(p, encoding='utf-8').read(), name)
    open(os.path.join(SITE, 'en', name), 'w', encoding='utf-8', newline='').write(out); n += 1
with open(os.path.join(I18N, 'missing.txt'), 'w', encoding='utf-8') as f:
    for k, v in sorted(missing.items()): f.write(f'{k}\t{",".join(sorted(v))}\n')
print(len(phr_hits), '/', len(PHR), 'cümle eşleşti')
print(n, 'sayfa;', len(D), 'sözlük girdisi;', len(missing), 'çevrilmemiş durağan metin')
