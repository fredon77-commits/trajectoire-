// Le détail des dépenses d'un mois, préparé pour le propriétaire de la page d'essai, à sa demande : ce que sa page « Mon patrimoine » a compté, lu dans la base privée de la page (règle « owner » : lui seul), jamais écrit dans un fichier.
// Rien ne change sans son geste : une feuille montre chaque poste avant et après, puis tout s'annule d'un toucher. Ses soldes, ses charges et ses revenus ne bougent pas.
import { E, M, maj, photo, enDemo, bilanDe, moisNom, compteNom } from "../../app/js/etat.js";
import { h, ico, agir, bouton, rendre, dire, eur, ouvrir, fermer, feuille, inter, champ, pluriel, vibrer } from "../../app/js/ui.js";
import { ajouterCompte, avantBudget, comptesDe, dejaDansSolde, depense, depenseVue, mettreBudget, poserBudget, prevuVu, secours, somme, suivreBudgets } from "../../app/js/calculs/budget.js";
import { classer, plat, signer } from "../../app/js/calculs/classement.js";
import { apprendre, commercant } from "../../app/js/calculs/regles.js";
import { garder } from "../../app/js/services/versions.js";
import { sources } from "../../app/js/services/cours.js";

// Rubrique -> le nom du poste, son icône, et les noms sous lesquels il existe peut-être déjà.
const POSTES = { courses: ["Courses", "shopping-cart"], resto: ["Restaurant", "utensils", "restaurants", "resto"], transport: ["Essence et transport", "fuel", "transport et essence", "essence", "transport"], sante: ["Santé", "heart-pulse"], enfants: ["Enfants", "baby"], loisirs: ["Loisirs et sorties", "ticket", "loisirs", "sorties"], maison: ["Maison et vêtements", "sofa", "maison", "vetements"], divers: ["Autres dépenses", "package", "divers"] };
const DATE = /^\d{4}-\d{2}-\d{2}$/, jours = (a, b) => Math.abs(Date.parse(a) - Date.parse(b)) / 864e5;
/** Garde ce qui a la bonne forme : { mois, au, groupes: [{ nom, lignes: [{ date, montant, libelle, rubrique }] }], budgets: { rubrique: centimes } } ou null. */
export function lireDetail(d) {
  if (!/^\d{4}-\d{2}$/.test(d?.mois) || !DATE.test(d?.au) || !d.au.startsWith(d.mois)) return null;
  const groupes = (Array.isArray(d.groupes) ? d.groupes : []).map((g) => ({ nom: String(g?.nom ?? "").slice(0, 30), lignes: (Array.isArray(g?.lignes) ? g.lignes : []).filter((x) => DATE.test(x?.date) && x.date.startsWith(d.mois) && x.date <= d.au && Number.isInteger(x.montant) && x.montant > 0 && x.montant <= 1e7 && typeof x.libelle === "string" && x.libelle.trim()).slice(0, 400).map((x) => ({ date: x.date, montant: x.montant, libelle: x.libelle.trim().slice(0, 80), rubrique: Object.hasOwn(POSTES, x.rubrique) ? x.rubrique : "divers" })) })).filter((g) => g.lignes.length);
  return groupes.length ? { mois: d.mois, au: d.au, groupes, budgets: Object.fromEntries(Object.entries(d.budgets || {}).filter(([k, v]) => Object.hasOwn(POSTES, k) && Number.isInteger(v) && v > 0)) } : null;
}
export const versionDe = (D) => `${D.au}|${somme(D.groupes, (g) => g.lignes.length)}|${somme(D.groupes, (g) => somme(g.lignes, (x) => x.montant))}`;
/** Le compte proposé pour un groupe : celui de cette personne qui a déjà le plus de dépenses, sinon son premier. */
export function compteDe(g, m, e) {
  const nom = plat(g.nom), L = m.comptes.filter((c) => plat(`${c.nom} ${e.personnes.find((p) => p.id === c.personne)?.nom || ""}`).split(" ").includes(nom)), n = (c) => m.depenses.reduce((t, d) => t + (d.ops || []).filter((o) => (o.compte ?? d.compte) === c.id).length, 0);
  return ([...L].sort((a, b) => n(b) - n(a))[0] || m.comptes[0])?.id ?? null;
}
const trouver = (m, r) => { const [nom, , ...autres] = POSTES[r]; if (r === "divers") return secours(m) || m.depenses.find((d) => autres.includes(plat(d.nom))); for (const n of [plat(nom), ...autres]) { const d = m.depenses.find((x) => !x.fin && plat(x.nom) === n); if (d) return d; } return null; };

