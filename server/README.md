# Oyun Dünyası sunucusu

Sitenin sayfalarını sunar ve `/api` altında gerçek üyelik ile veri kaydını çalıştırır.
Ek paket gerektirmez; yalnızca **Node.js 22.13 veya daha yenisi** (https://nodejs.org, LTS sürümü) gerekir.

## Çalıştırma

- Windows: proje klasöründeki **`sunucu-baslat.bat`** dosyasına çift tıkla. Tarayıcıda http://localhost:8080 açılır.
- Komut satırı: `node server/server.js`

Durdurmak için sunucu penceresinde `Ctrl+C`. Veriler `server/data/oyun.db` dosyasında durur (Git'e eklenmez).

## Yerel mod

Gerçek e-posta gönderilmez. Doğrulama kodları ve şifre sıfırlama bağlantıları
sunucu penceresinde gösterilir, `server/data/epostalar/` klasörüne yazılır ve kolay deneme için sayfada da görünür.
`OD_YEREL=0` ile sayfada gösterme kapatılır.

## Bu aşamada sunucuda olanlar (1. aşama)

| Özellik | Uç |
|---|---|
| Kullanıcı adı uygun mu | `GET /api/kullanici-adi?ad=` |
| Kayıt (13 yaş altında kod veliye gider) | `POST /api/kayit` |
| E-posta doğrulama, kodu yeniden gönderme | `POST /api/dogrula`, `POST /api/kod-tekrar` |
| Giriş, çıkış, oturum bilgisi | `POST /api/giris`, `POST /api/cikis`, `GET /api/ben` |
| Şifre sıfırlama | `POST /api/sifre-sifirla`, `GET /api/sifre-token`, `POST /api/sifre-yenile` |
| Şifre değiştirme, oturumlar, güvenlik kayıtları | `POST /api/sifre-degistir`, `GET /api/oturumlar`, `POST /api/oturum-kapat`, `GET /api/guvenlik-kayitlari` |
| Üye verilerinin kaydı | `GET /api/veri`, `PATCH /api/veri` |

Güvenlik: şifreler scrypt ile özetlenir, oturum `HttpOnly` + `SameSite=Lax` çerezde tutulur,
başka sitelerden gelen istekler reddedilir, giriş/kayıt/kod isteklerinde hız sınırı vardır.

## Veri kaydı nasıl çalışıyor

Sayfalar verilerini eskisi gibi tarayıcıya (localStorage) yazar. `assets/js/api.js` giriş yapan üyenin
bu kayıtlarını birkaç saniyede bir ve sayfadan çıkarken sunucuya gönderir; başka bir cihazda girişte geri yükler.
Coin, skor gibi hile yapılabilecek bilgiler sonraki aşamalarda sunucu kurallarına taşınacak.
Sunucu yokken (dosyadan açma, GitHub Pages) site eskisi gibi demo modunda çalışır.

## Testler

    cd server
    node --test test/*.test.js
