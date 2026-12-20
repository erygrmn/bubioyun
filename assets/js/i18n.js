/* ============================================================
   Oyun Dünyası – çalışma anı çeviri katmanı (/en/ sayfaları)
   Sayfaların durağan metni derleme sırasında çevrilir (build_en.py).
   Bu dosya, JS'in sonradan ürettiği metinleri aynı sözlükle çevirir:
   - tam eşleşme:  "Kaydet" -> "Save"
   - kalıp:        "Seviye {0} için {1} XP kaldı" -> "{1} XP left for level {0}"
   - genel kurallar: ay/gün adları, "5 dk önce" gibi göreli zamanlar
   Çevrilen öğeye özgün metin data-orig olarak yazılır (mantık T0() ile okur).
   ============================================================ */
(function () {
  const D = window.I18N || {};
  const LOC = 'en-GB';

  /* ---- Tarih/sayı biçimleri: kodda sabit 'tr-TR' yazan çağrılar İngilizceye yönlenir ---- */
  const mapL = l => (!l || /^tr/i.test(l)) ? LOC : l;
  [[Date.prototype, ['toLocaleDateString', 'toLocaleTimeString', 'toLocaleString']], [Number.prototype, ['toLocaleString']]].forEach(([p, fns]) => fns.forEach(fn => {
    const o = p[fn]; p[fn] = function (l, opt) { return o.call(this, mapL(l), opt); };
  }));

  /* ---- Kalıplar ---- */
  const esc = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  // Kalıp anahtarları: yer tutucu dışında en az bir harf içermeli ("{0} · {1}" gibi her şeye uyan kalıplar alınmaz)
  const PATS = Object.keys(D).filter(k => /\{\d\}/.test(k) && /[A-Za-zÇĞİÖŞÜçğıöşü]/.test(k.replace(/\{\d\}/g, ''))).map(k => {
    const order = []; const re = new RegExp('^' + esc(k).replace(/\\\{(\d)\\\}/g, (_, i) => { order.push(+i); return '(.+?)'; }) + '$');
    const lit = k.replace(/\{\d\}/g, '\u0000').split('\u0000').sort((a, b) => b.length - a.length)[0].trim();
    return {re, order, out: D[k], lit, len: k.length};
  }).sort((a, b) => b.len - a.len);

  /* ---- Genel kurallar ---- */
  const MON = {Ocak:'January', Şubat:'February', Mart:'March', Nisan:'April', Mayıs:'May', Haziran:'June', Temmuz:'July', Ağustos:'August', Eylül:'September', Ekim:'October', Kasım:'November', Aralık:'December'};
  const DAY = {Pazartesi:'Monday', Salı:'Tuesday', Çarşamba:'Wednesday', Perşembe:'Thursday', Cuma:'Friday', Cumartesi:'Saturday', Pazar:'Sunday'};
  const UNIT = {sn:'s', saniye:'second', dk:'min', dakika:'minute', saat:'hour', gün:'day', hafta:'week', ay:'month', yıl:'year'};
  const plural = (n, u) => u.length <= 3 ? u : (+n === 1 ? u : u + 's');
  const RULES = [
    [/^(\d+) (sn|saniye|dk|dakika|saat|gün|hafta|ay|yıl) önce$/, (m, n, u) => `${n} ${plural(n, UNIT[u])} ago`],
    [/^(\d+) (sn|saniye|dk|dakika|saat|gün|hafta|ay|yıl) sonra$/, (m, n, u) => `in ${n} ${plural(n, UNIT[u])}`],
    [/^(\d+) (sn|saniye|dk|dakika|saat|gün|hafta|ay|yıl)$/, (m, n, u) => `${n} ${plural(n, UNIT[u])}`],
    [/^az önce$/, () => 'just now'], [/^bugün$/i, () => 'today'], [/^dün$/i, () => 'yesterday'], [/^yarın$/i, () => 'tomorrow']
  ];
  const WORDS = new RegExp('\\b(' + Object.keys(MON).concat(Object.keys(DAY)).join('|') + ')\\b', 'g');
  function rules(t) {
    if (NUMU.test(t)) return num(t).replace(/(\d)B\b/g, '$1K');
    for (const [re, fn] of RULES) { const m = t.match(re); if (m) return fn(...m); }
    if (/(Ocak|Şubat|Mart|Nisan|Mayıs|Haziran|Temmuz|Ağustos|Eylül|Ekim|Kasım|Aralık|Pazartesi|Salı|Çarşamba|Perşembe|Cuma|Cumartesi|Pazar)/.test(t)) {
      // Yalnız tarih içeren metinler (ör. "2 Aralık 2026 12:02", "Cuma")
      const r = t.replace(/(Ocak|Şubat|Mart|Nisan|Mayıs|Haziran|Temmuz|Ağustos|Eylül|Ekim|Kasım|Aralık|Pazartesi|Salı|Çarşamba|Perşembe|Cumartesi|Cuma|Pazar)/g, w => MON[w] || DAY[w]);
      // yalnız tarih: ay/gün adları çıkınca hiç harf kalmamalı
      if (!/[A-Za-zÇĞİÖŞÜçğıöşü]/.test(t.replace(/Ocak|Şubat|Mart|Nisan|Mayıs|Haziran|Temmuz|Ağustos|Eylül|Ekim|Kasım|Aralık|Pazartesi|Salı|Çarşamba|Perşembe|Cumartesi|Cuma|Pazar/g, ''))) return r;
    }
    return null;
  }

  /* ---- Çeviri ---- */
  // Harf içermeyen sayılar: 5.320 -> 5,320 (binlik ayırıcı), %68 -> 68%
  const num = s => s.replace(/(\d),(\d{1,2})(?!\d)/g, '$1\u0001$2').replace(/(\d)\.(?=\d{3}(?!\d))/g, '$1,').replace(/\u0001/g, '.').replace(/%(\d+(?:\.\d+)?)/g, '$1%');
  const NUMU = /^[\d.,%+\-–:\/× ]*\d[\d.,%+\-–:\/× ]*(M|B|K|XP|TL|MB|GB)?\+?$/;
  const CACHE = new Map();
  const SEPS = [' · ', ' – ', ' — ', ' - ', ' | ', ': ', ', '];
  function core(t, depth = 0) {
    if (CACHE.has(t)) return CACHE.get(t);
    const r = core0(t, depth); CACHE.set(t, r); return r;
  }
  function core0(t, depth) {
    let r = D[t]; if (r != null) return r;
    for (const p of PATS) {
      if (p.lit && t.indexOf(p.lit) < 0) continue;
      const m = t.match(p.re); if (!m) continue;
      return p.out.replace(/\{(\d)\}/g, (_, i) => { const v = m[p.order.indexOf(+i) + 1]; if (v == null) return ''; const tv = v.trim(); return v.replace(tv, core(tv, depth + 1) ?? tv); });
    }
    r = rules(t); if (r != null) return r;
    if (depth > 6) return null;
    // "Başlık:" <-> "Başlık"
    if (/:$/.test(t)) { r = D[t.slice(0, -1).trim()]; if (r != null) return r.replace(/:?$/, ':'); }
    else if (D[t + ':'] != null) return D[t + ':'].replace(/:$/, '');
    // baştaki/sondaki simge ve emojiler: "🪖 Savaş Arenası", "Tümü ›"
    let m = t.match(/^([^\p{L}\p{N}]+)(\S[\s\S]*)$/u);
    if (m) { r = core(m[2], depth + 1); if (r != null) return m[1] + r; }
    m = t.match(/^([\s\S]*?[\p{L}\p{N}][\s\S]*?)(\s*[^\p{L}\p{N}\s.!?:)]+)$/u);
    if (m) { r = core(m[1], depth + 1); if (r != null) return r + m[2]; }
    // "Tümü (12)"
    m = t.match(/^([\s\S]*?\S)\s*\(([\d.,+%]+)\)$/);
    if (m) { r = core(m[1], depth + 1); if (r != null) return r + ' (' + num(m[2]) + ')'; }
    // ayraçlar: "Ödül · 18 dk önce", "Savaş Arenası - Oda 382"
    for (const sep of SEPS) {
      if (t.indexOf(sep) < 0) continue;
      const parts = sep === ': ' ? [t.slice(0, t.indexOf(sep)), t.slice(t.indexOf(sep) + 2)] : t.split(sep);
      let changed = false;
      const out = parts.map(p => { const q = p.trim(); if (!q) return p; const x = /[\p{L}]/u.test(q) ? core(q, depth + 1) : num(q); if (x != null && x !== q) { changed = true; return p.replace(q, x); } return p; });
      if (changed) return out.join(sep);
    }
    return null;
  }
  function tr(s) {
    if (!s) return s;
    if (!/[A-Za-zÇĞİÖŞÜçğıöşü]/.test(s)) return /\d[.,]\d|%\d/.test(s) ? num(s) : s;
    const m = s.match(/^(\s*)([\s\S]*?)(\s*)$/), t = m[2].replace(/\s+/g, ' ');
    const r = core(t);
    return r == null ? s : m[1] + r + m[3];
  }
  window.tr = tr;

  const SKIP = new Set(['SCRIPT', 'STYLE', 'TEXTAREA', 'CODE', 'NOSCRIPT']);
  const ATTRS = ['placeholder', 'title', 'aria-label', 'alt'];
  const done = new WeakMap();
  function textNode(n) {
    const p = n.parentNode; if (!p || SKIP.has(p.nodeName) || (p.closest && p.closest('[translate="no"],.notranslate'))) return;
    const v = n.nodeValue; if (done.get(n) === v) return;
    const out = tr(v);
    if (out !== v) {
      if (p.nodeType === 1) {
        if (!p.hasAttribute('data-orig')) p.setAttribute('data-orig', p.textContent);
        if (p.nodeName === 'OPTION' && !p.hasAttribute('value')) p.setAttribute('value', p.textContent);
      }
      n.nodeValue = out;
    }
    done.set(n, n.nodeValue);
  }
  function attrs(el) {
    if (el.closest && el.closest('[translate="no"],.notranslate')) return;
    for (const a of ATTRS) { const v = el.getAttribute(a); if (v) { const o = tr(v); if (o !== v) el.setAttribute(a, o); } }
    if (el.nodeName === 'INPUT' && /^(button|submit)$/.test(el.type) && el.value) { const o = tr(el.value); if (o !== el.value) el.value = o; }
  }
  function walk(root) {
    if (root.nodeType === 3) return textNode(root);
    if (root.nodeType !== 1) return;
    attrs(root);   // placeholder/title of a TEXTAREA are translated too, its content is not
    if (SKIP.has(root.nodeName)) return;
    const w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT | NodeFilter.SHOW_ELEMENT);
    let n; while ((n = w.nextNode())) { if (n.nodeType === 3) textNode(n); else attrs(n); }
  }
  window.trWalk = walk;

  const mo = new MutationObserver(list => {
    for (const m of list) {
      if (m.type === 'childList') m.addedNodes.forEach(walk);
      else if (m.type === 'characterData') textNode(m.target);
      else if (m.type === 'attributes' && ATTRS.includes(m.attributeName)) attrs(m.target);
    }
  });
  mo.observe(document.documentElement, {childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: ATTRS});

  /* ---- Tarayıcı diyalogları ---- */
  ['alert', 'confirm', 'prompt'].forEach(f => { const o = window[f]; window[f] = function (msg, ...r) { return o.call(window, tr(String(msg ?? '')), ...r); }; });

  document.addEventListener('DOMContentLoaded', () => walk(document.documentElement));
})();
