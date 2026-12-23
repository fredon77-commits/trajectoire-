// Une base D1 pour les tests, posée sur le SQLite intégré à Node. Mêmes méthodes, mêmes exigences.

import { DatabaseSync } from "node:sqlite";
import { readFileSync, readdirSync } from "node:fs";

const MIGRATIONS = new URL("../migrations/", import.meta.url);

class Requete {
  constructor(base, sql, valeurs = []) { Object.assign(this, { base, sql, valeurs }); }

  bind(...valeurs) {
    for (const v of valeurs) if (v === undefined || (typeof v === "object" && v !== null)) throw new Error("D1_TYPE_ERROR: valeur non acceptée");
    return new Requete(this.base, this.sql, valeurs);
  }

  executer() {
    const numeros = [...this.sql.matchAll(/\?(\d+)/g)].map((m) => Number(m[1]));
    const attendu = numeros.length ? Math.max(...numeros) : (this.sql.match(/\?/g) ?? []).length;
    if (attendu !== this.valeurs.length) throw new Error(`D1_ERROR: ${attendu} valeurs attendues, ${this.valeurs.length} reçues : ${this.sql}`);
    this.base.requetes++;
    const s = this.base.sqlite.prepare(this.sql.replace(/\?(\d+)/g, ":p$1"));
    const arguments_ = numeros.length ? [Object.fromEntries(this.valeurs.map((v, i) => [`p${i + 1}`, v]).filter(([k]) => numeros.includes(Number(k.slice(1)))))] : this.valeurs;
    if (/^\s*SELECT|\bRETURNING\b/i.test(this.sql)) return { results: s.all(...arguments_).map((l) => ({ ...l })), success: true, meta: { changes: 0 } };
    return { results: [], success: true, meta: { changes: Number(s.run(...arguments_).changes) } };
  }

  async run() { return this.executer(); }
  async all() { return this.executer(); }
  async first(colonne) { const l = this.executer().results[0] ?? null; return colonne && l ? l[colonne] : l; }
}

export class FauxD1 {
  constructor() {
    this.sqlite = new DatabaseSync(":memory:");
    this.requetes = 0;
    for (const f of readdirSync(MIGRATIONS).sort()) this.sqlite.exec(readFileSync(new URL(f, MIGRATIONS), "utf8"));
  }
  prepare(sql) { return new Requete(this, sql); }
  async batch(requetes) {
    this.sqlite.exec("BEGIN");
    try { const r = requetes.map((q) => q.executer()); this.sqlite.exec("COMMIT"); return r; } catch (e) { this.sqlite.exec("ROLLBACK"); throw e; }
  }
  /** Raccourci de lecture pour les tests. */
  lire(sql, ...valeurs) { return this.sqlite.prepare(sql).all(...valeurs).map((l) => ({ ...l })); }
}
