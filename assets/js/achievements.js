/* ============================================================
   Oyun Dünyası – Başarı ve koleksiyon (ekran 081–094) ortak motoru
   NOT: Statik önyüz. Gerçek sistemde başarı motoru sunucuda çalışır:
   doğrulanmış olaylara göre koşulları değerlendirir, kazanımı (koşul sürümüyle)
   değişmez kayda yazar, parça kazanımlarını envantere tekil olay kimliğiyle işler.
   Burada aynı kurallar tarayıcıda (localStorage) taklit edilir.
   Bağımlılık: app.js, account.js, world.js, quests.js
   ============================================================ */
const A_KEY = 'ach';
const hashS = s => Math.abs([...String(s)].reduce((a, c) => (a * 31 + c.charCodeAt(0)) | 0, 7));

/* ---- Nadirlik ---- */
const RAR = {s: ['Sıradan', '#b8bcd8'], n: ['Nadir', '#22e3ff'], e: ['Epik', '#c54dff'], l: ['Efsanevi', '#ffb23a']};
const RAR_RW = {s: {xp: 50, coin: 100}, n: {xp: 150, coin: 250}, e: {xp: 300, coin: 600, gem: 10}, l: {xp: 800, coin: 1500, gem: 40}};
const rarTag = r => `<span class="tag rar-${r}">${RAR[r][0]}</span>`;

/* ---- Ölçüm yardımcıları (oyuncu verisi + doğrulanmış olaylar) ---- */
const allGames = () => new Set([...PLAYED.map(g => g.id), ...VALID.map(e => e.g)]);
const finGames = () => new Set([...COMPLETED.map(c => c.g), ...VALID.filter(e => e.fin).map(e => e.g)]);
const evSum = (f, k) => VALID.filter(f).reduce((a, e) => a + (k ? e[k] || 0 : 1), 0);
function bestStreak() {
  const days = [...new Set([...VALID.map(e => D0(e.t)), ...SESSIONS.map(s => D0(s.start))])].sort((a, b) => a - b);
  let best = 0, cur = 0, prev = null;
  days.forEach(d => { cur = prev != null && Math.round((d - prev) / DAY) === 1 ? cur + 1 : 1; best = Math.max(best, cur); prev = d; });
  return best;
}

/* ---- Başarı kataloğu ----
   [id, simge, ad, açıklama, kategori, nadirlik, hedef, ilerleme(), bağlantı, gizli ipucu, unvan, koşul sürümü] */
