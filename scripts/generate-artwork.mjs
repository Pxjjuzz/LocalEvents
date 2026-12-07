import fs from "node:fs";
import path from "node:path";

const outDir = path.resolve("apps/web/public/images/categories");
fs.mkdirSync(outDir, { recursive: true });
fs.mkdirSync(path.resolve("apps/web/public/images"), { recursive: true });

const W = 800;
const H = 600;

const palette = {
  amber: "#f0a24a",
  cream: "#f2ece4",
  sage: "#8fc4a6",
  rust: "#c4622d",
  blue: "#7d9cb0",
  dim: "#3a322b",
};

function frame(accent, motif) {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="img">
  <defs>
    <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="#211c17"/>
      <stop offset="0.55" stop-color="#191512"/>
      <stop offset="1" stop-color="#131110"/>
    </linearGradient>
    <radialGradient id="glow" cx="0.5" cy="0.5" r="0.5">
      <stop offset="0" stop-color="${accent}" stop-opacity="0.24"/>
      <stop offset="1" stop-color="${accent}" stop-opacity="0"/>
    </radialGradient>
  </defs>
  <rect width="${W}" height="${H}" fill="url(#bg)"/>
  <circle cx="640" cy="120" r="260" fill="url(#glow)"/>
  <g fill="none" stroke-linecap="round" stroke-linejoin="round">${motif}</g>
  <rect x="0.5" y="0.5" width="${W - 1}" height="${H - 1}" fill="none" stroke="#3a322b" stroke-opacity="0.55"/>
</svg>`;
}

const motifs = {
  music: `
    <path d="M70 330 C 150 250, 210 410, 290 330 S 430 250, 510 330 S 650 410, 730 330" stroke="${palette.amber}" stroke-width="10"/>
    <path d="M70 390 C 150 320, 210 460, 290 390 S 430 320, 510 390 S 650 460, 730 390" stroke="${palette.cream}" stroke-opacity="0.35" stroke-width="4"/>
    <circle cx="620" cy="210" r="46" fill="${palette.amber}" fill-opacity="0.16" stroke="${palette.amber}" stroke-width="6"/>
    <circle cx="620" cy="210" r="16" fill="${palette.amber}"/>
  `,
  festival: `
    <path d="M40 120 L760 90" stroke="${palette.cream}" stroke-opacity="0.5" stroke-width="4"/>
    ${Array.from({ length: 13 })
      .map((_, index) => {
        const x = 70 + index * 55;
        const y = 116 - index * 2.3;
        return `<path d="M${x} ${y} l26 0 l-13 44 z" fill="${index % 3 === 0 ? palette.amber : index % 3 === 1 ? palette.cream : palette.rust}" fill-opacity="${index % 3 === 0 ? 0.95 : 0.55}"/>`;
      })
      .join("")}
    <circle cx="400" cy="400" r="120" stroke="${palette.amber}" stroke-width="8" fill="${palette.amber}" fill-opacity="0.1"/>
    <path d="M330 430 q70 -90 140 0" stroke="${palette.cream}" stroke-opacity="0.4" stroke-width="5"/>
  `,
  food: `
    <path d="M190 330 h420 a210 210 0 0 1 -210 190 a210 210 0 0 1 -210 -190 z" fill="${palette.rust}" fill-opacity="0.2" stroke="${palette.amber}" stroke-width="7"/>
    <path d="M230 330 a170 170 0 0 1 340 0" stroke="${palette.cream}" stroke-opacity="0.5" stroke-width="4"/>
    <path d="M330 250 c -30 -40 30 -60 0 -100" stroke="${palette.cream}" stroke-opacity="0.55" stroke-width="6"/>
    <path d="M400 230 c -30 -40 30 -60 0 -100" stroke="${palette.cream}" stroke-opacity="0.4" stroke-width="6"/>
    <path d="M470 250 c -30 -40 30 -60 0 -100" stroke="${palette.cream}" stroke-opacity="0.55" stroke-width="6"/>
    <path d="M190 330 h420" stroke="${palette.amber}" stroke-width="9"/>
  `,
  art: `
    <rect x="150" y="170" width="280" height="280" rx="6" stroke="${palette.amber}" stroke-width="7" transform="rotate(-8 290 310)"/>
    <rect x="300" y="140" width="280" height="280" rx="6" stroke="${palette.cream}" stroke-opacity="0.55" stroke-width="4" transform="rotate(6 440 280)"/>
    <circle cx="470" cy="330" r="96" fill="${palette.rust}" fill-opacity="0.35" stroke="${palette.rust}" stroke-width="6"/>
    <path d="M120 470 L680 470" stroke="${palette.cream}" stroke-opacity="0.22" stroke-width="3"/>
  `,
  culture: `
    <path d="M250 470 L250 280 A150 150 0 0 1 550 280 L550 470" fill="${palette.amber}" fill-opacity="0.12" stroke="${palette.amber}" stroke-width="8"/>
    <path d="M300 470 L300 300 A100 100 0 0 1 500 300 L500 470" stroke="${palette.cream}" stroke-opacity="0.4" stroke-width="4"/>
    <path d="M200 470 h400 M170 500 h460" stroke="${palette.cream}" stroke-opacity="0.35" stroke-width="6"/>
    <circle cx="400" cy="210" r="22" fill="${palette.amber}"/>
  `,
  tech: `
    ${[
      [200, 200],
      [400, 150],
      [600, 220],
      [260, 380],
      [470, 350],
      [640, 420],
    ]
      .map(([x, y]) => `<circle cx="${x}" cy="${y}" r="12" fill="${palette.amber}"/>`)
      .join("")}
    <path d="M200 200 L400 150 L600 220 M200 200 L260 380 L470 350 L600 220 M470 350 L640 420 M260 380 L200 460" stroke="${palette.cream}" stroke-opacity="0.35" stroke-width="3"/>
    <path d="M150 460 h500" stroke="${palette.amber}" stroke-opacity="0.4" stroke-width="2" stroke-dasharray="4 10"/>
  `,
  family: `
    <circle cx="310" cy="300" r="92" fill="${palette.amber}" fill-opacity="0.22" stroke="${palette.amber}" stroke-width="6"/>
    <circle cx="470" cy="280" r="112" fill="${palette.cream}" fill-opacity="0.06" stroke="${palette.cream}" stroke-opacity="0.55" stroke-width="5"/>
    <circle cx="410" cy="400" r="64" fill="${palette.sage}" fill-opacity="0.18" stroke="${palette.sage}" stroke-width="5"/>
  `,
  sports: `
    <path d="M120 420 L380 160 M200 470 L470 200 M300 500 L560 240" stroke="${palette.amber}" stroke-width="10" stroke-opacity="0.8"/>
    <circle cx="560" cy="220" r="86" fill="none" stroke="${palette.cream}" stroke-opacity="0.5" stroke-width="6"/>
    <path d="M500 160 L620 280 M620 160 L500 280" stroke="${palette.cream}" stroke-opacity="0.2" stroke-width="3"/>
  `,
  comedy: `
    <rect x="330" y="140" width="140" height="220" rx="70" fill="${palette.amber}" fill-opacity="0.18" stroke="${palette.amber}" stroke-width="7"/>
    <path d="M400 360 L400 450 M330 450 L470 450" stroke="${palette.cream}" stroke-opacity="0.6" stroke-width="7"/>
    <path d="M520 220 q50 40 0 80 M560 190 q80 70 0 140" stroke="${palette.cream}" stroke-opacity="0.3" stroke-width="4"/>
  `,
  literature: `
    <path d="M400 190 C 330 150, 240 150, 190 180 L190 430 C 250 400, 340 400, 400 440 C 460 400, 550 400, 610 430 L610 180 C 560 150, 470 150, 400 190 Z" fill="${palette.amber}" fill-opacity="0.1" stroke="${palette.cream}" stroke-opacity="0.6" stroke-width="5"/>
    <path d="M400 190 L400 440" stroke="${palette.amber}" stroke-width="5"/>
    <path d="M235 235 h120 M235 285 h120 M235 335 h100 M445 235 h120 M445 285 h120 M445 335 h100" stroke="${palette.cream}" stroke-opacity="0.22" stroke-width="4"/>
  `,
  film: `
    <rect x="130" y="170" width="540" height="260" rx="10" fill="${palette.rust}" fill-opacity="0.12" stroke="${palette.cream}" stroke-opacity="0.5" stroke-width="5"/>
    ${Array.from({ length: 8 })
      .map((_, index) => `<rect x="${155 + index * 65}" y="145" width="34" height="26" rx="4" fill="${palette.amber}" fill-opacity="0.65"/>`)
      .join("")}
    ${Array.from({ length: 8 })
      .map((_, index) => `<rect x="${155 + index * 65}" y="430" width="34" height="26" rx="4" fill="${palette.amber}" fill-opacity="0.65"/>`)
      .join("")}
    <path d="M380 235 L470 300 L380 365 Z" fill="${palette.amber}"/>
  `,
  wellness: `
    <circle cx="400" cy="310" r="130" stroke="${palette.amber}" stroke-width="7" fill="${palette.amber}" fill-opacity="0.08"/>
    <circle cx="400" cy="310" r="86" stroke="${palette.cream}" stroke-opacity="0.4" stroke-width="4"/>
    <circle cx="400" cy="310" r="30" fill="${palette.amber}"/>
    ${[0, 45, 90, 135, 180, 225, 270, 315]
      .map((angle) => {
        const rad = (angle * Math.PI) / 180;
        const x1 = 400 + Math.cos(rad) * 150;
        const y1 = 310 + Math.sin(rad) * 150;
        const x2 = 400 + Math.cos(rad) * 190;
        const y2 = 310 + Math.sin(rad) * 190;
        return `<path d="M${x1.toFixed(0)} ${y1.toFixed(0)} L${x2.toFixed(0)} ${y2.toFixed(0)}" stroke="${palette.cream}" stroke-opacity="0.25" stroke-width="5"/>`;
      })
      .join("")}
  `,
};

const accents = {
  music: palette.amber,
  festival: palette.amber,
  food: palette.rust,
  art: palette.amber,
  culture: palette.cream,
  tech: palette.sage,
  family: palette.sage,
  sports: palette.amber,
  comedy: palette.cream,
  literature: palette.amber,
  film: palette.rust,
  wellness: palette.sage,
};

for (const [name, motif] of Object.entries(motifs)) {
  fs.writeFileSync(path.join(outDir, `${name}.svg`), frame(accents[name], motif));
}

fs.writeFileSync(
  path.resolve("apps/web/public/favicon.svg"),
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64">
  <rect width="64" height="64" rx="14" fill="#181410"/>
  <path d="M16 46 L16 30 A16 16 0 0 1 48 30 L48 46" fill="none" stroke="#f0a24a" stroke-width="5" stroke-linecap="round"/>
  <circle cx="32" cy="46" r="5" fill="#f0a24a"/>
</svg>`,
);

fs.writeFileSync(
  path.resolve("apps/web/public/images/grain.svg"),
  `<svg xmlns="http://www.w3.org/2000/svg" width="220" height="220">
  <filter id="n"><feTurbulence type="fractalNoise" baseFrequency="0.9" numOctaves="2" stitchTiles="stitch"/><feColorMatrix type="saturate" values="0"/></filter>
  <rect width="220" height="220" filter="url(#n)" opacity="0.5"/>
</svg>`,
);

console.log("Wrote category artwork and icons.");
