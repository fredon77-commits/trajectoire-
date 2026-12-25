// Fait app/js/contenu/titres.js : les titres que Pépite reconnaît à leur nom, sans réseau et sans charger les grandes listes.
// Source : les listes de app/donnees/ (faites par outils/catalogue.mjs). Notoriété 0 et 1 seulement. node outils/titres.mjs
import { readFileSync, writeFileSync } from "node:fs";
const ici = new URL("..", import.meta.url), lire = (n) => readFileSync(new URL(`app/donnees/${n}.txt`, ici), "utf8").split("\n");
const nu = (s) => s.normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/ø/gi, "o").replace(/æ/gi, "ae").toLowerCase().replace(/&/g, " ").replace(/[^a-z0-9]+/g, " ").trim();
const FORME = /\s*(?:,|\(publ\)|\b(?:S\.?A\.?S?|S\.?E|N\.?V|A\.?G|plc|PLC|Plc|Inc|Corp|Corporation|Incorporated|Company|Co|Ltd|Limited|LLC|L\.?P|S\.?p\.?[aA]|A\/S|ASA|AB|Oyj|OYJ|Holdings?|Group|Groupe|KGaA|Aktiengesellschaft|SGPS|S\.M\.E|Class [A-C]|Sponsored (?:ADR|GDR)|ADR|GDR|Pfd|Depositary receipts|Societe (?:anonyme|Europeenne|en commandite par actions)|Compagnie Generale des Etablissements|The|a\. s|PBC)\b\.?)\s*/g;
const court = (n) => n.replace(/ - .*$/, "").replace(/ Depositary Shares.*$/, "").replace(FORME, " ").replace(/\s+/g, " ").replace(/^[\s&,.-]+|[\s&,.-]+$/g, "").trim();
const vus = new Map();
for (const f of ["actions-europe", "actions-usa"]) for (const l of lire(f)) {
  if (l[2] !== "\t" || !/^[ap][01]/.test(l)) continue; const [t, nom, , syms = ""] = l.split("\t"), c = court(nom), k = nu(c); if (k.length < 3 || k.split(" ").length > 4 || /^\d+$/.test(k)) continue;
  const v = vus.get(k); if (!v) vus.set(k, { nom: c, pea: t[0] === "p", sym: syms.split(" ")[0].replace(/[.-].*$/, ""), n: +t[1] }); else v.pea ||= t[0] === "p";
}
const majuscules = (n) => (/^[A-Z0-9 .&'-]{5,}$/.test(n) && !/^(?:LVMH|ASML|BASF|NVIDIA)$/.test(n) ? n.toLowerCase().replace(/(^|[ '-])([a-z])/g, (_, a, b) => a + b.toUpperCase()) : n);
const L = [...vus].sort(([a], [b]) => (a < b ? -1 : 1)).map(([, v]) => `${majuscules(v.nom)}${v.pea ? "+" : ""}`);
writeFileSync(new URL("app/js/contenu/titres.js", ici), `// Fait par outils/titres.mjs, ne pas modifier à la main. ${L.length} actions connues. « + » : le siège est en Europe, elle entre normalement dans un PEA.\nexport const TITRES = ${JSON.stringify(L.join("|"))};\n`);
console.log(L.length, "titres,", L.join("|").length, "octets"); console.log(L.filter((_, i) => i % 9 === 0).join(" | "));
