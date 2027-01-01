// « Compte par compte » : ce qu'il y a sur chaque compte, à corriger d'un toucher, et combien virer de l'un à l'autre. La règle est celle de la personne ; le calcul est dans calculs/repartir-comptes.js.
import { E, M, maj, photo, id, auj, moisNom, deMois, moisReel, parcours, compteNom, bilanDe, soldesDuJourDe, soldesConnusDe, optionsDe } from "../etat.js";
import { aVirer, comptesDe, decaler, dejaDedans, devirer, leJour, mettreComptes, partagerReste, pasNoteParCompte, soldeNote, somme, virer } from "../calculs/budget.js";
import { premieres } from "../calculs/epargne.js"; import { quitte } from "../calculs/rythme.js";
import { creuxParCompte, lePlusBas } from "../calculs/jour-a-jour.js";
import { regleVirements } from "../calculs/repartir-comptes.js";
import { datee, fCompte } from "./fraicheur.js";
import { carteFixes } from "./tard.js";
import { h, ico, eur, agir, bouton, champ, dire, faire, fermer, feuille, inter, lire, lireSolde, montant, ouvrir, rendre, secouer, segments, texte, vibrer } from "../ui.js";

const nom = (c, m = M()) => `<b>${h(compteNom(c, m))}</b>`, de = (c, m) => `${/^[aeiouyéèêàâîïôû]/i.test(compteNom(c, m)) ? "d’" : "de "}${nom(c, m)}`, fini = (m) => m.cle < moisReel();
/** La règle qui vaut pour ce mois, ou null. */
export const regleDe = (m) => regleVirements(E.virements, m.comptes);

