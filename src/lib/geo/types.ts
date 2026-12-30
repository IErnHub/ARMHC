export type GeoTopicSlug =
  | "ekonomi"
  | "daglar"
  | "akarsular"
  | "goller"
  | "ovalar"
  | "platolar"
  | "madenler"
  | "enerjikayn"
  | "orman";

export interface GeoItemDetail {
  label: string;
  value: string;
}

export interface GeoItemLink {
  title: string;
  url: string;
}

export interface HatchZone {
  label?: string;
  type: "primary" | "secondary" | "exception" | "forbidden" | string;
  pts: [number, number][];
}

export interface SecondaryCity {
  name: string;
  lat: number;
  lon: number;
}

export interface SecondaryPoint {
  name: string;
  lat: number;
  lon: number;
}

export interface ProductionLeader {
  year: number;
  metric: string;
  city: string;
  lon: number;
  lat: number;
  value: string;
  region: string;
  regionalValue: string;
  method: string;
  source: string;
}

export interface GeoItem {
  leaders?: ProductionLeader[];
  id: string;
  name: string;
  icon: string | null;
  category: string;
  badge: string;
  region: string;
  locationText: string;
  lat: number;
  lon: number;
  elev: number;
  physColor: string | null;
  color: string;
  tags: string[];
  exceptionNote: string | null;
  kpssNote: string;
  details: GeoItemDetail[];
  links: GeoItemLink[];
  path: [number, number, number?][] | null;
  deltaCoord: [number, number] | null;
  damCoords: [number, number, string][] | null;
  secondaryCities: SecondaryCity[] | null;
  hatchZones: HatchZone[] | null;
  secondaryPoint: SecondaryPoint | null;
}

export interface GeoQuizQuestion {
  id: string;
  question: string;
  options: string[];
  answer: number;
  itemId: string;
  explanation: string;
}

export interface GeoTopicData {
  slug: GeoTopicSlug;
  title: string;
  subtitle: string;
  badge: string;
  accent: string;
  items: GeoItem[];
  quizzes: GeoQuizQuestion[];
}

export interface GeoTopicSummary {
  slug: GeoTopicSlug;
  title: string;
  subtitle: string;
  badge: string;
  accent: string;
  itemCount: number;
  quizCount: number;
}

export interface RegionGeo {
  id: string;
  name: string;
  shortName: string;
  labelLon: number;
  labelLat: number;
  elev: number;
  fillColor: string;
  strokeColor: string;
  physFill: string;
  polygons: [number, number][][];
}

export interface LakeGeo {
  labelPoint: [number, number];
  name: string;
  elev: number;
  color: string;
  pts: [number, number][];
}

export interface RiverGeo {
  name: string;
  pts: [number, number][];
}

export interface TurkeyGeoData {
  regions: RegionGeo[];
  lakes: LakeGeo[];
  rivers: RiverGeo[];
}
