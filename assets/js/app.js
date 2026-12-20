/* =========================================================
   OYUN DÜNYASI – Ortak JS
   - Oyun verisi (GAMES)
   - Sayfa iskeleti: sidebar, topbar, footer
   - Kart oluşturucu ve genel etkileşimler
   ========================================================= */

/* ---------------- Oyun verisi ----------------
   [id, ad, emoji, tür, puan, oy sayısı, oynanma, süre(dk), zorluk, etiketler]
   etiketler: m = çok oyunculu, 2 = iki kişilik, n = yeni, e = editör seçimi */
const RAW = [
  [1,'Şehir Yarışı 3D','🏎️','Yarış',4.9,58320,'1,2M',8,'Orta','m e'],
  [2,'Savaş Arenası','🪖','Aksiyon',4.8,42680,'760B',10,'Zor','m e'],
  [3,'Renk Patlaması','💎','Bulmaca',4.7,37950,'980B',5,'Kolay','e'],
  [4,'Ada Hayatta Kalma','🏝️','Macera',4.7,27940,'620B',15,'Orta','m e'],
  [5,'Moto Yarış Pro','🏍️','Yarış',4.8,36120,'890B',6,'Orta','2'],
  [6,'Çiftlik Hayatım','🚜','Simülasyon',4.6,21400,'890B',20,'Kolay',''],
  [7,'Savaş Kulesi','🏰','Strateji',4.7,19800,'760B',12,'Orta',''],
  [8,'Kaçış Odası','🚪','Bulmaca',4.6,17650,'620B',10,'Zor',''],
  [9,'Futbol Ligi','⚽','Spor',4.8,40210,'1,1M',8,'Orta','m 2'],
  [10,'Orman Macerası','🧒','Macera',4.7,15400,'845B',15,'Kolay',''],
  [11,'Şehir Kurma','🏙️','Simülasyon',4.6,14210,'672B',25,'Orta',''],
  [12,'Zeka Testi','🧠','Zeka',4.7,13980,'530B',5,'Orta',''],
  [13,'Platform Kahramanı','🦸','Platform',4.8,12870,'498B',10,'Orta',''],
  [14,'Uzay Kaşifi','🚀','Macera',4.6,11240,'420B',12,'Orta','n'],
  [15,'Ateş ve Su','🔥','Bulmaca',4.7,22650,'380B',10,'Orta','2'],
  [16,'Mini Savaş','🥷','Aksiyon',4.6,9870,'360B',8,'Orta','m'],
  [17,'Hedef Ustası','🎯','Beceri',4.5,27410,'315B',5,'Kolay',''],
  [18,'Matematik Macerası','➗','Eğitim',4.7,8920,'290B',10,'Kolay','n'],
  [19,'Zombi Hayatta Kal','🧟','Aksiyon',4.5,8410,'280B',15,'Zor','n'],
  [20,'Motosiklet Yarışı','🛵','Yarış',4.6,7980,'268B',6,'Orta',''],
  [21,'Kule Savunma 2','🗼','Strateji',4.7,7650,'240B',15,'Orta',''],
  [22,'Kelime Avı','🔤','Kelime',4.6,7120,'238B',5,'Kolay','e'],
  [23,'Kart Düellosu','🃏','Kart',4.5,6540,'225B',8,'Orta','2'],
  [24,'Korsan Hazinesi','🏴‍☠️','Macera',4.7,6120,'212B',20,'Orta','n'],
  [25,'Otobüs Simülatörü','🚌','Simülasyon',4.6,5980,'208B',20,'Kolay',''],
  [26,'Hafıza Oyunu','🧩','Zeka',4.6,5640,'185B',5,'Kolay',''],
  [27,'Dedektif Vakası','🕵️','Macera',4.7,5210,'172B',25,'Zor',''],
  [28,'Ralli Efsanesi','🚙','Yarış',4.6,9420,'760B',8,'Zor',''],
  [29,'Drift Ustası','🚗','Yarış',4.7,8730,'540B',6,'Zor','e'],
  [30,'Formula Yarışı','🏁','Yarış',4.8,8210,'620B',10,'Zor','m'],
  [31,'Kamyon Yarışı','🚚','Yarış',4.5,6420,'376B',10,'Orta',''],
  [32,'Go-Kart Yarışı','🛞','Yarış',4.7,6230,'340B',5,'Kolay','2'],
  [33,'Tekne Yarışı','🚤','Yarış',4.6,24750,'298B',6,'Orta',''],
  [34,'Mini Golf Pro','⛳','Spor',4.6,9640,'380B',8,'Kolay','e n'],
  [35,'Balon Patlatma','🎈','Bulmaca',4.6,10520,'620B',5,'Kolay',''],
  [36,'Tank Savaşı 2P','🛡️','Aksiyon',4.8,11870,'410B',8,'Orta','2'],
  [37,'Blok İnşa Dünyası','🧱','Simülasyon',4.7,9210,'498B',30,'Kolay','n'],
  [38,'Köprü Ustası','🌉','Strateji',4.6,7340,'398B',10,'Orta','n'],
  [39,'Okçu Efsanesi','🏹','Aksiyon',4.6,7020,'720B',8,'Orta','n'],
  [40,'Satranç Ustası','♟️','Strateji',4.8,6890,'220B',20,'Zor','2'],
  [41,'Sonsuz Koşu','🏃','Platform',4.5,6110,'248B',5,'Kolay',''],
  [42,'Mutfak Hızlı Servis','🍔','Simülasyon',4.7,31240,'312B',5,'Orta',''],
  [43,'Robo Fabrikası','🤖','Strateji',4.5,2900,'29B',15,'Orta','n'],
  [44,'Kar Pisti Yarışı','🏂','Yarış',4.6,5120,'312B',6,'Orta',''],
  [45,'Polisten Kaçış','🚓','Yarış',4.8,4870,'186B',6,'Orta',''],
  [46,'Gece Yarışı','🌃','Yarış',4.6,4410,'176B',8,'Orta',''],
  [47,'Off-Road Macerası','🛻','Yarış',4.6,41550,'420B',10,'Zor',''],
  [48,'Basketbol Yıldızı','🏀','Spor',4.7,8210,'176B',5,'Kolay','2 m'],
  [49,'Ninja Koşusu','🥷','Platform',4.8,35760,'357B',5,'Orta',''],
  [50,'Takım Savaşı 5v5','⚔️','Aksiyon',4.9,15280,'628B',15,'Zor','m']
];

