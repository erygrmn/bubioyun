/* =========================================================
   Oyun Dünyası – Liderlik, lig ve sezon motoru (ekran 113–131)
   Oyuncu havuzu deterministik üretilir; oyuncunun kendi puanları
   doğrulanmış oyun olaylarından (quests.js VALID), turnuva ve düello
   kayıtlarından (localStorage 'tourn') hesaplanır.
   Tercihler (şehir, ülke görünürlüğü, sezon hedefleri) 'lb' anahtarında.
   ========================================================= */
const LB_KEY = 'lb';
const lHash = s => { let h = 2166136261; for (const c of String(s)) { h ^= c.codePointAt(0); h = Math.imul(h, 16777619); } return h >>> 0; };
const lRng = s => rng(lHash(s));

/* ---- Tercihler ---- */
function lDefault() { return {v: 1, rev: 1, city: FRESH ? null : 'İstanbul', cityAt: NOW - 40 * DAY, showCountry: true, goals: {}, seen: {}}; }
function lLoad() { const s = store.get(LB_KEY, null); return s && s.v === 1 ? Object.assign(lDefault(), s) : lDefault(); }
let LB = lLoad();
function lTx(fn, okMsg) {
  const cur = store.get(LB_KEY, null);
  if (cur && cur.rev !== LB.rev) { LB = lLoad(); toast('⚠️ Liderlik tercihlerin başka bir sekmede değişti. Güncel hali yüklendi, tekrar dene.'); lRefresh(); return false; }
  const s = JSON.parse(JSON.stringify(LB));
  try { fn(s); } catch (e) { toast('✖ ' + e.message); lRefresh(); return false; }
  s.rev++; store.set(LB_KEY, s); LB = s; if (okMsg) toast(okMsg); lRefresh(); return true;
}

/* ---- Coğrafya ve takımlar ---- */
const LCITIES = ['İstanbul', 'Ankara', 'İzmir', 'Bursa', 'Antalya', 'Konya', 'Adana', 'Trabzon', 'Eskişehir', 'Samsun', 'Gaziantep', 'Kayseri', 'Diyarbakır', 'Mersin'];
const COUNTRIES = [['Türkiye', '🇹🇷'], ['Almanya', '🇩🇪'], ['Azerbaycan', '🇦🇿'], ['Hollanda', '🇳🇱'], ['Fransa', '🇫🇷'], ['ABD', '🇺🇸'], ['Birleşik Krallık', '🇬🇧'], ['Japonya', '🇯🇵'], ['Brezilya', '🇧🇷'], ['Kazakistan', '🇰🇿'], ['İspanya', '🇪🇸'], ['Kore', '🇰🇷']];
const flagOf = c => (COUNTRIES.find(x => x[0] === c) || ['', '🏳️'])[1];
const CLANS = ['Oyun Klanı', 'GeceKurtları', 'Turbo Ekip', 'Bulmaca Birliği', 'Kızıl Ejderler', 'Mavi Şimşek', 'Kartal Filosu', 'Yıldız Avcıları', 'Gölge Lonca', 'Demir Kalkan', 'Rüzgar Takımı', 'Piksel Ordusu', 'Altın Pençe', 'Kuzey Işıkları', 'Ateş Topu', 'Sessiz Okçular', 'Neon Sürücüler', 'Zeka Küpü', 'Fırtına Birliği', 'Efsane 34'];
const CLAN_IC = ['🛡️', '🐺', '🏎️', '🧩', '🐉', '⚡', '🦅', '🌟', '🌑', '⚔️', '🌪️', '👾', '🦁', '🌌', '🔥', '🏹', '🚦', '🧠', '⛈️', '👑'];
/* Oyuncunun takımı sosyal modülden gelir (takım kurma/ayrılma); kendi kurduğu takım listeye eklenir */
const SC0 = store.get('social', null);
const MY_CLAN = SC0 && SC0.v === 1 ? SC0.team : 'Oyun Klanı';
if (MY_CLAN && !CLANS.includes(MY_CLAN)) { CLANS.push(MY_CLAN); CLAN_IC.push(((SC0.myTeams || {})[MY_CLAN] || {}).ic || '🛡️'); }

