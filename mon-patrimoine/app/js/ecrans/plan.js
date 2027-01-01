import { E, M, B, bilanDe, soldesDuJourDe, compteNom, maj, photo, id, premium, noterPatrimoine, auChangement, moisNom, moisReel } from "../etat.js";
import { somme, estPassee, planRepris, soldesDuJour } from "../calculs/budget.js";
import { ajuster, repartir, ecart, placeLigne, chargesEnDouble, gelDe, sommeGelee } from "../calculs/repartition.js";
import { classeDe, classeDuNom, classeSupport, pocheDe, existant, destination, cocherLigne, payeurDe, mesurer } from "../calculs/patrimoine.js";
import { ENVELOPPES } from "../contenu/classes.js";
import { nomPf } from "../calculs/mouvements.js";
import { h, ico, eur, pct, agir, faire, nav, bouton, aller, rendre, pluie, vibrer, montant, texte, lire, dire, secouer, ouvrir, fermer, feuille, confirmer, champ, pluriel, segments, barre } from "../ui.js";
import { pepite } from "../pepite.js";
import { degelerDca, planGele, pasDe, verse as dejaVerse, vusAuReleve, dernierDca, historiqueDca } from "../calculs/dca.js";
import { tuto, RISQUE } from "./dca-tuto.js"; import { versesDca } from "./total.js"; import { rappelImpot } from "./tard.js";
import { cleLieu, fermer as clore, lieuDe, lieux, ouvrir as rouvrir, ranger } from "../calculs/lieux-dca.js";
import { ajouter as ajouterDca, avantDe, changer as changerDca, deplacer, laLigne, moisApres, racineDe, remettre as remettreDca, retirer as retirerDca, retires } from "../calculs/portee-dca.js";
import { onglets } from "./frais.js"; import { boutonIA, carteIA } from "./avec-ia.js"; import { ressemble } from "../calculs/rapprocher.js";
import { sansIA } from "../sans-ia.js";


// --- le plan du mois : la personne choisit où va son argent, et combien ---------------------------------------
// Les dépenses d'un mois complet : le dernier mois généré, jamais un mois à moitié rempli.
export const contexte = () => existant(E.actifs, { personnes: E.personnes, contrats: E.contrats });
export const envNom = (e) => ENVELOPPES.find((x) => x.id === e)?.nom || "Autre";
// Un plan tout neuf est vide : c'est à la personne de le remplir. Il revient chaque mois, à l'identique, sauf si elle dit « une seule fois ».
// Un plan commencé par la personne : une somme écrite, une ligne ou un accord. Avant, une somme pouvait venir du mois toute seule : elle ne compte plus.
const aElle = (p) => !!p && (p.valide || p.ecrit || p.lignes.length > 0);
const planNeuf = (total, o = {}) => ({ montant: total, valide: false, pas: 0, rythme: "mois", ...o, lignes: [] });
/** Ce qui est parti de côté ce mois-ci sans passer par le DCA. */
export const horsPlan = (m) => somme((m.versements || []).filter((v) => !v.ligne && !m.plan?.lignes.some((l) => l.id === v.id)), (v) => v.montant);
// Ce que le mois laisse à répartir : une indication, jamais écrite dans un plan déjà commencé. Un versement fait hors du plan est déjà parti.
function dispo(m, b0) {
  const b = b0.gelDca ? bilanDe(m, { sansDca: true }) : b0, x = b.voulu ?? b.epargne; // le DCA validé est gelé : ce que le mois laisse se compte sans lui
  if (!m.genere || !x) return 0;
  return Math.max(0, x - horsPlan(m));
}
// Le plan part toujours d'une somme écrite par la personne. Dès qu'il y a une ligne ou un montant à elle, plus rien ne bouge sans elle.

const S = { libre: null, tuto: false, oter: false };
auChangement(() => { S.libre = null; S.tuto = false; S.oter = false; T_.id = null; V.quand = ""; });
const cap = (t) => t[0].toUpperCase() + t.slice(1), du = (cle) => `${/^[aeiouo]/i.test(moisNom(cle)) ? "d’" : "de "}${moisNom(cle)}`, court = (cle) => cap(new Date(`${cle}-15T12:00`).toLocaleDateString("fr-FR", { month: "short" }));
// La page a trois temps, comme sur une feuille de route : le montant, sa répartition, puis la check-list. 0, 1, 2.
export const temps = (p) => (!aElle(p) ? 0 : p.valide ? 2 : pasDe(p) === 0 ? 0 : 1);
// Tant que le montant du mois n'est pas validé, la page part du dernier DCA : il montre ce qu'on versait, et ce que ça donnerait avec le nouveau montant.
export const depuis = (m) => (aElle(m.plan) ? m.plan : planRepris(E.mois, m.cle));
/** Le montant affiché tant qu'il n'est pas validé : celui qu'on tape, sinon ce que le mois laisse, sinon celui du dernier DCA. */
const voulu = (m, b, p) => S.libre ?? ((p?.ecrit && p.montant) || dispo(m, b) || p?.montant || null);
// Ce que la personne verse d'habitude, quand le mois laisse plus : c'est le premier bouton, tout placer vient après.
const habitude = (m, b, p) => { if (S.libre !== null || (p?.ecrit && p.montant) || !p) return null; const D = dernierDca(E.mois, m.cle, p.lignes, E.actifs); return D?.total > 0 && D.total < dispo(m, b) ? D : null; };
const propose = (p, v) => (p && v ? repartir(p, v, contexte()) : p);
/** L'onglet DCA. */
export function plan() {
  const m = M(); if (!m) return `<section class="page-plan page-dca"><div class="etat-vide">${pepite({ t: 110, humeur: "pense" })}<h1>Ouvre d’abord ton mois</h1><p class="doux">Ton DCA se range dans ton mois.</p>${bouton("Aller dans « Mon mois »", "aller", { d: { v: "mois", racine: 1 } })}</div></section>`;
  if (S.tuto) return `<section class="page-plan page-dca" data-k="dca-tuto">${tuto()}</section>`;
  const b = B(), p = depuis(m), n = temps(p);
  return `<section class="page-plan page-dca" data-k="dca-${n}">${tete(m, b, p, n)}${passe(m)}${remplir(p)}${[combien, repartition, checklist][n](m, b, p)}${versesDca()}
  <button class="carte dca-reprendre" data-a="dca-vue">${ico("book-open", 22)}<span><b>Le DCA, comment ça marche ?</b><small>La méthode, un exemple, et ses limites</small></span>${ico("chevron-right", 20)}</button>${RISQUE}</section>`;
}
// Le mois a tourné sans être préparé : ce DCA-là est celui d'avant, il ne dit rien du mois d'aujourd'hui.
const passe = (m) => (m.cle >= moisReel() || E.mois[moisReel()] ? "" : `<div class="carte dca-passe" data-k="dca-passe">${ico("calendar-plus", 22)}<div><b>On est en ${moisNom(moisReel())}</b><small>Ici, c’est encore le DCA ${du(m.cle)}. Prépare ton mois pour cocher celui ${du(moisReel())}.</small></div>${bouton(`Préparer ${moisNom(moisReel())}`, "mois-preparer", { large: false, d: { v: moisReel() } })}</div>`);
function tete(m, b, p, n) {
  const v = n ? p.montant : voulu(m, b, p), d = dispo(m, b), fait = n === 2 ? dejaVerse(p) : 0, N = p?.lignes.length || 0, F = n === 2 ? p.lignes.filter((l) => l.fait).length : 0, mot = (ton, i, t) => `<p class="bl-mot ${ton}">${ico(i, 18)}<span>${t}</span></p>`;
  const titre = n === 2 ? `DCA ${du(m.cle)}` : n ? "DCA validé" : S.libre !== null || (p?.ecrit && p.montant) ? "Mon DCA, à mon choix" : d ? "DCA que tu peux te permettre" : v ? "Comme la dernière fois" : `DCA ${du(m.cle)}`;
  const dit = n === 2 ? (F === N ? mot("vert", "circle-check", m.cle < moisReel() ? `C’est fait pour ${moisNom(m.cle)}` : "C’est fait pour ce mois-ci") : mot("neutre", "check-check", `${N - F > 1 ? `${N - F} versements pas encore cochés` : "1 versement pas encore coché"}, ${eur(Math.max(0, p.montant - fait))} ${m.cle < moisReel() ? "pas versés" : "prévus"}`)) : n ? (d > v ? `${mot("neutre", "info", `Tu pourrais aller jusqu’à ${eur(d)}`)}${maxi(d)}` : ecart(p) ? mot("neutre", "check-check", "Il reste à le répartir") : mot("vert", "circle-check", "Le compte est bon, tu peux valider")) : mot("neutre", "calendar-days", laisse(m, b));
  return `<div class="bande dca-tete">${onglets("dca")}<div class="bl-tete"><small>${titre}</small><b class="tres-gros">${n === 2 ? `${eur(fait)}<em> placés sur ${eur(p.montant)}</em>` : v ? eur(v) : "À toi de jouer"}</b>${dit}${planGele(p) && m.cle >= moisReel() ? `<button class="btn creux dca-degel" data-a="dca-degeler">${ico("lock-open", 18)}<span>Dégeler le montant</span></button>` : ""}</div>${n === 2 ? barre(p.montant ? (fait / p.montant) * 100 : 0, { cl: "vert" }) : ""}</div>`;
}
const maxi = (d) => `<button class="puce dca-max" data-a="dca-max" data-v="${d}">${ico("arrow-up", 16)} Passer à ${eur(d)}</button>`;
// Tant que le DCA est vide, la baguette fait gagner le plus de temps : elle passe devant. Ensuite, deux petits boutons suffisent.
const importe = `<button class="btn creux" data-a="importer" data-v="dca">${ico("file-up", 20)}<span>Importer mon DCA</span></button>`;
const remplir = (p) => (sansIA() ? `<div class="dca-remplir" data-k="dca-remplir">${importe}</div>` : p?.lignes?.length ? `<div class="duo" data-k="dca-remplir">${boutonIA("dca", "btn creux")}${importe}</div>` : `<div class="dca-remplir" data-k="dca-remplir">${carteIA("dca", "Baguette DCA", "Joins une capture ou un relevé à ton IA : chaque portefeuille, chaque support d’un coup. Tu vois le résumé, puis tu valides.")}${importe}</div>`);
const laisse = (m, b) => (m.cle < moisReel() ? `${cap(moisNom(m.cle))} est terminé. Prépare ton mois pour savoir ce qu’il laisse.` : !m.genere ? "Ton mois n’est pas encore généré. Écris le montant de ton choix." : dispo(m, b) ? `Calculé avec ton mois, ton matelas gardé.${b.dejaLa >= 100 ? (b.parMois ? ` ${eur(b.dejaLa)} étaient déjà sur tes comptes avant ce mois.` : " Cet argent était déjà sur tes comptes avant ce mois.") : ""} Rien ne t’oblige à tout placer.` : b.epargne ? "Ton épargne du mois est déjà mise de côté." : m.matelas === null ? "Tu n’as pas encore choisi ton matelas." : "Ton reste de fin de mois ne dépasse pas ton matelas.");