const G = "virementsGeles";
// « 200 € mis de côté et 1 300 € gelés » : ce qui est parti et ce qui attend ne se disent pas pareil. Partagé entre plusieurs comptes, on dit les deux mots.
function coteDe(b, c) {
  const x = c.fin - c.apres, mis = parcours() === "budget" ? "mis à part" : "mis de côté"; if (!b.aSortir || !b.gelReste) return `${eur(x)} ${b.aSortir ? mis : "gelés"}`;
  return x === b.aSortir + b.gelReste ? `${eur(b.aSortir)} ${mis} et ${eur(b.gelReste)} gelés` : `${eur(x)} ${mis} ou gelés`;
}
/** Le solde du jour est calculé, et il passe sous zéro alors que le dernier solde noté ne l'était pas. J : les soldes d'aujourd'hui, calculés. */
export const aRevoir = (c, J) => J[c.id] <= -100 && c.solde >= 0 && c.soldeLe !== auj();
/** La section entière. Le mois en cours montre d'abord ce qu'il y a sur chaque compte aujourd'hui, un mois à venir son départ, un mois passé sa fin. */
export function parCompte(m, b) {
  const F = fini(m), N = pasNoteParCompte(m, F), J = m.cle === moisReel() && m.comptes.some((c) => Number.isFinite(c.solde)) ? soldesConnusDe(m) : null, futur = m.cle > moisReel(), mis = (c) => (c.fin - c.apres >= 100 ? `, ${coteDe(b, c)}, déjà retirés` : ""), V = J || futur ? tousProposes(m, b) : [], recu = (c) => somme(V.filter((v) => v.vers === c), (v) => v.montant) - somme(V.filter((v) => v.de === c), (v) => v.montant);
  // Un mois passé : de l'argent gelé mais jamais viré est toujours sur le compte. On le montre comme la banque, et on dit la part gelée.
  const parti = m.versements.filter((v) => !v.inclus), connu = m.comptes.length === 1 || parti.every((v) => m.comptes.some((c) => c.id === v.compte)), reel = (c) => (F && b.gelReste && connu ? c.fin - somme(parti.filter((v) => m.comptes.length === 1 || v.compte === c.id), (v) => v.montant) : c.apres);
  const rang = (c) => {
    // Le calcul passe sous zéro alors que la banque montrait de l'argent : c'est le solde noté qui est vrai, et il est à mettre à jour. On n'invente pas un découvert.
    const x = m.comptes.find((y) => y.id === c.id), age = J ? datee(fCompte({ id: c.id, cle: m.cle })) : "", faux = J && aRevoir(x, J), fin = c.apres + recu(c.id), v = faux ? x.solde : J ? J[c.id] : futur ? soldeNote(m, x) : reel(c) - (N[c.id] || 0), vide = !Number.isFinite(v), sous = J || futur ? `<small class="${fin < 0 ? "moins" : ""}">fin de mois : ${eur(fin)}${Math.abs(recu(c.id)) >= 100 ? ` après virement${V.length > 1 ? "s" : ""}` : ""}${age ? ` · noté ${age}` : ""}${faux ? ", à mettre à jour" : ""}</small>` : c.apres !== reel(c) ? `<small>dont ${eur(reel(c) - c.apres)} gelés, pas encore mis de côté</small>` : mis(c) ? `<small>${mis(c).slice(2)}</small>` : "";
    return `<button class="ligne-info cpt-l" data-k="cpt-${h(c.id)}" data-a="compte-corriger" data-v="${h(c.id)}" aria-label="${h(compteNom(c.id, m))} : ${vide ? "solde à noter" : `${eur(v)}${J || futur ? `, fin de mois ${eur(fin)}` : ""}`}. Modifier"><span>${h(compteNom(c.id, m))}${vide ? "" : sous}</span><b class="${v < 0 ? "moins" : ""}">${vide ? "À noter" : eur(v)}</b>${ico("pencil", 18)}</button>`;
  };
  return `<div class="titre-bloc" data-k="cpt-t"><h2>Compte par compte</h2><span>${J ? "aujourd’hui" : futur ? "au départ" : Object.keys(N).length ? "fin de mois, estimée" : "fin de mois"}</span></div><div class="carte liste comptes-mois">${b.parCompte.map(rang).join("")}</div>
  ${m.comptes.length > 1 ? sousZero(m, b, m.comptes.every((c) => Number.isFinite(c.solde)) ? J : null) + cesVirements(m, b, F) : ""}`;
}
// Les virements à faire maintenant : ceux de chaque mois, puis ceux que le calcul ajoute.
const tousProposes = (m, b) => (m[G] ? [] : regleDe(m) && b.repartis ? [...(b.fixes || []).filter((v) => v.montant >= 100), ...(b.repartis.ok ? b.repartis.etapes : b.virements)] : aVirer(m, { options: optionsDe(m), b }).liste), proposes = (m, b) => tousProposes(m, b).filter((v) => !v.tard);
// Tous ensemble, les comptes tiennent ; l'un d'eux, non. On le dit avec le jour, et ce qu'un autre peut avancer.
function sousZero(m, b, J) {
  if (!J || !m.genere || m[G]) return ""; const S = { ...J }, L = proposes(m, b); for (const v of L) { S[v.de] -= v.montant; S[v.vers] += v.montant; }
  const x = creuxParCompte(m, { ici: S })[0]; if (!x) return ""; const a = x.aide, avant = x.revenu ? `avant « ${h(x.revenu.nom)} », ${leJour(x.revenu.jour)}` : `${leJour(x.j)}`;
  // Ce qu'un autre peut avancer aujourd'hui : son argent à lui, pas celui des virements d'en dessous, pas encore faits. Sinon, on dit l'ordre, sans bouton.
  const S0 = { ...J }; for (const v of L) S0[v.de] -= v.montant; const la = !a || !L.length || (lePlusBas(m, { ici: S0 }).find((y) => y.id === a.de)?.v ?? 0) >= a.montant;
  return `<div class="carte constat conseil-rouge" data-k="sous-zero">${ico("triangle-alert", 22)}<div><b>« ${h(compteNom(x.id, m))} » : il manquerait environ ${eur(-x.v, { rond: true })} ${avant}</b><p>${L.length ? "Même après les virements ci-dessous, si" : "Si"} tes dépenses prévues partent de ce compte. ${a ? (la ? `« ${h(compteNom(a.de, m))} » peut lui avancer ${eur(a.montant)} sans passer sous zéro.` : `Fais-les d’abord. Ensuite, « ${h(compteNom(a.de, m))} » pourra lui avancer ${eur(a.montant)}.`) : "Tes autres comptes sont justes aussi : repousse une dépense, ou paie-la d’un autre compte."}</p>${a && la ? bouton(`J’ai viré ${eur(a.montant)}`, "virer", { cl: "creux", icone: "check", d: { de: a.de, vers: x.id, m: a.montant } }) : ""}</div></div>`;
}
// Un virement fait de son côté, sans que le site l'ait proposé : l'argent change de compte, le total ne bouge pas. Celui de chaque mois se note aussi d'avance, avec son jour : rien ne bouge avant « C'est fait ».
const VF = { montant: null, de: null, vers: null, tous: false, fait: true, jour: null }, portePour = (m) => (m.genere && !fini(m) && !m[G] ? [carteFixes(m), `<button class="lien cpt-regle" data-a="virement-neuf">${ico("plus", 16)} Noter un virement entre mes comptes</button>`] : ["", ""]); // la carte des virements de chaque mois, puis la porte
function ficheVirement() {
  const m = M(), puces = (k, t) => `<div class="champ" data-k="vf-${k}"><span class="et">${t}</span><div class="puces">${m.comptes.filter((c) => k === "de" || c.id !== VF.de).map((c) => `<button class="puce ${VF[k] === c.id ? "on" : ""}" data-a="virement-${k}" data-v="${h(c.id)}" aria-pressed="${VF[k] === c.id}">${h(compteNom(c.id, m))}</button>`).join("")}</div></div>`, ok = VF.montant > 0 && VF.de && VF.vers;
  return feuille("Un virement entre mes comptes", `${montant("virement-montant", VF.montant, { gros: true, focus: true, d: { pos: 1 }, nom: "Montant du virement" })}${puces("de", "Depuis")}${puces("vers", "Vers")}<p class="aide">${ico("info", 16)} <span>L’argent change de compte, ta fin de mois ne bouge pas.</span></p>${inter("virement-tous", VF.tous, "Je le fais tous les mois", { aide: "Je te le repropose chaque mois, à cocher quand il est fait." })}${VF.tous ? `<div class="champ" data-k="vf-fait"><span class="et">Celui ${deMois(m.cle)} ?</span>${segments("virement-fait", [["1", "Déjà fait"], ["0", "Pas encore"]], VF.fait ? "1" : "0", { nom: `Celui ${deMois(m.cle)}` })}</div>${champ("Quel jour du mois ?", texte("virement-jour", VF.jour ?? "", { ph: "Facultatif", max: 2, type: "tel", nom: "Quel jour du mois" }))}` : ""}`, { pied: bouton(VF.tous && !VF.fait ? "Le retenir" : "Noter ce virement", "virement-ok", { icone: "check", off: !ok }) });
}

