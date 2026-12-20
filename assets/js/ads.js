/* =========================================================
   Oyun Dünyası – Reklamveren paneli (ekran 206–217)
   Reklamveren başvurusu, kampanya oluşturma ve onay akışı, reklam
   alanları ve envanter, hedef kitle (çocuklara davranışsal hedefleme
   yok), performans (geçersiz trafik ayıklanır), bütçe ve harcama
   kontrolü, fatura/ödeme/iade, sponsorlu turnuva, sponsorlu ve
   kurumsal oyun talepleri.
   NOT: Statik önyüz. Gerçek sistemde reklam sunucusu, inceleme ve
   faturalama sunucuda çalışır; burada aynı kurallar tarayıcıda
   (localStorage 'ads') taklit edilir.
   Bağımlılık: app.js, account.js, world.js, quests.js, leaders.js, social.js
   ========================================================= */
const AD_KEY = 'ads';
const adId = p => p + '-' + Date.now().toString(36).slice(-5).toUpperCase() + Math.floor(Math.random() * 1296).toString(36).toUpperCase().padStart(2, '0');
const adOk = t => { if (!String(t || '').trim()) return ''; try { modCheck(t); return ''; } catch (e) { return e.message; } };
const adTL = n => (Math.round(n * 100) / 100).toLocaleString('tr-TR', {minimumFractionDigits: 2, maximumFractionDigits: 2}) + ' ₺';
const adQ = k => new URLSearchParams(location.search).get(k);
const AD_REVIEW_MS = 60e3;
const AD_CONTRACT = '1.4';
const AD_KDV = 0.2;

/* ---- Sabitler ---- */
const AD_SECTORS = ['Gıda ve içecek', 'Oyuncak ve hobi', 'Eğitim', 'Teknoloji', 'Giyim', 'Medya ve eğlence', 'Spor', 'Perakende', 'Diğer'];
const AD_BANNED = ['Kumar ve bahis', 'Alkol', 'Tütün ve elektronik sigara', 'Kripto yatırım', 'Siyasi reklam'];
const AD_SLOTS = {
  ust: ['🖼️', 'Ana sayfa üst banner', '970×250', ['masaustu', 'tablet'], 45, 3, 180000, 'Ana sayfanın en üstünde, oyun vitrininin üzerinde.'],
  yan: ['📐', 'Kenar banner', '300×600', ['masaustu'], 30, 4, 240000, 'Oyun listelerinin sağ sütununda.'],
  mobil: ['📱', 'Mobil alt banner', '320×50', ['telefon'], 20, 6, 420000, 'Telefonda sayfa altına sabit küçük banner.'],
  arasi: ['⏸️', 'Oyun arası geçiş', 'Tam ekran', ['masaustu', 'tablet', 'telefon'], 80, 1, 150000, 'Bölüm aralarında, en fazla 10 dakikada bir, 5 sn sonra geçilebilir.'],
  video: ['🎬', 'Ödüllü video', '16:9 · en fazla 30 sn', ['masaustu', 'tablet', 'telefon'], 120, 2, 90000, 'Oyuncu ödül için kendi isteğiyle izler; izleme tamamlanınca sayılır.'],
  sponsor: ['🏷️', 'Sponsor alanı', 'Logo + “sunar” rozeti', ['masaustu', 'tablet', 'telefon'], 25, 0, 300000, 'Kategori sayfası başlığında “… sunar” rozeti.']
};
const AD_KIDS_SLOTS = ['ust', 'yan', 'mobil', 'sponsor'];   // 13 yaş altına oyun arası ve ödüllü video gösterilmez
const AD_DEVICES = {masaustu: '🖥️ Masaüstü', tablet: '📱 Tablet', telefon: '📱 Telefon'};
const AD_REGIONS = ['Marmara', 'Ege', 'İç Anadolu', 'Akdeniz', 'Karadeniz', 'Doğu Anadolu', 'Güneydoğu Anadolu'];
const AD_AGES = {cocuk: ['🧒', '13 yaş altı', 0.22], genc: ['🧑', '13–17', 0.28], y18: ['🧑‍🎓', '18–24', 0.24], y25: ['🧑‍💼', '25–34', 0.16], y35: ['🧓', '35+', 0.10]};
const AD_INTERESTS = ['Yarış', 'Aksiyon', 'Bulmaca', 'Macera', 'Spor', 'Strateji', 'Eğitim', 'Kelime', 'Simülasyon'];
const AD_SENSITIVE = ['Sağlık durumu', 'Din ve inanç', 'Etnik köken', 'Siyasi görüş', 'Cinsel yönelim', 'Kesin konum'];
const AD_GOALS = {bilinirlik: ['📣', 'Bilinirlik', 'Gösterim'], trafik: ['🔗', 'Web sitesi trafiği', 'Tıklama'], etkilesim: ['🎮', 'Etkileşim', 'Tamamlanan izleme / etkileşim']};
const AD_MIN_DAILY = 100, AD_MIN_LOAD = 500;
const AD_CST = {taslak: ['📝 Taslak', 'closed'], inceleme: ['⏳ İncelemede', 'wait'], reddedildi: ['✖ Reddedildi', 'down'], planli: ['📅 Planlandı', 'open'], aktif: ['▶️ Yayında', 'done'], duraklatildi: ['⏸️ Duraklatıldı', 'wait'], bitti: ['🏁 Bitti', 'closed'], butce: ['💸 Bütçe doldu', 'closed'], durduruldu: ['⏹️ Durduruldu', 'closed']};
const AD_BAD_DOMAINS = ['bet', 'casino', 'bahis', 'iddaa'];

