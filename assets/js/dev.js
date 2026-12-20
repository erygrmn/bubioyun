/* =========================================================
   Oyun Dünyası – Oyun geliştirici paneli (ekran 184–205)
   Geliştirici başvurusu ve profili, HTML5 ZIP yükleme ve paket denetimi,
   oyunlar / sürümler / test ortamı (sandbox), yayın başvuruları,
   API dokümantasyonu, SDK, API anahtarları ve işlem kayıtları,
   XP / skor / bölüm entegrasyon testleri, performans, istatistik,
   hata, gelir ve ödeme raporları, geliştirici desteği.
   NOT: Statik önyüz. Gerçek sistemde paket taraması, inceleme, API ve
   raporlar sunucuda çalışır; burada aynı kurallar tarayıcıda
   (localStorage 'dev') taklit edilir. Sandbox olayları gerçek ödül üretmez.
   Bağımlılık: app.js, account.js, world.js, quests.js, leaders.js, social.js
   ========================================================= */
const DV_KEY = 'dev';
const dvId = p => p + '-' + Date.now().toString(36).slice(-5).toUpperCase() + Math.floor(Math.random() * 1296).toString(36).toUpperCase().padStart(2, '0');
const dvOk = t => { if (!String(t || '').trim()) return ''; try { modCheck(t); return ''; } catch (e) { return e.message; } };
const dvHex = (s, n = 64) => { let o = '', i = 0; while (o.length < n) o += lHash(s + ':' + i++).toString(16).padStart(8, '0'); return o.slice(0, n); };
const dvMoney = n => (Math.round(n * 100) / 100).toLocaleString('tr-TR', {minimumFractionDigits: 2, maximumFractionDigits: 2}) + ' ₺';
const DV_REVIEW_MS = 60e3;
const CONTRACT_VER = '2.1';

/* ---- Sabitler ---- */
const DV_CATS = ['Aksiyon', 'Bulmaca', 'Yarış', 'Strateji', 'Kelime', 'Spor', 'Macera', 'Eğitim', 'Beceri', 'Platform'];
const DV_AGES = {'3': '3+', '7': '7+', '12': '12+', '16': '16+'};
const DV_COVERS = ['🏰', '🎈', '🔤', '🚀', '🐉', '⚽', '🧩', '🏎️', '🌋', '🦊', '🎯', '🧪'];
const DV_LICS = {ozgun: 'Özgün çalışma (tüm haklar bende)', lisansli: 'Lisanslı varlıklar içerir', acik: 'Açık kaynak lisanslı'};
const DV_CTRL = {klavye: '⌨️ Klavye', fare: '🖱️ Fare', dokunmatik: '👆 Dokunmatik', gamepad: '🎮 Gamepad'};
const DV_DEV = {masaustu: ['🖥️', 'Masaüstü', '1920×1080', 16 / 9], tablet: ['📱', 'Tablet', '768×1024', 3 / 4], telefon: ['📱', 'Telefon', '375×812', 375 / 812]};
const DV_SCOPES = {'events:write': 'XP ve oyun olayı gönderme', 'scores:write': 'Skor gönderme', 'progress:rw': 'Bölüm kaydı okuma/yazma', 'stats:read': 'İstatistik okuma', 'payments:read': 'Gelir ve ödeme okuma'};
const DV_PK_SCOPES = ['events:write', 'scores:write', 'progress:rw'];   // istemci (yayınlanabilir) anahtarlar yalnız bunları alabilir
const DV_KEY_MAX = 10, DV_GAME_MAX = 20;
const ZIP_MAX = 50 * 1024 * 1024, ZIP_FILES_MAX = 1500, ZIP_RATIO_MAX = 100;
const ZIP_BAD_EXT = ['exe', 'dll', 'bat', 'cmd', 'sh', 'php', 'py', 'jar', 'msi', 'apk', 'scr', 'com', 'ps1', 'vbs', 'so', 'dylib'];
const PERM_OK = ['fullscreen', 'gamepad', 'audio', 'storage', 'vibration'];
const PERM_NO = ['camera', 'microphone', 'geolocation', 'clipboard', 'notifications', 'contacts'];
const DV_ERRS = [
  [400, 'INVALID_SCHEMA', 'Gövde olay şemasına uymuyor'], [401, 'INVALID_KEY', 'Anahtar geçersiz, iptal edilmiş veya süresi dolmuş'],
  [403, 'SCOPE_DENIED', 'Anahtarın bu işlem için kapsamı yok'], [404, 'SESSION_NOT_FOUND', 'Oturum bulunamadı'],
  [409, 'DUPLICATE_EVENT', 'Aynı event_id daha önce işlendi'], [409, 'SCHEMA_MISMATCH', 'Kayıt şeması oyun sürümüyle uyumsuz'],
  [410, 'SESSION_EXPIRED', 'Oturumun süresi doldu'], [413, 'PAYLOAD_TOO_LARGE', 'Kayıt boyutu sınırı aşıldı'],
  [422, 'RULE_VIOLATION', 'Sunucu kuralı ihlali (aralık, ön koşul, limit)'], [429, 'RATE_LIMITED', 'İstek sınırı aşıldı'], [500, 'INTERNAL', 'Sunucu hatası, tekrar dene']
];
const XP_MAX_EVENT = 500, XP_MAX_SESSION = 2000, SESSION_MIN = 30, SAVE_MAX = 64 * 1024;

/* ---- Örnek stüdyo verisi ---- */
const DV_SEED_G = [
  ['DG-101', 'Kule Savunma', 'Strateji', '7', '🏰', 'Kuleler kur, dalga dalga gelen canavarları durdur. Topluluk oylamasının kazananı.', ['fare', 'dokunmatik'], ['kule', 'savunma'], [['1.0.0', 'İlk sürüm', 60], ['1.2.0', 'Yeni haritalar ve kule yükseltmeleri', 35], ['1.3.1', 'Hata düzeltmeleri', 18], ['1.4.0', 'Boss dalgaları eklendi', 6]], '1.4.0'],
  ['DG-102', 'Balon Patlat Pro', 'Beceri', '3', '🎈', 'Renkli balonları patlat, kombo yap, rekorunu kır.', ['fare', 'dokunmatik'], ['balon', 'refleks'], [['2.0.0', 'Yeni motor', 80], ['2.1.0', 'Günlük görevler', 22]], '2.1.0'],
  ['DG-103', 'Kelime Kulesi', 'Kelime', '7', '🔤', 'Harflerden kelime kur, kuleni göğe yükselt.', ['klavye', 'dokunmatik'], ['kelime', 'türkçe'], [['0.9.0', 'İlk başvuru sürümü', 4]], null],
  ['DG-104', 'Uzay Kargo', 'Yarış', '7', '🚀', 'Asteroitler arasında kargo taşı, teslim süresine karşı yarış.', ['klavye', 'gamepad'], ['uzay', 'yarış'], [['0.1.0', 'İlk test paketi', 1]], null]
];
function dvVer(gid, [v, note, ago], st) {
  const at = NOW - ago * DAY;
  return {v, note, at, size: 2e6 + lHash(gid + v) % 9e6, files: 40 + lHash(v + gid) % 300, hash: dvHex(gid + v), entry: 'index.html', st,
    tests: st === 'test' ? {} : {masaustu: {at: at - 3600e3, ok: true, errs: 0, warns: 1}}};
}
function dvDefault() {
  const games = FRESH ? [] : DV_SEED_G.map(([id, name, cat, age, ic, desc, ctrl, tags, vers, active], gi) => {
    const V = vers.map((x, i) => dvVer(id, x, x[0] === active ? 'aktif' : active ? 'yayinlandi' : gi === 2 ? 'duzeltme' : 'test'));
    return {id, name, cat, age, ic, desc, ctrl, tags, lic: 'ozgun', active, vers: V, created: V[0].at - DAY, pend: null};
  });
  const subs = FRESH ? [] : [
    {id: 'YB-3011', game: 'DG-101', v: '1.4.0', kind: 'surum', at: NOW - 7 * DAY, st: 'onay', note: 'Onaylandı. Boss dalgaları dengeli.', hist: [{at: NOW - 7 * DAY, st: 'inceleme', by: 'Sen', note: 'Başvuru gönderildi'}, {at: NOW - 6 * DAY, st: 'onay', by: 'İnceleme ekibi', note: 'Onaylandı. Boss dalgaları dengeli.'}]},
    {id: 'YB-3017', game: 'DG-103', v: '0.9.0', kind: 'yeni', at: NOW - 4 * DAY, st: 'duzeltme', note: 'Telefonda yazı alanı ekran klavyesinin altında kalıyor. Mobil yerleşimi düzeltip yeni sürümle tekrar gönder.', hist: [{at: NOW - 4 * DAY, st: 'inceleme', by: 'Sen', note: 'Başvuru gönderildi'}, {at: NOW - 3 * DAY, st: 'duzeltme', by: 'İnceleme ekibi', note: 'Telefonda yazı alanı ekran klavyesinin altında kalıyor. Mobil yerleşimi düzeltip yeni sürümle tekrar gönder.'}]}
  ];
  const app = FRESH ? null : {id: 'GB-1041', st: 'onayli', type: 'sirket', legal: 'Piksel Atölye Yazılım Ltd. Şti.', idNo: '4710388213', country: 'Türkiye', email: 'iletisim@pikselatolye.dev', portfolio: 'https://pikselatolye.dev', sample: 'https://pikselatolye.dev/demo', ver: CONTRACT_VER, at: NOW - 95 * DAY,
    hist: [{at: NOW - 95 * DAY, st: 'inceleme', note: 'Başvuru alındı'}, {at: NOW - 93 * DAY, st: 'onayli', note: 'Kimlik ve hak sahipliği doğrulandı'}]};
  return {v: 1, rev: 1, app,
    prof: FRESH ? null : {name: 'Piksel Atölye', bio: 'İstanbul’da küçük bir bağımsız oyun stüdyosu. Strateji ve beceri oyunları yapıyoruz.', site: 'https://pikselatolye.dev', city: 'İstanbul', showGames: true, email: 'iletisim@pikselatolye.dev', phone: '+90 532 000 00 00', addr: 'Kadıköy, İstanbul', pubEmail: false},
    games, subs,
    keys: FRESH ? [] : [
      {id: 'AK-11', name: 'Kule Savunma istemci', kind: 'pk', env: 'canli', scopes: ['events:write', 'scores:write', 'progress:rw'], last4: '7Q2c', at: NOW - 58 * DAY, used: NOW - 2 * 3600e3, st: 'aktif'},
      {id: 'AK-12', name: 'Rapor sunucusu', kind: 'sk', env: 'canli', scopes: ['stats:read', 'payments:read'], last4: 'm9Xa', at: NOW - 40 * DAY, used: NOW - DAY, st: 'aktif'},
      {id: 'AK-13', name: 'Sandbox testleri', kind: 'pk', env: 'test', scopes: ['events:write', 'scores:write', 'progress:rw'], last4: 'T0bz', at: NOW - 20 * DAY, used: NOW - 3 * DAY, st: 'aktif'}
    ],
    logs: [], sbx: {sess: {}, ev: [], scores: {}, saves: {}}, cfg: {}, bugSt: {}, tickets: [],
    payee: FRESH ? null : {name: 'Piksel Atölye Yazılım Ltd. Şti.', iban: 'TR33 0006 1005 1978 6457 8413 26', ok: true, at: NOW - 90 * DAY}};
}
function dvLoad() { const s = store.get(DV_KEY, null); return (!s || s.v !== 1) ? dvDefault() : Object.assign(dvDefault(), s); }
let DV = dvLoad();
function dvTx(fn, okMsg) {
  const cur = store.get(DV_KEY, null);
  if (cur && cur.rev !== DV.rev) { DV = dvLoad(); toast('⚠️ Geliştirici verilerin başka bir sekmede değişti. Güncel hali yüklendi, tekrar dene.'); dvRefresh(); return false; }
  const s = JSON.parse(JSON.stringify(DV));
  let r;
  try { r = fn(s); } catch (e) { if (e.message) toast('✖ ' + e.message); dvRefresh(); return false; }
  s.rev++; store.set(DV_KEY, s); DV = s; if (okMsg) toast(okMsg); dvRefresh(); return r === undefined ? true : r;
}