// --- les virements -------------------------------------------------------------------------------------------------------
const fait = (v, m) => `<div class="vir fait" data-k="${h(v.id)}"><p>${ico("circle-check", 18)} ${eur(v.montant)} ${de(v.de, m)} vers ${nom(v.vers, m)}</p>${v.inclus ? "" : `<button class="lien" data-a="devirer" data-v="${h(v.id)}">Annuler</button>`}</div>`;
const aFaire = (v, m, plus = "", seul = false) => `<div class="vir ${v.tard ? "tard" : ""}" data-k="${h(v.de)}-${h(v.vers)}${v.tard ? `-tard${v.jour || ""}` : ""}"><p><b class="v-m">${eur(v.montant)}</b> ${de(v.de, m)} vers ${nom(v.vers, m)}${plus}</p>${seul || v.tard ? "" : `<button class="btn creux" data-a="virer" data-de="${h(v.de)}" data-vers="${h(v.vers)}" data-m="${v.montant}">C’est fait</button>`}</div>`;
const siens = (m) => (m.virementsFaits || []).filter((v) => m[G]?.ids.includes(v.id));
function cesVirements(m, b, F) {
  const R = regleDe(m); if (m[G]) return geles(m); if (F) return ""; if (R && b.repartis) return selonRegle(m, b, R);
  const faits = (m.virementsFaits || []).filter((v) => !v.inclus), tous = aVirer(m, { options: optionsDe(m), b }).liste, V = tous.filter((v) => !v.fixe), n = V.length, plus = V.length < tous.length, F0 = portePour(m);
  return `${F0[0]}${n || faits.length ? `<div class="carte virements" data-k="virements"><b>${ico("arrow-left-right", 20)} ${n > 1 ? (plus ? "En plus, ce mois-ci" : "Virements à faire") : n ? (plus ? "En plus, un virement à faire" : "Un virement à faire") : "Virements faits"}</b>${n ? `<small>${plus ? "Une fois tes virements de chaque mois faits, pour" : "Pour"} qu’aucun compte ne finisse à découvert.</small>` : ""}${b.partageUtile ? segments("partage", [["revenus", "Selon les revenus"], ["moitie", "Moitié-moitié"]], E.reglages.partage || "revenus", { nom: "Qui met combien" }) : ""}
  ${V.map((v) => aFaire(v, m, v.tard ? `<small>Plus tard, ${attente(m, v.de)}.</small>`.replace("Plus tard, plus tard", "Plus tard") : "")).join("")}${faits.map((v) => fait(v, m)).join("")}</div>` : ""}
  <button class="lien cpt-regle" data-a="regle-virements">${ico("arrow-left-right", 16)} Combien virer sur chaque compte ?</button>${F0[1]}`;
}
/** Un compte que le calcul met sous zéro, mais qu'un virement proposé aujourd'hui remet à flot : c'est un virement à noter, pas un découvert. J : les soldes d'aujourd'hui, calculés. Rend { id du compte : ses virements }. Un solde lu aujourd'hui dans la banque reste un vrai découvert. */
export function aFlot(m, b, J) {
  if (m.comptes.length < 2 || m[G]) return {}; const L = proposes(m, b), S = { ...J }; for (const v of L) { S[v.de] -= v.montant; S[v.vers] += v.montant; }
  return Object.fromEntries(m.comptes.filter((c) => J[c.id] <= -100 && c.soldeLe !== auj() && S[c.id] >= 0).map((c) => [c.id, L.filter((v) => v.vers === c.id)]).filter(([, V]) => V.length && V.every((v) => S[v.de] >= 0)));
}
/** « Compte courant » attend 300 € de « Livret »… : la phrase, et le geste quand il n'y en a qu'un. */
export const attendVirement = (m, c, V) => `<div class="jamais" data-k="flot-${h(c)}"><em>« ${h(compteNom(c, m))} » attend ${V.length > 1 ? `tes virements, ${eur(somme(V, (v) => v.montant))} en tout` : `un virement de ${eur(V[0].montant)} depuis « ${h(compteNom(V[0].de, m))} »`}.</em>${V.length > 1 ? "" : `<div class="puces"><button class="puce" data-a="virer" data-de="${h(V[0].de)}" data-vers="${h(c)}" data-m="${V[0].montant}">C’est déjà viré</button></div>`}</div>`;
// Un virement qui attend une rentrée d'argent dit laquelle : ce compte ne peut pas donner ce qu'il n'a pas encore.
const pasLa = (m, c) => m.revenus.filter((x) => x.compte === c && !["inclus", "passe"].includes(x.etat) && x.montant > 0);
function attente(m, de, e = h) { const r = pasLa(m, de).sort((x, y) => y.montant - x.montant)[0]; return r ? `quand « ${e(r.nom)} » sera arrivé${r.jour ? `, ${leJour(r.jour)}` : ""}` : "plus tard dans le mois"; }
// Le jour de paye où un virement devient possible, avec le nom de ce qui arrive ce jour-là, sur n'importe quel compte.
const arrivee = (m, jour, e = h) => { const L = m.revenus.filter((x) => x.jour === jour && !["inclus", "passe"].includes(x.etat) && x.montant > 0).slice(0, 3).map((x) => `« ${e(x.nom)} »`); return `quand ${L.length > 1 ? `${L.slice(0, -1).join(", ")} et ${L.at(-1)} seront arrivés` : `${L[0] || "ta paye"} sera arrivé`}, ${leJour(jour)}`; };
/** Quand un virement qui attend deviendra possible, en toutes lettres : le même mot sur Mon mois et dans le Bilan. */
export const quandVirer = (m, v) => (v.tard ? (v.jour ? arrivee(m, v.jour, String) : attente(m, v.de, String)) : ""); // pas échappé : le Bilan le fait
// Ce que ce compte du quotidien aura une fois le virement fait, puis avec le revenu qu'il attend encore.
function ensuite(m, v) {
  const x = (m.cle === moisReel() ? soldesDuJourDe(m)[v.vers] : m.comptes.find((c) => c.id === v.vers).solde) + v.montant, A = pasLa(m, v.vers);
  return `<small>Solde ensuite : ${eur(x)}${A.length ? `, puis ${eur(x + somme(A, (r) => r.montant))} avec ${A.length > 1 ? "les revenus attendus" : `« ${h(A[0].nom)} »`}` : ""}.</small>`;
}
const simple = () => parcours() === "budget"; // au niveau facile, on vire et on revient en arrière : pas de « geler »
/** De quoi compléter la réserve depuis un compte du quotidien, sans jamais le faire passer sous zéro d'ici la fin du mois. */
function pourReserve(m, b, R, manque) {
  const S = soldesDuJourDe(m), ici = Object.fromEntries(m.comptes.map((c) => [c.id, (S[c.id] ?? c.solde ?? 0) - somme(b.virements.filter((v) => v.de === c.id), (v) => v.montant) + somme(b.virements.filter((v) => v.vers === c.id), (v) => v.montant)])), fin = (c) => { const x = b.parCompte.find((y) => y.id === c); return x ? Math.min(x.fin, x.apres ?? x.fin) : 0; };
  const vers = [...R.charges].filter((c) => R.reserve[c] > 0).sort((x, y) => fin(x) - R.reserve[x] - (fin(y) - R.reserve[y]))[0]; let reste = manque; if (!vers) return [];
  return lePlusBas(m, { jour: new Date(`${auj()}T12:00:00`), ici }).filter((x) => !R.charges.includes(x.id)).map((x) => ({ de: x.id, vers, dispo: Math.min(ici[x.id], x.v, fin(x.id)) })).sort((x, y) => y.dispo - x.dispo).flatMap(({ dispo, ...v }) => { const montant = Math.min(reste, Math.floor(dispo / 100) * 100); if (montant < 1000) return []; reste -= montant; return [{ ...v, montant }]; });
}
/** Une fois tout viré et tout arrivé, les comptes du quotidien ont-ils la même somme ? Rend cette somme, et ceux qui paieront encore des charges. null s'ils ne sont pas à égalité. */
function egaux(m, S, R) {
  const J = m.cle === moisReel() ? soldesDuJourDe(m) : null, A = m.comptes.filter((c) => !R.charges.includes(c.id)).map((c) => ({ c: c.id, v: (J ? J[c.id] : c.solde) + somme(S, (v) => (v.vers === c.id ? v.montant : 0) - (v.de === c.id ? v.montant : 0)) + somme(pasLa(m, c.id), (r) => r.montant), part: partDe({ charges: m.charges.filter((x) => !["inclus", "passe"].includes(x.etat)) }, [c.id]) })), bas = Math.min(...A.map((x) => x.v));
  return A.length > 1 && bas > 0 && A.every((x) => x.v - bas < 100) ? { v: bas, paient: A.filter((x) => x.part > 0) } : null;
}
function selonRegle(m, b, R) {
  const avant = (b.fixes || []).length > 0, T = b.repartis, faits = (m.virementsFaits || []).filter((v) => !v.inclus), S = T.ok ? T.etapes : [], N = S.filter((v) => !v.tard), plus = S.filter((v) => v.tard), L1 = N.filter((v) => v.rang < 2), L2 = N.filter((v) => v.rang === 2), avance = L1.some((v) => !v.rang), n = N.length, garde = R.charges.some((c) => R.reserve[c]);
  const hors = partDe({ charges: m.charges.filter((c) => !["inclus", "passe"].includes(c.etat)) }, m.comptes.map((c) => c.id).filter((c) => !R.charges.includes(c))) > 0; // une charge part d’un compte du quotidien : on ne promet rien
  const ligne = (v) => aFaire(v, m, v.rang === 2 ? ensuite(m, v) : v.pour ? `<small>À faire avant ${leJour(v.pour)}.</small>` : "", n === 1), cap = (t) => t[0].toUpperCase() + t.slice(1);
  // Ce qui attend, un jour de paye après l'autre. Au-delà de deux, le reste se déplie.
  const paquets = [...new Set(plus.map((v) => v.jour))].map((j) => ({ j, V: plus.filter((v) => v.jour === j) })), paquet = ({ j, V }) => { const Q = [...new Set(V.map((v) => (j ? arrivee(m, j) : attente(m, v.de))))]; return `<p class="vir-t">${ico("clock", 16)} ${Q.length === 1 ? cap(Q[0]) : "Plus tard dans le mois"}</p>${V.map((v) => aFaire(v, m, Q.length > 1 ? `<small>${cap(attente(m, v.de))}.</small>` : "")).join("")}`; };
  const tard = paquets.slice(0, 2).map(paquet).join("") + (paquets.length > 2 ? `<details class="det" data-k="vir-apres"><summary><span>Et après (${paquets.length - 2})</span></summary>${paquets.slice(2).map(paquet).join("")}</details>` : "");
  const E1 = T.ok && !T.garder && L2.length ? egaux(m, S, R) : null, egal = E1 ? `<p class="vir-ok" data-k="vir-egal">${ico("scale", 18)} <span>Tes comptes du quotidien démarrent avec la même somme : <b>${eur(E1.v)}</b> chacun.${E1.paient.length ? ` ${E1.paient.map((x) => `${eur(x.part)} de charges partiront ensuite ${de(x.c, m)}`).join(", ")}.` : ""}</span></p>` : "";
  // L'épargne gelée part du quotidien une fois les virements faits : sans cette ligne, on ne sait plus où elle est.
  const dOu = b.gelReste >= 100 && !simple() ? b.parCompte.filter((c) => c.fin - c.apres >= 100) : [], epargne = dOu.length ? `<p class="aide" data-k="vir-gel">${ico("lock", 16)} <span>Ensuite, tes ${eur(b.gelReste)} gelés sont à mettre de côté depuis ${dOu.map((c) => nom(c.id, m)).join(" et ")}${b.gelDca || parcours() !== "epargne" ? "." : `, ${dOu.length > 1 ? "les comptes les plus remplis" : "le compte le plus rempli"}. Un autre ? Tu le choisis en notant « C’est viré ».`}</span></p>` : "";
  // De quoi tout payer, mais pas de quoi garder aussi la réserve : deux choses différentes, à ne pas additionner dans un seul « il manque ».
  const parti = T.ok ? 0 : somme(b.virements, (v) => v.montant), pasGarde = garde && !T.ok && T.manque - parti >= 100 && T.manque - parti <= somme(R.charges, (c) => R.reserve[c] || 0) ? T.manque - parti : 0, prendre = pasGarde ? pourReserve(m, b, R, pasGarde) : [];
  const corps = pasGarde ? `<p class="vir-non">${ico("triangle-alert", 18)} <span>${parti ? "Ces virements paient tes charges" : "Tes charges sont couvertes"}. Pour garder aussi ta réserve, il manque encore <b>${eur(pasGarde)}</b>${m.revenus.some((r) => !["inclus", "passe"].includes(r.etat) && r.montant > 0) && !prendre.length ? ", à voir quand tes payes seront là" : ""}.</span></p>${b.virements.map((v) => aFaire(v, m)).join("")}${prendre.length ? `<p class="vir-t">${somme(prendre, (v) => v.montant) >= pasGarde ? "Tu peux la compléter tout de suite" : "Tu peux déjà en mettre une partie"}</p>${prendre.map((v) => aFaire(v, m)).join("")}` : ""}` : !T.ok ? `<p class="vir-non">${ico("triangle-alert", 18)} <span>Il manque <b>${eur(T.manque)}</b> sur ${R.charges.length > 1 ? "tes comptes de charges" : h(compteNom(R.charges[0], m))} pour tout payer${garde ? " et garder ta réserve" : ""}.</span></p>${b.virements.map((v) => aFaire(v, m)).join("")}`
    : S.length ? `${L1.length ? `<p class="vir-t">${avance ? "D’abord, de quoi payer tes charges" : `${L2.length ? "D’abord, entre" : "Entre"} les comptes des charges`}</p>${L1.map(ligne).join("")}` : ""}${L2.length ? `<p class="vir-t">${L1.length ? "Ensuite, vers" : plus.length ? "Maintenant, vers" : "Vers"} le quotidien</p>${L2.map(ligne).join("")}` : ""}${tard}`
    : `<p class="vir-ok">${ico("circle-check", 18)} <span>${faits.length ? "Tout est viré." : avant ? "Rien de plus à virer, une fois tes virements de chaque mois faits." : "Rien à virer : chaque compte a ce qu’il lui faut."}</span></p>`;
  const court = T.court ? `<p class="vir-non">${ico("triangle-alert", 18)} <span>Il manquera <b>${eur(T.court.montant)}</b> sur ${h(compteNom(T.court.compte, m))}${T.court.avant ? ` ${leJour(T.court.avant)}` : ""}, avant ta prochaine rentrée d’argent.</span></p>` : "";
  // Tout est viré : on gèle. S'il reste un virement qui attend une paye, on note seulement ceux d'aujourd'hui.
  const pied = !T.ok ? "" : plus.length ? (n ? bouton(n > 1 ? "C’est tout viré" : "C’est viré", "virements-faits", { icone: "check" }) : "") : n || (faits.length && !simple()) ? bouton(`${n > 1 ? "C’est tout viré" : "C’est viré"}${simple() ? "" : ", je gèle"}`, "virements-geler", { icone: simple() ? "check" : "lock" }) : "";
  const F0 = portePour(m);
  return `${F0[0]}<div class="carte virements regle" data-k="virements"><b>${ico("arrow-left-right", 20)} ${avant && S.length ? "En plus, ce mois-ci" : S.length > 1 ? "Mes virements du mois" : S.length ? "Mon virement du mois" : "Mes virements"}</b><small>${T.ok && !T.court && !hors ? `Tes charges ${S.length ? "seront" : "sont"} couvertes${garde ? ", ta réserve aussi" : ""}. ` : ""}${T.garder ? `Le surplus reste sur ${R.charges.length > 1 ? "tes comptes des charges" : `« ${h(compteNom(R.charges[0], m))} »`}.` : m.comptes.length - R.charges.length > 1 ? E1 ? "Le reste va sur tes comptes du quotidien, à égalité." : "Le reste complète tes comptes du quotidien, le moins rempli d’abord." : "Le reste va sur ton compte du quotidien."}</small>
  ${court}${corps}${egal}${T.ok ? epargne : ""}${faits.map((v) => fait(v, m)).join("")}
  ${pied}<button class="lien" data-a="regle-virements">Changer ma règle</button></div>${F0[1]}`;
}
function geles(m) {
  const L = siens(m), annulables = L.some((v) => !v.inclus), s = simple();
  return `<div class="carte virements regle gele" data-k="virements"><b>${ico(s ? "circle-check" : "lock", 20)} ${s ? "Virements faits" : "Virements faits, gelés"}</b><small>${fini(m) ? "Ceux de ce mois-là." : "Ils ne bougent plus, même si tes dépenses changent."}</small>${L.map((v) => fait({ ...v, inclus: true }, m)).join("") || `<p class="vir-ok">${ico("circle-check", 18)} <span>Rien n’était à virer.</span></p>`}
  ${fini(m) ? "" : s ? `${bouton("Revenir en arrière", "virements-annuler", { icone: "undo-2", cl: "creux" })}<p class="aide">${annulables ? "Tes soldes reviennent à ceux d’avant les virements, et je recalcule." : "Je recalcule avec tes soldes d’aujourd’hui."}</p>`
    : `${bouton("Dégeler", "virements-degeler", { icone: "lock-open", cl: "creux" })}<p class="aide">Je recalcule avec tes soldes d’aujourd’hui.${annulables ? " Les virements déjà faits restent notés." : ""}</p>${annulables ? `<button class="lien" data-a="virements-annuler">Je ne les ai pas faits : annuler ces virements</button>` : ""}`}</div>`;
}
// Tout ce qui est proposé est viré : on le note, dans l'ordre. Gelé, plus rien ne bouge. Ce qui attend une paye n'est jamais noté d'avance.
const faireTous = (m) => { let x = m; for (const v of bilanDe(m).repartis?.etapes || []) if (!v.tard) x = virer(x, v, id()); return x; };
const geler = (m) => { const x = faireTous(m); return { ...x, [G]: { le: auj(), ids: (x.virementsFaits || []).filter((v) => !v.inclus).map((v) => v.id) } }; };
const degeler = ({ [G]: _, ...m }) => m; // les virements faits restent, les soldes aussi
function annulerTous(m) { let x = m; for (const v of [...siens(m)].reverse()) if (!v.inclus) x = devirer(x, v.id); const { [G]: _, ...y } = x; return y; }

