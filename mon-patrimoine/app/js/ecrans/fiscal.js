// « Mes ventes et mon impôt de l'année » : titres et crypto réunis, le total vient de impotAnnee (effets.js). Et le « Compteur fiscal crypto », sur sa propre page : l'année face au seuil de 305 €, ce qui est fait, prévu ou à vérifier, et ce qu'il manque pour estimer l'impôt.
import { E, maj, photo, id, auj, enDemo } from "../etat.js";
import { compteur, valeurAvant, noter, modifier, supprimer, jumelle, marquer, tableau, verifier, CONTRE } from "../calculs/fiscal-crypto.js";
import { impotAnnee } from "../calculs/effets.js";
import { instantane } from "../services/cours.js";
import { classeDe } from "../calculs/patrimoine.js";
import { aParts, opsDe, avantDe, enveloppeDe } from "../calculs/mouvements.js";
import { FISCAL } from "../contenu/taux.js"; import { opDite } from "../calculs/op2.js";
import { enregistrer as fichier } from "../services/fichiers.js";
import { ailleurs } from "../services/ailleurs.js";
import { h, ico, eur, pct, agir, faire, bouton, aller, rendre, vibrer, montant, texte, lire, dire, secouer, ouvrir, fermer, feuille, champ, pastille, pluriel, inter, mention, confirmer } from "../ui.js";
import { enBref, enLettres } from "./periodes.js";

const S = { annee: null, qui: null }, F = {};
const cryptos = () => E.actifs.filter((a) => classeDe(a).groupe === "crypto");
const quiVu = () => (S.qui && E.personnes.length > 1 && E.personnes.some((p) => p.id === S.qui) ? S.qui : null);
const calcul = () => compteur(E, { annee: S.annee || undefined, qui: quiVu(), jour: auj(), cours: instantane() });
const annuel = (annee = S.annee, qui = quiVu()) => impotAnnee(E, annee || null, { qui, jour: auj(), cours: instantane() });
const teinte = (c) => (c.etat === "tranquille" ? "verte" : c.etat === "depasse" ? "rouge" : "pleine");
const seuil = (c) => eur(c.seuil, { rond: true });

const phrase = (c) => c.etat === "depasse" ? "Le gain de toutes les ventes de l’année est taxé, pas seulement ce qui dépasse."
  : c.annee < +auj().slice(0, 4) ? `Rien n’est taxé pour ${c.annee}.`
  : c.annee > +auj().slice(0, 4) && !c.total ? `Le compteur de ${c.annee} commence à zéro le 1er janvier. Celui de ${c.annee - 1} reste gardé.`
  : !c.reste ? "Rien n’est taxé, mais la moindre vente en plus fait passer au-dessus."
  : c.total ? "Tant que tu es en dessous du seuil, rien n’est taxé." : `Jusqu’à ${seuil(c)} de ventes dans l’année, rien n’est taxé.`;
