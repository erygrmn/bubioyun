/* =========================================================
   OYUN DÜNYASI – İçerik verisi (duyurular, blog, destek)
   Gerçek sistemde bu veriler API'den gelir.
   ========================================================= */

const ANNOUNCEMENTS = [
  {id:1, cat:'Etkinlik', e:'🏆', bg:'linear-gradient(135deg,#ffb23a,#8b1fd8)', date:'10 Aralık 2026', pin:true,
   title:'Sezon 8: Oyun Olimpiyatları başladı!',
   sum:'Tüm kategorilerde yarış, ülkene ve takımına puan kazandır. Sezon ödülleri seni bekliyor.',
   body:['Oyun Olimpiyatları Sezon 8 resmi olarak başladı! Sezon boyunca oynadığın her oyun, hem kendi sıralamana hem de şehrinin ve takımının toplam puanına katkı sağlayacak.',
         'Sezon 4 hafta sürecek. Her hafta farklı bir kategori öne çıkacak ve o kategoride kazanılan puanlar 2 kat sayılacak.',
         '**Sezon ödülleri:** İlk 100 oyuncuya özel rozet, ilk 10 oyuncuya Premium üyelik ve elmas ödülleri verilecek.',
         'Turnuva kuralları için Turnuva Kuralları sayfasını incelemeyi unutma. İyi eğlenceler!']},
  {id:2, cat:'Güncelleme', e:'🚀', bg:'linear-gradient(135deg,#22e3ff,#5a1fc8)', date:'6 Aralık 2026',
   title:'Yeni özellik: Oyun Karşılaştırma',
   sum:'Artık oyunları zorluk, süre ve puanlarına göre yan yana karşılaştırabilirsin.',
   body:['Oyun Karşılaştırma aracı yayında! Aynı anda 4 oyunu seçip zorluk, ortalama oyun süresi, bölüm sayısı ve editör puanına göre karşılaştırabilirsin.',
         'Araç, oyun alışkanlıklarına göre sana en uygun oyunu da öneriyor. Menüdeki "Oyun Karşılaştırma" bağlantısından hemen dene.']},
  {id:3, cat:'Bakım', e:'🛠️', bg:'linear-gradient(135deg,#7a7a9a,#2a2a5a)', date:'3 Aralık 2026',
   title:'Planlı bakım: 14 Aralık 03:00 – 04:00',
   sum:'Sunucu altyapısı güncellemesi nedeniyle kısa süreli kesinti yaşanabilir.',
   body:['14 Aralık 2026 Pazar günü 03:00 – 04:00 saatleri arasında sunucu altyapımızda planlı bakım çalışması yapılacaktır.',
         'Bu süre içinde çevrimiçi oyunlar, turnuvalar ve mağaza geçici olarak kullanılamayabilir. Kayıtlı oyun ilerlemen etkilenmeyecektir.',
         'Güncel durumu Sistem Durumu sayfasından takip edebilirsin.']},
  {id:4, cat:'Oyun', e:'🎮', bg:'linear-gradient(135deg,#ff6a3d,#c0282a)', date:'28 Kasım 2026',
   title:'Bu hafta 12 yeni oyun eklendi',
   sum:'Korsan Hazinesi, Blok İnşa Dünyası ve daha fazlası Yeni Oyunlar sayfasında.',
   body:['Bu hafta kataloğumuza 12 yeni HTML5 oyun eklendi. Öne çıkanlar: Korsan Hazinesi, Blok İnşa Dünyası, Köprü Ustası ve Okçu Efsanesi.',
         'Yeni oyunları ilk oynayanlara özel "Kaşif" rozeti veriliyor!']},
  {id:5, cat:'Topluluk', e:'🤝', bg:'linear-gradient(135deg,#27e07a,#1a6a8a)', date:'20 Kasım 2026',
   title:'Topluluk kuralları güncellendi',
   sum:'Sohbet ve yorum alanlarında daha güvenli bir deneyim için kurallarımızı yeniledik.',
   body:['Topluluğumuzu herkes için güvenli ve keyifli tutmak amacıyla Topluluk Kuralları metnimizi güncelledik.',
         'Başlıca değişiklikler: kullanıcı adlarına ilişkin yeni kurallar, raporlama sürecinin hızlandırılması ve tekrar eden ihlallerde uygulanacak yaptırımların netleştirilmesi.']},
  {id:6, cat:'Güncelleme', e:'📱', bg:'linear-gradient(135deg,#c54dff,#2a1070)', date:'12 Kasım 2026',
   title:'Mobil deneyim iyileştirildi',
   sum:'Oyun Dünyası artık telefonlarda daha hızlı ve kullanışlı.',
   body:['Mobil cihazlarda sayfa yüklenme süreleri ortalama %35 kısaldı. Menü, arama ve oyun kartları küçük ekranlara göre yeniden düzenlendi.']}
];

