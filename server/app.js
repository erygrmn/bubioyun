/* Oyun Dünyası sunucusu: sitenin sayfalarını sunar ve /api altında üyelik + veri kaydı uçlarını çalıştırır.
   Ek paket gerektirmez (Node.js 22.13+ yeterli). Başlatmak için: node server/server.js */
'use strict';
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const { open, tx } = require('./db');
const L = require('./lib');

const MIN = 6e4, HOUR = 36e5, DAY = 864e5;
const SESSION_LONG = 30 * DAY, SESSION_SHORT = 12 * HOUR;
const CODE_TTL = 10 * MIN, CODE_TRIES = 5, CODE_COOLDOWN = 60e3;
const RESET_TTL = 30 * MIN;
const DATA_KEY_MAX = 100, DATA_VALUE_MAX = 512 * 1024, DATA_TOTAL_MAX = 8 * 1024 * 1024;
const COOKIE = 'od_oturum';

const TYPES = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg', '.gif': 'image/gif', '.webp': 'image/webp', '.ico': 'image/x-icon', '.woff2': 'font/woff2',
  '.woff': 'font/woff', '.mp3': 'audio/mpeg', '.ogg': 'audio/ogg', '.wav': 'audio/wav', '.txt': 'text/plain; charset=utf-8',
  '.zip': 'application/zip', '.webmanifest': 'application/manifest+json', '.xml': 'application/xml',
};
const HIDDEN_DIRS = new Set(['server', 'tools', 'node_modules']);

class HttpError extends Error { constructor(status, code, message, extra) { super(message); Object.assign(this, { status, code, extra }); } }
const fail = (status, code, message, extra) => { throw new HttpError(status, code, message, extra); };