// --- la règle ------------------------------------------------------------------------------------------------------------
const RV = { charges: new Set(), reserve: {}, depenses: false, garder: false };
const dejaReserve = (c, m) => { const L = (RV.premieres || []).filter((x) => x.compte === c); return L.length && RV.reserve[c] === undefined ? `<div class="puces"><button class="puce" data-a="rv-garder" data-v="${h(c)}">Garder ${eur(somme(L, (x) => x.montant))}</button></div><small class="aide">Facultatif. ${eur(somme(L, (x) => x.montant))}, c’est de quoi payer ${L.slice(0, 2).map((x) => `« ${h(x.nom)} »`).join(" et ")}${L.length > 2 ? "…" : ""}, début ${moisNom(decaler(m.cle, 1))}.</small>` : ""; };
// Des virements de chaque mois qui arrivent sur les comptes des charges : ce surplus-là est voulu.
const verseIci = (m, C) => [...(bilanDe(m).fixes || []), ...(m.virementsFaits || []).filter((v) => v.tous)].some((v) => C.has(v.vers) && !C.has(v.de));
const chaqueMois = (m, id) => partDe({ charges: m.charges.filter((x) => !x.unefois) }, [id]); // des travaux de ce mois-ci ne partent pas chaque mois
const partDe = (m, L) => somme(m.charges.filter((x) => L.includes(x.compte)), quitte);
const surCharges = (m) => m.depenses.filter((d) => comptesDe(d).every((c) => RV.charges.has(c)));
function ficheRegle() {
  const m = M(), n = RV.charges.size, reste = m.comptes.length - n, P = n && reste ? surCharges(m) : [];
  return feuille("Combien virer sur chaque compte", `<p class="doux">Dis-moi à quoi sert chaque compte. J’y laisse de quoi payer tes charges, et je te dis combien virer sur les autres.</p>
  ${m.comptes.map((c) => { const on = RV.charges.has(c.id); return `<div class="carte rv" data-k="rv-${h(c.id)}"><b>${h(compteNom(c.id, m))}</b>${chaqueMois(m, c.id) ? `<small class="aide">${eur(chaqueMois(m, c.id))} de charges partent d’ici chaque mois.</small>` : ""}${segments("rv-sorte", [["1", "Charges"], ["0", "Quotidien"]], on ? "1" : "0", { d: { v: c.id }, nom: `À quoi sert ${compteNom(c.id, m)}` })}${on ? champ("Toujours y laisser en plus", montant("rv-reserve", RV.reserve[c.id] || null, { d: { v: c.id }, nom: `Réserve sur ${compteNom(c.id, m)}` })) + dejaReserve(c.id, m) : ""}</div>`; }).join("")}
  ${n && reste ? inter("rv-surplus", RV.garder, `Laisser le surplus ${n > 1 ? "sur ces comptes" : `sur « ${h(compteNom([...RV.charges][0], m))} »`}`, { aide: RV.garder ? "Je ne vire au quotidien que ce qu’il lui manque." : "Sinon, je le vire vers le quotidien." }) : ""}
  ${P.length ? inter("rv-depenses", RV.depenses, "Passer mes dépenses sur le quotidien", { aide: `${P.slice(0, 3).map((d) => h(d.nom)).join(", ")}${P.length > 3 ? "…" : ""} : elles partent d’un compte des charges. ${RV.depenses ? `Je les passe sur ${reste > 1 ? "les autres, à parts égales" : "l’autre"}.` : "Je n’y touche pas."}` }) : ""}
  ${n && reste ? "" : `<p class="aide alerte">${ico("triangle-alert", 16)} <span>${n ? "Il faut au moins un compte pour le quotidien." : "Il faut au moins un compte pour les charges."}</span></p>`}`, { pied: bouton("Calculer mes virements", "rv-ok", { icone: "check", off: !n || !reste }) + (E.virements ? bouton("Ne plus calculer", "rv-non", { cl: "creux" }) : "") });
}
// Une dépense déjà notée reste sur le compte qui l'a payée ; le poste, lui, change de comptes, ce mois-ci et ceux déjà préparés.
export function versQuotidien(m, charges, vers) {
  return { ...m, depenses: m.depenses.map((d) => { if (!comptesDe(d).every((c) => charges.has(c))) return d; const L = vers.filter((c) => m.comptes.some((x) => x.id === c)); return L.length ? (d.ops?.length ? partagerReste : mettreComptes)({ ...d, ops: (d.ops || []).map((o) => (o.compte ? o : { ...o, compte: d.compte })) }, L) : d; }) };
}

