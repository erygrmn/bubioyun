/* =========================================================
   Oyun Dünyası – Turnuva ve rekabet motoru (ekran 095–112)
   Turnuvalar takvim şablonlarından üretilir; durumlar gerçek saate göre ilerler.
   Katılım, karşılaşma tokenı, skor doğrulama, itiraz, ödül ve kupa kayıtları
   localStorage 'tourn' anahtarında tutulur. Ödüller görev motoru (qGive) ile verilir.
   ========================================================= */
const T_KEY = 'tourn'; // MIN (6e4) world.js'ten gelir
const hashT = s => { let h = 2166136261; for (const c of String(s)) { h ^= c.codePointAt(0); h = Math.imul(h, 16777619); } return h >>> 0; };
const trng = s => rng(hashT(s));
// Skor: sıra, çarpışma ve süreden sunucuda hesaplanır (bolum-sonuc ile aynı taban, süre bonusu eklenir)
const raceScore = (pos, hits, time) => Math.max(100000, 520000 - pos * 18000 - hits * 9000 - Math.round(Math.max(0, (time || 60000) - 60000) / 8));
const beats = (a, b) => !b || a.score > b.score || (a.score === b.score && a.time < b.time);
const bestRun = L => (L || []).filter(r => r.ok !== false).reduce((b, r) => beats(r, b) ? r : b, null);
const pad = n => String(n).padStart(2, '0');
const ymd = d => { d = new Date(d); return d.getFullYear() + pad(d.getMonth() + 1) + pad(d.getDate()); };
const atHM = (d, h, m) => { d = new Date(d); d.setHours(h, m || 0, 0, 0); return d.getTime(); };
const dayStart = d => atHM(d, 0, 0);
const MY_CITY = 'İstanbul';

/* ---- Oyuncu havuzu (simülasyon) ---- */
const CITIES = ['İstanbul', 'Ankara', 'İzmir', 'Bursa', 'Antalya', 'Konya', 'Trabzon', 'Eskişehir', 'Adana', 'Samsun'];
const PNAMES = ['TurboTR', 'RaceMaster', 'SpeedX', 'DriftQueen', 'NightWolf', 'PixelQueen', 'GeceKurtları', 'PixelPrenses', 'TurboAli', 'BulmacaUstası', 'YarışKralı', 'GameMaster', 'Legend34', 'AtlasTR', 'KaptanDeniz', 'ZeynepPro', 'EmreX', 'Mavi06', 'KediKral', 'RoketRüzgar', 'AyşeGG', 'Pars35', 'KartalGöz', 'NovaTR', 'MertCan07', 'Yıldız16', 'SessizNinja', 'ElifQ', 'Bora42', 'Kuzey61', 'DenizAtı', 'ŞimşekMcQ', 'Alpha01', 'Gölge27', 'Fırtına55', 'MiniMaus', 'Kaplan38', 'Lale34', 'Ejder44', 'Usta1903'];
const PAV = ['🦊', '🐼', '🐯', '🐸', '🦄', '🐙', '🐻', '🐺', '🦁', '🐨', '🐵', '🦉', '🐲', '🐧', '🦅', '🐬'];
const pInfo = n => ({n, av: PAV[hashT(n) % PAV.length], city: n === PROFILE.name ? MY_CITY : CITIES[hashT(n + 'c') % CITIES.length]});

/* ---- Şablonlar ---- */
const PRZ = {
  big: [[1, {coin: 5000, gem: 60, xp: 1500}], [2, {coin: 3000, gem: 30, xp: 1000}], [3, {coin: 1500, gem: 15, xp: 700}], [10, {coin: 500, xp: 300}], [50, {coin: 150, xp: 120}]],
  mid: [[1, {coin: 2000, gem: 20, xp: 800}], [2, {coin: 1200, gem: 10, xp: 500}], [3, {coin: 700, xp: 350}], [10, {coin: 250, xp: 150}]],
  small: [[1, {coin: 600, xp: 300}], [2, {coin: 400, xp: 200}], [3, {coin: 250, xp: 150}], [8, {xp: 60}]]
};
const TPL = [
  {k: 'mini', n: 'Saatlik Mini Eleme', ic: '⏱️', g: 1, fmt: 'ko', size: 8, every: 'hours', period: 2, round: 20, prize: 'small', minLv: 1, reg: 2 * HOUR},
  {k: 'gk', n: 'Günlük Hız Kupası', ic: '⚡', g: 1, fmt: 'score', every: 'day', at: [18, 0], dur: 5 * HOUR, cap: 512, tries: 3, prize: 'mid', minLv: 3, reg: DAY},
  {k: 'gy', n: 'Gece Yarışı Özel', ic: '🌙', g: 20, fmt: 'score', every: 'week', dow: 3, at: [22, 0], dur: 3 * HOUR, cap: 300, tries: 3, prize: 'mid', minLv: 5, minAge: 13, reg: 3 * DAY},
  {k: 'hy', n: 'Haftalık Yarış Kupası', ic: '🏆', g: 1, fmt: 'ko', size: 16, every: 'week', dow: 6, at: [20, 0], round: 30, prize: 'big', minLv: 10, league: 'Altın', reg: 4 * DAY},
  {k: 'bl', n: 'Bulmaca Ligi Haftası', ic: '🧩', g: 3, fmt: 'score', every: 'week', dow: 1, at: [10, 0], dur: 6 * DAY + 12 * HOUR, cap: 1024, tries: 5, prize: 'mid', minLv: 1, reg: 3 * DAY},
  {k: 'fl', n: 'Futbol Ligi Hafta Sonu', ic: '⚽', g: 9, fmt: 'score', every: 'week', dow: 6, at: [12, 0], dur: 30 * HOUR, cap: 256, tries: 3, prize: 'mid', minLv: 5, team: true, reg: 3 * DAY},
  {k: 'sk', n: 'Aylık Strateji Kupası', ic: '🏰', g: 7, fmt: 'ko', size: 8, every: 'month', day: 15, at: [19, 0], round: 45, prize: 'big', minLv: 12, reg: 7 * DAY},
  {k: 'ch', n: 'Şampiyonlar Kupası', ic: '👑', g: 5, fmt: 'score', every: 'week', dow: 0, at: [21, 0], dur: 2 * HOUR, cap: 64, tries: 2, prize: 'big', minLv: 20, league: 'Usta', reg: 5 * DAY},
  {k: 'gc', n: 'Gençler Kupası', ic: '🌱', g: 17, fmt: 'score', every: 'week', dow: 5, at: [16, 0], dur: 4 * HOUR, cap: 200, tries: 3, prize: 'small', minLv: 1, maxAge: 17, reg: 3 * DAY}
];
const LEAGUES = ['Bronz', 'Gümüş', 'Altın', 'Platin', 'Elmas', 'Usta', 'Efsane'];
const leagueIdx = l => LEAGUES.indexOf(String(l || '').split(' ')[0]);
const RULE_V = 'v3.2';
const GVER = g => '2.' + (g % 5) + '.0';