/* ---- Varsayılan veri ---- */
const adDate = t => dKey(t);
function adDefault() {
  const day = d => adDate(D0(NOW) + d * DAY);
  const C = (id, name, goal, slots, aud, start, end, total, daily, cr, st, extra) => Object.assign({id, name, goal, slots, aud, start: day(start), end: day(end), total, daily, cr, st, off: [], at: NOW + (start - 3) * DAY, rev: null, hist: [{at: NOW + (start - 3) * DAY, st: 'inceleme', note: 'Onaya gönderildi'}, {at: NOW + (start - 2) * DAY, st: 'onay', note: 'Onaylandı'}]}, extra || {});
  const aud = (ages, ints, dev, reg) => ({ages, ints, dev: dev || Object.keys(AD_DEVICES), reg: reg || AD_REGIONS.slice(), ctx: ages.includes('cocuk')});
  return {v: 1, rev: 1,
    app: FRESH ? null : {id: 'RB-2207', st: 'onayli', company: 'Kıtır Atıştırmalık A.Ş.', tax: '5820193746', sector: 'Gıda ve içecek', person: 'Selin Ak', title: 'Pazarlama Müdürü', email: 'reklam@kitir.example', phone: '+90 216 000 00 00', addr: 'Ataşehir, İstanbul', invMail: 'fatura@kitir.example', ver: AD_CONTRACT, at: NOW - 70 * DAY, hist: [{at: NOW - 70 * DAY, st: 'inceleme', note: 'Başvuru alındı'}, {at: NOW - 68 * DAY, st: 'onayli', note: 'Firma ve reklam uygunluğu onaylandı'}]},
    camps: FRESH ? [] : [
      C('KM-501', 'Kış Kampanyası – Kıtır Mısır', 'bilinirlik', ['ust', 'mobil'], aud(['genc', 'y18', 'y25'], ['Yarış', 'Aksiyon', 'Spor']), -12, 18, 24000, 900, {h: 'Kıtır Mısır kışa hazır!', t: 'Yeni acı soslu Kıtır Mısır marketlerde. Oyun arası en iyi atıştırmalık.', url: 'https://kitir.example/kis', ic: '🌽', color: '#ff8a1a'}, 'aktif'),
      C('KM-502', 'Ödüllü Video – Yeni Paket', 'etkilesim', ['video'], aud(['y18', 'y25', 'y35'], ['Bulmaca', 'Strateji']), -40, -10, 15000, 600, {h: 'Yeni aile boyu paket', t: 'Videoyu izle, oyunda 50 coin kazan.', url: 'https://kitir.example/paket', ic: '🍿', color: '#ffd84a'}, 'bitti'),
      C('KM-503', 'Okula Dönüş – Bulmaca Severler', 'trafik', ['yan', 'sponsor'], aud(['cocuk', 'genc'], ['Bulmaca', 'Eğitim', 'Kelime']), 6, 36, 8000, 300, {h: 'Beslenme çantasına Kıtır', t: 'Fırında pişmiş, kızartılmamış atıştırmalık.', url: 'https://kitir.example/okul', ic: '🎒', color: '#22e3ff'}, 'planli')
    ],
    pays: FRESH ? [] : [{id: 'OD-AD-7001', at: NOW - 66 * DAY, amt: 20000, kind: 'yukleme', method: 'Kredi kartı ••4417'}, {id: 'OD-AD-7002', at: NOW - 30 * DAY, amt: 30000, kind: 'yukleme', method: 'Havale/EFT'}],
    refunds: [], auds: FRESH ? [] : [{id: 'HK-1', name: 'Genç oyuncular – yarış/aksiyon', a: aud(['genc', 'y18'], ['Yarış', 'Aksiyon'])}],
    tours: FRESH ? [] : [{id: 'ST-301', name: 'Kıtır Kupası', game: 1, logo: '🌽', start: day(10), end: day(17), prize: 'urun', pval: 15000, winners: 10, cond: 'İlk 10 oyuncuya Kıtır kolisi ve 2.000 coin.', age: '13', st: 'onay', at: NOW - 3 * DAY, note: 'Onaylandı. Turnuva takvimine eklendi.'}],
    sreq: [], kreq: []};
}
function adLoad() { const s = store.get(AD_KEY, null); return (!s || s.v !== 1) ? adDefault() : Object.assign(adDefault(), s); }
let AD = adLoad();
function adTx(fn, okMsg) {
  const cur = store.get(AD_KEY, null);
  if (cur && cur.rev !== AD.rev) { AD = adLoad(); toast('⚠️ Reklamveren verilerin başka bir sekmede değişti. Güncel hali yüklendi, tekrar dene.'); adRefresh(); return false; }
  const s = JSON.parse(JSON.stringify(AD));
  let r;
  try { r = fn(s); } catch (e) { if (e.message) toast('✖ ' + e.message); adRefresh(); return false; }
  s.rev++; store.set(AD_KEY, s); AD = s; if (okMsg) toast(okMsg); adRefresh(); return r === undefined ? true : r;
}
const adApproved = () => !!(AD.app && AD.app.st === 'onayli');
const adWhy = () => !AD.app ? 'Reklam vermek için önce reklamveren başvurusu yapmalısın' : AD.app.st === 'inceleme' ? 'Reklamveren başvurun inceleniyor' : AD.app.st === 'red' ? 'Reklamveren başvurun reddedildi' : AD.app.st === 'geri' ? 'Başvurunu geri çektin; yeniden başvurabilirsin' : '';
const adLock = () => `<section class="panel" style="text-align:center"><div class="empty-state"><span class="e">🔒</span>${adWhy()}.</div><a class="btn btn-primary" href="reklamveren-basvurusu.html">📝 Reklamveren başvurusu</a></section>`;
const adNeed = s => { if (!s.app || s.app.st !== 'onayli') throw new Error(adWhy() || 'Yetki yok'); };

