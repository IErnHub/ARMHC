import type { GeoItem, GeoTopicSlug, RegionGeo, TurkeyGeoData } from "./types";

export interface CameraState {
  yaw: number;
  pitch: number;
  zoom: number;
  panX: number;
  panY: number;
  elevExaggeration: number;
}

export const DEFAULT_CAMERA: CameraState = {
  yaw: 0.0,
  pitch: 0.82,
  zoom: 1.08,
  panX: 0,
  panY: 0,
  elevExaggeration: 1.5,
};

export interface ProjectedPoint {
  sx: number;
  sy: number;
  scale: number;
  depth: number;
}

export interface HitNode {
  item: GeoItem;
  sx: number;
  sy: number;
  hitR: number;
}

export interface MapRenderOptions {
  topicSlug: GeoTopicSlug;
  items: GeoItem[];
  selectedItem: GeoItem | null;
  camera: CameraState;
  animTick: number;
  showRegions: boolean;
  usePhysColor: boolean;
  showHydroContext: boolean;
  showHatching: boolean;
  showArcs: boolean;
  showLabels: boolean;
  blindQuizActive: boolean;
  activeRegionFilter: string;
  isDark: boolean;
}

export function lonLatToWorld(
  lon: number,
  lat: number,
  elevMeters = 0,
  elevExaggeration = 1.5
) {
  const x = (lon - 35.3) * 44;
  const z = -(lat - 39.0) * 56;
  const y = (elevMeters / 1000) * 18 * elevExaggeration;
  return { x, y, z };
}

export function project3D(
  wx: number,
  wy: number,
  wz: number,
  canvasW: number,
  canvasH: number,
  cam: CameraState
): ProjectedPoint {
  const cosY = Math.cos(cam.yaw);
  const sinY = Math.sin(cam.yaw);
  const rx = wx * cosY - wz * sinY;
  const rz = wx * sinY + wz * cosY;

  const cosP = Math.cos(cam.pitch);
  const sinP = Math.sin(cam.pitch);
  const ry = wy * cosP - rz * sinP;
  const rz2 = wy * sinP + rz * cosP;

  const fov = 780 * cam.zoom;
  const dist = 700;
  const scale = fov / Math.max(120, dist + rz2);

  return {
    sx: canvasW / 2 + rx * scale + cam.panX,
    sy: canvasH / 2 - ry * scale + cam.panY,
    scale,
    depth: rz2,
  };
}

function projectGeo(
  lon: number,
  lat: number,
  elev: number,
  W: number,
  H: number,
  cam: CameraState
): ProjectedPoint {
  const w = lonLatToWorld(lon, lat, elev, cam.elevExaggeration);
  return project3D(w.x, w.y, w.z, W, H, cam);
}

export function isPointInPolygon(
  lon: number,
  lat: number,
  poly: [number, number][]
): boolean {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const xi = poly[i][0];
    const yi = poly[i][1];
    const xj = poly[j][0];
    const yj = poly[j][1];
    const intersect =
      yi > lat !== yj > lat &&
      lon < ((xj - xi) * (lat - yi)) / (yj - yi || 1e-12) + xi;
    if (intersect) inside = !inside;
  }
  return inside;
}

function isItemInRegion(item: GeoItem | null, reg: RegionGeo): boolean {
  if (!item) return false;
  if (item.region && item.region.includes(reg.id)) return true;
  return reg.polygons.some((poly) => isPointInPolygon(item.lon, item.lat, poly));
}

