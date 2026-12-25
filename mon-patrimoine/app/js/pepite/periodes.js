// « hier », « la semaine dernière », « depuis la rentrée », « en novembre », « ces 3 derniers mois » : deux dates, et les mots pour le redire.
//   periodeDe(phrase, jour) -> { du, au, dit, mois, floue } ou null si la phrase ne parle d'aucun moment.
//     mois    la période est un mois entier de l'appli (« 2026-11 »)
//     floue   « depuis la naissance du petit » : un début que l'appli ne connaît pas
import { sans, MOIS } from "./nombres.js";

const NOMS = ["janvier", "février", "mars", "avril", "mai", "juin", "juillet", "août", "septembre", "octobre", "novembre", "décembre"], JOURS = ["dimanche", "lundi", "mardi", "mercredi", "jeudi", "vendredi", "samedi"];
const COURTS = { janv: 1, jan: 1, fev: 2, fevr: 2, avr: 4, juil: 7, sept: 9, oct: 10, nov: 11, dec: 12 }, CHIFFRES = { un: 1, une: 1, deux: 2, trois: 3, quatre: 4, cinq: 5, six: 6, sept: 7, huit: 8, neuf: 9, dix: 10, douze: 12, quinze: 15, vingt: 20, trente: 30 };
const p2 = (n) => String(n).padStart(2, "0"), iso = (d) => `${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())}`, date = (j) => { const [a, m, d] = j.split("-").map(Number); return new Date(a, m - 1, d); };
/** La date, décalée de n jours. */
export const decalerJour = (j, n) => { const d = date(j); d.setDate(d.getDate() + n); return iso(d); };
const debut = (cle) => `${cle}-01`, fin = (cle) => { const [a, m] = cle.split("-").map(Number); return iso(new Date(a, m, 0)); }, moisMoins = (cle, n) => { const [a, m] = cle.split("-").map(Number), d = new Date(a, m - 1 - n, 1); return `${d.getFullYear()}-${p2(d.getMonth() + 1)}`; };
/** « en novembre », « en novembre 2025 » si ce n'est pas cette année. */
export const enMois = (cle, jour) => `en ${NOMS[+cle.slice(5) - 1]}${cle.slice(0, 4) === jour.slice(0, 4) ? "" : ` ${cle.slice(0, 4)}`}`;
/** « le 3 octobre » */
export const leDate = (j) => `le ${+j.slice(8) === 1 ? "1er" : +j.slice(8)} ${NOMS[+j.slice(5, 7) - 1]}`;
const numero = (w) => { const i = MOIS.indexOf(w); return i >= 0 ? i + 1 : COURTS[w] || 0; };
const nombre = (w) => CHIFFRES[w] || (/^\d{1,2}$/.test(w || "") ? +w : 0);