const GENRE = {
  'Yarış':      {c:'t-yaris',     bg:'linear-gradient(135deg,#ff6a3d 0%,#8b1fd8 70%,#2a1070 100%)', ic:'🏁'},
  'Aksiyon':    {c:'t-aksiyon',   bg:'linear-gradient(135deg,#ffb04a 0%,#c0282a 55%,#3a0f2a 100%)', ic:'⚔️'},
  'Bulmaca':    {c:'t-bulmaca',   bg:'linear-gradient(135deg,#ff4fd8 0%,#5a3dff 60%,#1a1060 100%)', ic:'🧩'},
  'Macera':     {c:'t-macera',    bg:'linear-gradient(135deg,#5fe0ff 0%,#1f9a5a 60%,#0f3a2a 100%)', ic:'🧭'},
  'Spor':       {c:'t-spor',      bg:'linear-gradient(135deg,#7af08a 0%,#1a8a4a 55%,#0a3a2a 100%)', ic:'⚽'},
  'Strateji':   {c:'t-strateji',  bg:'linear-gradient(135deg,#ffc24a 0%,#7a3dc0 60%,#1a1050 100%)', ic:'♜'},
  'Simülasyon': {c:'t-simulasyon',bg:'linear-gradient(135deg,#9af05a 0%,#2a8ac0 65%,#102a5a 100%)', ic:'🏠'},
  'Zeka':       {c:'t-zeka',      bg:'linear-gradient(135deg,#c04dff 0%,#3a3ad8 60%,#10104a 100%)', ic:'🧠'},
  'Eğitim':     {c:'t-egitim',    bg:'linear-gradient(135deg,#22e3ff 0%,#7a1fd8 70%,#1a0a50 100%)', ic:'📖'},
  'Kelime':     {c:'t-kelime',    bg:'linear-gradient(135deg,#ffe07a 0%,#e0782a 60%,#5a1f10 100%)', ic:'🔤'},
  'Kart':       {c:'t-kart',      bg:'linear-gradient(135deg,#ff6a8a 0%,#8a1f5a 60%,#2a0a2a 100%)', ic:'🃏'},
  'Platform':   {c:'t-platform',  bg:'linear-gradient(135deg,#3fc9ff 0%,#ff7a3d 100%)', ic:'🦘'},
  'Beceri':     {c:'t-beceri',    bg:'linear-gradient(135deg,#ffd84a 0%,#e0335a 60%,#3a0a2a 100%)', ic:'🎯'}
};