function createApp(opts = {}) {
  const root = path.resolve(opts.root || path.join(__dirname, '..'));
  const dataDir = opts.dataDir || path.join(__dirname, 'data');
  const db = open(opts.dbFile || path.join(dataDir, 'oyun.db'));
  const dev = opts.dev !== false;        // yerel modda doğrulama kodu/bağlantısı yanıtta da döner (test kolaylığı)
  const log = opts.log || console.log;
  const sendMail = opts.sendMail || L.makeMailer(path.join(dataDir, 'epostalar'), log);
  const publicUrl = (opts.publicUrl || '').replace(/\/+$/, '');            // ör. https://www.dikkatda.com/10
  const basePath = (opts.basePath ?? (publicUrl ? new URL(publicUrl).pathname : '')).replace(/\/+$/, '');   // ör. /10
  const secureCookie = opts.secureCookie ?? publicUrl.startsWith('https:');
  const trustProxy = !!opts.trustProxy;                               // bir ters vekil (cPanel/Passenger, Nginx) arkasında

  const q = sql => { const s = db.prepare(sql); return s; };
  const S = {
    userByName: q('SELECT * FROM users WHERE name_key = ?'),
    userByEmail: q('SELECT * FROM users WHERE email_key = ?'),
    userById: q('SELECT * FROM users WHERE id = ?'),
    insertUser: q(`INSERT INTO users (name, name_key, email, email_key, pw_hash, birth, child, parent_email, marketing, status, created_at, pw_changed_at)
                   VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'pending', ?, ?)`),
    deleteUser: q('DELETE FROM users WHERE id = ?'),
    activate: q("UPDATE users SET status = 'active' WHERE id = ?"),
    setPw: q('UPDATE users SET pw_hash = ?, pw_changed_at = ? WHERE id = ?'),
    codeGet: q('SELECT * FROM verify_codes WHERE user_id = ?'),
    codeSet: q(`INSERT INTO verify_codes (user_id, code_hash, expires_at, tries, sent_at) VALUES (?, ?, ?, 0, ?)
                ON CONFLICT(user_id) DO UPDATE SET code_hash = excluded.code_hash, expires_at = excluded.expires_at, tries = 0, sent_at = excluded.sent_at`),
    codeTry: q('UPDATE verify_codes SET tries = tries + 1 WHERE user_id = ?'),
    codeDel: q('DELETE FROM verify_codes WHERE user_id = ?'),
    resetIns: q('INSERT INTO reset_tokens (token_hash, user_id, expires_at) VALUES (?, ?, ?)'),
    resetGet: q('SELECT * FROM reset_tokens WHERE token_hash = ?'),
    resetUse: q('UPDATE reset_tokens SET used_at = ? WHERE token_hash = ?'),
    resetKillUser: q('UPDATE reset_tokens SET used_at = ? WHERE user_id = ? AND used_at IS NULL'),
    sessIns: q(`INSERT INTO sessions (id, token_hash, user_id, created_at, last_seen, expires_at, persistent, user_agent, ip) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`),
    sessByToken: q('SELECT * FROM sessions WHERE token_hash = ?'),
    sessTouch: q('UPDATE sessions SET last_seen = ?, expires_at = ?, ip = ? WHERE id = ?'),
    sessList: q('SELECT * FROM sessions WHERE user_id = ? AND expires_at > ? ORDER BY last_seen DESC'),
    sessDel: q('DELETE FROM sessions WHERE id = ? AND user_id = ?'),
    sessDelOthers: q('DELETE FROM sessions WHERE user_id = ? AND id <> ?'),
    sessDelAll: q('DELETE FROM sessions WHERE user_id = ?'),
    sessExpire: q('DELETE FROM sessions WHERE expires_at <= ?'),
    dataAll: q('SELECT key, value FROM user_data WHERE user_id = ?'),
    dataSize: q('SELECT COALESCE(SUM(LENGTH(key) + LENGTH(value)), 0) AS n FROM user_data WHERE user_id = ?'),
    dataPut: q(`INSERT INTO user_data (user_id, key, value, updated_at) VALUES (?, ?, ?, ?)
                ON CONFLICT(user_id, key) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at`),
    dataDel: q('DELETE FROM user_data WHERE user_id = ? AND key = ?'),
    logIns: q('INSERT INTO security_log (user_id, at, event, detail) VALUES (?, ?, ?, ?)'),
    logList: q('SELECT at, event, detail FROM security_log WHERE user_id = ? ORDER BY at DESC, id DESC LIMIT 30'),
    stalePending: q("SELECT id FROM users WHERE status = 'pending' AND created_at < ?"),
  };
  const secLog = (uid, event, detail = '') => S.logIns.run(uid, Date.now(), event, detail);
  const sweep = () => { S.sessExpire.run(Date.now()); for (const r of S.stalePending.all(Date.now() - DAY)) S.deleteUser.run(r.id); };
  sweep(); const sweeper = setInterval(sweep, HOUR); sweeper.unref();

  /* ---------- İstek yardımcıları ---------- */
  const ipOf = req => ((trustProxy && String(req.headers['x-forwarded-for'] || '').split(',')[0].trim()) || req.socket.remoteAddress || '').replace(/^::ffff:/, '');
  function cookies(req) {
    const out = {}; for (const part of String(req.headers.cookie || '').split(';')) {
      const i = part.indexOf('='); if (i > 0) out[part.slice(0, i).trim()] = decodeURIComponent(part.slice(i + 1).trim());
    } return out;
  }
  function sessionCookie(tok, persistent) {
    return `${COOKIE}=${tok}; Path=${basePath || '/'}; HttpOnly; SameSite=Lax${secureCookie ? '; Secure' : ''}${persistent ? `; Max-Age=${SESSION_LONG / 1000}` : ''}`;
  }
  const clearCookie = () => `${COOKIE}=; Path=${basePath || '/'}; HttpOnly; SameSite=Lax${secureCookie ? '; Secure' : ''}; Max-Age=0`;
  function readBody(req, limit = 4 * 1024 * 1024) {
    return new Promise((ok, no) => {
      let size = 0; const chunks = [];
      req.on('data', c => { size += c.length; if (size > limit) { no(new HttpError(413, 'cok_buyuk', 'İstek çok büyük.')); req.destroy(); } else chunks.push(c); });
      req.on('end', () => {
        if (!chunks.length) return ok({});
        try { const v = JSON.parse(Buffer.concat(chunks).toString('utf8')); ok(v && typeof v === 'object' && !Array.isArray(v) ? v : {}); }
        catch { no(new HttpError(400, 'gecersiz_json', 'İstek okunamadı.')); }
      });
      req.on('error', no);
    });
  }
  function auth(req) {
    const tok = cookies(req)[COOKIE]; if (!tok) return null;
    const s = S.sessByToken.get(L.sha256(tok)); const now = Date.now();
    if (!s || s.expires_at <= now) return null;
    const u = S.userById.get(s.user_id); if (!u || u.status !== 'active') return null;
    if (now - s.last_seen > MIN) S.sessTouch.run(now, s.persistent ? now + SESSION_LONG : now + SESSION_SHORT, ipOf(req), s.id);
    return { user: u, session: s };
  }
  const need = req => auth(req) || fail(401, 'oturum_yok', 'Oturumun kapanmış. Lütfen tekrar giriş yap.');
  function startSession(res, req, user, persistent) {
    const tok = L.token(), now = Date.now(), id = L.token(9);
    S.sessIns.run(id, L.sha256(tok), user.id, now, now, now + (persistent ? SESSION_LONG : SESSION_SHORT), persistent ? 1 : 0,
      String(req.headers['user-agent'] || '').slice(0, 300), ipOf(req));
    res.setHeader('Set-Cookie', sessionCookie(tok, persistent));
    return id;
  }
  const publicUser = u => ({ id: u.id, name: u.name, email: L.mask(u.email), child: !!u.child, createdAt: u.created_at });

  function sendVerifyCode(user) {
    const code = L.code6(), now = Date.now();
    S.codeSet.run(user.id, L.sha256(code), now + CODE_TTL, now);
    const to = user.child ? user.parent_email : user.email;
    sendMail(to, 'Oyun Dünyası doğrulama kodun',
      (user.child ? `${user.name} adlı çocuğunuz Oyun Dünyası'na kayıt oldu. Onaylıyorsanız bu kodu kullanın: ${code}`
        : `Merhaba ${user.name}, e-posta doğrulama kodun: ${code}`) + `\nKod 10 dakika geçerlidir. Bu isteği sen yapmadıysan bu e-postayı yok sayabilirsin.`);
    return { to: L.mask(to), expiresAt: now + CODE_TTL, resendAt: now + CODE_COOLDOWN, ...(dev ? { devCode: code } : {}) };
  }
  // Hesap etkinleşince yazılan başlangıç profili (önyüzün beklediği biçimde)
  function initialData(u) {
    const by = +u.birth.slice(0, 4);
    const profile = {
      name: u.name, email: L.mask(u.email), emailVerified: true, birthYear: by, joined: Date.now(), xp: 0, coin: 500, gem: 0,
      title: 'Çaylak', league: 'Bronz', followers: 0, following: 0, friends: 0, bio: '',
    };
    if (u.child) {
      profile.parental = { enabled: true, child: u.name, ageLimit: 7, dailyMin: 60, chat: 'off', buy: 'off', mp: 'friends', bedtime: '21:00' };
      profile.privacy = { profile: 'friends', online: 'friends', msg: 'me', stats: 'friends', history: 'friends', friends: 'friends', search: false };
    }
    return { profile, acctPrefs: { mkt: !!u.marketing } };
  }

  /* ---------- API uçları ---------- */
  const R = {};
  const route = (m, p, fn) => { R[`${m} ${p}`] = fn; };

  const started = Date.now();
  route('GET', '/api/durum', () => ({ ok: true, surum: 1, yerel: dev, basladi: started }));
  // Geçici tanı: vekilin ilettiği başlık adları (değerler gösterilmez)
  route('GET', '/api/tani', req => ({ basliklar: Object.keys(req.headers), uzak: String(req.socket.remoteAddress || '').replace(/[0-9a-f]+$/i, 'x') }));

  route('GET', '/api/kullanici-adi', (req, url) => {
    const ad = String(url.searchParams.get('ad') || '').trim();
    if (!L.NAME_RE.test(ad)) return { uygun: false, neden: 'bicim' };
    const k = L.lowerTr(ad);
    if (L.RESERVED.includes(k) || S.userByName.get(k)) return { uygun: false, neden: 'alinmis' };
    return { uygun: true };
  });

  route('POST', '/api/kayit', async (req, url, b) => {
    if (!L.rateLimit('kayit:' + ipOf(req), 10, HOUR)) fail(429, 'cok_deneme', 'Çok fazla kayıt denemesi. Lütfen biraz sonra tekrar dene.');
    const name = String(b.ad || '').trim(), email = String(b.eposta || '').trim(), pw = b.sifre;
    if (!L.NAME_RE.test(name)) fail(400, 'ad', '3–16 karakter olmalı; boşluk ve özel karakter kullanılamaz.');
    if (!L.EMAIL_RE.test(email) || email.length > 254) fail(400, 'eposta', 'Geçerli bir e-posta adresi yaz.');
    const pp = L.passwordProblem(pw, name); if (pp) fail(400, 'sifre', pp);
    const birth = L.validBirth(+b.yil, +b.ay, +b.gun); if (!birth) fail(400, 'dogum', 'Geçersiz doğum tarihi.');
    const age = L.ageOn(birth); if (age < 5) fail(400, 'yas', 'Oyun Dünyası’na kayıt için en az 5 yaşında olmalısın.');
    const child = age < 13, parent = child ? String(b.veliEposta || '').trim() : null;
    if (child && (!L.EMAIL_RE.test(parent) || L.emailKey(parent) === L.emailKey(email))) fail(400, 'veli', 'Velinin e-posta adresini yaz (senin adresinden farklı olmalı).');
    if (!b.kosullar || !b.kvkk) fail(400, 'onay', 'Devam etmek için zorunlu (*) onay kutularını işaretle.');
    const nk = L.lowerTr(name), ek = L.emailKey(email);
    if (L.RESERVED.includes(nk)) fail(409, 'ad_alinmis', 'Bu kullanıcı adı alınmış.');
    const hash = await L.hashPassword(pw);
    const user = tx(db, () => {
      const byName = S.userByName.get(nk), byEmail = S.userByEmail.get(ek);
      // Doğrulanmamış eski kayıt aynı e-postaya aitse yerine yenisi yazılır
      if (byEmail && byEmail.status === 'active') fail(409, 'eposta_kayitli', 'Bu e-posta adresiyle zaten bir hesap var. Giriş yapmayı ya da şifreni sıfırlamayı dene.');
      if (byName && !(byName.status === 'pending' && byName.email_key === ek)) fail(409, 'ad_alinmis', 'Bu kullanıcı adı alınmış.');
      if (byEmail) S.deleteUser.run(byEmail.id);
      const now = Date.now();
      const r = S.insertUser.run(name, nk, email, ek, hash, birth, child ? 1 : 0, parent, b.pazarlama ? 1 : 0, now, now);
      return S.userById.get(Number(r.lastInsertRowid));
    });
    return { kayit: { ad: user.name, eposta: user.email, cocuk: child }, kod: sendVerifyCode(user) };
  });

  route('POST', '/api/kod-tekrar', (req, url, b) => {
    const u = S.userByEmail.get(L.emailKey(b.eposta || ''));
    if (!u || u.status !== 'pending') fail(404, 'kayit_yok', 'Bekleyen bir kayıt bulunamadı. Lütfen yeniden kayıt ol.');
    const c = S.codeGet.get(u.id);
    if (c && Date.now() - c.sent_at < CODE_COOLDOWN) fail(429, 'bekle', 'Yeni kod istemeden önce biraz bekle.', { resendAt: c.sent_at + CODE_COOLDOWN });
    if (!L.rateLimit('kod:' + u.id, 8, HOUR)) fail(429, 'cok_deneme', 'Çok fazla kod istedin. Lütfen 1 saat sonra tekrar dene.');
    return { kod: sendVerifyCode(u) };
  });

  route('POST', '/api/dogrula', (req, url, b, res) => {
    const u = S.userByEmail.get(L.emailKey(b.eposta || ''));
    if (!u || u.status !== 'pending') fail(404, 'kayit_yok', 'Bekleyen bir kayıt bulunamadı. Lütfen yeniden kayıt ol.');
    const c = S.codeGet.get(u.id);
    if (!c) fail(410, 'kod_yok', 'Kod bulunamadı. Yeni kod iste.');
    if (c.tries >= CODE_TRIES) fail(429, 'cok_deneme', 'Çok fazla hatalı deneme. Güvenliğin için kod iptal edildi; yeni kod iste.', { kalan: 0 });
    if (Date.now() > c.expires_at) fail(410, 'suresi_doldu', 'Kodun süresi doldu. Yeni kod iste.');
    if (L.sha256(String(b.kod || '').trim()) !== c.code_hash) {
      S.codeTry.run(u.id); const left = CODE_TRIES - c.tries - 1;
      fail(400, 'kod_hatali', left > 0 ? `Kod hatalı. ${left} deneme hakkın kaldı.` : 'Çok fazla hatalı deneme. Güvenliğin için kod iptal edildi; yeni kod iste.', { kalan: left });
    }
    tx(db, () => {
      S.activate.run(u.id); S.codeDel.run(u.id);
      const now = Date.now(); for (const [k, v] of Object.entries(initialData(u))) S.dataPut.run(u.id, k, JSON.stringify(v), now);
      secLog(u.id, '✅ Hesap oluşturuldu', 'E-posta doğrulandı');
    });
    const sid = startSession(res, req, u, true);
    secLog(u.id, '🔓 Giriş', String(req.headers['user-agent'] || '').slice(0, 200));
    return { kullanici: publicUser(u), oturum: sid };
  });

  route('POST', '/api/giris', async (req, url, b, res) => {
    const id = String(b.kimlik || '').trim(), pw = String(b.sifre || '');
    if (!id || !pw) fail(400, 'eksik', 'E-posta veya kullanıcı adını ve şifreni yaz.');
    if (!L.rateLimit('giris-ip:' + ipOf(req), 40, 15 * MIN)) fail(429, 'cok_deneme', 'Çok fazla giriş denemesi. Lütfen 15 dakika sonra tekrar dene.');
    const u = id.includes('@') ? S.userByEmail.get(L.emailKey(id)) : S.userByName.get(L.lowerTr(id));
    const failKey = 'giris-hata:' + (u ? u.id : L.lowerTr(id));
    if (L.rateCount(failKey, 15 * MIN) >= 8) fail(429, 'kilitli', 'Bu hesap için çok fazla hatalı deneme yapıldı. Güvenliğin için 15 dakika bekle veya şifreni sıfırla.');
    const good = u ? await L.verifyPassword(pw, u.pw_hash) : (await L.dummyVerify(pw), false);
    if (!good) {
      L.rateLimit(failKey, 1e9, 15 * MIN);
      if (u && u.status === 'active') secLog(u.id, '⛔ Hatalı şifre denemesi', L.maskIp(ipOf(req)));
      fail(401, 'hatali', 'E-posta/kullanıcı adı veya şifre hatalı.');
    }
    L.rateReset(failKey);
    if (u.status !== 'active') fail(403, 'dogrulanmadi', 'Hesabın henüz doğrulanmadı. E-postana gelen kodu gir.',
      { kayit: { ad: u.name, eposta: u.email, cocuk: !!u.child } });
    const sid = startSession(res, req, u, !!b.hatirla);
    secLog(u.id, '🔓 Giriş', String(req.headers['user-agent'] || '').slice(0, 200));
    return { kullanici: publicUser(u), oturum: sid };
  });

  route('POST', '/api/cikis', (req, url, b, res) => {
    const a = auth(req); if (a) S.sessDel.run(a.session.id, a.user.id);
    res.setHeader('Set-Cookie', clearCookie()); return { ok: true };
  });

  route('GET', '/api/ben', req => { const a = need(req); return { kullanici: publicUser(a.user), oturum: a.session.id }; });

  route('POST', '/api/sifre-sifirla', (req, url, b) => {
    const email = String(b.eposta || '').trim();
    if (!L.EMAIL_RE.test(email)) fail(400, 'eposta', 'Geçerli bir e-posta adresi yaz.');
    if (!L.rateLimit('sifirla-ip:' + ipOf(req), 20, HOUR) || !L.rateLimit('sifirla:' + L.emailKey(email), 5, HOUR))
      fail(429, 'cok_deneme', 'Çok fazla deneme yaptın. Lütfen 1 saat sonra tekrar dene.');
    const u = S.userByEmail.get(L.emailKey(email));
    // Hesabın var olup olmadığı yanıttan anlaşılmaz
    if (!u || u.status !== 'active') return { ok: true };
    const t = L.token(); S.resetIns.run(L.sha256(t), u.id, Date.now() + RESET_TTL);
    const site = publicUrl || `${trustProxy && req.headers['x-forwarded-proto'] === 'https' ? 'https' : 'http'}://${req.headers.host || 'localhost'}${basePath}`;
    const link = `${site}/sifremi-unuttum.html?token=${t}`;
    sendMail(u.email, 'Oyun Dünyası şifre sıfırlama', `Merhaba ${u.name}, şifreni sıfırlamak için bu bağlantıyı aç (30 dakika geçerli, tek kullanımlık):\n${link}\nBu isteği sen yapmadıysan bu e-postayı yok sayabilirsin; şifren değişmez.`);
    return { ok: true, ...(dev ? { devLink: `sifremi-unuttum.html?token=${t}` } : {}) };
  });

  function resetRow(t) {
    const r = S.resetGet.get(L.sha256(String(t || '')));
    if (!r) fail(404, 'gecersiz', 'Bu sıfırlama bağlantısı tanınmadı.');
    if (r.used_at) fail(410, 'kullanildi', 'Bu bağlantı zaten kullanıldı.');
    if (Date.now() > r.expires_at) fail(410, 'suresi_doldu', 'Bağlantının süresi doldu.');
    return r;
  }
  route('GET', '/api/sifre-token', (req, url) => { const r = resetRow(url.searchParams.get('t')); return { eposta: L.mask(S.userById.get(r.user_id).email) }; });

  route('POST', '/api/sifre-yenile', async (req, url, b) => {
    const r = resetRow(b.token), u = S.userById.get(r.user_id);
    const pp = L.passwordProblem(b.sifre, u.name); if (pp) fail(400, 'sifre', pp);
    const hash = await L.hashPassword(b.sifre), now = Date.now();
    tx(db, () => {
      resetRow(b.token);   // bu arada kullanılmış olabilir
      S.setPw.run(hash, now, u.id); S.resetKillUser.run(now, u.id); S.sessDelAll.run(u.id);
      if (u.status === 'pending') { S.activate.run(u.id); S.codeDel.run(u.id); }
      secLog(u.id, '🔑 Şifre sıfırlandı', 'Tüm oturumlar kapatıldı');
    });
    sendMail(u.email, 'Oyun Dünyası şifren değişti', `Merhaba ${u.name}, şifren az önce sıfırlandı ve tüm cihazlardaki oturumların kapatıldı. Bunu sen yapmadıysan hemen bizimle iletişime geç.`);
    return { ok: true };
  });

  route('POST', '/api/sifre-degistir', async (req, url, b) => {
    const a = need(req), u = a.user;
    if (!L.rateLimit('degistir:' + u.id, 10, 15 * MIN)) fail(429, 'cok_deneme', 'Çok fazla deneme. Lütfen biraz sonra tekrar dene.');
    if (!(await L.verifyPassword(String(b.mevcut || ''), u.pw_hash))) fail(400, 'mevcut', 'Mevcut şifren hatalı.');
    if (b.yeni === b.mevcut) fail(400, 'ayni', 'Yeni şifre eskisiyle aynı olamaz.');
    const pp = L.passwordProblem(b.yeni, u.name); if (pp) fail(400, 'sifre', pp);
    const hash = await L.hashPassword(b.yeni), now = Date.now();
    tx(db, () => {
      S.setPw.run(hash, now, u.id); S.resetKillUser.run(now, u.id);
      if (b.digerleri) S.sessDelOthers.run(u.id, a.session.id);
      secLog(u.id, '🔑 Şifre değiştirildi', b.digerleri ? 'Diğer oturumlar kapatıldı' : '');
    });
    sendMail(u.email, 'Oyun Dünyası şifren değişti', `Merhaba ${u.name}, şifren az önce değiştirildi. Bunu sen yapmadıysan hemen şifreni sıfırla.`);
    return { ok: true, sifreTarihi: now };
  });

  route('GET', '/api/oturumlar', req => {
    const a = need(req);
    return {
      sifreTarihi: a.user.pw_changed_at,
      oturumlar: S.sessList.all(a.user.id, Date.now()).map(s => ({
        id: s.id, cihaz: s.user_agent || '', ip: L.maskIp(s.ip), baslangic: s.created_at, son: s.last_seen, bu: s.id === a.session.id,
      })),
    };
  });
  route('POST', '/api/oturum-kapat', (req, url, b) => {
    const a = need(req);
    if (b.digerleri) { S.sessDelOthers.run(a.user.id, a.session.id); secLog(a.user.id, '🚪 Diğer tüm oturumlar kapatıldı'); return { ok: true }; }
    if (!b.id || b.id === a.session.id) fail(400, 'gecersiz', 'Bu oturum kapatılamaz; çıkış yapmak için Çıkış düğmesini kullan.');
    const r = S.sessDel.run(String(b.id), a.user.id);
    if (r.changes) secLog(a.user.id, '🚪 Oturum kapatıldı', '');
    return { ok: true };
  });
  route('GET', '/api/guvenlik-kayitlari', req => ({ kayitlar: S.logList.all(need(req).user.id) }));

  /* Üye verileri: tarayıcıdaki anahtar/değer kayıtlarının sunucudaki kopyası */
  route('GET', '/api/veri', req => {
    const a = need(req), veri = {};
    for (const r of S.dataAll.all(a.user.id)) veri[r.key] = r.value;
    return { veri };
  });
  route('PATCH', '/api/veri', (req, url, b) => {
    const a = need(req), set = b.set && typeof b.set === 'object' ? b.set : {}, del = Array.isArray(b.del) ? b.del : [];
    const okKey = k => typeof k === 'string' && k.length > 0 && k.length <= DATA_KEY_MAX && k !== 'session' && !k.startsWith('__od');
    for (const [k, v] of Object.entries(set)) {
      if (!okKey(k)) fail(400, 'anahtar', `Geçersiz anahtar: ${String(k).slice(0, 40)}`);
      if (typeof v !== 'string' || v.length > DATA_VALUE_MAX) fail(413, 'deger', `"${k}" kaydı çok büyük.`);
    }
    tx(db, () => {
      const now = Date.now();
      for (const k of del) if (okKey(k)) S.dataDel.run(a.user.id, k);
      for (const [k, v] of Object.entries(set)) S.dataPut.run(a.user.id, k, v, now);
      if (S.dataSize.get(a.user.id).n > DATA_TOTAL_MAX) fail(413, 'kota', 'Hesabının veri kotası doldu.');
    });
    return { ok: true };
  });

  /* ---------- Sayfa dosyaları ---------- */
  function serveStatic(req, res, url) {
    let rel;
    try { rel = decodeURIComponent(url.pathname); } catch { return send(res, 400, 'Hatalı adres'); }
    if (rel.includes('\0')) return send(res, 400, 'Hatalı adres');
    const parts = rel.split('/').filter(Boolean);
    if (parts.some(p => p.startsWith('.')) || HIDDEN_DIRS.has(parts[0])) return notFound(res);
    let file = path.join(root, ...parts);
    if (!file.startsWith(root)) return notFound(res);
    fs.stat(file, (e, st) => {
      if (!e && st.isDirectory()) {
        if (!url.pathname.endsWith('/')) { res.writeHead(301, { Location: basePath + url.pathname + '/' + url.search }); return res.end(); }
        file = path.join(file, 'index.html');
        return fs.stat(file, (e2, st2) => (e2 || !st2.isFile() ? notFound(res) : stream(file, st2)));
      }
      if (e || !st.isFile()) return notFound(res);
      stream(file, st);
    });
    function stream(f, st) {
      const etag = `W/"${st.size.toString(36)}-${Math.floor(st.mtimeMs).toString(36)}"`;
      const h = { 'Content-Type': TYPES[path.extname(f).toLowerCase()] || 'application/octet-stream', 'Cache-Control': 'no-cache', ETag: etag };
      if (req.headers['if-none-match'] === etag) { res.writeHead(304, h); return res.end(); }
      res.writeHead(200, { ...h, 'Content-Length': st.size });
      if (req.method === 'HEAD') return res.end();
      fs.createReadStream(f).pipe(res);
    }
  }
  function notFound(res) {
    const f = path.join(root, '404.html');
    if (fs.existsSync(f)) { res.writeHead(404, { 'Content-Type': TYPES['.html'] }); return fs.createReadStream(f).pipe(res); }
    send(res, 404, 'Sayfa bulunamadı');
  }
  function send(res, status, text) { res.writeHead(status, { 'Content-Type': 'text/plain; charset=utf-8' }); res.end(text); }
  function json(res, status, obj) {
    const body = JSON.stringify(obj);
    res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', 'Content-Length': Buffer.byteLength(body) });
    res.end(body);
  }

  async function handle(req, res) {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'same-origin');
    res.setHeader('X-Frame-Options', 'SAMEORIGIN');
    const url = new URL(req.url, 'http://yerel');
    // Alt klasörde yayın (ör. /10): önek varsa atılır (bazı barındırmalar zaten atarak iletir)
    if (basePath && (url.pathname === basePath || url.pathname.startsWith(basePath + '/'))) url.pathname = url.pathname.slice(basePath.length) || '/';
    if (!url.pathname.startsWith('/api/')) {
      if (req.method !== 'GET' && req.method !== 'HEAD') return send(res, 405, 'İzin verilmeyen yöntem');
      return serveStatic(req, res, url);
    }
    try {
      const fn = R[`${req.method} ${url.pathname}`];
      if (!fn) fail(404, 'bulunamadi', 'Böyle bir API ucu yok.');
      let body = {};
      if (req.method !== 'GET') {
        // Başka sitelerden gelen istekleri (CSRF) reddet
        const origin = req.headers.origin;
        const host = (trustProxy && req.headers['x-forwarded-host']) || req.headers.host;
        if (origin && origin !== 'null' && new URL(origin).host !== host) fail(403, 'kaynak', 'İzin verilmeyen kaynak.');
        if (!/^application\/json\b/i.test(req.headers['content-type'] || '') && req.headers['content-length'] !== '0' && req.headers['content-length'])
          fail(415, 'tur', 'İstek JSON olmalı.');
        body = await readBody(req);
      }
      json(res, 200, await fn(req, url, body, res));
    } catch (e) {
      if (e instanceof HttpError) return json(res, e.status, { hata: e.code, mesaj: e.message, ...(e.extra || {}) });
      log('Sunucu hatası:', e);
      json(res, 500, { hata: 'sunucu', mesaj: 'Sunucuda bir hata oluştu. Lütfen tekrar dene.' });
    }
  }

  const server = http.createServer((req, res) => { handle(req, res).catch(e => { log(e); try { json(res, 500, { hata: 'sunucu' }); } catch {} }); });
  server.on('close', () => { clearInterval(sweeper); try { db.close(); } catch {} });
  return { server, db };
}

module.exports = { createApp };
