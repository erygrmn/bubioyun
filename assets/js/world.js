/* ============================================================
   Oyun Dünyası – Kişisel oyun dünyası (ekran 046–065) ortak motoru
   NOT: Statik önyüz. Gerçek sistemde dünya durumu sunucuda tutulur;
   kaynak düşümü + kayıt tek işlemde (transaction) yapılır, olay geçmişi
   değişmez tabloya yazılır. Burada aynı kurallar tarayıcıda (localStorage)
   taklit edilir: her işlem güncel durumu yeniden okur, sürüm (rev) farklıysa
   reddedilir (başka sekmede değişiklik = eşzamanlı değişiklik koruması).
   ============================================================ */
const MIN = 6e4;
const W_KEY = 'world';
const RES = {coin: ['🪙', 'Coin'], wood: ['🪵', 'Odun'], stone: ['🪨', 'Taş'], gem: ['💎', 'Elmas']};
const resTxt = c => Object.entries(c).filter(([, v]) => v).map(([k, v]) => `${RES[k][0]} ${fmt(v)}`).join(' · ');

/* ---- Aşamalar: ada → köy → şehir → krallık ---- */
const STAGES = [
  {k: 'ada', n: 'Ada', ic: '🏝️', size: 4, page: 'dunyam.html'},
  {k: 'koy', n: 'Köy', ic: '🏘️', size: 5, page: 'koy.html'},
  {k: 'sehir', n: 'Şehir', ic: '🏙️', size: 6, page: 'sehir.html'},
  {k: 'krallik', n: 'Krallık', ic: '🏰', size: 7, page: 'krallik.html'}
];
const GRID = 7; // en büyük dünya 7×7 parsel

/* ---- Bina kataloğu ----
   [ad, simge, kategori, maliyet, süre(dk), en düşük aşama, üretim/saat, prestij, açıklama, alan sayfası] */
const BLD = {
  ev:        ['Ev', '🏠', 'Yaşam', {coin: 150, wood: 20}, 1, 0, null, 5, 'Her seviye +4 nüfus sağlar.'],
  oduncu:    ['Oduncu Kulübesi', '🪓', 'Üretim', {coin: 120}, 1, 0, {wood: 14}, 3, 'Saatte odun üretir.'],
  tasocagi:  ['Taş Ocağı', '⛏️', 'Üretim', {coin: 160, wood: 30}, 2, 0, {stone: 9}, 3, 'Saatte taş üretir.'],
  oyunodasi: ['Oyun Odası', '🕹️', 'Alan', {coin: 300, wood: 40}, 2, 0, null, 10, 'Kupa ve başarılarını sergilediğin oda.', 'oyun-odam.html'],
  garaj:     ['Garaj', '🚗', 'Alan', {coin: 400, wood: 30, stone: 40}, 3, 0, null, 10, 'Araç koleksiyonunu saklar ve sergiler.', 'garajim.html'],
  ciftlik:   ['Çiftlik Ahırı', '🐄', 'Alan', {coin: 350, wood: 60}, 3, 0, {coin: 20}, 8, 'Tarım parsellerini açar.', 'ciftligim.html'],
  pazar:     ['Pazar Yeri', '🏪', 'Ticaret', {coin: 500, wood: 50, stone: 30}, 4, 1, {coin: 45}, 12, 'Saatte coin geliri sağlar.'],
  kutuphane: ['Kütüphane', '📚', 'Yaşam', {coin: 600, wood: 40, stone: 60}, 4, 1, null, 15, 'Eğitim oyunlarında +%5 XP bonusu (demo).'],
  liman:     ['Liman', '⚓', 'Ticaret', {coin: 800, wood: 120, stone: 40}, 5, 1, {coin: 60}, 18, 'Ticaret gemileriyle coin geliri.'],
  stadyum:   ['Stadyum', '🏟️', 'Alan', {coin: 1500, wood: 100, stone: 200}, 8, 2, null, 40, 'Spor kupalarına bağlı gelişen tesis.', 'stadyumum.html'],
  malikane:  ['Malikane', '🏛️', 'Alan', {coin: 1800, wood: 150, stone: 150}, 8, 2, null, 45, 'Odalarını döşediğin kişisel yaşam alanı.', 'malikanem.html'],
  belediye:  ['Belediye Binası', '🏢', 'Yaşam', {coin: 1200, stone: 180}, 6, 2, null, 30, 'Şehir mutluluğunu artırır.'],
  lunapark:  ['Lunapark', '🎡', 'Ticaret', {coin: 1400, wood: 80, stone: 120}, 6, 2, {coin: 90}, 35, 'Eğlence bölgesinden coin geliri.'],
  kale:      ['Kale Surları', '🏯', 'Anıt', {coin: 3000, stone: 400}, 10, 3, null, 80, 'Krallığın prestij yapısı.'],
  saray:     ['Saray', '🏰', 'Anıt', {coin: 5000, wood: 200, stone: 500}, 12, 3, null, 150, 'Krallığın kalbi. Tek inşa edilebilir.'],
  heykel:    ['Şampiyon Heykeli', '🗿', 'Anıt', {coin: 2500, stone: 300}, 8, 3, null, 90, 'En iyi başarılarını ölümsüzleştirir.'],
  rasathane: ['Rasathane', '🔭', 'Yaşam', {coin: 900, stone: 120}, 5, 1, null, 25, 'Gece gökyüzünü izlediğin gözlemevi.'],
  denizfeneri: ['Deniz Feneri', '🗼', 'Ticaret', {coin: 1100, stone: 160}, 6, 1, {coin: 55}, 28, 'Gemilere yol gösterir, saatte coin geliri sağlar.'],
  kristalkule: ['Kristal Kule', '🔮', 'Anıt', {coin: 3500, stone: 350}, 10, 3, null, 110, 'Gece parıldayan büyülü kule.'],
  ejderyuvasi: ['Ejderha Yuvası', '🐉', 'Anıt', {coin: 4000, wood: 150, stone: 300}, 12, 3, null, 130, 'Krallığının efsanevi bekçisinin yuvası.']
};
/* Mağazadan bina planı alınarak açılan yapılar (159). Plan satın almak ile inşa etmek ayrı işlemlerdir. */
const PLAN_BLD = {rasathane: 1, denizfeneri: 1, kristalkule: 1, ejderyuvasi: 1};
const UNIQUE = ['oyunodasi', 'garaj', 'ciftlik', 'stadyum', 'malikane', 'belediye', 'saray', 'ejderyuvasi'];
const MAXLV = 5;
const bName = t => BLD[t][0], bIc = t => BLD[t][1];
const upCost = (t, lv) => Object.fromEntries(Object.entries(BLD[t][3]).map(([k, v]) => [k, Math.round(v * (lv + 1) * 0.8 / 10) * 10]));
const upMins = (t, lv) => Math.max(1, Math.round(BLD[t][4] * (lv + 1) / 2));
const prodOf = b => BLD[b.t][6] ? Object.fromEntries(Object.entries(BLD[b.t][6]).map(([k, v]) => [k, v * b.lv])) : null;