/* ---- Lig basamakları ---- */
const TIERS = [['Bronz', '🥉', '#c77b3a'], ['Gümüş', '🥈', '#c9d1e0'], ['Altın', '🥇', '#ffd84a'], ['Platin', '💠', '#7be3d6'], ['Elmas', '💎', '#7cc8ff'], ['Usta', '🔮', '#c54dff'], ['Efsane', '👑', '#ff8a1a']];
const DIVS = ['III', 'II', 'I'];
/* Lig sırası: 0 = Bronz III ... 14 = Elmas I, 15 = Usta, 16 = Efsane */
const LSTEPS = TIERS.flatMap((t, i) => i < 5 ? DIVS.map(d => t[0] + ' ' + d) : [t[0]]);
const stepOf = l => Math.max(0, LSTEPS.indexOf(l));
const tierOf = l => TIERS.find(t => String(l).startsWith(t[0])) || TIERS[0];
const tierIc = l => tierOf(l)[1];
/* Tek başına "Elmas" sözlükte para birimi (Gems) olarak çevrilir; lig adı için ayrı gösterilir */
const tierNm = n => SITE_LANG === 'en' && n === 'Elmas' ? '<span class="notranslate">Diamond</span>' : n;
const LRULE_V = s => `S${s}-v1`;
const LP_RULES = [['🏁', 'İlk 3 bitirilen doğrulanmış yarış/oyun', +10], ['✅', 'Bitirilen bölüm (ilk 3 dışı)', +4], ['➖', 'Bitirilmeyen oturum', -2], ['🏆', 'Turnuvada ilk 3', +40], ['🎖️', 'Turnuvada ilk 10', +20], ['📈', 'Turnuvada ilk 50', +8], ['📉', 'Turnuvada 50. sıranın altı', -5], ['⚔️', 'Düello galibiyeti', +15], ['💔', 'Düello mağlubiyeti', -10]];

/* ---- Oyuncu havuzu ---- */
const LNAMES = ['TurboTR', 'RaceMaster', 'SpeedX', 'DriftQueen', 'NightWolf', 'PixelQueen', 'PixelKing', 'GeceKurtları', 'PixelPrenses', 'TurboAli', 'BulmacaUstası', 'YarışKralı', 'GameMaster', 'Legend34', 'AtlasTR', 'KaptanDeniz', 'ZeynepPro', 'EmreX', 'Mavi06', 'KediKral', 'RoketRüzgar', 'AyşeGG', 'Pars35', 'KartalGöz', 'NovaTR', 'MertCan07', 'Yıldız16', 'SessizNinja', 'ElifQ', 'Bora42', 'Kuzey61', 'DenizAtı', 'ŞimşekMcQ', 'Alpha01', 'Gölge27', 'Fırtına55', 'MiniMaus', 'Kaplan38', 'Lale34', 'Ejder44', 'Usta1903'];
const SYL = ['ka', 'ra', 'zi', 'mo', 'te', 'ny', 'lo', 'ba', 'se', 'ri', 'du', 'ke', 'ma', 'no', 'ta', 'vi', 'xo', 'ly'];
const AVS = ['🦊', '🐼', '🐯', '🐸', '🦄', '🐙', '🐻', '🐺', '🦁', '🐨', '🐵', '🦉', '🐲', '🐧', '🦅', '🐬', '🧔', '👩', '👦', '🧑‍🦱', '🧑‍🦰', '👨', '👧'];
const POOL = (() => {
  const r = rng(lHash('pool-v1')), L = [];
  for (let i = 0; i < 420; i++) {
    let n = i < LNAMES.length ? LNAMES[i] : (SYL[Math.floor(r() * 18)] + SYL[Math.floor(r() * 18)]).replace(/^./, c => c.toUpperCase()) + ['', 'TR', 'X', 'Pro', 'GG', '_'][Math.floor(r() * 6)] + (r() < .6 ? Math.floor(r() * 99) : '');
    if (L.some(p => p.n === n) || n === PROFILE.name) n += i;
    const cr = r(), country = cr < .72 ? 'Türkiye' : COUNTRIES[1 + Math.floor(r() * (COUNTRIES.length - 1))][0];
    const skill = Math.pow(r(), 1.25);
    L.push({n, av: AVS[Math.floor(r() * AVS.length)], skill, country, hideGeo: r() < .12, city: country === 'Türkiye' && r() < .85 ? LCITIES[Math.floor(Math.pow(r(), 1.5) * LCITIES.length)] : null,
      clan: r() < .7 ? CLANS[Math.floor(r() * 20)] : null, aff: Object.keys(GENRE)[Math.floor(r() * Object.keys(GENRE).length)], at: NOW - Math.floor(r() * 900) * DAY, act: .4 + r() * .8});
  }
  return L;
})();
const pByName = n => POOL.find(p => p.n === n) || {n, av: '👤', skill: .3, country: 'Türkiye', city: null, clan: null, aff: 'Yarış', at: NOW, act: .5};
const lAv = n => n === PROFILE.name ? '🧑' : (((typeof QFRIENDS !== 'undefined' && QFRIENDS.find(f => f[0] === n)) || [])[2] || pByName(n).av);
const ME = () => ({n: PROFILE.name, av: '🧑', me: true, country: PROFILE.country || 'Türkiye', hideGeo: !LB.showCountry, city: LB.city, clan: MY_CLAN, at: PROFILE.joined});