/* ---- Başvuru (207) ---- */
const adMail = s => /^[^\s@]+@[^\s@]+\.[a-z]{2,}$/i.test(String(s || '').trim());
function adApply(f) {
  return adTx(s => {
    if (s.app && ['onayli', 'inceleme'].includes(s.app.st)) throw new Error(s.app.st === 'onayli' ? 'Reklamveren hesabın zaten onaylı' : 'Başvurun zaten inceleniyor');
    const co = String(f.company || '').trim(), tax = String(f.tax || '').replace(/\s/g, '');
    if (co.length < 5) throw new Error('Firma unvanını tam yaz');
    if (!/^\d{10}$/.test(tax)) throw new Error('Vergi kimlik numarası 10 haneli olmalı');
    if (AD_BANNED.includes(f.sector)) throw new Error(`“${f.sector}” sektörü Oyun Dünyası’nda reklam veremez`);
    if (!AD_SECTORS.includes(f.sector)) throw new Error('Sektör seç');
    if (String(f.person || '').trim().length < 5) throw new Error('Yetkili kişinin adını ve soyadını yaz');
    if (!adMail(f.email)) throw new Error('Geçerli bir yetkili e-postası yaz');
    if (!/^\+?[\d\s()-]{10,18}$/.test(f.phone || '')) throw new Error('Telefon numarası geçersiz');
    if (String(f.addr || '').trim().length < 10) throw new Error('Fatura adresini tam yaz');
    if (!adMail(f.invMail)) throw new Error('Geçerli bir fatura e-postası yaz');
    if (!f.terms) throw new Error('Reklamveren sözleşmesini kabul etmelisin');
    if (!f.policy) throw new Error('Reklam içerik politikasını onaylamalısın');
    const bad = adOk(co); if (bad) throw new Error(bad);
    s.app = {id: adId('RB'), st: 'inceleme', company: co, tax, sector: f.sector, person: f.person.trim(), title: String(f.title || '').trim(), email: f.email.trim(), phone: f.phone.trim(), addr: f.addr.trim(), invMail: f.invMail.trim(), ver: AD_CONTRACT, at: Date.now(),
      hist: (s.app ? s.app.hist : []).concat({at: Date.now(), st: 'inceleme', note: 'Başvuru alındı'})};
  }, '📝 Başvurun alındı. Firma ve reklam uygunluğu incelendikten sonra sonuçlanır');
}
function adWithdraw() { return adTx(s => { if (!s.app || s.app.st !== 'inceleme') throw new Error('Geri çekilecek başvuru yok'); s.app.st = 'geri'; s.app.hist.push({at: Date.now(), st: 'geri', note: 'Başvuru geri çekildi'}); }, '↩️ Başvuru geri çekildi'); }

/* ---- Hedef kitle (213) ---- */
function adAudCheck(a, slots) {
  const ages = (a.ages || []).filter(k => AD_AGES[k]); if (!ages.length) throw new Error('En az bir yaş grubu seç');
  if (!(a.dev || []).length) throw new Error('En az bir cihaz seç');
  if (!(a.reg || []).length) throw new Error('En az bir bölge seç');
  if ((a.sens || []).length) throw new Error('Hassas veri kategorileriyle hedefleme yapılamaz');
  if (ages.includes('cocuk')) {
    if (a.ctx === false) throw new Error('13 yaş altını içeren kitlelerde yalnız bağlamsal (sayfa içeriğine göre) hedefleme kullanılır');
    const bad = (slots || []).filter(x => !AD_KIDS_SLOTS.includes(x)); if (bad.length) throw new Error(`13 yaş altına “${AD_SLOTS[bad[0]][1]}” alanında reklam gösterilmez`);
  }
  return {ages, ints: (a.ints || []).filter(x => AD_INTERESTS.includes(x)), dev: a.dev.filter(x => AD_DEVICES[x]), reg: a.reg.filter(x => AD_REGIONS.includes(x)), ctx: ages.includes('cocuk') ? true : !!a.ctx};
}
// Tahmini erişim: günlük tekil oyuncu × yaş payı × cihaz × bölge × ilgi alanı
function adReach(a) {
  if (!a || !a.ages || !a.ages.length) return 0;
  const age = a.ages.reduce((x, k) => x + (AD_AGES[k] ? AD_AGES[k][2] : 0), 0), dev = (a.dev || []).length / 3 * (a.dev && a.dev.includes('telefon') ? 1.1 : 0.9), reg = (a.reg || []).length / AD_REGIONS.length, ints = a.ints && a.ints.length ? Math.min(1, 0.18 * a.ints.length) : 1;
  return Math.round(420000 * age * Math.min(1, dev) * reg * ints);
}
function adSaveAud(name, a) {
  return adTx(s => { adNeed(s); const n = String(name || '').trim(); if (n.length < 3 || n.length > 40) throw new Error('Kitle adı 3–40 karakter olmalı');
    const A = adAudCheck(a, []); if (s.auds.length >= 10) throw new Error('En fazla 10 kayıtlı kitlen olabilir'); const bad = adOk(n); if (bad) throw new Error(bad);
    s.auds.unshift({id: adId('HK'), name: n, a: A}); }, '💾 Hedef kitle kaydedildi');
}
function adDelAud(id) { return adTx(s => { s.auds = s.auds.filter(x => x.id !== id); }, '🗑️ Hedef kitle silindi'); }

/* ---- Envanter (210) ---- */
function adAvail(slot, day) {
  const sl = AD_SLOTS[slot], r = lRng(slot + day)();
  const booked = 0.35 + r * 0.3 + AD.camps.filter(c => c.slots.includes(slot) && ['aktif', 'planli'].includes(c.st) && c.start <= day && c.end >= day).length * 0.04;
  return Math.max(0, Math.round(sl[6] * (1 - Math.min(0.95, booked))));
}

