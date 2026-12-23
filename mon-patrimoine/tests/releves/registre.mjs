// Registre des fichiers fabriqués et de leur résultat attendu.
import { mkdirSync, writeFileSync, existsSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { plus } from "./outils.mjs";

export const ICI = dirname(fileURLToPath(import.meta.url));
const ECRIRE = process.argv[1]?.endsWith("fabriquer.mjs"); // les essais relisent le registre sans rien réécrire
export const attendu = {}, lourds = {};
const poli = (s) => s.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();

// Résumé d'un compte : nombre, rentrées, sorties, première et dernière date, soldes, libellés témoins.
export function resume(ops, { debut = null, soldes = true, soldeDebut, soldeFin, ...reste } = {}) {
  const somme = (l) => l.reduce((t, o) => t + o.m, 0), jours = ops.map((o) => o.d).sort();
  const mots = (t) => poli(t).split(/[^\p{L}\p{N}]+/u).filter(Boolean).sort((a, b) => b.length - a.length);
  const temoin = (o) => ({ date: o.d, ...(o.v && o.v !== o.d ? { valeur: o.v } : {}), montant: o.m, contient: o.t || mots(o.nom || o.l).find((x) => poli(o.l).includes(x)) || mots(o.l)[0] });
  const choisis = [...new Set([0, Math.floor(ops.length / 2), ops.length - 1])].filter((i) => ops[i]).map((i) => temoin(ops[i]));
  return { ...reste, n: ops.length, entrees: somme(ops.filter((o) => o.m > 0)), sorties: somme(ops.filter((o) => o.m < 0)), de: jours[0] ?? null, a: jours.at(-1) ?? null, ...(ops.some((o) => o.v && o.v !== o.d) ? { valeur: { de: ops.map((o) => o.v || o.d).sort()[0], a: ops.map((o) => o.v || o.d).sort().at(-1) } } : {}),
    soldeDebut: soldeDebut ?? (soldes && debut !== null ? debut : null), soldeFin: soldeFin ?? (soldes && debut !== null ? debut + somme(ops) : null), temoins: choisis };
}
// Ajoute le solde après chaque opération, et une date de valeur.
export const courir = (ops, debut) => { let s = debut; return ops.map((o, i) => ({ ...o, s: (s += o.m), v: plus(o.d, i % 4 === 3 ? 1 : 0) })); };
export const inverse = (l) => [...l].reverse();

// f(chemin, méta, comptes attendus, octets). octets absent = fichier déjà fabriqué par les outils (PDF, XLS), ou fabriqué à la volée (lourd).
export function f(chemin, meta, comptes, octets) {
  if (attendu[chemin]) throw new Error("deux fois " + chemin);
  attendu[chemin] = { mode: "lu", ...meta, comptes: Array.isArray(comptes) ? comptes : [comptes] };
  if (typeof octets === "function") { lourds[chemin] = octets; attendu[chemin].lourd = true; return; }
  if (!octets || !ECRIRE) return;
  mkdirSync(dirname(join(ICI, chemin)), { recursive: true });
  writeFileSync(join(ICI, chemin), octets);
}
// colonnes écrites en court : "d0 l2,5 m7 s8 v9 jma" (d date, l libellé, m montant, - débit, + crédit, x sens, s solde, v devise)
export function C(court) {
  const r = {};
  for (const t of court.split(" ")) {
    if (/^(jma|mja|amj)$/.test(t)) r.ordre = t;
    else if (t[0] === "l") r.libelle = t.slice(1).split(",").map(Number);
    else r[{ d: "date", m: "montant", "-": "debit", "+": "credit", x: "sens", s: "solde", v: "devise" }[t[0]]] = +t.slice(1);
  }
  return r;
}
export const existe = (c) => existsSync(join(ICI, c));