const GAMES = RAW.map(r => ({
  id:r[0], n:r[1], e:r[2], g:r[3], r:r[4], v:r[5], p:r[6], t:r[7], d:r[8],
  mp:r[9].includes('m'), two:r[9].includes('2'), isNew:r[9].includes('n'), editor:r[9].includes('e')
}));

/* Türetilmiş alanlar (gerçek sistemde katalog API'sinden gelir) */
const TODAY = new Date(2026, 11, 10);
const daysAgo = n => new Date(TODAY - n * 864e5);
const fmtDate = d => d.toLocaleDateString('tr-TR', {day:'numeric', month:'long', year:'numeric'});
GAMES.forEach(g => {
  // Cihaz: uzun strateji/simülasyon oyunları ve bazı oyunlar yalnız masaüstü
  g.mobile = !(g.id % 9 === 0 || (['Strateji', 'Simülasyon'].includes(g.g) && g.t >= 20));
  g.desktop = true;
  // Yayın ve güncelleme tarihleri ayrı tutulur
  const rel = g.isNew ? (g.id * 3) % 20 + 1 : 40 + (g.id * 37) % 600;
  g.released = daysAgo(rel);
  g.updated = daysAgo(Math.max(0, rel - ((g.id * 13) % Math.max(1, rel))));
  g.wasUpdated = g.updated - g.released > 864e5;
  // Beğeni oranı: puan ve oy sayısından
  g.like = Math.min(99, Math.round(60 + (g.r - 4.4) * 70 + (g.v % 5)));
  // Modlar
  g.modes = ['Tek oyunculu', g.two && 'İki kişilik', g.mp && 'Çok oyunculu'].filter(Boolean);
  // Bölüm sayısı bazı oyunlarda bilinmiyor (null)
  g.levels = g.id % 5 === 0 ? null : 10 + (g.id * 7) % 60;
  g.save = true; g.ach = g.id % 3 !== 0; g.lb = g.mp || g.id % 2 === 0;
  g.age = g.d === 'Zor' || g.g === 'Aksiyon' ? 13 : g.g === 'Eğitim' || g.d === 'Kolay' ? 3 : 7;
});
/* Alt türler (kategori → alt tür) */
const SUBS = {
  'Yarış':['Araba','Motosiklet','Drift','Ralli'], 'Aksiyon':['Nişancı','Savaş','Hayatta Kalma'], 'Bulmaca':['Eşleştirme','Fizik','Kaçış'],
  'Macera':['Keşif','Hayatta Kalma','Dedektif'], 'Spor':['Futbol','Basketbol','Golf'], 'Strateji':['Kule Savunma','Masa','İnşa'],
  'Simülasyon':['Çiftlik','Şehir','İşletme','Araç'], 'Zeka':['Hafıza','Mantık'], 'Eğitim':['Matematik','Dil'], 'Kelime':['Bulmaca','Hız'],
  'Kart':['Düello','Solitaire'], 'Platform':['Koşu','Zıplama'], 'Beceri':['Nişan','Refleks']
};
GAMES.forEach(g => { const l = SUBS[g.g] || ['Genel']; g.sub = l[g.id % l.length]; });
/* Kategori uzmanlığı (üyeye özel; demo değerleri) */
const MASTERY = {'Yarış':[4,'Usta',72],'Bulmaca':[3,'Uzman',55],'Macera':[3,'Uzman',41],'Strateji':[2,'Deneyimli',63],'Spor':[2,'Deneyimli',30],'Aksiyon':[1,'Çaylak',80]};
// Görünen metin çevrilmiş olabilir; mantık için özgün (Türkçe) metni oku
const T0 = el => el ? (el.dataset && el.dataset.orig != null ? el.dataset.orig : el.textContent) : '';
// Site dili: Türkçe kökte, İngilizce /en/ klasöründe. langUrl aynı sayfanın diğer dildeki adresini verir.
const SITE_LANG = document.documentElement.lang === 'en' ? 'en' : 'tr';
const langUrl = l => (l === SITE_LANG ? '' : l === 'en' ? 'en/' : '../') + (location.pathname.split('/').pop() || 'index.html') + location.search + location.hash;
const SESSION = JSON.parse(localStorage.getItem('session') || sessionStorage.getItem('session') || 'null');
const FAVS = new Set(JSON.parse(localStorage.getItem('favs') || '[]'));

