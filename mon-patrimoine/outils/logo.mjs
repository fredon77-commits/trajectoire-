// Dessine le logo de Mon Cap et exporte toutes les icônes (appli, Android, Play Store). Usage : node outils/logo.mjs
import { mkdirSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
const require = createRequire(import.meta.url);
// Le C est une boussole ouverte. Le M finit en aiguille : elle sort du C et montre le cap.
const ANNEAU = "M405.1 369.2A188 188 0 1 1 357.8 113.4L327.1 146.9A143 143 0 1 0 371.4 338.3Z", M = "M166 196H214L258 257.600L410 92L306 346H264L297.5 264.800L258 324.800L210 257.600V346H166Z";
const DEGRADES = {
  mf: { de: [0, 0], a: [512, 512], c: [["0", "#3344F2"], [".5", "#1F27B8"], ["1", "#11125A"]] },
  ma: { de: [150, 90], a: [330, 450], c: [["0", "#FFFFFF"], [".55", "#F3F5FF"], ["1", "#BFC8FF"]] },
  m1: { de: [258, 325], a: [410, 92], c: [["0", "#F5C04A"], ["1", "#FFEDBB"]] },
  m2: { de: [285, 346], a: [410, 92], c: [["0", "#D28E17"], ["1", "#F2B636"]] },
  m3: { de: [166, 196], a: [258, 325], c: [["0", "#FFEDBB"], ["1", "#F7C955"]] },
  m4: { de: [188, 196], a: [188, 346], c: [["0", "#F2B636"], ["1", "#D28E17"]] },
};
// Le M plein passe dessous : aucun trait ne se voit entre deux facettes.
const FORMES = [[ANNEAU, "ma"], [M, "#EDB238"], ["M166 196L210 257.600V346H166Z", "m4"], ["M166 196H214L258 257.600V324.800L166 196Z", "m3"], ["M410 92L306 346H264L297.5 264.800Z", "m2"], ["M258 257.600L410 92L258 324.800Z", "m1"]];

const defs = `<defs>${Object.entries(DEGRADES).map(([k, d]) => `<linearGradient id="${k}" gradientUnits="userSpaceOnUse" x1="${d.de[0]}" y1="${d.de[1]}" x2="${d.a[0]}" y2="${d.a[1]}">${d.c.map(([o, c]) => `<stop offset="${o}" stop-color="${c}"/>`).join("")}</linearGradient>`).join("")}</defs>`;
const cadre = (x, y, t) => `translate(${x} ${y}) scale(${t}) translate(-250 -260)`; // centre optique du signe
export const signe = `<g transform="translate(6 -4)">${FORMES.map(([d, c]) => `<path d="${d}" fill="${c[0] === "#" ? c : `url(#${c})`}"/>`).join("")}</g>`;
const svg = (dedans) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512">${defs}${dedans}</svg>`;
export const icone = (rayon = 116) => svg(`<rect width="512" height="512" rx="${rayon}" fill="url(#mf)"/>${signe}`);
export const masque = svg(`<rect width="512" height="512" fill="url(#mf)"/><g transform="${cadre(256, 256, 0.88)}">${signe}</g>`);

// --- Android : les mêmes formes en dessins vectoriels ---------------------------
const chemin = (d) => d.replace(/([A-Z])/g, " $1").trim();
const remplir = (k) => { const d = DEGRADES[k]; return `>\n            <aapt:attr name="android:fillColor">\n                <gradient android:type="linear" android:startX="${d.de[0]}" android:startY="${d.de[1]}" android:endX="${d.a[0]}" android:endY="${d.a[1]}">\n${d.c.map(([o, c]) => `                    <item android:offset="${+o}" android:color="${c}" />`).join("\n")}\n                </gradient>\n            </aapt:attr>\n        </path>`; };
const trace = (d, c) => `        <path android:pathData="${chemin(d)}"${c[0] === "#" ? ` android:fillColor="${c}" />` : remplir(c)}`;
const vecteur = (dp, t, L) => `<?xml version="1.0" encoding="utf-8"?>\n<vector xmlns:android="http://schemas.android.com/apk/res/android" xmlns:aapt="http://schemas.android.com/aapt"\n    android:width="${dp}dp" android:height="${dp}dp" android:viewportWidth="512" android:viewportHeight="512">\n    <group android:translateX="${(256 - 256 * t).toFixed(2)}" android:translateY="${(256 - 256 * t).toFixed(2)}" android:scaleX="${t}" android:scaleY="${t}">\n${L.map(([d, c]) => trace(d, c)).join("\n")}\n    </group>\n</vector>\n`;

if (process.argv[1].endsWith("logo.mjs")) {
  const { chromium } = require("playwright");
  const b = await chromium.launch(), p = await b.newPage();
  mkdirSync("app/img", { recursive: true }); mkdirSync("play-store/images", { recursive: true });
  const A = "android/app/src/main/res/drawable/", blanc = [[ANNEAU, "#FFFFFF"], [M, "#FFFFFF"]];
  writeFileSync("app/img/logo.svg", icone());
  writeFileSync(`${A}mc_fond.xml`, vecteur(108, 1, [["M0 0H512V512H0Z", "mf"]]));
  writeFileSync(`${A}mc_premier_plan.xml`, vecteur(108, 0.64, FORMES));
  writeFileSync(`${A}mc_monochrome.xml`, vecteur(108, 0.64, blanc)); writeFileSync(`${A}ic_stat_mc.xml`, vecteur(24, 1.18, blanc));
  const tirer = async (s, t, f, plein) => { await p.setViewportSize({ width: t, height: t }); await p.setContent(`<body style="margin:0;background:transparent">${s.replace("<svg ", `<svg width="${t}" height="${t}" style="display:block" `)}`); await p.screenshot({ path: f, omitBackground: !plein }); };
  await tirer(icone(), 192, "app/img/icone-192.png"); await tirer(icone(), 512, "app/img/icone-512.png");
  await tirer(masque, 512, "app/img/icone-masque-512.png", true); await tirer(icone(0), 512, "play-store/images/icone-512.png", true);
  await b.close();
}
