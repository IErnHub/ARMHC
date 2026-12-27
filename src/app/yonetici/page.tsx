import { TOPICS_INDEX } from "@/lib/geo/topics-loader";
import Link from "next/link";
import { Suspense } from "react";
import { auth } from "@/auth";
import {
  createBadgeAction,
  createChallengeAction,
  deleteBadgeAction,
  deleteChallengeAction,
  toggleChallengeAction,
  updateBadgeAction,
  updateChallengeAction,
} from "@/app/actions/admin";
import { prisma } from "@/lib/prisma";

import { metricLabels } from "@/lib/gamification";

function BadgeFields({
  badge,
}: {
  badge?: { ruleType: string; threshold: number };
}) {
  const known = badge && Object.hasOwn(metricLabels, badge.ruleType);
  return (
    <div className="grid gap-2 sm:grid-cols-2">
      <label>
        Kazanma koşulu
        <select
          required
          className="block w-full rounded border p-2 dark:bg-slate-900"
          name="ruleType"
          defaultValue={known ? badge.ruleType : badge ? "" : "TOTAL_ACTIONS"}
        >
          <option disabled value="">
            Koşul seçin
          </option>
          {Object.entries(metricLabels).map(([key, label]) => (
            <option key={key} value={key}>
              {label}
            </option>
          ))}
        </select>
      </label>
      <label>
        Gerekli sayı
        <input
          required
          name="threshold"
          type="number"
          min={1}
          max={10000}
          defaultValue={badge?.threshold ?? 1}
          className="block w-full rounded border p-2 dark:bg-slate-900"
        />
      </label>
    </div>
  );
}