const fmt = n => n.toLocaleString('tr-TR');
const rating = n => n.toFixed(1).replace('.', ',');
const byId = id => GAMES.find(g => g.id === +id) || GAMES[0];
const genre = g => GENRE[g.g] || GENRE['Yarış'];
const qs = k => new URLSearchParams(location.search).get(k);

/* ---------------- Oyun kartı ----------------
   o: {badge, badgeCls, rank, time, count, fav, play, playCls, tag, extra, foot, href, cls} */
function gameCard(g, o = {}) {
  const gm = genre(g);
  const href = o.href || `oyun-detay.html?id=${g.id}`;
  return `<a class="gcard ${o.cls || ''}" href="${href}">
    <div class="gthumb" style="--bg-g:${gm.bg}">
      <span class="ge">${g.e}</span>
      ${o.badge ? `<span class="gbadge ${o.badgeCls || ''}">${o.badge}</span>` : ''}
      ${o.rank ? `<span class="grank ${o.rank <= 3 ? 'r' + o.rank : ''}">${o.rank}</span>` : ''}
      ${o.time ? `<span class="gtime">⏱ ${o.time}</span>` : ''}
      ${o.count ? `<span class="gcount">👥 ${o.count}</span>` : ''}
      ${o.fav !== false ? `<span class="fav ${FAVS.has(g.id) ? 'on' : ''}" data-id="${g.id}" role="button" aria-label="Favorilere ekle">${FAVS.has(g.id) ? '♥' : '♡'}</span>` : ''}
      ${o.play !== false ? `<span class="play ${o.playCls || ''}">▶</span>` : ''}
    </div>
    <div class="gbody">
      <h4>${g.n}</h4>
      ${o.meta !== false ? `<div class="gmeta"><span><span class="star">★</span> ${rating(g.r)}</span><span>👤 ${g.p}</span></div>` : ''}
      ${o.tag !== false ? `<div class="gfoot"><span class="gtag ${gm.c}">${g.g}</span>${o.foot || ''}</div>` : ''}
      ${o.extra || ''}
    </div>
  </a>`;
}
function renderCards(sel, list, o = {}) {
  const el = document.querySelector(sel);
  if (!el) return;
  el.innerHTML = list.map((g, i) => gameCard(g, typeof o === 'function' ? o(g, i) : o)).join('');
}
function thumb(g, cls = 'thumb-sm') {
  return `<div class="${cls}" style="background:${genre(g).bg}">${g.e}</div>`;
}
function toast(msg) {
  let t = document.querySelector('.toast');
  if (!t) { t = document.createElement('div'); t.className = 'toast'; document.body.appendChild(t); }
  t.textContent = msg; t.classList.add('show');
  clearTimeout(t._h); t._h = setTimeout(() => t.classList.remove('show'), 2200);
}