/* Tek bir turnuva nesnesi üretir */
function mkT(tp, start, id, extra) {
  const T = Object.assign({id, k: tp.k, n: tp.n, ic: tp.ic, g: tp.g, fmt: tp.fmt, prize: PRZ[tp.prize] || tp.prize, minLv: tp.minLv || 1, league: tp.league || null, minAge: tp.minAge || 0, maxAge: tp.maxAge || 0, team: !!tp.team, ruleV: RULE_V, start}, extra || {});
  if (T.fmt === 'ko') { T.size = tp.size; T.cap = tp.size; T.round = (tp.round || 30) * MIN; T.rounds = Math.log2(tp.size); T.end = start + T.rounds * T.round; T.tries = 1; }
  else { T.cap = tp.cap; T.tries = tp.tries; T.end = start + tp.dur; }
  T.regOpen = start - (tp.reg || DAY);
  T.regClose = T.fmt === 'ko' ? start - 5 * MIN : T.end - 30 * MIN;
  T.appealEnd = T.end + (T.fmt === 'ko' && T.size <= 8 ? HOUR : 12 * HOUR);
  return T;
}
function genAll() {
  const out = [], now = Date.now(), d0 = dayStart(now);
  TPL.forEach(tp => {
    if (tp.every === 'hours') { for (let t = d0 - DAY; t <= d0 + 2 * DAY; t += tp.period * HOUR) if (t > now - DAY && t < now + DAY) out.push(mkT(tp, t, tp.k + '-' + ymd(t) + pad(new Date(t).getHours()))); return; }
    for (let i = -35; i <= 28; i++) {
      const day = d0 + i * DAY + 2 * HOUR, dt = new Date(day);
      if (tp.every === 'week' && dt.getDay() !== tp.dow) continue;
      if (tp.every === 'month' && dt.getDate() !== tp.day) continue;
      const s = atHM(day, tp.at[0], tp.at[1]); out.push(mkT(tp, s, tp.k + '-' + ymd(s)));
    }
  });
  // Tarih değişikliği örneği: bir sonraki haftalık kupa bir saat ileri alındı
  const nx = out.filter(T => T.k === 'hy' && T.start > now).sort((a, b) => a.start - b.start)[0];
  if (nx) { const o = nx.start; Object.assign(nx, mkT(TPL.find(x => x.k === 'hy'), o + HOUR, nx.id, {moved: {from: o, at: now - 5 * HOUR}})); }
  return out;
}

/* ---- Olimpiyatlar ---- */
const BRANCH = [['Yarış', 1, '🏎️'], ['Bulmaca', 3, '💎'], ['Spor', 9, '⚽'], ['Strateji', 7, '🏰'], ['Beceri', 17, '🎯'], ['Zeka', 12, '🧠'], ['Kelime', 22, '🔤'], ['Aksiyon', 16, '🥷']];
function genOly() {
  const now = new Date(), wk = dayStart(now) - ((now.getDay() + 6) % 7) * DAY; // bu haftanın pazartesisi
  const mk = (id, n, ic, s0, dur, brs) => {
    const B = brs.map((b, i) => { const [bn, g, bic] = BRANCH[b]; const s = atHM(s0 + i * dur / brs.length * 0.8, 15 + (i % 3) * 2, 0); return mkT({k: 'ol', ic: bic, g, fmt: 'score', cap: 256, tries: 2, prize: 'small', minLv: 5, reg: 10 * DAY, dur: 2 * DAY}, s, id + '-' + g, {n: `${n} · ${bn}`, branch: bn, oly: id, stage: i < brs.length - 2 ? 'Eleme etabı' : 'Final etabı'}); });
    return {id, n, ic, start: Math.min(...B.map(x => x.start)), end: Math.max(...B.map(x => x.end)), branches: B};
  };
  return [mk('ol-kis', 'Kış Oyun Olimpiyatı', '❄️', wk - 7 * DAY, 20 * DAY, [0, 1, 2, 3, 4, 5, 6, 7]), mk('ol-gz', 'Sonbahar Olimpiyatı', '🍂', wk - 70 * DAY, 18 * DAY, [0, 1, 2, 4, 5, 6])];
}

