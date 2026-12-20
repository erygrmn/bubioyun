/* =========================================================
   Oyun Dünyası – Sosyal platform motoru (ekran 132–152)
   Arkadaşlık, istekler, mesajlar, sohbet ve oyun odaları, takip,
   topluluk akışı, takımlar, usta-çırak, engelleme ve şikayetler.
   Sunucunun yapacağı denetimler (engel, gizlilik, yaş, hız sınırı,
   moderasyon, yetki) tarayıcıda aynı kurallarla taklit edilir.
   Durum localStorage 'social' anahtarında; 'blocked' ve 'following'
   eski anahtarları da (profil ve gizlilik sayfaları için) eşitlenir.
   Bağımlılık: app.js, account.js, world.js, quests.js, leaders.js
   ========================================================= */
const SC_KEY = 'social';
const scId = p => p + Date.now().toString(36).slice(-5).toUpperCase() + Math.floor(Math.random() * 1296).toString(36).toUpperCase().padStart(2, '0');
const scAge = () => new Date().getFullYear() - (PROFILE.birthYear || 2004);
const ageBand = n => n === PROFILE.name ? (scAge() < 13 ? 'u13' : scAge() < 18 ? 'teen' : 'adult') : (h => h < 10 ? 'u13' : h < 32 ? 'teen' : 'adult')(lHash(n + 'age') % 100);
const BAND_TXT = {u13: '13 yaş altı', teen: '13–17', adult: '18+'};
/* 13 yaş altı ile yetişkin hesaplar arasında arkadaşlık dışı iletişim kapalıdır */
const ageGap = n => { const a = ageBand(PROFILE.name), b = ageBand(n); return (a === 'u13' && b === 'adult') || (a === 'adult' && b === 'u13'); };

/* ---- Başlangıç verisi ---- */
const SEED_FRIENDS = ['GeceKurtları', 'PixelPrenses', 'TurboAli', 'BulmacaUstası', 'YarışKralı', 'GameMaster', 'Legend34', 'NightWolf', 'PixelQueen', 'AtlasTR', 'KaptanDeniz', 'ZeynepPro', 'Mavi06', 'Pars35', 'NovaTR'];
function scDefault() {
  const legacyB = store.get('blocked', []) || [], legacyF = store.get('following', []) || [];
  return {v: 1, rev: 1,
    friends: FRESH ? [] : SEED_FRIENDS.map((n, i) => ({n, at: NOW - (30 + i * 23) * DAY})),
    reqIn: FRESH ? [] : [['DriftQueen', 2], ['KediKral', 20], ['SessizNinja', 50], ['ElifQ', 70]].map(([n, h]) => ({id: 'RQ' + lHash(n) % 9999, n, at: NOW - h * 3600e3, msg: h < 30 ? 'Birlikte yarışalım mı?' : ''})),
    reqOut: FRESH ? [] : [{id: 'RO1', n: 'RaceMaster', at: NOW - 30 * 3600e3, st: 'bekliyor'}, {id: 'RO2', n: 'SpeedX', at: NOW - 5 * DAY, st: 'reddedildi'}],
    blocked: legacyB.map(n => ({n, at: NOW - 3 * DAY, why: ''})),
    following: [...new Set((FRESH ? [] : ['PixelQueen', 'NightWolf', 'TurboTR', 'RaceMaster', 'DriftQueen', 'Legend34']).concat(legacyF))],
    rmFollowers: [], fprefs: {approve: false, hideLists: false},
    convos: {}, sendLog: [],
    rooms: {in: null, msgs: {}},
    groom: null, groomsMine: [],
    team: FRESH ? null : 'Oyun Klanı', teamRole: 'Yardımcı', teamAt: NOW - 120 * DAY,
    myTeams: {}, roles: {}, kicked: [], invites: [], teamSet: {}, apps: {done: {}}, appsOut: [],
    tq: {don: {}, claimed: {}}, matches: [],
    mentor: {reqs: [], me: false, topics: []},
    reports: [], posts: [], likes: {}, comments: {}, hidden: []};
}
function scLoad() {
  const s = store.get(SC_KEY, null);
  if (!s || s.v !== 1) return scDefault();
  const o = Object.assign(scDefault(), s);
  /* profil sayfasından yapılan engel/takip değişiklikleri buraya da yansır */
  const lb = store.get('blocked', []) || [];
  o.blocked = o.blocked.filter(b => lb.includes(b.n)).concat(lb.filter(n => !o.blocked.some(b => b.n === n)).map(n => ({n, at: Date.now(), why: ''})));
  const lf = store.get('following', null); if (Array.isArray(lf)) o.following = lf;
  return o;
}
let SC = scLoad();
function scSync(s) { store.set('blocked', s.blocked.map(b => b.n)); store.set('following', s.following); }
function scTx(fn, okMsg) {
  const cur = store.get(SC_KEY, null);
  if (cur && cur.rev !== SC.rev) { SC = scLoad(); toast('⚠️ Sosyal verilerin başka bir sekmede değişti. Güncel hali yüklendi, tekrar dene.'); sRefresh(); return false; }
  const s = JSON.parse(JSON.stringify(SC));
  try { fn(s); } catch (e) { toast('✖ ' + e.message); sRefresh(); return false; }
  s.rev++; store.set(SC_KEY, s); scSync(s); SC = s; if (okMsg) toast(okMsg); sRefresh(); return true;
}

/* ---- Oyuncu bilgisi, durum ve gizlilik ---- */
const isFr = n => SC.friends.some(f => f.n === n);
const isBl = n => SC.blocked.some(b => b.n === n);
/* Karşı tarafın seni engellediği (sunucuda bilinir; burada sabit örnek) */
const blocksMe = n => ['ToxicTR', 'Gölge27'].includes(n);
const OPRIV = n => { const q = (typeof QFRIENDS !== 'undefined' ? QFRIENDS : []).find(f => f[0] === n), h = lHash(n + 'pv') % 10;
  return {online: q ? q[1] : ['all', 'friends', 'friends', 'off'][h % 4], msg: h < 6 ? 'friends' : h < 9 ? 'all' : 'none', search: h !== 7, follow: h < 8 ? 'all' : 'approve'}; };
const realName = n => POOL.some(p => p.n === n) || SEED_FRIENDS.includes(n) || n === PROFILE.name || ['DriftQueen', 'KediKral', 'SessizNinja', 'ElifQ', 'ToxicTR'].includes(n);
const lvOf = n => n === PROFILE.name ? LV.level : 3 + Math.round(pByName(n).skill * 45) + lHash(n + 'lv') % 4;
function presence(n) {
  const r = lRng(n + Math.floor(Date.now() / (10 * 60e3))), x = r(), g = GAMES[Math.floor(r() * GAMES.length)];
  return x < .3 ? {st: 'game', g, txt: `🎮 ${g.n} oynuyor`} : x < .55 ? {st: 'on', txt: '🟢 Çevrimiçi'} : {st: 'off', txt: `⚫ ${ago(Date.now() - Math.floor(r() * 72) * 3600e3 - 600e3)} görüldü`};
}
/* Çevrimiçi durumu karşı tarafın gizlilik ayarına göre gösterilir */
const presenceFor = n => { const p = OPRIV(n).online; return p === 'off' || (p === 'friends' && !isFr(n)) ? {st: 'hid', txt: '🔒 Durum gizli'} : presence(n); };
const avOf = n => lAv(n);