/* ---- Puanlar ---- */
const evPts = e => 10 + (e.lv || 0) * 5 + (e.fin ? 20 : 0) + (e.top3 ? 15 : 0) + (e.rec ? 25 : 0) + Math.min(30, e.min || 0);
const myPts = (from, to) => (typeof VALID !== 'undefined' ? VALID : []).filter(e => e.t >= from && e.t < to).reduce((s, e) => s + evPts(e), 0);
/* Simüle oyuncunun dönem puanı: dönem içinde 'now' anına kadar geçen süreyle orantılı */
function simPts(p, key, from, to, now = Date.now()) {
  const r = lRng(p.n + key), days = (to - from) / DAY, idle = r() < .14;
  if (idle || now <= from) return 0;
  const full = Math.round(days * (15 + Math.pow(p.skill, 1.1) * 230) * p.act * (.5 + r()));
  const frac = Math.min(1, (now - from) / (to - from)), wob = Math.min(1, frac * (0.85 + r() * .3));
  return Math.round(full * (now >= to ? 1 : wob));
}
const simXP = p => Math.round(2500 + Math.pow(p.skill, 1.15) * 68000 + (lHash(p.n + 'xp') % 1500));
/* Sıralama: puan azalan; eşitlikte puana önce ulaşan (daha eski kayıt) öne geçer */
function rankRows(rows) { rows.sort((a, b) => b.pts - a.pts || a.at - b.at); rows.forEach((x, i) => x.rank = i + 1); return rows; }