/* ---- Eşyalar (envanter) ---- */
const ITEMS = {
  agac: ['🌳', 'Ağaç', 'Dekorasyon'], cicek: ['🌷', 'Çiçek Tarhı', 'Dekorasyon'], cesme: ['⛲', 'Çeşme', 'Dekorasyon'], fener: ['🏮', 'Fener', 'Dekorasyon'],
  bank: ['🪑', 'Park Bankı', 'Dekorasyon'], bayrak: ['🚩', 'Bayrak', 'Dekorasyon'], kaya: ['🪨', 'Süs Kayası', 'Dekorasyon'], minyatur: ['🗽', 'Minyatür Heykel', 'Dekorasyon'],
  koltuk: ['🛋️', 'Koltuk', 'Mobilya'], yatak: ['🛏️', 'Yatak', 'Mobilya'], lamba: ['💡', 'Lamba', 'Mobilya'], tablo: ['🖼️', 'Tablo', 'Mobilya'],
  saksi: ['🪴', 'Saksı Bitkisi', 'Mobilya'], piyano: ['🎹', 'Piyano', 'Mobilya'], tv: ['📺', 'Televizyon', 'Mobilya'], kitaplik: ['📚', 'Kitaplık', 'Mobilya'],
  a_yaris: ['🏎️', 'Yarış Arabası', 'Araç'], a_arazi: ['🚙', 'Arazi Aracı', 'Araç'], a_motor: ['🏍️', 'Motosiklet', 'Araç'], a_kamyon: ['🚚', 'Kamyon', 'Araç'],
  a_traktor: ['🚜', 'Traktör', 'Araç'], a_pikap: ['🛻', 'Pikap', 'Araç'], a_roket: ['🚀', 'Roket Araba', 'Araç'], a_formula: ['🏁', 'Formula Aracı', 'Araç'],
  t_havuc: ['🥕', 'Havuç Tohumu', 'Tohum'], t_kabak: ['🎃', 'Balkabağı Tohumu', 'Tohum'], t_cilek: ['🍓', 'Çilek Fidesi', 'Tohum'],
  hz15: ['⏩', 'Hızlandırıcı (15 dk)', 'Hızlandırıcı'], hz60: ['⏭️', 'Hızlandırıcı (1 saat)', 'Hızlandırıcı'],
  balon: ['🎈', 'Balon Standı', 'Dekorasyon'], havai: ['🎆', 'Havai Fişek Kulesi', 'Dekorasyon'], buket: ['💐', 'Çiçek Buketi', 'Dekorasyon'], pasta: ['🎂', 'Kutlama Pastası', 'Dekorasyon'],
  akvaryum: ['🐠', 'Akvaryum', 'Mobilya'], gitar: ['🎸', 'Gitar', 'Mobilya'],
  a_elektrik: ['🚘', 'Elektrikli Araba', 'Araç'], a_hover: ['🛸', 'Hover Araç', 'Araç'],
  plan_rasathane: ['📜', 'Rasathane Planı', 'Plan'], plan_denizfeneri: ['📜', 'Deniz Feneri Planı', 'Plan'], plan_kristalkule: ['📜', 'Kristal Kule Planı', 'Plan'], plan_ejderyuvasi: ['📜', 'Ejderha Yuvası Planı', 'Plan']
};
const ITYPES = {'Dekorasyon': ['🌳', 'dekorasyon.html'], 'Mobilya': ['🛋️', 'malikanem.html'], 'Araç': ['🚗', 'garajim.html'], 'Tohum': ['🌱', 'ciftligim.html'], 'Hızlandırıcı': ['⏩', 'insaat-merkezi.html'], 'Plan': ['📜', 'insaat-merkezi.html']};
const iIc = i => ITEMS[i][0], iName = i => ITEMS[i][1];
// Kilitli araçlar: yarış başarılarıyla açılır (sunucuda başarı motoru doğrular)
const RACE_RECS = RECORDS.filter(r => (byId(r.g) || {}).g === 'Yarış');
const VEH_LOCK = {a_roket: ['Bir yarış oyununda ilk 100\'e gir', () => RACE_RECS.some(r => r.rank <= 100)], a_formula: ['5 yarış rekoru kır', () => RACE_RECS.length >= 5]};