/* ---------------- Sayfa iskeleti ---------------- */
const NAV = [
  ['index.html','🏠','Ana Sayfa','home'],
  ['oyunlar.html','🎮','Oyunlar Keşfet','oyunlar'],
  ['kategoriler.html','▦','Kategoriler','kategoriler'],
  ['turnuva-merkezi.html','🏆','Turnuvalar','turnuva', '<span class="pill red">Canlı</span>'],
  ['populer.html','📊','Popüler Oyunlar','populer'],
  ['yeni.html','✨','Yeni Oyunlar','yeni'],
  ['en-cok-begenilen.html','👍','En Çok Beğenilenler','begenilen'],
  ['editorun-secimi.html','🌟','Editörün Seçtikleri','editor'],
  ['yakinda.html','📅','Yakında Gelecekler','yakinda'],
  ['genel-liderlik.html','📶','Liderlik Sıralaması','lider'],
  ['gorev-merkezi.html','✉️','Görevler','gorev'],
  ['basari-merkezi.html','🎖️','Başarılar & Rozetler','basari'],
  ['magaza.html','🛒','Mağaza','magaza'],
  ['dunyam.html','🗺️','Oyun Dünyam','dunya', '<span class="pill purple">Yeni</span>'],
  ['oyun-pasaportum.html','👁️','Oyun Pasaportu','pasaport'],
  ['lig-merkezi.html','🛡️','Ligler','lig'],
  ['arkadaslarim.html','👥','Arkadaşlar','sosyal', '<span class="pill blue">12</span>'],
  ['takimlar.html','🧑‍🤝‍🧑','Takımlar & Klanlar','takim'],
  ['oyun-kayitlarim.html','☁️','Oyun Kayıtlarım','kayit'],
  ['oyun-editoru.html','🛠️','Oyun Editörü','oyunedit'],
  ['gelistirici-paneli.html','⭐','Oyun Geliştirici Paneli','gelistirici'],
  ['reklamveren-paneli.html','📣','Reklamveren Paneli','reklamveren'],
  ['yonetim-paneli.html','🧭','Yönetim Paneli','yonetim'],
  ['istatistiklerim.html','📈','İstatistiklerim','istatistik'],
  ['title','HESABIM'],
  ['panel.html','🧭','Kontrol Paneli','panel'],
  ['profil.html','🧑','Profilim','profil'],
  ['favorilerim.html','♥','Favorilerim','favori'],
  ['yarim-kalanlar.html','⏯️','Yarım Kalanlar','yarim'],
  ['bildirimler.html','🔔','Bildirimler','bildirim'],
  ['hesap-ayarlari.html','⚙️','Ayarlar','ayarlar'],
  ['title','KEŞFET'],
  ['sana-ozel.html','👑','Sana Özel Oyunlar','ozel'],
  ['rastgele.html','🎲','Rastgele Oyun','rastgele'],
  ['kisa-sureli.html','⚡','Kısa Süreli Oyunlar','kisa'],
  ['iki-kisilik.html','👫','İki Kişilik Oyunlar','iki'],
  ['cok-oyunculu.html','🌐','Çok Oyunculu','cok'],
  ['karsilastirma.html','⚖️','Oyun Karşılaştırma','karsilastir'],
  ['title','DESTEK & BİLGİ'],
  ['yardim-merkezi.html','🛟','Yardım Merkezi','yardim'],
  ['destek-taleplerim.html','🎫','Destek Taleplerim','talepler'],
  ['duyurular.html','📣','Duyurular','duyurular'],
  ['blog.html','📰','Blog','blog'],
  ['sistem-durumu.html','🟢','Sistem Durumu','durum'],
  ['title','ÖZEL MODLAR'],
  ['#','👑','Şehirler Ligi'],
  ['#','🏆','Oyun Olimpiyatları'],
  ['dunya-haritasi.html','🧩','Oyun Haritası','harita'],
  ['oyun-muzem.html','🏛️','Oyun Müzesi','muze'],
  ['gorev-zincirleri.html','🎯','Görev Zinciri','zincir'],
  ['gizemli-oyun.html','🎁','Gizemli Oyun','gizemli']
];