/* ---- Dönemler ---- */
const PERIOD = {
  d: {n: 'Günlük', range: off => { const f = addD(D0(Date.now()), -off); return [f, addD(f, 1)]; }, label: (f) => fmtDay(f), page: 'gunluk-liderlik.html'},
  w: {n: 'Haftalık', range: off => { const t = D0(Date.now()), f = addD(t, -((new Date(t).getDay() + 6) % 7) - 7 * off); return [f, addD(f, 7)]; }, label: (f, t) => `${fmtDay(f)} – ${fmtDay(addD(t, -1))}`, page: 'haftalik-liderlik.html'},
  m: {n: 'Aylık', range: off => { const d = new Date(Date.now()); const f = +new Date(d.getFullYear(), d.getMonth() - off, 1); return [f, +new Date(d.getFullYear(), d.getMonth() - off + 1, 1)]; }, label: f => new Date(f).toLocaleDateString('tr-TR', {month: 'long', year: 'numeric'}), page: 'aylik-liderlik.html'},
  s: {n: 'Sezon', range: off => { const s = seasonByNo(seasonOf(Date.now()).no - off); return [s.from, s.to]; }, label: f => `Sezon ${seasonOf(f).no} · ${seasonOf(f).n}`, page: 'sezon-merkezi.html'}
};
/* Bir dönemin tablosu. 'filter' ile ülke/şehir/klan/arkadaş alt kümesi alınır. */
function board(per, off = 0, filter = null, now = Date.now()) {
  const [from, to] = PERIOD[per].range(off), key = per + from, t = Math.min(now, to);
  const rows = POOL.filter(p => !filter || filter(p)).map(p => ({p, n: p.n, pts: simPts(p, key, from, to, t), at: p.at}));
  const me = ME(); if (!filter || filter(me)) rows.push({p: me, n: me.n, me: true, pts: myPts(from, t), at: me.at});
  return {from, to, closed: now >= to, rows: rankRows(rows.filter(x => x.pts > 0 || x.me))};
}
/* Önceki ana göre sıra değişimi (dönem içinde 'ms' önceki duruma göre) */
function deltaMap(per, off, filter, ms) { const a = board(per, off, filter, Date.now() - ms), m = {}; a.rows.forEach(x => m[x.n] = x.rank); return m; }
function general(filter = null) {
  const rows = POOL.filter(p => !filter || filter(p)).map(p => ({p, n: p.n, pts: simXP(p), at: p.at}));
  const me = ME(); if (!filter || filter(me)) rows.push({p: me, n: me.n, me: true, pts: PROFILE.xp, at: me.at});
  return rankRows(rows);
}

/* ---- Oyun ve kategori ---- */
const GLEVELS = g => Math.min(20, byId(g).levels || 12);
function gameBoard(g, lvl) {
  const timed = TIMED(g), rows = POOL.filter(p => lHash(p.n + 'g' + g) % 5 < 2 + (p.aff === byId(g).g ? 2 : 0)).map(p => {
    const r = lRng(p.n + g + ':' + lvl), s = Math.pow(p.skill, .8);
    return {p, n: p.n, val: timed ? Math.round(150000 - s * 85000 + r() * 12000 + (lvl || 0) * 900) : Math.round(40000 + s * 460000 + r() * 30000), at: NOW - Math.floor(r() * 120) * DAY, ver: r() < .1 ? '1.' + (g % 5) + '.0' : '2.' + (g % 5) + '.0'};
  });
  const R = (typeof RECORDS !== 'undefined' ? RECORDS : []).find(x => x.g === +g);
  if (R && (!lvl || R.lvl === +lvl)) rows.push({p: ME(), n: PROFILE.name, me: true, val: timed && R.time ? R.time : R.score, at: R.at, ver: '2.' + (g % 5) + '.0'});
  rows.sort((a, b) => (timed ? a.val - b.val : b.val - a.val) || a.at - b.at); rows.forEach((x, i) => x.rank = i + 1);
  return {timed, rows};
}
const valTxt = (v, timed) => timed ? fmtMs(v) : fmt(v);
/* Kategori puanı: ham puan oyunların zorluk katsayısıyla normalize edilir */
const CAT_W = k => 1 + (lHash(k) % 40) / 100;
function catBoard(k) {
  const myM = (typeof MASTERY_ALL !== 'undefined' ? MASTERY_ALL : []).find(m => m.k === k);
  const rows = POOL.map(p => { const raw = Math.round((p.aff === k ? 2.2 : .6 + (lHash(p.n + k) % 70) / 100) * Math.pow(p.skill, 1.1) * 9000); return {p, n: p.n, raw, pts: Math.round(raw / CAT_W(k)), at: p.at}; }).filter(x => x.raw > 300);
  if (myM) rows.push({p: ME(), n: PROFILE.name, me: true, raw: myM.xp, pts: Math.round(myM.xp / CAT_W(k)), at: PROFILE.joined});
  return rankRows(rows);
}
const MTIERS = [[0, 'Yeni'], [800, 'Çaylak'], [2000, 'Deneyimli'], [4000, 'Uzman'], [7500, 'Usta'], [12000, 'Efsane']];
const mTier = raw => MTIERS.filter(t => raw >= t[0]).pop()[1];

