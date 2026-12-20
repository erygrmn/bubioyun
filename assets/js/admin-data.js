/* =========================================================
   Oyun Dünyası – Yönetim paneli kaynak tanımları (ekran 245–310)
   Her kaynak: örnek veri, sütunlar, form alanları, durumlar ve
   kurallı işlemler (gerekçe / 2FA / çift onay). admin.js'den sonra yüklenir.
   ========================================================= */
const YN_RAR = {s: ['Sıradan', '#b8bcd8'], n: ['Nadir', '#22e3ff'], e: ['Epik', '#c54dff'], l: ['Efsanevi', '#ffb23a']};
const YN_CATS = () => [...new Set(GAMES.map(g => g.g))];
const YN_NICK = i => LNAMES[i % LNAMES.length] + (i >= LNAMES.length ? Math.floor(i / LNAMES.length) + 1 : '');
const YN_CITY = ['İstanbul', 'Ankara', 'İzmir', 'Bursa', 'Antalya', 'Konya', 'Adana', 'Trabzon', 'Eskişehir', 'Gaziantep'];
const YN_DAYS = (r, a, b) => NOW - (a + r() * (b - a)) * DAY;
const ynSeed = (n, key, fn) => Array.from({length: n}, (_, i) => fn(ynRng(key + i), i));
const ynSt = (r, W) => { let x = r() * W.reduce((a, w) => a + w[1], 0); for (const w of W) { if ((x -= w[1]) < 0) return w[0]; } return W[0][0]; };
const ynHas = (s, k, id) => ynRes(s, k).some(r => r.id === id);
const ynRow1 = (k, id) => ynRes(YN, k).find(r => r.id === id);
const ynGameSel = () => ynRes(YN, 'oyun').map(g => [g.id, g.ic + ' ' + g.name]);
const YN_AGE = [['3', '3+'], ['7', '7+'], ['12', '12+'], ['16', '16+']];

/* ---- 246/247 Üyeler ---- */
YR.uye = {name: 'Üyeler', one: 'üye', ic: '👥', perm: 'uye', pre: 'U', create: false,
  st: {aktif: ['✅ Aktif', 'done'], kisitli: ['⏸️ Kısıtlı', 'wait'], yasakli: ['⛔ Yasaklı', 'down'], silinme: ['🗑️ Silme talebi', 'closed']},
  seed: () => ynSeed(64, 'uye', (r, i) => ({id: 'U-' + (10001 + i), nick: YN_NICK(i), email: YN_NICK(i).toLowerCase().replace(/[^a-z0-9]/g, '') + '@ornek.com', phone: '+90 5' + Math.floor(10 + r() * 89) + ' ' + Math.floor(100 + r() * 899) + ' ' + Math.floor(1000 + r() * 8999), role: ynSt(r, [['oyuncu', 88], ['gelistirici', 5], ['reklamveren', 3], ['moderator', 2]]), city: ynPick(r, YN_CITY), lvl: 1 + Math.floor(r() * 40), coin: Math.floor(r() * 30000), at: YN_DAYS(r, 3, 700), st: [4, 16, 27, 35, 51].includes(i) ? 'yasakli' : ynSt(r, [['aktif', 90], ['kisitli', 7], ['silinme', 3]]), warn: Math.floor(r() * 2), last: YN_DAYS(r, 0, 20)})),
  search: r => r.nick + ' ' + r.email + ' ' + r.city,
  cols: [['Üye', r => `<b>${esc(r.nick)}</b><br><small class="muted">${ynMask(r.email)}</small>`], ['Rol', r => ({oyuncu: '🎮 Oyuncu', gelistirici: '⭐ Geliştirici', reklamveren: '📣 Reklamveren', moderator: '🧑‍⚖️ Moderatör'})[r.role]], ['Kayıt', r => fmtD(r.at)], ['Seviye', r => r.lvl], ['Son giriş', r => ago(r.last)]],
  xf: [['role', 'Rol', () => [['oyuncu', 'Oyuncu'], ['gelistirici', 'Geliştirici'], ['reklamveren', 'Reklamveren'], ['moderator', 'Moderatör']]]],
  fields: [{k: 'nick', l: 'Kullanıcı adı', t: 'text', req: 1, min: 3, max: 20, re: '^[A-Za-z0-9ÇĞİÖŞÜçğıöşü_]+$', reMsg: 'harf, rakam ve _'}, {k: 'email', l: 'E-posta', t: 'text', req: 1, pii: 1, re: '^[^@\\s]+@[^@\\s]+\\.[a-z]{2,}$'}, {k: 'phone', l: 'Telefon', t: 'text', pii: 1}, {k: 'role', l: 'Rol', t: 'sel', req: 1, o: [['oyuncu', 'Oyuncu'], ['gelistirici', 'Geliştirici'], ['reklamveren', 'Reklamveren'], ['moderator', 'Moderatör']]}, {k: 'city', l: 'Şehir (isteğe bağlı)', t: 'sel', o: YN_CITY}],
  validate: (r, s, o) => { if (o && o.role !== r.role && (r.role === 'moderator' || o.role === 'moderator')) ynNeed(s, 'yetki'); if (ynRes(s, 'uye').some(x => x.id !== r.id && x.nick.toLowerCase() === r.nick.toLowerCase())) throw new Error('Bu kullanıcı adı kullanılıyor'); },
  detail: r => `<a class="btn btn-ghost btn-sm" href="uye-detay.html?id=${r.id}">🔎 Üye detayı ve işlem geçmişi</a>`,
  acts: {
    uyar: {l: 'Uyar', ic: '⚠️', from: ['aktif', 'kisitli'], reason: 1, run: r => { r.warn = (r.warn || 0) + 1; }},
    kisitla: {l: 'Kısıtla', ic: '⏸️', from: ['aktif'], to: 'kisitli', reason: 1, inp: [{k: 'days', l: 'Süre (gün)', t: 'num', req: 1, min: 1, max: 30, def: 3}], note: 'Kısıtlı üye sohbet, yorum ve turnuvaya katılamaz; oynamaya devam eder.', run: (r, s, i) => { r.until = Date.now() + i.days * DAY; }},
    yasakla: {l: 'Yasakla', ic: '⛔', red: 1, from: ['aktif', 'kisitli'], to: 'yasakli', reason: 1, tfa: 1, inp: [{k: 'days', l: 'Süre (gün, 0 = kalıcı)', t: 'num', req: 1, min: 0, max: 3650, def: 7}],
      run: (r, s, i) => { const id = ynNid(s, 'YS'); ynRes(s, 'yasak').unshift({id, uid: r.id, nick: r.nick, why: 'Yönetici kararı', until: i.days ? Date.now() + i.days * DAY : 0, by: ynMe(s).name, at: Date.now(), st: 'aktif', appeal: ''}); r.ban = id; }},
    ac: {l: 'Kısıtı kaldır', ic: '✅', from: ['kisitli'], to: 'aktif', reason: 1, run: r => { r.until = 0; }},
    xpfix: {l: 'XP düzeltme', ic: '⭐', from: ['aktif', 'kisitli'], reason: 1, inp: [{k: 'amt', l: 'XP (+/−)', t: 'num', req: 1, min: -5000, max: 5000}], note: 'XP düzeltmesi yeni bir kayıt olarak eklenir; geçmiş kazanımlar değiştirilmez.', chk: (r, s, i) => !i.amt ? 'Sıfırdan farklı bir değer gir' : '', run: (r, s, i) => { (r.fix = r.fix || []).unshift({at: Date.now(), k: 'XP', amt: i.amt}); }},
    coinfix: {l: 'Coin düzeltme', ic: '🪙', perm: 'finans', dual: 1, from: ['aktif', 'kisitli'], reason: 1, inp: [{k: 'amt', l: 'Coin (+/−)', t: 'num', req: 1, min: -100000, max: 100000}], note: 'Finans düzeltmesi ikinci bir yetkilinin onayından sonra deftere ters/ek kayıt olarak işlenir.', chk: (r, s, i) => !i.amt ? 'Sıfırdan farklı bir değer gir' : r.coin + i.amt < 0 ? 'Bakiye eksiye düşemez' : '',
      run: (r, s, i) => { r.coin += i.amt; (r.fix = r.fix || []).unshift({at: Date.now(), k: 'Coin', amt: i.amt}); ynRes(s, 'islem').unshift({id: ynNid(s, 'TX'), acct: r.id, src: 'duzeltme', amt: i.amt, ref: 'Yönetici düzeltmesi', at: Date.now(), st: 'duzeltme'}); }}
  }};

/* ---- 249/250 Oyunlar ---- */
YR.oyun = {name: 'Oyunlar', one: 'oyun', ic: '🎮', perm: 'oyun', pre: 'G', stDef: 'taslak',
  st: {yayinda: ['▶️ Yayında', 'done'], askida: ['⏸️ Askıda', 'wait'], taslak: ['📝 Taslak', 'closed'], inceleme: ['⏳ İncelemede', 'open'], arsiv: ['📦 Arşiv', 'closed']},
  seed: () => GAMES.map((g, i) => { const r = ynRng('oyun' + i); return {id: 'G-' + g.id, name: g.n, ic: g.e, cat: g.g, age: ynPick(r, ['3', '7', '7', '12']), ver: '1.' + Math.floor(r() * 9) + '.' + Math.floor(r() * 9), rights: r() > 0.06, appr: true, pkg: 'oyun-' + g.id + '.zip', desc: g.n + ' tarayıcıda oynanan HTML5 oyunu.', dev: r() > 0.5 ? 'Oyun Dünyası Stüdyo' : ynPick(r, ['Piksel Atölyesi', 'Mavi Kedi Games', 'Kuzey Stüdyo']), at: YN_DAYS(r, 30, 900), st: i === 7 ? 'askida' : r() > 0.95 ? 'askida' : 'yayinda'}; }),
  search: r => r.name + ' ' + r.cat + ' ' + r.dev,
  cols: [['Oyun', r => `<b>${r.ic} ${esc(r.name)}</b><br><small class="muted">${esc(r.dev)}</small>`], ['Kategori', r => esc(r.cat)], ['Sürüm', r => esc(r.ver)], ['Yaş', r => r.age + '+'], ['Haklar', r => r.rights ? '✅' : '<span class="red">✖ belge yok</span>']],
  xf: [['cat', 'Kategori', YN_CATS]],
  fields: [{k: 'name', l: 'Oyun adı', t: 'text', req: 1, min: 3, max: 40}, {k: 'ic', l: 'Kapak simgesi', t: 'text', req: 1, max: 4}, {k: 'cat', l: 'Kategori', t: 'sel', req: 1, o: YN_CATS}, {k: 'age', l: 'Yaş etiketi', t: 'sel', req: 1, o: YN_AGE}, {k: 'ver', l: 'Sürüm', t: 'text', req: 1, re: '^\\d+\\.\\d+\\.\\d+$', reMsg: 'ör. 1.0.0'}, {k: 'dev', l: 'Geliştirici', t: 'text', req: 1, min: 3, max: 40}, {k: 'pkg', l: 'Paket dosyası', t: 'text', req: 1, re: '\\.zip$', reMsg: '.zip paketi'}, {k: 'rights', l: 'Hak sahipliği', t: 'bool', cb: 'Lisans / hak sahipliği belgesi alındı'}, {k: 'desc', l: 'Açıklama', t: 'area', req: 1, min: 20, max: 400}],
  validate: (r, s, o) => { if (ynRes(s, 'oyun').some(x => x.id !== r.id && x.name.toLowerCase() === r.name.toLowerCase())) throw new Error('Bu adla başka bir oyun var'); if (o && o.st === 'yayinda' && !r.rights) throw new Error('Yayındaki oyunun hak sahipliği belgesi kaldırılamaz; önce askıya al'); },
  onSave: (r, s, o) => { if (!o) { r.st = 'taslak'; r.appr = false; } },
  detail: r => `<a class="btn btn-ghost btn-sm" href="oyun-ekle-duzenle.html?id=${r.id}">✏️ Paket ve meta verisiyle düzenle</a> <a class="btn btn-ghost btn-sm" href="surum-yonetimi.html?oyun=${r.id}">🧬 Sürümler</a>`,
  acts: {
    gonder: {l: 'Onaya gönder', ic: '📤', from: ['taslak'], to: 'inceleme', chk: r => !r.rights ? 'Hak sahipliği belgesi olmadan onaya gönderilemez' : '', run: (r, s) => { ynRes(s, 'onay').unshift({id: ynNid(s, 'ON'), gid: r.id, name: r.name, ic: r.ic, dev: r.dev, ver: r.ver, test: 'gecti', lic: r.rights, age: r.age, at: Date.now(), st: 'bekliyor'}); }},
    yayin: {l: 'Yayına al', ic: '▶️', from: ['askida', 'taslak'], to: 'yayinda', chk: r => !r.rights ? 'Hak sahipliği belgesi yok' : !r.appr ? 'Oyun onay merkezinden onay almamış' : ''},
    askiya: {l: 'Askıya al', ic: '⏸️', from: ['yayinda'], to: 'askida', reason: 1},
    arsiv: {l: 'Arşivle', ic: '📦', from: ['askida', 'taslak'], to: 'arsiv', reason: 1}
  }};

/* ---- 251 Oyun onay merkezi ---- */
YR.onay = {name: 'İnceleme kuyruğu', one: 'başvuru', ic: '🧪', perm: 'oyun', create: false, edit: false,
  st: {bekliyor: ['⏳ İncelenecek', 'open'], duzeltme: ['✏️ Düzeltme istendi', 'wait'], onay: ['✅ Onaylandı', 'done'], red: ['✖ Reddedildi', 'down']},
  seed: () => ynSeed(9, 'onay', (r, i) => { const g = GAMES[(i * 7 + 3) % GAMES.length]; return {id: 'ON-' + (501 + i), gid: i < 3 ? '' : 'G-' + g.id, name: i < 3 ? ['Uzay Bahçıvanı', 'Kelime Kulesi', 'Robot Fabrikası'][i] : g.n, ic: i < 3 ? ['🪐', '🔤', '🤖'][i] : g.e, dev: ynPick(r, ['Piksel Atölyesi', 'Mavi Kedi Games', 'Kuzey Stüdyo', 'Tek Kişilik Ordu']), ver: i < 3 ? '1.0.0' : '1.' + (2 + i) + '.0', test: i === 1 ? 'kaldi' : 'gecti', lic: i !== 2, age: ynPick(r, ['3', '7', '12']), at: YN_DAYS(r, 0.1, 4), st: i < 5 ? 'bekliyor' : ynPick(r, ['onay', 'onay', 'red', 'duzeltme'])}; }),
  search: r => r.name + ' ' + r.dev,
  cols: [['Oyun', r => `<b>${r.ic} ${esc(r.name)}</b> <small class="muted">${r.ver}</small><br><small class="muted">${esc(r.dev)} · ${r.gid ? 'yeni sürüm' : 'yeni oyun'}</small>`], ['Test', r => r.test === 'gecti' ? '<span class="status done">✅ Geçti</span>' : '<span class="status down">✖ Kaldı</span>'], ['Lisans belgesi', r => r.lic ? '📄 Var' : '<span class="red">✖ Yok</span>'], ['Yaş', r => r.age + '+'], ['Bekleme', r => ago(r.at)]],
  detail: r => `<div class="kv-list"><div><span>Test raporu</span><b>${r.test === 'gecti' ? 'Masaüstü ✅ · Telefon ✅ · Tablet ✅ · Konsol hatası yok' : 'Telefon ✖ (dokunmatik kontroller yanıt vermiyor) · Konsolda 3 hata'}</b></div><div><span>Lisans</span><b>${r.lic ? 'Hak sahipliği beyanı ve varlık lisansları yüklendi' : 'Müzik ve karakter varlıkları için lisans belgesi eksik'}</b></div>${r.rev ? `<div><span>İnceleyen</span><b>${esc(r.rev)}</b></div>` : ''}</div>`,
  acts: {
    onayla: {l: 'Onayla', ic: '✅', from: ['bekliyor'], to: 'onay', chk: r => r.test !== 'gecti' ? 'Test başarısız olan oyun onaylanamaz; düzeltme iste' : !r.lic ? 'Lisans belgesi eksik; düzeltme iste' : '',
      run: (r, s) => { r.rev = ynMe(s).name; const g = r.gid && ynRow(s, 'oyun', r.gid); if (g) { g.ver = r.ver; g.appr = true; if (g.st === 'inceleme') g.st = 'yayinda'; }
        else { const id = ynNid(s, 'G'); ynRes(s, 'oyun').unshift({id, name: r.name, ic: r.ic, cat: YN_CATS()[0], age: r.age, ver: r.ver, rights: true, appr: true, pkg: id.toLowerCase() + '.zip', desc: r.name + ' – onay merkezinden yayına alındı.', dev: r.dev, at: Date.now(), st: 'yayinda'}); r.gid = id; }
        ynRes(s, 'surum').unshift({id: ynNid(s, 'SR'), gid: r.gid, name: r.name, ver: r.ver, test: 'gecti', hash: true, compat: true, at: Date.now(), st: 'aktif'}); ynRes(s, 'surum').forEach(v => { if (v.gid === r.gid && v.ver !== r.ver && v.st === 'aktif') v.st = 'eski'; }); }},
    duzelt: {l: 'Düzeltme iste', ic: '✏️', from: ['bekliyor'], to: 'duzeltme', reason: 1, run: (r, s) => { r.rev = ynMe(s).name; }},
    reddet: {l: 'Reddet', ic: '✖', red: 1, from: ['bekliyor', 'duzeltme'], to: 'red', reason: 1, run: (r, s) => { r.rev = ynMe(s).name; const g = r.gid && ynRow(s, 'oyun', r.gid); if (g && g.st === 'inceleme') g.st = 'taslak'; }}
  }};

/* ---- 252 Sürümler ---- */
YR.surum = {name: 'Sürümler', one: 'sürüm', ic: '🧬', perm: 'oyun', create: false, edit: false,
  st: {aktif: ['▶️ Aktif paket', 'done'], hazir: ['📦 Yayına hazır', 'open'], eski: ['🕘 Eski', 'closed'], kaldi: ['✖ Test başarısız', 'down']},
  seed: () => { const out = []; GAMES.slice(0, 12).forEach((g, i) => { const r = ynRng('surum' + i), n = 2 + Math.floor(r() * 3); for (let k = 0; k < n; k++) out.push({id: 'SR-' + g.id + '-' + k, gid: 'G-' + g.id, name: g.n, ver: '1.' + k + '.0', test: k === n - 1 && i % 4 === 1 ? 'kaldi' : 'gecti', hash: !(i === 5 && k === 0), compat: !(i === 3 && k === 0), at: NOW - (n - k) * 20 * DAY, st: k === n - 1 ? (i % 4 === 1 ? 'kaldi' : i % 4 === 2 ? 'hazir' : 'aktif') : k === n - 2 && i % 4 === 2 ? 'aktif' : 'eski'}); }); return out; },
  search: r => r.name + ' ' + r.ver,
  xf: [['gid', 'Oyun', () => [...new Set(ynRes(YN, 'surum').map(v => v.gid))].map(g => [g, (ynRow1('oyun', g) || {name: g}).name])]],
  cols: [['Oyun', r => `<b>${esc(r.name)}</b>`], ['Sürüm', r => `<b>${r.ver}</b>`], ['Test', r => r.test === 'gecti' ? '✅' : '✖'], ['Paket bütünlüğü', r => r.hash ? '🔒 SHA-256 eşleşiyor' : '<span class="red">⚠️ Hash uyuşmuyor</span>'], ['Kayıt uyumu', r => r.compat ? '✅ Uyumlu' : '<span class="red">✖ Eski kayıtlar okunamaz</span>'], ['Tarih', r => fmtD(r.at)]],
  acts: {
    yayinla: {l: 'Yayınla', ic: '🚀', from: ['hazir'], to: 'aktif', chk: r => r.test !== 'gecti' ? 'Test başarısız sürüm yayınlanamaz' : !r.hash ? 'Paket bütünlüğü doğrulanamadı' : '', run: (r, s) => { ynRes(s, 'surum').forEach(v => { if (v.gid === r.gid && v.id !== r.id && v.st === 'aktif') v.st = 'eski'; }); const g = ynRow(s, 'oyun', r.gid); if (g) g.ver = r.ver; }},
    geri: {l: 'Bu sürüme geri dön', ic: '⏪', from: ['eski'], to: 'aktif', reason: 1, tfa: 1, note: 'Geri dönüşte paket bütünlüğü ve oyuncu kayıtlarının bu sürümle uyumu kontrol edilir.', chk: r => !r.hash ? 'Paket bütünlüğü bozuk; bu pakete dönülemez' : !r.compat ? 'Oyuncu kayıtları bu sürümle uyumsuz; geri dönüş veri kaybına yol açar' : '', run: (r, s) => { ynRes(s, 'surum').forEach(v => { if (v.gid === r.gid && v.id !== r.id && v.st === 'aktif') v.st = 'eski'; }); const g = ynRow(s, 'oyun', r.gid); if (g) g.ver = r.ver; }}
  }};