/* ---- Arkadaşlık ---- */
function canRequest(s, n) {
  if (n === PROFILE.name) throw new Error('Kendine istek gönderemezsin');
  if (!realName(n)) throw new Error('Böyle bir oyuncu bulunamadı');
  if (s.blocked.some(b => b.n === n)) throw new Error(`${n} engelli. Önce engeli kaldırmalısın`);
  if (blocksMe(n)) throw new Error('Bu oyuncuya istek gönderilemiyor');
  if (s.friends.some(f => f.n === n)) throw new Error('Zaten arkadaşsınız');
  if (s.reqOut.some(r => r.n === n && r.st === 'bekliyor')) throw new Error('Bu oyuncuya zaten bekleyen bir isteğin var');
  if (ageGap(n)) throw new Error('Yaş politikası gereği bu oyuncuya istek gönderilemiyor');
  if (s.friends.length >= 300) throw new Error('Arkadaş sınırına (300) ulaştın');
}
function sendReq(n, msg) {
  return scTx(s => {
    canRequest(s, n);
    const inc = s.reqIn.find(r => r.n === n);
    if (inc) { s.reqIn = s.reqIn.filter(r => r !== inc); s.friends.unshift({n, at: Date.now()}); return; } /* karşılıklı istek: doğrudan arkadaş olunur */
    s.reqOut = s.reqOut.filter(r => r.n !== n); s.reqOut.unshift({id: scId('RO'), n, at: Date.now(), st: 'bekliyor', msg: String(msg || '').slice(0, 120)});
  }, SC.reqIn.some(r => r.n === n) ? `🤝 ${n} ile artık arkadaşsınız (o da sana istek göndermişti).` : `📨 ${n} oyuncusuna arkadaşlık isteği gönderildi.`);
}
const acceptReq = id => { const r = SC.reqIn.find(x => x.id === id); return r && scTx(s => { if (s.blocked.some(b => b.n === r.n)) throw new Error('Engellediğin bir oyuncunun isteğini kabul edemezsin'); s.reqIn = s.reqIn.filter(x => x.id !== id); if (!s.friends.some(f => f.n === r.n)) s.friends.unshift({n: r.n, at: Date.now()}); }, `🤝 ${r.n} artık arkadaşın.`); };
const rejectReq = id => { const r = SC.reqIn.find(x => x.id === id); return r && scTx(s => { s.reqIn = s.reqIn.filter(x => x.id !== id); }, 'İstek reddedildi. Karşı tarafa bildirim gönderilmez.'); };
const cancelReq = id => scTx(s => { const r = s.reqOut.find(x => x.id === id); if (!r || r.st !== 'bekliyor') throw new Error('Bu istek artık beklemede değil'); s.reqOut = s.reqOut.filter(x => x.id !== id); }, 'İstek geri çekildi.');
const unfriend = n => scTx(s => { if (!s.friends.some(f => f.n === n)) throw new Error('Bu oyuncu arkadaş listende değil'); s.friends = s.friends.filter(f => f.n !== n); }, `${n} arkadaş listenden çıkarıldı.`);

/* ---- Engelleme: mesaj, davet, istek ve profil erişimi anında kesilir ---- */
function blockUser(n, why) {
  return scTx(s => {
    if (n === PROFILE.name) throw new Error('Kendini engelleyemezsin');
    if (!realName(n)) throw new Error('Böyle bir oyuncu bulunamadı');
    if (s.blocked.some(b => b.n === n)) throw new Error('Bu oyuncu zaten engelli');
    s.blocked.unshift({n, at: Date.now(), why: why || ''});
    s.friends = s.friends.filter(f => f.n !== n); s.reqIn = s.reqIn.filter(r => r.n !== n); s.reqOut = s.reqOut.filter(r => r.n !== n);
    s.following = s.following.filter(x => x !== n); if (!s.rmFollowers.includes(n)) s.rmFollowers.push(n);
    s.invites = s.invites.filter(i => i.n !== n);
  }, `🚫 ${n} engellendi. Sana mesaj, istek veya davet gönderemez.`);
}
const unblockUser = n => scTx(s => { s.blocked = s.blocked.filter(b => b.n !== n); s.rmFollowers = s.rmFollowers.filter(x => x !== n); }, `${n} oyuncusunun engeli kaldırıldı.`);

/* ---- Moderasyon ve hız sınırı ---- */
const BADW = ['aptal', 'salak', 'gerizekalı', 'mal ', 'şerefsiz', 'lanet', 'idiot', 'stupid'];
function modCheck(txt) {
  const t = ' ' + String(txt).toLocaleLowerCase('tr') + ' ';
  if (!String(txt).trim()) throw new Error('Boş mesaj gönderilemez');
  if (String(txt).length > 300) throw new Error('Mesaj en fazla 300 karakter olabilir');
  if (BADW.some(w => t.includes(w.trim().length < 4 ? ' ' + w : w))) throw new Error('Mesaj topluluk kurallarına uymayan bir ifade içeriyor');
  if (/(https?:\/\/|www\.)/i.test(txt)) throw new Error('Güvenliğin için bağlantı paylaşılamaz');
  if (/(\+?\d[\d\s-]{9,})|[\w.]+@[\w-]+\.\w+/.test(txt)) throw new Error('Telefon veya e-posta gibi kişisel bilgiler paylaşılamaz');
}
/* 30 saniyede en fazla 5 mesaj */
function rateCheck(s) { const now = Date.now(); s.sendLog = s.sendLog.filter(t => now - t < 30000); if (s.sendLog.length >= 5) throw new Error(`Çok hızlı mesaj gönderiyorsun. ${Math.ceil((30000 - (now - s.sendLog[0])) / 1000)} sn bekle`); s.sendLog.push(now); }

/* ---- Özel mesajlar ---- */
const REPLIES = ['Olur, akşam bakarız 👍', 'Haha süper 😄', 'Şu an oyundayım, sonra yazarım', 'Yeni rekorumu gördün mü? 🏁', 'Takıma katılıyor musun?', 'Tamamdır!', 'Düello atar mısın? ⚔️'];
function seedConvo(n) {
  const r = lRng('cv' + n), k = 2 + Math.floor(r() * 4), base = NOW - Math.floor(r() * 96) * 3600e3, L = [];
  for (let i = 0; i < k; i++) L.push({id: 'm' + i, me: i % 2 === 1, t: base + i * 7 * 60e3, txt: i % 2 ? ['Selam!', 'Bugün turnuva var mı?', 'Hazırım', 'Yarın oynayalım'][i % 4] : REPLIES[Math.floor(r() * REPLIES.length)]});
  return L;
}
const convoList = () => {
  const names = [...new Set(Object.keys(SC.convos).concat(FRESH ? [] : SEED_FRIENDS.slice(0, 7)))].filter(n => !isBl(n));
  return names.map(n => { const c = SC.convos[n] || {}, m = (c.msgs || seedConvo(n)); return {n, msgs: m, last: m[m.length - 1], muted: !!c.muted, unread: c.read != null ? m.filter(x => !x.me && x.t > c.read).length : (lHash(n) % 3 === 0 ? 1 : 0)}; }).sort((a, b) => (b.last ? b.last.t : 0) - (a.last ? a.last.t : 0));
};
/* Mesaj yetkisi: engel, karşı tarafın ayarı, yaş ve senin mesaj ayarın */
function msgWhy(n) {
  if (isBl(n)) return 'Bu oyuncuyu engelledin';
  if (blocksMe(n)) return 'Bu oyuncu mesaj almıyor';
  const pv = OPRIV(n).msg;
  if (!isFr(n) && ageGap(n)) return 'Yaş politikası gereği yalnız arkadaşlar mesajlaşabilir';
  if (pv === 'none' && !isFr(n)) return 'Bu oyuncu mesaj almıyor';
  if (pv === 'friends' && !isFr(n)) return 'Bu oyuncu yalnız arkadaşlarından mesaj alıyor';
  return '';
}
function sendMsg(n, txt) {
  return scTx(s => {
    const why = msgWhy(n); if (why) throw new Error(why);
    modCheck(txt); rateCheck(s);
    const c = s.convos[n] = s.convos[n] || {msgs: seedConvo(n), muted: false};
    c.msgs.push({id: scId('M'), me: true, t: Date.now(), txt: String(txt).trim()}); c.read = Date.now();
    c.msgs = c.msgs.slice(-80);
  });
}
function fakeReply(n) {
  if (presenceFor(n).st === 'off' || isBl(n)) return;
  setTimeout(() => { const s0 = store.get(SC_KEY, null); if (!s0 || !s0.convos[n]) return; SC = scLoad(); scTx(s => { s.convos[n].msgs.push({id: scId('M'), me: false, t: Date.now(), txt: REPLIES[(s.convos[n].msgs.length + lHash(n)) % REPLIES.length]}); if (!s.convos[n].muted && document.body.dataset.sn === 'mesaj' && typeof openN !== 'undefined' && openN === n) s.convos[n].read = Date.now(); }); }, 1600);
}
const muteConvo = n => scTx(s => { const c = s.convos[n] = s.convos[n] || {msgs: seedConvo(n)}; c.muted = !c.muted; }, (SC.convos[n] || {}).muted ? '🔔 Bildirimler açıldı' : '🔕 Konuşma sessize alındı');
const markRead = n => { const c = SC.convos[n]; if (c && c.read && !convoList().find(x => x.n === n).unread) return; scTx(s => { const c2 = s.convos[n] = s.convos[n] || {msgs: seedConvo(n)}; c2.read = Date.now(); }); };

