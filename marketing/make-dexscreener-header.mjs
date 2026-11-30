// Renders the DexScreener header: 1500x500 (3:1). Usage: node marketing/make-dexscreener-header.mjs
import { readFileSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";
const require = createRequire(import.meta.url);
const sharp = require(fileURLToPath(new URL("../node_modules/.pnpm/sharp@0.33.5/node_modules/sharp", import.meta.url)));

const logo = readFileSync(new URL("../apps/web/public/logo.svg", import.meta.url), "utf8");
const inner = logo.replace(/^<svg[^>]*>/, "").replace(/<\/svg>\s*$/, "")
  // give the black hood a faint edge so it reads on the dark banner
  .replace('fill="#161616"/>', 'fill="#161616" stroke="#3a3346" stroke-width="10"/>');

const W = 1500, H = 500;
const xPath = "M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z";
const rows = Array.from({ length: 7 }, (_, i) => i);
const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">
<defs>
  <radialGradient id="glow" cx="0.5" cy="0.5" r="0.5"><stop offset="0" stop-color="#7C3AED" stop-opacity="0.55"/><stop offset="0.55" stop-color="#7C3AED" stop-opacity="0.12"/><stop offset="1" stop-color="#7C3AED" stop-opacity="0"/></radialGradient>
  <radialGradient id="glow2" cx="0.5" cy="0.5" r="0.5"><stop offset="0" stop-color="#A78BFA" stop-opacity="0.18"/><stop offset="1" stop-color="#A78BFA" stop-opacity="0"/></radialGradient>
  <linearGradient id="fade" x1="0" x2="1"><stop offset="0" stop-color="#0A0A0B" stop-opacity="1"/><stop offset="0.35" stop-color="#0A0A0B" stop-opacity="0"/></linearGradient>
</defs>
<rect width="${W}" height="${H}" fill="#0A0A0B"/>
<!-- logo with halo -->
<circle cx="250" cy="250" r="260" fill="url(#glow)"/>
<circle cx="1500" cy="0" r="520" fill="url(#glow2)"/>
<svg x="60" y="60" width="380" height="380" viewBox="0 0 1024 1024">${inner}</svg>
<!-- copy -->
<text x="480" y="118" font-family="Avenir Next" font-weight="700" font-size="24" letter-spacing="5" fill="#A78BFA">THE PRIVATE LAUNCHPAD ON ELYSIUM</text>
<text x="474" y="236" font-family="Arial Black" font-size="112" letter-spacing="-2" fill="#FFFFFF">DOOMARKET</text>
<text x="480" y="306" font-family="Avenir Next" font-weight="700" font-size="56" fill="#FFFFFF">Launch in the <tspan fill="#A78BFA">dark.</tspan></text>
<text x="480" y="354" font-family="Avenir Next" font-weight="500" font-size="26" fill="#9CA3AF">Hidden buyers. No snipers. Graduates to Uniswap.</text>
<!-- footer row -->
<line x1="480" y1="392" x2="1440" y2="392" stroke="#2A2533" stroke-width="2"/>
<text x="480" y="440" font-family="Avenir Next" font-weight="700" font-size="28" fill="#FFFFFF">doomarket.xyz</text>
<g transform="translate(750 415) scale(1.25)"><path d="${xPath}" fill="#FFFFFF"/></g>
<text x="793" y="440" font-family="Avenir Next" font-weight="700" font-size="28" fill="#FFFFFF">@doomarketxyzzz</text>
<g transform="translate(1250 420)"><rect width="22" height="22" rx="4" fill="#7C3AED"/><rect x="30" width="60" height="22" rx="4" fill="#A78BFA" opacity="0.8"/><rect x="98" width="40" height="22" rx="4" fill="#7C3AED" opacity="0.8"/></g>
</svg>`;

writeFileSync(new URL("./doomarket-dexscreener-header-1500x500.svg", import.meta.url), svg);
await sharp(Buffer.from(svg), { density: 72 }).png().toFile(fileURLToPath(new URL("./doomarket-dexscreener-header-1500x500.png", import.meta.url)));
console.log("wrote marketing/doomarket-dexscreener-header-1500x500.png (1500x600 @300dpi) + .svg");