// --- 1. le montant ---------------------------------------------------------------------------------------------------
function combien(m, b, p) {
  const H = habitude(m, b, p), v = H?.total || voulu(m, b, p), d = dispo(m, b), q = propose(p, v), D = p && dernierDca(E.mois, m.cle, p.lignes, E.actifs), avant = D?.total || 0;
  return `<div class="dca-choix">${H ? `${bouton(`Comme en ${moisNom(H.cle)}, ${eur(H.total)}`, "plan-libre", { icone: "arrow-right", cl: "soleil", d: { v: H.total } })}${bouton(`Aller jusqu’à ${eur(d)}`, "plan-libre", { cl: "creux", d: { v: d } })}` : bouton(v ? `Valider ${eur(v)} et répartir` : "Écris un montant", "plan-libre", { off: !v, icone: v ? "arrow-right" : "circle-alert", cl: "soleil" })}
  <label class="ep-libre" data-k="dca-libre"><span>Un autre montant</span>${montant("plan-libre-montant", S.libre ?? ((p?.ecrit && p.montant) || null), { ph: d ? String(Math.round(d / 100)) : avant ? String(Math.round(avant / 100)) : "0", nom: "Le montant de mon choix" })}</label>
  ${!H && ((avant && avant !== v) || (d && d !== v)) ? `<div class="puces centre">${d && d !== v ? `<button class="puce" data-a="dca-comme" data-v="${d}">Le maximum, ${eur(d)}</button>` : ""}${avant && avant !== v ? `<button class="puce" data-a="dca-comme" data-v="${avant}">Comme en ${moisNom(D.cle)}, ${eur(avant)}</button>` : ""}</div>` : ""}${prudence(m, b, v)}${v && sommeGelee(p) > v ? gelDit(p, v) : ""}${rappelImpot()}</div>
  ${q?.lignes.length ? `<div class="titre-bloc" data-k="dca-t"><h2>Répartition du DCA</h2></div><p class="doux dca-dit">${D ? `Ce que ça donne avec tes proportions ${du(D.cle)}. Tu pourras tout changer après avoir validé ton montant.` : "Valide d’abord ton montant, puis change ce que tu veux."}</p>${tableau(q, D, m, 0)}` : `<p class="doux dca-dit">Juste après, tu choisis où va cet argent, support par support.</p>`}`;
}
// L'argent d'une paye pas encore arrivée ne se place pas aujourd'hui : on dit ce qui peut partir maintenant, et quand le reste sera là.
function avantPaye(m, b, v) {
  const x = b.gelDca ? bilanDe(m, { sansDca: true }) : b, la = Math.max(0, x.maintenant || 0); if (!m.genere || !x.paye || !(v > la)) return "";
  const paye = `« ${h(x.paye.nom)} »${x.paye.jour ? `, le ${x.paye.jour === 1 ? "1er" : x.paye.jour}` : ""}`; return `<p class="aide" data-k="dca-paye">${ico("calendar-days", 16)} <span>${la >= 1000 ? `Aujourd’hui, ${eur(la)} peuvent partir. Le reste après ${paye}.` : `Place-les après ${paye} : avant, ton compte serait trop juste.`}</span></p>`;
}
function prudence(m, b, v) {
  const d = dispo(m, b), enTout = b.finApres + b.dejaPlace + (b.gelReste || 0); if (!m.genere || !v) return "";
  return v > Math.max(0, enTout) ? `<div class="carte constat conseil-rouge">${ico("triangle-alert", 22)}<div><b>Tu n’as pas cette somme sur tes comptes</b><p>À la fin du mois, il te restera ${eur(Math.max(0, enTout), { rond: true })} en tout. Garde ce montant seulement si tu as déjà cet argent ailleurs, sans emprunter.</p></div></div>` : b.epargne && v > d ? `<p class="aide alerte">${ico("triangle-alert", 16)} C’est ${eur(v - d)} de plus que ce que tu peux mettre de côté ce mois-ci : ton matelas sera entamé.</p>` : avantPaye(m, b, v);
}