/* ---- Durum ---- */
function tDefault() { return {v: 1, rev: 1, reg: {}, runs: {}, tokens: {}, settled: {}, trophies: [], appeals: {}, remind: {}, custom: [], duels: [], ghost: [], family: null, corp: null, seeded: false}; }
function tLoad() { const s = store.get(T_KEY, null); return s && s.v === 1 ? Object.assign(tDefault(), s) : tDefault(); }
let TS = tLoad();
function tTx(fn, okMsg) {
  const cur = store.get(T_KEY, null);
  if (cur && cur.rev !== TS.rev) { TS = tLoad(); toast('⚠️ Turnuva kayıtların başka bir sekmede değişti. Güncel hali yüklendi, tekrar dene.'); tRefresh(); return false; }
  const s = JSON.parse(JSON.stringify(TS));
  try { fn(s); } catch (e) { toast('✖ ' + e.message); tRefresh(); return false; }
  s.rev++; store.set(T_KEY, s); TS = s; if (okMsg) toast(okMsg); tRefresh(); return true;
}

const TOUR = genAll(), OLY = genOly();
/* Kurumsal lig: üyelik varsa haftalık çalışan turnuvaları görünür */
const CORP = {code: 'ORNEK-2026', org: 'Örnek Teknoloji A.Ş.', dom: 'ornekteknoloji.com', depts: ['Yazılım', 'Satış', 'Finans', 'İnsan Kaynakları', 'Pazarlama', 'Destek'],
  staff: ['Ahmet K.', 'Selin T.', 'Burak Y.', 'Ece D.', 'Can A.', 'Merve Ş.', 'Onur B.', 'Derya Ç.', 'Kerem L.', 'Gizem O.', 'Tolga P.', 'İrem S.', 'Uğur N.', 'Seda V.', 'Hakan Z.']};
const corpT = () => { if (!TS.corp) return []; const d0 = dayStart(Date.now()), mon = d0 - ((new Date(d0).getDay() + 6) % 7) * DAY; return [-14, -7, 0, 7].map(w => mkT({k: 'corp', ic: '🏢', g: 26, fmt: 'score', cap: 60, tries: 3, prize: 'small', minLv: 1, reg: 7 * DAY, dur: 4 * DAY + 8 * HOUR}, atHM(mon + w * DAY, 9, 0), 'corp-' + ymd(mon + w * DAY), {n: 'Çalışan Kupası · ' + new Date(mon + w * DAY).toLocaleDateString('tr-TR', {day: 'numeric', month: 'short'}), corp: true, vis: 'corp'})); };
const allT = () => [...TOUR, ...corpT(), ...OLY.flatMap(o => o.branches), ...TS.custom.map(c => Object.assign(mkT({k: 'cu', ic: c.ic || '🎪', g: c.g, fmt: c.fmt, size: c.cap, cap: c.cap, tries: c.tries || 3, dur: c.dur, round: c.round, prize: c.prize || [], minLv: 1, reg: c.start - c.at}, c.start, c.id, {n: c.n, vis: c.vis, code: c.code, org: c.org, custom: true, fam: c.fam, corp: c.corp})))];
const tById = id => allT().find(T => T.id === id);
const tSt = (T, now = Date.now()) => now < T.regOpen ? 'soon' : now < T.start ? 'reg' : now < T.end ? 'live' : now < T.appealEnd ? 'review' : 'final';
const ST_TXT = {soon: ['📅', 'Yakında'], reg: ['📝', 'Kayıt açık'], live: ['🔴', 'Canlı'], review: ['🔍', 'İnceleniyor'], final: ['✔', 'Kesinleşti']};
const stTag = T => { const s = tSt(T); return `<span class="tag st-${s}">${ST_TXT[s][0]} ${ST_TXT[s][1]}</span>`; };
const canReg = (T, now = Date.now()) => now >= T.regOpen && now < T.regClose;
const isReg = T => !!TS.reg[T.id];
const visible = T => T.corp ? !!TS.corp : T.fam ? !!TS.family : !T.custom || T.vis === 'public' || T.org === PROFILE.name || isReg(T);
const ageOf = () => new Date().getFullYear() - (PROFILE.birthYear || 2000);
const prizeFor = (T, rank) => { const p = (T.prize || []).find(x => rank <= x[0]); return p ? p[1] : null; };
const poolTxt = T => fmt((T.prize || []).reduce((s, p, i, a) => s + (p[1].coin || 0) * (p[0] - (i ? a[i - 1][0] : 0)), 0));

