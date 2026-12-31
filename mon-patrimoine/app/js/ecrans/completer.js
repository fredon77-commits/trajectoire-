// « À compléter » : ce qui manque pour estimer un impôt se donne ici, d'un doigt, et se corrige ici. Une seule feuille, ouverte depuis la carte « Ce qui a bougé », la page d'un portefeuille, la fiche d'un contrat et la page de l'impôt.
// data-q : ce qui manque (completer.quoi de effets.js), séparé par des virgules : ouverture, verse, foyer, tranche (une enveloppe), cout (le prix d'achat d'une ligne), charges (celles des loyers d'une année), ventes (la page de l'impôt).
import { E, maj, photo, auj, noterPatrimoine } from "../etat.js";
import { contratPour, resteDuContrat, noterContrat, noterCharges, noterAchat, impotLoyers } from "../calculs/effets.js";
import { classeDe, aParts, opsDe, enveloppeDe, nomPf } from "../calculs/mouvements.js";
import { FISCAL } from "../contenu/taux.js";
import { h, ico, eur, pct, agir, faire, bouton, champ, montant, lire, rendre, ouvrir, fermer, feuille, segments, dire, vibrer, secouer } from "../ui.js";
import { essai, montrer, refaire } from "./bouge.js";
import { enLettres, lignes } from "./periodes.js"; import { sansMise } from "../calculs/depuis-debut.js";

const F = {}, NOM = { pea: "ton PEA", "assurance-vie": "ton assurance vie", per: "ton PER" };
const trouver = (v) => E.actifs.find((a) => a.id === v), ENVELOPPE = ["ouverture", "verse", "foyer", "tranche"];
const vieux = (d) => !!d && (Date.parse(auj()) - Date.parse(d)) / (365.25 * 864e5) >= 8;
const operation = () => (F.op && trouver(F.actif)?.ops?.find((o) => o.id === F.op && !o.initial)) || null;
const achatDe = (a) => { const O = opsDe(a).filter((o) => o.t === "achat"); return O.find((o) => o.montant === null || o.montant === undefined) || O[0] || null; };

function vue() {
  const e = F.enveloppe, a = trouver(F.actif), parts = a && aParts(a), jour = (v, i, nom) => `<input class="saisie ac-date" type="date" aria-label="${nom}" max="${auj()}" value="${v || ""}" data-c="${i}">`;
  if (F.genre === "charges") {
    const x = impotLoyers(E, F.annee, F.qui); return feuille(`Mes charges de ${F.annee}`, `<p class="doux">Tu as reçu ${eur(x.loyers)} de loyers. Au-dessus de ${eur(FISCAL.microFoncier.valeur.plafond * 100)} par an, on part de tes charges réelles.</p>
    ${champ(`Charges réelles de ${F.annee}`, montant("cp-charges", F.charges, { gros: true, focus: true, nom: "Charges réelles" }), x.notes && F.charges === x.notes ? "J’ai repris les frais que tu as déjà notés sur tes biens. Complète si besoin." : "Travaux, assurance, taxe foncière, intérêts du crédit : ce que tu as payé pour tes locations.")}
    <a class="aide" href="${h(FISCAL.microFoncier.source)}" target="_blank" rel="noopener">${ico("landmark", 16)} Les charges acceptées, sur service-public.gouv.fr</a>`, { pied: bouton("Enregistrer", "cp-ok") });
  }
  if (F.genre === "cout" && seul(a)) return feuille("Ce que tu as versé", `<p class="doux">Dans « ${h(a.nom)} », sans les gains. Je m’en sers pour ton gain et ton impôt.</p>
    ${champ("Total versé", montant("cp-cout", F.cout, { gros: true, focus: true, nom: "Total versé" }))}${champ("Depuis le", jour(F.date, "cp-date", "Date du premier versement"), "Facultatif.")}`, { pied: bouton("Enregistrer", "cp-ok") });
  if (F.genre === "cout") return feuille("Ton prix d’achat", `<p class="doux">Pour « ${h(a?.nom || "")} ». Je m’en sers pour ton gain et ton impôt.</p>
    ${champ(parts ? "Prix d’achat d’une part" : "Prix d’achat, frais compris", montant("cp-cout", F.cout, { gros: true, focus: true, fin: parts ? 8 : 0, nom: "Prix d’achat" }))}${champ("Acheté le", jour(F.date, "cp-date", "Date d’achat"), "Facultatif.")}`, { pied: bouton("Enregistrer", "cp-ok") });
  return feuille(`À propos de ${NOM[e]}`, `<p class="doux">Avec ces informations, j’estime l’impôt quand tu sors de l’argent. ${F.propose ? "J’ai additionné tes lignes : vérifie avant d’enregistrer, un transfert entre deux supports serait compté deux fois." : "Tu les trouves sur ton relevé ou dans l’appli de ton contrat."}</p>
    ${champ("Date d’ouverture", jour(F.ouverture, "cp-ouverture", "Date d’ouverture"), F.reprise ? "J’ai repris la plus ancienne date de tes lignes : vérifie que c’est bien celle du contrat." : e === "pea" ? "Celle de ton premier versement." : "")}
    ${champ("Total versé", montant("cp-verse", F.verse, { ph: "À compléter", nom: "Total versé" }), F.avant ? "Ce que tu y avais mis juste avant cette opération, sans les gains." : "Tout ce que tu y as mis, sans les gains. Si tu as déjà fait un retrait, prends les versements qui restent.")}
    ${e === "per" ? `<div class="champ"><span class="et">Ta tranche d’impôt</span>${segments("cp-tranche", FISCAL.baremeRevenus2025.valeur.map((t) => [String(t.taux), pct(t.taux)]), F.tranche === null ? "" : String(F.tranche), { nom: "Tranche d’impôt" })}<small>Elle est écrite sur ton avis d’impôt.</small></div>` : ""}
    ${e === "assurance-vie" && (vieux(F.ouverture) || F.foyer) ? `<div class="champ"><span class="et">Tu déclares tes impôts</span>${segments("cp-foyer", [["1", "En solo"], ["2", "En couple"]], F.foyer === null ? "" : String(F.foyer), { nom: "Déclaration d’impôts" })}<small>Après 8 ans, ${eur(FISCAL.assuranceVieAbattement.valeur.seul * 100)} de gains par an échappent à l’impôt, ${eur(FISCAL.assuranceVieAbattement.valeur.couple * 100)} pour un couple.</small></div>` : ""}`, { pied: bouton("Enregistrer", "cp-ok") });
}