/* ---- Şikayetler ---- */
const REASONS = [['taciz', '😠 Taciz veya zorbalık'], ['kufur', '🤬 Hakaret / küfür'], ['hile', '🕹️ Hile veya hata istismarı'], ['spam', '📢 Spam / dolandırıcılık'], ['uygunsuz', '🔞 Uygunsuz içerik'], ['kimlik', '🎭 Kimlik taklidi'], ['diger', '❓ Diğer']];
const reasonTxt = k => (REASONS.find(r => r[0] === k) || REASONS[6])[1];
function fileReport(o) {
  let id = null;
  const ok = scTx(s => {
    if (!o.n || !realName(o.n)) throw new Error('Şikayet edilen oyuncu bulunamadı');
    if (o.n === PROFILE.name) throw new Error('Kendini şikayet edemezsin');
    if (!REASONS.some(r => r[0] === o.why)) throw new Error('Bir şikayet nedeni seç');
    if (String(o.txt || '').trim().length < 10) throw new Error('Kısa bir açıklama yaz (en az 10 karakter)');
    if (s.reports.some(r => r.n === o.n && r.why === o.why && Date.now() - r.at < DAY && r.ref === (o.ref || ''))) throw new Error('Aynı konuda 24 saat içinde zaten şikayette bulundun');
    id = 'SK-' + new Date().getFullYear() + '-' + String(lHash(o.n + Date.now()) % 90000 + 10000);
    s.reports.unshift({id, n: o.n, why: o.why, txt: String(o.txt).trim().slice(0, 500), ref: o.ref || '', ev: o.ev || [], src: o.src || 'Profil', at: Date.now()});
    if (o.block && !s.blocked.some(b => b.n === o.n)) { s.blocked.unshift({n: o.n, at: Date.now(), why: 'Şikayet ile birlikte'}); s.friends = s.friends.filter(f => f.n !== o.n); }
  }, null);
  if (ok) toast(`🛡️ Şikayetin alındı. Takip numarası: ${id}`);
  return ok ? id : null;
}
/* Durum zaman çizelgesi: alındı → incelemede → karar (moderatör kararı kayda geçer) */
function repState(r) {
  const age = Date.now() - r.at, h = lHash(r.id) % 3;
  const dec = h === 0 ? ['✔ İhlal tespit edildi', 'Oyuncuya 7 günlük sohbet kısıtlaması uygulandı.'] : h === 1 ? ['⚠️ Uyarı verildi', 'Oyuncu topluluk kuralları konusunda uyarıldı.'] : ['ℹ️ İhlal bulunamadı', 'Sunulan kanıtlar kural ihlali için yeterli bulunmadı.'];
  const steps = [['📥', 'Alındı', r.at], ['🔎', 'İncelemede', r.at + 2 * 3600e3], ['⚖️', 'Karar verildi', r.at + 26 * 3600e3]];
  const cur = age >= 26 * 3600e3 ? 2 : age >= 2 * 3600e3 ? 1 : 0;
  return {steps, cur, dec: cur === 2 ? dec : null, mod: 'Moderatör #' + (lHash(r.id + 'm') % 40 + 1)};
}

/* ---- Takip ---- */
const followersBase = () => FRESH ? [] : POOL.filter(p => lHash(p.n + 'fw') % 9 === 0).slice(0, 26).map(p => p.n).concat(['PixelQueen', 'TurboAli', 'GeceKurtları']);
const myFollowers = () => [...new Set(followersBase())].filter(n => !SC.rmFollowers.includes(n) && !isBl(n));
const followUser = n => scTx(s => {
  if (s.following.includes(n)) { s.following = s.following.filter(x => x !== n); return; }
  if (s.blocked.some(b => b.n === n) || blocksMe(n)) throw new Error('Bu oyuncu takip edilemiyor');
  if (OPRIV(n).follow === 'approve' && !s.friends.some(f => f.n === n)) throw new Error(`${n} takip isteklerini onaylıyor. Önce arkadaşlık isteği gönder`);
  s.following.unshift(n);
}, SC.following.includes(n) ? 'Takip bırakıldı.' : `➕ ${n} takip ediliyor.`);

/* ---- Topluluk akışı ---- */
const FEED_KINDS = [['🏆', 'turnuvada {r}. oldu', 'Turnuva'], ['🏅', '“{b}” rozetini kazandı', 'Rozet'], ['🔥', '{g} oyununda yeni rekor kırdı', 'Rekor'], ['🛡️', '{l} ligine yükseldi', 'Lig'], ['🧩', '{g} oyununu %100 tamamladı', 'Tamamlama']];
const BADGE_N = ['Hız Şeytanı', 'Bulmaca Ustası', '30 Gün Seri', 'Keskin Nişancı', 'Kâşif', 'Koleksiyoncu'];
function feedSeed() {
  const L = [], names = FRESH ? [] : [...new Set(SC.following.concat(SEED_FRIENDS.slice(0, 6), POOL.slice(0, 12).map(p => p.n)))];
  names.forEach((n, i) => { const r = lRng('fd' + n + Math.floor(Date.now() / DAY)), k = FEED_KINDS[Math.floor(r() * FEED_KINDS.length)], g = GAMES[Math.floor(r() * GAMES.length)];
    L.push({id: 'F' + lHash(n + k[2]) % 99999, n, ic: k[0], kind: k[2], txt: k[1].replace('{r}', 1 + Math.floor(r() * 5)).replace('{b}', BADGE_N[Math.floor(r() * BADGE_N.length)]).replace('{g}', g.n).replace('{l}', simLeague(pByName(n))), g: g.id, at: Date.now() - Math.floor(r() * 40 + i) * 3600e3, likes: Math.floor(r() * 80)}); });
  return L;
}
const feedAll = () => SC.posts.map(p => Object.assign({mine: true}, p)).concat(feedSeed()).filter(p => !isBl(p.n) && !SC.hidden.includes(p.id)).sort((a, b) => b.at - a.at);
const REACTS = ['👍', '🔥', '🎉', '😮'];
function sharePost(src, note) {
  return scTx(s => {
    if (!src) throw new Error('Paylaşılacak bir başarı seç');
    if (note) modCheck(note);
    if (s.posts.some(p => p.src === src.key)) throw new Error('Bu başarıyı zaten paylaştın');
    s.posts.unshift({id: scId('P'), n: PROFILE.name, ic: src.ic, kind: src.kind, txt: src.txt, note: String(note || '').trim().slice(0, 200), src: src.key, at: Date.now(), likes: 0});
  }, '📣 Başarın toplulukta paylaşıldı.');
}
const reactPost = (id, e) => scTx(s => { s.likes[id] = s.likes[id] === e ? null : e; });
function commentPost(id, txt) { return scTx(s => { modCheck(txt); rateCheck(s); (s.comments[id] = s.comments[id] || []).push({n: PROFILE.name, t: Date.now(), txt: String(txt).trim()}); }, '💬 Yorumun eklendi.'); }
const delPost = id => scTx(s => { s.posts = s.posts.filter(p => p.id !== id); }, 'Paylaşım kaldırıldı.');

