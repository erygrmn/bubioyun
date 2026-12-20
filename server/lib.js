/* Ortak yardımcılar: şifre özeti, belirteçler, doğrulama kuralları, hız sınırı, e-posta */
'use strict';
const crypto = require('node:crypto');
const fs = require('node:fs');
const path = require('node:path');

/* ---- Şifre özeti (scrypt; Node'da yerleşik, ek paket gerekmez) ---- */
const SCRYPT = { N: 16384, r: 8, p: 1, len: 32 };
function hashPassword(pw) {
  const salt = crypto.randomBytes(16);
  return new Promise((ok, no) => crypto.scrypt(pw, salt, SCRYPT.len, { N: SCRYPT.N, r: SCRYPT.r, p: SCRYPT.p }, (e, key) =>
    e ? no(e) : ok(`scrypt$${SCRYPT.N}$${SCRYPT.r}$${SCRYPT.p}$${salt.toString('base64')}$${key.toString('base64')}`)));
}
function verifyPassword(pw, stored) {
  const [alg, N, r, p, salt, key] = String(stored).split('$');
  if (alg !== 'scrypt') return Promise.resolve(false);
  const want = Buffer.from(key, 'base64');
  return new Promise(ok => crypto.scrypt(pw, Buffer.from(salt, 'base64'), want.length, { N: +N, r: +r, p: +p }, (e, got) =>
    ok(!e && crypto.timingSafeEqual(got, want))));
}
// Kullanıcı bulunamadığında da aynı sürede yanıt vermek için sahte özet
let DUMMY_HASH = null;
hashPassword('yer-tutucu-sifre').then(h => { DUMMY_HASH = h; });
const dummyVerify = pw => verifyPassword(pw, DUMMY_HASH || 'scrypt$16384$8$1$AAAA$AAAA');

/* ---- Belirteçler ---- */
const token = (bytes = 32) => crypto.randomBytes(bytes).toString('base64url');
const sha256 = s => crypto.createHash('sha256').update(String(s)).digest('hex');
const code6 = () => String(crypto.randomInt(100000, 1000000));