const MOT = { tranquille: "Sous le seuil", proche: "Proche du seuil", depasse: "Seuil dépassé" }, mot = (c) => (c.reste ? MOT[c.etat] : "Pile au seuil");
// Un arrondi ne dit jamais « 100 % » quand le seuil n'est pas atteint, ni quand il est dépassé d'un rien.
const partDite = (c) => (c.etat === "depasse" && c.part < 100.005 ? "plus de 100\u00a0%" : c.reste > 0 && c.part >= 99.995 ? "presque 100\u00a0%" : pct(c.part, { d: 2 }));
const marge = (c) => (c.reste < 0 ? `Dépassement de <b>${eur(-c.reste)}</b>` : `Marge restante <b>${eur(c.reste)}</b>`);
/** Ce qui est fait, puis ce qui est prévu, en plus clair. */
const jauge = (c) => { const p = Math.min(100, c.part), q = Math.min(100 - p, (c.prevu / c.seuil) * 100); return `<span class="barre double-t ${teinte(c)}" role="img" aria-label="${h(`${eur(c.total)} sur ${seuil(c)}${c.prevu ? `, et ${eur(c.prevu)} prévus` : ""}`)}"><i style="width:${p.toFixed(1)}%${c.etat === "proche" ? ";background:var(--orange)" : ""}"></i>${q > 0 ? `<i class="prevu" style="width:${q.toFixed(1)}%"></i>` : ""}</span>`; };
const avecCrypto = () => cryptos().length > 0 || (E.cessions || []).length > 0;
/** Le compteur en petit, pour la vue Crypto du patrimoine, « Ma fiscalité » et « Mes ventes de l'année ». Rien sans crypto. */
export function carteCompteur() {
  if (!avecCrypto()) return ""; const c = compteur(E, { jour: auj(), cours: instantane() });
  return `<button class="fc-mini ${c.etat}" data-k="fc-mini" data-a="compteur-crypto"><span class="fm-t">${ico("coins", 17)}<b>Compteur fiscal crypto</b>${ico("chevron-right", 18)}</span><span class="fm-l"><span><b>${eur(c.total)}</b> sur ${seuil(c)}</span><em>${mot(c)}</em></span>${jauge(c)}<span class="fm-l"><small>${c.annee}, ${partDite(c)}</small><small>${c.reste < 0 ? `dépassé de ${eur(-c.reste)}` : `reste ${eur(c.reste)}`}</small></span></button>`;
}
const sous = (x) => [x.d ? enBref(x.d) : x.annee ? String(x.annee) : "date à préciser", CONTRE[x.statut === "verif" && x.montant === null ? "inconnu" : x.contre], x.plateforme].filter(Boolean).join(", ");
const etatDe = (x) => (x.statut === "verif" ? '<small class="fc-verif">à vérifier</small>' : x.statut === "prevu" && x.d && x.d < auj() ? '<small class="fc-verif">prévue, à confirmer</small>' : `<small>${x.statut === "prevu" ? "prévue" : x.compte ? "comptée" : "pas comptée"}</small>`);
const ligne = (x) => `<button class="actif" data-k="${h(x.id)}" data-a="fc-voir" data-v="${h(x.id)}"><span><b>${h(x.nom || CONTRE[x.contre])}</b><small>${h(sous(x))}</small></span><span class="a-v"><b>${x.montant === null ? "montant ?" : eur(x.montant)}</b>${etatDe(x)}</span></button>`;

// Ce qu'il manque pour estimer, avec le geste qui le complète. Jamais un chiffre à la place d'une information absente.
const MANQUE = {
  prix: (m) => [`La valeur de toutes tes cryptos juste avant la vente${m.d ? ` du ${enLettres(m.d)}` : ""}`, "fc-globale"], cout: (m) => [`Le prix d’achat de ${m.nom}`, "actif"], date: (m) => [`Une date d’achat pour ${m.nom}`, "actif"], verif: (m) => [`Une vente de ${m.nom} à vérifier`, "actif"],
  echange: (m) => [`Ce que tu as reçu en échange de ${m.nom}${m.d ? `, le ${enLettres(m.d)}` : ""}`, ""], suivi: (m) => [`${m.nom || "Une vente"} : cette crypto n’est pas suivie sur le site`, ""], plusieurs: () => ["Tes cryptos sont au nom de plusieurs personnes : le calcul se fait à part pour chacune", ""], nft: () => ["Un NFT ne suit pas toujours les mêmes règles", ""],
};
function estimation(c) {
  const x = c.estimation; if (!x) return ""; const taux = pct(FISCAL.pfu.valeur);
  if (x.gain === null) return `<div class="titre-bloc"><h2>Combien d’impôt ?</h2></div><div class="carte fc-manque"><p>Je ne peux pas encore l’estimer. Il me manque :</p><div class="liste">${x.manque.filter((m, i, L) => m.quoi !== "prix" || L.findIndex((y) => y.quoi === "prix" && y.d === m.d) === i).map((m, i) => { const [t, a] = MANQUE[m.quoi]?.(m) || ["Une information", ""]; return a && (a !== "actif" || m.actif) ? `<button class="fc-l" data-k="m${i}" data-a="${a}" data-v="${h(m.actif || "")}" data-d="${m.d || ""}">${ico("circle-alert", 20)}<span>${h(t)}</span>${ico("chevron-right", 18)}</button>` : `<p class="fc-l" data-k="m${i}">${ico("circle-alert", 20)}<span>${h(t)}</span></p>`; }).join("")}</div></div>`;
  return `<div class="titre-bloc"><h2>Combien d’impôt ?</h2></div><div class="carte"><div class="calcul"><span><b>${x.gain < 0 ? "Perte de l’année" : "Gain de l’année"}</b><small>Part du prix d’achat déjà retirée</small></span><em>≈ ${eur(x.gain, { rond: true })}</em></div><div class="calcul fort"><span><b>Impôt</b><small>${x.gain > 0 ? `${taux} du gain` : "Pas de gain, pas d’impôt"}</small></span><em>≈ ${eur(x.impot, { rond: true })}</em></div><p class="aide">${ico("info", 16)} Un ordre de grandeur, pas ta déclaration. Les frais ne sont pas retirés, et c’est vrai seulement si toutes tes cryptos sont sur le site.</p></div>`;
}

