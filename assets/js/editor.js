/* =========================================================
   Oyun Dünyası – Oyun editörü ve topluluk bölümleri (ekran 173–183)
   Izgara motoru (grid2d) ile bölüm tasarlama, taslak ve otomatik kayıt
   sürümleri, test (sandbox) ve yayın başvurusu, topluluk kataloğu,
   değerlendirme, en iyi tasarımlar, oyun fikirleri ve oylama.
   NOT: Statik önyüz. Gerçek sistemde şema/limit/oynanabilirlik denetimi,
   moderasyon ve oy sayımı sunucuda yapılır; burada aynı kurallar
   tarayıcıda (localStorage 'editor') taklit edilir.
   Bağımlılık: app.js, account.js, world.js, quests.js, leaders.js, social.js
   ========================================================= */
const ED_KEY = 'editor';
const edId = p => p + '-' + Date.now().toString(36).slice(-5).toUpperCase() + Math.floor(Math.random() * 1296).toString(36).toUpperCase().padStart(2, '0');
const LW = 12, LH = 8;
// social.js modCheck hata fırlatır; burada mesajı döndüren sarmalayıcı (boş metin serbest)
const modOk = t => { if (!String(t || '').trim()) return ''; try { modCheck(t); return ''; } catch (e) { return e.message; } };

/* ---- Motorlar ve şablonlar ---- */
const ENGINES = {grid2d: ['🧩', 'Izgara Motoru 1.2', true, 'Yukarıdan bakışlı, kare kare ilerlenen bölümler'], platform: ['🏃', 'Platform Motoru', false, 'Yan bakışlı zıplama oyunları (yakında)'], race3d: ['🏎️', '3D Yarış Motoru', false, 'Pist tasarımı (yakında)']};
const TILES = {
  '.': ['', 'Boş', 0], '#': ['🧱', 'Duvar', 0], S: ['🚩', 'Başlangıç', 1], G: ['🏁', 'Hedef', 1],
  '*': ['⭐', 'Yıldız', 20], '^': ['🔥', 'Tuzak', 15], k: ['🔑', 'Anahtar', 4], D: ['🚪', 'Kapı', 4]
};
const MAX_OBJ = 70; // duvar hariç toplam nesne + duvar sınırı (şema limiti)
const CATS = {labirent: ['🌀', 'Labirent'], hazine: ['💰', 'Hazine Avı'], engel: ['🔥', 'Engel Koşusu'], bulmaca: ['🔐', 'Anahtar Bulmacası']};
const AGES = {'3': '3+', '7': '7+', '12': '12+'};
const MAPS = [
  'S...#.......' + '.##.#.####*.' + '.#*.#....#..' + '.#..###^.#.#' + '.#......#..#' + '.####.#.#.##' + '....*.#...*G' + '##.....#....',
  'S.......*...' + '####.#####..' + '*..#.#...#.^' + '.#.#.#.#.#..' + '.#...#.#...#' + '.#####.####.' + '...k...D...G' + '.#####.#.*..',
  'S.*.*.*.*.*.' + '..........#.' + '#^#^#^#^#.#.' + '..........#.' + '.#^#^#^#^##.' + '...........*' + '##########.#' + 'G..........*',
  'S....#..*..G' + '.###.#.###.D' + '.#k#...#...#' + '.#.#####.#.#' + '...^...*.#..' + '###.#####.#.' + '*...#.....#.' + '.##...###...'
];
const cnt = (t, c) => [...t].filter(x => x === c).length;