/* ---- 253 Kategoriler ---- */
YR.kategori = {name: 'Kategoriler', one: 'kategori', ic: '🗂️', perm: 'oyun', pre: 'KT', stDef: 'gorunur',
  st: {gorunur: ['👁️ Görünür', 'done'], gizli: ['🙈 Gizli', 'closed'], birlesti: ['🔀 Birleştirildi', 'closed']},
  seed: () => { const C = YN_CATS(); return C.map((c, i) => ({id: 'KT-' + (10 + i), name: c, parent: '', ord: i + 1, games: GAMES.filter(g => g.g === c).length, st: 'gorunur'})).concat([{id: 'KT-90', name: 'Drift', parent: 'KT-10', ord: 1, games: 3, st: 'gorunur'}, {id: 'KT-91', name: 'Kelime Avı', parent: 'KT-' + (10 + Math.max(0, C.indexOf('Kelime'))), ord: 1, games: 2, st: 'gorunur'}]); },
  search: r => r.name,
  cols: [['Kategori', r => `<b>${esc(r.name)}</b>`], ['Üst kategori', r => { const p = r.parent && ynRow1('kategori', r.parent); return p ? esc(p.name) : '— (kök)'; }], ['Sıra', r => r.ord], ['Oyun', r => r.games]],
  fields: [{k: 'name', l: 'Kategori adı', t: 'text', req: 1, min: 2, max: 30}, {k: 'parent', l: 'Üst kategori', t: 'sel', o: () => ynRes(YN, 'kategori').filter(c => c.st !== 'birlesti').map(c => [c.id, c.name])}, {k: 'ord', l: 'Sıra', t: 'num', req: 1, min: 1, max: 99, def: 50}],
  validate: (r, s) => { if (r.parent === r.id) throw new Error('Kategori kendi altına taşınamaz'); const C = ynRes(s, 'kategori').map(c => c.id === r.id ? r : c); if (!C.some(c => c.id === r.id)) C.push(Object.assign({}, r, {id: '__yeni'}));
    const g = ynGraph(C.map(c => c.id || '__yeni'), C.filter(c => c.parent).map(c => [c.parent, c.id || '__yeni']), C.filter(c => !c.parent).map(c => c.id || '__yeni')); if (g.cycles.length) throw new Error('Döngüsel hiyerarşi oluşur: ' + g.cycles[0].split(' → ').map(id => (C.find(c => (c.id || '__yeni') === id) || {name: id}).name).join(' → ')); },
  onSave: (r, s, o) => { if (!o) r.games = 0; },
  acts: {
    gizle: {l: 'Gizle', ic: '🙈', from: ['gorunur'], to: 'gizli', reason: 1},
    goster: {l: 'Görünür yap', ic: '👁️', from: ['gizli'], to: 'gorunur'},
    birlestir: {l: 'Başka kategoriyle birleştir', ic: '🔀', from: ['gorunur', 'gizli'], to: 'birlesti', reason: 1, inp: [{k: 'into', l: 'Hedef kategori', t: 'sel', req: 1, o: () => ynRes(YN, 'kategori').filter(c => c.st !== 'birlesti').map(c => [c.id, c.name])}], note: 'Oyunlar ve alt kategoriler hedef kategoriye taşınır; eski adres hedefe yönlendirilir.',
      chk: (r, s, i) => i.into === r.id ? 'Kategori kendisiyle birleştirilemez' : '', run: (r, s, i) => { const t = ynRow(s, 'kategori', i.into); t.games += r.games; r.games = 0; ynRes(s, 'kategori').forEach(c => { if (c.parent === r.id) c.parent = t.id; }); r.into = t.id; }}
  }};

/* ---- 254 Etiketler ---- */
YR.etiket = {name: 'Etiketler', one: 'etiket', ic: '🏷️', perm: 'oyun', pre: 'ET', stDef: 'aktif',
  st: {aktif: ['✅ Aktif', 'done'], birlesti: ['🔀 Birleştirildi', 'closed'], kaldirildi: ['🗑️ Kaldırıldı', 'closed']},
  seed: () => [['çok oyunculu', 'multiplayer, online', 34], ['tek elle', 'mobil uyumlu', 12], ['3d', 'üç boyutlu', 9], ['çocuk dostu', 'aile', 21], ['zeka', 'beyin oyunu, mantık', 17], ['hızlı', 'kısa oyun', 8], ['hikaye', 'senaryo', 0], ['beyin oyunu', '', 5], ['retro', 'piksel', 6]].map((t, i) => ({id: 'ET-' + (100 + i), name: t[0], syn: t[1], use: t[2], at: NOW - (90 - i) * DAY, st: 'aktif'})),
  search: r => r.name + ' ' + r.syn,
  cols: [['Etiket', r => `<b>#${esc(r.name)}</b>`], ['Eş anlamlılar', r => esc(r.syn || '—')], ['Kullanım', r => r.use + ' oyun']],
  fields: [{k: 'name', l: 'Etiket', t: 'text', req: 1, min: 2, max: 24, re: '^[a-zçğıöşü0-9 ]+$', reMsg: 'küçük harf, rakam ve boşluk'}, {k: 'syn', l: 'Eş anlamlılar (virgülle)', t: 'text', max: 120}],
  validate: (r, s) => { const all = ynRes(s, 'etiket').filter(x => x.id !== r.id && x.st === 'aktif'); const names = all.flatMap(x => [x.name].concat(String(x.syn || '').split(',').map(y => y.trim()).filter(Boolean))); [r.name].concat(String(r.syn || '').split(',').map(y => y.trim()).filter(Boolean)).forEach(n => { if (names.includes(n)) throw new Error(`“${n}” başka bir etikette zaten var; birleştirmeyi kullan`); }); },
  onSave: (r, s, o) => { if (!o) r.use = 0; r.idx = Date.now(); },
  detail: r => r.idx ? `<p class="muted" style="font-weight:700">🔎 Arama indeksi güncellendi: ${fmtDT(r.idx)}</p>` : '',
  acts: {
    birlestir: {l: 'Birleştir', ic: '🔀', from: ['aktif'], to: 'birlesti', reason: 1, inp: [{k: 'into', l: 'Hedef etiket', t: 'sel', req: 1, o: () => ynRes(YN, 'etiket').filter(c => c.st === 'aktif').map(c => [c.id, '#' + c.name])}], note: 'Oyun ilişkileri hedefe taşınır, bu etiket hedefin eş anlamlısı olur ve arama indeksi güncellenir.',
      chk: (r, s, i) => i.into === r.id ? 'Etiket kendisiyle birleştirilemez' : '', run: (r, s, i) => { const t = ynRow(s, 'etiket', i.into); t.use += r.use; r.use = 0; t.syn = [t.syn, r.name, r.syn].filter(Boolean).join(', '); t.idx = Date.now(); }},
    kaldir: {l: 'Kaldır', ic: '🗑️', red: 1, from: ['aktif'], to: 'kaldirildi', reason: 1, chk: r => r.use ? `Etiket ${r.use} oyunda kullanılıyor; önce birleştir veya oyunlardan çıkar` : ''}
  }};

/* ---- 255 XP kuralları ---- */
const YN_EVENTS = [['level_complete', 'Bölüm tamamlama'], ['game_complete', 'Oyunu bitirme'], ['daily_login', 'Günlük giriş'], ['high_score', 'Yeni rekor'], ['tournament_join', 'Turnuvaya katılım'], ['friend_invite', 'Arkadaş daveti'], ['review_write', 'Yorum yazma']];
YR.xp = {name: 'XP kuralları', one: 'kural', ic: '⭐', perm: 'oyunlas', pre: 'XR', stDef: 'taslak',
  st: {taslak: ['📝 Taslak', 'closed'], test: ['🧪 Test edildi', 'open'], aktif: ['▶️ Aktif', 'done'], eski: ['🕘 Eski sürüm', 'closed']},
  seed: () => YN_EVENTS.map((e, i) => ({id: 'XR-' + (10 + i), ev: e[0], amt: [25, 100, 10, 50, 40, 60, 15][i], lim: [400, 500, 10, 200, 120, 300, 45][i], ver: 3 - (i % 3), at: NOW - (40 + i) * DAY, st: 'aktif'})).concat([{id: 'XR-30', ev: 'level_complete', amt: 30, lim: 450, ver: 4, at: NOW - 2 * DAY, st: 'taslak'}]),
  search: r => r.ev + ' ' + (YN_EVENTS.find(e => e[0] === r.ev) || [0, ''])[1],
  cols: [['Olay', r => `<b>${(YN_EVENTS.find(e => e[0] === r.ev) || [0, r.ev])[1]}</b><br><code class="k">${r.ev}</code>`], ['XP', r => '+' + r.amt], ['Günlük sınır', r => r.lim + ' XP'], ['Sürüm', r => 'v' + r.ver]],
  fields: [{k: 'ev', l: 'Olay türü', t: 'sel', req: 1, o: YN_EVENTS}, {k: 'amt', l: 'XP miktarı', t: 'num', req: 1, min: 1, max: 500}, {k: 'lim', l: 'Günlük üst sınır (XP)', t: 'num', req: 1, min: 1, max: 2000}],
  locked: r => ['aktif', 'eski'].includes(r.st) ? 'Aktif veya eski kural düzenlenemez; yeni bir taslak oluştur' : '',
  validate: r => { if (r.lim < r.amt) throw new Error('Günlük sınır tek olay XP’sinden az olamaz'); },
  onSave: (r, s, o) => { r.st = 'taslak'; r.ver = Math.max(0, ...ynRes(s, 'xp').filter(x => x.ev === r.ev).map(x => x.ver)) + (o ? 0 : 1); },
  formNote: 'Yeni kural yeni sürüm olarak oluşturulur. Etkinleştirildiği andan sonraki olaylara uygulanır; geçmiş kazanımlar geriye dönük değiştirilmez.',
  detail: r => r.sim ? `<div class="kv-list"><div><span>Test olayları</span><b>${r.sim.n}</b></div><div><span>Verilen XP</span><b>${r.sim.xp}</b></div><div><span>Sınıra takılan</span><b>${r.sim.cap} olay</b></div></div>` : '',
  acts: {
    test: {l: 'Test et', ic: '🧪', from: ['taslak'], to: 'test', inp: [{k: 'n', l: 'Bir oyuncunun gün içindeki olay sayısı', t: 'num', req: 1, min: 1, max: 200, def: 30}], run: (r, s, i) => { const raw = i.n * r.amt; r.sim = {n: i.n, xp: Math.min(raw, r.lim), cap: Math.max(0, i.n - Math.floor(r.lim / r.amt))}; }},
    aktif: {l: 'Etkinleştir', ic: '▶️', from: ['test'], to: 'aktif', tfa: 1, note: 'Aynı olayın önceki sürümü “eski” olur. Geçmişte verilen XP değişmez.', run: (r, s) => { ynRes(s, 'xp').forEach(x => { if (x.ev === r.ev && x.id !== r.id && x.st === 'aktif') x.st = 'eski'; }); r.from = Date.now(); }}
  }};

/* ---- 257 Ligler ---- */
YR.lig = {name: 'Lig basamakları', one: 'lig kuralı', ic: '🛡️', perm: 'rekabet', pre: 'LG', stDef: 'taslak',
  st: {yayinda: ['▶️ Yürürlükte', 'done'], taslak: ['📝 Taslak', 'closed'], planli: ['📅 Gelecek hafta', 'open'], eski: ['🕘 Eski', 'closed']},
  seed: () => TIERS.map((t, i) => ({id: 'LG-' + (i + 1), name: t[1] + ' ' + t[0], min: i * 1500, up: i === TIERS.length - 1 ? 0 : 20, down: i === 0 ? 0 : 15, ver: 2, at: NOW - 60 * DAY, st: 'yayinda'})),
  search: r => r.name,
  cols: [['Basamak', r => `<b>${esc(r.name)}</b>`], ['Alt puan', r => fmt(r.min)], ['Yükselme', r => r.up ? 'ilk %' + r.up : '—'], ['Düşme', r => r.down ? 'son %' + r.down : '—'], ['Sürüm', r => 'v' + r.ver + (r.eff ? ' · ' + fmtD(r.eff) : '')]],
  fields: [{k: 'name', l: 'Basamak adı', t: 'text', req: 1, min: 3, max: 30}, {k: 'min', l: 'Alt puan', t: 'num', req: 1, min: 0, max: 100000}, {k: 'up', l: 'Yükselme (ilk %)', t: 'num', req: 1, min: 0, max: 50}, {k: 'down', l: 'Düşme (son %)', t: 'num', req: 1, min: 0, max: 50}],
  validate: r => { if (r.up + r.down > 60) throw new Error('Yükselme ve düşme oranlarının toplamı %60’ı geçemez'); },
  onSave: (r, s, o) => { if (o && o.st === 'yayinda') { r.st = 'taslak'; r.ver = o.ver + 1; } if (!o) r.ver = 1; },
  formNote: 'Yürürlükteki kuralı düzenlemek yeni bir sürüm taslağı oluşturur. Sezon içindeki değişiklikler gelecek haftanın başında yürürlüğe girer.',
  acts: {yayinla: {l: 'Kuralı yayınla', ic: '📢', from: ['taslak'], to: 'planli', reason: 1, run: r => { const d = new Date(D0(NOW)); d.setDate(d.getDate() + ((8 - d.getDay()) % 7 || 7)); r.eff = +d; }}}};

/* ---- 258 Sezonlar ---- */
YR.sezon = {name: 'Sezonlar', one: 'sezon', ic: '📅', perm: 'rekabet', pre: 'SZ', stDef: 'planli',
  st: {planli: ['📅 Planlandı', 'open'], aktif: ['▶️ Aktif', 'done'], kapandi: ['🏁 Kapandı', 'closed'], arsiv: ['📦 Arşiv', 'closed']},
  seed: () => [['Sezon 3 · Bahar', -200, -110, 'kapandi', 1], ['Sezon 4 · Yaz', -110, -20, 'kapandi', 1], ['Sezon 5 · Kış', -20, 70, 'aktif', 0], ['Sezon 6 · Bahar', 70, 160, 'planli', 0]].map((x, i) => ({id: 'SZ-' + (3 + i), name: x[0], start: dKey(NOW + x[1] * DAY), end: dKey(NOW + x[2] * DAY), reward: 'Lig ödülleri + sezon çerçevesi', paid: x[4] ? 4120 + i * 300 : 0, at: NOW + (x[1] - 10) * DAY, st: x[3]})),
  cols: [['Sezon', r => `<b>${esc(r.name)}</b>`], ['Tarih', r => fmtD(r.start) + ' – ' + fmtD(r.end)], ['Ödül', r => esc(r.reward)], ['Dağıtılan ödül', r => r.paid ? fmt(r.paid) + ' oyuncu' : '—']],
  fields: [{k: 'name', l: 'Sezon adı', t: 'text', req: 1, min: 3, max: 40}, {k: 'start', l: 'Başlangıç', t: 'date', req: 1}, {k: 'end', l: 'Bitiş', t: 'date', req: 1}, {k: 'reward', l: 'Ödül', t: 'text', req: 1, max: 80}],
  validate: (r, s) => { if (r.end <= r.start) throw new Error('Bitiş başlangıçtan sonra olmalı'); if (ynRes(s, 'sezon').some(x => x.id !== r.id && x.st !== 'arsiv' && x.start <= r.end && r.start <= x.end)) throw new Error('Tarihler başka bir sezonla çakışıyor'); },
  acts: {
    baslat: {l: 'Başlat', ic: '▶️', from: ['planli'], to: 'aktif', chk: (r, s) => ynRes(s, 'sezon').some(x => x.st === 'aktif') ? 'Aynı anda tek sezon aktif olabilir; önce aktif sezonu kapat' : ''},
    kapat: {l: 'Sezonu kapat ve ödül dağıt', ic: '🏁', from: ['aktif'], to: 'kapandi', reason: 1, tfa: 1, note: 'Kapanış tekrar çalıştırılsa bile her oyuncu ödülünü bir kez alır (tekil ödül anahtarı: sezon + oyuncu).', run: r => { if (!r.paid) r.paid = 5210; r.closed = Date.now(); }},
    arsiv: {l: 'Arşivle', ic: '📦', from: ['kapandi'], to: 'arsiv'}
  }};

/* ---- 259 Görevler ---- */
YR.gorev = {name: 'Görevler', one: 'görev', ic: '🎯', perm: 'oyunlas', pre: 'GR', stDef: 'taslak',
  st: {taslak: ['📝 Taslak', 'closed'], simule: ['🧪 Simüle edildi', 'open'], yayinda: ['▶️ Yayında', 'done'], bitti: ['🏁 Bitti', 'closed']},
  seed: () => [['3 bölüm bitir', 'gunluk', 'level_complete', 3, 1, 50], ['Bir yarışta rekor kır', 'gunluk', 'high_score', 1, 1, 80], ['Haftada 10 oyun bitir', 'haftalik', 'game_complete', 10, 7, 400], ['Turnuvaya katıl', 'haftalik', 'tournament_join', 1, 7, 250], ['Kış etkinliği: 50 bölüm', 'etkinlik', 'level_complete', 50, 21, 1500]].map((x, i) => ({id: 'GR-' + (20 + i), name: x[0], type: x[1], ev: x[2], target: x[3], days: x[4], reward: x[5], at: NOW - (30 - i) * DAY, st: i === 4 ? 'taslak' : 'yayinda'})),
  cols: [['Görev', r => `<b>${esc(r.name)}</b><br><small class="muted">${({gunluk: 'Günlük', haftalik: 'Haftalık', etkinlik: 'Etkinlik'})[r.type]} · ${r.days} gün</small>`], ['Şart', r => `${r.target}× <code class="k">${r.ev}</code>`], ['Ödül', r => r.reward + ' 🪙'], ['Simülasyon', r => r.sim ? `%${r.sim.rate} tamamlar · ${fmt(r.sim.cost)} 🪙` : '—']],
  fields: [{k: 'name', l: 'Görev adı', t: 'text', req: 1, min: 4, max: 40}, {k: 'type', l: 'Tür', t: 'sel', req: 1, o: [['gunluk', 'Günlük'], ['haftalik', 'Haftalık'], ['etkinlik', 'Etkinlik']]}, {k: 'ev', l: 'Olay şartı', t: 'sel', req: 1, o: YN_EVENTS}, {k: 'target', l: 'Hedef adet', t: 'num', req: 1, min: 1, max: 500}, {k: 'days', l: 'Süre (gün)', t: 'num', req: 1, min: 1, max: 60}, {k: 'reward', l: 'Ödül (coin)', t: 'num', req: 1, min: 10, max: 5000}],
  onSave: (r, s, o) => { if (o) { r.st = 'taslak'; r.sim = null; } },
  formNote: 'Düzenlenen görev taslağa döner ve yeniden simüle edilmelidir. Olay şartı yalnız şemada tanımlı olaylardan seçilebilir.',
  acts: {
    sim: {l: 'Simüle et', ic: '🧪', from: ['taslak'], to: 'simule', note: 'Son 30 günün olay dağılımıyla kaç oyuncunun tamamlayacağı ve toplam ödül maliyeti hesaplanır. Aylık görev ödül bütçesi 2.000.000 coin.', run: r => { const per = {level_complete: 6, high_score: 0.4, game_complete: 1.5, tournament_join: 0.2, daily_login: 1, friend_invite: 0.05, review_write: 0.1}[r.ev] || 1, exp = per * r.days, rate = Math.round(Math.min(0.95, Math.max(0.02, exp / r.target * 0.45)) * 100); r.sim = {rate, cost: Math.round(42000 * rate / 100 * r.reward * (30 / r.days))}; }},
    yayinla: {l: 'Yayınla', ic: '🚀', from: ['simule'], to: 'yayinda', chk: (r, s) => { const used = ynRes(s, 'gorev').filter(x => x.st === 'yayinda' && x.sim).reduce((a, x) => a + x.sim.cost, 0); return r.sim.cost + used > 2e6 ? `Aylık ödül bütçesi aşılır (${fmt(r.sim.cost + used)} / 2.000.000 coin). Ödülü veya hedefi düzenle` : ''; }},
    bitir: {l: 'Yayından kaldır', ic: '🏁', from: ['yayinda'], to: 'bitti', reason: 1}
  }};

/* ---- 260 Görev zincirleri ---- */
const ynChain = t => String(t || '').split('\n').map(l => l.trim()).filter(Boolean).map(l => { const m = l.match(/^([A-Za-z0-9_]+)\s*:\s*([^<]+?)\s*(?:<\s*(.*))?$/); if (!m) throw new Error('Satır biçimi hatalı: “' + l + '” (ör. B: İkinci adım < A)'); return {id: m[1], name: m[2], dep: (m[3] || '').split(',').map(x => x.trim()).filter(Boolean)}; });
YR.zincir = {name: 'Görev zincirleri', one: 'zincir', ic: '🔗', perm: 'oyunlas', pre: 'ZN', stDef: 'taslak',
  st: {taslak: ['📝 Taslak', 'closed'], test: ['🧪 Test edildi', 'open'], yayinda: ['▶️ Yayında', 'done']},
  seed: () => [{id: 'ZN-1', name: 'Pist Ustası', steps: 'A: İlk yarışını bitir\nB: 3 yarış kazan < A\nC: Drift pistinde rekor < B\nD: Turnuvaya katıl < B\nE: Pist Ustası rozeti < C, D', at: NOW - 40 * DAY, st: 'yayinda'}, {id: 'ZN-2', name: 'Bulmaca Yolculuğu', steps: 'A: 5 bulmaca çöz\nB: Zor seviyede bitir < A\nC: Günlük bulmaca serisi < B, D\nD: Arkadaşını davet et < C', at: NOW - 2 * DAY, st: 'taslak'}],
  cols: [['Zincir', r => `<b>${esc(r.name)}</b>`], ['Adım', r => { try { return ynChain(r.steps).length; } catch (e) { return '⚠️'; } }]],
  fields: [{k: 'name', l: 'Zincir adı', t: 'text', req: 1, min: 3, max: 40}, {k: 'steps', l: 'Adımlar (her satır: KİMLİK: ad < önkoşullar)', t: 'area', req: 1, rows: 6, code: 1, ph: 'A: İlk adım\nB: İkinci adım < A'}],
  validate: r => { const N = ynChain(r.steps); if (N.length < 2) throw new Error('Zincir en az 2 adım olmalı'); const ids = N.map(n => n.id); if (new Set(ids).size !== ids.length) throw new Error('Adım kimlikleri tekil olmalı'); N.forEach(n => n.dep.forEach(d => { if (!ids.includes(d)) throw new Error(`${n.id} adımının önkoşulu “${d}” tanımlı değil`); })); },
  onSave: (r, s, o) => { if (o) r.st = 'taslak'; },
  detail: r => { let N; try { N = ynChain(r.steps); } catch (e) { return `<p class="red">${esc(e.message)}</p>`; } const g = ynGraph(N.map(n => n.id), N.flatMap(n => n.dep.map(d => [d, n.id])), N.filter(n => !n.dep.length).map(n => n.id));
    return `<div class="dv-checks" style="flex-direction:column">${N.map(n => `<span>${g.unreachable.includes(n.id) ? '⛔' : '✅'} <b>${n.id}</b> <span>${esc(n.name)}</span>${n.dep.length ? ' <small class="muted notranslate">← ' + n.dep.join(', ') + '</small>' : ''}</span>`).join('')}</div>${g.cycles.length ? `<p class="red" style="font-weight:700">🔁 Döngü: ${esc(g.cycles[0])}</p>` : ''}${g.unreachable.length ? `<p class="red" style="font-weight:700">⛔ Erişilemeyen adım: ${g.unreachable.join(', ')}</p>` : ''}${!g.cycles.length && !g.unreachable.length ? '<p class="muted" style="font-weight:700">✅ Döngü yok, bütün adımlara erişilebiliyor.</p>' : ''}`; },
  acts: {
    test: {l: 'Zinciri test et', ic: '🧪', from: ['taslak'], to: 'test', chk: r => { const N = ynChain(r.steps), g = ynGraph(N.map(n => n.id), N.flatMap(n => n.dep.map(d => [d, n.id])), N.filter(n => !n.dep.length).map(n => n.id)); return !N.some(n => !n.dep.length) ? 'Başlangıç adımı yok (önkoşulsuz en az bir adım gerekli)' : g.cycles.length ? 'Döngü var: ' + g.cycles[0] : g.unreachable.length ? 'Erişilemeyen adımlar: ' + g.unreachable.join(', ') : ''; }},
    yayinla: {l: 'Yayınla', ic: '🚀', from: ['test'], to: 'yayinda'}
  }};