/* ---- Sohbet odaları ---- */
const CROOMS = [
  {id: 'genel', ic: '💬', n: 'Genel Sohbet', d: 'Herkese açık, her konudan sohbet', min: 13, cap: 200},
  {id: 'yaris', ic: '🏁', n: 'Yarış Tutkunları', d: 'Tur taktikleri, rekorlar ve araçlar', min: 7, cap: 120},
  {id: 'bulmaca', ic: '🧩', n: 'Bulmaca Köşesi', d: 'İpucu paylaşımı (çözüm vermek yasak)', min: 7, cap: 120},
  {id: 'turnuva', ic: '🏆', n: 'Turnuva Salonu', d: 'Turnuva duyuruları ve takım arama', min: 13, cap: 150},
  {id: 'kucuk', ic: '🧸', n: 'Minikler Odası', d: 'Yalnız hazır mesajlarla güvenli sohbet', min: 0, max: 12, cap: 80, safe: true},
  {id: 'yetiskin', ic: '☕', n: 'Strateji Kulübü', d: 'Derin strateji tartışmaları (18+)', min: 18, cap: 60}
];
const SAFE_MSGS = ['Merhaba! 👋', 'İyi oyunlar! 🎮', 'Tebrikler! 🎉', 'Benimle oynar mısın?', 'Teşekkürler 🙏', 'Görüşürüz! 👋'];
const ROOM_RULES = ['Saygılı ol; hakaret ve zorbalık yasaktır', 'Kişisel bilgi (telefon, adres, e-posta) paylaşma', 'Bağlantı paylaşmak yasaktır', 'Spam ve reklam yapma', 'Moderatör uyarılarına uy'];
const roomOk = R => { const a = scAge(); return a >= R.min && (R.max == null || a <= R.max); };
const roomPeople = R => { const r = lRng(R.id + Math.floor(Date.now() / (15 * 60e3))), n = Math.min(R.cap, 8 + Math.floor(r() * R.cap * .6)); return {n, names: POOL.filter(p => lHash(p.n + R.id) % 7 === 0).slice(0, 10).map(p => p.n)}; };
function roomMsgs(R) {
  const P = roomPeople(R), r = lRng('rm' + R.id + Math.floor(Date.now() / 3600e3)), base = Date.now() - 40 * 60e3;
  const T = R.safe ? SAFE_MSGS : ['Bu akşam turnuvaya kim geliyor?', 'Yeni sezon çok iyi başladı 🔥', 'Biri takım arıyor mu?', 'Rekor denemesi yapıyorum, şans dileyin 😅', 'GG herkese!', 'Elmas ligine çıktım sonunda 💎', 'Hangi oyun daha zor sizce?'];
  const seed = [...Array(6)].map((_, i) => ({n: P.names[i % P.names.length], t: base + i * 6 * 60e3, txt: T[Math.floor(r() * T.length)]}));
  return seed.concat(SC.rooms.msgs[R.id] || []).filter(m => !isBl(m.n)).sort((a, b) => a.t - b.t).slice(-40);
}
const joinRoom = id => scTx(s => { const R = CROOMS.find(x => x.id === id); if (!R) throw new Error('Oda bulunamadı'); if (!roomOk(R)) throw new Error(R.max != null ? 'Bu oda yalnız 12 yaş ve altı oyunculara açık' : `Bu oda ${R.min}+ yaş içindir`); s.rooms.in = id; }, null);
const leaveRoom = () => scTx(s => { s.rooms.in = null; }, '👋 Odadan çıktın.');
function roomSay(id, txt) {
  return scTx(s => { const R = CROOMS.find(x => x.id === id); if (s.rooms.in !== id) throw new Error('Mesaj yazmak için önce odaya gir'); if (R.safe && !SAFE_MSGS.includes(txt)) throw new Error('Bu odada yalnız hazır mesajlar kullanılabilir'); modCheck(txt); rateCheck(s);
    (s.rooms.msgs[id] = s.rooms.msgs[id] || []).push({n: PROFILE.name, t: Date.now(), txt: String(txt).trim()}); s.rooms.msgs[id] = s.rooms.msgs[id].slice(-30); });
}