const ACH = [
  ['a1', '🎮', 'İlk Adım', 'Herhangi bir oyunu oyna', 'Oyun', 's', 1, () => allGames().size, 'oyunlar.html'],
  ['a2', '🗺️', 'Kâşif', '20 farklı oyun oyna', 'Oyun', 'n', 20, () => allGames().size, 'oyunlar.html', null, 'Kâşif'],
  ['a3', '🌍', 'Dünya Gezgini', '40 farklı oyun oyna', 'Oyun', 'e', 40, () => allGames().size, 'yeni.html'],
  ['a4', '✅', 'Bitirici', '10 farklı oyunu sonuna kadar bitir', 'Oyun', 'n', 10, () => finGames().size, 'tamamlananlar.html', null, null, 2],
  ['a5', '⭐', 'Kusursuz', '5 oyunu 3 yıldızla tamamla', 'Oyun', 'e', 5, () => COMPLETED.filter(c => c.stars === 3).length, 'tamamlananlar.html'],
  ['a6', '🎯', 'Rekortmen', '10 kişisel rekor kır', 'Ustalık', 'n', 10, () => RECORDS.length + evSum(e => e.rec), 'rekor-avcisi.html'],
  ['a7', '🏎️', 'Hız Ustası', 'Yarış oyunlarında 10 kez ilk 3’e gir', 'Ustalık', 'n', 10, () => evSum(e => e.top3 && byId(e.g).g === 'Yarış'), 'kategori.html?k=Yar%C4%B1%C5%9F', null, 'Hız Ustası'],
  ['a8', '🧩', 'Bulmaca Ustası', 'Bulmaca oyunlarında toplam 300 dakika oyna', 'Ustalık', 'e', 300, () => evSum(e => byId(e.g).g === 'Bulmaca', 'min'), 'kategori.html?k=Bulmaca', null, 'Bulmaca Ustası'],
  ['a9', '🔥', 'İstikrarlı', '7 gün üst üste oyun oyna', 'Ustalık', 'n', 7, bestStreak, 'gunluk-gorevler.html'],
  ['a10', '🥇', 'Çeyrek Asır', 'Seviye 25’e ulaş', 'Ustalık', 'e', 25, () => LV.level, 'kariyer.html'],
  ['a11', '👑', 'Efsanevi Lord', 'Seviye 40’a ulaş', 'Ustalık', 'l', 40, () => LV.level, 'kariyer.html', null, 'Efsanevi Lord'],
  ['a12', '📅', 'Görev Avcısı', '10 görev ödülü al', 'Görev', 's', 10, () => Object.keys(Q.claims).filter(k => !k.startsWith('basari:')).length, 'gorev-merkezi.html'],
  ['a13', '🔗', 'Zincirci', 'Bir görev zincirini tamamla', 'Görev', 'n', 1, () => CHAINS.filter(c => chainState(c).done).length, 'gorev-zincirleri.html'],
  ['a14', '🏴‍☠️', 'Hazine Avcısı', 'Bir hazine avını tamamla', 'Görev', 'e', 1, () => Object.keys(Q.claims).filter(k => k.startsWith('hazine:')).length, 'hazine-avi.html'],
  ['a15', '🏰', 'Kral', 'Dünyanı krallık aşamasına geliştir', 'Dünya', 'l', 3, () => W.stage, 'dunyam.html', null, 'Kral'],
  ['a16', '✨', 'Prestijli', 'Dünyanda 1.000 prestije ulaş', 'Dünya', 'n', 1000, () => prestige(), 'insaat-merkezi.html'],
  ['a17', '🤝', 'Sosyal Kelebek', '50 arkadaş edin', 'Sosyal', 's', 50, () => PROFILE.friends || 0, 'profil.html'],
  ['a18', '📣', 'Takipçi Mıknatısı', '1.000 takipçiye ulaş', 'Sosyal', 'e', 1000, () => PROFILE.followers || 0, 'profil.html'],
  ['a19', '💎', 'Koleksiyoncu', 'Bir koleksiyon setini tamamla', 'Koleksiyon', 'e', 1, () => COLL.filter(c => collState(c).done).length, 'koleksiyon-parcalari.html'],
  ['a20', '🛂', 'Pasaport Dolu', '8 kategori damgası topla', 'Koleksiyon', 'e', 8, () => stampList().filter(s => s.ok).length, 'oyun-pasaportum.html'],
  ['h1', '🌙', 'Gece Kuşu', '22:00 ile 04:00 arasında 10 oyun oturumu tamamla', 'Gizli', 'n', 10, () => evSum(e => { const h = new Date(e.t).getHours(); return h >= 22 || h < 4; }), 'oyunlar.html', 'Herkes uyurken oynayanlara…', 'Gece Kuşu'],
  ['h2', '🎲', 'Şans Eseri', '5 gizemli oyun keşfet', 'Gizli', 'e', 5, () => Object.values(Q.myst).filter(m => m.claimed).length, 'gizemli-oyun.html', 'Kaderine güvenmeyi bil…'],
  ['h3', '⚡', 'Şimşek', 'Bir yarışı 1,5 dakikadan kısa sürede bitir', 'Gizli', 'n', 1, () => evSum(e => e.fin && e.time && e.time < 90000), 'kategori.html?k=Yar%C4%B1%C5%9F', 'Göz açıp kapayıncaya kadar…'],
  ['h4', '🦉', 'Akademisyen', 'Oyun Akademisi’nden bir sertifika al', 'Gizli', 'l', 1, () => Object.keys(A.certs).length, 'oyun-akademisi.html', 'Öğrenmenin yaşı yoktur…', 'Akademisyen']
].map(a => ({id: a[0], ic: a[1], n: a[2], d: a[3], cat: a[4], r: a[5], tgt: a[6], f: a[7], href: a[8], hint: a[9], title: a[10], v: a[11] || 1, hidden: !!a[9]}));
const achById = id => ACH.find(a => a.id === id);
// Oyuncuların yüzde kaçı kazandı (sunucu istatistiği; örnek değer)
const achPct = a => ({s: 60, n: 22, e: 8, l: 2}[a.r]) + hashS(a.id) % 9;

