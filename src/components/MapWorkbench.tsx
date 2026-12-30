"use client";

import { StudyNotice, type Feedback } from "./StudyNotice";
import { terrainReady } from "@/lib/geo/terrain";
import { mineralName, province, relatedCenters } from "@/lib/geo/centers";
import { MapCatalog } from "./MapCatalog";
import { cleanSearch, matchesItem } from "@/lib/geo/catalog";
import { useSyncExternalStore, useCallback, useEffect, useMemo, useRef, useState } from "react";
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
  regionCamera, zoomAt, resolveTarget,
  type CameraState,
  type HitNode,
  type BaseLayer,
} from "@/lib/geo/map-engine";
import type { GeoItem, GeoTopicData, TurkeyGeoData } from "@/lib/geo/types";

import { ModelPreview } from "./ModelPreview";
import { TopicSwitcher } from "./TopicSwitcher";

interface MapWorkbenchProps {
  topics: React.ComponentProps<typeof TopicSwitcher>["topics"];
  topic: GeoTopicData;
  turkeyGeo: TurkeyGeoData;
}

type ViewMode = "map" | "quiz" | "table";

const TURKEY_REGIONS = [
  "Marmara",
  "Ege",
  "Akdeniz",
  "İç Anadolu",
  "Karadeniz",
  "Doğu Anadolu",
  "Güneydoğu Anadolu",
];

const desktop = () => window.matchMedia("(min-width: 1000px)").matches;
function observeWidth(callback:()=>void){
 const media=window.matchMedia("(min-width: 1000px)");
 media.addEventListener("change",callback);
 return ()=>media.removeEventListener("change",callback);
}

