/* =========================================================
   Oyun Dünyası – Mağaza ve ekonomi motoru (ekran 153–172)
   Ürün kataloğu, fiyat hesabı, satın alma, cüzdan defteri, ödüller,
   ödüllü reklam, hediyeler, premium üyelik, gerçek para siparişleri.
   NOT: Statik önyüz. Gerçek sistemde fiyat, stok, sahiplik ve uygunluk
   sunucuda hesaplanır, ödeme sağlayıcısı bildirimi sunucuda imzayla
   doğrulanır. Burada aynı kurallar tarayıcıda taklit edilir:
   - Coin/elmas bakiyesi dünya cüzdanında (world.js W.res) tutulur ve her
     hareket değişmez deftere (W.log) yazılır; düzeltme ters kayıtla yapılır.
   - Her satın alma tek kullanımlık işlem anahtarı (nonce) taşır; aynı anahtar
     ikinci kez gelirse işlem yapılmaz (çift işlem koruması).
   - Kart verisi hiçbir yerde tutulmaz; ödeme sağlayıcının sayfasında alınır.
   Durum localStorage 'shop' anahtarında. Kozmetik sahipliği 'ownedCosmetics'.
   Bağımlılık: app.js, account.js, world.js, quests.js, leaders.js, social.js
   ========================================================= */
const SH_KEY = 'shop';
const shId = p => p + '-' + Date.now().toString(36).slice(-5).toUpperCase() + Math.floor(Math.random() * 1296).toString(36).toUpperCase().padStart(2, '0');
const DEMO_SECRET = 'od-demo-imza'; // gerçek sistemde yalnız sunucuda bulunur
const shSig = (...a) => lHash(a.join('|') + '|' + DEMO_SECRET).toString(36);
const fmtTL = n => n.toLocaleString('tr-TR', {minimumFractionDigits: 2, maximumFractionDigits: 2}) + ' TL';

/* ---- Gerçek para ürünleri ---- */
const PLANS = {
  aylik: {n: 'Aylık Premium', d: 30, tl: 49.99, ic: '👑', note: 'Her ay yenilenir, istediğin zaman iptal edebilirsin.'},
  ceyrek: {n: '3 Aylık Premium', d: 90, tl: 129.99, ic: '💎', note: 'Aylık plana göre %13 daha uygun. 3 ayda bir yenilenir.', tag: 'En popüler'},
  yillik: {n: 'Yıllık Premium', d: 365, tl: 449.99, ic: '🏆', note: 'Aylık plana göre %25 daha uygun. Yılda bir yenilenir.', tag: 'En avantajlı'}
};
const PACKS = {
  g100: {n: '100 Elmas', ic: '💎', gem: 100, tl: 19.99},
  g550: {n: '550 Elmas', ic: '💎', gem: 550, tl: 89.99, tag: '+%10 bonus'},
  g1200: {n: '1.200 Elmas', ic: '💎', gem: 1200, tl: 179.99, tag: '+%20 bonus'},
  c5000: {n: '5.000 Coin', ic: '🪙', coin: 5000, tl: 39.99}
};
const PREM_PERKS = [
  ['🏷️', 'Mağazada %10 indirim', 'Coin ile alınan tüm ürünlerde'],
  ['🎁', 'Aylık premium ödülü', '🪙 300 ve 💎 20, Ödül Merkezi’nden'],
  ['🖼️', 'Premium kozmetikler', 'Premium Taç çerçeve, Buz tema, Premium Altın kapak, Yıldız Hale'],
  ['✨', 'Premium özel içerik', 'Sanatçı Çıkartma Paketi ve sezon kozmetikleri'],
  ['🚫', 'Reklamsız gezinme', 'Ödüllü reklamlar yine isteğe bağlı kalır'],
  ['⚖️', 'Rekabette eşitlik', 'Premium, sıralama veya maçlarda avantaj vermez']
];

/* ---- Kostümler: her kostüm tek bir karaktere uyar (155) ---- */
const CHARS = {yarisci: ['🏎️', 'Yarışçı', 0], kasif: ['🧭', 'Kâşif', 5], ninja: ['🥷', 'Ninja', 15], astronot: ['🧑‍🚀', 'Astronot', 25]};
const COSTUMES = {
  k_pist: ['🦺', 'Pist Tulumu', 'yarisci', {coin: 300}], k_alev: ['🔥', 'Alev Tulumu', 'yarisci', {gem: 30}],
  k_safari: ['🎒', 'Safari Yeleği', 'kasif', {coin: 250}], k_kutup: ['🧥', 'Kutup Montu', 'kasif', {coin: 400}],
  k_golge: ['🌑', 'Gölge Kıyafeti', 'ninja', {coin: 350}], k_ejder: ['🐲', 'Ejder Zırhı', 'ninja', {gem: 45}],
  k_uzay: ['🛰️', 'Uzay Giysisi', 'astronot', {coin: 500}], k_nebula: ['🌌', 'Nebula Giysisi', 'astronot', {prem: true}]
};
const charOpen = c => LV.level >= CHARS[c][2];