/* ---- Turnuva kupaları (085): yalnız kesinleşmiş sonuçlar kupa olur ---- */
const TROPHIES = FRESH ? [] : [
  {id: 'T48', ic: '🏆', n: 'Haftalık Yarış Kupası #48', g: 1, rank: 1, players: 512, at: NOW - 9 * DAY, st: 'final'},
  {id: 'T45', ic: '🥈', n: 'Bulmaca Ligi Sonbahar Finali', g: 3, rank: 2, players: 256, at: NOW - 24 * DAY, st: 'final'},
  {id: 'T41', ic: '🥉', n: 'Futbol Ligi Hafta Sonu Turnuvası', g: 9, rank: 3, players: 1024, at: NOW - 38 * DAY, st: 'final'},
  {id: 'T37', ic: '🏅', n: 'Okul Tatili Strateji Kupası', g: 7, rank: 6, players: 128, at: NOW - 55 * DAY, st: 'final'},
  {id: 'T50', ic: '🏆', n: 'Gece Yarışı Özel Turnuvası', g: 46, rank: 1, players: 300, at: NOW - 1 * DAY, st: 'pending'}
];
// Turnuva motorunda kesinleşen yeni kupalar da dolaba eklenir
(((store.get('tourn', {}) || {}).trophies) || []).forEach(t => { if (!TROPHIES.some(x => x.id === t.id)) TROPHIES.unshift(t); });
const trophyOk = t => t.st === 'final' && t.rank <= 3;

/* ---- Oyun pasaportu (086): kategori başına tekil damga ---- */
function stampList() {
  const G = allGames(), F = finGames();
  return Object.keys(GENRE).map(k => { const ids = GAMES.filter(g => g.g === k).map(g => g.id), played = ids.filter(i => G.has(i)).length, fin = ids.filter(i => F.has(i)).length, need = Math.min(3, ids.length);
    return {k, ic: GENRE[k].ic, total: ids.length, played, fin, need, ok: played >= need && fin >= 1, at: A.stamps[k]}; });
}

