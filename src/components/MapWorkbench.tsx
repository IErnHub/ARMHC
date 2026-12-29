"use client";

import { terrainReady } from "@/lib/geo/terrain";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { recordStudyAction, startBlindRound, type StudyActionInput } from "@/app/actions/study";
import {
  saveSessionStats,
  useIsDarkTheme,
  useSessionStats,
} from "@/lib/client-storage";
import {

  computeLevelProgress,
} from "@/lib/gamification";
import {
  DEFAULT_CAMERA,
  renderTurkeyTopicMap,
  type CameraState,
  type HitNode,
} from "@/lib/geo/map-engine";
import type { GeoItem, GeoTopicData, TurkeyGeoData } from "@/lib/geo/types";

import { ModelPreview } from "./ModelPreview";
import { TopicSwitcher } from "./TopicSwitcher";

interface MapWorkbenchProps {
  topics: React.ComponentProps<typeof TopicSwitcher>["topics"];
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

export function MapWorkbench({ topics, topic, turkeyGeo }: MapWorkbenchProps) {
  const nearby = useRef<HTMLDialogElement>(null);
  const [nearbyItems,setNearbyItems]=useState<GeoItem[]>([]);
  const filters = useRef<HTMLDialogElement>(null);
  const [viewMode, setViewMode] = useState<ViewMode>("map3d");
  const [searchQuery, setSearchQuery] = useState("");
  const [activeCategory, setActiveCategory] = useState("ALL");
  const [activeRegionFilter, setActiveRegionFilter] = useState("ALL");
  const [selectedItem, setSelectedItem] = useState<GeoItem>(topic.items[0]);

  // Map Layer Toggles
  const [showRegions, setShowRegions] = useState(false);
  const [usePhysColor, setUsePhysColor] = useState(true);
  const [showHydroContext, setShowHydroContext] = useState(true);
  const [showHatching, setShowHatching] = useState(false);
  const [showArcs, setShowArcs] = useState(false);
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
    id: number;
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
      const message = { title, subtitle, tone, id: performance.now() };
      setToast(message);
      window.setTimeout(() => {
        setToast((cur) => (cur === message ? null : cur));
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

        const level = computeLevelProgress(res.totalXp);
        const advanced = level.level > computeLevelProgress(res.totalXp - res.earnedXp).level;
        if (advanced || res.newlyUnlockedBadges.length) {
          const awards = res.newlyUnlockedBadges.map(b => `${b.icon} Yeni rozet · ${b.name}`);
          if (advanced) awards.unshift(`Seviye ${level.level} · ${level.title}`);
          showToast(
            awards.join(" • "),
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
    const fit = Math.min((canvasRef.current?.width ?? 1220)/1220,(canvasRef.current?.height ?? 510)/510);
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
    cam.panX *= fit;
    cam.panY *= fit;
  };

  // Animation loop for 3D Turkey Map Canvas
  useEffect(() => {
    if (viewMode !== "map3d") return;
    let rafId = 0;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");
    let previous = "";
    let lastFrame = 0;

    const loop = (time: number) => {
      rafId = window.requestAnimationFrame(loop);
      const canvas = canvasRef.current;
      if (canvas && canvas.parentElement) {
        const rect = canvas.parentElement.getBoundingClientRect();
        const w = Math.max(1, Math.floor(rect.width));
        const h = Math.max(1, Math.floor(rect.height));
        const cam = cameraRef.current;
        const moving = topic.slug === "akarsular" && !reduced.matches;
        const state = [w, h, cam.panX, cam.panY, cam.zoom, cam.yaw, cam.pitch, cam.elevExaggeration, terrainReady(), moving].join("/");
        if (state === previous && (!moving || time - lastFrame < 32)) return;
        previous = state;
        lastFrame = time;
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
            animTick: moving ? time * 0.06 : 0,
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

  const touches = useRef(new Map<number, {x:number;y:number}>());
  const pinchDistance = () => {
    const [a,b] = touches.current.values();
    return a && b ? Math.hypot(a.x-b.x,a.y-b.y) : 0;
  };

  const handleCanvasPointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    touches.current.set(e.pointerId,{x:e.clientX,y:e.clientY});
    if (touches.current.size > 1) {
      dragStateRef.current.dragging = false;
      return;
    }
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
    if (!touches.current.has(e.pointerId)) return;
    const before = pinchDistance();
    touches.current.set(e.pointerId,{x:e.clientX,y:e.clientY});
    if (before > 0) {
      const cam = cameraRef.current;
      cam.zoom = Math.max(0.55, Math.min(3.2, cam.zoom * pinchDistance()/before));
      return;
    }
    if (!st.dragging) return;
    const dx = e.clientX - st.lastX;
    const dy = e.clientY - st.lastY;
    if (!st.moved) {
      if (Math.hypot(dx, dy) <= (e.pointerType === "touch" ? 7 : 3)) return;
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
    if (!touches.current.delete(e.pointerId)) return;
    if (touches.current.size === 1) {
      // Continue a pinch with one finger without selecting a point on release.
      const [remaining] = touches.current.values();
      Object.assign(st, { dragging: true, moved: true, lastX: remaining.x, lastY: remaining.y });
      return;
    }
    const wasClick = e.type === "pointerup" && st.dragging && !st.moved &&
      Math.hypot(e.clientX - st.lastX, e.clientY - st.lastY) <= (e.pointerType === "touch" ? 7 : 3);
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
    if(closest.members && !blindQuizActive){
      setNearbyItems(closest.members);
      nearby.current?.showModal();
      return;
    }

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
    <div className="atlas-shell">
      <section className="atlas-tools" aria-label="Çalışma seçenekleri">
        <TopicSwitcher topics={topics} activeSlug={topic.slug} />
        <a className="atlas-score" href="/profil" title={levelInfo.title}>
          <span>Seviye {levelInfo.level}</span> {stats.totalXp} XP
        </a>
        <div className="atlas-tabs">
          {(["Harita","Dilsiz","Test","Tablo"] as const).map(label => {
            const mode = label === "Test" ? "quiz" : label === "Tablo" ? "table" : "map3d";
            const blind = label === "Dilsiz";
            return <button key={label} aria-pressed={mode === viewMode && blind === blindQuizActive}
              onClick={() => {
                setViewMode(mode);
                if (blind !== blindQuizActive) toggleBlindQuiz();
              }}>{label}</button>
          })}
        </div>
      </section>

      {/* Instant Gamification Toast */}
      {toast && (
        <div
          key={toast.id} role="status"
          className={`${toast.tone === "badge" ? "award-toast" : ""} max-w-[calc(100vw-2rem)] wrap-anywhere fixed bottom-4 right-4 z-50 rounded-xl border px-4 py-3 shadow-xl backdrop-blur ${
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
        <div className="atlas-work">
          <dialog ref={nearby} aria-label="Yakın noktalar" className="atlas-dialog">
            <div className="flex items-center justify-between">
              <strong>Yakın noktalar</strong>
              <button onClick={()=>nearby.current?.close()}>Kapat</button>
            </div>
            {nearbyItems.map(item=><button key={item.id} className="rounded-lg border border-slate-400/40 p-3 text-left" onClick={()=>{
              nearby.current?.close();
              selectItem(item);
            }}>
              <strong>{item.name}</strong>
              <span className="block text-sm opacity-80">{item.locationText}</span>
            </button>)}
          </dialog>
          <dialog ref={filters} aria-label="Harita filtreleri" className="atlas-dialog">
            <div className="flex justify-between items-center"><strong>Harita filtreleri</strong>
              <button onClick={() => filters.current?.close()}>Kapat</button>
            </div>
            <div>
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                aria-label="Haritada ara"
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
              <div className="pt-1">
                <div className="flex justify-between text-[11px] text-slate-500 dark:text-slate-400">
                  <span>3D Yükselti Abartısı</span>
                  <span>{elevSlider.toFixed(1)}x</span>
                </div>
                <input
                  aria-label="Yükselti abartısı"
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
                    onClick={() => { selectItem(it, true); filters.current?.close(); }}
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
          </dialog>
          <section className="atlas-stage">
            <div className="atlas-hud">
              <button onClick={() => filters.current?.showModal()} aria-haspopup="dialog">
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true"><path d="m2 7 10-5 10 5-10 5zM2 12l10 5 10-5M2 17l10 5 10-5"/></svg>
                Filtreler
              </button>
              <button aria-pressed={dragMode === "rotate"} onClick={() => setDragMode(dragMode === "pan" ? "rotate" : "pan")}>
                3B döndür
              </button>
              <select aria-label="Kamera açısı" value="" onChange={e => setCameraPreset(e.target.value)}>
                <option disabled value="">Kamera</option>
                <option value="default">Türkiye</option><option value="top">Kuşbakışı</option>
                <option value="marmaraEge">Marmara ve Ege</option><option value="akdenizIc">Akdeniz</option>
                <option value="karadeniz">Karadeniz</option><option value="gapDogu">Doğu</option>
              </select>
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

            <div className="atlas-viewport">
              <canvas
                ref={canvasRef}
                onPointerDown={handleCanvasPointerDown}
                onPointerMove={handleCanvasPointerMove}
                onPointerUp={handleCanvasPointerUp}
                onPointerCancel={handleCanvasPointerUp}
                onLostPointerCapture={handleCanvasPointerUp}
                aria-label="Türkiye haritası"
                onWheel={handleCanvasWheel}
                onContextMenu={(e) => e.preventDefault()}
                className="h-full w-full cursor-grab active:cursor-grabbing"
              />

            </div>
              <p className="atlas-hint">Tek parmakla {dragMode === "pan" ? "kaydır" : "döndür"} · İki parmakla yakınlaştır</p>
              <div className="atlas-zoom">
                <button aria-label="Yakınlaştır" onClick={() => cameraRef.current.zoom = Math.min(3.2,cameraRef.current.zoom * 1.3)}>+</button>
                <button aria-label="Haritayı sıfırla" onClick={() => setCameraPreset("default")}>⌖</button>
                <button aria-label="Uzaklaştır" onClick={() => cameraRef.current.zoom = Math.max(0.55,cameraRef.current.zoom / 1.3)}>−</button>
              </div>
            <a href="/arazi-kaynaklari.txt" target="_blank" rel="noreferrer" className="block w-fit px-3 pb-2 text-xs underline sm:absolute sm:bottom-2 sm:left-3 sm:rounded sm:bg-white/90 sm:py-1 sm:text-slate-800">Yükselti · Mapzen</a>
          </section>
          {!blindQuizActive && <details key={selectedItem.id} className="atlas-card">
            <summary>
              <ModelPreview topic={topic.slug} item={selectedItem} compact />
              <span className="min-w-0 flex-1"><strong>{selectedItem.name}</strong>
                <span className="block text-sm opacity-80">{selectedItem.locationText} · {selectedItem.region}</span>
              </span>
              <span className="atlas-open">İncele</span><span className="atlas-close">Kapat</span>
            </summary>
            <div className="grid gap-3 p-4">
                <ModelPreview topic={topic.slug} item={selectedItem} />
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
            </div>
          </details>}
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
