# ARMHC görev takibi

Başlarken Açık yerine araç adını ve dosyaları yaz. Bitirirken yapılan testi ve sonucu ekle. Aynı dosyaya dokunan işleri sırayla al.

| İş | Durum | Kabul koşulu |
|---|---|---|
| 01 · Sunucuda puan doğrulama | Uygulandı · tarayıcı kontrolü 06 | Seri ve görev ödülünü yalnız sunucu üretir. Dilsiz haritada hedef ile seçim sunucuda karşılaştırılır. Yanlış seçim puan getirmez. |
| 02 · Günlük keşif | Uygulandı · tarayıcı kontrolü 06 | Aynı kullanıcı, konu ve öğe için aynı gün yenileme ve eşzamanlı işlemler dahil toplam 5 XP verilir. Ertesi gün tekrar kazanılır. Gün sınırı README'de açıklanır. |
| 03 · Görev ödülü | Uygulandı · tarayıcı kontrolü 06 | Yalnız geçerli tarih aralığında ilerleme olur. Ödül tek kez kaydedilir. Toplam, geçmiş, haftalık XP ve bildirim aynı artışı gösterir. |
| 04 · Rozetler | Uygulandı · tarayıcı kontrolü 06 | Beş temel rozet ve yönetici tanımlı desteklenen kurallar doğru eşikte bir kez açılır. Desteklenmeyen kurallar açıkça belirtilir. |
| 05 · Teslim belgeleri | Açık | Temiz kurulum, ortam değişkeni adları, migration, seed, değişken görev ödülü, gerçek test kapsamı ve yapay zekâ katkıları README içinde günceldir. |
| 06 · Demo provası | Yerel test geçti · canlıda yalnızca genel sayfa kontrolü | Oyuncu kaydı, XP, rozet, profil, iki sıralama, yetki ayrımı ve yönetici ekleme/düzenleme/silme akışları test ortamında doğrulanır. Canlı akış ayrıca kontrol edilir. |
| 07 · Görev geçerliliği | Uygulandı · tarayıcı kontrolü 06 | Boş konu tüm konulara uygulanır. Geçersiz konu kaydedilmez. Profil ve puanlama aynı başlangıç ve bitiş kontrollerini uygular. |
| 08 · Kayıt tutarlılığı | Uygulandı · tarayıcı kontrolü 06 | Kısmi hata testinde tüm yazmalar geri alınır. Eşzamanlı tamamlamada tek ödül verilir. Başarısız kayıt öğrenciye açıkça bildirilir. |

Kalan iş 05 ve canlı sürümde oturumlu kontrol. 06 yerel sonuçları için tests/demo.mjs ve PROJECT_CONTEXT.md dosyalarına bak. 4.7 test kapsamı için FINAL_REVIEW.md dosyasına bak.

5.3 · Codex · Atlas ana ekranı tamamlandı. src/components, src/app ve src/lib/geo/map-engine.ts. Derlenmiş sayfalarda filtre, görünüm geçişleri ve detay kartı kontrol edildi. 5.4 için bölge geometrisini ve işaret yoğunluğunu incele.

5.4 · Codex · Arazi verisi, derinlik sıralaması, dönen kamera ve mobil gruplama uygulandı. Gerçek telefonda performans testi bekliyor.

5.5 · Codex · Konu modelleri, src/lib/geo ve MapWorkbench.tsx.

5.6 · Codex · Haftalık XP, 28 günlük takvim ve konu ilerlemesi tamamlandı. Yerel oturum ve misafir profili Edge üzerinde denendi.

5.7 · Codex · Kürsü, kişisel sıra, rozet ilerlemesi ve seviye bildirimleri tamamlandı. Gerçek telefonda kontrol bekliyor.

- 29.12.2026 · 5.8 · Codex · Gemini Medium incelemesi sonrası haritada yavaş sürükleme, yakınlaştırmadan kaydırmaya geçiş, mobil filtre paneli ve azaltılmış hareket desteği güncellendi. Edge dokunma simülasyonunda 320/390/844/1440 px sekme ve panel kontrolü, 390 px iki parmak testi ve akarsu hareket kontrolü geçti. Beş test, derleme ve lint başarılı. Gerçek telefon ve dilsiz harita puan akışı için 06 kapsamındaki kontroller sürüyor.

- 29.12.2026 · Codex · Bölge kamerası, dokuz konu için ortak seçim paneli, göl suyu filtresi ve tarım simgeleri tamamlandı. Dokuz otomatik test ve üretim derlemesi geçti. Yerel Edge denemesinde 320 ve 1440 px genişlikte tüm konularda filtreleme, boş liste, sıfırlama ve seçim kontrol edildi.