/** Ce que le détail ne connaît pas, jusqu'à son dernier jour : [{ id, nom, poste, montant, date, main }]. main : noté à la main. Les lignes de relevé des mêmes comptes sont remplacées, elles n'y sont pas. */
export function inconnues(m, D, comptes) {
  const L = D.groupes.flatMap((g) => g.lignes.map((x) => ({ ...x }))), ici = new Set(comptes), R = [];
  const tout = m.depenses.flatMap((d) => (d.ops || []).map((o) => ({ d, o, c: o.compte ?? d.compte }))).filter(({ o }) => !o.date || o.date <= D.au);
  for (const { d, o, c } of tout) if (!(o.sig && (ici.has(c) || m.comptes.length < 2))) {
    const j = L.filter((x) => !x.pris && x.montant === o.montant && o.date && jours(x.date, o.date) <= 4).sort((a, b) => jours(a.date, o.date) - jours(b.date, o.date))[0];
    if (j) j.pris = true; else R.push({ id: o.id, nom: o.note || d.nom, poste: d.nom, montant: o.montant, date: o.date || null, main: !o.sig });
  }
  return R;
}
/** Remplace le détail de tous[D.mois]. comptes : le compte de chaque groupe. garde : les lignes inconnues à laisser. budgets : les rubriques dont on prend aussi le budget. Rend le mois. */
export function poserDetail(tous, D, { comptes, garde = new Set(), budgets = new Set() }) {
  let m = tous[D.mois]; const avant = new Map(m.depenses.map((d) => [d.id, { vu: depenseVue(d), prevu: prevuVu(d), libre: d.budget === null || d.budget === undefined }])), restent = (o) => (!!o.date && o.date > D.au) || garde.has(o.id);
  const suit = (d) => { const a = avant.get(d.id); return !a || (!Number.isFinite(d.mois) && a.prevu <= a.vu); }; // ce poste n'avait pas de budget à lui : son prévu suit ce qui est dépensé
  const gardees = [], regle = new Map(), poser = (r, ops) => { let d = trouver(m, r); if (!d) { d = { id: `d-det-${r}`, nom: POSTES[r][0], icone: POSTES[r][1], budget: null, compte: ops[0].compte ?? m.comptes[0]?.id, ops: [], ...(r === "divers" ? { fin: true } : {}) }; m = { ...m, depenses: [...m.depenses, d] }; } const n = m.comptes.length < 2 ? d : ops.reduce((x, o) => (!o.compte ? x : x.compte ? ajouterCompte(x, o.compte) : { ...x, compte: o.compte }), d); m = { ...m, depenses: m.depenses.map((x) => (x.id === d.id ? { ...n, ops: [...(n.ops || []), ...ops] } : x)) }; };
  m = { ...m, depenses: m.depenses.map((d) => ({ ...d, ops: (d.ops || []).filter((o) => { if (restent(o)) gardees.push({ d: d.id, o: { ...o, ...(o.compte ?? d.compte ? { compte: o.compte ?? d.compte } : {}) } }); return false; }) })) };
  const seul = m.comptes.length < 2, paquets = new Map(); // rubrique -> ses lignes
  D.groupes.forEach((g, i) => { const compte = comptes[i], c = m.comptes.find((x) => x.id === compte), O = signer(g.lignes.map((x, k) => ({ id: `det-${i}-${k}`, date: x.date, montant: -x.montant, libelle: x.libelle }))), noms = classer(O);
    O.forEach((o, k) => { const r = g.lignes[k].rubrique, op = { id: o.id, montant: -o.montant, note: String(noms[k].nom).slice(0, 40), date: o.date, sig: o.sig, ...(seul ? {} : { compte }), ...(!c?.soldeLe || dejaDansSolde(m, compte, o.date) !== false ? { inclus: true } : {}), ...(avantBudget(m, o.date) ? { avant: true } : {}) }; paquets.set(r, [...(paquets.get(r) || []), op]); const q = commercant(op); if (q && !regle.has(q.cle)) regle.set(q.cle, { q, r }); });
    m = { ...m, releves: [...(m.releves || []).filter((r) => r.id !== `r-det-${i}-${D.au}`), { id: `r-det-${i}-${D.au}`, compte: compte ?? null, du: `${D.mois}-01`, au: D.au, ops: O.map((o) => ({ id: o.id, sig: o.sig, montant: o.montant })) }] }; });
  for (const [r, ops] of paquets) poser(r, ops);
  for (const { d, o } of gardees) { const q = regle.get(commercant(o)?.cle); if (q) poser(q.r, [o]); else m = { ...m, depenses: m.depenses.map((x) => (x.id === d ? { ...x, ops: [...x.ops, o] } : x)) }; }
  // Un poste vidé, sans budget à lui, s'en va : il ne montrait que ce qui est maintenant rangé ailleurs.
  const essence = trouver(m, "transport");
  m = { ...m, depenses: m.depenses.filter((d) => d.fin || d.ops.length || !(avant.get(d.id)?.vu ? suit(d) : essence && d !== essence && POSTES.transport.includes(plat(d.nom)) && !avant.get(d.id)?.prevu)).map((d) => {
    const r = Object.keys(D.budgets).find((k) => trouver(m, k)?.id === d.id); if (r && budgets.has(r)) return poserBudget({ ...d, mois: D.budgets[r] }, D.budgets[r]);
    if (!suit(d) || !d.ops.length) return d; const v = Math.max(0, depense(d)), L = comptesDe(d), F = (c) => Math.max(0, somme(d.ops.filter((o) => !o.avant && (o.compte ?? d.compte) === c), (o) => o.montant)), { leger, ...x } = mettreBudget(L.length > 1 ? { ...d, parts: Object.fromEntries(L.map((c) => [c, F(c)])) } : d, v);
    return v ? { ...x, leger: { a: v, de: { budget: 0 } } } : { ...x, budget: 0 };
  }) };
  m = suivreBudgets(m); tous[D.mois] = m; return { mois: m, regles: [...regle.values()] };
}