/* ---- Kurallar (önyüzdeki uye-ol.html ile aynı) ---- */
const NAME_RE = /^[A-Za-z0-9_.ÇĞİÖŞÜçğıöşü]{3,16}$/;
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const RESERVED = ['admin', 'administrator', 'moderator', 'destek', 'oyundunyasi', 'yonetim', 'yönetim', 'sistem', 'root'];
const lowerTr = s => String(s).toLocaleLowerCase('tr');
const emailKey = s => String(s).trim().toLowerCase();
function strength(p) {
  let s = 0; if (p.length >= 8) s++; if (p.length >= 12) s++;
  if (/[A-ZÇĞİÖŞÜ]/.test(p) && /[a-zçğıöşü]/.test(p)) s++; if (/\d/.test(p)) s++; if (/[^\wÇĞİÖŞÜçğıöşü]/.test(p)) s++;
  if (/^(1234|qwer|sifre|password|abc)/i.test(p)) s = 0; return s;
}
function passwordProblem(pw, name) {
  if (typeof pw !== 'string' || pw.length < 8 || pw.length > 128 || strength(pw) < 3) return 'Şifre en az 8 karakter olmalı ve harf ile rakam içermeli.';
  if (name && lowerTr(pw).includes(lowerTr(name))) return 'Şifre kullanıcı adını içermemeli.';
  return null;
}
function ageOn(birth, now = new Date()) {
  const [y, m, d] = birth.split('-').map(Number);
  let a = now.getFullYear() - y;
  if (now.getMonth() + 1 < m || (now.getMonth() + 1 === m && now.getDate() < d)) a--;
  return a;
}
function validBirth(y, m, d) {   // m: 1–12
  if (![y, m, d].every(Number.isInteger)) return null;
  const dt = new Date(Date.UTC(y, m - 1, d));
  if (dt.getUTCFullYear() !== y || dt.getUTCMonth() !== m - 1 || dt.getUTCDate() !== d) return null;
  if (y < 1900 || dt > new Date()) return null;
  return `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
}
const mask = e => String(e).replace(/^(.{2})[^@]*(@.*)$/, '$1•••$2');
const maskIp = ip => {
  ip = String(ip || '').replace(/^::ffff:/, '');
  if (ip.includes('.')) { const p = ip.split('.'); return `${p[0]}.•••.•••.${p[3]}`; }
  return ip ? ip.split(':').slice(0, 2).join(':') + ':•••' : '';
};

/* ---- Bellekte basit hız sınırı ---- */
const buckets = new Map();
function rateLimit(key, max, windowMs) {
  const now = Date.now(), b = (buckets.get(key) || []).filter(t => now - t < windowMs);
  if (b.length >= max) { buckets.set(key, b); return false; }
  b.push(now); buckets.set(key, b); return true;
}
const rateCount = (key, windowMs) => (buckets.get(key) || []).filter(t => Date.now() - t < windowMs).length;
const rateReset = key => buckets.delete(key);
setInterval(() => { const now = Date.now(); for (const [k, v] of buckets) if (!v.some(t => now - t < 36e5)) buckets.delete(k); }, 6e5).unref();

/* ---- E-posta ----
   Yerel modda gerçek e-posta gönderilmez: her ileti server/data/epostalar/ klasörüne .txt olarak yazılır
   ve sunucu penceresinde gösterilir. Barındırmaya geçerken burası bir e-posta servisine bağlanacak. */
function makeMailer(dir, log = console.log) {
  return function sendMail(to, subject, text) {
    fs.mkdirSync(dir, { recursive: true });
    const file = path.join(dir, `${new Date().toISOString().replace(/[:.]/g, '-')}-${crypto.randomBytes(3).toString('hex')}.txt`);
    fs.writeFileSync(file, `Kime: ${to}\nKonu: ${subject}\n\n${text}\n`, 'utf8');
    log(`\n📧 E-posta (yerel, gönderilmedi) → ${to}\n   Konu: ${subject}\n   ${text.split('\n').join('\n   ')}\n`);
  };
}

/* ---- Gerçek e-posta: SMTP (ör. cPanel'deki bir e-posta hesabı). Ek paket gerektirmez. ----
   Ayarlar: SMTP_HOST, SMTP_PORT (465 = SSL, 587 = STARTTLS), SMTP_USER, SMTP_PASS, MAIL_FROM */
const net = require('node:net');
const tls = require('node:tls');
function smtpSend(cfg, to, subject, text) {
  return new Promise((resolve, reject) => {
    const port = +cfg.port || 465, implicit = cfg.secure ?? port === 465;
    let sock = implicit ? tls.connect({ host: cfg.host, port, servername: cfg.host, ...(cfg.tls || {}) }) : net.connect({ host: cfg.host, port });
    sock.setTimeout(20000, () => { sock.destroy(); reject(new Error('SMTP zaman aşımı')); });
    let buf = '', waiter = null;
    const onData = d => { buf += d.toString('utf8'); const lines = buf.split('\r\n'); const last = lines[lines.length - 2];
      if (last && /^\d{3} /.test(last) && waiter) { const w = waiter; waiter = null; const all = buf; buf = ''; w(all, +last.slice(0, 3)); } };
    const attach = s => { s.on('data', onData); s.on('error', reject); };
    attach(sock);
    const expect = (code) => new Promise((ok, no) => { waiter = (all, c) => (String(c)[0] === String(code)[0] ? ok(all) : no(new Error('SMTP: ' + all.trim()))); });
    const cmd = (line, code) => { const p = expect(code); sock.write(line + '\r\n'); return p; };
    const b64 = v => Buffer.from(v, 'utf8').toString('base64');
    const from = cfg.from || cfg.user;
    const addr = v => (String(v).match(/<([^>]+)>/) || [, v])[1];
    (async () => {
      await expect(220);
      await cmd('EHLO oyun-dunyasi', 250);
      if (!implicit) {
        await cmd('STARTTLS', 220);
        sock.removeListener('data', onData);
        sock = tls.connect({ socket: sock, servername: cfg.host, ...(cfg.tls || {}) }); attach(sock);
        await new Promise(ok => sock.once('secureConnect', ok));
        await cmd('EHLO oyun-dunyasi', 250);
      }
      await cmd('AUTH LOGIN', 334); await cmd(b64(cfg.user), 334); await cmd(b64(cfg.pass), 235);
      await cmd(`MAIL FROM:<${addr(from)}>`, 250);
      await cmd(`RCPT TO:<${addr(to)}>`, 250);
      await cmd('DATA', 354);
      const body = [
        `From: =?UTF-8?B?${b64('Oyun Dünyası')}?= <${addr(from)}>`, `To: <${addr(to)}>`, `Subject: =?UTF-8?B?${b64(subject)}?=`,
        `Date: ${new Date().toUTCString()}`, `Message-ID: <${crypto.randomBytes(12).toString('hex')}@${addr(from).split('@')[1] || 'localhost'}>`,
        'MIME-Version: 1.0', 'Content-Type: text/plain; charset=UTF-8', 'Content-Transfer-Encoding: base64', '',
        b64(text).replace(/.{76}/g, '$&\r\n'),
      ].join('\r\n');
      await cmd(body + '\r\n.', 250);
      await cmd('QUIT', 221).catch(() => {});
      sock.end(); resolve();
    })().catch(e => { try { sock.destroy(); } catch {} reject(e); });
  });
}
function makeSmtpMailer(cfg, log = console.log) {
  return function sendMail(to, subject, text) {
    smtpSend(cfg, to, subject, text).then(() => log(`📧 E-posta gönderildi → ${mask(to)} (${subject})`), e => log(`⚠️ E-posta gönderilemedi → ${mask(to)}: ${e.message}`));
  };
}

module.exports = {
  smtpSend, makeSmtpMailer,
  hashPassword, verifyPassword, dummyVerify, token, sha256, code6,
  NAME_RE, EMAIL_RE, RESERVED, lowerTr, emailKey, strength, passwordProblem, ageOn, validBirth, mask, maskIp,
  rateLimit, rateCount, rateReset, makeMailer,
};
