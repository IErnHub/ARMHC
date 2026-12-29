# KPSS Coğrafya — Etkileşimli Harita & Oyunlaştırma Platformu

**Web Programlama Final Projesi** — KPSS'ye hazırlanan öğrencilerin Türkiye coğrafyasını 7 Coğrafi Bölgeli etkileşimli kuşbakışı harita üzerinden çalışmasını, dilsiz harita ve konu testleriyle pratik yapmasını ve sunucu taraflı oyunlaştırma mekanikleriyle motivasyonunu korumasını sağlayan full-stack web uygulaması.

- **Canlı Uygulama (Vercel):** https://armhc.vercel.app
- **GitHub Deposu:** https://github.com/IErnHub/ARMHC

---

## 1. Projenin Amacı ve Hedef Kullanıcısı

- **Hedef Kullanıcı:** KPSS (Lisans, Ön Lisans, Ortaöğretim) ve YKS Coğrafya sınavlarına hazırlanan öğrenciler.
- **Oyunlaştırılan Etkinlik:** Harita üzerinde konum bulma (dilsiz harita), konu kartlarını inceleme, çoktan seçmeli KPSS soru çözümü ve günlük çalışma alışkanlığı kazanma.
- **Kapsanan Harita Konuları (9 Modül):**
  1. Ekonomi & Tarım Ürünleri (`ekonomi`)
  2. Dağlar & Geçitler (`daglar`)
  3. Akarsular & Barajlar (`akarsular`)
  4. Göller & Oluşumları (`goller`)
  5. Ovalar (`ovalar`)
  6. Platolar (`platolar`)
  7. Madenler (`madenler`)
  8. Enerji Kaynakları (`enerjikayn`)
  9. Ormanlar & Bitki Örtüsü (`orman`)

---

## 2. Teknoloji Yığını