// --- 2. la répartition : un seul DCA, tous ses portefeuilles, et dans chacun tous ses supports, à côté du dernier DCA ---
// Un portefeuille : le même type de compte, chez le même courtier, pour la même personne. Il porte son nom, même avec un seul support : on y trouve et on y ajoute les autres.
export const premier = () => E.personnes[0]?.id || "", sesLieux = (p) => lieux(p, E.actifs, premier());
/** Le vrai nom du portefeuille s'il en a un, sinon à qui il est, son type et chez qui. */
export const lieuDit = (g) => nomPf(E, g.cle) || [g.cle === "dette" ? "" : prenom(g.qui), g.nom].filter(Boolean).join(" · ");
const ou = (l) => (l.poche === "dette" ? l.plateforme || "Auprès de ton organisme de crédit" : `${envNom(l.enveloppe)}${l.plateforme ? `, ${l.plateforme}` : ""}`);
export const large = (p, D) => (Math.max(p.montant, D?.total || 0) >= 1000000 || [...p.lignes.map((l) => l.montant), ...(D ? D.de.values() : [])].some((x) => x % 100) ? " large" : "");
export const colonnes = (D, m, cl = "") => (D ? `<div class="dca-cols ${cl}" aria-hidden="true"><span>${court(D.cle)}</span><span>${court(m.cle)}</span></div>` : "");
export const vieux = (D, x) => (D ? `<span class="dca-v"><i class="lecteur">En ${moisNom(D.cle)} : </i>${eur(x)}</span>` : "");
export const case_ = (on, a, v, nom) => (a ? `<button class="dca-case" data-a="${a}" data-v="${h(v)}" role="checkbox" aria-checked="${on}" aria-label="${h(nom)}, versé"><i class="${on ? "ok" : ""}">${on ? ico("check", 20) : ""}</i></button>` : `<span class="dca-case" aria-hidden="true"><i class="${on ? "ok" : ""}">${on ? ico("check", 20) : ""}</i></span>`);
// Ce qui change par rapport au dernier mois : « + 10 € », « inchangé », « nouveau ».
const change = (l, D) => { if (!D) return ""; const a = D.de.get(l.id) || 0, d = l.montant - a; return !a ? "nouveau" : !d ? "inchangé" : `${d > 0 ? "+" : "−"} ${eur(Math.abs(d))}`; };
export const etatDe = (l, D, n) => (l.fait ? (n === 2 ? "Fait" : "Déjà versé, donc verrouillé") : n === 2 ? `À faire${change(l, D) ? `, ${change(l, D)}` : ""}` : !l.montant ? "Aucun versement ce mois-ci" : gelDe(l) || l.fixe ? "Montant fixe" : D ? (D.de.get(l.id) ? "Suit ton total" : "Nouveau") : "");
// L'ordre se prend à l'arrivée et ne bouge plus : une ligne ne saute pas pendant qu'on écrit son montant. plus : les portefeuilles où l'on voit aussi le reste de son patrimoine.
const V = { quand: "", rangs: new Map(), plis: new Map(), plus: new Set() };
const tenir = (cle, T, nom) => { const R = V.rangs.get(cle) ?? V.rangs.set(cle, []).get(cle); for (const x of T) if (!R.includes(nom(x))) R.push(nom(x)); return [...T].sort((a, b) => R.indexOf(nom(a)) - R.indexOf(nom(b))); };
// Ce que la personne a replié (« - » puis la clé) ou rouvert (« + ») : une sauvegarde n’accepte ni « | » ni un texte de plus de 80 caractères, donc la clé y est adaptée.
const repere = (cle) => cle.replace(/[^\w.:\-]/g, ":").slice(-78);
const plie = (g) => { const T = [].concat(E.vus.dcaPlis || []), k = repere(g.cle); return T.includes(`-${k}`) || (!T.includes(`+${k}`) && !g.lignes.length && !!V.plis.get(g.cle)); }, verse = (l) => l.montant > 0 || l.fait || !l.veille;
/** Les portefeuilles à montrer. Un support qui ne reçoit plus rien reste chez lui, avec ce qu'il recevait. */
function blocs(p, D, n) {
  const G = sesLieux(p).map((g) => ({ ...g, partis: [], avant: new Map(g.lignes.map((l) => [l.id, D?.de.get(l.id) || 0])) })), seuls = [];
  for (const l of D?.partis || []) {
    if (p.otes?.includes(racineDe(l))) continue;
    const cle = l.poche === "dette" ? "dette" : cleLieu(lieuDe(l, E.actifs), premier()), g = G.find((y) => y.cle === cle && y.lignes.length + y.garde.length), meme = g?.garde.find((y) => y.nom === l.nom);
    if (meme) g.avant.set(meme.id, l.montant); else (g ? g.partis : seuls).push(l);
  }
  const la = G.filter((g) => g.lignes.length || g.garde.length || (n === 1 && g.miens.length)), aSoi = somme(G, (g) => g.miens.length);
  // Un portefeuille de son patrimoine qui ne reçoit rien : replié dès que le DCA a ses lignes, ouvert quand tout reste à faire.
  for (const g of la) if (!V.plis.has(g.cle)) { const vide = !g.lignes.length && !g.garde.length; V.plis.set(g.cle, vide && (p.lignes.length > 0 || aSoi > 12)); if (vide) V.plus.add(g.cle); }
  return { G: tenir("*", la, (g) => g.cle), seuls };
}
// Un portefeuille d'un seul support tient sur une ligne.
const seulDans = (g, n) => { const T = [...g.lignes, ...g.garde, ...(n === 1 ? g.miens : [])]; return T.length === 1 && !g.partis.length && T[0]; };
// Le cadenas : un montant gelé ne bouge plus quand le total change. Devant chaque support, et devant chaque portefeuille pour tout son contenu.
export const gelTout = (L) => { const K = L.filter((l) => l.montant > 0); return !K.length ? null : K.every((l) => gelDe(l) === "tous") ? "tous" : K.every(gelDe) ? "ici" : ""; };
export const motGel = (g, n = 1) => (g ? `gelé${n > 1 ? "s" : ""} ${g === "tous" ? "tous les mois" : `en ${moisNom(M().cle)}`}` : "");
const cadenas = (n, L, v, nom, pf = false) => { if (n !== 1 || S.oter) return ""; const g = gelTout(L); return g === null ? `<span class="dca-gel" aria-hidden="true"></span>` : `<button class="dca-gel ${g ? "on" : ""}" data-a="dca-geler" data-v="${h(v)}"${pf ? ` data-pf="1"` : ""} aria-label="${g ? `${cap(motGel(g))}, changer` : "Geler"} : ${h(nom)}">${ico(g ? "lock" : "lock-open", 18)}</button>`; };
const gelDit = (p, v = p?.montant) => { const g = sommeGelee(p); return !g ? "" : g > v ? `<p class="aide alerte" data-k="dca-gel">${ico("lock", 16)} <span>Tes montants gelés font ${eur(g)}, plus que ce DCA. Dégèles-en un, ou monte ton DCA.</span></p>` : `<p class="dca-gel-dit" data-k="dca-gel">${ico("lock", 16)} <span><b>${eur(g)}</b> gelés, <b>${eur(v - g)}</b> à répartir librement.</span></p>`; };
// Le mode « Retirer des lignes » : une croix devant chaque support et chaque portefeuille. Rien ne part sans dire pour quels mois.
const croix = (n, v, nom, a = "dca-quitter") => (S.oter && n && nav.page === "dca" ? `<button class="dca-x" data-a="${a}" data-v="${h(v)}" aria-label="Retirer ${h(nom)}">${ico("x", 18)}</button>` : "");
/** Un support : son nom, ce qu'il recevait, ce qu'il reçoit. À la répartition, son montant s'écrit ici. */
export function rangSupport(l, { D, x, p, n, nom = nomLigne(l) || "Support à nommer", etat = "", ton = "", avant = D?.de.get(l.id) || 0, action = "dca-ligne", v = l.id, cl = "" }) {
  const t = n === 1 ? trop(l, x, p) : "", ed = n === 1 && !l.fait && !gelDe(l), la = l.montant > 0 || l.fait;
  return `<div class="dca-r ${ed ? "ed" : ""} ${la || ed ? "" : "parti"} ${cl}" data-k="l-${h(l.id)}">${croix(n, l.id, nom)}${cadenas(n, [l], l.id, nom)}${n === 2 && !S.oter ? (la ? case_(l.fait, "plan-cocher", l.id, nomLigne(l)) : `<span class="dca-case" aria-hidden="true"></span>`) : ""}<button class="dca-b" data-a="${action}" data-v="${h(v)}"><span class="dca-n"><b>${h(nom)}</b>${etat ? `<small class="${ton}">${h(etat)}</small>` : ""}</span>${vieux(D, avant)}${ed ? "" : `<b class="dca-m">${eur(l.montant)}</b>`}</button>${ed ? montant("plan-ligne-montant", l.montant || null, { d: { v: l.id }, nom: `Montant pour ${l.nom}` }) : ""}${t ? `<p class="aide alerte">${ico("triangle-alert", 16)} <span>${h(t)}</span></p>` : ""}${ed && touche(l) && repete() ? pourQuand(T_.quand) + gelVite(l) : ""}</div>`;
}
// Un montant changé, un support ajouté : pour ce mois-ci, pour les prochains mois, ou pour les deux. La question se pose sous la ligne qu'on vient de toucher, et la réponse par défaut est « les deux ».
const T_ = { cle: "", id: null, base: null, quand: "tous", neuf: false, montant: 0 }, QUAND = [["ici", "Ce mois-ci"], ["apres", "Les prochains"], ["tous", "Les deux"]], repete = () => M()?.plan?.rythme !== "une";
const touche = (l) => T_.id === l.id && T_.cle === M()?.cle;
export const pourQuand = (choisi, a = "dca-quand", d = {}) => `<div class="dca-quand" data-k="quand"><small>Ce montant vaut pour</small>${segments(a, QUAND, choisi, { nom: "Ce montant vaut pour", d })}</div>`;
// Juste après avoir écrit un montant : le geler pour la durée déjà choisie, d'un seul toucher.
const gelVite = (l) => (l.montant > 0 && T_.quand !== "apres" ? `<button class="lien dca-gel-vite" data-a="dca-geler-vite" data-v="${h(l.id)}">${ico("lock", 16)} ${T_.quand === "ici" ? `Geler ce montant en ${moisNom(M().cle)}` : "Geler ce montant tous les mois"}</button>` : "");
/** Ce que valait un support avant qu'on y touche : gardé pour rendre aux prochains mois leur montant. */
export const baseDe = (l) => (touche(l) && T_.base) || avantDe(E, M().cle, l.id), oublierTouche = () => { T_.id = null; };
/** Un support vient d'être ajouté depuis une autre feuille : la question se pose sous sa ligne. */
export const vientDAjouter = (l) => Object.assign(T_, { cle: M().cle, id: l.id, base: null, quand: "tous", neuf: true, montant: l.montant || 0 });
// Sur la page, un support ne dit que ce qui sort de l'ordinaire : le reste se lit dans ses deux montants et dans sa case.
const portee = (l) => { const m = M(), k = m && moisNom(moisApres(m.cle)); return !m ? "" : l.fin ? `S’arrête après ${moisNom(m.cle)}` : l.seul ? `${cap(moisNom(m.cle))} seulement` : Number.isFinite(l.habituel) ? `${eur(l.habituel)} dès ${k}` : ""; };
const dit = (l, D, n) => { const q = portee(l), g = n < 2 && !l.fait && gelDe(l) ? cap(motGel(gelDe(l))) : ""; if (q || g) return [g, g && q ? q.replace(/^S’/, "s’") : q].filter(Boolean).join(", "); if (n === 1) return l.fait ? "Déjà versé" : ""; return !l.montant && !l.fait ? "Rien ce mois-ci" : change(l, D) === "nouveau" ? "nouveau" : ""; };
const partiVue = (l, D, n) => `<div class="dca-r parti" data-k="p-${h(l.id)}">${n === 2 || S.oter ? `<span class="dca-case" aria-hidden="true"></span>` : ""}<${n === 1 ? `button class="dca-b" data-a="dca-remettre" data-v="${h(l.id)}"` : `div class="dca-b"`}><span class="dca-n"><b>${h(l.nom)}</b><small>${n === 1 ? "Touche pour le remettre" : "Rien ce mois-ci"}</small></span>${vieux(D, l.montant)}<b class="dca-m">${eur(0)}</b></${n === 1 ? "button" : "div"}></div>`;
/** Un portefeuille et tous ses supports. Son nom le replie. */
function bloc(g, D, x, p, n) {
  const seul = seulDans(g, n), nom = lieuDit(g), T = g.lignes.filter(verse), tous = g.lignes.length + g.garde.length + g.partis.length;
  if (seul) return `<div class="dca-g" data-k="g-${h(g.cle)}">${rangSupport(seul, { D, x, p, n, nom, etat: [nomLigne(seul) || "Support à nommer", dit(seul, D, n).toLowerCase()].filter(Boolean).join(", "), avant: g.avant.get(seul.id) || 0, action: "dca-pf", v: g.cle, cl: "dca-gt" })}</div>`;
  const ferme = plie(g), plus = n === 1 && (V.plus.has(g.cle) || (["assurance-vie", "per"].includes(g.enveloppe) && g.miens.length <= 8)), gel = n < 2 ? gelTout(g.lignes) : "", avant = somme([...g.avant.values()], (y) => y) + somme(g.partis, (l) => l.montant), fini = T.length && g.faits === T.length, combien_ = pluriel(tous + (plus || !tous ? g.miens.length : 0), "support"), trop1 = n === 1 && ferme && g.lignes.some((l) => trop(l, x, p));
  const sous = trop1 ? "Dépasse le plafond, ouvre pour voir" : !T.length ? `${combien_}, rien ce mois-ci` : n === 2 ? (fini ? `${combien_}, tout est fait` : g.faits ? `${g.faits} sur ${T.length} faits` : `${T.length} à faire`) : gel ? `${combien_}, ${motGel(gel, T.length)}` : nomPf(E, g.cle) && g.cle !== "dette" ? `${envNom(g.enveloppe)}, ${combien_}` : combien_;
  const L = ferme ? [] : tenir(g.cle, [...T, ...g.lignes.filter((l) => !verse(l)), ...g.garde, ...(plus ? g.miens : [])], (l) => l.id);
  return `<div class="dca-g" data-k="g-${h(g.cle)}"><div class="dca-r dca-gt" data-k="t">${croix(n, g.cle, nom, "dca-quitter-pf")}${cadenas(n, g.lignes, g.cle, nom, true)}${n === 2 && !S.oter ? (!T.length ? `<span class="dca-case" aria-hidden="true"></span>` : case_(fini, fini ? null : "dca-cocher-pf", g.cle, `Tout « ${nom} »`)) : ""}<button class="dca-b" data-a="dca-plier" data-v="${h(g.cle)}" aria-expanded="${!ferme}"><span class="dca-n"><b>${h(nom)}</b><small class="${trop1 ? "rouge" : n === 2 && T.length ? (fini ? "vert" : "rouge") : ""}">${h(sous)}${ico("chevron-down", 16)}</small></span>${vieux(D, avant)}<b class="dca-m">${eur(g.total)}</b></button></div>
  ${ferme ? "" : `${L.map((l) => rangSupport(l, { D, x, p, n, etat: dit(l, D, n), avant: g.avant.get(l.id) || 0 })).join("")}${g.partis.map((l) => partiVue(l, D, n)).join("")}
  ${n === 1 ? `<div class="dca-gp" data-k="gp">${g.faits ? `<button class="lien" data-a="dca-rouvrir" data-v="${h(g.cle)}">${ico("lock-open", 16)} Décocher ce qui est déjà versé</button>` : ""}${g.miens.length && !plus ? `<button class="lien" data-a="dca-plus" data-v="${h(g.cle)}">Voir aussi ${pluriel(g.miens.length, "autre support", "autres supports")} de ton patrimoine</button>` : ""}${g.cle === "dette" ? "" : `<button class="lien" data-a="dca-ajouter" data-v="${h(g.cle)}">${ico("plus", 16)} Ajouter un support</button>${!g.plateforme && ["pea", "cto", "assurance-vie", "per", "crypto"].includes(g.enveloppe) ? `<button class="lien" data-a="dca-pf" data-v="${h(g.cle)}">C’est chez qui ?</button>` : `<button class="lien" data-a="dca-pf-nommer" data-v="${h(g.cle)}">${ico("pencil", 16)} Ce portefeuille</button>`}`}</div>` : ""}`}</div>`;
}
function tableau(p, D, m, n) {
  const quand = `${m.cle}|${n}`; if (V.quand !== quand) { V.quand = quand; V.rangs.clear(); V.plis.clear(); V.plus.clear(); }
  const x = contexte(), { G, seuls } = blocs(p, D, n), P = G.filter((g) => !seulDans(g, n)), ferme = P.length > 0 && P.every(plie), reste = n === 2 ? p.lignes.filter((l) => !l.fait).length : 0;
  const O = [(S.oter || G.length) && `<button class="puce ${S.oter ? "on" : ""}" data-a="dca-oter" aria-pressed="${S.oter}">${ico(S.oter ? "check" : "trash-2", 16)} ${S.oter ? "Terminé" : "Retirer des lignes"}</button>`, n === 2 && !S.oter && `<button class="puce" data-a="plan-modifier">${ico("pencil", 16)} Modifier la répartition</button>`, reste > 1 && !S.oter && `<button class="puce" data-a="dca-tout">${ico("check-check", 16)} Tout cocher</button>`, P.length > 1 && `<button class="puce" data-a="dca-plier-tout" data-v="${ferme ? "" : 1}">${ico(ferme ? "chevron-down" : "chevron-up", 16)} ${ferme ? "Tout déplier" : "Tout replier"}</button>`].filter(Boolean);
  return `${O.length ? `<div class="puces dca-outils" data-k="dca-outils">${O.join("")}</div>` : ""}${G.length || seuls.length ? `<div class="dca-tab${large(p, D)} ${n === 1 ? "edit" : ""}" data-k="dca-tab">${colonnes(D, m, n === 1 ? "ecrit" : "")}<div class="dca-gs" data-k="gs">${G.map((g) => bloc(g, D, x, p, n)).join("")}${seuls.map((l) => partiVue(l, D, n)).join("")}</div>
  ${G.length + seuls.length > 1 ? `<div class="dca-r dca-fin"><div class="dca-b"><b class="dca-n">Total</b>${vieux(D, D?.total)}<b class="dca-m">${eur(p.montant - ecart(p))}</b></div></div>` : ""}</div>` : ""}`;
}
// Le compte qui court : rouge tant que tout n'est pas réparti, vert quand c'est bon.
export const compteur = (p) => { const e = ecart(p); return `<div class="dca-tot ${e ? "" : "ok"}" role="status" data-k="dca-tot"><span>Total réparti</span><b>${eur(p.montant - e)}</b><span>${e > 0 ? `Il manque ${eur(e)}` : e ? `${eur(-e)} de trop` : "Le compte est bon"}</span><span>sur ${eur(p.montant)}</span></div>`; };
export const ajustable = (p) => ecart(p) && p.lignes.filter((l) => !l.fait).length > 0;
function repartition(m, b, p) {
  const D = dernierDca(E.mois, m.cle, p.lignes, E.actifs), e = ecart(p), rien = !p.lignes.some((l) => l.montant > 0);
  return `<div class="titre-bloc" data-k="dca-t"><h2>Répartition du DCA</h2></div>
  <p class="doux dca-dit">${p.lignes.length ? "Écris ce que tu verses sur chaque support. Le cadenas gèle un montant : il ne bouge plus. Touche un nom pour voir son détail. Le total doit tomber juste." : `Où vont ces ${eur(p.montant)} ? C’est toi qui choisis tes supports, je n’en propose aucun.`}</p>${gelDit(p)}${doubles(m)}
  ${tableau(p, D, m, 1)}
  ${partisDits(p, D)}<div class="puces" data-k="dca-neufs"><button class="puce" data-a="plan-ligne-neuve">${ico("plus", 16)} Nouveau support</button><button class="puce" data-a="dca-lieu-neuf">${ico("folder-plus", 16)} Nouveau portefeuille</button></div>
  ${p.lignes.length || sesLieux(p).length ? `<div class="collant pl-pied dca-dock">${compteur(p)}${ajustable(p) ? bouton(p.lignes.length > 1 ? "Ajuster les autres lignes pour tomber juste" : "Tout mettre sur cette ligne", "plan-ajuster", { cl: "creux" }) : ""}${e || rien ? "" : bouton("Valider la répartition du DCA", "plan-valider", { icone: "check" })}</div>` : ""}`;
}