// Un contrat noté en un seul montant : la date et le total déjà écrits sur sa ligne sont proposés, jamais redemandés.
const seul = (a) => !!a && !!classeDe(a).contrat;
function ouvrirPour(d) {
  const quoi = (d.q || "").split(","), a = trouver(d.v); Object.assign(F, { genre: null, propose: false, enveloppe: null, cle: null, actif: d.v || null, op: d.op || null, carte: d.c || "", faux: false });
  if (quoi.includes("ventes")) { fermer(); return faire("compteur-crypto", d.an ? { an: d.an } : {}); }
  if (quoi.includes("charges")) { const annee = +d.an || +auj().slice(0, 4), qui = d.qui || E.personnes[0]?.id, x = impotLoyers(E, annee, qui); Object.assign(F, { genre: "charges", annee, qui, charges: x.charges ?? (x.notes || null) }); }
  else if (quoi.includes("cout")) { if (!a) return dire("Cette ligne n’est plus là.", { ton: "non" }); const o = achatDe(a); Object.assign(F, { genre: "cout", cout: aParts(a) ? o?.prix ?? a.prixAchat ?? null : o?.montant ?? a.cout ?? null, date: o?.d || a.depuis || null }); }
  else { const c = contratPour(E, d.pf ? { portefeuille: d.pf } : { actif: d.v }); if (!c) return dire("Cette ligne n’est plus là.", { ton: "non" }); Object.assign(F, { genre: "enveloppe", enveloppe: c.enveloppe, cle: c.cle, propose: !!c.propose && c.verse === null, ouverture: c.ouverture || c.ligneLe || null, reprise: !c.ouverture && !!c.ligneLe, verse: c.deLaLigne && operation() ? c.verse + (operation().cout || 0) : c.verse ?? c.propose?.verse ?? null, foyer: c.foyer, tranche: c.tranche }); }
  F.avant = F.carte === "f" || !!operation(); // l'opération sera rejouée avec cette information : il faut donc le total d'avant
  ouvrir("completer", vue, { sur: () => ({ actif: F.actif, portefeuille: F.cle }) });
}
// Écrit ce qui a été donné. -> le message d'erreur, ou "".
function ecrire(X) {
  if (F.genre === "charges") { noterCharges(X, F.annee, F.qui, F.charges); return ""; }
  if (F.genre === "cout") { const a = X.actifs.find((x) => x.id === F.actif), o = a && achatDe(a), q = a && aParts(a) ? o?.q ?? a.quantite : null; return noterAchat(X, F.actif, { cout: q ? Math.round(F.cout * q) : F.cout, date: F.date || undefined }) ? "" : "Je n’ai pas pu noter ce prix. Vérifie la date."; }
  const r = noterContrat(X, { portefeuille: F.cle, ouverture: F.ouverture || null, verse: F.verse, ...(F.enveloppe === "per" ? { tranche: F.tranche } : {}), ...(F.enveloppe === "assurance-vie" ? { foyer: F.foyer } : {}) }, { jour: auj(), sans: operation()?.id || null }); return r.ok ? "" : r.erreur;
}
// --- tous les prix d'achat qui manquent, sur un seul écran ---------------------------------------------------------------
// Une case par ligne, on remplit celles qu'on sait, et tout s'enregistre d'un coup. Seules les lignes où ce prix se note vraiment sont là.
const C = { x: {}, faux: {} }, total = (a, v) => { const o = achatDe(a), q = aParts(a) ? o?.q ?? a.quantite : null; return q ? Math.round(v * q) : v; };
export const aPrix = () => sansMise(lignes("biens", "tous")).filter((p) => p.valeur > 0 && noterAchat({ actifs: [JSON.parse(JSON.stringify(p.a))] }, p.id, { cout: 100 })).sort((a, b) => b.valeur - a.valeur);
const resteDit = (p) => { const r = resteDuContrat(E, p.id); return r && r < p.valeur * 3 && r > p.valeur / 3 ? r : null; }; // trop loin de la valeur du jour : un arbitrage est passé par là, on n'en propose rien
function vueCouts() {
  const L = aPrix(), n = L.filter((p) => C.x[p.id] > 0).length; if (!L.length) return feuille("Tes prix d’achat", `<p class="note-ok">${ico("circle-check", 18)} Il n’en manque aucun.</p>`);
  return feuille("Tes prix d’achat", `<p class="doux">Remplis ceux que tu connais, laisse les autres vides. Ils sont dans l’appli de ton courtier ou sur ton relevé, souvent sous le nom « prix de revient ».</p>
    ${L.map((p) => { const a = p.a, parts = aParts(a), v = C.x[p.id]; return `<div class="cp-l" data-k="cp-${h(p.id)}"><span><b>${h(p.nom)}</b><small>${[h(nomPf(E, p.portefeuille) || a.plateforme || ""), parts ? "prix à l’unité" : seul(a) ? "total versé" : "prix payé en tout", `vaut ${eur(p.valeur)}`].filter(Boolean).join(", ")}</small></span>${montant("cp-couts", v ?? null, { d: { v: p.id }, fin: parts ? 8 : 0, nom: `${parts ? "Prix d’achat à l’unité" : "Prix payé"}, ${p.nom}` })}${v === undefined && resteDit(p) ? `<div class="puces"><button class="puce" data-a="cp-reste" data-v="${h(p.id)}">Prendre ${eur(resteDit(p))}${parts ? " en tout" : ""}</button></div><small class="cp-dit">${ico("info", 16)} C’est le total versé de ton contrat, moins ce que t’ont coûté ses autres lignes.</small>` : ""}${v > 0 && surprenant(total(a, v), p.valeur) ? `<small class="cp-dit">${ico("info", 16)} ${eur(total(a, v))} payés pour ${eur(p.valeur)} aujourd’hui. Vérifie que c’est le prix ${parts ? "d’une seule unité" : "payé en tout"}.</small>` : ""}</div>`; }).join("")}`, { pied: bouton(n ? `Enregistrer ${n > 1 ? `ces ${n} prix` : "ce prix"}` : "Enregistrer", "cp-couts-ok", { icone: "check", off: !n }) });
}
// Dix fois plus ou dix fois moins que la valeur du jour : presque toujours un total mis à la place d'un prix. On le dit, sans bloquer.
const surprenant = (paye, vaut) => paye > vaut * 10 || paye < vaut / 10;
const non = (el, t) => { secouer(el); dire(t, { ton: "non" }); }, copie = () => JSON.parse(JSON.stringify({ actifs: E.actifs, contrats: E.contrats, fiscal: E.fiscal, personnes: E.personnes }));
const lu = (k, fin) => (d, el) => { const v = lire(el.value, fin); el.closest(".euro").classList.toggle("faux", Number.isNaN(v) || v < 0); if (!Number.isNaN(v) && !(v < 0)) { F[k] = v; rendre(); } };