/* ---- Katılımcılar ve skorlar (deterministik simülasyon) ---- */
function field(T) {
  if (T.fam || T.corp) { const L = T.fam ? (TS.family ? TS.family.members.map(m => m.n) : []) : CORP.staff.slice(); if (isReg(T) && !L.includes(PROFILE.name)) L.push(PROFILE.name); return L; }
  if (T.custom) { const fr = (typeof QFRIENDS !== 'undefined' ? QFRIENDS.map(f => f[0]) : PNAMES).concat(PNAMES); const n = T.fmt === 'ko' ? T.size : Math.min(T.cap, 3 + hashT(T.id) % 9); const L = [...new Set(fr)].filter(x => x !== PROFILE.name).slice(hashT(T.id) % 5, hashT(T.id) % 5 + n); if (isReg(T)) L[n - 1] = PROFILE.name; return L.slice(0, n); }
  const r = trng(T.id + 'f'), n = T.fmt === 'ko' ? T.size : Math.min(T.cap, Math.round(T.cap * (0.35 + r() * 0.5)));
  const L = [], pool = PNAMES.filter(x => x !== PROFILE.name);
  for (let i = 0; L.length < n; i++) L.push(i < pool.length ? pool[(i * 7 + hashT(T.id)) % pool.length] : 'Oyuncu' + (1000 + (hashT(T.id + i) % 9000)));
  const uniq = [...new Set(L)]; while (uniq.length < n) uniq.push('Oyuncu' + (1000 + uniq.length * 37 % 9000));
  if (isReg(T)) uniq[n - 1] = PROFILE.name;
  return uniq.slice(0, n);
}
/* Bir simüle oyuncunun denemesi */
function simRun(seed) {
  const r = trng(seed), pos = 1 + Math.min(7, Math.floor(r() * 8)), hits = Math.floor(Math.pow(r(), 1.5) * 4), time = Math.round(68000 + pos * 4200 + hits * 2500 + r() * 9000);
  return {pos, hits, time, score: raceScore(pos, hits, time)};
}
/* Puan formatı: oyuncuların denemeleri pencere içine dağılır; 'now' anına kadar olanlar görünür */
function simBoard(T, now = Date.now()) {
  const F = field(T), rows = [];
  F.forEach((n, i) => {
    if (n === PROFILE.name) { const b = bestRun(TS.runs[T.id]); rows.push({n, me: true, best: b && b.at <= now ? b : null, tries: (TS.runs[T.id] || []).length}); return; }
    const r = trng(T.id + n), k = 1 + Math.floor(r() * T.tries); let best = null, cnt = 0;
    for (let j = 0; j < k; j++) { const at = T.start + Math.floor(r() * (T.end - T.start)); if (at > now) continue; cnt++; const x = Object.assign(simRun(T.id + n + j), {at}); if (beats(x, best)) best = x; }
    const sus = i % 97 === 13 && best; if (sus) best = Object.assign({}, best, {score: 538000, time: 41000}); // şüpheli skor: inceleme sonrası diskalifiye
    rows.push({n, best, tries: cnt, sus: !!sus});
  });
  const fin = tSt(T) === 'final';
  return rows.filter(x => x.best && !(fin && x.sus)).sort((a, b) => beats(a.best, b.best) ? -1 : 1).map((x, i) => Object.assign(x, {rank: i + 1}))
    .concat(rows.filter(x => !x.best || (fin && x.sus)).map(x => Object.assign(x, {rank: null, dq: fin && x.sus})));
}

/* ---- Eleme ağacı ---- */
function bracket(T, now = Date.now()) {
  const F = field(T), seedOrder = F.map((n, i) => ({n, s: n === PROFILE.name ? 40 : 30 + (hashT(T.id + n) % 70)})).sort((a, b) => b.s - a.s).map(x => x.n);
  // standart tohumlama: 1–N, 2–(N-1) ... üst sıralar finale kadar karşılaşmaz
  const idx = n => { let a = [1]; while (a.length < n) { const m = a.length * 2 + 1; a = a.flatMap(x => [x, m - x]); } return a; };
  let cur = idx(T.size).map(i => seedOrder[i - 1]);
  const R = [];
  for (let r = 0; r < T.rounds; r++) {
    const w0 = T.start + r * T.round, w1 = w0 + T.round, M = [], next = [];
    for (let i = 0; i < cur.length; i += 2) {
      const a = cur[i], b = cur[i + 1], id = `${T.id}-r${r}-m${i / 2}`;
      const res = n => { if (!n) return null; if (n === PROFILE.name) { const x = bestRun((TS.runs[T.id] || []).filter(q => q.round === r)); return x && x.at <= now ? x : null; } const x = simRun(id + n); return Object.assign(x, {at: w0 + (hashT(id + n) % Math.max(1, T.round - 2 * MIN))}); };
      const ra = a ? res(a) : null, rb = b ? res(b) : null, done = now >= w1;
      let win = null;
      if (a && b && done) win = ra && rb ? (beats(ra, rb) ? a : b) : ra ? a : rb ? b : (hashT(id) % 2 ? a : b);
      M.push({id, r, a, b, ra: ra && (done || ra.at <= now) ? ra : null, rb: rb && (done || rb.at <= now) ? rb : null, win, w0, w1, ff: done && a && b && !(ra && rb)});
      next.push(done ? win : null);
    }
    R.push(M); cur = next;
  }
  return R;
}
const RNAME = (T, r) => { const left = T.rounds - r; return left === 1 ? 'Final' : left === 2 ? 'Yarı final' : left === 3 ? 'Çeyrek final' : `${Math.pow(2, left)}’li tur`; };
/* Eleme turnuvasında oyuncunun bu anki maçı */
function myMatch(T, now = Date.now()) {
  if (!isReg(T)) return null;
  const B = bracket(T, now);
  for (const M of B) for (const m of M) if ((m.a === PROFILE.name || m.b === PROFILE.name) && now < m.w1) return m;
  return null;
}
/* Kesin sıralama (eleme): şampiyon 1, finalist 2, yarı final kaybedenleri skora göre 3–4 ... */
function koStanding(T) {
  const B = bracket(T, T.end + 1), out = [];
  const champ = B[T.rounds - 1][0].win; out.push({n: champ, rank: 1});
  for (let r = T.rounds - 1; r >= 0; r--) {
    const losers = B[r].map(m => { const l = m.win === m.a ? m.b : m.a; return {n: l, run: l === m.a ? m.ra : m.rb}; }).filter(x => x.n);
    losers.sort((x, y) => beats(x.run || {score: 0, time: 1e9}, y.run || {score: 0, time: 1e9}) ? -1 : 1);
    losers.forEach(x => out.push({n: x.n, rank: out.length + 1, run: x.run}));
  }
  return out;
}
function finalRank(T) {
  if (T.fmt === 'ko') { const L = koStanding(T); return {L: L.map(x => ({n: x.n, rank: x.rank})), me: (L.find(x => x.n === PROFILE.name) || {}).rank || null, n: L.length}; }
  const L = simBoard(T, T.end + 1); return {L, me: (L.find(x => x.me) || {}).rank || null, n: L.filter(x => x.rank).length};
}