// Ce qui a été retiré exprès : une ligne discrète, pour le remettre.
const partisDits = (p, D) => { const R = retires(E, p, D?.partis || []), t = somme((D?.partis || []).filter((l) => p.otes?.includes(racineDe(l))), (l) => l.montant); return R.length ? `<button class="lien" data-k="dca-retires" data-a="dca-retires">${ico("undo-2", 16)} <span>${pluriel(R.length, "support retiré", "supports retirés")}${t ? ` (${eur(t)} en ${moisNom(D.cle)})` : ""} : revoir ou remettre</span></button>` : ""; };
const feuilleRetires = () => { const { m, p } = enCours(), R = p ? retires(E, p, dernierDca(E.mois, m.cle, p.lignes, E.actifs)?.partis || []) : []; return feuille("Ce que tu as retiré", R.length ? `<p class="doux">Rien n’a bougé dans ton patrimoine.</p><div class="liste">${R.map((x) => `<div class="ligne-info dca-ret" data-k="r-${h(x.id)}"><span><b>${h(x.nom)}</b><small>${x.retour ? `Revient en ${moisNom(moisApres(m.cle))}` : "Retiré aussi des prochains mois"}${x.montant ? `, ${eur(x.montant)}` : ""}</small></span><button class="puce" data-a="dca-revenir" data-v="${h(x.id)}">${ico("undo-2", 16)} Remettre</button></div>`).join("")}</div>` : `<p class="doux">Tout est revenu dans ton DCA.</p>`, { petite: true }); };
/** Avant de retirer : pour ce mois-ci, pour les prochains mois, ou pour les deux. O : { ids, nom, pf } */
const O_ = { ids: [], nom: "", pf: false };
function feuilleQuitter() {
  const m = M(), p = m?.plan, L = O_.ids.map((i) => laLigne(E, p, i)).filter(Boolean), dedans = L.filter((l) => !String(l.id).startsWith("m-")), T = dedans.length ? dedans : L; if (!T.length) return ""; const verses = T.filter((l) => l.fait), tous = verses.length === T.length, apres = moisNom(moisApres(m.cle)), ici = moisNom(m.cle), s = T.length > 1, choix = (v, t, d) => `<button class="reponse" data-k="${v}" data-a="dca-quitter-ok" data-v="${v}"><span>${t}<small>${d}</small></span></button>`;
  return feuille(`Retirer « ${h(O_.nom)} »`, `<p class="doux">${O_.pf && s ? `Ses ${T.length} supports sortent` : "Il sort"} de ton DCA, pas de ton patrimoine. Pour quand ?</p><div class="reponses">
  ${tous ? "" : choix("ici", `En ${ici} seulement`, s ? `Ils reviennent en ${apres}, avec leur montant.` : `Il revient en ${apres}${T[0].montant ? `, avec ses ${eur(T[0].habituel ?? T[0].montant)}` : ""}.`)}
  ${choix("apres", "Tous les prochains mois", tous ? `Déjà versé en ${ici} : ce mois-ci ne change pas.` : `${s ? "Ils restent" : "Il reste"} en ${ici}, puis ${s ? "s’arrêtent" : "s’arrête"}.`)}
  ${tous ? "" : choix("tous", "Les deux", `Retiré${s ? "s" : ""} de ${ici} et des mois suivants.${verses.length ? " Ce qui est déjà versé reste noté ce mois-ci." : ""}`)}</div>`, { petite: true });
}
const quitter = (ids, nom, pf = false) => { Object.assign(O_, { ids, nom, pf }); if (repete()) return ouvrir("dca-quitter", feuilleQuitter, { petite: true }); faire("dca-quitter-ok", { v: "tous" }); };

// Le même versement noté dans les charges et dans le plan partirait deux fois du compte. La personne dit lequel elle garde.
function doubles(m) {
  return chargesEnDouble(m.plan, m).map(({ charge, lignes }) => { const c = m.charges.find((x) => x.id === charge), d = { v: charge, l: lignes.join(",") }; return `<div class="carte constat conseil-rouge" data-k="db-${h(charge)}">${ico("copy", 22)}<div><b>« ${h(c.nom)} » de ${eur(c.montant)} est déjà dans tes charges</b><p>Il est aussi dans ton plan. Le même argent serait retiré deux fois de ton compte. Je le garde où ?</p><div class="duo">${bouton("Dans mon plan", "double-plan", { large: false, cl: "creux", d })}${bouton("Dans mes charges", "double-charge", { large: false, cl: "creux", d })}</div><button class="lien" data-a="double-deux" data-l="${h(d.l)}">Ce sont deux versements différents</button></div></div>`; }).join("");
}

