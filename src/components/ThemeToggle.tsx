"use client";

import { setDarkTheme, useIsDarkTheme } from "@/lib/client-storage";

export function ThemeToggle() {
  const isDark = useIsDarkTheme();

  return (
    <button
      type="button"
      onClick={() => setDarkTheme(!isDark)}
      aria-label="Tema değiştir"
      className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-semibold text-slate-700 shadow-sm transition hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700"
    >
      <span>{isDark ? "☀️" : "🌙"}</span>
      <span className="hidden sm:inline">{isDark ? "Açık Tema" : "Koyu Tema"}</span>
    </button>
  );
}