/* ---- Şehirler ligi ---- */
const geoOk = p => !p.hideGeo;
function cityBoard(off = 0) {
  const B = board('s', off, p => geoOk(p) && p.country === 'Türkiye' && p.city), C = {};
  LCITIES.forEach(c => C[c] = {c, pts: 0, n: 0, top: null, members: []});
  B.rows.forEach(x => { const c = C[x.p.city]; if (!c) return; c.members.push(x); c.n++; });
  Object.values(C).forEach(c => { c.members.sort((a, b) => b.pts - a.pts); c.top = c.members[0] || null; c.pts = c.members.slice(0, 30).reduce((s, x) => s + x.pts, 0); });
  const L = Object.values(C).sort((a, b) => b.pts - a.pts); L.forEach((c, i) => c.rank = i + 1);
  return {B, L, from: B.from, to: B.to, closed: B.closed};
}

/* ---- Arkadaşlar ve takımlar ---- */
const blockedL = () => store.get('blocked', []);
const friendNames = () => { const S = store.get('social', null); return (S && S.v === 1 ? S.friends.map(f => f.n) : [...(typeof QFRIENDS !== 'undefined' ? QFRIENDS.map(f => f[0]) : []), 'PixelQueen', 'AtlasTR', 'KaptanDeniz', 'ZeynepPro', 'Mavi06', 'Pars35', 'NovaTR']).filter((n, i, a) => a.indexOf(n) === i && !blockedL().includes(n)); };
function clanBoard(off = 0) {
  const B = board('s', off), M = {};
  CLANS.forEach((c, i) => M[c] = {c, ic: CLAN_IC[i], pts: 0, n: 0, max: 25 + (lHash(c) % 4) * 5, members: []});
  B.rows.forEach(x => { const c = x.p.clan && M[x.p.clan]; if (c) { c.members.push(x); c.n++; } });
  /* Katkı kuralı: en iyi 20 üyenin puanı, üye başına haftalık en fazla 5.000 */
  Object.values(M).forEach(c => { c.members.sort((a, b) => b.pts - a.pts); const wk = Math.max(1, (Math.min(Date.now(), B.to) - B.from) / (7 * DAY)); c.pts = c.members.slice(0, 20).reduce((s, x) => s + Math.min(x.pts, Math.round(5000 * wk)), 0); });
  const L = Object.values(M).sort((a, b) => b.pts - a.pts); L.forEach((c, i) => c.rank = i + 1);
  return {L, from: B.from, to: B.to, closed: B.closed};
}