/* ---- Dünya eşyaları için mağaza fiyatları (158–160) ---- [fiyat, en düşük aşama, boyut] */
const WPRICE = {
  agac: [{coin: 60}, 0], cicek: [{coin: 40}, 0], cesme: [{coin: 220}, 0], fener: [{coin: 90}, 0], bank: [{coin: 70}, 0], bayrak: [{coin: 50}, 0], kaya: [{coin: 30}, 0],
  minyatur: [{gem: 12}, 1], balon: [{coin: 120}, 0], havai: [{coin: 450}, 2], buket: [{coin: 50}, 0], pasta: [{coin: 120}, 0],
  koltuk: [{coin: 180}], yatak: [{coin: 200}], lamba: [{coin: 60}], tablo: [{coin: 90}], saksi: [{coin: 40}], piyano: [{coin: 600}], tv: [{coin: 250}], kitaplik: [{coin: 160}], akvaryum: [{gem: 15}], gitar: [{coin: 220}],
  a_yaris: [{coin: 1200}], a_arazi: [{coin: 900}], a_motor: [{coin: 600}], a_kamyon: [{coin: 1000}], a_traktor: [{coin: 700}], a_pikap: [{coin: 800}], a_elektrik: [{coin: 1500}], a_hover: [{gem: 80}],
  plan_rasathane: [{coin: 400}], plan_denizfeneri: [{gem: 30}], plan_kristalkule: [{gem: 70}], plan_ejderyuvasi: [{gem: 90}]
};
const GIFTABLE = ['buket', 'pasta', 'balon', 'agac', 'cicek', 'fener', 'cesme', 'minyatur', 'saksi', 'lamba'];

/* ---- Özel içerik (161): yaş sınırı ve rekabet avantajı denetimi ---- [simge, ad, açıklama, fiyat, tür, yaş, avantaj?, premium?] */
const SPECIAL = {
  sp_emoji: ['😂', 'Emoji Sohbet Paketi', 'Mesajlarda ve topluluk akışında kullanabileceğin 24 hareketli emoji.', {coin: 250}, 'Kozmetik', 0],
  sp_muzik: ['🎵', 'Garaj Müzik Paketi', 'Garajında çalan 6 yeni müzik. Yalnız görünüm ve ses içerir.', {coin: 300}, 'Ek içerik', 0],
  sp_hikaye: ['📖', 'Kayıp Ada Hikâyesi', 'Dünya haritasına 5 bölümlük hikâye görevi ekler. Ödülleri diğer görevlerle aynıdır.', {gem: 40}, 'Ek içerik', 0],
  sp_korku: ['🎃', 'Gece Yarısı Teması', 'Korku temalı dünya görünümü ve ses efektleri.', {coin: 400}, 'Kozmetik', 13],
  sp_sanatci: ['🎨', 'Sanatçı Çıkartma Paketi', 'Profil ve mesajlar için 40 çıkartma. Premium üyelere ücretsiz.', null, 'Kozmetik', 0, false, true],
  sp_xp: ['⚡', 'Çift XP Güçlendirici', 'Maçlarda iki kat XP. Sıralamada avantaj sağladığı için satışa kapatıldı.', {gem: 50}, 'Güçlendirici', 0, true],
  sp_turbo: ['🚀', 'Turbo Başlangıç', 'Yarışlara önde başlama. Rekabeti bozduğu için satılmaz.', {coin: 900}, 'Güçlendirici', 0, true]
};

/* ---- Kategoriler ---- */
const SHCATS = {
  avatar: ['🧑', 'Avatar', 'avatar-magazasi.html', 'Saç, göz, aksesuar ve arka planlar'],
  kostum: ['👕', 'Kostüm', 'kostum-magazasi.html', 'Karakterine uygun kıyafetler'],
  tema: ['🎨', 'Tema', 'tema-magazasi.html', 'Profil rengi ve kapak görselleri'],
  cerceve: ['🖼️', 'Çerçeve', 'cerceve-magazasi.html', 'Profil fotoğrafı çerçeveleri'],
  dekor: ['🌳', 'Dekorasyon', 'dekorasyon-magazasi.html', 'Dünyan ve malikanen için eşyalar'],
  bina: ['🏗️', 'Bina', 'bina-magazasi.html', 'Yeni yapıların planları'],
  arac: ['🚗', 'Araç', 'arac-magazasi.html', 'Garajın için araçlar'],
  ozel: ['✨', 'Özel İçerik', 'ozel-icerik.html', 'Ek içerik ve özel kozmetikler']
};
const AVPART = {hair: 'Saç', hairColor: 'Saç Rengi', eyes: 'Yüz', acc: 'Aksesuar', bg: 'Arka Plan'};
const COSL = {cover: [COVERS, 'Kapak'], theme: [THEMES, 'Tema rengi'], frame: [FRAMES, 'Çerçeve']};
const SRAR = {y: ['Yaygın', ''], n: ['Nadir', 'blue'], e: ['Epik', 'purple'], l: ['Efsane', 'red']};
const rarOf = pr => !pr ? 'l' : pr.prem || pr.lv ? 'l' : pr.gem ? (pr.gem >= 40 ? 'l' : 'e') : pr.coin >= 500 ? 'e' : pr.coin >= 200 ? 'n' : 'y';