export function MapWorkbench({ topics, topic, turkeyGeo }: MapWorkbenchProps) {

  const filters = useRef<HTMLDialogElement>(null);
  const [viewMode, setViewMode] = useState<ViewMode>("map");
  const wide = useSyncExternalStore(observeWidth,desktop,()=>false);
  const [collapsed,setCollapsed]=useState(false);
  const [criteria,setCriteria]=useState({query:"",category:"ALL",region:"ALL",water:"ALL"});
  const activeRegionFilter=criteria.region;
  const [chosen, setSelectedItem] = useState<GeoItem | null>(null);

  // Map Layer Toggles
  const [showRegions, setShowRegions] = useState(false);
  const [usePhysColor, setUsePhysColor] = useState(true);
  const [showHydroContext, setShowHydroContext] = useState(true);
  const [showHatching, setShowHatching] = useState(false);
  const [showArcs, setShowArcs] = useState(true);
  const [showLabels, setShowLabels] = useState(true);

  // Blind Map Quiz
  const [blindQuizActive, setBlindQuizActive] = useState(false);
  const [blindTarget, setBlindTarget] = useState<GeoItem | null>(null);

  // Map viewport
  const baseRef = useRef<HTMLCanvasElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const hitNodesRef = useRef<HitNode[]>([]);
  const invalidate = useRef<() => void>(()=>{});
  const cameraRef = useRef<CameraState>({ ...DEFAULT_CAMERA });
  const dragStateRef = useRef({
    dragging: false,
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
  const [toast, setToast] = useState<Feedback | null>(null);
  const dismissToast = useCallback(()=>setToast(null),[]);

  // Quiz Mode State
  const [quizIdx, setQuizIdx] = useState(0);
  const [quizSelectedOpt, setQuizSelectedOpt] = useState<number | null>(null);
  const [quizFeedback, setQuizFeedback] = useState<{
    correct: boolean;
    earnedXp: number;
    explanation: string;
  } | null>(null);
  const [quizCorrectTotal, setQuizCorrectTotal] = useState(0);

  const [miss, setMiss] = useState<{itemId:string;name:string} | null>(null);
  useEffect(() => {
    if (!miss) return;
    const timeout=window.setTimeout(()=>setMiss(null),4200);
    return ()=>window.clearTimeout(timeout);
  },[miss]);

  const showToast = useCallback(
    (title:string, subtitle:string, tone:Feedback["tone"]="xp", gain?:number) => {
      setToast({title,subtitle,tone,gain,id:performance.now()});
    }, []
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
        const level = computeLevelProgress(res.totalXp);
        const advanced = level.level > computeLevelProgress(res.totalXp - res.earnedXp).level;
        if (advanced || res.newlyUnlockedBadges.length) {
          const awards = res.newlyUnlockedBadges.map(b => `${b.icon} Yeni rozet · ${b.name}`);
          if (advanced) awards.unshift(`Seviye ${level.level} · ${level.title}`);
          showToast(awards.join(" · "), `Toplam ${res.totalXp} XP`, "badge", res.earnedXp);
        } else if (res.earnedXp > 0 && actionType!=="QUIZ_CORRECT") {
          const title=actionType==="BLIND_MAP_CORRECT" ? "Doğru konum" :
            "Yeni keşif";
          const name=topic.items.find(item=>item.id===opts?.itemId)?.name;
          showToast(title, [name,`Toplam ${res.totalXp} XP`].filter(Boolean).join(" · "), "xp",res.earnedXp);
        }

        return res;
      } catch {
        showToast("Puan kaydı doğrulanamadı", "Bağlantını kontrol edip tekrar dene.", "error");
        return null;
      }
    },
    [stats, topic.slug, topic.items, showToast]
  );

  const filteredItems=useMemo(()=>{
    const matches=topic.items.filter(it=>matchesItem(it,criteria.query,criteria.category,criteria.region,criteria.water));
    const query=cleanSearch(criteria.query);
    if (!query) return matches;
    const exact=matches.filter(it=>cleanSearch(it.name)===query);
    return exact.length ? exact : matches;
  },[criteria,topic.items]);
  const selectedItem=blindQuizActive ? undefined : filteredItems.find(it=>it.id===chosen?.id);

  const mineral = selectedItem && mineralName(topic.slug, selectedItem);
  const otherSites = selectedItem && mineral && showArcs
    ? relatedCenters(topic.slug,selectedItem,topic.items) : [];

  const suggestedLeader = useCallback((item:GeoItem) => {
    const q=cleanSearch(criteria.query);
    return item.leaders?.find(v=>cleanSearch(v.metric).includes(q) || cleanSearch(v.city).includes(q)) ?? item.leaders?.[0];
  },[criteria.query]);
  const [measure,setMeasure] = useState({id:"", metric:""});
  const leaders = blindQuizActive ? undefined : selectedItem?.leaders;
  const leader = leaders?.find(v => measure.id===selectedItem?.id && measure.metric===v.metric) ?? (leaders && selectedItem && suggestedLeader(selectedItem));
  const focusLeader = useCallback((item:GeoItem, target:{lon:number;lat:number}) => {
    cameraRef.current={...DEFAULT_CAMERA,zoom:1.25,focus:[(item.lon+target.lon)/2,(item.lat+target.lat)/2]};
    invalidate.current();
  },[]);

  const levelInfo = useMemo(
    () => computeLevelProgress(stats.totalXp),
    [stats.totalXp]
  );

  const selectItem = useCallback(
    (item: GeoItem, centerCamera = false) => {
      setSelectedItem(item);
      setMeasure({id:item.id,metric:""});
      const target=suggestedLeader(item);
      if (target) focusLeader(item,target);
      if (centerCamera) {
        if(!filteredItems.includes(item)) setCriteria({query:"",category:"ALL",region:"ALL",water:"ALL"});
        if (!item.leaders?.length) cameraRef.current=mineralName(topic.slug,item) ? {...DEFAULT_CAMERA} : {...DEFAULT_CAMERA,zoom:1.55,focus:[item.lon,item.lat]};
        invalidate.current();
      }

      const exploreKey = `${new Date().toISOString().slice(0, 10)}:${topic.slug}:${item.id}`;
      if (!exploredIdsRef.current.has(exploreKey)) {
        exploredIdsRef.current.add(exploreKey);
        void triggerServerAction("EXPLORE_ITEM", { itemId: item.id }).then(result => {
          if (!result) exploredIdsRef.current.delete(exploreKey);
        });
      }
    },
    [topic.slug, triggerServerAction, filteredItems, focusLeader, suggestedLeader, setMeasure]
  );

  const round = useRef("");
  const requestNumber = useRef(0);
  const pickNextBlindTarget = useCallback(async () => {
    setMiss(null);
    const request = ++requestNumber.current;
    setBlindTarget(null);
    const pool = filteredItems;
    if(!pool.length){
      setBlindQuizActive(false);
      showToast("Hedef bulunamadı","Filtreleri temizleyip tekrar dene.","error");
      return;
    }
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

  useEffect(()=>{
    if(blindTarget && blindQuizActive && window.matchMedia("(max-height:500px) and (orientation:landscape)").matches){
      canvasRef.current?.closest(".atlas-stage")?.scrollIntoView({block:"start"});
    }
  },[blindTarget,blindQuizActive]);

  const toggleBlindQuiz = () => {
    const next = !blindQuizActive;
    setSelectedItem(null);
    setMiss(null);
    setBlindQuizActive(next);
    if (next) {
      cameraRef.current={...DEFAULT_CAMERA};
      pickNextBlindTarget();
    } else {
      requestNumber.current++;
      setBlindTarget(null);
    }
  };

  const setCameraPreset = (preset: string) => {
    cameraRef.current=regionCamera(turkeyGeo,preset);
    invalidate.current();
  };

  // Animation loop for Turkey Map Canvas
  useEffect(() => {
    if (viewMode !== "map") return;
    let rafId = 0;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)");
    const viewport=canvasRef.current?.parentElement;
    if(!viewport)return;
    const request=()=>{if(!rafId)rafId=requestAnimationFrame(loop)};
    invalidate.current=request;
    // Effect dependencies reset the layer when theme, selection or switches change.
    const base=baseRef.current;
    const context=base?.getContext("2d");
    const baseLayer:BaseLayer|undefined=context ? {context,labels:[],dirty:true} : undefined;
    let rect=viewport.getBoundingClientRect();
    const observer=new ResizeObserver(([entry])=>{
      rect=entry.contentRect;
      request();
    });
    observer.observe(viewport);
    reduced.addEventListener("change",request);
    window.addEventListener("resize",request);
    window.addEventListener("atlas-terrain-ready",request);
    let previous = "";
    let lastFrame = 0;

    const loop = (time: number) => {
      rafId=0;
      const canvas = canvasRef.current;
      if (canvas && canvas.parentElement) {
        const w = Math.max(1, Math.floor(rect.width));
        const h = Math.max(1, Math.floor(rect.height));
        const cam = cameraRef.current;
        const moving = topic.slug === "akarsular" && !!selectedItem && !blindQuizActive && !reduced.matches;
        if(moving)request();
        const density=Math.min(2,window.devicePixelRatio||1);
        const state = [w, h, density, cam.panX, cam.panY, cam.zoom, cam.focus, terrainReady(), moving].join("/");
        if (state === previous && (!moving || time - lastFrame < 32)) return;
        if(baseLayer && state!==previous)baseLayer.dirty=true;
        previous = state;
        lastFrame = time;
        const pw=Math.round(w*density),ph=Math.round(h*density);
        if (canvas.width !== pw || canvas.height !== ph) {
          canvas.width = pw;
          canvas.height = ph;
        }
        if(base && baseLayer?.dirty){
          if(base.width!==pw || base.height!==ph){
            base.width=pw;
            base.height=ph;
          }
          baseLayer.context.setTransform(pw/w,0,0,ph/h,0,0);
        }
        const ctx = canvas.getContext("2d");
        if (ctx) {
          ctx.setTransform(pw/w,0,0,ph/h,0,0);
          hitNodesRef.current = renderTurkeyTopicMap(ctx, w, h, turkeyGeo, {
            topicSlug: topic.slug,
            baseLayer,
            catalog: topic.items,
            items: selectedItem ? [selectedItem] : filteredItems,
            leader,
            selectedItem: blindQuizActive ? null : selectedItem ?? null,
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
          const wrong=blindQuizActive && miss && hitNodesRef.current.find(n=>n.item.id===miss.itemId);
          if(wrong){
            ctx.save();
            ctx.translate(wrong.sx,wrong.sy);
            ctx.beginPath();
            ctx.arc(0,0,23,0,Math.PI*2);
            ctx.strokeStyle="#991b35";ctx.lineWidth=4;ctx.stroke();
            ctx.setLineDash([5,4]);
            ctx.strokeStyle="white";ctx.lineWidth=2;ctx.stroke();
            ctx.setLineDash([]);
            ctx.beginPath();
            ctx.arc(0,0,12,0,Math.PI*2);
            ctx.fillStyle="#b91c3b";
            ctx.fill();
            ctx.strokeStyle="white";
            ctx.lineWidth=2.5;
            ctx.stroke();
            ctx.beginPath();
            ctx.moveTo(-4,-4);ctx.lineTo(4,4);
            ctx.moveTo(4,-4);ctx.lineTo(-4,4);
            ctx.stroke();
            ctx.restore();
          }
        }
      }
    };

    request();
    return () => {
      observer.disconnect();
      reduced.removeEventListener("change",request);
      window.removeEventListener("resize",request);
      window.removeEventListener("atlas-terrain-ready",request);
      invalidate.current=()=>{};
      window.cancelAnimationFrame(rafId);
    };
  }, [
    viewMode,
    turkeyGeo,
    topic.slug,
    topic.items,
    filteredItems,
    selectedItem,
    leader,
    miss,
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
      lastX: e.clientX,
      lastY: e.clientY,
      moved: false,
    };
  };

  const handleCanvasPointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const st = dragStateRef.current;
    if (!touches.current.has(e.pointerId)) return;
    const before = pinchDistance();
    const old=touches.current.get(e.pointerId)!;
    touches.current.set(e.pointerId,{x:e.clientX,y:e.clientY});
    if (before > 0) {
      const cam = cameraRef.current;
      const [a,b]=touches.current.values();
      const rect=e.currentTarget.getBoundingClientRect();
      const dx=(e.clientX-old.x)/2,dy=(e.clientY-old.y)/2;
      const x=(a.x+b.x)/2-rect.left-rect.width/2-dx;
      const y=(a.y+b.y)/2-rect.top-rect.height/2-dy;
      zoomAt(cam,pinchDistance()/before,x,y);
      cam.panX+=dx;cam.panY+=dy;
      invalidate.current();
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

    cameraRef.current.panX += dx;
    cameraRef.current.panY += dy;
    invalidate.current();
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
      if (dist <= node.hitR && dist <= bestDist) {
        bestDist = dist;
        closest = node;
      }
    }

    if (!closest) return;
    if (blindQuizActive && !blindTarget) return;
    if (blindQuizActive && blindTarget) {
      const answer=resolveTarget(closest.item,blindTarget);
      if (answer) {

        void triggerServerAction("BLIND_MAP_CORRECT", {
          itemId: answer.id,
          round: round.current,
        });
        pickNextBlindTarget();
      } else {
        setMiss({itemId:closest.item.id,name:closest.item.name});
      }
    } else {
      selectItem(closest.item, false);
    }
  };

  useEffect(()=>{
    const canvas=canvasRef.current;
    if(viewMode!=="map"||!canvas)return;
    const wheel=(event:WheelEvent)=>{
      if(event.ctrlKey||event.metaKey)return;
      event.preventDefault();
      const cam=cameraRef.current;
      const rect=canvas.getBoundingClientRect();
      zoomAt(cam,event.deltaY<0?1.1:1/1.1,event.clientX-rect.left-rect.width/2,event.clientY-rect.top-rect.height/2);
      invalidate.current();
    };
    canvas.addEventListener("wheel",wheel,{passive:false});
    return ()=>canvas.removeEventListener("wheel",wheel);
  },[viewMode,wide]);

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
      earnedXp: res.earnedXp,
      explanation: currentQuestion.explanation,
    });
  };

  const nextQuizQuestion = () => {
    setQuizSelectedOpt(null);
    setQuizFeedback(null);
    setQuizIdx((i) => (i + 1) % topic.quizzes.length);
  };

  const changeFilters=(next:typeof criteria)=>{
    if(next.query!==criteria.query) setMeasure({id:"",metric:""});
    setSelectedItem(null);
    setMiss(null);
    setCriteria(next);
    if(next.region!==criteria.region || (next.query==="" && next.category==="ALL" && next.water==="ALL"))setCameraPreset(next.region);
    if(blindQuizActive && (!blindTarget || !matchesItem(blindTarget,next.query,next.category,next.region,next.water))){
      requestNumber.current++;
      setBlindTarget(null);
      setBlindQuizActive(false);
      showToast("Hedef filtre dışında","Yeni seçimle Dilsiz modunu tekrar açabilirsin.", "info");
    }
  };
  const panel=<MapCatalog topic={topic} items={filteredItems} selected={selectedItem?.id} blind={blindQuizActive} regions={TURKEY_REGIONS}
    {...criteria} change={(key,value)=>changeFilters(key==="category" && value==="ALL"
      ? {query:"",category:"ALL",region:"ALL",water:"ALL"}
      : {...criteria,[key]:value})}
    reset={()=>changeFilters({query:"",category:"ALL",region:"ALL",water:"ALL"})}
    choose={it=>{selectItem(it,true);filters.current?.close()}}>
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
              {["madenler","ekonomi","enerjikayn"].includes(topic.slug) && <label className="flex cursor-pointer items-center justify-between gap-2">
                <span>{topic.slug==="madenler" ? "Diğer maden yatakları" : "İkincil merkez okları"}</span>
                <input
                  type="checkbox"
                  checked={showArcs}
                  onChange={(e) => setShowArcs(e.target.checked)}
                />
              </label>}
              <label className="flex cursor-pointer items-center justify-between gap-2">
                <span>🏷️ İsim Etiketleri</span>
                <input
                  type="checkbox"
                  checked={showLabels}
                  onChange={(e) => setShowLabels(e.target.checked)}
                />
              </label>
            </div>

  </MapCatalog>;

  return (
    <div className="atlas-shell">
      <section className="atlas-tools" aria-label="Çalışma seçenekleri">
        <TopicSwitcher topics={topics} activeSlug={topic.slug} />
        <a className="atlas-score" href="/profil" title={levelInfo.title}>
          <span>Seviye {levelInfo.level}</span> {stats.totalXp} XP
        </a>
        <div className="atlas-tabs">
          {(["Harita","Dilsiz","Test","Tablo"] as const).map(label => {
            const mode = label === "Test" ? "quiz" : label === "Tablo" ? "table" : "map";
            const blind = label === "Dilsiz";
            return <button key={label} aria-pressed={mode === viewMode && blind === blindQuizActive}
              onClick={() => {
                setToast(null);
                setViewMode(mode);
                if (blind !== blindQuizActive) toggleBlindQuiz();
              }}>{label}</button>
          })}
        </div>
      </section>

      <div role="status" aria-live="polite" aria-atomic="true">
        {toast && <StudyNotice key={toast.id} message={toast} dismiss={dismissToast} />}
      </div>

      {/* VIEW 1: MAP WORKSPACE */}
      {viewMode === "map" && (
        <div className={wide && !collapsed ? "atlas-work with-panel" : "atlas-work"}>
          {wide ? (!collapsed && <aside className="catalog-side" aria-label="Harita filtreleri">{panel}</aside>) :
          <dialog ref={filters} aria-label="Harita filtreleri" className="atlas-dialog">
            <div className="flex justify-between items-center"><strong>Harita filtreleri</strong>
              <button onClick={() => filters.current?.close()}>Kapat</button>
            </div>
            {panel}
          </dialog>}
          <div className="min-w-0">
          <section className="atlas-stage">
            <div className="atlas-hud">
              <button onClick={() => wide ? setCollapsed(!collapsed) : filters.current?.showModal()} aria-expanded={wide?!collapsed:undefined} aria-haspopup={wide?undefined:"dialog"}>
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true"><path d="m2 7 10-5 10 5-10 5zM2 12l10 5 10-5M2 17l10 5 10-5"/></svg>
                {wide && !collapsed ? "Paneli kapat" : "Filtreler"}
              </button>
              {!blindQuizActive && (selectedItem || filteredItems.length!==topic.items.length) &&
                <button className="font-bold" onClick={()=>changeFilters({query:"",category:"ALL",region:"ALL",water:"ALL"})}>Tümü</button>}
              <select aria-label="Bölgeye odaklan" value="" onChange={e => setCameraPreset(e.target.value)}>
                <option disabled value="">Bölgeye git</option>
                <option value="default">Türkiye</option>
                {TURKEY_REGIONS.map(name=><option key={name} value={name}>{name}</option>)}
              </select>
            </div>
            {/* Blind Quiz Banner */}
            {blindQuizActive && blindTarget && (
              <div className="atlas-target" data-wrong={!!miss}>
                <div className="min-w-0">
                  <div className="target-title">{miss ? <><span aria-hidden="true">✕ </span><span>Yanlış Konum</span></> : "DİLSİZ HARİTA HEDEFİ"}</div>
                  <strong>{blindTarget.name}</strong> · {blindTarget.locationText}
                  <div role="status" aria-atomic="true" className="target-response">
                    {miss ? <span title={miss.name}>Yanlış seçim · {miss.name}</span> : "Haritada yerini seç."}
                  </div>
                </div>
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
              {topic.slug==="akarsular" && selectedItem && !blindQuizActive && (
                <canvas ref={baseRef} aria-hidden="true" className="pointer-events-none absolute inset-0 h-full w-full" />
              )}
              <canvas
                ref={canvasRef}
                onPointerDown={handleCanvasPointerDown}
                onPointerMove={handleCanvasPointerMove}
                onPointerUp={handleCanvasPointerUp}
                onPointerCancel={handleCanvasPointerUp}
                onLostPointerCapture={handleCanvasPointerUp}
                aria-label="Türkiye haritası"
                onContextMenu={(e) => e.preventDefault()}
                className="relative h-full w-full cursor-grab active:cursor-grabbing"
              />

            </div>
              <p className="atlas-hint">Tek parmakla kaydır · İki parmakla yakınlaştır</p>
              <div className="atlas-zoom">
                <button aria-label="Yakınlaştır" onClick={() => {zoomAt(cameraRef.current,1.3);invalidate.current()}}>+</button>
                <button aria-label="Haritayı sıfırla" onClick={() => setCameraPreset("default")}>⌖</button>
                <button aria-label="Uzaklaştır" onClick={() => {zoomAt(cameraRef.current,1/1.3);invalidate.current()}}>−</button>
              </div>
            <a href="/arazi-kaynaklari.txt" target="_blank" rel="noreferrer" className="block w-fit px-3 pb-2 text-xs underline sm:absolute sm:bottom-2 sm:left-3 sm:rounded sm:bg-white/90 sm:py-1 sm:text-slate-800">Yükselti · Mapzen</a>
          </section>
          {!filteredItems.length && <p className="p-3 text-sm">Eşleşme yok. Filtreleri değiştirerek haritayı güncelle.</p>}
          {mineral && selectedItem && (
            <section className="production" aria-label="Maden yatakları">
              <strong>{mineral} · {province(selectedItem)}</strong>
              {otherSites.length>0 && <p className="mt-1">Diğer yatak örnekleri · {otherSites.map(site=>site.name).join(", ")}</p>}
            </section>
          )}
          {leader && leaders && selectedItem && <section className="production" aria-label="Üretim karşılaştırması">
            <div className="flex flex-wrap items-center gap-2">
              <strong>{leader.year}</strong>
              {leaders.map(v => <button key={v.metric} aria-pressed={v===leader} onClick={()=>{
                setMeasure({id:selectedItem.id,metric:v.metric});
                focusLeader(selectedItem,v);
              }}>{v.metric}</button>)}
              <a className="ml-auto underline" href={leader.source} target="_blank" rel="noreferrer">İl kaynağı ↗</a>
            </div>
            <div className="mt-3 grid grid-cols-2 gap-2" aria-live="polite">
              <div>İl birincisi<strong>{leader.city}</strong>{leader.value}</div>
              <div>{leader.region ? <>Bölge birincisi<strong>{leader.region}</strong>{leader.regionalValue}</> : "Bölge sırası doğrulanmadı."}</div>
            </div>
            {leader.method && <p className="mt-2 text-xs opacity-80">{leader.method}</p>}
          </section>}
          {!blindQuizActive && selectedItem && <details key={selectedItem.id} className="atlas-card">
            <summary>
              <ModelPreview topic={topic.slug} item={selectedItem} compact />
              <span className="min-w-0 flex-1"><strong>{selectedItem.name}</strong>
                <span className="block text-sm opacity-80">{selectedItem.locationText} · {selectedItem.region}</span>
              </span>
              <span className="atlas-open">İncele</span><span className="atlas-close">Kapat</span>
            </summary>
            <div className="grid gap-3 p-4">
                {selectedItem.kpssNote && (
                  <section className="rounded-lg border border-emerald-500/40 bg-emerald-500/10 p-4 text-sm leading-6">
                    <h3 className="mb-1 font-bold">Coğrafi bağlantı</h3>
                    <p>{selectedItem.kpssNote}</p>
                  </section>
                )}
                <ModelPreview topic={topic.slug} item={selectedItem} />
                {selectedItem.exceptionNote && (
                  <div className="rounded-lg border border-amber-400/50 bg-amber-500/10 p-3 text-xs leading-relaxed text-amber-900 dark:text-amber-200">
                    <div className="mb-1 font-extrabold">
                      🚨 ÖSYM İstisna &amp; Bölge/İl Analizi
                    </div>
                    {selectedItem.exceptionNote}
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
                          key={lk.title+lk.url}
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
              if (quizFeedback && quizSelectedOpt !== null) {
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
                  {quizFeedback && (isAnswer ? "✓ " : idx===quizSelectedOpt ? "✕ " : "")}{opt}
                </button>
              );
            })}
          </div>

          {quizFeedback && (
            <div
              role="status"
              className={`mt-4 rounded-xl border p-4 text-sm leading-relaxed ${
                quizFeedback.correct
                  ? "border-emerald-500/50 bg-emerald-500/10 text-emerald-900 dark:text-emerald-100"
                  : "border-rose-500/50 bg-rose-500/10 text-rose-900 dark:text-rose-100"
              }`}
            >
              <div className="mb-1 font-extrabold">
                {quizFeedback.correct ? "Doğru cevap" : "Yanlış cevap"}
                {quizFeedback.earnedXp > 0 && ` · +${quizFeedback.earnedXp} XP`}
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
                      setViewMode("map");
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
          {filteredItems.length!==topic.items.length&&<div className="flex items-center justify-between gap-2 p-3 text-sm">
            <span>{filteredItems.length ? filteredItems.length+" sonuç" : "Sonuç bulunamadı"}</span>
            <button className="font-semibold underline" onClick={()=>changeFilters({query:"",category:"ALL",region:"ALL",water:"ALL"})}>Filtreleri temizle</button>
          </div>}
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
                          setViewMode("map");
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