/* ---- Bölgeler (dünya haritası) ---- [ad, simge, tür, x%, y%, seviye, önceki bölge] */
const REGIONS = {
  r1: ['Hız Vadisi', '🏁', 'Yarış', 16, 70, 1], r2: ['Bulmaca Adaları', '🧩', 'Bulmaca', 30, 40, 1], r3: ['Macera Ormanı', '🌲', 'Macera', 45, 66, 3, 'r1'],
  r4: ['Savaş Kanyonu', '⚔️', 'Aksiyon', 58, 30, 5, 'r3'], r5: ['Spor Kıyısı', '⚽', 'Spor', 72, 72, 8], r6: ['Strateji Kalesi', '♟️', 'Strateji', 80, 42, 12, 'r4'],
  r7: ['Zeka Kulesi', '🧠', 'Zeka', 20, 22, 15, 'r2'], r8: ['Kelime Çölü', '🔤', 'Kelime', 44, 14, 18, 'r7'], r9: ['Kart Limanı', '🃏', 'Kart', 88, 80, 20, 'r5'],
  r10: ['Platform Dağları', '🏔️', 'Platform', 66, 12, 24, 'r4'], r11: ['Simülasyon Şehri', '🏗️', 'Simülasyon', 90, 18, 28, 'r6'], r12: ['Eğitim Bahçesi', '🎓', 'Eğitim', 8, 44, 35, 'r7']
};
const PLAYED_IDS = new Set(PLAYED.map(g => g.id));
const regGames = r => GAMES.filter(g => g.g === REGIONS[r][2]);
const regPct = r => { const G = regGames(r); return G.length ? Math.round(G.filter(g => PLAYED_IDS.has(g.id)).length / G.length * 100) : 0; };
// Açılma şartı: XP seviyesi + (varsa) önceki bölgede %25 keşif. Gerçek sistemde sunucuda değerlendirilir.
function regLock(r) {
  const [, , , , , lv, prev] = REGIONS[r], miss = [];
  if (LV.level < lv) miss.push(`Seviye ${lv} (şu an ${LV.level})`);
  if (prev && regPct(prev) < 25) miss.push(`${REGIONS[prev][0]} bölgesinde %25 keşif (şu an %${regPct(prev)})`);
  return miss;
}

/* ---- Gizli bölgeler: şart sağlanmadan adı/ödülü gösterilmez (base64 saklanır) ---- */
const HIDDEN = [
  {id: 'h1', s: 'S2F5xLFwIFRhcMSxbmFr', ic: '🛕', hint: 'Ormanın derinliklerinde bir şey parlıyor…', cond: 'Macera Ormanı bölgesinde %60 keşif', ok: () => regPct('r3') >= 60, cur: () => `%${regPct('r3')} / %60`, rw: {coin: 800, item: 'minyatur'}},
  {id: 'h2', s: 'R2VjZSBQYXphcsSx', ic: '🌙', hint: 'Bazı tezgâhlar yalnız gece açılır…', cond: '22:00–04:00 arası dünyanda 3 işlem yap', ok: () => nightOps() >= 3, cur: () => `${nightOps()} / 3`, rw: {coin: 600, item: 'fener'}},
  {id: 'h3', s: 'S3Jpc3RhbCBNYcSfYXJhc8Sx', ic: '💠', hint: 'Usta ellerin açtığı bir kapı…', cond: '5 binayı seviye 3 veya üstüne çıkar', ok: () => W.b.filter(b => b.lv >= 3).length >= 5, cur: () => `${W.b.filter(b => b.lv >= 3).length} / 5`, rw: {gem: 40, item: 'cesme'}},
  {id: 'h4', s: 'R8O2a3l1esO8IEFkYXPEsQ==', ic: '☁️', hint: 'Yalnız krallar bulutların üstüne çıkabilir…', cond: 'Krallık aşamasına ulaş', ok: () => W.stage >= 3, cur: () => `${STAGES[W.stage].n} / Krallık`, rw: {gem: 100, item: 'bayrak'}}
];
const unb64 = s => decodeURIComponent(escape(atob(s)));
const nightOps = () => W.log.filter(l => { const h = new Date(l.t).getHours(); return (h >= 22 || h < 4) && l.k !== 'Kaynak'; }).length;

