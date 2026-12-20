/* Başlatma: node server/server.js   (veya Windows'ta sunucu-baslat.bat dosyasına çift tıkla)
   Ayarlar (ortam değişkenleri; hepsi isteğe bağlı):
     PORT=8080                 dinlenecek kapı (cPanel/Passenger kendisi verir)
     HOST=127.0.0.1            yalnızca bu bilgisayardan erişim; ağdan açmak için 0.0.0.0
     SITE_ADRESI=https://www.dikkatda.com/10   canlı adres; alt klasör, güvenli çerez ve e-posta bağlantıları buradan çıkar
     VEKIL=1                   bir ters vekilin (cPanel, Nginx) arkasında: gerçek ziyaretçi IP'si başlıktan okunur
     VERI_KLASORU=...          veritabanı ve e-posta kayıtlarının klasörü (varsayılan server/data)
     SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASS, MAIL_FROM   gerçek e-posta gönderimi
     OD_YEREL=0/1              doğrulama kodunu/sıfırlama bağlantısını sayfada göster (SMTP yoksa varsayılan açık) */
'use strict';
const [maj, min] = process.versions.node.split('.').map(Number);
if (maj < 22 || (maj === 22 && min < 13)) {
  console.error(`Bu sunucu Node.js 22.13 veya daha yenisini ister (sende ${process.versions.node} var). https://nodejs.org adresinden LTS sürümünü kur.`);
  process.exit(1);
}
const path = require('node:path');
const { createApp } = require('./app');
const { makeSmtpMailer } = require('./lib');
const E = process.env;
const PORT = +E.PORT || E.PORT || 8080, HOST = E.HOST || (E.PASSENGER_APP_ENV || E.SITE_ADRESI ? undefined : '127.0.0.1');
const smtp = E.SMTP_HOST && E.SMTP_USER && E.SMTP_PASS ? { host: E.SMTP_HOST, port: +E.SMTP_PORT || 465, user: E.SMTP_USER, pass: E.SMTP_PASS, from: E.MAIL_FROM || E.SMTP_USER } : null;
const dev = E.OD_YEREL ? E.OD_YEREL !== '0' : !smtp;
const { server } = createApp({
  dev, publicUrl: E.SITE_ADRESI || '', trustProxy: E.VEKIL === '1' || !!E.PASSENGER_APP_ENV,
  dataDir: E.VERI_KLASORU || path.join(__dirname, 'data'),
  sendMail: smtp ? makeSmtpMailer(smtp) : undefined,
});
server.on('error', e => {
  if (e.code === 'EADDRINUSE') console.error(`${PORT} kapısı kullanımda. Sunucu zaten açık olabilir; değilse PORT=8081 gibi başka bir kapı dene.`);
  else console.error(e);
  process.exit(1);
});
/* Barındırma "Restart" düğmesi (tmp/restart.txt) değişince süreç kendini kapatır; LiteSpeed/Passenger bir sonraki
   istekte yeni kodla yeniden başlatır. (LiteSpeed, çalışan Node sürecini kendiliğinden yenilemeyebiliyor.) */
const fs = require('node:fs');
const RESTART = path.join(__dirname, '..', 'tmp', 'restart.txt');
const mtime = () => { try { return fs.statSync(RESTART).mtimeMs; } catch { return 0; } };
const m0 = mtime();
setInterval(() => { if (mtime() !== m0) { console.log('Yeniden başlatma isteği alındı.'); server.close(); setTimeout(() => process.exit(0), 1500).unref(); } }, 5000).unref();
server.listen(PORT, HOST, () => {
  console.log(`\n🎮 Oyun Dünyası sunucusu çalışıyor: ${E.SITE_ADRESI || `http://localhost:${PORT}`}\n   E-posta: ${smtp ? 'SMTP ' + smtp.host : 'yerel (gönderilmez)'}  ·  Durdurmak için Ctrl+C\n`);
});