/* ---- Yetki ---- */
const dvApproved = () => !!(DV.app && DV.app.st === 'onayli');
const dvWhy = () => !DV.app ? 'Paneli kullanmak için önce geliştirici başvurusu yapmalısın' : DV.app.st === 'inceleme' ? 'Geliştirici başvurun inceleniyor' : DV.app.st === 'red' ? 'Geliştirici başvurun reddedildi' : '';
const dvLock = () => `<section class="panel" style="text-align:center"><div class="empty-state"><span class="e">🔒</span>${dvWhy()}.</div><a class="btn btn-primary" href="gelistirici-basvurusu.html">📝 Geliştirici başvurusu</a></section>`;
const dvGame = id => DV.games.find(g => g.id === id);
const dvMine = (s, id) => { const g = s.games.find(x => x.id === id); if (!g) throw new Error('Bu oyun senin projelerin arasında değil'); return g; };
const dvPick = () => { const id = new URLSearchParams(location.search).get('id'); return dvGame(id) || DV.games[0] || null; };

/* ---- Sürüm yardımcıları ---- */
const semv = v => String(v).split('.').map(Number);
const semOk = v => /^\d{1,3}\.\d{1,3}\.\d{1,3}$/.test(v);
const semGt = (a, b) => { const A = semv(a), B = semv(b); for (let i = 0; i < 3; i++) if (A[i] !== B[i]) return A[i] > B[i]; return false; };
const dvLatest = g => g.vers[g.vers.length - 1];
const dvTestOk = x => Object.values(x.tests || {}).some(t => t.ok);
const DV_GST = {yayinda: ['✅ Yayında', 'done'], inceleme: ['⏳ İncelemede', 'wait'], duzeltme: ['🛠️ Düzeltme istendi', 'down'], reddedildi: ['✖ Reddedildi', 'down'], test: ['🧪 Test aşamasında', 'open']};
const DV_VST = {aktif: ['⭐ Aktif', 'done'], eski: ['🗂️ Kullanılmadı', 'closed'], yayinlandi: ['🗂️ Önceki sürüm', 'closed'], inceleme: ['⏳ İncelemede', 'wait'], duzeltme: ['🛠️ Düzeltme istendi', 'down'], reddedildi: ['✖ Reddedildi', 'down'], test: ['🧪 Test', 'open']};
const DV_SST = {inceleme: ['⏳ İncelemede', 'wait'], duzeltme: ['🛠️ Düzeltme istendi', 'down'], onay: ['✅ Onaylandı', 'done'], red: ['✖ Reddedildi', 'down'], geri: ['↩️ Geri çekildi', 'closed']};
const DV_KIND = {yeni: '🆕 Yeni oyun', surum: '📦 Yeni sürüm', meta: '✏️ Bilgi değişikliği', geri: '↩️ Sürüme geri dönüş'};
function dvGameSt(g) {
  if (g.active) return 'yayinda';
  const l = dvLatest(g); return l ? ({aktif: 'yayinda', inceleme: 'inceleme', duzeltme: 'duzeltme', reddedildi: 'reddedildi'}[l.st] || 'test') : 'test';
}
const dvPill = (m, k) => m[k] ? `<span class="status ${m[k][1]}">${m[k][0]}</span>` : '';