/* ---- Varsayılan (örnek) dünya ---- */
function wDefault() {
  const fresh = FRESH;
  const open = []; const n = fresh ? 3 : 5;
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) open.push(x + ',' + y);
  const B = (u, t, x, y, lv, ago) => ({u, t, x, y, lv, st: 'ok', end: 0, ver: lv, c: NOW - (ago || 3) * HOUR, at: NOW - (40 - lv * 3) * DAY});
  const b = fresh ? [B('b1', 'ev', 1, 1, 1)] : [
    B('b1', 'ev', 0, 0, 3), B('b2', 'ev', 1, 0, 2), B('b3', 'oduncu', 2, 0, 3, 5), B('b4', 'tasocagi', 3, 0, 2, 6), B('b5', 'oyunodasi', 0, 1, 2),
    B('b6', 'garaj', 1, 1, 2), B('b7', 'ciftlik', 2, 1, 2, 2), B('b8', 'pazar', 3, 1, 2, 4), B('b9', 'kutuphane', 0, 2, 1), B('b10', 'liman', 4, 0, 1, 7),
    B('b11', 'ev', 1, 2, 1), B('b12', 'stadyum', 4, 2, 1), B('b13', 'malikane', 3, 3, 1), B('b14', 'lunapark', 0, 4, 1, 1)];
  const log = []; const L = (d, k, txt, delta, t) => log.push({t: NOW - d * DAY, k, txt, d: delta || {}, b: t || ''});
  if (!fresh) {
    L(46, 'İnşaat', 'Ev inşa edildi', {coin: -150, wood: -20}, 'ev'); L(44, 'İnşaat', 'Oduncu Kulübesi inşa edildi', {coin: -120}, 'oduncu');
    L(41, 'Parsel', '3 parsel açıldı', {coin: -600}); L(39, 'İnşaat', 'Taş Ocağı inşa edildi', {coin: -160, wood: -30}, 'tasocagi');
    L(35, 'İnşaat', 'Oyun Odası inşa edildi', {coin: -300, wood: -40}, 'oyunodasi'); L(31, 'İnşaat', 'Garaj inşa edildi', {coin: -400, wood: -30, stone: -40}, 'garaj');
    L(28, 'Aşama', '🏘️ Köy aşamasına geçildi'); L(26, 'İnşaat', 'Pazar Yeri inşa edildi', {coin: -500, wood: -50, stone: -30}, 'pazar');
    L(22, 'Yükseltme', 'Ev seviye 3 oldu', {coin: -360, wood: -50}, 'ev'); L(18, 'İnşaat', 'Liman inşa edildi', {coin: -800, wood: -120, stone: -40}, 'liman');
    L(14, 'Aşama', '🏙️ Şehir aşamasına geçildi'); L(12, 'İnşaat', 'Stadyum inşa edildi', {coin: -1500, wood: -100, stone: -200}, 'stadyum');
    L(9, 'İnşaat', 'Malikane inşa edildi', {coin: -1800, wood: -150, stone: -150}, 'malikane'); L(6, 'Envanter', 'Görev ödülü: 🏍️ Motosiklet', {}, '');
    L(4, 'Kaynak', 'Üretim toplandı', {wood: 120, stone: 64, coin: 310}); L(2, 'İnşaat', 'Lunapark inşa edildi', {coin: -1400, wood: -80, stone: -120}, 'lunapark');
    L(1, 'Dekorasyon', 'Ada dekorasyonu kaydedildi (4 eşya)');
  }
  return {
    v: 1, rev: 1, stage: fresh ? 0 : 2, open, b, nextU: 20,
    res: {coin: PROFILE.coin, wood: fresh ? 50 : 420, stone: fresh ? 20 : 260, gem: PROFILE.gem},
    inv: fresh ? {agac: 2, hz15: 1} : {agac: 4, cicek: 3, cesme: 1, fener: 2, bank: 2, kaya: 1, koltuk: 2, yatak: 1, lamba: 2, tablo: 1, saksi: 3, piyano: 1, tv: 1,
      a_yaris: 1, a_arazi: 1, a_motor: 1, a_traktor: 1, t_havuc: 4, t_kabak: 2, hz15: 2, hz60: 1},
    deco: fresh ? [] : [{u: 'd1', i: 'agac', x: 2, y: 2, r: 0}, {u: 'd2', i: 'cicek', x: 4, y: 1, r: 0}, {u: 'd3', i: 'fener', x: 2, y: 3, r: 0}, {u: 'd4', i: 'agac', x: 4, y: 4, r: 0}],
    garage: {lv: fresh ? 1 : 2, show: fresh ? [] : ['a_yaris', 'a_motor']},
    farm: {lv: 1, plots: Array.from({length: 8}, (_, i) => i < 2 && !fresh ? {c: 'bugday', at: NOW - 40 * MIN} : null), harv: fresh ? 0 : 23, built: fresh ? [] : ['ambar']},
    stad: {f: fresh ? {} : {tribun: 1}, show: []},
    man: {rooms: {salon: fresh ? [] : [{i: 'koltuk', x: 1, y: 1}, {i: 'tv', x: 2, y: 0}, {i: 'saksi', x: 4, y: 2}], yatak: fresh ? [] : [{i: 'yatak', x: 2, y: 1}, {i: 'lamba', x: 3, y: 1}]}, open: ['salon', 'yatak']},
    room: {shelf: [], vis: 'friends', theme: 'neon'},
    kingdom: {name: (PROFILE.name || 'Oyuncu') + ' Krallığı', c1: '#8b3dff', c2: '#ffc21a', em: '🦁', show: []},
    visit: {perm: 'friends', book: true, liked: {}, notes: []},
    hidden: [], claimed: [], tracked: [], log
  };
}
function wLoad() {
  const d = wDefault(), s = store.get(W_KEY, null);
  if (!s || s.v !== 1) return d;
  return Object.assign(d, s);
}
let W = wLoad();
// Süresi dolan inşaat/yükseltmeleri tamamla (sunucuda zamanlanmış iş yapar)
function settle(s) {
  let ch = false; const now = Date.now();
  s.b.forEach(b => { if (b.st !== 'ok' && b.end <= now) {
    if (b.st === 'up') b.lv++;
    s.log.push({t: b.end, k: b.st === 'up' ? 'Yükseltme' : 'İnşaat', txt: b.st === 'up' ? `${bName(b.t)} seviye ${b.lv} oldu` : `${bName(b.t)} inşa edildi`, d: {}, b: b.t});
    b.st = 'ok'; b.end = 0; b.c = now; ch = true; } });
  return ch;
}
if (settle(W)) { W.rev++; store.set(W_KEY, W); }

/* ---- İşlem (transaction): yeniden oku → sürüm kontrol → uygula → kaydet. Hata olursa hiçbir şey yazılmaz. ---- */
function wTx(fn, okMsg) {
  const cur = store.get(W_KEY, null);
  if (cur && cur.rev !== W.rev) { W = wLoad(); settle(W); toast('⚠️ Dünyan başka bir sekmede değişti. Güncel hali yüklendi, işlemi tekrar dene.'); wRefresh(); return false; }
  const s = JSON.parse(JSON.stringify(W));
  try { settle(s); fn(s); } catch (e) { toast('✖ ' + e.message); return false; }
  s.rev++; store.set(W_KEY, s); W = s;
  saveProfile({coin: s.res.coin, gem: s.res.gem});
  if (okMsg) toast(okMsg);
  wRefresh(); return true;
}
function pay(s, cost) {
  const miss = Object.entries(cost).filter(([k, v]) => (s.res[k] || 0) < v).map(([k, v]) => `${RES[k][0]} ${fmt(v - (s.res[k] || 0))} ${RES[k][1]}`);
  if (miss.length) throw new Error('Yetersiz kaynak: ' + miss.join(', ') + ' eksik');
  Object.entries(cost).forEach(([k, v]) => s.res[k] -= v);
  return Object.fromEntries(Object.entries(cost).map(([k, v]) => [k, -v]));
}
const wlog = (s, k, txt, d, b) => s.log.push({t: Date.now(), k, txt, d: d || {}, b: b || ''});
const invAdd = (s, i, n, why) => { s.inv[i] = (s.inv[i] || 0) + n; if (s.inv[i] <= 0) delete s.inv[i]; wlog(s, 'Envanter', `${why}: ${iIc(i)} ${iName(i)} ${n > 0 ? '+' : ''}${n}`); };