// Deux livrets du même nom dans le foyer : le prénom dit lequel.
export const prenom = (qui) => (E.personnes.length > 1 && E.personnes.find((p) => p.id === qui)?.nom) || "";
const nomDe = (a) => { const q = prenom(a.qui); return q && E.actifs.some((x) => x.id !== a.id && x.nom === a.nom) ? `${a.nom}, ${q}` : a.nom; };
export const nomLigne = (l) => { const a = E.actifs.find((x) => x.id === (l.actif || l.vers)), q = prenom(l.qui); return a && a.nom === l.nom ? nomDe(a) : q && E.actifs.some((x) => x.nom === l.nom && x.qui !== l.qui) ? `${l.nom}, ${q}` : l.nom; };
// Au-delà d’un plafond (livret, PEA), elle le dit tout de suite, dans le plan comme dans la check-list. Les lignes d’un même PEA, ou d’un même livret, partagent le même plafond.
const memePlafond = (a, b) => a.enveloppe === b.enveloppe && (a.enveloppe === "pea" || (a.enveloppe === "livret" && classeSupport(a) === classeSupport(b) && (a.qui || "") === (b.qui || "")));
export function trop(l, x, p) {
  if (l.fait || !l.montant) return ""; const place = placeLigne(l, x), T = p.lignes.filter((y) => !y.fait && (y === l || memePlafond(y, l))), i = T.indexOf(l), avant = somme(T.slice(0, i), (y) => y.montant); if (avant + l.montant <= place) return "";
  return place <= 0 ? "Le plafond de versements est déjà atteint." : avant ? `Avec ${T.length > 2 ? "tes autres lignes" : `« ${T[0].nom} »`}, tu dépasses le plafond : il ne reste que ${eur(place)} en tout ${l.enveloppe === "pea" ? "sur ton PEA" : "sur ce livret"}.` : `Il ne reste que ${eur(place)} avant le plafond de versements.`;
}
export const enCours = () => { const m = M(), b = B(), p = depuis(m), n = temps(p); return { m, p: n ? p : propose(p, voulu(m, b, p)), n }; };
// D'où part l'argent : le compte se choisit une fois, il reste d'un mois à l'autre, et les virements en tiennent compte.
export function payeDepuis(T, quoi) {
  const m = M(), L = T.filter((l) => !l.fait); if (m.comptes.length < 2 || !L.length) return ""; const S = new Set(L.map((l) => { const x = payeurDe(E, m, l, l.vers || null); return x.demander ? null : x.compte; })), on = S.size === 1 ? [...S][0] : null;
  return `<div class="champ" data-k="paye"><span class="et">Payé depuis</span><div class="puces">${m.comptes.map((c) => `<button class="puce ${c.id === on ? "on" : ""}" aria-pressed="${c.id === on}" data-a="dca-paye" data-v="${h(c.id)}" data-l="${h(quoi)}">${h(compteNom(c.id, m))}</button>`).join("")}</div></div>`;
}
// Tout sur un support : ce mois-ci à côté du mois dernier, mois après mois, et la ligne du patrimoine qu'il remplit.
function ficheDetail() {
  const { m, p, n } = enCours(), l = laLigne(E, p, F.d); if (!l) return ""; const D = dernierDca(E.mois, m.cle, p.lignes, E.actifs), avant = D?.de.get(l.id) || 0, H = historiqueDca(E.mois, m.cle, l, E.actifs), max = Math.max(l.montant, ...H.map((x) => x.montant), 1), dette = l.poche === "dette", x = contexte(), t = trop(l, x, p);
  const cible = E.actifs.find((a) => a.id === (l.fait ? l.actif : destination(l, E.actifs, E.cibles).cible)), y = cible && mesurer(cible), place = l.fait || dette ? Infinity : placeLigne(l, x), R = m.plan?.restait?.lignes?.[l.id], op = l.fait && cible?.ops?.find((o) => o.id === `v${l.id}` && o.estime), v = l.fait && m.versements.find((z) => z.id === l.id), paye = v && m.comptes.length > 1 && m.comptes.find((c) => c.id === v.compte);
  const info = (a, b) => `<div class="ligne-info"><span>${a}</span><b>${b}</b></div>`, barreMois = (k, v, dit, cl = "") => `<li class="${cl}"><span>${cap(moisNom(k, { annee: k.slice(0, 4) !== m.cle.slice(0, 4) }))}</span><i><u style="width:${Math.round((v / max) * 100)}%"></u></i><b>${eur(v)}</b><small>${dit}</small></li>`;
  return feuille(h(nomLigne(l) || "Support à nommer"), `<div class="dca-duo">${D ? `<div><small>${cap(moisNom(D.cle))}</small><b>${eur(avant)}</b></div>` : ""}<div class="on"><small>${cap(moisNom(m.cle))}</small><b>${eur(l.montant)}</b>${change(l, D) ? `<em>${change(l, D)}</em>` : ""}</div></div>
  ${n === 1 && !l.fait && gelDe(l) ? `<p class="dca-gel-dit">${ico("lock", 16)} <span><b>${eur(l.montant)}</b> ${motGel(gelDe(l))}${Number.isFinite(l.habituel) ? `, puis ${eur(l.habituel)}` : ""}. Il ne bouge pas quand ton DCA monte ou baisse.</span></p>${bouton("Changer ou dégeler", "dca-geler", { cl: "creux", icone: "lock-open", d: { v: l.id } })}` : n === 1 && !l.fait ? `<label class="ep-libre"><span>Ce mois-ci</span>${montant("plan-ligne-montant", l.montant, { d: { v: l.id }, nom: `Montant pour ${l.nom}` })}</label>${t ? `<p class="aide alerte">${ico("triangle-alert", 16)} <span>${h(t)} Baisse ce montant, ou change ton plan.</span></p>` : ""}${portee(l) ? `<p class="aide">${ico("calendar-days", 16)} <span>${portee(l)}.</span></p>` : ""}${touche(l) && repete() ? pourQuand(T_.quand) : ""}${l.montant > 0 ? bouton("Geler ce montant", "dca-geler", { cl: "creux", icone: "lock", d: { v: l.id } }) : ""}${compteur(p)}` : n === 1 ? `<p class="aide">${ico("lock", 16)} <span>Déjà versé. Décoche-le pour changer son montant.</span></p>` : n === 0 ? `<p class="doux">Valide d’abord ton montant pour changer ce chiffre.</p>` : t ? `<p class="aide alerte">${ico("triangle-alert", 16)} <span>${h(t)} Touche « Modifier la répartition » pour changer.</span></p>` : ""}
  ${op ? `<div class="dca-prix" data-k="vrai-prix"><p>${ico("info", 16)} <span>J’ai compté environ <b>${op.q.toLocaleString("fr-FR", { maximumFractionDigits: op.q >= 1 ? 2 : 6 })} part${op.q >= 2 ? "s" : ""}</b>, au dernier prix noté. Ton avis d’opéré donne les vrais chiffres.</span></p>${bouton("Écrire le vrai prix", "mv-voir", { d: { v: cible.id, op: op.id }, cl: "creux", large: false, icone: "pencil" })}</div>` : ""}
  ${n === 2 ? bouton(l.fait ? "Décocher ce versement" : "C’est versé, je coche", "plan-cocher", { d: { v: l.id }, cl: l.fait ? "creux" : "plein", icone: l.fait ? "undo-2" : "check" }) : ""}
  ${dette ? "" : payeDepuis([l], l.id)}
  <h3>Mois après mois</h3>${H.length ? `<ul class="dca-hist">${barreMois(m.cle, l.montant, l.fait ? "fait" : "prévu", "on")}${H.map((z) => barreMois(z.cle, z.montant, { fait: "fait", prevu: "pas coché", releve: "vu sur ton relevé", rien: "rien" }[z.etat])).join("")}</ul>` : `<p class="doux">C’est son premier mois ici. Le mois prochain, tu verras ce montant à côté du nouveau.</p>`}
  <h3>Où il va</h3><div class="liste">${info("Compte", h(ou(l)))}${l.fois > 1 && l.montant ? info("En combien de fois", `${l.fois} achats de ${eur(Math.round(l.montant / l.fois))}`) : ""}${R && !l.fait ? info(`Pas placé en ${moisNom(m.plan.restait.cle)}`, eur(R)) : ""}${l.fait && l.voulu > l.montant ? info("C’était prévu à", eur(l.voulu)) : ""}${paye ? info("Parti de", h([paye.nom, prenom(paye.personne)].filter(Boolean).join(", "))) : ""}${place < Infinity ? info("Place avant le plafond", eur(place, { rond: true })) : ""}</div>
  ${cible ? `<button class="carte dca-reprendre" data-a="actif" data-v="${h(cible.id)}">${ico(dette ? "landmark" : "gem", 22)}<span><b>${h(nomDe(cible))}</b><small>${dette ? `${eur(Math.abs(y.valeur), { rond: true })} à rembourser` : `${eur(y.valeur, { rond: true })} dans ton patrimoine${Number.isFinite(y.gain) && y.gain !== null ? `, ${eur(y.gain, { signe: true, rond: true })}${Number.isFinite(y.pct) && y.pct !== null ? ` (${pct(y.pct, { signe: true })})` : ""}` : ""}`}</small></span>${ico("chevron-right", 20)}</button>` : dette ? "" : `<p class="aide">${ico("info", 16)} Pas encore dans ton patrimoine : la ligne se crée quand tu coches.</p>`}`, { sous: h(ou(l)), pied: !n ? "" : `<div class="duo">${n === 1 && p.lignes.includes(l) ? bouton("Modifier", "plan-ligne", { cl: "creux", icone: "pencil", d: { v: l.id } }) : ""}${n === 1 && l.fait ? bouton("Décocher", "dca-rouvrir", { cl: "creux", icone: "undo-2", d: { v: l.id } }) : bouton("Retirer", "dca-quitter", { cl: "creux rouge", icone: "trash-2", d: { v: l.id } })}</div>` });
}

// --- 3. la check-list : rouge à faire, vert c'est fait ------------------------------------------------------------------
function checklist(m, b, p) {
  const D = dernierDca(E.mois, m.cle, p.lignes, E.actifs), faits = p.lignes.filter((l) => l.fait), fini = faits.length === p.lignes.length, reste = Math.max(0, p.montant - dejaVerse(p)), d = dispo(m, b), haut = m.genere && !faits.length && p.montant > d;
  return `${fini ? `<div class="carte avance ok">${pepite({ t: 74, humeur: "fete" })}<div><b>${reste ? `Tout est coché. ${eur(reste)} prévus n’ont pas été versés.` : m.cle < moisReel() ? `C’est fait pour ${moisNom(m.cle)}` : "C’est fait pour ce mois-ci"}</b><small>Le mois prochain, tu retrouveras ce DCA à côté du nouveau montant.</small></div></div>` : ""}${vusCarte(m)}${doubles(m)}
  <div class="titre-bloc" data-k="dca-t"><h2>Check-list du DCA</h2><span>${faits.length} sur ${pluriel(p.lignes.length, "fait")}</span></div>
  ${fini ? "" : `<p class="doux dca-dit">Fais le versement chez ta banque ou ton courtier, puis coche : <b class="t-rouge">rouge, à faire</b>, <b class="t-vert">vert, c’est fait</b>.</p>`}
  ${haut ? `<p class="aide alerte">${ico("triangle-alert", 16)} ${d ? `Ce mois-ci te laisse ${eur(d)}, ton DCA en demande ${eur(p.montant)}.` : "Ce mois-ci ne dégage pas de quoi suivre ce DCA sans entamer ton matelas."}</p>` : fini ? "" : avantPaye(m, b, reste)}
  ${tableau(p, D, m, 2)}${D?.partis.length ? `<p class="aide">${ico("info", 16)} ${D.partis.length > 1 ? "Des supports ne reçoivent plus rien" : `« ${h(D.partis[0].nom)} » ne reçoit plus rien`}. Si le versement est programmé chez ton courtier, pense à l’arrêter.</p>` : ""}
  <p class="aide">${ico("info", 16)} Je n’ai accès à aucun compte. Ce que tu coches s’ajoute à ton patrimoine et sort de ton compte.</p>`;
}
// Les achats déjà lus dans un relevé : un geste les coche, et le même argent n'est pas compté deux fois.
const vusDe = (l) => vusAuReleve(M().plan, M(), E.actifs).get(l.id) || [];
/** La même carte, sur la page du mois : ce qui est déjà parti d'après le relevé n'attend pas une deuxième fois dans l'épargne gelée. */
export const dcaVus = (m) => (m.plan?.valide ? vusCarte(m) : "");
function vusCarte(m) {
  const V = vusAuReleve(m.plan, m, E.actifs), T = m.plan.lignes.filter((l) => !l.fait && V.has(l.id)); if (!T.length) return "";
  return `<div class="carte dca-vus" data-k="dca-vus">${ico("file-text", 22)}<div><b>${T.length > 1 ? `${T.length} de tes versements sont` : "Un de tes versements est"} déjà sur ton relevé</b>${T.map((l) => { const L = V.get(l.id); return `<small>${h(nomLigne(l))} : ${eur(somme(L, (v) => v.montant))}${L.length > 1 ? `, en ${L.length} achats` : ""}</small>`; }).join("")}</div>${bouton(T.length > 1 ? "Les cocher" : "Le cocher", "dca-vus", { large: false, icone: "check" })}</div>`;
}
// Plusieurs lignes du même type : la personne choisit celle qui reçoit le versement.
function ficheCible() {
  const l = L(F.v); if (!l) return "";
  const d = destination(l, E.actifs, E.cibles), dette = l.poche === "dette", c = (a) => [classeDe(a).nom !== a.nom && classeDe(a).nom, a.enveloppe && a.enveloppe !== "livret" && envNom(a.enveloppe), a.plateforme].filter(Boolean).join(", ");
  return feuille(dette ? "Quel crédit as-tu remboursé ?" : "Où ranger ce versement ?", `<p class="doux">${dette ? `Je retire ${eur(l.montant)} de ce qu’il te reste à payer.` : `Tu as déjà ${d.choix.length > 1 ? "des lignes" : "une ligne"} du même type. Laquelle reçoit ces ${eur(l.montant)} ?`} Je m’en souviendrai la prochaine fois.</p>
  <div class="reponses">${d.choix.map((a) => `<button class="reponse cible ${d.conseil === a.id ? "on" : ""}" data-k="${a.id}" data-a="cible" data-v="${a.id}"><span>${h(nomDe(a))}<small>${h(c(a))}</small></span><b>${eur(mesurer(a).valeur, { rond: true })}</b></button>`).join("")}
  ${dette ? "" : `<button class="reponse cible ${d.conseil ? "" : "on"}" data-k="neuve" data-a="cible" data-v=""><span>Une nouvelle ligne<small>« ${h(l.nom)} »</small></span>${ico("plus", 20)}</button>`}</div>`);
}

