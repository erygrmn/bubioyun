/* ============================================================
   Oyun Dünyası – Üyelik ve oyuncu profili (ekran 022–045) ortak verisi
   NOT: Statik önyüz. Gerçek sistemde bu verilerin tamamı sunucudan gelir
   (bakiye, XP defteri, oturumlar, bulut kayıtları). Burada tarayıcıda
   (localStorage) tutulan demo veriler ve tekrarlanabilir (seed'li) örnekler kullanılır.
   ============================================================ */

/* ---- Tekrarlanabilir rastgele sayı (her yüklemede aynı demo veri) ---- */
function rng(seed) { return () => { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
const R = rng(2026);
const pick = a => a[Math.floor(R() * a.length)];
const HOUR = 36e5, DAY = 864e5;
const fmtDT = d => new Date(d).toLocaleString('tr-TR', {day:'numeric', month:'short', hour:'2-digit', minute:'2-digit'});
const fmtD = d => new Date(d).toLocaleDateString('tr-TR', {day:'numeric', month:'short', year:'numeric'});
const ago = d => { const m = Math.round((Date.now() - d) / 6e4); return m < 1 ? 'az önce' : m < 60 ? m + ' dk önce' : m < 1440 ? Math.round(m / 60) + ' saat önce' : Math.round(m / 1440) + ' gün önce'; };
const esc = s => String(s).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const NOW = Date.now();

/* ---- Profil (düzenlenebilir alanlar tarayıcıda saklanır) ---- */
const PROFILE_DEFAULT = {
  name: (SESSION && SESSION.name) || 'ShadowTR', bio: 'Yarış ve bulmaca tutkunu. Haftalık turnuvalarda görüşürüz! 🏁',
  lang: 'tr', tz: 'Europe/Istanbul', country: 'Türkiye', birthYear: 2004, email: 'shadow•••@mail.com', emailVerified: true,
  avatar: {skin: 0, hair: 1, hairColor: 0, eyes: 0, mouth: 0, acc: 0, bg: 0},
  cover: 0, theme: 0, frame: 1, title: 'Hız Ustası', showcase: [1, 2, 9],
  privacy: {profile: 'all', online: 'friends', msg: 'friends', stats: 'all', history: 'friends', friends: 'friends', search: true},
  notif: {email: true, push: true, friend: true, tour: true, reward: true, news: false, sound: true},
  security: {twofa: false},
  parental: {enabled: false, child: '', ageLimit: 7, dailyMin: 60, chat: 'off', buy: 'ask', mp: 'friends', bedtime: '21:30'},
  joined: NOW - 410 * DAY, xp: 24750, coin: 5320, gem: 480, followers: 1284, following: 312, friends: 86, league: 'Elmas II'
};
const PROFILE = Object.assign({}, PROFILE_DEFAULT, store.get('profile', {}));
PROFILE.lang = SITE_LANG; // arayüz dili, açık olan sayfanın dilidir
['avatar','privacy','notif','security','parental'].forEach(k => PROFILE[k] = Object.assign({}, PROFILE_DEFAULT[k], (store.get('profile', {}) || {})[k]));
// Yeni açılmış hesap: örnek geçmiş gösterilmez, listeler boş başlar
const FRESH = (store.get('profile', {}) || {}).xp === 0;
function saveProfile(patch) { Object.assign(PROFILE, patch); const keep = {}; Object.keys(PROFILE).forEach(k => { if (JSON.stringify(PROFILE[k]) !== JSON.stringify(PROFILE_DEFAULT[k])) keep[k] = PROFILE[k]; }); store.set('profile', keep); }

/* ---- Avatar parçaları (sahip olunan / ücretsiz / kilitli) ---- */
const AV = {
  skin: [['#ffd7b0','Açık'],['#e8b48a','Buğday'],['#c68a5a','Esmer'],['#8d5a3b','Koyu']],
  hair: [['','Kel'],['short','Kısa'],['curly','Kıvırcık'],['long','Uzun'],['mohawk','Punk',{coin:400}],['crown','Taç',{lv:30}]],
  hairColor: [['#2b1b10','Siyah'],['#6b3b1a','Kahve'],['#e0b040','Sarı'],['#c0392b','Kızıl'],['#8b3dff','Mor',{coin:150}],['#22e3ff','Neon Mavi',{gem:20}],['#ff4fd8','Pembe',{coin:150}]],
  eyes: [['😊','Gülen'],['😎','Gözlüklü'],['🤓','Bilge'],['😈','Şeytani',{coin:250}],['🤩','Yıldız Göz',{coin:200}]],
  mouth: [['🙂','Gülümseme'],['😁','Kahkaha'],['😐','Ciddi'],['😜','Muzip']],
  acc: [['','Yok'],['🎧','Kulaklık'],['🧢','Şapka'],['🎩','Silindir',{coin:300}],['🪖','Kask',{lv:20}],['😺','Kedi Kulak',{gem:35}],['🎀','Fiyonk',{coin:120}],['🕶️','Güneş Gözlüğü',{coin:180}],['🦄','Unicorn Boynuzu',{gem:30}],['💫','Yıldız Hale',{prem:true}]],
  bg: [['linear-gradient(135deg,#8b3dff,#22e3ff)','Neon'],['linear-gradient(135deg,#ff6a3d,#ff4fd8)','Gün Batımı'],['linear-gradient(135deg,#27e07a,#1f8a9a)','Orman'],['linear-gradient(135deg,#1a1a3a,#4a4a6a)','Gece',{coin:120}],['linear-gradient(135deg,#0b3d91,#22e3ff)','Okyanus',{coin:180}],['linear-gradient(135deg,#ffd84a,#ff6a3d)','Altın',{gem:25}]]
};
const OWNED = new Set(store.get('ownedCosmetics', ['hairColor:4']));
/* Premium üyelik durumu mağaza kaydından okunur (169); premium öğeler üyelik sürdükçe açıktır */
const premOn = () => { const s = store.get('shop', null); return !!(s && s.prem && s.prem.st !== 'iade' && s.prem.end > Date.now()); };
const lockOf = (part, i) => { const o = (AV[part][i] || [])[2]; if (!o || OWNED.has(part + ':' + i)) return null; if (o.lv && LV.level >= o.lv) return null; if (o.prem && premOn()) return null; return o; };
function avatarHTML(a = PROFILE.avatar, size = 64) {
  const hair = AV.hair[a.hair][0], acc = AV.acc[a.acc][0], hc = AV.hairColor[a.hairColor][0];
  // Saç CSS şekliyle çizilir (emoji yüz yerine); taç emoji olarak eklenir
  return `<div class="av" style="--s:${size}px;--hc:${hc};background:${AV.bg[a.bg][0]}">${hair && hair !== 'crown' ? `<span class="hr ${hair}"></span>` : ''}<div class="face" style="background:${AV.skin[a.skin][0]}">
    <span class="eyes">${AV.eyes[a.eyes][0]}</span></div>${hair === 'crown' ? '<span class="hair">👑</span>' : ''}${acc ? `<span class="acc">${acc}</span>` : ''}</div>`;
}

/* ---- Kozmetik: kapak, tema, çerçeve ---- */
const COVERS = [['linear-gradient(120deg,#3b1fa8,#8b3dff 50%,#22e3ff)','Neon Gece'],['linear-gradient(120deg,#ff6a3d,#ff4fd8)','Gün Batımı'],['linear-gradient(120deg,#0f5132,#27e07a)','Yeşil Vadi'],['linear-gradient(120deg,#1a1a3a,#ff3b5c)','Kırmızı Pist',{coin:500}],['linear-gradient(120deg,#ffd84a,#ff6a3d)','Altın Kupa',{lv:30}],['linear-gradient(120deg,#bfe9ff,#7cf0ff 50%,#ffffff)','Buz Kristali',{gem:25}],['linear-gradient(120deg,#0a0628,#3b1fa8 45%,#ff4fd8 80%,#ffd84a)','Galaksi',{coin:800}],['linear-gradient(120deg,#2a1670,#ffc21a)','Premium Altın',{prem:true}]];
const THEMES = [['#8b3dff','Mor'],['#22e3ff','Camgöbeği'],['#ff4fd8','Pembe'],['#27e07a','Yeşil',{coin:200}],['#ffb23a','Turuncu',{gem:15}],['#ff3b5c','Kırmızı',{coin:250}],['#ffd84a','Altın',{gem:20}],['#7cf0ff','Buz',{prem:true}]];
const FRAMES = [['none','Yok'],['0 0 0 3px #22e3ff,0 0 16px #22e3ff','Neon'],['0 0 0 3px #ffd84a,0 0 16px #ffb23a','Altın'],['0 0 0 3px #ff3b5c,0 0 18px #ff3b5c','Ateş',{lv:30}],['0 0 0 3px #c54dff,0 0 22px #ff4fd8','Efsane',{gem:50}],['0 0 0 3px #27e07a,0 0 16px #27e07a','Zümrüt',{coin:600}],['0 0 0 3px #7cf0ff,0 0 20px #22e3ff','Elmas Parıltı',{gem:40}],['0 0 0 4px #ffc21a,0 0 24px #ffc21a','Premium Taç',{prem:true}]];
const cosLock = (list, key, i) => { const o = list[i][2]; if (!o || OWNED.has(key + ':' + i)) return null; if (o.lv && LV.level >= o.lv) return null; if (o.prem && premOn()) return null; return o; };
const lockTxt = o => o.lv ? `🔒 Seviye ${o.lv}` : o.prem ? '👑 Premium' : o.coin ? `🪙 ${fmt(o.coin)}` : `💎 ${o.gem}`;

/* ---- Seviye tablosu: seviye n için toplam XP eşiği ---- */
const xpFor = n => n <= 1 ? 0 : Math.round(40 * n * n);
const TITLES = [[1,'Çaylak'],[5,'Acemi'],[10,'Deneyimli'],[15,'Usta'],[20,'Uzman'],[25,'Efsane'],[30,'Şampiyon'],[40,'Efsanevi Lord'],[50,'Ölümsüz']];
function levelOf(xp) {
  let n = 1; while (xpFor(n + 1) <= xp) n++;
  const cur = xpFor(n), nx = xpFor(n + 1);
  return {level: n, cur, next: nx, into: xp - cur, need: nx - xp, pct: Math.round((xp - cur) / (nx - cur) * 100), title: [...TITLES].reverse().find(t => n >= t[0])[1]};
}
const LV = levelOf(PROFILE.xp);

/* ---- XP defteri (değişmez; düzeltmeler ters kayıtla) ---- */
const XP_RULES = {'İlk oyun':10, 'Bölüm tamamlandı':20, 'Oyun bitirildi':100, 'Günlük görev':50, 'Haftalık görev':150, 'Başarım açıldı':75, 'Kişisel rekor':40, 'Turnuva ödülü':250};
const PLAYED = GAMES.filter(g => g.id % 4 !== 3).slice(0, 26);
const LEDGER = FRESH ? [] : (() => {
  const L = []; let id = 9000;
  for (let i = 0; i < 64; i++) {
    const g = pick(PLAYED), ev = pick(['Bölüm tamamlandı','Bölüm tamamlandı','Bölüm tamamlandı','Oyun bitirildi','Günlük görev','Kişisel rekor','Başarım açıldı','Haftalık görev','İlk oyun','Turnuva ödülü']);
    L.push({id: 'XP-' + (id++), at: NOW - Math.floor(R() * 60 * DAY), g: g.id, ev, xp: XP_RULES[ev], cat: g.g});
  }
  L.sort((a, b) => b.at - a.at);
  const wrong = L[7];   // örnek düzeltme: hatalı verilen ödül ters kayıtla geri alınır
  L.splice(5, 0, {id: 'XP-' + (id++), at: wrong.at + 2 * HOUR, g: wrong.g, ev: 'Düzeltme (ters kayıt)', xp: -wrong.xp, cat: wrong.cat, ref: wrong.id, note: 'Oturum doğrulaması başarısız: ' + wrong.id + ' geri alındı'});
  return L;
})();

/* ---- Oyun oturumları (geçmiş) ---- */
const RESULTS = ['Tamamlandı','Tamamlandı','1. oldu','3. oldu','Yarıda bıraktı','Kaybetti','Rekor kırdı'];
const SESSIONS = FRESH ? [] : (() => {
  const S = [];
  for (let i = 0; i < 48; i++) {
    const g = pick(PLAYED), dur = 3 + Math.floor(R() * Math.max(6, g.t * 2)), start = NOW - Math.floor(R() * 45 * DAY);
    const res = pick(RESULTS);
    S.push({id: 'OT-' + (52000 + i), g: g.id, start, end: start + dur * 6e4, dur, res, lvl: 1 + Math.floor(R() * 20), dev: pick(['Masaüstü','Masaüstü','Telefon','Tablet']), xp: res === 'Yarıda bıraktı' ? 0 : res === 'Kaybetti' ? 10 : 20 + Math.floor(R() * 100)});
  }
  return S.sort((a, b) => b.start - a.start);
})();

/* ---- Tamamlanan oyunlar, rekorlar ---- */
const COMPLETED = FRESH ? [] : PLAYED.filter(g => g.id % 3 === 0 || g.id % 5 === 1).map((g, i) => ({g: g.id, stars: 1 + (g.id * 7) % 3, at: NOW - (5 + i * 9) * DAY, ver: '1.' + (g.id % 6) + '.' + (g.id % 3), lv: g.levels || 12, museum: i < 2}));
const RECORDS = FRESH ? [] : PLAYED.slice(0, 18).map((g, i) => {
  const timed = ['Yarış','Spor','Beceri'].includes(g.g);
  return {g: g.id, lvl: 1 + (g.id * 3) % 18, score: 20000 + (g.id * 7919) % 480000, time: timed ? 60000 + (g.id * 3571) % 150000 : null, at: NOW - (1 + i * 4) * DAY, rank: 1 + (g.id * 13) % 900, tries: 2 + (g.id * 5) % 30, prev: 15000 + (g.id * 6007) % 400000};
});
const fmtMs = ms => { const m = Math.floor(ms / 60000), s = Math.floor(ms / 1000) % 60, x = ms % 1000; return `${m}:${String(s).padStart(2, '0')}.${String(x).padStart(3, '0')}`; };

/* ---- Yarım kalan oyunlar + bulut kayıtları ---- */
function localSaves() {
  return Object.keys(localStorage).filter(k => /^save_\d+$/.test(k)).map(k => { try { const v = JSON.parse(localStorage.getItem(k)); return {g: +k.slice(5), slot: 1, ver: '2.1.0', at: v.at, dev: 'Bu cihaz', pct: Math.min(99, Math.round((v.st.dist || 0) / 180)), lvl: 1, size: 3.2, local: true, key: k}; } catch { return null; } }).filter(Boolean);
}
const SEED_SAVES = [
  {g: 4, slot: 1, ver: '1.4.2', at: NOW - 3 * HOUR, dev: 'Masaüstü', pct: 32, lvl: 32, size: 14.8},
  {g: 13, slot: 1, ver: '3.0.1', at: NOW - 26 * HOUR, dev: 'Telefon', pct: 40, lvl: 4, size: 9.1},
  {g: 13, slot: 2, ver: '2.9.0', at: NOW - 9 * DAY, dev: 'Masaüstü', pct: 22, lvl: 2, size: 7.6, old: true},
  {g: 2, slot: 1, ver: '2.1.0', at: NOW - 2 * DAY, dev: 'Tablet', pct: 65, lvl: 13, size: 4.4},
  {g: 8, slot: 1, ver: '1.0.4', at: NOW - 4 * DAY, dev: 'Masaüstü', pct: 18, lvl: 5, size: 2.2},
  {g: 21, slot: 1, ver: '1.2.0', at: NOW - 6 * DAY, dev: 'Telefon', pct: 74, lvl: 22, size: 6.9, conflict: {dev: 'Masaüstü', at: NOW - 5 * DAY, pct: 70}}
].filter(s => !FRESH && GAMES.some(g => g.id === s.g));
const DELETED_SAVES = new Set(store.get('deletedSaves', []));
const allSaves = () => [...localSaves(), ...SEED_SAVES.filter(s => !DELETED_SAVES.has(s.g + ':' + s.slot))].sort((a, b) => b.at - a.at);
const QUOTA_MB = 100;

/* ---- Bildirimler ---- */
const NOTIF_SEED = FRESH ? [{id: 'N1', type: 'reward', ic: '🎉', title: 'Oyun Dünyası’na hoş geldin!', body: '500 🪙 hoş geldin hediyen hesabına yüklendi. İlk oyununu oyna, 10 XP kazan.', at: NOW, href: 'oyunlar.html'}] : [
  ['reward','🎁','Günlük giriş ödülün hazır','7. gün serisi! 150 🪙 seni bekliyor.', 0.3, 'panel.html'],
  ['friend','👥','NightWolf arkadaşlık isteği gönderdi','Ortak 12 arkadaşınız var.', 2, 'profil.html?u=NightWolf'],
  ['tour','🏆','Haftalık Yarış Turnuvası 1 saat sonra','Kaydın onaylandı. Hazır ol!', 5, 'turnuvalarim.html'],
  ['system','🔒','Yeni cihazdan giriş','Chrome · Windows · İstanbul. Sen değilsen şifreni değiştir.', 9, 'guvenlik-ayarlari.html'],
  ['reward','🏅','Yeni rozet: Hız Şeytanı','Şehir Yarışı 3D’de 10 kez 1. oldun.', 20, 'kariyer.html'],
  ['friend','💬','PixelQueen profilini beğendi','', 28, 'profil.html'],
  ['system','📣','Bakım duyurusu','12 Aralık 03:00–04:00 arasında kısa bakım yapılacak.', 34, 'duyurular.html'],
  ['tour','📈','Ligde yükseldin!','Elmas III → Elmas II. Tebrikler!', 50, 'kariyer.html'],
  ['reward','⭐','Seviye 24’e ulaştın','Yeni unvan: Uzman. Ödül: 300 🪙', 72, 'kariyer.html'],
  ['system','☁️','Kayıt çakışması','Bulmaca Adası için iki farklı kayıt bulundu. Hangisini tutacağını seç.', 96, 'oyun-kayitlarim.html'],
  ['friend','🎮','AtlasTR seni düelloya davet etti','Davet 24 saat geçerli.', 130, 'oyun-duellosu.html'],
  ['system','📰','Yeni blog yazısı','Kış sezonu güncellemesinde neler var?', 180, 'blog.html']
].map((n, i) => ({id: 'N' + (i + 1), type: n[0], ic: n[1], title: n[2], body: n[3], at: NOW - n[4] * HOUR, href: n[5]}));
const NOTIF_TYPES = {reward:'Ödül', friend:'Sosyal', tour:'Turnuva', system:'Sistem'};
const notifState = () => store.get('notifState', {read: FRESH ? [] : ['N6','N7','N8','N9','N10','N11','N12'], gone: []});
const unreadCount = () => { const s = notifState(); return NOTIF_SEED.filter(n => !s.read.includes(n.id) && !s.gone.includes(n.id)).length; };
// Üst çubuktaki zil sayısı app.js'te bu değerden okunur
function syncUnread() { const n = unreadCount(); localStorage.setItem('notifUnread', n); const d = document.querySelector('.topbar [href="bildirimler.html"]'); if (d) d.innerHTML = '🔔' + (n ? `<span class="dot">${n}</span>` : ''); }
syncUnread();

/* ---- Beceriler ve kategori uzmanlıkları ---- */
const SKILLS = [['Refleks','⚡',78,'#22e3ff','Aksiyon'],['Hafıza','🧠',64,'#c54dff','Zeka'],['Dikkat','🎯',71,'#ffb23a','Bulmaca'],['Hız','🏎️',83,'#27e07a','Yarış'],['Strateji','♟️',56,'#ff4fd8','Strateji']];
const MASTERY_ALL = Object.keys(GENRE).map(k => {
  const xp = LEDGER.filter(l => l.cat === k).reduce((s, l) => s + l.xp, 0) * 9 + (k.length * 137) % 900;
  const tiers = [0, 800, 2000, 4000, 7500, 12000], names = ['Yeni','Çaylak','Deneyimli','Uzman','Usta','Efsane'];
  let t = 0; while (t < tiers.length - 1 && xp >= tiers[t + 1]) t++;
  return {k, xp, tier: t, name: names[t], next: tiers[t + 1] || null, nextName: names[t + 1] || null, cur: tiers[t], games: PLAYED.filter(g => g.g === k).length};
}).sort((a, b) => b.xp - a.xp);

/* ---- Hesap sayfaları alt menüsü ---- */
const ACCT = [
  ['Panel','🏠',[['panel.html','Kontrol Paneli','panel']]],
  ['Profil','🧑',[['profil.html','Profilim','profil'],['profil-duzenle.html','Düzenle','duzenle'],['avatar.html','Avatar','avatar'],['profil-ozellestir.html','Özelleştir','ozellestir']]],
  ['Kariyer','📈',[['kariyer.html','Kariyer','kariyer'],['xp-gecmisi.html','XP Geçmişi','xp'],['istatistiklerim.html','İstatistikler','istatistik'],['beceri-analizi.html','Beceriler','beceri'],['uzmanliklar.html','Uzmanlıklar','uzmanlik'],['rekorlarim.html','Rekorlar','rekor']]],
  ['Oyunlarım','🎮',[['oyun-gecmisim.html','Geçmiş','gecmis'],['favorilerim.html','Favoriler','favori'],['yarim-kalanlar.html','Yarım Kalanlar','yarim'],['tamamlananlar.html','Tamamlananlar','tamam'],['oyun-kayitlarim.html','Bulut Kayıtları','kayit']]],
  ['Bildirimler','🔔',[['bildirimler.html','Bildirimler','bildirim']]],
  ['Ayarlar','⚙️',[['hesap-ayarlari.html','Hesap','hesap'],['gizlilik-ayarlari.html','Gizlilik','gizlilik'],['guvenlik-ayarlari.html','Güvenlik','guvenlik'],['ebeveyn-kontrolu.html','Ebeveyn Kontrolü','ebeveyn']]]
];
function buildAcctNav() {
  const el = document.getElementById('acctNav'); if (!el) return;
  const cur = document.body.dataset.acct, grp = ACCT.find(g => g[2].some(x => x[2] === cur)) || ACCT[0];
  const un = unreadCount();
  el.innerHTML = `<div class="acct-top">${ACCT.map(g => `<a href="${g[2][0][0]}" class="${g === grp ? 'on' : ''}">${g[1]} ${g[0]}${g[0] === 'Bildirimler' && un ? ` <span class="pill red">${un}</span>` : ''}</a>`).join('')}</div>` +
    (grp[2].length > 1 ? `<div class="acct-sub">${grp[2].map(x => `<a href="${x[0]}" class="${x[2] === cur ? 'on' : ''}">${x[1]}</a>`).join('')}</div>` : '');
  document.querySelectorAll('.guest-note').forEach(n => n.remove());
  if (!SESSION) el.insertAdjacentHTML('afterend', `<div class="note guest-note">👋 Giriş yapmadın, <b>örnek bir oyuncu profili</b> gösteriliyor. Değişiklikler yalnız bu tarayıcıda saklanır. <a href="giris.html?next=${location.pathname.split('/').pop()}" style="color:var(--cyan);font-weight:800">Giriş yap</a> · <a href="uye-ol.html" style="color:var(--cyan);font-weight:800">Ücretsiz üye ol</a></div>`);
}
buildAcctNav();

/* ---- Hassas işlemler için yeniden doğrulama (demo) ---- */
function reauth(action, cb) {
  let m = document.getElementById('reauth');
  if (!m) {
    document.body.insertAdjacentHTML('beforeend', `<div class="modal" id="reauth" role="dialog" aria-modal="true" aria-labelledby="raT"><div class="panel glow box">
      <button class="x" data-close aria-label="Kapat">✕</button><div style="font-size:40px;text-align:center">🔐</div>
      <h3 id="raT" style="text-align:center">Kimliğini doğrula</h3><p class="muted" style="text-align:center;font-weight:600;margin:4px 0 12px" id="raD"></p>
      <form id="raF" class="form" novalidate><div class="field full"><label>Mevcut şifren</label><input class="input" type="password" name="pw" autocomplete="current-password" required minlength="6"></div>
      <div class="full"><button class="btn btn-primary btn-block">Doğrula ve devam et</button></div></form></div></div>`);
    m = document.getElementById('reauth');
    m.addEventListener('click', e => { if (e.target === m || e.target.closest('[data-close]')) m.classList.remove('show'); });
    addEventListener('keydown', e => { if (e.key === 'Escape') m.classList.remove('show'); });
  }
  document.getElementById('raD').textContent = action + ' için şifreni tekrar girmen gerekiyor.';
  const f = document.getElementById('raF'); f.reset(); m.classList.add('show'); setTimeout(() => f.pw.focus(), 50);
  f.onsubmit = e => { e.preventDefault(); if (f.pw.value.length < 6) { f.pw.classList.add('err'); return toast('Şifre en az 6 karakter'); } m.classList.remove('show'); cb(); };
}

/* ---- Basit SVG grafik yardımcıları ---- */
function barChart(vals, labels, color = 'var(--cyan)', h = 140) {
  const max = Math.max(...vals, 1), w = 100 / vals.length;
  return `<div class="bchart" style="height:${h}px">${vals.map((v, i) => `<div class="bc" style="width:${w}%" title="${labels[i]}: ${v}"><span class="v">${v || ''}</span><i style="height:${v / max * 100}%;background:${color}"></i><small>${labels[i]}</small></div>`).join('')}</div>`;
}
function radar(vals, labels, color = '#22e3ff', size = 260) {
  const c = size / 2, r = c - 40, n = vals.length, pt = (i, k) => [c + Math.sin(2 * Math.PI * i / n) * r * k, c - Math.cos(2 * Math.PI * i / n) * r * k];
  const grid = [.25, .5, .75, 1].map(k => `<polygon points="${vals.map((_, i) => pt(i, k).join(',')).join(' ')}" fill="none" stroke="rgba(255,255,255,.15)"/>`).join('');
  const axes = vals.map((_, i) => `<line x1="${c}" y1="${c}" x2="${pt(i, 1)[0]}" y2="${pt(i, 1)[1]}" stroke="rgba(255,255,255,.12)"/><text x="${pt(i, 1.2)[0]}" y="${pt(i, 1.2)[1] + 4}" fill="#d8d4ff" font-size="12" font-weight="800" text-anchor="middle">${labels[i]}</text>`).join('');
  return `<svg viewBox="0 0 ${size} ${size}" class="radar" role="img" aria-label="Beceri grafiği">${grid}${axes}<polygon points="${vals.map((v, i) => pt(i, v / 100).join(',')).join(' ')}" fill="${color}44" stroke="${color}" stroke-width="2.5"/>${vals.map((v, i) => `<circle cx="${pt(i, v / 100)[0]}" cy="${pt(i, v / 100)[1]}" r="4" fill="${color}"/>`).join('')}</svg>`;
}
