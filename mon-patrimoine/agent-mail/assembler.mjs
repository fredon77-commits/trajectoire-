// Fabrique le script unique à coller dans Apps Script.
//   node agent-mail/assembler.mjs            écrit a-coller/Code.gs
//   node agent-mail/assembler.mjs --verifier  dit seulement s’il est à jour
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

const ici = dirname(fileURLToPath(import.meta.url));
const MARQUE = "/* @@BASE-DE-CONNAISSANCES@@ */";
export const SORTIE = join(ici, "a-coller", "Code.gs");

export function assembler() {
  const base = readFileSync(join(ici, "base-de-connaissances.js"), "utf8");
  const code = readFileSync(join(ici, "Code.gs"), "utf8");
  if (code.split(MARQUE).length !== 2) throw new Error("Code.gs doit contenir la marque une seule fois.");
  const sansExport = base.replace(/^export const CONNAISSANCES/m, "const CONNAISSANCES");
  if (sansExport === base || /^\s*(import|export)\s/m.test(sansExport)) throw new Error("La base doit exporter CONNAISSANCES, et rien d’autre.");
  // Fonction de remplacement : un « $ » dans la base ne doit pas être interprété.
  return code.replace(MARQUE, () => sansExport.trim());
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const texte = assembler();
  if (process.argv.includes("--verifier")) {
    const ajour = readFileSync(SORTIE, "utf8") === texte;
    console.log(ajour ? "a-coller/Code.gs est à jour." : "a-coller/Code.gs n’est pas à jour : relance sans --verifier.");
    process.exitCode = ajour ? 0 : 1;
  } else {
    mkdirSync(dirname(SORTIE), { recursive: true });
    writeFileSync(SORTIE, texte);
    console.log(`Écrit : ${SORTIE} (${Math.round(texte.length / 1024)} Ko)`);
  }
}
