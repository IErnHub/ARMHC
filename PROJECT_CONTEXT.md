# ARMHC ortak proje notları

[2025 tarım ve hayvancılık verileri](docs/EKONOMI_2025.md) 50 ayrı kartta 51 ölçüt içeriyor. Haşhaş tohumu ve kapsülü aynı bitkinin aynı ildeki iki ölçütüdür. İl ve bölge liderleri bağımsızdır. Kesikli ok seçilen ölçütün il merkezini gösterir. Dilsiz modda bu ipuçları gizlenir.

[5.1 ekran incelemesi](docs/UI_REVIEW.md) ve [5.2 Atlas tasarım önerisi](docs/DESIGN.md) hazır. 5.3 ile Atlas çalışma ekranı uygulandı. 5.4 ile yerel yükselti verisi eklendi. 5.5 ile temsili konu modelleri eklendi. 5.6 öğrenci istatistikleri tamamlandı. 5.7 liderlik ve rozetler tamamlandı. 5.8 mobil kullanım ve animasyon düzenlemeleri tamamlandı. Yerel demo provası tamamlandı. Sırada teslim belgeleri ve final yönergesi kontrolü var.

KPSS ve YKS öğrencileri dokuz coğrafya konusunu kuşbakışı harita, dilsiz harita ve testlerle çalışır. Next.js App Router ve TypeScript arayüzü, Auth.js oturumları, Prisma ve PostgreSQL kalıcı ilerlemeyi yönetir.

## Nereden başlamalı