/* ---- Harcama simülasyonu ---- */
const adDays = (a, b) => Math.round((new Date(b) - new Date(a)) / DAY) + 1;
const adOff = (c, t) => (c.off || []).some(([f, to]) => t >= f && (to == null || t < to));
// Kampanyanın gün gün gösterim/tıklama/harcaması: günlük ve toplam bütçe asla aşılmaz
function adSim(c) {
  const out = []; if (!['aktif', 'duraklatildi', 'bitti', 'butce', 'durduruldu'].includes(c.st)) return out;
  let spent = 0; const s0 = +new Date(c.start + 'T00:00:00'), last = Math.min(D0(NOW), +new Date(c.end + 'T00:00:00'), c.stopAt ? D0(c.stopAt) : Infinity);
  const cpm = c.slots.reduce((a, k) => a + AD_SLOTS[k][4], 0) / c.slots.length;
  for (let t = s0; t <= last; t += DAY) {
    if (adOff(c, t + DAY / 2)) { out.push({t, imp: 0, bad: 0, clk: 0, eng: 0, cost: 0}); continue; }
    const r = lRng(c.id + dKey(t)), part = t === D0(NOW) ? Math.min(1, (NOW - t) / DAY) : 1;
    const want = c.daily / cpm * 1000 * (0.82 + r() * 0.18) * part, cap = c.slots.reduce((a, k) => a + adAvail(k, dKey(t)) * 0.25, 0);
    let imp = Math.min(want, cap); const bad = Math.round(imp * (0.03 + r() * 0.04)); let valid = imp - bad;
    let cost = valid / 1000 * cpm; const room = Math.min(c.daily, c.total - spent);
    if (cost > room) { cost = Math.max(0, room); valid = cost / cpm * 1000; imp = valid + bad; }
    spent += cost;
    const ctr = c.goal === 'trafik' ? 0.016 : c.goal === 'etkilesim' ? 0.011 : 0.007;
    out.push({t, imp: Math.round(imp), bad, clk: Math.round(valid * ctr * (0.8 + r() * 0.4)), eng: c.slots.includes('video') ? Math.round(valid * (0.62 + r() * 0.1)) : Math.round(valid * 0.004), cost});
    if (spent >= c.total - 0.01) break;
  }
  return out;
}
const adSpent = c => adSim(c).reduce((a, x) => a + x.cost, 0);
const adSumK = (A, k) => A.reduce((a, x) => a + x[k], 0);
// Bakiye: yüklemeler − harcama − iadeler; aktif/planlı kampanyaların kalan bütçesi bloke edilir
function adWallet(S = AD) {
  const loaded = S.pays.filter(p => p.kind === 'yukleme').reduce((a, p) => a + p.amt, 0);
  const spent = S.camps.reduce((a, c) => a + adSpent(c), 0), refunded = S.refunds.filter(r => r.st !== 'red').reduce((a, r) => a + r.amt, 0);
  const balance = loaded - spent - refunded;
  const held = S.camps.filter(c => ['inceleme', 'planli', 'aktif', 'duraklatildi'].includes(c.st)).reduce((a, c) => a + Math.max(0, c.total - adSpent(c)), 0);
  return {loaded, spent, refunded, balance, held, free: balance - held};
}
// Sim sonucuna göre otomatik durum (bitti / bütçe doldu / planlı→aktif)
function adStatus(s) {
  let ch = false; const today = dKey(NOW);
  s.camps.forEach(c => {
    if (c.st === 'planli' && c.start <= today) { c.st = 'aktif'; ch = true; }
    if (['aktif', 'duraklatildi'].includes(c.st)) {
      if (adSpent(c) >= c.total - 0.01) { c.st = 'butce'; ch = true; c.hist.push({at: Date.now(), st: 'butce', note: 'Toplam bütçe doldu, yayın durdu'}); }
      else if (c.end < today) { c.st = 'bitti'; ch = true; c.hist.push({at: Date.now(), st: 'bitti', note: 'Kampanya tarihi sona erdi'}); }
    }
  });
  return ch;
}