/* ---- 261 Rozetler ---- */
YR.rozet = {name: 'Rozetler', one: 'rozet', ic: '🏅', perm: 'oyunlas', pre: 'RZ', stDef: 'taslak',
  st: {taslak: ['📝 Taslak', 'closed'], yayinda: ['▶️ Yayında', 'done'], emekli: ['📦 Artık kazanılamaz', 'closed']},
  seed: () => [['🏎️', 'Pist Canavarı', 'n', '10 yarış kazan', 1840], ['🧩', 'Bulmaca Dehası', 'e', '100 bulmaca çöz', 620], ['🔥', 'Seri Oyuncu', 's', '7 gün üst üste giriş', 9210], ['👑', 'Turnuva Kralı', 'l', 'Bir turnuvayı 1. bitir', 48], ['🤝', 'Takım Ruhu', 's', 'Bir takıma katıl', 5120]].map((b, i) => ({id: 'RZ-' + (10 + i), ic: b[0], name: b[1], rar: b[2], rule: b[3], own: b[4], ver: 1, at: NOW - (200 - i * 20) * DAY, st: 'yayinda'})),
  cols: [['Rozet', r => `<b>${r.ic} ${esc(r.name)}</b>`], ['Nadirlik', r => `<span style="color:${YN_RAR[r.rar][1]};font-weight:800">${YN_RAR[r.rar][0]}</span>`], ['Kazanım şartı', r => esc(r.rule) + ' <small class="muted">v' + r.ver + '</small>'], ['Sahip', r => fmt(r.own)]],
  fields: [{k: 'ic', l: 'Görsel (emoji)', t: 'text', req: 1, max: 4}, {k: 'name', l: 'Rozet adı', t: 'text', req: 1, min: 3, max: 30}, {k: 'rar', l: 'Nadirlik', t: 'sel', req: 1, o: Object.entries(YN_RAR).map(([k, v]) => [k, v[0]])}, {k: 'rule', l: 'Kazanım şartı', t: 'text', req: 1, min: 5, max: 80}],
  onSave: (r, s, o) => { if (!o) { r.own = 0; r.ver = 1; } else if (o.rule !== r.rule) r.ver = o.ver + 1; },
  formNote: 'Şart değişirse kural sürümü artar; rozeti önceki sürümle kazanmış oyuncuların sahipliği korunur.',
  detail: r => `<p class="muted" style="font-weight:700">🔒 ${fmt(r.own)} oyuncunun sahiplik kaydı korunur; şart değişikliği yalnız yeni kazanımlara uygulanır.</p>`,
  acts: {yayinla: {l: 'Yayınla', ic: '🚀', from: ['taslak'], to: 'yayinda'}, emekli: {l: 'Kazanıma kapat', ic: '📦', from: ['yayinda'], to: 'emekli', reason: 1, note: 'Rozet koleksiyonlarda kalır; yeni oyuncular kazanamaz.'}}};

/* ---- 262 Başarılar ---- */
YR.basari = {name: 'Başarılar', one: 'başarı', ic: '🏆', perm: 'oyunlas', pre: 'BS', stDef: 'taslak',
  st: {taslak: ['📝 Taslak', 'closed'], test: ['🧪 Test geçti', 'open'], aktif: ['▶️ Aktif', 'done']},
  seed: () => [['İlk Adım', 'game_complete', 1, 50], ['Maratoncu', 'level_complete', 500, 800], ['Sosyal Kelebek', 'friend_invite', 5, 300], ['Eleştirmen', 'review_write', 10, 150]].map((a, i) => ({id: 'BS-' + (10 + i), name: a[0], ev: a[1], th: a[2], xp: a[3], at: NOW - (100 - i * 10) * DAY, st: i === 3 ? 'taslak' : 'aktif'})),
  cols: [['Başarı', r => `<b>${esc(r.name)}</b>`], ['Koşul', r => `${fmt(r.th)}× <code class="k">${r.ev}</code>`], ['Ödül', r => '+' + r.xp + ' XP'], ['Test', r => r.tst ? esc(r.tst) : '—']],
  fields: [{k: 'name', l: 'Başarı adı', t: 'text', req: 1, min: 3, max: 30}, {k: 'ev', l: 'Olay', t: 'sel', req: 1, o: YN_EVENTS}, {k: 'th', l: 'Eşik (adet)', t: 'num', req: 1, min: 1, max: 10000}, {k: 'xp', l: 'Ödül XP', t: 'num', req: 1, min: 10, max: 2000}],
  onSave: (r, s, o) => { if (o) { r.st = 'taslak'; r.tst = ''; } },
  acts: {
    test: {l: 'Test olaylarıyla doğrula', ic: '🧪', from: ['taslak'], inp: [{k: 'n', l: 'Gönderilecek test olayı sayısı', t: 'num', req: 1, min: 1, max: 20000, def: 10}], note: 'Koşul motoru, eşiğin bir eksiğinde tetiklenmemeli, eşikte bir kez tetiklenmelidir.',
      run: (r, s, i) => { const ok = i.n >= r.th; r.tst = `${i.n} olay → ${ok ? '1 kez tetiklendi ✅' : 'tetiklenmedi (eşik ' + r.th + ')'}`; if (ok) r.st = 'test'; }},
    aktif: {l: 'Etkinleştir', ic: '▶️', from: ['test'], to: 'aktif'}
  }};

/* ---- 263 Kupalar ---- */
YR.kupa = {name: 'Kupalar', one: 'kupa', ic: '🏆', perm: 'rekabet', pre: 'KP', stDef: 'tanimli',
  st: {tanimli: ['📝 Tanımlı', 'open'], verildi: ['🏆 Verildi', 'done']},
  seed: () => [['Kış Kupası', 'altin', 'TR-901'], ['Kış Kupası', 'gumus', 'TR-901'], ['Hızlı Parmaklar', 'altin', 'TR-902'], ['Bahar Şampiyonası', 'altin', 'TR-903']].map((k, i) => ({id: 'KP-' + (1 + i), name: k[0], tier: k[1], tour: k[2], at: NOW - (20 - i) * DAY, st: i === 0 ? 'verildi' : 'tanimli', to: i === 0 ? 'TurboTR' : ''})),
  cols: [['Kupa', r => `<b>${({altin: '🥇', gumus: '🥈', bronz: '🥉'})[r.tier]} ${esc(r.name)}</b>`], ['Turnuva', r => { const t = ynRow1('turnuva', r.tour); return t ? esc(t.name) + ' ' + ynPill(YR.turnuva.st, t.st) : esc(r.tour); }], ['Sahibi', r => esc(r.to || '—')]],
  fields: [{k: 'name', l: 'Kupa adı', t: 'text', req: 1, min: 3, max: 40}, {k: 'tier', l: 'Derece', t: 'sel', req: 1, o: [['altin', '🥇 Altın (1.)'], ['gumus', '🥈 Gümüş (2.)'], ['bronz', '🥉 Bronz (3.)']]}, {k: 'tour', l: 'Turnuva', t: 'sel', req: 1, o: () => ynRes(YN, 'turnuva').map(t => [t.id, t.name])}],
  acts: {ver: {l: 'Sonuçla eşleştir ve ver', ic: '🏆', from: ['tanimli'], to: 'verildi', chk: (r, s) => { const t = ynRow(s, 'turnuva', r.tour); return !t ? 'Turnuva bulunamadı' : t.st !== 'kesin' ? 'Turnuva sonucu kesinleşmemiş (itiraz ve hile incelemesi sürüyor); kupa verilemez' : ''; }, run: (r, s) => { const t = ynRow(s, 'turnuva', r.tour); r.to = t.top[{altin: 0, gumus: 1, bronz: 2}[r.tier]]; }}}};

/* ---- 264 Pasaport damgaları ---- */
YR.pasaport = {name: 'Pasaport damgaları', one: 'damga', ic: '🛂', perm: 'oyunlas', pre: 'DM', stDef: 'yayinda',
  st: {yayinda: ['▶️ Yayında', 'done'], kapali: ['📦 Kapalı', 'closed']},
  seed: () => YN_CATS().slice(0, 8).map((c, i) => ({id: 'DM-' + (10 + i), ic: (GAMES.find(g => g.g === c) || {e: '🎮'}).e, name: c + ' Gezgini', cat: c, cond: '3 farklı ' + c.toLowerCase() + ' oyunu bitir', ver: 1, holders: 800 + i * 431, at: NOW - 120 * DAY, st: 'yayinda'})),
  cols: [['Damga', r => `<b>${r.ic} ${esc(r.name)}</b>`], ['Kategori', r => esc(r.cat)], ['Koşul', r => esc(r.cond) + ' <small class="muted">v' + r.ver + '</small>'], ['Sahip', r => fmt(r.holders)]],
  fields: [{k: 'ic', l: 'Simge', t: 'text', req: 1, max: 4}, {k: 'name', l: 'Damga adı', t: 'text', req: 1, min: 3, max: 30}, {k: 'cat', l: 'Kategori', t: 'sel', req: 1, o: YN_CATS}, {k: 'cond', l: 'Kazanım koşulu', t: 'text', req: 1, min: 5, max: 80}],
  onSave: (r, s, o) => { if (!o) { r.holders = 0; r.ver = 1; } else if (o.cond !== r.cond) r.ver = o.ver + 1; },
  formNote: 'Koşul değişikliği yeni sürüm olarak kaydedilir; mevcut damgalar oyuncuların pasaportunda kalır.',
  acts: {kapat: {l: 'Setten çıkar', ic: '📦', from: ['yayinda'], to: 'kapali', reason: 1}, ac: {l: 'Yeniden aç', ic: '▶️', from: ['kapali'], to: 'yayinda'}}};

/* ---- 265 Koleksiyonlar ---- */
YR.koleksiyon = {name: 'Koleksiyon setleri', one: 'set', ic: '🧩', perm: 'oyunlas', pre: 'KS', stDef: 'taslak',
  st: {taslak: ['📝 Taslak', 'closed'], test: ['🧪 Test geçti', 'open'], yayinda: ['▶️ Yayında', 'done']},
  seed: () => [['Hız Efsaneleri', 8, 'G-1,G-4,G-9', 'Altın direksiyon çerçevesi'], ['Antik Bulmacalar', 6, 'G-3,G-6', 'Firavun avatarı'], ['Uzay Kâşifi', 10, 'G-12', 'Galaksi teması']].map((k, i) => ({id: 'KS-' + (1 + i), name: k[0], pcs: k[1], src: k[2], reward: k[3], at: NOW - (50 - i * 10) * DAY, st: i === 2 ? 'taslak' : 'yayinda'})),
  cols: [['Set', r => `<b>${esc(r.name)}</b>`], ['Parça', r => r.pcs], ['Kaynak oyun', r => r.src.split(',').map(g => { const x = ynRow1('oyun', g.trim()); return x ? x.ic : '❔'; }).join(' ')], ['Ödül', r => esc(r.reward)], ['Test', r => r.tst ? esc(r.tst) : '—']],
  fields: [{k: 'name', l: 'Set adı', t: 'text', req: 1, min: 3, max: 40}, {k: 'pcs', l: 'Parça sayısı', t: 'num', req: 1, min: 3, max: 30}, {k: 'src', l: 'Kaynak oyunlar (kimlik, virgülle)', t: 'text', req: 1, ph: 'G-1,G-4'}, {k: 'reward', l: 'Set ödülü', t: 'text', req: 1, min: 3, max: 60}],
  validate: (r, s) => { r.src.split(',').map(x => x.trim()).forEach(g => { if (!ynHas(s, 'oyun', g)) throw new Error(`Kaynak oyun “${g}” bulunamadı`); }); },
  onSave: (r, s, o) => { if (o) { r.st = 'taslak'; r.tst = ''; } },
  acts: {
    test: {l: 'Dağıtımı test et', ic: '🧪', from: ['taslak'], to: 'test', note: 'Her parçanın en az bir yayındaki oyundan düşebildiği ve ödülün başka bir sette kullanılmadığı kontrol edilir.',
      chk: (r, s) => { const src = r.src.split(',').map(x => ynRow(s, 'oyun', x.trim())); if (src.some(g => !g || g.st !== 'yayinda')) return 'Kaynak oyunlardan biri yayında değil; parçalar düşmez'; if (r.pcs > src.length * 6) return `Bir oyundan en fazla 6 parça düşer; ${r.pcs} parça için en az ${Math.ceil(r.pcs / 6)} kaynak oyun gerekli`; if (ynRes(s, 'koleksiyon').some(x => x.id !== r.id && x.reward.toLowerCase() === r.reward.toLowerCase())) return 'Bu ödül başka bir sette veriliyor; set ödülü tekil olmalı'; return ''; },
      run: r => { r.tst = 'Ortalama tamamlama ' + Math.round(r.pcs * 2.4) + ' oyun · ödül tekil ✅'; }},
    yayinla: {l: 'Yayınla', ic: '🚀', from: ['test'], to: 'yayinda'}
  }};

/* ---- 266/267 Bölgeler ---- */
YR.bolge = {name: 'Bölgeler', one: 'bölge', ic: '🏝️', perm: 'dunya', pre: 'BL', stDef: 'taslak',
  st: {yayinda: ['▶️ Yayında', 'done'], taslak: ['📝 Taslak', 'closed'], gizli: ['🔒 Gizli bölge', 'open']},
  seed: () => [['Başlangıç Vadisi', '🌱 Çayır', '', 'Hesap aç', 'G-1,G-3'], ['Hız Kanyonu', '🏜️ Çöl', 'BL-1', 'Seviye 5', 'G-1,G-4'], ['Bulmaca Ormanı', '🌲 Orman', 'BL-1', 'Seviye 5', 'G-3,G-6'], ['Kristal Mağara', '💎 Mağara', 'BL-2,BL-3', 'Seviye 15 + 3 rozet', 'G-9'], ['Gökyüzü Adası', '☁️ Bulut', 'BL-4', 'Seviye 25', 'G-12'], ['Gizli Laboratuvar', '🧪 Gizli', 'BL-4', 'Gizli görev zinciri', 'G-15']].map((b, i) => ({id: 'BL-' + (i + 1), name: b[0], theme: b[1], pre: b[2], cond: b[3], games: b[4], at: NOW - (300 - i * 30) * DAY, st: i === 5 ? 'gizli' : 'yayinda'})),
  cols: [['Bölge', r => `<b>${esc(r.name)}</b><br><small class="muted">${esc(r.theme)}</small>`], ['Ön koşul bölge', r => r.pre ? r.pre.split(',').map(p => esc((ynRow1('bolge', p.trim()) || {name: p}).name)).join(', ') : '— (başlangıç)'], ['Açılma şartı', r => esc(r.cond)], ['Oyunlar', r => r.games.split(',').map(g => { const x = ynRow1('oyun', g.trim()); return x ? `<span title="${esc(x.name)}"${x.st !== 'yayinda' ? ' style="opacity:.4"' : ''}>${x.ic}</span>` : '❔'; }).join(' ')]],
  fields: [{k: 'name', l: 'Bölge adı', t: 'text', req: 1, min: 3, max: 30}, {k: 'theme', l: 'Tema', t: 'text', req: 1, max: 30}, {k: 'pre', l: 'Ön koşul bölgeler (kimlik, virgülle; boş = başlangıç)', t: 'text', ph: 'BL-1,BL-2'}, {k: 'cond', l: 'Açılma şartı', t: 'text', req: 1, max: 60}, {k: 'games', l: 'Oyunlar (kimlik, virgülle)', t: 'text', req: 1, ph: 'G-1,G-3'}],
  validate: (r, s) => { const L = ynRes(s, 'bolge').filter(b => b.id !== r.id).concat(Object.assign({}, r, {id: r.id || '__yeni'}));
    String(r.pre || '').split(',').map(x => x.trim()).filter(Boolean).forEach(p => { if (!ynHas(s, 'bolge', p)) throw new Error(`Ön koşul bölge “${p}” yok`); if (p === r.id) throw new Error('Bölge kendisinin ön koşulu olamaz'); });
    r.games.split(',').map(x => x.trim()).forEach(g => { const x = ynRow(s, 'oyun', g); if (!x) throw new Error(`Oyun “${g}” bulunamadı`); if (x.st !== 'yayinda') throw new Error(`“${x.name}” yayında değil; bölgeye yayındaki oyunlar eklenebilir`); });
    const g = ynGraph(L.map(b => b.id), L.flatMap(b => String(b.pre || '').split(',').map(x => x.trim()).filter(Boolean).map(p => [p, b.id])), L.filter(b => !b.pre).map(b => b.id)); if (g.cycles.length) throw new Error('Ön koşullar döngü oluşturuyor: ' + g.cycles[0]); },
  acts: {yayinla: {l: 'Yayınla', ic: '🚀', from: ['taslak'], to: 'yayinda'}, gizle: {l: 'Gizli bölge yap', ic: '🔒', from: ['yayinda'], to: 'gizli'}, ac: {l: 'Herkese aç', ic: '▶️', from: ['gizli'], to: 'yayinda'}}};

/* ---- 268 Binalar ---- */
YR.bina = {name: 'Bina türleri', one: 'bina', ic: '🏗️', perm: 'dunya', pre: 'BN', stDef: 'taslak',
  st: {yayinda: ['▶️ Yayında', 'done'], taslak: ['📝 Taslak', 'closed']},
  seed: () => Object.entries(BLD).slice(0, 8).map(([k, b], i) => ({id: 'BN-' + (i + 1), name: b[1] + ' ' + b[0], max: b[7] || 5, cost: (b[3] && b[3].coin) || 200, grow: 1.6 + (i % 3) * 0.2, time: 10 + i * 15, used: Math.min(b[7] || 5, 2 + (i % 4)), at: NOW - 200 * DAY, st: 'yayinda'})),
  cols: [['Bina', r => `<b>${esc(r.name)}</b>`], ['Seviye', r => '1–' + r.max], ['Maliyet', r => fmt(r.cost) + ' → ' + fmt(Math.round(r.cost * Math.pow(r.grow, r.max - 1))) + ' 🪙'], ['Süre', r => r.time + ' dk → ' + Math.round(r.time * Math.pow(1.5, r.max - 1)) + ' dk'], ['Oyuncularda en yüksek', r => 'Sv. ' + r.used]],
  fields: [{k: 'name', l: 'Bina adı', t: 'text', req: 1, min: 3, max: 30}, {k: 'max', l: 'En yüksek seviye', t: 'num', req: 1, min: 1, max: 20}, {k: 'cost', l: 'Seviye 1 maliyeti (coin)', t: 'num', req: 1, min: 50, max: 100000}, {k: 'grow', l: 'Seviye başına maliyet çarpanı', t: 'num', req: 1, min: 1.1, max: 2.5, step: 0.1}, {k: 'time', l: 'Seviye 1 süresi (dk)', t: 'num', req: 1, min: 1, max: 1440}],
  validate: (r, s, o) => { if (o && r.max < (o.used || 0)) throw new Error(`Oyuncuların dünyasında seviye ${o.used} bina var; en yüksek seviye bunun altına inemez`); const top = r.cost * Math.pow(r.grow, r.max - 1); if (top > 500000) throw new Error(`Son seviye maliyeti ${fmt(Math.round(top))} coin; ekonomi dengesi için 500.000 coin sınırını aşıyor`); },
  onSave: (r, s, o) => { if (!o) r.used = 0; },
  detail: r => `<table class="table"><thead><tr><th>Seviye</th><th>Maliyet</th><th>Süre</th></tr></thead><tbody>${Array.from({length: r.max}, (_, i) => `<tr><td>${i + 1}</td><td>${fmt(Math.round(r.cost * Math.pow(r.grow, i)))} 🪙</td><td>${Math.round(r.time * Math.pow(1.5, i))} dk</td></tr>`).join('')}</tbody></table>`,
  acts: {yayinla: {l: 'Yayınla', ic: '🚀', from: ['taslak'], to: 'yayinda'}}};

/* ---- 269 Sanal ekonomi kuralları ---- */
YR.eko = {name: 'Ekonomi kuralları', one: 'kural', ic: '🪙', perm: 'ekonomi', pre: 'EK', stDef: 'taslak',
  st: {aktif: ['▶️ Yürürlükte', 'done'], taslak: ['📝 Taslak', 'closed'], onayda: ['⏳ Onayda', 'wait']},
  seed: () => [['Bölüm ödülleri', 'kaynak', 38, 400], ['Günlük giriş hediyesi', 'kaynak', 9, 50], ['Görev ödülleri', 'kaynak', 22, 300], ['Turnuva ödülleri', 'kaynak', 6, 2000], ['Reklam izleme ödülü', 'kaynak', 5, 150], ['Mağaza alışverişi', 'harcama', 46, 0], ['Bina inşaatı', 'harcama', 21, 0], ['Turnuva giriş ücreti', 'harcama', 7, 0]].map((x, i) => ({id: 'EK-' + (i + 1), name: x[0], type: x[1], per: x[2], cap: x[3], at: NOW - 90 * DAY, st: 'aktif'})),
  cols: [['Kalem', r => `<b>${r.type === 'kaynak' ? '⬆️' : '⬇️'} ${esc(r.name)}</b>`], ['Tür', r => r.type === 'kaynak' ? 'Para üretimi' : 'Para tüketimi'], ['Oyuncu başına / gün', r => (r.type === 'kaynak' ? '+' : '−') + r.per + ' 🪙'], ['Günlük sınır', r => r.cap ? r.cap + ' 🪙' : '—']],
  fields: [{k: 'name', l: 'Kalem', t: 'text', req: 1, min: 3, max: 40}, {k: 'type', l: 'Tür', t: 'sel', req: 1, o: [['kaynak', 'Para üretimi (kaynak)'], ['harcama', 'Para tüketimi (harcama)']]}, {k: 'per', l: 'Ortalama oyuncu başına günlük (coin)', t: 'num', req: 1, min: 0, max: 5000}, {k: 'cap', l: 'Günlük sınır (coin, 0 = yok)', t: 'num', req: 1, min: 0, max: 10000}],
  onSave: (r, s, o) => { if (o && o.st === 'aktif') r.st = 'taslak'; },
  formNote: 'Değişiklik taslak olarak kaydedilir; yürürlüğe girmesi için simülasyon ve ikinci bir yetkilinin onayı gerekir.',
  acts: {aktif: {l: 'Yürürlüğe al', ic: '✅', from: ['taslak'], to: 'aktif', dual: 1, reason: 1, chk: (r, s) => { const net = ynEkoNet(s); return net > 40 ? `Simülasyonda net para üretimi oyuncu başına günde +${net} coin; enflasyon sınırı (+40) aşılıyor` : ''; }}}};