export function periodeDe(phrase, jour) {
  const s = ` ${sans(phrase).replace(/['’`\-]/g, " ").replace(/[^a-z0-9 ]+/g, " ").replace(/\bdepuit?\b/g, "depuis").replace(/\b(ce|se|c|le|du|au|dernier|passe|par) moi\b/g, "$1 mois").replace(/\s+/g, " ").trim()} `, ce = jour.slice(0, 7), an = +jour.slice(0, 4), J = date(jour).getDay(), dans = (r) => s.match(r);
  const mois = (cle) => ({ du: debut(cle), au: cle === ce ? jour : fin(cle), dit: cle === ce ? "ce mois-ci" : enMois(cle, jour), mois: cle }), depuis = (du, dit) => ({ du, au: jour, dit });
  if (dans(/ (?:avant hier|avanthier) /)) { const d = decalerJour(jour, -2); return { du: d, au: d, dit: "avant-hier" }; }
  if (dans(/ (?:aujourd ?hui|aujourdhui|ajd|ajdh|auj|ce soir|ce matin|today) /)) return { du: jour, au: jour, dit: "aujourd’hui" };
  if (dans(/ (?:hier|hyer|ier) /)) { const d = decalerJour(jour, -1); return { du: d, au: d, dit: "hier" }; }
  if (dans(/ (?:week ?end|weekend|we|wk) /)) { const dernier = !!dans(/ (?:week ?end|weekend|we|wk) (?:dernier|passe|d avant|precedent) /), recul = J === 6 ? 0 : J === 0 ? 1 : J + 1, sam = decalerJour(jour, -recul - (dernier && (J === 6 || J === 0) ? 7 : 0)), dim = decalerJour(sam, 1); return { du: sam, au: dim > jour ? jour : dim, dit: J === 6 || J === 0 ? (dernier ? "le week-end dernier" : "ce week-end") : "le week-end dernier" }; }
  if (dans(/ semaines? (?:derniere|passee|d avant|precedente) /)) { const lundi = decalerJour(jour, -((J + 6) % 7) - 7); return { du: lundi, au: decalerJour(lundi, 6), dit: "la semaine dernière" }; }
  if (dans(/ (?:cette|7|la) semaine(?! prochaine| pro | qui vient| de) /) || dans(/ cette semaine /)) return depuis(decalerJour(jour, -((J + 6) % 7)), "cette semaine");
  let x = dans(/ (?:entre|du) (?:le )?(\d{1,2}|1er) (?:et|au) (?:le )?(\d{1,2}) (\w+)?/); if (x && !/^(?:euros?|e|balles)$/.test(x[3] || "")) { const n = numero(x[3]), a = parseInt(x[1], 10), b = +x[2], c0 = n ? `${n > +ce.slice(5) ? an - 1 : an}-${p2(n)}` : a > +jour.slice(8) ? moisMoins(ce, 1) : ce; if (a > 0 && a < b && b < 32) { const z = `${c0}-${p2(b)}`; return { du: `${c0}-${p2(a)}`, au: z > jour ? jour : z, dit: `du ${a === 1 ? "1er" : a} au ${b} ${NOMS[+c0.slice(5) - 1]}` }; } }
  if (dans(/ depuis noel /)) { const d = jour.slice(5) >= "12-25" ? `${an}-12-25` : `${an - 1}-12-25`; return depuis(d, "depuis Noël"); }
  x = dans(/ (printemps|hiver|automne) /); if (x) { const [a, b] = { printemps: ["03-20", "06-20"], automne: ["09-22", "12-20"], hiver: ["12-21", "03-19"] }[x[1]], y = x[1] === "hiver" ? (jour.slice(5) >= a && !dans(/ hiver (?:dernier|passe) /) ? an : an - 1) : jour.slice(5) >= a ? an : an - 1, z = `${x[1] === "hiver" ? y + 1 : y}-${b}`; if (dans(new RegExp(` depuis (?:le |l |cet )?${x[1]} `))) return depuis(`${y}-${a}`, `depuis ${leDate(`${y}-${a}`)}`); return { du: `${y}-${a}`, au: z > jour ? jour : z, dit: x[1] === "printemps" ? "au printemps" : x[1] === "hiver" ? "cet hiver-là" : "à l’automne" }; }
  if (dans(/ trimestre /)) { const q = Math.floor((+ce.slice(5) - 1) / 3) * 3 + 1, cle = `${an}-${p2(q)}`; if (dans(/ trimestre (?:dernier|passe|ecoule|precedent|d avant) /)) { const c0 = moisMoins(cle, 3), c1 = moisMoins(cle, 1); return { du: debut(c0), au: fin(c1), dit: `de ${NOMS[+c0.slice(5) - 1]} à ${NOMS[+c1.slice(5) - 1]}` }; } return depuis(debut(cle), `depuis ${NOMS[q - 1]}`); }
  x = dans(/ (?:(\d{1,2}|deux|trois|quatre|cinq|six|sept|huit|neuf|dix|douze|quinze|vingt|trente) derniers|depuis (\d{1,2}|un|deux|trois|quatre|cinq|six|sept|huit|neuf|dix|douze|quinze|vingt|trente)|(?:sur|ces|en|dans les|sur les) (\d{1,2}|deux|trois|quatre|cinq|six|sept|huit|neuf|dix|douze|quinze|vingt|trente)) (jours?|semaines?|mois|moi|ans?) /);
  if (x) { const n = nombre(x[1] || x[2] || x[3]), u = x[4]; if (n) { if (/^moi/.test(u)) return depuis(debut(moisMoins(ce, n - 1)), `sur ${n} mois, depuis ${NOMS[+moisMoins(ce, n - 1).slice(5) - 1]}`); if (/^an/.test(u)) return depuis(debut(moisMoins(ce, 12 * n - 1)), n === 1 ? "sur un an" : `sur ${n} ans`); const k = /^sem/.test(u) ? 7 * n : n; return depuis(decalerJour(jour, 1 - k), /^sem/.test(u) ? `sur ${n} semaine${n > 1 ? "s" : ""}` : `sur ${n} jours`); } }
  if (dans(/ (?:l an|l annee|lannee|annee) (?:dernier|derniere|passe|passee|precedente|d avant) /) || dans(/ lan dernier /)) return { du: `${an - 1}-01-01`, au: `${an - 1}-12-31`, dit: `en ${an - 1}` };
  if (dans(/ (?:cette annee|de l annee|cet annee|c t annee|sur l annee|l annee|depuis (?:le )?(?:debut (?:de )?)?(?:l )?annee|debut d annee|debut de l annee) /)) return depuis(`${an}-01-01`, "depuis janvier");
  x = dans(/ (?:en|annee|de) (20\d\d) /); if (x && !dans(new RegExp(` (?:${MOIS.join("|")}) ${x[1]} `))) { const a = +x[1]; return a === an ? depuis(`${an}-01-01`, "depuis janvier") : { du: `${a}-01-01`, au: `${a}-12-31`, dit: `en ${a}` }; }
  if (dans(/ (?:la |r)?rentree /)) { const a = jour.slice(5) >= "09-01" ? an : an - 1; return depuis(`${a}-09-01`, "depuis septembre"); }
  if (dans(/ (?:cet|l|de l|depuis l|cette) ete /)) { const a = jour.slice(5) >= "07-01" ? an : an - 1; return dans(/ depuis (?:cet |l )?ete /) ? depuis(`${a}-07-01`, "depuis juillet") : { du: `${a}-07-01`, au: jour < `${a}-08-31` ? jour : `${a}-08-31`, dit: `en juillet et août${a === an ? "" : ` ${a}`}` }; }
  if (dans(/ mois (?:dernier|passe|precedent|d avant|davant|dernie|derniers?) /) || dans(/ (?:dernier mois|moi dernier|moi passe) /)) return mois(moisMoins(ce, 1));
  // un mois dit par son nom, « depuis octobre », « le 3 octobre »
  const W = s.trim().split(" "), i = W.findIndex((w, k) => numero(w) && !(w === "mai" && W[k + 1] === "s") && !(w === "sept" && /^(?:mois|jours|semaines|euros?|ans)$/.test(W[k + 1] || "")) && !(w === "mars" && W[k - 1] === "tablette"));
  if (i >= 0) {
    const n = numero(W[i]), dite = /^20\d\d$/.test(W[i + 1] || "") ? +W[i + 1] : 0, a = dite || (n > +ce.slice(5) ? an - 1 : an), cle = `${a}-${p2(n)}`, j = /^\d{1,2}(?:er)?$/.test(W[i - 1] || "") ? parseInt(W[i - 1], 10) : 0;
    if (W[i - 1] === "depuis" || (W[i - 1] === "debut" && W[i - 2] === "depuis") || (W[i - 1] === "mois" && W.includes("depuis"))) return depuis(debut(cle), `depuis ${NOMS[n - 1]}${a === an ? "" : ` ${a}`}`);
    if (j > 0 && j < 32) { const d = `${cle}-${p2(j)}`; return W.includes("depuis") ? depuis(d, `depuis ${leDate(d)}`) : { du: d, au: d, dit: leDate(d) }; }
    return cle > ce ? null : mois(cle);
  }
  x = dans(/ depuis (?:le )?(\d{1,2}|1er|premier) /); if (x) { const n = x[1] === "premier" ? 1 : parseInt(x[1], 10); if (n > 0 && n < 32) { const cle = n > +jour.slice(8) ? moisMoins(ce, 1) : ce, d = `${cle}-${p2(n)}`; return depuis(d, `depuis ${leDate(d)}`); } }
  x = s.match(new RegExp(` (${JOURS.join("|")})(?: (?:dernier|passe))? `)); if (x && !dans(/ (?:jusqu|jusque|avant|d ici|prochain) /) && !dans(new RegExp(` (?:tous|tou|les|du|chaque|des) (?:les )?${x[1]}s? (?!dernier|passe)`))) { const w = JOURS.indexOf(x[1]), k = ((J - w + 7) % 7) || 7, d = decalerJour(jour, -k); return dans(/ depuis /) ? depuis(d, `depuis ${x[1]}`) : { du: d, au: d, dit: `${x[1]} dernier` }; }
  if (dans(/ (?:ce|se|c|du|de ce|le|ce|se) mois(?: ci| si)? /) || dans(/ (?:mois ci|mois si|moi ci|moi si|mois en cours|debut du mois) /)) return mois(ce);
  if (dans(/ depuis (?!quand)/)) return { du: "", au: jour, dit: "", floue: true };
  return null;
}
/** Le jour visé par « jusqu'à vendredi », « jusqu'à lundi prochain » : compté depuis aujourd'hui. */
export function jourProchain(phrase, jour) { const x = sans(phrase).match(new RegExp(`\\b(${JOURS.join("|")})\\b`)); if (!x) return null; return decalerJour(jour, ((JOURS.indexOf(x[1]) - date(jour).getDay() + 7) % 7) || 7); }
