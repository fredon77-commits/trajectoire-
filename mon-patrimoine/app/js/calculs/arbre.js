// L'arbre du mois : toutes les lignes des relevés, et ce qui est noté à la main, chacune à l'endroit où elle compte. Une ligne se déplace d'un endroit à l'autre sans jamais être comptée deux fois.
import { ajouterCompte, avantBudget, dejaDansSolde, depense } from "./budget.js";
import { budgetVu, classer, nettoyer, plat } from "./classement.js";
import { deSig } from "./ranger.js";
import { jumelle, paieLaCharge } from "./semblables.js";

const ID = () => `a-${Math.random().toString(36).slice(2, 10)}`;
/** Toutes les lignes du mois : { id, sig, date, montant (négatif : sorti), nom, libelle, compte, quoi, d, x, o, main }.
 *  quoi : "depense" (d : le poste, o : l'opération), "charge" ou "revenu" (x : la ligne du mois), "cote" (x : le versement), "rien" (pas comptée). main : notée à la main. */
export function lignes(m) {
  const L = [], par = (l) => new Map((m[l] || []).map((x) => [x.id, x])), C = par("charges"), R = par("revenus"), ou1 = m.comptes?.[0]?.id ?? null, traces = (m.releves || []).flatMap((r) => (r.ops || []).map((t) => ({ t, compte: r.compte ?? ou1 }))), ids = new Set(traces.map((x) => x.t.id));
  // Deux comptes peuvent avoir la même ligne le même jour (deux tickets de bus) : on cherche par identifiant, puis par signature sur le même compte.
  const dep = new Map(), orphelins = new Map(), O = (m.depenses || []).flatMap((d) => (d.ops || []).map((o) => ({ d, o }))); for (const x of O) if (x.o.sig) { const c = `${x.o.compte ?? x.d.compte ?? ou1}|${x.o.sig}`; dep.set(x.o.id, x); if (!ids.has(x.o.id)) orphelins.set(c, x); }
  const V = (m.versements || []).filter((v) => v.sig), cote = new Map(V.map((v) => [v.id, v])), libres = V.filter((v) => !ids.has(String(v.id).replace(/^v-/, ""))), pris = new Set(), vus = new Set();
  const poser = (t, compte) => {
    const s = deSig(t.sig), k = `${compte}|${t.sig}`; if (!s || vus.has(k)) return; vus.add(k); const x = dep.get(t.id) || orphelins.get(k), v = x ? null : cote.get(`v-${t.id}`) || libres.find((y) => y.sig === t.sig && !pris.has(y)), c = C.get(t.ligne), r = R.get(t.ligne); if (x) pris.add(x.o); if (v) pris.add(v);
    L.push({ id: x?.o.id ?? t.id, sig: t.sig, t, date: x?.o.date || s.date, montant: x ? -x.o.montant : s.montant, nom: x?.o.note || nettoyer(s.libelle) || s.libelle, libelle: s.libelle, compte: x?.o.compte ?? compte, ...(x ? { quoi: "depense", ...x, ...(x.o.rembourse ? { lie: true } : {}) } : v ? { quoi: "cote", x: v } : c ? { quoi: "charge", x: c } : r ? { quoi: "revenu", x: r } : { quoi: "rien" }) });
  };
  for (const { t, compte } of traces) poser(t, compte);
  for (const { d, o } of O) if (o.sig && !pris.has(o)) poser({ id: o.id, sig: o.sig, montant: -o.montant }, o.compte ?? d.compte ?? ou1);
  for (const { d, o } of O) if (!pris.has(o)) L.push({ id: o.id, date: o.date || "", montant: -o.montant, nom: o.note || d.nom, compte: o.compte ?? d.compte ?? ou1, quoi: "depense", d, o, main: true, ...(o.rembourse ? { lie: true } : {}) });
  return L.sort((a, b) => b.date.localeCompare(a.date) || Math.abs(b.montant) - Math.abs(a.montant));
}
/** Une ligne que le site n'a pas su ranger, et que personne n'a confirmée. */
export const aPlacer = (l) => l.quoi === "depense" && !!l.d.fin && !!l.sig && !l.o.garder && !l.lie && l.montant < 0;
/** Les branches, dans l'ordre du mois : { cle, groupe ("sort", "entre" ou "hors"), quoi, d, nom, L, total }. Une branche sans ligne n'est pas là. */
export function branches(m, L = lignes(m)) {
  const G = [], une = (cle, groupe, quoi, nom, X, d) => { if (X.length) G.push({ cle, groupe, quoi, nom, d, L: X, total: X.reduce((t, l) => t + l.montant, 0) }); };
  const postes = (m.depenses || []).map((d) => ({ d, X: L.filter((l) => l.d === d) })), poids = ({ X }) => X.reduce((t, l) => t - l.montant, 0);
  for (const { d, X } of postes.sort((a, b) => !!b.d.fin && b.X.some(aPlacer) ? 1 : !!a.d.fin && a.X.some(aPlacer) ? -1 : poids(b) - poids(a))) une(`d:${d.id}`, "sort", "depense", d.nom, X, d); // ce qui attend une place d'abord, puis du plus gros au plus petit
  for (const [q, groupe, nom] of [["charge", "sort", "Charges fixes"], ["revenu", "entre", "Rentrées"], ["cote", "hors", "Mis de côté"], ["rien", "hors", "Pas comptées"]]) une(q, groupe, q, nom, L.filter((l) => l.quoi === q));
  return G;
}
/** Les endroits où cette ligne peut aller. Une saisie à la main change seulement de poste. */
export const possibles = (l, { epargne = true } = {}) => (l.main ? [] : l.montant > 0 ? ["revenu", "rien"] : ["charge", ...(epargne ? ["cote"] : []), "rien"]);
const court = (t) => String(t || "").slice(0, 40);
// Un poste à 0 € où l'on range une ligne suit ce qui y est dépensé, comme à l'import : « 16 € sur 16 € », pour ce mois seulement. Sinon la ligne sortie laisserait un budget fantôme.
const suivre = (d) => { const nul = d.budget === 0 || (d.leger?.de?.budget === 0 && d.leger.a === d.budget); if (!nul || Number.isFinite(d.mois) || !(d.ops || []).every((o) => o.sig)) return d; const v = Math.max(0, depense(d)); if (v === d.budget) return d; const { leger, ...x } = budgetVu(d, v); return v ? { ...x, leger: { a: v, de: { budget: 0 } } } : x; };
/** Déplace une ligne. cible : { quoi: "depense", id } ou { quoi: "depense", nom, icone } (poste à créer), { quoi: "charge" | "revenu" | "cote" | "rien" }.
 *  Change m, et rend { nom, poste, avec } (avec : la charge ou le revenu déjà prévu qu'elle rejoint), ou null si rien ne bouge. */
