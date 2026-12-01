// $DOOM private trading banner: 1500x500 (3:1). Usage: node marketing/make-private-banner.mjs
import { readFileSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";
const require = createRequire(import.meta.url);
const sharp = require(fileURLToPath(new URL("../node_modules/.pnpm/sharp@0.33.5/node_modules/sharp", import.meta.url)));

const logo = readFileSync(new URL("../apps/web/public/logo.svg", import.meta.url), "utf8");
const inner = logo.replace(/^<svg[^>]*>/, "").replace(/<\/svg>\s*$/, "").replace('fill="#161616"/>', 'fill="#161616" stroke="#3a3346" stroke-width="10"/>');
const W = 1500, H = 500;
const xPath = "M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z";


const mono = "Menlo";
const row = (y, wallet, size, hidden) => hidden
  ? `<g transform="translate(0 ${y})">
  <rect x="24" y="-20" width="150" height="26" rx="6" fill="#2A2533"/>
  <text x="196" y="0" font-family="Avenir Next" font-weight="600" font-size="20" fill="#9CA3AF">bought</text>
  <rect x="290" y="-20" width="110" height="26" rx="6" fill="#2A2533"/>
  <text x="556" y="0" text-anchor="end" font-family="Avenir Next" font-weight="700" font-size="18" fill="#A78BFA">PRIVATE</text>
</g>`
  : `<g transform="translate(0 ${y})">
  <text x="24" y="0" font-family="${mono}" font-size="19" fill="#FCA5A5">${wallet}</text>
  <text x="196" y="0" font-family="Avenir Next" font-weight="600" font-size="20" fill="#9CA3AF">bought</text>
  <text x="290" y="0" font-family="${mono}" font-size="19" fill="#FCA5A5">${size}</text>
  <text x="556" y="0" text-anchor="end" font-family="Avenir Next" font-weight="700" font-size="18" fill="#F87171">EXPOSED</text>
</g>`;
const eye = '<path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>';
const eyeOff = '<path d="M3 3l18 18"/><path d="M10.6 5.1A10 10 0 0 1 12 5c6.5 0 10 7 10 7a17 17 0 0 1-3.2 4.1M6.6 6.6A17 17 0 0 0 2 12s3.5 7 10 7a9.6 9.6 0 0 0 5.4-1.6"/>';
const PX = 880, PW = 580;
const panel = (y, h, title, color, icon, rows) => `<g transform="translate(${PX} ${y})">
  <rect width="${PW}" height="${h}" rx="18" fill="#141217" stroke="${color}" stroke-opacity="0.45" stroke-width="2"/>
  <g transform="translate(24 16)" fill="none" stroke="${color}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${icon}</g>
  <text x="58" y="36" font-family="Avenir Next" font-weight="700" font-size="20" letter-spacing="2" fill="${color}">${title}</text>
  ${rows}
</g>`;
const elsewhere = panel(60, 150, "OTHER LAUNCHPADS", "#F87171", eye,
  row(82, "0x8f3a…21c1", "42.0 HYPE") + row(124, "0x1b77…e90d", "18.5 HYPE"));
const ours = panel(228, 190, "DOOMARKET", "#A78BFA", eyeOff,
  row(82, "", "", true) + row(124, "", "", true) + row(166, "", "", true));

const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">
<defs>
  <radialGradient id="glow" cx="0.5" cy="0.5" r="0.5"><stop offset="0" stop-color="#7C3AED" stop-opacity="0.55"/><stop offset="0.55" stop-color="#7C3AED" stop-opacity="0.12"/><stop offset="1" stop-color="#7C3AED" stop-opacity="0"/></radialGradient>
  <radialGradient id="glow2" cx="0.5" cy="0.5" r="0.5"><stop offset="0" stop-color="#A78BFA" stop-opacity="0.18"/><stop offset="1" stop-color="#A78BFA" stop-opacity="0"/></radialGradient>
</defs>
<rect width="${W}" height="${H}" fill="#0A0A0B"/>
<circle cx="1180" cy="330" r="420" fill="url(#glow2)"/>
<circle cx="180" cy="200" r="210" fill="url(#glow)"/>
<svg x="40" y="40" width="280" height="280" viewBox="0 0 1024 1024">${inner}</svg>
<text x="180" y="360" text-anchor="middle" font-family="Arial Black" font-size="52" letter-spacing="-1" fill="#FFFFFF"><tspan fill="#A78BFA">$</tspan>DOOM</text>
<text x="180" y="394" text-anchor="middle" font-family="Avenir Next" font-weight="700" font-size="18" letter-spacing="4" fill="#A78BFA">IS LIVE</text>

<text x="370" y="110" font-family="Avenir Next" font-weight="700" font-size="22" letter-spacing="5" fill="#A78BFA">PRIVATE TRADING</text>
<text x="370" y="180" font-family="Arial Black" font-size="56" letter-spacing="-1.5" fill="#FFFFFF">Trade in</text>
<text x="370" y="246" font-family="Arial Black" font-size="56" letter-spacing="-1.5" fill="#FFFFFF">the <tspan fill="#A78BFA">dark.</tspan></text>
<text x="370" y="300" font-family="Avenir Next" font-weight="500" font-size="23" fill="#9CA3AF">No wallet shown. No size shown.</text>
<text x="370" y="332" font-family="Avenir Next" font-weight="500" font-size="23" fill="#9CA3AF">Charts show price only.</text>
<text x="370" y="364" font-family="Avenir Next" font-weight="500" font-size="23" fill="#FFFFFF">Nobody knows it was you.</text>

${elsewhere}
${ours}

<text x="40" y="460" font-family="Avenir Next" font-weight="700" font-size="22" fill="#FFFFFF">doomarket.xyz</text>
<g transform="translate(220 441)"><path d="${xPath}" fill="#FFFFFF"/></g>
<text x="252" y="460" font-family="Avenir Next" font-weight="700" font-size="22" fill="#FFFFFF">@doomarketxyzz</text>
<text x="1460" y="460" text-anchor="end" font-family="Menlo" font-size="17" fill="#9CA3AF">CA 0x65ef950cb9fa1c5750192556f0a5c5c946faf964</text>
</svg>`;
writeFileSync(new URL("./doom-private-1500x500.svg", import.meta.url), svg);
await sharp(Buffer.from(svg)).png().toFile(fileURLToPath(new URL("./doom-private-1500x500.png", import.meta.url)));
console.log("wrote marketing/doom-private-1500x500.png + .svg");