/* ---- Doğrulama: şema, nesne limitleri ve geçerli hedef (174) ---- */
function validate(L) {
  const E = [], W = [], t = L.t || '';
  if (t.length !== LW * LH || /[^.#SG*^kD]/.test(t)) { E.push('Bölüm şeması bozuk'); return {E, W, ok: false}; }
  Object.entries(TILES).forEach(([c, d]) => { if (d[2] && c !== 'S' && c !== 'G' && cnt(t, c) > d[2]) E.push(`${d[1]} sınırı aşıldı (${cnt(t, c)}/${d[2]})`); });
  if (cnt(t, 'S') !== 1) E.push(cnt(t, 'S') ? 'Yalnız bir başlangıç noktası olabilir' : 'Başlangıç noktası yok');
  if (cnt(t, 'G') !== 1) E.push(cnt(t, 'G') ? 'Yalnız bir hedef olabilir' : 'Hedef noktası yok');
  const obj = t.length - cnt(t, '.'); if (obj > MAX_OBJ) E.push(`Nesne sınırı aşıldı (${obj}/${MAX_OBJ})`);
  if (cnt(t, 'D') > cnt(t, 'k')) E.push('Her kapı için bir anahtar gerekir');
  if (L.time && (L.time < 15 || L.time > 300)) E.push('Süre 15–300 saniye arasında olmalı');
  if (!(L.lives >= 1 && L.lives <= 5)) E.push('Can sayısı 1–5 arasında olmalı');
  if (!E.length) {
    const r = reach(t);
    if (!r.has(t.indexOf('G'))) E.push('Hedefe başlangıçtan ulaşılamıyor');
    const st = [...t].map((c, i) => c === '*' ? i : -1).filter(i => i >= 0), miss = st.filter(i => !r.has(i)).length;
    if (L.allStars && miss) E.push(`${miss} yıldıza ulaşılamıyor (tüm yıldızlar gerekli)`);
    else if (miss) W.push(`${miss} yıldıza ulaşılamıyor`);
    if (!st.length && L.allStars) E.push('Tüm yıldızlar gerekli seçili ama bölümde yıldız yok');
  }
  if (!cnt(t, '*')) W.push('Bölümde hiç yıldız yok');
  if (cnt(t, '^') > 10 && L.lives === 1) W.push('Çok tuzak ve tek can: bölüm çok zor olabilir');
  return {E, W, ok: !E.length};
}
// Tuzaklardan kaçınarak ulaşılabilen kareler; toplanan anahtarlar kadar kapı açılır
function reach(t) {
  let keys = 0, used = 0; const open = new Set(), seen = new Set(), s = t.indexOf('S');
  for (let round = 0; round < 10; round++) {
    const q = [s]; seen.clear(); seen.add(s); const doors = [];
    while (q.length) { const i = q.shift(), x = i % LW, y = Math.floor(i / LW);
      [[1, 0], [-1, 0], [0, 1], [0, -1]].forEach(([dx, dy]) => { const nx = x + dx, ny = y + dy; if (nx < 0 || ny < 0 || nx >= LW || ny >= LH) return; const j = ny * LW + nx, c = t[j];
        if (seen.has(j) || c === '#' || c === '^') return; if (c === 'D' && !open.has(j)) { doors.push(j); return; } seen.add(j); q.push(j); }); }
    keys = [...seen].filter(i => t[i] === 'k').length;
    const can = [...new Set(doors)].filter(d => !open.has(d)).slice(0, keys - used);
    if (!can.length) break; can.forEach(d => open.add(d)); used += can.length;
  }
  return seen;
}

/* ---- Topluluk bölümleri (örnek, onaylı + incelemede/reddedilmiş) ---- */
const AUTHORS = ['PixelPrenses', 'BulmacaUstası', 'TurboAli', 'GeceKurtları', 'NovaTR', 'Legend34', 'KaptanDeniz', 'ZeynepPro', 'AtlasTR', 'Mavi06', 'PixelQueen', 'NightWolf'];
const LVNAMES = ['Kayıp Koridor', 'Yıldız Yağmuru', 'Ateş Çemberi', 'Gizli Kapı', 'Dolambaç', 'Hazine Mağarası', 'Son Adım', 'Anahtar Avcısı', 'Taş Labirent', 'Kıvılcım Yolu', 'Sessiz Oda', 'Çifte Kilit', 'Gece Bahçesi', 'Buz Koridoru', 'Altın Yol', 'Kule Kaçışı', 'Ejder İni', 'Neon Yol', 'Yılan Patika', 'Sihirli Kapı', 'Kum Saati', 'Lav Nehri', 'Kristal Oda', 'Rüzgâr Geçidi'];
const flipX = t => Array.from({length: LH}, (_, y) => [...t.slice(y * LW, y * LW + LW)].reverse().join('')).join('');
const flipY = t => Array.from({length: LH}, (_, y) => t.slice((LH - 1 - y) * LW, (LH - y) * LW)).join('');
const SEED_LV = LVNAMES.map((n, i) => {
  const r = lRng('lv' + i); let t = MAPS[i % MAPS.length]; if (i % 2) t = flipX(t); if (i % 3 === 1) t = flipY(t);
  const cat = Object.keys(CATS)[i % 4], votes = Math.floor(r() * 180) + (i % 7 === 3 ? 0 : 4), avg = 2.6 + r() * 2.3;
  return {id: 'TB-' + (1001 + i), n, a: AUTHORS[i % AUTHORS.length], cat, age: ['3', '7', '7', '12'][i % 4], t, time: [0, 60, 90, 120][i % 4], lives: 1 + (i % 3), allStars: i % 4 === 1,
    desc: `${CATS[cat][1]} türünde, ${['kısa', 'orta uzunlukta', 'zorlu'][i % 3]} bir bölüm. ${['Yıldızları topla ve hedefe ulaş.', 'Tuzaklara dikkat!', 'Anahtarı bul, kapıyı aç.'][i % 3]}`,
    v: 1 + (i % 3), at: NOW - (2 + i * 3) * DAY, plays: Math.floor(votes * (4 + r() * 6)), votes, sum: Math.round(votes * avg), st: i === 22 ? 'kaldirildi' : 'yayinda'};
}).concat([{id: 'TB-1099', n: 'İncelemedeki Bölüm', a: 'Mavi06', cat: 'labirent', age: '7', t: MAPS[0], time: 0, lives: 3, allStars: false, desc: '', v: 1, at: NOW - DAY, plays: 0, votes: 0, sum: 0, st: 'inceleme'}]);
const SEED_COMMENTS = ['Çok eğlenceliydi!', 'Son kısım biraz zor ama güzel.', 'Anahtarı bulmam uzun sürdü 😅', 'Tasarım harika, devamı gelsin.', 'Tuzaklar çok sıkışık olmuş.', 'Üç denemede bitirdim.'];

/* ---- Oyun fikirleri ve oylama (182–183) ---- */
const IDEAS = [
  ['F-201', 'Uzay Kargo Pilotu', 'Asteroitler arasında kargo taşıyıp teslim süresine karşı yarıştığımız bir oyun.', 'Aksiyon', 'NovaTR', 'aday', 142],
  ['F-202', 'Kelime Şehri', 'Doğru kelimeleri bularak binalar diktiğin bir şehir kurma oyunu.', 'Kelime', 'ZeynepPro', 'aday', 118],
  ['F-203', 'Mini Futbol Menajeri', 'Takımını kur, antrenman yap, kısa maçlarda taktik seç.', 'Spor', 'Legend34', 'aday', 96],
  ['F-204', 'Zaman Yolcusu Bulmacaları', 'Geçmişe ve geleceğe gidip aynı odayı farklı zamanlarda çözdüğümüz bulmacalar.', 'Bulmaca', 'BulmacaUstası', 'aday', 133],
  ['F-205', 'Okyanus Keşfi', 'Denizaltıyla derinlere inip canlıları keşfettiğimiz eğitici macera.', 'Eğitim', 'KaptanDeniz', 'aday', 74],
  ['F-206', 'Robot Atölyesi', 'Parça birleştirip robot yapan, sonra pistte yarıştıran oyun.', 'Simülasyon', 'AtlasTR', 'aday', 88],
  ['F-207', 'Ritim Koşucusu', 'Müziğin ritmine göre zıplayıp kaydığımız koşu oyunu.', 'Platform', 'PixelQueen', 'acik', 51],
  ['F-208', 'Çiftlik Ticareti', 'Ürünlerini pazarda satıp çiftliğini büyüttüğün strateji.', 'Strateji', 'Mavi06', 'acik', 33]
].map(([id, n, d, c, a, st, votes], i) => ({id, n, d, c, a, st, votes, at: NOW - (3 + i * 4) * DAY, com: (lHash(id) % 9) + 1}));
const IDEA_CATS = ['Aksiyon', 'Bulmaca', 'Eğitim', 'Kelime', 'Platform', 'Simülasyon', 'Spor', 'Strateji', 'Yarış'];
const VOTE_MAX = 3;
const periodKey = () => dKey(Date.now()).slice(0, 7);
const periodEnd = () => { const d = new Date(); return +new Date(d.getFullYear(), d.getMonth() + 1, 1); };
const LAST_WIN = {n: 'Kule Savunma', at: '2026-11', votes: 167};

/* ---- Kayıt ---- */
function edDefault() {
  const d = (id, name, tpl, t, opts, ago) => ({id, name, tpl, data: Object.assign({t, time: 0, lives: 3, allStars: false}, opts), v: 3, created: NOW - ago * DAY, at: NOW - ago * DAY + 5 * 3600e3,
    hist: [1, 2, 3].map(v => ({v, at: NOW - ago * DAY + v * 3600e3, kind: v === 2 ? 'oto' : 'elle', data: Object.assign({t, time: 0, lives: 3, allStars: false}, opts)})), test: null});
  return {v: 1, rev: 1,
    drafts: FRESH ? [] : [d('TS-1', 'Kristal Mağara', 'hazine', MAPS[3], {time: 90}, 6), d('TS-2', 'İlk Labirentim', 'labirent', MAPS[0], {lives: 2}, 12)],
    subs: FRESH ? [] : [{id: 'TB-2001', draft: 'TS-2', v: 2, title: 'İlk Labirentim', desc: 'İlk tasarımım, kolay bir labirent.', age: '3', cat: 'labirent', at: NOW - 10 * DAY, st: 'yayinda', data: {t: MAPS[0], time: 0, lives: 2, allStars: false}, plays: 214, votes: 31, sum: 118, fin: 148, reports: 1}],
    plays: {}, ratings: {}, comments: {}, reports: [], ideas: [], icom: {}, votes: {}};
}
function edLoad() { const s = store.get(ED_KEY, null); return (!s || s.v !== 1) ? edDefault() : Object.assign(edDefault(), s); }
let ED = edLoad();
function edTx(fn, okMsg) {
  const cur = store.get(ED_KEY, null);
  if (cur && cur.rev !== ED.rev) { ED = edLoad(); toast('⚠️ Editör verilerin başka bir sekmede değişti. Güncel hali yüklendi, tekrar dene.'); edRefresh(); return false; }
  const s = JSON.parse(JSON.stringify(ED));
  try { fn(s); } catch (e) { if (e.message) toast('✖ ' + e.message); edRefresh(); return false; }
  s.rev++; store.set(ED_KEY, s); ED = s; if (okMsg) toast(okMsg); edRefresh(); return true;
}
// İnceleme sonucu: 1 dakika sonra sunucu kararı (oynanabilirlik + içerik denetimi)
const REVIEW_MS = 60e3;
function settleSubs(s) {
  let ch = false;
  s.subs.forEach(x => { if (x.st === 'inceleme' && Date.now() - x.at >= REVIEW_MS) { ch = true;
    const bad = modOk(x.title) || modOk(x.desc), v = validate(x.data);
    if (bad) { x.st = 'reddedildi'; x.why = 'İçerik denetimi: ' + bad; } else if (!v.ok) { x.st = 'reddedildi'; x.why = 'Oynanabilirlik: ' + v.E[0]; }
    else { x.st = 'yayinda'; x.pubAt = Date.now(); x.plays = x.plays || 0; x.votes = x.votes || 0; x.sum = x.sum || 0; x.fin = x.fin || 0; x.reports = 0; } } });
  s.ideas.forEach(x => { if (x.st === 'inceleme' && Date.now() - x.at >= REVIEW_MS) { x.st = 'acik'; ch = true; } });
  return ch;
}
if (settleSubs(ED)) { ED.rev++; store.set(ED_KEY, ED); }

/* ---- Yetki ---- */
const EDIT_LV = 3;
const editWhy = () => LV.level < EDIT_LV ? `Editör seviye ${EDIT_LV}’te açılır (şu an ${LV.level})` : '';
const pubWhy = () => editWhy() || (scAge() < 13 && !PROFILE.parental.enabled ? '13 yaş altı hesaplar ebeveyn kontrolü açıkken yayın başvurusu yapabilir' : '');

/* ---- Taslaklar (175) ---- */
const draftOf = id => ED.drafts.find(d => d.id === id);
function newDraft(tpl, name) {
  let id = null;
  const ok = edTx(s => {
    const w = editWhy(); if (w) throw new Error(w);
    if (!ENGINES.grid2d[2]) throw new Error('Motor desteklenmiyor');
    if (s.drafts.length >= 20) throw new Error('En fazla 20 taslağın olabilir. Önce birini sil');
    const T = {bos: 'S' + '.'.repeat(LW * LH - 2) + 'G', labirent: MAPS[0], hazine: MAPS[3], engel: MAPS[2], bulmaca: MAPS[1]}[tpl];
    if (!T) throw new Error('Şablon bulunamadı');
    id = edId('TS'); const data = {t: T, time: 0, lives: 3, allStars: false};
    s.drafts.unshift({id, name: (name || '').trim() || 'Yeni bölüm', tpl, data, v: 1, created: Date.now(), at: Date.now(), hist: [{v: 1, at: Date.now(), kind: 'elle', data}], test: null});
  }, '🆕 Yeni bölüm projesi açıldı');
  return ok ? id : null;
}
// Otomatik kayıt: içerik her değiştiğinde taslak güncellenir; en çok 2 dakikada bir sürüm geçmişine yazılır
function saveDraft(id, data, kind) {
  return edTx(s => {
    const d = s.drafts.find(x => x.id === id); if (!d) throw new Error('Taslak bulunamadı');
    if (JSON.stringify(d.data) === JSON.stringify(data) && kind !== 'elle') return;
    d.data = JSON.parse(JSON.stringify(data)); d.at = Date.now();
    const last = d.hist[d.hist.length - 1];
    if (kind === 'elle' || !last || Date.now() - last.at > 120e3) { d.v++; d.hist.push({v: d.v, at: Date.now(), kind: kind || 'oto', data: d.data}); d.hist = d.hist.slice(-10); }
    else last.data = d.data;
  }, kind === 'elle' ? '💾 Sürüm kaydedildi' : null);
}
const renameDraft = (id, n) => edTx(s => { const d = s.drafts.find(x => x.id === id); if (!d) throw new Error('Taslak bulunamadı'); n = n.trim(); if (n.length < 3) throw new Error('Ad en az 3 karakter olmalı'); const m = modOk(n); if (m) throw new Error(m); d.name = n.slice(0, 40); }, '✏️ Ad güncellendi');
const dupDraft = id => edTx(s => { const d = s.drafts.find(x => x.id === id); if (!d) throw new Error('Taslak bulunamadı'); if (s.drafts.length >= 20) throw new Error('En fazla 20 taslağın olabilir'); const c = JSON.parse(JSON.stringify(d)); c.id = edId('TS'); c.name = (d.name + ' (kopya)').slice(0, 40); c.v = 1; c.created = c.at = Date.now(); c.hist = [{v: 1, at: Date.now(), kind: 'elle', data: c.data}]; c.test = null; s.drafts.unshift(c); }, '📄 Taslak çoğaltıldı');
const delDraft = id => edTx(s => { if (s.subs.some(x => x.draft === id && ['inceleme', 'yayinda'].includes(x.st))) throw new Error('Yayında veya incelemede olan bölümün taslağı silinemez'); s.drafts = s.drafts.filter(x => x.id !== id); }, '🗑️ Taslak silindi');
const restoreVer = (id, v) => edTx(s => { const d = s.drafts.find(x => x.id === id), h = d && d.hist.find(x => x.v === v); if (!h) throw new Error('Sürüm bulunamadı'); d.data = JSON.parse(JSON.stringify(h.data)); d.v++; d.at = Date.now(); d.hist.push({v: d.v, at: Date.now(), kind: 'geri', data: d.data}); d.hist = d.hist.slice(-10); }, '↩️ Sürüm geri yüklendi (yeni sürüm olarak)');

/* ---- Test (176): sandbox sonucu taslak sürümüne bağlanır ---- */
const testOk = d => !!(d && d.test && d.test.ok && d.test.v === d.v && d.test.hash === lHash(JSON.stringify(d.data)));
const recordTest = (id, res) => edTx(s => { const d = s.drafts.find(x => x.id === id); if (!d) throw new Error('Taslak bulunamadı'); d.test = Object.assign({v: d.v, at: Date.now(), hash: lHash(JSON.stringify(d.data))}, res); }, res.ok ? '✅ Test geçti. Bu sürüm yayına gönderilebilir' : null);

/* ---- Yayın (177) ---- */
function submitLevel(id, f) {
  return edTx(s => {
    const w = pubWhy(); if (w) throw new Error(w);
    const d = s.drafts.find(x => x.id === id); if (!d) throw new Error('Taslak bulunamadı');
    const v = validate(d.data); if (!v.ok) throw new Error('Bölümde hata var: ' + v.E[0]);
    if (!testOk(d)) throw new Error('Bu sürüm henüz test edilip bitirilmedi');
    if (!f.title || f.title.trim().length < 3) throw new Error('Başlık en az 3 karakter olmalı');
    if (!AGES[f.age]) throw new Error('Yaş etiketi seç'); if (!CATS[f.cat]) throw new Error('Tür seç');
    if (!f.ok1 || !f.ok2) throw new Error('Yayın onaylarını işaretle');
    const m = modOk(f.title) || modOk(f.desc || ''); if (m) throw new Error(m);
    if (s.subs.some(x => x.draft === id && x.st === 'inceleme')) throw new Error('Bu bölümün bir sürümü zaten incelemede');
    const prev = s.subs.find(x => x.draft === id && x.st === 'yayinda');
    if (prev && prev.v === d.v) throw new Error('Bu sürüm zaten yayında');
    s.subs.unshift({id: prev ? prev.id : 'TB-' + (2000 + lHash(edId('x')) % 8000), draft: id, v: d.v, title: f.title.trim().slice(0, 40), desc: (f.desc || '').trim().slice(0, 200), age: f.age, cat: f.cat, at: Date.now(), st: 'inceleme', data: JSON.parse(JSON.stringify(d.data)),
      plays: prev ? prev.plays : 0, votes: prev ? prev.votes : 0, sum: prev ? prev.sum : 0, fin: prev ? prev.fin : 0, reports: 0, upd: !!prev});
    if (prev) prev.st = 'eski';
  }, '📤 Bölüm incelemeye gönderildi. İçerik ve oynanabilirlik onayından sonra yayınlanır');
}
const unpublish = sid => edTx(s => { const x = s.subs.find(y => y.id === sid && y.st === 'yayinda'); if (!x) throw new Error('Yayında bölüm bulunamadı'); x.st = 'kaldirildi'; x.offAt = Date.now(); }, '⏸️ Bölüm yayından çekildi');
const republish = sid => edTx(s => { const x = s.subs.find(y => y.id === sid && y.st === 'kaldirildi'); if (!x) throw new Error('Bölüm bulunamadı'); x.st = 'inceleme'; x.at = Date.now(); }, '📤 Bölüm yeniden incelemeye gönderildi');

/* ---- Topluluk kataloğu (178–180) ---- */
function levels() { // yalnız onaylı içerik
  const mine = ED.subs.filter(x => x.st === 'yayinda').map(x => ({id: x.id, n: x.title, a: PROFILE.name, cat: x.cat, age: x.age, t: x.data.t, time: x.data.time, lives: x.data.lives, allStars: x.data.allStars, desc: x.desc, v: x.v, at: x.pubAt || x.at, plays: x.plays, votes: x.votes, sum: x.sum, st: 'yayinda', mine: true}));
  return SEED_LV.concat(mine).map(l => { const r = ED.ratings[l.id], p = ED.plays[l.id];
    return Object.assign({}, l, {votes: l.votes + (r ? 1 : 0), sum: l.sum + (r || 0), plays: l.plays + (p ? p.n : 0)}); });
}
const visibleLv = () => levels().filter(l => l.st === 'yayinda' && !isBl(l.a) && !(ageBand(PROFILE.name) === 'u13' && l.age === '12'));
const lvById = id => levels().find(l => l.id === id);
const avgOf = l => l.votes ? l.sum / l.votes : 0;
const MIN_VOTES = 10, PRIOR = 3.5;
const bayes = l => (l.sum + PRIOR * MIN_VOTES) / (l.votes + MIN_VOTES); // asgari örneklem: az oylu bölümler ortalamaya çekilir
const stars = v => '★'.repeat(Math.round(v)) + '☆'.repeat(5 - Math.round(v));
function recordPlay(id, res) {
  return edTx(s => { const p = s.plays[id] || {n: 0, done: false, best: 0}; p.n++; if (res.ok) { p.done = true; p.best = p.best ? Math.min(p.best, res.ms) : res.ms; } p.last = Date.now(); s.plays[id] = p;
    const mine = s.subs.find(x => x.id === id && x.st === 'yayinda'); if (mine) { mine.plays++; if (res.ok) mine.fin = (mine.fin || 0) + 1; } }, null);
}
const rateLevel = (id, v) => edTx(s => { const l = lvById(id); if (!l || l.st !== 'yayinda') throw new Error('Bölüm yayında değil'); if (l.mine) throw new Error('Kendi bölümünü puanlayamazsın'); if (!s.plays[id]) throw new Error('Puan vermek için önce bölümü oyna'); if (!(v >= 1 && v <= 5)) throw new Error('Geçersiz puan'); s.ratings[id] = v; }, '⭐ Puanın kaydedildi');
function commentLevel(id, txt) {
  return edTx(s => { const l = lvById(id); if (!l || l.st !== 'yayinda') throw new Error('Bölüm yayında değil'); txt = (txt || '').trim(); if (txt.length < 2) throw new Error('Yorum çok kısa'); if (txt.length > 200) throw new Error('Yorum en fazla 200 karakter');
    const m = modOk(txt); if (m) throw new Error(m); const mine = (s.comments[id] || []).filter(c => Date.now() - c.at < 60e3).length; if (mine >= 2) throw new Error('Çok hızlı yorum yapıyorsun, biraz bekle');
    s.comments[id] = (s.comments[id] || []).concat({id: edId('Y'), t: txt, at: Date.now(), v: l.v}); }, '💬 Yorumun eklendi');
}
const LREASONS = ['Uygunsuz başlık veya açıklama', 'Oynanamıyor / hatalı', 'Başkasının tasarımının kopyası', 'Yaş etiketi yanlış', 'Diğer'];
const reportLevel = (id, why, note) => edTx(s => { if (!LREASONS.includes(why)) throw new Error('Bir neden seç'); if (s.reports.some(r => r.lv === id && r.st === 'inceleniyor')) throw new Error('Bu bölüm için açık bir bildirimin var'); s.reports.unshift({id: 'BB-' + String(lHash(id + Date.now()) % 90000 + 10000), lv: id, why, note: (note || '').slice(0, 200), at: Date.now(), st: 'inceleniyor'}); }, '🚩 Bildirimin alındı. Moderasyon ekibi inceleyecek');
const levelComments = l => { const r = lRng(l.id + 'c'), n = l.votes ? 1 + Math.floor(r() * 4) : 0; return Array.from({length: n}, (_, i) => ({a: AUTHORS[(lHash(l.id) + i * 5) % AUTHORS.length], t: SEED_COMMENTS[(lHash(l.id) + i) % SEED_COMMENTS.length], at: l.at + (i + 1) * 9 * 3600e3, v: Math.max(1, l.v - (i % 2))})).filter(c => c.a !== l.a).concat((ED.comments[l.id] || []).map(c => Object.assign({a: PROFILE.name}, c))); };

/* ---- Fikirler ve oylama ---- */
const allIdeas = () => IDEAS.concat(ED.ideas.map(x => Object.assign({a: PROFILE.name, votes: 0, com: 0, mine: true}, x)));
const words = s => new Set(s.toLocaleLowerCase('tr').replace(/[^a-zçğıöşü0-9 ]/g, ' ').split(/\s+/).filter(w => w.length > 2));
const simIdea = n => { const a = words(n); if (!a.size) return null; return allIdeas().find(x => { const b = words(x.n), i = [...a].filter(w => b.has(w)).length; return i / Math.min(a.size, b.size) >= .6; }) || null; };
function submitIdea(f) {
  return edTx(s => {
    const n = (f.n || '').trim(), d = (f.d || '').trim();
    if (n.length < 4) throw new Error('Başlık en az 4 karakter olmalı'); if (d.length < 20) throw new Error('Açıklama en az 20 karakter olmalı'); if (!IDEA_CATS.includes(f.c)) throw new Error('Kategori seç');
    const m = modOk(n) || modOk(d); if (m) throw new Error(m);
    const sim = simIdea(n); if (sim) throw new Error(`Benzer bir fikir zaten var: “${sim.n}”. Onu destekleyebilir veya yorum yazabilirsin`);
    if (s.ideas.filter(x => Date.now() - x.at < DAY).length >= 3) throw new Error('Günde en fazla 3 fikir gönderebilirsin');
    s.ideas.unshift({id: 'F-' + (300 + s.ideas.length + 1), n: n.slice(0, 60), d: d.slice(0, 400), c: f.c, st: 'inceleme', at: Date.now()});
  }, '💡 Fikrin alındı. İçerik denetiminden sonra yayınlanır');
}
const ideaComments = x => { const r = lRng(x.id + 'ic'); return Array.from({length: Math.min(3, x.com || 0)}, (_, i) => ({a: AUTHORS[(lHash(x.id) + i * 3) % AUTHORS.length], t: ['Harika fikir, kesin oynarım!', 'Çok oyunculu modu da olsun.', 'Eğitici bir yanı da olabilir.', 'Grafikleri renkli olursa süper olur.'][(lHash(x.id) + i) % 4], at: x.at + (i + 1) * DAY})).concat((ED.icom[x.id] || []).map(c => Object.assign({a: PROFILE.name}, c))); };
const commentIdea = (id, t) => edTx(s => { const x = allIdeas().find(y => y.id === id); if (!x || x.st === 'inceleme') throw new Error('Fikir yoruma açık değil'); t = (t || '').trim(); if (t.length < 2) throw new Error('Yorum çok kısa'); const m = modOk(t); if (m) throw new Error(m); s.icom[id] = (s.icom[id] || []).concat({t: t.slice(0, 200), at: Date.now()}); }, '💬 Yorumun eklendi');
const myVotes = () => ED.votes[periodKey()] || [];
const voteCount = x => x.votes + (myVotes().includes(x.id) ? 1 : 0);
const castVote = id => edTx(s => {
  const k = periodKey(), V = s.votes[k] || [], x = allIdeas().find(y => y.id === id);
  if (!x || x.st !== 'aday') throw new Error('Bu fikir bu dönemin adayları arasında değil');
  if (Date.now() >= periodEnd()) throw new Error('Oylama dönemi bitti');
  if (x.mine) throw new Error('Kendi fikrine oy veremezsin');
  if (V.includes(id)) { s.votes[k] = V.filter(v => v !== id); return; }
  if (V.length >= VOTE_MAX) throw new Error(`Bu dönem en fazla ${VOTE_MAX} oy verebilirsin. Önce bir oyunu geri al`);
  s.votes[k] = V.concat(id);
}, myVotes().includes(id) ? 'Oyun geri alındı' : '🗳️ Oyun kaydedildi');

/* ---- Oynatıcı (176, 179): ızgara motoru ---- */
function playLevel(root, L, onEnd) {
  const g = [...L.t]; let pos = g.indexOf('S'), lives = L.lives, keys = 0, got = 0, done = false, t0 = Date.now(), iv;
  const total = cnt(L.t, '*');
  const draw = () => {
    const left = L.time ? Math.max(0, L.time - Math.floor((Date.now() - t0) / 1000)) : null;
    root.innerHTML = `<div class="ped-hud"><span>❤️ ${'♥'.repeat(lives)}</span><span>⭐ ${got}/${total}</span><span>🔑 ${keys}</span><span>⏱️ ${left === null ? Math.floor((Date.now() - t0) / 1000) + ' sn' : left + ' sn kaldı'}</span></div>
      <div class="lgrid" style="--w:${LW}">${g.map((c, i) => `<span class="lc${c === '#' ? ' w' : ''}">${i === pos ? '🙂' : c === 'S' ? '' : TILES[c][0]}</span>`).join('')}</div>
      <div class="ped-pad"><span></span><button type="button" class="btn btn-ghost" data-mv="0,-1" aria-label="Yukarı">⬆️</button><span></span><button type="button" class="btn btn-ghost" data-mv="-1,0" aria-label="Sol">⬅️</button><button type="button" class="btn btn-ghost" data-mv="0,1" aria-label="Aşağı">⬇️</button><button type="button" class="btn btn-ghost" data-mv="1,0" aria-label="Sağ">➡️</button></div>`;
  };
  const end = (ok, why) => { if (done) return; done = true; clearInterval(iv); removeEventListener('keydown', key); onEnd({ok, why, ms: Date.now() - t0, stars: got, total, lives}); };
  const move = (dx, dy) => {
    if (done) return; const x = pos % LW + dx, y = Math.floor(pos / LW) + dy; if (x < 0 || y < 0 || x >= LW || y >= LH) return;
    const j = y * LW + x, c = g[j];
    if (c === '#') return;
    if (c === 'D') { if (!keys) { toast('🚪 Kapı kilitli. Önce bir anahtar bul'); return; } keys--; g[j] = '.'; }
    pos = j;
    if (c === '*') { got++; g[j] = '.'; }
    if (c === 'k') { keys++; g[j] = '.'; }
    if (c === '^') { lives--; if (lives <= 0) { draw(); return end(false, 'Canların bitti'); } toast('🔥 Tuzak! Bir can kaybettin'); pos = g.indexOf('S'); }
    if (c === 'G') { if (L.allStars && got < total) toast(`⭐ Önce tüm yıldızları topla (${got}/${total})`); else { draw(); return end(true); } }
    draw();
  };
  const key = e => { const m = {ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0], w: [0, -1], s: [0, 1], a: [-1, 0], d: [1, 0]}[e.key]; if (m && !e.target.closest('input,textarea,select')) { e.preventDefault(); move(...m); } };
  addEventListener('keydown', key);
  root.onclick = e => { const b = e.target.closest('[data-mv]'); if (b) move(...b.dataset.mv.split(',').map(Number)); };
  iv = setInterval(() => { if (L.time && Date.now() - t0 >= L.time * 1000) return end(false, 'Süre doldu'); const h = root.querySelector('.ped-hud span:last-child'); if (h) h.textContent = '⏱️ ' + (L.time ? Math.max(0, L.time - Math.floor((Date.now() - t0) / 1000)) + ' sn kaldı' : Math.floor((Date.now() - t0) / 1000) + ' sn'); }, 500);
  draw();
  return {stop: () => { done = true; clearInterval(iv); removeEventListener('keydown', key); }, move};
}
const miniMap = (t, sz = 10) => `<div class="lgrid mini" style="--w:${LW};--s:${sz}px">${[...t].map(c => `<i class="m${c === '#' ? 'w' : c === '.' ? '' : c === '*' ? 's' : c === '^' ? 't' : c === 'G' ? 'g' : c === 'S' ? 'p' : 'k'}"></i>`).join('')}</div>`;
const SUB_ST = {inceleme: ['⏳ İncelemede', 'gold'], yayinda: ['✅ Yayında', 'green'], reddedildi: ['✖ Reddedildi', 'red'], kaldirildi: ['⏸️ Yayından çekildi', 'muted'], eski: ['🗂️ Eski sürüm', 'muted']};

/* ---- Alt menü ---- */
const ENAV = [
  ['Editör', '🛠️', [['oyun-editoru.html', 'Editör', 'editor'], ['bolum-olusturucu.html', 'Bölüm Oluşturucu', 'olustur'], ['taslaklarim.html', 'Taslaklarım', 'taslak'], ['bolum-test.html', 'Test', 'test'], ['bolum-yayinla.html', 'Yayınla', 'yayin'], ['olusturdugum-bolumler.html', 'Bölümlerim', 'benim']]],
  ['Topluluk', '🌍', [['topluluk-bolumleri.html', 'Topluluk Bölümleri', 'topluluk'], ['en-iyi-tasarimlar.html', 'En İyiler', 'eniyi'], ['topluluk-bolum-detay.html', 'Bölüm', 'detay']]],
  ['Fikirler', '💡', [['oyun-fikirleri.html', 'Oyun Fikirleri', 'fikir'], ['oyun-oylama.html', 'Oylama', 'oylama']]]
];
function edRefresh() {
  const el = document.getElementById('eNav');
  if (el) {
    const cur = document.body.dataset.ed, grp = ENAV.find(g => g[2].some(x => x[2] === cur)) || ENAV[0];
    const live = ED.subs.filter(x => x.st === 'yayinda').length, rev = ED.subs.filter(x => x.st === 'inceleme').length;
    el.innerHTML = `<div class="acct-top">${ENAV.map(g => `<a href="${g[2][0][0]}" class="${g === grp ? 'on' : ''}">${g[1]} ${g[0]}</a>`).join('')}</div>`
      + `<div class="acct-sub">${grp[2].filter(x => x[2] !== 'detay' || cur === 'detay').map(x => `<a href="${x[0]}" class="${x[2] === cur ? 'on' : ''}">${x[1]}</a>`).join('')}</div>`
      + `<div class="wres"><span>📝 <b>${ED.drafts.length}</b> taslak</span><span>✅ <b>${live}</b> yayında</span><span>⏳ <b>${rev}</b> incelemede</span><span>🗳️ <b>${VOTE_MAX - myVotes().length}</b> oy hakkı</span></div>`;
    if (!SESSION && !document.querySelector('.guest-note')) el.insertAdjacentHTML('afterend', `<div class="note guest-note">👋 Giriş yapmadın, <b>örnek bir oyuncunun editörü</b> gösteriliyor. Tasarımların yalnız bu tarayıcıda saklanır. <a href="giris.html?next=${location.pathname.split('/').pop()}" style="color:var(--cyan);font-weight:800">Giriş yap</a> · <a href="uye-ol.html" style="color:var(--cyan);font-weight:800">Ücretsiz üye ol</a></div>`);
  }
  if (typeof draw === 'function') draw();
}
if (typeof qRefresh !== 'undefined') qRefresh = edRefresh;
addEventListener('storage', e => { if (e.key === ED_KEY) { ED = edLoad(); edRefresh(); } });
setInterval(() => { const s = store.get(ED_KEY, null); if ((!s || s.rev === ED.rev) && ED.subs.concat(ED.ideas).some(x => x.st === 'inceleme' && Date.now() - x.at >= REVIEW_MS)) { if (settleSubs(ED)) { ED.rev++; store.set(ED_KEY, ED); toast('📬 İnceleme sonucu geldi'); edRefresh(); } } }, 5000);