agir({
  "prix-manquants": () => { Object.assign(C, { x: {}, faux: {} }); vibrer(6); ouvrir("couts", vueCouts); },
  "cp-reste": (d) => { const a = trouver(d.v), r = resteDuContrat(E, d.v); if (!a || !r) return; const o = achatDe(a), q = aParts(a) ? o?.q ?? a.quantite : null; C.x[d.v] = q ? r / q : r; C.faux[d.v] = false; vibrer(6); rendre(); },
  "cp-couts": (d, el) => { const a = trouver(d.v), v = lire(el.value, a && aParts(a) ? 8 : 0), faux = Number.isNaN(v) || v < 0; el.closest(".euro").classList.toggle("faux", faux); C.faux[d.v] = faux; if (!faux) { C.x[d.v] = v; rendre(); } },
  "cp-couts-ok": (d, el) => {
    if (Object.values(C.faux).some(Boolean)) return non(el, "Un montant est illisible ou négatif."); const L = Object.entries(C.x).filter(([v, x]) => x > 0 && trouver(v)); if (!L.length) return non(el, "Remplis au moins un prix."); const annuler = photo(); let n = 0;
    maj(() => { for (const [v, x] of L) if (noterAchat(E, v, { cout: total(trouver(v), x) })) n++; noterPatrimoine(); }); vibrer(); fermer("couts"); dire(n > 1 ? `${n} prix d’achat notés` : "Prix d’achat noté", { annuler });
  },
  completer: (d) => ouvrirPour(d),
  "cp-ouverture": (d, el) => { F.ouverture = el.value || null; rendre(); }, "cp-date": (d, el) => { F.date = el.value || null; rendre(); },
  "cp-verse": lu("verse"), "cp-charges": lu("charges"), "cp-cout": (d, el) => { const a = trouver(F.actif); return lu("cout", a && aParts(a) ? 8 : 0)(d, el); },
  "cp-tranche": (d) => { F.tranche = +d.o; vibrer(6); rendre(); }, "cp-foyer": (d) => { F.foyer = +d.o; vibrer(6); rendre(); },
  "cp-ok": (d, el) => {
    if (document.querySelector(".voile:not(.sort) .euro.faux")) return non(el, "Un montant est illisible ou négatif."); if (F.genre === "charges" && F.charges === null) return non(el, "Il manque le montant de tes charges."); if (F.genre === "cout" && !(F.cout > 0)) return non(el, "Il manque ton prix d’achat.");
    const erreur = ecrire(copie()); if (erreur) return non(el, erreur); vibrer();
    // Une opération vient d'être notée : on la refait avec l'information en plus, pour que son impôt et ce qui reste versé soient justes.
    if (F.carte === "f" && refaire(ecrire)) return fermer("completer");
    const op = operation(), annuler = photo(); let s = null;
    maj(() => { ecrire(E); if (op) { s = essai({ type: "corriger", actif: F.actif, op: op.id, arrive: op.arrive ?? null }); if (s.ok) s.appliquer(E); } noterPatrimoine(); }); fermer("completer");
    const L = s?.ok ? s.lignes.filter((l) => ["impot", "abattement", "encaisse", "argent"].includes(l.cle)) : []; if (L.length) montrer({ titre: "C’est complété", lignes: L, annuler }); else dire("C’est noté", { annuler });
  },
});

