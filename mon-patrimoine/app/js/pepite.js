// Pépite, l'assistante : une vraie pépite d'or, à facettes. Même silhouette partout, plusieurs humeurs.
const N = "#14143A";
const oeil = (x, y) => `<rect x="${x}" y="${y}" width="9" height="18" rx="4.500"/><circle cx="${x + 6.5}" cy="${y + 4.5}" r="1.800" fill="#fff"/>`;
const arc = (x, y, s = -1) => `<path d="M${x} ${y}q7.500 ${s * 10} 15 0" stroke="${N}" stroke-width="5.500" fill="none" stroke-linecap="round"/>`;
const yeux = {
  content: `<g class="yeux" fill="${N}">${oeil(40, 50)}${oeil(66, 50)}</g>`,
  clin: `<g class="yeux" fill="${N}">${oeil(40, 50)}</g>${arc(63, 62)}`,
  fete: arc(37, 62) + arc(63, 62),
  pense: `<g class="yeux" fill="${N}">${oeil(44, 45)}${oeil(70, 45)}</g>`,
  inquiet: `<g class="yeux" fill="${N}">${oeil(40, 53)}${oeil(66, 53)}</g><path d="M36 47l12-4M79 47l-12-4" stroke="${N}" stroke-width="4" stroke-linecap="round"/>`,
};
const bouche = { content: "M51 76q6.500 5 13 0", clin: "M51 76q6.500 5 13 0", fete: "M50 75q7.500 7 15 0", pense: "M54 75h9", inquiet: "M52 79q6-5 12 0" };
// Un accessoire par profil de placement.
const objet = {
  cocon: `<path d="M28 24C32 4 46 -4 60 -4s29 8 33 28Z" fill="#6A4CE2"/><rect x="22" y="18" width="77" height="12" rx="6" fill="#9887EF"/><circle cx="60" cy="-5" r="7" fill="#fff"/>`,
  balade: `<ellipse cx="60" cy="22" rx="54" ry="8.500" fill="#E8B865"/><path d="M33 20C35 0 48 -6 60 -6s25 6 27 26Z" fill="#F7D58E"/><path d="M32 19q28 8 56 0v-6q-28 7-56 0Z" fill="#E4573F"/>`,
  rando: `<path d="M15 40Q58 24 107 42V31Q60 12 19 29Z" fill="#0E9F5B"/><path d="M104 34l15-8-3 11 6 7-17-3Z" fill="#0E9F5B"/>`,
  voile: `<path d="M27 24C29 4 46 -4 60 -4s33 6 35 26Z" fill="#fff" stroke="${N}" stroke-width="2.500"/><path d="M21 23h79q3 8-6 9H27q-9-1-6-9Z" fill="#2A3BEB"/><path d="M60 3v12M54 9h12" stroke="#2A3BEB" stroke-width="3.500" stroke-linecap="round"/>`,
  fusee: `<circle cx="60" cy="60" r="62" fill="#BFD2FF" fill-opacity=".25" stroke="#fff" stroke-width="6"/><path d="M20 34A50 50 0 0 1 42 13" stroke="#fff" stroke-width="6" stroke-linecap="round" fill="none"/><path d="M106 22l8-13" stroke="#fff" stroke-width="5" stroke-linecap="round"/><circle cx="116" cy="6" r="6" fill="#FF6B57"/>`,
};
const corps = `<g stroke-linejoin="round"><path d="M38 10H80L110 42L98 88L62 112L22 92L8 48Z" fill="#F7BF45" stroke="#F7BF45" stroke-width="10"/><path d="M40 34H68L94 58L84 86L58 94L34 82L20 60Z" fill="#FBCB5C"/><path d="M38 10H80L68 34H40Z" fill="#FFF1C2"/><path d="M38 10L40 34L20 60L8 48Z" fill="#FFE498"/><path d="M80 10L110 42L94 58L68 34Z" fill="#F8C552"/><path d="M110 42L98 88L84 86L94 58Z" fill="#DE9A1E"/><path d="M98 88L62 112L58 94L84 86Z" fill="#C98312"/><path d="M62 112L22 92L34 82L58 94Z" fill="#E3A229"/><path d="M22 92L8 48L20 60L34 82Z" fill="#F3B93F"/></g>`;
export const pepite = ({ t = 64, humeur = "content", acc = "", cl = "" } = {}) => `<svg class="pepite h-${humeur} ${cl}" width="${t}" height="${t}" viewBox="-6 -12 132 134" aria-hidden="true">${corps}${yeux[humeur]}<path class="bouche" d="${bouche[humeur]}" stroke="${N}" stroke-width="4" fill="none" stroke-linecap="round"/>${objet[acc] || ""}</svg>`;

// Pépite avec une bulle de texte : la voix de l'appli à chaque étape.
export const parle = (texte, o = {}) => `<div class="parle">${pepite({ t: 60, ...o })}<p>${texte}</p></div>`;

// La météo du mois.
const soleil = `<g class="astre"><circle cx="100" cy="66" r="34" fill="#FFCB2E"/><g class="rayons" stroke="#FFCB2E" stroke-width="7" stroke-linecap="round"><path d="M100 14v10M100 108v10M48 66h10M142 66h10M63 29l7 7M130 96l7 7M137 29l-7 7M70 96l-7 7"/></g></g>`;
const nuage = (f, o = 1, x = 0, y = 0) => `<path class="nuee" transform="translate(${x} ${y})" d="M58 112a24 24 0 0 1 3-48 34 34 0 0 1 65-6 27 27 0 0 1 14 54Z" fill="${f}" opacity="${o}"/>`;
export const meteoDessin = (m, t = 150) => `<svg class="meteo m-${m}" width="${t}" height="${t * 0.72}" viewBox="0 0 200 144" aria-hidden="true">${m === "soleil" ? soleil + nuage("#fff", 0.95, 22, 18) : m === "nuage" ? `<g transform="translate(26 -14)">${soleil}</g>` + nuage("#fff", 1, 0, 8) : nuage("#C9CDF2", 1, 0, -8) + `<path class="eclair" d="M104 92l-18 26h14l-8 22 26-32h-15l9-16Z" fill="#FFCB2E"/><g class="gouttes" stroke="#BFD2FF" stroke-width="6" stroke-linecap="round"><path d="M70 116l-5 14M134 114l-5 14"/></g>`}</svg>`;
