import { headings, waterOf, itemSymbol } from "@/lib/geo/catalog";
import type { GeoItem, GeoTopicData } from "@/lib/geo/types";

function Chips({
  label,
  choices,
  colors,
  value,
  change,
}: {
  label: string;
  choices: string[];
  colors?: Map<string, string>;
  value: string;
  change: (v: string) => void;
}) {
  return (
    <fieldset className="catalog-section">
      <legend>{label}</legend>
      <div className="catalog-grid">
        {["ALL", ...choices].map((v) => (
          <button
            type="button"
            key={v}
            aria-pressed={v === value}
            onClick={() => change(v)}
          >
            {colors?.has(v) && (
              <i
                aria-hidden="true"
                className="mr-1.5 inline-block size-2 rounded-full"
                style={{ backgroundColor: colors.get(v) }}
              />
            )}
            {v === "ALL" ? "Tümü" : v}
          </button>
        ))}
      </div>
    </fieldset>
  );
}

interface Props {
  topic: GeoTopicData;
  items: GeoItem[];
  selected?: string;
  blind: boolean;
  regions: string[];
  query: string;
  category: string;
  region: string;
  water: string;
  change: (
    key: "query" | "category" | "region" | "water",
    value: string,
  ) => void;
  reset: () => void;
  choose: (item: GeoItem) => void;
  children: React.ReactNode;
}
export function MapCatalog({
  topic,
  items,
  selected,
  blind,
  regions,
  query,
  category,
  region,
  water,
  change,
  reset,
  choose,
  children,
}: Props) {
  const lakes = topic.slug === "goller";
  const active = selected || query || [category, region, water].some((v) => v !== "ALL");
  return (
    <div className="catalog">
      <div className="catalog-title">
        <strong>Ara ve seç</strong>
        <button disabled={!active} onClick={reset}>
          Temizle
        </button>
      </div>
      <input
        type="search"
        aria-label="Haritada ara"
        placeholder={
          lakes ? "Göl, il veya gideğen ara" : "Ad, il veya bölge ara"
        }
        value={query}
        onChange={(e) => change("query", e.target.value)}
      />
      <p className="catalog-count" role="status">
        {items.length} / {topic.items.length} sonuç
      </p>
      {!items.length ? (
        <p>Sonuç bulunamadı. Filtreleri temizleyerek yeniden dene.</p>
      ) : blind ? (
        <p>Dilsiz haritada hedefi haritadan seç.</p>
      ) : (
        <div className="catalog-list" aria-label="Harita öğeleri" role="group">
          {items.map((it) => (
            <button
              key={it.id}
              aria-pressed={selected === it.id}
              onClick={() => choose(it)}
            >
              <span
                aria-hidden="true"
                style={{ borderBottom: "3px solid " + it.color }}
              >
                {itemSymbol(it)}
              </span>
              <strong>{it.name}</strong>
              <small>{lakes ? waterOf(it) : it.category}</small>
            </button>
          ))}
        </div>
      )}
      <Chips
        label={headings[topic.slug]}
        colors={new Map(topic.items.map((i) => [i.category, i.color]))}
        choices={[...new Set(topic.items.map((i) => i.category))]}
        value={category}
        change={(v) => change("category", v)}
      />
      {lakes && (
        <Chips
          label="Su özelliği"
          choices={[
            ...new Set(
              topic.items.map(waterOf).filter((s): s is string => !!s),
            ),
          ]}
          value={water}
          change={(v) => change("water", v)}
        />
      )}
      <details open={region !== "ALL" || undefined}>
        <summary>Bölge · {region === "ALL" ? "Tümü" : region}</summary>
        <Chips
          label="Coğrafi bölge"
          choices={regions}
          value={region}
          change={(v) => change("region", v)}
        />
      </details>
      <details>
        <summary>Harita katmanları</summary>
        {children}
      </details>
    </div>
  );
}
