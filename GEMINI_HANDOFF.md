# GEMINI_HANDOFF.md — KPSS Coğrafya (ARMHC) Proje Devir Dokümanı

> **Amaç:** Bu doküman, **Web Programlama Final Projesi (ARMHC)** kapsamında bugüne kadar yapılan tüm teknik ve akademik çalışmaları, mimari kararları, dosya yapısını, bilinen durumları ve kullanıcı tercihlerini **OpenAI Codex** (veya projeye yeni katılan herhangi bir geliştirici/ajan) için eksiksiz biçimde belgelemek amacıyla hazırlanmıştır.
>
> **Güvenlik Notu:** Bu dosyada hiçbir API anahtarı, veritabanı bağlantı adresi, gizli anahtar (`AUTH_SECRET`) veya şifre yer almaz. Gizli ortam değişkenleri yalnızca yerel `.env` dosyasında ve Vercel **Environment Variables** panelinde saklanır.

---

## 1. Projenin Adı, Amacı ve Kapsamı

- **Proje Adı:** `kpss-cografya-armhc` — **KPSS Coğrafya: 7 Bölgeli 3D Etkileşimli Harita & Oyunlaştırma Platformu**
- **GitHub Deposu:** `https://github.com/IErnHub/ARMHC` (`main` dalı)
- **Canlı Yayın Adresi (Vercel):** `https://armhc.vercel.app`
- **Yerel Çalışma Dizini:** `C:\Users\Eren\Desktop\ARMHC`
- **Amaç:** KPSS (Lisans, Ön Lisans, Ortaöğretim) ve YKS Coğrafya sınavlarına hazırlanan öğrencilerin Türkiye coğrafyasını 7 coğrafi bölgeli etkileşimli 3D harita üzerinden çalışmasını, dilsiz harita modu ve konu testleriyle pratik yapmasını ve sunucu taraflı oyunlaştırma mekanikleriyle (XP, seviye, rozet, seri, görevler, liderlik tablosu) motivasyonunu korumasını sağlayan full-stack web uygulaması geliştirmek.
- **Kapsam (9 Coğrafya Modülü — Toplam 292 Öğe + 108 KPSS Test Sorusu):**
  1. Ekonomi & Tarım (`ekonomi` — 34 öğe, 12 soru) — Ana sayfa (`/`)
  2. Dağlar & Geçitler (`daglar` — 38 öğe, 12 soru)
  3. Akarsular & Barajlar (`akarsular` — 28 öğe, 12 soru)
  4. Göller & Oluşumları (`goller` — 42 öğe, 12 soru)
  5. Ovalar (`ovalar` — 39 öğe, 12 soru)
  6. Platolar (`platolar` — 20 öğe, 12 soru)
  7. Madenler (`madenler` — 33 öğe, 12 soru)
  8. Enerji Kaynakları (`enerjikayn` — 31 öğe, 12 soru)
  9. Ormanlar & Bitki Örtüsü (`orman` — 27 öğe, 12 soru)
- **Kaynak Prototip:** Kullanıcıda Faz-1 aşamasından kalma 9 adet bağımsız HTML dosyası (`C:\Users\Eren\Desktop\Cografya Website\*.html`, ayrıca haritasız `tarih.html`) vardı. Kullanıcının isteği doğrultusunda `ekonomi.html` içindeki **7 Coğrafi Bölge 3D ekstrüde haritası** temel alındı ve tüm 9 konu bu Next.js + TypeScript + PostgreSQL uygulamasına dönüştürüldü.

---

## 2. Final Projesinin Akademik Gereksinimleri

*Kaynak: `Web Programlama — Final Projesi Yönergesi.pdf` (100 puanlık değerlendirme rubriği)*

- **Oyunlaştırma Ögeleri (20 puan):**
  - **4 Zorunlu Öge:** Puan (XP + veritabanı geçmişi), Seviye (en az 5 seviye + profilde kalan puan), Rozet/Başarım (en az 5 rozet, otomatik sunucu kontrolü), Liderlik Tablosu (en az 2 zaman aralığı: Haftalık ve Tüm Zamanlar).
  - **En Az 2 Seçmeli Öge (Projede 4 adet seçildi):** Günlük seri (streak), İlerleme çubuğu, Yönetici tanımlı süreli görevler (challenges), Anlık görsel bildirim (toast).
  - **Kritik Kural:** Puan, seviye ve rozet hesaplamaları **yalnızca sunucuda** yapılmalıdır; istemci sadece tamamlanan eylemi bildirir. Kurallar `README.md` içinde tablo olarak belgelenmelidir.