/** Les budgets du détail qui ne disent pas la même chose que les siens : [{ r, nom, v, sien, dit }]. dit : elle a fixé elle-même un budget pour le mois, on ne le change pas sans son geste. */
export const budgetsAutres = (m, D) => Object.entries(D.budgets).map(([r, v]) => { const d = trouver(m, r); return { r, nom: d?.nom ?? POSTES[r][0], v, sien: d ? prevuVu(d) : 0, dit: Number.isFinite(d?.mois) }; }).filter((x) => x.v !== x.sien);
const S = { D: null, comptes: {}, garde: null, budgets: null }, copie = (x) => JSON.parse(JSON.stringify(x)), vu = () => E.vus?.detail?.[S.D?.mois] === versionDe(S.D);
const pret = () => { const m = M(); return S.D && m && !enDemo() && m.cle === S.D.mois && m.genere && m.comptes.length && !vu() ? m : null; };
const lesComptes = (m) => S.D.groupes.map((g, i) => S.comptes[i] ?? compteDe(g, m, E)), choix = (m) => { const comptes = lesComptes(m), I = inconnues(m, S.D, comptes); if (!S.garde) S.garde = new Set(I.filter((x) => x.main).map((x) => x.id)); if (!S.budgets) S.budgets = new Set(budgetsAutres(m, S.D).filter((x) => !x.dit).map((x) => x.r)); return { comptes, I, garde: new Set(I.filter((x) => S.garde.has(x.id)).map((x) => x.id)), budgets: S.budgets }; };
const jourDit = (d) => { const j = +d.slice(8); return j === 1 ? "1er" : j; };
function vue() {
  const m = pret(); if (!m) return feuille("Tes dépenses sont à jour", "<p>Il n’y a plus rien à changer.</p>");
  const C = choix(m), G = budgetsAutres(m, S.D), T = { [m.cle]: copie(m) }, n = poserDetail(T, S.D, C).mois, a = bilanDe(m).finApres, b = bilanDe(n).finApres, nb = somme(S.D.groupes, (g) => g.lignes.length), dit = `${moisNom(m.cle)}`;
  const L = [...n.depenses.map((d) => { const x = m.depenses.find((y) => y.id === d.id); return { nom: d.nom, de: x ? depenseVue(x) : 0, a: depenseVue(d) }; }), ...m.depenses.filter((d) => !n.depenses.some((y) => y.id === d.id) && depenseVue(d)).map((d) => ({ nom: d.nom, de: depenseVue(d), a: 0 }))].filter((x) => x.de || x.a);
  const ligne = (nom, x, y, fort) => `<div class="ligne-info"><span>${fort ? `<b>${h(nom)}</b>` : h(nom)}</span><b>${x === y ? eur(y) : `<s>${eur(x)}</s> ${eur(y)}`}</b></div>`;
  return feuille(`Tes dépenses de ${dit}`, `<p>Voici les ${nb} dépenses que ta page « Mon patrimoine » a comptées du 1er au ${jourDit(S.D.au)} ${dit}. Toi seul les vois ici.</p>
  ${m.comptes.length > 1 ? S.D.groupes.map((g, i) => champ(`${h(g.nom)} a payé avec`, `<select class="saisie" data-c="det-compte" data-i="${i}">${m.comptes.map((c) => `<option value="${h(c.id)}"${c.id === C.comptes[i] ? " selected" : ""}>${h(compteNom(c.id, m))}</option>`).join("")}</select>`)).join("") : ""}
  <h3>Avant et après</h3><div class="carte liste">${L.map((x) => ligne(x.nom, x.de, x.a)).join("")}${ligne("Total", somme(m.depenses, depenseVue), somme(n.depenses, depenseVue), true)}</div>
  <div class="carte bag-fin" role="status"><span>Fin ${dit}</span><b class="${b < 0 ? "moins" : ""}">${a === b ? eur(a) : `<s>${eur(a)}</s>${ico("arrow-right", 16)}${eur(b)}`}</b></div>
  ${C.I.length ? `<h3>Pas dans « Mon patrimoine »</h3><div class="carte">${C.I.map((x) => inter("det-garde", C.garde.has(x.id), `Garder « ${h(x.nom)} »`, { aide: `${eur(x.montant)}${x.date ? `, le ${jourDit(x.date)}` : ""}, dans ${h(x.poste)}.`, d: { v: x.id } })).join("")}</div>` : ""}
  ${G.length ? `<h3>Ses budgets du mois</h3><div class="carte">${G.map((x) => inter("det-budgets", S.budgets.has(x.r), `${h(x.nom)} : ${eur(x.v)}`, { aide: x.dit ? `Tu as mis ${eur(x.sien)} ici.` : x.sien ? `Au lieu de ${eur(x.sien)}.` : "", d: { v: x.r } })).join("")}</div>` : ""}
  <p class="aide">Tes soldes et tes charges ne bougent pas. Je retiens où ranger ces commerçants pour tes prochains relevés.</p>`, { pied: bouton("Mettre ce détail", "det-ok", { icone: "check" }) + bouton("Garder le mien", "det-non", { cl: "creux" }) });
}
const repondu = () => { E.vus.detail = { ...E.vus.detail, [S.D.mois]: versionDe(S.D) }; };
export function mettre() {
  const m = pret(); if (!m) return void fermer("detail"); const C = choix(m), r = photo(), cle = m.cle; let R;
  maj(() => { R = poserDetail(E.mois, S.D, C); for (const { q, r: k } of R.regles) apprendre(E, q, { nom: trouver(R.mois, k)?.nom ?? POSTES[k][0], icone: POSTES[k][1] }); repondu(); });
  const revient = garder(r, { quoi: "Tes dépenses, comme sur Mon patrimoine", cle }); fermer("detail"); vibrer(); rendre(); dire(`C’est fait : ${eur(somme(M().depenses, depenseVue))} dépensés en ${moisNom(cle)}`, { annuler: revient }); return R;
}
agir({ "det-voir": () => ouvrir("detail", vue), "det-ok": () => mettre(), "det-non": () => { if (S.D) maj(repondu); fermer("detail"); dire("Rien n’a changé"); }, "det-budgets": (d) => { if (!S.budgets.delete(d.v)) S.budgets.add(d.v); vibrer(8); rendre(); }, "det-garde": (d) => { if (!S.garde.delete(d.v)) S.garde.add(d.v); vibrer(8); rendre(); }, "det-compte": (d, el) => { S.comptes[+d.i] = el.value; S.garde = null; rendre(); } });
// La feuille ne s'ouvre plus jamais seule (demande de Fred, 28/12) : elle attend dans « Actualiser », avec les autres lectures, tant qu'elle a quelque chose à changer.
sources.push({ id: "detail", icone: "list-checks", nom: "Détail de mes dépenses", action: "det-voir", detail: () => (pret() ? `Le détail ${/^[ao]/.test(moisNom(S.D.mois)) ? "d’" : "de "}${moisNom(S.D.mois)} est prêt` : null) });
export async function brancherDetail() {
  try { const db = await globalThis.claude?.use?.("db"); if (!db) return false; const s = await db.doc("depart/depenses").get(); S.D = s.exists ? lireDetail(s.data()) : null; } catch { S.D = null; }
  return !!S.D;
}
export const etatDetail = S;
