# 5.1 · Haritaya ilk erişim ve ekran incelemesi

**Öncelik** — Öğrenci bir konu seçtiğinde ilk ekranda Türkiye’yi ve çalışmaya nasıl başlayacağını görmeli. Mevcut konu bağlantıları, bölge renkleri, konu simgeleri, açık ve koyu tema ile harita, test ve tablo geçişleri korunabilir.

## İnceleme kapsamı

Edge ve Playwright ile [canlı site](https://armhc.vercel.app) misafir olarak incelendi. 390 × 844 açık ve 1440 × 900 koyu görünümde ana sayfa, giriş, kayıt, profil, liderlik ve yönetici erişim uyarısı açıldı. 320 × 844 ve 1024 × 900 boyutlarında ana sayfa ve liderlik ayrıca ölçüldü. Yerel kaynak 8d76be0. Canlı sürümün aynı commit olduğu doğrulanmadı. Gerçek dokunmatik cihaz ve giriş yapılmış ekranlar denenmedi.

| Görünüm | Haritanın üst kenarı | Harita genişliği | Sonuç |
|---|---:|---:|---|
| 320 × 844 | 1089 px | 294 px | İlk ekranda yalnızca kontroller var |
| 390 × 844 | 1063 px | 364 px | Dokuz konuda da harita ekranın altında |
| 1024 × 900 | 303 px | 326 px | İki panel arasında harita telefondakinden dar |
| 1440 × 900 | 244 px | 742 px | Harita genişliğin yaklaşık yarısını kullanıyor |

![390 pikselde dokuz konuda haritanın başlangıç görünümü](haritalar-5-1.jpg)

Soldan sağa ilk sıra ekonomi, dağlar ve akarsular. İkinci sıra göller, ovalar ve platolar. Son sıra madenler, enerji ve ormanlar. Görüntüler yalnızca harita alanından alınmış ve küçültülmüştür. Özellikle ekonomi haritasında etiketler üst üste geliyor. Birçok konuda ülkenin iki ucu görüntü dışında kalıyor. Sol alttaki dokuz kamera düğmesi güneybatıdaki öğelerle çakışıyor.

## 5.2 için önerilen düzen

1. **Konu ve harita.** Mobilde üstte konu seçici, görünüm geçişi ve filtre düğmesi yer alsın. Harita bunların hemen altında başlasın. Öğeye dokunulduğunda kısa açıklama ve “Detayı aç” seçeneği altta görünsün. Filtreler kapatılabilir bir panelde toplansın. 1024 pikselde tek yan panel, geniş ekranda yer varsa iki panel kullanılsın. MapWorkbench.tsx içindeki 300 ve 340 piksel sabit sütunlar bu kararı gerektiriyor.
2. **Kamera ve okunabilirlik.** Açılışta ülke sınırlarını mevcut alana sığdır. Uzakta bölge adlarını, yaklaştıkça öğe adlarını göster. Seçili öğe etiketi öncelikli olsun. Kamera düğmelerini sadeleştir. Haritada dokunma davranışı şu anda auto. Sayfanın kaydırılabilmesini koruyarak harita sürüklemesini gerçek telefonda sınamak gerekiyor.
3. **Liderlik.** XP başlığı 390 pikselde kapsayıcının sağını yaklaşık 35 piksel, 320 pikselde 117 piksel aşıyor. Taşma gizlendiğinden sıralamanın temel bilgisi kesiliyor. Mobilde sıra, ad ve XP ilk satıra, seviye, seri ve rozet ikinci satıra alınsın.
4. **Hesap.** AppNavbar.tsx içinde çıkış düğmesi küçük ekranda gizli ve mobil menüde karşılığı yok. Oturum açıkken mobil menüden ad, profil ve çıkışa erişilebilsin. Giriş ve kayıt sayfalarının tek sütunlu yapısı korunabilir. İki formda da tema ve alan etiketleri tutarlı kalsın.
5. **Profil ve yönetim.** Misafir profilinde kilitli rozetlerin üstüne “İlk rozet için bir öğe keşfet” gibi doğrudan çalışmaya döndüren bir bağlantı ekle. Yönetici erişim uyarısı görünür. Panel kodundaki üç ve dört sütunlu form satırlarını telefonda tek sütuna indir. Bu son öneri giriş yapılarak doğrulanmalı.

Gemini kod incelemesinde panel sırasını, XP sütununu ve mobil çıkış düğmesini işaret etti. İlk ikisi tarayıcı ölçümleriyle, sonuncusu kaynak kodundan doğrulandı.

## Önerilen kabul ölçütleri

- 390 × 844 görünümünde dokuz konunun her birinde harita en geç 300 px içinde başlar. İlk açılışta Türkiye'nin doğu ve batı uçları görünür.
- 1024 × 900 görünümünde harita en az 600 px genişliğindedir. Seçili öğe açıklaması haritadaki hedefi kapatmaz.
- 320 ve 390 px genişliklerde iki sıralama döneminin de XP değerleri kaydırmadan okunur.
- Oyuncu ve yönetici oturumlarında mobil menüden çıkış yapılabilir. Giriş, kayıt ve yönetici formları klavye ve dokunmayla iki temada denenir.