function buildShell() {
  const page = document.body.dataset.page || '';
  const side = document.getElementById('sidebar');
  if (side) {
    side.innerHTML = `
      <a href="index.html" class="logo"><div class="logo-icon">🎮</div><div class="logo-text">OYUN<span>DÜNYASI</span></div></a>
      <div class="logo-sub">HTML5 Oyun Platformu</div>
      <nav class="nav">${NAV.map(n => n[0] === 'title'
        ? `<div class="nav-title">${n[1]}</div>`
        : `<a href="${n[0]}" class="${n[3] && n[3] === page ? 'active' : ''}"><span class="ic">${n[1]}</span><span class="grow">${n[2]}</span>${n[4] || ''}</a>`).join('')}
      </nav>
      <div class="premium-card">
        <div class="crown">👑</div>
        <h3>Premium Üyelik</h3>
        <ul><li>Reklamsız gezinme</li><li>Özel avatar ve temalar</li><li>Mağazada %10 indirim</li><li>Aylık coin ve elmas ödülü</li></ul>
        <a href="premium.html" class="btn btn-primary btn-sm btn-block" style="margin-top:10px">Premium'a Geç</a>
      </div>
      <div class="side-island">🏰</div>`;
  }
  const top = document.getElementById('topbar');
  // Okunmamış bildirim sayısı (bildirimler sayfasıyla aynı kaynak)
  const unread = +(localStorage.getItem('notifUnread') ?? 5) || 0;
  if (top) {
    top.innerHTML = `
      <form class="search" action="arama.html" role="search">🔍<input type="search" name="q" placeholder="Oyun, kategori veya oyuncu ara..." value="${page === 'arama' ? (qs('q') || '') : ''}"></form>
      <a href="oyun-yukle.html" class="top-btn">🎮 <span>Oyun Yükle</span></a>
      <a class="icon-btn lang-sw notranslate" href="${langUrl(SITE_LANG === 'en' ? 'tr' : 'en')}" hreflang="${SITE_LANG === 'en' ? 'tr' : 'en'}" title="${SITE_LANG === 'en' ? 'Türkçe' : 'English'}">${SITE_LANG === 'en' ? 'TR' : 'EN'}</a>
      <button class="icon-btn gift" aria-label="Hediyeler">🎁</button>
      <a class="icon-btn" href="bildirimler.html" aria-label="Bildirimler">🔔${unread ? `<span class="dot">${unread}</span>` : ''}</a>
      <a class="icon-btn" href="mesajlar.html" aria-label="Mesajlar">✉️</a>
      <a class="user" href="${SESSION ? 'panel.html' : 'giris.html'}" title="${SESSION ? 'Kontrol Paneli' : 'Giriş Yap'}">
        <div class="avatar">🧑</div>
        <div class="user-info"><div class="name">${(SESSION && SESSION.name || 'ShadowTR').replace(/[<>&"]/g, '')}</div><div class="lvl">Seviye 24 <b>24.750 XP</b></div><div class="bar"><i style="width:72%"></i></div></div>
      </a>
      <div class="wallet">🪙 5.320</div>
      <div class="wallet gem">💎 480 <button class="plus" aria-label="Elmas ekle">+</button></div>`;
  }
  const foot = document.getElementById('footer');
  if (foot) {
    foot.className = 'footer';
    foot.innerHTML = `
      <a href="index.html" class="logo" style="padding:0"><div class="logo-icon" style="font-size:28px">🎮</div><div class="logo-text" style="font-size:18px">OYUN<span>DÜNYASI</span></div></a>
      <nav class="flinks"><a href="hakkimizda.html">Hakkımızda</a><a href="nasil-calisir.html">Nasıl Çalışır?</a><a href="sss.html">SSS</a><a href="yardim-merkezi.html">Yardım</a><a href="blog.html">Blog</a><a href="iletisim.html">İletişim</a><a href="reklamveren-paneli.html">Reklam Ver</a><a href="kurumsal-oyun-talebi.html">Kurumsal</a><a href="kullanim-kosullari.html">Kullanım Koşulları</a><a href="gizlilik-politikasi.html">Gizlilik Politikası</a><a href="kvkk.html">KVKK</a><a href="cerez-politikasi.html">Çerez Politikası</a></nav>
      <div class="social"><a href="#" aria-label="YouTube">▶</a><a href="#" aria-label="Discord">💬</a><a href="#" aria-label="Instagram">📷</a><a href="#" aria-label="X">𝕏</a></div>
      <div class="copy">© 2025 Oyun Dünyası. Tüm hakları saklıdır.</div>`;
  }
}

/* ---------------- Genel etkileşimler ---------------- */
document.addEventListener('click', e => {
  const fav = e.target.closest('.fav');
  if (fav) {
    e.preventDefault(); e.stopPropagation();
    fav.classList.toggle('on');
    fav.textContent = fav.classList.contains('on') ? '♥' : '♡';
    if (fav.dataset.id) { const id = +fav.dataset.id; fav.classList.contains('on') ? FAVS.add(id) : FAVS.delete(id); localStorage.setItem('favs', JSON.stringify([...FAVS])); }
    toast(fav.classList.contains('on') ? 'Favorilere eklendi' : 'Favorilerden çıkarıldı');
    return;
  }
  // Tek seçimli gruplar: .ctabs, .chips[data-single], .seg, .view-toggle, .dots
  const item = e.target.closest('.ctab, .chips[data-single] .chip, .view-toggle button, [data-group] > *');
  if (item && item.parentElement) {
    if (item.tagName === 'A' && item.getAttribute('href') === '#') e.preventDefault();
    [...item.parentElement.children].forEach(c => c.classList.remove('on'));
    item.classList.add('on');
    item.parentElement.dispatchEvent(new CustomEvent('select', {detail:item}));
    return;
  }
  const multi = e.target.closest('.chips[data-multi] .chip');
  if (multi) { multi.classList.toggle('on'); return; }
  const tg = e.target.closest('.toggle');
  if (tg) { tg.classList.toggle('on'); tg.dispatchEvent(new Event('change')); }
});

