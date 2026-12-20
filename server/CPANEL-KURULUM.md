# cPanel'e kurulum (dikkatda.com/10)

Gerekli: cPanel'de **Setup Node.js App** ve Node.js **22.13 veya üstü**.

## 1. Eski kopyayı kenara al
Dosya Yöneticisi → `public_html/10` klasörünün adını `10-eski` yap (yedek olarak kalsın).

## 2. Dosyaları yükle
1. Ana dizinde (public_html'in **dışında**, `/home/KULLANICI/`) `oyun10` adında bir klasör oluştur.
2. `oyun-dunyasi-canli.zip` dosyasını bu klasöre yükle, sağ tık → **Extract**.
   İçinde `index.html`, `assets/`, `en/`, `server/` görünmeli.

## 3. Uygulamayı oluştur
Setup Node.js App → **Create Application**:

| Alan | Değer |
|---|---|
| Node.js version | 22.13 veya üstü (listedeki en yüksek 22/24) |
| Application mode | Production |
| Application root | `oyun10` |
| Application URL | `dikkatda.com` / `10` |
| Application startup file | `server/server.js` |

**Environment variables** bölümüne ekle:

| Ad | Değer |
|---|---|
| `SITE_ADRESI` | `https://www.dikkatda.com/10` |

Create → **Restart**. https://www.dikkatda.com/10 açılmalı.

## 4. Gerçek e-posta (önerilir)
E-posta Hesapları → örn. `noreply@dikkatda.com` oluştur. Sonra uygulamanın ortam değişkenlerine ekle ve Restart et:

| Ad | Değer |
|---|---|
| `SMTP_HOST` | `mail.dikkatda.com` |
| `SMTP_PORT` | `465` |
| `SMTP_USER` | `noreply@dikkatda.com` |
| `SMTP_PASS` | o hesabın şifresi |
| `MAIL_FROM` | `noreply@dikkatda.com` |

SMTP ayarlanmadan doğrulama kodu sayfada görünür (deneme modu); herkese açık kullanımdan önce mutlaka ayarla.

## Güncelleme (dikkatda.com'daki kurulum)
Canlı kurulum cPanel **Git Version Control** ile `/home/dikkatda/oyun10` klasörüne, `sunucu-asama-1` dalından alındı.
1. Git Version Control → `oyun10` → Manage → Pull or Deploy → **Update from Remote**.
2. Setup Node.js App → `dikkatda.com/10` → **Restart**. Sunucu birkaç saniye içinde yeni kodla açılır.
Üye verileri `oyun10/server/data/` içinde durur, güncellemede silinmez.

## Sorun olursa
Uygulama sayfasında hata görünürse `oyun10/stderr.log` dosyasının içeriğini gönder.