- 29.12.2026 · Kuşbakışı harita · Dokuz konu kuzey yukarıda olacak şekilde sabitlendi. Fare ve dokunma ile kaydırma, tekerlek, iki parmak, +/− ve sıfırlama Edge üzerinde doğrulandı. Bölgeye git menüsü yedi bölgeyi içeriyor. İnceleme kartındaki modeller korunuyor. 10 test geçti.

- 29.12.2026 · 6.1 · Mobil işaret ve etiket çakışmaları, aynı konumdaki hedefler, ağ hatasında yanıt rengi, iki parmak odağı, yüksek piksel yoğunluğu, boş tablo ve yatay ekran düzenlendi. Edge simülasyonunda 9 konu × 6 boyut × 2 tema için başlangıçta çizilen daire ve etiket kutularında kesişme ölçülmedi. 11 test ve yerel demo geçti. Fiziksel cihaz kontrolü yapılmadı.

- 29.12.2026 · [Ekonomi haritası](EKONOMI_2025.md) · 51 ölçütte il ve 39 ölçütte bölge lideri eklendi. 12 bölge sırası için yeterli dağılım bulunamadı. 12 test, üretim derlemesi, ESLint ve yerel demo geçti. Edge üzerinde 320, 390 ve 1280 piksel genişliklerinde manda ve büyükbaş geçişi ile Dilsiz mod kontrol edildi.

- Harita sembolleri ayrı seçilir. Turkuaz oklar ilişkili merkezleri, sarı ok il birincisini gösterir. Tek koordinatta birleştirilmiş iller ve ürünü belirsiz listeler otomatik eşlenmez. 9 konuda 3 ekran genişliğinde sembol sayısı ve çakışma, ayrıca Sivas–Malatya seçimi Edge’de doğrulandı. 13 test, derleme, ESLint ve demo geçti.

- Dokuz haritadaki birleşik kayıtlar ayrıldı. 445 kayıt, 27 ekran kontrolü ve dokuz dokunma/sıfırlama senaryosu denetlendi. Manda ve Mandalina ayrımı için tam ad önceliği eklendi. 15 test, yerel demo, ESLint ve üretim derlemesi geçti. Fiziksel cihazlarda ve her koordinat için sahada doğrulama yapılmadı.

- [Madenlerde il etiketleri ve kaynaklar](MADENLER.md) · İki haritada yedi madenin il eşleşmesi doğrulandı. Krom, bor, demir, Oltu taşı ve trona örnekleri Edge mobil görünümünde kontrol edildi.

- 30.12.2026 · İncele bölümünde coğrafi nedenler öne alındı. Dokuz konuda 445 kartın not alanı dolu. Kümes, mera ve ahır ayrımı ile madenlerin işlenme aşamaları güncellendi. 17 test, derleme, ESLint ve yerel demo geçti. Edge mobil simülasyonunda 360 pikselde Et tavuğu, Murgul ve Yedigöller kontrol edildi. Kaynak örnekleri [Bolu tarımsal yatırım rehberi](https://www.tarimorman.gov.tr/TRGM/TARYAT/Belgeler/Tar%C4%B1msal%20yat%C4%B1r%C4%B1m%20rehberi/Bolu%20Tar%C4%B1msal%20Yat%C4%B1r%C4%B1m%20Rehberi-2025.pdf#page=6), [Murgul](https://www.etibakir.com.tr/murgul-isletmesi) ve [Bandırma](https://www.etimaden.gov.tr/bandirma).

- 30.12.2026 · XP ve rozetler ortalanmış, kapatılabilir bildirimle gösterilir. Yanlış konum 4,2 saniye boyunca hedef şeridinde ve seçilen noktada işaretlenir. Test sonucu sunucunun verdiği XP ile birlikte seçeneklerin altında kalır. 17 test, üretim derlemesi, ESLint ve demo geçti. Edge üzerinde 360, 844 ve 1280 piksel genişlikler kontrol edildi.

- Harita performansı · Simge yerleşimi uzaklık karelerini kullanır. Göl kıyıları Path2D olarak önbellekte tutulur. Seçili akarsuda ikinci tuval yalnız kamera, boyut, ekran yoğunluğu, arazi yüklenmesi veya katman ayarı değişince tabanı yeniler. 18 test, derleme, ESLint ve arka plan yenileme kontrolü içeren yerel demo geçti. Edge simülasyonu ve 311efa2 karşılaştırmasında 480 görünümde simge konumları eşleşti. Fiziksel telefonda FPS ölçülmedi.
