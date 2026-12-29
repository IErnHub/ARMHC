"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { signOut, useSession } from "next-auth/react";
import { useState } from "react";
import { ThemeToggle } from "./ThemeToggle";

const NAV_LINKS = [
  { href: "/", label: "Harita" },
  { href: "/liderlik", label: "Liderlik" },
  { href: "/profil", label: "Profil" },
  { href: "/yonetici", label: "Yönetici" },
];

export function AppNavbar() {
  const pathname = usePathname();
  const { data: session } = useSession();
  const [mobileOpen, setMobileOpen] = useState(false);

  const user = session?.user as
    | { name?: string | null; role?: string }
    | undefined;

  return (
    <header className="sticky top-0 z-40 border-b border-slate-200 bg-white/95 backdrop-blur dark:border-slate-800 dark:bg-slate-950/95">
      <div className="mx-auto flex max-w-[1600px] items-center justify-between gap-3 px-4 py-2.5">
        <Link href="/" className="flex items-center gap-2.5">
          <svg aria-hidden="true" width="42" height="36" viewBox="0 0 48 36">
            <path fill="#00976a" d="M1 33 12 8 23 15 34 2 47 32 34 24 22 33 12 27Z"/>
            <path fill="#10ce96" d="M12 8 23 15 22 33 12 27ZM34 2 47 32 34 24Z"/>
            <path fill="#006044" d="M1 33 12 20 12 27ZM22 33 34 2 34 24Z"/>
          </svg>
          <span className="text-2xl font-extrabold tracking-tight">Atlas</span>
        </Link>

        <nav className="hidden items-center gap-1 md:flex">
          {NAV_LINKS.map((link) => {
            if (link.href === "/yonetici" && user?.role !== "ADMIN") {
              return null;
            }
            const active =
              link.href === "/"
                ? pathname === "/" || pathname.startsWith("/harita")
                : pathname.startsWith(link.href);
            return (
              <Link
                key={link.href}
                href={link.href}
                className={`rounded-lg px-3 py-1.5 text-sm font-semibold transition ${
                  active
                    ? "bg-emerald-600 text-white shadow-sm"
                    : "text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-white"
                }`}
              >
                {link.label}
              </Link>
            );
          })}
        </nav>

        <div className="flex items-center gap-2">
          {user ? (
            <div className="hidden items-center gap-2 sm:flex">
              <span className="rounded-lg border border-emerald-500/40 bg-emerald-500/10 px-2.5 py-1 text-[11px] font-bold text-emerald-700 dark:text-emerald-300">
                {user.name ?? "Oyuncu"}
                {user.role === "ADMIN" ? " (Yönetici)" : ""}
              </span>
              <button
                type="button"
                onClick={() => signOut({ callbackUrl: "/" })}
                className="rounded-lg border border-slate-300 px-2.5 py-1.5 text-sm font-semibold text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
              >
                Çıkış
              </button>
            </div>
          ) : (
            <div className="hidden items-center gap-1.5 sm:flex">
              <Link
                href="/giris"
                className="rounded-lg border border-slate-300 px-2.5 py-1.5 text-sm font-semibold text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
              >
                Giriş
              </Link>
              <Link
                href="/kayit"
                className="rounded-lg bg-emerald-600 px-2.5 py-1.5 text-sm font-semibold text-white hover:bg-emerald-500"
              >
                Kayıt Ol
              </Link>
            </div>
          )}

          <ThemeToggle />
          <button
            type="button"
            onClick={() => setMobileOpen((v) => !v)}
            className="inline-flex items-center rounded-lg border border-slate-300 px-2.5 py-1.5 text-sm font-semibold text-slate-700 md:hidden dark:border-slate-700 dark:text-slate-200"
            aria-expanded={mobileOpen} aria-label={mobileOpen ? "Menüyü kapat" : "Menüyü aç"}
          >
            {mobileOpen ? "✕" : "☰"}
          </button>
        </div>
      </div>

      {mobileOpen && (
        <nav className="flex flex-wrap gap-1.5 border-t border-slate-200 bg-slate-50 px-4 py-2.5 md:hidden dark:border-slate-800 dark:bg-slate-900">
          {NAV_LINKS.map((link) => {
            if (link.href === "/yonetici" && user?.role !== "ADMIN") {
              return null;
            }
            const active =
              link.href === "/"
                ? pathname === "/" || pathname.startsWith("/harita")
                : pathname.startsWith(link.href);
            return (
              <Link
                key={link.href}
                href={link.href}
                onClick={() => setMobileOpen(false)}
                className={`rounded-lg px-3 py-1.5 text-sm font-semibold ${
                  active
                    ? "bg-emerald-600 text-white"
                    : "bg-white text-slate-700 dark:bg-slate-800 dark:text-slate-200"
                }`}
              >
                {link.label}
              </Link>
            );
          })}
          {user && <button className="min-h-11 rounded-lg border px-3 font-semibold" type="button" onClick={() => signOut({ callbackUrl: "/" })}>Çıkış</button>}
          {!user && (
            <>
              <Link
                href="/giris"
                onClick={() => setMobileOpen(false)}
                className="rounded-lg bg-white px-3 py-1.5 text-sm font-semibold text-slate-700 dark:bg-slate-800 dark:text-slate-200"
              >
                Giriş
              </Link>
              <Link
                href="/kayit"
                onClick={() => setMobileOpen(false)}
                className="rounded-lg bg-emerald-600 px-3 py-1.5 text-sm font-semibold text-white"
              >
                Kayıt Ol
              </Link>
            </>
          )}
        </nav>
      )}
    </header>
  );
}
