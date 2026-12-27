# ARMHC ortak final incelemesi · 27 Aralık 2026

## 4.7 sonrası durum

Aşağıdaki ilk değerlendirme a6810ad sürümüne aittir. Puan tahmini güncellenmedi. 24d3347–89388ec arasında sunucu doğrulaması, günlük sınırlar, işlemlerin birlikte geri alınması, görev XP kaydı, dinamik rozetler ve seri yönetimi uygulandı. Gemini tekrar puanını ve yönetici dosyasının sunucu yönergesini işaret etti. İkisi de düzeltildi.

- Yerel PostgreSQL 17 üzerinde ilk migration kuruldu. Dört test grubu geçti. Eşzamanlı iki keşif isteği bir kez ödüllendirildi. 5 keşif + 80 görev + 15 test + 20 dilsiz harita puanı her iki liderlik API sorgusunda 120 XP verdi. Kasıtlı sayı taşması sırasında etkinlik kaydı geri alındı.
- TypeScript, ESLint ve üretim derlemesi geçti. 21 sayfa üretildi. Tarayıcıda oturum, yönetici formu, canlı yayın ve mobil cihaz denemeleri kapsam dışındaydı.
- Görev eşiği değişirse değerlendirme sonraki geçerli etkinlikte yapılır. Geçmiş kayıtlara toplu ödül veya düzeltme uygulanmadı.

## İlk incelemenin karar özeti

Önce sunucunun hangi etkinliğe puan vereceğini netleştirin. Ardından puan kaydı ve görev ödülünü birlikte düzeltin. Böylece günlük keşif, profil ve haftalık sıralama aynı kayıt üzerinden test edilebilir.

Gemini tek turda study.ts, gamification.ts, admin.ts, liderlik API'si ve Prisma şemasını okudu. Codex bu dosyaları, ilgili istemci ve profil kodunu, kimlik doğrulamayı ve önceki yönerge incelemesini karşılaştırdı. Gemini yanıtının orta kısmı araç çıktısında kısaldı. Yalnızca görülen ve kodla doğrulanan görüşler ortak bulgu sayıldı.

**İki incelemenin ortak bulguları** — Test cevabı sunucuda doğrulanıyor. Giriş yapmış oyuncunun rozetleri veritabanındaki etkinliklerden hesaplanıyor. Görev ödülü haftalık toplama girmiyor ve yönetici tanımlı rozet koşulları değerlendirilmiyor.

**Gemini'nin işaret ettiği ek konu** — Yönetici ekranında konu serbest metin. src/app/actions/admin.ts satır 88–113, girilen değeri geçerli konularla karşılaştırmıyor. Yazım hatası yapılan görev hiçbir konuyla eşleşmez. Ayrıca yönetici işlemleri oturum rolünü kontrol ediyor. src/auth.ts rolü JWT içinde taşıyor. Rol değişikliğinin açık oturuma yansıması test edilmeli. Yetkisiz giriş gözlenmedi.

**Codex'in ek kontrolleri**

- src/app/api/profile/route.ts satır 40–47 yalnızca isActive değerine bakıyor. study.ts satır 266–270 bitişi de kontrol ediyor. Süresi dolmuş aktif bir görev profilde görünüp ilerlemeyebilir.
- study.ts satır 191–208 ve 270–295 geçmiş, toplam puan ve görev tamamlama kayıtlarını ayrı ayrı yazıyor. Kısmi hata veya eşzamanlı işlemde tutarsızlık olasılığı var. Gerçek veri kaybı gözlenmedi. Ayrı test veritabanında iki eşzamanlı kayıt ve işlem geri alma testi gerekli.
- MapWorkbench.tsx satır 125–158 kayıt hatasını sessizce null olarak döndürüyor. Satır 424 yerel cevapla devam ediyor. Öğrenci doğru yanıt görse bile puanın kaydedilmediğini fark etmeyebilir. Kayıt başarısızlığını ekranda ayırın.

## Tahmini değerlendirme

Codex'in çalışma tahmini aşağıdadır. Alt sınır eksik akışların kısmi puan aldığı, üst sınır mevcut fakat denenmemiş akışların çalıştığı varsayımına dayanır. Yönerge alt maddelere ayrı puan vermediği için bu aralıklar öğretim elemanının puanlama formülü değildir.

