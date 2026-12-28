<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->

## ARMHC

Başlamadan önce [ortak proje notlarını](PROJECT_CONTEXT.md) ve [görevleri](docs/TASKS.md) oku. Mevcut Next.js yönergelerini uygula.

Codex ana ajandır. Karmaşık işlerde Gemini'nin bağımsız görüşü için proje kökünde agy models ile hesaptaki Gemini model kimliğini doğrula. Canlı izleme için tek incelemeyi node scripts/gemini.mjs review "<görev>" komutuyla gönder. Araç agy -p ile plan modunda akışı izler ve sonuç JSON döndürür. Varsayılan gemini-4-neon-medium yoksa agy models listesindeki Gemini modelini son argüman olarak ekle. İstekte yalnızca ilgili dosyaları belirt. Dosya değişikliği, komut çalıştırma, gizli dosya okuma ve başka ajana görev verme isteme. Gizli bilgileri ve demo hesaplarını paylaşma. Yanıtı öneri olarak değerlendir. Basit işlerde ek çağrı yapma.