/* ---- Kayıt ---- */
function shDefault() {
  const o = (id, plan, d, st, extra) => Object.assign({id, at: NOW - d * DAY, kind: plan ? 'plan' : 'pack', key: plan || extra.pack, st, pay: st === 'iade' ? 'iade edildi' : 'ödendi', ent: st === 'iade' ? 'geri alındı' : 'tanımlandı', method: 'Kart (sağlayıcı)', tl: plan ? PLANS[plan].tl : PACKS[extra.pack].tl, sig: 'ok'}, extra || {});
  return {v: 1, rev: 1, used: [], ck: null,
    wear: {char: 'yarisci', k: null}, costumes: [], special: FRESH ? [] : ['sp_emoji'],
    prem: null,
    orders: FRESH ? [] : [o('OD-2026-48213', null, 41, 'tamam', {pack: 'g550'}), o('OD-2026-50177', null, 25, 'iade', {pack: 'g100', refundAt: NOW - 24 * DAY})],
    gifts: {in: FRESH ? [] : [
      {id: 'HG-1', from: 'PixelPrenses', i: 'buket', msg: 'Yeni dünyan çok güzel olmuş!', at: NOW - 5 * 3600e3, st: 'bekliyor'},
      {id: 'HG-2', from: 'TurboAli', i: 'balon', msg: 'Turnuva tebrikleri 🎉', at: NOW - 30 * 3600e3, st: 'bekliyor'},
      {id: 'HG-3', from: 'GeceKurtları', i: 'fener', msg: '', at: NOW - 6 * DAY, st: 'kabul', doneAt: NOW - 6 * DAY + 3600e3}], out: FRESH ? [] : [
      {id: 'HG-9', to: 'BulmacaUstası', i: 'pasta', msg: 'İyi ki doğdun!', at: NOW - 9 * DAY, st: 'kabul', cost: {coin: 120}, doneAt: NOW - 9 * DAY + 7200e3}]},
    ads: [], claims: {}, logins: [], pend: null};
}
function shLoad() { const s = store.get(SH_KEY, null); return (!s || s.v !== 1) ? shDefault() : Object.assign(shDefault(), s); }
let SH = shLoad();
function shTx(fn, okMsg) {
  const cur = store.get(SH_KEY, null);
  if (cur && cur.rev !== SH.rev) { SH = shLoad(); toast('⚠️ Mağaza kayıtların başka bir sekmede değişti. Güncel hali yüklendi, tekrar dene.'); shRefresh(); return false; }
  const s = JSON.parse(JSON.stringify(SH));
  try { fn(s); } catch (e) { if (e.message) toast('✖ ' + e.message); shRefresh(); return false; }
  s.rev++; store.set(SH_KEY, s); SH = s; if (okMsg) toast(okMsg); shRefresh(); return true;
}
// Dünya cüzdanında işlem; başarısızsa çağıran işlem de geri alınır (wTx kendi hatasını gösterir)
const wPay = (fn) => { if (!wTx(fn, null)) throw new Error(''); };
// Bugünkü girişi kaydet (seri ödülü için)
(() => { const k = dKey(Date.now()); if (!SH.logins.includes(k)) { const s = Object.assign({}, SH, {logins: SH.logins.concat(k).slice(-60), rev: SH.rev + 1}); if (!SH.logins.length && !FRESH) s.logins = [1, 2, 3, 4, 5].map(i => dKey(addD(Date.now(), -i))).reverse().concat(k); store.set(SH_KEY, s); SH = s; } })();
// Defter açılış noktası: bu andan sonraki her hareket deftere işlenir
if (!SH.ck) { SH.ck = {coin: W.res.coin, gem: W.res.gem, n: W.log.length, at: Date.now()}; SH.rev++; store.set(SH_KEY, SH); }

/* ---- Premium ---- */
const isPrem = () => !!(SH.prem && SH.prem.st !== 'iade' && SH.prem.end > Date.now());
const premLeft = () => isPrem() ? Math.ceil((SH.prem.end - Date.now()) / DAY) : 0;

