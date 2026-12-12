"""Sitedeki çevrilecek Türkçe metinleri çıkarır.
- HTML: metin düğümleri + placeholder/title/aria-label/alt/content(meta description) öznitelikleri
- JS (satır içi ve .js dosyaları): string ve template literal'ler; template'ler HTML etiketlerinden
  bölünür, ${...} ifadeleri {0},{1}… yer tutucusu olur.
Çıktı: strings.json  {metin: [kaynak dosyalar]}"""
import os, re, json, sys
from html.parser import HTMLParser

SITE = sys.argv[1]
OUT = sys.argv[2]
TR = re.compile(r'[ÇĞİÖŞÜçğıöşü]')
WORD = re.compile(r'[A-Za-zÇĞİÖŞÜçğıöşü]{2,}')
found = {}

def norm(s):
    return re.sub(r'\s+', ' ', s).strip()

def looks_text(s):
    s = norm(s)
    if not s or not WORD.search(s): return False
    if re.fullmatch(r'[\w./#?=&%-]+\.(html|js|css|png|jpg|svg|json)([?#].*)?', s): return False
    if re.fullmatch(r'[a-z0-9_-]+', s) and not TR.search(s): return False      # anahtar/id/sınıf
    if re.search(r'^(https?:|mailto:|#|\.|\[)', s): return False
    if re.search(r'[{};]\s*$', s) and ':' in s and not TR.search(s): return False  # css
    if re.fullmatch(r'(linear|radial)-gradient\(.*', s): return False
    if re.fullmatch(r'[A-Z]{2,5}-?\d*', s): return False
    if re.fullmatch(r'[\d\s.,:%+\-–/×x]+[A-Za-z]{0,3}', s): return False      # sayı/birim
    return True

def add(s, src):
    s = norm(s)
    if looks_text(s):
        found.setdefault(s, set()).add(src)

# ---------------- JS tokenizer ----------------
def scan_js(code, src):
    i, n = 0, len(code)
    prev = ''   # son anlamlı karakter (regex tespiti için)
    def read_template(i):
        """i: ` sonrası. return (parts, exprs, end_index)"""
        parts, cur, exprs = [], '', []
        while i < n:
            c = code[i]
            if c == '\\': cur += code[i:i+2]; i += 2; continue
            if c == '`': parts.append(cur); return parts, exprs, i + 1
            if c == '$' and i + 1 < n and code[i+1] == '{':
                parts.append(cur); cur = ''
                j = read_expr(i + 2)
                exprs.append(code[i+2:j-1]); i = j; continue
            cur += c; i += 1
        parts.append(cur); return parts, exprs, i
    def read_expr(i):
        depth = 1
        while i < n:
            c = code[i]
            if c in '\'"':
                sv, i = read_str(i + 1, c); add_js_plain(sv, src); continue
            if c == '`':
                p, e, i = read_template(i + 1); handle_template(p); continue
            if c == '{': depth += 1
            elif c == '}':
                depth -= 1
                if depth == 0: return i + 1
            i += 1
        return i
    def read_str(i, q):
        s = ''
        while i < n:
            c = code[i]
            if c == '\\':
                nx = code[i+1] if i + 1 < n else ''
                s += {'n': ' ', 't': ' '}.get(nx, nx); i += 2; continue
            if c == q: return s, i + 1
            if c == '\n': return s, i + 1
            s += c; i += 1
        return s, i
    def handle_template(parts):
        joined = ''.join(p + (f'\x00{k}\x00' if k < len(parts) - 1 else '') for k, p in enumerate(parts))
        for av in re.findall(r'\b(?:placeholder|title|aria-label|alt)="([^"\x00]*)"', joined):
            add(av, src)
        # etiketlerden böl (etiket içindeki yer tutucular gider)
        for seg in re.split(r'<[^<>]*>', joined):
            if '<' in seg or '>' in seg: seg = re.sub(r'[<>]', ' ', seg)
            idx = [int(m) for m in re.findall(r'\x00(\d+)\x00', seg)]
            mp = {}
            def rp(m):
                k = int(m.group(1)); mp.setdefault(k, len(mp)); return '{%d}' % mp[k]
            seg2 = re.sub(r'\x00(\d+)\x00', rp, seg)
            plain = re.sub(r'\{\d+\}', '', seg2)
            if looks_text(plain) and (TR.search(plain) or re.search(r'[A-Za-z]{3,} [A-Za-z]{2,}', plain)):
                add(seg2, src)
                # yer tutucu HTML üretirse metin düğümü parçalanır: parçaları da ekle
                for piece in re.split(r'\{\d+\}', seg2):
                    if looks_text(piece) and TR.search(piece): add(piece, src)
    while i < n:
        c = code[i]
        if c == '/' and i + 1 < n and code[i+1] == '/':
            j = code.find('\n', i); i = n if j < 0 else j; continue
        if c == '/' and i + 1 < n and code[i+1] == '*':
            j = code.find('*/', i + 2); i = n if j < 0 else j + 2; continue
        if c == '/' and (prev in '(,=:[!&|?{};+' or prev == ''):
            j = i + 1; cls = False
            while j < n:
                d = code[j]
                if d == '\\': j += 2; continue
                if d == '[': cls = True
                elif d == ']': cls = False
                elif d == '/' and not cls: break
                elif d == '\n': break
                j += 1
            i = j + 1; prev = ')'; continue
        if c in '\'"':
            s, i = read_str(i + 1, c)
            if '<' in s and '>' in s:
                for av in re.findall(r'\b(?:placeholder|title|aria-label|alt)="([^"]*)"', s): add(av, src)
                for seg in re.split(r'<[^<>]*>', s): add_js_plain(seg, src)
            else: add_js_plain(s, src)
            prev = ')'; continue
        if c == '`':
            parts, exprs, i = read_template(i + 1); handle_template(parts); prev = ')'; continue
        if not c.isspace(): prev = c
        i += 1