/* ---- Lig puanı (LP), XP'den ayrı ---- */
const SEASON_START_LEAGUE = {8: ['Elmas II', 40]};
const PAST_SEASONS = no => { const r = lRng('ps' + no), base = Math.max(6, 13 - (8 - no)), st = Math.min(14, Math.max(3, base + Math.floor(r() * 2))); return {no, league: LSTEPS[st], lp: Math.floor(r() * 90), rank: 300 + Math.floor(r() * 2400), players: 52000 + no * 3100, rw: {coin: 300 + st * 120, gem: st >= 9 ? 10 + (st - 9) * 5 : 0, xp: 200 + st * 60}}; };
function lpLedger(season) {
  const s = season || seasonOf(Date.now()), out = [], from = s.from, to = Math.min(Date.now(), s.to);
  (typeof VALID !== 'undefined' ? VALID : []).filter(e => e.t >= from && e.t < to).forEach(e => out.push({t: e.t, d: e.top3 ? 10 : e.fin ? 4 : -2, ic: e.top3 ? '🏁' : e.fin ? '✅' : '➖', txt: `${byId(e.g).n} · ${e.src || 'Oyun oturumu'}`}));
  const T = store.get('tourn', {}) || {};
  Object.entries(T.settled || {}).forEach(([id, x]) => { if (x.at >= from && x.at < to && x.rank) out.push({t: x.at, d: x.rank <= 3 ? 40 : x.rank <= 10 ? 20 : x.rank <= 50 ? 8 : -5, ic: x.rank <= 3 ? '🏆' : x.rank <= 50 ? '🎖️' : '📉', txt: `Turnuva · ${x.rank}. sıra / ${fmt(x.n || 0)}`, href: `turnuva-sonuclari.html?t=${id}`}); });
  (T.duels || []).forEach(d => { if (!d.my || d.my.at < from || d.my.at >= to) return; const o = lRng(d.id + d.opp)(); const win = d.my.score >= 470000 + o * 40000; out.push({t: d.my.at, d: win ? 15 : -10, ic: win ? '⚔️' : '💔', txt: `Düello · ${d.opp}`, href: `duello-detay.html?d=${d.id}`}); });
  return out.sort((a, b) => a.t - b.t);
}
/* Defterden lig ilerlemesi: 100 LP'de yükselme, 0 altında bir basamak düşme (75 LP ile) */
function leagueState(season) {
  const s = season || seasonOf(Date.now()), st0 = SEASON_START_LEAGUE[s.no] || [PAST_SEASONS(s.no - 1).league, 30];
  let step = stepOf(st0[0]), lp = st0[1], hist = [{t: s.from, step, lp}], peak = step, moves = [];
  lpLedger(s).forEach(x => {
    lp += x.d;
    if (step >= 15) { if (lp >= 200 && step < 16) { step++; lp -= 200; moves.push([x.t, '▲', LSTEPS[step]]); } }
    else if (lp >= 100) { step++; lp -= 100; moves.push([x.t, '▲', LSTEPS[step]]); }
    if (lp < 0) { if (step > 0 && step % 3 !== 0) { step--; lp = 75; moves.push([x.t, '▼', LSTEPS[step]]); } else lp = 0; }
    peak = Math.max(peak, step); hist.push({t: x.t, step, lp, x});
  });
  return {season: s, league: LSTEPS[step], step, lp, need: step >= 15 ? 200 : 100, peak: LSTEPS[peak], start: st0, hist, moves, ruleV: LRULE_V(s.no)};
}
/* Profildeki lig etiketi güncel tutulur (turnuva uygunluğu buna bakar) */
(() => { if (FRESH) return; const L = leagueState().league; if (PROFILE.league !== L) saveProfile({league: L}); })();
const simLeague = p => LSTEPS[Math.min(16, Math.floor(Math.pow(p.skill, .9) * 15.4 + (lHash(p.n + 'lg') % 3) - 1))] || LSTEPS[0];
const LEAGUE_REWARDS = TIERS.map((t, i) => [t[0], {coin: 200 + i * 250, gem: i >= 3 ? (i - 2) * 15 : 0, xp: 150 + i * 120, item: i >= 4 ? `${t[1]} ${t[0]} sezon çerçevesi` : null}]);

/* ---- Görünüm parçaları ---- */
const nameCell = (x, o = {}) => { const p = x.p || pByName(x.n); return `${lAv(x.n)} <a href="profil.html?u=${encodeURIComponent(x.n)}">${esc(x.n)}</a>${o.geo !== false && !p.hideGeo ? ` <small class="muted">${flagOf(p.country)}${p.city && o.city !== false ? ' ' + p.city : ''}</small>` : ''}${o.clan && p.clan ? ` <small class="muted">· ${esc(p.clan)}</small>` : ''}`; };
const chg = (a, b) => b == null ? '<span class="muted">yeni</span>' : a < b ? `<span class="green">▲ ${b - a}</span>` : a > b ? `<span class="red">▼ ${a - b}</span>` : '<span class="muted">–</span>';
const medal = r => r <= 3 ? ['🥇', '🥈', '🥉'][r - 1] : r;
/* Tablo: ilk 'top' satır + oyuncunun kendi satırı (listede yoksa) */
function lbTable(rows, cols, top = 20) {
  const T = rows.slice(0, top), me = rows.find(x => x.me); if (me && me.rank > top) T.push(null, me);
  return `<div class="tbl-wrap"><table class="table"><thead><tr><th>#</th>${cols.map(c => `<th>${c[0]}</th>`).join('')}</tr></thead><tbody>${T.map(x => x ? `<tr class="${x.me ? 'me' : ''}"><td><b>${medal(x.rank)}</b></td>${cols.map(c => `<td>${c[1](x)}</td>`).join('')}</tr>` : `<tr><td colspan="${cols.length + 1}" class="muted" style="text-align:center">⋯</td></tr>`).join('')}</tbody></table></div>`;
}
const myCard = (rows, unit = 'puan') => { const me = rows.find(x => x.me); return me ? `<div class="big-stat"><span class="ic">🧑</span><div><b>${me.rank}. / ${fmt(rows.length)}</b><small>Senin sıran · ${fmt(me.pts != null ? me.pts : me.val)} ${unit}</small></div></div>` : `<div class="big-stat"><span class="ic">🙈</span><div><b>—</b><small>Bu listede görünmüyorsun</small></div></div>`; };
const pctTop = (r, n) => Math.max(1, Math.ceil(r / n * 100));

