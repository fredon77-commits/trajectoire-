// Apprend à Pépite à reconnaître une demande sur ses propres chiffres, ou un geste. Tout se fait ici, hors ligne : l'appli ne reçoit que app/js/contenu/poids-intentions.js.
//
//   node outils/entrainer-intentions.mjs             apprend et écrit les poids, avec la confiance déjà connue
//   node outils/entrainer-intentions.mjs --calibre   refait aussi la confiance : chaque écrivain est jugé par un modèle qui ne l'a jamais lu
//
// Ce qu'il lit : outils/pepite/intentions/ecrivain-*.txt (« # intention » puis une phrase par ligne). Les phrases d'entrainer.mjs servent de « savoir » et de « bavardage ».
import fs from "node:fs";
const ici = (f) => new URL(f, import.meta.url), SORTIE = ici("../app/js/contenu/poids-intentions.js"), DOSSIER = ici("pepite/intentions/");
if (!fs.existsSync(SORTIE)) fs.writeFileSync(SORTIE, "export const POIDS = { rarete: \"\", rareteMax: 1, confiance: null, classes: [] };\n");
const { apprendre, ecrire, logistique, ECRITS, PHRASES } = await import("./entrainer.mjs"), { indices, GENERAL } = await import("../app/js/services/intentions.js"), { POIDS: ANCIENS } = await import("../app/js/contenu/poids-intentions.js");
const POIDS_PLUS = +(process.env.PLUS || 0.3);
export const DITES = fs.readdirSync(DOSSIER).filter((f) => f.endsWith(".txt")).sort().flatMap((f) => { let y = null; return fs.readFileSync(new URL(f, DOSSIER), "utf8").split("\n").map((l) => l.trim()).filter(Boolean).flatMap((l) => (l[0] === "#" ? ((y = l.slice(1).trim()), []) : [{ t: l, y, p: 1, f }])); });
const quart = (t) => { let h = 7; for (const c of t) h = (h * 31 + c.charCodeAt(0)) >>> 0; return h % 4; }, PAS = new Set(["action", "chiffres", "inconnu", "detresse", "danger", "mineur", "urgence"]);
export const GENERALES = [...ECRITS.map((x) => ({ t: x.t, y: "savoir" })), ...PHRASES.filter((x) => !PAS.has(x.y)).filter((_, i) => i % 4 === 0).map((x) => ({ t: x.t, y: "savoir" })), ...PHRASES.filter((x) => x.y === "inconnu" && !/secu/.test(x.f)).map((x) => ({ t: x.t, y: /hors|vie/.test(x.f) ? "bavardage" : "savoir" }))].map((x) => ({ ...x, p: POIDS_PLUS, plus: true }));
export const ecrivains = [...new Set(DITES.map((x) => x.f))];
/** Chaque phrase, jugée par un modèle qui n'a jamais lu son écrivain : { x, S }. */
export const croiser = (k) => { const f = ecrivains[k], dehors = (x) => (x.plus ? quart(x.t) === k % 4 : x.f === f), m = apprendre([...DITES, ...GENERALES].filter((x) => !dehors(x))); return [...DITES, ...GENERALES].filter(dehors).map((x) => ({ x, S: m.scores(x.t) })); };
export const juste = ({ x, S }) => S.find(([id]) => !GENERAL.has(id))[0] === x.y;

if (process.argv[1].endsWith("entrainer-intentions.mjs")) {
  const debut = Date.now(); let confiance = ANCIENS.confiance;
  if (process.argv.includes("--calibre") || !confiance) { const R = ecrivains.flatMap((_, k) => { const L = croiser(k); console.log(`calibration, ${k + 1} sur ${ecrivains.length} : ${Math.round((100 * L.filter((r) => !r.x.plus && r.S[0][0] === r.x.y).length) / L.filter((r) => !r.x.plus).length)} % de demandes reconnues`); return L; }); confiance = logistique(R.map((r) => indices(r.S, r.x.t)), R.map((r) => (juste(r) ? 1 : 0)), R.map((r) => (r.x.plus ? 0.3 : 1))); console.log("confiance", JSON.stringify(confiance)); }
  // SANS=2 : tout sauf l'écrivain 2, pour mesurer l'appli entière sur des phrases que le classeur n'a jamais lues
  const k = +(process.env.SANS || 0) - 1, garde = (x) => k < 0 || (x.plus ? quart(x.t) !== k % 4 : x.f !== ecrivains[k]), m = apprendre([...DITES, ...GENERALES].filter(garde)), t = ecrire(m, confiance).replace("node outils/entrainer.mjs", "node outils/entrainer-intentions.mjs"); fs.writeFileSync(SORTIE, t);
  console.log(`${DITES.length} demandes et ${GENERALES.length} phrases générales, ${m.classes.length} sujets, ${Math.round(t.length / 1000)} Ko, ${Math.round((Date.now() - debut) / 1000)} s`);
}
