'use strict';
const test = require('node:test');
const assert = require('node:assert');
const os = require('node:os');
const fs = require('node:fs');
const path = require('node:path');
const { createApp } = require('../app');

const mails = [];
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'od-'));
const { server } = createApp({ dbFile: ':memory:', dataDir: dir, dev: true, log: () => {}, sendMail: (to, s, t) => mails.push({ to, s, t }) });
let base;
test.before(() => new Promise(ok => server.listen(0, '127.0.0.1', () => { base = `http://127.0.0.1:${server.address().port}`; ok(); })));
test.after(() => server.close());

function client() {
  let cookie = '';
  return async (method, p, body) => {
    const r = await fetch(base + p, { method, headers: { ...(body ? { 'Content-Type': 'application/json' } : {}), ...(cookie ? { Cookie: cookie } : {}) }, body: body ? JSON.stringify(body) : undefined });
    const sc = r.headers.get('set-cookie'); if (sc) cookie = sc.split(';')[0].endsWith('=') ? '' : sc.split(';')[0];
    return { status: r.status, data: await r.json().catch(() => null) };
  };
}
const REG = { ad: 'Oyuncu_1', eposta: 'oyuncu1@ornek.com', sifre: 'Guclu1234', gun: 5, ay: 3, yil: 2000, kosullar: true, kvkk: true };

test('kayıt → doğrulama → veri → çıkış → giriş', async () => {
  const c = client();
  let r = await c('GET', '/api/kullanici-adi?ad=Oyuncu_1'); assert.equal(r.data.uygun, true);
  r = await c('POST', '/api/kayit', { ...REG, sifre: 'kisa' }); assert.equal(r.status, 400); assert.equal(r.data.hata, 'sifre');
  r = await c('POST', '/api/kayit', REG); assert.equal(r.status, 200); const code = r.data.kod.devCode; assert.match(code, /^\d{6}$/);
  assert.equal(mails.at(-1).to, 'oyuncu1@ornek.com');
  r = await c('GET', '/api/kullanici-adi?ad=oyuncu_1'); assert.equal(r.data.uygun, false);
  r = await c('POST', '/api/giris', { kimlik: 'Oyuncu_1', sifre: REG.sifre }); assert.equal(r.status, 403); assert.equal(r.data.hata, 'dogrulanmadi');
  r = await c('POST', '/api/dogrula', { eposta: REG.eposta, kod: '000000' }); assert.equal(r.status, 400); assert.equal(r.data.kalan, 4);
  r = await c('POST', '/api/dogrula', { eposta: REG.eposta, kod: code }); assert.equal(r.status, 200); assert.equal(r.data.kullanici.name, 'Oyuncu_1');
  r = await c('GET', '/api/ben'); assert.equal(r.status, 200);
  r = await c('GET', '/api/veri'); assert.equal(JSON.parse(r.data.veri.profile).coin, 500);
  r = await c('PATCH', '/api/veri', { set: { favs: '[1,2]', session: 'x' } }); assert.equal(r.status, 400);
  r = await c('PATCH', '/api/veri', { set: { favs: '[1,2]' }, del: ['acctPrefs'] }); assert.equal(r.status, 200);
  r = await c('GET', '/api/veri'); assert.equal(r.data.veri.favs, '[1,2]'); assert.equal(r.data.veri.acctPrefs, undefined);
  r = await c('POST', '/api/cikis', {}); r = await c('GET', '/api/ben'); assert.equal(r.status, 401);
  r = await c('POST', '/api/giris', { kimlik: 'OYUNCU1@ornek.com', sifre: 'yanlis-sifre1' }); assert.equal(r.status, 401);
  r = await c('POST', '/api/giris', { kimlik: 'oyuncu1@ornek.com', sifre: REG.sifre, hatirla: true }); assert.equal(r.status, 200);
  r = await c('GET', '/api/veri'); assert.equal(r.data.veri.favs, '[1,2]');
  r = await c('POST', '/api/kayit', { ...REG, ad: 'Baska' }); assert.equal(r.status, 409); assert.equal(r.data.hata, 'eposta_kayitli');
});