export function basculer(m, id, cible, { neuf = ID } = {}) {
  const l = lignes(m).find((x) => x.id === id), vers = cible.vers ? m.charges.find((x) => x.id === cible.vers) : null; if (!l || l.lie || (cible.vers ? !vers || vers === l.x : cible.quoi !== "depense" && !possibles(l).includes(cible.quoi))) return null;
  if (vers ? false : cible.quoi === "depense" ? l.d && (cible.id ? l.d.id === cible.id : plat(l.d.nom) === plat(cible.nom)) : l.quoi === cible.quoi) return null;
  const suivie = !!l.t && (m.releves || []).some((r) => r.ops?.includes(l.t)), t = suivie ? l.t : { id: l.id, sig: l.sig, montant: l.montant }, v = Math.abs(l.montant), seul = (m.comptes || []).length < 2, liste = { charge: "charges", revenu: "revenus" };
  const dedans = l.o ? !!l.o.inclus : l.quoi === "cote" ? !!l.x.inclus : l.x ? l.x.etat === "inclus" : t.inclus ?? dejaDansSolde(m, l.compte, l.date) === true, etat = dedans ? "inclus" : "passe";
  // La ligne quitte l'endroit où elle est. Une charge ou un revenu qui n'a plus de ligne s'en va avec elle, sauf s'il était prévu avant qu'on l'y range : il reprend alors son montant.
  const touchees = new Set(); let d0 = null;
  if (l.quoi === "depense") { d0 = l.d.id; l.d.ops = l.d.ops.filter((o) => o !== l.o); touchees.add(d0); }
  else if (l.quoi === "cote") m.versements = m.versements.filter((x) => x !== l.x);
  else if (liste[l.quoi]) { const k = liste[l.quoi], reste = m.releves.flatMap((r) => r.ops || []).filter((y) => y.ligne === l.x.id && y !== t).length; const { rendre } = t;
    if (rendre) m[k] = m[k].map((x) => (x === l.x ? rendre : x)); else if (reste && l.x.montant > v) l.x.montant -= v; else m[k] = m[k].filter((x) => x !== l.x); }
  delete t.ligne; delete t.inclus; delete t.rendre;
  if (!suivie && l.sig && cible.quoi !== "depense" && cible.quoi !== "cote") (m.releves ??= []).push({ id: `r-${l.id}`, compte: l.compte, ops: [t] }); // une ligne venue d'un vieux relevé, sans trace : on lui en fait une pour ne jamais la perdre
  const lier = (ligne, plus = {}) => { Object.assign(t, { ligne, ...plus }); }, nom = court(l.nom), R = { nom, poste: null, avec: null };
  if (cible.quoi === "depense") {
    let d = m.depenses.find((x) => (cible.id ? x.id === cible.id : plat(x.nom) === plat(cible.nom)));
    if (!d) { d = { id: neuf(), nom: court(cible.nom), icone: cible.icone || "tag", budget: 0, compte: l.compte, ops: [] }; const i = m.depenses.findIndex((x) => x.fin); m.depenses.splice(i < 0 ? m.depenses.length : i, 0, d); }
    const o = l.o ? { ...l.o, ...(l.sig ? { garder: true } : {}) } : { id: t.id, montant: -l.montant, note: nom, date: l.date, sig: l.sig, garder: true, ...(seul || !l.compte ? {} : { compte: l.compte }), ...(dedans ? { inclus: true } : {}), ...(avantBudget(m, l.date) ? { avant: true } : {}) };
    (d.ops ??= []).push(o); R.poste = d.id; R.avec = d.nom; touchees.add(d.id); lier(d.id);
    if (!seul && o.compte) m.depenses = m.depenses.map((x) => (x.id !== d.id ? x : x.compte ? ajouterCompte(x, o.compte) : { ...x, compte: o.compte }));
  } else if (cible.quoi === "cote") m.versements = [...(m.versements || []), { id: `v-${t.id}`, montant: v, nom, date: l.date, sig: l.sig, ...(dedans ? { inclus: true } : {}) }];
  else if (cible.quoi === "rien") t.inclus = dedans;
  else {
    // Déjà prévue ce mois-ci, sous le même nom ou presque, et pas encore reconnue sur un relevé : c'est elle, on ne l'ajoute pas une deuxième fois.
    const k = liste[cible.quoi], prises = new Set((m.releves || []).flatMap((r) => (r.ops || []).map((y) => y.ligne))), jour = +l.date.slice(8), libres = m[k].filter((x) => !prises.has(x.id) && x.montant > 0 && !x.reporte), j = vers ? null : jumelle(l.nom, v, libres, { jour, revenu: k === "revenus" }), x = vers ? m[k].find((y) => y.id === vers.id) : j && j.lien !== "montant" ? j.x : null;
    if (x) { const { auto, main, dedans: q, ...y } = x; m[k] = m[k].map((z) => (z === x ? { ...y, montant: v, etat, ...(vers && !seul && l.compte ? { compte: l.compte } : {}), ...(vers && !y.jour && jour ? { jour } : {}) } : z)); lier(x.id, { rendre: structuredClone(x) }); R.avec = x.nom; }
    else { const z = { id: `${k[0]}-${t.id}`, nom, icone: k === "charges" ? "receipt" : "banknote", montant: v, etat, compte: l.compte ?? m.comptes?.[0]?.id, jour, ...(k === "revenus" ? { unefois: true } : {}) }; m[k] = [...m[k].filter((y) => y.id !== z.id), z]; lier(z.id); }
  }
  m.depenses = m.depenses.map((d) => (touchees.has(d.id) ? suivre(d) : d)); return R;
}
/** Le même paiement écrit deux fois : une charge notée à la main, et la ligne qui la paie, lue dans un relevé ou notée ailleurs. [{ cle, c (la charge), l (la ligne), sur }]. non : les paires que la personne a dites différentes. */
export function doubles(m, { non = {} } = {}) {
  const L = lignes(m), prises = new Set((m.releves || []).flatMap((r) => (r.ops || []).map((t) => t.ligne)).filter(Boolean)), libres = m.charges.filter((c) => c.montant > 0 && !c.reporte && !prises.has(c.id)); if (!libres.length) return [];
  const V = L.filter((l) => l.montant < 0 && !l.lie && (l.quoi === "depense" || (l.quoi === "charge" && l.x.id === `c-${l.t?.id}`))), P = [];
  for (const c of libres) for (const l of V) { const cle = `payee:${c.id}:${l.id}`; if (non[cle]) continue; const s = paieLaCharge(c, { nom: l.nom, libelle: l.libelle || `${l.nom} ${l.main && l.d ? l.d.nom : ""}`, montant: -l.montant, jour: +l.date.slice(8) || null }); if (s) P.push({ cle, c, l, sur: s === "sur", ecart: Math.abs(c.montant + l.montant) }); }
  const C = new Set(), D = new Set(); return P.sort((a, b) => b.sur - a.sur || a.ecart - b.ecart).filter((p) => !C.has(p.c.id) && !D.has(p.l.id) && C.add(p.c.id) && D.add(p.l.id)); // chaque charge et chaque ligne une seule fois, la meilleure d'abord
}
/** N'en compter qu'un : la charge reste, avec le vrai montant et le vrai jour, et la ligne la rejoint. Change m. */
export const fondre = (m, { c, l }) => basculer(m, l.id, { quoi: "charge", vers: c.id });
/** Les autres lignes du même commerçant, rangées ailleurs : on propose de les déplacer aussi. */
export function memes(m, l, cles) { const k = cles?.get(l.id); return k ? lignes(m).filter((x) => x.id !== l.id && !x.main && !x.lie && cles.get(x.id) === k && Math.sign(x.montant) === Math.sign(l.montant)) : []; }
/** Ce que le site sait de chaque ligne importée : { cle, apprenable, nature, cat, sur, genre, poste, nom }, par identifiant. */
export function relire(e, m, L = lignes(m)) {
  const X = L.filter((l) => l.sig); return new Map(classer(X.map((l) => ({ id: l.id, date: l.date, montant: deSig(l.sig).montant, libelle: l.libelle })), { postes: m.depenses, charges: m.charges, revenus: m.revenus, comptes: m.comptes, personnes: [...(e.personnes || []), { nom: e.prenom }], appris: e.appris }).map((o) => [o.id, o]));
}