- [Görevler ve kabul koşulları](docs/TASKS.md) güncel çalışma sırasını gösterir.
- [Final incelemesi](docs/FINAL_REVIEW.md) yönerge ile kodun karşılaştırmasını içerir.
- [README](README.md) ekip, kurulum ve oyun kurallarını açıklar. Yerel GEMINI_HANDOFF.md ilk devir özetidir.
- [Canlı uygulama](https://armhc.vercel.app) ve yerel geliştirme ortamını ayrı değerlendir.

## İş bölümü

1. Eren görevi belirler. Başlarken git status --short çalıştır. Görev satırına çalışan aracı ve düzenlenecek dosyaları yaz. Diğer aracın açık dosyalarında eşzamanlı değişiklik yapma.
2. Codex ana ajan, Gemini yardımcı inceleyicidir. Codex gerektiğinde Antigravity CLI üzerinden tek tur inceleme ister. Gemini bulguları bildirir, Codex koddan doğrular ve değişiklikleri uygular. Bağlantı kurulamadığında incelemeyi yapılmış sayma.
3. Kod değişince npm run lint ve npm run build çalıştır. Sonuçları ve yapılmayan testleri belirt. Gizli değerleri veya hesap bilgilerini ortak kayıtlara yazma.
4. Her tamamlanan ve kontrol edilen adım için Codex ayrı bir yerel Git commit’i oluşturur. Türkçe başlık ve açıklamada değişikliği, gerekçeyi ve kontrol sonucunu belirtir. Yalnızca o adıma ait dosyaları ekler. Eren ayrıca istemedikçe push yapılmaz.
5. Final yönergesi ve öğrenci ihtiyaçları doğrultusunda arayüz, görseller, 3B modeller ve kod mimarisi köklü biçimde değiştirilebilir. Mevcut kullanıcı verilerini koru. Bu kararlar ilk devir notlarındaki eski tasarım ve commit tercihlerinin yerini alır.

## Kodda izlenecek akış

MapWorkbench → src/app/actions/study.ts → src/lib/gamification.ts ve Prisma. Misafir önizlemesi ile oturum açmış oyuncunun verisini ayrı değerlendir. Haftalık sıralama ActivityLog kayıtlarından hesaplanır. Yönetici işlemleri src/app/actions/admin.ts içindedir.

## Karar ve değişiklik geçmişi

- 27.12.2026 · Codex · a6810ad üzerinde ilk inceleme. Görevleri tek listede, teknik kararları bu bölümde tutuyoruz. Uygulama kodu değişmedi.
- 27.12.2026 · Codex ve Gemini · İlk ortak inceleme tamamlandı. Rapor ve görevler güncellendi. Sırada 01 numaralı sunucu doğrulaması var. Uygulama değişikliklerine başlanmadı.

- 27.12.2026 · 4.1–4.7 tamamlandı. Kalıcı puanlar src/lib/study-ledger.ts üzerinden yazılıyor. Gemini incelemesi sonrası soru tekrarı ve yönetici direktifi düzeltildi. Yerel PostgreSQL testleri geçti. Sonraki çalışma görsel tasarım ve tarayıcı kontrolleri.

- 28.12.2026 · 5.3 · Atlas ana ekranı, konu seçici, katman paneli, detay kartı, mobil çıkış ve uyarlanabilir kamera. Gemini ikinci dokunuşun kamera konumunu bozabileceğini belirtti. İki parmakla yakınlaştırma eklendi. Test ortamında sunucu başlatılamadığı için derlenmiş HTML, CSS ve JavaScript Edge üzerinde çevrimdışı kontrol edildi. 390 px ekranda harita başlangıcı 244 px, 1024 px ekranda harita genişliği 981 px. Gerçek cihazda dokunma, hesap ve puan akışlarını ayrıca doğrula.

- 28.12.2026 · 5.4 · Gemini ön incelemesinden sonra fizikî görünümde piksel başına derinlik kontrolü ve mobilde gruplama getirildi. Harita verisi public/turkiye-dem.bin içinde. Dokuz konu Edge üzerinde derleme çıktısı ile denendi. Dilsiz mod tekil işaretleri kullanır. Gerçek cihaz ve canlı oturum testleri ayrıca yapılmalı.

## Gemini canlı izleme

Masaüstündeki Gemini-Izle.cmd veya proje kökünde `node scripts/gemini.mjs watch` son görevi gösterir ve yeni görevleri izler. İzleyici yalnızca bu projenin `node scripts/gemini.mjs review` ile başlatılan görevlerini gösterir. Görev, araç adları, yanıt ve sohbet kimliği bilgisayarda %LOCALAPPDATA%\ARMHC\Gemini\izleme.txt altında düz metin olarak saklanır. İzleyiciyi kapatmak incelemeyi durdurmaz. Gizli bilgileri incelemeye dahil etmeyin.

- 28.12.2026 · 5.5 · Harita ve inceleme kartı src/lib/geo/models.ts geometrisini paylaşır. Gemini incelemesi sonrası açılar normalleştirildi, kartın çizimi ekran yenilemesine bağlandı. [Galeri](docs/modeller.png) ve [mobil örnek](docs/model-mobil.jpg). Derleme, lint ve üç birim testi geçti. Veritabanı testi atlandı.

- 28.12.2026 · Gemini Neon Medium canlı incelemesiyle 5.6 tamamlandı. XP günleri UTC, takvim 28 gün, konu kapsamı tüm benzersiz geçerli kayıtlardan hesaplanır. Geçmişte yanlış yanıtlar saklanmadığı için doğruluk oranı gösterilmez. Beş test, derleme, lint ve 320/390/1440 px yerel giriş kontrolleri geçti.

- 28.12.2026 · 5.7 · Gemini Neon Medium incelemesi sonrası yalnız pozitif XP ile sıralama ve dar ekran düzeni uygulandı. Yerel PostgreSQL ile beş test, derleme ve lint geçti. Edge üzerinde 320/390/1440 px, 28. sıra ve 150 XP ile eşzamanlı rozet ve seviye bildirimi doğrulandı.

- 29.12.2026 · 5.8 · Codex · Gemini Medium incelemesi sonrası haritada yavaş sürükleme, yakınlaştırmadan kaydırmaya geçiş, mobil filtre paneli ve azaltılmış hareket desteği güncellendi. Edge dokunma simülasyonunda 320/390/844/1440 px sekme ve panel kontrolü, 390 px iki parmak testi ve akarsu hareket kontrolü geçti. Beş test, derleme ve lint başarılı. Gerçek telefon ve dilsiz harita puan akışı için 06 kapsamındaki kontroller sürüyor.

- 29.12.2026 · 6 · Codex · Açık oturumda rol güncelleniyor. Sıfır günlük seri ilk etkinliği engellemiyor. Edge ve yerel boş PostgreSQL üzerinde kayıt, rol değişimi, rozet ve görev ekleme/düzenleme/silme, görevi kapatma/açma, ağ kesintisinden dönüş, tekrar keşif, yanlış ve doğru dilsiz harita seçimi, profil ve iki sıralama doğrulandı. 5 keşif + 45 görev + 20 dilsiz harita = 70 XP. Canlı sürümde /, /giris, /liderlik ve /yonetici HTTP 200 döndürdü ve yönetici sayfası giriş istedi. Canlı oturum ve fiziksel cihaz testi yapılmadı.

- 29.12.2026 · Harita düzeltmeleri · Gemini Neon High incelemesi yapıldı. Bölge ve öğe seçimi aynı projeksiyonu kullanır. Dokuz konu MapCatalog bileşenini paylaşır. Dilsiz modda liste gizlenir, hedef filtre dışına çıkarsa tur kapanır. Su özelliği ve kategori seçenekleri veri dosyalarından gelir. Yeni kontroller tests/catalog.test.ts içinde.

- 29.12.2026 · Kuşbakışı harita · Dokuz konu kuzey yukarıda olacak şekilde sabitlendi. Fare ve dokunma ile kaydırma, tekerlek, iki parmak, +/− ve sıfırlama Edge üzerinde doğrulandı. Bölgeye git menüsü yedi bölgeyi içeriyor. İnceleme kartındaki modeller korunuyor. 10 test geçti.

- 29.12.2026 · 6.1 · Mobil işaret ve etiket çakışmaları, aynı konumdaki hedefler, ağ hatasında yanıt rengi, iki parmak odağı, yüksek piksel yoğunluğu, boş tablo ve yatay ekran düzenlendi. Edge simülasyonunda 9 konu × 6 boyut × 2 tema için başlangıçta çizilen daire ve etiket kutularında kesişme ölçülmedi. 11 test ve yerel demo geçti. Fiziksel cihaz kontrolü yapılmadı.

- Harita sembolleri ayrı seçilir. Turkuaz oklar ilişkili merkezleri, sarı ok il birincisini gösterir. Tek koordinatta birleştirilmiş iller ve ürünü belirsiz listeler otomatik eşlenmez. 9 konuda 3 ekran genişliğinde sembol sayısı ve çakışma, ayrıca Sivas–Malatya seçimi Edge’de doğrulandı. 13 test, derleme, ESLint ve demo geçti.

## Harita seçimleri

Dokuz konuda 445 kayıt var. Haritadan veya listeden seçim yapıldığında haritada tek kayıt ve varsa o kayda ait merkezler gösterilir. Tümü aramayı, seçimi ve filtreleri temizler. Dilsiz mod, filtrelenmiş aday havuzunu kullanır. Bağımsız kayıtlar ayrılırken önceki kimlik birincil kayıtta tutuldu. Eski keşifler otomatik olarak diğerlerine dağıtılmaz.

Fiziki konumlar eğitim amaçlı yaklaşık noktalardır. Akarsuların çizgileri şematiktir. Geniş alanların sınırını veya işletmelerin kesin konumunu göstermezler. Karşılaştırma için [Harita Genel Müdürlüğü Türkiye Fiziki Haritası](https://www.harita.gov.tr/uploads/files/products/turkiye-fiziki-haritasi-1721.pdf) kullanılabilir.

- [Madenlerde il etiketleri ve kaynaklar](docs/MADENLER.md) · İki haritada yedi madenin il eşleşmesi doğrulandı. Krom, bor, demir, Oltu taşı ve trona örnekleri Edge mobil görünümünde kontrol edildi.

- 30.12.2026 · XP ve rozetler ortalanmış, kapatılabilir bildirimle gösterilir. Yanlış konum 4,2 saniye boyunca hedef şeridinde ve seçilen noktada işaretlenir. Test sonucu sunucunun verdiği XP ile birlikte seçeneklerin altında kalır. 17 test, üretim derlemesi, ESLint ve demo geçti. Edge üzerinde 360, 844 ve 1280 piksel genişlikler kontrol edildi.

- Harita performansı · Simge yerleşimi uzaklık karelerini kullanır. Göl kıyıları Path2D olarak önbellekte tutulur. Seçili akarsuda ikinci tuval yalnız kamera, boyut, ekran yoğunluğu, arazi yüklenmesi veya katman ayarı değişince tabanı yeniler. 18 test, derleme, ESLint ve arka plan yenileme kontrolü içeren yerel demo geçti. Edge simülasyonu ve 311efa2 karşılaştırmasında 480 görünümde simge konumları eşleşti. Fiziksel telefonda FPS ölçülmedi.