- **Veritabanı Tasarımı (15 puan):** PostgreSQL + Prisma ORM, en az 5 ilişkili tablo, Prisma migration yönetimi, `prisma/seed.ts` ile örnek veri, şemayla uyumlu ER diyagramı (`README.md`).
- **Kimlik Doğrulama ve Güvenlik (15 puan):** Auth.js / NextAuth kayıt & giriş, hash'lenmiş parolalar, en az 2 rol (`PLAYER` ve `ADMIN`), yönetici sayfalarının yetkisiz erişime kapatılması, tüm form/API girdilerinin sunucuda doğrulanması, gizli bilgilerin `.env` içinde tutulup GitHub'a yüklenmemesi.
- **Next.js Mimarisi (15 puan):** Next.js App Router + TypeScript, sunucu/istemci bileşenlerinin doğru ayrımı (`"use client"` yalnızca etkileşim gereken bileşenlerde), en az bir Route Handler (`route.ts`) ve en az bir Server Action.
- **Arayüz ve Kullanıcı Deneyimi (10 puan):** Tailwind CSS ile responsive tasarım (telefon, tablet, masaüstü), Dark Mode desteği, Oyuncu profili sayfası, Yönetici paneli (rozet ve görev ekleme, düzenleme, silme).
- **Dağıtım (5 puan):** Canlıda (Vercel) ve yönetilen PostgreSQL'e (Neon) bağlı; giriş, puan kazanma ve rozet açma uçtan uca çalışır durumda; teslimden sonra en az 2 hafta aktif kalmalı.
- **Kod Kalitesi ve Dokümantasyon (10 puan):** Düzenli/anlamlı commit geçmişi, eksiksiz `README.md` (amaç, kurulum, ER diyagramı, oyunlaştırma tabloları, mobil+masaüstü ve açık+koyu tema ekran görüntüleri, kullanılan kütüphane/YZ beyanı, grup görev dağılımı).
- **Sunum ve Demo (10 puan):** 7 dakikalık canlı demo (yeni kullanıcı kaydı → puan → rozet açma akışı zorunlu) + 3 dakika kod üzerinden soru-cevap.
- **Grup Kuralı:** 2 kişilik grup (`@IErnHub` ve `@FarukKucukaslanDOT`). Her üyenin katkısı GitHub commit geçmişinde görünmeli ve `README.md` içinde görev dağılımı belirtilmelidir.

---

## 3. Kullanılan Teknolojiler ve Sürümleri

*(Doğrudan `package.json` ve yerel ortamdan doğrulanmıştır)*

- **Çalışma Ortamı (Yerel Makine):** Windows, Node.js `v24.12.0`, Git `2.54.0.windows.1`, GitHub Desktop
- **Framework:** Next.js `16.5.1` (App Router, Turbopack, `cacheComponents: true`, `partialPrefetching: true`)
- **UI Kütüphanesi:** React `19.3.1`, React DOM `19.3.1`
- **Dil:** TypeScript `^5`
- **Stil:** Tailwind CSS `4.3.3` + `@tailwindcss/turbopack` `4.3.3`
- **Veritabanı & ORM:** Neon PostgreSQL + Prisma `^6.19.3` (`@prisma/client` `^6.19.3`)
- **Kimlik Doğrulama:** Auth.js / NextAuth `^5.0.0-beta.32`
- **Güvenlik & Doğrulama:** `bcryptjs` `^3.0.3`, `zod` `^4.6.7`
- **Lint & Seed Çalıştırıcı:** ESLint `^10`, `eslint-config-next` `16.5.1`, `tsx` `^4.23.16`
- **Yayın & Barındırma:** Vercel (GitHub `main` dalına bağlı otomatik dağıtım)

---

## 4. Projenin Dosya ve Klasör Yapısı