/* ---- Alt menü ---- */
const LNAV = [
  ['Liderlik', '🏆', [['genel-liderlik.html', 'Genel', 'genel'], ['gunluk-liderlik.html', 'Günlük', 'gun'], ['haftalik-liderlik.html', 'Haftalık', 'hafta'], ['aylik-liderlik.html', 'Aylık', 'ay'], ['tum-zamanlar.html', 'Tüm Zamanlar', 'tum']]],
  ['Oyun & Kategori', '🎮', [['oyun-liderligi.html', 'Oyun Bazlı', 'oyun'], ['kategori-liderligi.html', 'Kategori', 'kat']]],
  ['Bölgesel', '🌍', [['turkiye-liderligi.html', 'Türkiye', 'tr'], ['dunya-liderligi.html', 'Dünya', 'dunya'], ['sehirler-ligi.html', 'Şehirler Ligi', 'sehir'], ['sehir-sampiyonlari.html', 'Şehir Şampiyonları', 'sampiyon']]],
  ['Sosyal', '👥', [['arkadas-siralamasi.html', 'Arkadaşlar', 'arkadas'], ['takim-siralamasi.html', 'Takımlar', 'takim']]],
  ['Lig & Sezon', '🛡️', [['lig-merkezi.html', 'Lig Merkezi', 'lig'], ['lig-ilerlemem.html', 'Lig İlerlemem', 'ilerleme'], ['sezon-merkezi.html', 'Sezon Merkezi', 'sezon'], ['sezon-gecmisi.html', 'Sezon Geçmişi', 'gecmis']]]
];
function lRefresh() {
  const el = document.getElementById('lNav');
  if (el) {
    const cur = document.body.dataset.ln, grp = LNAV.find(g => g[2].some(x => x[2] === cur)) || LNAV[0], S = leagueState(), G = general(), me = G.find(x => x.me);
    el.innerHTML = `<div class="acct-top">${LNAV.map(g => `<a href="${g[2][0][0]}" class="${g === grp ? 'on' : ''}">${g[1]} ${g[0]}</a>`).join('')}</div>`
      + `<div class="acct-sub">${grp[2].map(x => `<a href="${x[0]}" class="${x[2] === cur ? 'on' : ''}">${x[1]}</a>`).join('')}</div>`
      + `<div class="wres"><span>🏆 Genel <b>#${me.rank}</b></span><span>${tierIc(S.league)} <b>${S.league}</b> · ${S.lp} LP</span><span>📅 <b>Sezon ${S.season.no}</b> · ${qLeft(S.season.to - Date.now())}</span><span>🏙️ <b>${LB.city || 'Şehir seçilmedi'}</b></span><span>🛡️ <b>${MY_CLAN ? esc(MY_CLAN) : 'Takımsız'}</b></span></div>`;
    if (!SESSION && !document.querySelector('.guest-note')) el.insertAdjacentHTML('afterend', `<div class="note guest-note">👋 Giriş yapmadın, <b>örnek bir oyuncunun sıralamaları</b> gösteriliyor. Tercihler yalnız bu tarayıcıda saklanır. <a href="giris.html?next=${location.pathname.split('/').pop()}" style="color:var(--cyan);font-weight:800">Giriş yap</a> · <a href="uye-ol.html" style="color:var(--cyan);font-weight:800">Ücretsiz üye ol</a></div>`);
  }
  if (typeof draw === 'function') draw();
}
if (typeof qRefresh !== 'undefined') qRefresh = lRefresh;
