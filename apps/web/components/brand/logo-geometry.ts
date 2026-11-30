/**
 * Doomarket mark geometry (1024 x 1024 viewBox). Single source for the inline
 * React mark and the server-rendered OG image. Keep public/logo.svg and
 * app/icon.svg in sync when changing these.
 */
export const LOGO_VIEWBOX = "0 0 1024 1024";

/** Hood + spikes + cloak silhouette. */
export const SILHOUETTE =
  "M341 255A180 180 0 0 1 683 255L790 240L706 345L724 450L790 540L830 650L770 740L680 790L630 812L612 868L580 838L512 905L444 838L412 868L394 812L344 790L254 740L194 650L234 540L300 450L318 345L234 240Z";

/** Darker (#0A0A0A) angular facets: forehead chevron, mask band, shoulder folds, chest V. */
export const DARK_FACETS = [
  "M400 200L512 318L624 200L586 200L512 278L438 200Z",
  "M336 472L392 398L632 398L688 472L640 556L384 556Z",
  "M724 470L830 650L700 620Z",
  "M300 470L194 650L324 620Z",
  "M452 600L512 720L572 600L548 600L512 672L476 600Z",
];

/** Slightly lighter planes on the lower cloak for depth. */
export const LIGHT_FACETS = ["M700 620L830 650L770 740L680 790Z", "M324 620L194 650L254 740L344 790Z"];

/** Crescent eye slit: thin tips, thicker at the bottom middle. */
export const EYE = "M376 448Q512 546 648 448Q512 490 376 448Z";

export const COLORS = {
  base: "#161616",
  dark: "#0A0A0A",
  light: "#1F1F1F",
  eyeA: "#7C3AED",
  eyeB: "#A855F7",
  glow: "rgba(124,58,237,0.6)",
};

/** Standalone SVG markup (used for the OG image / PNG generation). */
export function logoSvgString(opts: { outline?: string } = {}): string {
  const outline = opts.outline
    ? `<path d="${SILHOUETTE}" fill="none" stroke="${opts.outline}" stroke-width="14" stroke-linejoin="round"/>`
    : "";
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${LOGO_VIEWBOX}"><defs><linearGradient id="e" x1="376" y1="0" x2="648" y2="0" gradientUnits="userSpaceOnUse"><stop offset="0" stop-color="${COLORS.eyeA}"/><stop offset="0.5" stop-color="${COLORS.eyeB}"/><stop offset="1" stop-color="${COLORS.eyeA}"/></linearGradient><filter id="g" x="-50%" y="-200%" width="200%" height="500%"><feGaussianBlur stdDeviation="18"/></filter><filter id="g2" x="-50%" y="-200%" width="200%" height="500%"><feGaussianBlur stdDeviation="6"/></filter></defs>${outline}<path d="${SILHOUETTE}" fill="${COLORS.base}"/>${LIGHT_FACETS.map((d) => `<path d="${d}" fill="${COLORS.light}"/>`).join("")}${DARK_FACETS.map((d) => `<path d="${d}" fill="${COLORS.dark}"/>`).join("")}<path d="${EYE}" fill="${COLORS.glow}" filter="url(#g)"/><path d="${EYE}" fill="${COLORS.eyeB}" opacity="0.7" filter="url(#g2)"/><path d="${EYE}" fill="url(#e)"/></svg>`;
}