async function AdminContent() {
  const session = await auth();
  const role = (session?.user as { role?: string } | undefined)?.role;

  if (!session?.user?.id || role !== "ADMIN") {
    return (
      <div className="mx-auto max-w-xl px-4 py-12">
        <div className="rounded-2xl border border-rose-500/40 bg-rose-500/10 p-6 text-center text-sm text-rose-900 dark:text-rose-200">
          <h1 className="text-lg font-extrabold">⛔ Yetkisiz Erişim</h1>
          <p className="mt-2 text-xs">
            Yönetici paneline yalnızca <strong>ADMIN</strong> rolüne sahip
            hesaplar erişebilir.
          </p>
          <Link
            href="/giris"
            className="mt-4 inline-block rounded-lg bg-emerald-600 px-4 py-2 text-xs font-bold text-white hover:bg-emerald-500"
          >
            Yönetici Hesabıyla Giriş Yap
          </Link>
        </div>
      </div>
    );
  }

  if (!process.env.DATABASE_URL) {
    return (
      <div className="mx-auto max-w-xl px-4 py-12 text-center text-xs text-amber-500">
        Veritabanı bağlantısı (.env DATABASE_URL) ayarlanmamış.
      </div>
    );
  }

  const [badges, challenges] = await Promise.all([
    prisma.badge.findMany({ orderBy: { createdAt: "asc" } }),
    prisma.challenge.findMany({ orderBy: { createdAt: "desc" } }),
  ]);

  return (
    <div className="mx-auto max-w-5xl space-y-6 px-4 py-6">
      <div>
        <h1 className="text-xl font-extrabold text-slate-900 dark:text-white">
          ⚙️ Yönetici Paneli — Rozet &amp; Görev Yönetimi
        </h1>
        <p className="text-xs text-slate-600 dark:text-slate-400">
          Yeni rozet ve süreli görev tanımlayabilir, mevcutları
          yönetebilirsiniz.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {/* Badge Management */}
        <section className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900">
          <h2 className="text-sm font-extrabold text-slate-900 dark:text-white">
            🏅 Rozet Ekle ({badges.length})
          </h2>
          <form action={createBadgeAction} className="space-y-2 text-xs">
            <div className="grid grid-cols-3 gap-2">
              <input
                name="code"
                required
                placeholder="KOD_ORN"
                className="col-span-2 rounded-lg border border-slate-300 bg-slate-50 px-3 py-2 dark:border-slate-700 dark:bg-slate-950"
              />
              <input
                name="icon"
                defaultValue="🏅"
                className="rounded-lg border border-slate-300 bg-slate-50 px-3 py-2 text-center dark:border-slate-700 dark:bg-slate-950"
              />
            </div>
            <input
              name="name"
              required
              placeholder="Rozet Adı"
              className="w-full rounded-lg border border-slate-300 bg-slate-50 px-3 py-2 dark:border-slate-700 dark:bg-slate-950"
            />
            <input
              name="description"
              required
              placeholder="Kazanma koşulu açıklaması"
              className="w-full rounded-lg border border-slate-300 bg-slate-50 px-3 py-2 dark:border-slate-700 dark:bg-slate-950"
            />
            <BadgeFields />
            <button
              type="submit"
              className="w-full rounded-lg bg-emerald-600 px-3 py-2 font-bold text-white hover:bg-emerald-500"
            >
              Rozet Ekle
            </button>
          </form>

          <div className="space-y-2">
            {badges.map((b) => (
              <div
                key={b.id}
                className="rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs dark:border-slate-800 dark:bg-slate-950"
              >
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <div className="font-bold text-slate-900 dark:text-white">
                      {b.icon} {b.name} ({b.code})
                    </div>
                    <div className="text-[11px] text-slate-600 dark:text-slate-400">
                      {b.description}
                    </div>
                  </div>
                  <form action={deleteBadgeAction}>
                    <input type="hidden" name="id" value={b.id} />
                    <button
                      type="submit"
                      className="rounded bg-rose-600 px-2 py-1 text-[11px] font-semibold text-white hover:bg-rose-500"
                    >
                      Sil
                    </button>
                  </form>
                </div>

                <details className="mt-2">
                  <summary className="cursor-pointer text-[11px] font-semibold text-emerald-600 hover:underline dark:text-emerald-400">
                    Düzenle
                  </summary>
                  <form
                    action={updateBadgeAction}
                    className="mt-2 space-y-1.5 border-t border-slate-200 pt-2 dark:border-slate-800"
                  >
                    <input type="hidden" name="id" value={b.id} />
                    <div className="grid grid-cols-4 gap-1.5">
                      <input
                        name="icon"
                        defaultValue={b.icon}
                        required
                        className="rounded border border-slate-300 bg-white px-2 py-1 text-center dark:border-slate-700 dark:bg-slate-900"
                      />
                      <input
                        name="name"
                        defaultValue={b.name}
                        required
                        className="col-span-3 rounded border border-slate-300 bg-white px-2 py-1 dark:border-slate-700 dark:bg-slate-900"
                      />
                    </div>
                    <input
                      name="description"
                      defaultValue={b.description}
                      required
                      className="w-full rounded border border-slate-300 bg-white px-2 py-1 dark:border-slate-700 dark:bg-slate-900"
                    />
                    <BadgeFields badge={b} />
                    <button
                      type="submit"
                      className="rounded bg-emerald-600 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-emerald-500"
                    >
                      Değişiklikleri Kaydet
                    </button>
                  </form>
                </details>
              </div>
            ))}
          </div>
        </section>

        {/* Challenge Management */}
        <section className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900">
          <h2 className="text-sm font-extrabold text-slate-900 dark:text-white">
            🎯 Süreli Görev Ekle ({challenges.length})
          </h2>
          <form action={createChallengeAction} className="space-y-2 text-xs">
            <input
              name="title"
              required
              placeholder="Görev Başlığı"
              className="w-full rounded-lg border border-slate-300 bg-slate-50 px-3 py-2 dark:border-slate-700 dark:bg-slate-950"
            />
            <input
              name="description"
              required
              placeholder="Görev açıklaması"
              className="w-full rounded-lg border border-slate-300 bg-slate-50 px-3 py-2 dark:border-slate-700 dark:bg-slate-950"
            />
            <div className="grid grid-cols-3 gap-2">
              <select
                name="topicSlug"
                aria-label="Görev konusu"
                className="rounded-lg border p-2 dark:bg-slate-900"
              >
                <option value="">Tüm konular</option>
                {TOPICS_INDEX.map((t) => (
                  <option key={t.slug} value={t.slug}>
                    {t.title}
                  </option>
                ))}
              </select>
              <input
                name="targetCount"
                type="number"
                min={1}
                defaultValue={5}
                placeholder="Hedef"
                className="rounded-lg border border-slate-300 bg-slate-50 px-3 py-2 dark:border-slate-700 dark:bg-slate-950"
              />
              <input
                name="xpReward"
                type="number"
                min={5}
                defaultValue={50}
                placeholder="XP"
                className="rounded-lg border border-slate-300 bg-slate-50 px-3 py-2 dark:border-slate-700 dark:bg-slate-950"
              />
            </div>
            <button
              type="submit"
              className="w-full rounded-lg bg-emerald-600 px-3 py-2 font-bold text-white hover:bg-emerald-500"
            >
              Görev Oluştur
            </button>
          </form>

          <div className="space-y-2">
            {challenges.map((ch) => (
              <div
                key={ch.id}
                className="rounded-xl border border-slate-200 bg-slate-50 p-3 text-xs dark:border-slate-800 dark:bg-slate-950"
              >
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <div className="font-bold text-slate-900 dark:text-white">
                      {ch.title} (+{ch.xpReward} XP)
                    </div>
                    <div className="text-[11px] text-slate-600 dark:text-slate-400">
                      Hedef: {ch.targetCount} • Durum:{" "}
                      {ch.isActive ? "Aktif" : "Pasif"}
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <form action={toggleChallengeAction}>
                      <input type="hidden" name="id" value={ch.id} />
                      <button
                        type="submit"
                        className="rounded bg-slate-700 px-2 py-1 text-[11px] font-semibold text-white hover:bg-slate-600"
                      >
                        {ch.isActive ? "Pasif Yap" : "Aktif Yap"}
                      </button>
                    </form>
                    <form action={deleteChallengeAction}>
                      <input type="hidden" name="id" value={ch.id} />
                      <button
                        type="submit"
                        className="rounded bg-rose-600 px-2 py-1 text-[11px] font-semibold text-white hover:bg-rose-500"
                      >
                        Sil
                      </button>
                    </form>
                  </div>
                </div>

                <details className="mt-2">
                  <summary className="cursor-pointer text-[11px] font-semibold text-emerald-600 hover:underline dark:text-emerald-400">
                    Düzenle
                  </summary>
                  <form
                    action={updateChallengeAction}
                    className="mt-2 space-y-1.5 border-t border-slate-200 pt-2 dark:border-slate-800"
                  >
                    <input type="hidden" name="id" value={ch.id} />
                    <input
                      name="title"
                      defaultValue={ch.title}
                      required
                      className="w-full rounded border border-slate-300 bg-white px-2 py-1 dark:border-slate-700 dark:bg-slate-900"
                    />
                    <input
                      name="description"
                      defaultValue={ch.description}
                      required
                      className="w-full rounded border border-slate-300 bg-white px-2 py-1 dark:border-slate-700 dark:bg-slate-900"
                    />
                    <div className="grid grid-cols-2 gap-1.5">
                      <input
                        name="targetCount"
                        type="number"
                        min={1}
                        defaultValue={ch.targetCount}
                        required
                        className="rounded border border-slate-300 bg-white px-2 py-1 dark:border-slate-700 dark:bg-slate-900"
                      />
                      <input
                        name="xpReward"
                        type="number"
                        min={5}
                        defaultValue={ch.xpReward}
                        required
                        className="rounded border border-slate-300 bg-white px-2 py-1 dark:border-slate-700 dark:bg-slate-900"
                      />
                    </div>
                    <button
                      type="submit"
                      className="rounded bg-emerald-600 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-emerald-500"
                    >
                      Değişiklikleri Kaydet
                    </button>
                  </form>
                </details>
              </div>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
}

export default function AdminPage() {
  return (
    <Suspense
      fallback={
        <div className="mx-auto max-w-5xl px-4 py-8 text-xs text-slate-500">
          Yönetici paneli yükleniyor...
        </div>
      }
    >
      <AdminContent />
    </Suspense>
  );
}