/* ---- Ürün kataloğu: kimlik → ürün ---- */
function PROD(id) {
  if (!id) return null;
  const [cat, a, b] = id.split('.');
  if (cat === 'av') { const o = (AV[a] || [])[+b]; if (!o || !o[2] || !AVPART[a]) return null; const pr = o[2];
    return {id, cat: 'avatar', ic: a === 'acc' || a === 'eyes' ? o[0] || '🧑' : '🧑', n: o[1], sub: AVPART[a], desc: `Avatar ${AVPART[a].toLocaleLowerCase('tr')} seçeneği. Satın aldıktan sonra Avatar Oluşturucu’da kullanabilirsin.`, base: pr.lv ? null : pr.prem ? null : pr, req: pr, rar: rarOf(pr), cos: a + ':' + b,
      owned: () => !lockOf(a, +b), use: 'avatar.html', pv: () => avatarHTML(Object.assign({}, PROFILE.avatar, {[a]: +b}), 120), gift: false}; }
  if (cat === 'cos') { const L = COSL[a]; const o = L && L[0][+b]; if (!o || !o[2]) return null; const pr = o[2];
    return {id, cat: a === 'frame' ? 'cerceve' : 'tema', ic: a === 'frame' ? '🖼️' : a === 'cover' ? '🌄' : '🎨', n: o[1], sub: L[1], desc: `Profil ${L[1].toLocaleLowerCase('tr')}. Profil Özelleştirme sayfasında uygulanır ve profilinde herkes görür.`, base: pr.lv || pr.prem ? null : pr, req: pr, rar: rarOf(pr), cos: a + ':' + b,
      owned: () => !cosLock(L[0], a, +b), use: 'profil-ozellestir.html', pv: () => cosPreview(a, +b), gift: false}; }
  if (cat === 'kos') { const o = COSTUMES[a]; if (!o) return null;
    return {id, cat: 'kostum', ic: o[0], n: o[1], sub: CHARS[o[2]][0] + ' ' + CHARS[o[2]][1], desc: `Yalnız ${CHARS[o[2]][1]} karakterine uyar. Satın aldıktan sonra kostüm mağazasından giyebilirsin.`, base: o[3].prem ? null : o[3], req: o[3], rar: rarOf(o[3]), ch: o[2],
      owned: () => SH.costumes.includes(a) || (o[3].prem && isPrem()), why: () => charOpen(o[2]) ? '' : `${CHARS[o[2]][1]} karakteri seviye ${CHARS[o[2]][2]}’te açılır`, after: s => s.costumes.push(a), use: 'kostum-magazasi.html', pv: () => `<span style="font-size:72px">${CHARS[o[2]][0]}</span><span style="font-size:48px;margin-left:-16px">${o[0]}</span>`, gift: false}; }
  if (cat === 'w') { const it = ITEMS[a], p = WPRICE[a]; if (!it || !p) return null; const t = it[2];
    const c = t === 'Araç' ? 'arac' : t === 'Plan' ? 'bina' : 'dekor', bt = t === 'Plan' ? a.slice(5) : null;
    const uniq = t === 'Araç' || t === 'Plan';
    return {id, cat: c, ic: bt ? bIc(bt) : it[0], n: it[1], sub: t, base: p[0], req: p[0], rar: rarOf(p[0]), inv: a, uniq,
      desc: t === 'Araç' ? 'Garaj envanterine eklenir; garajında sergileyebilirsin. Sanal araç yarışlarda hız avantajı vermez.'
        : t === 'Plan' ? `${BLD[bt][8]} Plan satın almak binayı kurmaz; inşaat ayrı işlemle, İnşaat Merkezi’nden başlatılır.`
        : t === 'Mobilya' ? 'Malikanendeki odalara yerleştirilir. Envanterine eklenir.' : 'Dünyandaki boş bir parsele yerleştirilir. Envanterine eklenir.',
      size: t === 'Mobilya' ? '1 oda karesi' : t === 'Dekorasyon' ? '1×1 parsel' : null, min: p[1] || 0,
      owned: () => uniq && (bt ? (W.inv[a] > 0 || W.b.some(x => x.t === bt)) : W.inv[a] > 0),
      why: () => wFit(a), use: ITYPES[t][1], pv: () => `<span style="font-size:84px">${bt ? bIc(bt) : it[0]}</span>`, gift: GIFTABLE.includes(a), bt}; }
  if (cat === 'oz') { const o = SPECIAL[a]; if (!o) return null;
    return {id, cat: 'ozel', ic: o[0], n: o[1], sub: o[4], desc: o[2], base: o[3], req: o[3] || {prem: true}, rar: o[7] ? 'l' : rarOf(o[3]), age: o[5], adv: !!o[6], premOnly: !!o[7],
      owned: () => SH.special.includes(a) || (o[7] && isPrem()), why: () => o[6] ? 'Rekabet avantajı sağlayan ürünler satılmaz' : o[5] && scAge() < o[5] ? `Bu içerik ${o[5]} yaş ve üzeri içindir` : '', after: s => s.special.push(a), use: 'ozel-icerik.html', pv: () => `<span style="font-size:84px">${o[0]}</span>`, gift: false}; }
  return null;
}
function wFit(i) {
  const t = ITEMS[i][2], p = WPRICE[i];
  if (t === 'Araç') { if (VEH_LOCK[i]) return 'Bu araç başarıyla açılır, satılmaz'; if (!has('garaj')) return 'Önce dünyana Garaj kurmalısın'; }
  if (t === 'Mobilya' && !has('malikane')) return 'Mobilya için önce Malikane kurmalısın';
  if (t === 'Dekorasyon' && W.stage < (p[1] || 0)) return `${STAGES[p[1]].n} aşamasında açılır`;
  if (t === 'Plan') { const bt = i.slice(5); if (W.stage < BLD[bt][5]) return `Bu bina ${STAGES[BLD[bt][5]].n} aşamasında kurulabilir`; }
  return '';
}
function cosPreview(k, i) {
  const c = k === 'cover' ? i : PROFILE.cover, th = THEMES[k === 'theme' ? i : PROFILE.theme][0], fr = FRAMES[k === 'frame' ? i : PROFILE.frame][0];
  return `<div style="border-radius:14px;overflow:hidden;border:1px solid var(--line2);text-align:left"><div style="height:70px;background:${COVERS[c][0]}"></div><div style="display:flex;gap:12px;align-items:center;padding:0 14px 12px;margin-top:-26px"><span style="border-radius:50%;padding:4px;box-shadow:${fr === 'none' ? 'none' : fr}">${avatarHTML(PROFILE.avatar, 64)}</span><div style="margin-top:26px"><b>${esc(PROFILE.name)}</b><br><span class="tag" style="background:${th};border-color:${th}">⭐ Seviye ${LV.level}</span></div></div></div>`;
}
function catalog(cat) {
  const L = [];
  if (cat === 'avatar') Object.keys(AVPART).forEach(a => AV[a].forEach((o, i) => { if (o[2]) L.push('av.' + a + '.' + i); }));
  if (cat === 'tema') ['theme', 'cover'].forEach(a => COSL[a][0].forEach((o, i) => { if (o[2]) L.push('cos.' + a + '.' + i); }));
  if (cat === 'cerceve') FRAMES.forEach((o, i) => { if (o[2]) L.push('cos.frame.' + i); });
  if (cat === 'kostum') Object.keys(COSTUMES).forEach(k => L.push('kos.' + k));
  if (cat === 'dekor') Object.keys(WPRICE).filter(i => ['Dekorasyon', 'Mobilya'].includes(ITEMS[i][2])).forEach(i => L.push('w.' + i));
  if (cat === 'arac') Object.keys(ITEMS).filter(i => ITEMS[i][2] === 'Araç').forEach(i => L.push(WPRICE[i] ? 'w.' + i : 'lock.' + i));
  if (cat === 'bina') Object.keys(PLAN_BLD).forEach(t => L.push('w.plan_' + t));
  if (cat === 'ozel') Object.keys(SPECIAL).forEach(k => L.push('oz.' + k));
  return L.map(PROD).filter(Boolean);
}
const ALLCATS = () => Object.keys(SHCATS).flatMap(catalog);