/* ---- Örnek geçmiş: oyuncu son haftalarda bazı turnuvalara katılmış ---- */
function tSeed() {
  if (TS.seeded || FRESH) return;
  const s = JSON.parse(JSON.stringify(TS)), now = Date.now();
  const past = TOUR.filter(T => T.fmt === 'score' && T.end < now - DAY && T.k !== 'ch' && T.k !== 'gc').sort((a, b) => b.start - a.start).slice(0, 6);
  past.forEach((T, i) => { s.reg[T.id] = {at: T.regOpen + HOUR, ruleV: RULE_V, seed: 1}; const pos = [1, 2, 1, 3, 2, 1][i], hits = [1, 0, 1, 0, 0, 2][i], time = 69500 + i * 1300, r = {pos, hits, time, score: raceScore(pos, hits, time)}; s.runs[T.id] = [Object.assign(r, {at: T.start + HOUR, tok: 'seed', ok: true})]; });
  const up = TOUR.filter(T => T.k === 'hy' && tSt(T) === 'reg')[0]; if (up) s.reg[up.id] = {at: now - 2 * HOUR, ruleV: RULE_V};
  const bl = TOUR.find(T => T.k === 'bl' && tSt(T) === 'live'); if (bl) { s.reg[bl.id] = {at: bl.start + HOUR, ruleV: RULE_V}; s.runs[bl.id] = [Object.assign(simRun(bl.id + 'me'), {at: bl.start + 3 * HOUR, tok: 'seed', ok: true})]; }
  s.duels = [
    {id: 'D-' + (hashT('d1' + ymd(now)) % 90000 + 10000), opp: 'AtlasTR', g: 1, by: 'opp', at: now - 5 * HOUR, st: 'sent', exp: now + 19 * HOUR},
    {id: 'D-31877', opp: 'TurboAli', g: 1, by: 'me', at: now - 3 * DAY, st: 'accepted', acc: now - 3 * DAY + 4 * MIN, exp: now - 2 * DAY, my: Object.assign(simRun('d2me'), {at: now - 3 * DAY + 20 * MIN}), done: 1},
    {id: 'D-29004', opp: 'PixelPrenses', g: 5, by: 'opp', at: now - 6 * DAY, st: 'accepted', acc: now - 6 * DAY + HOUR, exp: now - 5 * DAY, my: Object.assign(simRun('d3me9'), {at: now - 6 * DAY + 2 * HOUR}), done: 1}
  ];
  s.seeded = true;
  // Geçmiş katılımlar ödülsüz kapanmış sayılır (örnek veri), yalnız sıralama gösterilir
  past.forEach(T => { TS = s; const fr = finalRank(T); s.settled[T.id] = {at: T.appealEnd, rank: fr.me, n: fr.n, seed: 1}; });
  store.set(T_KEY, s); TS = s;
}
tSeed();

/* ---- Sonuç kesinleşince ödül ve kupa işlenir (tek sefer) ---- */
function tSettle() {
  const due = allT().filter(T => isReg(T) && tSt(T) === 'final' && !TS.settled[T.id]);
  if (!due.length) return;
  const res = due.map(T => ({T, fr: finalRank(T)}));
  tTx(s => res.forEach(({T, fr}) => {
    s.settled[T.id] = {at: Date.now(), rank: fr.me, n: fr.n};
    if (fr.me && fr.me <= 3) s.trophies.push({id: T.id, ic: ['🏆', '🥈', '🥉'][fr.me - 1], n: T.n, g: T.g, rank: fr.me, players: fr.n, at: T.appealEnd, st: 'final'});
  }));
  res.forEach(({T, fr}) => { const rw = fr.me && prizeFor(T, fr.me); if (rw && typeof qGive === 'function') qGive('turnuva:' + T.id, {n: `${T.n} · ${fr.me}. sıra`, ic: T.ic, type: 'Turnuva', rw, href: `turnuva-sonuclari.html?t=${T.id}`}); });
}

/* ---- Katılım ---- */
function eligibility(T, team) {
  const now = Date.now(), why = [];
  if (now < T.regOpen) why.push(['📅', `Kayıtlar ${fmtDT(T.regOpen)} tarihinde açılır`]);
  else if (now >= T.regClose) why.push(['⏰', 'Kayıt süresi doldu']);
  const cnt = field(T).filter(n => n !== PROFILE.name).length;
  if (!isReg(T) && T.fmt === 'score' && cnt >= T.cap) why.push(['👥', 'Kontenjan dolu']);
  if (!isReg(T) && T.fmt === 'ko' && (hashT(T.id + 'full') % 5 === 0)) why.push(['👥', 'Kontenjan dolu, yedek listeye alınamıyorsun']);
  if (LV.level < T.minLv) why.push(['⭐', `En az seviye ${T.minLv} gerekli (sen: ${LV.level})`]);
  if (T.league && leagueIdx(PROFILE.league) < leagueIdx(T.league)) why.push(['🛡️', `En az ${T.league} ligi gerekli (sen: ${PROFILE.league})`]);
  if (T.minAge && ageOf() < T.minAge) why.push(['🔞', `En az ${T.minAge} yaş gerekli`]);
  if (T.maxAge && ageOf() > T.maxAge) why.push(['🌱', `Bu turnuva ${T.maxAge} yaş ve altı içindir`]);
  if (PROFILE.parental && PROFILE.parental.enabled && PROFILE.parental.mp === 'off') why.push(['🛡️', 'Ebeveyn kontrolü çok oyunculu yarışmalara izin vermiyor']);
  if (T.team && !team) why.push(['🤝', 'Bu turnuva için bir takım seçmelisin']);
  if (T.vis === 'private' && T.org !== PROFILE.name && !isReg(T)) why.push(['🔒', 'Özel turnuva, davet kodu gerekli']);
  if (T.oly) { const c = OLY.find(o => o.id === T.oly).branches.find(b => b.id !== T.id && isReg(b) && b.start < T.end && T.start < b.end); if (c) why.push(['📆', `Takvim çakışması: ${c.branch} branşına kayıtlısın`]); }
  return why;
}
function tJoin(id, opt = {}) {
  const T = tById(id);
  return tTx(s => {
    if (s.reg[id]) throw new Error('Bu turnuvaya zaten kayıtlısın');
    if (T.vis === 'private' && T.org !== PROFILE.name && String(opt.code || '').trim().toUpperCase() !== T.code) throw new Error('Davet kodu hatalı');
    const w = eligibility(T, opt.team).filter(x => !(T.vis === 'private' && x[0] === '🔒'));
    if (w.length) throw new Error(w[0][1]);
    if (!opt.rules) throw new Error('Kuralları onaylamalısın');
    s.reg[id] = {at: Date.now(), ruleV: T.ruleV, team: opt.team || null};
  }, `✅ ${T.n} kaydın alındı`);
}
function tLeave(id) {
  const T = tById(id);
  return tTx(s => {
    if (!s.reg[id]) throw new Error('Bu turnuvaya kayıtlı değilsin');
    if (Date.now() >= T.start) throw new Error('Turnuva başladıktan sonra katılım iptal edilemez');
    delete s.reg[id];
  }, 'Katılımın iptal edildi');
}
const triesLeft = T => T.tries - (TS.runs[T.id] || []).filter(r => !r.seed).length - Object.values(TS.tokens).filter(k => k.ref === T.id && !k.used && Date.now() - k.at < 30 * MIN).length;

