// « Ajouter une SCPI, du crowdfunding, un loyer » : ce qu'un placement ou un bien loué verse, noté en une feuille.
// Une SCPI logée dans une assurance vie notée en un seul montant s'écrit sur le contrat (champ verse), sans rien ajouter au patrimoine : son argent y est déjà.
import { E, maj, photo, auj, id, noterPatrimoine } from "../etat.js";
import { CONTRATS, sourcesDe, parAn, seLoue, aLoyer, loyerDe } from "../calculs/rapporte.js";
import { aParts, etatDe, valoriser, remunere, REMUNERE } from "../calculs/mouvements.js";
import { mesurer } from "../calculs/patrimoine.js";
import { h, ico, eur, agir, bouton, champ, texte, montant, segments, feuille, ouvrir, fermer, dire, vibrer, rendre, pluie, nombre, faire } from "../ui.js";
import { doublons, avecDoute } from "./actif.js";
import { prenom } from "./periodes.js";

const S = {}, trouver = (v) => E.actifs.find((a) => a.id === v), QUOI = [["loyer", "Loyer, autre"], ["interets", "Intérêts"], ["scpi", "SCPI"], ["crowd", "Crowdfunding"]], RYTHME = [["1", "1 mois"], ["3", "3 mois"], ["4", "4 mois"], ["6", "6 mois"], ["12", "1 an"]];
// Le titre est libre. Il dit aussi où ranger la ligne : un parking, un logement, un local. Sinon, « Autre bien ».
const RANGER = [["parking", /\b(?:parkings?|box|garages?|caves?|stationnements?)\b/], ["locatif", /\b(?:apparts?|appartements?|studios?|maisons?|logements?|chambres?|immeubles?|colocs?|colocations?|airbnb|gites?|[tf][1-9])\b/], ["commerce", /\b(?:locaux|local|bureaux?|boutiques?|commerces?|entrepots?)\b/]], plat = (t) => String(t || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
export const rangerTitre = (t) => RANGER.find(([, r]) => r.test(plat(t)))?.[0] || "autre";
const DEPART = { scpi: 3, crowd: 1, loyer: 1, interets: 1 }, interets = () => S.quoi === "interets", bien = () => S.quoi === "loyer" || interets();
const PRETS = ["crowdfunding-immo", "crowdlending", "fractionne"], moi = () => E.personnes[0]?.id, plein = (a) => mesurer(a).valeur > 0;
const dit = (a) => [a.nom, a.plateforme && !a.nom.toLowerCase().includes(a.plateforme.toLowerCase()) ? a.plateforme : "", prenom(a.qui)].filter(Boolean).join(", ");
/** Où peut être ce placement : [valeur, texte]. Un identifiant : une ligne déjà là. « av|plateforme|qui » : une assurance vie suivie ligne par ligne. « neuf-av », « neuf » : pas encore dans le patrimoine. */
export function endroits(quoi) {
  if (quoi === "interets") return [["neuf", "Un compte"]];
  if (quoi === "loyer") return [...E.actifs.filter((a) => aLoyer(a) && !remunere(a) && !loyerDe(a) && !(!etatDe(a).valeur && etatDe(a).recupere > 0)).map((a) => [a.id, dit(a)]), ["neuf", "Pas encore dans mon patrimoine"]];
  if (quoi === "crowd") return [...E.actifs.filter((a) => PRETS.includes(a.classe) && !aParts(a) && plein(a)).map((a) => [a.id, dit(a)]), ["neuf", "Pas encore dans mon patrimoine"]];
  const G = E.actifs.filter((a) => CONTRATS.includes(a.classe) && plein(a)), cle = (a) => `${a.plateforme || ""}|${a.qui || moi()}`, pris = new Set(G.map(cle)), D = new Map(E.actifs.filter((a) => a.enveloppe === "assurance-vie" && !CONTRATS.includes(a.classe) && plein(a) && !pris.has(cle(a))).map((a) => [cle(a), a]));
  return [...G.map((a) => [a.id, dit(a)]), ...[...D].map(([k, a]) => [`av|${k}`, ["Assurance vie", a.plateforme, prenom(a.qui)].filter(Boolean).join(", ")]), ["neuf-av", G.length || D.size ? "Une autre assurance vie" : "Dans une assurance vie"], ["neuf", "En direct, sans assurance vie"]];
}
const neuf = () => /^(neuf|neuf-av|av\|.*)$/.test(S.ou || ""), contrat = () => { const a = trouver(S.ou); return a && CONTRATS.includes(a.classe) ? a : null; };
const puces = (a, L, v) => `<div class="puces">${L.map(([k, t]) => `<button type="button" class="puce ${v === k ? "on" : ""}" data-a="${a}" data-v="${h(k)}" aria-pressed="${v === k}">${h(t)}</button>`).join("")}</div>`;
function laFeuille() {
  const L = endroits(S.quoi), scpi = S.quoi === "scpi", an = S.montant > 0 ? parAn(S) : 0, a = contrat();
  return feuille(S.source ? (bien() ? "Ce que ça te verse" : "Ce qu’elle te verse") : "Qu’est-ce qui te verse de l’argent ?", `${S.source ? "" : segments("verse-quoi", QUOI, S.quoi, { nom: "Type de placement" })}
  ${S.source ? `<p class="doux">${bien() ? "Change le titre, le montant ou le rythme" : `Dans ${h(dit(a))}`}.</p>` : bien() && L.length === 1 ? "" : `<div class="champ" id="verse-ou"><span class="et">${bien() ? "C’est laquelle ?" : scpi ? "Elle est où ?" : "C’est laquelle ?"}</span>${puces("verse-ou", L, S.ou)}</div>`}
  ${!S.ou || (!neuf() && !a && !(S.source && bien())) ? "" : champ(interets() ? "Quel compte ?" : bien() ? "Son titre, comme tu veux" : scpi ? "Son nom" : "Son nom, ou celui de la plateforme", texte("verse-nom", S.nom, { ph: interets() ? "Mon courtier, ma banque en ligne…" : bien() ? "Mon parking, mon studio…" : scpi ? "Ma SCPI" : "Mon crowdfunding", max: 40 }))}
  <div class="champ"><span class="et">${bien() ? "Tu reçois combien ?" : "Elle te verse combien ?"}</span>${montant("verse-montant", S.montant, { gros: true, nom: "Montant versé" })}</div><div class="champ"><span class="et">Tous les combien ?</span>${segments("verse-mois", RYTHME, String(S.mois), { nom: "Tous les combien" })}${an && S.mois !== 12 ? `<small>Soit environ <b>${eur(an)}</b> par an.${interets() ? " Ça change à chaque fois ? Écris le dernier : je ferai la moyenne avec les suivants." : ""}</small>` : `<small>${interets() ? "Avant impôt. Ça change à chaque fois ? Écris le dernier : je ferai la moyenne avec les suivants." : bien() ? "Avant impôt." : "Pour toutes tes parts, avant impôt."}</small>`}</div>
  ${interets() ? `<p class="aide">${ico("info", 16)} <span>L’argent du compte est déjà dans ton mois : ton patrimoine ne bouge pas.</span></p>` : neuf() ? champ(bien() ? "Il vaut combien ?" : "Combien tu as dedans ?", montant("verse-valeur", S.valeur, { nom: bien() ? "Valeur du bien" : "Valeur du placement", ...(bien() ? { ph: "Facultatif" } : {}) }), bien() ? "Avec sa valeur, il compte aussi dans ton patrimoine." : "Je l’ajoute aussi à ton patrimoine.") : ""}${neuf() && !S.ou.startsWith("av|") && E.personnes.length > 1 ? `<div class="champ"><span class="et">C’est à qui ?</span>${puces("verse-qui", E.personnes.map((p) => [p.id, p.nom || "Sans nom"]), S.qui)}</div>` : ""}
  ${a || S.ou === "neuf-av" || S.ou?.startsWith("av|") ? `<p class="aide">${ico("info", 16)} <span>${a ? "Son argent est déjà compté dans le contrat : ton patrimoine ne bouge pas. " : ""}Dans une assurance vie, ces loyers restent en général dans le contrat.</span></p>` : ""}`, { pied: bouton(S.source ? "Enregistrer" : "Ajouter", "verse-ok") + (S.source ? bouton("Supprimer", "verse-suppr", { cl: "creux rouge", icone: "trash-2" }) : "") });
}
const non = (el, t) => { vibrer([20, 40, 20]); dire(t, { ton: "non" }); el?.scrollIntoView?.({ block: "center", behavior: "smooth" }); };
const num = (el, k) => { const n = nombre(el.value), v = n === null ? null : Math.round(n * 100); el.closest(".euro")?.classList.toggle("faux", Number.isNaN(v) || v < 0 || v > 1e11); if (!Number.isNaN(v)) { S[k] = v; rendre(); } };
const garnir = (idActif, f) => maj(() => { E.actifs = E.actifs.map((x) => { if (x.id !== idActif) return x; const { verse, ...y } = x, L = f(sourcesDe(x)); return L.length ? { ...y, verse: L } : y; }); });
const duLoyer = (a) => ({ ...(seLoue(a) ? { loyer: Math.round(S.montant / S.mois) } : {}), verse: [{ id: "loyer", nom: a.nom, montant: S.montant, mois: S.mois }] });
function ajouterBien() {
  const nom = S.nom.trim(), classe = interets() ? "autre" : rangerTitre(nom), a = { ...valoriser({ id: id(), classe, ...(interets() ? { genre: REMUNERE } : {}), nom, valeur: null, cout: null, quantite: null, prix: null, prixAchat: null, enveloppe: null, plateforme: "", qui: S.qui || moi() }, interets() ? 0 : S.valeur || 0, auj()), ...duLoyer({ nom, classe }) };
  avecDoute(S.valeur > 0 ? doublons(a) : [], () => { const r = photo(); maj(() => { E.actifs.push(a); noterPatrimoine(); }); fini(nom, r); }, { titre: "Déjà compté ?", oui: "Non, c’est en plus : l’ajouter", non: "Revenir" });
}
function ajouterLigne() {
  const av = S.ou !== "neuf", [, plateforme = "", qui] = S.ou.split("|"), scpi = S.quoi === "scpi", a = valoriser({ id: id(), classe: scpi ? "scpi" : "crowdfunding-immo", nom: S.nom.trim() || (scpi ? "SCPI" : "Crowdfunding"), valeur: S.valeur, cout: null, quantite: null, prix: null, prixAchat: null, enveloppe: !scpi ? "crowdfunding" : av ? "assurance-vie" : "scpi", plateforme, qui: qui || S.qui || moi(), divAn: parAn(S) }, S.valeur, auj());
  avecDoute(S.ou.startsWith("av|") ? [] : doublons(a), () => { const r = photo(); maj(() => { E.actifs.push(a); noterPatrimoine(); }); fini(a.nom, r); }, { titre: "Déjà compté ?", oui: "Non, c’est en plus : l’ajouter", non: "Revenir" });
}
const fini = (nom, r) => { fermer("verse"); vibrer([12, 30, 20]); pluie(14); dire(`${nom} : ≈ ${eur(parAn(S))} par an`, { annuler: r }); };
agir({
  "verse-neuf": (d) => { const quoi = QUOI.some(([k]) => k === d.v) ? d.v : "loyer", L = endroits(quoi); Object.assign(S, { source: null, quoi, ou: L.length === 1 ? L[0][0] : quoi === "loyer" ? "neuf" : null, nom: "", montant: null, mois: DEPART[quoi], valeur: null, qui: moi() }); ouvrir("verse", laFeuille, { sur: () => ({}) }); },
  "verse-voir": (d) => { const a = trouver(d.v), s = a && (aLoyer(a) ? { id: "loyer", nom: a.nom, montant: null, mois: 1, ...loyerDe(a) } : sourcesDe(a).find((x) => x.id === d.s)); if (!s) return; Object.assign(S, { source: s.id, quoi: remunere(a) ? "interets" : aLoyer(a) ? "loyer" : "scpi", ou: a.id, nom: s.nom, montant: s.montant, mois: s.mois, valeur: null, qui: null }); ouvrir("verse", laFeuille, { sur: () => ({ actif: a.id }) }); },
  "verse-quoi": (d) => { const L = endroits(d.o); S.quoi = d.o; S.mois = DEPART[d.o]; S.ou = L.length === 1 ? L[0][0] : d.o === "loyer" ? "neuf" : null; vibrer(6); rendre(); },
  "verse-ou": (d) => { S.ou = d.v; vibrer(6); rendre(); }, "verse-qui": (d) => { S.qui = d.v; vibrer(6); rendre(); }, "verse-mois": (d) => { S.mois = +d.o; vibrer(6); rendre(); },
  "verse-nom": (d, el) => { S.nom = el.value.slice(0, 40); }, "verse-montant": (d, el) => num(el, "montant"), "verse-valeur": (d, el) => num(el, "valeur"),
  "verse-ok": (d, el) => {
    const F = document.querySelector(".voile:not(.sort)"), faux = F?.querySelector(".euro.faux"); if (faux) return non(faux, "Un nombre est illisible.");
    if (!S.ou) return non(document.querySelector("#verse-ou") || el, bien() ? "Dis-moi laquelle." : "Dis-moi où il est."); if (!(S.montant > 0)) return non(F?.querySelector('[data-i="verse-montant"]')?.closest(".champ") || el, bien() ? "Il manque ce que tu reçois." : "Il manque ce qu’elle te verse.");
    if (bien()) {
      if ((neuf() || S.source) && !S.nom.trim()) return non(F?.querySelector('[data-i="verse-nom"]')?.closest(".champ") || el, interets() ? "Il manque le nom du compte." : "Il manque son titre.");
      if (neuf() && !interets() && /\bscpi\b/.test(plat(S.nom))) { faire("verse-quoi", { o: "scpi" }); return dire("Pour une SCPI, dis-moi où elle est."); }
      if (neuf()) return ajouterBien(); const y = trouver(S.ou), r = photo(); if (!y) return; const l = { ...y, nom: S.source ? S.nom.trim() : y.nom };
      maj(() => { E.actifs = E.actifs.map((z) => (z.id === l.id ? { ...l, ...duLoyer(l) } : z)); }); return fini(l.nom, r);
    }
    if (neuf()) return S.valeur > 0 ? ajouterLigne() : non(F?.querySelector('[data-i="verse-valeur"]')?.closest(".champ") || el, "Il manque ce que tu as dedans.");
    const r = photo(), a = contrat(), x = { id: S.source || id(), nom: S.nom.trim() || "SCPI", montant: S.montant, mois: S.mois };
    if (a) { garnir(a.id, (L) => (S.source ? L.map((s) => (s.id === x.id ? x : s)) : [...L, x])); return fini(x.nom, r); }
    const l = trouver(S.ou); if (!l) return; maj(() => { E.actifs = E.actifs.map((y) => (y.id === l.id ? { ...y, divAn: parAn(S) } : y)); }); fini(l.nom, r);
  },
  "verse-suppr": () => { const r = photo(), v = S.source, n = S.nom; if (bien()) { // sans valeur, la ligne n'existait que pour ses versements : elle part en entier
      const reste = mesurer(trouver(S.ou)).valeur > 0; maj(() => { E.actifs = reste ? E.actifs.map((x) => { if (x.id !== S.ou) return x; const { verse: _v, loyer: _l, ...y } = x; return y; }) : E.actifs.filter((x) => x.id !== S.ou); noterPatrimoine(); }); vibrer(); fermer("verse"); return dire(reste ? `${n} : versements retirés, le bien reste dans ton patrimoine` : `${n} : supprimé`, { annuler: r }); } garnir(S.ou, (L) => L.filter((s) => s.id !== v)); vibrer(); fermer("verse"); dire(`${n || "SCPI"} : supprimé`, { annuler: r }); },
});
