// $DOOM tech post banner: 1500x500 (3:1). Usage: node marketing/make-tech-banner.mjs
import { readFileSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";
const require = createRequire(import.meta.url);
const sharp = require(fileURLToPath(new URL("../node_modules/.pnpm/sharp@0.33.5/node_modules/sharp", import.meta.url)));

const logo = readFileSync(new URL("../apps/web/public/logo.svg", import.meta.url), "utf8");
const inner = logo.replace(/^<svg[^>]*>/, "").replace(/<\/svg>\s*$/, "").replace('fill="#161616"/>', 'fill="#161616" stroke="#3a3346" stroke-width="10"/>');
const W = 1500, H = 500;
const xPath = "M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z";

// simple line icons (24 grid), stroke-based
const icons = {
  lock: '<rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/>',
  shield: '<path d="M12 3l7 3v5c0 5-3.5 8.5-7 10-3.5-1.5-7-5-7-10V6z"/><path d="M9 12l2 2 4-4"/>',
  rocket: '<path d="M5 15c-1 1-1.5 3.5-1.5 5.5 2 0 4.5-.5 5.5-1.5"/><path d="M9 15l-3-3c1.5-5 5-8.5 12-9-.5 7-4 10.5-9 12z"/><circle cx="14.5" cy="9.5" r="1.5"/>',
  check: '<circle cx="12" cy="12" r="9"/><path d="M8 12l3 3 5-6"/>',
};
const cards = [
  { icon: "lock", title: "Private trades", body: ["No one sees who bought", "or how much."] },
  { icon: "shield", title: "No snipers", body: ["Launch buy caps, bundle", "detection, stealth launch."] },
  { icon: "rocket", title: "Real graduation", body: ["Clean ERC-20 + Uniswap", "liquidity locked forever."] },
  { icon: "check", title: "Fully backed", body: ["Every balance checked", "against on-chain funds."] },
];
const cx0 = 430, cy0 = 150, cw = 500, ch = 112, gx = 24, gy = 20;
const card = (c, i) => {
  const x = cx0 + (i % 2) * (cw + gx), y = cy0 + Math.floor(i / 2) * (ch + gy);
  return `<g transform="translate(${x} ${y})">
  <rect width="${cw}" height="${ch}" rx="18" fill="#141217" stroke="#2A2533" stroke-width="2"/>
  <rect x="22" y="26" width="60" height="60" rx="14" fill="#7C3AED" fill-opacity="0.16" stroke="#7C3AED" stroke-opacity="0.5"/>
  <g transform="translate(34 38) scale(1.5)" fill="none" stroke="#A78BFA" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${icons[c.icon]}</g>
  <text x="104" y="46" font-family="Avenir Next" font-weight="700" font-size="28" fill="#FFFFFF">${c.title}</text>
  <text x="104" y="76" font-family="Avenir Next" font-weight="500" font-size="20" fill="#9CA3AF">${c.body[0]}</text>
  <text x="104" y="99" font-family="Avenir Next" font-weight="500" font-size="20" fill="#9CA3AF">${c.body[1]}</text>
</g>`;
};

const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">
<defs>
  <radialGradient id="glow" cx="0.5" cy="0.5" r="0.5"><stop offset="0" stop-color="#7C3AED" stop-opacity="0.55"/><stop offset="0.55" stop-color="#7C3AED" stop-opacity="0.12"/><stop offset="1" stop-color="#7C3AED" stop-opacity="0"/></radialGradient>
  <radialGradient id="glow2" cx="0.5" cy="0.5" r="0.5"><stop offset="0" stop-color="#A78BFA" stop-opacity="0.16"/><stop offset="1" stop-color="#A78BFA" stop-opacity="0"/></radialGradient>
</defs>
<rect width="${W}" height="${H}" fill="#0A0A0B"/>
<circle cx="1500" cy="0" r="520" fill="url(#glow2)"/>
<circle cx="200" cy="215" r="220" fill="url(#glow)"/>
<svg x="50" y="45" width="300" height="300" viewBox="0 0 1024 1024">${inner}</svg>
<text x="200" y="378" text-anchor="middle" font-family="Arial Black" font-size="58" letter-spacing="-1" fill="#FFFFFF"><tspan fill="#A78BFA">$</tspan>DOOM</text>
<text x="200" y="414" text-anchor="middle" font-family="Avenir Next" font-weight="700" font-size="20" letter-spacing="4" fill="#A78BFA">IS LIVE</text>
<text x="430" y="92" font-family="Avenir Next" font-weight="700" font-size="22" letter-spacing="5" fill="#A78BFA">UNDER THE HOOD</text>
<text x="430" y="128" font-family="Arial Black" font-size="34" letter-spacing="-0.5" fill="#FFFFFF">Here's the tech.</text>
${cards.map(card).join("\n")}
<text x="430" y="455" font-family="Avenir Next" font-weight="700" font-size="22" fill="#FFFFFF">doomarket.xyz</text>
<g transform="translate(610 436) scale(1)"><path d="${xPath}" fill="#FFFFFF"/></g>
<text x="642" y="455" font-family="Avenir Next" font-weight="700" font-size="22" fill="#FFFFFF">@doomarketxyzz</text>
<text x="1454" y="455" text-anchor="end" font-family="Menlo" font-size="17" fill="#9CA3AF">CA 0x65ef950cb9fa1c5750192556f0a5c5c946faf964</text>
<text x="200" y="455" text-anchor="middle" font-family="Avenir Next" font-weight="600" font-size="18" fill="#6B7280">Built on Elysium</text>
</svg>`;
writeFileSync(new URL("./doom-tech-1500x500.svg", import.meta.url), svg);
await sharp(Buffer.from(svg)).png().toFile(fileURLToPath(new URL("./doom-tech-1500x500.png", import.meta.url)));
console.log("wrote marketing/doom-tech-1500x500.png + .svg");
