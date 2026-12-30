import {mineralName,province,relatedCenters} from "./centers";
import {itemSymbol} from "./catalog";
import {modelImage, modelKind} from "./models";
import {drawTerrain} from "./terrain";
import type { GeoItem, GeoTopicSlug, LakeGeo, RegionGeo, TurkeyGeoData } from "./types";

export interface CameraState {
  zoom: number;
  panX: number;
  panY: number;
  focus?: [number,number];
}

export const DEFAULT_CAMERA: CameraState = {
  zoom: 1.08,
  panX: 0,
  panY: 0,
};

export function zoomAt(cam:CameraState,factor:number,x=0,y=0){
 const zoom=Math.max(.55,Math.min(3.2,cam.zoom*factor));
 const ratio=zoom/cam.zoom;
 cam.panX+=(x-cam.panX)*(1-ratio);
 cam.panY+=(y-cam.panY)*(1-ratio);
 cam.zoom=zoom;
}

// A location shared by two activities represents both. The server still verifies the issued target.
export function resolveTarget(hit:GeoItem,target:GeoItem){
 return hit.lat===target.lat && hit.lon===target.lon ? target : null;
}

export interface ProjectedPoint {
  sx: number;
  sy: number;
  scale: number;
}

export interface HitNode {
  item: GeoItem;
  sx: number;
  sy: number;
  hitR: number;
}

type MapHint = {sx:number; sy:number; label:string; dam:boolean};
export interface BaseLayer {
  context: CanvasRenderingContext2D;
  labels: MapHint[];
  dirty: boolean;
}