/* ---- Fiyat: her seferinde katalogdan yeniden hesaplanır (URL veya sayfa fiyatı kabul edilmez) ---- */
const DEAL = (() => { const L = ALLCATS().filter(p => p.base && p.base.coin); return L.length ? L[lHash(dKey(Date.now()) + 'deal') % L.length].id : null; })();
function priceOf(p) {
  if (!p.base) return null;
  const k = p.base.coin ? 'coin' : 'gem'; let v = p.base[k]; const lines = [['Liste fiyatı', v]];
  if (p.id === DEAL) { const d = Math.round(v * 0.2); v -= d; lines.push(['🔥 Günün fırsatı (%20)', -d]); }
  if (isPrem() && k === 'coin') { const d = Math.round(v * 0.1); v -= d; lines.push(['👑 Premium indirimi (%10)', -d]); }
  return {k, v, lines, cost: {[k]: v}};
}
const priceTxt = pr => `${RES[pr.k][0]} ${fmt(pr.v)}`;
function pState(p) { // ürünün kullanıcıya göre durumu
  if (p.owned()) return {st: 'own', txt: '✔ Sende'};
  if (p.adv) return {st: 'ban', txt: '⛔ Satışa kapalı'};
  const why = p.why ? p.why() : '';
  if (why) return {st: 'lock', txt: '🔒 ' + why};
  if (p.req && p.req.lv) return {st: 'lock', txt: `🔒 Seviye ${p.req.lv}’de ücretsiz açılır`};
  if (p.req && p.req.prem && !p.base) return {st: 'prem', txt: '👑 Premium üyelere özel'};
  const pr = priceOf(p); if (!pr) return {st: 'lock', txt: '🔒 Satışta değil'};
  return {st: (W.res[pr.k] || 0) >= pr.v ? 'buy' : 'poor', txt: priceTxt(pr), pr};
}
function pCard(p, o = {}) {
  const s = pState(p), r = SRAR[p.rar];
  const old = s.pr && s.pr.v !== s.pr.lines[0][1] ? `<s class="muted">${fmt(s.pr.lines[0][1])}</s> ` : '';
  return `<div class="wcard${o.sel === p.id ? ' on' : ''}${s.st === 'ban' ? ' locked' : ''}" data-pv="${p.id}">
    <div style="display:flex;justify-content:space-between;align-items:flex-start"><span class="ic">${p.ic}</span><span class="pill ${r[1]}" style="margin-left:0">${r[0]}</span></div>
    <h4>${p.n}</h4><p>${p.sub}${p.id === DEAL ? ' · <b style="color:var(--gold)">🔥 Günün fırsatı</b>' : ''}</p>
    <div class="foot"><b style="${s.st === 'poor' ? 'color:var(--red)' : s.st === 'own' ? 'color:var(--green)' : ''}">${old}${s.txt}</b><a class="btn btn-${s.st === 'buy' ? 'primary' : 'ghost'} btn-sm" style="margin-left:auto" href="urun-detay.html?p=${p.id}">${s.st === 'buy' ? '🛒 Satın al' : 'İncele'}</a>${o.extra || ''}</div></div>`;
}

/* ---- Satın alma (162): uygunluk + yeniden fiyat + nonce + tek işlem ---- */
function shopBuy(id, nonce) {
  const p = PROD(id); if (!p) { toast('✖ Ürün bulunamadı'); return false; }
  return shTx(s => {
    if (s.used.includes(nonce)) throw new Error('Bu satın alma zaten işlendi. Çift işlem engellendi');
    const st = pState(p);
    if (st.st === 'own') throw new Error('Bu ürün zaten sende. Sahip olunan ürün tekrar satılmaz');
    if (!['buy', 'poor'].includes(st.st)) throw new Error(st.txt.replace(/^\S+ /, ''));
    if (PROFILE.parental.enabled && PROFILE.parental.buy === 'off') throw new Error('Ebeveyn ayarların satın almayı kapatıyor');
    const pr = priceOf(p);
    wPay(w => { if (p.inv && p.uniq && w.inv[p.inv]) throw new Error('Bu ürün zaten envanterinde'); const d = pay(w, pr.cost); if (p.inv) { w.inv[p.inv] = (w.inv[p.inv] || 0) + 1; } wlog(w, 'Mağaza', `${p.n} satın alındı`, d, id); });
    s.used.push(nonce); s.used = s.used.slice(-200);
    if (p.after) p.after(s);
    if (p.cos) { OWNED.add(p.cos); store.set('ownedCosmetics', [...OWNED]); }
  }, `🛍️ ${p.n} satın alındı`);
}
function wearCostume(k) {
  const o = COSTUMES[k];
  return shTx(s => {
    if (k && !(s.costumes.includes(k) || (o[3].prem && isPrem()))) throw new Error('Bu kostüm envanterinde yok');
    if (k && !charOpen(o[2])) throw new Error('Karakter henüz açılmadı');
    if (k) s.wear = {char: o[2], k}; else s.wear.k = null;
  }, k ? `👕 ${o[1]} giyildi` : 'Kostüm çıkarıldı');
}
const pickChar = c => shTx(s => { if (!charOpen(c)) throw new Error(`${CHARS[c][1]} seviye ${CHARS[c][2]}’te açılır`); if (s.wear.char !== c) s.wear = {char: c, k: null}; }, `${CHARS[c][0]} ${CHARS[c][1]} seçildi`);

/* ---- Cüzdan defteri (163–164) ---- */
const txId = l => 'TX-' + lHash(l.t + l.k + l.txt).toString(36).toUpperCase().padStart(7, '0').slice(0, 7);
const isMoney = l => (l.d.coin || 0) !== 0 || (l.d.gem || 0) !== 0;
const ledger = () => W.log.map((l, i) => Object.assign({i, id: txId(l)}, l)).filter(isMoney).reverse();
function ledgerCheck() { // açılış + sonraki hareketler = bakiye mi?
  const L = W.log.slice(SH.ck.n), c = SH.ck.coin + L.reduce((a, l) => a + (l.d.coin || 0), 0), g = SH.ck.gem + L.reduce((a, l) => a + (l.d.gem || 0), 0);
  return {coin: c, gem: g, ok: c === W.res.coin && g === W.res.gem, dc: W.res.coin - c, dg: W.res.gem - g, n: L.filter(isMoney).length};
}