const POSTS = [
  {id:1, cat:'Rehber', e:'🏎️', bg:'linear-gradient(135deg,#ff6a3d,#5a1fc8)', date:'9 Aralık 2026', read:6, author:['Elif K.','👩','Editör'],
   title:'Yarış oyunlarında rekor kırmanın 7 sırrı',
   sum:'Viraj alma, nitro zamanlaması ve pist ezberleme taktikleriyle süreni saniyeler içinde düşür.',
   body:[['h','1. Pisti tanı'],['p','Her pistin kendine özgü virajları ve kısayolları vardır. İlk birkaç turu hız için değil, pisti öğrenmek için kullan.'],
         ['h','2. Frene erken bas, gaza erken bas'],['p','Virajlara girmeden önce yavaşla, viraj ortasından itibaren gaza bas. Çıkış hızı, giriş hızından daha önemlidir.'],
         ['h','3. Nitroyu düzlüklere sakla'],['p','Nitroyu virajda kullanmak çoğu zaman savrulmana neden olur. Uzun düzlükler nitro için en verimli yerlerdir.'],
         ['h','4. Çarpışmalardan kaçın'],['p','Bir çarpışma hızını yarıdan fazla düşürebilir. Trafikte riskli sollamalar yerine güvenli şeritleri tercih et.'],
         ['h','5–7. Tekrar, analiz, sabır'],['p','Rekorlar genellikle onlarca denemenin sonucudur. Her denemeden sonra nerede zaman kaybettiğini düşün ve küçük iyileştirmelere odaklan.']]},
  {id:2, cat:'Ebeveyn', e:'👨‍👩‍👧', bg:'linear-gradient(135deg,#27e07a,#1a6a8a)', date:'4 Aralık 2026', read:5, author:['Murat D.','🧔','Topluluk Ekibi'],
   title:'Çocuklar için güvenli oyun deneyimi: Ebeveyn rehberi',
   sum:'Oyun süresi sınırları, içerik filtreleri ve sohbet ayarlarıyla çocuğunuz için güvenli bir ortam oluşturun.',
   body:[['p','Oyunlar çocukların gelişimine katkı sağlayabilir; ancak doğru ayarlar ve ebeveyn rehberliği ile.'],
         ['h','Oyun süresini birlikte belirleyin'],['p','Ebeveyn Kontrolü panelinden günlük oyun süresi sınırı koyabilirsiniz. Süre dolduğunda çocuğunuz nazik bir uyarı alır.'],
         ['h','Yaşa uygun içerik'],['p','Oyunlar yaş gruplarına göre etiketlenir. İçerik filtresiyle yalnızca uygun yaş grubundaki oyunların görünmesini sağlayabilirsiniz.'],
         ['h','Sohbeti kontrol edin'],['p','Sohbet özelliğini tamamen kapatabilir veya yalnızca hazır mesajlarla sınırlandırabilirsiniz.']]},
  {id:3, cat:'Geliştirici', e:'💻', bg:'linear-gradient(135deg,#22e3ff,#2a1070)', date:'27 Kasım 2026', read:8, author:['Can Y.','👨‍💻','Geliştirici İlişkileri'],
   title:'İlk HTML5 oyununu Oyun Dünyası\'nda yayınla',
   sum:'Geliştirici Paneli ile oyununu yükle, test et ve milyonlarca oyuncuya ulaştır.',
   body:[['p','Oyun Dünyası, bağımsız geliştiricilerin HTML5 oyunlarını kolayca yayınlayabilmesi için tasarlandı.'],
         ['h','1. Geliştirici hesabı aç'],['p','Profilinden Geliştirici Paneli\'ni etkinleştir ve Geliştirici Sözleşmesi\'ni onayla.'],
         ['h','2. Oyununu paketle'],['p','Oyununun index.html dosyasını ve tüm kaynaklarını tek bir ZIP dosyası halinde hazırla. Maksimum boyut 50 MB\'dır.'],
         ['h','3. Yükle ve test et'],['p','Yükleme sonrası oyunun güvenli bir test ortamında açılır. Mobil ve masaüstü uyumluluğunu buradan kontrol edebilirsin.'],
         ['h','4. İncelemeye gönder'],['p','Editör ekibimiz oyununu genellikle 3 iş günü içinde inceler ve yayına alır.']]},
  {id:4, cat:'Haber', e:'🏆', bg:'linear-gradient(135deg,#ffb23a,#8b1fd8)', date:'21 Kasım 2026', read:4, author:['Elif K.','👩','Editör'],
   title:'Sezon 7 şampiyonları belli oldu',
   sum:'TurboKlan üst üste ikinci kez zirvede! İşte sezonun en çok konuşulan anları.',
   body:[['p','Sezon 7, rekor katılımla sona erdi. 48 ligde toplam 2,1 milyon maç oynandı.'],
         ['h','Takım sıralaması'],['p','TurboKlan 18.420 XP ile zirvede yer alırken OyunAvcıları ve ZaferEkibi onu takip etti.'],
         ['h','Sezonun oyunu'],['p','Şehir Yarışı 3D, sezon boyunca en çok oynanan ve en yüksek puan alan oyun oldu.']]},
  {id:5, cat:'Rehber', e:'🧩', bg:'linear-gradient(135deg,#ff4fd8,#3b2fd8)', date:'15 Kasım 2026', read:5, author:['Zeynep A.','👧','İçerik Ekibi'],
   title:'Bulmaca oyunlarının beyne 5 faydası',
   sum:'Hafıza, dikkat ve problem çözme becerilerini eğlenerek geliştir.',
   body:[['p','Bulmaca oyunları yalnızca eğlenceli değil, aynı zamanda zihinsel becerileri de destekler.'],
         ['h','Hafıza ve dikkat'],['p','Desenleri hatırlamak ve eşleştirmek kısa süreli hafızayı çalıştırır.'],
         ['h','Problem çözme'],['p','Her bölüm yeni bir problem sunar; farklı stratejiler denemek esnek düşünmeyi geliştirir.']]},
  {id:6, cat:'Haber', e:'🌍', bg:'linear-gradient(135deg,#5fe0ff,#1f8a4a)', date:'8 Kasım 2026', read:3, author:['Murat D.','🧔','Topluluk Ekibi'],
   title:'Oyun Dünyası 2,4 milyon oyuncuya ulaştı',
   sum:'Topluluğumuz büyümeye devam ediyor. Teşekkürler!',
   body:[['p','Oyun Dünyası artık 2,4 milyondan fazla kayıtlı oyuncuya ev sahipliği yapıyor. Bu yolculukta bizimle olan herkese teşekkür ederiz.']]}
];

