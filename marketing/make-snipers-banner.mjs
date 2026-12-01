// $DOOM no snipers banner: 1500x500 (3:1). Usage: node marketing/make-snipers-banner.mjs
import { readFileSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";
const require = createRequire(import.meta.url);
const sharp = require(fileURLToPath(new URL("../node_modules/.pnpm/sharp@0.33.5/node_modules/sharp", import.meta.url)));

const logo = readFileSync(new URL("../apps/web/public/logo.svg", import.meta.url), "utf8");
const inner = logo.replace(/^<svg[^>]*>/, "").replace(/<\/svg>\s*$/, "").replace('fill="#161616"/>', 'fill="#161616" stroke="#3a3346" stroke-width="10"/>');
const W = 1500, H = 500;
const xPath = "M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z";



const icons = {
  clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  cap: '<path d="M4 20h16"/><path d="M6 20V10M12 20V4M18 20v-7"/><path d="M3 4h18" stroke-dasharray="2 2"/>',
  bundle: '<rect x="3" y="7" width="7" height="10" rx="1.5"/><rect x="14" y="7" width="7" height="10" rx="1.5"/><path d="M4 4l16 16"/>',
};
const rules = [
  { icon: "clock", title: "Stealth launch", body: "Launches go live at a hidden time. No camping." },
  { icon: "cap", title: "Buy cap at launch", body: "Max 5 HYPE per wallet for the first 5 minutes." },
  { icon: "bundle", title: "Bundles blocked", body: "Too many wallets buying in one second get stopped." },
];
const RX = 880, RW = 580, RH = 112, RG = 16, RY = 50;
const rule = (r, i) => `<g transform="translate(${RX} ${RY + i * (RH + RG)})">
  <rect width="${RW}" height="${RH}" rx="18" fill="#141217" stroke="#2A2533" stroke-width="2"/>
  <rect x="22" y="26" width="60" height="60" rx="14" fill="#7C3AED" fill-opacity="0.16" stroke="#7C3AED" stroke-opacity="0.5"/>
  <g transform="translate(34 38) scale(1.5)" fill="none" stroke="#A78BFA" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${icons[r.icon]}</g>
  <text x="104" y="48" font-family="Avenir Next" font-weight="700" font-size="27" fill="#FFFFFF">${r.title}</text>
  <text x="104" y="80" font-family="Avenir Next" font-weight="500" font-size="19" fill="#9CA3AF">${r.body}</text>
</g>`;

const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">
<defs>
  <radialGradient id="glow" cx="0.5" cy="0.5" r="0.5"><stop offset="0" stop-color="#7C3AED" stop-opacity="0.55"/><stop offset="0.55" stop-color="#7C3AED" stop-opacity="0.12"/><stop offset="1" stop-color="#7C3AED" stop-opacity="0"/></radialGradient>
  <radialGradient id="glow2" cx="0.5" cy="0.5" r="0.5"><stop offset="0" stop-color="#A78BFA" stop-opacity="0.18"/><stop offset="1" stop-color="#A78BFA" stop-opacity="0"/></radialGradient>
</defs>
<rect width="${W}" height="${H}" fill="#0A0A0B"/>
<circle cx="1180" cy="230" r="420" fill="url(#glow2)"/>
<circle cx="180" cy="200" r="210" fill="url(#glow)"/>
<svg x="40" y="40" width="280" height="280" viewBox="0 0 1024 1024">${inner}</svg>
<text x="180" y="360" text-anchor="middle" font-family="Arial Black" font-size="52" letter-spacing="-1" fill="#FFFFFF"><tspan fill="#A78BFA">$</tspan>DOOM</text>
<text x="180" y="394" text-anchor="middle" font-family="Avenir Next" font-weight="700" font-size="18" letter-spacing="4" fill="#A78BFA">IS LIVE</text>

<text x="370" y="110" font-family="Avenir Next" font-weight="700" font-size="22" letter-spacing="5" fill="#A78BFA">NO SNIPERS</text>
<text x="370" y="180" font-family="Arial Black" font-size="56" letter-spacing="-1.5" fill="#FFFFFF">Fair from</text>
<text x="370" y="246" font-family="Arial Black" font-size="56" letter-spacing="-1.5" fill="#FFFFFF">block <tspan fill="#A78BFA">one.</tspan></text>
<text x="370" y="300" font-family="Avenir Next" font-weight="500" font-size="23" fill="#9CA3AF">No bot buys half the supply.</text>
<text x="370" y="332" font-family="Avenir Next" font-weight="500" font-size="23" fill="#9CA3AF">No bundled wallets.</text>
<text x="370" y="364" font-family="Avenir Next" font-weight="500" font-size="23" fill="#FFFFFF">Everyone gets a real shot.</text>

${rules.map(rule).join("\n")}

<text x="40" y="460" font-family="Avenir Next" font-weight="700" font-size="22" fill="#FFFFFF">doomarket.xyz</text>
<g transform="translate(220 441)"><path d="${xPath}" fill="#FFFFFF"/></g>
<text x="252" y="460" font-family="Avenir Next" font-weight="700" font-size="22" fill="#FFFFFF">@doomarketxyzz</text>
<text x="1460" y="460" text-anchor="end" font-family="Menlo" font-size="17" fill="#9CA3AF">CA 0x65ef950cb9fa1c5750192556f0a5c5c946faf964</text>
</svg>`;
writeFileSync(new URL("./doom-snipers-1500x500.svg", import.meta.url), svg);
await sharp(Buffer.from(svg)).png().toFile(fileURLToPath(new URL("./doom-snipers-1500x500.png", import.meta.url)));
console.log("wrote marketing/doom-snipers-1500x500.png + .svg");