/* ---- Ödül merkezi (165) ---- */
function loginStreak() { let n = 0, d = Date.now(); while (SH.logins.includes(dKey(d))) { n++; d = addD(d, -1); } return n; }
const EVENT = (() => { const y = new Date().getMonth() === 0 ? new Date().getFullYear() - 1 : new Date().getFullYear(); return {k: 'kis' + y, n: 'Kış Şenliği', from: +new Date(y, 11, 15), to: +new Date(y + 1, 0, 6)}; })();
function rewards() {
  const now = Date.now(), L = [], today = dKey(now), mk = today.slice(0, 7), mon = addD(D0(now), -((new Date(now).getDay() + 6) % 7)), wk = dKey(mon);
  L.push({k: 'gun:' + today, ic: '📅', n: 'Günlük giriş ödülü', src: 'Günlük', rw: {coin: 50}, ok: true, end: addD(D0(now), 1), why: ''});
  const st = loginStreak();
  L.push({k: 'seri:' + wk, ic: '🔥', n: '7 günlük giriş serisi', src: 'Seri', rw: {coin: 150, gem: 5}, ok: st >= 7, end: addD(mon, 7), why: `Seri: ${Math.min(st, 7)}/7 gün`, prog: [Math.min(st, 7), 7]});
  for (let lv = 5; lv <= Math.max(5, Math.ceil((LV.level + 1) / 5) * 5); lv += 5) L.push({k: 'sv:' + lv, ic: '⭐', n: `Seviye ${lv} ödülü`, src: 'Seviye', rw: lv % 10 ? {coin: lv * 20} : {coin: lv * 20, gem: lv / 2}, ok: LV.level >= lv, end: 0, why: `Seviye ${LV.level}/${lv}`, prog: [Math.min(LV.level, lv), lv]});
  L.push({k: 'prem:' + mk, ic: '👑', n: 'Aylık premium ödülü', src: 'Premium', rw: {coin: 300, gem: 20}, ok: isPrem(), end: +new Date(new Date(now).getFullYear(), new Date(now).getMonth() + 1, 1), why: 'Premium üyelik gerekli', link: 'premium.html'});
  if (now < EVENT.to) L.push({k: 'ev:' + EVENT.k, ic: '❄️', n: EVENT.n + ' hediyesi', src: 'Etkinlik', rw: {coin: 200, gem: 10}, ok: now >= EVENT.from, end: EVENT.to, why: `${fmtD(EVENT.from)} tarihinde başlar`});
  return L.map(r => Object.assign(r, {done: SH.claims[r.k]}));
}
function claimReward(k) {
  return shTx(s => {
    if (s.claims[k]) throw new Error('Bu ödül zaten alındı');
    const r = rewards().find(x => x.k === k); if (!r) throw new Error('Ödül artık geçerli değil');
    if (!r.ok) throw new Error('Ödül şartı henüz sağlanmadı: ' + r.why);
    if (r.end && Date.now() > r.end) throw new Error('Ödülün süresi doldu');
    wPay(w => { w.res.coin += r.rw.coin || 0; w.res.gem += r.rw.gem || 0; wlog(w, 'Ödül', r.n, {coin: r.rw.coin || 0, gem: r.rw.gem || 0}); });
    s.claims[k] = Date.now();
  }, `🎁 ${r0(k)}`);
}
const r0 = k => { const r = rewards().find(x => x.k === k); return r ? `${r.n}: ${rwTxt(r.rw)}` : 'Ödül alındı'; };

/* ---- Ödüllü reklam (166) ---- */
const AD_LIMIT = 5, AD_SEC = 10, AD_RW = {coin: 30};
const adsToday = () => SH.ads.filter(a => a.ok && dKey(a.at) === dKey(Date.now())).length;
const adBlock = () => scAge() < 13 ? '13 yaş altı hesaplarda ödüllü reklam kapalıdır' : adsToday() >= AD_LIMIT ? `Günlük limit doldu (${AD_LIMIT}/${AD_LIMIT}). Yarın yenilenir` : '';
function adComplete(tok) {
  return shTx(s => {
    const why = adBlock(); if (why) throw new Error(why);
    if (!tok || tok.sig !== shSig(tok.id, tok.sec, 'ad')) throw new Error('Reklam sağlayıcısı doğrulaması başarısız. Ödül verilmedi');
    if (s.ads.some(a => a.id === tok.id)) throw new Error('Bu reklam ödülü zaten verildi');
    if (tok.sec < AD_SEC) throw new Error('Reklam tamamlanmadı');
    wPay(w => { w.res.coin += AD_RW.coin; wlog(w, 'Reklam', 'Ödüllü reklam izlendi', {coin: AD_RW.coin}); });
    s.ads.push({id: tok.id, at: Date.now(), ok: true}); s.ads = s.ads.slice(-100);
  }, `📺 Reklam tamamlandı: 🪙 ${AD_RW.coin}`);
}
const adAbort = (id, why) => shTx(s => { s.ads.push({id, at: Date.now(), ok: false, why}); s.ads = s.ads.slice(-100); }, null);