```text
C:\Users\Eren\Desktop\ARMHC
├── .env                         # Yerel gizli ortam değişkenleri (GitHub'a GİTMEZ)
├── .env.example                 # Örnek ortam değişkeni şablonu
├── .gitignore                   # .env* hariç, !.env.example dahil
├── AGENTS.md                    # Next.js şablonuyla gelen ajan notu
├── GEMINI_HANDOFF.md            # Bu devir dokümanı
├── README.md                    # Akademik teslim dokümanı, ER diyagramı, ekran görüntüleri
├── eslint.config.mjs            # ESLint yapılandırması
├── next.config.ts               # Next.js 16 + Turbopack + Tailwind yapılandırması
├── package.json / package-lock.json
├── tsconfig.json
├── prisma/
│   ├── schema.prisma            # 6 ilişkili PostgreSQL modeli
│   ├── seed.ts                  # Demo hesaplar, 5 rozet, 2 görev, örnek loglar
│   └── migrations/
│       ├── migration_lock.toml
│       └── 20261225102307_init/
│           └── migration.sql
├── public/
│   └── screenshots/
│       ├── desktop-dark.png
│       ├── desktop-light.png
│       ├── mobile-dark.png
│       └── mobile-light.png
└── src/
    ├── auth.ts                  # Auth.js v5 yapılandırması (Credentials + JWT + role)
    ├── app/
    │   ├── globals.css          # Tailwind v4 + class tabanlı dark variant
    │   ├── layout.tsx           # Root Server Component + AuthProvider + AppNavbar
    │   ├── page.tsx             # Ana sayfa (Ekonomi & Tarım 3D haritası)
    │   ├── actions/
    │   │   ├── admin.ts         # ADMIN yetkili rozet & görev CRUD Server Action'ları
    │   │   ├── auth.ts          # Kayıt (registerUserAction) & çıkış Server Action'ları
    │   │   └── study.ts         # Sunucu taraflı XP, seri, rozet & görev Server Action'ı
    │   ├── api/
    │   │   ├── auth/[...nextauth]/route.ts   # Auth.js Route Handler
    │   │   ├── leaderboard/route.ts          # Haftalık / Tüm Zamanlar liderlik API'si
    │   │   ├── profile/route.ts              # Oturum açmış kullanıcı profili API'si
    │   │   └── topics/[slug]/route.ts        # Coğrafya konu verileri API'si
    │   ├── giris/page.tsx       # Giriş sayfası
    │   ├── kayit/page.tsx       # Kayıt sayfası
    │   ├── harita/[slug]/page.tsx # 9 konu için statik + dinamik harita sayfası
    │   ├── liderlik/page.tsx    # Liderlik tablosu sayfası
    │   ├── profil/page.tsx      # Oyuncu profili, rozetler, görevler, XP geçmişi
    │   └── yonetici/page.tsx    # ADMIN rol korumalı yönetici paneli (<Suspense> ile)
    ├── components/
    │   ├── AppNavbar.tsx        # Üst menü, oturum durumu, rol tabanlı Yönetici linki, mobil menü
    │   ├── AuthProvider.tsx     # SessionProvider sarmalayıcısı ("use client")
    │   ├── MapWorkbench.tsx     # 3D harita, dilsiz harita, 12 soruluk test, tablo, XP çubuğu
    │   ├── ThemeToggle.tsx      # Açık / Koyu tema değiştirici
    │   └── TopicSwitcher.tsx    # 9 konuluk ikonlu üst konu geçiş çubuğu
    ├── data/
    │   ├── turkey-geo.json      # 7 Coğrafi Bölge poligonları + referans göller & akarsular
    │   ├── topics-index.json    # 9 konu özet listesi
    │   └── topic-*.json         # 9 ayrı konu verisi (ekonomi, daglar, akarsular, goller, ovalar, platolar, madenler, enerjikayn, orman)
    └── lib/
        ├── client-storage.ts    # React 19 useSyncExternalStore tabanlı tema & oturum istatistik deposu
        ├── gamification.ts      # XP kuralları, 5 seviye eşiği, 5 rozet koşulu
        ├── prisma.ts            # PrismaClient singleton
        └── geo/
            ├── map-engine.ts    # 3D projeksiyon, 7 bölge ekstrüzyonu, konuya özel 3D simgeler, çakışmasız etiketler
            ├── topics-loader.ts # JSON konu verisi yükleyici ve slug doğrulayıcı
            └── types.ts         # Coğrafya ve harita TypeScript tipleri
```

---

## 5. Yazılım Mimarisi ve Çalışma Mantığı

- **Server / Client Ayrımı:**
  - `layout.tsx`, `page.tsx`, `harita/[slug]/page.tsx` (ayrıca `generateStaticParams` ile 9 konu prerender edilir) ve `yonetici/page.tsx` **Server Component**'tir.
  - Yalnızca tarayıcı etkileşimi, Canvas çizimi veya form durumu gerektiren bileşenlerde `"use client"` kullanılır (`MapWorkbench`, `AppNavbar`, `ThemeToggle`, `AuthProvider`, `giris`, `kayit`, `liderlik`, `profil`).
- **3D Harita Motoru (`src/lib/geo/map-engine.ts`):**
  - Coğrafi `(lon, lat, elev)` koordinatlarını `lonLatToWorld` ve `project3D` ile HTML5 Canvas 2D üzerine perspektif projeksiyonla çizer.
  - Tüm 9 konuda ortak taban olarak `turkey-geo.json` içindeki **7 Coğrafi Bölge 3D ekstrüde poligonları**, deniz etiketleri ve referans göl/akarsular kullanılır.
  - Her konuya özel 3D simgeler çizilir (Dağlar: karlı/volkanik koniler; Akarsular: parlayan seçili nehir rotası + hareketli akış damlacığı + baraj/delta işaretleri; Göller: yansımalı su çanakları; Platolar: 3D masa blokları; Ovalar: diskler; Ormanlar: çam/geniş yapraklı ağaçlar; Maden/Enerji: 3D prizmalar + izabe/santral yayları; Ekonomi: 3D sütunlar + tarama kuşakları).
  - Etiket çakışmasını önlemek için `placedBoxes` çakışma kontrolü uygulanır; seçili öğe etiketi her zaman ilk öncelikle çizilir.