// Le total de l'année, et d'où il vient. Titres : gains moins pertes, puis dividendes. Ce qui manque se complète d'un doigt.
function total(x) {
  const { titres: t, crypto: k, impot, annee } = x, taux = pct(FISCAL.pfu.valeur), rien = !t.liste.length && !k.ventes, montre = (v) => `<em>${v === null ? "à compléter" : v ? `≈ ${eur(v)}` : "0 €"}</em>`, base = [t.gains > 0 && `${eur(t.gains)} de gain`, t.dividendes && `${eur(t.dividendes)} de dividendes`].filter(Boolean).join(" et ");
  const titres = t.liste.length ? `<div class="calcul"><span><b>Titres en compte-titres</b><small>${t.impot === null ? "Il manque un prix d’achat" : `${t.gains < 0 ? `Perte de ${eur(-t.gains)}, à retirer de tes gains cette année et les ${FISCAL.reportMoinsValues.valeur} suivantes. ` : ""}${base ? `${taux} de ${base}${t.retenu ? `, moins ${eur(t.retenu)} déjà retenus` : ""}` : t.gains < 0 ? "" : "Pas de gain, pas d’impôt"}`}</small></span>${montre(t.impot)}</div>` : "", crypto = k.ventes ? `<div class="calcul"><span><b>Crypto</b><small>${k.etat !== "depasse" ? `${eur(k.ventes)} de ventes, sous le seuil de ${eur(k.seuil)}` : k.impot === null ? "Il manque une information, dans le compteur" : k.gain > 0 ? `${taux} de ${eur(k.gain)} de gain` : "Pas de gain, pas d’impôt"}</small></span>${montre(k.impot)}</div>` : "";
  return `<div class="carte fc-carte"><small>Impôt à prévoir pour ${annee}</small>${impot === null ? `<b class="tres-gros note">À compléter</b>` : `<b class="tres-gros" data-n="${impot}"></b>`}${rien ? `<p>Aucune vente et aucun dividende notés en ${annee}, hors PEA, assurance vie et PER.</p>` : `${titres}${crypto}`}
  ${t.sans.map((i, n) => `<button class="fc-l" data-k="s${h(i)}" data-a="completer" data-q="cout" data-v="${h(i)}">${ico("circle-alert", 20)}<span>Ton prix d’achat de ${h(t.manque[n])}</span>${ico("chevron-right", 18)}</button>`).join("")}${impot ? `<p class="aide">${ico("info", 16)} <span>Une estimation, à payer l’année suivante. Je ne retire rien de ton patrimoine.</span></p>` : ""}${impot && opDite(E, annee) ? `<p class="aide">${ico("scale", 16)} <span>C’est le taux fixe. Tu as noté la case 2OP : le calcul avec ta tranche est dans <button class="lien" data-a="impots" data-an="${annee}" data-v="impot">Mes impôts</button>.</span></p>` : ""}</div>
  ${t.liste.length ? `<div class="titre-bloc"><h2>Titres de ${annee}</h2><span>${pluriel(t.liste.length, "ligne")}</span></div><div class="carte liste">${t.liste.map((o) => `<button class="actif" data-k="t${h(o.op)}" data-a="mv-voir" data-v="${h(o.actif)}" data-op="${h(o.op)}"><span><b>${h(o.nom)}</b><small>${o.type === "vente" ? "Vente" : "Dividende ou intérêts"}, ${enBref(o.d)}</small></span><span class="a-v"><b>${eur(o.montant)}</b>${o.type !== "vente" ? "" : o.gain === null ? '<small class="fc-verif">prix d’achat ?</small>' : `<small class="${o.gain > 0 ? "plus" : o.gain < 0 ? "moins" : ""}">${eur(o.gain, { signe: true })}</small>`}</span></button>`).join("")}</div>` : ""}`;
}
// Les loyers ont leurs propres règles : montrés à part, jamais dans le total des ventes.
const loyers = (x) => (!x.loyers.length ? "" : `<div class="titre-bloc"><h2>Et tes loyers de ${x.annee}</h2></div><div class="carte">${x.loyers.map((y) => `<div class="calcul"><span><b>Prélèvements sociaux${x.loyers.length > 1 ? `, ${h(E.personnes.find((p) => p.id === y.qui)?.nom || "")}` : ""}</b><small>${eur(y.loyers)} de loyers${y.reel ? (y.charges === null ? ", il manque tes charges réelles" : `, moins ${eur(y.charges)} de charges réelles`) : `, moins ${pct(FISCAL.microFoncier.valeur.abattement)} d’abattement`}</small></span><em>${y.impot === null ? "à compléter" : `≈ ${eur(y.impot)}`}</em></div>${y.reel ? `<button class="fc-l" data-a="completer" data-q="charges" data-an="${x.annee}" data-qui="${h(y.qui)}">${ico(y.charges === null ? "circle-alert" : "pencil", 20)}<span>${y.charges === null ? "Donner" : "Changer"} mes charges de ${x.annee}</span>${ico("chevron-right", 18)}</button>` : ""}`).join("")}<p class="aide">${ico("info", 16)} <span>Pour une location vide. S’ajoute l’impôt sur le revenu, selon ta tranche. Ce n’est pas dans le total du haut.</span></p></div>`);