/* ---- Koleksiyon setleri (088–089): parçalar doğrulanmış olaylardan düşer, ilk kazanım olayı kaydedilir ---- */
const COLL = [
  {id: 'korsan', ic: '🏴‍☠️', n: 'Korsan Hazinesi', rw: {xp: 400, coin: 900, gem: 20, item: '🦜 Papağan avatar aksesuarı'}, p: [
    ['k1', '🗺️', 'Korsan Haritası', 'e', 'hunt'], ['k2', '🧭', 'Pirinç Pusula', 'n', 24], ['k3', '🔭', 'Dürbün', 's', 24], ['k4', '🪝', 'Kanca', 's', 33], ['k5', '🪙', 'Altın Sikke', 'n', 33]]},
  {id: 'garaj', ic: '🏎️', n: 'Efsane Garaj', rw: {xp: 350, coin: 800, gem: 15, item: '🏁 Damalı bayrak kapağı'}, p: [
    ['g1', '🛞', 'Yarış Lastiği', 's', 1], ['g2', '🔧', 'Altın Anahtar', 'n', 5], ['g3', '🏍️', 'Mini Motor', 's', 20], ['g4', '🚨', 'Polis Sireni', 'n', 45], ['g5', '🏆', 'Pist Kupası', 'e', 30], ['g6', '🛻', 'Çamurlu Kasa', 's', 28]]},
  {id: 'bilge', ic: '📚', n: 'Bilge Kitaplığı', rw: {xp: 300, coin: 700, gem: 10, item: '🦉 Baykuş çerçevesi'}, p: [
    ['b1', '📘', 'Mavi Kitap', 's', 12], ['b2', '🧮', 'Abaküs', 'n', 18], ['b3', '🔤', 'Harf Kutusu', 's', 22], ['b4', '🗝️', 'Kaçış Anahtarı', 'e', 8], ['b5', '🧠', 'Kristal Beyin', 'n', 26]]},
  {id: 'uzay', ic: '🚀', n: 'Uzay Seferi', rw: {xp: 500, coin: 1200, gem: 25, item: '🌌 Galaksi teması'}, p: [
    ['u1', '🛰️', 'Uydu', 'n', 14], ['u2', '🪐', 'Halkalı Gezegen', 'e', 14], ['u3', '👽', 'Dost Uzaylı', 'l', 'chain:c3'], ['u4', '☄️', 'Kuyrukluyıldız', 'n', 41]]}
];
const DROP = {s: 3, n: 5, e: 9, l: 99}; // olay kimliğine göre 1/n ihtimalle düşer (sunucuda rastgele + kayıt)
function pieceOwn(p) {
  const [id, , , r, src] = p;
  if (src === 'hunt') { const k = Object.keys(Q.claims).filter(x => x.startsWith('hazine:')).sort()[0]; return k ? [{id: k, t: Q.claims[k].at, src: 'Hazine avı'}] : []; }
  if (typeof src === 'string' && src.startsWith('chain:')) { const k = 'zincir:' + src.slice(6); return Q.claims[k] ? [{id: k, t: Q.claims[k].at, src: 'Görev zinciri'}] : []; }
  return VALID.filter(e => e.g === src && hashS(e.id + id) % DROP[r] === 0).map(e => ({id: e.id, t: e.t, src: byId(src).n}));
}
function collState(c) {
  const P = c.p.map(p => { const got = pieceOwn(p); return {id: p[0], ic: p[1], n: p[2], r: p[3], src: p[4], got, n0: got.length, first: got[0]}; });
  const have = P.filter(x => x.n0).length;
  return {c, P, have, pct: Math.round(have / P.length * 100), done: have === P.length, claimed: !!Q.claims['koleksiyon:' + c.id]};
}
const srcTxt = s => s === 'hunt' ? '🗺️ Hazine avı' : typeof s === 'string' ? '🔗 Görev zinciri' : `${byId(s).e} ${byId(s).n}`;
const srcHref = s => s === 'hunt' ? 'hazine-avi.html' : typeof s === 'string' ? 'gorev-zincirleri.html' : `oyun-detay.html?id=${s}`;

