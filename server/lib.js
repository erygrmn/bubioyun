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

module.exports = {
  hashPassword, verifyPassword, dummyVerify, token, sha256, code6,
  NAME_RE, EMAIL_RE, RESERVED, lowerTr, emailKey, strength, passwordProblem, ageOn, validBirth, mask, maskIp,
  rateLimit, rateCount, rateReset, makeMailer,
};