const puces = (L, a, on) => `<div class="puces glisse">${L.map(([v, t]) => `<button class="puce ${on === v ? "on" : ""}" data-a="${a}" data-v="${h(v)}" aria-pressed="${on === v}">${h(t)}</button>`).join("")}</div>`;
/** Les années à proposer : celle qu'on regarde toujours comprise. En décembre, le compteur crypto montre déjà l'année suivante, à zéro. */
const annees_ = (L, annee, suite) => [...new Set([...(suite && auj().slice(5, 7) === "12" ? [+auj().slice(0, 4) + 1] : []), annee, ...L])].sort((a, b) => b - a);
/** L'année et la personne : les mêmes choix sur les deux pages. */
const choix = (L, annee, suite = false, annees = annees_(L, annee, suite)) => `${puces((annees.length > 1 ? annees : [annee, annee - 1]).map((a) => [String(a), String(a)]), "fc-annee", String(annee))}${E.personnes.length > 1 ? puces([["", "Tout le foyer"], ...E.personnes.map((p) => [p.id, p.nom || "Sans nom"])], "fc-qui", quiVu() || "") + `<p class="aide">${ico("info", 16)}<span>Mariés ou pacsés : regarde « Tout le foyer », le seuil se compte à deux. En union libre : regarde chaque personne.</span></p>` : ""}`;