/* ---- Kampanya (208/209) ---- */
function adValidate(s, f, editing) {
  const name = String(f.name || '').trim(); if (name.length < 3 || name.length > 60) throw new Error('Kampanya adı 3–60 karakter olmalı');
  if (!AD_GOALS[f.goal]) throw new Error('Kampanya hedefini seç');
  const slots = (f.slots || []).filter(k => AD_SLOTS[k]); if (!slots.length) throw new Error('En az bir reklam alanı seç');
  if (f.goal === 'etkilesim' && !slots.some(k => k === 'video' || k === 'arasi')) throw new Error('Etkileşim hedefi için ödüllü video veya oyun arası alanı seç');
  const cr = f.cr || {}, h = String(cr.h || '').trim(), t = String(cr.t || '').trim(), url = String(cr.url || '').trim();
  if (h.length < 3 || h.length > 40) throw new Error('Reklam başlığı 3–40 karakter olmalı');
  if (t.length < 10 || t.length > 90) throw new Error('Reklam metni 10–90 karakter olmalı');
  if (!/^https:\/\/[a-z0-9.-]+\.[a-z]{2,}(\/\S*)?$/i.test(url)) throw new Error('Hedef bağlantı https:// ile başlayan geçerli bir adres olmalı');
  if (AD_BAD_DOMAINS.some(d => url.toLowerCase().includes(d))) throw new Error('Hedef bağlantı reklam politikasına aykırı bir siteye gidiyor');
  if (slots.includes('video') && !cr.video) throw new Error('Ödüllü video alanı için video kreatifi gerekli');
  const bad = adOk(name) || adOk(h) || adOk(t); if (bad) throw new Error('İçerik denetimi: ' + bad);
  const aud = adAudCheck(f.aud || {}, slots);
  const today = dKey(NOW), start = f.start, end = f.end;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(start || '') || !/^\d{4}-\d{2}-\d{2}$/.test(end || '')) throw new Error('Başlangıç ve bitiş tarihini seç');
  if (!editing && start < today) throw new Error('Başlangıç tarihi geçmişte olamaz');
  if (end < start) throw new Error('Bitiş tarihi başlangıçtan önce olamaz');
  const days = adDays(start, end); if (days > 90) throw new Error('Kampanya en fazla 90 gün sürebilir');
  const daily = Number(f.daily), total = Number(f.total);
  if (!(daily >= AD_MIN_DAILY)) throw new Error(`Günlük bütçe en az ${AD_MIN_DAILY} ₺ olmalı`);
  if (!(total >= daily)) throw new Error('Toplam bütçe günlük bütçeden az olamaz');
  if (total > daily * days) throw new Error(`Toplam bütçe, günlük bütçe × gün sayısını (${adTL(daily * days)}) aşamaz`);
  return {name, goal: f.goal, slots, aud, start, end, daily: Math.round(daily), total: Math.round(total), cr: {h, t, url, ic: cr.ic || '📣', color: cr.color || '#c54dff', img: cr.img || '', video: cr.video || ''}};
}
function adCreate(f) {
  return adTx(s => {
    adNeed(s); const v = adValidate(s, f);
    const w = adWallet(s); if (v.total > w.free + 0.01) throw new Error(`Kullanılabilir bakiye yetersiz (${adTL(w.free)}). Önce bakiye yükle`);
    if (s.camps.filter(c => ['inceleme', 'planli', 'aktif', 'duraklatildi'].includes(c.st)).length >= 10) throw new Error('Aynı anda en fazla 10 açık kampanyan olabilir');
    const id = adId('KM');
    s.camps.unshift(Object.assign({id, st: 'inceleme', off: [], at: Date.now(), rev: null, hist: [{at: Date.now(), st: 'inceleme', note: 'Onaya gönderildi'}]}, v));
    return id;
  }, '📤 Kampanya onaya gönderildi. Bütçesi bakiyende bloke edildi');
}
// Yayındaki kampanyada kreatif/hedef değişikliği yeni sürüm olarak onaya gider; onaylı sürüm yayında kalır
function adEdit(id, f) {
  return adTx(s => {
    adNeed(s); const c = s.camps.find(x => x.id === id); if (!c) throw new Error('Kampanya bulunamadı');
    if (!['inceleme', 'planli', 'aktif', 'duraklatildi', 'reddedildi'].includes(c.st)) throw new Error('Biten kampanya düzenlenemez');
    const v = adValidate(s, Object.assign({}, f, {start: c.st === 'aktif' || c.st === 'duraklatildi' ? c.start : f.start}), true);
    if (v.total < adSpent(c)) throw new Error('Toplam bütçe şimdiye kadarki harcamanın altına inemez');
    const w = adWallet(s), extra = v.total - Math.max(c.total, 0); if (['planli', 'aktif', 'duraklatildi', 'inceleme'].includes(c.st) && extra > w.free + 0.01) throw new Error(`Bütçe artışı için kullanılabilir bakiye yetersiz (${adTL(w.free)})`);
    if (c.st === 'reddedildi' || c.st === 'inceleme') { Object.assign(c, v, {st: 'inceleme', at: Date.now(), rev: null}); c.hist.push({at: Date.now(), st: 'inceleme', note: 'Düzenlenip yeniden onaya gönderildi'}); return 'ok'; }
    c.total = v.total; c.daily = v.daily; c.end = v.end; if (c.st === 'planli') c.start = v.start;   // bütçe ve tarih hemen uygulanır
    const content = ['name', 'goal', 'slots', 'aud', 'cr'].some(k => JSON.stringify(v[k]) !== JSON.stringify(c[k]));
    if (!content) { c.hist.push({at: Date.now(), st: 'butce', note: 'Bütçe/tarih güncellendi'}); return 'budget'; }
    c.rev = {at: Date.now(), name: v.name, goal: v.goal, slots: v.slots, aud: v.aud, cr: v.cr};
    c.hist.push({at: Date.now(), st: 'inceleme', note: 'Yeni sürüm onaya gönderildi; onaylı sürüm yayında kalır'});
    return 'rev';
  }, '');
}
function adPause(id, on) {
  return adTx(s => { const c = s.camps.find(x => x.id === id); if (!c) throw new Error('Kampanya bulunamadı');
    if (on) { if (c.st !== 'aktif') throw new Error('Yalnız yayındaki kampanya duraklatılabilir'); c.st = 'duraklatildi'; c.off.push([Date.now(), null]); c.hist.push({at: Date.now(), st: 'duraklatildi', note: 'Duraklatıldı'}); }
    else { if (c.st !== 'duraklatildi') throw new Error('Kampanya duraklatılmış değil'); c.st = 'aktif'; const o = c.off[c.off.length - 1]; if (o) o[1] = Date.now(); c.hist.push({at: Date.now(), st: 'aktif', note: 'Yeniden başlatıldı'}); } }, on ? '⏸️ Kampanya duraklatıldı' : '▶️ Kampanya yeniden başladı');
}
function adStop(id) {
  return adTx(s => { const c = s.camps.find(x => x.id === id); if (!c) throw new Error('Kampanya bulunamadı');
    if (!['inceleme', 'planli', 'aktif', 'duraklatildi'].includes(c.st)) throw new Error('Kampanya zaten kapalı');
    c.st = c.st === 'inceleme' || c.st === 'planli' ? 'durduruldu' : 'durduruldu'; c.stopAt = Date.now(); c.total = Math.max(adSpent(Object.assign({}, c, {st: 'aktif'})), 0); c.hist.push({at: Date.now(), st: 'durduruldu', note: 'Kampanya durduruldu; kalan bütçe serbest bırakıldı'}); }, '⏹️ Kampanya durduruldu, kalan bütçe bakiyene döndü');
}
function adBudget(id, total, daily) {
  return adTx(s => { adNeed(s); const c = s.camps.find(x => x.id === id); if (!c) throw new Error('Kampanya bulunamadı');
    if (!['inceleme', 'planli', 'aktif', 'duraklatildi'].includes(c.st)) throw new Error('Kapalı kampanyanın bütçesi değişmez');
    total = Math.round(Number(total)); daily = Math.round(Number(daily));
    if (!(daily >= AD_MIN_DAILY)) throw new Error(`Günlük bütçe en az ${AD_MIN_DAILY} ₺ olmalı`);
    if (!(total >= daily)) throw new Error('Toplam bütçe günlük bütçeden az olamaz');
    const sp = adSpent(c); if (total < sp) throw new Error(`Toplam bütçe harcanan tutarın (${adTL(sp)}) altına inemez`);
    if (total > daily * adDays(c.start, c.end)) throw new Error('Toplam bütçe, günlük bütçe × gün sayısını aşamaz');
    const w = adWallet(s); if (total - c.total > w.free + 0.01) throw new Error(`Bütçe artışı için kullanılabilir bakiye yetersiz (${adTL(w.free)})`);
    c.total = total; c.daily = daily; c.hist.push({at: Date.now(), st: 'butce', note: `Bütçe: toplam ${adTL(total)}, günlük ${adTL(daily)}`}); }, '💰 Bütçe güncellendi');
}

