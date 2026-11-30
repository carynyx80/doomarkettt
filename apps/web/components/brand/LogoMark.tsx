import { useId } from "react";
import { cn } from "@/lib/cn";
import { COLORS, DARK_FACETS, EYE, LIGHT_FACETS, LOGO_VIEWBOX, SILHOUETTE } from "./logo-geometry";

type Props = {
  /** Pixel size (width = height). Ignored if className sets h-/w-. */
  size?: number;
  className?: string;
  /**
   * "plain": the bare black mark (white/light backgrounds).
   * "tile": the mark on a #141217 rounded tile with a faint purple edge, so the
   *         black hood stays visible on the dark app (#0A0A0B).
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
      </defs>
      {tile ? (
        <>
          <rect x="16" y="16" width="992" height="992" rx="260" fill="#141217" stroke="rgba(167,139,250,0.28)" strokeWidth="24" />
          <ellipse cx="512" cy="500" rx="300" ry="200" fill="rgba(124,58,237,0.10)" />
          <g transform="translate(512 525) scale(0.8) translate(-512 -518)">{mark}</g>
        </>
      ) : (
        mark
      )}
    </svg>
  );
}