/* ---- Hesaplanan değerler ---- */
const inStage = (x, y, st = W.stage) => x < STAGES[st].size && y < STAGES[st].size;
const isOpen = (x, y, s = W) => s.open.includes(x + ',' + y);
const cellUse = (x, y, s = W) => s.b.find(b => b.x === x && b.y === y) || s.deco.find(d => d.x === x && d.y === y);
const freeCells = (s = W) => s.open.map(p => p.split(',').map(Number)).filter(([x, y]) => !cellUse(x, y, s));
const parcelCost = (s = W) => ({coin: 200 + (s.open.length - 9) * 60, stone: 10 + Math.max(0, s.open.length - 9) * 6});
const prestige = (s = W) => s.b.reduce((a, b) => a + BLD[b.t][7] * b.lv, 0) + s.deco.length * 4 + s.hidden.length * 50;
const pop = (s = W) => s.b.filter(b => b.t === 'ev').reduce((a, b) => a + b.lv * 4, 0) + 6;
const count = (t, s = W) => s.b.filter(b => b.t === t && b.st !== 'build').length;
const has = (t, s = W) => count(t, s) > 0;
const builders = (s = W) => s.b.filter(b => b.st !== 'ok').length;
const MAX_BUILDERS = 2;
function pending(b, s = W) { // toplanabilir üretim (en fazla 8 saat birikir)
  const p = prodOf(b); if (!p || b.st === 'build') return null;
  const h = Math.min(8, (Date.now() - b.c) / HOUR);
  return Object.fromEntries(Object.entries(p).map(([k, v]) => [k, Math.floor(v * h)]));
}
const fmtLeft = ms => { const s = Math.max(0, Math.ceil(ms / 1000)); return s >= 3600 ? Math.floor(s / 3600) + ' sa ' + Math.floor(s % 3600 / 60) + ' dk' : Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); };

/* ---- Aşama hedefleri ---- */
const GOALS = [
  null,
  [['Seviye 10', () => [LV.level, 10]], ['6 bina', () => [W.b.filter(b => b.st !== 'build').length, 6]], ['2 ev', () => [count('ev'), 2]], ['Oduncu Kulübesi ve Taş Ocağı', () => [+has('oduncu') + +has('tasocagi'), 2]], ['12 açık parsel', () => [W.open.length, 12]]],
  [['Seviye 20', () => [LV.level, 20]], ['12 bina', () => [W.b.filter(b => b.st !== 'build').length, 12]], ['Pazar, Kütüphane ve Liman', () => [+has('pazar') + +has('kutuphane') + +has('liman'), 3]], ['Toplam bina seviyesi 20', () => [W.b.reduce((a, b) => a + b.lv, 0), 20]], ['Nüfus 30', () => [pop(), 30]]],
  [['Seviye 30', () => [LV.level, 30]], ['Prestij 900', () => [prestige(), 900]], ['Stadyum ve Malikane seviye 3', () => [Math.min(3, Math.max(0, ...W.b.filter(b => b.t === 'stadyum').map(b => b.lv))) + Math.min(3, Math.max(0, ...W.b.filter(b => b.t === 'malikane').map(b => b.lv))), 6]], ['Belediye Binası', () => [+has('belediye'), 1]], ['1 gizli bölge', () => [W.hidden.length, 1]]]
];
const goalsOf = st => (GOALS[st] || []).map(([n, f]) => { const [c, t] = f(); return {n, c: Math.min(c, t), t, ok: c >= t}; });
const canAdvance = () => W.stage < 3 && goalsOf(W.stage + 1).every(g => g.ok);
function advanceStage() {
  if (!canAdvance()) return toast('✖ Sonraki aşamanın hedefleri henüz tamamlanmadı');
  const nx = STAGES[W.stage + 1];
  if (!confirm(`${nx.ic} ${nx.n} aşamasına geçilsin mi? Dünyan ${nx.size}×${nx.size} parsele genişler.`)) return;
  wTx(s => { s.stage++; wlog(s, 'Aşama', `${nx.ic} ${nx.n} aşamasına geçildi`); }, `🎉 ${nx.n} aşamasına geçtin!`);
}

