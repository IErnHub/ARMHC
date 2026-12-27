# ARMHC ortak proje notları

5.1 incelemesi [ekran ölçümleri ve tasarım önerileri](docs/UI_REVIEW.md) ile tamamlandı. 5.2 için öneri haritayı ilk ekrana almak. Arayüz uygulamasına henüz başlanmadı.

KPSS ve YKS öğrencileri dokuz coğrafya konusunu 3B harita, dilsiz harita ve testlerle çalışır. Next.js App Router ve TypeScript arayüzü, Auth.js oturumları, Prisma ve PostgreSQL kalıcı ilerlemeyi yönetir.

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