const ynEkoNet = (s = YN) => ynRes(s, 'eko').filter(r => r.st !== 'onayda').reduce((a, r) => a + (r.type === 'kaynak' ? 1 : -1) * r.per, 0);

/* ---- 270 Sanal para işlem kayıtları ---- */
const YN_SRC = {oyun: '🎮 Oyun ödülü', gorev: '🎯 Görev', magaza: '🛒 Mağaza', turnuva: '🏆 Turnuva', reklam: '📺 Reklam ödülü', bina: '🏗️ İnşaat', duzeltme: '🛠️ Düzeltme', ters: '↩️ Ters kayıt'};
YR.islem = {name: 'İşlem defteri', one: 'işlem', ic: '📒', perm: 'ekonomi', create: false, edit: false,
  st: {normal: ['✔ Kayıtlı', 'done'], ters: ['↩️ Ters kayıtla düzeltildi', 'closed'], duzeltme: ['🛠️ Düzeltme', 'open']},
  seed: () => ynSeed(140, 'islem', (r, i) => { const src = ynSt(r, [['oyun', 40], ['gorev', 18], ['magaza', 20], ['turnuva', 6], ['reklam', 8], ['bina', 8]]), neg = ['magaza', 'bina'].includes(src) || (src === 'turnuva' && r() < 0.5); return {id: 'TX-' + (900000 + i * 7), acct: 'U-' + (10001 + Math.floor(r() * 64)), src, amt: (neg ? -1 : 1) * Math.round((src === 'magaza' ? 200 + r() * 2400 : src === 'turnuva' ? 100 + r() * 900 : 10 + r() * 240)), ref: src === 'magaza' ? 'SP-' + Math.floor(40000 + r() * 9999) : src === 'turnuva' ? 'TR-90' + (1 + Math.floor(r() * 3)) : '', at: NOW - i * 0.21 * DAY, st: 'normal'}; }),
  search: r => r.acct + ' ' + r.ref + ' ' + r.src,
  xf: [['src', 'Kaynak', () => Object.entries(YN_SRC)]],
  cols: [['Hesap', r => `<a href="uye-detay.html?id=${r.acct}" style="color:var(--cyan)">${r.acct}</a>`], ['Kaynak', r => YN_SRC[r.src] || r.src], ['Miktar', r => `<b style="color:${r.amt < 0 ? 'var(--red)' : 'var(--green)'}">${r.amt > 0 ? '+' : ''}${fmt(r.amt)} 🪙</b>`], ['Referans', r => esc(r.ref || '—')], ['Zaman', r => fmtDT(r.at)]],
  detail: r => r.rev ? `<p class="muted" style="font-weight:700">↩️ Ters kayıt: ${r.rev}</p>` : r.of ? `<p class="muted" style="font-weight:700">Düzeltilen işlem: ${r.of}</p>` : '<p class="muted" style="font-weight:700">🔒 Defter kayıtları silinmez veya değiştirilmez. Hata, ters kayıtla düzeltilir.</p>',
  acts: {ters: {l: 'Ters kayıt başlat', ic: '↩️', red: 1, perm: 'finans', from: ['normal'], to: 'ters', dual: 1, reason: 1, note: 'Aynı tutarda karşı yönlü yeni bir kayıt eklenir; asıl kayıt silinmez.', run: (r, s) => { const id = ynNid(s, 'TX'); ynRes(s, 'islem').unshift({id, acct: r.acct, src: 'ters', amt: -r.amt, ref: 'Ters: ' + r.id, of: r.id, at: Date.now(), st: 'duzeltme'}); r.rev = id; const u = ynRow(s, 'uye', r.acct); if (u) u.coin = Math.max(0, u.coin - r.amt); }}}};

/* ---- 271 Mağaza ürünleri ---- */
YR.urun = {name: 'Mağaza ürünleri', one: 'ürün', ic: '🛒', perm: 'ekonomi', pre: 'UR', stDef: 'taslak',
  st: {yayinda: ['▶️ Satışta', 'done'], taslak: ['📝 Taslak', 'closed'], kaldirildi: ['⏹️ Satıştan çekildi', 'closed']},
  seed: () => [['🏎️ Turbo Kask', 'Kostüm', 1200, 0, 'herkes'], ['🎨 Neon Tema', 'Tema', 800, 0, 'herkes'], ['👑 Altın Çerçeve', 'Çerçeve', 2500, 500, 'premium'], ['⚡ XP Takviyesi (1 sa)', 'Takviye', 300, 0, 'herkes'], ['🐉 Ejder Evcil', 'Evcil', 5000, 100, '13'], ['🎁 Başlangıç Paketi', 'Paket', 1500, 0, 'herkes']].map((p, i) => ({id: 'UR-' + (10 + i), name: p[0], cat: p[1], price: p[2], stock: p[3], elig: p[4], sold: 120 + i * 97, at: NOW - (100 - i) * DAY, st: 'yayinda', ph: []})),
  search: r => r.name + ' ' + r.cat,
  cols: [['Ürün', r => `<b>${esc(r.name)}</b><br><small class="muted">${esc(r.cat)}</small>`], ['Fiyat', r => fmt(r.price) + ' 🪙' + (r.ph && r.ph.length ? `<br><small class="muted">önceki ${fmt(r.ph[0].p)}</small>` : '')], ['Stok', r => r.stock ? fmt(r.stock) : '∞'], ['Uygunluk', r => ({herkes: 'Herkes', premium: '⭐ Premium', '13': '13+'})[r.elig]], ['Satış', r => fmt(r.sold)]],
  fields: [{k: 'name', l: 'Ürün adı', t: 'text', req: 1, min: 3, max: 40}, {k: 'cat', l: 'Kategori', t: 'sel', req: 1, o: ['Kostüm', 'Tema', 'Çerçeve', 'Takviye', 'Evcil', 'Paket']}, {k: 'price', l: 'Fiyat (coin)', t: 'num', req: 1, min: 10, max: 100000}, {k: 'stock', l: 'Stok (0 = sınırsız)', t: 'num', req: 1, min: 0, max: 1e6}, {k: 'elig', l: 'Uygunluk', t: 'sel', req: 1, o: [['herkes', 'Herkes'], ['premium', 'Yalnız Premium'], ['13', '13 yaş ve üstü']]}],
  onSave: (r, s, o) => { if (!o) { r.sold = 0; r.ph = []; } else if (o.price !== r.price) { r.ph = [{p: o.price, until: Date.now()}].concat(o.ph || []).slice(0, 5); } },
  formNote: 'Fiyat değişikliği yalnız yeni satın almalara uygulanır; geçmiş siparişlerdeki fiyat ve oyuncuların sahipliği korunur.',
  acts: {yayinla: {l: 'Satışa aç', ic: '▶️', from: ['taslak', 'kaldirildi'], to: 'yayinda'}, kaldir: {l: 'Satıştan çek', ic: '⏹️', from: ['yayinda'], to: 'kaldirildi', reason: 1, note: 'Satın almış oyuncuların ürünü envanterlerinde kalır.'}}};

/* ---- 272 Premium paketler ---- */
YR.premium = {name: 'Premium paketler', one: 'paket', ic: '⭐', perm: 'finans', pre: 'PR', stDef: 'taslak',
  st: {satista: ['▶️ Satışta', 'done'], taslak: ['📝 Taslak', 'closed'], kapali: ['⏹️ Yeni satışa kapalı', 'closed']},
  seed: () => [['Aylık Premium', 1, 59.99, 'Reklamsız, aylık 1.000 coin, özel çerçeve', 18420], ['3 Aylık Premium', 3, 159.99, 'Aylık paket + %10 mağaza indirimi', 6310], ['Yıllık Premium', 12, 549.99, 'Tüm haklar + yıllık rozet', 4120]].map((p, i) => ({id: 'PR-' + (1 + i), name: p[0], months: p[1], price: p[2], rights: p[3], subs: p[4], at: NOW - 300 * DAY, st: 'satista'})),
  cols: [['Paket', r => `<b>${esc(r.name)}</b>`], ['Süre', r => r.months + ' ay'], ['Fiyat', r => ynTL(r.price) + (r.old ? `<br><small class="muted">mevcut aboneler: ${ynTL(r.old)}</small>` : '')], ['Haklar', r => esc(r.rights)], ['Aktif abone', r => fmt(r.subs)]],
  fields: [{k: 'name', l: 'Paket adı', t: 'text', req: 1, min: 3, max: 30}, {k: 'months', l: 'Süre (ay)', t: 'num', req: 1, min: 1, max: 24}, {k: 'price', l: 'Fiyat (₺)', t: 'num', req: 1, min: 9.99, max: 5000, step: 0.01}, {k: 'rights', l: 'Haklar', t: 'text', req: 1, min: 10, max: 120}],
  onSave: (r, s, o) => { if (!o) r.subs = 0; else if (r.price > o.price && o.subs) { r.old = r.old || o.price; r.consent = o.subs; } },
  formNote: 'Mevcut abonelikler kendi koşullarıyla devam eder. Fiyat artışı, mevcut abonelere ancak yenilemeden önce açık onay vermeleri hâlinde uygulanır.',
  detail: r => r.consent ? `<div class="note">📨 ${fmt(r.consent)} aboneye yeni fiyat bildirildi. Onay vermeyenlerin aboneliği yenileme tarihinde eski fiyatla biter, otomatik zam uygulanmaz.</div>` : '',
  acts: {sat: {l: 'Satışa aç', ic: '▶️', from: ['taslak', 'kapali'], to: 'satista'}, kapat: {l: 'Yeni satışa kapat', ic: '⏹️', from: ['satista'], to: 'kapali', reason: 1, note: 'Mevcut aboneler sürelerinin sonuna kadar haklarını kullanır.'}}};

/* ---- 273 Ödemeler ---- */
YR.odeme = {name: 'Siparişler', one: 'sipariş', ic: '💳', perm: 'finans', create: false, edit: false,
  st: {odendi: ['✅ Ödendi', 'done'], bekliyor: ['⏳ Sağlayıcı bildirimi bekleniyor', 'wait'], supheli: ['⚠️ Çift ödeme şüphesi', 'down'], iade: ['↩️ İade edildi', 'closed']},
  seed: () => ynSeed(36, 'odeme', (r, i) => { const u = 'U-' + (10001 + Math.floor(r() * 64)), amt = ynPick(r, [24.99, 59.99, 99.99, 159.99, 249.99]); return {id: 'SP-' + (48200 + i), user: u, item: amt === 59.99 ? 'Aylık Premium' : amt === 159.99 ? '3 Aylık Premium' : fmt(Math.round(amt * 40)) + ' coin', amt, prov: ynPick(r, ['iyzico', 'PayTR', 'Stripe']), ptx: 'pi_' + Math.floor(r() * 1e9).toString(36), sig: r() > 0.05, at: NOW - i * 0.6 * DAY - r() * DAY, rec: i > 6, st: i === 2 ? 'bekliyor' : 'odendi'}; }).concat([{id: 'SP-48999', user: 'U-10007', item: '3 Aylık Premium', amt: 159.99, prov: 'iyzico', ptx: 'pi_dupl01', sig: true, at: NOW - 0.3 * DAY, rec: false, st: 'supheli', dup: 'SP-48998'}, {id: 'SP-48998', user: 'U-10007', item: '3 Aylık Premium', amt: 159.99, prov: 'iyzico', ptx: 'pi_dupl00', sig: true, at: NOW - 0.3 * DAY - 40e3, rec: false, st: 'odendi'}]),
  search: r => r.user + ' ' + r.ptx + ' ' + r.item,
  cols: [['Sipariş', r => `<b>${esc(r.item)}</b><br><small class="muted">${r.user}</small>`], ['Tutar', r => ynTL(r.amt)], ['Sağlayıcı', r => `${r.prov}<br><code class="k">${r.ptx}</code>`], ['İmza', r => r.sig ? '🔏 Doğrulandı' : '<span class="red">✖ Geçersiz imza</span>'], ['Mutabakat', r => r.rec ? '✅' : '—'], ['Zaman', r => fmtDT(r.at)]],
  detail: r => r.dup ? `<div class="note">⚠️ Aynı hesap ${r.dup} siparişiyle 40 saniye içinde aynı tutarı ödedi. Biri iade edilmeli.</div>` : '',
  acts: {
    mutabakat: {l: 'Mutabakat yap', ic: '⚖️', from: ['odendi', 'supheli'], show: r => !r.rec, chk: r => !r.sig ? 'Sağlayıcı bildirimi imzası doğrulanamadı; sağlayıcı panelinden işlem kimliğini kontrol et' : '', run: r => { r.rec = true; }},
    iade: {l: 'İade başlat', ic: '↩️', red: 1, from: ['odendi', 'supheli'], to: 'iade', dual: 1, reason: 1, note: 'İade sağlayıcıya gönderilir; ikinci yetkili onaylayınca işlenir. Sipariş kaydı silinmez.', chk: r => !r.sig ? 'İmzası doğrulanmamış sipariş iade edilemez' : ''},
    dogrula: {l: 'Bildirimi doğrula', ic: '🔏', from: ['bekliyor'], to: 'odendi', note: 'Sağlayıcıdan imzalı ödeme bildirimi alındı olarak işaretlenir.', run: r => { r.sig = true; }}
  }};

/* ---- 274 Turnuvalar ---- */
YR.turnuva = {name: 'Turnuvalar', one: 'turnuva', ic: '🏆', perm: 'rekabet', pre: 'TR', stDef: 'taslak',
  st: {taslak: ['📝 Taslak', 'closed'], kayit: ['📝 Kayıt açık', 'open'], devam: ['▶️ Sürüyor', 'done'], inceleme: ['⏳ Sonuç incelemesi', 'wait'], kesin: ['🏁 Kesinleşti', 'closed']},
  seed: () => [['Kış Kupası', 'eleme', 512, 'TurboTR,RaceMaster,SpeedX', 'kesin', 0, 1], ['Hızlı Parmaklar', 'puan', 1840, 'PixelQueen,DriftQueen,NightWolf', 'inceleme', 2, 0], ['Bahar Şampiyonası', 'eleme', 256, '', 'kayit', 0, 0], ['Gece Ligi', 'puan', 930, '', 'devam', 0, 0]].map((t, i) => ({id: 'TR-90' + (i + 1), name: t[0], fmt: t[1], reg: t[2], top: t[3] ? t[3].split(',') : [], prize: [20000, 8000, 15000, 5000][i], appeals: t[5], cheat: !!t[6], rules: 'v' + (2 + i % 2), at: NOW - (30 - i * 5) * DAY, st: t[4]})),
  cols: [['Turnuva', r => `<b>${esc(r.name)}</b><br><small class="muted">${r.fmt === 'eleme' ? 'Eleme' : 'Puan tablosu'} · kurallar ${r.rules}</small>`], ['Kayıt', r => fmt(r.reg)], ['Ödül havuzu', r => fmt(r.prize) + ' 🪙'], ['İtiraz', r => r.appeals ? `<span class="gold">${r.appeals} açık</span>` : '0'], ['Hile incelemesi', r => r.cheat ? '✅ Tamam' : '⏳']],
  fields: [{k: 'name', l: 'Turnuva adı', t: 'text', req: 1, min: 4, max: 40}, {k: 'fmt', l: 'Format', t: 'sel', req: 1, o: [['eleme', 'Eleme'], ['puan', 'Puan tablosu']]}, {k: 'prize', l: 'Ödül havuzu (coin)', t: 'num', req: 1, min: 0, max: 1e6}],
  onSave: (r, s, o) => { if (!o) { r.reg = 0; r.top = []; r.appeals = 0; r.cheat = false; r.rules = 'v1'; } else if (o.st !== 'taslak') r.rules = 'v' + (parseInt(o.rules.slice(1)) + 1); },
  acts: {
    yayinla: {l: 'Yayınla (kayıt aç)', ic: '📢', from: ['taslak'], to: 'kayit'},
    basla: {l: 'Başlat', ic: '▶️', from: ['kayit'], to: 'devam', chk: r => r.reg < 8 ? 'En az 8 kayıt gerekli' : ''},
    bitir: {l: 'Bitir ve incelemeye al', ic: '⏹️', from: ['devam'], to: 'inceleme', run: r => { r.top = r.top.length ? r.top : LNAMES.slice(3, 6); r.appeals = 1; }},
    itiraz: {l: 'İtirazları sonuçlandır', ic: '⚖️', from: ['inceleme'], reason: 1, show: r => r.appeals > 0, run: r => { r.appeals = 0; }},
    hile: {l: 'Hile incelemesini tamamla', ic: '🛡️', perm: 'guvenlik', from: ['inceleme'], show: r => !r.cheat, chk: (r, s) => ynRes(s, 'hile').some(h => h.tour === r.id && h.st === 'sinyal') ? 'Bu turnuvada incelenmemiş hile sinyali var (Hile tespit merkezi)' : '', run: r => { r.cheat = true; }},
    kesinles: {l: 'Sonucu onayla', ic: '🏁', from: ['inceleme'], to: 'kesin', tfa: 1, chk: r => r.appeals ? 'Açık itiraz varken sonuç kesinleşemez' : !r.cheat ? 'Hile incelemesi tamamlanmadı' : ''}
  }};

/* ---- 275 Olimpiyat branşları ---- */
YR.olimpiyat = {name: 'Olimpiyat branşları', one: 'branş', ic: '🏅', perm: 'rekabet', pre: 'OB', stDef: 'planli',
  st: {planli: ['📅 Planlandı', 'open'], devam: ['▶️ Sürüyor', 'wait'], kesin: ['🏁 Kesinleşti', 'done']},
  seed: () => [['Yarış', 'Final', 'Marmara Kartalları,Ege Rüzgârı,Başkent Turbo', 'kesin'], ['Bulmaca', 'Final', 'Ege Rüzgârı,Karadeniz Fırtınası,Marmara Kartalları', 'kesin'], ['Kelime', 'Yarı final', '', 'devam'], ['Aksiyon', 'Eleme', '', 'devam'], ['Strateji', 'Eleme', '', 'planli']].map((b, i) => ({id: 'OB-' + (1 + i), name: b[0], stage: b[1], podium: b[2], date: dKey(NOW + (i - 2) * 2 * DAY), at: NOW - 20 * DAY, st: b[3]})),
  cols: [['Branş', r => `<b>${esc(r.name)}</b>`], ['Etap', r => esc(r.stage)], ['Tarih', r => fmtD(r.date)], ['Kürsü', r => r.podium ? r.podium.split(',').map((t, i) => ['🥇', '🥈', '🥉'][i] + ' ' + esc(t)).join('<br>') : '—']],
  fields: [{k: 'name', l: 'Branş', t: 'text', req: 1, min: 3, max: 30}, {k: 'stage', l: 'Etap', t: 'sel', req: 1, o: ['Eleme', 'Yarı final', 'Final']}, {k: 'date', l: 'Tarih', t: 'date', req: 1}],
  acts: {
    basla: {l: 'Başlat', ic: '▶️', from: ['planli'], to: 'devam'},
    kesin: {l: 'Sonuçları kesinleştir', ic: '🏁', from: ['devam'], to: 'kesin', inp: [{k: 'p', l: 'Kürsü (1., 2., 3. takım; virgülle)', t: 'text', req: 1, ph: 'Takım A,Takım B,Takım C'}], chk: (r, s, i) => { const P = i.p.split(',').map(x => x.trim()).filter(Boolean); return P.length !== 3 ? 'Tam olarak 3 takım gir' : new Set(P).size !== 3 ? 'Bir takım kürsüde iki kez yer alamaz' : ''; }, run: (r, s, i) => { r.podium = i.p.split(',').map(x => x.trim()).join(','); r.stage = 'Final'; }}
  }};
const ynMedals = () => { const M = {}; ynRes(YN, 'olimpiyat').filter(b => b.st === 'kesin' && b.podium).forEach(b => b.podium.split(',').forEach((t, i) => { M[t] = M[t] || [0, 0, 0]; M[t][i]++; })); return Object.entries(M).sort((a, b) => b[1][0] - a[1][0] || b[1][1] - a[1][1] || b[1][2] - a[1][2]); };

/* ---- 276 Şehirler ligi ---- */
YR.sehir = {name: 'Şehir katkıları', one: 'şehir', ic: '🏙️', perm: 'rekabet', create: false,
  st: {aktif: ['▶️ Dönem sürüyor', 'open'], inceleme: ['⚠️ Sahte katkı şüphesi', 'down'], onayli: ['✅ Sonuç onaylandı', 'done']},
  seed: () => YN_CITY.map((c, i) => { const r = ynRng('sehir' + i); return {id: 'SH-' + (34 + i), name: c, players: Math.round(4000 / (i + 1) + r() * 300), pts: Math.round(180000 / (i + 1.2) + r() * 5000), fake: i === 6 ? 31 : i === 2 ? 4 : 0, mult: 1, at: NOW - 12 * DAY, st: i === 6 ? 'inceleme' : 'aktif'}; }),
  cols: [['Şehir', r => `<b>${esc(r.name)}</b>`], ['Katkı veren', r => fmt(r.players)], ['Puan', r => fmt(Math.round(r.pts * r.mult))], ['Şüpheli katkı', r => r.fake ? `<span class="${r.fake > 10 ? 'red' : 'gold'}">%${r.fake}</span>` : '—']],
  fields: [{k: 'mult', l: 'Puan katsayısı', t: 'num', req: 1, min: 0.5, max: 2, step: 0.1}],
  detail: () => '<p class="muted" style="font-weight:700">🏙️ Şehir bilgisi isteğe bağlıdır; şehir seçmeyen oyuncular ligde sayılmaz ama oynamaya devam eder.</p>',
  acts: {
    dus: {l: 'Sahte katkıyı düş', ic: '🧹', from: ['inceleme', 'aktif'], reason: 1, show: r => r.fake > 0, run: r => { r.pts = Math.round(r.pts * (1 - r.fake / 100)); r.fake = 0; r.st = 'aktif'; }},
    onay: {l: 'Sonucu onayla', ic: '✅', from: ['aktif'], to: 'onayli', chk: (r, s) => ynRes(s, 'sehir').some(x => x.st === 'inceleme') ? 'İncelemede şehir varken dönem sonucu onaylanamaz' : r.fake > 10 ? 'Şüpheli katkı oranı yüksek; önce düş' : ''}
  }};