/** Des ventes d'avant le suivi (a.avant, le bouclier) : sans date ni prix d'achat sûrs, elles ne peuvent pas entrer dans l'impôt. On le dit, avec le montant, au lieu de laisser croire que tout y est. */
function anciennes(annee) {
  const L = E.actifs.filter((a) => (!quiVu() || (a.qui || E.personnes[0]?.id) === quiVu()) && classeDe(a).groupe !== "crypto" && enveloppeDe(a) === "cto").map((a) => [a, avantDe(a)]).filter(([, v]) => v && (!v.le || +v.le.slice(0, 4) >= annee)); if (!L.length) return "";
  return `<div class="op-dit fc-avant">${ico("circle-alert", 18)}<span><b>${eur(L.reduce((n, [, v]) => n + v.recupere, 0))} de ventes plus anciennes</b> ne sont pas dans ce calcul (${pluriel(L.length, "ligne")}) : leur date${L.some(([, v]) => v.flou) ? " ou leur prix d’achat" : ""} manque. Le document fiscal de ton courtier les donne. <button class="lien" data-a="bouclier">Voir ces lignes</button></span></div>`;
}
export function fiscal() {
  const x = annuel();
  return `<section class="page-actif page-fiscal"><h1>Mes ventes et mon impôt de l’année</h1>${choix(x.annees, x.annee)}
  ${total(x)}${anciennes(x.annee)}
  ${carteCompteur() || `<button class="lien" data-a="fc-noter">Noter une vente de crypto</button>`}
  ${loyers(x)}<p class="aide">${ico("info", 16)} <span>Les retraits d’un PEA, d’une assurance vie ou d’un PER, l’or et les logements ont leurs propres règles. Leur impôt est dit quand tu notes l’opération, pas ici.</span></p>
  ${mention("Un repère pour t’y retrouver, pas une déclaration ni un conseil fiscal.")}</section>`;
}

/** Le compteur en grand : ce qui est vendu ou payé en crypto dans l'année, face au seuil, puis l'historique. */
export function compteurCrypto() {
  const c = calcul(), V = c.liste.filter((x) => x.statut === "verif"), D = c.liste.filter((x) => x.statut !== "verif"), apres = c.total + c.prevu, tout = apres + (c.aVerifier || 0), haut = c.etat !== "depasse" && tout > c.seuil;
  const chiffre = (t, v) => `<div><small>${t}</small><b>${eur(v)}</b></div>`;
  return `<section class="page-actif page-fiscal"><h1>Compteur fiscal crypto</h1><p class="doux">Ventes et paiements en crypto de ton foyer fiscal, montants bruts.</p>${choix(c.annees, c.annee, true)}
  <div class="carte fc-carte ${c.etat}"><b class="tres-gros" data-n="${c.total}"></b><p>sur ${seuil(c)}, soit ${partDite(c)}. <b class="fc-mot">${mot(c)}</b></p>${jauge(c)}<p class="fc-marge">${marge(c)}</p><p class="doux">${phrase(c)}</p></div>
  <div class="fc-quatre">${chiffre("Total réalisé", c.total)}${chiffre("Total prévu", c.prevu)}${chiffre("Réalisé + prévu", apres)}${chiffre("À vérifier, non compté", c.aVerifier || 0)}</div>
  ${haut ? `<p class="op-dit">${ico("triangle-alert", 18)}<span>Avec ${[c.prevu && "ce qui est prévu", c.aVerifier && "ce qui est à vérifier"].filter(Boolean).join(" et ")}, tu arriverais à <b>${eur(tout)}</b>, au-dessus du seuil.</span></p>` : ""}
  <div class="duo">${bouton("Ajouter une opération", "fc-noter", { icone: "plus" })}${enDemo() || !c.liste.length ? "" : bouton("Exporter", "fc-export", { cl: "creux", icone: "download" })}</div>
  ${ailleurs.compteur?.() || ""}${estimation(c)}
  ${V.length ? `<div class="titre-bloc"><h2>À vérifier</h2><span>pas encore comptées</span></div><div class="carte liste">${V.map(ligne).join("")}</div>` : ""}
  <div class="titre-bloc"><h2>Historique ${c.annee}</h2>${D.length ? `<span>${pluriel(D.length, "ligne")}</span>` : ""}</div>${D.length ? `<div class="carte liste">${D.map(ligne).join("")}</div>` : `<p class="aide">Aucune opération en ${c.annee}. Les ventes notées dans la fiche d’une crypto arrivent ici toutes seules.</p>`}
  <div class="carte dets"><details class="det"><summary><span>Qu’est-ce qui compte ?</span></summary><p>Une vente contre des euros, et un achat payé directement en crypto. Le montant compté est celui de la vente, pas ton gain.</p></details><details class="det"><summary><span>Et un échange entre cryptos ?</span></summary><p>Il ne compte pas, même contre une crypto stable comme l’USDC.</p></details><details class="det"><summary><span>Faut-il déclarer sous ${seuil(c)} ?</span></summary><p>Oui : tu ne paies rien, mais tu déclares quand même, sur le formulaire 2086. Le seuil est commun à ton foyer fiscal.</p></details></div>
  <a class="aide" href="${h(FISCAL.cryptoSeuil.source)}" target="_blank" rel="noopener">${ico("landmark", 16)} La règle crypto sur impots.gouv.fr</a>
  ${mention("Un repère pour t’y retrouver, pas une déclaration ni un conseil fiscal.")}</section>`;
}