/* Geri sayım: <div class="countdown" data-seconds="..."> içinde [data-u=d|h|m|s] */
function startCountdowns() {
  document.querySelectorAll('[data-seconds]').forEach(el => {
    let s = +el.dataset.seconds;
    const put = () => {
      const v = {d:Math.floor(s / 86400), h:Math.floor(s % 86400 / 3600), m:Math.floor(s % 3600 / 60), s:s % 60};
      el.querySelectorAll('[data-u]').forEach(u => u.textContent = String(v[u.dataset.u]).padStart(2, '0'));
      if (s > 0) s--;
    };
    put(); setInterval(put, 1000);
  });
}

/* ---------------- Yasal / bilgi sayfaları ---------------- */
const LEGAL = [
  ['kullanim-kosullari.html','Kullanım Koşulları'],['gizlilik-politikasi.html','Gizlilik Politikası'],['kvkk.html','KVKK Aydınlatma Metni'],
  ['cerez-politikasi.html','Çerez Politikası'],['topluluk-kurallari.html','Topluluk Kuralları'],['turnuva-kurallari.html','Turnuva Kuralları'],
  ['sanal-para-kosullari.html','Sanal Para Kullanım Koşulları'],['gelistirici-sozlesmesi.html','Geliştirici Sözleşmesi'],
  ['reklamveren-sozlesmesi.html','Reklamveren Sözleşmesi'],['premium-kosullari.html','Premium Üyelik Koşulları'],['hesap-silme.html','Hesap Silme ve Veri Talepleri']
];
/* .doc içindeki h2'lerden içindekiler listesi üretir: <nav class="toc" id="toc"> */
function buildToc() {
  const toc = document.getElementById('toc'), doc = document.querySelector('.doc');
  if (!toc || !doc) return;
  const hs = [...doc.querySelectorAll('h2')];
  hs.forEach((h, i) => h.id = h.id || 'b' + (i + 1));
  const here = location.pathname.split('/').pop();
  toc.innerHTML = `<h3>📑 İçindekiler</h3><ol>${hs.map(h => `<li><a href="#${h.id}">${h.textContent.replace(/^\d+\.\s*/, '')}</a></li>`).join('')}</ol>` +
    (toc.dataset.legal !== undefined ? `<div class="side-links"><b style="font-size:13px">Diğer Metinler</b>${LEGAL.filter(l => l[0] !== here).map(l => `<a href="${l[0]}">${l[1]}</a>`).join('')}</div>` : '');
  const links = [...toc.querySelectorAll('ol a')];
  const io = new IntersectionObserver(es => es.forEach(e => {
    if (e.isIntersecting) links.forEach(a => a.classList.toggle('on', a.getAttribute('href') === '#' + e.target.id));
  }), {rootMargin:'0px 0px -70% 0px'});
  hs.forEach(h => io.observe(h));
}
/* Basit form doğrulama: [required] alanları kontrol eder, geçerliyse onValid çalışır */
function handleForm(form, onValid) {
  form.addEventListener('submit', e => {
    e.preventDefault();
    let ok = true;
    form.querySelectorAll('[required]').forEach(el => {
      const bad = el.type === 'checkbox' ? !el.checked : el.type === 'radio' ? !form.querySelector(`[name="${el.name}"]:checked`) : !el.value.trim() || (el.type === 'email' && !/^\S+@\S+\.\S+$/.test(el.value));
      el.classList.toggle('err', bad); if (bad) ok = false;
    });
    if (!ok) { toast('Lütfen zorunlu alanları doldur'); form.querySelector('.err')?.focus(); return; }
    onValid(new FormData(form));
  });
}
const store = {
  get: (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } },
  set: (k, v) => localStorage.setItem(k, JSON.stringify(v))
};

buildShell();
buildToc();
document.addEventListener('DOMContentLoaded', startCountdowns);
