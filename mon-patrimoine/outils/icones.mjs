// Fabrique app/js/icones.js à partir de lucide-static (licence ISC). Usage : node outils/icones.mjs <dossier lucide-static/icons>
import { readFileSync, readdirSync, writeFileSync, existsSync } from "node:fs";
import { join } from "node:path";
const src = process.argv[2], noms = new Set(process.argv.slice(3));
const lire = (d) => readdirSync(d, { withFileTypes: true }).flatMap((f) => (f.isDirectory() ? lire(join(d, f.name)) : f.name.endsWith(".js") && f.name !== "icones.js" ? [readFileSync(join(d, f.name), "utf8")] : []));
const code = lire("app/js").join("\n");
for (const m of code.matchAll(/"([a-z0-9]+(?:-[a-z0-9]+)*)"/g)) if (existsSync(join(src, m[1] + ".svg"))) noms.add(m[1]);
for (const m of code.matchAll(/ico\(["'`]([a-z0-9-]+)["'`]/g)) { if (!existsSync(join(src, m[1] + ".svg"))) console.log("absente :", m[1]); else noms.add(m[1]); }
const corps = (n) => readFileSync(join(src, (n === "receipt" && existsSync(join(src, "receipt-euro.svg")) ? "receipt-euro" : n) + ".svg"), "utf8").replace(/<!--[\s\S]*?-->/g, "").replace(/<svg[\s\S]*?>|<\/svg>/g, "").replace(/\s+/g, " ").replace(/> </g, "><").replace(/ \/>/g, "/>").trim();
const liste = [...noms].sort();
writeFileSync("app/js/icones.js", `// Icônes Lucide, licence ISC (https://lucide.dev/license). Fichier produit par outils/icones.mjs.
const T = {
${liste.map((n) => `${JSON.stringify(n)}:${JSON.stringify(corps(n))}`).join(",\n")}
};
export const ico = (nom, t = 24, cl = "") => \`<svg class="i \${cl}" width="\${t}" height="\${t}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">\${T[nom] || T.package}</svg>\`;
export const existe = (nom) => nom in T;
`);
console.log(liste.length, "icônes");