/* ---- Oyun akademisi (091–092): öğrenme yolları ve platform içi sertifikalar ---- */
const PATHS = [
  {id: 'mat', ic: '➗', n: 'Matematik Temelleri', lvl: 'Başlangıç', desc: 'Sayılar, hafıza ve hızlı düşünme.', steps: [
    {g: 12, m: 'plays', tgt: 1, n: 'Zeka Testi’ni bir kez çöz'}, {g: 26, m: 'min', tgt: 10, n: 'Hafıza Oyunu’nda 10 dakika çalış'}, {g: 18, m: 'levels', tgt: 2, n: 'Matematik Macerası’nda 2 bölüm geç'}]},
  {id: 'dil', ic: '🔤', n: 'Kelime Gücü', lvl: 'Başlangıç', desc: 'Kelime dağarcığı ve hızlı okuma.', steps: [
    {g: 22, m: 'plays', tgt: 2, n: 'Kelime Avı’nda 2 oturum oyna'}, {g: 22, m: 'min', tgt: 15, n: 'Kelime Avı’nda 15 dakika çalış'}, {g: 12, m: 'levels', tgt: 2, n: 'Zeka Testi’nde 2 bölüm geç'}]},
  {id: 'strat', ic: '♟️', n: 'Strateji Düşüncesi', lvl: 'Orta', desc: 'Planlama, kaynak yönetimi ve öngörü.', steps: [
    {g: 40, m: 'plays', tgt: 1, n: 'Satranç Ustası’nda bir maç oyna'}, {g: 21, m: 'levels', tgt: 3, n: 'Kule Savunma 2’de 3 dalga geç'}, {g: 38, m: 'fin', tgt: 1, n: 'Köprü Ustası’nı bitir'}, {g: 7, m: 'min', tgt: 20, n: 'Savaş Kulesi’nde 20 dakika planla'}]}
];
function pathState(p) {
  const S = A.paths[p.id]; if (!S) return {joined: false, steps: p.steps.map(s => ({s, st: 'locked', c: 0})), done: 0};
  let from = S.start, open = true; const steps = p.steps.map(s => {
    if (!open) return {s, st: 'locked', c: 0};
    const L = VALID.filter(e => e.t >= from && e.g === s.g), acc = []; let at = null;
    for (const e of L) { acc.push(e); if (METRIC[s.m].f(acc) >= s.tgt) { at = e.t; break; } }
    const c = Math.min(s.tgt, METRIC[s.m].f(at ? acc : L));
    if (at) { from = at; return {s, st: 'done', c, at}; } open = false; return {s, st: 'active', c};
  });
  const done = steps.filter(x => x.st === 'done').length;
  return {joined: true, start: S.start, steps, done, complete: done === p.steps.length, at: done === p.steps.length ? steps[steps.length - 1].at : null};
}
const certCode = (pid, at) => 'OD-' + (hashS(pid + ':' + at + ':' + (PROFILE.name || '')).toString(36).toUpperCase() + 'XXXXXX').slice(0, 8);

/* ---- Unvanlar (093): seviye unvanları + başarı/kupa unvanları ---- */
function titleList() {
  const lv = TITLES.map(([l, n]) => ({n, src: `Seviye ${l}`, ok: LV.level >= l, lv: l, href: 'kariyer.html'}));
  const ach = ACH.filter(a => a.title).map(a => ({n: a.title, src: `${a.ic} ${a.hidden && !A.earned[a.id] ? 'Gizli başarı' : a.n} başarısı`, ok: !!A.earned[a.id], ach: a.id, href: `rozet-detay.html?id=${a.id}`}));
  const tr = [{n: 'Turnuva Galibi', src: '🏆 Kesinleşmiş bir turnuva birinciliği', ok: TROPHIES.some(t => trophyOk(t) && t.rank === 1), href: 'kupalarim.html'}];
  return [...lv, ...ach, ...tr];
}

