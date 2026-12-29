import type { GeoItem, GeoTopicSlug } from "./types";

export const headings: Record<GeoTopicSlug, string> = {
  daglar: "Dağ oluşumu",
  akarsular: "Havza",
  goller: "Göl oluşumu",
  ekonomi: "Ürün grubu",
  madenler: "Maden türü",
  orman: "Bitki örtüsü",
  enerjikayn: "Enerji kaynağı",
  ovalar: "Ova oluşumu",
  platolar: "Plato oluşumu",
};
export const waterOf = (item: GeoItem) =>
  item.details.find((d) => d.label === "Su Özelliği")?.value;
export const cleanSearch = (text: string) =>
  text
    .toLocaleLowerCase("tr-TR")
    .normalize("NFD")
    .replace(/[\p{M}\s’'-]/gu, "")
    .replaceAll("ı", "i");
export function matchesItem(
  it: GeoItem,
  query: string,
  category: string,
  region: string,
  water: string,
) {
  if (category !== "ALL" && it.category !== category) return false;
  if (region !== "ALL" && !it.region.includes(region)) return false;
  if (water !== "ALL" && waterOf(it) !== water) return false;
  const q = cleanSearch(query);
  return (
    !q ||
    [
      it.name,
      it.locationText,
      it.region,
      it.badge,
      it.category,
      ...it.tags,
      ...(it.leaders ?? []).flatMap((v) => [v.metric, v.city, v.region]),
      ...it.details.map((d) => d.value),
    ].some((v) => cleanSearch(v).includes(q))
  );
}
export function itemSymbol(it: GeoItem) {
  if (it.id === "arpa") return "🌱";
  if (it.id === "kanola_susam") return "🟡";
  return it.icon || "◆";
}