// --- noter à la main ---------------------------------------------------------------------------------------
const brouillon = () => ({ id: F.id || "neuf", d: F.d || null, annee: F.d ? undefined : F.annee, contre: F.contre, montant: F.montant, nom: F.nom, plateforme: F.plateforme, statut: F.contre === "inconnu" ? "verif" : F.prevu ? "prevu" : "fait", ...(F.qui ? { qui: F.qui } : {}) });
const feuilleChoix = () => feuille("Quelle crypto ?", `<p class="doux">Choisis-la dans ton patrimoine : ta quantité et ton gain suivront.</p><div class="liste">${cryptos().filter((a) => !aParts(a) || a.quantite > 0).map((a) => `<button class="actif" data-k="${h(a.id)}" data-a="fc-suivie" data-v="${h(a.id)}">${pastille(classeDe(a).icone, 8, 40)}<span><b>${h(a.nom)}</b><small>${h(a.plateforme || "")}</small></span>${ico("chevron-right", 18)}</button>`).join("")}</div>`, { pied: bouton("Une crypto que je ne suis pas ici", "fc-libre", { cl: "creux" }) });
function feuilleNote() {
  const b = brouillon(), double = F.montant ? jumelle(E, b) : null;
  return feuille(F.id ? "Modifier l’opération" : "Ajouter une opération", `${champ("Montant de la vente", montant("fc-montant", F.montant, { gros: true, focus: !F.id, nom: "Montant de la vente" }), "Le montant total, avant les frais.")}
  <div class="champ"><span class="et">C’était quoi ?</span>${F.contre === "inconnu" ? "<small>Choisis dès que tu le sais. En attendant, elle reste à vérifier et ne compte pas.</small>" : ""}<div class="puces">${["euros", "paiement", "echange"].map((k) => `<button class="puce ${F.contre === k ? "on" : ""}" data-a="fc-contre" data-v="${k}" aria-pressed="${F.contre === k}">${CONTRE[k]}</button>`).join("")}</div>${F.contre === "echange" ? "<small>Un échange entre cryptos ne compte pas dans le seuil.</small>" : ""}</div>
  ${champ("Quand ?", `<input class="saisie ac-date" type="date" value="${F.d || ""}" data-i="fc-d">`)}${inter("fc-prevu", F.prevu, "C’est prévu, pas encore fait", { aide: "Montré à part, jamais compté" })}
  <div class="deux">${champ("Quelle crypto ?", texte("fc-nom", F.nom, { ph: "Bitcoin", max: 60, nom: "Quelle crypto" }))}${champ("Où ?", texte("fc-ou", F.plateforme, { ph: "Plateforme", max: 40, nom: "Plateforme" }))}</div>
  ${E.personnes.length > 1 ? `<div class="champ"><span class="et">À qui ?</span><div class="puces">${E.personnes.map((p) => `<button class="puce ${F.qui === p.id ? "on" : ""}" data-a="fc-a" data-v="${p.id}">${h(p.nom || "Sans nom")}</button>`).join("")}</div></div>` : ""}
  ${double ? `<p class="aide alerte">${ico("triangle-alert", 16)} Ça ressemble à « ${h(double.nom || CONTRE[double.contre])} »${double.d ? ` du ${enLettres(double.d)}` : ""}, déjà dans ta liste. Vérifie que ce n’est pas la même.</p>` : ""}`, { pied: (F.id && F.etaitPrevu && F.prevu ? bouton("C’est fait", "fc-fait", { icone: "check" }) : "") + bouton(F.id ? "Enregistrer" : "C’est noté", "fc-ok", F.id && F.etaitPrevu && F.prevu ? { cl: "creux" } : {}) + (F.id ? bouton("Supprimer", "fc-suppr", { cl: "creux rouge", icone: "trash-2" }) : "") });
}
const feuilleGlobale = () => feuille("Toutes tes cryptos", `<p class="doux">Juste avant la vente du ${enLettres(F.gd)}, combien valaient toutes tes cryptos réunies, celle que tu as vendue comprise ?</p>${montant("fc-g", F.g, { gros: true, focus: true, nom: "Valeur de toutes tes cryptos" })}${F.gp && F.g !== F.gp.valeur ? `<div class="puces"><button class="puce" data-a="fc-g-prix">${ico("wand-sparkles", 16)}Prendre ${eur(F.gp.valeur)}</button></div><p class="aide">D’après ${F.gp.vieux ? `les prix notés ici, le plus ancien ${F.gp.vieux > 1 ? `${F.gp.vieux} jours` : "la veille"}${F.gp.vieux > 1 ? " avant" : ""}` : "les prix notés ici ce jour-là"}${F.gp.sans.length ? `, sans ${F.gp.sans.map((n) => `« ${h(n)} »`).join(", ")} : son prix manque` : ""}. À vérifier sur ta plateforme.</p>` : ""}${F.gp?.jumeau ? `<p class="aide">${ico("info", 16)} <span>Tu as aussi acheté ce jour-là. Si c’était après la vente, ne compte pas cet achat dans la valeur.</span></p>` : ""}<p class="aide">${ico("info", 16)} Tu la retrouves dans l’historique de ta plateforme. Si tu en as plusieurs, additionne-les, sans compter les euros en attente.</p>`, { pied: bouton("Enregistrer", "fc-g-ok") });
const ouvrirNote = (x = {}) => { Object.assign(F, { id: x.id || null, montant: x.montant ?? null, contre: x.contre || "euros", d: x.id ? x.d : S.annee && S.annee < +auj().slice(0, 4) ? `${S.annee}-12-31` : auj(), etaitPrevu: x.statut === "prevu", annee: x.annee ?? null, nom: x.nom || "", plateforme: x.plateforme || "", prevu: x.statut === "prevu", qui: E.personnes.length > 1 ? x.qui || quiVu() || E.personnes[0].id : null }); ouvrir("fc", feuilleNote, { sur: () => ({ ligne: F.id, liste: "cessions" }) }); };
const lu = (el, f) => { const v = lire(el.value); el.closest(".euro").classList.toggle("faux", Number.isNaN(v) || v < 0); if (!Number.isNaN(v) && !(v < 0)) { f(v); rendre(); } };
const non = (el, t) => { secouer(el); dire(t, { ton: "non" }); };
const csv = (T) => "\ufeff" + T.map((l) => l.map((x) => { const t = String(x); return `"${(/^[=+@\t\r-]/.test(t) && !/^-?\d+(,\d+)?$/.test(t) ? "'" : "") + t.replace(/"/g, '""')}"`; }).join(";")).join("\r\n");