/* ---- Oyun odaları ---- */
const MODES = [['klasik', '🏁 Klasik yarış'], ['zaman', '⏱️ Zamana karşı'], ['eleme', '💥 Eleme'], ['takim', '👥 Takım yarışı']];
const GREGIONS = [['ist', '🇹🇷 İstanbul', 18], ['fra', '🇩🇪 Frankfurt', 46], ['ams', '🇳🇱 Amsterdam', 52], ['use', '🇺🇸 ABD Doğu', 128]];
const modeTxt = k => (MODES.find(m => m[0] === k) || MODES[0])[1];
const regTxt = k => (GREGIONS.find(m => m[0] === k) || GREGIONS[0])[1];
const MP_GAMES = () => GAMES.filter(g => ['Yarış', 'Spor', 'Aksiyon', 'Beceri', 'Bulmaca'].includes(g.g)).slice(0, 14);
function publicRooms() {
  const slot = Math.floor(Date.now() / (5 * 60e3)), G = MP_GAMES(), L = [];
  for (let i = 0; i < 16; i++) {
    const r = lRng('gr' + i + slot), g = G[Math.floor(r() * G.length)], cap = [2, 4, 6, 8][Math.floor(r() * 4)], reg = GREGIONS[Math.floor(r() * (r() < .7 ? 2 : 4))];
    const host = POOL[Math.floor(r() * 200)].n, x = r(), st = x < .12 ? 'closed' : x < .22 ? 'started' : 'open';
    const n = st === 'open' ? 1 + Math.floor(r() * cap) : cap;
    L.push({id: 'R' + (1000 + (lHash('gr' + i + slot) % 8999)), g: g.id, mode: MODES[Math.floor(r() * MODES.length)][0], cap, n, reg: reg[0], ping: reg[2] + Math.floor(r() * 20), vis: r() < .2 ? 'private' : 'public', host, st, at: Date.now() - Math.floor(r() * 20) * 60e3});
  }
  return L;
}
/* Uygunluk: yaş sınırı ve cihaz desteği; dolu/kapalı/başlamış odalar ayrılır */
function roomFit(R) {
  const g = byId(R.g);
  if (R.st === 'closed') return ['closed', '🔒 Kapalı'];
  if (R.st === 'started') return ['closed', '▶ Maç başladı'];
  if (R.n >= R.cap) return ['full', '⛔ Dolu'];
  if (g.age > scAge()) return ['bad', `🔞 ${g.age}+ yaş`];
  if (MOBILE ? !g.mobile : !g.desktop) return ['bad', `📵 ${MOBILE ? 'Mobilde' : 'Masaüstünde'} desteklenmiyor`];
  return ['ok', '✅ Katılabilirsin'];
}
const roomTok = () => Math.random().toString(36).slice(2, 10).toUpperCase();
function createGRoom(o) {
  let id = null;
  const ok = scTx(s => {
    const g = byId(o.g); if (!MP_GAMES().some(x => x.id === g.id)) throw new Error('Bu oyun çok oyunculu odaları desteklemiyor');
    if (!MODES.some(m => m[0] === o.mode)) throw new Error('Geçersiz oyun modu');
    if (![2, 4, 6, 8].includes(+o.cap)) throw new Error('Kapasite 2, 4, 6 veya 8 olmalı');
    if (o.mode === 'takim' && +o.cap < 4) throw new Error('Takım yarışı en az 4 kişilik oda ister');
    if (o.pass && !/^[A-Za-z0-9]{4,12}$/.test(o.pass)) throw new Error('Parola 4–12 harf/rakam olmalı');
    if (g.age > scAge()) throw new Error('Bu oyun yaş sınırın nedeniyle kullanılamaz');
    if (s.groom && s.groom.st !== 'done') throw new Error('Zaten açık bir odan var. Önce ondan çık');
    id = 'R' + String(lHash(PROFILE.name + Date.now()) % 89999 + 10000);
    s.groom = {id, g: g.id, mode: o.mode, cap: +o.cap, reg: o.reg, vis: o.pass ? 'private' : 'public', pass: o.pass || '', tok: roomTok(), host: PROFILE.name, at: Date.now(), st: 'lobby',
      P: [{n: PROFILE.name, ready: false, team: 'A'}], invited: (o.inv || []).filter(n => isFr(n))};
  }, null);
  return ok ? id : null;
}
function joinGRoom(R, pass, tok) {
  return scTx(s => {
    if (s.groom && s.groom.st !== 'done' && s.groom.id !== R.id) throw new Error('Önce diğer odandan çık');
    const f = roomFit(R); if (f[0] !== 'ok') throw new Error('Bu odaya katılınamaz: ' + f[1]);
    if (R.vis === 'private' && !(tok && tok === R.tok) && String(pass || '').toUpperCase() !== String(R.pass || 'DEMO').toUpperCase()) throw new Error('Parola veya davet bağlantısı hatalı');
    const P = [{n: R.host, ready: true, team: 'A', host: true}]; for (let i = 1; i < R.n; i++) P.push({n: POOL[(lHash(R.id) + i * 7) % 300].n, ready: lHash(R.id + i) % 3 > 0, team: i % 2 ? 'B' : 'A'});
    P.push({n: PROFILE.name, ready: false, team: P.length % 2 ? 'B' : 'A'});
    s.groom = Object.assign({}, R, {host: R.host, st: 'lobby', P, joinedAt: Date.now(), tok: R.tok || roomTok()});
  }, `🚪 ${R.id} odasına katıldın.`);
}
const leaveGRoom = () => scTx(s => { if (s.groom && s.groom.host === PROFILE.name) s.groomsMine.unshift({id: s.groom.id, g: s.groom.g, at: s.groom.at}); s.groom = null; }, '👋 Odadan ayrıldın.');
/* Ev sahibi odasına simüle oyuncular gelir */
function roomTick() {
  const R = SC.groom; if (!R || R.st !== 'lobby' || R.host !== PROFILE.name || R.P.length >= R.cap) return;
  scTx(s => { const r = s.groom, inv = r.invited.find(n => !r.P.some(p => p.n === n)), n = inv || POOL[(lHash(r.id) + r.P.length * 11) % 300].n; if (r.P.some(p => p.n === n)) return; r.P.push({n, ready: false, team: r.P.length % 2 ? 'B' : 'A', inv: !!inv}); });
}
function readyTick() { const R = SC.groom; if (!R || R.st !== 'lobby' || !R.P.some(p => p.n !== PROFILE.name && !p.ready)) return; scTx(s => { const p = s.groom.P.find(x => x.n !== PROFILE.name && !x.ready); if (p) p.ready = true; }); }
const setReady = () => scTx(s => { const p = s.groom.P.find(x => x.n === PROFILE.name); p.ready = !p.ready; });
const setTeam = t => scTx(s => { if (s.groom.mode !== 'takim') throw new Error('Takım seçimi yalnız takım yarışında'); const p = s.groom.P.find(x => x.n === PROFILE.name), n = s.groom.P.filter(x => x.team === t).length; if (p.team !== t && n >= s.groom.cap / 2) throw new Error('Bu takım dolu'); p.team = t; p.ready = false; });
const kickP = n => scTx(s => { if (s.groom.host !== PROFILE.name) throw new Error('Yalnız ev sahibi oyuncu çıkarabilir'); s.groom.P = s.groom.P.filter(p => p.n !== n); }, `${n} odadan çıkarıldı.`);
function startMatch() {
  return scTx(s => {
    const R = s.groom;
    if (R.host !== PROFILE.name) throw new Error('Maçı yalnız ev sahibi başlatabilir');
    if (R.P.length < 2) throw new Error('Maç için en az 2 oyuncu gerekli');
    const nr = R.P.filter(p => !p.ready && p.n !== PROFILE.name); if (nr.length) throw new Error(`Herkes hazır değil: ${nr.map(p => p.n).join(', ')}`);
    if (R.mode === 'takim') { const a = R.P.filter(p => p.team === 'A').length, b = R.P.length - a; if (Math.abs(a - b) > 1 || !a || !b) throw new Error('Takımlar dengeli değil'); }
    R.P.find(p => p.n === PROFILE.name).ready = true; R.st = 'started'; R.startAt = Date.now();
  }, '▶ Maç başlıyor!');
}

/* ---- Takımlar (klanlar) ---- */
const TROLES = ['Lider', 'Yardımcı', 'Kıdemli', 'Üye'];
const roleRank = r => TROLES.indexOf(r);
/* Yetki: Lider her şeyi; Yardımcı başvuru, davet ve Kıdemli/Üye işlemlerini; diğerleri yalnız görüntüler */
const tCan = (act, target) => { const r = SC.team ? SC.teamRole : null; if (!r) return false; const k = roleRank(r);
  if (act === 'settings' || act === 'disband') return k === 0;
  if (act === 'apps' || act === 'invite' || act === 'match') return k <= 1;
  if (act === 'role' || act === 'kick') return k <= 1 && target != null && roleRank(target) > k;
  return false; };