// Plusieurs comptes au quotidien : la personne dit d'où part l'argent, une fois. Le même compte baisse alors dans « Mon mois » et dans le patrimoine.
function fichePayeur() {
  const l = L(F.v), m = M(); if (!l) return ""; const S = soldesDuJour(m, { personnes: E.personnes, partage: E.reglages.partage });
  return feuille("De quel compte part l’argent ?", `<p class="doux">${eur(l.montant)} pour « ${h(nomLigne(l))} ». Je m’en souviendrai la prochaine fois. Pour changer, décoche le versement et recoche-le.</p>
  <div class="reponses">${m.comptes.map((c) => `<button class="reponse cible" data-k="${h(c.id)}" data-a="payeur" data-v="${h(c.id)}"><span>${h(c.nom)}${prenom(c.personne) ? `<small>${h(prenom(c.personne))}</small>` : ""}</span>${Number.isFinite(c.solde) ? `<b>${eur(S[c.id])}</b>` : "<small>solde à renseigner</small>"}</button>`).join("")}</div>`);
}

// Le même plan, en résumé sur la page du mois.
export function planResume(m, b) {
  const p = m.plan; if (!p?.valide) return "";
  const faits = p.lignes.filter((l) => l.fait).length, D = chargesEnDouble(p, m)[0], c = D && m.charges.find((x) => x.id === D.charge);
  return `<button class="carte plan-resume ${faits === p.lignes.length ? "ok" : ""}" data-a="aller" data-v="dca" data-racine="1">${p.lignes.length > 12 ? "" : `<span class="jetons">${p.lignes.map((l) => `<i class="${l.fait ? "ok" : ""}"></i>`).join("")}</span>`}<span><b>Mon DCA du mois</b><small>${faits} sur ${pluriel(p.lignes.length, "fait")}${faits < p.lignes.length ? `, ${eur(Math.max(0, p.montant - somme(p.lignes.filter((l) => l.fait), (l) => l.montant)))} prévus` : ""}</small>${p.lignes.length > 12 ? barre((faits / p.lignes.length) * 100, { cl: "vert", nom: `${faits} sur ${p.lignes.length}` }) : ""}${c ? `<small class="limite">« ${h(c.nom)} » est aussi dans tes charges : à vérifier</small>` : ""}</span>${ico("chevron-right", 20)}</button>`;
}

// --- fiche d'une ligne du plan ---------------------------------------------------------
const F = {};
// Des noms de supports pour aller plus vite, par ordre alphabétique : la même liste pour tout le monde, aucun n'est conseillé.
const NOMS = [["Actions", "action"], ["Crypto", "altcoin", "crypto"], ["ETF", "etf"], ["Fonds en euros", "fonds-euros", "assurance-vie"], ["LDDS", "ldds", "livret"], ["LEP", "lep", "livret"], ["Livret A", "livret-a", "livret"], ["Obligations", "obligations"], ["Or", "or"], ["PER", "per", "per"], ["SCPI", "scpi"]];
/** Où il est : ses portefeuilles d'abord, en un geste. « Un autre » ouvre le type de compte, chez qui, et à qui. */
export function choixLieu(l, { autre = false, a = "pl" } = {}) {
  const T = sesLieux(M()?.plan).filter((g) => g.cle !== "dette"), ici = l.enveloppe && cleLieu(l, premier()), libre = autre || !T.length || (l.enveloppe && !T.some((g) => g.cle === ici));
  return `${T.length ? `<div class="champ"><span class="et">Dans quel portefeuille</span><div class="puces">${T.map((g) => `<button class="puce ${!autre && g.cle === ici ? "on" : ""}" aria-pressed="${!autre && g.cle === ici}" data-a="${a}-lieu" data-v="${h(g.cle)}">${h(lieuDit(g))}</button>`).join("")}<button class="puce ${libre ? "on" : ""}" aria-pressed="${!!libre}" data-a="${a}-autre">Un autre</button></div></div>` : ""}
  ${libre ? `<div class="champ"><span class="et">Quel type de compte</span><div class="puces">${ENVELOPPES.map((e) => `<button class="puce ${l.enveloppe === e.id ? "on" : ""}" data-a="${a}-env" data-v="${e.id}">${e.nom}</button>`).join("")}</div></div>
  ${champ("Chez qui, ou le nom du contrat", texte(`${a}-pf`, l.plateforme, { ph: "Ta banque, ton courtier, ton contrat", max: 40 }))}${aQui(l, a)}` : ""}`;
}
export const aQui = (l, a = "pl") => (E.personnes.length > 1 ? `<div class="champ"><span class="et">À qui</span><div class="puces">${E.personnes.map((p) => `<button class="puce ${(l.qui || premier()) === p.id ? "on" : ""}" data-a="${a}-qui" data-v="${h(p.id)}">${h(p.nom || "Sans nom")}</button>`).join("")}</div></div>` : "");
const portefeuilleDe = (nom) => { const c = classeDuNom(nom); return (NOMS.find((x) => x[0] === nom) || NOMS.find((x) => x[1] === c))?.[2] || ""; };
function ficheLigne() {
  const l = F.l;
  return feuille(F.neuve ? "Nouveau support" : "Ce support", `${champ("Où", texte("pl-nom", l.nom, { ph: "Le nom de ton placement", max: 50, focus: F.neuve && !l.nom }))}
  ${F.neuve && !l.nom ? `<p class="aide" data-k="noms-dit">${ico("info", 16)} Des exemples, par ordre alphabétique. Aucun n’est conseillé.</p><div class="puces pl-noms" data-k="noms">${NOMS.map(([n]) => `<button class="puce" data-a="pl-nom-mettre" data-v="${n}">${n}</button>`).join("")}</div>` : ""}
  ${l.fait ? `<p class="aide">${ico("lock", 16)} <span>${eur(l.montant)} déjà versés. Décoche ce versement pour changer le montant.</span></p>` : champ("Combien par mois", montant("pl-montant", l.montant, {}))}${(F.neuve || F.tape) && !l.fait && repete() ? pourQuand(F.quand, "pl-quand") : ""}
  ${choixLieu(l, { autre: F.autre })}
  ${l.fait ? "" : `<details class="pl-fois" data-k="pl-fois"${l.fois > 1 ? " open" : ""}><summary>${ico("repeat", 18)} Plusieurs achats par mois ?</summary><div class="champ"><span class="et">En combien de fois</span>${segments("pl-fois", [["1", "1 fois par mois"], ["2", "2 fois"], ["4", "Chaque semaine"]], String(l.fois || 1), { nom: "En combien de fois" })}${l.fois > 1 ? `<small>${l.fois === 4 ? "Je compte 4 semaines par mois. " : ""}${l.montant ? `Soit ${l.fois} achats de ${eur(Math.round(l.montant / l.fois))}.` : ""}</small>` : ""}</div></details>`}`, { pied: bouton(F.neuve ? "Ajouter" : "Enregistrer", "pl-ok") + (F.neuve || l.fait ? "" : bouton("Retirer", "pl-suppr", { cl: "creux rouge", icone: "trash-2" })) });
}
// Le nom suffit parfois à savoir où ça se range (« Livret A ») : le portefeuille se coche, sauf si la personne en a déjà choisi un.
const nommer = (nom) => { if (nom.trim() !== F.l.nom) { delete F.l.vers; delete F.l.qui; } F.l.nom = nom; if (F.neuve && !F.env) { F.l.enveloppe = portefeuilleDe(nom); if (!F.l.plateforme || F.l.plateforme === "Ma banque") F.l.plateforme = F.l.enveloppe === "livret" ? "Ma banque" : ""; } };
const L = (v) => M().plan.lignes.find((x) => x.id === v);
// Un montant écrit à la main : les proportions repartent des montants affichés.
const aLaMain = () => { const p = M().plan; p.perso = true; for (const l of p.lignes) delete l.base; };
// Au-dessus d'un plafond, rien n'est noté : on propose ce qui rentre.
const fichePlein = () => { const l = L(F.v), r = F.plein; return !l || !r ? "" : feuille("Ça ne rentre pas en entier", `<p>${h(r.texte)}</p><p class="doux">Je n’ai rien noté. ${r.place ? "Le reste du plan pourra aller ailleurs." : "Baisse la somme, ou choisis un autre endroit."}</p>`, { pied: (r.place ? bouton(`Noter ${eur(r.place)}`, "plein-noter", { d: { v: "place" } }) : "") + bouton(`J’ai vraiment versé ${eur(l.montant)}`, "plein-noter", { cl: "creux", d: { v: "tout" } }) }); };
function cocher(l, cible, o = {}) {
  F.compte = o.compte ?? null; let r; const releve = l.fait ? [] : vusDe(l).map((v) => v.id); maj(() => { r = cocherLigne(E, M(), l, { cible, id, eur, releve, ...o }); if (r.ok) noterPatrimoine(); }); if (!r.ok) { Object.assign(F, { v: l.id, plein: r, cible }); vibrer(); return ouvrir("plein", fichePlein); } vibrer(l.fait ? [12, 30, 20] : 8);
  if (l.fait && M().plan.lignes.every((x) => x.fait)) pluie(40, document.querySelector(`.dca-case[data-v="${l.id}"]`));
  const suite = l.fait && F.tout ? M().plan.lignes.filter((x) => !x.fait && F.tout.has(x.id)) : []; if (suite.length) coches(suite, true); else F.tout = false;
}
// Un achat de ce mois-ci déjà noté sur cette ligne, à la main ou par une IA, et pas par ce plan : c'est peut-être ce versement.
function achatNote(l, cible) {
  const m = M(), a = E.majAuto && l.montant > 0 && E.actifs.find((x) => x.id === cible); if (!a) return null;
  const dca = new Set(Object.values(E.mois).flatMap((x) => (x.plan?.lignes || []).map((y) => `v${y.id}`))), proche = (n) => n >= l.montant * 0.5 && n <= l.montant * 1.5;
  const O = (a.ops || []).filter((o) => o.t === "achat" && !o.initial && !o.estime && !dca.has(o.id) && o.d?.slice(0, 7) === m.cle && o.montant > 0), T = proche(somme(O, (o) => o.montant)) ? O : O.filter((o) => proche(o.montant)).slice(0, 1);
  return T.length ? { ops: T, montant: somme(T, (o) => o.montant), versements: T.flatMap((o) => o.lie || []).filter((x) => x.liste === "versements").map((x) => x.id) } : null;
}
function ficheDeja() {
  const l = L(F.v), a = l && E.actifs.find((x) => x.id === F.cible), o = l && achatNote(l, F.cible); if (!o) return ""; const j = o.ops[0].d, quand = o.ops.length > 1 ? "Ce mois-ci" : `Le ${+j.slice(8) === 1 ? "1er" : +j.slice(8)} ${moisNom(j.slice(0, 7))}`;
  const seul = !a.quantite; return feuille("C’est le même versement ?", `<p class="doux">${quand}, ${seul ? `« ${h(nomDe(a))} » a déjà monté de ${eur(o.montant)}.` : `tu as déjà noté ${o.ops.length > 1 ? `${o.ops.length} achats, ${eur(o.montant)} en tout,` : `un achat de ${eur(o.montant)}`} sur « ${h(nomDe(a))} ».`}</p><div class="reponses"><button class="reponse" data-k="oui" data-a="dca-deja" data-v="oui"><span>Oui, c’est ce versement<small>Je coche, sans rien ajouter à ton patrimoine.</small></span></button><button class="reponse" data-k="non" data-a="dca-deja" data-v="non"><span>Non, c’est un autre versement<small>${eur(l.montant)} de plus sur cette ligne.</small></span></button></div>`);
}
const payer = (l, cible) => { if (achatNote(l, cible)) { Object.assign(F, { v: l.id, cible }); return ouvrir("dca-deja", ficheDeja); } suitePayer(l, cible); };
const suitePayer = (l, cible) => { if (somme(vusDe(l), (v) => v.montant) < l.montant && payeurDe(E, M(), l, cible).demander) { Object.assign(F, { v: l.id, cible }); return ouvrir("payeur", fichePayeur); } cocher(l, cible); };
// Un support que rien ne rapproche d'une ligne déjà là : sa ligne se crée, sans question. Un nom voisin, un livret ou un crédit : la personne dit laquelle.
const aCreer = (l, x) => x.demander && l.poche !== "dette" && !x.conseil && !x.choix.some((a) => ressemble(a.nom, l.nom));
// Plusieurs lignes d'un coup. Celle qui demande une réponse (quel compte, quel crédit, un plafond) s'ouvre ensuite, puis les autres se cochent toutes seules.
function coches(T, demande = false) {
  const r = photo(); let n = 0, reste = null; F.tout = demande && new Set(T.map((l) => l.id));
  maj(() => { for (const l of T) { const x = destination(l, E.actifs, E.cibles), releve = vusDe(l); if ((x.demander && !(demande && aCreer(l, x))) || achatNote(l, x.cible) || (demande && somme(releve, (v) => v.montant) < l.montant && payeurDe(E, M(), l, x.cible ?? null).demander)) { reste ??= l; continue; } if (cocherLigne(E, M(), l, { cible: x.cible ?? null, id, eur, releve: releve.map((v) => v.id) }).ok) n++; else reste ??= l; } if (n) noterPatrimoine(); });
  vibrer(n ? [12, 30, 20] : 8); if (n) { if (M().plan.lignes.every((x) => x.fait)) pluie(40); dire(pluriel(n, "versement coché", "versements cochés"), { annuler: r }); } if (reste) faire("plan-cocher", { v: reste.id, suite: 1 }); else F.tout = false;
}
// Cocher, c'est dire « l'argent est parti ». Si les comptes n'ont pas encore cette somme, on demande avant de les mettre à découvert.
function tropTot(T) {
  const m = M(), t = somme(T, (l) => Math.max(0, l.montant - somme(vusDe(l), (v) => v.montant))); if (m.cle !== moisReel() || !m.comptes.length || !m.comptes.every((c) => Number.isFinite(c.solde))) return null;
  const la = somme(Object.values(soldesDuJourDe(m)), (x) => x), venir = m.revenus.filter((r) => !estPassee(r) && r.montant > 0)[0]; if (la < 0 || la >= t) return null;
  return { titre: "Tout est déjà parti ?", texte: `Il y a ${eur(la)} sur tes comptes, et ces versements font ${eur(t)}. ${venir ? `Tu attends encore « ${venir.nom} ». ` : ""}Coche seulement ce qui est vraiment viré.`, oui: "Oui, tout est viré", non: "Pas encore", ton: "plein" };
}
const haut = () => globalThis.scrollTo?.({ top: 0, behavior: "instant" });
// Un support ajouté prend ce qui manque encore. Ce montant-là n'est pas le choix de la personne : « Ajuster » peut le changer.
const depart = (p) => ({ montant: Math.max(0, ecart(p)), fixe: false });
// Un seul versement : toute la somme y va, il n'y a rien à répartir.
const seule = (p) => { if (p.lignes.length === 1 && !p.lignes[0].fait && !p.lignes[0].montant) p.lignes[0].montant = p.montant; };
// Le même total que ses lignes : elles restent au centime près.
const ecrireMontant = (m, v) => { const p = depuis(m); m.plan = { ...(!p ? planNeuf(v) : ecart({ ...p, montant: v }) ? repartir(p, v, contexte()) : p), montant: v, ecrit: true, valide: false, pas: 2 }; seule(m.plan); };
const lu = (el) => { const v = lire(el.value), faux = Number.isNaN(v) || v < 0; el.closest(".euro").classList.toggle("faux", faux); return faux ? NaN : v; }; // un montant négatif n'a pas de sens ici

