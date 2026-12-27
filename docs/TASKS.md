# ARMHC görev takibi

Başlarken Açık yerine araç adını ve dosyaları yaz. Bitirirken yapılan testi ve sonucu ekle. Aynı dosyaya dokunan işleri sırayla al.

| İş | Durum | Kabul koşulu |
|---|---|---|
| 01 · Sunucuda puan doğrulama | Açık | Seri ve görev ödülünü yalnız sunucu üretir. Dilsiz haritada hedef ile seçim sunucuda karşılaştırılır. Yanlış seçim puan getirmez. |
| 02 · Günlük keşif | Açık | Aynı kullanıcı, konu ve öğe için aynı gün yenileme ve eşzamanlı işlemler dahil toplam 5 XP verilir. Ertesi gün tekrar kazanılır. Gün sınırı README'de açıklanır. |
| 03 · Görev ödülü | Açık | Yalnız geçerli tarih aralığında ilerleme olur. Ödül tek kez kaydedilir. Toplam, geçmiş, haftalık XP ve bildirim aynı artışı gösterir. |
| 04 · Rozetler | Açık | Beş temel rozet ve yönetici tanımlı desteklenen kurallar doğru eşikte bir kez açılır. Desteklenmeyen kurallar açıkça belirtilir. |
| 05 · Teslim belgeleri | Açık | Temiz kurulum, ortam değişkeni adları, migration, seed, değişken görev ödülü, gerçek test kapsamı ve yapay zekâ katkıları README içinde günceldir. |
| 06 · Demo provası | Açık | Oyuncu kaydı, XP, rozet, profil, iki sıralama, yetki ayrımı ve yönetici ekleme/düzenleme/silme akışları test ortamında doğrulanır. Canlı akış ayrıca kontrol edilir. |
| 07 · Görev geçerliliği | Açık | Boş konu tüm konulara uygulanır. Geçersiz konu kaydedilmez. Profil ve puanlama aynı başlangıç ve bitiş kontrollerini uygular. |
| 08 · Kayıt tutarlılığı | Açık | Kısmi hata testinde tüm yazmalar geri alınır. Eşzamanlı tamamlamada tek ödül verilir. Başarısız kayıt öğrenciye açıkça bildirilir. |

Önerilen uygulama sırası 01 → 08 → 02 → 03 → 07 → 04 → 05 → 06. Codex uygular, Gemini önemli değişiklikleri inceler. 06 kapsamında açık oturumda yönetici rolü değişimi de kontrol edilir.