agir({
  fiscal: (d) => { S.annee = +d?.an || null; aller("fiscal"); }, "compteur-crypto": (d) => { S.annee = +d?.an || null; aller("compteur-crypto"); },
  "fc-annee": (d) => { S.annee = +d.v; rendre(); }, "fc-qui": (d) => { S.qui = d.v || null; rendre(); },
  "fc-voir": (d, el, ev) => { const x = calcul().liste.find((y) => y.id === d.v); if (!x) return; if (x.source === "main") ouvrirNote(x); else faire("mv-voir", { v: x.actif, op: x.op }, el, ev); },
  "fc-noter": () => (cryptos().some((a) => !aParts(a) || a.quantite > 0) ? ouvrir("fc-choix", feuilleChoix) : ouvrirNote()),
  "fc-libre": () => { fermer("fc-choix"); ouvrirNote(); }, "fc-suivie": (d, el, ev) => { fermer("fc-choix"); faire("mouvement", { v: d.v, t: "vente" }, el, ev); },
  "fc-montant": (d, el) => lu(el, (v) => { F.montant = v; }), "fc-contre": (d) => { F.contre = d.v; rendre(); }, "fc-prevu": () => { F.prevu = !F.prevu; rendre(); }, "fc-a": (d) => { F.qui = d.v; rendre(); },
  "fc-d": (d, el) => { F.d = el.value || null; if (F.d > auj()) F.prevu = true; rendre(); }, "fc-nom": (d, el) => { F.nom = el.value; }, "fc-ou": (d, el) => { F.plateforme = el.value; },
  "fc-fait": (d, el, ev) => { F.prevu = false; if (!F.d || F.d > auj()) F.d = auj(); faire("fc-ok", d, el, ev); },
  "fc-ok": (d, el) => {
    if (document.querySelector(".voile:not(.sort) .euro.faux")) return non(el, "Un montant est illisible ou négatif."); const x = { ...brouillon(), id: F.id || id() }, v = verifier(x, { jour: auj() }); if (!v.ok) return non(el, v.erreur);
    const r = photo(); maj(() => (F.id ? modifier(E, F.id, x, { jour: auj() }) : noter(E, x, { jour: auj() }))); if (v.c.annee) S.annee = v.c.annee; vibrer(); fermer("fc"); dire(F.id ? "C’est corrigé" : "C’est noté", { annuler: r });
  },
  "fc-suppr": () => confirmer({ titre: "Supprimer cette opération ?", texte: "Elle disparaît du compteur de l’année." }, () => { const r = photo(); maj(() => supprimer(E, F.id)); fermer("fc"); dire("Opération supprimée", { annuler: r }); }),
  "fc-globale": (d) => { const L = E.actifs.filter((a) => classeDe(a).groupe === "crypto").flatMap((a) => opsDe(a).filter((o) => o.t === "vente" && o.d === d.d && !o.globale && (!o.contre || o.contre === "euros" || o.contre === "paiement")).map((o) => ({ a, o }))), x = L[0]; if (!x) return faire("actif", { v: d.v }); Object.assign(F, { ga: x.a.id, go: x.o.id, gd: d.d, g: null, gp: valeurAvant(E, x.a.id, x.o.id, { cours: instantane() }) }); ouvrir("fc-g", feuilleGlobale); },
  "fc-g-prix": () => { F.g = F.gp?.valeur ?? null; vibrer(6); rendre(); },
  "fc-g": (d, el) => lu(el, (v) => { F.g = v; }),
  "fc-g-ok": (d, el) => { const o = E.actifs.find((a) => a.id === F.ga)?.ops?.find((x) => x.id === F.go); if (!(F.g > 0)) return non(el, "Indique cette valeur en euros."); if (o && F.g < o.montant) return non(el, "C’est moins que la vente elle-même : compte aussi la crypto vendue."); const r = photo(); maj(() => marquer(E, F.ga, F.go, { globale: F.g })); vibrer(); fermer("fc-g"); dire("C’est noté", { annuler: r }); },
  "fc-export": async () => { const c = calcul(); try { await fichier(`mon-cap-ventes-crypto-${c.annee}.csv`, csv(tableau(E, c.annee, quiVu())), "text/csv;charset=utf-8"); dire("Tableau prêt"); } catch { dire("L’export n’a pas pu être créé ici.", { ton: "non" }); } },
});
