/* Başlatma: node server/server.js   (veya Windows'ta sunucu-baslat.bat dosyasına çift tıkla)
   Ayarlar (isteğe bağlı ortam değişkenleri):
     PORT=8080          dinlenecek kapı
     HOST=127.0.0.1     yalnızca bu bilgisayardan erişim; aynı ağdaki cihazlardan açmak için 0.0.0.0
     OD_YEREL=0         doğrulama kodunu/sıfırlama bağlantısını yanıtta göstermeyi kapatır */
'use strict';
const [maj, min] = process.versions.node.split('.').map(Number);
if (maj < 22 || (maj === 22 && min < 13)) {
  console.error(`Bu sunucu Node.js 22.13 veya daha yenisini ister (sende ${process.versions.node} var). https://nodejs.org adresinden LTS sürümünü kur.`);
  process.exit(1);
}
const { createApp } = require('./app');
const PORT = +process.env.PORT || 8080, HOST = process.env.HOST || '127.0.0.1';
const { server } = createApp({ dev: process.env.OD_YEREL !== '0' });
server.on('error', e => {
  if (e.code === 'EADDRINUSE') console.error(`${PORT} kapısı kullanımda. Sunucu zaten açık olabilir; değilse PORT=8081 gibi başka bir kapı dene.`);
  else console.error(e);
  process.exit(1);
});
server.listen(PORT, HOST, () => {
  console.log(`\n🎮 Oyun Dünyası sunucusu çalışıyor: http://localhost:${PORT}\n   Veritabanı: server/data/oyun.db  ·  Durdurmak için bu pencerede Ctrl+C\n`);
});