/* ---- Durum ---- */
function aDefault() { return {v: 1, rev: 1, earned: {}, stamps: {}, vitrin: {badges: [], trophy: null, games: []}, paths: FRESH ? {} : {mat: {start: NOW - 72 * DAY}, strat: {start: NOW - 6 * DAY}}, certs: {}, log: [], museumVis: 'friends'}; }
function aLoad() { const d = aDefault(), s = store.get(A_KEY, null); return s && s.v === 1 ? Object.assign(d, s) : d; }
let A = aLoad();
function aTx(fn, okMsg) {
  const cur = store.get(A_KEY, null);
  if (cur && cur.rev !== A.rev) { A = aLoad(); toast('⚠️ Başarı kayıtların başka bir sekmede değişti. Güncel hali yüklendi, tekrar dene.'); aRefresh(); return false; }
  const s = JSON.parse(JSON.stringify(A));
  try { fn(s); } catch (e) { toast('✖ ' + e.message); aRefresh(); return false; }
  s.rev++; store.set(A_KEY, s); A = s; if (okMsg) toast(okMsg); aRefresh(); return true;
}
/* Başarı motoru: koşulu sağlananlar kazanım kaydına (koşul sürümüyle) yazılır. İlk açılışta geçmiş kazanımlar örnek tarihle işlenir. */
function aSync() {
  const first = !store.get(A_KEY, null), s = JSON.parse(JSON.stringify(A)), now = Date.now(), fresh = [];
  ACH.forEach(a => { if (s.earned[a.id] || a.f() < a.tgt) return;
    const at = first ? now - (1 + hashS(a.id) % 40) * DAY : now; s.earned[a.id] = {at, v: a.v}; s.log.push({t: at, k: 'Başarı', ic: a.ic, txt: `${a.n} rozeti kazanıldı`, href: `rozet-detay.html?id=${a.id}`}); if (!first) fresh.push(a); });
  stampList().forEach(x => { if (s.stamps[x.k] || !x.ok) return; const at = first ? now - (2 + hashS(x.k) % 50) * DAY : now; s.stamps[x.k] = at; s.log.push({t: at, k: 'Damga', ic: x.ic, txt: `${x.k} damgası pasaporta basıldı`, href: 'oyun-pasaportum.html'}); });
  if (first) { PATHS.forEach(p => { const st = (A = s, pathState(p)); if (st.complete) { s.certs[p.id] = {at: st.at + HOUR, code: certCode(p.id, st.at + HOUR)}; s.log.push({t: st.at + HOUR, k: 'Sertifika', ic: '📜', txt: `${p.n} sertifikası verildi`, href: 'sertifikalarim.html'}); } });
    ACH.forEach(a => { if (s.earned[a.id] && !Q.claims['basari:' + a.id]) Q.claims['basari:' + a.id] = {at: s.earned[a.id].at + 30 * 6e4, rw: RAR_RW[a.r], n: a.n + ' başarısı', ic: a.ic, type: 'Başarı', href: `rozet-detay.html?id=${a.id}`, seed: 1}; });
    store.set(Q_KEY, Object.assign(store.get(Q_KEY, {}) || {}, Q)); }
  if (first || fresh.length || JSON.stringify(s.stamps) !== JSON.stringify(A.stamps)) { s.rev = (A.rev || 1) + (first ? 0 : 1); store.set(A_KEY, s); }
  A = s;
  if (fresh.length) setTimeout(() => toast(`🏅 Yeni rozet: ${fresh.map(a => a.ic + ' ' + a.n).join(', ')}`), 400);
}
const achState = a => { const c = Math.min(a.tgt, a.f()), E = A.earned[a.id], k = 'basari:' + a.id; return {a, c, pct: Math.round(c / a.tgt * 100), earned: E, claimed: !!Q.claims[k], key: k, rw: RAR_RW[a.r]}; };
function achClaim(id) { const a = achById(id); qGive('basari:' + id, {n: a.n + ' başarısı', ic: a.ic, type: 'Başarı', rw: RAR_RW[a.r], href: `rozet-detay.html?id=${id}`}, () => { if (!A.earned[id]) throw new Error('Başarı henüz kazanılmadı'); }); }

/* ---- Başarı kartı ---- */
function achCard(S) {
  const a = S.a, hide = a.hidden && !S.earned;
  return `<div class="wcard ${S.earned ? 'on' : ''} rar-b-${a.r}"><div class="qhead"><span class="ic ${hide ? 'silh' : S.earned ? '' : 'dim'}">${a.ic}</span>${rarTag(a.r)}</div>
    <h4>${hide ? 'Gizli başarı' : a.n}</h4><p>${hide ? '🔍 ' + a.hint : a.d}</p>
    ${hide ? '' : `<div class="prog"><i style="width:${S.pct}%"></i></div><p><b>${fmt(S.c)}/${fmt(a.tgt)}</b> · Oyuncuların %${achPct(a)}’i kazandı</p>`}
    <div class="foot">${S.earned ? (S.claimed ? `<span class="green" style="font-weight:800">✔ ${fmtD(S.earned.at)}</span>` : `<button type="button" class="btn btn-primary btn-sm" data-ach="${a.id}">🎁 Ödülü al</button>`) : ''}<a class="btn btn-ghost btn-sm" href="rozet-detay.html?id=${a.id}">Detay ›</a></div></div>`;
}