/* ---- Karşılaşma tokenı: oyun ekranına gidip doğrulanmış sonuçla döner ---- */
const newTok = () => 'tk' + Date.now().toString(36) + Math.floor(Math.random() * 1e6).toString(36);
function issueTok(kind, ref, g, back, extra) {
  const tok = newTok(); let ok = false;
  ok = tTx(s => { s.tokens[tok] = Object.assign({kind, ref, g, at: Date.now(), used: false}, extra || {}); Object.keys(s.tokens).forEach(k => { if (Date.now() - s.tokens[k].at > 3 * DAY) delete s.tokens[k]; }); });
  if (!ok) return;
  sessionStorage.setItem('raceCtx', JSON.stringify({tok, g, back: back + (back.includes('?') ? '&' : '?') + 'tt=' + tok, kind}));
  location.href = `oyun-oyna.html?id=${g}`;
}
/* Dönüşte sonucu doğrula. Geçerliyse {run}, değilse hata metni döner. */
function readResult(tok) {
  const K = TS.tokens[tok], R = JSON.parse(sessionStorage.getItem('lastRace') || 'null');
  if (!K) return {err: 'Karşılaşma tokenı bulunamadı'};
  if (K.used) return {err: 'Bu karşılaşmanın sonucu zaten gönderildi', used: true};
  if (!R || R.tok !== tok) return {err: 'Bu tokenla oynanmış bir yarış sonucu yok'};
  if (R.id !== K.g) return {err: 'Sonuç başka bir oyuna ait'};
  if (!R.at || R.at < K.at || R.at - K.at > 30 * MIN) return {err: 'Token süresi doldu (30 dk)'};
  if (R.time < 40000 || R.pos < 1 || R.pos > 8 || R.hits < 0) return {err: 'Skor doğrulaması başarısız'};
  return {run: {tok, at: R.at, pos: R.pos, hits: R.hits, time: Math.round(R.time), score: raceScore(R.pos, R.hits, R.time), ok: true}, K};
}
function pushEvent(run, g, src) {
  const qe = store.get('qEvents', []); const id = 'tt_' + run.tok;
  if (!qe.some(e => e.id === id)) { qe.push({id, t: run.at, g, min: Math.max(1, Math.round(run.time / 60000)), lv: 1, fin: 1, top3: run.pos <= 3 ? 1 : 0, rec: 0, score: run.score, time: run.time, ok: true, src}); store.set('qEvents', qe); }
}
function submitT(T, tok) {
  const v = readResult(tok); if (v.err) { toast('✖ ' + v.err); return false; }
  const st = tSt(T), now = Date.now();
  let round = null;
  if (T.fmt === 'ko') { const m = myMatch(T, v.run.at); if (!m || v.run.at < m.w0 || v.run.at >= m.w1) { toast('✖ Maç penceresi dışında oynandı, sonuç kabul edilmedi'); return false; } round = m.r; }
  else if (v.run.at < T.start || v.run.at >= T.end) { toast('✖ Turnuva süresi dışında oynandı'); return false; }
  const ok = tTx(s => { if (s.tokens[tok].used) throw new Error('Sonuç zaten gönderildi'); s.tokens[tok].used = true; (s.runs[T.id] = s.runs[T.id] || []).push(Object.assign(v.run, round != null ? {round} : {})); }, `📤 Skor gönderildi: ${fmt(v.run.score)}`);
  if (ok) { pushEvent(v.run, T.g, 'Turnuva sonucu'); sessionStorage.removeItem('lastRace'); }
  return ok;
}