/* ---- İnşaat / yükseltme / taşıma / kaldırma ---- */
function canBuild(t, s = W) {
  const d = BLD[t];
  if (s.stage < d[5]) return `${STAGES[d[5]].n} aşamasında açılır`;
  if (PLAN_BLD[t] && !s.inv['plan_' + t]) return 'Bina planı gerekli (Bina mağazası)';
  if (UNIQUE.includes(t) && s.b.some(b => b.t === t)) return 'Bu yapıdan yalnız bir tane olabilir';
  if (d[2] === 'Anıt' && s.b.filter(b => BLD[b.t][2] === 'Anıt').length >= 6) return 'Krallıkta en fazla 6 anıt olabilir';
  if (builders(s) >= MAX_BUILDERS) return `Aynı anda en fazla ${MAX_BUILDERS} inşaat yapılabilir`;
  if (!freeCells(s).length) return 'Boş parsel yok. Önce yeni parsel aç';
  return '';
}
function startBuild(t, x, y) {
  return wTx(s => {
    const why = canBuild(t, s); if (why) throw new Error(why);
    if (x == null) [x, y] = freeCells(s)[0];
    if (!isOpen(x, y, s)) throw new Error('Parsel açık değil');
    if (cellUse(x, y, s)) throw new Error('Parsel dolu');
    const d = pay(s, BLD[t][3]);
    if (PLAN_BLD[t]) invAdd(s, 'plan_' + t, -1, 'Plan kullanıldı');
    s.b.push({u: 'b' + s.nextU++, t, x, y, lv: 1, st: 'build', end: Date.now() + BLD[t][4] * MIN, ver: 1, c: Date.now(), at: Date.now()});
    wlog(s, 'İnşaat', `${bName(t)} inşaatı başladı`, d, t);
  }, `🏗️ ${bName(t)} inşaatı başladı`);
}
function openParcel(x, y) {
  return wTx(s => {
    if (!inStage(x, y, s.stage)) throw new Error('Bu parsel sonraki aşamada açılır');
    if (isOpen(x, y, s)) throw new Error('Parsel zaten açık');
    const d = pay(s, parcelCost(s)); s.open.push(x + ',' + y);
    wlog(s, 'Parsel', `Parsel (${x + 1},${y + 1}) açıldı`, d);
  }, '🟩 Yeni parsel açıldı');
}
// ver: sayfa açıldığında görülen bina sürümü. Farklıysa başka yerde değişmiştir.
function bAct(u, ver, fn, msg) {
  return wTx(s => {
    const b = s.b.find(x => x.u === u); if (!b) throw new Error('Bina bulunamadı');
    if (b.ver !== ver) throw new Error('Bina başka bir yerde değişti. Sayfayı yenile');
    fn(s, b); b.ver++;
  }, msg);
}
const upgrade = (u, ver) => bAct(u, ver, (s, b) => {
  if (b.st !== 'ok') throw new Error('Bina şu an meşgul');
  if (b.lv >= MAXLV) throw new Error('Bina en yüksek seviyede');
  if (builders(s) >= MAX_BUILDERS) throw new Error(`Aynı anda en fazla ${MAX_BUILDERS} inşaat yapılabilir`);
  const d = pay(s, upCost(b.t, b.lv)); b.st = 'up'; b.end = Date.now() + upMins(b.t, b.lv) * MIN;
  wlog(s, 'Yükseltme', `${bName(b.t)} seviye ${b.lv + 1} yükseltmesi başladı`, d, b.t);
}, '⬆️ Yükseltme başladı');
const moveB = (u, ver, x, y) => bAct(u, ver, (s, b) => {
  if (!isOpen(x, y, s) || cellUse(x, y, s)) throw new Error('Hedef parsel boş ve açık olmalı');
  wlog(s, 'Taşıma', `${bName(b.t)} (${b.x + 1},${b.y + 1}) → (${x + 1},${y + 1}) taşındı`, {}, b.t); b.x = x; b.y = y;
}, '↔️ Bina taşındı');
function removable(b, s = W) {
  if (b.st !== 'ok') return 'İnşaat sürerken kaldırılamaz';
  if (BLD[b.t][2] === 'Alan') return 'Alan yapıları kaldırılamaz (içinde koleksiyonun var)';
  if (BLD[b.t][2] === 'Anıt') return 'Anıtlar kaldırılamaz';
  const need = (GOALS[s.stage] || []).length && ['ev', 'oduncu', 'tasocagi', 'pazar', 'kutuphane', 'liman'].includes(b.t) && count(b.t, s) <= (b.t === 'ev' ? 2 : 1);
  if (need) return 'Mevcut aşamanın şartı olan yapı kaldırılamaz';
  return '';
}
const removeB = (u, ver) => bAct(u, ver, (s, b) => {
  const why = removable(b, s); if (why) throw new Error(why);
  const ref = Math.round(BLD[b.t][3].coin * b.lv * 0.5); s.res.coin += ref;
  s.b = s.b.filter(x => x.u !== b.u); wlog(s, 'Kaldırma', `${bName(b.t)} kaldırıldı (%50 iade)`, {coin: ref}, b.t);
}, '🗑️ Bina kaldırıldı');
const speed = (u, ver, how) => bAct(u, ver, (s, b) => {
  if (b.st === 'ok') throw new Error('Hızlandırılacak işlem yok');
  const left = b.end - Date.now();
  if (how === 'gem') { const g = Math.max(1, Math.ceil(left / MIN)); const d = pay(s, {gem: g}); b.end = Date.now(); wlog(s, 'Hızlandırma', `${bName(b.t)} 💎 ile bitirildi`, d, b.t); }
  else { if (!s.inv[how]) throw new Error('Bu hızlandırıcı envanterinde yok'); invAdd(s, how, -1, 'Kullanıldı'); b.end -= how === 'hz60' ? 60 * MIN : 15 * MIN; }
  settle(s);
}, '⏩ Hızlandırıldı');
function collectAll() {
  const tot = {};
  W.b.forEach(b => { const p = pending(b); if (p) Object.entries(p).forEach(([k, v]) => tot[k] = (tot[k] || 0) + v); });
  if (!Object.values(tot).some(v => v > 0)) return toast('Toplanacak üretim yok. Biraz sonra tekrar bak.');
  wTx(s => {
    const got = {}; s.b.forEach(b => { const p = pending(b, s); if (!p) return; Object.entries(p).forEach(([k, v]) => { s.res[k] += v; got[k] = (got[k] || 0) + v; }); if (Object.values(p).some(v => v > 0)) b.c = Date.now(); });
    wlog(s, 'Kaynak', 'Üretim toplandı', got);
  }, '🧺 Toplandı: ' + resTxt(tot));
}

