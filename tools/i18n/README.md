# İngilizce sürüm (/en/) üretimi

Türkçe sayfalar kökte, İngilizce kopyaları `en/` klasöründedir. `en/` elle düzenlenmez; Türkçe sayfa değişince yeniden üretilir.

    python tools/i18n/build_en.py . tools/i18n

- `keys.json` + `en0.txt`…`en8.txt`: Türkçe metin → İngilizce (satır: `sıra<TAB>çeviri`, `=` çevrilmez demek).
- `extra.txt`: sonradan eklenen çeviriler (`Türkçe<TAB>English`, `{0}` yer tutuculu kalıplar olabilir).
- `phrases.tsv`: içinde bağlantı/kalın yazı olan, sözcük sırası değişen cümleler (HTML parçası olarak).
- `extract.py`: sitedeki çevrilecek metinleri bulur. Yeni metinleri görmek için:
  `python tools/i18n/extract.py . yeni.json` → `keys.json`'da olmayanları `extra.txt`'ye ekle.

Çalışma anında `assets/js/i18n.js`, sayfa betiklerinin ürettiği metinleri aynı sözlükle (`assets/js/i18n-en.js`) çevirir.
Kodda görünen metni veri olarak okumak gerekirse `T0(el)` kullanılır (özgün Türkçe metni verir).