- **Frontend & Backend:** Next.js (App Router) + TypeScript
- **Arayüz:** Tailwind CSS (Responsive: mobil, tablet, masaüstü + Dark Mode desteği)
- **Veritabanı & ORM:** PostgreSQL + Prisma ORM (migration ve `prisma/seed.ts`)
- **Kimlik Doğrulama:** Auth.js / NextAuth (hash'lenmiş parolalar, `PLAYER` ve `ADMIN` rolleri)
- **Dağıtım:** Vercel + Yönetilen PostgreSQL (Neon / Supabase)

---

## 3. Oyunlaştırma Tasarımı

> **Güvenlik Kuralı:** Tüm puan (XP), seviye, seri (streak) ve rozet hesaplamaları **yalnızca sunucuda** (Route Handler / Server Action) yapılır. İstemci sadece kullanıcının tamamladığı eylemi bildirir.

### Seçilen Ögeler

| Öge | Tür | Uygulama |
| --- | --- | --- |
| **Puan (XP)** | Zorunlu | Harita keşfi, dilsiz harita doğrulaması ve test sorularından sunucuda XP kazanımı ve geçmiş kaydı |
| **Seviye** | Zorunlu | Toplam XP'ye göre 5+ seviye; profil ve üst çubukta mevcut seviye ve sonraki seviyeye kalan puan |
| **Rozet / Başarım** | Zorunlu | Sunucu tarafından otomatik kontrol edilen en az 5 konu/başarı rozeti |
| **Liderlik Tablosu** | Zorunlu | Haftalık ve Tüm Zamanlar sıralaması |
| **Günlük Seri (Streak)** | Seçmeli | Art arda aktif çalışma günü takibi; gün kaçırıldığında sıfırlanma |
| **İlerleme Çubuğu** | Seçmeli | Konu bazlı tamamlanma yüzdesi ve seviye ilerleme çubuğu |
| **Görevler / Meydan Okumalar** | Seçmeli | Yönetici tarafından tanımlanan süreli KPSS çalışma görevleri |
| **Anlık Geri Bildirim** | Seçmeli | Puan kazanımı, seviye atlama ve rozet açılışında görsel bildirim |

### Puan (XP) Kuralları

| Eylem | Kazanılan XP | Açıklama |
| --- | --- | --- |
| Konu haritasında öğe keşfi | `+5 XP` | Her oyuncu, konu ve öğe için UTC gününde 1 kez |
| Dilsiz haritada doğru konum seçimi | `+20 XP` | Harita üzerinde hedef bölge/merkezi doğru bulma |
| KPSS test sorusu doğru cevabı | `+15 XP` | Kayıtlı oyuncu ve soru başına UTC gününde ilk doğru yanıt. Tekrar çözüm puansızdır. |
| Günlük seri (Streak) bonusu | `+25 XP` | Arka arkaya her gün ilk doğru etkinlikte |
| Yönetici görevi tamamlama | `+5–1000 XP` | Yönetici belirler. Görev başına tek ödül, tamamlayan etkinliğin geçmiş ve haftalık XP toplamına dahildir. |

Kalıcı puan kuralları giriş yapan oyuncular içindir. Misafir ilerlemesi önizlemedir. Günler UTC 00.00 itibarıyla başlar. Dilsiz haritada hedef 15 dakika geçerlidir ve doğru tur yalnızca bir kez puan verir. Yönetici rozetleri, tanımlanan koşul ve eşiğe göre sonraki geçerli etkinlikte değerlendirilir.

### Seviye Eşikleri

| Seviye | Unvan | Gerekli Toplam XP |
| --- | --- | --- |
| 1 | Harita Çırağı | `0 XP` |
| 2 | Bölge Kaşifi | `150 XP` |
| 3 | Coğrafya Yolcusu | `400 XP` |
| 4 | Anadolu Uzmanı | `800 XP` |
| 5 | KPSS Harita Ustası | `1.500 XP` |

### Rozetler ve Kazanma Koşulları

| Rozet | Kazanma Koşulu (Sunucu Kontrolü) |
| --- | --- |
| **İlk Adım** | İlk harita etkinliğini tamamlama |
| **Dilsiz Harita Avcısı** | Dilsiz haritada arka arkaya 5 doğru tahmin |
| **Ekonomi & Tarım Ustası** | Ekonomi modülündeki tüm soruları doğru çözme |
| **7 Bölge Fatihi** | 7 farklı coğrafi bölgeden en az 1 öğe doğrulama |
| **Seri Çalışkan** | 7 günlük kesintisiz çalışma serisine ulaşma |

---

## 4. Kurulum ve Yerelde Çalıştırma

```bash
# 1. Depoyu klonlayın
git clone https://github.com/IErnHub/ARMHC.git
cd ARMHC

# 2. Bağımlılıkları yükleyin
npm install

# 3. Geliştirme sunucusunu başlatın
npm run dev
```

Tarayıcıda `http://localhost:3000` adresini açın. *(Veritabanı ve ortam değişkenleri `.env` dosyasında saklanır ve GitHub'a yüklenmez.)*

---

### Puan testleri

`npm test` veritabanı olmadan üç test grubu çalıştırır. Dördüncü grup için yalnızca test amacıyla ayrılmış, boş ve migration uygulanmış PostgreSQL kullanın. Adres 127.0.0.1, kullanıcı armhc olmalıdır. Test sürecinde DATABASE_URL ve ARMHC_TEST_DB aynı yerel bağlantıyı göstermelidir. Geri alma testi kasıtlı olarak 22003 hatası üretir ve etkinliğin yazılmadığını doğrular.

## 5. Veritabanı ER Diyagramı (PostgreSQL + Prisma)

```mermaid
erDiagram
    User ||--o{ ActivityLog : "records"
    User ||--o{ UserBadge : "earns"
    Badge ||--o{ UserBadge : "awarded_to"
    User ||--o{ UserChallenge : "tracks"
    Challenge ||--o{ UserChallenge : "has_progress"

    User {
        string id PK
        string name
        string email UK
        string passwordHash
        enum role "PLAYER | ADMIN"
        int totalXp
        int streakDays
        datetime lastActiveAt
    }
    ActivityLog {
        string id PK
        string userId FK
        string actionType
        string topicSlug
        string itemId
        string region
        int xpEarned
        datetime createdAt
    }
    Badge {
        string id PK
        string code UK
        string name
        string description
        string icon
        string ruleType
        int threshold
    }
    UserBadge {
        string id PK
        string userId FK
        string badgeId FK
        datetime unlockedAt
    }
    Challenge {
        string id PK
        string title
        string description
        string topicSlug
        int targetCount
        int xpReward
        datetime endsAt
        boolean isActive
    }
    UserChallenge {
        string id PK
        string userId FK
        string challengeId FK
        int progress
        datetime completedAt
    }
```

### Demo Hesapları (`prisma/seed.ts`)

| Rol | E-posta | Parola |
| --- | --- | --- |
| **Oyuncu (`PLAYER`)** | `eren@kpss.app` | `Player123!` |
| **Yönetici (`ADMIN`)** | `admin@kpss.app` | `Admin123!` |

---

## 6. Ekran Görüntüleri

### Masaüstü (Koyu ve Açık Tema)

| Koyu Tema (Masaüstü) | Açık Tema (Masaüstü) |
| --- | --- |
| ![Masaüstü Koyu Tema](public/screenshots/desktop-dark.png) | ![Masaüstü Açık Tema](public/screenshots/desktop-light.png) |

### Mobil (Koyu ve Açık Tema)

| Koyu Tema (Mobil) | Açık Tema (Mobil) |
| --- | --- |
| ![Mobil Koyu Tema](public/screenshots/mobile-dark.png) | ![Mobil Açık Tema](public/screenshots/mobile-light.png) |

---

## 7. Kullanılan Kütüphaneler ve Yapay Zekâ Desteği

- **Açık Kaynak Kütüphaneler:** `next` (App Router), `react`, `tailwindcss`, `prisma` / `@prisma/client`, `next-auth` (Auth.js v5), `bcryptjs`, `zod`, `tsx`.
- **Yapay Zekâ Araçları:** Faz-1 HTML harita prototiplerinin Next.js/TypeScript bileşenlerine dönüştürülmesi, Prisma şema tasarımı, Auth.js yapılandırması ve dokümantasyon düzenlemesinde yapay zekâ destekli kodlama asistanından yararlanılmış; Codex puanlama ve test kodunu geliştirmiş, Gemini kod incelemesine katılmıştır. Güncel puanlama değişiklikleri yerel PostgreSQL üzerinde sınanmıştır.

---

## 8. Ekip Üyeleri ve Görev Dağılımı

| Ekip Üyesi | GitHub Hesabı | Geliştirilen Bölümler |
| --- | --- | --- |
| **İbrahim Eren Aydın** | [@IErnHub](https://github.com/IErnHub) | Next.js App Router mimarisi, 7 Coğrafi Bölgeli 3D Türkiye harita motoru, 9 KPSS konu veri seti, PostgreSQL + Prisma şeması ve Vercel canlı dağıtımı |
| **Faruk Küçükaslan** | [@FarukKucukaslanDOT](https://github.com/FarukKucukaslanDOT) | Oyunlaştırma arayüzü geliştirmeleri, konu testleri / dilsiz harita kontrolleri, kullanıcı profili & liderlik ekranı iyileştirmeleri ve test/dokümantasyon katkıları |

---

## 9. Proje Takvimi

- **Hafta 10:** Next.js + TypeScript + Tailwind kurulumu, konu ve oyunlaştırma tasarımı (`README.md`)
- **Hafta 11:** PostgreSQL + Prisma şeması (en az 5 ilişkili tablo), ilk migration, `seed.ts` ve ER diyagramı
- **Hafta 13:** Auth.js giriş/kayıt + sunucu taraflı harita eylemi, XP ve rozet açma akışı
- **Hafta 14:** Yönetici paneli, liderlik tablosu, Vercel + Neon/Supabase canlı dağıtımı
- **Hafta 15:** Son kontroller, ekran görüntüleri ve 7 dakikalık canlı demo sunumu

## Kuşbakışı harita ve arazi verisi

Haritayı fareyle veya tek parmakla sürükleyin. Yakınlaştırmak ve uzaklaştırmak için fare tekerleğini, iki parmağınızı veya + ve − düğmelerini kullanın. **Bölgeye git** yedi bölgeden birini ortalar. **Haritayı sıfırla** Türkiye görünümüne döner.

Fiziki görünümde [Mapzen Terrain Tiles](https://registry.opendata.aws/terrain-tiles/) ve [Natural Earth](https://www.naturalearthdata.com/) ülke sınırları kullanılır. [Kaynaklar ve atıflar](public/arazi-kaynaklari.txt). Bu katman eğitim amaçlıdır. Renkler yüksekliği, ışık ve gölge eğimi anlatır. Yedi bölge görünümü şematiktir.

- Veriler uygulamayla birlikte gelir. Çalıştırmak için ek indirme gerekmez. Yükleme başarısız olursa şematik harita gösterilir.
- Veri dosyasını yeniden üretmek için [Natural Earth 50m ülkeler GeoJSON](https://github.com/nvkelso/natural-earth-vector/blob/master/geojson/ne_50m_admin_0_countries.geojson) dosyasını ne.json adıyla ayrı bir klasöre kaydedin. Aynı klasöre Mapzen Terrarium seviye 7, x 73–79 ve y 47–50 karolarını x-y.png adlarıyla yerleştirin. Proje kökünde sharp kurulu iken `node scripts/terrain.mjs <klasör>` çalıştırın.
- Arazi örnekleri 0,02 derece aralıklı ve 20 metreye yuvarlanmış. Sınır dışı hücreler sıfır, karadaki her bayt için metre değeri (bayt − 1) × 20. Yükselti, noktaların konumunu değiştirmeden renk ve gölgeyle gösterilir. Sınavda kullanılacak kesin yükseklikler konu kartlarından okunmalıdır.
- Dar ekranda numaralı bir işareti açıp listeden yer seçin. Dilsiz harita modunda konum adlarının açığa çıkmasını önlemek için gruplama kapalıdır.

## Konu modelleri

Dokuz konudaki 292 öğe için [31 temsili model](docs/modeller.png) kullanılır. Aynı türdeki öğeler geometri paylaşır. Şekiller gerçek yapıların ölçülerini veya arazinin birebir görünümünü göstermez. Haritada bir öğeyi seçin, **İncele** kartını açın ve modeli sürgüyle veya ok tuşlarıyla döndürün. Dilsiz modda model yerine nötr nokta gösterilir.

[Telefon görünümü](docs/model-mobil.jpg) · [Masaüstü görünümü](docs/model-masaustu.jpg)

## Öğrenci profili

Profilde son 28 günün XP ve etkinlikleri UTC günlerine göre dört haftalık dilimde gösterilir. Son 15 etkinlik listesi bu toplamı sınırlamaz. Konu yüzdeleri, her farklı harita öğesini ve doğru çözülen her farklı soruyu kayıtlı kimliklerine göre bir defa sayar. Soru kimliği bulunmayan eski etkinlikler XP geçmişinde kalır. Yanlış cevaplar kaydedilmediğinden yüzdeler konu kapsamını gösterir.

Yerel test verileriyle [masaüstü](docs/profil-1440.jpg) ve [mobil](docs/profil-390.jpg) örnekleri. Test veritabanında rozet tanımları yoktu.

### Liderlik ve rozetler

Haftalık sıralama son 168 saatte kazanılan XP’yi, tüm zamanlar sıralaması toplam XP’yi kullanır. Yalnızca ilgili dönemde pozitif puanı olanlar listelenir. Eşitlikte önce kaydolan öne geçer. İlk 25 herkese, oturum açan öğrencinin kendi sırası ayrıca kendisine gösterilir.

Profilde otomatik rozetlerin ilerlemesi ödül kurallarıyla aynı sayaçlardan hesaplanır. Kazanılan rozetler seri kesilse de korunur. Haritadaki seviye ve rozet bildirimleri cihazın hareket azaltma tercihine uyar.

### Yerel demo testi

Oturumlar için her ortamda ayrı, rastgele bir `AUTH_SECRET` tanımlayın. Sabit bir yedek anahtar yoktur.

`npm run test:demo` için Edge ve yalnızca test amaçlı, migration uygulanmış, seed çalıştırılmamış boş PostgreSQL veritabanı gerekir. Test terminalinde `ARMHC_TEST_DB` ve `DATABASE_URL` değişkenlerini aynı yerel test adresine (127.0.0.1) ayarlayın. `npm run build` ardından `npm run test:demo` çalıştırın. Test geçici bir sunucu başlatır, tarayıcı üzerinden kullanıcı, rozet ve görev oluşturur ve sonunda test kayıtlarını temizler. `npm test` aynı ortamda veritabanı testini de çalıştırır.

### Haritayla çalışma

Masaüstünde sol panelden, dar ekranlarda **Filtreler** düğmesinden aramayı açın. Ad, il veya bölge arayabilir, listeden bir öğeye basarak haritayı o konuma taşıyabilirsiniz. Örneğin **Dağlar → Kırık** yalnızca kırık dağları, **Göller → Tektonik → Tuzlu** her iki koşula da uyan gölleri gösterir. Akarsuları havzaya göre gruplandırabilirsiniz.

**Tümü** ilgili filtreyi kaldırır. **Temizle** aramayı ve tüm filtreleri sıfırlar. Dilsiz moda geçmeden önce çalışmak istediğiniz grubu seçin. Tur sırasında hedefi dışarıda bırakan bir filtre seçerseniz tur kapanır.

[Kuşbakışı harita](docs/atlas-home.jpg) · [Akdeniz görünümü](docs/atlas-akdenizIc.jpg) · [Karadeniz görünümü](docs/atlas-karadeniz.jpg) · [Göl filtreleri](docs/atlas-lakes.jpg) · [Akarsu seçimi](docs/atlas-river.jpg) · [Mobil panel](docs/atlas-phone.jpg)