/* ---- Başvuru (185) ---- */
function tcknOk(s) {
  if (!/^[1-9]\d{10}$/.test(s)) return false;
  const d = [...s].map(Number), o = d[0] + d[2] + d[4] + d[6] + d[8], e = d[1] + d[3] + d[5] + d[7];
  return ((o * 7 - e) % 10 + 10) % 10 === d[9] && d.slice(0, 10).reduce((a, b) => a + b, 0) % 10 === d[10];
}
const vknOk = s => /^\d{10}$/.test(s);
const urlOk = s => /^https:\/\/[^\s/$.?#][^\s]*\.[^\s]{2,}$/i.test(s);
const mailOk = s => /^[^\s@]+@[^\s@]+\.[a-z]{2,}$/i.test(s);
function dvApply(f) {
  return dvTx(s => {
    if (s.app && s.app.st === 'onayli') throw new Error('Geliştirici hesabın zaten onaylı');
    if (s.app && s.app.st === 'inceleme') throw new Error('Başvurun zaten inceleniyor');
    const type = f.type === 'sirket' ? 'sirket' : 'bireysel', legal = String(f.legal || '').trim(), idNo = String(f.idNo || '').replace(/\s/g, '');
    if (legal.length < 5) throw new Error(type === 'sirket' ? 'Şirket unvanını tam yaz' : 'Ad ve soyadını tam yaz');
    if (type === 'bireysel' ? !tcknOk(idNo) : !vknOk(idNo)) throw new Error(type === 'bireysel' ? 'T.C. kimlik numarası geçersiz' : 'Vergi kimlik numarası 10 haneli olmalı');
    if (!mailOk(f.email)) throw new Error('Geçerli bir e-posta adresi yaz');
    if (!urlOk(f.portfolio)) throw new Error('Portföy bağlantısı https:// ile başlayan geçerli bir adres olmalı');
    if (f.sample && !urlOk(f.sample)) throw new Error('Örnek oyun bağlantısı geçersiz');
    if (!f.rights) throw new Error('Yükleyeceğin oyunların hak sahibi olduğunu onaylamalısın');
    if (!f.terms) throw new Error('Geliştirici sözleşmesini kabul etmelisin');
    const bad = dvOk(legal); if (bad) throw new Error(bad);
    const id = dvId('GB');
    s.app = {id, st: 'inceleme', type, legal, idNo, country: f.country || 'Türkiye', email: f.email.trim(), portfolio: f.portfolio.trim(), sample: (f.sample || '').trim(), ver: CONTRACT_VER, at: Date.now(),
      hist: (s.app ? s.app.hist : []).concat({at: Date.now(), st: 'inceleme', note: 'Başvuru alındı'})};
    if (!s.prof) s.prof = {name: legal.slice(0, 40), bio: '', site: f.portfolio.trim(), city: '', showGames: true, email: f.email.trim(), phone: '', addr: '', pubEmail: false};
  }, '📝 Başvurun alındı. Kimlik ve hak sahipliği kontrolünden sonra sonuçlanır');
}
function dvWithdraw() { return dvTx(s => { if (!s.app || s.app.st !== 'inceleme') throw new Error('Geri çekilecek başvuru yok'); s.app.hist.push({at: Date.now(), st: 'geri', note: 'Başvuru geri çekildi'}); s.app.st = 'geri'; }, '↩️ Başvuru geri çekildi'); }

/* ---- Profil (186) ---- */
function dvSaveProf(f) {
  return dvTx(s => {
    if (!s.app || s.app.st !== 'onayli') throw new Error(dvWhy() || 'Yetki yok');
    const name = String(f.name || '').trim();
    if (name.length < 3 || name.length > 40) throw new Error('Geliştirici adı 3–40 karakter olmalı');
    if (String(f.bio || '').length > 300) throw new Error('Tanıtım en fazla 300 karakter');
    const bad = dvOk(name) || dvOk(f.bio); if (bad) throw new Error(bad);
    if (f.site && !urlOk(f.site)) throw new Error('Web sitesi https:// ile başlamalı');
    if (!mailOk(f.email)) throw new Error('Geçerli bir iletişim e-postası yaz');
    if (f.phone && !/^\+?[\d\s()-]{10,18}$/.test(f.phone)) throw new Error('Telefon numarası geçersiz');
    s.prof = {name, bio: String(f.bio || '').trim(), site: (f.site || '').trim(), city: (f.city || '').trim().slice(0, 30), showGames: !!f.showGames, email: f.email.trim(), phone: (f.phone || '').trim(), addr: (f.addr || '').trim().slice(0, 120), pubEmail: !!f.pubEmail};
  }, '💾 Profil kaydedildi');
}

/* ---- ZIP okuma ve paket denetimi (187) ---- */
async function dvReadZip(file) {
  const buf = await file.arrayBuffer(), v = new DataView(buf), td = new TextDecoder();
  let e = -1;
  for (let i = buf.byteLength - 22; i >= Math.max(0, buf.byteLength - 65557); i--) if (v.getUint32(i, true) === 0x06054b50) { e = i; break; }
  if (e < 0) throw new Error('Dosya geçerli bir ZIP arşivi değil');
  const n = v.getUint16(e + 10, true), out = [];
  let p = v.getUint32(e + 16, true);
  for (let k = 0; k < n; k++) {
    if (p + 46 > buf.byteLength || v.getUint32(p, true) !== 0x02014b50) throw new Error('ZIP dizini bozuk');
    const nl = v.getUint16(p + 28, true), xl = v.getUint16(p + 30, true), cl = v.getUint16(p + 32, true);
    out.push({name: td.decode(new Uint8Array(buf, p + 46, nl)), enc: v.getUint16(p + 8, true) & 1, method: v.getUint16(p + 10, true), csize: v.getUint32(p + 20, true), usize: v.getUint32(p + 24, true), lho: v.getUint32(p + 42, true)});
    p += 46 + nl + xl + cl;
  }
  return {buf, entries: out};
}
async function dvEntryText(z, en) {
  const v = new DataView(z.buf), nl = v.getUint16(en.lho + 26, true), xl = v.getUint16(en.lho + 28, true);
  const data = new Uint8Array(z.buf, en.lho + 30 + nl + xl, en.csize);
  if (en.method === 0) return new TextDecoder().decode(data);
  if (en.method === 8 && typeof DecompressionStream === 'function') { try { return await new Response(new Blob([data]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).text(); } catch (e) { return null; } }
  return null;
}
async function dvScan(file) {
  const E = [], W = [], R = {name: file.name, size: file.size, E, W, files: 0, usize: 0, entry: null, hash: '', perms: []};
  if (!/\.zip$/i.test(file.name)) { E.push('Yalnız .zip uzantılı HTML5 paketleri yüklenebilir'); return R; }
  if (file.size > ZIP_MAX) { E.push(`Arşiv çok büyük (${(file.size / 1048576).toFixed(1)} MB, sınır 50 MB)`); return R; }
  let z; try { z = await dvReadZip(file); } catch (e) { E.push(e.message); return R; }
  const F = z.entries.filter(x => !x.name.endsWith('/'));
  R.files = F.length; R.usize = F.reduce((a, x) => a + x.usize, 0);
  if (!F.length) E.push('Arşiv boş');
  if (F.length > ZIP_FILES_MAX) E.push(`Çok fazla dosya (${F.length}, sınır ${ZIP_FILES_MAX})`);
  if (file.size && R.usize / file.size > ZIP_RATIO_MAX) E.push('Sıkıştırma oranı şüpheli (zip bombası olabilir)');
  if (F.some(x => x.enc)) E.push('Şifreli arşivler kabul edilmez');
  const trav = F.filter(x => /(^|\/)\.\.(\/|$)|^\/|\\|^[a-z]:/i.test(x.name)); if (trav.length) E.push('Geçersiz dosya yolu: ' + trav[0].name);
  const bad = F.filter(x => ZIP_BAD_EXT.includes((x.name.split('.').pop() || '').toLowerCase())); if (bad.length) E.push(`Çalıştırılabilir/sunucu dosyası yasak: ${bad.slice(0, 3).map(x => x.name).join(', ')}`);
  if (F.some(x => x.name === 'index.html')) R.entry = 'index.html';
  else { const deep = F.find(x => /(^|\/)index\.html$/.test(x.name)); E.push(deep ? `Giriş dosyası kök dizinde olmalı (bulunan: ${deep.name})` : 'Giriş dosyası (index.html) bulunamadı'); }
  // içerik taraması: metin dosyalarında gizli anahtar ve güvensiz kaynak
  for (const x of F.filter(x => /\.(html?|js|json|css)$/i.test(x.name) && x.usize < 2e6).slice(0, 200)) {
    const t = await dvEntryText(z, x); if (t == null) continue;
    if (/od_sk_(live|test)_[A-Za-z0-9]{6,}/.test(t)) E.push(`Gizli API anahtarı pakete gömülmüş: ${x.name}. Gizli anahtarlar yalnız sunucuda kullanılır`);
    if (/<script[^>]+src=["']http:\/\//i.test(t)) W.push(`Güvensiz (http) betik bağlantısı: ${x.name}`);
    if (/\beval\s*\(/.test(t)) W.push(`eval() kullanımı: ${x.name}`);
    if (x.name === 'odgame.json') {
      try { const m = JSON.parse(t), P = Array.isArray(m.permissions) ? m.permissions : []; R.perms = P;
        P.forEach(p => { if (PERM_NO.includes(p)) E.push(`“${p}” izni oyunlar için verilmez`); else if (!PERM_OK.includes(p)) E.push(`Bilinmeyen izin: ${p}`); });
      } catch (e) { E.push('odgame.json okunamadı (geçersiz JSON)'); }
    }
  }
  if (!F.some(x => x.name === 'odgame.json')) W.push('odgame.json yok; varsayılan izinler (fullscreen, audio, storage) kullanılır');
  try { const h = await crypto.subtle.digest('SHA-256', z.buf); R.hash = [...new Uint8Array(h)].map(b => b.toString(16).padStart(2, '0')).join(''); } catch (e) { R.hash = dvHex(file.name + file.size); }
  return R;
}
// Örnek paket üretici (sıkıştırmasız ZIP): denemek için gerçek bir arşiv oluşturur
const CRC_T = (() => { const t = new Uint32Array(256); for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } return t; })();
const crc32 = b => { let c = 0xFFFFFFFF; for (const x of b) c = CRC_T[(c ^ x) & 255] ^ (c >>> 8); return (c ^ 0xFFFFFFFF) >>> 0; };
function dvMakeZip(name, files) {
  const te = new TextEncoder(), parts = [], cd = []; let off = 0;
  for (const [fn, body] of Object.entries(files)) {
    const nb = te.encode(fn), db = te.encode(body), crc = crc32(db);
    const h = new DataView(new ArrayBuffer(30)); [[0, 0x04034b50, 4], [4, 20, 2], [8, 0x0800, 2], [10, 0, 2], [14, crc, 4], [18, db.length, 4], [22, db.length, 4], [26, nb.length, 2], [28, 0, 2]].forEach(([o, val, sz]) => sz === 4 ? h.setUint32(o, val, true) : h.setUint16(o, val, true));
    parts.push(new Uint8Array(h.buffer), nb, db);
    const c = new DataView(new ArrayBuffer(46)); [[0, 0x02014b50, 4], [4, 20, 2], [6, 20, 2], [8, 0x0800, 2], [10, 0, 2], [16, crc, 4], [20, db.length, 4], [24, db.length, 4], [28, nb.length, 2], [42, off, 4]].forEach(([o, val, sz]) => sz === 4 ? c.setUint32(o, val, true) : c.setUint16(o, val, true));
    cd.push(new Uint8Array(c.buffer), nb); off += 30 + nb.length + db.length;
  }
  const cdSize = cd.reduce((a, x) => a + x.length, 0), e = new DataView(new ArrayBuffer(22));
  [[0, 0x06054b50, 4], [8, Object.keys(files).length, 2], [10, Object.keys(files).length, 2], [12, cdSize, 4], [16, off, 4]].forEach(([o, val, sz]) => sz === 4 ? e.setUint32(o, val, true) : e.setUint16(o, val, true));
  return new File([...parts, ...cd, new Uint8Array(e.buffer)], name, {type: 'application/zip'});
}
const DV_DEMO = {
  iyi: () => dvMakeZip('ornek-oyun.zip', {'index.html': '<!DOCTYPE html><html><head><meta charset="utf-8"><title>Örnek</title><script src="https://cdn.oyundunyasi.com/sdk/2.3.1/od.js"></script></head><body><canvas id="c"></canvas><script src="game.js"></script></body></html>', 'game.js': 'OD.init({key: "od_pk_test_T0bz"}).then(() => OD.gameStart());', 'odgame.json': '{"name":"Örnek","sdk":"2.3.1","permissions":["fullscreen","audio","storage"]}', 'assets/sprite.txt': 'sprite'}),
  kotu: () => dvMakeZip('hatali-paket.zip', {'oyun/index.html': '<html><script src="http://ornek.com/lib.js"></script></html>', 'oyun/game.js': 'const KEY = "od_sk_live_9fA2kLmQ7x"; eval("1+1");', 'odgame.json': '{"permissions":["camera","audio"]}', 'tools/setup.exe': 'MZ'})
};

/* ---- Oyun ve sürüm yükleme (187/190) ---- */
function dvUpload(f, scan) {
  return dvTx(s => {
    if (!s.app || s.app.st !== 'onayli') throw new Error(dvWhy() || 'Yetki yok');
    if (!scan) throw new Error('Önce bir ZIP paketi seç ve denetimden geçir');
    if (scan.E.length) throw new Error('Paket denetimden geçmedi: ' + scan.E[0]);
    const v = String(f.v || '').trim();
    if (!semOk(v)) throw new Error('Sürüm numarası 1.0.0 biçiminde olmalı');
    const note = String(f.note || '').trim();
    if (note.length < 5) throw new Error('Değişiklik notu en az 5 karakter olmalı');
    const bad0 = dvOk(note); if (bad0) throw new Error(bad0);
    const ver = {v, note, at: Date.now(), size: scan.size, files: scan.files, hash: scan.hash, entry: scan.entry, st: 'test', tests: {}, warns: scan.W.length};
    if (f.game) {
      const g = dvMine(s, f.game), last = dvLatest(g);
      if (g.vers.some(x => x.v === v)) throw new Error('Bu sürüm numarası zaten kullanıldı. Paketler değiştirilemez; yeni bir numara ver');
      if (last && !semGt(v, last.v)) throw new Error(`Sürüm numarası ${last.v} sürümünden büyük olmalı`);
      if (g.vers.some(x => x.st === 'inceleme')) throw new Error('Bu oyunun incelemede bir sürümü var; sonucu bekle');
      g.vers.forEach(x => { if (x.st === 'test' || x.st === 'duzeltme') x.st = 'eski'; });
      g.vers.push(ver); return g.id;
    }
    if (s.games.length >= DV_GAME_MAX) throw new Error(`En fazla ${DV_GAME_MAX} oyun projen olabilir`);
    const name = String(f.name || '').trim();
    if (name.length < 3 || name.length > 40) throw new Error('Oyun adı 3–40 karakter olmalı');
    if (s.games.some(g => g.name.toLowerCase() === name.toLowerCase())) throw new Error('Bu adda bir oyunun zaten var');
    const desc = String(f.desc || '').trim();
    if (desc.length < 20) throw new Error('Açıklama en az 20 karakter olmalı');
    if (!DV_CATS.includes(f.cat)) throw new Error('Bir kategori seç');
    if (!DV_AGES[f.age]) throw new Error('Yaş etiketi seç');
    if (!DV_LICS[f.lic]) throw new Error('Lisans türünü seç');
    if (!f.rights) throw new Error('Paketteki tüm içeriğin kullanım hakkına sahip olduğunu onayla');
    const ctrl = (f.ctrl || []).filter(c => DV_CTRL[c]); if (!ctrl.length) throw new Error('En az bir kontrol yöntemi seç');
    const bad = dvOk(name) || dvOk(desc); if (bad) throw new Error(bad);
    const id = dvId('DG');
    s.games.unshift({id, name, cat: f.cat, age: f.age, ic: DV_COVERS.includes(f.ic) ? f.ic : '🎮', cover: f.cover || '', desc, ctrl, tags: [], lic: f.lic, active: null, vers: [ver], created: Date.now(), pend: null});
    return id;
  }, '📦 Paket yüklendi. Şimdi test ortamında dene');
}

/* ---- Test ortamı (191) ---- */
// Belirlenimci senaryo: oyun+sürüm+cihaza göre olaylar ve hatalar
function dvScenario(g, x, dev) {
  const r = lRng(g.id + x.v + dev), ev = [['init', 'SDK başlatıldı (sandbox)'], ['load', `Yükleme ${(0.8 + r() * 2.4).toFixed(1)} sn`], ['session', 'Oturum açıldı · sandbox']];
  const errs = [], warns = [];
  if (g.id === 'DG-103' && x.v === '0.9.0' && dev !== 'masaustu') errs.push(["TypeError: Cannot read properties of null (reading 'focus')", 'game.js:214']);
  if (dev === 'telefon' && !g.ctrl.includes('dokunmatik')) errs.push(['Dokunmatik giriş desteklenmiyor: kontroller yanıt vermedi', 'input.js:12']);
  if (r() < 0.35) warns.push(['AudioContext kullanıcı etkileşimi olmadan başlatılamadı', 'audio.js:8']);
  if (x.warns) warns.push(['Paket denetimi uyarısı: ayrıntılar yükleme ekranında', 'odgame.json']);
  ev.push(['gameStart', 'Oyun başladı'], ['level_start', 'Bölüm 1 başladı'], ['xp', `+${20 + Math.floor(r() * 60)} XP (sandbox, ödül yok)`], ['score', `Skor ${Math.floor(1000 + r() * 9000)} (sandbox)`], ['level_complete', 'Bölüm 1 tamamlandı'], ['save', 'İlerleme kaydedildi (sandbox)']);
  return {ev, errs, warns};
}
function dvRecordTest(gid, v, dev) {
  return dvTx(s => {
    const g = dvMine(s, gid), x = g.vers.find(y => y.v === v); if (!x) throw new Error('Sürüm bulunamadı');
    if (!DV_DEV[dev]) throw new Error('Cihaz seç');
    const sc = dvScenario(g, x, dev);
    x.tests = x.tests || {}; x.tests[dev] = {at: Date.now(), ok: !sc.errs.length, errs: sc.errs.length, warns: sc.warns.length};
    s.logs.unshift(...sc.ev.slice(2).filter(e => ['xp', 'score', 'save'].includes(e[0])).map(e => dvLogRow(e[0] === 'xp' ? 'POST' : e[0] === 'score' ? 'POST' : 'PUT', e[0] === 'xp' ? '/v2/events/xp' : e[0] === 'score' ? '/v2/scores' : '/v2/progress', 200, 'AK-13', g.id, '', true)));
    s.logs = s.logs.slice(0, 200);
    if (sc.errs.length) { s.bugs = s.bugs || []; sc.errs.forEach(([m, at]) => { if (!s.bugs.some(b => b.msg === m && b.v === v)) s.bugs.unshift({id: dvId('HR'), game: gid, v, dev, msg: m, at: Date.now(), where: at, n: 1, src: 'test'}); }); }
    return sc;
  }, '');
}

/* ---- Yayın başvuruları (192) ---- */
function dvSubmit(gid, v) {
  return dvTx(s => {
    const g = dvMine(s, gid), x = g.vers.find(y => y.v === v); if (!x) throw new Error('Sürüm bulunamadı');
    if (x.st === 'aktif' || x.st === 'yayinlandi') throw new Error('Bu sürüm zaten onaylandı');
    if (x.st === 'inceleme') throw new Error('Bu sürüm zaten incelemede');
    if (x.st !== 'test') throw new Error('Bu sürüm başvuruya gönderilemez; yeni bir sürüm yükle');
    if (!dvTestOk(x)) throw new Error('Önce test ortamında hatasız bir test çalıştır');
    if (g.ctrl.includes('dokunmatik') && !(x.tests.telefon && x.tests.telefon.ok)) throw new Error('Dokunmatik destekli oyunlar telefonda da hatasız test edilmeli');
    x.st = 'inceleme';
    const id = dvId('YB');
    s.subs.unshift({id, game: gid, v, kind: g.active ? 'surum' : 'yeni', at: Date.now(), st: 'inceleme', note: '', hist: [{at: Date.now(), st: 'inceleme', by: 'Sen', note: 'Başvuru gönderildi'}]});
    s.subs.filter(y => y.game === gid && y.st === 'duzeltme').forEach(y => { y.st = 'geri'; y.hist.push({at: Date.now(), st: 'geri', by: 'Sen', note: `Düzeltme ${v} sürümüyle gönderildi`}); });
  }, '📤 Yayın başvurusu gönderildi. İnceleme sonucu burada görünecek');
}
function dvReply(sid, txt) {
  return dvTx(s => {
    const x = s.subs.find(y => y.id === sid); if (!x) throw new Error('Başvuru bulunamadı');
    if (x.st !== 'duzeltme' && x.st !== 'red') throw new Error('Bu başvuruya yanıt gerekmiyor');
    const t = String(txt || '').trim(); if (t.length < 10) throw new Error('Açıklama en az 10 karakter olmalı');
    const bad = dvOk(t); if (bad) throw new Error(bad);
    if (x.kind === 'yeni' || x.kind === 'surum') throw new Error('Paket düzeltmesi için yeni bir sürüm yükleyip test etmelisin');
    x.hist.push({at: Date.now(), st: 'inceleme', by: 'Sen', note: t}); x.st = 'inceleme'; x.at = Date.now();
  }, '📤 Düzeltme gönderildi');
}
function dvSettle(s) {
  let ch = false;
  if (s.app && s.app.st === 'inceleme' && Date.now() - s.app.at >= DV_REVIEW_MS) { ch = true; s.app.st = 'onayli'; s.app.hist.push({at: Date.now(), st: 'onayli', note: 'Kimlik ve hak sahipliği doğrulandı'}); }
  s.subs.forEach(x => {
    if (x.st !== 'inceleme' || Date.now() - x.at < DV_REVIEW_MS) return;
    const g = s.games.find(y => y.id === x.game); if (!g) return; ch = true;
    const done = (st, note) => { x.st = st; x.note = note; x.hist.push({at: Date.now(), st, by: 'İnceleme ekibi', note}); };
    if (x.kind === 'meta') {
      const bad = g.pend ? (dvOk(g.pend.name) || '') : '';
      if (bad || !g.pend) { done('red', bad ? 'İçerik denetimi: ' + bad : 'Değişiklik bulunamadı'); g.pend = null; return; }
      Object.assign(g, g.pend); g.pend = null; done('onay', 'Bilgi değişikliği onaylandı');
    } else if (x.kind === 'geri') {
      const t = g.vers.find(y => y.v === x.v); if (!t) return done('red', 'Sürüm bulunamadı');
      g.vers.forEach(y => { if (y.st === 'aktif') y.st = 'yayinlandi'; }); t.st = 'aktif'; g.active = t.v; done('onay', `Aktif sürüm ${t.v} olarak değiştirildi`);
    } else {
      const t = g.vers.find(y => y.v === x.v); if (!t) return done('red', 'Sürüm bulunamadı');
      const bad = dvOk(g.name) || dvOk(g.desc);
      if (bad) { t.st = 'reddedildi'; return done('red', 'İçerik denetimi: ' + bad); }
      g.vers.forEach(y => { if (y.st === 'aktif') y.st = 'yayinlandi'; }); t.st = 'aktif'; g.active = t.v; if (!g.pub) g.pub = Date.now();
      done('onay', x.kind === 'yeni' ? 'Onaylandı. Oyun katalogda yayında' : `Onaylandı. ${t.v} artık aktif sürüm`);
    }
  });
  (s.tickets || []).forEach(t => { if (t.st === 'acik' && Date.now() - t.at >= DV_REVIEW_MS && !t.msgs.some(m => m.by === 'destek')) { ch = true; t.st = 'yanit'; t.msgs.push({by: 'destek', at: Date.now(), txt: DV_TOPICS[t.topic] ? DV_TOPICS[t.topic][2] : 'Talebini aldık, inceliyoruz.'}); } });
  return ch;
}

/* ---- Oyun düzenleme (189) ---- */
const DV_CRIT = ['name', 'cat', 'age', 'ic'];
function dvEdit(gid, f) {
  return dvTx(s => {
    const g = dvMine(s, gid);
    const name = String(f.name || '').trim(), desc = String(f.desc || '').trim();
    if (name.length < 3 || name.length > 40) throw new Error('Oyun adı 3–40 karakter olmalı');
    if (desc.length < 20) throw new Error('Açıklama en az 20 karakter olmalı');
    if (desc.length > 500) throw new Error('Açıklama en fazla 500 karakter');
    if (s.games.some(y => y.id !== gid && y.name.toLowerCase() === name.toLowerCase())) throw new Error('Bu adda bir oyunun zaten var');
    if (!DV_CATS.includes(f.cat) || !DV_AGES[f.age]) throw new Error('Kategori ve yaş etiketi seç');
    const ctrl = (f.ctrl || []).filter(c => DV_CTRL[c]); if (!ctrl.length) throw new Error('En az bir kontrol yöntemi seç');
    const tags = String(f.tags || '').split(',').map(t => t.trim().toLowerCase()).filter(Boolean);
    if (tags.length > 6) throw new Error('En fazla 6 etiket');
    const bad = dvOk(name) || dvOk(desc) || dvOk(tags.join(' ')); if (bad) throw new Error(bad);
    g.desc = desc; g.ctrl = ctrl; g.tags = [...new Set(tags)];
    if (Array.isArray(f.shots)) { if (f.shots.length > 5) throw new Error('En fazla 5 ekran görüntüsü'); g.shots = f.shots.map(x => String(x).slice(0, 60)); }
    const crit = {name, cat: f.cat, age: f.age, ic: DV_COVERS.includes(f.ic) ? f.ic : g.ic}, ch = DV_CRIT.filter(k => crit[k] !== g[k]);
    if (!ch.length) return 'ok';
    if (!g.active) { DV_CRIT.forEach(k => { g[k] = crit[k]; }); return 'ok'; }   // yayında değilse doğrudan güncellenir
    if (s.subs.some(x => x.game === gid && x.kind === 'meta' && x.st === 'inceleme')) throw new Error('Bekleyen bir bilgi değişikliği var; sonucu bekle');
    g.pend = crit;
    s.subs.unshift({id: dvId('YB'), game: gid, v: g.active, kind: 'meta', at: Date.now(), st: 'inceleme', note: '', ch, hist: [{at: Date.now(), st: 'inceleme', by: 'Sen', note: 'Kritik alan değişikliği: ' + ch.map(k => DV_CRIT_N[k]).join(', ')}]});
    return 'meta';
  }, '');
}
const DV_CRIT_N = {name: 'ad', cat: 'kategori', age: 'yaş etiketi', ic: 'kapak'};
function dvRollback(gid, v) {
  return dvTx(s => {
    const g = dvMine(s, gid), x = g.vers.find(y => y.v === v);
    if (!x || x.st !== 'yayinlandi') throw new Error('Yalnız daha önce yayınlanmış bir sürüme dönülebilir');
    if (s.subs.some(y => y.game === gid && y.st === 'inceleme')) throw new Error('Bu oyunun bekleyen bir başvurusu var');
    s.subs.unshift({id: dvId('YB'), game: gid, v, kind: 'geri', at: Date.now(), st: 'inceleme', note: '', hist: [{at: Date.now(), st: 'inceleme', by: 'Sen', note: `${g.active} → ${v} geri dönüş talebi`}]});
  }, '↩️ Geri dönüş talebi incelemeye gönderildi');
}

/* ---- API anahtarları (195) ---- */
const dvRand = n => { const a = new Uint8Array(n), c = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789'; crypto.getRandomValues(a); return [...a].map(x => c[x % c.length]).join(''); };
const dvKeyPre = k => `od_${k.kind}_${k.env === 'canli' ? 'live' : 'test'}_`;
const dvKeyLive = k => k.st === 'aktif' || (k.st === 'eski' && k.exp > Date.now());
function dvNewKey(f) {
  let secret = '';
  const ok = dvTx(s => {
    if (!s.app || s.app.st !== 'onayli') throw new Error(dvWhy() || 'Yetki yok');
    const name = String(f.name || '').trim(); if (name.length < 3 || name.length > 40) throw new Error('Anahtar adı 3–40 karakter olmalı');
    if (s.keys.filter(dvKeyLive).length >= DV_KEY_MAX) throw new Error(`En fazla ${DV_KEY_MAX} etkin anahtarın olabilir`);
    const kind = f.kind === 'sk' ? 'sk' : 'pk', env = f.env === 'canli' ? 'canli' : 'test', scopes = (f.scopes || []).filter(x => DV_SCOPES[x]);
    if (!scopes.length) throw new Error('En az bir kapsam seç');
    if (kind === 'pk' && scopes.some(x => !DV_PK_SCOPES.includes(x))) throw new Error('İstemci anahtarı istatistik veya ödeme kapsamı alamaz; gizli (sunucu) anahtar kullan');
    secret = dvKeyPre({kind, env}) + dvRand(24);
    s.keys.unshift({id: dvId('AK'), name, kind, env, scopes, last4: secret.slice(-4), at: Date.now(), used: 0, st: 'aktif'});
  }, '🔑 Anahtar oluşturuldu. Gizli değeri şimdi kopyala; bir daha gösterilmez');
  return ok ? secret : '';
}
function dvRotate(id) {
  let secret = '';
  const ok = dvTx(s => {
    const k = s.keys.find(x => x.id === id); if (!k || k.st !== 'aktif') throw new Error('Yalnız etkin anahtar döndürülebilir');
    secret = dvKeyPre(k) + dvRand(24);
    s.keys.unshift(Object.assign({}, k, {id: dvId('AK'), last4: secret.slice(-4), at: Date.now(), used: 0, st: 'aktif', from: k.id}));
    k.st = 'eski'; k.exp = Date.now() + DAY;
  }, '🔄 Anahtar döndürüldü. Eski değer 24 saat daha geçerli');
  return ok ? secret : '';
}
function dvRevoke(id) { return dvTx(s => { const k = s.keys.find(x => x.id === id); if (!k || !dvKeyLive(k)) throw new Error('Anahtar zaten geçersiz'); k.st = 'iptal'; k.rev = Date.now(); }, '⛔ Anahtar iptal edildi'); }

/* ---- API işlem kayıtları (196) ---- */
const DV_PATHS = [['POST', '/v2/sessions'], ['POST', '/v2/events/xp'], ['POST', '/v2/scores'], ['PUT', '/v2/progress'], ['GET', '/v2/progress'], ['GET', '/v2/stats/daily'], ['GET', '/v2/payouts']];
function dvLogRow(m, path, status, key, game, code, sbx, extra) {
  return {id: 'req_' + dvRand(12), at: Date.now(), m, path, status, ms: 20 + Math.floor(Math.random() * 180), key, game, code: code || '', sbx: !!sbx, body: extra || null};
}
function dvSeedLogs() {
  if (FRESH || !DV.games.length) return [];
  const r = lRng('logs' + dKey(NOW)), out = [], keys = DV.keys.filter(k => k.at < NOW - 2 * DAY), live = DV.games.filter(g => g.active);
  if (!keys.length || !live.length) return [];
  for (let i = 0; i < 140; i++) {
    const [m, path] = DV_PATHS[Math.floor(r() * (i % 9 === 0 ? 7 : 5))], k = path.includes('stats') || path.includes('payouts') ? keys.find(x => x.kind === 'sk') || keys[0] : keys[Math.floor(r() * keys.length)], g = live[Math.floor(r() * live.length)];
    const x = r(), e = x < 0.86 ? null : x < 0.9 ? DV_ERRS[4] : x < 0.93 ? DV_ERRS[9] : x < 0.95 ? DV_ERRS[8] : x < 0.97 ? DV_ERRS[6] : x < 0.985 ? DV_ERRS[1] : DV_ERRS[10];
    out.push({id: 'req_' + dvHex('r' + i, 12), at: NOW - Math.floor(r() * 7 * DAY), m, path, status: e ? e[0] : m === 'POST' ? 201 : 200, ms: Math.floor(18 + r() * (e && e[0] === 500 ? 900 : 160)), key: k.id, game: g.id, code: e ? e[1] : '', sbx: k.env === 'test',
      body: path.includes('xp') ? {session_id: 'ses_' + dvHex('s' + i, 8), event_id: dvHex('e' + i, 8), amount: 10 + Math.floor(r() * 90), player_email: 'oyuncu' + i + '@ornek.com', token: 'tok_' + dvHex('t' + i, 16)} : null});
  }
  return out.sort((a, b) => b.at - a.at);
}
const dvMask = s => String(s).replace(/([A-Za-z0-9._%+-])[A-Za-z0-9._%+-]*@([A-Za-z0-9.-]+)/g, '$1***@***').replace(/\b(tok|ses)_[a-f0-9]{8,}/g, m => m.slice(0, 6) + '••••').replace(/od_(sk|pk)_(live|test)_[A-Za-z0-9]+/g, m => m.slice(0, 13) + '••••' + m.slice(-4)).replace(/Bearer\s+\S+/g, 'Bearer ••••');
const dvMaskBody = b => b ? JSON.parse(JSON.stringify(b, (k, v) => k === 'token' || k === 'signature' ? '••••' : k === 'player_email' ? dvMask(v) : v)) : null;
const dvLogs = () => DV.logs.concat(dvSeedLogs()).filter(l => DV.games.some(g => g.id === l.game));

/* ---- Sandbox API (197–199) ---- */
function dvApi(s, m, path, body, keyId, game) {
  const k = s.keys.find(x => x.id === keyId), res = (status, code, data) => { s.logs.unshift(dvLogRow(m, path, status, keyId, game, code, true, body)); s.logs = s.logs.slice(0, 200); if (k) k.used = Date.now(); return {status, code, data}; };
  if (!k || !dvKeyLive(k)) return res(401, 'INVALID_KEY', {error: 'INVALID_KEY'});
  if (k.env !== 'test') return res(403, 'SCOPE_DENIED', {error: 'SCOPE_DENIED', hint: 'Test ortamında yalnız test anahtarları kullanılır'});
  const need = path.includes('xp') || path.includes('sessions') ? 'events:write' : path.includes('scores') ? 'scores:write' : 'progress:rw';
  if (!k.scopes.includes(need)) return res(403, 'SCOPE_DENIED', {error: 'SCOPE_DENIED', need});
  const S = s.sbx;
  if (path === '/v2/sessions') { const id = 'ses_' + dvRand(10); S.sess[id] = {game, at: Date.now(), exp: Date.now() + SESSION_MIN * 6e4, xp: 0, n: []}; return res(201, '', {session_id: id, expires_in: SESSION_MIN * 60}); }
  const ses = S.sess[body.session_id];
  if (!ses || ses.game !== game) return res(404, 'SESSION_NOT_FOUND', {error: 'SESSION_NOT_FOUND'});
  if (ses.exp < Date.now()) return res(410, 'SESSION_EXPIRED', {error: 'SESSION_EXPIRED'});
  if (m !== 'GET') { if (!body.event_id || !/^[a-z0-9-]{6,40}$/i.test(body.event_id)) return res(400, 'INVALID_SCHEMA', {error: 'INVALID_SCHEMA', field: 'event_id'});
    if (S.ev.includes(body.event_id)) return res(409, 'DUPLICATE_EVENT', {error: 'DUPLICATE_EVENT'}); }
  if (path === '/v2/events/xp') {
    const a = Number(body.amount);
    if (!Number.isInteger(a) || a < 1) return res(400, 'INVALID_SCHEMA', {error: 'INVALID_SCHEMA', field: 'amount'});
    if (a > XP_MAX_EVENT) return res(422, 'RULE_VIOLATION', {error: 'RULE_VIOLATION', rule: `amount <= ${XP_MAX_EVENT}`});
    if (ses.xp + a > XP_MAX_SESSION) return res(422, 'RULE_VIOLATION', {error: 'RULE_VIOLATION', rule: `session_total <= ${XP_MAX_SESSION}`});
    S.ev.push(body.event_id); ses.xp += a; return res(201, '', {accepted: true, session_xp: ses.xp, sandbox: true, reward: 'none'});
  }
  if (path === '/v2/scores') {
    const c = dvScoreCfg(s, game), v = Number(body.value), now = Date.now();
    if (!Number.isFinite(v)) return res(400, 'INVALID_SCHEMA', {error: 'INVALID_SCHEMA', field: 'value'});
    ses.n = (ses.n || []).filter(t => now - t < 10e3); if (ses.n.length >= 5) return res(429, 'RATE_LIMITED', {error: 'RATE_LIMITED', retry_after: 10});
    if (v < c.min || v > c.max) return res(422, 'RULE_VIOLATION', {error: 'RULE_VIOLATION', rule: `${c.min} <= value <= ${c.max}`});
    ses.n.push(now); S.ev.push(body.event_id);
    const flag = c.order === 'desc' ? v > c.p99 * 2 : v < c.p99 / 2;
    (S.scores[game] = S.scores[game] || []).push({v, at: now, flag, ses: body.session_id});
    return flag ? res(202, '', {accepted: true, status: 'review', reason: 'anomaly'}) : res(201, '', {accepted: true, status: 'ranked'});
  }
  if (path === '/v2/progress') {
    const c = dvLevelCfg(s, game), key = game;
    if (m === 'GET') { const sv = S.saves[key]; if (!sv) return res(404, 'SESSION_NOT_FOUND', {error: 'NO_SAVE'}); if (sv.schema > (body.client_schema || c.schema)) return res(409, 'SCHEMA_MISMATCH', {error: 'SCHEMA_MISMATCH', save: sv.schema, client: body.client_schema}); return res(200, '', sv); }
    let d; try { d = typeof body.data === 'string' ? JSON.parse(body.data) : body.data; } catch (e) { return res(400, 'INVALID_SCHEMA', {error: 'INVALID_SCHEMA', field: 'data'}); }
    const size = new Blob([JSON.stringify(d)]).size; if (size > SAVE_MAX) return res(413, 'PAYLOAD_TOO_LARGE', {error: 'PAYLOAD_TOO_LARGE', size});
    if (!d || typeof d !== 'object' || !Array.isArray(d.done)) return res(400, 'INVALID_SCHEMA', {error: 'INVALID_SCHEMA', field: 'done'});
    if (d.schema !== c.schema) return res(409, 'SCHEMA_MISMATCH', {error: 'SCHEMA_MISMATCH', expected: c.schema});
    const ids = c.levels.map(l => l.id), bad = d.done.find(id => !ids.includes(id)); if (bad) return res(422, 'RULE_VIOLATION', {error: 'RULE_VIOLATION', rule: 'unknown level ' + bad});
    const miss = d.done.find(id => { const l = c.levels.find(x => x.id === id); return l.req && !d.done.includes(l.req); });
    if (miss) return res(422, 'RULE_VIOLATION', {error: 'RULE_VIOLATION', rule: `prerequisite: ${c.levels.find(x => x.id === miss).req} before ${miss}`});
    S.ev.push(body.event_id); S.saves[key] = {schema: d.schema, done: d.done, at: Date.now(), size}; return res(200, '', {saved: true, size});
  }
  return res(404, 'SESSION_NOT_FOUND', {error: 'NOT_FOUND'});
}
const dvScoreCfg = (s, g) => Object.assign({type: 'puan', min: 0, max: 100000, order: 'desc', p99: 25000}, (s.cfg[g] || {}).score);
const dvLevelCfg = (s, g) => Object.assign({schema: 2, levels: [1, 2, 3, 4, 5, 6].map(i => ({id: 'lv-' + i, n: 'Bölüm ' + i, req: i > 1 ? 'lv-' + (i - 1) : ''}))}, (s.cfg[g] || {}).level);
function dvCall(m, path, body, keyId, game) { let r = null; dvTx(s => { r = dvApi(s, m, path, body, keyId, game); }, ''); return r; }

/* ---- Raporlar (200–204) ---- */
const dvLive = () => DV.games.filter(g => g.active);
const dvBase = g => ({'DG-101': 620, 'DG-102': 410}[g.id] || 40 + lHash(g.id) % 120);
function dvDaily(g, days) {
  const out = [];
  for (let i = days - 1; i >= 0; i--) {
    const t = D0(NOW) - i * DAY; if (g.pub && t < D0(g.pub)) { out.push(null); continue; }
    const r = lRng(g.id + dKey(t)), wk = [1.25, 0.9, 0.85, 0.9, 1, 1.2, 1.35][new Date(t).getDay()], ses = Math.round(dvBase(g) * wk * (0.8 + r() * 0.4));
    out.push({t, ses, uniq: Math.round(ses * (0.55 + r() * 0.1)), fin: 0.38 + r() * 0.2, d1: 0.28 + r() * 0.1, d7: 0.11 + r() * 0.06, len: 4 + r() * 5, bot: Math.round(ses * 0.03 * r()), imp: Math.round(ses * (1.6 + r() * 0.4)), bad: Math.round(ses * 0.05 * r()), sales: Math.round(r() * dvBase(g) / 25)});
  }
  return out;
}
const dvSum = (a, k) => a.filter(Boolean).reduce((s, x) => s + x[k], 0);
const dvAvg = (a, k) => { const b = a.filter(Boolean); return b.length ? b.reduce((s, x) => s + x[k], 0) / b.length : 0; };
function dvPerf(g, v, dev) {
  const r = lRng(g.id + v + dev), base = {masaustu: 1.4, tablet: 2.1, telefon: 2.7}[dev], bug = (DV.bugs || []).some(b => b.game === g.id && b.v === v && b.dev === dev);
  return {p50: base * (0.8 + r() * 0.4), p95: base * (2 + r()), err: (bug ? 2.5 : 0.2) + r() * 0.8, crash: r() * 0.3, fps: {masaustu: 58, tablet: 52, telefon: 44}[dev] + r() * 4, n: Math.round(dvBase(g) * 3 * (dev === 'masaustu' ? 0.45 : dev === 'telefon' ? 0.4 : 0.15))};
}
// Gelir: sözleşme payları (Geliştirici Sözleşmesi 2.1): reklam %70, oyun içi satış %70
const RATE_AD = 0.7, RATE_SALE = 0.7, ECPM = 42, SALE_AVG = 18, PAYOUT_MIN = 500;
function dvMonth(ym) {
  const [y, m] = ym.split('-').map(Number), s = +new Date(y, m - 1, 1), e = Math.min(+new Date(y, m, 1), D0(NOW) + DAY), days = Math.max(0, Math.round((e - s) / DAY));
  const rows = dvLive().map(g => {
    const D = dvDaily(g, Math.round((D0(NOW) - s) / DAY) + 1).filter(x => x && x.t >= s && x.t < e);
    const imp = dvSum(D, 'imp'), bad = dvSum(D, 'bad'), sales = dvSum(D, 'sales');
    const ad = (imp - bad) / 1000 * ECPM, adBad = bad / 1000 * ECPM, sale = sales * SALE_AVG;
    return {g, imp, bad, sales, ad, adBad, sale, gross: ad + sale, net: ad * RATE_AD + sale * RATE_SALE};
  });
  return {ym, days, rows, gross: rows.reduce((a, x) => a + x.gross, 0), net: rows.reduce((a, x) => a + x.net, 0), bad: rows.reduce((a, x) => a + x.adBad, 0)};
}
const dvMonths = n => { const d = new Date(NOW), o = []; for (let i = 0; i < n; i++) { const x = new Date(d.getFullYear(), d.getMonth() - i, 1); o.push(`${x.getFullYear()}-${pad2(x.getMonth() + 1)}`); } return o; };
const MONTHS_TR = ['Ocak', 'Şubat', 'Mart', 'Nisan', 'Mayıs', 'Haziran', 'Temmuz', 'Ağustos', 'Eylül', 'Ekim', 'Kasım', 'Aralık'];
const dvYm = ym => { const [y, m] = ym.split('-').map(Number); return MONTHS_TR[m - 1] + ' ' + y; };
function dvPayouts() {
  let carry = 0;
  return dvMonths(6).reverse().map((ym, i, A) => {
    const M = dvMonth(ym), amt = M.net + carry, cur = i === A.length - 1, prev = i === A.length - 2;
    let st = cur ? 'birikiyor' : !DV.payee || !DV.payee.ok ? 'bekletiliyor' : amt < PAYOUT_MIN ? 'devredildi' : prev ? 'islemde' : 'odendi';
    carry = st === 'devredildi' || st === 'bekletiliyor' ? amt : 0;
    const [y, m] = ym.split('-').map(Number);
    return {id: 'PAY-' + ym.replace('-', ''), ym, amt, st, net: M.net, at: +new Date(y, m, 15)};
  }).reverse();
}
const DV_PST = {odendi: ['✅ Ödendi', 'done'], islemde: ['⏳ İşlemde', 'wait'], birikiyor: ['📈 Dönem sürüyor', 'open'], devredildi: ['↪️ Eşik altı, devredildi', 'closed'], bekletiliyor: ['⛔ Alıcı doğrulanmadı', 'down']};
function ibanOk(s) {
  const x = s.replace(/\s/g, '').toUpperCase(); if (!/^TR\d{24}$/.test(x)) return false;
  const r = (x.slice(4) + x.slice(0, 4)).replace(/[A-Z]/g, c => c.charCodeAt(0) - 55);
  let m = 0; for (const c of r) m = (m * 10 + +c) % 97; return m === 1;
}
function dvSetPayee(f) {
  return dvTx(s => {
    if (!s.app || s.app.st !== 'onayli') throw new Error(dvWhy() || 'Yetki yok');
    if (!ibanOk(f.iban || '')) throw new Error('IBAN geçersiz (TR ile başlayan 26 karakter)');
    const n = String(f.name || '').trim().toLocaleLowerCase('tr'); if (n !== s.app.legal.toLocaleLowerCase('tr')) throw new Error('Alıcı adı geliştirici başvurusundaki ad/unvan ile aynı olmalı');
    s.payee = {name: s.app.legal, iban: f.iban.replace(/\s/g, '').toUpperCase().replace(/(.{4})/g, '$1 ').trim(), ok: true, at: Date.now()};
  }, '✅ Alıcı hesabı doğrulandı');
}
const dvIbanMask = i => i ? i.slice(0, 4) + ' •••• •••• •••• •••• ' + i.replace(/\s/g, '').slice(-6, -2) + ' ' + i.replace(/\s/g, '').slice(-2) : '—';

/* ---- Hata raporları (202) ---- */
const DV_BST = {yeni: ['🆕 Yeni', 'open'], inceleniyor: ['🔍 İnceleniyor', 'wait'], cozuldu: ['✅ Çözüldü', 'done'], yoksay: ['🙈 Yok sayıldı', 'closed']};
function dvBugs() {
  const seed = FRESH ? [] : [
    {id: 'HR-501', game: 'DG-101', v: '1.4.0', dev: 'telefon', msg: 'RangeError: Maximum call stack size exceeded (boss.js:88) · oyuncu: deniz.k@ornek.com', where: 'boss.js:88', n: 37, at: NOW - 2 * DAY, first: NOW - 5 * DAY, steps: '1. 10. dalgaya ulaş 2. Boss ortaya çıkınca duraklat 3. Devam et'},
    {id: 'HR-502', game: 'DG-101', v: '1.3.1', dev: 'tablet', msg: 'Ses dosyası yüklenemedi: assets/sfx/boom.ogg (404)', where: 'audio.js:31', n: 12, at: NOW - 9 * DAY, first: NOW - 17 * DAY, steps: 'Safari tablette oyunu aç, ilk kuleyi yerleştir'},
    {id: 'HR-503', game: 'DG-102', v: '2.1.0', dev: 'masaustu', msg: 'TypeError: combo is undefined token=tok_8f3a91bc22de7710', where: 'combo.js:5', n: 6, at: NOW - DAY, first: NOW - 3 * DAY, steps: 'Aynı anda iki balonu patlat'}
  ];
  return (DV.bugs || []).map(b => Object.assign({first: b.at, steps: 'Test ortamında otomatik yakalandı (' + DV_DEV[b.dev][1] + ')'}, b)).concat(seed)
    .filter(b => DV.games.some(g => g.id === b.game)).map(b => Object.assign({}, b, {msg: dvMask(b.msg), st: DV.bugSt[b.id] || (b.src === 'test' ? 'yeni' : b.id === 'HR-502' ? 'cozuldu' : b.id === 'HR-503' ? 'inceleniyor' : 'yeni')}));
}
function dvBugSet(id, st) { return dvTx(s => { if (!DV_BST[st]) throw new Error('Geçersiz durum'); if (!dvBugs().some(b => b.id === id)) throw new Error('Rapor bulunamadı'); s.bugSt[id] = st; }, '🐞 Hata durumu güncellendi'); }

/* ---- Destek (205) ---- */
const DV_TOPICS = {
  yukleme: ['📦', 'Yükleme ve paket', 'Paket denetim raporunu inceledik. Giriş dosyasının kök dizinde olduğundan ve yasaklı dosya türü bulunmadığından emin olup yeni sürüm olarak yükleyebilirsin.'],
  api: ['🔌', 'SDK ve API', 'İstek kimliği (req_...) ile kayıtlarını inceledik. Test anahtarlarının yalnız sandbox’ta çalıştığını ve kapsamların doğru seçildiğini kontrol et.'],
  entegrasyon: ['🧩', 'XP / skor / bölüm entegrasyonu', 'Olay şemasını kontrol ettik. Her olayda benzersiz event_id gönderdiğinden ve oturumun süresinin dolmadığından emin ol.'],
  odeme: ['💳', 'Gelir ve ödeme', 'Ödeme kaydını inceledik. Mutabakat her ayın 10’unda tamamlanır; ödemeler 15’inde doğrulanmış alıcı hesabına gönderilir.'],
  hesap: ['👤', 'Geliştirici hesabı', 'Hesap talebini aldık. Kimlik ve sözleşme bilgilerini doğrulayıp sana döneceğiz.'],
  diger: ['💬', 'Diğer', 'Talebini aldık, ilgili ekibe ilettik.']
};
const DV_TST = {acik: ['🟢 Açık', 'open'], yanit: ['💬 Yanıtlandı', 'wait'], kapali: ['✔ Kapatıldı', 'closed']};
const DV_ATT_OK = ['png', 'jpg', 'jpeg', 'txt', 'log', 'json', 'zip'], DV_ATT_MAX = 5 * 1024 * 1024;
function dvAttCheck(files) {
  if (files.length > 3) throw new Error('En fazla 3 dosya eklenebilir');
  return files.map(f => { const ext = (f.name.split('.').pop() || '').toLowerCase();
    if (!DV_ATT_OK.includes(ext)) throw new Error(`“${f.name}” dosya türüne izin verilmiyor`);
    if (f.size > DV_ATT_MAX) throw new Error(`“${f.name}” 5 MB sınırını aşıyor`);
    return {n: f.name.slice(0, 60), size: f.size, scan: ext === 'zip' ? 'taranacak' : 'temiz'}; });
}
function dvTicket(f, files) {
  return dvTx(s => {
    if (!s.app) throw new Error('Geliştirici desteği için önce geliştirici başvurusu yap');
    if (!DV_TOPICS[f.topic]) throw new Error('Bir konu seç');
    if (f.game && !s.games.some(g => g.id === f.game)) throw new Error('Yalnız kendi projelerin için talep açabilirsin');
    const subj = String(f.subj || '').trim(), msg = String(f.msg || '').trim();
    if (subj.length < 5 || subj.length > 80) throw new Error('Konu başlığı 5–80 karakter olmalı');
    if (msg.length < 20) throw new Error('Mesaj en az 20 karakter olmalı');
    const bad = dvOk(subj) || dvOk(msg); if (bad) throw new Error(bad);
    const att = dvAttCheck(files || []);
    if ((s.tickets || []).filter(t => t.st !== 'kapali').length >= 5) throw new Error('En fazla 5 açık talebin olabilir');
    const id = 'GD-' + (4100 + (s.tickets || []).length + 1);
    s.tickets = [{id, topic: f.topic, game: f.game || '', ref: (f.ref || '').slice(0, 30), subj, at: Date.now(), st: 'acik', msgs: [{by: 'sen', at: Date.now(), txt: msg, att}]}].concat(s.tickets || []);
    return id;
  }, '📨 Destek talebin oluşturuldu');
}
function dvTicketMsg(id, txt, close) {
  return dvTx(s => {
    const t = (s.tickets || []).find(x => x.id === id); if (!t) throw new Error('Talep bulunamadı');
    if (t.st === 'kapali') throw new Error('Kapalı talebe yazılamaz');
    if (close) { t.st = 'kapali'; return; }
    const m = String(txt || '').trim(); if (m.length < 2) throw new Error('Mesaj yaz');
    const bad = dvOk(m); if (bad) throw new Error(bad);
    t.msgs.push({by: 'sen', at: Date.now(), txt: m, att: []}); t.st = 'acik'; t.at = Date.now();
  }, close ? '✔ Talep kapatıldı' : '💬 Mesajın eklendi');
}

/* ---- Sayfa yardımcıları ---- */
const dvQ = k => new URLSearchParams(location.search).get(k);
// İki tıklamalı onay (tarayıcı onay penceresi yerine)
function dvArm(b) {
  if (b.dataset.arm) return true;
  b.dataset.arm = '1'; b.dataset.t = b.textContent; b.textContent = '⚠️ Emin misin? Tekrar tıkla';
  setTimeout(() => { if (b.isConnected && b.dataset.arm) { delete b.dataset.arm; b.textContent = b.dataset.t; } }, 3500);
  return false;
}
const dvGameOpts = (list, cur) => list.map(g => `<option value="${g.id}"${g.id === cur ? ' selected' : ''}>${g.ic} ${esc(g.name)}</option>`).join('');
const dvMB = b => b < 1048576 ? (b / 1024).toFixed(1) + ' KB' : (b / 1048576).toFixed(1) + ' MB';
const dvJSON = o => `<pre class="code notranslate">${esc(JSON.stringify(o, null, 2))}</pre>`;

/* ---- Alt menü ---- */
const DNAV = [
  ['Panel', '🧭', [['gelistirici-paneli.html', 'Ana Sayfa', 'ana'], ['gelistirici-profili.html', 'Profil', 'profil'], ['gelistirici-basvurusu.html', 'Başvuru', 'basvuru']]],
  ['Oyunlar', '🎮', [['gelistirici-oyunlarim.html', 'Oyunlarım', 'oyunlar'], ['oyun-yukle.html', 'Oyun Yükle', 'yukle'], ['oyun-duzenle.html', 'Düzenle', 'duzenle', 1], ['oyun-surumleri.html', 'Sürümler', 'surum', 1], ['oyun-test-ortami.html', 'Test Ortamı', 'test', 1], ['yayin-basvurulari.html', 'Yayın Başvuruları', 'yayin']]],
  ['Entegrasyon', '🔌', [['api-dokumantasyonu.html', 'API', 'api'], ['sdk-indir.html', 'SDK', 'sdk'], ['api-anahtarlari.html', 'Anahtarlar', 'anahtar'], ['api-kayitlari.html', 'İşlem Kayıtları', 'log'], ['xp-entegrasyonu.html', 'XP', 'xp'], ['skor-entegrasyonu.html', 'Skor', 'skor'], ['bolum-entegrasyonu.html', 'Bölüm', 'bolum']]],
  ['Raporlar', '📊', [['oyun-istatistikleri.html', 'İstatistik', 'ist'], ['performans-raporlari.html', 'Performans', 'perf'], ['hata-raporlari.html', 'Hatalar', 'hata'], ['gelir-raporlari.html', 'Gelir', 'gelir'], ['gelistirici-odemeleri.html', 'Ödemeler', 'odeme']]],
  ['Destek', '🛟', [['gelistirici-destek.html', 'Destek Merkezi', 'destek'], ['gelistirici-sozlesmesi.html', 'Sözleşme', 'sozlesme']]]
];
function dvRefresh() {
  const el = document.getElementById('dNav');
  if (el) {
    const cur = document.body.dataset.dv, grp = DNAV.find(g => g[2].some(x => x[2] === cur)) || DNAV[0], gid = new URLSearchParams(location.search).get('id');
    const st = DV.app ? ({onayli: '✅ Onaylı geliştirici', inceleme: '⏳ Başvuru incelemede', red: '✖ Başvuru reddedildi', geri: '↩️ Başvuru geri çekildi'}[DV.app.st]) : '📝 Başvuru yapılmadı';
    el.innerHTML = `<div class="acct-top">${DNAV.map(g => `<a href="${g[2][0][0]}" class="${g === grp ? 'on' : ''}">${g[1]} ${g[0]}</a>`).join('')}</div>`
      + `<div class="acct-sub">${grp[2].map(x => `<a href="${x[0]}${x[3] && gid ? '?id=' + encodeURIComponent(gid) : ''}" class="${x[2] === cur ? 'on' : ''}">${x[1]}</a>`).join('')}</div>`
      + `<div class="wres"><span>${st}</span><span>🎮 <b>${DV.games.length}</b> oyun</span><span>✅ <b>${dvLive().length}</b> yayında</span><span>⏳ <b>${DV.subs.filter(x => x.st === 'inceleme').length}</b> incelemede</span></div>`;
    if (!SESSION && !document.querySelector('.guest-note')) el.insertAdjacentHTML('afterend', `<div class="note guest-note">👋 Giriş yapmadın, <b>örnek bir stüdyonun geliştirici paneli</b> gösteriliyor. Veriler yalnız bu tarayıcıda saklanır. <a href="giris.html?next=${location.pathname.split('/').pop()}" style="color:var(--cyan);font-weight:800">Giriş yap</a> · <a href="uye-ol.html" style="color:var(--cyan);font-weight:800">Ücretsiz üye ol</a></div>`);
  }
  if (typeof draw === 'function') draw();
}
if (typeof qRefresh !== 'undefined') qRefresh = dvRefresh;
if (dvSettle(DV)) { DV.rev++; store.set(DV_KEY, DV); }
addEventListener('storage', e => { if (e.key === DV_KEY) { DV = dvLoad(); dvRefresh(); } });
setInterval(() => { const s = store.get(DV_KEY, null); if ((!s || s.rev === DV.rev) && dvSettle(DV)) { DV.rev++; store.set(DV_KEY, DV); toast('📬 İnceleme sonucu geldi'); dvRefresh(); } }, 5000);