/* ---- Bakiye, fatura, iade (215/216) ---- */
function adLoadBal(amt) {
  return adTx(s => { adNeed(s); amt = Math.round(Number(amt)); if (!(amt >= AD_MIN_LOAD)) throw new Error(`En az ${AD_MIN_LOAD} ₺ yükleyebilirsin`); if (amt > 500000) throw new Error('Tek seferde en fazla 500.000 ₺ yüklenebilir');
    s.pays.unshift({id: adId('OD-AD'), at: Date.now(), amt, kind: 'yukleme', method: 'Kredi kartı (3D Secure)'}); }, '💳 Bakiye yüklendi');
}
function adRefund(amt, why) {
  return adTx(s => { adNeed(s); amt = Math.round(Number(amt) * 100) / 100; const w = adWallet(s);
    if (!(amt > 0)) throw new Error('İade tutarı gir'); if (amt > w.free + 0.01) throw new Error(`En fazla kullanılabilir bakiye (${adTL(w.free)}) iade edilebilir`);
    if (s.refunds.some(r => r.st === 'inceleme')) throw new Error('Sonuçlanmamış bir iade talebin var');
    s.refunds.unshift({id: adId('IA'), at: Date.now(), amt, why: String(why || '').slice(0, 120), st: 'inceleme'}); }, '↩️ İade talebin alındı');
}
// Aylık faturalar: dönem harcaması + KDV; bakiyeden tahsil edilir
function adInvoices() {
  const M = {};
  AD.camps.forEach(c => adSim(c).forEach(d => { const k = dKey(d.t).slice(0, 7); M[k] = M[k] || {net: 0, rows: {}}; M[k].net += d.cost; M[k].rows[c.id] = (M[k].rows[c.id] || 0) + d.cost; }));
  const cur = dKey(NOW).slice(0, 7);
  return Object.keys(M).sort().reverse().filter(k => M[k].net > 0).map(k => ({id: 'FT-' + k.replace('-', '') + '-' + (AD.app ? AD.app.id.slice(-4) : '0000'), ym: k, net: M[k].net, kdv: M[k].net * AD_KDV, tot: M[k].net * (1 + AD_KDV), rows: M[k].rows, st: k === cur ? 'acik' : 'kesildi'}));
}
const AD_IST = {acik: ['📈 Dönem sürüyor', 'open'], kesildi: ['🧾 Kesildi · bakiyeden tahsil', 'done']};
const AD_RST = {inceleme: ['⏳ İnceleniyor', 'wait'], tamam: ['✅ İade edildi', 'done'], red: ['✖ Reddedildi', 'down']};

/* ---- Sponsorlu turnuva (211) ---- */
const AD_PRIZE = {coin: '🪙 Coin havuzu', urun: '🎁 Ürün', hediye: '🎟️ Hediye çeki'};
function adTour(f) {
  return adTx(s => {
    adNeed(s); const name = String(f.name || '').trim(); if (name.length < 4 || name.length > 40) throw new Error('Turnuva adı 4–40 karakter olmalı');
    if (!GAMES.some(g => g.id === Number(f.game))) throw new Error('Bir oyun seç');
    const min = dKey(D0(NOW) + 7 * DAY); if (!f.start || f.start < min) throw new Error('Turnuva en erken 7 gün sonra başlayabilir (inceleme ve duyuru süresi)');
    if (!f.end || f.end < f.start || adDays(f.start, f.end) > 30) throw new Error('Turnuva 1–30 gün sürmeli');
    if (!AD_PRIZE[f.prize]) throw new Error('Ödül türü seç');
    if (f.prize === 'nakit') throw new Error('Nakit ödül verilemez');
    const pv = Number(f.pval), w = Number(f.winners); if (!(pv >= 1000)) throw new Error('Ödül değeri en az 1.000 ₺ olmalı'); if (!(w >= 1 && w <= 100)) throw new Error('Kazanan sayısı 1–100 olmalı');
    const cond = String(f.cond || '').trim(); if (cond.length < 20) throw new Error('Katılım ve ödül koşullarını yaz (en az 20 karakter)');
    if (f.prize === 'urun' && f.age === '0') throw new Error('Ürün ödüllü turnuvalar 13 yaş altına açılamaz');
    if (!f.terms) throw new Error('Turnuva kurallarını kabul etmelisin');
    const bad = adOk(name) || adOk(cond); if (bad) throw new Error(bad);
    if (s.tours.filter(t => t.st === 'inceleme').length >= 3) throw new Error('En fazla 3 bekleyen sponsorluk başvurun olabilir');
    s.tours.unshift({id: adId('ST'), name, game: Number(f.game), logo: f.logo || '🏆', start: f.start, end: f.end, prize: f.prize, pval: pv, winners: w, cond, age: f.age, st: 'inceleme', at: Date.now(), note: ''});
  }, '🏆 Sponsorluk başvurun incelemeye alındı');
}