/* ---- İtiraz ---- */
function tAppeal(id, reason, text) {
  const T = tById(id);
  return tTx(s => {
    if (!s.reg[id]) throw new Error('Yalnız katıldığın turnuvalara itiraz edebilirsin');
    if (tSt(T) !== 'review') throw new Error('İtirazlar yalnız inceleme süresinde alınır');
    if (s.appeals[id]) throw new Error('Bu turnuva için zaten bir itirazın var');
    if (!reason) throw new Error('İtiraz nedeni seç');
    if (String(text).trim().length < 20) throw new Error('Açıklama en az 20 karakter olmalı');
    s.appeals[id] = {at: Date.now(), reason, text: String(text).trim().slice(0, 500), no: 'IT-' + (hashT(id + Date.now()) % 900000 + 100000)};
  }, '📨 İtirazın alındı, inceleme süresi içinde yanıtlanacak');
}
const appealSt = id => { const a = TS.appeals[id], T = tById(id); if (!a) return null; return tSt(T) === 'final' ? (hashT(a.no) % 3 === 0 ? ['✔', 'Kabul edildi: skor tekrar doğrulandı, sıralama güncellendi'] : ['✖', 'Reddedildi: kayıtlar incelendi, sonuç değişmedi']) : ['⏳', 'İnceleniyor']; };

/* ---- Hatırlatma ---- */
const tRemind = id => tTx(s => { if (s.remind[id]) delete s.remind[id]; else s.remind[id] = Date.now(); }, TS.remind[id] ? 'Hatırlatma kaldırıldı' : '🔔 Hatırlatma kuruldu. Başlamadan 15 dk önce ve tarih değişirse bildirim alırsın.');
/* Abone olunan turnuvalarda tarih değişikliği bildirimi */
function movedNotes() { return allT().filter(T => T.moved && (TS.remind[T.id] || isReg(T)) && tSt(T) !== 'final'); }

/* ---- Düello ---- */
const duelOpp = d => { const r = simRun(d.id + d.opp); return Object.assign(r, {at: (d.acc || d.at) + 12 * MIN}); };
function duelSt(d, now = Date.now()) {
  if (d.st === 'declined') return 'declined';
  if (d.st === 'sent') { if (d.by === 'me' && QF(d.opp).on && now - d.at > 15000) return 'accepted'; return now > d.exp ? 'expired' : 'pending'; }
  const opp = duelOpp(d), oppDone = opp.at <= now;
  if (d.my && oppDone) return 'done';
  if (now > d.exp) return 'done';
  return 'live';
}
const QF = n => { const f = (typeof QFRIENDS !== 'undefined' ? QFRIENDS : []).find(x => x[0] === n); return {n, av: f ? f[2] : pInfo(n).av, on: f ? f[1] !== 'off' : true}; };
const verOk = (n, g) => hashT(n + ':' + g) % 6 !== 0;
function duelWinner(d) { const o = duelOpp(d); if (!d.my && !o) return null; if (!d.my) return d.opp; if (o.at > Math.max(Date.now(), d.exp)) return PROFILE.name; return beats(d.my, o) ? PROFILE.name : d.opp; }
function duelInvite(opp, g) {
  return tTx(s => {
    if (!opp) throw new Error('Bir rakip seç');
    if (!verOk(opp, g)) throw new Error(`${opp} bu oyunun eski sürümünü kullanıyor, düello açılamaz`);
    if (s.duels.some(d => d.opp === opp && ['sent', 'accepted'].includes(d.st) && !d.done && Date.now() < d.exp)) throw new Error('Bu oyuncuyla açık bir düellon var');
    if (s.duels.filter(d => d.by === 'me' && d.st === 'sent' && Date.now() < d.exp).length >= 5) throw new Error('En fazla 5 bekleyen davet gönderebilirsin');
    s.duels.unshift({id: 'D-' + (hashT(opp + Date.now()) % 90000 + 10000), opp, g, by: 'me', at: Date.now(), st: 'sent', exp: Date.now() + DAY});
  }, `⚔️ ${opp} düelloya davet edildi`);
}
function duelAnswer(id, yes) {
  return tTx(s => { const d = s.duels.find(x => x.id === id); if (!d || d.by !== 'opp' || d.st !== 'sent') throw new Error('Davet bulunamadı'); if (Date.now() > d.exp) throw new Error('Davetin süresi dolmuş'); if (yes && !verOk(d.opp, d.g)) throw new Error('Oyun sürümleri uyumsuz'); d.st = yes ? 'accepted' : 'declined'; if (yes) { d.acc = Date.now(); d.exp = Date.now() + DAY; } }, yes ? '✅ Düello kabul edildi, 24 saatin var' : 'Davet reddedildi');
}
/* Otomatik kabul (çevrimiçi rakipler) kalıcı yazılır */
function duelSync() { const now = Date.now(), ch = TS.duels.filter(d => d.st === 'sent' && d.by === 'me' && duelSt(d, now) === 'accepted'); if (ch.length) tTx(s => s.duels.forEach(d => { if (ch.some(c => c.id === d.id)) { d.st = 'accepted'; d.acc = d.at + 15000; d.exp = d.acc + DAY; } })); }

/* ---- Hayalet rakip ---- */
function ghostList() {
  const mine = (typeof RECORDS !== 'undefined' ? RECORDS : []).filter(r => r.time).map(r => ({id: 'gr' + r.g, g: r.g, who: PROFILE.name, me: true, time: r.time, at: r.at, ver: (r.g * 7) % 4 === 0 ? '1.' + (r.g % 5) + '.0' : GVER(r.g)}));
  TS.ghost.forEach(x => { const i = mine.findIndex(m => m.g === x.g); const gh = {id: 'gr' + x.g, g: x.g, who: PROFILE.name, me: true, time: x.time, at: x.at, ver: GVER(x.g)}; if (i < 0) mine.push(gh); else if (x.time < mine[i].time || mine[i].ver !== GVER(x.g)) mine[i] = gh; });
  const top = [1, 5, 20, 9, 17].flatMap(g => PNAMES.slice(0, 3).map((n, i) => ({id: `gt${g}-${i}`, g, who: n, time: 62000 + i * 2900 + (hashT(n + g) % 3000), at: Date.now() - (2 + i * 3) * DAY, ver: i === 2 && g === 5 ? '1.9.0' : GVER(g), rank: i + 1})));
  return [...mine, ...top];
}
const trace = (seed, total) => { const r = trng(seed), w = [0, 0, 0, 0].map(() => 0.8 + r() * 0.4), s = w.reduce((a, b) => a + b, 0); let acc = 0; return w.map(x => (acc += total * x / s)); };

