// Recopie pour le serveur ce que Pépite sait faire (app/js/pepite/actions.js). À relancer après chaque changement du registre :
//   node outils/registre.mjs
// Le serveur ne peut pas lire actions.js lui-même : ce fichier a besoin du navigateur.
import { writeFileSync } from "node:fs";
import "../tests/pepite-aide.js";
const { ACTIONS, decrire, schema } = await import("../app/js/pepite/actions.js");

export function registre() {
  return Object.fromEntries(["budget", "epargne", "patrimoine"].map((p) => {
    const s = schema(p), noms = s.properties.actions.items.properties.nom.enum;
    return [p, { texte: decrire(p), schema: s, champs: Object.fromEntries(noms.map((n) => [n, Object.keys(ACTIONS[n].champs)])) }];
  }));
}
export const ecrit = () => `// Écrit par outils/registre.mjs à partir de app/js/pepite/actions.js : ne pas modifier à la main.\nexport const REGISTRE = ${JSON.stringify(registre(), null, 1)};\n`;
if (process.argv[1] === import.meta.filename) writeFileSync(new URL("../serveur/src/registre.js", import.meta.url), ecrit());