def add_js_plain(s, src):
    t = norm(s)
    if looks_text(t) and (TR.search(t) or ' ' in t and re.search(r'[A-Za-z]{3,}', t) and not re.search(r'[=;{}]|\$\(|=>', t)):
        add(t, src)

# ---------------- HTML ----------------
class P(HTMLParser):
    def __init__(self, src):
        super().__init__(convert_charrefs=True); self.src = src; self.stack = []; self.script = ''
    def handle_starttag(self, tag, attrs):
        a = dict(attrs)
        for k in ('placeholder', 'title', 'aria-label', 'alt', 'data-tip'):
            if a.get(k): add(a[k], self.src)
        if tag == 'meta' and a.get('name') in ('description',) and a.get('content'): add(a['content'], self.src)
        if tag == 'input' and a.get('type') in ('button', 'submit') and a.get('value'): add(a['value'], self.src)
        if tag in ('script', 'style'): self.stack.append(tag)
    def handle_endtag(self, tag):
        if self.stack and self.stack[-1] == tag:
            self.stack.pop()
            if tag == 'script' and self.script.strip(): scan_js(self.script, self.src)
            self.script = ''
    def handle_data(self, d):
        if self.stack:
            if self.stack[-1] == 'script': self.script += d
            return
        add(d, self.src)

for root, _, files in os.walk(SITE):
    if '.git' in root or os.sep + 'en' in root.replace(SITE, ''): continue
    for f in files:
        p = os.path.join(root, f); rel = os.path.relpath(p, SITE).replace('\\', '/')
        if f.endswith('.html'):
            P(rel).feed(open(p, encoding='utf-8').read())
        elif f.endswith('.js') and 'i18n' not in rel:
            scan_js(open(p, encoding='utf-8').read(), rel)

json.dump({k: sorted(v) for k, v in sorted(found.items())}, open(OUT, 'w', encoding='utf-8'), ensure_ascii=False, indent=0)
tot = sum(len(k) for k in found)
print(len(found), 'metin,', tot, 'karakter')