/* ---- Hediyeler (167–168) ---- */
const giftOpen = n => lHash(n + 'gift') % 6 !== 0; // alıcının "hediye kabul et" izni (sunucuda profil ayarı)
function giftWhy(n, i) {
  if (!n) return 'Alıcı seç';
  if (!isFr(n)) return 'Yalnız arkadaşlarına hediye gönderebilirsin';
  if (isBl(n) || blocksMe(n)) return 'Bu oyuncuya hediye gönderilemez';
  if (ageGap(n)) return 'Yaş politikası nedeniyle bu oyuncuya hediye gönderilemez';
  if (!giftOpen(n)) return `${n} hediye almayı kapatmış`;
  if (i && SH.gifts.out.some(g => g.to === n && g.i === i && Date.now() - g.at < DAY)) return 'Aynı hediyeyi bu arkadaşına 24 saat içinde tekrar gönderemezsin';
  if (SH.gifts.out.filter(g => Date.now() - g.at < DAY).length >= 5) return 'Günlük hediye limiti doldu (5)';
  return '';
}
function sendGift(n, i, msg, nonce) {
  return shTx(s => {
    if (s.used.includes(nonce)) throw new Error('Bu hediye zaten gönderildi. Çift işlem engellendi');
    if (!GIFTABLE.includes(i)) throw new Error('Bu ürün hediye edilemez');
    const why = giftWhy(n, i); if (why) throw new Error(why);
    if (msg) { const m = modCheck(msg); if (m) throw new Error(m); }
    const pr = priceOf(PROD('w.' + i));
    wPay(w => { const d = pay(w, pr.cost); wlog(w, 'Hediye', `${n} için hediye: ${iName(i)}`, d, 'w.' + i); });
    s.used.push(nonce); s.gifts.out.unshift({id: shId('HG'), to: n, i, msg: msg || '', at: Date.now(), st: 'teslim edildi', cost: pr.cost});
  }, `🎁 Hediyen ${n} oyuncusuna gönderildi`);
}
function giftAct(id, ok) {
  return shTx(s => {
    const g = s.gifts.in.find(x => x.id === id); if (!g) throw new Error('Hediye bulunamadı');
    if (g.st !== 'bekliyor') throw new Error('Bu hediye zaten ' + (g.st === 'kabul' ? 'kabul edildi' : 'geri gönderildi'));
    if (ok) wPay(w => { w.inv[g.i] = (w.inv[g.i] || 0) + 1; wlog(w, 'Envanter', `Hediye kabul edildi (${g.from}): ${iIc(g.i)} ${iName(g.i)} +1`); });
    g.st = ok ? 'kabul' : 'iade'; g.doneAt = Date.now();
  }, ok ? '🎁 Hediye envanterine eklendi' : 'Hediye gönderene geri iade edildi');
}

/* ---- Gerçek para siparişi (171–172) ---- */
const orderItem = o => o.kind === 'plan' ? PLANS[o.key] : PACKS[o.key];
const parentNeed = () => PROFILE.parental.enabled && PROFILE.parental.buy !== 'on';
function startOrder(kind, key, method, nonce) {
  let id = null;
  const ok = shTx(s => {
    if (s.used.includes(nonce)) throw new Error('Bu ödeme zaten başlatıldı. Çift işlem engellendi');
    const it = kind === 'plan' ? PLANS[key] : PACKS[key]; if (!it) throw new Error('Ürün bulunamadı');
    if (PROFILE.parental.enabled && PROFILE.parental.buy === 'off') throw new Error('Ebeveyn ayarların satın almayı kapatıyor');
    if (kind === 'plan' && s.prem && s.prem.auto && s.prem.end > Date.now() && s.prem.plan === key) throw new Error('Bu plan zaten aktif ve otomatik yenileniyor');
    id = 'OD-' + new Date().getFullYear() + '-' + String(10000 + lHash(nonce) % 90000);
    s.used.push(nonce);
    s.orders.unshift({id, at: Date.now(), kind, key, tl: it.tl, method, st: parentNeed() ? 'ebeveyn' : 'bekliyor', pay: 'bekliyor', ent: 'bekliyor', sig: null});
  }, null);
  return ok ? id : null;
}
function parentApprove(id) { return shTx(s => { const o = s.orders.find(x => x.id === id); if (!o || o.st !== 'ebeveyn') throw new Error('Onay bekleyen sipariş yok'); o.st = 'bekliyor'; o.parentAt = Date.now(); }, '👪 Ebeveyn onayı alındı'); }
// Ödeme sağlayıcısından gelen bildirim (webhook). İmza doğrulanmadan hiçbir hak tanımlanmaz.
function providerNotify(n) {
  return shTx(s => {
    const o = s.orders.find(x => x.id === n.id); if (!o) throw new Error('Bildirimdeki sipariş bulunamadı');
    if (n.sig !== shSig(n.id, n.tl, n.res)) { o.log = (o.log || []).concat({at: Date.now(), t: '⛔ İmzası geçersiz bildirim reddedildi'}); throw new Error('Ödeme bildirimi doğrulanamadı (imza geçersiz). Sipariş değişmedi'); }
    if (Math.abs(n.tl - o.tl) > 0.001) throw new Error('Bildirimdeki tutar siparişle eşleşmiyor');
    if (o.st === 'tamam' || o.st === 'iptal' || o.st === 'iade') throw new Error('Bu bildirim zaten işlendi');
    if (o.st === 'ebeveyn') throw new Error('Ebeveyn onayı bekleniyor');
    o.sig = n.sig;
    if (n.res !== 'ok') { o.st = 'iptal'; o.pay = 'reddedildi'; o.ent = 'tanımlanmadı'; return; }
    o.st = 'tamam'; o.pay = 'ödendi';
    if (o.kind === 'plan') { const P = PLANS[o.key], base = s.prem && s.prem.st !== 'iade' && s.prem.end > Date.now() ? s.prem.end : Date.now();
      s.prem = {plan: o.key, start: s.prem && base > Date.now() ? s.prem.start : Date.now(), end: base + P.d * DAY, auto: true, order: o.id, st: 'aktif'}; }
    else { const P = PACKS[o.key]; wPay(w => { w.res.gem += P.gem || 0; w.res.coin += P.coin || 0; wlog(w, 'Satın alma', `${P.n} (${o.id})`, {gem: P.gem || 0, coin: P.coin || 0}); }); }
    o.ent = 'tanımlandı';
  }, n.res === 'ok' ? '✅ Ödeme onaylandı, ürün hesabına tanımlandı' : 'Ödeme tamamlanmadı');
}
const refundWhy = o => o.st !== 'tamam' ? 'Yalnız tamamlanan siparişler iade edilebilir' : Date.now() - o.at > 14 * DAY ? '14 günlük cayma süresi doldu' : o.kind === 'pack' && (W.res.gem < (PACKS[o.key].gem || 0) || W.res.coin < (PACKS[o.key].coin || 0)) ? 'Paketten gelen bakiye harcandığı için iade destek ekibince değerlendirilir' : '';
function orderRefund(id) {
  return shTx(s => {
    const o = s.orders.find(x => x.id === id); if (!o) throw new Error('Sipariş bulunamadı');
    const why = refundWhy(o); if (why) throw new Error(why);
    if (o.kind === 'pack') { const P = PACKS[o.key]; wPay(w => { pay(w, {gem: P.gem || 0, coin: P.coin || 0}); wlog(w, 'İade', `Ters kayıt: ${P.n} iadesi (${o.id})`, {gem: -(P.gem || 0), coin: -(P.coin || 0)}); }); }
    else if (s.prem && s.prem.order === o.id) { s.prem.end = Math.max(Date.now(), s.prem.end - PLANS[o.key].d * DAY); if (s.prem.end <= Date.now()) s.prem.st = 'iade'; s.prem.auto = false; }
    o.st = 'iade'; o.pay = 'iade edildi'; o.ent = 'geri alındı'; o.refundAt = Date.now();
  }, '↩️ İade tamamlandı. Tutar ödeme yöntemine 3–10 iş günü içinde yansır');
}
const setAuto = on => shTx(s => { if (!s.prem || s.prem.end <= Date.now()) throw new Error('Aktif üyeliğin yok'); s.prem.auto = on; }, on ? '🔁 Otomatik yenileme açıldı' : 'Otomatik yenileme kapatıldı. Üyeliğin bitiş tarihine kadar sürer');
const ORD_ST = {tamam: ['✅ Tamamlandı', 'green'], bekliyor: ['⏳ Ödeme bekleniyor', 'gold'], ebeveyn: ['👪 Ebeveyn onayı bekliyor', 'gold'], iptal: ['✖ Başarısız', 'muted'], iade: ['↩️ İade edildi', 'muted']};

