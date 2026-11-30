import { useId } from "react";
import { cn } from "@/lib/cn";
import { COLORS, DARK_FACETS, EYE, LIGHT_FACETS, LOGO_VIEWBOX, SILHOUETTE } from "./logo-geometry";

type Props = {
  /** Pixel size (width = height). Ignored if className sets h-/w-. */
  size?: number;
  className?: string;
  /**
   * "plain": the bare black mark (white/light backgrounds).
   * "tile": the mark on a lighter (#221e2b -> #17141d) rounded tile with a purple
   *         ring, inner glow behind the hood and a light rim stroke around the
   *         silhouette, so the black hood + purple eye read on the dark app
   *         (#0A0A0B) even at 28-40px.
   */
  variant?: "plain" | "tile";
  title?: string;
};

export function LogoMark({ size = 32, className, variant = "plain", title }: Props) {
  const uid = useId().replace(/[^a-zA-Z0-9_-]/g, "");
  const eyeId = `dm-eye-${uid}`;
  const glowId = `dm-glow-${uid}`;
  const glow2Id = `dm-glow2-${uid}`;
  const tile = variant === "tile";
  const tileBgId = `dm-tilebg-${uid}`;
  const haloId = `dm-halo-${uid}`;

  const mark = (
    <>
      <path d={SILHOUETTE} fill={COLORS.base} />
      {LIGHT_FACETS.map((d) => (
        <path key={d} d={d} fill={COLORS.light} />
      ))}
      {DARK_FACETS.map((d) => (
        <path key={d} d={d} fill={COLORS.dark} />
      ))}
      <path d={EYE} fill={COLORS.glow} filter={`url(#${glowId})`} />
      <path d={EYE} fill={COLORS.eyeB} opacity={0.7} filter={`url(#${glow2Id})`} />
      <path d={EYE} fill={`url(#${eyeId})`} />
    </>
  );

  return (
    <svg
      viewBox={LOGO_VIEWBOX}
      width={size}
      height={size}
      className={cn("shrink-0", className)}
      role={title ? "img" : undefined}
      aria-hidden={title ? undefined : true}
      aria-label={title}
    >
      <defs>
        <linearGradient id={eyeId} x1="376" y1="0" x2="648" y2="0" gradientUnits="userSpaceOnUse">
          <stop offset="0" stopColor={COLORS.eyeA} />
          <stop offset="0.5" stopColor={COLORS.eyeB} />
          <stop offset="1" stopColor={COLORS.eyeA} />
        </linearGradient>
        <filter id={glowId} x="-50%" y="-200%" width="200%" height="500%">
          <feGaussianBlur stdDeviation="18" />
        </filter>
        <filter id={glow2Id} x="-50%" y="-200%" width="200%" height="500%">
          <feGaussianBlur stdDeviation="6" />
        </filter>
        {tile && (
          <>
            <linearGradient id={tileBgId} x1="0" y1="0" x2="0" y2="1024" gradientUnits="userSpaceOnUse">
              <stop offset="0" stopColor="#262130" />
              <stop offset="1" stopColor="#16131c" />
            </linearGradient>
            <radialGradient id={haloId} cx="512" cy="470" r="420" gradientUnits="userSpaceOnUse">
              <stop offset="0" stopColor="rgba(139,92,246,0.42)" />
              <stop offset="0.55" stopColor="rgba(124,58,237,0.14)" />
              <stop offset="1" stopColor="rgba(124,58,237,0)" />
            </radialGradient>
          </>
        )}
      </defs>
      {tile ? (
        <>
          <rect x="20" y="20" width="984" height="984" rx="256" fill={`url(#${tileBgId})`} stroke="rgba(167,139,250,0.55)" strokeWidth="32" />
          <rect x="20" y="20" width="984" height="984" rx="256" fill={`url(#${haloId})`} />
          <g transform="translate(512 528) scale(0.8) translate(-512 -518)">
            {/* light rim so the black silhouette separates from the tile */}
            <path d={SILHOUETTE} fill="none" stroke="#635a7a" strokeWidth="56" strokeLinejoin="round" />
            {mark}
          </g>
        </>
      ) : (
        mark
      )}
    </svg>
  );
}