function teamInfo(c) {
  const mine = SC.myTeams[c], i = CLANS.indexOf(c), r = lRng('tm' + c);
  if (mine) return Object.assign({c, lv: 1, mine: true}, mine);
  return {c, ic: CLAN_IC[i] || '🛡️', lv: 4 + Math.floor(r() * 26), type: ['acik', 'basvuru', 'basvuru', 'davet'][Math.floor(r() * 4)], minLv: [0, 10, 15, 20][Math.floor(r() * 4)], lang: '🇹🇷 TR', desc: ['Rekabetçi ama eğlenceli bir ekip.', 'Her akşam birlikte turnuvaya gireriz.', 'Bulmaca ve strateji meraklıları.', 'Yeni oyunculara rehberlik ederiz.'][Math.floor(r() * 4)], founded: NOW - (60 + Math.floor(r() * 500)) * DAY};
}
const TTYPE = {acik: '🔓 Herkese açık', basvuru: '📝 Başvuru ile', davet: '✉️ Yalnız davetle'};
/* Takım üyeleri: sezon tablosundaki klan üyeleri + kendi takımında rol ve çıkarılanlar */
function teamMembers(c) {
  const C = clanBoard(0).L.find(x => x.c === c), max = C ? C.max : 30;
  let M = (C ? C.members : []).filter(x => !x.me).map((x, i) => ({n: x.n, pts: x.pts, role: i === 0 ? 'Lider' : i < 3 ? 'Yardımcı' : i < 8 ? 'Kıdemli' : 'Üye', at: x.p.at}));
  if (SC.myTeams[c]) M = SC.myTeams[c].members.map(n => ({n, pts: 0, role: 'Üye', at: SC.myTeams[c].at}));
  if (c === SC.team) {
    M = M.filter(m => !SC.kicked.includes(m.n)).map(m => Object.assign(m, SC.roles[m.n] ? {role: SC.roles[m.n]} : {}));
    if (SC.teamRole === 'Lider') M.forEach(m => { if (m.role === 'Lider') m.role = SC.roles[m.n] || 'Yardımcı'; });
    const me = C && C.members.find(x => x.me); M.push({n: PROFILE.name, pts: me ? me.pts : 0, role: SC.teamRole, at: SC.teamAt, me: true});
    (SC.apps.done ? Object.entries(SC.apps.done).filter(([, v]) => v.st === 'ok').map(([k, v]) => v.n) : []).forEach(n => { if (!M.some(m => m.n === n)) M.push({n, pts: 0, role: SC.roles[n] || 'Üye', at: Date.now()}); });
  }
  M.sort((a, b) => roleRank(a.role) - roleRank(b.role) || b.pts - a.pts);
  return {M, max, rank: C ? C.rank : null, pts: C ? C.pts : 0};
}
function applyTeam(c, msg) {
  return scTx(s => {
    const T = teamInfo(c), TM = teamMembers(c);
    if (s.team === c) throw new Error('Zaten bu takımdasın');
    if (s.team) throw new Error(`Önce mevcut takımından (${s.team}) ayrılmalısın`);
    if (T.type === 'davet' && !s.invites.some(i => i.c === c)) throw new Error('Bu takım yalnız davetle üye alıyor');
    if (TM.M.length >= TM.max) throw new Error('Takım kapasitesi dolu');
    if (lvOf(PROFILE.name) < T.minLv) throw new Error(`Bu takım en az ${T.minLv}. seviye istiyor`);
    if (s.appsOut.some(a => a.c === c && a.st === 'bekliyor')) throw new Error('Bu takıma bekleyen bir başvurun var');
    if (T.type === 'acik' || s.invites.some(i => i.c === c)) { s.team = c; s.teamRole = 'Üye'; s.teamAt = Date.now(); s.invites = s.invites.filter(i => i.c !== c); s.roles = {}; s.kicked = []; return; }
    s.appsOut.unshift({id: scId('TB'), c, at: Date.now(), st: 'bekliyor', msg: String(msg || '').slice(0, 140)});
  }, null);
}
const cancelApp = id => scTx(s => { s.appsOut = s.appsOut.filter(a => a.id !== id); }, 'Başvuru geri çekildi.');
function leaveTeam() {
  return scTx(s => {
    if (!s.team) throw new Error('Bir takımda değilsin');
    if (s.teamRole === 'Lider' && teamMembers(s.team).M.length > 1) throw new Error('Lider ayrılmadan önce liderliği başka bir üyeye devretmeli');
    if (s.myTeams[s.team] && teamMembers(s.team).M.length <= 1) delete s.myTeams[s.team];
    s.team = null; s.teamRole = null; s.roles = {}; s.kicked = []; s.apps = {done: {}};
  }, '🚪 Takımdan ayrıldın.');
}
function createTeam(o) {
  const ok = scTx(s => {
    const n = String(o.n || '').trim();
    if (s.team) throw new Error(`Takım kurmak için önce ${s.team} takımından ayrılmalısın`);
    if (!/^[\wÇĞİÖŞÜçğıöşü ]{3,20}$/.test(n)) throw new Error('Takım adı 3–20 karakter olmalı (harf, rakam, boşluk)');
    if (CLANS.some(c => c.toLocaleLowerCase('tr') === n.toLocaleLowerCase('tr')) || Object.keys(s.myTeams).some(c => c.toLocaleLowerCase('tr') === n.toLocaleLowerCase('tr'))) throw new Error('Bu takım adı kullanılıyor');
    modCheck(n); if (o.desc) modCheck(o.desc);
    if (lvOf(PROFILE.name) < 10) throw new Error('Takım kurmak için en az 10. seviye olmalısın');
    if (!TTYPE[o.type]) throw new Error('Üyelik tipini seç');
    if (W.res.coin < 1000) throw new Error('Takım kurmak 1.000 altın ister');
    s.myTeams[n] = {ic: o.ic || '🛡️', type: o.type, minLv: +o.minLv || 0, desc: String(o.desc || '').trim().slice(0, 160), lang: '🇹🇷 TR', founded: Date.now(), at: Date.now(), members: []};
    s.team = n; s.teamRole = 'Lider'; s.teamAt = Date.now(); s.roles = {}; s.kicked = []; s.apps = {done: {}};
  }, null);
  if (ok) wTx(s => { pay(s, {coin: 1000}); wlog(s, 'Takım', `${o.n.trim()} takımı kuruldu`, {coin: -1000}); }, `🛡️ ${o.n.trim()} kuruldu! Kuruluş ücreti: 1.000 altın`);
  return ok;
}
function setRole(n, role) {
  return scTx(s => {
    const M = teamMembers(s.team).M, m = M.find(x => x.n === n); if (!m) throw new Error('Üye bulunamadı');
    if (!TROLES.includes(role)) throw new Error('Geçersiz rol');
    if (role === 'Lider') { if (s.teamRole !== 'Lider') throw new Error('Liderliği yalnız lider devredebilir'); s.roles[n] = 'Lider'; s.teamRole = 'Yardımcı'; return; }
    if (roleRank(m.role) <= roleRank(s.teamRole) || roleRank(role) <= roleRank(s.teamRole)) throw new Error('Bu işlem için yetkin yok (yalnız alt roller düzenlenebilir)');
    s.roles[n] = role;
  }, `🎖️ ${n}: yeni rol ${role}`);
}
function kickMember(n) {
  return scTx(s => { const m = teamMembers(s.team).M.find(x => x.n === n); if (!m || m.me) throw new Error('Üye bulunamadı'); if (roleRank(m.role) <= roleRank(s.teamRole)) throw new Error('Kendinle aynı veya üst roldeki üyeyi çıkaramazsın'); s.kicked.push(n); delete s.roles[n]; }, `${n} takımdan çıkarıldı.`);
}
/* Gelen başvurular (yalnız kendi takımın) */
function teamApps() {
  if (!SC.team) return [];
  const base = FRESH ? [] : POOL.filter(p => lHash(p.n + SC.team + 'ap') % 31 === 0).slice(0, 6).map((p, i) => ({id: 'TA' + lHash(p.n + SC.team) % 99999, n: p.n, at: NOW - (i * 9 + 2) * 3600e3, msg: ['Aktif oyuncuyum, her gün oynarım.', 'Turnuvalara katılmak istiyorum.', 'Arkadaşım önerdi 🙂', ''][i % 4], lv: lvOf(p.n), other: p.clan && i % 3 === 2 ? p.clan : null}));
  return base.map(a => Object.assign(a, SC.apps.done[a.id] || {st: 'bekliyor'}));
}
function decideApp(id, ok) {
  return scTx(s => {
    if (!tCan('apps')) throw new Error('Başvuruları yalnız Lider ve Yardımcılar yanıtlayabilir');
    const a = teamApps().find(x => x.id === id); if (!a || a.st !== 'bekliyor') throw new Error('Bu başvuru zaten yanıtlandı');
    if (ok) { const T = teamMembers(s.team); if (T.M.length >= T.max) throw new Error('Takım kapasitesi dolu'); if (a.other) throw new Error(`${a.n} şu an ${a.other} takımının üyesi`); }
    s.apps.done[id] = {st: ok ? 'ok' : 'red', n: a.n, at: Date.now(), by: PROFILE.name};
  }, ok ? '✅ Başvuru kabul edildi, yeni üye takımda.' : 'Başvuru reddedildi.');
}
const inviteToTeam = n => scTx(s => { if (!tCan('invite')) throw new Error('Davet için yetkin yok'); if (s.blocked.some(b => b.n === n)) throw new Error('Engelli oyuncu davet edilemez'); const T = teamMembers(s.team); if (T.M.some(m => m.n === n)) throw new Error('Zaten takımda'); s.teamSet.sent = (s.teamSet.sent || []).filter(x => x !== n).concat(n); }, `✉️ ${n} takıma davet edildi.`);
const saveTeamSet = o => scTx(s => { if (!tCan('settings')) throw new Error('Takım ayarlarını yalnız lider değiştirebilir'); if (o.desc) modCheck(o.desc); const t = s.myTeams[s.team]; Object.assign(s.teamSet, o); if (t) Object.assign(t, {type: o.type, minLv: +o.minLv, desc: o.desc}); }, '💾 Takım ayarları kaydedildi.');