/* ---- Alt menü ---- */
const TNAV = [
  ['Turnuvalar', '🏆', [['turnuva-merkezi.html', 'Turnuva Merkezi', 'merkez'], ['turnuva-takvimi.html', 'Takvim', 'takvim'], ['turnuvalarim.html', 'Turnuvalarım', 'benim'], ['turnuva-olustur.html', 'Turnuva Oluştur', 'olustur']]],
  ['Olimpiyat', '🏅', [['oyun-olimpiyatlari.html', 'Oyun Olimpiyatları', 'oly'], ['olimpiyat-madalyalari.html', 'Madalya Tablosu', 'madalya']]],
  ['Düello', '⚔️', [['oyun-duellosu.html', 'Oyun Düellosu', 'duello'], ['hayalet-rakip.html', 'Hayalet Rakip', 'hayalet']]],
  ['Özel Ligler', '👪', [['aile-ligi.html', 'Aile Ligi', 'aile'], ['kurumsal-lig.html', 'Kurumsal Lig', 'kurum']]]
];
function tRefresh() {
  const el = document.getElementById('tNav');
  if (el) {
    const cur = document.body.dataset.tn, grp = TNAV.find(g => g[2].some(x => x[2] === cur)) || TNAV[0];
    const live = allT().filter(T => visible(T) && tSt(T) === 'live').length, mine = allT().filter(T => isReg(T) && ['reg', 'live'].includes(tSt(T))).length, inv = TS.duels.filter(d => d.by === 'opp' && duelSt(d) === 'pending').length;
    el.innerHTML = `<div class="acct-top">${TNAV.map(g => `<a href="${g[2][0][0]}" class="${g === grp ? 'on' : ''}">${g[1]} ${g[0]}${g[0] === 'Düello' && inv ? ` <span class="pill red">${inv}</span>` : ''}</a>`).join('')}</div>`
      + `<div class="acct-sub">${grp[2].map(x => `<a href="${x[0]}" class="${x[2] === cur ? 'on' : ''}">${x[1]}</a>`).join('')}</div>`
      + `<div class="wres"><span>🔴 <b>${live}</b> canlı turnuva</span><span>📝 <b>${mine}</b> aktif kaydın</span><span>🏆 <b>${TS.trophies.length}</b> yeni kupa</span><span>🛡️ <b>${esc(PROFILE.league)}</b></span><span>⭐ Seviye <b>${LV.level}</b></span></div>`;
    if (!SESSION && !document.querySelector('.guest-note')) el.insertAdjacentHTML('afterend', `<div class="note guest-note">👋 Giriş yapmadın, <b>örnek bir oyuncunun turnuva kayıtları</b> gösteriliyor. Değişiklikler yalnız bu tarayıcıda saklanır. <a href="giris.html?next=${location.pathname.split('/').pop()}" style="color:var(--cyan);font-weight:800">Giriş yap</a> · <a href="uye-ol.html" style="color:var(--cyan);font-weight:800">Ücretsiz üye ol</a></div>`);
  }
  const w = document.querySelectorAll('.topbar .wallet'); if (w[0] && typeof W !== 'undefined') { w[0].firstChild.textContent = '🪙 ' + fmt(W.res.coin) + ' '; if (w[1]) w[1].firstChild.textContent = '💎 ' + fmt(W.res.gem) + ' '; }
  if (typeof draw === 'function') draw();
}
if (typeof qRefresh !== 'undefined') qRefresh = tRefresh;

/* ---- Ortak görünüm parçaları ---- */
const tThumb = T => { const g = byId(T.g); return `<div class="thumb-sm" style="background:${genre(g).bg}">${T.ic}</div>`; };
const tWhen = T => { const s = tSt(T), now = Date.now(); return s === 'soon' ? `Kayıt ${fmtDT(T.regOpen)}` : s === 'reg' ? `Başlangıç ${fmtDT(T.start)} · ${fmtLeft(T.start - now)} kaldı` : s === 'live' ? `Bitişe ${fmtLeft(T.end - now)}` : s === 'review' ? `Kesinleşme ${fmtDT(T.appealEnd)}` : `Bitti ${fmtD(T.end)}`; };
const fmtTxt = T => T.fmt === 'ko' ? `⚔️ Eleme · ${T.size} oyuncu` : `📈 Puan · ${T.tries} hak`;
function tRow(T, extra = '') {
  const g = byId(T.g);
  return `<div class="list-row">${tThumb(T)}<div class="grow"><h4>${esc(T.n)} ${stTag(T)}${isReg(T) ? ' <span class="tag" style="border-color:var(--green)">✔ Kayıtlı</span>' : ''}</h4><p>${g.e} ${g.n} · ${fmtTxt(T)} · 🪙 ${poolTxt(T)} ödül havuzu</p><p class="muted" style="font-weight:700">🕒 ${tWhen(T)}</p></div>${extra}<a class="btn btn-ghost btn-sm" href="turnuva-detay.html?t=${T.id}">Detay ›</a></div>`;
}
const defaultT = () => { const L = allT().filter(visible); return L.find(T => isReg(T) && tSt(T) === 'live') || L.find(T => tSt(T) === 'live') || L.find(T => tSt(T) === 'reg') || L[0]; };
const pAv = n => `<span class="avatar sm" style="display:inline-grid;place-items:center;width:28px;height:28px;font-size:16px">${n === PROFILE.name ? '🧑' : pInfo(n).av}</span>`;

tSettle();
duelSync();