export interface MapRenderOptions {
  baseLayer?: BaseLayer;
  catalog?: GeoItem[];
  leader?: NonNullable<GeoItem["leaders"]>[number];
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

// North-up, fixed horizontal scale at Turkey's central latitude.
export function projectGeo(lon:number,lat:number,w:number,h:number,cam:CameraState):ProjectedPoint{
 const scale=cam.zoom*780/700;
 return {sx:w/2+(lon-35.3)*44*scale+cam.panX,sy:h/2+(39-lat)*56*scale+cam.panY,scale};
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

export function regionCamera(geo:TurkeyGeoData,preset:string):CameraState{
 const region=geo.regions.find(r=>r.id===preset);
 if(!region)return {...DEFAULT_CAMERA};
 return {...DEFAULT_CAMERA,zoom:1.65,focus:[region.labelLon,region.labelLat]};
}
export function fitCamera(cam:CameraState, geo:TurkeyGeoData, width:number, height:number) {
  const base={...cam,zoom:1,panX:0,panY:0};
  let left=Infinity,right=-Infinity,top=Infinity,bottom=-Infinity;
  for (const region of geo.regions) for (const polygon of region.polygons) {
    for(const [lon,lat] of polygon) {
      const {sx,sy}=projectGeo(lon,lat,0,0,base);
      left=Math.min(sx,left);
      right=Math.max(sx,right);
      top=Math.min(sy,top);
      bottom=Math.max(sy,bottom);
    }
  }
  const fit=Math.min(width/(right-left),height/(bottom-top))*0.91;
  const zoom=fit * cam.zoom / DEFAULT_CAMERA.zoom;
  if (cam.focus) {
    const target = projectGeo(...cam.focus,width,height,{...base,zoom});
    return {...cam,zoom,panX:cam.panX+width/2-target.sx,panY:cam.panY+height/2-target.sy};
  }
  return {...cam,zoom,panX:cam.panX-(left+right)*zoom/2,panY:cam.panY-(top+bottom)*zoom/2};
}

// Store projected shorelines at zoom 1 relative to their label anchor.
// Camera changes then need just one translation and scale for each lake.
type Shoreline = {path:Path2D; top:number; bottom:number; left:number; right:number};
const shores = new WeakMap<LakeGeo, Shoreline>();
function lakeShore(lake:LakeGeo): Shoreline {
  const cached=shores.get(lake);
  if(cached)return cached;
  const base={zoom:1,panX:0,panY:0};
  const origin=projectGeo(...lake.labelPoint,0,0,base);
  const path=new Path2D();
  let top=Infinity,bottom=-Infinity,left=Infinity,right=-Infinity;
  lake.pts.forEach(([lon,lat],index)=>{
    const point=projectGeo(lon,lat,0,0,base);
    const x=point.sx-origin.sx, y=point.sy-origin.sy;
    if(index===0)path.moveTo(x,y);
    else path.lineTo(x,y);
    top=Math.min(top,y);
    bottom=Math.max(bottom,y);
    left=Math.min(left,x);
    right=Math.max(right,x);
  });
  path.closePath();
  const result={path,top,bottom,left,right};
  shores.set(lake,result);
  return result;
}

// Preserve the horizontal-first search order at every radius.
const markerDirections = Array.from({length:24}, (_,k) => {
  const angle=(Math.floor(k/2)/12+k%2)*Math.PI;
  return {dx:Math.cos(angle),dy:Math.sin(angle)};
});

// Reference labels still participate in foreground collision detection.
function drawBase(
  ctx:CanvasRenderingContext2D, W:number, H:number, geo:TurkeyGeoData,
  camera:CameraState, opts:MapRenderOptions
):MapHint[]{
  const {topicSlug, selectedItem, showRegions, usePhysColor, showHydroContext,
    blindQuizActive, activeRegionFilter, isDark}=opts;
  const hints:MapHint[]=[];
  // 1. Coordinate Grid
  ctx.strokeStyle = isDark
    ? "rgba(56, 189, 248, 0.08)"
    : "rgba(15, 23, 42, 0.08)";
  ctx.lineWidth = 1;
  for (let lon = 25; lon <= 46; lon += 1.5) {
    const p1 = projectGeo(lon, 35.0, W, H, camera);
    const p2 = projectGeo(lon, 42.6, W, H, camera);
    ctx.beginPath();
    ctx.moveTo(p1.sx, p1.sy);
    ctx.lineTo(p2.sx, p2.sy);
    ctx.stroke();
  }
  for (let lat = 35.5; lat <= 42.5; lat += 1.0) {
    const p1 = projectGeo(25, lat, W, H, camera);
    const p2 = projectGeo(46, lat, W, H, camera);
    ctx.beginPath();
    ctx.moveTo(p1.sx, p1.sy);
    ctx.lineTo(p2.sx, p2.sy);
    ctx.stroke();
  }

  // 2. Sea Labels
  const seaLabels = [
    { text: "KARADENİZ", lon: 35.0, lat: 42.35 },
    { text: "EGE DENİZİ", lon: 26.1, lat: 36.35 },
    { text: "AKDENİZ", lon: 32.2, lat: 35.45 },
    { text: "Marmara Denizi", lon: 27.95, lat: 40.68 },
  ];
  seaLabels.forEach((sl) => {
    if (camera.zoom < 0.62) return;
    const p = projectGeo(sl.lon, sl.lat, W, H, camera);
    ctx.font = sl.text.includes("Marmara")
      ? "600 10px system-ui, sans-serif"
      : "800 12px system-ui, sans-serif";
    ctx.fillStyle = isDark
      ? "rgba(56, 189, 248, 0.55)"
      : "rgba(2, 132, 199, 0.72)";
    ctx.textAlign = "center";
    const margin=ctx.measureText(sl.text).width/2+5;
    if(p.sx<0||p.sx>W||p.sy<12||p.sy>H-4)return;
    ctx.fillText(sl.text, Math.max(margin,Math.min(W-margin,p.sx)), p.sy);
  });

  // 3. 7 Coğrafi Bölge poligonları
  const relief = usePhysColor && !showRegions && drawTerrain(ctx,W,H,camera,projectGeo);
  if (!relief) geo.regions.forEach((reg) => {
    const isFocused =
      activeRegionFilter === "ALL" ? isItemInRegion(selectedItem, reg) : activeRegionFilter === reg.id;
    reg.polygons.forEach((poly) => {
      const topPts = poly.map(([lon,lat])=>projectGeo(lon,lat,W,H,camera));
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
      for (const lake of geo.lakes) {
        const center = projectGeo(...lake.labelPoint, W, H, camera);
        const {path:shore,top,bottom,left,right}=lakeShore(lake);
        const z=camera.zoom;
        if(center.sx+left*z>W || center.sx+right*z<0 ||
           center.sy+top*z>H || center.sy+bottom*z<0)continue;
        ctx.save();
        ctx.translate(center.sx,center.sy);
        ctx.scale(z,z);
        const water=ctx.createLinearGradient(0,top,0,bottom);
        water.addColorStop(0,"#66d4e3");
        water.addColorStop(.52,lake.color);
        water.addColorStop(1,"#076ba0");
        ctx.fillStyle=water;
        ctx.fill(shore);
        ctx.clip(shore);
        ctx.lineJoin="round";
        ctx.lineWidth=Math.min(6/z,(bottom-top)*.1);
        ctx.strokeStyle="rgba(151,241,242,.48)";
        ctx.stroke(shore);
        ctx.lineWidth=Math.min(1.8/z,(bottom-top)*.05);
        ctx.strokeStyle="rgba(236,255,255,.9)";
        ctx.stroke(shore);
        ctx.restore();

        if (!blindQuizActive && camera.zoom >= .62) {
          hints.push({...center,label:lake.name,dam:false});
        }
      }
    }

    if (topicSlug !== "akarsular") {
      geo.rivers.forEach((rv) => {
        ctx.beginPath();
        ctx.strokeStyle = isDark
          ? "rgba(56, 189, 248, 0.65)"
          : "rgba(2, 132, 199, 0.65)";
        ctx.lineWidth = 1.8;
        rv.pts.forEach(([lon, lat], idx) => {
          const p = projectGeo(lon, lat, W, H, camera);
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
      const p = projectGeo(reg.labelLon, reg.labelLat, W, H, camera);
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

  return hints;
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
    camera: inputCamera,
    animTick,
    usePhysColor,
    showHatching,
    showArcs,
    showLabels,
    blindQuizActive,
    isDark,
  } = opts;

  const hints:MapHint[]=[];
  const camera = fitCamera(inputCamera, geo, W, H);
  ctx.clearRect(0, 0, W, H);

  const layer=opts.baseLayer;
  if (!layer || layer.dirty) {
    const surface=layer?.context ?? ctx;
    if(layer) surface.clearRect(0,0,W,H);
    const labels=drawBase(surface,W,H,geo,camera,opts);
    if(layer){
      layer.labels=labels;
      layer.dirty=false;
    }
    hints.push(...labels);
  } else {
    hints.push(...layer.labels);
  }

  // 6. Ekonomi Tarama Yöntemi (Yoğun Üretim Kuşakları)
  if (
    showHatching &&
    selectedItem &&
    selectedItem.hatchZones &&
    !blindQuizActive
  ) {
    selectedItem.hatchZones.forEach((hz) => {
      const projPts = hz.pts.map(([lon, lat]) =>
        projectGeo(lon, lat, W, H, camera)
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

  // 8. Akarsu Rotaları (Akarsular konusunda — seçili akarsu en üstte)
  if (topicSlug === "akarsular") {
    const orderedRivers = [
      ...items.filter((rv) => rv.id !== selectedItem?.id),
      ...items.filter((rv) => rv.id === selectedItem?.id),
    ];

    orderedRivers.forEach((rv) => {
      if (!rv.path || rv.path.length < 2) return;
      const isSelected = selectedItem?.id === rv.id;
      const projPath = rv.path.map(([lon, lat]) => {
        return projectGeo(lon, lat, W, H, camera);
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
          const dp = projectGeo(dlon, dlat, W, H, camera);
          ctx.beginPath();
          ctx.arc(dp.sx, dp.sy, 4.5, 0, Math.PI * 2);
          ctx.fillStyle = "#f59e0b";
          ctx.fill();
          ctx.strokeStyle = "#ffffff";
          ctx.lineWidth = 1.2;
          ctx.stroke();

          hints.unshift({...dp,label:"⚡ "+damName,dam:true});
        });
      }

      if (rv.deltaCoord && !blindQuizActive) {
        const dp = projectGeo(
          rv.deltaCoord[0],
          rv.deltaCoord[1],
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

  // 9. Konu Öğeleri (Konuya Özel 3D Simgeler + Çakışmasız Etiket Yerleşimi)
  const hitNodes: HitNode[] = [];
  const orderedItems = [
    ...items.filter((it) => it.id !== selectedItem?.id),
    ...items.filter((it) => it.id === selectedItem?.id),
  ];

  const pendingLabels: {
    it: GeoItem;
    isSelected: boolean;
    lx: number;
    ly: number;
    color: string;
  }[] = [];

  const anchorSize=(point:ProjectedPoint)=>Math.max(11,Math.min(24,point.scale*12));
  const markers = orderedItems.map((it) => {
    const isSelected = selectedItem?.id === it.id;
    const itemColor = usePhysColor && it.physColor ? it.physColor : it.color;
    const anchor = projectGeo(it.lon,it.lat,W,H,camera);
    return {it,isSelected,itemColor,anchor,radius:anchorSize(anchor)+(isSelected?6:0)};
  });

  const visible=markers.filter(({anchor:{sx,sy}})=>sx>=-24 && sy>=-24 && sx<=W+24 && sy<=H+24);
  const targets=showArcs && selectedItem && !blindQuizActive
    ? relatedCenters(topicSlug,selectedItem,opts.catalog??items,opts.leader) : [];
  // Keep the selected point at its geographic position. Move only conflicting neighbours.
  if(!blindQuizActive){
    const chosen=visible.find(i=>i.isSelected) ?? visible[0];
    if(chosen){
      const placed=[chosen];
      for(const node of visible.filter(i=>i!==chosen)){
        const {sx,sy}=node.anchor;
        const linked=targets.some(target=>target.itemId===node.it.id);
        const pad=node.radius+2;
        const free=(x:number,y:number)=>{
          for(const other of placed){
            const distance=node.radius+other.radius+(linked && other.isSelected?15:3);
            const dx=x-other.anchor.sx;
            if(Math.abs(dx)>=distance)continue;
            const dy=y-other.anchor.sy;
            if(dx*dx+dy*dy<distance*distance)return false;
          }
          return true;
        };
        if(!free(sx,sy)){
          search: for(let r=2*node.radius+4;r<=Math.max(W,H);r+=6)for(const {dx,dy} of markerDirections){
            const x=sx+r*dx,y=sy+r*dy;
            if(x<pad||y<pad||x>W-pad||y>H-pad||!free(x,y))continue;
            if(!linked){
              ctx.save();ctx.beginPath();ctx.moveTo(sx,sy);ctx.lineTo(x,y);
              ctx.lineWidth=1.4;ctx.strokeStyle=isDark?"#fff":"#102c3c";ctx.stroke();ctx.restore();
            }
            node.anchor={...node.anchor,sx:x,sy:y};
            break search;
          }
        }
        placed.push(node);
      }
    }
  }
  const destinations:{x:number;y:number;name:string;id?:string;pad:number}[]=[];
  if(showArcs && selectedItem && !blindQuizActive){
    const main=projectGeo(selectedItem.lon,selectedItem.lat,W,H,camera);

    ctx.save();
    for(const target of targets){
      const marker=visible.find(v=>v.it.id===target.itemId);
      const {sx:x,sy:y}=marker?.anchor??projectGeo(target.lon,target.lat,W,H,camera);
      if(x<0 || y<0 || x>W || y>H)continue;
      const dx=x-main.sx,dy=y-main.sy,len=Math.hypot(dx,dy);
      if(len<1)continue;
      const pad=marker?anchorSize(marker.anchor)+2:4;
      destinations.push({x,y,name:(target.facility?"⚡ ":"")+target.name,id:target.itemId,pad});
      const start=anchorSize(main)+6, end=len-pad;
      ctx.save();
      ctx.translate(main.sx,main.sy);
      ctx.rotate(Math.atan2(dy,dx));
      if(end>start+1){
        const head=Math.min(9,end-start);
        ctx.beginPath();
        ctx.moveTo(start,0);
        ctx.lineTo(end-head/2,0);
        ctx.lineWidth=4;ctx.strokeStyle="#092436";ctx.stroke();
        ctx.setLineDash([5,3]);ctx.lineWidth=2;ctx.strokeStyle="#67f6ff";ctx.stroke();ctx.setLineDash([]);
        ctx.beginPath();ctx.moveTo(end,0);ctx.lineTo(end-head,-4);ctx.lineTo(end-head,4);ctx.closePath();
        ctx.strokeStyle="#092436";ctx.stroke();ctx.fillStyle="#67f6ff";ctx.fill();
      }
      if(!marker){
        ctx.beginPath();ctx.arc(len,0,4,0,Math.PI*2);ctx.fillStyle="#67f6ff";ctx.fill();
        ctx.strokeStyle="#092436";ctx.stroke();
      }
      ctx.restore();
    }
    ctx.restore();
  }
  visible.forEach(({it,isSelected,itemColor,anchor})=>{
    const {sx,sy}=anchor;
    const r=blindQuizActive ? 7 : anchorSize(anchor) + (isSelected?6:0);
    ctx.save();
    ctx.beginPath();
    ctx.arc(sx,sy,r,0,2*Math.PI);
    ctx.fillStyle=blindQuizActive?"#124559":isSelected?"#ecfdf5":"#102c3c";
    ctx.fill();
    ctx.strokeStyle=blindQuizActive?"white":isSelected?"#41ffbd":it.color;
    ctx.lineWidth=blindQuizActive?1:isSelected?3:2;
    ctx.stroke();
    if(!blindQuizActive && topicSlug==="ekonomi" && it.icon){
      ctx.font = (r*1.34)+'px "Segoe UI Emoji", sans-serif';
      ctx.textBaseline="middle";
      ctx.textAlign="center";
      ctx.fillText(itemSymbol(it),sx,sy,r*1.8);
    } else if(!blindQuizActive){
      ctx.clip();
      const image=modelImage(modelKind(topicSlug,it),0.45,0.85);
      ctx.drawImage(image,sx-r,sy-r,2*r,2*r);
    }
    ctx.restore();
    const hitAnchor = anchor;
    hitNodes.push({
      item: it,
      sx: hitAnchor.sx,
      sy: hitAnchor.sy,
      hitR: Math.max(17, r * 1.45),
    });

    if (showLabels && !blindQuizActive) {
      pendingLabels.push({
        it,
        isSelected,
        lx: hitAnchor.sx,
        ly: hitAnchor.sy - r - 8,
        color: itemColor,
      });
    }
  });

  // Çakışma Önleyici Etiket Çizimi (Seçili öğe her zaman öncelikli)
  const placedBoxes: { x1: number; y1: number; x2: number; y2: number }[] = [];
  const arrowPath: {x:number;y:number}[]=[];
  const mineral=selectedItem && mineralName(topicSlug,selectedItem);
  if (mineral && selectedItem && !blindQuizActive && showLabels) {
    const {sx,sy}=projectGeo(selectedItem.lon,selectedItem.lat,W,H,camera);
    const city=province(selectedItem);
    ctx.save();
    ctx.font="bold 12px Arial";
    const half=ctx.measureText(city).width/2+10;
    const x=Math.max(half+2,Math.min(W-half-2,sx));
    const shift=[-42,42,-68,68].find(d=>sy+d>13 && sy+d<H-13 &&
      destinations.every(t=>Math.abs(t.x-x)>half+5 || Math.abs(t.y-sy-d)>16));
    if(shift!==undefined && sx>=0 && sx<=W && sy>=0 && sy<=H){
      const y=sy+shift;
      ctx.beginPath();ctx.roundRect(x-half,y-11,2*half,22,9);
      ctx.fillStyle="#0f172a";ctx.fill();
      ctx.strokeStyle="#fde047";ctx.lineWidth=1.5;ctx.stroke();
      ctx.textAlign="center";ctx.textBaseline="middle";
      ctx.fillStyle="#fde047";ctx.fillText(city,x,y);
      placedBoxes.push({x1:x-half,x2:x+half,y1:y-11,y2:y+11});
    }
    ctx.restore();
  }
  if (opts.leader && selectedItem && !blindQuizActive) {
    const {city,lon,lat}=opts.leader;
    const {sx:x,sy:y}=projectGeo(lon,lat,W,H,camera);
    const origin=projectGeo(selectedItem.lon,selectedItem.lat,W,H,camera);
    if(x>=0 && x<=W && y>=0 && y<=H){
      ctx.save();
      ctx.font="bold 12px Arial";
      const label="1. "+city;
      const half=ctx.measureText(label).width/2+10;
      const cx=Math.max(half+2,Math.min(W-half-2,x));
      const offsets=[-40,40,-68,68,-96,96];
      const offset=offsets.find(d=>y+d>13 && y+d<H-13 && !hitNodes.some(n=>
        Math.abs(n.sx-cx)<half+n.hitR && Math.abs(n.sy-y-d)<13+n.hitR
      )) ?? (y>55?-40:40);
      const cy=y+offset;
      const nearby=Math.hypot(origin.sx-x,origin.sy-y)<45;
      const ax=nearby?cx:origin.sx, ay=nearby?cy:origin.sy;
      const angle=Math.atan2(y-ay,x-ax);
      const length=Math.hypot(x-ax,y-ay);
      // Keep text off the dashed guide, including its arrowhead.
      for(let d=0;d<length;d+=6) arrowPath.push({x:x-d*Math.cos(angle),y:y-d*Math.sin(angle)});
      ctx.save();
      ctx.translate(x,y);
      ctx.rotate(angle);
      ctx.beginPath();
      ctx.moveTo(-length+(nearby?10:15),0);
      ctx.lineTo(-10,0);
      ctx.strokeStyle="#0f172a";
      ctx.lineWidth=5;
      ctx.stroke();
      ctx.strokeStyle="#fde047";
      ctx.setLineDash([6,4]);
      ctx.lineWidth=2.5;
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.beginPath();
      ctx.moveTo(-2,0);
      ctx.lineTo(-13,6);
      ctx.lineTo(-13,-6);
      ctx.closePath();
      ctx.strokeStyle="#0f172a";
      ctx.stroke();
      ctx.fillStyle="#fde047";
      ctx.fill();
      ctx.restore();
      ctx.fillStyle="#0f172a";
      ctx.beginPath();
      ctx.roundRect(cx-half,cy-11,2*half,22,9);
      ctx.fill();
      ctx.strokeStyle="#fde047";
      ctx.lineWidth=1.5;
      ctx.stroke();
      ctx.textAlign="center";
      ctx.textBaseline="middle";
      ctx.fillStyle="#fde047";
      ctx.fillText(label,cx,cy);
      ctx.restore();
      placedBoxes.push({x1:cx-half,x2:cx+half,y1:cy-11,y2:cy+11});
    }
  }
  if(showLabels){
    ctx.save();
    ctx.font="bold 11px Arial";
    ctx.textAlign="center";ctx.textBaseline="middle";
    for(const t of destinations){
      const half=ctx.measureText(t.name).width/2+6;
      if(half>W/2-3)continue;
      search: for(let extra=0;extra<=72;extra+=12)for(const sign of [1,-1])for(const shift of [0,-half,half]){
        const x=Math.min(W-half-2,Math.max(half+2,t.x+shift));
        const y=t.y+sign*(t.pad+12+extra);
        if(y<11||y>H-11)continue;
        if(placedBoxes.some(b=>x-half<b.x2+2&&x+half>b.x1-2&&y-10<b.y2&&y+10>b.y1))continue;
        if(hitNodes.some(n=>Math.abs(x-n.sx)<half+n.hitR*.78&&Math.abs(y-n.sy)<9+n.hitR*.78))continue;
        if(destinations.some(d=>Math.abs(x-d.x)<half+4&&Math.abs(y-d.y)<14))continue;
        if(arrowPath.some(p=>Math.abs(x-p.x)<half+3&&Math.abs(y-p.y)<11))continue;
        ctx.beginPath();ctx.moveTo(t.x,t.y+sign*t.pad);ctx.lineTo(x,y);
        ctx.strokeStyle="#08354a";ctx.lineWidth=1.5;ctx.stroke();
        ctx.beginPath();ctx.roundRect(x-half,y-9,half*2,18,5);
        ctx.fillStyle="#082a3b";ctx.fill();ctx.strokeStyle="#67f6ff";ctx.lineWidth=1;ctx.stroke();
        ctx.fillStyle="#d6ffff";ctx.fillText(t.name,x,y);
        placedBoxes.push({x1:x-half,x2:x+half,y1:y-9,y2:y+9});
        break search;
      }
    }
    ctx.restore();
  }
  const labelOrder = [
    ...pendingLabels.filter((l) => l.isSelected),
    ...pendingLabels.filter((l) => !l.isSelected),
  ];

  labelOrder.forEach(({ it, isSelected, lx, ly, color }) => {
    if (!isSelected && placedBoxes.length >= Math.max(3, Math.floor(W / 85))) return;
    if(destinations.some(d=>d.id===it.id))return;
    let shortName = it.name.split(" (")[0];
    if(isSelected && mineral)shortName=mineral;
    ctx.font = (isSelected ? "800 12px" : "600 11px") + " system-ui, sans-serif";
    while(shortName.length>3 && ctx.measureText(shortName).width>W-24)shortName=shortName.slice(0,-2)+"…";
    const tw = ctx.measureText(shortName).width;
    const originX=lx,originY=ly;
    const node=hitNodes.find(n=>n.item.id===it.id)!;
    const positions=[[lx,ly-3],[lx,node.sy+node.hitR+13],[lx+tw/2+node.hitR+8,node.sy+4],[lx-tw/2-node.hitR-8,node.sy+4]];
    if(isSelected)for(let offset=18;offset<=120;offset+=18)positions.push([lx,ly-offset],[lx,node.sy+node.hitR+offset]);
    let box:typeof placedBoxes[number]|undefined;
    for(const [x,y] of positions){
      lx=Math.max(tw/2+7,Math.min(W-tw/2-7,x));ly=y;
      const b={x1:lx-tw/2-5,y1:ly-12,x2:lx+tw/2+5,y2:ly+4};
      if(arrowPath.some(p=>p.x>b.x1-4 && p.x<b.x2+4 && p.y>b.y1-4 && p.y<b.y2+4))continue;
      if(b.y1<1||b.y2>H-1||placedBoxes.some(a=>b.x1<a.x2+4&&b.x2>a.x1-4&&b.y1<a.y2+3&&b.y2>a.y1-3))continue;
      if(hitNodes.some(n=>Math.hypot(Math.max(0,Math.abs(n.sx-lx)-tw/2-5),Math.max(0,Math.abs(n.sy-ly+4)-8))<n.hitR*.76+2))continue;
      box=b;break;
    }
    if(!box)return;
    if(Math.hypot(originX-lx,originY-ly)>12){
      ctx.beginPath();ctx.moveTo(node.sx,node.sy);ctx.lineTo(lx,ly-4);ctx.strokeStyle=color;ctx.lineWidth=1;ctx.stroke();
    }
    placedBoxes.push(box);

    ctx.fillStyle = isSelected
      ? "rgba(5, 150, 105, 0.96)"
      : "rgba(15, 23, 42, 0.88)";
    ctx.fillRect(box.x1, box.y1, box.x2 - box.x1, box.y2 - box.y1);
    ctx.strokeStyle = isSelected ? "#ffffff" : color;
    ctx.lineWidth = isSelected ? 1.5 : 1;
    ctx.strokeRect(box.x1, box.y1, box.x2 - box.x1, box.y2 - box.y1);

    ctx.fillStyle = "#ffffff";
    ctx.textAlign = "center";
    ctx.fillText(shortName, lx, ly);
  });

  // Reference labels yield to study markers and their names.
  if(showLabels) for(const {sx,sy,label,dam} of hints){
    ctx.font=dam?"700 9.5px system-ui, sans-serif":"italic 600 11px system-ui, sans-serif";
    const half=ctx.measureText(label).width/2+4;
    for(const y of dam ? [sy+17,sy-8,sy+32,sy-23] : [sy+4,sy-13,sy+21,sy-30,sy+38]){
      const box={x1:sx-half,x2:sx+half,y1:y-11,y2:y+4};
      if(box.x1<0||box.x2>W||box.y1<0||box.y2>H)continue;
      if(placedBoxes.some(a=>box.x1<a.x2+2&&box.x2>a.x1-2&&box.y1<a.y2+2&&box.y2>a.y1-2))continue;
      if(hitNodes.some(n=>Math.hypot(Math.max(0,Math.abs(n.sx-sx)-half),Math.max(0,Math.abs(n.sy-y+4)-8))<n.hitR))continue;
      placedBoxes.push(box);
      ctx.save();
      ctx.textAlign="center";
      if(dam){
        ctx.fillStyle="rgba(15,23,42,.85)";
        ctx.fillRect(box.x1,box.y1,half*2,15);
        ctx.fillStyle="#fde047";
      } else {
        ctx.lineJoin="round";
        ctx.lineWidth=3;
        ctx.strokeStyle="rgba(248,253,255,.94)";
        ctx.strokeText(label,sx,y);
        ctx.fillStyle="#073d59";
      }
      ctx.fillText(label,sx,y);
      ctx.restore();
      break;
    }
  }
  return hitNodes;
}