const TICKET_SEED = [
  {id:'DT-10482', subject:'Turnuva ödülüm hesabıma geçmedi', cat:'Turnuva & Ödüller', game:'Şehir Yarışı 3D', prio:'Yüksek', status:'wait', date:'8 Aralık 2026',
   msgs:[['user','8 Aralık 2026 14:20','Haftalık Yarış Turnuvası\'nda 3. oldum ama 2.500 coin ödülüm hesabıma geçmedi.'],
         ['staff','8 Aralık 2026 16:05','Merhaba ShadowTR, bildirimin için teşekkürler. Turnuva sonuçları doğrulama sürecinde. Ödüller 48 saat içinde hesabına tanımlanacak.']]},
  {id:'DT-10377', subject:'Oyun kaydım silindi', cat:'Hesap & Kayıt', game:'Orman Macerası', prio:'Normal', status:'done', date:'2 Aralık 2026',
   msgs:[['user','2 Aralık 2026 10:12','Orman Macerası\'nda 32. bölümdeydim, bugün girince 1. bölümden başladı.'],
         ['staff','2 Aralık 2026 11:40','Kayıtlı bulut yedeğinden ilerlemeni geri yükledik. Oyunu yeniden açtığında 32. bölümden devam edebilirsin.'],
         ['user','2 Aralık 2026 12:02','Düzeldi, çok teşekkürler!']]},
  {id:'DT-10215', subject:'Premium ödemesi iki kez çekildi', cat:'Ödeme & Premium', game:'-', prio:'Yüksek', status:'closed', date:'21 Kasım 2026',
   msgs:[['user','21 Kasım 2026 09:30','Premium üyelik için kartımdan iki kez ödeme alındı.'],
         ['staff','21 Kasım 2026 13:15','Mükerrer ödeme iade edildi. Tutarın kartına yansıması bankana bağlı olarak 3-7 iş günü sürebilir.']]}
];
const TICKET_STATUS = {open:'Açık', wait:'Yanıt Bekleniyor', done:'Çözüldü', closed:'Kapatıldı'};
function allTickets() { return [...store.get('tickets', []), ...TICKET_SEED]; }

function postCard(p, href) {
  return `<a class="post-card" href="${href}?id=${p.id}">
    <div class="cover" style="background:${p.bg}">${p.e}<span class="gbadge purple">${p.cat}</span></div>
    <div class="body"><h3>${p.title}</h3><p>${p.sum}</p>
      <div class="meta"><span>📅 ${p.date}</span>${p.read ? `<span>⏱ ${p.read} dk okuma</span>` : ''}</div></div></a>`;
}
/* **kalın** işaretini <b> yapar */
const md = t => t.replace(/\*\*(.+?)\*\*/g, '<b>$1</b>');