/* ---- Takım görevleri: katkı, takıma katılma anından sonraki olaylardan sayılır ---- */
const TQUESTS = [
  {id: 'oyna', ic: '🎮', n: 'Takımca 150 oyun oturumu', tgt: 150, m: 'ses', rw: {coin: 1200, xp: 500}},
  {id: 'ilk3', ic: '🥇', n: 'Takımca 40 kez ilk 3', tgt: 40, m: 'top3', rw: {coin: 1500, gem: 20}},
  {id: 'kasa', ic: '🪙', n: 'Takım kasasına 20.000 altın', tgt: 20000, m: 'coin', rw: {gem: 30, xp: 800}},
  {id: 'rekor', ic: '🔥', n: 'Takımca 25 kişisel rekor', tgt: 25, m: 'rec', rw: {coin: 1000, gem: 15}}
];
function tqWeek() { const t = D0(Date.now()), f = addD(t, -((new Date(t).getDay() + 6) % 7)); return [f, addD(f, 7)]; }
function tqState(q) {
  const [f, t] = tqWeek(), from = Math.max(f, SC.teamAt || f), key = SC.team + ':' + dKey(f) + ':' + q.id;
  const ev = (typeof VALID !== 'undefined' ? VALID : []).filter(e => e.t >= from && e.t < t);
  const my = q.m === 'ses' ? ev.length : q.m === 'top3' ? ev.filter(e => e.top3).length : q.m === 'rec' ? ev.filter(e => e.rec).length : (SC.tq.don[key] || 0);
  const r = lRng(key), frac = Math.min(1, (Date.now() - f) / (t - f)), others = Math.round(q.tgt * (.35 + r() * .55) * Math.min(1, frac * 1.6));
  const mem = teamMembers(SC.team).M.filter(m => !m.me).slice(0, 6).map((m, i) => ({n: m.n, v: Math.round(others * [.3, .22, .16, .12, .1, .1][i])}));
  return {key, my, total: Math.min(q.tgt, my + others), mem, done: my + others >= q.tgt, claimed: !!SC.tq.claimed[key], from, to: t};
}
function donate(qid, amt) {
  const q = TQUESTS.find(x => x.id === qid), st = tqState(q); amt = Math.floor(+amt);
  if (!(amt >= 100)) return toast('✖ En az 100 altın bağışlanabilir');
  if (amt > 5000) return toast('✖ Haftalık bağış sınırı kişi başı 5.000 altın');
  if ((st.my + amt) > 5000) return toast(`✖ Bu hafta en fazla ${fmt(5000 - st.my)} altın daha bağışlayabilirsin`);
  if (!wTx(s => { pay(s, {coin: amt}); wlog(s, 'Takım', `${SC.team} kasasına bağış`, {coin: -amt}); }, null)) return;
  scTx(s => { s.tq.don[st.key] = (s.tq.don[st.key] || 0) + amt; }, `🪙 ${fmt(amt)} altın takım kasasına eklendi.`);
}
function claimTq(qid) {
  const q = TQUESTS.find(x => x.id === qid), st = tqState(q);
  if (!st.done) return toast('✖ Ortak hedef henüz tamamlanmadı');
  if (st.my <= 0) return toast('✖ Ödül için bu hafta göreve katkı vermiş olmalısın');
  if (qGive('tq:' + st.key, {n: `Takım görevi: ${q.n}`, ic: q.ic, rw: q.rw, type: 'Takım', href: 'takim-gorevleri.html'})) scTx(s => { s.tq.claimed[st.key] = Date.now(); });
}

/* ---- Takım karşılaşmaları ---- */
function seedMatches() {
  if (!SC.team || FRESH) return [];
  const opp = CLANS.filter(c => c !== SC.team), now = Date.now(), L = [];
  for (let i = 0; i < 4; i++) { const r = lRng('mt' + SC.team + i), at = D0(now) + (i - 2) * 2 * DAY + (19 + i % 3) * 3600e3, o = opp[Math.floor(r() * opp.length)], g = MP_GAMES()[Math.floor(r() * 6)];
    L.push({id: 'TM' + (lHash(SC.team + i) % 9999), opp: o, g: g.id, at, size: 3, roster: [], seed: true, res: at + 2 * 3600e3 < now ? {us: 3 + Math.floor(r() * 3), them: 2 + Math.floor(r() * 4)} : null}); }
  return L;
}
const allMatches = () => SC.matches.concat(seedMatches().filter(m => !SC.matches.some(x => x.id === m.id))).sort((a, b) => a.at - b.at);
const mState = m => m.res ? 'done' : Date.now() >= m.at && Date.now() < m.at + 2 * 3600e3 ? 'live' : Date.now() < m.at ? 'plan' : 'missed';
function planMatch(o) {
  return scTx(s => {
    if (!tCan('match')) throw new Error('Maç planlamayı yalnız Lider ve Yardımcılar yapabilir');
    const at = +new Date(o.at); if (!at || at < Date.now() + 10 * 60e3) throw new Error('Maç en az 10 dakika sonrası için planlanmalı');
    if (at > Date.now() + 14 * DAY) throw new Error('En fazla 14 gün sonrasına maç planlanabilir');
    if (!CLANS.includes(o.opp) || o.opp === s.team) throw new Error('Geçerli bir rakip takım seç');
    const size = +o.size; if (![3, 5].includes(size)) throw new Error('Kadro 3 veya 5 kişi olmalı');
    const roster = (o.roster || []).slice(); if (roster.length !== size) throw new Error(`Kadroya tam ${size} oyuncu seç`);
    const M = teamMembers(s.team).M.map(m => m.n); if (roster.some(n => !M.includes(n))) throw new Error('Kadroda takım üyesi olmayan oyuncu var');
    if (allMatches().some(m => Math.abs(m.at - at) < 2 * 3600e3 && mState(m) !== 'done')) throw new Error('Bu saatte başka bir takım maçı var');
    s.matches.push({id: scId('TM'), opp: o.opp, g: +o.g, at, size, roster, res: null, by: PROFILE.name});
  }, '📅 Takım maçı planlandı. Rakip takıma davet gönderildi.');
}
/* Maç sonucu: kadrodaki oyuncuların skorları toplanır; senin skorun doğrulanmış yarıştan gelir */
function settleMatch(id, run) {
  return scTx(s => {
    let m = s.matches.find(x => x.id === id); if (!m) { const sm = seedMatches().find(x => x.id === id); if (!sm) throw new Error('Maç bulunamadı'); m = JSON.parse(JSON.stringify(sm)); s.matches.push(m); }
    if (m.res) throw new Error('Bu maçın sonucu zaten kesinleşti');
    if (!m.roster.includes(PROFILE.name) && !m.seed) throw new Error('Kadroda değilsin');
    if (run.at < m.at || run.at > m.at + 2 * 3600e3) throw new Error('Yarış maç penceresi dışında oynandı');
    const r = lRng(m.id + 'res'), mates = (m.roster.length ? m.roster : ['', '', '']).filter(n => n !== PROFILE.name).map(() => 380000 + r() * 160000);
    const us = run.score + mates.reduce((a, b) => a + b, 0), them = (m.size) * (400000 + r() * 120000);
    m.res = {us: Math.round(us), them: Math.round(them), my: run.score, tok: run.tok, at: run.at};
  }, null);
}