export function renderTurkeyTopicMap(
  ctx: CanvasRenderingContext2D,
  W: number,
  H: number,
  geo: TurkeyGeoData,
  opts: MapRenderOptions
): HitNode[] {
  const {
    topicSlug,
    items,
    selectedItem,
    camera,
    animTick,
    showRegions,
    usePhysColor,
    showHydroContext,
    showHatching,
    showArcs,
    showLabels,
    blindQuizActive,
    activeRegionFilter,
    isDark,
  } = opts;

  ctx.clearRect(0, 0, W, H);

  // 1. Coordinate Grid
  ctx.strokeStyle = isDark
    ? "rgba(56, 189, 248, 0.08)"
    : "rgba(15, 23, 42, 0.08)";
  ctx.lineWidth = 1;
  for (let lon = 25; lon <= 46; lon += 1.5) {
    const p1 = projectGeo(lon, 35.0, 0, W, H, camera);
    const p2 = projectGeo(lon, 42.6, 0, W, H, camera);
    ctx.beginPath();
    ctx.moveTo(p1.sx, p1.sy);
    ctx.lineTo(p2.sx, p2.sy);
    ctx.stroke();
  }
  for (let lat = 35.5; lat <= 42.5; lat += 1.0) {
    const p1 = projectGeo(25, lat, 0, W, H, camera);
    const p2 = projectGeo(46, lat, 0, W, H, camera);
    ctx.beginPath();
    ctx.moveTo(p1.sx, p1.sy);
    ctx.lineTo(p2.sx, p2.sy);
    ctx.stroke();
  }

  // 2. Sea Labels
  const seaLabels = [
    { text: "KARADENİZ", lon: 35.0, lat: 42.35 },
    { text: "EGE DENİZİ", lon: 25.7, lat: 38.4 },
    { text: "AKDENİZ", lon: 32.2, lat: 35.45 },
    { text: "Marmara Denizi", lon: 27.95, lat: 40.68 },
  ];
  seaLabels.forEach((sl) => {
    const p = projectGeo(sl.lon, sl.lat, 0, W, H, camera);
    ctx.font = sl.text.includes("Marmara")
      ? "600 10px system-ui, sans-serif"
      : "800 12px system-ui, sans-serif";
    ctx.fillStyle = isDark
      ? "rgba(56, 189, 248, 0.55)"
      : "rgba(2, 132, 199, 0.72)";
    ctx.textAlign = "center";
    ctx.fillText(sl.text, p.sx, p.sy);
  });

  // 3. 7 Coğrafi Bölge 3D Ekstrüde Poligonları (Ekonomi Harita Motoru)
  geo.regions.forEach((reg) => {
    const isFocused =
      activeRegionFilter === reg.id || isItemInRegion(selectedItem, reg);
    const regElev = usePhysColor ? reg.elev : reg.elev * 0.65 + 150;

    reg.polygons.forEach((poly) => {
      const basePts = poly.map(([lon, lat]) =>
        projectGeo(lon, lat, 0, W, H, camera)
      );
      const topPts = poly.map(([lon, lat]) =>
        projectGeo(lon, lat, regElev, W, H, camera)
      );

      ctx.fillStyle = isDark
        ? "rgba(15, 23, 42, 0.90)"
        : "rgba(51, 65, 85, 0.45)";
      ctx.strokeStyle = isDark
        ? "rgba(51, 65, 85, 0.45)"
        : "rgba(100, 116, 139, 0.4)";
      ctx.lineWidth = 1;
      for (let i = 0; i < basePts.length - 1; i++) {
        ctx.beginPath();
        ctx.moveTo(basePts[i].sx, basePts[i].sy);
        ctx.lineTo(basePts[i + 1].sx, basePts[i + 1].sy);
        ctx.lineTo(topPts[i + 1].sx, topPts[i + 1].sy);
        ctx.lineTo(topPts[i].sx, topPts[i].sy);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      }

      ctx.beginPath();
      topPts.forEach((p, idx) =>
        idx === 0 ? ctx.moveTo(p.sx, p.sy) : ctx.lineTo(p.sx, p.sy)
      );
      ctx.closePath();

      if (usePhysColor) {
        ctx.fillStyle = reg.physFill;
      } else if (showRegions) {
        ctx.fillStyle = isFocused
          ? reg.fillColor.replace("0.5", "0.78")
          : reg.fillColor;
      } else {
        ctx.fillStyle = isDark
          ? "rgba(30, 41, 59, 0.65)"
          : "rgba(226, 232, 240, 0.85)";
      }
      ctx.fill();

      ctx.lineWidth = isFocused ? 2.4 : 1.5;
      ctx.strokeStyle = showRegions
        ? reg.strokeColor
        : "rgba(16, 185, 129, 0.55)";
      ctx.stroke();
    });
  });

  // 4. Referans Göller & Akarsular
  if (showHydroContext) {
    if (topicSlug !== "goller") {
      geo.lakes.forEach((lk) => {
        const pts = lk.pts.map(([lon, lat]) => {
          const e = usePhysColor ? lk.elev : lk.elev * 0.65 + 170;
          return projectGeo(lon, lat, e, W, H, camera);
        });
        ctx.beginPath();
        pts.forEach((p, idx) =>
          idx === 0 ? ctx.moveTo(p.sx, p.sy) : ctx.lineTo(p.sx, p.sy)
        );
        ctx.closePath();
        ctx.fillStyle = lk.color;
        ctx.fill();
        ctx.strokeStyle = "#bae6fd";
        ctx.lineWidth = 1;
        ctx.stroke();

        if (!blindQuizActive) {
          const c = pts[0];
          ctx.font = "700 9.5px system-ui, sans-serif";
          ctx.fillStyle = isDark ? "#bae6fd" : "#0369a1";
          ctx.textAlign = "center";
          ctx.fillText(lk.name, c.sx + 10, c.sy + 4);
        }
      });
    }

    if (topicSlug !== "akarsular") {
      geo.rivers.forEach((rv) => {
        ctx.beginPath();
        ctx.strokeStyle = isDark
          ? "rgba(56, 189, 248, 0.65)"
          : "rgba(2, 132, 199, 0.65)";
        ctx.lineWidth = 1.8;
        rv.pts.forEach(([lon, lat], idx) => {
          const p = projectGeo(lon, lat, 550, W, H, camera);
          if (idx === 0) ctx.moveTo(p.sx, p.sy);
          else ctx.lineTo(p.sx, p.sy);
        });
        ctx.stroke();
      });
    }
  }

  // 5. 7 Coğrafi Bölge İsim Etiketleri
  if (showRegions && !blindQuizActive) {
    geo.regions.forEach((reg) => {
      const e = usePhysColor ? reg.elev : reg.elev * 0.65 + 160;
      const p = projectGeo(reg.labelLon, reg.labelLat, e, W, H, camera);
      ctx.font = "800 11px system-ui, sans-serif";
      ctx.textAlign = "center";
      ctx.fillStyle = isDark
        ? "rgba(15, 23, 42, 0.72)"
        : "rgba(255, 255, 255, 0.78)";
      const tw = ctx.measureText(reg.shortName).width;
      ctx.fillRect(p.sx - tw / 2 - 5, p.sy - 9, tw + 10, 16);
      ctx.fillStyle = isDark
        ? "rgba(255, 255, 255, 0.72)"
        : "rgba(15, 23, 42, 0.85)";
      ctx.fillText(reg.shortName, p.sx, p.sy + 3);
    });
  }

  // 6. Ekonomi Tarama Yöntemi (Yoğun Üretim Kuşakları)
  if (
    showHatching &&
    selectedItem &&
    selectedItem.hatchZones &&
    !blindQuizActive
  ) {
    selectedItem.hatchZones.forEach((hz) => {
      const zElev = usePhysColor ? 750 : 620;
      const projPts = hz.pts.map(([lon, lat]) =>
        projectGeo(lon, lat, zElev, W, H, camera)
      );

      let minX = Infinity;
      let maxX = -Infinity;
      let minY = Infinity;
      let maxY = -Infinity;
      projPts.forEach((p) => {
        if (p.sx < minX) minX = p.sx;
        if (p.sx > maxX) maxX = p.sx;
        if (p.sy < minY) minY = p.sy;
        if (p.sy > maxY) maxY = p.sy;
      });

      let fillCol = "rgba(16, 185, 129, 0.24)";
      let strokeCol = "#10b981";
      let hatchCol = "rgba(52, 211, 153, 0.72)";
      let step = 8;

      if (hz.type === "secondary") {
        fillCol = "rgba(234, 179, 8, 0.20)";
        strokeCol = "#facc15";
        hatchCol = "rgba(250, 204, 21, 0.68)";
        step = 11;
      } else if (hz.type === "exception") {
        fillCol = "rgba(56, 189, 248, 0.24)";
        strokeCol = "#38bdf8";
        hatchCol = "rgba(125, 211, 252, 0.80)";
      } else if (hz.type === "forbidden") {
        fillCol = "rgba(244, 63, 94, 0.20)";
        strokeCol = "#fb7185";
        hatchCol = "rgba(251, 113, 133, 0.75)";
      }

      ctx.save();
      ctx.beginPath();
      projPts.forEach((p, idx) =>
        idx === 0 ? ctx.moveTo(p.sx, p.sy) : ctx.lineTo(p.sx, p.sy)
      );
      ctx.closePath();
      ctx.fillStyle = fillCol;
      ctx.fill();

      ctx.clip();
      ctx.strokeStyle = hatchCol;
      ctx.lineWidth = 1.5;
      const span = maxY - minY + (maxX - minX);
      for (let d = -span; d < span; d += step) {
        ctx.beginPath();
        ctx.moveTo(minX + d, minY);
        ctx.lineTo(minX + d - (maxY - minY), maxY);
        ctx.stroke();
      }
      ctx.restore();

      ctx.beginPath();
      projPts.forEach((p, idx) =>
        idx === 0 ? ctx.moveTo(p.sx, p.sy) : ctx.lineTo(p.sx, p.sy)
      );
      ctx.closePath();
      ctx.strokeStyle = strokeCol;
      ctx.lineWidth = 2;
      ctx.stroke();

      if (hz.label) {
        const cx = projPts.reduce((s, p) => s + p.sx, 0) / projPts.length;
        const cy = projPts.reduce((s, p) => s + p.sy, 0) / projPts.length;
        ctx.font = "700 10px system-ui, sans-serif";
        const tw = ctx.measureText(hz.label).width;
        ctx.fillStyle = "rgba(15, 23, 42, 0.92)";
        ctx.fillRect(cx - tw / 2 - 5, cy - 8, tw + 10, 15);
        ctx.fillStyle = "#ffffff";
        ctx.textAlign = "center";
        ctx.fillText(hz.label, cx, cy + 3);
      }
    });
  }

  // 7. İkincil Şehir / Tesis Yayları
  if (showArcs && selectedItem && !blindQuizActive) {
    const mainElev = usePhysColor
      ? selectedItem.elev + 550
      : selectedItem.elev * 0.65 + 700;
    const pMain = projectGeo(
      selectedItem.lon,
      selectedItem.lat,
      mainElev,
      W,
      H,
      camera
    );

    const targets: { name: string; lat: number; lon: number }[] = [
      ...(selectedItem.secondaryCities || []),
      ...(selectedItem.secondaryPoint ? [selectedItem.secondaryPoint] : []),
    ];

    targets.forEach((sc) => {
      const pSec = projectGeo(sc.lon, sc.lat, 550, W, H, camera);
      const midLon = (selectedItem.lon + sc.lon) / 2;
      const midLat = (selectedItem.lat + sc.lat) / 2;
      const pMid = projectGeo(midLon, midLat, 1650, W, H, camera);

      ctx.beginPath();
      ctx.moveTo(pMain.sx, pMain.sy);
      ctx.quadraticCurveTo(pMid.sx, pMid.sy, pSec.sx, pSec.sy);
      ctx.strokeStyle = "#fde047";
      ctx.lineWidth = 2;
      ctx.setLineDash([5, 4]);
      ctx.stroke();
      ctx.setLineDash([]);

      ctx.beginPath();
      ctx.arc(pSec.sx, pSec.sy, 5, 0, Math.PI * 2);
      ctx.fillStyle = "#fde047";
      ctx.fill();
    });
  }

  // 8. Akarsu Rotaları (Akarsular konusunda — seçili akarsu en üstte)
  if (topicSlug === "akarsular") {
    const orderedRivers = [
      ...items.filter((rv) => rv.id !== selectedItem?.id),
      ...items.filter((rv) => rv.id === selectedItem?.id),
    ];

    orderedRivers.forEach((rv) => {
      if (!rv.path || rv.path.length < 2) return;
      const isSelected = selectedItem?.id === rv.id;
      const projPath = rv.path.map(([lon, lat, elev]) => {
        const e = (typeof elev === "number" ? elev : 500) * 0.65 + 240;
        return projectGeo(lon, lat, e, W, H, camera);
      });

      if (isSelected) {
        ctx.beginPath();
        projPath.forEach((p, idx) =>
          idx === 0 ? ctx.moveTo(p.sx, p.sy) : ctx.lineTo(p.sx, p.sy)
        );
        ctx.strokeStyle = "rgba(56, 189, 248, 0.45)";
        ctx.lineWidth = 8;
        ctx.lineCap = "round";
        ctx.lineJoin = "round";
        ctx.stroke();
      }

      ctx.beginPath();
      projPath.forEach((p, idx) =>
        idx === 0 ? ctx.moveTo(p.sx, p.sy) : ctx.lineTo(p.sx, p.sy)
      );
      ctx.strokeStyle = isSelected ? "#ffffff" : rv.color;
      ctx.lineWidth = isSelected ? 3.5 : 2.2;
      ctx.lineCap = "round";
      ctx.lineJoin = "round";
      ctx.stroke();

      // Animasyonlu akış damlacığı (seçili akarsuda)
      if (isSelected && projPath.length >= 2) {
        const segCount = projPath.length - 1;
        const progress = ((animTick * 0.012) % 1) * segCount;
        const segIdx = Math.min(segCount - 1, Math.floor(progress));
        const t = progress - segIdx;
        const a = projPath[segIdx];
        const b = projPath[segIdx + 1];
        const fx = a.sx + (b.sx - a.sx) * t;
        const fy = a.sy + (b.sy - a.sy) * t;
        ctx.beginPath();
        ctx.arc(fx, fy, 4.5, 0, Math.PI * 2);
        ctx.fillStyle = "#38bdf8";
        ctx.fill();
        ctx.strokeStyle = "#ffffff";
        ctx.lineWidth = 1.5;
        ctx.stroke();
      }

      // Barajlar (seçili akarsuda)
      if (isSelected && rv.damCoords && !blindQuizActive) {
        rv.damCoords.forEach(([dlon, dlat, damName]) => {
          const dp = projectGeo(dlon, dlat, 620, W, H, camera);
          ctx.beginPath();
          ctx.arc(dp.sx, dp.sy, 4.5, 0, Math.PI * 2);
          ctx.fillStyle = "#f59e0b";
          ctx.fill();
          ctx.strokeStyle = "#ffffff";
          ctx.lineWidth = 1.2;
          ctx.stroke();

          ctx.font = "700 9.5px system-ui, sans-serif";
          const label = `⚡ ${damName}`;
          const tw = ctx.measureText(label).width;
          ctx.fillStyle = "rgba(15, 23, 42, 0.9)";
          ctx.fillRect(dp.sx - tw / 2 - 4, dp.sy + 6, tw + 8, 14);
          ctx.fillStyle = "#fde047";
          ctx.textAlign = "center";
          ctx.fillText(label, dp.sx, dp.sy + 16);
        });
      }

      if (rv.deltaCoord && !blindQuizActive) {
        const dp = projectGeo(
          rv.deltaCoord[0],
          rv.deltaCoord[1],
          260,
          W,
          H,
          camera
        );
        ctx.beginPath();
        ctx.moveTo(dp.sx, dp.sy - 7);
        ctx.lineTo(dp.sx - 6, dp.sy + 5);
        ctx.lineTo(dp.sx + 6, dp.sy + 5);
        ctx.closePath();
        ctx.fillStyle = "#4ade80";
        ctx.fill();
      }
    });
  }

  // 9. Konu Öğeleri (3D Sütunlar / Düğümler — seçili öğe en üstte)
  const hitNodes: HitNode[] = [];
  const orderedItems = [
    ...items.filter((it) => it.id !== selectedItem?.id),
    ...items.filter((it) => it.id === selectedItem?.id),
  ];

  orderedItems.forEach((it) => {
    const isSelected = selectedItem?.id === it.id;
    const baseElev = usePhysColor ? it.elev : it.elev * 0.65 + 160;
    const topElev = baseElev + (isSelected ? 660 : 420);
    const pBase = projectGeo(it.lon, it.lat, baseElev, W, H, camera);
    const pTop = projectGeo(it.lon, it.lat, topElev, W, H, camera);

    ctx.beginPath();
    ctx.ellipse(
      pBase.sx,
      pBase.sy,
      8 * pBase.scale,
      4.5 * pBase.scale,
      0,
      0,
      Math.PI * 2
    );
    ctx.fillStyle = isSelected
      ? "rgba(255, 255, 255, 0.45)"
      : "rgba(15, 23, 42, 0.55)";
    ctx.fill();

    const colW = (isSelected ? 6.5 : 4.2) * pTop.scale;
    ctx.beginPath();
    ctx.moveTo(pBase.sx - colW, pBase.sy);
    ctx.lineTo(pBase.sx + colW, pBase.sy);
    ctx.lineTo(pTop.sx + colW, pTop.sy);
    ctx.lineTo(pTop.sx - colW, pTop.sy);
    ctx.closePath();
    ctx.fillStyle = usePhysColor && it.physColor ? it.physColor : it.color;
    ctx.fill();

    const r = (isSelected ? 13 : 9.5) * pTop.scale;
    if (isSelected) {
      const pulse = r + 5 + Math.sin(animTick * 0.15) * 2.5;
      ctx.beginPath();
      ctx.arc(pTop.sx, pTop.sy, pulse, 0, Math.PI * 2);
      ctx.strokeStyle = "#ffffff";
      ctx.lineWidth = 2.4;
      ctx.stroke();
    }

    ctx.beginPath();
    ctx.arc(pTop.sx, pTop.sy, r, 0, Math.PI * 2);
    ctx.fillStyle = isSelected ? "#059669" : "#0f172a";
    ctx.fill();
    ctx.lineWidth = isSelected ? 2.4 : 1.6;
    ctx.strokeStyle = isSelected
      ? "#ffffff"
      : usePhysColor && it.physColor
      ? it.physColor
      : it.color;
    ctx.stroke();

    if (it.icon) {
      ctx.font = `${Math.max(10, Math.round(r * 1.1))}px system-ui, sans-serif`;
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(it.icon, pTop.sx, pTop.sy + 1);
      ctx.textBaseline = "alphabetic";
    } else {
      ctx.beginPath();
      ctx.arc(pTop.sx, pTop.sy, Math.max(3, r * 0.42), 0, Math.PI * 2);
      ctx.fillStyle = usePhysColor && it.physColor ? it.physColor : it.color;
      ctx.fill();
    }

    if (showLabels && !blindQuizActive && (isSelected || items.length <= 28 || pTop.scale > 0.7)) {
      const shortName = it.name.split(" (")[0];
      ctx.font =
        (isSelected ? "800 11px" : "600 9.5px") + " system-ui, sans-serif";
      const tw = ctx.measureText(shortName).width;
      const lx = pTop.sx;
      const ly = pTop.sy - r - 7;

      ctx.fillStyle = isSelected
        ? "rgba(5, 150, 105, 0.96)"
        : "rgba(15, 23, 42, 0.88)";
      ctx.fillRect(lx - tw / 2 - 5, ly - 11, tw + 10, 15);
      ctx.strokeStyle = isSelected ? "#ffffff" : it.color;
      ctx.lineWidth = 1;
      ctx.strokeRect(lx - tw / 2 - 5, ly - 11, tw + 10, 15);

      ctx.fillStyle = "#ffffff";
      ctx.textAlign = "center";
      ctx.fillText(shortName, lx, ly);
    }

    hitNodes.push({
      item: it,
      sx: pTop.sx,
      sy: pTop.sy,
      hitR: Math.max(16, r * 1.45),
    });
  });

  return hitNodes;
}