/* ---- Sponsorlu oyun (212) ve kurumsal oyun (217) talepleri ---- */
const AD_SCOPE = {mini: ['🎯', 'Mini oyun (1 bölüm)', 45000, 4], orta: ['🧩', 'Standart oyun (5–10 bölüm)', 120000, 8], buyuk: ['🏗️', 'Kapsamlı oyun + kampanya', 260000, 14]};
const AD_IP = {marka: 'Oyun hakları markaya geçer', ortak: 'Ortak kullanım (marka + platform)', platform: 'Haklar platformda kalır, marka lisans alır'};
function adSReq(f) {
  return adTx(s => {
    adNeed(s); const idea = String(f.idea || '').trim(); if (idea.length < 30) throw new Error('Oyun fikrini anlat (en az 30 karakter)');
    if (!AD_SCOPE[f.scope]) throw new Error('Teslim kapsamını seç'); if (!AD_IP[f.ip]) throw new Error('Hak sahipliği modelini seç');
    if (!(f.goals || []).length) throw new Error('En az bir hedef seç');
    if (f.goals.includes('veri')) throw new Error('Oyuncudan pazarlama verisi toplamak sponsorlu oyunlarda yasaktır');
    if (!f.date || f.date < dKey(D0(NOW) + AD_SCOPE[f.scope][3] * 7 * DAY)) throw new Error(`Bu kapsam için en erken teslim ${AD_SCOPE[f.scope][3]} hafta sonra`);
    if (!f.assets) throw new Error('Marka varlıklarının (logo, karakter, müzik) kullanım hakkını onayla');
    const bad = adOk(idea) || adOk(f.brand); if (bad) throw new Error(bad);
    s.sreq.unshift({id: adId('SO'), brand: String(f.brand || s.app.company).trim().slice(0, 60), idea, goals: f.goals, age: f.age, scope: f.scope, ip: f.ip, date: f.date, at: Date.now(), st: 'inceleme', hist: [{at: Date.now(), st: 'inceleme', note: 'Talep alındı'}]});
  }, '🎮 Sponsorlu oyun talebin alındı. Teklif hazırlanınca burada görünecek');
}
function adOffer(id, yes) {
  return adTx(s => { const r = s.sreq.find(x => x.id === id); if (!r || r.st !== 'teklif') throw new Error('Yanıtlanacak teklif yok');
    r.st = yes ? 'kabul' : 'ret'; r.hist.push({at: Date.now(), st: r.st, note: yes ? 'Teklif kabul edildi; sözleşme ve geliştirici ataması başladı' : 'Teklif reddedildi'}); }, yes ? '🤝 Teklif kabul edildi' : 'Teklif reddedildi');
}
const AD_KPUR = {egitim: ['🎓', 'Eğitim'], tanitim: ['📣', 'Ürün / marka tanıtımı'], ic: ['🏢', 'Çalışan eğitimi / iç iletişim'], etkinlik: ['🎪', 'Etkinlik / fuar']};
function adKReq(f) {
  return adTx(s => {
    if (!AD_KPUR[f.pur]) throw new Error('Talep amacını seç');
    const org = String(f.org || '').trim(); if (org.length < 3) throw new Error('Kurum adını yaz');
    const sc = String(f.scope || '').trim(); if (sc.length < 30) throw new Error('Kapsamı anlat (en az 30 karakter)');
    const n = Number(f.size); if (!(n >= 10)) throw new Error('Tahmini kullanıcı sayısı en az 10 olmalı');
    if (String(f.name || '').trim().length < 5) throw new Error('İletişim kişisinin adını ve soyadını yaz');
    if (!adMail(f.email)) throw new Error('Geçerli bir e-posta adresi yaz');
    if (f.phone && !/^\+?[\d\s()-]{10,18}$/.test(f.phone)) throw new Error('Telefon numarası geçersiz');
    if (!f.kvkk) throw new Error('İletişim bilgilerinin bu talep için işlenmesine onay vermelisin');
    const bad = adOk(org) || adOk(sc); if (bad) throw new Error(bad);
    if (s.kreq.filter(k => k.email === f.email.trim() && Date.now() - k.at < DAY).length >= 3) throw new Error('Aynı e-postayla günde en fazla 3 talep gönderilebilir');
    const id = 'KT-' + (6100 + s.kreq.length + 1);
    s.kreq.unshift({id, pur: f.pur, org, sector: f.sector || '', scope: sc, size: n, langs: f.langs || ['tr'], name: f.name.trim(), email: f.email.trim(), phone: (f.phone || '').trim(), at: Date.now(), st: 'alindi', hist: [{at: Date.now(), st: 'alindi', note: 'Talep alındı'}]});
    return id;
  }, '📨 Kurumsal talebin alındı');
}
const AD_SRST = {inceleme: ['⏳ Değerlendiriliyor', 'wait'], teklif: ['💼 Teklif hazır', 'open'], kabul: ['🤝 Kabul edildi', 'done'], ret: ['✖ Reddedildi', 'closed'], onay: ['✅ Onaylandı', 'done'], red: ['✖ Reddedildi', 'down'], alindi: ['📨 Alındı', 'open'], satis: ['💼 Satış ekibinde', 'wait'], gelistirme: ['🛠️ Geliştirme değerlendirmesinde', 'wait'], teklif_k: ['📄 Teklif gönderildi', 'done']};

/* ---- İnceleme sonuçları ---- */
function adSettle(s) {
  let ch = adStatus(s); const due = t => Date.now() - t >= AD_REVIEW_MS;
  if (s.app && s.app.st === 'inceleme' && due(s.app.at)) { ch = true; s.app.st = 'onayli'; s.app.hist.push({at: Date.now(), st: 'onayli', note: 'Firma ve reklam uygunluğu onaylandı'}); }
  s.camps.forEach(c => {
    if (c.st === 'inceleme' && due(c.at)) { ch = true; const bad = adOk(c.name) || adOk(c.cr.h) || adOk(c.cr.t);
      if (bad) { c.st = 'reddedildi'; c.why = 'İçerik denetimi: ' + bad; c.hist.push({at: Date.now(), st: 'red', note: c.why}); }
      else { c.st = c.start <= dKey(NOW) ? 'aktif' : 'planli'; c.hist.push({at: Date.now(), st: 'onay', note: 'Onaylandı'}); } }
    if (c.rev && due(c.rev.at)) { ch = true; const bad = adOk(c.rev.name) || adOk(c.rev.cr.h) || adOk(c.rev.cr.t);
      if (bad) c.hist.push({at: Date.now(), st: 'red', note: 'Yeni sürüm reddedildi: ' + bad + '. Onaylı sürüm yayında kalıyor'});
      else { ['name', 'goal', 'slots', 'aud', 'cr'].forEach(k => c[k] = c.rev[k]); c.hist.push({at: Date.now(), st: 'onay', note: 'Yeni sürüm onaylandı ve yayına alındı'}); }
      c.rev = null; }
  });
  s.refunds.forEach(r => { if (r.st === 'inceleme' && due(r.at)) { ch = true; r.st = 'tamam'; r.done = Date.now(); } });
  s.tours.forEach(t => { if (t.st === 'inceleme' && due(t.at)) { ch = true; t.st = 'onay'; t.note = 'Onaylandı. Turnuva takvimine eklendi.'; } });
  s.sreq.forEach(r => { if (r.st === 'inceleme' && due(r.at)) { ch = true; const sc = AD_SCOPE[r.scope]; r.st = 'teklif'; r.offer = {price: sc[2] * (r.ip === 'marka' ? 1.35 : r.ip === 'ortak' ? 1.1 : 1), weeks: sc[3]}; r.hist.push({at: Date.now(), st: 'teklif', note: 'Teklif hazırlandı'}); } });
  s.kreq.forEach(k => { if (k.st === 'alindi' && due(k.at)) { ch = true; k.st = 'satis'; k.hist.push({at: Date.now(), st: 'satis', note: 'Satış ekibine yönlendirildi'}); }
    else if (k.st === 'satis' && Date.now() - k.at >= 2 * AD_REVIEW_MS) { ch = true; k.st = 'gelistirme'; k.hist.push({at: Date.now(), st: 'gelistirme', note: 'Geliştirme ekibi kapsamı değerlendiriyor'}); } });
  return ch;
}