agir({
  "vers-plan": () => { if (!premium()) return aller("abonnement"); S.tuto = false; const m = M(), v = m?.gel > 0 && !planGele(m.plan) ? m.gel - horsPlan(m) : 0; if (v > 0) { maj(() => { delete m.gel; ecrireMontant(m, v); }); S.libre = null; } if (nav.page !== "dca") aller("dca"); }, // gelé sur « Mon mois » : le montant est choisi, on passe tout de suite à la répartition
  "plan-libre-montant": (d, el) => { const v = lu(el); if (!Number.isNaN(v)) { S.libre = v; rendre(); } },
  "dca-comme": (d) => { S.libre = +d.v; vibrer(6); rendre(); },
  "plan-libre": (d, el) => { const m = M(), p = depuis(m), v = +d?.v || voulu(m, B(), p); if (!v) return secouer(el); maj(() => ecrireMontant(m, v)); S.libre = null; vibrer(8); haut(); },
  // Le montant redevient libre. La répartition et ce qui est coché restent écrits : on les retrouve en validant.
  "dca-degeler": () => { const r = photo(); const v = B().gel; maj(() => { E.mois[E.courant] = { ...degelerDca(M()), ...(v ? { voulu: v } : {}) }; }); S.libre = null; vibrer(8); haut(); dire("Montant dégelé, ta répartition est gardée", { annuler: r }); },
  // Le maximum que le mois laisse, d'un geste. Un montant fixé à la main ne bouge pas : ce qui manque se place ensuite.
  "dca-max": (d) => { const r = photo(), v = +d.v; if (!(v > 0)) return; maj(() => { const p = { ...rouvrir(M().plan), montant: v, ecrit: true, pas: 2 }; M().plan = p.lignes.some((l) => !l.fait && !l.fixe && !l.veille && l.montant > 0) ? ajuster(p, contexte()) : p; }); vibrer(8); haut(); const e = ecart(M().plan); dire(`Ton DCA passe à ${eur(v)}${e > 0 ? `. Il reste ${eur(e)} à placer` : ""}`, { annuler: r }); },
  "dca-vue": () => { S.tuto = true; vibrer(6); rendre(); haut(); }, "dca-commencer": () => { S.tuto = false; rendre(); haut(); },
  "dca-ligne": (d) => { F.d = d.v; ouvrir("dca-ligne", ficheDetail, { sur: () => ({ ligne: F.d, liste: "plan" }) }); },
  "dca-proportions": () => { const m = M(), p = m.plan, D = dernierDca(E.mois, m.cle, p.lignes, E.actifs), r = photo(); if (!D) return; maj(() => { m.plan = repartir({ ...p, lignes: p.lignes.map(({ base, ...l }) => (l.fait || gelDe(l) ? l : { ...l, montant: D.de.get(l.id) || 0 })) }, p.montant, contexte()); }); vibrer(8); dire(`Remis d’après tes proportions ${du(D.cle)}`, { annuler: r }); },
  "dca-oter": () => { S.oter = !S.oter; vibrer(6); rendre(); },
  "dca-quitter": (d) => { const l = laLigne(E, M().plan, d.v); if (l) quitter([l.id], nomLigne(l) || "Support à nommer"); },
  "dca-quitter-pf": (d) => { const g = sesLieux(M().plan).find((x) => x.cle === d.v); if (g) quitter([...g.lignes, ...g.garde, ...g.miens].map((l) => l.id), lieuDit(g), true); },
  "dca-quitter-ok": (d) => {
    const r = photo(), m = M(); let R; maj(() => { R = retirerDca(E, m.cle, O_.ids, d.v); }); fermer("dca-quitter"); if (!laLigne(E, m.plan, F.d)) fermer("dca-ligne"); if (O_.ids.includes(F.l?.id)) fermer("pl"); if (O_.pf) fermer("dca-pf-nom"); const pf = nav.feuilles.find((x) => x.cle === "dca-pf"); if (pf && !pf.vue().includes('data-k="l-')) fermer("dca-pf"); if (T_.id && O_.ids.includes(T_.id)) T_.id = null; if (!R.faits.length) return;
    vibrer(); const apres = moisNom(moisApres(m.cle)); dire(`« ${O_.nom} » ${!repete() ? "n’est plus dans ton DCA" : d.v === "ici" ? `retiré en ${moisNom(m.cle)}, de retour en ${apres}` : d.v === "apres" || R.verses.length ? `s’arrête à partir de ${apres}` : "n’est plus dans ton DCA"}`, { annuler: r });
  },
  "dca-retires": () => ouvrir("dca-retires", feuilleRetires, { petite: true }),
  "dca-revenir": (d) => { const m = M(), r = photo(), D = dernierDca(E.mois, m.cle, m.plan.lignes, E.actifs), x = retires(E, m.plan, D?.partis || []).find((y) => y.id === d.v); if (!x) return; maj(() => remettreDca(E, m.cle, d.v, D?.partis || [])); if (!retires(E, m.plan, D?.partis || []).length) fermer("dca-retires"); vibrer(8); dire(`« ${x.nom} » est de retour`, { annuler: r }); },
  "dca-quand": (d) => { const cle = M().cle, l = laLigne(E, M().plan, T_.id); if (!l || T_.cle !== cle) return; maj(() => { if (T_.neuf) { const y = deplacer(E, cle, T_.id, T_.montant, d.o); if (y) T_.id = y.id; } else changerDca(E, cle, T_.id, T_.montant, d.o, T_.base); }); T_.quand = d.o; vibrer(6); },
  // Une ligne du mois dernier, revenue avec le montant qu'elle avait.
  "dca-remettre": (d) => { const m = M(), p = m.plan, x = dernierDca(E.mois, m.cle, p.lignes, E.actifs)?.partis.find((l) => l.id === d.v); if (!x) return; const { fait, cree, pris, avant, apres, parts, actif, inclus, voulu: _, base, fixe, ...l } = x; maj(() => { p.perso = true; p.lignes.push({ ...l, id: `${String(l.id).replace(/-\d{4}-\d\d$/, "")}-${m.cle}`, fait: false, actif: null }); }); vibrer(8); },
  "dca-vus": () => coches(M().plan.lignes.filter((l) => !l.fait && vusDe(l).length)), "dca-tout": () => { const T = M().plan.lignes.filter((l) => !l.fait), x = tropTot(T); if (x) confirmer(x, () => coches(T, true)); else coches(T, true); },
  // Tout un portefeuille d'un geste. Le nom le replie, et le site s'en souvient.
  "dca-cocher-pf": (d) => { const T = sesLieux(M().plan).find((g) => g.cle === d.v)?.lignes.filter((l) => !l.fait) || [], x = tropTot(T); if (!T.length) return; if (x) confirmer(x, () => coches(T, true)); else coches(T, true); },
  "dca-plier": (d) => { const g = sesLieux(enCours().p).find((x) => x.cle === d.v), v = !!g && !plie(g); maj(() => { E.vus.dcaPlis = [...[].concat(E.vus.dcaPlis || []).filter((x) => x.slice?.(1) !== repere(d.v)), `${v ? "-" : "+"}${repere(d.v)}`]; }); vibrer(6); }, "dca-plus": (d) => { V.plus.add(d.v); vibrer(6); rendre(); },
  "dca-plier-tout": (d) => { const { p, n } = enCours(); maj(() => { E.vus.dcaPlis = sesLieux(p).filter((g) => g.lignes.length || g.garde.length || n === 1).map((g) => `${d.v ? "-" : "+"}${repere(g.cle)}`); }); vibrer(6); },
  "dca-ajouter": (d) => { faire("plan-ligne-neuve"); faire("pl-lieu", { v: d.v }); },
  "double-plan": (d) => { const m = M(), c = m.charges.find((x) => x.id === d.v), r = photo(); if (!c) return; maj(() => { m.charges = m.charges.filter((x) => x !== c); if (c.etat === "inclus") for (const i of d.l.split(",")) { const l = L(i); if (l) l.inclus = true; } }); vibrer(); dire(`« ${c.nom} » est retiré de tes charges`, { annuler: r }); }, // déjà parti du compte : la case cochée ne le retirera pas une deuxième fois
  "double-charge": (d) => { const r = photo(), I = d.l.split(","); maj(() => { const p = M().plan, x = p.lignes.filter((l) => I.includes(l.id)); p.lignes = p.lignes.filter((l) => !x.includes(l)); p.montant = Math.max(0, p.montant - somme(x, (l) => l.montant)); p.perso = p.ecrit = true; if (!p.lignes.length) p.valide = false; }); vibrer(); dire("C’est retiré de ton plan", { annuler: r }); },
  "double-deux": (d) => maj(() => { for (const i of d.l.split(",")) { const l = L(i); if (l) l.deux = true; } }),
  "plan-ajuster": (d, el) => maj(() => { const p = M().plan, x = contexte(); let q = ajuster(p, x); if (ecart(q)) q = ajuster({ ...p, lignes: p.lignes.map((l) => ({ ...l, fixe: !!gelDe(l) || !!l.veille })) }, x); if (ecart(q) > 0 && p.lignes.every((l) => l.fait || gelDe(l) || l.veille)) { secouer(el); return dire("Tous tes montants sont gelés : dégèles-en un, ou change le montant du DCA.", { ton: "non" }); } if (ecart(q) < 0 && sommeGelee(p)) { secouer(el); return dire("Tes montants gelés dépassent ce DCA : dégèles-en un, ou monte ton DCA.", { ton: "non" }); } if (ecart(q) > 0) { M().plan = q; secouer(el); return dire(`Il reste ${eur(ecart(q))} : tes livrets ou ton PEA n’ont plus la place. Baisse la somme, ou choisis un autre endroit.`, { ton: "non" }); } if (ecart(q)) { secouer(el); return dire("Des versements déjà faits dépassent ce montant.", { ton: "non" }); } M().plan = q; vibrer(); }),
  // Un support de son patrimoine (« m-… ») entre dans le DCA dès qu'on lui écrit un montant. À 0 €, il reste noté dans son portefeuille, sans versement.
  "plan-ligne-montant": (d, el) => { const v = lu(el); if (Number.isNaN(v) || (!L(d.v) && !(v > 0))) return; const cle = M().cle, l = laLigne(E, M().plan, d.v); if (!l || l.fait) return;
    if (!touche(l) || T_.quand === "apres") Object.assign(T_, { neuf: false, quand: touche(l) || l.seul || l.fin || Number.isFinite(l.habituel) ? "ici" : "tous", base: avantDe(E, cle, d.v), id: d.v, cle }); T_.montant = v || 0;
    maj(() => { if (T_.neuf) deplacer(E, cle, d.v, v || 0, T_.quand); else changerDca(E, cle, d.v, v || 0, T_.quand, T_.base); const y = L(d.v); if (y) y.fixe = true; aLaMain(); });
  },
  "plan-ligne": (d) => { const x = L(d.v); if (!x) return; F.neuve = F.tape = F.autre = false; F.l = { ...x }; F.quand = x.seul || x.fin || Number.isFinite(x.habituel) ? "ici" : "tous"; ouvrir("pl", ficheLigne, { sur: () => ({ ligne: F.neuve ? null : F.l.id, liste: "plan" }) }); },
  "plan-ligne-neuve": () => { const p = M().plan, l = { id: id(), nom: "", enveloppe: "", ...depart(p), fait: false, actif: null }; F.neuve = true; F.quand = "tous"; F.env = F.tape = F.autre = false; const T = sesLieux(p).filter((g) => g.cle !== "dette"), g = T.length === 1 ? T[0] : null; F.l = { ...l, plateforme: "", ...(g ? { enveloppe: g.enveloppe, plateforme: g.plateforme, ...(g.qui && E.personnes.length > 1 ? { qui: g.qui } : {}) } : {}) }; F.env = !!g; ouvrir("pl", ficheLigne, { sur: () => ({ ligne: F.neuve ? null : F.l.id, liste: "plan" }) }); },
  "pl-nom": (d, el) => { nommer(el.value); rendre(); }, "pl-nom-mettre": (d) => { nommer(d.v); vibrer(6); rendre(); }, "pl-pf": (d, el) => { F.l.plateforme = el.value; },
  "pl-env": (d) => { const pf = F.l.plateforme; F.env = true; if (F.l.enveloppe !== d.v) delete F.l.vers; F.l.enveloppe = d.v; F.l.classe = null; if (!pf || pf === "Ma banque") F.l.plateforme = d.v === "livret" ? "Ma banque" : ""; rendre(); },
  "pl-lieu": (d) => { const g = sesLieux(M().plan).find((x) => x.cle === d.v); if (!g) return; F.env = true; F.autre = false; if (F.l.enveloppe !== g.enveloppe) F.l.classe = null; Object.assign(F.l, { enveloppe: g.enveloppe, plateforme: g.plateforme, qui: g.qui }); if (E.personnes.length < 2) delete F.l.qui; vibrer(6); rendre(); },
  "pl-autre": () => { F.autre = true; rendre(); }, "pl-qui": (d) => { F.l.qui = d.v; rendre(); },
  "pl-quand": (d) => { F.quand = d.o; vibrer(6); rendre(); },
  "pl-fois": (d) => { if (+d.o > 1) F.l.fois = +d.o; else delete F.l.fois; rendre(); },
  "pl-montant": (d, el) => { const v = lu(el); if (!Number.isNaN(v)) { F.l.montant = v || 0; F.tape = true; rendre(); } },
  "pl-ok": (d, el) => { if (!F.l.nom.trim()) { secouer(el); return dire("Dis-moi où va cet argent.", { ton: "non" }); } if (!F.l.enveloppe) { secouer(el); return dire(sesLieux(M().plan).some((g) => g.cle !== "dette") && !F.autre ? "Choisis dans quel portefeuille." : "Choisis le type de compte.", { ton: "non" }); } maj(() => { const cle = M().cle, p = M().plan, i = p.lignes.findIndex((x) => x.id === F.l.id), avant = p.lignes[i], x = { ...F.l, nom: F.l.nom.trim() }, base = avant && F.tape ? avantDe(E, cle, avant.id) : null; if (!avant || avant.nom !== x.nom || avant.enveloppe !== x.enveloppe) { if (x.poche !== "dette" || classeDuNom(x.nom)) x.poche = pocheDe(classeSupport(x), x.nom) || x.poche || null; } if (F.tape) { x.fixe = true; delete x.base; if (x.montant) delete x.veille; aLaMain(); } p.perso = true; if (i < 0) return ajouterDca(E, cle, x, repete() ? F.quand : "tous"); if (base) x.montant = avant.montant;
      const cree = avant.cree && E.actifs.find((a) => a.id === avant.actif); if (cree) cree.nom = x.nom; const lieu = { enveloppe: x.enveloppe, plateforme: x.plateforme, qui: x.qui }, bouge = cleLieu(lieu, premier()) !== cleLieu(avant, premier()); p.lignes[i] = bouge ? { ...x, enveloppe: avant.enveloppe, plateforme: avant.plateforme, qui: avant.qui } : x; if (bouge) ranger(E, p, [x.id], lieu); if (base) changerDca(E, cle, x.id, F.l.montant || 0, repete() ? F.quand : "tous", base); }); T_.id = null; fermer("pl"); vibrer(); },
  "pl-suppr": () => faire("dca-quitter", { v: F.l.id }),
  "plan-valider": (d, el) => { const p = M().plan; if (ecart(p) || !p.lignes.some((l) => l.montant > 0)) { secouer(el); return; } S.oter = false; T_.id = null; maj(() => { M().plan = clore(p); }); vibrer([15, 40, 25]); pluie(20, el); haut(); },
  "plan-modifier": () => { maj(() => { M().plan = { ...rouvrir(M().plan), perso: true, pas: 2 }; }); haut(); },
  // Décocher pour changer : une ligne, un portefeuille, ou tout. L'achat sort du patrimoine et l'argent revient sur le compte, jusqu'à ce qu'elle recoche.
  "dca-rouvrir": (d) => { const p = M().plan, g = sesLieux(p).find((x) => x.cle === d.v), T = p.lignes.filter((l) => l.fait && (!d.v || l.id === d.v || g?.lignes.includes(l))), r = photo(); if (!T.length) return; maj(() => { for (const l of T) cocherLigne(E, M(), l, { cible: l.actif, id, eur }); noterPatrimoine(); }); vibrer([12, 30, 20]); dire(`${pluriel(T.length, "versement décoché", "versements décochés")} : change ce que tu veux, puis recoche`, { annuler: r }); },
  "plan-cocher": (d) => { if (!d.suite) F.tout = false; const l = L(d.v), x = !l.fait ? destination(l, E.actifs, E.cibles) : null; if (x?.demander) { F.v = l.id; return ouvrir("cible", ficheCible); } if (!x) return cocher(l, null); payer(l, x.cible ?? null); },
  "dca-deja": (d) => { const l = L(F.v); fermer("dca-deja"); if (!l || l.fait) return; if (d.v === "oui") { const o = achatNote(l, F.cible); cocher(l, F.cible, { dejaNote: true, sur: true, ...(o ? { montant: o.montant, releve: [...new Set([...vusDe(l).map((v) => v.id), ...o.versements])] } : {}) }); } else suitePayer(l, F.cible); },
  "dca-paye": (d) => { const m = M(), p = m.plan; if (!p) return; const T = d.l.startsWith("pf:") ? lieux(p, E.actifs, premier()).find((g) => `pf:${g.cle}` === d.l)?.lignes || [] : p.lignes.filter((l) => l.id === d.l); if (!T.length) return dire("Valide d’abord ton montant.", { ton: "non" }); vibrer(6); maj(() => { for (const l of T) if (!l.fait) l.compte = d.v; }); },
  payeur: (d) => { const l = L(F.v); fermer("payeur"); if (l && !l.fait) cocher(l, F.cible, { compte: d.v }); },
  "plein-noter": (d) => { const l = L(F.v), place = F.plein?.place; fermer("plein"); if (l && !l.fait) cocher(l, F.cible, { ...(d.v === "place" ? { montant: place } : { sur: true }), ...(F.compte ? { compte: F.compte } : {}) }); },
  cible: (d) => { const l = L(F.v); if (!l || l.fait) return; fermer("cible"); payer(l, d.v || null); },
});