/* ---- Alt menü ---- */
const MNAV = [
  ['Mağaza', '🛒', [['magaza.html', 'Vitrin', 'magaza'], ['avatar-magazasi.html', 'Avatar', 'avatar'], ['kostum-magazasi.html', 'Kostüm', 'kostum'], ['tema-magazasi.html', 'Tema', 'tema'], ['cerceve-magazasi.html', 'Çerçeve', 'cerceve'], ['dekorasyon-magazasi.html', 'Dekorasyon', 'dekor'], ['bina-magazasi.html', 'Bina', 'bina'], ['arac-magazasi.html', 'Araç', 'arac'], ['ozel-icerik.html', 'Özel İçerik', 'ozel'], ['urun-detay.html', 'Ürün', 'urun']]],
  ['Cüzdan', '👛', [['cuzdanim.html', 'Cüzdanım', 'cuzdan'], ['islem-gecmisi.html', 'İşlem Geçmişi', 'islem']]],
  ['Ödüller', '🎁', [['odul-merkezi.html', 'Ödül Merkezi', 'odul'], ['odullu-reklam.html', 'Ödüllü Reklam', 'reklam']]],
  ['Hediyeler', '💝', [['hediye-gonder.html', 'Hediye Gönder', 'hgonder'], ['hediyelerim.html', 'Hediyelerim', 'hediye']]],
  ['Premium', '👑', [['premium.html', 'Üyeliğim', 'premium'], ['premium-paketler.html', 'Paketler', 'paket'], ['satin-al.html', 'Satın Al', 'satin'], ['siparis-gecmisi.html', 'Siparişlerim', 'siparis']]]
];
function shRefresh() {
  const el = document.getElementById('mNav');
  if (el) {
    const cur = document.body.dataset.mn, grp = MNAV.find(g => g[2].some(x => x[2] === cur)) || MNAV[0];
    const gIn = SH.gifts.in.filter(g => g.st === 'bekliyor').length, rw = rewards().filter(r => r.ok && !r.done).length;
    el.innerHTML = `<div class="acct-top">${MNAV.map(g => `<a href="${g[2][0][0]}" class="${g === grp ? 'on' : ''}">${g[1]} ${g[0]}${g[0] === 'Ödüller' && rw ? ` <span class="pill blue">${rw}</span>` : g[0] === 'Hediyeler' && gIn ? ` <span class="pill blue">${gIn}</span>` : ''}</a>`).join('')}</div>`
      + `<div class="acct-sub">${grp[2].filter(x => x[2] !== 'urun' || cur === 'urun').map(x => `<a href="${x[0]}" class="${x[2] === cur ? 'on' : ''}">${x[1]}</a>`).join('')}</div>`
      + `<div class="wres"><span title="Coin">🪙 <b>${fmt(W.res.coin)}</b></span><span title="Elmas">💎 <b>${fmt(W.res.gem)}</b></span><span>${isPrem() ? `👑 <b>Premium</b> · ${premLeft()} gün` : '👑 <b>Standart</b> üyelik'}</span><span>🎁 <b>${rw}</b> alınabilir ödül</span><span>💝 <b>${gIn}</b> bekleyen hediye</span></div>`;
    if (!SESSION && !document.querySelector('.guest-note')) el.insertAdjacentHTML('afterend', `<div class="note guest-note">👋 Giriş yapmadın, <b>örnek bir oyuncunun cüzdanı</b> gösteriliyor. Satın almalar demo amaçlıdır ve yalnız bu tarayıcıda saklanır. <a href="giris.html?next=${location.pathname.split('/').pop()}" style="color:var(--cyan);font-weight:800">Giriş yap</a> · <a href="uye-ol.html" style="color:var(--cyan);font-weight:800">Ücretsiz üye ol</a></div>`);
  }
  if (typeof draw === 'function') draw();
}
if (typeof qRefresh !== 'undefined') qRefresh = shRefresh;
addEventListener('storage', e => { if (e.key === SH_KEY) { SH = shLoad(); shRefresh(); } });