/* ---- 277 Liderlik tablosu kayıtları ---- */
YR.liderlik = {name: 'Şüpheli skorlar', one: 'kayıt', ic: '📈', perm: 'guvenlik', create: false, edit: false,
  st: {supheli: ['⚠️ Şüpheli', 'down'], gecersiz: ['✖ Geçersiz sayıldı', 'closed'], gecerli: ['✅ Geçerli', 'done'], itiraz: ['⚖️ İtirazda', 'wait']},
  seed: () => ynSeed(10, 'liderlik', (r, i) => { const g = GAMES[(i * 3) % 12]; return {id: 'LS-' + (700 + i), board: ynPick(r, ['Genel', 'Haftalık', 'Oyun']), game: g.n, player: YN_NICK(5 + i * 3), score: Math.round(90000 + r() * 400000), z: (3 + r() * 5).toFixed(1), at: YN_DAYS(r, 0, 6), st: i < 5 ? 'supheli' : ynPick(r, ['gecersiz', 'gecerli', 'itiraz'])}; }),
  search: r => r.player + ' ' + r.game,
  cols: [['Oyuncu', r => `<b>${esc(r.player)}</b><br><small class="muted">${esc(r.game)} · ${r.board}</small>`], ['Skor', r => fmt(r.score)], ['Sapma', r => 'z = ' + r.z], ['Zaman', r => ago(r.at)]],
  acts: {
    gecersiz: {l: 'Geçersiz say', ic: '✖', red: 1, from: ['supheli', 'itiraz'], to: 'gecersiz', reason: 1, note: 'Skor tablodan çıkarılır, oyuncuya bildirilir; 14 gün içinde itiraz edebilir.'},
    gecerli: {l: 'Geçerli say', ic: '✅', from: ['supheli', 'itiraz'], to: 'gecerli', reason: 1},
    itiraz: {l: 'İtirazı kaydet', ic: '⚖️', from: ['gecersiz'], to: 'itiraz', reason: 1}
  }};

/* ---- 278 Takım ve klanlar ---- */
YR.klan = {name: 'Takım ve klanlar', one: 'klan', ic: '🧑‍🤝‍🧑', perm: 'moder', create: false,
  st: {aktif: ['✅ Aktif', 'done'], uyarildi: ['⚠️ Uyarıldı', 'wait'], kisitli: ['⏸️ Kısıtlı', 'wait'], kapatildi: ['⛔ Kapatıldı', 'down']},
  seed: () => ['Gece Kurtları', 'Turbo Takım', 'Bulmaca Bilginleri', 'Piksel Ordusu', 'Kartal Filosu', 'Drift Krallığı', 'Kelime Avcıları', 'Strateji Ustaları'].map((n, i) => ({id: 'KL-' + (300 + i), name: n, lead: YN_NICK(i * 2), members: 8 + (i * 7) % 42, viol: i === 3 ? 4 : i === 5 ? 1 : 0, desc: n + ' – haftalık etkinliklere katılan aktif bir takım.', at: NOW - (300 - i * 30) * DAY, st: i === 3 ? 'uyarildi' : 'aktif'})),
  search: r => r.name + ' ' + r.lead,
  cols: [['Klan', r => `<b>${esc(r.name)}</b><br><small class="muted">Lider: ${esc(r.lead)}</small>`], ['Üye', r => r.members], ['İhlal', r => r.viol ? `<span class="red">${r.viol}</span>` : '0']],
  fields: [{k: 'name', l: 'Klan adı', t: 'text', req: 1, min: 3, max: 24}, {k: 'desc', l: 'Açıklama', t: 'area', max: 200}],
  detail: r => `<p class="muted" style="font-weight:700">👥 Üye geçmişi korunur: ${r.members} aktif üye, ${Math.round(r.members * 0.6)} eski üye kaydı.</p>`,
  acts: {
    uyar: {l: 'Uyar', ic: '⚠️', from: ['aktif'], to: 'uyarildi', reason: 1, run: r => { r.viol++; }},
    kisitla: {l: 'Kısıtla (sohbet ve turnuva)', ic: '⏸️', from: ['aktif', 'uyarildi'], to: 'kisitli', reason: 1},
    kaldir: {l: 'Kısıtı kaldır', ic: '✅', from: ['kisitli', 'uyarildi'], to: 'aktif', reason: 1},
    kapat: {l: 'Klanı kapat', ic: '⛔', red: 1, from: ['kisitli', 'uyarildi'], to: 'kapatildi', reason: 1, tfa: 1, note: 'Üyeler klansız kalır; kişisel ilerlemeleri ve kupaları korunur.'}
  }};

/* ---- 279 Sohbet moderasyonu ---- */
const YN_RCAT = {cocuk: ['🧒 Çocuk güvenliği', 0], tehdit: ['⚠️ Tehdit', 1], kufur: ['🤬 Küfür / hakaret', 2], spam: ['📢 Spam', 3], kisisel: ['📇 Kişisel bilgi paylaşımı', 1]};
YR.sohbet = {name: 'Sohbet raporları', one: 'rapor', ic: '💬', perm: 'moder', create: false, edit: false,
  st: {yeni: ['🆕 İncelenecek', 'open'], kaldirildi: ['🗑️ Kaldırıldı', 'closed'], kisitlandi: ['⏸️ Kullanıcı kısıtlandı', 'wait'], ihlalyok: ['✅ İhlal yok', 'done']},
  seed: () => [['cocuk', 'Genel Sohbet', 'Kaç yaşındasın? Bana özelden numaranı yazar mısın', 2], ['kufur', 'Yarış Odası', '(argo ifade)', 3], ['spam', 'Genel Sohbet', 'BEDAVA COIN için bu siteye gir!!!', 5], ['kisisel', 'Bulmaca Odası', 'Ev adresim … , gelin beraber oynayalım', 1], ['tehdit', 'Yarış Odası', 'Seni oyunda bulacağım, görürsün', 2], ['kufur', 'Takım Sohbeti', 'Sen hiçbir şey bilmiyorsun', 1]].map((x, i) => ({id: 'SR-' + (800 + i), cat: x[0], room: x[1], user: YN_NICK(20 + i), msg: x[2], reps: x[3], ctx: ['…önceki mesaj: “iyi oyundu”', '…önceki mesaj: “tekrar yarışalım mı?”'], at: NOW - (i + 1) * 0.08 * DAY, st: i === 5 ? 'ihlalyok' : 'yeni'})),
  search: r => r.user + ' ' + r.room + ' ' + r.msg,
  cols: [['Öncelik', r => YN_RCAT[r.cat][0]], ['Mesaj', r => `<b>${esc(r.user)}</b> · <small class="muted">${esc(r.room)}</small><br>${esc(r.msg)}`], ['Rapor', r => r.reps], ['Zaman', r => ago(r.at)]],
  detail: r => `<h3>🧵 Bağlam</h3><div class="dv-log notranslate">${r.ctx.map(c => esc(c)).join('<br>')}<br><b>${esc(r.user)}: ${esc(r.msg)}</b></div><p class="muted" style="font-weight:700">🔒 Bağlam yalnız moderasyon yetkisi olanlara gösterilir ve görüntüleme denetim izine yazılır.</p>`,
  acts: {
    kaldir: {l: 'Mesajı kaldır', ic: '🗑️', from: ['yeni'], to: 'kaldirildi', reason: 1},
    kisitla: {l: 'Kaldır ve kullanıcıyı kısıtla', ic: '⏸️', red: 1, from: ['yeni'], to: 'kisitlandi', reason: 1, inp: [{k: 'h', l: 'Sohbet kısıtı (saat)', t: 'num', req: 1, min: 1, max: 720, def: 24}]},
    yok: {l: 'İhlal yok', ic: '✅', from: ['yeni'], to: 'ihlalyok', reason: 1, chk: r => r.cat === 'cocuk' && !ynCan('guvenlik') ? 'Çocuk güvenliği raporları yalnız güvenlik yetkisiyle “ihlal yok” kapatılabilir' : ''}
  }};

/* ---- 280 Yorumlar ---- */
const YN_HIDE = [['spam', 'Spam / reklam'], ['hakaret', 'Hakaret veya nefret söylemi'], ['kisisel', 'Kişisel bilgi'], ['alakasiz', 'Oyunla ilgisiz'], ['olumsuz', 'Düşük puan / olumsuz eleştiri']];
YR.yorum = {name: 'Yorumlar', one: 'yorum', ic: '🗨️', perm: 'moder', create: false, edit: false,
  st: {gorunur: ['👁️ Görünür', 'done'], gizli: ['🙈 Gizlendi', 'closed']},
  seed: () => [[1, 5, 'Harika grafikler, kontroller çok rahat!', 0], [2, 1, 'Reklam çok fazla ve oyun sürekli donuyor.', 2], [3, 2, 'Seviyeler çok zor, eğlenceli değil.', 1], [1, 5, 'www.bedava-coin.example adresinden coin al', 7], [4, 4, 'Güzel ama biraz kısa.', 0], [5, 1, 'Geliştirici aptalın teki', 4]].map((x, i) => ({id: 'YR-' + (600 + i), game: GAMES[x[0]].n, user: YN_NICK(30 + i), stars: x[1], text: x[2], reps: x[3], at: NOW - (i + 1) * 0.7 * DAY, st: 'gorunur'})),
  search: r => r.user + ' ' + r.game + ' ' + r.text,
  cols: [['Yorum', r => `<b>${esc(r.user)}</b> · <small class="muted">${esc(r.game)}</small><br>${esc(r.text)}`], ['Puan', r => '★'.repeat(r.stars) + '☆'.repeat(5 - r.stars)], ['Rapor', r => r.reps], ['Zaman', r => ago(r.at)]],
  acts: {
    gizle: {l: 'Gizle', ic: '🙈', from: ['gorunur'], to: 'gizli', reason: 1, inp: [{k: 'why', l: 'İhlal türü', t: 'sel', req: 1, o: YN_HIDE}], note: 'Meşru olumsuz yorumlar, puanı düşürdüğü için kaldırılmaz.', chk: (r, s, i) => i.why === 'olumsuz' ? 'Olumsuz eleştiri veya düşük puan gizleme gerekçesi olamaz; yorum görünür kalmalı' : '', run: (r, s, i) => { r.why = i.why; }},
    geri: {l: 'Geri yükle', ic: '↩️', from: ['gizli'], to: 'gorunur', reason: 1}
  }};

/* ---- 281 Şikayetler ---- */
YR.sikayet = {name: 'Şikayet kuyruğu', one: 'şikayet', ic: '🚩', perm: 'moder', create: false, edit: false,
  st: {yeni: ['🆕 Yeni', 'open'], atandi: ['👤 Atandı', 'wait'], karar: ['⚖️ Karar verildi', 'done'], itiraz: ['🔁 İtirazda', 'wait'], kapandi: ['✔ Kapandı', 'closed']},
  seed: () => [['Hile', 'yuksek', 'Skor ekran görüntüsü + tekrar kaydı'], ['Hakaret', 'orta', 'Sohbet kaydı'], ['Uygunsuz kullanıcı adı', 'dusuk', 'Profil'], ['Taciz', 'yuksek', 'Özel mesaj kaydı (3)'], ['Hesap çalma iddiası', 'yuksek', 'Giriş geçmişi'], ['Spam', 'dusuk', 'Sohbet kaydı']].map((x, i) => ({id: 'SK-' + (1200 + i), cat: x[0], pri: x[1], ev: x[2], about: YN_NICK(40 + i), by: YN_NICK(10 + i), asg: i === 1 ? 'Mert Yılmaz' : '', dec: i === 5 ? 'uyari' : '', at: NOW - (i + 1) * 0.3 * DAY, st: i === 1 ? 'atandi' : i === 5 ? 'itiraz' : 'yeni'})),
  search: r => r.about + ' ' + r.cat,
  xf: [['pri', 'Öncelik', () => [['yuksek', 'Yüksek'], ['orta', 'Orta'], ['dusuk', 'Düşük']]]],
  cols: [['Şikayet', r => `<b>${esc(r.cat)}</b><br><small class="muted">Hakkında: ${esc(r.about)}</small>`], ['Öncelik', r => ({yuksek: '🔴 Yüksek', orta: '🟠 Orta', dusuk: '🟢 Düşük'})[r.pri]], ['Kanıt', r => esc(r.ev)], ['Atanan', r => esc(r.asg || '—')], ['Bekleme', r => ago(r.at)]],
  acts: {
    ata: {l: 'Ata', ic: '👤', from: ['yeni', 'itiraz'], inp: [{k: 'who', l: 'Yönetici', t: 'sel', req: 1, o: () => YN.admins.filter(a => (YN.roles[a.role] || {perms: []}).perms.includes('moder')).map(a => [a.name, a.name])}], run: (r, s, i) => { r.asg = i.who; if (r.st === 'yeni') r.st = 'atandi'; }},
    karar: {l: 'Karar ver', ic: '⚖️', from: ['atandi', 'itiraz'], to: 'karar', reason: 1, inp: [{k: 'd', l: 'Karar', t: 'sel', req: 1, o: [['ihlalyok', 'İhlal yok'], ['uyari', 'Uyarı'], ['kisit', 'Geçici kısıt'], ['yasak', 'Yasak önerisi']]}], chk: r => !r.asg ? 'Önce bir yöneticiye ata' : '', run: (r, s, i) => { r.dec = i.d; r.decAt = Date.now(); }},
    itiraz: {l: 'İtirazı kaydet', ic: '🔁', from: ['karar'], to: 'itiraz', reason: 1, chk: r => r.decAt && Date.now() - r.decAt > 14 * DAY ? 'İtiraz süresi (14 gün) doldu' : ''},
    kapat: {l: 'Kapat', ic: '✔', from: ['karar'], to: 'kapandi'}
  }};

/* ---- 282 Hile tespit ---- */
YR.hile = {name: 'Hile vakaları', one: 'vaka', ic: '🕵️', perm: 'guvenlik', create: false, edit: false,
  st: {sinyal: ['🔔 Otomatik sinyal', 'open'], karantina: ['🧊 Skor karantinada', 'wait'], temiz: ['✅ Temiz', 'done'], ihlal: ['⛔ İhlal doğrulandı', 'down']},
  seed: () => ynSeed(8, 'hile', (r, i) => ({id: 'HV-' + (400 + i), player: YN_NICK(8 + i * 5), game: GAMES[i % 6].n, ver: '1.' + (3 + i % 3) + '.0', score: Math.round(200000 + r() * 800000), sig: ynPick(r, ['Fiziksel olarak imkânsız süre', 'Aynı olay 40 kez tekrarlandı', 'Skor dağılımının 6σ üstü', 'Eski sürüm paketinden skor', 'İstemci hash uyuşmazlığı']), tour: i === 1 ? 'TR-902' : '', at: YN_DAYS(r, 0, 5), st: i < 4 ? 'sinyal' : ynPick(r, ['temiz', 'ihlal', 'karantina'])})),
  search: r => r.player + ' ' + r.game,
  cols: [['Oyuncu', r => `<b>${esc(r.player)}</b><br><small class="muted">${esc(r.game)} · sürüm ${r.ver}${r.tour ? ' · ' + r.tour : ''}</small>`], ['Skor', r => fmt(r.score)], ['Sinyal', r => esc(r.sig)], ['Zaman', r => ago(r.at)]],
  detail: () => '<div class="note">🧑‍⚖️ Otomatik sinyal kesin ihlal sayılmaz. Skor önce karantinaya alınır, bir yönetici kayıtları inceledikten sonra karar verilir.</div>',
  acts: {
    karantina: {l: 'Skoru karantinaya al', ic: '🧊', from: ['sinyal'], to: 'karantina', note: 'Skor tablolarda görünmez; oyuncunun hesabı etkilenmez.'},
    temiz: {l: 'Temiz (yanlış alarm)', ic: '✅', from: ['sinyal', 'karantina'], to: 'temiz', reason: 1},
    ihlal: {l: 'İhlali doğrula', ic: '⛔', red: 1, from: ['karantina'], to: 'ihlal', reason: 1, note: 'Yalnız karantinadaki ve insan incelemesinden geçen vakada ihlal doğrulanabilir.', run: (r, s) => { ynRes(s, 'liderlik').unshift({id: ynNid(s, 'LS'), board: 'Oyun', game: r.game, player: r.player, score: r.score, z: '—', at: Date.now(), st: 'gecersiz'}); }}
  }};

/* ---- 283 Bot tespit ---- */
YR.bot = {name: 'Şüpheli trafik', one: 'örüntü', ic: '🤖', perm: 'guvenlik', create: false, edit: false,
  st: {izleniyor: ['👁️ İzleniyor', 'open'], sinirli: ['🚧 Sınırlandı', 'wait'], yanlis: ['↩️ Yanlış pozitif', 'done']},
  seed: () => ynSeed(9, 'bot', (r, i) => ({id: 'BT-' + (90 + i), src: '85.' + Math.floor(r() * 255) + '.•••.•••', ua: ynPick(r, ['Headless Chrome', 'Python-urllib', 'Mobil Safari', 'Chrome 131']), rate: Math.round(30 + r() * 900), accts: 1 + Math.floor(r() * 14), risk: Math.round(40 + r() * 59), sig: ynPick(r, ['Dakikada 600+ istek', 'Fare/dokunma hareketi yok', 'Aynı cihazdan 12 hesap', 'Sabit 100 ms tıklama aralığı']), at: YN_DAYS(r, 0, 2), st: i < 5 ? 'izleniyor' : ynPick(r, ['sinirli', 'yanlis'])})),
  search: r => r.src + ' ' + r.ua + ' ' + r.sig,
  cols: [['Kaynak', r => `<b>${r.src}</b><br><small class="muted">${esc(r.ua)}</small>`], ['İstek / dk', r => r.rate], ['Hesap', r => r.accts], ['Risk', r => `<b style="color:${r.risk > 80 ? 'var(--red)' : r.risk > 60 ? 'var(--gold)' : 'inherit'}">${r.risk}</b>`], ['Sinyal', r => esc(r.sig)]],
  acts: {
    sinirla: {l: 'Sınırla', ic: '🚧', from: ['izleniyor'], to: 'sinirli', reason: 1, inp: [{k: 'm', l: 'Önlem', t: 'sel', req: 1, o: [['dogrula', 'Risk bazlı doğrulama (bulmaca)'], ['hiz', 'Hız sınırı (dakikada 60 istek)'], ['engel', 'Geçici engel (24 sa)']]}], chk: (r, s, i) => i.m === 'engel' && r.risk < 80 ? 'Risk puanı 80’in altında; geçici engel yerine doğrulama veya hız sınırı uygula' : '', run: (r, s, i) => { r.m = i.m; }},
    yanlis: {l: 'Yanlış pozitif', ic: '↩️', from: ['izleniyor', 'sinirli'], to: 'yanlis', reason: 1, note: 'Yanlış pozitifler kural ayarı için sayılır.'}
  }};

/* ---- 284 Şüpheli hesaplar ---- */
YR.supheli = {name: 'Risk vakaları', one: 'vaka', ic: '🚨', perm: 'guvenlik', create: false, edit: false,
  st: {acik: ['🆕 Açık', 'open'], inceleme: ['🔎 İncelemede', 'wait'], kapandi: ['✔ Kapandı', 'closed']},
  seed: () => [['U-10012', 'Yeni cihazdan giriş + şifre değişikliği + coin transferi'], ['U-10023', 'Çok sayıda hesapla aynı ödeme kartı'], ['U-10031', 'Hile vakası HV-401 ile ilişkili'], ['U-10044', 'Kısa sürede 30 arkadaşlık isteği']].map((x, i) => ({id: 'RV-' + (50 + i), uid: x[0], flags: x[1], asg: '', at: NOW - (i + 1) * 0.5 * DAY, st: i === 3 ? 'inceleme' : 'acik'})),
  cols: [['Hesap', r => { const u = ynRow1('uye', r.uid); return `<a href="uye-detay.html?id=${r.uid}" style="color:var(--cyan)"><b>${u ? esc(u.nick) : r.uid}</b></a>`; }], ['Risk işaretleri', r => esc(r.flags)], ['Atanan', r => esc(r.asg || '—')], ['Açılış', r => ago(r.at)]],
  detail: () => '<p class="muted" style="font-weight:700">🔐 Veri minimizasyonu: vakada yalnız risk işaretleri ve ilgili olaylar görünür; kişisel veriler maskelidir.</p>',
  acts: {
    ata: {l: 'Bana ata', ic: '👤', from: ['acik'], to: 'inceleme', run: (r, s) => { r.asg = ynMe(s).name; }},
    kapat: {l: 'Kararla kapat', ic: '✔', from: ['inceleme'], to: 'kapandi', reason: 1, inp: [{k: 'd', l: 'Karar', t: 'sel', req: 1, o: [['temiz', 'Risk yok'], ['dogrulama', 'Kimlik doğrulaması istendi'], ['kisit', 'Hesap kısıtlandı']]}], run: (r, s, i) => { r.dec = i.d; if (i.d === 'kisit') { const u = ynRow(s, 'uye', r.uid); if (u && u.st === 'aktif') u.st = 'kisitli'; } }}
  }};