/* ---- Herkese açık vitrin (profil sayfası bunu okur) ---- */
function publish(s) {
  const t = TROPHIES.find(x => x.id === s.vitrin.trophy);
  store.set('vitrin', {badges: s.vitrin.badges.map(achById).filter(Boolean).map(a => ({ic: a.ic, n: a.n, r: a.r})), trophy: t ? {ic: t.ic, n: t.n, rank: t.rank} : null, title: PROFILE.title, games: s.vitrin.games || []});
}

/* ---- Alt menü ---- */
const BNAV = [
  ['Başarılar', '🏅', [['basari-merkezi.html', 'Başarı Merkezi', 'merkez'], ['rozetlerim.html', 'Rozetlerim', 'rozet'], ['gizli-basarilar.html', 'Gizli Başarılar', 'gizli'], ['unvanlar.html', 'Unvanlar', 'unvan'], ['basari-gecmisi.html', 'Geçmiş', 'gecmis']]],
  ['Koleksiyon', '💎', [['kupalarim.html', 'Kupalarım', 'kupa'], ['oyun-pasaportum.html', 'Oyun Pasaportum', 'pasaport'], ['oyun-muzem.html', 'Oyun Müzem', 'muze'], ['koleksiyon-parcalari.html', 'Koleksiyon Parçaları', 'parca']]],
  ['Vitrin', '🖼️', [['oyuncu-vitrini.html', 'Oyuncu Vitrini', 'vitrin']]],
  ['Akademi', '🎓', [['oyun-akademisi.html', 'Oyun Akademisi', 'akademi'], ['sertifikalarim.html', 'Sertifikalarım', 'sertifika']]]
];
function aRefresh() {
  const el = document.getElementById('bNav');
  if (el) {
    const cur = document.body.dataset.b, grp = BNAV.find(g => g[2].some(x => x[2] === cur)) || BNAV[0];
    const wait = ACH.filter(a => A.earned[a.id] && !Q.claims['basari:' + a.id]).length, earned = Object.keys(A.earned).length;
    el.innerHTML = `<div class="acct-top">${BNAV.map(g => `<a href="${g[2][0][0]}" class="${g === grp ? 'on' : ''}">${g[1]} ${g[0]}${g === BNAV[0] && wait ? ` <span class="pill red">${wait}</span>` : ''}</a>`).join('')}</div>`
      + (grp[2].length > 1 ? `<div class="acct-sub">${grp[2].map(x => `<a href="${x[0]}" class="${x[2] === cur ? 'on' : ''}">${x[1]}</a>`).join('')}</div>` : '')
      + `<div class="wres"><span>🏅 <b>${earned}/${ACH.length}</b> başarı</span><span>🏆 <b>${TROPHIES.filter(trophyOk).length}</b> kupa</span><span>🛂 <b>${Object.keys(A.stamps).length}/${Object.keys(GENRE).length}</b> damga</span><span>👑 <b>${esc(PROFILE.title)}</b></span><span>🎁 <b>${wait}</b> ödül bekliyor</span></div>`;
    if (!SESSION && !document.querySelector('.guest-note')) el.insertAdjacentHTML('afterend', `<div class="note guest-note">👋 Giriş yapmadın, <b>örnek bir oyuncunun başarıları</b> gösteriliyor. Değişiklikler yalnız bu tarayıcıda saklanır. <a href="giris.html?next=${location.pathname.split('/').pop()}" style="color:var(--cyan);font-weight:800">Giriş yap</a> · <a href="uye-ol.html" style="color:var(--cyan);font-weight:800">Ücretsiz üye ol</a></div>`);
  }
  const w = document.querySelectorAll('.topbar .wallet'); if (w[0]) w[0].firstChild.textContent = '🪙 ' + fmt(W.res.coin) + ' '; if (w[1]) w[1].firstChild.textContent = '💎 ' + fmt(W.res.gem) + ' ';
  if (typeof draw === 'function') draw();
}
// Görev motorunun yenilemesi de bu sayfaları yeniden çizer
qRefresh = aRefresh;
aSync();
document.addEventListener('click', e => { const b = e.target.closest('[data-ach]'); if (b) achClaim(b.dataset.ach); });
