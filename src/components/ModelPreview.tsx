"use client";

import { useEffect, useRef, useState } from "react";
import { modelImage, modelKind } from "@/lib/geo/models";
import type { GeoItem, GeoTopicSlug } from "@/lib/geo/types";

export function ModelPreview({
  topic,
  item,
  compact = false,
}: {
  topic: GeoTopicSlug;
  item: GeoItem;
  compact?: boolean;
}) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const [degrees, setDegrees] = useState(25);
  const kind = modelKind(topic, item);
  const size = compact ? 80 : 360;
  useEffect(() => {
    const ctx = canvas.current?.getContext("2d");
    if (!ctx) return;
    const card = canvas.current?.closest("details");
    if (!compact && card && !card.open) {
      const render = () => {
        if (card.open)
          ctx.drawImage(
            modelImage(kind, (degrees * Math.PI) / 180, 0.52, true),
            0,
            0,
          );
      };
      card.addEventListener("toggle", render);
      return () => card.removeEventListener("toggle", render);
    }
    const frame = requestAnimationFrame(() => {
      ctx.clearRect(0, 0, size, size);
      ctx.drawImage(
        modelImage(kind, (degrees * Math.PI) / 180, 0.52, !compact),
        0,
        0,
      );
    });
    return () => cancelAnimationFrame(frame);
  }, [kind, degrees, compact, size]);
  const drawing = (
    <canvas
      ref={canvas}
      width={size}
      height={size}
      aria-hidden={compact}
      aria-label={compact ? undefined : item.name + " için temsili model"}
      className={
        compact
          ? "h-14 w-14 shrink-0 rounded-xl bg-slate-800 sm:h-20 sm:w-20"
          : "h-48 w-48 drop-shadow-xl"
      }
    />
  );
  if (compact) return drawing;
  return (
    <div className="flex flex-wrap items-center justify-evenly gap-3 rounded-2xl bg-gradient-to-br from-slate-900 to-teal-900 p-4 text-white">
      {drawing}
      <div className="w-full max-w-xs">
        <p className="text-xs font-semibold tracking-wide text-teal-200">
          Temsili 3B model
        </p>
        <h3 className="mt-1 font-bold">{item.category}</h3>
        <label className="mt-4 block text-sm">
          Modeli döndür · {degrees}°
          <input
            className="block h-11 w-full accent-emerald-400"
            type="range"
            min="0"
            max="360"
            step="5"
            value={degrees}
            onChange={(e) => setDegrees(Number(e.target.value))}
          />
        </label>
      </div>
    </div>
  );
}
