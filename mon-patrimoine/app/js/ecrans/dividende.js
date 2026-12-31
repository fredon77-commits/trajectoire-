// « J'ai reçu un dividende » : le compte, le nom de ce qui l'a versé, la date, le montant, puis les détails si on veut. La même feuille sert à corriger.
// Le nom est libre. S'il est celui d'une ligne du compte, le dividende va sur elle ; sinon, sur le compte noté en un seul montant ; sinon, une ligne sans valeur est créée pour le porter.
import { E, auj, photo } from "../etat.js";
import { VERSEURS, CONTRATS, sourcesDe, aLoyer } from "../calculs/rapporte.js";
import { classeDe, enveloppeDe, interetsDedans, opsDe } from "../calculs/mouvements.js";
import { h, ico, eur, agir, bouton, champ, texte, montant, feuille, ouvrir, fermer, dire, vibrer, rendre, nombre, aller, faire } from "../ui.js";
import { A, ajouterPrevu, oterPrevu, sansPrevu } from "./actif.js"; import { essai, passer, champArgent } from "./bouge.js";
import { lignes, portefeuilles, prenom, enLettres } from "./periodes.js";

const D = {}, plat = (t) => String(t || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim(), trouver = (v) => E.actifs.find((a) => a.id === v);
const verse = (p) => !aLoyer(p.a) && (VERSEURS.includes(p.c.id) || CONTRATS.includes(p.c.id)), entier = (a) => !!classeDe(a).contrat;
/** Les comptes d'où peut venir un dividende. Une ligne vendue garde le sien : son dernier dividende peut arriver après. */
export const comptes = () => portefeuilles(lignes("biens", "tous").filter(verse)).map((p) => ({ ...p, dit: [p.nom, !p.dit && p.plateforme, prenom(p.qui)].filter(Boolean).join(", ") }));
const leCompte = () => comptes().find((c) => c.cle === D.compte) || null, global = (c) => c?.positions.find((p) => entier(p.a))?.a || null;
/** Ce qu'on peut toucher au lieu d'écrire : les lignes du compte, les SCPI du contrat, les noms déjà notés. */
export function propositions(c) {
  if (!c) return []; const L = [], vus = new Set(), mettre = (nom, actif, src = null, dit = null) => { const k = plat(nom); if (k && !vus.has(k)) { vus.add(k); L.push({ nom, actif, src, dit }); } };
  for (const p of c.positions) { if (!entier(p.a)) mettre(p.a.nom, p.a.id); for (const s of sourcesDe(p.a)) mettre(s.nom, p.a.id, s.id, s.montant); }
  for (const p of c.positions) for (const o of [...opsDe(p.a)].reverse()) if (o.nom) mettre(o.nom, p.a.id);
  return L;
}
/** Le compte n'a qu'une ligne qui verse : c'est elle. */
const seule = (c) => { const P = propositions(c); return P.length === 1 && !global(c) ? P[0].nom : ""; };
const choisie = () => propositions(leCompte()).find((x) => plat(x.nom) === plat(D.nom)) || null;
// Sur quelle ligne l'écrire. Une ligne nouvelle n'a pas de valeur : elle ne change pas le patrimoine.
function cible() {
  const c = leCompte(), x = choisie(), nom = D.nom.trim(); if (!c) return null;
  if (x) { const a = trouver(x.actif); return { actif: a.id, src: x.src, nom: x.src || plat(a.nom) === plat(nom) ? null : nom }; }
  const g = global(c); if (g) return { actif: g.id, src: null, nom: nom || null }; if (!nom) return null;
  const u = c.positions[0].a, e = enveloppeDe(u); return { actif: { classe: e === "scpi" ? "scpi" : e === "crowdfunding" ? "crowdfunding-immo" : "action", nom, enveloppe: e, plateforme: c.plateforme, qui: c.qui }, src: null, nom: null };
}
const dedans = () => { const t = cible(), a = t && trouver(t.actif); return !!a && interetsDedans(a); }, retenue = () => !["pea", "assurance-vie", "per"].includes(leCompte()?.enveloppe);
function geste() {
  const t = cible(); if (!t || !(D.montant > 0) || !D.d) return null; const plus = { date: D.d, montant: D.montant, src: t.src, nom: t.nom, parts: D.parts > 0 ? D.parts : null, impot: retenue() && D.impot > 0 ? D.impot : null }, argent = { ...(A.argent ? { argent: A.argent } : {}), ...(A.solde === null ? {} : { solde: A.solde }) };
  return D.op ? { type: "corriger", actif: D.actif, op: D.op, ...(t.actif === D.actif ? {} : { vers: t.actif }), ...plus, ...argent } : { type: "revenu", actif: t.actif, ...plus, ...argent };
}
const puces = (a, L, on) => `<div class="puces">${L.map(([v, t]) => `<button type="button" class="puce ${on === v ? "on" : ""}" data-a="${a}" data-v="${h(v)}" aria-pressed="${on === v}">${h(t)}</button>`).join("")}</div>`;
const MONTRE = 8;
const aVenir = () => !D.op && !!D.d && D.d > auj();
function vue() {
  const C = comptes(), c = leCompte(), x = choisie(), tape = plat(D.nom), P = propositions(c), vues = (x || !tape ? P : P.filter((y) => plat(y.nom).includes(tape))).slice(0, D.toutes ? 60 : MONTRE), g = geste(), s = g && essai(g);
  return feuille(D.op ? `Dividende du ${enLettres(D.source.d)}` : "J’ai reçu un dividende", `<div class="champ" id="div-compte"><span class="et">Sur quel compte ?</span>${puces("div-compte", C.map((y) => [y.cle, y.dit]), D.compte)}<button type="button" class="lien" data-a="div-ailleurs">Il n’est pas dans la liste</button></div>
  ${c ? `<div class="champ" id="div-nom"><span class="et">Quel dividende ?</span>${texte("div-nom", D.nom, { ph: "Le nom de l’action, de l’ETF, du fonds…", max: 60, nom: "Nom du dividende" })}${vues.length && !(vues.length === 1 && x) ? puces("div-qui", vues.map((y) => [y.nom, y.nom]), x?.nom) : ""}${!D.toutes && P.length > MONTRE && (x || !tape) ? `<button type="button" class="lien" data-a="div-toutes">Voir toutes mes lignes</button>` : ""}</div>` : ""}
  ${champ("Reçu quand ?", `<input class="saisie ac-date" type="date" ${D.op ? `max="${auj()}" ` : ""}value="${D.d || ""}" data-i="div-d">`, D.op ? "" : aVenir() ? "Date à venir : je le garde en « prévu », sans le compter." : "Une date à venir ? Je le garde en « prévu ».")}
  <div class="champ" id="div-montant"><span class="et">Combien ?</span>${montant("div-montant", D.montant, { gros: true, nom: "Montant du dividende" })}<small>${D.impot > 0 && retenue() ? "Avant l’impôt retenu." : "Le montant avant impôt, s’il est écrit."}${D.parts > 0 && D.montant > 0 ? ` Soit <b>${eur(D.montant / D.parts)}</b> par part.` : ""}</small></div>
  ${D.detail ? `<div class="deux">${champ("Nombre de parts", `<input class="saisie" inputmode="decimal" enterkeyhint="done" autocomplete="off" maxlength="14" placeholder="Facultatif" value="${D.parts === null ? "" : h(String(D.parts).replace(".", ","))}" data-i="div-parts">`)}${retenue() ? champ("Impôt déjà retenu", montant("div-impot", D.impot, { ph: "Facultatif", nom: "Impôt déjà retenu" })) : ""}</div>${D.impot > 0 && D.montant > D.impot && retenue() ? `<p class="op-dit">${ico("hand-coins", 18)}<span>Tu as touché <b>${eur(D.montant - D.impot)}</b>.</span></p>` : ""}` : `<button type="button" class="lien" data-a="div-detail">Plus de détails : parts, impôt retenu</button>`}
  ${!s || aVenir() ? "" : dedans() ? `<p class="aide">${ico("info", 16)} <span>L’argent reste dans ton contrat : je l’ajoute à sa valeur.</span></p>` : D.op && !A.argent && g.vers === undefined ? "" : champArgent(s, 1, { solde: A.solde, choisi: A.argent })}`, { pied: bouton(D.op ? "Enregistrer" : aVenir() ? "Ajouter aux prévus" : "C’est noté", "div-ok") + (D.op ? bouton("Supprimer ce dividende", "div-suppr", { cl: "creux rouge", icone: "trash-2" }) : "") });
}
const non = (ou, t) => { vibrer([20, 40, 20]); dire(t, { ton: "non" }); ou?.scrollIntoView?.({ block: "center", behavior: "smooth" }); };
const num = (el, k) => { const n = nombre(el.value), v = n === null ? null : k === "parts" ? n : Math.round(n * 100), faux = Number.isNaN(v) || v < 0 || v > 1e11; el.closest(".euro")?.classList.toggle("faux", faux); if (!faux) { D[k] = v; rendre(); } };
const montrer = (actif) => ouvrir("div", vue, { sur: () => ({ actif: actif || null }) });
/** Un dividende neuf. v : la ligne déjà choisie, s : la SCPI d'un contrat. */
export function noterDividende({ v = null, s = null } = {}) {
  const C = comptes(), a = v && trouver(v), c = a ? C.find((y) => y.positions.some((p) => p.id === a.id)) : C.length === 1 ? C[0] : null, src = a && sourcesDe(a).find((y) => y.id === s), nom = src?.nom || (a && !entier(a) ? a.nom : a ? "" : seule(c));
  A.argent = A.solde = null; Object.assign(D, { prevu: null, op: null, actif: null, compte: c?.cle || null, nom, d: auj(), montant: src?.montant ?? null, auto: src?.montant ?? null, parts: null, impot: null, detail: false, toutes: false, source: {} }); montrer(v);
}
/** Corriger un dividende déjà noté. Faux si ce mouvement ne se corrige pas ici. */
export function revoirDividende(a, o) {
  const c = comptes().find((y) => y.positions.some((p) => p.id === a.id)); if (!c || (CONTRATS.includes(a.classe) && !o.src && !o.nom)) return false;
  A.argent = A.solde = null; Object.assign(D, { op: o.id, actif: a.id, compte: c.cle, nom: o.src ? sourcesDe(a).find((s) => s.id === o.src)?.nom || "SCPI" : o.nom || (entier(a) ? "" : a.nom), d: o.d, montant: o.montant, auto: null, parts: o.parts ?? null, impot: o.impot ?? null, detail: o.parts > 0 || o.impot > 0, toutes: false, source: { d: o.d } }); montrer(a.id); return true;
}
agir({
  "div-pepite": () => { faire("rapporte", { v: "dividendes" }); if (comptes().length) noterDividende(); }, "div-recu": (d) => noterDividende({ v: d.v, s: d.s }), "div-voir": (d) => { const a = trouver(d.v), o = a && opsDe(a).find((x) => x.id === d.op); if (o) revoirDividende(a, o); }, "div-prevu": (d) => { const p = trouver(d.v)?.prevus?.find((x) => x.id === d.o); if (!p) return; noterDividende({ v: d.v }); Object.assign(D, { prevu: { actif: d.v, id: p.id }, nom: p.nom || D.nom, montant: p.montant, auto: null, d: p.d < auj() ? p.d : auj() }); rendre(); }, "div-ailleurs": () => { fermer("div"); aller("ajouter", { g: "bourse" }); dire("Ajoute ton compte, puis note ton dividende."); },
  "div-compte": (d) => { if (D.compte !== d.v) { const garde = propositions(comptes().find((c) => c.cle === d.v)).some((x) => plat(x.nom) === plat(D.nom)); if (!garde && choisie()) D.nom = ""; D.compte = d.v; if (!D.nom) D.nom = seule(leCompte()); D.toutes = false; A.argent = A.solde = null; } vibrer(6); rendre(); },
  "div-qui": (d) => { const meme = plat(D.nom) === plat(d.v); D.nom = meme ? "" : d.v; const x = !meme && choisie(); if (x?.dit && (D.montant === null || D.montant === D.auto)) D.montant = D.auto = x.dit; A.argent = A.solde = null; vibrer(6); rendre(); },
  "div-nom": (d, el) => { D.nom = el.value.slice(0, 60); rendre(); }, "div-d": (d, el) => { D.d = el.value || null; rendre(); }, "div-montant": (d, el) => num(el, "montant"), "div-parts": (d, el) => num(el, "parts"), "div-impot": (d, el) => num(el, "impot"),
  "div-detail": () => { D.detail = true; vibrer(6); rendre(); }, "div-toutes": () => { D.toutes = true; rendre(); },
  "div-ok": (d, el) => {
    const F = document.querySelector(".voile:not(.sort)"), faux = F?.querySelector(".euro.faux"), la = (i) => F?.querySelector(i) || el; if (faux) return non(faux, "Un nombre est illisible.");
    if (!D.compte) return non(la("#div-compte"), "Choisis d’abord le compte."); if (!cible()) return non(la("#div-nom"), "Il manque le nom du dividende."); if (!D.d) return non(la(".ac-date"), "Il manque la date."); if (D.op && D.d > auj()) return non(la(".ac-date"), "Cette date n’est pas encore passée."); if (!(D.montant > 0)) return non(la("#div-montant"), "Il manque le montant."); if (retenue() && D.impot >= D.montant) return non(la("#div-montant"), "L’impôt retenu est plus grand que le dividende.");
    if (aVenir()) {
      const t = cible(), sur = typeof t.actif === "string" ? t.actif : leCompte().positions[0].a.id, defaire = photo(); if (D.prevu) oterPrevu(D.prevu.actif, D.prevu.id);
      ajouterPrevu(sur, { t: "revenu", div: true, d: D.d, montant: D.montant, nom: D.nom.trim() || leCompte().nom }); vibrer(); fermer("div"); return dire("Ajouté aux prévus", { annuler: defaire });
    }
    const s = essai(geste()), nom = D.nom.trim() || leCompte().nom; if (["argent", "solde"].includes(s.manque[0])) setTimeout(() => document.querySelector(".feuille .champ.argent")?.scrollIntoView({ block: "center", behavior: "smooth" }), 30);
    const prevu = D.prevu, t = cible(), a = typeof t?.actif === "string" && E.actifs.find((x) => x.id === t.actif), quoi = a && classeDe(a).groupe === "immobilier" ? "Revenu" : "Dividende"; passer(el, s, { titre: D.op ? `${quoi} corrigé, ${nom}` : `${quoi} noté, ${nom}`, aussi: () => prevu && sansPrevu(prevu.actif, prevu.id), fin: () => { fermer("div"); } });
  },
  "div-suppr": (d, el) => passer(el, essai({ type: "supprimer", actif: D.actif, op: D.op }), { titre: "Dividende supprimé", fin: () => fermer("div") }),
});
