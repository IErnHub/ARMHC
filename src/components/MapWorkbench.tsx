"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { recordStudyAction, startBlindRound, type StudyActionInput } from "@/app/actions/study";
import {
  saveSessionStats,
  useIsDarkTheme,
  useSessionStats,
} from "@/lib/client-storage";
import {
  BADGE_RULES,
  computeLevelProgress,
} from "@/lib/gamification";
import {
  DEFAULT_CAMERA,
  renderTurkeyTopicMap,
  type CameraState,
  type HitNode,
} from "@/lib/geo/map-engine";
import type { GeoItem, GeoTopicData, TurkeyGeoData } from "@/lib/geo/types";

interface MapWorkbenchProps {
  topic: GeoTopicData;
  turkeyGeo: TurkeyGeoData;
}

type ViewMode = "map3d" | "quiz" | "table";
type DragMode = "pan" | "rotate";

const TURKEY_REGIONS = [
  "Marmara",
  "Ege",
  "Akdeniz",
  "İç Anadolu",
  "Karadeniz",
  "Doğu Anadolu",
  "Güneydoğu Anadolu",
];

export function MapWorkbench({ topic, turkeyGeo }: MapWorkbenchProps) {
  const [viewMode, setViewMode] = useState<ViewMode>("map3d");
  const [searchQuery, setSearchQuery] = useState("");
  const [activeCategory, setActiveCategory] = useState("ALL");
  const [activeRegionFilter, setActiveRegionFilter] = useState("ALL");
  const [selectedItem, setSelectedItem] = useState<GeoItem>(topic.items[0]);

  // Map Layer Toggles
  const [showRegions, setShowRegions] = useState(true);
  const [usePhysColor, setUsePhysColor] = useState(false);
  const [showHydroContext, setShowHydroContext] = useState(true);
  const [showHatching, setShowHatching] = useState(topic.slug === "ekonomi");
  const [showArcs, setShowArcs] = useState(true);
  const [showLabels, setShowLabels] = useState(true);

  // Blind Map Quiz
  const [blindQuizActive, setBlindQuizActive] = useState(false);
  const [blindTarget, setBlindTarget] = useState<GeoItem | null>(null);

  // 3D Camera & Canvas Refs
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const hitNodesRef = useRef<HitNode[]>([]);
  const cameraRef = useRef<CameraState>({ ...DEFAULT_CAMERA });
  const [elevSlider, setElevSlider] = useState(DEFAULT_CAMERA.elevExaggeration);
  const [dragMode, setDragMode] = useState<DragMode>("pan");
  const dragStateRef = useRef({
    dragging: false,
    button: 0,
    lastX: 0,
    lastY: 0,
    moved: false,
  });

  // Theme & Gamification Sync
  const isDark = useIsDarkTheme();
  const stats = useSessionStats();
  const exploredIdsRef = useRef<Set<string>>(new Set());

  useEffect(() => {
    let active = true;
    fetch("/api/profile")
      .then((r) => r.json())
      .then((data) => {
        if (!active || !data?.authenticated || !data?.user) return;
        saveSessionStats({
          totalXp: data.user.totalXp,
          totalActions: data.activities?.length ?? 0,
          blindCorrectCount: 0,
          econQuizCorrectCount: 0,
          discoveredRegions: [],
          streakDays: data.user.streakDays,
          unlockedBadgeCodes: data.unlockedBadgeCodes ?? [],
        });
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);
  const [toast, setToast] = useState<{
    title: string;
    subtitle: string;
    tone: "xp" | "badge" | "error";
  } | null>(null);

  // Quiz Mode State
  const [quizIdx, setQuizIdx] = useState(0);
  const [quizSelectedOpt, setQuizSelectedOpt] = useState<number | null>(null);
  const [quizFeedback, setQuizFeedback] = useState<{
    correct: boolean;
    explanation: string;
  } | null>(null);
  const [quizCorrectTotal, setQuizCorrectTotal] = useState(0);

  const showToast = useCallback(
    (title: string, subtitle: string, tone: "xp" | "badge" | "error" = "xp") => {
      setToast({ title, subtitle, tone });
      window.setTimeout(() => {
        setToast((cur) => (cur?.title === title ? null : cur));
      }, 3600);
    },
    []
  );

  const triggerServerAction = useCallback(
    async (
      actionType: StudyActionInput["actionType"],
      opts?: { round?: string; itemId?: string; quizId?: string; chosenOptionIndex?: number }
    ) => {
      try {
        const res = await recordStudyAction({
          actionType,
          topicSlug: topic.slug,
          round: opts?.round,
          itemId: opts?.itemId,
          quizId: opts?.quizId,
          chosenOptionIndex: opts?.chosenOptionIndex,
          currentStats: stats,
        });

        if (res.accepted) saveSessionStats(res.updatedStats);
        if (!res.accepted && res.isCorrect && actionType === "QUIZ_CORRECT") {
          showToast("Doğru cevap", res.reason);
        }

        if (res.newlyUnlockedBadges.length > 0) {
          const b = res.newlyUnlockedBadges[0];
          showToast(
            `${b.icon} Yeni Rozet Açıldı: ${b.name}!`,
            `+${res.earnedXp} XP • Toplam ${res.totalXp} XP`,
            "badge"
          );
        } else if (res.earnedXp > 0) {
          showToast(
            `+${res.earnedXp} XP Kazanıldı`,
            `${res.reason} • Toplam ${res.totalXp} XP`,
            "xp"
          );
        }

        return res;
      } catch {
        showToast("Puan kaydı doğrulanamadı", "Bağlantını kontrol edip tekrar dene.", "error");
        return null;
      }
    },
    [stats, topic.slug, showToast]
  );

  const categories = useMemo(() => {
    const set = new Set<string>();
    topic.items.forEach((it) => set.add(it.category));
    return ["ALL", ...Array.from(set)];
  }, [topic.items]);

  const filteredItems = useMemo(() => {
    const q = searchQuery.toLocaleLowerCase("tr-TR").trim();
    return topic.items.filter((it) => {
      if (activeCategory !== "ALL" && it.category !== activeCategory)
        return false;
      if (
        activeRegionFilter !== "ALL" &&
        !it.region.includes(activeRegionFilter)
      )
        return false;
      if (q) {
        const hay = `${it.name} ${it.locationText} ${it.region} ${it.badge} ${it.kpssNote}`.toLocaleLowerCase(
          "tr-TR"
        );
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [topic.items, activeCategory, activeRegionFilter, searchQuery]);

  const levelInfo = useMemo(
    () => computeLevelProgress(stats.totalXp),
    [stats.totalXp]
  );

  const selectItem = useCallback(
    (item: GeoItem, centerCamera = false) => {
      setSelectedItem(item);
      if (centerCamera) {
        cameraRef.current.panX = -(item.lon - 35.3) * 16;
        cameraRef.current.panY = (item.lat - 39.0) * 16;
      }

      const exploreKey = `${new Date().toISOString().slice(0, 10)}:${topic.slug}:${item.id}`;
      if (!exploredIdsRef.current.has(exploreKey)) {
        exploredIdsRef.current.add(exploreKey);
        void triggerServerAction("EXPLORE_ITEM", { itemId: item.id }).then(result => {
          if (!result) exploredIdsRef.current.delete(exploreKey);
        });
      }
    },
    [topic.slug, triggerServerAction]
  );

  const round = useRef("");
  const requestNumber = useRef(0);
  const pickNextBlindTarget = useCallback(async () => {
    const request = ++requestNumber.current;
    setBlindTarget(null);
    const pool = filteredItems.length > 0 ? filteredItems : topic.items;
    try {
      const result = await startBlindRound(topic.slug, pool.map(item => item.id));
      if (request !== requestNumber.current) return;
      round.current = result.round;
      setBlindTarget(pool.find(item => item.id === result.itemId) ?? null);
    } catch {
      if (request !== requestNumber.current) return;
      setBlindQuizActive(false);
      showToast("Hedef yüklenemedi", "Dilsiz haritayı tekrar aç.", "error");
    }
  }, [filteredItems, topic, showToast]);

  const toggleBlindQuiz = () => {
    const next = !blindQuizActive;
    setBlindQuizActive(next);
    if (next) {
      pickNextBlindTarget();
    } else {
      requestNumber.current++;
      setBlindTarget(null);
    }
  };

  const setCameraPreset = (preset: string) => {
    const cam = cameraRef.current;
    if (preset === "default") {
      cam.yaw = 0.0;
      cam.pitch = 0.82;
      cam.zoom = 1.08;
      cam.panX = 0;
      cam.panY = 0;
    } else if (preset === "top") {
      cam.yaw = 0.0;
      cam.pitch = 1.5;
      cam.zoom = 1.08;
      cam.panX = 0;
      cam.panY = 0;
    } else if (preset === "marmaraEge") {
      cam.yaw = 0.0;
      cam.pitch = 1.08;
      cam.zoom = 1.65;
      cam.panX = 360;
      cam.panY = -10;
    } else if (preset === "akdenizIc") {
      cam.yaw = 0.0;
      cam.pitch = 1.05;
      cam.zoom = 1.55;
      cam.panX = 65;
      cam.panY = 85;
    } else if (preset === "karadeniz") {
      cam.yaw = 0.0;
      cam.pitch = 1.02;
      cam.zoom = 1.6;
      cam.panX = -45;
      cam.panY = -170;
    } else if (preset === "gapDogu") {
      cam.yaw = 0.0;
      cam.pitch = 0.98;
      cam.zoom = 1.55;
      cam.panX = -380;
      cam.panY = 20;
    }
  };

  // Animation loop for 3D Turkey Map Canvas
  useEffect(() => {
    if (viewMode !== "map3d") return;
    let rafId = 0;
    let tick = 0;

    const loop = () => {
      tick += 1;
      const canvas = canvasRef.current;
      if (canvas && canvas.parentElement) {
        const rect = canvas.parentElement.getBoundingClientRect();
        const w = Math.max(300, Math.floor(rect.width));
        const h = Math.max(320, Math.floor(rect.height));
        if (canvas.width !== w || canvas.height !== h) {
          canvas.width = w;
          canvas.height = h;
        }
        const ctx = canvas.getContext("2d");
        if (ctx) {
          hitNodesRef.current = renderTurkeyTopicMap(ctx, w, h, turkeyGeo, {
            topicSlug: topic.slug,
            items: filteredItems,
            selectedItem,
            camera: cameraRef.current,
            animTick: tick,
            showRegions,
            usePhysColor,
            showHydroContext,
            showHatching,
            showArcs,
            showLabels,
            blindQuizActive,
            activeRegionFilter,
            isDark,
          });
        }
      }
      rafId = window.requestAnimationFrame(loop);
    };

    rafId = window.requestAnimationFrame(loop);
    return () => window.cancelAnimationFrame(rafId);
  }, [
    viewMode,
    turkeyGeo,
    topic.slug,
    filteredItems,
    selectedItem,
    showRegions,
    usePhysColor,
    showHydroContext,
    showHatching,
    showArcs,
    showLabels,
    blindQuizActive,
    activeRegionFilter,
    isDark,
  ]);

  const handleCanvasPointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    dragStateRef.current = {
      dragging: true,
      button: e.button,
      lastX: e.clientX,
      lastY: e.clientY,
      moved: false,
    };
  };

  const handleCanvasPointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const st = dragStateRef.current;
    if (!st.dragging) return;
    const dx = e.clientX - st.lastX;
    const dy = e.clientY - st.lastY;
    if (Math.abs(dx) > 3 || Math.abs(dy) > 3) {
      st.moved = true;
    }
    st.lastX = e.clientX;
    st.lastY = e.clientY;

    const shouldPan =
      st.button === 0 && !e.shiftKey ? dragMode === "pan" : dragMode !== "pan";

    if (shouldPan) {
      cameraRef.current.panX += dx;
      cameraRef.current.panY += dy;
    } else {
      cameraRef.current.yaw += dx * 0.008;
      cameraRef.current.pitch = Math.max(
        0.25,
        Math.min(1.52, cameraRef.current.pitch + dy * 0.008)
      );
    }
  };

  const handleCanvasPointerUp = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const st = dragStateRef.current;
    const wasClick = st.dragging && !st.moved;
    st.dragging = false;

    if (!wasClick || !canvasRef.current) return;
    const rect = canvasRef.current.getBoundingClientRect();
    const cx = e.clientX - rect.left;
    const cy = e.clientY - rect.top;

    let closest: HitNode | null = null;
    let bestDist = Infinity;
    for (const node of hitNodesRef.current) {
      const dist = Math.hypot(node.sx - cx, node.sy - cy);
      if (dist <= node.hitR && dist < bestDist) {
        bestDist = dist;
        closest = node;
      }
    }

    if (!closest) return;

    if (blindQuizActive && !blindTarget) return;
    if (blindQuizActive && blindTarget) {
      if (closest.item.id === blindTarget.id) {
        setSelectedItem(closest.item);
        void triggerServerAction("BLIND_MAP_CORRECT", {
          itemId: closest.item.id,
          round: round.current,
        });
        pickNextBlindTarget();
      } else {
        showToast(
          "Yanlış Konum",
          `Seçtiğin yer: ${closest.item.name}. Hedef: ${blindTarget.name}`,
          "error"
        );
      }
    } else {
      selectItem(closest.item, false);
    }
  };

  const handleCanvasWheel = (e: React.WheelEvent<HTMLCanvasElement>) => {
    e.preventDefault();
    const factor = e.deltaY < 0 ? 1.1 : 0.9;
    cameraRef.current.zoom = Math.max(
      0.55,
      Math.min(3.2, cameraRef.current.zoom * factor)
    );
  };

  const currentQuestion = topic.quizzes[quizIdx];

  const handleAnswerQuiz = async (optIdx: number) => {
    if (quizSelectedOpt !== null || !currentQuestion) return;
    setQuizSelectedOpt(optIdx);
    const res = await triggerServerAction("QUIZ_CORRECT", {
      quizId: currentQuestion.id,
      chosenOptionIndex: optIdx,
    });
    if (!res) {
      setQuizSelectedOpt(null);
      return;
    }
    const correct = res.isCorrect === true;
    if (correct) {
      setQuizCorrectTotal((c) => c + 1);
    }
    setQuizFeedback({
      correct,
      explanation: currentQuestion.explanation,
    });
  };

  const nextQuizQuestion = () => {
    setQuizSelectedOpt(null);
    setQuizFeedback(null);
    setQuizIdx((i) => (i + 1) % topic.quizzes.length);
  };

  return (
    <div className="mx-auto flex max-w-[1600px] flex-col gap-3 px-3 py-3 sm:px-4">
      {/* Gamification Status Bar */}
      <section className="grid grid-cols-1 gap-2 rounded-xl border border-slate-200 bg-white p-3 shadow-sm sm:grid-cols-2 lg:grid-cols-[1.5fr_1fr_auto] dark:border-slate-800 dark:bg-slate-900">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-emerald-600 text-sm font-black text-white shadow">
            S{levelInfo.level}
          </div>
          <div className="min-w-0 flex-1">
            <div className="flex items-center justify-between text-xs font-bold">
              <span className="truncate text-slate-900 dark:text-white">
                {topic.title} • {levelInfo.title}
              </span>
              <span className="text-emerald-600 dark:text-emerald-400">
                {stats.totalXp} XP
              </span>
            </div>
            <div className="mt-1.5 h-2 w-full overflow-hidden rounded-full bg-slate-200 dark:bg-slate-800">
              <div
                className="h-full rounded-full bg-gradient-to-r from-emerald-500 to-teal-400 transition-all duration-300"
                style={{ width: `${levelInfo.progressPercent}%` }}
              />
            </div>
            <div className="mt-1 flex justify-between text-[11px] text-slate-500 dark:text-slate-400">
              <span>
                {levelInfo.nextLevelXp
                  ? `Sonraki seviyeye ${levelInfo.remainingToNext} XP`
                  : "Maksimum Seviye!"}
              </span>
              <span>🔥 {stats.streakDays} Gün Seri</span>
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {BADGE_RULES.map((b) => {
            const unlocked = stats.unlockedBadgeCodes.includes(b.code);
            return (
              <span
                key={b.code}
                title={`${b.name}: ${b.description}`}
                className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[11px] font-semibold ${
                  unlocked
                    ? "border-amber-400/70 bg-amber-500/15 text-amber-700 dark:text-amber-300"
                    : "border-slate-200 bg-slate-100 text-slate-400 opacity-60 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-500"
                }`}
              >
                <span>{b.icon}</span>
                <span className="hidden xl:inline">{b.name}</span>
              </span>
            );
          })}
        </div>

        <div className="flex items-center gap-1 rounded-lg bg-slate-100 p-1 dark:bg-slate-800">
          <button
            type="button"
            onClick={() => setViewMode("map3d")}
            className={`rounded-md px-3 py-1.5 text-xs font-semibold transition ${
              viewMode === "map3d"
                ? "bg-emerald-600 text-white shadow"
                : "text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white"
            }`}
          >
            🗺️ 3D Harita
          </button>
          <button
            type="button"
            onClick={() => setViewMode("quiz")}
            className={`rounded-md px-3 py-1.5 text-xs font-semibold transition ${
              viewMode === "quiz"
                ? "bg-emerald-600 text-white shadow"
                : "text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white"
            }`}
          >
            📝 Test ({topic.quizzes.length})
          </button>
          <button
            type="button"
            onClick={() => setViewMode("table")}
            className={`rounded-md px-3 py-1.5 text-xs font-semibold transition ${
              viewMode === "table"
                ? "bg-emerald-600 text-white shadow"
                : "text-slate-600 hover:text-slate-900 dark:text-slate-300 dark:hover:text-white"
            }`}
          >
            📋 Tablo
          </button>
        </div>
      </section>

      {/* Instant Gamification Toast */}
      {toast && (
        <div
          className={`fixed bottom-4 right-4 z-50 rounded-xl border px-4 py-3 shadow-xl backdrop-blur ${
            toast.tone === "badge"
              ? "border-amber-400 bg-amber-950/95 text-amber-100"
              : toast.tone === "error"
              ? "border-rose-500 bg-rose-950/95 text-rose-100"
              : "border-emerald-500 bg-emerald-950/95 text-emerald-100"
          }`}
        >
          <div className="text-xs font-extrabold">{toast.title}</div>
          <div className="text-[11px] opacity-90">{toast.subtitle}</div>
        </div>
      )}

      {/* VIEW 1: 3D MAP WORKSPACE */}
      {viewMode === "map3d" && (
        <div className="grid grid-cols-1 gap-3 lg:grid-cols-[300px_1fr_340px]">
          {/* Left Controls */}
          <aside className="flex max-h-[680px] flex-col gap-3 overflow-y-auto rounded-xl border border-slate-200 bg-white p-3 shadow-sm dark:border-slate-800 dark:bg-slate-900">
            <div>
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="İl, ürün, dağ, akarsu ara..."
                className="w-full rounded-lg border border-slate-300 bg-slate-50 px-3 py-2 text-xs text-slate-900 outline-none focus:border-emerald-500 dark:border-slate-700 dark:bg-slate-950 dark:text-white"
              />
            </div>

            <div>
              <div className="mb-1.5 text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                Kategori ({filteredItems.length})
              </div>
              <div className="flex flex-wrap gap-1">
                {categories.map((cat) => (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setActiveCategory(cat)}
                    className={`rounded-md border px-2 py-1 text-[11px] font-medium transition ${
                      activeCategory === cat
                        ? "border-emerald-500 bg-emerald-600 text-white"
                        : "border-slate-200 bg-slate-100 text-slate-700 hover:bg-slate-200 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300"
                    }`}
                  >
                    {cat === "ALL" ? "Tümü" : cat}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <div className="mb-1.5 text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                7 Coğrafi Bölge Filtresi
              </div>
              <div className="flex flex-wrap gap-1">
                <button
                  type="button"
                  onClick={() => setActiveRegionFilter("ALL")}
                  className={`rounded-md border px-2 py-1 text-[11px] font-medium ${
                    activeRegionFilter === "ALL"
                      ? "border-emerald-500 bg-emerald-600 text-white"
                      : "border-slate-200 bg-slate-100 text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300"
                  }`}
                >
                  Tümü
                </button>
                {TURKEY_REGIONS.map((reg) => (
                  <button
                    key={reg}
                    type="button"
                    onClick={() => setActiveRegionFilter(reg)}
                    className={`rounded-md border px-2 py-1 text-[11px] font-medium ${
                      activeRegionFilter === reg
                        ? "border-emerald-500 bg-emerald-600 text-white"
                        : "border-slate-200 bg-slate-100 text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300"
                    }`}
                  >
                    {reg}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-1.5 rounded-lg border border-slate-200 bg-slate-50 p-2.5 text-xs dark:border-slate-800 dark:bg-slate-950/60">
              <div className="text-[11px] font-bold uppercase text-slate-500 dark:text-slate-400">
                Harita Katmanları
              </div>
              <label className="flex cursor-pointer items-center justify-between gap-2">
                <span>🗺️ 7 Coğrafi Bölge</span>
                <input
                  type="checkbox"
                  checked={showRegions}
                  onChange={(e) => setShowRegions(e.target.checked)}
                />
              </label>
              <label className="flex cursor-pointer items-center justify-between gap-2">
                <span>🎨 Fiziki Yükselti Renkleri</span>
                <input
                  type="checkbox"
                  checked={usePhysColor}
                  onChange={(e) => setUsePhysColor(e.target.checked)}
                />
              </label>
              <label className="flex cursor-pointer items-center justify-between gap-2">
                <span>🌊 Referans Göller & Akarsular</span>
                <input
                  type="checkbox"
                  checked={showHydroContext}
                  onChange={(e) => setShowHydroContext(e.target.checked)}
                />
              </label>
              {topic.slug === "ekonomi" && (
                <label className="flex cursor-pointer items-center justify-between gap-2 font-semibold text-emerald-700 dark:text-emerald-400">
                  <span>🖍️ Tarama Yöntemi</span>
                  <input
                    type="checkbox"
                    checked={showHatching}
                    onChange={(e) => setShowHatching(e.target.checked)}
                  />
                </label>
              )}
              <label className="flex cursor-pointer items-center justify-between gap-2">
                <span>🔗 İkincil Merkez Yayları</span>
                <input
                  type="checkbox"
                  checked={showArcs}
                  onChange={(e) => setShowArcs(e.target.checked)}
                />
              </label>
              <label className="flex cursor-pointer items-center justify-between gap-2">
                <span>🏷️ İsim Etiketleri</span>
                <input
                  type="checkbox"
                  checked={showLabels}
                  onChange={(e) => setShowLabels(e.target.checked)}
                />
              </label>
              <label className="flex cursor-pointer items-center justify-between gap-2 font-semibold text-amber-600 dark:text-amber-400">
                <span>🎯 Dilsiz Harita Testi (+20 XP)</span>
                <input
                  type="checkbox"
                  checked={blindQuizActive}
                  onChange={toggleBlindQuiz}
                />
              </label>
              <div className="pt-1">
                <div className="flex justify-between text-[11px] text-slate-500 dark:text-slate-400">
                  <span>3D Yükselti Abartısı</span>
                  <span>{elevSlider.toFixed(1)}x</span>
                </div>
                <input
                  type="range"
                  min={0.3}
                  max={3.0}
                  step={0.1}
                  value={elevSlider}
                  onChange={(e) => {
                    const val = parseFloat(e.target.value);
                    setElevSlider(val);
                    cameraRef.current.elevExaggeration = val;
                  }}
                  className="w-full"
                />
              </div>
            </div>

            <div className="flex-1 space-y-1 overflow-y-auto pr-1">
              {filteredItems.map((it) => {
                const active = selectedItem?.id === it.id;
                return (
                  <button
                    key={it.id}
                    type="button"
                    onClick={() => selectItem(it, true)}
                    className={`flex w-full items-center justify-between rounded-lg border px-2.5 py-1.5 text-left text-xs transition ${
                      active
                        ? "border-emerald-500 bg-emerald-600/15 font-bold text-emerald-700 dark:text-emerald-300"
                        : "border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100 dark:border-slate-800 dark:bg-slate-950/60 dark:text-slate-200 dark:hover:bg-slate-800"
                    }`}
                  >
                    <span className="flex items-center gap-1.5 truncate">
                      <span
                        className="inline-block h-2.5 w-2.5 shrink-0 rounded-full"
                        style={{ backgroundColor: it.color }}
                      />
                      <span className="truncate">
                        {it.icon ? `${it.icon} ` : ""}
                        {it.name}
                      </span>
                    </span>
                    <span className="ml-2 shrink-0 text-[10px] text-slate-500 dark:text-slate-400">
                      {it.locationText.split(" ")[0]}
                    </span>
                  </button>
                );
              })}
            </div>
          </aside>

          {/* Center 3D Map Canvas */}
          <section className="relative flex min-h-[450px] flex-col overflow-hidden rounded-xl border border-slate-200 bg-slate-900 shadow-sm lg:min-h-[650px] dark:border-slate-800 dark:bg-[#060c14]">
            {/* Top HUD */}
            <div className="flex flex-wrap items-center justify-between gap-1.5 border-b border-slate-800 bg-slate-950/85 px-3 py-2 text-[11px] text-slate-200">
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => setDragMode("pan")}
                  className={`rounded px-2 py-1 font-semibold ${
                    dragMode === "pan"
                      ? "bg-emerald-600 text-white"
                      : "bg-slate-800 text-slate-300"
                  }`}
                >
                  ✋ Kaydır
                </button>
                <button
                  type="button"
                  onClick={() => setDragMode("rotate")}
                  className={`rounded px-2 py-1 font-semibold ${
                    dragMode === "rotate"
                      ? "bg-emerald-600 text-white"
                      : "bg-slate-800 text-slate-300"
                  }`}
                >
                  🔄 3D Döndür
                </button>
              </div>
              <div className="flex flex-wrap items-center gap-1">
                <button
                  type="button"
                  onClick={() => setCameraPreset("default")}
                  className="rounded bg-slate-800 px-2 py-1 hover:bg-slate-700"
                >
                  🎯 Türkiye 3D
                </button>
                <button
                  type="button"
                  onClick={() => setCameraPreset("top")}
                  className="rounded bg-slate-800 px-2 py-1 hover:bg-slate-700"
                >
                  📐 Kuşbakışı
                </button>
                <button
                  type="button"
                  onClick={() => setCameraPreset("marmaraEge")}
                  className="rounded bg-slate-800 px-2 py-1 hover:bg-slate-700"
                >
                  Marmara/Ege
                </button>
                <button
                  type="button"
                  onClick={() => setCameraPreset("akdenizIc")}
                  className="rounded bg-slate-800 px-2 py-1 hover:bg-slate-700"
                >
                  Akdeniz/İç
                </button>
                <button
                  type="button"
                  onClick={() => setCameraPreset("karadeniz")}
                  className="rounded bg-slate-800 px-2 py-1 hover:bg-slate-700"
                >
                  Karadeniz
                </button>
                <button
                  type="button"
                  onClick={() => setCameraPreset("gapDogu")}
                  className="rounded bg-slate-800 px-2 py-1 hover:bg-slate-700"
                >
                  GAP/Doğu
                </button>
              </div>
            </div>

            {/* Blind Quiz Banner */}
            {blindQuizActive && blindTarget && (
              <div className="flex items-center justify-between gap-2 bg-amber-600 px-3 py-2 text-xs font-bold text-white">
                <span>
                  🎯 DİLSİZ HARİTA HEDEFİ: <strong>{blindTarget.name}</strong>{" "}
                  ({blindTarget.locationText}) nerede? Haritada tıkla!
                </span>
                <button
                  type="button"
                  onClick={pickNextBlindTarget}
                  className="shrink-0 rounded bg-slate-900 px-2.5 py-1 text-[11px] hover:bg-slate-800"
                >
                  Pas / Sonraki ➔
                </button>
              </div>
            )}

            <div className="relative flex-1">
              <canvas
                ref={canvasRef}
                onPointerDown={handleCanvasPointerDown}
                onPointerMove={handleCanvasPointerMove}
                onPointerUp={handleCanvasPointerUp}
                onWheel={handleCanvasWheel}
                onContextMenu={(e) => e.preventDefault()}
                className="h-full w-full cursor-grab active:cursor-grabbing"
              />

              {/* Compact On-Screen D-Pad */}
              <div className="absolute bottom-3 left-3 grid grid-cols-3 gap-1 rounded-xl border border-slate-700/80 bg-slate-950/85 p-1.5 text-xs text-white backdrop-blur">
                <button
                  type="button"
                  onClick={() => {
                    cameraRef.current.yaw -= 0.12;
                  }}
                  className="rounded bg-slate-800 px-2 py-1 hover:bg-slate-700"
                  title="Sola Döndür"
                >
                  ↺
                </button>
                <button
                  type="button"
                  onClick={() => {
                    cameraRef.current.panY += 65;
                  }}
                  className="rounded bg-slate-800 px-2 py-1 hover:bg-slate-700"
                  title="Yukarı"
                >
                  ▲
                </button>
                <button
                  type="button"
                  onClick={() => {
                    cameraRef.current.yaw += 0.12;
                  }}
                  className="rounded bg-slate-800 px-2 py-1 hover:bg-slate-700"
                  title="Sağa Döndür"
                >
                  ↻
                </button>
                <button
                  type="button"
                  onClick={() => {
                    cameraRef.current.panX += 75;
                  }}
                  className="rounded bg-slate-800 px-2 py-1 hover:bg-slate-700"
                  title="Sola"
                >
                  ◀
                </button>
                <button
                  type="button"
                  onClick={() => setCameraPreset("default")}
                  className="rounded bg-emerald-700 px-2 py-1 hover:bg-emerald-600"
                  title="Sıfırla"
                >
                  🎯
                </button>
                <button
                  type="button"
                  onClick={() => {
                    cameraRef.current.panX -= 75;
                  }}
                  className="rounded bg-slate-800 px-2 py-1 hover:bg-slate-700"
                  title="Sağa"
                >
                  ▶
                </button>
                <button
                  type="button"
                  onClick={() => {
                    cameraRef.current.zoom = Math.min(
                      3.2,
                      cameraRef.current.zoom * 1.15
                    );
                  }}
                  className="rounded bg-slate-800 px-2 py-1 hover:bg-slate-700"
                  title="Yakınlaştır"
                >
                  +
                </button>
                <button
                  type="button"
                  onClick={() => {
                    cameraRef.current.panY -= 65;
                  }}
                  className="rounded bg-slate-800 px-2 py-1 hover:bg-slate-700"
                  title="Aşağı"
                >
                  ▼
                </button>
                <button
                  type="button"
                  onClick={() => {
                    cameraRef.current.zoom = Math.max(
                      0.55,
                      cameraRef.current.zoom * 0.85
                    );
                  }}
                  className="rounded bg-slate-800 px-2 py-1 hover:bg-slate-700"
                  title="Uzaklaştır"
                >
                  −
                </button>
              </div>
            </div>
          </section>

          {/* Right Detail Panel */}
          <aside className="flex max-h-[680px] flex-col gap-3 overflow-y-auto rounded-xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900">
            {selectedItem && (
              <>
                <div>
                  <span
                    className="inline-block rounded-full px-2.5 py-0.5 text-[11px] font-bold text-white"
                    style={{ backgroundColor: selectedItem.color }}
                  >
                    {selectedItem.badge}
                  </span>
                  <h2 className="mt-2 text-lg font-extrabold text-slate-900 dark:text-white">
                    {selectedItem.icon ? `${selectedItem.icon} ` : ""}
                    {selectedItem.name}
                  </h2>
                  <p className="text-xs text-slate-600 dark:text-slate-400">
                    📍 {selectedItem.locationText}
                    {selectedItem.region ? ` • ${selectedItem.region}` : ""}
                  </p>
                </div>

                {selectedItem.exceptionNote && (
                  <div className="rounded-lg border border-amber-400/50 bg-amber-500/10 p-3 text-xs leading-relaxed text-amber-900 dark:text-amber-200">
                    <div className="mb-1 font-extrabold">
                      🚨 ÖSYM İstisna &amp; Bölge/İl Analizi
                    </div>
                    {selectedItem.exceptionNote}
                  </div>
                )}

                {selectedItem.kpssNote && (
                  <div className="rounded-lg border border-emerald-500/40 bg-emerald-500/10 p-3 text-xs leading-relaxed text-emerald-950 dark:text-emerald-100">
                    <div className="mb-1 font-extrabold text-emerald-700 dark:text-emerald-300">
                      🗺️ KPSS &amp; ÖSYM Kritik Not
                    </div>
                    {selectedItem.kpssNote}
                  </div>
                )}

                <div className="grid grid-cols-1 gap-2">
                  {selectedItem.details.map((d) => (
                    <div
                      key={d.label}
                      className="rounded-lg border border-slate-200 bg-slate-50 p-2.5 dark:border-slate-800 dark:bg-slate-950/70"
                    >
                      <div className="text-[10px] font-bold uppercase tracking-wide text-slate-500 dark:text-slate-400">
                        {d.label}
                      </div>
                      <div className="mt-0.5 text-xs font-medium text-slate-800 dark:text-slate-200">
                        {d.value}
                      </div>
                    </div>
                  ))}
                </div>

                {selectedItem.links.length > 0 && (
                  <div className="pt-1">
                    <div className="mb-1.5 text-[11px] font-bold uppercase text-slate-500 dark:text-slate-400">
                      Kaynaklar
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {selectedItem.links.map((lk) => (
                        <a
                          key={lk.url}
                          href={lk.url}
                          target="_blank"
                          rel="noreferrer"
                          className="rounded-md border border-slate-300 px-2.5 py-1 text-[11px] font-semibold text-sky-700 hover:bg-sky-50 dark:border-slate-700 dark:text-sky-400 dark:hover:bg-slate-800"
                        >
                          {lk.title} ↗
                        </a>
                      ))}
                    </div>
                  </div>
                )}
              </>
            )}
          </aside>
        </div>
      )}

      {/* VIEW 2: KPSS QUIZ MODE */}
      {viewMode === "quiz" && currentQuestion && (
        <section className="mx-auto w-full max-w-3xl rounded-2xl border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900">
          <div className="mb-4 flex items-center justify-between text-xs font-bold text-slate-500 dark:text-slate-400">
            <span>
              Soru {quizIdx + 1} / {topic.quizzes.length}
            </span>
            <span className="text-emerald-600 dark:text-emerald-400">
              Oturum Doğru: {quizCorrectTotal} • (+15 XP / doğru)
            </span>
          </div>

          <h2 className="text-base font-bold leading-relaxed text-slate-900 dark:text-white">
            {currentQuestion.question}
          </h2>

          <div className="mt-4 space-y-2">
            {currentQuestion.options.map((opt, idx) => {
              const isChosen = quizSelectedOpt === idx;
              const isAnswer = idx === currentQuestion.answer;
              let btnClass =
                "border-slate-200 bg-slate-50 text-slate-800 hover:border-emerald-500 dark:border-slate-700 dark:bg-slate-950 dark:text-slate-200";
              if (quizSelectedOpt !== null) {
                if (isAnswer) {
                  btnClass =
                    "border-emerald-500 bg-emerald-600/20 font-bold text-emerald-800 dark:text-emerald-200";
                } else if (isChosen) {
                  btnClass =
                    "border-rose-500 bg-rose-600/20 text-rose-800 dark:text-rose-200";
                }
              }
              return (
                <button
                  key={opt}
                  type="button"
                  disabled={quizSelectedOpt !== null}
                  onClick={() => handleAnswerQuiz(idx)}
                  className={`w-full rounded-xl border px-4 py-3 text-left text-sm transition ${btnClass}`}
                >
                  {opt}
                </button>
              );
            })}
          </div>

          {quizFeedback && (
            <div
              className={`mt-4 rounded-xl border p-4 text-xs leading-relaxed ${
                quizFeedback.correct
                  ? "border-emerald-500/50 bg-emerald-500/10 text-emerald-900 dark:text-emerald-100"
                  : "border-rose-500/50 bg-rose-500/10 text-rose-900 dark:text-rose-100"
              }`}
            >
              <div className="mb-1 font-extrabold">
                {quizFeedback.correct ? "✅ Doğru! +15 XP" : "❌ Yanlış Cevap"}
              </div>
              <p>{quizFeedback.explanation}</p>
              <div className="mt-3 flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={nextQuizQuestion}
                  className="rounded-lg bg-emerald-600 px-3 py-1.5 font-semibold text-white hover:bg-emerald-500"
                >
                  Sonraki Soru ➔
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const found = topic.items.find(
                      (i) => i.id === currentQuestion.itemId
                    );
                    if (found) {
                      selectItem(found, true);
                      setViewMode("map3d");
                    }
                  }}
                  className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 font-semibold text-slate-800 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                >
                  🗺️ Haritada Göster
                </button>
              </div>
            </div>
          )}
        </section>
      )}

      {/* VIEW 3: SUMMARY TABLE */}
      {viewMode === "table" && (
        <section className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm dark:border-slate-800 dark:bg-slate-900">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-slate-200 bg-slate-100 text-slate-700 dark:border-slate-800 dark:bg-slate-950 dark:text-slate-300">
                <tr>
                  <th className="px-4 py-3">Öğe</th>
                  <th className="px-4 py-3">Kategori</th>
                  <th className="px-4 py-3">Konum / Bölge</th>
                  <th className="px-4 py-3">ÖSYM Özeti</th>
                  <th className="px-4 py-3">Harita</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                {filteredItems.map((it) => (
                  <tr
                    key={it.id}
                    className="hover:bg-slate-50 dark:hover:bg-slate-800/50"
                  >
                    <td className="px-4 py-2.5 font-bold text-slate-900 dark:text-white">
                      {it.icon ? `${it.icon} ` : ""}
                      {it.name}
                    </td>
                    <td className="px-4 py-2.5 text-slate-600 dark:text-slate-300">
                      {it.category}
                    </td>
                    <td className="px-4 py-2.5 text-slate-600 dark:text-slate-300">
                      {it.locationText}
                    </td>
                    <td className="max-w-md px-4 py-2.5 text-slate-600 dark:text-slate-400">
                      {it.kpssNote.slice(0, 120)}
                      {it.kpssNote.length > 120 ? "..." : ""}
                    </td>
                    <td className="px-4 py-2.5">
                      <button
                        type="button"
                        onClick={() => {
                          selectItem(it, true);
                          setViewMode("map3d");
                        }}
                        className="rounded bg-emerald-600 px-2.5 py-1 font-semibold text-white hover:bg-emerald-500"
                      >
                        Göster
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}
    </div>
  );
}