| Ölçüt | Tahmin | Belirsizlik |
|---|---:|---|
| Oyunlaştırma | 13–16 / 20 | Sunucu kararları ve ödül geçmişi |
| Veritabanı | 12–14 / 15 | Temiz kurulum ve kayıt tutarlılığı |
| Kimlik ve güvenlik | 10–12 / 15 | Alan doğrulamaları ve rol testleri |
| Next.js | 12–14 / 15 | Üretim derlemesi ve istemciye aktarılan veri |
| Arayüz | 7–9 / 10 | Cihaz testleri ve hata bildirimi |
| Dağıtım | 3–5 / 5 | Canlı kayıt ve ödül akışı |
| Kod ve belgeler | 7–9 / 10 | Kurulum ve kural tabloları |
| Sunum hariç | **64–79 / 90** | Sunum ayrıca 10 puan |

## İlk incelemenin kapsamı

Kaynaklar Web Programlama Final Projesi Yönergesi (6 sayfa), Gemini devir özeti ve a6810ad sürümüdür. Aşağıdaki puanlar ölçüt ağırlığıdır.

| Ölçüt | Puan | Bulgular ve kalan kontrol |
|---|---:|---|
| Oyunlaştırma | 20 | Beş seviye, beş sabit rozet, XP ve iki sıralama dönemi var. Seri, görev, ilerleme ve bildirim seçilmiş. Aşağıdaki tutarsızlıklar giderilmeli. |
| Veritabanı | 15 | Altı ilişkili Prisma modeli, ilk migration, seed ve Mermaid diyagramı var. Temiz veritabanına kurulum ve diyagramın tüm alanları doğrulanmalı. |
| Kimlik ve güvenlik | 15 | Kayıtta bcrypt ve Zod, yönetici sayfasında ve işlemlerinde rol kontrolü var. .env mevcut Git dizininde izlenmiyor. Tüm giriş yolları ve geçmiş commitler denetlenmedi. |
| Next.js | 15 | App Router, TypeScript, liderlik Route Handler ve çalışma Server Action mevcut. Üretim derlemesi tekrar kontrol edilmeli. |
| Arayüz | 10 | Profil, yönetici ekranı ve mobil/masaüstü için açık/koyu dört görüntü var. Son sürümde tablet ve telefon görünümü denenmeli. |
| Dağıtım | 5 | Ana sayfa HTTP 200 döndürdü. Yayındaki commit ve kayıt → XP → rozet zinciri doğrulanmadı. |
| Kod ve belgeler | 10 | Git geçmişinde IErnHub 12, FarukKucukaslanDOT 2 commit. README ekip ve yapay zekâ beyanı içeriyor. Kurulumda veritabanı hazırlığı eksik. Tüm kodun test edildiği beyanı kapsamla karşılaştırılmalı. |
| Sunum | 10 | 7 dakika demo ve 3 dakika kod soruları. Her üye kendi bölümünü anlatmalı. |

## Puanlama bulguları

1. src/app/actions/study.ts içinde test yanıtı sunucuda karşılaştırılıyor. Dilsiz harita hedef kontrolü ise src/components/MapWorkbench.tsx içinde kalıyor. Sunucu yalnızca öğenin varlığını denetliyor. Seri ve görev bonusları da istemciden kabul edilen etkinlik türleri arasında. Ödül kararları sunucuya ait olmalı.
2. README keşif başına günlük tek ödül belirtiyor. study.ts kayıt öncesinde aynı günün keşiflerini kontrol etmiyor.
3. Görev ödülü User.totalXp değerine ekleniyor. ActivityLog ve dönen earnedXp bu ödülü içermiyor. src/app/api/leaderboard/route.ts haftalık toplamı ActivityLog üzerinden hesapladığından ödül haftalık puana yansımıyor. Görev seçiminde startsAt kontrolü yok. README sabit 50 XP yazarken yönetici 5–1000 XP belirleyebiliyor.
4. src/lib/gamification.ts beş sabit rozet kodunu değerlendiriyor. Yeni yönetici kuralları otomatik işlenmiyor. Yönergede en az beş otomatik rozet isteniyor. Dinamik kural desteği ayrı bir zorunluluk olarak belirtilmemiş.

## Teslim kontrolü

- 15. haftada erişilebilir GitHub deposu, canlı URL, README ve oyuncu/yönetici demo bilgilerini teslim edin. Demo bilgilerini öğretim elemanına güvenli bir kanaldan iletin.
- Kesin saat ders sayfasında duyuruluyor. Teslimden sonraki commitler sayılmıyor. Site en az iki hafta açık kalmalı.
- Demo provasında ilk 1 dakikada amacı, sonraki 3 dakikada yeni kayıt ve ilk XP/rozet akışını, 2 dakikada profil ve sıralamayı, son dakikada yönetici panelini gösterin.

## Bu incelemede yapılan kontroller

npm run lint ve tsc --noEmit --incremental false geçti. Üretim derlemesi, veritabanı yazma işlemleri ve tarayıcı senaryoları çalıştırılmadı. [Görev listesi](TASKS.md)
