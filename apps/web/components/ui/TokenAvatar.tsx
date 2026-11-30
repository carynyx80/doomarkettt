"use client";

import { useState } from "react";
import { cn } from "@/lib/cn";

function hash(s: string): number {
  let h = 0;
  for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) | 0;
  return Math.abs(h);
}

/** Token image, or a deterministic purple-ish gradient with the ticker initials. */
export function TokenAvatar({ src, ticker, size = 40, className }: { src?: string | null; ticker: string; size?: number; className?: string }) {
  const [failed, setFailed] = useState(false);
  const h = hash(ticker || "?");
  const a = 250 + (h % 50);
  const b = (a + 40 + (h % 80)) % 360;
  const style = { width: size, height: size };
  if (src && !failed) {
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img
        src={src}
        alt={ticker}
        width={size}
        height={size}
        loading="lazy"
        onError={() => setFailed(true)}
        className={cn("shrink-0 rounded-xl object-cover", className)}
        style={style}
      />
    );
  }
  return (
    <div
      aria-label={ticker}
      className={cn("flex shrink-0 items-center justify-center rounded-xl font-display font-bold text-white", className)}
      style={{ ...style, fontSize: size * 0.32, background: `linear-gradient(135deg, hsl(${a} 80% 55%), hsl(${b} 75% 35%))` }}
    >
      {(ticker || "?").replace(/^\$/, "").slice(0, 2).toUpperCase()}
    </div>
  );
}