- **Sunucu Taraflı Oyunlaştırma Akışı:**
  - Kullanıcı haritada yeni bir öğe keşfettiğinde (`EXPLORE_ITEM` → `+5 XP`), dilsiz haritada doğru konumu bulduğunda (`BLIND_MAP_CORRECT` → `+20 XP`) veya test sorusunu doğru çözdüğünde (`QUIZ_CORRECT` → `+15 XP`), istemci `recordStudyAction` Server Action'ını çağırır.
  - Sunucu girdiyi `zod` ile doğrular, `auth()` ile kullanıcıyı belirler, `ActivityLog` kaydı açar, `User.totalXp` ve `User.streakDays` günceller, `UserBadge` koşullarını otomatik kontrol eder ve aktif `Challenge` ilerlemesini (`UserChallenge`) artırır.
  - Giriş yapmamış ziyaretçiler için önizleme modunda sunucu doğrulamalı hesaplama döner ve yerel oturum deposunda (`client-storage.ts`) gösterilir; giriş yapıldığında `MapWorkbench` `/api/profile` üzerinden gerçek veritabanı puanıyla eşitlenir.

---

## 6. Veritabanı Yapısı ve İlişkileri

*Kaynak: `prisma/schema.prisma` (PostgreSQL — Neon)*

6 ilişkili tablo ve 1 enum (`Role`: `PLAYER | ADMIN`) tanımlıdır:

1. **`User`**: `id` (PK, cuid), `name`, `email` (unique), `passwordHash`, `role` (`PLAYER` varsayılan), `totalXp`, `streakDays`, `lastActiveAt`, `createdAt`, `updatedAt`.
2. **`ActivityLog`**: `id` (PK), `userId` (FK → `User`, `onDelete: Cascade`), `actionType`, `topicSlug`, `itemId?`, `region?`, `xpEarned`, `createdAt`. İndeksler: `[userId, createdAt]`, `[createdAt]`.
3. **`Badge`**: `id` (PK), `code` (unique), `name`, `description`, `icon`, `ruleType`, `threshold`, `createdAt`.
4. **`UserBadge`**: `id` (PK), `userId` (FK → `User`), `badgeId` (FK → `Badge`), `unlockedAt`. Benzersiz kısıt: `@@unique([userId, badgeId])`.
5. **`Challenge`**: `id` (PK), `title`, `description`, `topicSlug?`, `targetCount`, `xpReward`, `startsAt`, `endsAt`, `isActive`, `createdAt`.
6. **`UserChallenge`**: `id` (PK), `userId` (FK → `User`), `challengeId` (FK → `Challenge`), `progress`, `completedAt?`. Benzersiz kısıt: `@@unique([userId, challengeId])`.

**İlişkiler:**
- `User 1 ── N ActivityLog`
- `User M ── N Badge` (`UserBadge` ara tablosu üzerinden)
- `User M ── N Challenge` (`UserChallenge` ara tablosu üzerinden)

