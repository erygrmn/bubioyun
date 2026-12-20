/* ============================================================
   Oyun Dünyası – Görev ve meydan okuma (ekran 066–080) ortak motoru
   NOT: Statik önyüz. Gerçek sistemde görev motoru sunucuda çalışır:
   oyun SDK'sından gelen doğrulanmış olayları (oturum, bölüm, skor) sunucu
   takvimine göre dönemlere ayırır, her dönem için tekil görev örneği açar
   (anahtar: görev@dönem) ve ödülü tek seferlik kayıtla verir.
   Burada aynı kurallar tarayıcıda (localStorage) taklit edilir:
   - olaylar: örnek (seed'li) oturumlar + oyun sonuç ekranından gelen gerçek sonuçlar (qEvents)
   - her işlem güncel durumu yeniden okur, sürüm (rev) farklıysa reddedilir
   Olay biçimi (qEvents): {id, t, g, min, lv, fin, top3, rec, score, time, ok, src}
   ============================================================ */
const Q_KEY = 'quests', QE_KEY = 'qEvents';
const pad2 = n => String(n).padStart(2, '0');
const D0 = t => { const d = new Date(t); d.setHours(0, 0, 0, 0); return +d; };
const addD = (t, n) => { const d = new Date(t); d.setDate(d.getDate() + n); return +d; };
const dKey = t => { const d = new Date(t); return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`; };
const pKey = k => { const [y, m, d] = k.split('-').map(Number); return +new Date(y, m - 1, d || 1); };
const wStart = t => addD(D0(t), -((new Date(t).getDay() + 6) % 7));
const mStart = t => { const d = new Date(t); return +new Date(d.getFullYear(), d.getMonth(), 1); };
const fmtDay = t => new Date(t).toLocaleDateString('tr-TR', {day: 'numeric', month: 'short'});
const qLeft = ms => { if (ms <= 0) return 'bitti'; const m = Math.floor(ms / 6e4), d = Math.floor(m / 1440), h = Math.floor(m % 1440 / 60); return d ? `${d} gün ${h} sa` : h ? `${h} sa ${m % 60} dk` : `${Math.max(1, m)} dk`; };

/* ---- Sezonlar: 4 haftalık döngü, Sezon 8 = 10 Aralık 2026 ---- */
const SEASON0 = +new Date(2026, 11, 10), SEASON_DAYS = 28, SEASON_NO0 = 8, SEASON_GRACE = 7 * DAY;
const SEASON_NAMES = ['Oyun Olimpiyatları', 'Kış Kupası', 'Bahar Şenliği', 'Hız Festivali', 'Bulmaca Ayı', 'Macera Sezonu'];
function seasonByNo(no) { const i = no - SEASON_NO0, from = addD(SEASON0, i * SEASON_DAYS); return {no, n: SEASON_NAMES[((i % 6) + 6) % 6], from, to: addD(from, SEASON_DAYS)}; }
const seasonOf = t => seasonByNo(SEASON_NO0 + Math.floor((D0(t) - SEASON0) / (SEASON_DAYS * DAY)));

/* ---- Dönemler (sunucu takvimi) ---- */
const PER = {
  d: {n: 'Günlük', ic: '📅', page: 'gunluk-gorevler.html', key: t => dKey(t), range: k => { const f = pKey(k); return [f, addD(f, 1)]; }, label: k => fmtDay(pKey(k))},
  w: {n: 'Haftalık', ic: '🗓️', page: 'haftalik-gorevler.html', key: t => dKey(wStart(t)), range: k => { const f = pKey(k); return [f, addD(f, 7)]; }, label: k => `${fmtDay(pKey(k))} – ${fmtDay(addD(pKey(k), 6))}`},
  m: {n: 'Aylık', ic: '📆', page: 'aylik-gorevler.html', key: t => dKey(mStart(t)).slice(0, 7), range: k => { const f = pKey(k); const d = new Date(f); return [f, +new Date(d.getFullYear(), d.getMonth() + 1, 1)]; }, label: k => new Date(pKey(k)).toLocaleDateString('tr-TR', {month: 'long', year: 'numeric'})},
  s: {n: 'Sezon', ic: '🏆', page: 'sezon-gorevleri.html', key: t => 'S' + seasonOf(t).no, range: k => { const s = seasonByNo(+k.slice(1)); return [s.from, s.to]; }, label: k => `Sezon ${k.slice(1)}`}
};

/* ---- Ölçütler: görev motoru doğrulanmış olaylardan bunları sayar ---- */
const sum = (L, f) => L.reduce((a, e) => a + (e[f] || 0), 0);
const METRIC = {
  plays: {u: 'oturum', f: L => L.length},
  games: {u: 'farklı oyun', f: L => new Set(L.map(e => e.g)).size},
  cats: {u: 'kategori', f: L => new Set(L.map(e => byId(e.g).g)).size},
  levels: {u: 'bölüm', f: L => sum(L, 'lv')},
  fin: {u: 'bitirme', f: L => sum(L, 'fin')},
  top3: {u: 'ilk 3', f: L => sum(L, 'top3')},
  rec: {u: 'rekor', f: L => sum(L, 'rec')},
  min: {u: 'dk', f: L => sum(L, 'min')}
};

/* ---- Görev tanımları ----
   per: dönem, m: ölçüt, tgt: hedef, cat: yalnız bu kategori, rw: ödül, v: görev sürümü, pre: ön koşul ({lv} seviye / {q} aynı dönemde alınmış görev) */
const QDEF = [
  {id: 'd1', per: 'd', ic: '🎮', n: '3 farklı oyun oyna', m: 'games', tgt: 3, rw: {xp: 50, coin: 60}},
  {id: 'd2', per: 'd', ic: '🏆', n: '10 bölüm tamamla', m: 'levels', tgt: 10, rw: {xp: 100, coin: 80}},
  {id: 'd3', per: 'd', ic: '🏁', n: 'Bir yarış oyununda ilk 3’e gir', m: 'top3', cat: 'Yarış', tgt: 1, rw: {xp: 80, coin: 100}},
  {id: 'd4', per: 'd', ic: '🧩', n: '15 dakika bulmaca oyna', m: 'min', cat: 'Bulmaca', tgt: 15, rw: {xp: 40, coin: 50}},
  {id: 'd5', per: 'd', ic: '🎯', n: 'Kendi rekorunu kır', m: 'rec', tgt: 1, rw: {xp: 75, coin: 120}},
  {id: 'd6', per: 'd', ic: '⏱️', n: '45 dakika oyun oyna', m: 'min', tgt: 45, rw: {xp: 60, coin: 70}},
  {id: 'w1', per: 'w', ic: '🌈', n: '5 farklı kategoride oyun oyna', m: 'cats', tgt: 5, rw: {xp: 150, coin: 300}, v: 2},
  {id: 'w2', per: 'w', ic: '📚', n: '40 bölüm tamamla', m: 'levels', tgt: 40, rw: {xp: 150, coin: 250}},
  {id: 'w3', per: 'w', ic: '✅', n: '3 oyunu sonuna kadar bitir', m: 'fin', tgt: 3, rw: {xp: 200, coin: 300, gem: 5}},
  {id: 'w4', per: 'w', ic: '🏎️', n: 'Yarış oyunlarında 3 kez ilk 3’e gir', m: 'top3', cat: 'Yarış', tgt: 3, rw: {xp: 180, coin: 350}},
  {id: 'w5', per: 'w', ic: '🧠', n: '45 dakika bulmaca oyna', m: 'min', cat: 'Bulmaca', tgt: 45, rw: {xp: 120, coin: 200}},
  {id: 'm1', per: 'm', ic: '🗺️', n: '20 farklı oyun keşfet', m: 'games', tgt: 20, rw: {xp: 500, coin: 1000, gem: 20}},
  {id: 'm2', per: 'm', ic: '📈', n: '150 bölüm tamamla', m: 'levels', tgt: 150, rw: {xp: 600, coin: 1200}},
  {id: 'm3', per: 'm', ic: '🏅', n: '10 oyunu bitir', m: 'fin', tgt: 10, rw: {xp: 600, coin: 1000, gem: 25}},
  {id: 'm4', per: 'm', ic: '⌛', n: '600 dakika oyun oyna', m: 'min', tgt: 600, rw: {xp: 400, coin: 900}},
  {id: 'm5', per: 'm', ic: '💥', n: '8 kişisel rekor kır', m: 'rec', tgt: 8, rw: {xp: 700, coin: 1500, gem: 30}, pre: {q: 'm3'}},
  {id: 's1', per: 's', ic: '🌍', n: '25 farklı oyun oyna', m: 'games', tgt: 25, rw: {xp: 1500, coin: 3000, gem: 50}},
  {id: 's2', per: 's', ic: '🎨', n: '10 farklı kategoride oyna', m: 'cats', tgt: 10, rw: {xp: 1200, coin: 2500, gem: 40}},
  {id: 's3', per: 's', ic: '🧗', n: '300 bölüm tamamla', m: 'levels', tgt: 300, rw: {xp: 1500, coin: 3000}},
  {id: 's4', per: 's', ic: '🥇', n: 'Yarışlarda 15 kez ilk 3’e gir', m: 'top3', cat: 'Yarış', tgt: 15, rw: {xp: 1300, coin: 2800, gem: 40}},
  {id: 's5', per: 's', ic: '🔥', n: '20 kişisel rekor kır', m: 'rec', tgt: 20, rw: {xp: 2000, coin: 4000, gem: 60}, pre: {lv: 20}},
  {id: 's6', per: 's', ic: '👑', n: '40 oyunu bitir', m: 'fin', tgt: 40, rw: {xp: 2500, coin: 5000, gem: 100}, pre: {lv: 30}}
];
const qdef = id => QDEF.find(d => d.id === id);
const rwTxt = rw => [rw.xp && `⚡ ${fmt(rw.xp)} XP`, rw.coin && `🪙 ${fmt(rw.coin)}`, rw.gem && `💎 ${fmt(rw.gem)}`, rw.item].filter(Boolean).join(' · ') || '—';
const catGames = cat => GAMES.filter(g => !cat || g.g === cat).sort((a, b) => b.r - a.r || b.v - a.v);
const goHref = def => def.g ? `oyun-detay.html?id=${def.g}` : def.cat ? `kategori.html?k=${encodeURIComponent(def.cat)}` : 'oyunlar.html';

/* ---- Doğrulanmış olaylar ---- */
function seedEvents() {
  if (FRESH) return [];
  const out = [], today = D0(Date.now()), now = Date.now();
  for (let i = 75; i >= 0; i--) {
    const day = addD(today, -i), r = rng(9000 + Math.round(day / DAY)), n = 1 + Math.floor(r() * 3);
    for (let j = 0; j < n; j++) {
      const g = PLAYED[Math.floor(r() * PLAYED.length)], t = day + (8 + Math.floor(r() * 15)) * HOUR + Math.floor(r() * 60) * 6e4;
      const e = {id: `S-${dKey(day)}-${j}`, t, g: g.id, min: 3 + Math.floor(r() * Math.max(6, g.t * 1.5)), lv: Math.floor(r() * 4),
        fin: r() < .25 ? 1 : 0, top3: (g.mp || g.two || g.g === 'Yarış') && r() < .35 ? 1 : 0, rec: r() < .08 ? 1 : 0, score: 20000 + Math.floor(r() * 480000), ok: true, src: 'Oyun oturumu'};
      if (t <= now) out.push(e);
    }
  }
  // Örnek ret: imzası doğrulanamayan oturum sayılmaz
  const y = addD(today, -1) + 21 * HOUR;
  out.push({id: `X-${dKey(y)}`, t: y, g: 1, min: 2, lv: 9, fin: 1, top3: 1, rec: 1, score: 999999, ok: false, src: 'Oyun oturumu', why: 'Oturum doğrulanamadı (SDK imzası eşleşmedi)'});
  return out;
}
const EVENTS = [...seedEvents(), ...store.get(QE_KEY, [])].sort((a, b) => a.t - b.t);
const VALID = EVENTS.filter(e => e.ok);
const evIn = (from, to, f) => VALID.filter(e => e.t >= from && e.t < to && (!f || f(e)));
const defFilter = def => e => (!def.cat || byId(e.g).g === def.cat) && (!def.g || e.g === def.g);
const progOf = (def, from, to) => METRIC[def.m].f(evIn(from, Math.min(to, Date.now()), defFilter(def)));
// Hedefe ulaşılan an (olaylar sırayla yürütülür)
function doneAt(def, from, to) {
  const L = evIn(from, Math.min(to, Date.now()), defFilter(def)), acc = [];
  for (const e of L) { acc.push(e); if (METRIC[def.m].f(acc) >= def.tgt) return e.t; }
  return null;
}
/* Oyun sonuç ekranı gibi yerlerden doğrulanmış olay ekler (aynı id ikinci kez yazılmaz) */
function qEvent(e) { const L = store.get(QE_KEY, []); if (L.some(x => x.id === e.id)) return false; L.push(Object.assign({ok: true, t: Date.now()}, e)); store.set(QE_KEY, L.slice(-300)); return true; }

/* ---- Durum (sunucuda oyuncu görev kaydı) ---- */
function qDefault() {
  const s = {v: 1, rev: 1, claims: {}, pin: {}, track: ['w3', 'm1'], focus: {}, chains: {}, mara: {}, myst: {}, hunt: {}, rh: {}, comm: {}, custom: [], chal: {}};
  if (FRESH) { s.track = []; return s; }
  const now = Date.now();
  s.chains.c1 = {start: now - 30 * DAY, claims: []};
  s.hunt = {[huntOf(now).id]: {p1: now - 6 * DAY, p2: now - 3 * DAY}};
  s.custom = [{id: 'K-2401', g: 9, tgt: 380000, days: 3, at: now - 2 * DAY, to: now + DAY, msg: 'Bu skoru geçen akşam yemeğini ısmarlar 😄', inv: ['GeceKurtları', 'TurboAli', 'PixelPrenses']}];
  return s;
}
function qLoad() { const d = qDefault(), s = store.get(Q_KEY, null); return s && s.v === 1 ? Object.assign(d, s) : d; }
let Q = qLoad();

/* İşlem: yeniden oku → sürüm kontrol → uygula → kaydet. Hata olursa hiçbir şey yazılmaz. */
function qTx(fn, okMsg) {
  const cur = store.get(Q_KEY, null);
  if (cur && cur.rev !== Q.rev) { Q = qLoad(); toast('⚠️ Görevlerin başka bir sekmede değişti. Güncel hali yüklendi, tekrar dene.'); qRefresh(); return false; }
  const s = JSON.parse(JSON.stringify(Q));
  try { fn(s); } catch (e) { toast('✖ ' + e.message); qRefresh(); return false; }
  s.rev++; store.set(Q_KEY, s); Q = s;
  if (okMsg) toast(okMsg);
  qRefresh(); return true;
}
/* Ödül: XP profile, coin/elmas dünya cüzdanına (tek kaynak) yazılır */
function qCredit(rw, why) {
  if ((rw.coin || rw.gem) && typeof wTx === 'function') {
    const ok = wTx(s => { s.res.coin += rw.coin || 0; s.res.gem += rw.gem || 0; wlog(s, 'Görev', why, {coin: rw.coin || 0, gem: rw.gem || 0}); });
    if (!ok) throw new Error('Cüzdan güncellenemedi, tekrar dene');
  }
  if (rw.xp) saveProfile({xp: PROFILE.xp + rw.xp});
}

/* ---- Görev örneği (görev@dönem) ---- */
function qInst(def, k) {
  const P = PER[def.per]; k = k || P.key(Date.now());
  const [from, to] = P.range(k), now = Date.now(), key = `${def.id}@${k}`;
  const c = Math.min(def.tgt, progOf(def, from, to)), ok = c >= def.tgt, claim = Q.claims[key];
  const focus = def.per === 'm' && Q.focus[k] === def.id;
  const rw = focus ? Object.fromEntries(Object.entries(def.rw).map(([a, v]) => [a, Math.round(v * 1.5)])) : def.rw;
  const deadline = to + (def.per === 's' ? SEASON_GRACE : 0);
  let lock = null;
  if (def.pre && def.pre.lv && LV.level < def.pre.lv) lock = `Seviye ${def.pre.lv} gerekli (sen ${LV.level})`;
  if (def.pre && def.pre.q && !Q.claims[`${def.pre.q}@${k}`]) lock = `Önce “${qdef(def.pre.q).n}” görevinin ödülünü al`;
  const ver = Q.pin[key] || def.v || 1;
  return {def, key, k, from, to, c, ok, claim, focus, rw, lock, ver, active: now >= from && now < to, ended: now >= to,
    claimable: ok && !claim && !lock && now < deadline, expired: !claim && now >= deadline, left: to - now, deadline, at: claim ? claim.at : ok ? doneAt(def, from, to) : null};
}
const qList = (per, k) => QDEF.filter(d => d.per === per).map(d => qInst(d, k));
const qAll = () => ['d', 'w', 'm', 's'].flatMap(p => qList(p));
const qClaimable = () => qAll().filter(i => i.claimable);
function qInstByKey(key) { const [id, k] = String(key).split('@'), d = qdef(id); return d && k ? qInst(d, k) : d ? qInst(d) : null; }
/* Haftalık görev sürümü hafta başında sabitlenir: görüntülenen sürüm kaydedilir */
function qPin(list) { const add = list.filter(i => i.def.per === 'w' && !Q.pin[i.key]); if (!add.length) return; const s = store.get(Q_KEY, Q); s.pin = s.pin || {}; add.forEach(i => s.pin[i.key] = i.def.v || 1); if (s.rev === Q.rev) { store.set(Q_KEY, s); Q.pin = s.pin; } }

function qClaim(key) {
  const I = qInstByKey(key); if (!I) return;
  const why = `${PER[I.def.per].n} görev: ${I.def.n}`;
  qTx(s => {
    if (s.claims[I.key]) throw new Error('Bu görevin ödülü zaten alındı');
    if (I.lock) throw new Error(I.lock);
    if (!I.ok) throw new Error('Görev şartı henüz sağlanmadı');
    if (Date.now() >= I.deadline) throw new Error('Ödül talep süresi doldu');
    qCredit(I.rw, why);
    s.claims[I.key] = {at: Date.now(), rw: I.rw, n: I.def.n, ic: I.def.ic, type: PER[I.def.per].n, href: `gorev-detay.html?i=${encodeURIComponent(I.key)}`};
  }, `🎁 ${I.def.n}: ${rwTxt(I.rw)}`);
}
function qClaimAll() {
  const L = qClaimable(); if (!L.length) return toast('Alınmayı bekleyen ödül yok');
  const tot = {}; L.forEach(i => Object.entries(i.rw).forEach(([k, v]) => tot[k] = (tot[k] || 0) + v));
  qTx(s => { L.forEach(I => { if (s.claims[I.key]) return; s.claims[I.key] = {at: Date.now(), rw: I.rw, n: I.def.n, ic: I.def.ic, type: PER[I.def.per].n, href: `gorev-detay.html?i=${encodeURIComponent(I.key)}`}; }); qCredit(tot, `${L.length} görev ödülü toplu alındı`); }, `🎁 ${L.length} ödül alındı: ${rwTxt(tot)}`);
}
/* Görev dışı ödüller (zincir, maraton, meydan okuma…): tek seferlik kayıt anahtarıyla verilir.
   check(s) işlem içinde şartı yeniden doğrular ve gerekirse durumu günceller. */
function qGive(key, meta, check) {
  return qTx(s => {
    if (s.claims[key]) throw new Error('Bu ödül zaten alındı');
    if (check) check(s);
    qCredit(meta.rw, meta.n);
    s.claims[key] = Object.assign({at: Date.now()}, meta);
  }, `🎁 ${meta.n}: ${rwTxt(meta.rw)}`);
}
const qTrack = id => qTx(s => { s.track = s.track.includes(id) ? s.track.filter(x => x !== id) : [...s.track, id].slice(-6); }, Q.track.includes(id) ? 'Takipten çıkarıldı' : '⭐ Takibe alındı, Görev Merkezi’nde görünecek');

/* ---- Görev kartı ---- */
function qCard(I, o = {}) {
  const d = I.def, pct = Math.round(I.c / d.tgt * 100), tracked = Q.track.includes(d.id);
  const btn = I.claim ? '<span class="green" style="font-weight:800">✔ Ödül alındı</span>'
    : I.claimable ? `<button class="btn btn-primary btn-sm" data-claim="${I.key}">🎁 Ödülü al</button>`
    : I.expired ? '<span class="muted" style="font-weight:800">⌛ Süresi doldu</span>'
    : I.lock ? '<span class="muted" style="font-weight:800">🔒 Kilitli</span>'
    : `<a class="btn btn-ghost btn-sm" href="${goHref(d)}">Göreve git ›</a>`;
  return `<div class="wcard ${I.claim ? '' : I.ok && !I.lock ? 'on' : ''} ${I.lock ? 'locked' : ''}">
    <div class="qhead"><span class="ic">${d.ic}</span>${I.focus ? '<span class="tag">🎯 Odak ×1,5</span>' : ''}<button type="button" class="qstar ${tracked ? 'on' : ''}" data-track="${d.id}" aria-pressed="${tracked}" title="${tracked ? 'Takipten çıkar' : 'Takip et'}">${tracked ? '★' : '☆'}</button></div>
    <h4>${d.n}</h4><p>${o.per ? PER[d.per].n + ' · ' : ''}${I.active ? '⏳ ' + qLeft(I.left) : I.ended ? 'Dönem bitti' : 'Başlamadı'}${d.cat ? ' · ' + d.cat : ''}</p>
    <div class="prog"><i style="width:${pct}%"></i></div><p><b>${fmt(I.c)}/${fmt(d.tgt)}</b> ${METRIC[d.m].u} · Ödül: ${rwTxt(I.rw)}</p>
    ${I.lock && !I.claim ? `<p class="qlock">🔒 ${I.lock}</p>` : ''}
    <div class="foot">${btn}<a class="btn btn-ghost btn-sm" href="gorev-detay.html?i=${encodeURIComponent(I.key)}">Detay ›</a></div></div>`;
}

/* ---- Görev zincirleri (072): adım ancak önceki adım doğrulanıp ödülü alınınca açılır ---- */
const CHAINS = [
  {id: 'c1', ic: '🏎️', n: 'Hız Ustası Yolu', desc: 'Dört yarış oyununda sırayla ustalaş.', rw: {xp: 600, coin: 1500, gem: 30, item: '🏁 Hız Ustası rozeti'}, steps: [
    {g: 1, m: 'plays', tgt: 1, n: 'Şehir Yarışı 3D’de bir yarışa katıl', rw: {xp: 50, coin: 100}},
    {g: 5, m: 'levels', tgt: 2, n: 'Moto Yarış Pro’da 2 bölüm geç', rw: {xp: 80, coin: 150}},
    {g: 29, m: 'plays', tgt: 2, n: 'Drift Ustası’nda 2 oturum oyna', rw: {xp: 100, coin: 200}},
    {g: 30, m: 'top3', tgt: 1, n: 'Formula Yarışı’nda ilk 3’e gir', rw: {xp: 150, coin: 300, gem: 10}}]},
  {id: 'c2', ic: '🧠', n: 'Zihin Turu', desc: 'Bulmaca ve zeka oyunlarını birbirine bağlayan yolculuk.', rw: {xp: 500, coin: 1200, gem: 25, item: '🧩 Bilge rozeti'}, steps: [
    {g: 26, m: 'plays', tgt: 1, n: 'Hafıza Oyunu’nu dene', rw: {xp: 40, coin: 80}},
    {g: 12, m: 'levels', tgt: 3, n: 'Zeka Testi’nde 3 bölüm geç', rw: {xp: 70, coin: 120}},
    {g: 8, m: 'fin', tgt: 1, n: 'Kaçış Odası’nı bitir', rw: {xp: 120, coin: 250}},
    {g: 22, m: 'min', tgt: 15, n: 'Kelime Avı’nda 15 dakika oyna', rw: {xp: 90, coin: 150}},
    {g: 40, m: 'plays', tgt: 1, n: 'Satranç Ustası’nda bir maç oyna', rw: {xp: 120, coin: 300, gem: 10}}]},
  {id: 'c3', ic: '🧭', n: 'Kaşifin Rotası', desc: 'Macera oyunlarında adadan uzaya uzanan rota.', rw: {xp: 450, coin: 1000, gem: 20, item: '🧭 Kaşif rozeti'}, steps: [
    {g: 10, m: 'levels', tgt: 2, n: 'Orman Macerası’nda 2 bölüm geç', rw: {xp: 50, coin: 100}},
    {g: 4, m: 'min', tgt: 20, n: 'Ada Hayatta Kalma’da 20 dakika dayan', rw: {xp: 80, coin: 150}},
    {g: 14, m: 'fin', tgt: 1, n: 'Uzay Kaşifi’ni bitir', rw: {xp: 150, coin: 300, gem: 10}}]}
];
function stepDone(st, from) { const L = VALID.filter(e => e.t >= from && e.g === st.g), acc = []; for (const e of L) { acc.push(e); if (METRIC[st.m].f(acc) >= st.tgt) return e.t; } return null; }
function chainState(c) {
  const S = Q.chains[c.id]; if (!S) return {joined: false, steps: c.steps.map((st, i) => ({st, i, state: 'locked', c: 0}))};
  let from = S.start, open = true;
  const steps = c.steps.map((st, i) => {
    if (!open) return {st, i, state: 'locked', c: 0};
    const claimed = S.claims[i];
    const L = VALID.filter(e => e.t >= from && e.g === st.g), c0 = Math.min(st.tgt, METRIC[st.m].f(L));
    const r = {st, i, from, c: c0, state: claimed ? 'claimed' : c0 >= st.tgt ? 'ready' : 'active', at: claimed};
    if (claimed) from = claimed; else open = false;
    return r;
  });
  const done = S.claims.length === c.steps.length;
  return {joined: true, start: S.start, steps, done, final: S.final};
}

// Örnek zincir: geçmiş adımlar doğrulandıkça ödülleri alınmış sayılır (yalnız ilk açılışta)
if (!store.get(Q_KEY, null) && Q.chains.c1) {
  const c = CHAINS[0]; let from = Q.chains.c1.start;
  for (let i = 0; i < 2; i++) { const t = stepDone(c.steps[i], from); if (!t) break; from = t + 30 * 6e4; if (from > Date.now()) break; Q.chains.c1.claims.push(from); }
}

/* ---- Hazine avı (076): her ay yeni av; parça olayı doğrulanır, bir parça bir kez kazanılır ---- */
function huntOf(t) {
  const k = dKey(mStart(t)).slice(0, 7), [from, to] = PER.m.range(k);
  return {id: 'H' + k, k, from, to, n: 'Kayıp Korsan Haritası', rw: {xp: 400, coin: 800, gem: 20, item: '🗺️ Korsan Haritası koleksiyon parçası'}, pieces: [
    {id: 'p1', ic: '🧭', n: 'Pusula', clue: 'Denizcilerin yolunu bulduğu yerde başla: bir macera oyununda 2 bölüm geç.', f: e => byId(e.g).g === 'Macera' && e.lv >= 2},
    {id: 'p2', ic: '📜', n: 'Yırtık Harita', clue: 'Zihnini zorla: bir bulmaca oyununu sonuna kadar bitir.', f: e => byId(e.g).g === 'Bulmaca' && e.fin},
    {id: 'p3', ic: '🔑', n: 'Paslı Anahtar', clue: 'Hız tutkunları bilir: bir yarışta ilk 3’e gir.', f: e => byId(e.g).g === 'Yarış' && e.top3},
    {id: 'p4', ic: '🌙', n: 'Ay Taşı', clue: 'Gece yarısına yakın parlar: saat 22:00’den sonra bir oyun oturumu tamamla.', f: e => new Date(e.t).getHours() >= 22},
    {id: 'p5', ic: '⚓', n: 'Altın Çapa', clue: 'Uzun soluklu bir yolculuk: tek oturumda 25 dakikadan fazla oyna.', f: e => e.min >= 25},
    {id: 'p6', ic: '💰', n: 'Hazine Sandığı', clue: 'Son parça ustalara: herhangi bir oyunda kişisel rekor kır.', f: e => e.rec}]};
}

/* ---- Günün meydan okuması (073): herkes için aynı oyun, aynı kural, aynı dönem ---- */
const CHAL_POOL = [1, 5, 28, 29, 30, 32, 33, 44, 45, 46];
function chalOf(t) {
  const k = dKey(t), [from, to] = PER.d.range(k), g = byId(CHAL_POOL[Math.round(D0(t) / DAY) % CHAL_POOL.length]);
  const r = rng(Math.round(D0(t) / DAY)), board = ['TurboTR', 'RaceMaster', 'SpeedX', 'DriftQueen', 'NightWolf', 'PixelKing', 'Legend34', 'GeceKurtları', 'TurboAli', 'Zeynep_07']
    .map(n => ({n, score: 300000 + Math.floor(r() * 180000)})).sort((a, b) => b.score - a.score);
  return {k, from, to, g, tgt: 400000, tries: 3, rw: {xp: 120, coin: 250}, top: {xp: 300, coin: 600, gem: 15}, board, players: 4000 + Math.floor(r() * 9000)};
}

/* ---- Oyun maratonu (074): haftalık 5 oyunluk sıra ---- */
function maraOf(t) {
  const k = dKey(wStart(t)), [from, to] = PER.w.range(k), r = rng(Math.round(pKey(k) / DAY) + 31), pool = [...GAMES].filter(g => g.t <= 12), ids = [];
  while (ids.length < 5) { const g = pool[Math.floor(r() * pool.length)]; if (!ids.includes(g.id)) ids.push(g.id); }
  return {k, from, to, games: ids, rw: {xp: 500, coin: 1200, gem: 20}};
}
function maraState(M) {
  const S = Q.mara[M.k]; if (!S) return {joined: false, done: 0, steps: M.games.map(g => ({g, at: null}))};
  let from = S.start; const steps = [];
  for (const g of M.games) { const e = from == null ? null : VALID.find(x => x.g === g && x.fin && x.t >= from && x.t < M.to); steps.push({g, at: e ? e.t : null, ev: e}); from = e ? e.t : null; }
  return {joined: true, start: S.start, steps, done: steps.filter(s => s.at).length, claimed: S.claimed};
}

/* ---- Gizemli oyun (075): uygun yaş ve cihaz havuzundan günlük seçim ---- */
const MOBILE = matchMedia('(pointer:coarse)').matches || /Android|iPhone|iPad/i.test(navigator.userAgent);
function mystPool() {
  const age = new Date().getFullYear() - (PROFILE.birthYear || 2004), lim = PROFILE.parental && PROFILE.parental.enabled ? Math.min(age, +PROFILE.parental.ageLimit || age) : age;
  return {age: lim, device: MOBILE ? 'Mobil' : 'Masaüstü', games: GAMES.filter(g => g.age <= lim && (MOBILE ? g.mobile : g.desktop))};
}
function mystOf(t) { const k = dKey(t), P = mystPool(), r = rng(Math.round(D0(t) / DAY) * 7 + 3); return {k, pool: P, g: P.games.length ? P.games[Math.floor(r() * P.games.length)] : null, rw: {xp: 90, coin: 150}}; }

/* ---- Topluluk hedefleri (078): tekil katkılar toplanır; ödül eşiği + asgari katkı ---- */
function commGoals(t) {
  const now = Date.now(), wk = dKey(wStart(t)), [wf, wt] = PER.w.range(wk), mk = PER.m.key(t), [mf, mt] = PER.m.range(mk);
  const base = (from, to, total, curve) => Math.round(total * Math.min(1, Math.pow(Math.max(0, now - from) / (to - from), curve)));
  return [
    {id: 'g1@' + wk, ic: '📚', n: 'Topluluk 2 milyon bölüm geçsin', m: 'levels', from: wf, to: wt, goal: 2000000, all: base(wf, wt, 2300000, .9), min: 10, unit: 'bölüm',
      tiers: [[25, {coin: 100}], [50, {coin: 200}], [75, {xp: 150, coin: 300}], [100, {xp: 300, coin: 500, gem: 10}]]},
    {id: 'g2@' + mk, ic: '🏁', n: 'Yarış Haftaları: 500 bin ilk 3', m: 'top3', cat: 'Yarış', from: mf, to: mt, goal: 500000, all: base(mf, mt, 430000, 1.1), min: 3, unit: 'ilk 3',
      tiers: [[25, {coin: 150}], [50, {xp: 100, coin: 250}], [75, {xp: 200, coin: 400}], [100, {xp: 400, coin: 800, gem: 20, item: '🏎️ Topluluk aracı'}]]},
    {id: 'g3@' + wk, ic: '🌳', n: 'Ağaç dikme kampanyası: 1 milyon dakika oyun', m: 'min', from: wf, to: wt, goal: 1000000, all: base(wf, wt, 760000, 1), min: 60, unit: 'dk',
      tiers: [[50, {coin: 200}], [100, {xp: 250, coin: 400, item: '🌳 Dekorasyon: Ulu Çınar'}]]}
  ].map(G => { const mine = METRIC[G.m].f(evIn(G.from, Math.min(G.to, now), e => !G.cat || byId(e.g).g === G.cat)); const total = G.all + mine; return Object.assign(G, {mine, total, pct: Math.min(100, Math.floor(total / G.goal * 100)), eligible: mine >= G.min, ended: now >= G.to}); });
}

/* ---- Rekor avcısı (077): oyun kuralına göre karşılaştırma ---- */
const TIMED = g => ['Yarış', 'Spor', 'Beceri'].includes(byId(g).g);
const better = (g, a, b) => TIMED(g) ? a < b : a > b; // süreli oyunda düşük süre, diğerlerinde yüksek skor kazanır

/* ---- Arkadaşlar (079): görev daveti izinleri ---- */
const QFRIENDS = [['GeceKurtları', 'all', '🦊'], ['PixelPrenses', 'friends', '🐼'], ['TurboAli', 'all', '🐯'], ['BulmacaUstası', 'friends', '🐸'], ['YarışKralı', 'off', '🦄'], ['GameMaster', 'all', '🐙'], ['Legend34', 'friends', '🐻'], ['NightWolf', 'off', '🐲']];

/* ---- Alt menü ---- */
const QNAV = [
  ['Görevler', '🎯', [['gorev-merkezi.html', 'Merkez', 'merkez'], ['gunluk-gorevler.html', 'Günlük', 'gunluk'], ['haftalik-gorevler.html', 'Haftalık', 'haftalik'], ['aylik-gorevler.html', 'Aylık', 'aylik'], ['sezon-gorevleri.html', 'Sezon', 'sezon']]],
  ['Meydan Okumalar', '⚔️', [['gunun-meydan-okumasi.html', 'Günün Meydan Okuması', 'gunun'], ['oyun-maratonu.html', 'Oyun Maratonu', 'maraton'], ['gorev-zincirleri.html', 'Görev Zincirleri', 'zincir'], ['rekor-avcisi.html', 'Rekor Avcısı', 'rekor']]],
  ['Keşif', '🧭', [['gizemli-oyun.html', 'Gizemli Oyun', 'gizemli'], ['hazine-avi.html', 'Hazine Avı', 'hazine']]],
  ['Topluluk', '🤝', [['topluluk-hedefleri.html', 'Topluluk Hedefleri', 'topluluk'], ['gorev-olustur.html', 'Kendi Görevini Oluştur', 'olustur']]],
  ['Geçmiş', '📜', [['tamamlanan-gorevler.html', 'Tamamlanan Görevler', 'gecmis']]]
];
function qRefresh() {
  const el = document.getElementById('qNav');
  if (el) {
    const cur = document.body.dataset.q, grp = QNAV.find(g => g[2].some(x => x[2] === cur)) || QNAV[0], wait = qClaimable().length;
    el.innerHTML = `<div class="acct-top">${QNAV.map(g => `<a href="${g[2][0][0]}" class="${g === grp ? 'on' : ''}">${g[1]} ${g[0]}${g === QNAV[0] && wait ? ` <span class="pill red">${wait}</span>` : ''}</a>`).join('')}</div>`
      + (grp[2].length > 1 ? `<div class="acct-sub">${grp[2].map(x => `<a href="${x[0]}" class="${x[2] === cur ? 'on' : ''}">${x[1]}</a>`).join('')}</div>` : '')
      + `<div class="wres"><span>⚡ <b>${fmt(PROFILE.xp)}</b> XP</span><span>🪙 <b>${fmt(W.res.coin)}</b></span><span>💎 <b>${fmt(W.res.gem)}</b></span><span>🎁 <b>${wait}</b> ödül bekliyor</span><span>🏆 <b>Sezon ${seasonOf(Date.now()).no}</b> · ${qLeft(seasonOf(Date.now()).to - Date.now())}</span></div>`;
    if (!SESSION && !document.querySelector('.guest-note')) el.insertAdjacentHTML('afterend', `<div class="note guest-note">👋 Giriş yapmadın, <b>örnek bir oyuncunun görev listesi</b> gösteriliyor. İlerleme ve ödüller yalnız bu tarayıcıda saklanır. <a href="giris.html?next=${location.pathname.split('/').pop()}" style="color:var(--cyan);font-weight:800">Giriş yap</a> · <a href="uye-ol.html" style="color:var(--cyan);font-weight:800">Ücretsiz üye ol</a></div>`);
  }
  const w = document.querySelectorAll('.topbar .wallet'); if (w[0]) w[0].firstChild.textContent = '🪙 ' + fmt(W.res.coin) + ' '; if (w[1]) w[1].firstChild.textContent = '💎 ' + fmt(W.res.gem) + ' ';
  if (typeof draw === 'function') draw();
}
document.addEventListener('click', e => {
  const c = e.target.closest('[data-claim]'); if (c) { qClaim(c.dataset.claim); return; }
  const t = e.target.closest('[data-track]'); if (t) qTrack(t.dataset.track);
});

/* ---- Ortak küçük görünümler ---- */
const evTxt = e => [e.min && `${e.min} dk`, e.lv && `${e.lv} bölüm`, e.fin && 'bitirdi', e.top3 && 'ilk 3', e.rec && 'rekor', e.score && `skor ${fmt(e.score)}`].filter(Boolean).join(' · ');
const thumbS = g => `<div class="thumb-sm" style="background:${genre(g).bg}">${g.e}</div>`;
const soon = (no, n) => `<span class="muted" title="Bu ekran sonraki modüllerde gelecek">${no} ${n} (yakında)</span>`;
const ringHTML = (pct, b, s, size = 100) => `<div class="ring" style="--p:${pct};width:${size}px;height:${size}px"><div><b>${b}</b><small>${s}</small></div></div>`;
const statsHTML = L => L.map(x => `<div class="big-stat"><span class="ic">${x[0]}</span><div><b>${x[1]}</b><small>${x[2]}</small></div></div>`).join('');