/* ---- Görsel: dünya ızgarası ---- */
function gridHTML(opt = {}) {
  const s = opt.s || W, st = opt.stage ?? s.stage, size = opt.full ? GRID : STAGES[st].size; let h = '';
  for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) {
    const b = s.b.find(q => q.x === x && q.y === y), d = s.deco.find(q => q.x === x && q.y === y), open = s.open.includes(x + ',' + y), inS = x < STAGES[st].size && y < STAGES[st].size;
    const cls = ['cell', open ? 'open' : inS ? 'buy' : 'lock', b ? 'b' : '', d ? 'd' : '', b && b.st !== 'ok' ? 'busy' : '', opt.sel === (b && b.u) ? 'sel' : ''].join(' ');
    const inner = b ? `<span class="ic">${b.st === 'build' ? '🏗️' : bIc(b.t)}</span>${b.st === 'build' ? `<small data-left="${b.end}">${fmtLeft(b.end - Date.now())}</small>` : `<small>Sv ${b.lv}</small>`}${b.st === 'up' ? '<i class="upb">⬆️</i>' : ''}`
      : d ? `<span class="ic" style="transform:rotate(${d.r}deg)">${iIc(d.i)}</span>` : open ? '' : inS ? '<small>🔒</small>' : '';
    h += `<button type="button" class="${cls}" data-x="${x}" data-y="${y}" ${b ? `data-u="${b.u}"` : ''} ${d ? `data-d="${d.u}"` : ''} aria-label="Parsel ${x + 1},${y + 1} · ${b ? bName(b.t) : d ? iName(d.i) : open ? 'boş' : 'kilitli'}" ${opt.ro ? 'tabindex="-1"' : ''}>${inner}</button>`;
  }
  return `<div class="wgrid${opt.ro ? ' ro' : ''}" style="--n:${size}">${h}</div>`;
}

/* ---- Alt menü + kaynak çubuğu ---- */
const WNAV = [
  ['Dünyam', '🏝️', [['dunyam.html', 'Genel Bakış', 'dunyam'], ['dunya-haritasi.html', 'Harita', 'harita'], ['ada-gelistirme.html', 'Ada Geliştirme', 'ada'], ['insaat-merkezi.html', 'İnşaat', 'insaat'], ['dekorasyon.html', 'Dekorasyon', 'dekor']]],
  ['Aşamalar', '🏰', [['koy.html', 'Köy', 'koy'], ['sehir.html', 'Şehir', 'sehir'], ['krallik.html', 'Krallık', 'krallik']]],
  ['Alanlarım', '🚗', [['garajim.html', 'Garaj', 'garaj'], ['ciftligim.html', 'Çiftlik', 'ciftlik'], ['stadyumum.html', 'Stadyum', 'stadyum'], ['malikanem.html', 'Malikane', 'malikane'], ['oyun-odam.html', 'Oyun Odası', 'oyunodasi']]],
  ['Envanter', '🎒', [['envanterim.html', 'Envanterim', 'envanter']]],
  ['Ziyaretler', '👥', [['dunya-ziyaretleri.html', 'Ziyaretler', 'ziyaret']]],
  ['Başarılar', '🏅', [['dunya-basarilari.html', 'Başarılar', 'basari'], ['gizli-bolgeler.html', 'Gizli Bölgeler', 'gizli'], ['dunya-gecmisi.html', 'Geçmiş', 'gecmis']]]
];
function wRefresh() {
  const el = document.getElementById('wNav'); if (el) {
    const cur = document.body.dataset.w, grp = WNAV.find(g => g[2].some(x => x[2] === cur)) || WNAV[0];
    el.innerHTML = `<div class="acct-top">${WNAV.map(g => `<a href="${g[2][0][0]}" class="${g === grp ? 'on' : ''}">${g[1]} ${g[0]}</a>`).join('')}</div>`
      + (grp[2].length > 1 ? `<div class="acct-sub">${grp[2].map(x => `<a href="${x[0]}" class="${x[2] === cur ? 'on' : ''}">${x[1]}</a>`).join('')}</div>` : '')
      + `<div class="wres">${Object.entries(RES).map(([k, v]) => `<span title="${v[1]}">${v[0]} <b>${fmt(W.res[k] || 0)}</b></span>`).join('')}<span>${STAGES[W.stage].ic} <b>${STAGES[W.stage].n}</b></span><span>✨ <b>${fmt(prestige())}</b> prestij</span><span>👷 <b>${builders()}/${MAX_BUILDERS}</b></span></div>`;
  }
  const w = document.querySelectorAll('.topbar .wallet'); if (w[0]) w[0].firstChild.textContent = '🪙 ' + fmt(W.res.coin) + ' '; if (w[1]) w[1].firstChild.textContent = '💎 ' + fmt(W.res.gem) + ' ';
  if (!SESSION && el && !document.querySelector('.guest-note')) el.insertAdjacentHTML('afterend', `<div class="note guest-note">👋 Giriş yapmadın, <b>örnek bir oyuncu dünyası</b> gösteriliyor. Değişiklikler yalnız bu tarayıcıda saklanır. <a href="giris.html?next=${location.pathname.split('/').pop()}" style="color:var(--cyan);font-weight:800">Giriş yap</a> · <a href="uye-ol.html" style="color:var(--cyan);font-weight:800">Ücretsiz üye ol</a></div>`);
  if (typeof draw === 'function') draw();
}
// Başka sekmede değişince güncel hali al
addEventListener('storage', e => { if (e.key === W_KEY) { W = wLoad(); wRefresh(); } });
// İnşaat sayaçları
setInterval(() => { if (W.b.some(b => b.st !== 'ok' && b.end <= Date.now())) { const s = store.get(W_KEY, null); if (!s || s.rev === W.rev) { if (settle(W)) { W.rev++; store.set(W_KEY, W); toast('✅ İnşaat tamamlandı'); wRefresh(); } } }
  document.querySelectorAll('[data-left]').forEach(e => e.textContent = fmtLeft(+e.dataset.left - Date.now())); }, 1000);