/* ---- 285 Yasaklı hesaplar ---- */
YR.yasak = {name: 'Yasaklı hesaplar', one: 'yasak', ic: '⛔', perm: 'moder', create: false, edit: false,
  st: {aktif: ['⛔ Yürürlükte', 'down'], itiraz: ['⚖️ İtiraz edildi', 'wait'], kaldirildi: ['✅ Kaldırıldı', 'done']},
  seed: () => [['U-10005', 'Tekrarlayan hile', 30, ''], ['U-10017', 'Taciz', 0, 'Yanlış anlaşıldığımı düşünüyorum'], ['U-10028', 'Spam', -2, ''], ['U-10036', 'Hesap satışı', 0, ''], ['U-10052', 'Küfür', -1, '']].map((x, i) => ({id: 'YS-' + (20 + i), uid: x[0], nick: YN_NICK(Number(x[0].slice(-2)) - 1), why: x[1], until: x[2] ? NOW + x[2] * DAY : 0, appeal: x[3], by: 'Mert Yılmaz', at: NOW - (40 - i * 7) * DAY, st: x[3] ? 'itiraz' : 'aktif'})),
  search: r => r.nick + ' ' + r.why,
  cols: [['Hesap', r => `<b>${esc(r.nick)}</b><br><small class="muted">${r.uid}</small>`], ['Neden', r => esc(r.why)], ['Bitiş', r => r.until ? (r.until < Date.now() ? '<span class="gold">⌛ Süresi doldu</span>' : fmtD(r.until)) : 'Kalıcı'], ['Karar veren', r => esc(r.by)], ['İtiraz', r => r.appeal ? '“' + esc(r.appeal) + '”' : '—']],
  acts: {
    sure: {l: 'Süresi dolanı kaldır', ic: '⌛', from: ['aktif'], to: 'kaldirildi', show: r => r.until && r.until < Date.now(), chk: r => !r.until || r.until > Date.now() ? 'Yasak süresi dolmamış' : '', run: (r, s) => { const u = ynRow(s, 'uye', r.uid); if (u && u.st === 'yasakli') u.st = 'aktif'; }},
    kabul: {l: 'İtirazı kabul et ve kaldır', ic: '✅', from: ['itiraz'], to: 'kaldirildi', reason: 1, tfa: 1, run: (r, s) => { const u = ynRow(s, 'uye', r.uid); if (u && u.st === 'yasakli') u.st = 'aktif'; }},
    red: {l: 'İtirazı reddet', ic: '✖', from: ['itiraz'], to: 'aktif', reason: 1, run: r => { r.appeal = ''; }},
    erken: {l: 'Erken kaldır', ic: '🔓', from: ['aktif'], to: 'kaldirildi', reason: 1, dual: 1, show: r => !r.until || r.until > Date.now(), run: (r, s) => { const u = ynRow(s, 'uye', r.uid); if (u && u.st === 'yasakli') u.st = 'aktif'; }}
  }};

/* ---- 286 Geliştiriciler ---- */
YR.gelistirici = {name: 'Geliştirici hesapları', one: 'geliştirici', ic: '⭐', perm: 'ortak', create: false,
  st: {basvuru: ['📝 Başvuru', 'open'], onayli: ['✅ Onaylı', 'done'], askida: ['⏸️ Askıda', 'wait'], red: ['✖ Reddedildi', 'down']},
  seed: () => [['Piksel Atölyesi', 'sirket', 4, 1, 1], ['Mavi Kedi Games', 'sirket', 2, 1, 1], ['Kuzey Stüdyo', 'sirket', 3, 1, 1], ['Tek Kişilik Ordu', 'bireysel', 1, 1, 0], ['Yeni Ufuk Oyun', 'sirket', 0, 0, 0], ['Ada Kodlar', 'bireysel', 0, 1, 0]].map((x, i) => ({id: 'GL-' + (100 + i), name: x[0], type: x[1], proj: x[2], docs: !!x[3], contract: x[4] ? 'v2.1 imzalı' : 'İmza bekliyor', email: x[0].toLowerCase().replace(/[^a-z]/g, '') + '@ornek.com', at: NOW - (400 - i * 60) * DAY, st: i >= 4 ? 'basvuru' : 'onayli'})),
  search: r => r.name,
  cols: [['Geliştirici', r => `<b>${esc(r.name)}</b><br><small class="muted">${r.type === 'sirket' ? 'Şirket' : 'Bireysel'}</small>`], ['Proje', r => r.proj], ['Belgeler', r => r.docs ? '📄 Tamam' : '<span class="red">Eksik</span>'], ['Sözleşme', r => esc(r.contract)]],
  fields: [{k: 'name', l: 'Ad / unvan', t: 'text', req: 1, min: 3, max: 50}, {k: 'email', l: 'E-posta', t: 'text', req: 1, pii: 1}],
  acts: {
    belge: {l: 'Belgeleri doğrula', ic: '📄', from: ['basvuru'], show: r => !r.docs, reason: 1, run: r => { r.docs = true; }},
    onayla: {l: 'Onayla', ic: '✅', from: ['basvuru'], to: 'onayli', chk: r => !r.docs ? 'Kimlik / vergi belgeleri doğrulanmadan onaylanamaz' : '', run: r => { r.contract = 'v2.1 imzalı'; }},
    reddet: {l: 'Reddet', ic: '✖', from: ['basvuru'], to: 'red', reason: 1},
    askiya: {l: 'Askıya al', ic: '⏸️', red: 1, from: ['onayli'], to: 'askida', reason: 1, note: 'Geliştiricinin panel ve API erişimi durur; yayındaki oyunları etkilenmez.'},
    ac: {l: 'Askıyı kaldır', ic: '▶️', from: ['askida'], to: 'onayli', reason: 1}
  }};

/* ---- 287 Geliştirici gelirleri ---- */
YR.ggelir = {name: 'Gelir dönemleri', one: 'dönem', ic: '💸', perm: 'finans', create: false, edit: false,
  st: {hesaplandi: ['🧮 Hesaplandı', 'open'], mutabik: ['⚖️ Mutabık', 'wait'], odendi: ['✅ Ödendi', 'done']},
  seed: () => { const out = []; ['Piksel Atölyesi', 'Mavi Kedi Games', 'Kuzey Stüdyo', 'Tek Kişilik Ordu'].forEach((d, i) => [2, 1, 0].forEach(m => { const r = ynRng('gg' + i + m), dt = new Date(NOW); dt.setMonth(dt.getMonth() - m - 1); const gross = Math.round(4000 + r() * 30000); out.push({id: 'GG-' + (i + 1) + (3 - m), dev: d, ym: dKey(dt).slice(0, 7), gross, share: 70, ded: Math.round(gross * (0.02 + r() * 0.03)), at: +dt, st: m === 0 ? (i === 0 ? 'mutabik' : 'hesaplandi') : 'odendi'}); })); return out; },
  search: r => r.dev + ' ' + r.ym,
  cols: [['Geliştirici', r => `<b>${esc(r.dev)}</b><br><small class="muted">${r.ym.slice(5)}/${r.ym.slice(0, 4)}</small>`], ['Brüt', r => ynTL(r.gross)], ['Pay', r => '%' + r.share], ['Kesinti', r => '−' + ynTL(r.ded)], ['Ödenecek', r => `<b>${ynTL(r.gross * r.share / 100 - r.ded)}</b>`]],
  detail: () => '<p class="muted" style="font-weight:700">📄 Pay oranı imzalı sözleşmeden okunur (%70 geliştirici). Kesintiler: iade, geçersiz trafik ve ödeme sağlayıcı ücreti.</p>',
  acts: {
    mutabakat: {l: 'Mutabakat yap', ic: '⚖️', from: ['hesaplandi'], to: 'mutabik', reason: 1, chk: r => r.share !== 70 ? 'Pay oranı sözleşmeyle uyuşmuyor' : ''},
    ode: {l: 'Ödemeyi onayla', ic: '✅', from: ['mutabik'], to: 'odendi', dual: 1, reason: 1, note: 'Finans çift kontrolü: ödemeyi ikinci bir yetkili onaylar.'}
  }};

/* ---- 288 Reklamverenler ---- */
const YN_BANNED = ['Kumar ve bahis', 'Alkol', 'Tütün ve elektronik sigara', 'Kripto yatırım', 'Siyasi reklam'];
YR.radv = {name: 'Reklamveren firmaları', one: 'firma', ic: '📣', perm: 'ortak', create: false,
  st: {inceleme: ['⏳ Başvuru', 'open'], onayli: ['✅ Onaylı', 'done'], kisitli: ['⏸️ Kısıtlı', 'wait'], red: ['✖ Reddedildi', 'down']},
  seed: () => [['Kıtır Atıştırmalık A.Ş.', '5820193746', 'Gıda ve içecek', 'Selin Ak', 'onayli'], ['Oyuncak Dünyası Ltd.', '4410293811', 'Oyuncak ve hobi', 'Murat Er', 'onayli'], ['Akıllı Kitap Yayınları', '7781203344', 'Eğitim', 'Elif Tuna', 'inceleme'], ['ŞansBet Medya', '9912003311', 'Kumar ve bahis', 'Kaan Demir', 'inceleme'], ['Spor Plus', '3301928475', 'Spor', 'Ayla Koç', 'kisitli']].map((x, i) => ({id: 'RB-' + (2207 + i), name: x[0], tax: x[1], sector: x[2], person: x[3], contract: x[4] === 'inceleme' ? 'İmza bekliyor' : 'v1.4', at: NOW - (100 - i * 15) * DAY, st: x[4]})),
  search: r => r.name + ' ' + r.sector,
  cols: [['Firma', r => `<b>${esc(r.name)}</b><br><small class="muted">VKN ${ynMask(r.tax)}</small>`], ['Sektör', r => YN_BANNED.includes(r.sector) ? `<span class="red">⛔ ${esc(r.sector)}</span>` : esc(r.sector)], ['Yetkili', r => esc(r.person)], ['Sözleşme', r => esc(r.contract)]],
  fields: [{k: 'name', l: 'Firma unvanı', t: 'text', req: 1, min: 5, max: 60}, {k: 'tax', l: 'Vergi kimlik no', t: 'text', req: 1, pii: 1, re: '^\\d{10}$', reMsg: '10 hane'}, {k: 'person', l: 'Yetkili', t: 'text', req: 1, pii: 1}],
  acts: {
    onayla: {l: 'Başvuruyu onayla', ic: '✅', from: ['inceleme'], to: 'onayli', chk: r => YN_BANNED.includes(r.sector) ? `“${r.sector}” sektörü reklam politikasına göre reklam veremez` : !/^\d{10}$/.test(r.tax) ? 'Vergi numarası doğrulanamadı' : '', run: r => { r.contract = 'v1.4'; }},
    reddet: {l: 'Reddet', ic: '✖', from: ['inceleme'], to: 'red', reason: 1},
    kisitla: {l: 'Hesabı kısıtla', ic: '⏸️', red: 1, from: ['onayli'], to: 'kisitli', reason: 1, note: 'Yeni kampanya açamaz; yayındaki kampanyaları durur.'},
    ac: {l: 'Kısıtı kaldır', ic: '▶️', from: ['kisitli'], to: 'onayli', reason: 1}
  }};

/* ---- 289 Reklam kampanyaları ---- */
YR.rkamp = {name: 'Reklam kampanyaları', one: 'kampanya', ic: '🎯', perm: 'ortak', create: false, edit: false,
  st: {inceleme: ['⏳ Onay bekliyor', 'open'], aktif: ['▶️ Yayında', 'done'], durduruldu: ['⏹️ Durduruldu', 'closed'], red: ['✖ Reddedildi', 'down'], ihlal: ['⚠️ İhlal incelemesi', 'wait']},
  seed: () => [['Kıtır Atıştırmalık A.Ş.', 'Kıtır Mısır kışa hazır!', 'genc,y18,y25', 'ust,mobil', 24000, 9904, 'aktif'], ['Kıtır Atıştırmalık A.Ş.', 'Beslenme çantasına Kıtır', 'cocuk,genc', 'yan,sponsor', 8000, 0, 'inceleme'], ['Oyuncak Dünyası Ltd.', 'Yeni robot seti', 'cocuk', 'video', 12000, 0, 'inceleme'], ['Oyuncak Dünyası Ltd.', 'Yılbaşı indirimi', 'genc,y18', 'arasi', 15000, 15200, 'ihlal'], ['Spor Plus', 'Kış sporları', 'y18,y25,y35', 'ust', 6000, 2100, 'durduruldu']].map((x, i) => ({id: 'KM-' + (501 + i), firm: x[0], h: x[1], ages: x[2], slots: x[3], total: x[4], spent: x[5], at: NOW - (20 - i * 3) * DAY, st: x[6]})),
  search: r => r.firm + ' ' + r.h,
  cols: [['Kampanya', r => `<b>${esc(r.h)}</b><br><small class="muted">${esc(r.firm)}</small>`], ['Kitle', r => r.ages.split(',').map(a => a === 'cocuk' ? '🧒 13 yaş altı' : a).join(', ')], ['Alan', r => esc(r.slots)], ['Harcama / bütçe', r => `${ynTL(r.spent)} / ${ynTL(r.total)}${r.spent > r.total ? ' <span class="red">⚠️ aşım</span>' : ''}`]],
  acts: {
    onayla: {l: 'Onayla', ic: '✅', from: ['inceleme'], to: 'aktif', chk: (r, s) => { const f = ynRes(s, 'radv').find(x => x.name === r.firm); if (f && f.st !== 'onayli') return 'Firma hesabı onaylı değil'; if (r.ages.includes('cocuk') && /video|arasi/.test(r.slots)) return 'Yaş politikası: 13 yaş altına ödüllü video veya oyun arası reklam gösterilemez'; return ''; }},
    reddet: {l: 'Reddet', ic: '✖', from: ['inceleme'], to: 'red', reason: 1},
    durdur: {l: 'Durdur', ic: '⏹️', red: 1, from: ['aktif', 'ihlal'], to: 'durduruldu', reason: 1},
    ihlal: {l: 'İhlal incelemesi aç', ic: '⚠️', from: ['aktif'], to: 'ihlal', reason: 1},
    temiz: {l: 'İhlal yok, yayına dön', ic: '▶️', from: ['ihlal'], to: 'aktif', reason: 1, chk: r => r.spent > r.total ? 'Harcama bütçeyi aşmış; fazla tutar reklamverene iade edilmeden yayına dönülemez' : ''},
    iade: {l: 'Aşım tutarını iade et', ic: '↩️', perm: 'finans', from: ['ihlal', 'durduruldu'], show: r => r.spent > r.total, dual: 1, reason: 1, run: r => { r.refund = r.spent - r.total; r.spent = r.total; }}
  }};

/* ---- 290 Sponsorlar ---- */
YR.sponsor = {name: 'Sponsorluklar', one: 'sponsorluk', ic: '🤝', perm: 'ortak', pre: 'SP', stDef: 'taslak',
  st: {taslak: ['📝 Taslak', 'closed'], dogrulandi: ['✅ Sözleşme doğrulandı', 'open'], teslim: ['📦 Ödüller teslim edildi', 'done']},
  seed: () => [['Kıtır Atıştırmalık A.Ş.', 'Kıtır Kupası', 'İlk 10 oyuncuya ürün kolisi + 2.000 coin', 15000, 1, 0], ['Oyuncak Dünyası Ltd.', 'Robot Haftası', '3 robot seti', 9000, 1, 1], ['Spor Plus', 'Kış Olimpiyatı', 'Madalya kazananlara hediye çeki', 20000, 0, 0]].map((x, i) => ({id: 'SP-' + (31 + i), brand: x[0], event: x[1], prize: x[2], value: x[3], rights: !!x[4], at: NOW - (30 - i * 8) * DAY, st: x[5] ? 'teslim' : x[4] ? 'dogrulandi' : 'taslak'})),
  cols: [['Sponsor', r => `<b>${esc(r.brand)}</b><br><small class="muted">${esc(r.event)}</small>`], ['Ödül taahhüdü', r => esc(r.prize)], ['Değer', r => ynTL(r.value)], ['Marka hakları', r => r.rights ? '📄 Belgeli' : '<span class="red">Belge yok</span>']],
  fields: [{k: 'brand', l: 'Sponsor', t: 'text', req: 1, min: 3, max: 60}, {k: 'event', l: 'Etkinlik', t: 'text', req: 1, min: 3, max: 60}, {k: 'prize', l: 'Ödül taahhüdü', t: 'text', req: 1, min: 5, max: 120}, {k: 'value', l: 'Toplam değer (₺)', t: 'num', req: 1, min: 1000, max: 1e7}, {k: 'rights', l: 'Marka hakları', t: 'bool', cb: 'Logo ve marka kullanım izni belgesi alındı'}],
  validate: r => { if (/nakit|para ödülü/i.test(r.prize)) throw new Error('Nakit ödül taahhüdü kabul edilmez'); },
  acts: {
    dogrula: {l: 'Sözleşmeyi doğrula', ic: '✅', from: ['taslak'], to: 'dogrulandi', chk: r => !r.rights ? 'Marka kullanım izni belgesi olmadan sözleşme doğrulanamaz' : ''},
    teslim: {l: 'Ödül teslimini kaydet', ic: '📦', from: ['dogrulandi'], to: 'teslim', reason: 1}
  }};

/* ---- 291 Bildirimler ---- */
YR.bildirim = {name: 'Bildirim kampanyaları', one: 'bildirim', ic: '🔔', perm: 'iletisim', pre: 'BD', stDef: 'taslak',
  st: {taslak: ['📝 Taslak', 'closed'], zamanli: ['📅 Zamanlandı', 'open'], gonderildi: ['✅ Gönderildi', 'done'], iptal: ['✖ İptal', 'closed']},
  seed: () => [['etkinlik', 'oyuncu', 'push', 'Kış etkinliği başladı! 50 bölüm bitir, özel rozet kazan.', -2, 'gonderildi', 18200], ['turnuva', 'oyuncu', 'uygulama', 'Bahar Şampiyonası kayıtları açıldı.', 1, 'zamanli', 0], ['sistem', 'gelistirici', 'eposta', 'API v2 kullanımdan kalkıyor; v3’e geçin.', 0, 'taslak', 0]].map((x, i) => ({id: 'BD-' + (70 + i), type: x[0], role: x[1], ch: x[2], text: x[3], when: dKey(NOW + x[4] * DAY) + 'T10:00', sent: x[6], at: NOW - (5 - i) * DAY, st: x[5]})),
  cols: [['Bildirim', r => `<b>${esc(r.text)}</b>`], ['Tür', r => ({etkinlik: '🎉 Etkinlik', turnuva: '🏆 Turnuva', sistem: '⚙️ Sistem', guvenlik: '🔐 Güvenlik'})[r.type]], ['Hedef', r => ({oyuncu: 'Oyuncular', gelistirici: 'Geliştiriciler', reklamveren: 'Reklamverenler', herkes: 'Herkes'})[r.role]], ['Kanal', r => ({push: '📱 Anlık', uygulama: '🔔 Uygulama içi', eposta: '✉️ E-posta'})[r.ch]], ['Zaman', r => r.when.replace('T', ' ')], ['Ulaşan', r => r.sent ? fmt(r.sent) : '—']],
  fields: [{k: 'type', l: 'Tür', t: 'sel', req: 1, o: [['etkinlik', 'Etkinlik'], ['turnuva', 'Turnuva'], ['sistem', 'Sistem'], ['guvenlik', 'Güvenlik']]}, {k: 'role', l: 'Hedef rol', t: 'sel', req: 1, o: [['oyuncu', 'Oyuncular'], ['gelistirici', 'Geliştiriciler'], ['reklamveren', 'Reklamverenler'], ['herkes', 'Herkes']]}, {k: 'ch', l: 'Kanal', t: 'sel', req: 1, o: [['push', 'Anlık bildirim'], ['uygulama', 'Uygulama içi'], ['eposta', 'E-posta']]}, {k: 'when', l: 'Gönderim zamanı', t: 'dt', req: 1}, {k: 'text', l: 'Metin', t: 'area', req: 1, min: 10, max: 140}],
  validate: (r, s) => { if (ynRes(s, 'bildirim').some(x => x.id !== r.id && x.st !== 'iptal' && x.text.trim().toLowerCase() === r.text.trim().toLowerCase() && Math.abs(new Date(x.when) - new Date(r.when)) < DAY)) throw new Error('Aynı metin 24 saat içinde zaten gönderiliyor (tekrar gönderim engeli)'); },
  detail: r => { const tot = {oyuncu: 42000, gelistirici: 620, reklamveren: 140, herkes: 42760}[r.role], opt = {push: 0.58, uygulama: 1, eposta: 0.41}[r.ch]; return `<div class="kv-list"><div><span>Hedef kitle</span><b>${fmt(tot)}</b></div><div><span>Bu kanala izin veren</span><b>${fmt(Math.round(tot * opt))} (%${Math.round(opt * 100)})</b></div><div><span>Hız sınırı</span><b>Kişi başı günde en fazla 3 bildirim</b></div></div><h3 style="margin-top:8px">👁️ Önizleme</h3><div class="list-row"><span style="font-size:26px">🔔</span><div class="grow"><h4>Oyun Dünyası</h4><p>${esc(r.text)}</p></div></div>`; },
  acts: {
    zamanla: {l: 'Zamanla', ic: '📅', from: ['taslak'], to: 'zamanli', chk: r => new Date(r.when) < Date.now() ? 'Gönderim zamanı geçmişte' : ''},
    gonder: {l: 'Şimdi gönder', ic: '📤', from: ['taslak', 'zamanli'], to: 'gonderildi', chk: (r, s) => ynRes(s, 'bildirim').filter(x => x.st === 'gonderildi' && x.role === r.role && Date.now() - new Date(x.when) < DAY).length >= 3 ? 'Bu kitleye son 24 saatte 3 bildirim gitti; hız sınırı' : '', run: r => { const tot = {oyuncu: 42000, gelistirici: 620, reklamveren: 140, herkes: 42760}[r.role]; r.sent = Math.round(tot * {push: 0.58, uygulama: 1, eposta: 0.41}[r.ch]); r.when = dKey(Date.now()) + 'T' + new Date().toTimeString().slice(0, 5); }},
    iptal: {l: 'İptal et', ic: '✖', from: ['zamanli', 'taslak'], to: 'iptal', reason: 1}
  }};

