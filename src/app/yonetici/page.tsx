import { BADGE_RULES } from "@/lib/gamification";

export default function AdminPreviewPage() {
  return (
    <div className="mx-auto max-w-4xl space-y-5 px-4 py-6">
      <div className="rounded-2xl border border-amber-500/40 bg-amber-500/10 p-4 text-xs text-amber-900 dark:text-amber-200">
        <strong>Yönetici Paneli (Hazırlık):</strong> Hafta 11&apos;de Prisma + Auth.js eklendiğinde bu sayfa yalnızca <code>ADMIN</code> rolüne açık olacak ve rozet/görev ekleme, düzenleme, silme işlemlerini PostgreSQL üzerinde gerçekleştirecek.
      </div>

      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900">
        <h1 className="text-lg font-extrabold text-slate-900 dark:text-white">
          ⚙️ Tanımlı Rozet Kuralları
        </h1>
        <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2">
          {BADGE_RULES.map((b) => (
            <div
              key={b.code}
              className="rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs dark:border-slate-800 dark:bg-slate-950"
            >
              <div className="font-bold text-slate-900 dark:text-white">
                {b.icon} {b.name} ({b.code})
              </div>
              <div className="mt-0.5 text-slate-600 dark:text-slate-400">
                {b.description}
              </div>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