/* ---- Dünya başarıları (063) ---- [id, simge, ad, açıklama, hedef, ilerleme, ödül, bağlantı] */
const WACH = [
  ['ilk', '🧱', 'İlk Temel', 'İlk binanı inşa et', 1, () => W.b.length, {coin: 100}, 'insaat-merkezi.html'],
  ['mahalle', '🏘️', 'Mahalle', '5 ev seviyesi topla', 5, () => W.b.filter(b => b.t === 'ev').reduce((a, b) => a + b.lv, 0), {coin: 250}, 'insaat-merkezi.html'],
  ['uretim', '⚙️', 'Üretim Zinciri', '3 üretim binası kur', 3, () => W.b.filter(b => BLD[b.t][6]).length, {wood: 100}, 'insaat-merkezi.html'],
  ['mimar', '📐', 'Usta Mimar', '10 yükseltme tamamla', 10, () => W.log.filter(l => l.k === 'Yükseltme' && / oldu$/.test(l.txt)).length, {gem: 20}, 'ada-gelistirme.html'],
  ['koy', '🏘️', 'Köy Kurucusu', 'Köy aşamasına ulaş', 1, () => +(W.stage >= 1), {coin: 500}, 'koy.html'],
  ['sehir', '🏙️', 'Şehir Planlamacısı', 'Şehir aşamasına ulaş', 1, () => +(W.stage >= 2), {gem: 30}, 'sehir.html'],
  ['kral', '👑', 'Kral', 'Krallık aşamasına ulaş', 1, () => +(W.stage >= 3), {gem: 100}, 'krallik.html'],
  ['parsel', '🟩', 'Toprak Ağası', '25 parsel aç', 25, () => W.open.length, {stone: 150}, 'ada-gelistirme.html'],
  ['kasif', '🧭', 'Kâşif', '6 bölgenin kilidini aç', 6, () => Object.keys(REGIONS).filter(r => !regLock(r).length).length, {coin: 400}, 'dunya-haritasi.html'],
  ['gizem', '🔮', 'Gizem Avcısı', 'Bir gizli bölge keşfet', 1, () => W.hidden.length, {gem: 25}, 'gizli-bolgeler.html'],
  ['dekor', '🌷', 'Dekoratör', '10 dekorasyon yerleştir', 10, () => W.deco.length, {coin: 300}, 'dekorasyon.html'],
  ['garaj', '🚗', 'Koleksiyoncu', '6 araç topla', 6, () => Object.keys(W.inv).filter(i => ITEMS[i][2] === 'Araç').length, {coin: 350}, 'garajim.html'],
  ['ciftci', '🌾', 'Çiftçi', '50 hasat yap', 50, () => W.farm.harv, {wood: 200}, 'ciftligim.html'],
  ['prestij', '✨', 'Ünlü Dünya', '500 prestije ulaş', 500, () => prestige(), {gem: 40}, 'dunyam.html']
];
const wachState = a => { const c = Math.min(a[5](), a[4]); return {c, ok: c >= a[4], claimed: W.claimed.includes(a[0])}; };

/* ---- Arkadaş dünyaları (062): sunucuda gizlilik + engel uygulanır ---- */
const FWORLDS = (() => {
  const F = [['GeceKurtları', 1, 'all', true], ['PixelPrenses', 2, 'friends', true], ['TurboAli', 3, 'all', true], ['BulmacaUstası', 1, 'friends', true], ['YarışKralı', 2, 'off', true], ['Zeynep_07', 0, 'friends', false], ['KaptanMurat', 2, 'all', false], ['OyunAvcıları', 3, 'friends', false]];
  const T = Object.keys(BLD).filter(t => !PLAN_BLD[t]), r = rng(77);
  return F.map(([n, st, perm, fr], i) => {
    const s = {stage: st, open: [], b: [], deco: []}; const size = STAGES[st].size;
    for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) if (r() < .8) s.open.push(x + ',' + y);
    s.open.forEach((p, j) => { const [x, y] = p.split(',').map(Number); const q = r(); if (q < .45) { const ok = T.filter(t => BLD[t][5] <= st); s.b.push({u: 'f' + j, t: ok[Math.floor(r() * ok.length)], x, y, lv: 1 + Math.floor(r() * 4), st: 'ok'}); } else if (q < .62) s.deco.push({u: 'g' + j, i: ['agac', 'cicek', 'cesme', 'fener', 'bank'][Math.floor(r() * 5)], x, y, r: 0}); });
    return {n, st, perm, fr, s, pr: s.b.reduce((a, b) => a + BLD[b.t][7] * b.lv, 0) + s.deco.length * 4, likes: 20 + Math.floor(r() * 400), seen: NOW - Math.floor(r() * 9) * DAY, av: '🦊🐼🐯🐸🦄🐙🐻🐲'[i * 2] + '🦊🐼🐯🐸🦄🐙🐻🐲'[i * 2 + 1]};
  });
})();

/* ---- Bölümlü seçici ---- */
function seg(el, val, opts, onChange) {
  el.innerHTML = opts.map(([v, t]) => `<button type="button" data-v="${v}" class="${v === val ? 'on' : ''}" aria-pressed="${v === val}">${t}</button>`).join('');
  el.onclick = e => { const b = e.target.closest('button'); if (!b) return; el.querySelectorAll('button').forEach(x => { x.classList.toggle('on', x === b); x.setAttribute('aria-pressed', x === b); }); onChange(b.dataset.v); };
}