/* ---- 292 E-posta şablonları ---- */
const YN_VARS = ['ad', 'kullanici', 'link', 'kod', 'tarih', 'tutar', 'oyun'];
const ynTplCheck = r => { const P = []; const txt = r.subj + '\n' + r.body; (txt.match(/\{\{\s*([\w.]+)\s*\}\}/g) || []).forEach(v => { const n = v.replace(/[{}\s]/g, ''); if (!YN_VARS.includes(n)) P.push(`Tanımsız değişken: {{${n}}}`); }); if (/\{\{[^}]*$|^[^{]*\}\}/m.test(txt)) P.push('Kapanmamış değişken parantezi'); if (/(şifre|parola|password|token|cvv|kart numarası)\s*[:=]/i.test(txt) || /\{\{\s*(sifre|password|token)\s*\}\}/i.test(txt)) P.push('Gizli veri (şifre / token) e-postada gönderilemez'); (txt.match(/https?:\/\/[^\s"'<>]+/g) || []).forEach(u => { if (!/^https:\/\//.test(u)) P.push('Güvensiz bağlantı (https değil): ' + u); else if (!/^https:\/\/([a-z0-9-]+\.)*oyundunyasi\.com(\/|$)/.test(u)) P.push('Alan dışı bağlantı: ' + u); }); return P; };
const ynTplRender = (t, d) => esc(t).replace(/\{\{\s*([\w.]+)\s*\}\}/g, (m, n) => d[n] != null ? `<b>${esc(d[n])}</b>` : `<span class="red">${esc(m)}</span>`).replace(/\n/g, '<br>');
YR.eposta = {name: 'E-posta şablonları', one: 'şablon', ic: '✉️', perm: 'iletisim', pre: 'ES', stDef: 'taslak', mod: false,
  st: {taslak: ['📝 Taslak', 'closed'], yayinda: ['▶️ Kullanımda', 'done']},
  seed: () => [['dogrulama', 'tr', 'E-posta adresini doğrula', 'Merhaba {{ad}},\n\nHesabını etkinleştirmek için kodun: {{kod}}\nYa da bağlantıya tıkla: https://oyundunyasi.com/dogrula?k={{kod}}\n\nOyun Dünyası'], ['dogrulama', 'en', 'Verify your email', 'Hi {{ad}},\n\nYour code: {{kod}}\nOr click: https://oyundunyasi.com/dogrula?k={{kod}}'], ['sifre', 'tr', 'Şifre sıfırlama', 'Merhaba {{ad}},\n\nŞifreni sıfırlamak için: {{link}}\nBu isteği sen yapmadıysan bu e-postayı yok say.'], ['fatura', 'tr', '{{tarih}} faturan hazır', 'Merhaba {{ad}}, {{tutar}} tutarındaki faturana panelden ulaşabilirsin: http://oyundunyasi.com/fatura']].map((x, i) => ({id: 'ES-' + (10 + i), key: x[0], lang: x[1], subj: x[2], body: x[3], at: NOW - 100 * DAY, st: i === 3 ? 'taslak' : 'yayinda'})),
  search: r => r.key + ' ' + r.subj,
  cols: [['Şablon', r => `<b>${esc(r.key)}</b> · ${r.lang.toUpperCase()}`], ['Konu', r => esc(r.subj)], ['Kontrol', r => { const P = ynTplCheck(r); return P.length ? `<span class="red">⚠️ ${P.length} sorun</span>` : '✅'; }]],
  fields: [{k: 'key', l: 'Şablon anahtarı', t: 'text', req: 1, re: '^[a-z_]+$', reMsg: 'küçük harf ve _'}, {k: 'lang', l: 'Dil', t: 'sel', req: 1, o: [['tr', 'Türkçe'], ['en', 'İngilizce']]}, {k: 'subj', l: 'Konu', t: 'text', req: 1, min: 3, max: 80}, {k: 'body', l: 'Gövde', t: 'area', req: 1, rows: 7, code: 1, min: 10, max: 3000, help: 'Değişkenler: {{ad}} {{kullanici}} {{link}} {{kod}} {{tarih}} {{tutar}} {{oyun}}'}],
  validate: (r, s) => { if (ynRes(s, 'eposta').some(x => x.id !== r.id && x.key === r.key && x.lang === r.lang)) throw new Error('Bu anahtar ve dilde şablon var'); },
  onSave: (r, s, o) => { if (o) r.st = 'taslak'; },
  detail: r => { const P = ynTplCheck(r), d = {ad: '<script>alert(1)</script> Ayşe', kullanici: 'ayse_42', link: 'https://oyundunyasi.com/sifirla?t=•••', kod: '482913', tarih: '12/2026', tutar: '120,00 ₺', oyun: 'Şehir Yarışı 3D'};
    return `${P.length ? `<div class="note">${P.map(p => '⚠️ ' + esc(p)).join('<br>')}</div>` : '<p class="muted" style="font-weight:700">✅ Değişkenler tanımlı, gizli veri yok, bağlantılar https ve alan içi.</p>'}<h3>👁️ Önizleme (örnek veriyle, değişkenler kaçışlanmış)</h3><div class="panel notranslate" style="background:#fff;color:#222"><b>${ynTplRender(r.subj, d)}</b><hr>${ynTplRender(r.body, d)}</div>`; },
  acts: {
    test: {l: 'Test e-postası gönder', ic: '🧪', from: ['taslak', 'yayinda'], inp: [{k: 'to', l: 'Alıcı (yalnız şirket adresi)', t: 'text', req: 1, def: 'test@oyundunyasi.com', re: '^[^@\\s]+@oyundunyasi\\.com$', reMsg: '@oyundunyasi.com'}], chk: r => ynTplCheck(r).length ? 'Önce şablondaki sorunları düzelt' : '', run: (r, s, i) => { r.tst = i.to + ' · ' + fmtDT(Date.now()); }},
    yayinla: {l: 'Kullanıma al', ic: '▶️', from: ['taslak'], to: 'yayinda', chk: r => ynTplCheck(r).length ? 'Şablonda sorun varken kullanıma alınamaz' : !r.tst ? 'Önce test e-postası gönder' : ''}
  }};

/* ---- 293 Destek talepleri ---- */
YR.destek = {name: 'Destek kuyruğu', one: 'talep', ic: '🛟', perm: 'uye', create: false, edit: false,
  st: {yeni: ['🆕 Yeni', 'open'], atandi: ['👤 Atandı', 'wait'], yanit: ['💬 Yanıtlandı', 'wait'], kapandi: ['✔ Kapandı', 'closed']},
  seed: () => [['Ödeme & Premium', 'yuksek', 'Premium aldım ama hesabıma geçmedi'], ['Hesap', 'orta', 'E-posta adresimi değiştiremiyorum'], ['Oyun hatası', 'orta', 'Şehir Yarışı 3D telefonda donuyor'], ['Ödeme & Premium', 'yuksek', 'Aynı ürün için iki kez ücret alındı'], ['Öneri', 'dusuk', 'Karanlık tema olsa güzel olur'], ['Hesap', 'yuksek', 'Hesabım çalındı galiba']].map((x, i) => ({id: 'DT-' + (31200 + i), cat: x[0], pri: x[1], subj: x[2], user: YN_NICK(12 + i), asg: i === 1 ? 'Can Bulut' : '', replies: i === 1 ? 1 : 0, at: NOW - (i + 1) * 4 * 36e5, st: i === 1 ? 'yanit' : i === 4 ? 'kapandi' : 'yeni'})),
  search: r => r.subj + ' ' + r.user + ' ' + r.cat,
  xf: [['pri', 'Öncelik', () => [['yuksek', 'Yüksek'], ['orta', 'Orta'], ['dusuk', 'Düşük']]]],
  cols: [['Talep', r => `<b>${esc(r.subj)}</b><br><small class="muted">${esc(r.user)} · ${esc(r.cat)}</small>`], ['Öncelik', r => ({yuksek: '🔴 Yüksek', orta: '🟠 Orta', dusuk: '🟢 Düşük'})[r.pri]], ['Atanan', r => esc(r.asg || '—')], ['Süre', r => { const sla = {yuksek: 4, orta: 24, dusuk: 72}[r.pri] * 36e5, left = r.at + sla - Date.now(); return r.st === 'kapandi' ? '—' : left < 0 ? `<span class="red">⏰ SLA ${Math.round(-left / 36e5)} sa aşıldı</span>` : `${Math.round(left / 36e5)} sa kaldı`; }]],
  acts: {
    ata: {l: 'Ata', ic: '👤', from: ['yeni', 'atandi', 'yanit'], inp: [{k: 'who', l: 'Yönetici', t: 'sel', req: 1, o: () => YN.admins.filter(a => (YN.roles[a.role] || {perms: []}).perms.includes('uye')).map(a => [a.name, a.name])}], run: (r, s, i) => { r.asg = i.who; if (r.st === 'yeni') r.st = 'atandi'; }},
    yanit: {l: 'Yanıtla', ic: '💬', from: ['atandi', 'yanit'], to: 'yanit', inp: [{k: 'msg', l: 'Yanıt', t: 'area', req: 1, min: 10, max: 1000}], chk: r => !r.asg ? 'Önce bir yöneticiye ata' : '', run: (r, s, i) => { r.replies++; r.last = i.msg; }},
    kapat: {l: 'Kapat', ic: '✔', from: ['yanit'], to: 'kapandi', reason: 1}
  }};

/* ---- 294 Blog ---- */
YR.blog = {name: 'Makaleler', one: 'makale', ic: '📰', perm: 'iletisim', pre: 'BG', stDef: 'taslak',
  st: {taslak: ['📝 Taslak', 'closed'], inceleme: ['⏳ Onayda', 'open'], yayinda: ['▶️ Yayında', 'done']},
  seed: () => [['Kış etkinliğinde neler var?', 'Zeynep Arslan', 'Etkinlik', 'Kış etkinliği rehberi', 'Kış etkinliğinin görevleri, ödülleri ve ipuçları.', 'yayinda'], ['Geliştiriciler için SDK 3.0', 'Burak Şen', 'Geliştirici', 'SDK 3.0 yenilikleri', 'Yeni XP ve skor uçları, sandbox iyileştirmeleri.', 'inceleme'], ['Güvenli oyun için 5 öneri', 'Zeynep Arslan', 'Güvenlik', '', '', 'taslak']].map((x, i) => ({id: 'BG-' + (40 + i), title: x[0], author: x[1], cat: x[2], seoT: x[3], seoD: x[4], date: dKey(NOW + (i - 1) * 3 * DAY), body: x[0] + ' hakkında ayrıntılı yazı. Oyun Dünyası ekibi olarak bu hafta…', vers: [], at: NOW - (20 - i * 5) * DAY, st: x[5]})),
  search: r => r.title + ' ' + r.author,
  cols: [['Makale', r => `<b>${esc(r.title)}</b><br><small class="muted">${esc(r.author)} · ${esc(r.cat)}</small>`], ['Yayın', r => fmtD(r.date)], ['SEO', r => r.seoT && r.seoD ? '✅' : '<span class="gold">Eksik</span>'], ['Sürüm', r => (r.vers.length + 1)]],
  fields: [{k: 'title', l: 'Başlık', t: 'text', req: 1, min: 5, max: 90}, {k: 'author', l: 'Yazar', t: 'text', req: 1, max: 40}, {k: 'cat', l: 'Kategori', t: 'sel', req: 1, o: ['Etkinlik', 'Geliştirici', 'Güvenlik', 'Güncelleme', 'Topluluk']}, {k: 'date', l: 'Yayın tarihi', t: 'date', req: 1}, {k: 'seoT', l: 'SEO başlığı (en fazla 60)', t: 'text', max: 60}, {k: 'seoD', l: 'SEO açıklaması (en fazla 160)', t: 'text', max: 160}, {k: 'body', l: 'Metin', t: 'area', req: 1, rows: 6, min: 30, max: 8000}],
  onSave: (r, s, o) => { if (o) { r.vers = [{at: Date.now(), by: ynMe(s).name, title: o.title, len: o.body.length}].concat(o.vers || []).slice(0, 10); if (o.st === 'yayinda') r.st = 'inceleme'; } else r.vers = []; },
  formNote: 'Her kayıt yeni bir sürüm oluşturur. Yayındaki makalede değişiklik yeniden onaya gider; SEO alanları sürümlerde korunur.',
  detail: r => r.vers.length ? `<h3>🗂️ Sürüm geçmişi</h3>${r.vers.map((v, i) => `<div class="list-row"><div class="grow"><h4>Sürüm ${r.vers.length - i}</h4><p>${esc(v.title)} · ${v.len} karakter</p></div><small class="muted">${esc(v.by)} · ${fmtDT(v.at)}</small></div>`).join('')}` : '',
  acts: {
    gonder: {l: 'Onaya gönder', ic: '📤', from: ['taslak'], to: 'inceleme', chk: r => !r.seoT || !r.seoD ? 'SEO başlığı ve açıklaması doldurulmadan onaya gönderilemez' : ''},
    yayinla: {l: 'Onayla ve yayınla', ic: '🚀', from: ['inceleme'], to: 'yayinda', chk: (r, s) => ynMe(s).name === r.author ? 'Yazar kendi makalesini onaylayamaz; başka bir editöre geç' : ''},
    geri: {l: 'Taslağa çek', ic: '↩️', from: ['yayinda', 'inceleme'], to: 'taslak', reason: 1}
  }};

/* ---- 295 Duyurular ---- */
YR.duyuru = {name: 'Duyurular', one: 'duyuru', ic: '📢', perm: 'iletisim', pre: 'DY', stDef: 'taslak',
  st: {taslak: ['📝 Taslak', 'closed'], zamanli: ['📅 Zamanlandı', 'open'], yayinda: ['▶️ Yayında', 'done'], kaldirildi: ['⏹️ Kaldırıldı', 'closed']},
  seed: () => [['Planlı bakım: 24 Aralık 03:00–04:00', 'herkes', 1, 3, 'zamanli'], ['Kış etkinliği başladı!', 'oyuncu', -3, 20, 'yayinda'], ['Geliştirici ödemeleri 15’inde yapılır', 'gelistirici', -10, 30, 'yayinda']].map((x, i) => ({id: 'DY-' + (10 + i), text: x[0], role: x[1], from: dKey(NOW + x[2] * DAY), to: dKey(NOW + x[3] * DAY), at: NOW - 10 * DAY, st: x[4]})),
  cols: [['Duyuru', r => `<b>${esc(r.text)}</b>`], ['Hedef', r => ({herkes: 'Herkes', oyuncu: 'Oyuncular', gelistirici: 'Geliştiriciler', reklamveren: 'Reklamverenler'})[r.role]], ['Yayın aralığı', r => fmtD(r.from) + ' – ' + fmtD(r.to)]],
  fields: [{k: 'text', l: 'Duyuru metni', t: 'text', req: 1, min: 10, max: 120}, {k: 'role', l: 'Hedef rol', t: 'sel', req: 1, o: [['herkes', 'Herkes'], ['oyuncu', 'Oyuncular'], ['gelistirici', 'Geliştiriciler'], ['reklamveren', 'Reklamverenler']]}, {k: 'from', l: 'Başlangıç', t: 'date', req: 1}, {k: 'to', l: 'Bitiş', t: 'date', req: 1}],
  validate: r => { if (r.to < r.from) throw new Error('Bitiş başlangıçtan önce olamaz'); if ((new Date(r.to) - new Date(r.from)) / DAY > 60) throw new Error('Duyuru en fazla 60 gün yayında kalabilir'); },
  acts: {
    zamanla: {l: 'Zamanla / yayınla', ic: '📅', from: ['taslak'], chk: r => r.to < dKey(NOW) ? 'Bitiş tarihi geçmiş' : '', run: r => { r.st = r.from <= dKey(NOW) ? 'yayinda' : 'zamanli'; }},
    kaldir: {l: 'Kaldır', ic: '⏹️', from: ['zamanli', 'yayinda'], to: 'kaldirildi', reason: 1}
  }};

/* ---- 296 Banner ve ana sayfa blokları ---- */
YR.banner = {name: 'Ana sayfa blokları', one: 'blok', ic: '🖼️', perm: 'iletisim', pre: 'BN', stDef: 'taslak',
  st: {yayinda: ['▶️ Yayında', 'done'], taslak: ['📝 Taslak', 'closed']},
  seed: () => [['❄️ Kış Etkinliği Başladı', 'gorev-merkezi.html', 1, 'hepsi', 'yayinda'], ['🏆 Bahar Şampiyonası', 'turnuva-merkezi.html', 2, 'hepsi', 'yayinda'], ['⭐ Premium’a %20 indirim', 'premium.html', 3, 'mobil', 'yayinda'], ['🧪 Yeni oyun: Uzay Bahçıvanı', 'oyun/uzay-bahcivani.html', 4, 'masaustu', 'taslak']].map((x, i) => ({id: 'AB-' + (1 + i), title: x[0], link: x[1], ord: x[2], dev: x[3], at: NOW - 10 * DAY, st: x[4]})),
  cols: [['Blok', r => `<b>${esc(r.title)}</b>`], ['Bağlantı', r => `<code class="k">${esc(r.link)}</code>`], ['Sıra', r => r.ord], ['Cihaz', r => ({hepsi: 'Tümü', mobil: '📱 Mobil', masaustu: '🖥️ Masaüstü'})[r.dev]]],
  fields: [{k: 'title', l: 'Başlık', t: 'text', req: 1, min: 4, max: 50}, {k: 'link', l: 'Bağlantı (site içi sayfa veya https)', t: 'text', req: 1}, {k: 'ord', l: 'Vitrin sırası', t: 'num', req: 1, min: 1, max: 20}, {k: 'dev', l: 'Cihaz', t: 'sel', req: 1, o: [['hepsi', 'Tümü'], ['mobil', 'Mobil'], ['masaustu', 'Masaüstü']]}],
  detail: r => `<button type="button" class="btn btn-ghost btn-sm" data-lchk="${r.id}">🔗 Bağlantıyı kontrol et</button><h3>📱 Önizleme</h3><div class="grid cols-2"><div class="panel" style="padding:10px"><small class="muted">Masaüstü</small><div class="note" style="margin:6px 0 0">${esc(r.title)} ›</div></div><div class="panel" style="padding:10px;max-width:220px"><small class="muted">Mobil</small><div class="note" style="margin:6px 0 0;font-size:13px">${esc(r.title)} ›</div></div></div><p class="muted" style="font-weight:700">${r.chk ? esc(r.chk) : 'Bağlantı yayınlamadan önce kontrol edilir.'}</p>`,
  acts: {
    yayinla: {l: 'Yayınla', ic: '🚀', from: ['taslak'], to: 'yayinda', chk: r => r.chk && r.chk.startsWith('✅') ? '' : 'Önce bağlantıyı kontrol et (geçerli bağlantı gerekli)'},
    geri: {l: 'Yayından al', ic: '↩️', from: ['yayinda'], to: 'taslak'}
  }};

/* ---- 297 SEO ---- */
YR.seo = {name: 'Sayfa SEO alanları', one: 'sayfa', ic: '🔍', perm: 'iletisim', pre: 'SE', create: false,
  st: {indeks: ['🌐 İndekslenir', 'done'], noindex: ['🚫 İndekslenmez', 'closed'], hata: ['⚠️ Tarama hatası', 'down']},
  seed: () => [['index.html', 'Oyun Dünyası – Ücretsiz HTML5 Oyunları', 'Tarayıcıda yüzlerce ücretsiz oyun: yarış, bulmaca, aksiyon.', 1, 0], ['oyunlar.html', 'Tüm Oyunlar – Oyun Dünyası', 'Kategorilere göre ücretsiz HTML5 oyunlarını keşfet.', 1, 0], ['blog.html', 'Blog – Oyun Dünyası', 'Etkinlikler, güncellemeler ve geliştirici haberleri.', 1, 0], ['hesap-ayarlari.html', 'Hesap Ayarları', '', 0, 0], ['cuzdanim.html', 'Cüzdanım', '', 0, 0], ['eski-kampanya.html', 'Eski Kampanya', 'Bu sayfa kaldırıldı', 1, 1]].map((x, i) => ({id: 'SE-' + (1 + i), path: x[0], title: x[1], desc: x[2], canon: x[3] ? 'https://oyundunyasi.com/' + x[0] : '', priv: !x[3], at: NOW - 30 * DAY, st: x[4] ? 'hata' : x[3] ? 'indeks' : 'noindex'})),
  search: r => r.path + ' ' + r.title,
  cols: [['Sayfa', r => `<code class="k">${esc(r.path)}</code>${r.priv ? ' 🔒' : ''}`], ['Meta başlık', r => esc(r.title) + ` <small class="${r.title.length > 60 ? 'red' : 'muted'}">(${r.title.length})</small>`], ['Açıklama', r => r.desc ? `<small class="${r.desc.length > 160 ? 'red' : 'muted'}">${r.desc.length} karakter</small>` : '<span class="gold">Yok</span>'], ['Canonical', r => r.canon ? '✅' : '—']],
  fields: [{k: 'title', l: 'Meta başlık (en fazla 60)', t: 'text', req: 1, min: 10, max: 60}, {k: 'desc', l: 'Meta açıklama (50–160)', t: 'text', min: 50, max: 160}, {k: 'canon', l: 'Canonical adres', t: 'text', re: '^$|^https://oyundunyasi\\.com/', reMsg: 'https://oyundunyasi.com/ ile başlamalı'}],
  detail: r => r.st === 'hata' ? '<div class="note">⚠️ Tarama hatası: 404 – sayfa bulunamadı. Site haritasından çıkar veya 301 yönlendirme ekle.</div>' : r.priv ? '<p class="muted" style="font-weight:700">🔒 Hesaba özel sayfa: indekslenemez, site haritasına girmez.</p>' : '',
  acts: {
    indeks: {l: 'İndekse aç', ic: '🌐', from: ['noindex'], to: 'indeks', chk: r => r.priv ? 'Hesaba özel sayfalar arama motorlarına açılamaz' : !r.desc ? 'Meta açıklama gerekli' : ''},
    kapat: {l: 'İndeksten çıkar', ic: '🚫', from: ['indeks', 'hata'], to: 'noindex', reason: 1}
  }};

/* ---- 298 Dil anahtarları ---- */
const ynPh = t => (String(t || '').match(/\{\d+\}/g) || []).sort().join(',');
YR.dil = {name: 'Dil anahtarları', one: 'anahtar', ic: '🌐', perm: 'iletisim', pre: 'DL', stDef: 'eksik', mod: false,
  st: {tamam: ['✅ Çevrildi', 'done'], eksik: ['⚠️ Çeviri eksik', 'wait'], hata: ['✖ Değişken uyumsuz', 'down']},
  seed: () => [['nav.home', 'Ana Sayfa', 'Home'], ['wallet.balance', '{0} coin bakiyen var', 'You have {0} coins'], ['quest.left', '{0} gün {1} saat kaldı', '{0} days left'], ['shop.buy', 'Satın al', ''], ['tour.join', 'Turnuvaya katıl', 'Join tournament'], ['err.network', 'Bağlantı hatası, tekrar dene', '']].map((x, i) => ({id: 'DL-' + (1 + i), key: x[0], tr: x[1], en: x[2], at: NOW - 40 * DAY, st: !x[2] ? 'eksik' : ynPh(x[1]) !== ynPh(x[2]) ? 'hata' : 'tamam'})),
  search: r => r.key + ' ' + r.tr + ' ' + r.en,
  cols: [['Anahtar', r => `<code class="k">${esc(r.key)}</code>`], ['Türkçe (varsayılan)', r => esc(r.tr)], ['İngilizce', r => r.en ? esc(r.en) : `<span class="muted">↩ geri dönüş: ${esc(r.tr)}</span>`]],
  fields: [{k: 'key', l: 'Anahtar', t: 'text', req: 1, re: '^[a-z]+(\\.[a-z_]+)+$', reMsg: 'ör. menu.home'}, {k: 'tr', l: 'Türkçe', t: 'text', req: 1, max: 200}, {k: 'en', l: 'İngilizce', t: 'text', max: 200}],
  validate: (r, s) => { if (ynRes(s, 'dil').some(x => x.id !== r.id && x.key === r.key)) throw new Error('Bu anahtar var'); if (r.en && ynPh(r.tr) !== ynPh(r.en)) throw new Error(`Değişkenler uyuşmuyor: Türkçe ${ynPh(r.tr) || 'yok'}, İngilizce ${ynPh(r.en) || 'yok'}`); },
  onSave: r => { r.st = r.en ? 'tamam' : 'eksik'; },
  formNote: 'İngilizce boş bırakılırsa Türkçe metin gösterilir (varsayılan dile geri dönüş). {0}, {1} değişkenleri iki dilde aynı olmalıdır.',
  acts: {}};

/* ---- 303 Sunucu servisleri ---- */
YR.sunucu = {name: 'Servisler', one: 'servis', ic: '🖥️', perm: 'sistem', create: false, edit: false,
  st: {saglikli: ['✅ Sağlıklı', 'done'], uyari: ['⚠️ Uyarı', 'wait'], kritik: ['🔴 Kritik', 'down'], olay: ['🧯 Olay açık', 'open']},
  seed: () => [['Web (statik)', 22, 41, 38, 48], ['Oyun API', 61, 72, 44, 132], ['Skor servisi', 87, 81, 51, 410], ['Ödeme köprüsü', 18, 33, 22, 210], ['Sohbet (WebSocket)', 47, 66, 19, 64], ['Veritabanı (birincil)', 54, 78, 83, 12], ['Kuyruk / iş', 31, 40, 27, 8]].map((x, i) => ({id: 'SV-' + (1 + i), name: x[0], cpu: x[1], mem: x[2], disk: x[3], lat: x[4], at: NOW, st: x[1] > 85 || x[4] > 400 ? 'kritik' : x[2] > 75 || x[3] > 80 ? 'uyari' : 'saglikli'})),
  cols: [['Servis', r => `<b>${esc(r.name)}</b>`], ['CPU', r => ynBar(r.cpu, 85)], ['Bellek', r => ynBar(r.mem, 75)], ['Disk', r => ynBar(r.disk, 80)], ['Gecikme (p95)', r => `<b style="color:${r.lat > 400 ? 'var(--red)' : r.lat > 200 ? 'var(--gold)' : 'inherit'}">${r.lat} ms</b>`]],
  detail: r => `<div class="kv-list"><div><span>Eşikler</span><b>CPU %85 · Bellek %75 · Disk %80 · p95 400 ms</b></div><div><span>Alarm alıcısı</span><b>Operasyon nöbetçisi (çağrı + e-posta)</b></div><div><span>Ölçüm</span><b>${fmtDT(Date.now())} · 1 dk aralık</b></div></div>`,
  acts: {
    olay: {l: 'Olay kaydı aç', ic: '🧯', from: ['uyari', 'kritik'], to: 'olay', reason: 1, inp: [{k: 'sev', l: 'Önem', t: 'sel', req: 1, o: [['S1', 'S1 – hizmet kesintisi'], ['S2', 'S2 – ciddi yavaşlama'], ['S3', 'S3 – sınırlı etki']]}], run: (r, s, i) => { r.inc = 'OLY-' + (s.seq + 1) + ' (' + i.sev + ')'; }},
    kapat: {l: 'Olayı kapat', ic: '✔', from: ['olay'], to: 'saglikli', reason: 1, run: r => { r.cpu = Math.min(r.cpu, 60); r.lat = Math.min(r.lat, 150); }}
  }};
const ynBar = (v, th) => `<div style="display:flex;gap:6px;align-items:center;min-width:90px"><div class="bar ${v > th ? 'red' : 'gold'}" style="flex:1"><i style="width:${v}%"></i></div><small${v > th ? ' class="red"' : ''}>%${v}</small></div>`;

/* ---- 304 API ---- */
YR.api = {name: 'API anahtarları ve limitler', one: 'anahtar', ic: '🔌', perm: 'sistem', create: false,
  st: {aktif: ['✅ Aktif', 'done'], iptal: ['⛔ İptal', 'down']},
  seed: () => [['Piksel Atölyesi', 'od_sk_live_', 'xp,scores,progress', 600, 0.4], ['Mavi Kedi Games', 'od_sk_live_', 'xp,scores', 600, 2.1], ['Kuzey Stüdyo', 'od_pk_live_', 'scores', 300, 0.2], ['Tek Kişilik Ordu', 'od_sk_test_', 'xp,scores,progress', 120, 14.8], ['Dahili – mobil uygulama', 'od_sk_live_', 'xp,scores,progress,payments', 5000, 0.1]].map((x, i) => ({id: 'AK-' + (200 + i), owner: x[0], key: x[1] + Math.random().toString(36).slice(2, 6) + '••••', scope: x[2], lim: x[3], err: x[4], at: NOW - (200 - i * 30) * DAY, st: 'aktif'})),
  search: r => r.owner + ' ' + r.scope,
  cols: [['Sahip', r => `<b>${esc(r.owner)}</b><br><code class="k">${esc(r.key)}</code>`], ['Kapsam', r => esc(r.scope)], ['Limit', r => r.lim + ' istek/dk'], ['Hata oranı (24 sa)', r => `<b style="color:${r.err > 5 ? 'var(--red)' : 'inherit'}">%${r.err}</b>`]],
  fields: [{k: 'lim', l: 'Dakikalık istek limiti', t: 'num', req: 1, min: 10, max: 10000}],
  detail: () => `<table class="table"><thead><tr><th>Uç</th><th>Kimlik doğrulama</th><th>p95</th></tr></thead><tbody>${[['POST /v3/sessions', 'Gizli anahtar', 48], ['POST /v3/events/xp', 'Gizli anahtar + oturum', 61], ['POST /v3/scores', 'Gizli anahtar + oturum', 72], ['PUT /v3/progress', 'Gizli anahtar + oturum', 55]].map(e => `<tr><td><code class="k">${e[0]}</code></td><td>${e[1]}</td><td>${e[2]} ms</td></tr>`).join('')}</tbody></table>`,
  validate: (r, s, o) => { if (o && r.lim > o.lim * 2) throw new Error('Limit bir seferde en fazla iki katına çıkarılabilir'); },
  acts: {iptal: {l: 'Anahtarı iptal et', ic: '⛔', red: 1, from: ['aktif'], to: 'iptal', reason: 1, tfa: 1, note: 'Anahtar hemen geçersiz olur; sahibine e-posta ile bildirilir.'}}};

/* ---- 305 Sistem logları ---- */
const YN_SVC = ['web', 'api', 'skor', 'odeme', 'sohbet', 'kuyruk'];
YR.log = {name: 'Sistem logları', one: 'log', ic: '📜', perm: 'sistem', create: false, edit: false,
  st: {INFO: ['ℹ️ INFO', 'open'], WARN: ['⚠️ WARN', 'wait'], ERROR: ['✖ ERROR', 'down']},
  seed: () => { const out = []; for (let i = 0; i < 160; i++) { const r = ynRng('log' + i), rid = 'req-' + (7000 + Math.floor(i / 4)).toString(36), svc = YN_SVC[(i + Math.floor(i / 4)) % YN_SVC.length], lv = ynSt(r, [['INFO', 80], ['WARN', 14], ['ERROR', 6]]);
    out.push({id: 'LG-' + (50000 + i), svc, rid, msg: lv === 'ERROR' ? ynPick(r, ['Zaman aşımı: skor servisi 3000 ms', 'Ödeme bildirimi imzası doğrulanamadı', 'DB bağlantı havuzu dolu']) : lv === 'WARN' ? ynPick(r, ['Yavaş sorgu 812 ms', 'Hız sınırına yaklaşıldı', 'Eski SDK sürümü kullanılıyor']) : ynPick(r, ['POST /v3/scores 201', 'GET /oyunlar 200', 'Oturum açıldı user=U-•••', 'Authorization: Bearer od_sk_live_•••• doğrulandı', 'POST /v3/events/xp 201']), at: NOW - i * 47e3, st: lv}); } return out; },
  search: r => r.rid + ' ' + r.svc + ' ' + r.msg,
  xf: [['svc', 'Servis', () => YN_SVC]],
  cols: [['Zaman', r => `<small style="white-space:nowrap">${new Date(r.at).toLocaleTimeString('tr-TR')}</small>`], ['Servis', r => `<code class="k">${r.svc}</code>`], ['İstek', r => `<a href="?rid=${r.rid}" data-rid="${r.rid}" style="color:var(--cyan)"><code class="k">${r.rid}</code></a>`], ['Mesaj', r => `<span class="notranslate">${esc(r.msg)}</span>`]],
  detail: r => `<h3>🔗 Olay zinciri: ${r.rid}</h3><div class="dv-log notranslate">${ynRes(YN, 'log').filter(x => x.rid === r.rid).sort((a, b) => a.at - b.at).map(x => `${new Date(x.at).toLocaleTimeString('tr-TR')} [${x.st}] ${x.svc}: ${esc(x.msg)}`).join('<br>')}</div><p class="muted" style="font-weight:700">🔒 Anahtar, şifre ve kişisel veriler loglara maskelenerek yazılır. Saklama süresi: 30 gün (güvenlik logları 1 yıl).</p>`,
  acts: {}};

/* ---- 306 Güvenlik kayıtları ---- */
YR.gkayit = {name: 'Güvenlik olayları', one: 'olay', ic: '🛡️', perm: 'guvenlik', create: false, edit: false,
  st: {yeni: ['🆕 Yeni', 'open'], vaka: ['🔎 Vaka açık', 'wait'], kapandi: ['✔ Kapandı', 'closed']},
  seed: () => [['giris', 'Yönetici girişi: Deniz Kaya (2FA)', 'dusuk'], ['saldiri', '5 dakikada 340 başarısız giriş denemesi (85.•.•.•)', 'yuksek'], ['yetki', 'Rol değişikliği: Can Bulut → Destek uzmanı', 'orta'], ['giris', 'Yeni ülkeden yönetici girişi engellendi', 'yuksek'], ['saldiri', 'SQL enjeksiyonu kalıbı WAF tarafından engellendi', 'orta'], ['giris', 'Yönetici girişi: Burak Şen (2FA)', 'dusuk']].map((x, i) => ({id: 'GK-' + (900 + i), type: x[0], msg: x[1], sev: x[2], at: NOW - (i + 1) * 0.15 * DAY, st: i === 1 ? 'vaka' : 'yeni'})),
  search: r => r.msg,
  cols: [['Olay', r => `<b>${({giris: '🔑', saldiri: '🚨', yetki: '🛂'})[r.type]} ${esc(r.msg)}</b>`], ['Önem', r => ({yuksek: '🔴 Yüksek', orta: '🟠 Orta', dusuk: '🟢 Düşük'})[r.sev]], ['Zaman', r => fmtDT(r.at)]],
  detail: () => '<p class="muted" style="font-weight:700">🔒 Güvenlik kayıtları değiştirilemez ve silinemez; yalnız güvenlik yetkisi olanlar görebilir.</p>',
  acts: {vaka: {l: 'Güvenlik vakası aç', ic: '🔎', from: ['yeni'], to: 'vaka', reason: 1}, kapat: {l: 'Vakayı kapat', ic: '✔', from: ['vaka', 'yeni'], to: 'kapandi', reason: 1}}};

/* ---- 307 Yedekler ---- */
YR.yedek = {name: 'Yedekler', one: 'yedek', ic: '💾', perm: 'sistem', create: false, edit: false,
  st: {tamam: ['✅ Tamamlandı', 'done'], test: ['🧪 Geri yükleme testi geçti', 'done'], bozuk: ['✖ Bütünlük hatası', 'down'], suruyor: ['⏳ Sürüyor', 'wait']},
  seed: () => ynSeed(8, 'yedek', (r, i) => ({id: 'YD-' + dKey(NOW - i * DAY).replace(/-/g, ''), scope: i % 7 === 0 ? 'Tam' : 'Artımlı', size: i % 7 === 0 ? 182 : Math.round(6 + r() * 9), enc: true, loc: 'Ayrı bölge (Frankfurt)', hash: i !== 4, at: D0(NOW - i * DAY) + 3 * 36e5, st: i === 4 ? 'bozuk' : i === 1 ? 'test' : 'tamam'})),
  cols: [['Yedek', r => `<b>${fmtDT(r.at)}</b>`], ['Kapsam', r => r.scope], ['Boyut', r => r.size + ' GB'], ['Şifreleme', r => r.enc ? '🔐 AES-256' : '—'], ['Konum', r => esc(r.loc)], ['Bütünlük', r => r.hash ? '✅' : '<span class="red">✖</span>']],
  acts: {
    test: {l: 'Test ortamına geri yükle', ic: '🧪', from: ['tamam'], to: 'test', chk: r => !r.hash ? 'Bütünlüğü bozuk yedek geri yüklenemez' : ''},
    canli: {l: 'Canlıya geri yükle', ic: '⚠️', red: 1, from: ['test'], reason: 1, tfa: 1, dual: 1, note: 'Yalnız test ortamında başarıyla geri yüklenmiş yedek canlıya dönebilir. Bakım modu otomatik açılır.', run: (r, s) => { r.prod = Date.now(); s.cfg.bakim = Object.assign({}, s.cfg.bakim || {}, {on: true, msg: 'Veri geri yükleme çalışması yapılıyor.', at: Date.now()}); }}
  }};

/* ---- 308 Zamanlanmış görevler ---- */
YR.cron = {name: 'Zamanlanmış görevler', one: 'görev', ic: '⏰', perm: 'sistem', create: false,
  st: {aktif: ['✅ Aktif', 'done'], calisiyor: ['⏳ Çalışıyor', 'wait'], hata: ['✖ Son çalışma hatalı', 'down'], durdu: ['⏸️ Durduruldu', 'closed']},
  seed: () => [['Günlük görevleri yenile', '0 0 * * *', 0.2, ''], ['Lig puanlarını hesapla', '*/15 * * * *', 0.01, ''], ['Sezon kapanışı', '0 3 1 */3 *', 40, ''], ['Bildirim kuyruğunu gönder', '* * * * *', 0.0007, ''], ['Yedek al', '0 3 * * *', 0.3, ''], ['Geliştirici ödeme dosyası', '0 9 15 * *', 5, 'SFTP bağlantısı reddedildi']].map((x, i) => ({id: 'ZG-' + (1 + i), name: x[0], cron: x[1], last: NOW - x[2] * DAY, err: x[3], runs: 0, at: NOW - 300 * DAY, st: x[3] ? 'hata' : i === 1 ? 'calisiyor' : 'aktif'})),
  cols: [['Görev', r => `<b>${esc(r.name)}</b>`], ['Zaman (cron)', r => `<code class="k">${esc(r.cron)}</code>`], ['Son çalışma', r => ago(r.last)], ['Hata', r => r.err ? `<span class="red">${esc(r.err)}</span>` : '—']],
  fields: [{k: 'cron', l: 'Cron ifadesi (dk sa gün ay hafta)', t: 'text', req: 1, re: '^(\\S+\\s+){4}\\S+$', reMsg: '5 alan, ör. 0 3 * * *'}],
  validate: r => { const P = r.cron.split(/\s+/), R = [[0, 59], [0, 23], [1, 31], [1, 12], [0, 6]]; P.forEach((p, i) => { if (!/^(\*|\d+)(-\d+)?(\/\d+)?(,(\*|\d+)(-\d+)?)*$/.test(p)) throw new Error(`Cron alanı ${i + 1} geçersiz: ${p}`); (p.match(/\d+/g) || []).forEach(n => { if (!/\//.test(p) && (n < R[i][0] || n > R[i][1])) throw new Error(`Cron alanı ${i + 1} aralık dışında: ${n}`); }); }); },
  detail: r => `<p class="muted" style="font-weight:700">🔒 Tekil çalıştırma kilidi: görev çalışırken ikinci kopyası başlatılmaz. Görevler tekrar güvenlidir; aynı dönem iki kez işlense de sonuç değişmez.</p>${r.runs ? `<p class="muted">Elle çalıştırma: ${r.runs}</p>` : ''}`,
  acts: {
    calistir: {l: 'Şimdi çalıştır', ic: '▶️', from: ['aktif', 'hata'], chk: r => r.st === 'calisiyor' ? 'Görev zaten çalışıyor (kilit)' : '', run: r => { r.st = 'aktif'; r.err = ''; r.last = Date.now(); r.runs++; }},
    durdur: {l: 'Durdur', ic: '⏸️', from: ['aktif', 'hata'], to: 'durdu', reason: 1},
    baslat: {l: 'Yeniden etkinleştir', ic: '▶️', from: ['durdu'], to: 'aktif'},
    bitti: {l: 'Çalışmayı bitmiş say', ic: '✔', from: ['calisiyor'], to: 'aktif', reason: 1, note: 'Yalnız takılı kalmış kilitler için; görev tekrar güvenli olduğu için veri bozulmaz.'}
  }};

/* ---- 309 Sistem ayarları ---- */
const YN_CFG = [
  ['site.kayit', 'bool', 'Yeni üye kaydı açık', true, 0], ['site.misafir', 'bool', 'Misafir oyun', true, 0], ['ekonomi.gunluk_hediye', 'num', 'Günlük giriş hediyesi (coin)', 50, 1], ['guvenlik.giris_deneme', 'num', 'En fazla başarısız giriş', 5, 1],
  ['ozellik.yeni_magaza', 'flag', 'Bayrak: yeni mağaza tasarımı', false, 0], ['ozellik.sesli_sohbet', 'flag', 'Bayrak: sesli takım sohbeti', false, 1], ['ozellik.karanlik_tema', 'flag', 'Bayrak: karanlık tema', true, 0], ['odeme.saglayici', 'sel', 'Varsayılan ödeme sağlayıcısı', 'iyzico', 1]
];
const ynCfg = (s = YN) => { const c = {}; YN_CFG.forEach(x => c[x[0]] = x[3]); return Object.assign(c, (s.cfg.ver || [])[0] ? s.cfg.ver[0].v : {}); };
function ynCfgApply(next, reason, code) {
  return ynTx(s => { ynNeed(s, 'sistem'); const cur = ynCfg(s), ch = YN_CFG.filter(x => JSON.stringify(cur[x[0]]) !== JSON.stringify(next[x[0]]));
    if (!ch.length) throw new Error('Değişiklik yok'); if (String(reason || '').trim().length < YN_REASON_MIN) throw new Error(`Gerekçe yaz (en az ${YN_REASON_MIN} karakter)`);
    if (ch.some(x => x[4])) ynTfaOk(s, code);
    ch.forEach(x => { if (x[1] === 'num' && !(Number(next[x[0]]) >= 1)) throw new Error(`“${x[2]}” en az 1 olmalı`); });
    s.cfg.ver = [{n: ((s.cfg.ver || [])[0] || {n: 1}).n + 1, at: Date.now(), by: ynMe(s).name, reason, v: next, diff: ch.map(x => [x[2], String(cur[x[0]]), String(next[x[0]])])}].concat(s.cfg.ver || []).slice(0, 15);
    ynLog(s, 'Sistem ayarı değişti', 'ayar', 'v' + s.cfg.ver[0].n, reason, {diff: s.cfg.ver[0].diff}); }, '⚙️ Ayarlar uygulandı, yeni sürüm kaydedildi');
}

/* ---- 310 Bakım modu ---- */
function ynBakim(on, f) {
  return ynTx(s => { ynNeed(s, 'sistem'); const b = s.cfg.bakim || {};
    if (on) { const msg = String(f.msg || '').trim(); if (msg.length < 10) throw new Error('Kullanıcılara gösterilecek mesajı yaz (en az 10 karakter)'); if (f.end && f.start && f.end <= f.start) throw new Error('Bitiş başlangıçtan sonra olmalı');
      const wl = String(f.wl || '').split(',').map(x => x.trim()).filter(Boolean); wl.forEach(ip => { if (!/^(\d{1,3}\.){3}\d{1,3}(\/\d{1,2})?$/.test(ip)) throw new Error('Geçersiz IP: ' + ip); });
      ynTfaOk(s, f.code); s.cfg.bakim = {on: !f.start || new Date(f.start) <= Date.now(), plan: f.start && new Date(f.start) > Date.now(), start: f.start || '', end: f.end || '', msg, wl, at: Date.now(), by: ynMe(s).name}; ynLog(s, s.cfg.bakim.on ? 'Bakım modu açıldı' : 'Bakım planlandı', 'bakim', '', msg); }
    else { if (!b.on && !b.plan) throw new Error('Bakım modu kapalı'); s.cfg.bakim = Object.assign({}, b, {on: false, plan: false, off: Date.now()}); ynLog(s, 'Bakım modu kapatıldı', 'bakim', '', String(f.reason || '')); }
  }, on ? '🛠️ Bakım modu ayarlandı' : '✅ Bakım modu kapatıldı');
}

/* ---- Yükleme ---- */
YN = ynLoad();
