# 5.2 · Atlas tasarım önerisi

![Masaüstünde açık tema ve telefonda koyu tema](atlas-5-2.png)

Atlas geçici marka adıdır. Katlanmış harita işareti dağ siluetini çağrıştırır. Görsel, yapay zekâyla üretilmiş bir arayüz eskizidir. Kıyılar, yükseltiler, göller ve işaret konumları eğitim için güvenilir değildir. Uygulamada doğrulanmış coğrafi verileri ve etkileşimli çizimi kullanın. İki tema her cihazda seçilebilmeli.

## Ekran düzeni

- Üstte Harita, Testler ve Liderlik. Profil, rozetler ve çıkış hesap menüsünde. Giriş yapmayan öğrenciye giriş ve kayıt seçeneklerini göster.
- Konu seçici dokuz modülü bir arada tutar. Harita, Dilsiz, Test ve mevcut Tablo görünümüne erişim korunur. Dar ekranda modlar konu seçicinin altına geçer.
- Harita ilk açılışta Türkiye sınırlarına sığar. Arama ve filtreler katman panelinden açılır. Yaklaşınca yeni adlar görünür. Etiketler çakışırsa seçili öğeye öncelik verilir. Dilsiz modda doğru yanıtı ele veren bilgiler kapalı kalır.
- Seçimden önce kısa bir yönlendirme göster. Seçimden sonra masaüstünde yatay kart, telefonda genişletilebilir alt panel kullan. İncele düğmesi konu notunu ve ilgili soruyu açar. Kapatıldığında kamera ve seçim korunur.

## Görsel kurallar

| Kullanım | Açık tema | Koyu tema |
|---|---|---|
| Sayfa | #F5F8F7 | #061B29 |
| Panel | #FFFFFF | #102C3C |
| Ana metin | #0C1C28 | #F4FAFC |
| Birincil düğme | #006044 | #61F2C0 |
| Düğme yazısı | #FFFFFF | #06251E |

Türkçe karakterleri destekleyen sistem yazı tipi kullan. Başlık 28/34 px, mobil başlık 22/28 px, gövde 16/24 px, harita etiketi 14/18 px. Boşluklar 8 px katları, düğme köşeleri 10 px, kart köşeleri 16 px. Çizgi ikonları 24 px, dokunma alanları en az 44 × 44 px. Aktif öğeyi renk yanında alt çizgi veya simgeyle belirt. Klavye odağı görünür olmalı.

## Uygulama öncesi kontrol

[5.1 ölçümlerini](UI_REVIEW.md) temel al. 390 px genişlikte harita ilk 300 px içinde başlamalı. 1024 px genişlikte en az 600 px harita alanı kalmalı. Her iki temada dokuz konu, ekran okuyucu etiketleri, klavye geçişleri ve mobil menü kontrol edilmeli.