**Seed Verileri (`prisma/seed.ts`):**
- 3 demo kullanıcı (`admin@kpss.app` [ADMIN], `eren@kpss.app` [PLAYER], `ayse@kpss.app` [PLAYER] — parolalar `prisma/seed.ts` ve `README.md` içinde belgeli, `bcryptjs` ile hash'lenir).
- 5 rozet (`FIRST_STEP`, `BLIND_HUNTER`, `ECON_MASTER`, `SEVEN_REGIONS`, `STREAK_7`).
- 2 aktif süreli görev (`Ekonomi Dilsiz Harita Görevi`, `7 Bölge Keşif Turu`).
- Örnek `ActivityLog` ve `UserBadge` kayıtları.

---

## 7. API'ler ve Servisler

### Route Handler'lar (`src/app/api/`)
- `GET/POST /api/auth/[...nextauth]` — Auth.js v5 oturum ve kimlik doğrulama uç noktası.
- `GET /api/topics/[slug]` — `slug === "all"` ise 9 konunun özetini, geçerli konu slug'ı ise ilgili konunun öğe listesini döner; geçersiz slug'da `404`.
- `GET /api/leaderboard?range=weekly|all` — `all` için `User.totalXp` sıralamasını, `weekly` için son 7 günün `ActivityLog` toplamını PostgreSQL'den döner (`DATABASE_URL` yoksa önizleme verisi).
- `GET /api/profile` — Oturum açmış kullanıcının profilini, açık/kilitli rozetlerini, son 15 `ActivityLog` kaydını ve aktif görev ilerlemelerini döner.

### Server Action'lar (`src/app/actions/`)
- `src/app/actions/auth.ts`: `registerUserAction`, `signOutAction`.
- `src/app/actions/study.ts`: `recordStudyAction` (XP, streak, rozet, görev ilerlemesi — `zod` doğrulamalı).
- `src/app/actions/admin.ts`: `createBadgeAction`, `updateBadgeAction`, `deleteBadgeAction`, `createChallengeAction`, `updateChallengeAction`, `toggleChallengeAction`, `deleteChallengeAction` (tümü `requireAdmin()` + `zod` korumalı).

---

## 8. Tamamlanan Özellikler

- [x] Next.js 16 App Router + TypeScript + Tailwind CSS v4 proje kurulumu
- [x] 9 KPSS coğrafya konusunun tamamının (292 öğe + 108 soru) JSON veri setlerine aktarılması, tümünde 7 bölge etiketi ve konu ikonlarının tamamlanması
- [x] 7 Coğrafi Bölgeli 3D etkileşimli harita motoru (kaydırma, 3D döndürme, zoom, D-Pad, bölge kamera ön ayarları, katman anahtarları, konuya özel 3D simgeler, çakışma önleyici etiketler)
- [x] Dilsiz harita test modu, 12 soruluk KPSS konu testi, özet bilgi tablosu
- [x] Responsive tasarım + Açık/Koyu tema (`ThemeToggle`, `useSyncExternalStore`)
- [x] 6 tablolu Prisma şeması, Neon PostgreSQL ilk migration (`20261225102307_init`) ve `prisma/seed.ts`
- [x] Auth.js v5 giriş (`/giris`), kayıt (`/kayit`), parola hash'leme (`bcryptjs`) ve `PLAYER` / `ADMIN` rol ayrımı
- [x] Sunucu taraflı XP, 5 seviye, 5 otomatik rozet, günlük seri (streak), görev takibi ve anlık bildirimler (toast)
- [x] Canlı PostgreSQL liderlik tablosu (`/liderlik` — Haftalık & Tüm Zamanlar) ve oyuncu profili (`/profil`)
- [x] Rol korumalı Yönetici Paneli (`/yonetici` — rozet & görev ekleme, düzenleme, silme, aktif/pasif)
- [x] Vercel canlı dağıtımı (`https://armhc.vercel.app`) + Neon PostgreSQL bağlantısı
- [x] `README.md` (canlı link, ER diyagramı, oyunlaştırma tabloları, 4 ekran görüntüsü, kütüphane/YZ beyanı, ekip görev dağılımı)

---

## 9. Devam Eden Çalışmalar

- Aktif olarak yarıda kalmış veya commit'lenmemiş bir kod değişikliği yoktur (`git status` temizdir).
- İki kişilik ekip (`@IErnHub` ve `@FarukKucukaslanDOT`) canlı siteyi inceleyerek görsel/kullanılabilirlik iyileştirmeleri ve sunum hazırlığı aşamasındadır.

---

## 10. Henüz Başlanmamış Özellikler

*(Zorunlu rubrik maddeleri tamamlanmıştır; aşağıdakiler opsiyonel/ekstra geliştirme fikirleridir)*

- Yönetici paneli için tarayıcıdan manuel/otomatik uçtan uca `ADMIN` düzenleme testi *(kod derlenip lint'ten geçti, ancak canlıda `ADMIN` ile düzenleme akışı henüz otomatik tarayıcı testiyle doğrulanmadı)*.
- Otomatik birim/entegrasyon testi paketi (Vitest / Playwright — yönergede zorunlu değil).
- Harita ekranında seçili konu için mini grafik / istatistik paneli (eski HTML dosyalarındaki `miniCrossCanvas` benzeri ek görselleştirme).
- Yeni rozet kurallarının dinamik olarak `Badge.ruleType` + `Badge.threshold` alanlarından okunması (şu an `evaluateUnlockedBadgeCodes` 5 sabit rozet kodunu kontrol eder; admin tarafından yeni eklenen özel rozetler DB'de görünür ancak otomatik tetikleme kuralı henüz dinamikleştirilmemiştir).
- Sunum öncesi `public/screenshots/` ekran görüntülerinin en son görsel iyileştirmelerle (`a6810ad` sonrası 3D dağ konileri ve çakışmasız etiketler) güncellenmesi.

---

## 11. Bilinen Hatalar ve Mevcut Sorunlar

1. **Admin Tarafından Yeni Eklenen Rozetlerin Otomatik Açılması:** `src/lib/gamification.ts` içindeki `evaluateUnlockedBadgeCodes` fonksiyonu şu an 5 varsayılan rozet kodunu (`FIRST_STEP`, `BLIND_HUNTER`, `ECON_MASTER`, `SEVEN_REGIONS`, `STREAK_7`) sabit olarak değerlendirir. Yönetici panelinden yeni kodlu bir rozet eklendiğinde veritabanına kaydedilir ve profilde listelenir, ancak `ruleType`/`threshold` üzerinden dinamik açılma mantığı henüz yazılmamıştır.
2. **Giriş Sonrası `/profil` Kısa Misafir Anlığı:** Tarayıcı testinde `/giris` sonrası `/profil` yönlendirmesinde `/api/profile` yanıtı gelene kadar kısa bir an misafir görünümü (`localStorage`) görünüp hemen ardından DB profiline geçtiği gözlemlenmiştir (işlevsel hata değildir, küçük bir UX detayıdır).
3. **`MapWorkbench` `exploredIdsRef` Oturum Bazlıdır:** Aynı harita öğesini tekrar keşfetmeyi önleyen `exploredIdsRef` istemci belleğinde tutulur; sayfa yenilendiğinde aynı öğe yeniden keşif XP'si (`+5 XP`) tetikleyebilir. Sunucu tarafında `ActivityLog` üzerinden "günde 1 kez" kısıtı henüz eklenmemiştir.
4. **Doğrulanmamış Bilgi:** Son commit (`a6810ad — Görsel Düzenleme ve İyileştirmeler`) sonrası Vercel canlı derlemesinin tamamlanıp tamamlanmadığı bu ortamdan kontrol edilmemiştir; kullanıcının `https://armhc.vercel.app` üzerinden doğrulaması gerekir.

---

## 12. Daha Önce Karşılaşılan Hatalar ve Çözümleri

1. **`create-next-app` Büyük Harf Kısıtı:** Klasör adı `ARMHC` olduğu için `create-next-app` npm paket adı kısıtına takıldı → alt küçük harfli `kpss-cografya-armhc` olarak üretilip `ARMHC` içine taşındı.
2. **Prisma v7/v8 Sürüm Uyuşmazlığı:** İlk kurulumda `@prisma/client` v7 ve `prisma` CLI v8 geldi → her ikisi de `6.19.3` sürümüne sabitlendi (`url = env("DATABASE_URL")` ile sorunsuz çalışıyor).
3. **React 19 ESLint `react-hooks/set-state-in-effect` Hatası:** `ThemeToggle`, `MapWorkbench` ve `profil/page.tsx` içinde `useEffect` içi `setState` lint hatası verdi → `src/lib/client-storage.ts` içinde `useSyncExternalStore` kullanan store yazılarak 0 lint hatasıyla çözüldü.
4. **Windows `EPERM` Prisma Engine Kilidi:** `npm run dev` arka planda çalışırken `prisma migrate dev` sonrası `prisma generate` DLL yeniden adlandırmasında `EPERM` uyarısı verdi → dev sunucusu durdurulup yeniden başlatıldığında temiz çalıştı.
5. **Next.js 16 `cacheComponents: true` ve `auth()`:** Dinamik `auth()` çağrısı içeren `/yonetici` sayfası `<Suspense>` içine alınarak ve `/harita/[slug]` sayfasına `generateStaticParams` eklenerek üretim derlemesi (`npm run build`) hatasız geçirildi.
6. **Akarsular Kategori & Bölge Hatası:** `topic-akarsular.json` ilk çıkarıldığında `origin` alanı `category` olarak atanmış ve `region` boş kalmıştı → 7 havza kategorisine ve gerçek 7 coğrafi bölgeye eşlenerek düzeltildi. Aynı eksik `region` sorunu `madenler` ve `enerjikayn` için de koordinat bazlı poligon eşleştirmesiyle giderildi.

---

## 13. Aldığımız Önemli Teknik Kararlar ve Gerekçeleri

- **7 Bölgeli Harita Tek Motor Olarak Birleştirildi (`map-engine.ts`):** 9 ayrı HTML dosyası yerine tek bir TypeScript Canvas 3D motoru + veri odaklı (`topic-*.json`) yapı kuruldu. Bakım kolaylaştı ve tüm konularda aynı görsel kalite sağlandı.
- **Prisma v6 Sabitlemesi:** Next.js 16 + Vercel + Neon PostgreSQL ortamında ek driver-adapter karmaşıklığı olmadan hızlı ve kararlı çalışması için `prisma@6.19.3` seçildi.
- **Neon PostgreSQL Kullanımı:** Yerel bilgisayarda PostgreSQL kurulu olmadığı ve yönerge canlı yönetilen PostgreSQL (Neon/Supabase) istediği için baştan Neon kullanıldı.
- **Auth.js v5 JWT Stratejisi:** Credentials provider ile `bcryptjs` doğrulaması ve `token.role` / `session.user.role` taşınması için JWT oturum stratejisi seçildi.
- **`useSyncExternalStore` ile Tema & Oturum Deposu:** React 19 + Next.js 16 hydration ve ESLint uyumu için `localStorage` okumaları `src/lib/client-storage.ts` içine merkezileştirildi.
- **Tailwind CSS v4 Class Tabanlı Dark Mode:** `globals.css` içinde `@custom-variant dark (&:where(.dark, .dark *));` kullanılarak sistem temasından bağımsız manuel Açık/Koyu tema geçişi sağlandı.

---

## 14. Kullanıcı Olarak Belirtilen Tercihler ve Beklentiler

- **Anlatım Dili ve Seviyesi:** Kullanıcı bu araçları (GitHub Desktop, Neon, Vercel, Environment Variables vb.) **ilk kez kullandığını** açıkça belirtti; bu nedenle her teknik adım, tıklanacak butonlara kadar sade, Türkçe ve adım adım anlatılmalıdır.
- **Harita Tercihi:** Tüm coğrafya konularında `ekonomi.html` dosyasındaki **7 Coğrafi Bölge 3D haritası** kullanılmalı; her konuya uygun görsel simgeler (ör. dağ konileri, akarsu rotaları) ve temiz kategori/bölge filtreleri olmalıdır.
- **GitHub Desktop & Ekip İş Akışı:** İki ekip arkadaşı (`@IErnHub` ve `@FarukKucukaslanDOT`) tek bilgisayarı ortak kullanıyor. Kullanıcı değişiklikleri GitHub Desktop'taki **Changes** sekmesinden kendisi görüp **Commit to main → Push origin** yapmak istiyor; bu yüzden aksi istenmedikçe **otomatik `git commit` atılmamalı**, dosyalar temiz şekilde bırakılıp önerilen commit mesajı verilmelidir.
- **Somut Görme İsteği:** Kullanıcı yapılan değişiklikleri yerelde (`http://localhost:3000`) veya canlıda (`https://armhc.vercel.app`) somut olarak görmek istiyor.

---

## 15. Arayüz Tasarım Standartları

- **Tema:** Varsayılan olarak koyu tema (`dark` sınıfı, arka plan `#071118`, kartlar `slate-900`, vurgu rengi `emerald-600` / `teal-500`), üst menüdeki butonla açık temaya (`slate-50` / `white`) anında geçiş.
- **Yerleşim:** Responsive 3 sütunlu harita çalışma alanı (`grid-cols-1 lg:grid-cols-[300px_1fr_340px]`): sol panel (arama, kategori, 7 bölge filtresi, katman anahtarları, liste), orta panel (3D Canvas + üst kamera HUD + D-Pad), sağ panel (ÖSYM istisna kutusu, KPSS kritik not, yapılandırılmış detay kartları, kaynak linkleri).
- **Üst Gezinme:** Yapışkan (`sticky top-0`) üst çubuk (`AppNavbar`), altında yatay kaydırılabilir 9 konuluk ikonlu `TopicSwitcher` çubuğu ve oyunlaştırma durum çubuğu (Seviye rozeti, XP ilerleme çubuğu, günlük seri, 5 rozet durumu, `3D Harita | Test | Tablo` sekmeleri).
- **Geri Bildirim:** XP kazanımı ve rozet açılışında sağ alt köşede anlık bildirim (toast).

---

## 16. Projeyi Çalıştırma ve Test Etme Adımları

```powershell
# 1. Proje dizinine geçin
cd C:\Users\Eren\Desktop\ARMHC

# 2. Bağımlılıkları kurun (postinstall otomatik prisma generate çalıştırır)
npm install

# 3. .env dosyasının hazır olduğundan emin olun (.env.example şablonuna göre)
#    Gerekli değişkenler: DATABASE_URL ve AUTH_SECRET

# 4. (Gerekirse) Migration ve seed çalıştırın
npx prisma migrate dev
npx prisma db seed

# 5. Geliştirme sunucusunu başlatın
npm run dev
# Tarayıcı: http://localhost:3000

# 6. Kod kalitesi ve üretim derlemesi doğrulaması
npm run lint
npm run build
```

**Manuel Doğrulama Kontrol Listesi:**
1. `/` ve `/harita/daglar`, `/harita/akarsular` sayfalarında 3D harita, 7 bölge filtresi ve dilsiz harita modu.
2. `/kayit` ile yeni oyuncu kaydı → haritada öğe keşfi → `/profil` sayfasında XP, rozet ve etkinlik geçmişi artışı.
3. `/liderlik` sayfasında Haftalık ve Tüm Zamanlar geçişi.
4. Oyuncu hesabıyla `/yonetici` erişiminin engellenmesi (`Yetkisiz Erişim`); `ADMIN` hesabıyla rozet/görev ekleme, düzenleme ve silme.

---

## 17. Kullanılan Bağımlılıklar

### Üretim Bağımlılıkları (`dependencies`)
- `@prisma/client` (`^6.19.3`) — PostgreSQL ORM istemcisi
- `bcryptjs` (`^3.0.3`) — Parola hash'leme ve doğrulama
- `next` (`16.5.1`) — Full-stack React App Router framework'ü
- `next-auth` (`^5.0.0-beta.32`) — Kimlik doğrulama ve rol tabanlı oturum yönetimi
- `react` (`19.3.1`), `react-dom` (`19.3.1`) — Arayüz kütüphanesi
- `zod` (`^4.6.7`) — Sunucu tarafı form/API girdi doğrulaması

### Geliştirme Bağımlılıkları (`devDependencies`)
- `prisma` (`^6.19.3`) — Şema doğrulama, migration ve client üretimi
- `tailwindcss` (`4.3.3`), `@tailwindcss/turbopack` (`4.3.3`) — Yardımcı sınıf tabanlı CSS
- `typescript` (`^5`), `@types/node`, `@types/react`, `@types/react-dom`, `@types/bcryptjs`
- `eslint` (`^10`), `eslint-config-next` (`16.5.1`)
- `tsx` (`^4.23.16`) — `prisma/seed.ts` TypeScript çalıştırıcısı

---

## 18. Dikkat Edilmesi Gereken Kritik Dosyalar

- **`prisma/schema.prisma`**: Şema değişikliği yapılırsa mutlaka `npx prisma migrate dev --name <ad>` çalıştırılmalı ve `README.md` içindeki Mermaid ER diyagramı senkronize edilmelidir.
- **`src/auth.ts`**: Oturum ve rol (`PLAYER` / `ADMIN`) mantığı buradadır; `AUTH_SECRET` ve `DATABASE_URL` bağımlıdır.
- **`src/app/actions/study.ts`**: Tüm sunucu taraflı XP, seri, rozet ve görev hesaplamalarının kalbidir. İstemciden gelen puan/seviye bilgisine asla güvenilmemelidir.
- **`src/app/actions/admin.ts` & `src/app/yonetici/page.tsx`**: Her işlemde `requireAdmin()` kontrolü korunmalıdır.
- **`src/lib/geo/map-engine.ts`**: Tüm 9 konunun ortak 3D Canvas motorudur; burada yapılan bir değişiklik tüm konuları etkiler.
- **`next.config.ts`**: `cacheComponents: true` açıktır; yeni Server Component sayfalarında `auth()`, `cookies()` veya `headers()` kullanılırsa `<Suspense>` sarmalayıcısı gerektirir.
- **`.gitignore` & `.env`**: `.env` asla Git'e eklenmemelidir.

---

## 19. Planlanan Geliştirmeler ve Öncelik Sırası

1. **Yüksek Öncelik (Güvenlik & Rubrik Tamlığı):**
   - `src/app/actions/study.ts` içinde `EXPLORE_ITEM` için sunucu tarafında "aynı öğe için günde 1 kez XP" (`ActivityLog` tarih kontrolü) eklenmesi (şu an `README.md` tablosunda bu kural yazıyor, sunucuda da zorunlu kılınmalı).
   - Yönetici panelinden yeni eklenen rozetlerin `ruleType` + `threshold` alanlarına göre `study.ts` içinde dinamik olarak değerlendirilmesi.
2. **Orta Öncelik (Görsel & Dokümantasyon):**
   - `public/screenshots/` ekran görüntülerinin en son 3D görsel güncellemeler (`a6810ad`) ile yenilenmesi.
   - Canlıda (`https://armhc.vercel.app`) yeni kullanıcı kaydı + puan/rozet + `ADMIN` düzenleme akışının son bir kez uçtan uca test edilmesi.
3. **Düşük Öncelik (Bonus UX):**
   - `/profil` sayfasında ilk yüklenmede kısa misafir görünümü yerine temiz bir yükleniyor iskeleti (skeleton) gösterilmesi.
   - Harita üzerinde seçili öğe için kısa istatistik/grafik kartı.

---

## 20. En Son Hangi Aşamada Kaldığımız

- **Son Git Commit:** `a6810ad` (`FarukKucukaslanDOT`, `2026-12-27`) — *"Görsel Düzenleme ve İyileştirmeler"* (9 konunun bölge/ikon tamamlaması + konuya özel 3D harita simgeleri + çakışmasız etiket yerleşimi).
- **Önceki Commit:** `b540926` (`FarukKucukaslanDOT`, `2026-12-27`) — *"Akarsular Haritası Düzenleme"*.
- **Çalışma Ağacı Durumu:** Temiz (`git status` boş, yalnızca bu yeni `GEMINI_HANDOFF.md` dosyası eklendi).
- **Doğrulama Durumu:** `a6810ad` öncesinde `npm run lint` (0 hata) ve `npm run build` (21/21 sayfa) başarıyla geçmiştir.
- **Genel İlerleme:** Final projesi yönergesindeki Hafta 10–14 gereksinimlerinin tamamı uygulanmış ve canlıya alınmıştır; şu an ince ayar, ek iyileştirme ve Hafta 15 sunum hazırlığı aşamasındayız.

---

## 21. Codex'in Özellikle Bilmesi Gereken Diğer Detaylar

- **Commit Kuralı:** Aksi açıkça istenmedikçe `git commit` veya `git push` çalıştırma; değişiklikleri yap, `npm run lint` ve `npm run build` ile doğrula, kullanıcıya GitHub Desktop'tan commit/push yapması için kısa Türkçe açıklama ve örnek commit mesajı ver.
- **Windows PowerShell Ortamı:** Bu bilgisayarda kabuk Windows PowerShell 5.1'dir (`&&` yerine `;` ve `$LASTEXITCODE` kontrolü gerekir).
- **Windows Dosya Kilidi:** Eğer `npm run dev` çalışıyorsa `prisma generate` komutu `query_engine-windows.dll.node` dosyasında `EPERM` verebilir; Prisma şeması değiştiğinde önce dev sunucusunu durdurup sonra `prisma migrate dev` / `prisma generate` çalıştırılmalıdır.
- **Vercel Otomatik Yayın:** Hem `@IErnHub` hem `@FarukKucukaslanDOT` hesaplarından `main` dalına yapılan push'lar Vercel tarafından otomatik derlenip `https://armhc.vercel.app` adresine 1-2 dakika içinde yansıtılmaktadır.
- **Eski HTML Dosyaları:** `C:\Users\Eren\Desktop\Cografya Website\` klasöründeki eski HTML dosyaları yalnızca referans/kaynak olarak durmaktadır; asıl aktif final projesi **`C:\Users\Eren\Desktop\ARMHC`** klasörüdür.
- **İletişim Tarzı:** Kullanıcıyla Türkçe, sade, jargonsuz ve her UI/araç adımını ilk kez yapıyormuş gibi net biçimde iletişim kur.