test('şifre değiştirme, oturumlar ve sıfırlama', async () => {
  const a = client(), b = client();
  await a('POST', '/api/giris', { kimlik: 'Oyuncu_1', sifre: REG.sifre });
  await b('POST', '/api/giris', { kimlik: 'Oyuncu_1', sifre: REG.sifre });
  let r = await a('GET', '/api/oturumlar'); assert.ok(r.data.oturumlar.length >= 2);
  r = await a('POST', '/api/sifre-degistir', { mevcut: 'yanlis', yeni: 'YeniSifre99' }); assert.equal(r.data.hata, 'mevcut');
  r = await a('POST', '/api/sifre-degistir', { mevcut: REG.sifre, yeni: 'YeniSifre99', digerleri: true }); assert.equal(r.status, 200);
  r = await b('GET', '/api/ben'); assert.equal(r.status, 401);
  r = await a('GET', '/api/ben'); assert.equal(r.status, 200);
  r = await a('POST', '/api/sifre-sifirla', { eposta: 'yok@ornek.com' }); assert.equal(r.status, 200); assert.equal(r.data.devLink, undefined);
  r = await a('POST', '/api/sifre-sifirla', { eposta: REG.eposta }); const t = r.data.devLink.split('token=')[1];
  r = await a('GET', '/api/sifre-token?t=' + t); assert.equal(r.status, 200);
  r = await a('POST', '/api/sifre-yenile', { token: t, sifre: 'BaskaSifre77' }); assert.equal(r.status, 200);
  r = await a('GET', '/api/ben'); assert.equal(r.status, 401);
  r = await a('POST', '/api/sifre-yenile', { token: t, sifre: 'BaskaSifre78' }); assert.equal(r.data.hata, 'kullanildi');
  r = await a('POST', '/api/giris', { kimlik: 'Oyuncu_1', sifre: 'BaskaSifre77' }); assert.equal(r.status, 200);
  r = await a('GET', '/api/guvenlik-kayitlari'); assert.ok(r.data.kayitlar.some(k => k.event.includes('sıfırlandı')));
});

test('çocuk hesabı kodu veliye gider; sayfalar ve gizli klasörler', async () => {
  const c = client(), y = new Date().getFullYear() - 9;
  let r = await c('POST', '/api/kayit', { ...REG, ad: 'Minik', eposta: 'minik@ornek.com', yil: y }); assert.equal(r.data.hata, 'veli');
  r = await c('POST', '/api/kayit', { ...REG, ad: 'Minik', eposta: 'minik@ornek.com', yil: y, veliEposta: 'veli@ornek.com' });
  assert.equal(r.status, 200); assert.equal(mails.at(-1).to, 'veli@ornek.com');
  let p = await fetch(base + '/giris.html'); assert.equal(p.status, 200);
  p = await fetch(base + '/'); assert.equal(p.status, 200);
  p = await fetch(base + '/server/data/oyun.db'); assert.equal(p.status, 404);
  p = await fetch(base + '/%2e%2e/etc/passwd'); assert.equal(p.status, 404);
  p = await fetch(base + '/.git/config'); assert.equal(p.status, 404);
  p = await fetch(base + '/api/cikis', { method: 'POST', headers: { Origin: 'http://kotu.site', 'Content-Type': 'application/json' }, body: '{}' }); assert.equal(p.status, 403);
});

test('alt klasörde yayın (SITE_ADRESI=https://ornek.com/10)', async () => {
  const { server: s2 } = createApp({ dbFile: ':memory:', dataDir: dir, dev: true, log: () => {}, sendMail: () => {}, publicUrl: 'https://ornek.com/10', trustProxy: true });
  await new Promise(ok => s2.listen(0, '127.0.0.1', ok)); const b = `http://127.0.0.1:${s2.address().port}`;
  try {
    assert.equal((await fetch(b + '/10/giris.html')).status, 200);
    assert.equal((await fetch(b + '/giris.html')).status, 200);           // önek atılarak iletilirse de çalışır
    assert.equal((await fetch(b + '/10/api/durum')).status, 200);
    const r = await fetch(b + '/10/en', { redirect: 'manual' }); assert.equal(r.headers.get('location'), '/10/en/');
    let x = await fetch(b + '/10/api/kayit', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ ...REG, ad: 'Alt_klasor', eposta: 'alt@ornek.com' }) });
    const code = (await x.json()).kod.devCode;
    x = await fetch(b + '/10/api/dogrula', { method: 'POST', headers: { 'Content-Type': 'application/json', Origin: 'https://ornek.com', 'X-Forwarded-Host': 'ornek.com' }, body: JSON.stringify({ eposta: 'alt@ornek.com', kod: code }) });
    assert.equal(x.status, 200); assert.match(x.headers.get('set-cookie'), /Path=\/10; HttpOnly; SameSite=Lax; Secure/);
  } finally { s2.close(); }
});