/** Une ligne à toucher : ce que l'appli sait de l'enveloppe. Vide pour ce qui n'est ni un PEA, ni une assurance vie, ni un PER. */
export function ligneContrat(cible) {
  const c = contratPour(E, cible); if (!c) return ""; const su = [c.ouverture && `${c.enveloppe === "assurance-vie" ? "ouverte" : "ouvert"} le ${enLettres(c.ouverture)}`, c.verse !== null && `${eur(c.verse)} versés`, c.tranche !== null && `tranche à ${pct(c.tranche)}`].filter(Boolean).join(", ");
  return `<div class="liste-gestes"><button data-a="completer" data-pf="${h(c.cle)}"${cible.actif ? ` data-v="${h(cible.actif)}"` : ""} data-q="${ENVELOPPE.join(",")}">${ico("landmark", 20)}<span>Date d’ouverture et total versé<small>${su ? su[0].toUpperCase() + su.slice(1) : c.propose ? `D’après tes lignes : ${eur(c.propose.verse)} versés depuis le ${enLettres(c.propose.ouverture)}. À confirmer` : "À compléter, pour estimer l’impôt d’un retrait"}</small></span>${ico("chevron-right", 18)}</button></div>`;
}
/** Une fiche où l'on range soi-même ses contrats : seulement pour un contrat noté en un seul montant. */
export const contratSeul = (a) => (classeDe(a).contrat && ["pea", "assurance-vie", "per"].includes(enveloppeDe(a)) ? ligneContrat({ actif: a.id }) : "");