/* ---- Usta-çırak ---- */
const MTOPICS = ['🏁 Yarış çizgileri', '🧩 Bulmaca stratejisi', '🏆 Turnuva hazırlığı', '🌍 Dünya kurma', '🎯 Rekor denemeleri', '🧠 Zeka oyunları'];
function mentors() {
  return POOL.filter(p => p.skill > .62 && lHash(p.n + 'mn') % 4 === 0).slice(0, 14).map(p => { const r = lRng(p.n + 'mt');
    return {n: p.n, lv: lvOf(p.n), lg: simLeague(p), topics: MTOPICS.filter(() => r() < .4).concat(MTOPICS[Math.floor(r() * 6)]).filter((x, i, a) => a.indexOf(x) === i).slice(0, 3), slots: ['Hafta içi akşam', 'Hafta sonu', 'Her gün 18–21'][Math.floor(r() * 3)], verified: r() < .55, band: ageBand(p.n), rating: (4 + r()).toFixed(1), students: Math.floor(r() * 12), full: r() < .15}; })
    .filter(m => !isBl(m.n));
}
/* Güvenlik: 18 yaş altı oyuncular yalnız doğrulanmış rehberlerle eşleşir; iletişim platform içi kalır */
function mentorWhy(m) {
  if (m.full) return 'Rehberin kontenjanı dolu';
  if (ageBand(PROFILE.name) !== 'adult' && !m.verified) return '18 yaş altı oyuncular yalnız doğrulanmış rehberlerle eşleşebilir';
  if (ageGap(m.n)) return 'Yaş politikası gereği bu eşleşme yapılamaz';
  return '';
}
function mentorReq(n, topic, note) {
  return scTx(s => {
    const m = mentors().find(x => x.n === n); if (!m) throw new Error('Rehber bulunamadı');
    const why = mentorWhy(m); if (why) throw new Error(why);
    if (!m.topics.includes(topic)) throw new Error('Rehberin bu konuda desteği yok');
    if (note) modCheck(note);
    if (s.mentor.reqs.some(r => r.st === 'bekliyor' || r.st === 'aktif')) throw new Error('Aynı anda tek bir rehberlik isteğin olabilir');
    s.mentor.reqs.unshift({id: scId('UC'), n, topic, note: String(note || '').slice(0, 200), at: Date.now(), st: 'bekliyor'});
  }, `🎓 ${n} rehberine istek gönderildi.`);
}
const mReqState = r => r.st === 'bekliyor' && Date.now() - r.at > 2 * 60e3 ? (lHash(r.id) % 4 ? 'aktif' : 'reddedildi') : r.st;
const endMentor = id => scTx(s => { const r = s.mentor.reqs.find(x => x.id === id); r.st = mReqState(r) === 'aktif' ? 'bitti' : 'iptal'; }, 'Rehberlik kapatıldı.');
const beMentor = (on, topics) => scTx(s => { if (on) { if (lvOf(PROFILE.name) < 20) throw new Error('Rehber olmak için en az 20. seviye gerekli'); if (scAge() < 16) throw new Error('Rehber olmak için en az 16 yaşında olmalısın'); if (!topics.length) throw new Error('En az bir konu seç'); } s.mentor.me = on; s.mentor.topics = on ? topics : []; }, on ? '🎓 Rehber profilin yayında. Doğrulama 48 saat içinde tamamlanır.' : 'Rehber profilin kapatıldı.');

/* ---- Görünüm parçaları ---- */
const pRow = (n, extra = '', right = '') => `<div class="list-row"><span style="font-size:26px">${avOf(n)}</span><div class="grow"><h4><a href="profil.html?u=${encodeURIComponent(n)}">${esc(n)}</a> <small class="muted">⭐ ${lvOf(n)}</small></h4>${extra ? `<p>${extra}</p>` : ''}</div>${right}</div>`;
const stDot = p => p.st === 'game' || p.st === 'on' ? 'green' : 'muted';

/* ---- Alt menü ---- */
const SNAV = [
  ['Arkadaşlar', '👥', [['arkadaslarim.html', 'Arkadaşlarım', 'ark'], ['arkadas-bul.html', 'Arkadaş Bul', 'bul'], ['arkadaslik-istekleri.html', 'İstekler', 'istek'], ['takip-ettiklerim.html', 'Takip Ettiklerim', 'takip'], ['takipcilerim.html', 'Takipçilerim', 'takipci']]],
  ['Sohbet', '💬', [['mesajlar.html', 'Mesajlar', 'mesaj'], ['sohbet-odalari.html', 'Sohbet Odaları', 'sohbet'], ['topluluk-akisi.html', 'Topluluk Akışı', 'akis']]],
  ['Oyun Odaları', '🎮', [['oyun-odalari.html', 'Oyun Odaları', 'oda'], ['oyun-odasi-olustur.html', 'Oda Oluştur', 'odaol'], ['oyun-odasi.html', 'Odam', 'odam']]],
  ['Takım', '🛡️', [['takimlar.html', 'Takımlar', 'takimlar'], ['takim-profili.html', 'Takımım', 'tprof'], ['takim-gorevleri.html', 'Görevler', 'tgorev'], ['takim-karsilasmalari.html', 'Maçlar', 'tmac'], ['takim-basvurulari.html', 'Başvurular', 'tbasvuru'], ['takim-yonetimi.html', 'Yönetim', 'tyonet'], ['takim-olustur.html', 'Takım Kur', 'tkur']]],
  ['Güvenlik', '🛡️', [['usta-cirak.html', 'Usta-Çırak', 'usta'], ['engellenen-oyuncular.html', 'Engellenenler', 'engel'], ['oyuncu-sikayetleri.html', 'Şikayetlerim', 'sikayet']]]
];
function sRefresh() {
  const el = document.getElementById('sNav');
  if (el) {
    const cur = document.body.dataset.sn, grp = SNAV.find(g => g[2].some(x => x[2] === cur)) || SNAV[0];
    const unread = convoList().reduce((a, c) => a + (c.muted ? 0 : c.unread), 0), on = SC.friends.filter(f => presenceFor(f.n).st !== 'off' && presenceFor(f.n).st !== 'hid').length;
    el.innerHTML = `<div class="acct-top">${SNAV.map(g => `<a href="${g[2][0][0]}" class="${g === grp ? 'on' : ''}">${g[1]} ${g[0]}</a>`).join('')}</div>`
      + `<div class="acct-sub">${grp[2].map(x => `<a href="${x[0]}" class="${x[2] === cur ? 'on' : ''}">${x[1]}${x[2] === 'istek' && SC.reqIn.length ? ` <span class="pill blue">${SC.reqIn.length}</span>` : ''}${x[2] === 'mesaj' && unread ? ` <span class="pill blue">${unread}</span>` : ''}</a>`).join('')}</div>`
      + `<div class="wres"><span>👥 <b>${SC.friends.length}</b> arkadaş · ${on} çevrimiçi</span><span>📨 <b>${SC.reqIn.length}</b> istek</span><span>✉️ <b>${unread}</b> okunmamış</span><span>🛡️ <b>${SC.team ? esc(SC.team) : 'Takımsız'}</b>${SC.team ? ' · ' + SC.teamRole : ''}</span><span>🚫 <b>${SC.blocked.length}</b> engelli</span></div>`;
    if (!SESSION && !document.querySelector('.guest-note')) el.insertAdjacentHTML('afterend', `<div class="note guest-note">👋 Giriş yapmadın, <b>örnek bir oyuncunun sosyal hesabı</b> gösteriliyor. Değişiklikler yalnız bu tarayıcıda saklanır. <a href="giris.html?next=${location.pathname.split('/').pop()}" style="color:var(--cyan);font-weight:800">Giriş yap</a> · <a href="uye-ol.html" style="color:var(--cyan);font-weight:800">Ücretsiz üye ol</a></div>`);
  }
  if (typeof draw === 'function') draw();
}
if (typeof qRefresh !== 'undefined') qRefresh = sRefresh;
