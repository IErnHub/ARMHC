"use client";

import { useEffect, useState } from "react";

export type Feedback = {
  id: number;
  title: string;
  subtitle: string;
  gain?: number;
  tone: "xp" | "badge" | "error" | "info";
};

const paths = {
  xp: "M5 12l4.5 4.5L19 7",
  badge:
    "M12 3l2.8 5.7 6.2.9-4.5 4.4 1.1 6.2L12 17.3l-5.6 2.9L7.5 14 3 9.6l6.2-.9Z",
  error: "M12 5v9m0 4v1",
  info: "M12 10v9m0-14v1",
};

export function StudyNotice({
  message,
  dismiss,
}: {
  message: Feedback;
  dismiss: () => void;
}) {
  const { title, subtitle, gain, tone } = message;
  const [hover, setHover] = useState(false);
  const [focused, setFocused] = useState(false);
  const duration = tone === "error" || tone === "badge" ? 6500 : 3200;
  useEffect(() => {
    if (hover || focused) return;
    const timer = window.setTimeout(dismiss, duration);
    return () => window.clearTimeout(timer);
  }, [duration, hover, focused, dismiss]);

  return (
    <div
      className={`study-notice ${tone === "badge" ? "award-toast" : ""}`}
      data-tone={tone}
      onPointerEnter={(e) => {
        if (e.pointerType === "mouse") setHover(true);
      }}
      onPointerLeave={() => setHover(false)}
      onFocus={() => setFocused(true)}
      onBlur={() => setFocused(false)}
      onKeyDown={(e) => {
        if (e.key === "Escape") dismiss();
      }}
    >
      <svg
        className="notice-symbol"
        width="38"
        height="38"
        viewBox="0 0 24 24"
        aria-hidden="true"
        fill="none"
        stroke="currentColor"
        strokeWidth="2.4"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <path d={paths[tone]} />
      </svg>
      <div className="notice-copy">
        <div className="notice-title">{title}</div>
        <div>{subtitle}</div>
      </div>
      {!!gain && (
        <b className="notice-gain">
          +{gain} XP<span className="sr-only"> Kazanıldı</span>
        </b>
      )}
      <button
        type="button"
        className="notice-dismiss"
        aria-label="Bildirimi kapat"
        onClick={dismiss}
      >
        ×
      </button>
    </div>
  );
}
