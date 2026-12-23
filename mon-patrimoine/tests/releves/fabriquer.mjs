// Fabrique tous les relevés fictifs et attendu.json. Les PDF et les .xls demandent Python (reportlab, pypdf), Chromium et LibreOffice :
//   node tests/releves/fabriquer.mjs               fichiers texte, .xlsx et attendu.json
//   node tests/releves/fabriquer.mjs --binaires    en plus les PDF et les .xls (déjà rangés dans le dossier)
import { execFileSync } from "node:child_process";
import { mkdtempSync, writeFileSync, copyFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, basename } from "node:path";
import { attendu, lourds, existe, ICI } from "./registre.mjs";
import "./france.mjs"; import "./europe.mjs"; import "./monde.mjs"; import "./normes.mjs"; import "./mechants.mjs";
import { pages } from "./pdf.mjs"; import { sources } from "./classeurs.mjs"; import { sources as ecrireSources } from "./sources.mjs";
export { attendu, lourds };

if (process.argv[1] === new URL(import.meta.url).pathname) {
  writeFileSync(join(ICI, "attendu.json"), "{\n" + Object.entries(attendu).map(([k, v]) => JSON.stringify(k) + ": " + JSON.stringify(v)).join(",\n") + "\n}\n");
  writeFileSync(join(ICI, "SOURCES.md"), ecrireSources(attendu));
  if (process.argv.includes("--binaires")) {
    const t = mkdtempSync(join(tmpdir(), "releves-")), plan = join(t, "plan.json");
    writeFileSync(plan, JSON.stringify(pages));
    execFileSync("python3", [join(ICI, "binaires.py"), plan, ICI], { stdio: "inherit" });
    const global = execFileSync("npm", ["root", "-g"], { encoding: "utf8" }).trim();
    execFileSync("node", [join(ICI, "binaires.cjs"), plan, ICI], { stdio: "inherit", env: { ...process.env, NODE_PATH: global } });
    for (const [chemin, octets] of Object.entries(sources)) {
      const x = join(t, basename(chemin) + "x"); writeFileSync(x, octets);
      execFileSync("soffice", ["--headless", "--convert-to", "xls:MS Excel 97", "--outdir", t, x], { stdio: "ignore" });
      copyFileSync(join(t, basename(chemin)), join(ICI, chemin));
    }
    rmSync(t, { recursive: true });
  }
  const manque = Object.keys(attendu).filter((k) => !lourds[k] && !existe(k));
  console.log(`${Object.keys(attendu).length} relevés, dont ${Object.keys(lourds).length} à la volée` + (manque.length ? ` ; manquent (relancer avec --binaires) : ${manque.join(", ")}` : ""));
}