/* ---- Sayfa yardımcıları ---- */
function adArm(b) {
  if (b.dataset.arm) return true;
  b.dataset.arm = '1'; b.dataset.t = b.textContent; b.textContent = '⚠️ Emin misin? Tekrar tıkla';
  setTimeout(() => { if (b.isConnected && b.dataset.arm) { delete b.dataset.arm; b.textContent = b.dataset.t; } }, 3500);
  return false;
}
const adPill = (m, k) => m[k] ? `<span class="status ${m[k][1]}">${m[k][0]}</span>` : '';
const adCamp = id => AD.camps.find(c => c.id === id);
const adPreview = (cr, slot) => { const S = AD_SLOTS[slot] || AD_SLOTS.ust;
  return `<div style="border:1px dashed var(--line2);border-radius:12px;padding:12px;background:linear-gradient(135deg,${cr.color || '#c54dff'}33,transparent);display:flex;gap:12px;align-items:center"><span style="font-size:40px">${cr.ic || '📣'}</span><div style="min-width:0"><small class="muted" style="font-weight:800">Reklam · ${S[1]} · ${S[2]}</small><h4 style="margin:2px 0">${esc(cr.h || 'Reklam başlığı')}</h4><p style="margin:0;font-weight:600">${esc(cr.t || 'Reklam metni burada görünür.')}</p>${cr.url ? `<small class="muted">${esc(cr.url.replace(/^https:\/\//, ''))}</small>` : ''}</div></div>`; };

/* ---- Alt menü ---- */
const ANAV = [
  ['Panel', '📣', [['reklamveren-paneli.html', 'Ana Sayfa', 'ana'], ['reklamveren-basvurusu.html', 'Başvuru', 'basvuru']]],
  ['Kampanyalar', '🎯', [['kampanyalarim.html', 'Kampanyalarım', 'kampanya'], ['kampanya-olustur.html', 'Kampanya Oluştur', 'olustur'], ['reklam-alanlari.html', 'Reklam Alanları', 'alan'], ['hedef-kitle.html', 'Hedef Kitle', 'kitle']]],
  ['Raporlar', '📊', [['reklam-performansi.html', 'Performans', 'perf'], ['reklam-butcesi.html', 'Bütçe', 'butce'], ['reklam-faturalari.html', 'Fatura ve Ödeme', 'fatura']]],
  ['Sponsorluk', '🏆', [['sponsorlu-turnuva.html', 'Sponsorlu Turnuva', 'turnuva'], ['sponsorlu-oyun-talebi.html', 'Sponsorlu Oyun', 'soyun'], ['kurumsal-oyun-talebi.html', 'Kurumsal Oyun', 'kurumsal']]]
];
function adRefresh() {
  const el = document.getElementById('aNav');
  if (el) {
    const cur = document.body.dataset.ad, grp = ANAV.find(g => g[2].some(x => x[2] === cur)) || ANAV[0], w = adWallet();
    const st = AD.app ? ({onayli: '✅ Onaylı reklamveren', inceleme: '⏳ Başvuru incelemede', red: '✖ Başvuru reddedildi', geri: '↩️ Başvuru geri çekildi'}[AD.app.st]) : '📝 Başvuru yapılmadı';
    el.innerHTML = `<div class="acct-top">${ANAV.map(g => `<a href="${g[2][0][0]}" class="${g === grp ? 'on' : ''}">${g[1]} ${g[0]}</a>`).join('')}</div>`
      + `<div class="acct-sub">${grp[2].map(x => `<a href="${x[0]}" class="${x[2] === cur ? 'on' : ''}">${x[1]}</a>`).join('')}</div>`
      + `<div class="wres"><span>${st}</span><span>▶️ <b>${AD.camps.filter(c => c.st === 'aktif').length}</b> yayında</span><span>💳 <b>${adTL(w.free)}</b> kullanılabilir</span><span>🔒 <b>${adTL(w.held)}</b> bloke</span></div>`;
    if (!SESSION && !document.querySelector('.guest-note')) el.insertAdjacentHTML('afterend', `<div class="note guest-note">👋 Giriş yapmadın, <b>örnek bir markanın reklamveren paneli</b> gösteriliyor. Veriler yalnız bu tarayıcıda saklanır. <a href="giris.html?next=${location.pathname.split('/').pop()}" style="color:var(--cyan);font-weight:800">Giriş yap</a> · <a href="uye-ol.html" style="color:var(--cyan);font-weight:800">Ücretsiz üye ol</a></div>`);
  }
  if (typeof draw === 'function') draw();
}
if (typeof qRefresh !== 'undefined') qRefresh = adRefresh;
if (adSettle(AD)) { AD.rev++; store.set(AD_KEY, AD); }
addEventListener('storage', e => { if (e.key === AD_KEY) { AD = adLoad(); adRefresh(); } });
setInterval(() => { const s = store.get(AD_KEY, null); if ((!s || s.rev === AD.rev) && adSettle(AD)) { AD.rev++; store.set(AD_KEY, AD); toast('📬 İnceleme sonucu geldi'); adRefresh(); } }, 5000);