// --- corriger un solde ---------------------------------------------------------------------------------------------------
const CC = { v: null, ici: true, x: {}, moins: {} };
const compte = () => M().comptes.find((c) => c.id === CC.v), jour = (c) => c?.soldeLe && `du ${+c.soldeLe.slice(8) === 1 ? "1er" : +c.soldeLe.slice(8)} ${moisNom(c.soldeLe.slice(0, 7))}`;
// Quelque chose est passé depuis le solde noté : deux chiffres existent, celui d'aujourd'hui et celui du départ. On demande lequel la personne corrige.
const deux = (m, c) => { if (m.cle !== moisReel() || !m.genere || !Number.isFinite(c.solde) || c.soldeLe === auj()) return null; const x = soldesDuJourDe(m)[c.id]; return Math.abs(x - soldeNote(m, c)) >= 1 ? x : null; };
// Aucun solde noté, dans un mois en cours (après un retour en arrière) : ce qu'on tape est celui d'aujourd'hui, et tout ce qui est déjà passé est dedans.
const premier = (m, c) => m.cle === moisReel() && !!m.genere && !Number.isFinite(c.solde);
/** Remplace le solde noté : les virements déjà faits restent comptés par-dessus. */
export const corrigerSolde = (m0, c, v) => { const x = m0.comptes.find((y) => y.id === c); if (!x) return m0; const m = premier(m0, x) ? dejaDedans(m0, c, auj()) : m0, plus = Number.isFinite(x.solde) ? x.solde - soldeNote(m, x) : 0; return { ...m, comptes: m.comptes.map((y) => { if (y !== x) return y; const { estimation, ...z } = y; return { ...z, solde: v + plus, ...(y.soldeLe || !m.genere ? {} : { soldeLe: auj() }) }; }) }; };
function ficheCompte() {
  const m = M(), c = compte(); if (!c) return ""; const x = deux(m, c), ici = x !== null && CC.ici, k = ici ? "ici" : "depart", v = CC.x[k], ok = Number.isFinite(v), rouge = CC.moins[k] ?? v < 0, apres = ok && !ici && m.genere ? bilanDe(corrigerSolde(m, c.id, v)) : null;
  return feuille(h(compteNom(c.id, m)), `${x !== null ? segments("cc-quoi", [["ici", "Aujourd’hui"], ["depart", `Le solde ${jour(c) || "de départ"}`]], k, { nom: "Quel solde" }) : ""}
  <p class="doux">${ici || premier(m, c) ? "Ce que ta banque affiche maintenant." : m.cle > moisReel() ? `Ce qu’il y aura dessus au départ ${/^[ao]/.test(moisNom(m.cle)) ? "d’" : "de "}${moisNom(m.cle)}. Tu peux le changer quand tu veux.` : fini(m) ? "Le solde noté pour ce mois-là." : `Le solde ${jour(c) || "de départ"}. Je refais le calcul avec le tien.`}</p>
  <div class="champ" data-k="cc-${k}"><span class="et">Solde</span><div class="avec-signe"><button class="signe ${rouge ? "on" : ""}" data-a="cc-signe" aria-label="Solde en moins" aria-pressed="${!!rouge}">${ico("diff", 18)}</button>${montant("cc-solde", Number.isFinite(v) ? Math.abs(v) : null, { ph: "Solde", nom: `Solde de ${compteNom(c.id, m)}`, moins: rouge, d: { pos: 1 } })}</div></div>
  ${apres ? `<p class="aide">Avec ça, il te ${apres.finApres < 0 ? "manquera" : "restera"} <b>${eur(Math.abs(apres.finApres))}</b> fin ${moisNom(m.cle)}.</p>` : ""}${m[G] && !fini(m) ? `<p class="aide">${ico("lock", 16)} <span>${simple() ? "Tes virements sont notés : reviens en arrière pour les recalculer." : "Tes virements sont gelés : dégèle-les pour les recalculer."}</span></p>` : ""}${m.comptes.length > 1 && !fini(m) ? `<button class="lien" data-a="apart-mettre" data-v="${h(c.id)}">Compte d’une activité ? Le mettre à part</button>` : ""}`, { pied: bouton(ici ? "Mettre à jour" : "Enregistrer", "cc-ok", { icone: "check" }) });
}
agir({
  "virement-neuf": () => { const m = M(); if (m.comptes.length < 2) return; Object.assign(VF, { montant: null, de: m.comptes[0].id, vers: m.comptes[1].id, tous: false, fait: true, jour: null }); ouvrir("virement-neuf", ficheVirement, { petite: true }); },
  "virement-montant": (d, el) => { const v = lire(el.value), faux = Number.isNaN(v) || v < 0; el.closest(".euro")?.classList.toggle("faux", faux); VF.montant = faux ? null : v; rendre(); },
  "virement-de": (d) => { if (VF.vers === d.v) VF.vers = VF.de; VF.de = d.v; vibrer(6); rendre(); },
  "virement-tous": () => { VF.tous = !VF.tous; vibrer(6); rendre(); }, "virement-fait": (d) => { VF.fait = d.v === "1"; vibrer(6); rendre(); },
  "virement-jour": (d, el) => { const v = +el.value.trim(), ok = Number.isInteger(v) && v >= 1 && v <= 31; el.classList.toggle("faux", !!el.value.trim() && !ok); VF.jour = ok ? v : null; },
  "virement-vers": (d) => { VF.vers = d.v; vibrer(6); rendre(); },
  "virement-ok": (d, el) => {
    const m = M(), v = { de: VF.de, vers: VF.vers, montant: VF.montant, tous: VF.tous, jour: VF.tous ? VF.jour : null };
    if (v.tous && !VF.fait && v.montant > 0 && v.de !== v.vers) { const r = photo(); vibrer(); maj(() => { const n = M(); n.fixesNeufs = [...(n.fixesNeufs || []).filter((y) => y.de !== v.de || y.vers !== v.vers), { id: id(), de: v.de, vers: v.vers, montant: v.montant, tous: true, ...(v.jour ? { jour: v.jour } : {}) }]; }); fermer("virement-neuf"); return dire(`Retenu${v.jour ? `, ${leJour(v.jour)} de chaque mois` : ", chaque mois"}. Rien ne bouge avant « C’est fait »`, { annuler: r }); }
    if (!(v.montant > 0) || v.de === v.vers || !m.comptes.every((c) => Number.isFinite(c.solde))) { secouer(el); return dire(m.comptes.every((c) => Number.isFinite(c.solde)) ? "Écris le montant du virement." : "Note d’abord le solde de tes comptes.", { ton: "non" }); }
    const r = photo(); vibrer(); maj(() => { E.mois[m.cle] = virer(M(), v, id()); }); fermer("virement-neuf"); dire("Virement noté, tes soldes suivent", { annuler: r });
  },
  "compte-corriger": (d) => { const m = M(), c = m.comptes.find((y) => y.id === d.v); if (!c) return; const x = deux(m, c), n = soldeNote(m, c); Object.assign(CC, { v: c.id, ici: true, x: { ici: x, depart: Number.isFinite(n) ? n : null }, moins: {} }); ouvrir("compte-corriger", ficheCompte, { petite: true }); },
  "cc-quoi": (d) => { CC.ici = d.o === "ici"; vibrer(6); rendre(); },
  "cc-solde": (d, el) => { const k = CC.ici && deux(M(), compte()) !== null ? "ici" : "depart"; CC.moins[k] ??= CC.x[k] < 0; const v = lireSolde(el, CC.moins, k); el.closest(".euro")?.classList.toggle("faux", Number.isNaN(v)); CC.x[k] = v; rendre(); },
  "cc-signe": () => { const k = CC.ici && deux(M(), compte()) !== null ? "ici" : "depart", on = !(CC.moins[k] ?? CC.x[k] < 0); CC.moins[k] = on; if (CC.x[k]) CC.x[k] = on ? -Math.abs(CC.x[k]) : Math.abs(CC.x[k]); vibrer(8); rendre(); },
  "cc-ok": (d, el) => {
    const m = M(), c = compte(); if (!c) return fermer("compte-corriger"); const ici = CC.ici && deux(m, c) !== null, v = CC.x[ici ? "ici" : "depart"]; if (!Number.isFinite(v)) { secouer(el); return dire("Écris le solde de ce compte.", { ton: "non" }); }
    fermer("compte-corriger"); if (ici) { faire("soldes-dits", { mois: m.cle, [c.id]: v }); return void faire("soldes-ok", { v: "1" }, el); } // la question d'avant, sans repasser par les autres comptes : qu'est-ce qui est passé ?
    const r = photo(); vibrer(); maj(() => { E.mois[m.cle] = corrigerSolde(m, c.id, v); }); dire(`« ${compteNom(c.id)} » : ${eur(v)}`, { annuler: r });
  },
  "virements-geler": (d, el) => { const r = photo(); vibrer([12, 30, 12]); maj(() => { E.mois[E.courant] = geler(M()); }); dire(simple() ? "Virements notés, tes soldes suivent" : "Virements faits et gelés, tes soldes suivent", { annuler: r }); },
  "virements-faits": (d, el) => { const r = photo(); vibrer(12); maj(() => { E.mois[E.courant] = faireTous(M()); }); dire("Virements notés, tes soldes suivent", { annuler: r }); },
  "virements-degeler": () => { const r = photo(); vibrer(8); maj(() => { E.mois[E.courant] = degeler(M()); }); dire("Virements dégelés, je recalcule", { annuler: r }); },
  "virements-annuler": () => { const r = photo(); vibrer(8); maj(() => { E.mois[E.courant] = annulerTous(M()); }); dire("Virements retirés, tes soldes d’avant sont revenus", { annuler: r }); },
  // Première fois : les comptes d’où partent déjà des charges gardent les charges. S’il en part de tous, ceux qui en paient le plus. Sans charge notée, le compte commun sert au quotidien. Ensuite, sa règle.
  // Sans règle encore, la réserve proposée est ce qui part sur ce compte au début du mois suivant, avant la paye. Tout se change.
  "regle-virements": () => { const m = M(), R = regleDe(m), D = R ? [] : premieres(m, E.mois[decaler(m.cle, 1)]), avec = m.comptes.filter((c) => m.charges.some((x) => x.compte === c.id && x.montant > 0)).map((c) => c.id); const joints = m.comptes.filter((c) => E.personnes.find((p) => p.id === c.personne)?.commun).map((c) => c.id), propres = m.comptes.map((c) => c.id).filter((c) => !joints.includes(c)); Object.assign(RV, { charges: new Set(R ? R.charges : avec.length && avec.length < m.comptes.length ? avec : joints.length && propres.length ? (partDe(m, joints) > partDe(m, propres) ? joints : propres) : []), reserve: R ? { ...R.reserve } : {}, premieres: D, depenses: false, garder: false }); RV.garder = R ? !!(R.garder ?? bilanDe(m).repartis?.garder) : verseIci(m, RV.charges); ouvrir("regle-virements", ficheRegle); },
  "rv-sorte": (d) => { if (d.o === "1") RV.charges.add(d.v); else RV.charges.delete(d.v); vibrer(6); rendre(); },
  "rv-reserve": (d, el) => { const v = lire(el.value), faux = Number.isNaN(v) || v < 0; el.closest(".euro")?.classList.toggle("faux", faux); if (!faux) RV.reserve[d.v] = v || 0; },
  "rv-garder": (d) => { RV.reserve[d.v] = somme((RV.premieres || []).filter((x) => x.compte === d.v), (x) => x.montant); vibrer(6); rendre(); },
  "rv-surplus": () => { RV.garder = !RV.garder; vibrer(6); rendre(); },
  "rv-depenses": () => { RV.depenses = !RV.depenses; vibrer(6); rendre(); },
  "rv-ok": (d, el) => {
    const m = M(), Q = m.comptes.filter((c) => !RV.charges.has(c.id)).map((c) => c.id); if (!RV.charges.size || !Q.length) { secouer(el); return dire(RV.charges.size ? "Garde au moins un compte pour le quotidien." : "Choisis au moins un compte pour les charges.", { ton: "non" }); }
    const r = photo(), bouge = RV.depenses && surCharges(m).length > 0; maj(() => { E.virements = { charges: [...RV.charges], reserve: Object.fromEntries([...RV.charges].filter((c) => RV.reserve[c] > 0).map((c) => [c, RV.reserve[c]])), ...(typeof E.virements?.garder === "boolean" || RV.garder !== verseIci(m, RV.charges) ? { garder: RV.garder } : {}) }; if (bouge) for (const k of Object.keys(E.mois)) if (k >= m.cle) E.mois[k] = versQuotidien(E.mois[k], RV.charges, Q); }); fermer("regle-virements"); vibrer(); dire(bouge ? "Tes virements sont calculés, tes dépenses partent du quotidien" : "Tes virements sont calculés", { annuler: r });
  },
  "rv-non": () => { const r = photo(); maj(() => { delete E.virements; }); fermer("regle-virements"); vibrer(8); dire("Je ne calcule plus tes virements", { annuler: r }); },
});
