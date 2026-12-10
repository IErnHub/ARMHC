"use client";

import { useSyncExternalStore } from "react";

export interface SessionStatsState {
  totalXp: number;
  totalActions: number;
  blindCorrectCount: number;
  econQuizCorrectCount: number;
  discoveredRegions: string[];
  streakDays: number;
  unlockedBadgeCodes: string[];
}

export const INITIAL_SESSION_STATS: SessionStatsState = {
  totalXp: 0,
  totalActions: 0,
  blindCorrectCount: 0,
  econQuizCorrectCount: 0,
  discoveredRegions: [],
  streakDays: 1,
  unlockedBadgeCodes: [],
};

const STATS_KEY = "kpss-cografya-session-stats-v1";
const THEME_KEY = "kpss-theme";
const STATS_EVENT = "kpss-stats-change";
const THEME_EVENT = "kpss-theme-change";

let cachedStatsRaw: string | null = null;
let cachedStatsObj: SessionStatsState = INITIAL_SESSION_STATS;

function subscribeTheme(callback: () => void) {
  window.addEventListener(THEME_EVENT, callback);
  window.addEventListener("storage", callback);
  return () => {
    window.removeEventListener(THEME_EVENT, callback);
    window.removeEventListener("storage", callback);
  };
}

function getThemeSnapshot(): boolean {
  const saved = window.localStorage.getItem(THEME_KEY);
  const dark = saved ? saved === "dark" : true;
  document.documentElement.classList.toggle("dark", dark);
  return dark;
}

export function useIsDarkTheme(): boolean {
  return useSyncExternalStore(subscribeTheme, getThemeSnapshot, () => true);
}

export function setDarkTheme(dark: boolean) {
  window.localStorage.setItem(THEME_KEY, dark ? "dark" : "light");
  document.documentElement.classList.toggle("dark", dark);
  window.dispatchEvent(new CustomEvent(THEME_EVENT, { detail: dark }));
}

function subscribeStats(callback: () => void) {
  window.addEventListener(STATS_EVENT, callback);
  window.addEventListener("storage", callback);
  return () => {
    window.removeEventListener(STATS_EVENT, callback);
    window.removeEventListener("storage", callback);
  };
}

function getStatsSnapshot(): SessionStatsState {
  const raw = window.localStorage.getItem(STATS_KEY);
  if (raw === cachedStatsRaw) return cachedStatsObj;
  cachedStatsRaw = raw;
  if (!raw) {
    cachedStatsObj = INITIAL_SESSION_STATS;
    return cachedStatsObj;
  }
  try {
    const parsed = JSON.parse(raw) as SessionStatsState;
    if (typeof parsed.totalXp === "number") {
      cachedStatsObj = parsed;
      return cachedStatsObj;
    }
  } catch {
    // fallback to initial
  }
  cachedStatsObj = INITIAL_SESSION_STATS;
  return cachedStatsObj;
}

export function useSessionStats(): SessionStatsState {
  return useSyncExternalStore(
    subscribeStats,
    getStatsSnapshot,
    () => INITIAL_SESSION_STATS
  );
}

export function saveSessionStats(next: SessionStatsState) {
  const serialized = JSON.stringify(next);
  cachedStatsRaw = serialized;
  cachedStatsObj = next;
  window.localStorage.setItem(STATS_KEY, serialized);
  window.dispatchEvent(new Event(STATS_EVENT));
}
