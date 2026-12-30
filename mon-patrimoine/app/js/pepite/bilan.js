// « Fais-moi un bilan » : où la personne en est, avec ses chiffres à elle, puis la chose la plus utile à regarder.
// bilan(dit, E) -> une réponse, ou null si la phrase demande autre chose. Aucun chiffre n'est calculé ici : tout vient du mois et du patrimoine.
import { bilanDe, parcours } from "../etat.js";
import { cleMois, pagesDe, dansPage, manquePour, parJour, joursRestants, PEU_DE_JOURS } from "../calculs/budget.js";
import { possede } from "../calculs/possede.js";
import { constats } from "../calculs/constats.js"; import { dureeMois } from "../calculs/epargne.js";
import { GROUPES } from "../contenu/classes.js"; import { gainDesPlacements } from "../ecrans/patrimoine-vues.js";
import { eur as montant } from "../ui.js";
import { ACTIONS } from "./actions.js";
import { citer } from "./placements.js";
import { montants, MOIS } from "./nombres.js";
import { nu } from "./mots.js";

const NOMS = ["janvier", "février", "mars", "avril", "mai", "juin", "juillet", "août", "septembre", "octobre", "novembre", "décembre"];
const eur = (c) => montant(c, { clair: true }), nomDe = (cle) => NOMS[+cle.slice(5) - 1], de = (nom) => (/^[aeiouéè]/.test(nom) ? `d’${nom}` : `de ${nom}`); // l'écran cache lui-même les montants quand l'œil est fermé
const lire = (quoi, E) => { const r = ACTIONS.lire.preparer({ quoi }, E); return r.ok ? r.phrase : ""; };

/* --- reconnaître la demande --- */
const MES = "(?:finances?|budgets?|argent|sous|comptes?|patrimoines?|placements?|investissements?|epargne|portefeuilles?|economies|depenses?|charges?|mois|situation(?: financiere)?|chiffres|affaires|fin de mois)";
const SUJET = `(?:(?:mes|mon|ma|le|la|les|l|ce|tout|toute|nos|notre)(?: ensemble de)?(?: mes| mon| ma)? )?${MES}`, SUITE = `(?: (?:s il te plait|stp|svp|maintenant|aujourd hui|vite|rapide|complet|global|general|clair|simple|pepite|merci|un peu|bien|en ce moment|actuellement|ce mois ci|du mois|a date|a ce jour))*$`;
const TOUT = `(?: (?:sur|de|du|des|d|avec|dans|cote|niveau|pour|par rapport a) (?:${SUJET}|(?:${MOIS.join("|")})|l annee|cette annee|tout)(?: (?:du mois|de ce mois|du mois de \\w+|et (?:de |du |sur )?${SUJET}|financieres?|en cours|perso\\w*|actuelle?s?))*)?${SUITE}`;
const DEMANDES = [
  `\\b(?:bilan|recap|recapitulatif|resume|synthese|etat des lieux|vue d ensemble|vue globale|check ?up|compte rendu)(?: (?:financier|financiere|budgetaire|mensuel|annuel|patrimonial|perso\\w*|complet|global|general|rapide|simple|clair|detaille))*${TOUT}`,
  `\\b(?:fai[st]|faire|faisons|refai[st]|on fait)(?: moi| nous)? (?:le |un |1 )?(?:petit )?point${TOUT}`,
  `\\b(?:resume|recapitule|synthetise|analyse|montre|donne|dis)(?: moi| nous)? (?:tout|(?:ma|mes|mon|la|l etat de ma|l etat de mes) (?:situation(?: financiere)?|finances?|chiffres|budget|mois))${SUITE}`,
  `\\b(?:ou (?:est ce que )?j en suis|ou en suis je|j en suis (?:ou|a quoi)|ou on en est|on en est ou|ou en (?:est|sont) ${SUJET})${TOUT}`,
  `\\b(?:comment|coment) (?:vont?|va|se porte(?:nt)?|se passe(?:nt)?|ca va|ca se passe)(?: (?:pour|avec|cote|niveau))? ${SUJET}${SUITE}`,
  `^(?:alors |et |dis moi )?${SUJET} (?:vont|va|se porte(?:nt)?) (?:bien|comment)${SUITE}`,
  `\\b(?:ca donne quoi|c est comment|quel est l etat (?:de|du)|etat (?:de|du|des)) ${SUJET}${SUITE}`,
  `^(?:quelle est )?(?:ma|la) situation(?: financiere)?${SUITE}`,
  `^(?:est ce que )?(?:je m en sors|on s en sort)(?: (?:bien|comment|financierement))*(?: ce mois ci)?$|^comment (?:je m en sors|on s en sort)(?: ce mois ci)?$`,
].map((s) => new RegExp(s));
// « Ma banque dépose le bilan », « c'est quoi un bilan ? », « résume-moi ce livre » : ce n'est pas elle, ou pas ses chiffres.
const AUTRE = /\b(?:depos\w*|depot de|comptables?|comptabilite|entreprise|societe|boite|sante|sanguin|medical|carbone|competences?|retraite|energetique|c est quoi (?:un|le|1)|definition|veut dire|signifie|a quoi sert|livre|film|article|texte|fiche|question|conversation|discussion)\b/;
const PATRIMOINE = /\b(?:patrimo\w*|placements?|investi\w*|portefeuilles?)\b/, MOIS_SEUL = /\b(?:mois|mensuel|budg\w*|depenses?|charges?|fin de mois)\b/;

export function demandeBilan(dit) {
  const s = nu(dit).replace(/^(?:(?:hey|ok|dis|salut|bonjour|coucou|alors|bon|pepite) )+/, ""); if (!s || s.split(" ").length > 16 || AUTRE.test(s) || montants(dit).length || !DEMANDES.some((r) => r.test(s))) return null;
  const nom = s.split(" ").find((w) => MOIS.includes(w));
  return { patrimoine: PATRIMOINE.test(s), mois: MOIS_SEUL.test(s) || !!nom, annee: /\b(?:annee|annuel)\b/.test(s), nom: nom ? MOIS.indexOf(nom) + 1 : 0 };
}

/* --- ce qu'elle répond --- */
function duMois(m, E) {
  const b = bilanDe(m), v = b.finApres, passe = m.cle < cleMois(), suivi = parcours() !== "budget", L = [];
  L.push(lire("reste", E).replace(/\.$/, ""));
  L.push(`Il ${passe ? "est entré" : "rentre"} ${eur(b.revenus)}, tes charges ${passe ? "ont pris" : "prennent"} ${eur(b.charges)}`);
  if (b.budgets || b.depense) L.push(`Dépenses : ${eur(b.depense)} ${b.depense ? "notés" : "noté"} sur ${eur(b.budgets)} prévus`);
  if (suivi && b.matelas) L.push(v >= b.matelas ? `Ton matelas de ${eur(b.matelas)} est gardé` : `Ton matelas de ${eur(b.matelas)} est entamé`);
  if (suivi && b.dejaPlace) L.push(`Déjà mis de côté : ${eur(b.dejaPlace)}`);
  return `Ton mois ${de(nomDe(m.cle))} :\n${L.map((x) => `- ${x}`).join("\n")}`;
}
const ETAPE = { comptes: "tes comptes", charges: "tes charges fixes", depenses: "tes dépenses prévues", matelas: "ton matelas" };
function pasPret(m) {
  const L = m ? pagesDe(parcours()).filter((p) => dansPage(p).some((e) => !m.etapes[e] || manquePour(e, m))).map((e) => ETAPE[e]) : [], quoi = L.length > 1 ? `${L.slice(0, -1).join(", ")} et ${L.at(-1)}` : L[0];
  return `Ton mois ${m ? `${de(nomDe(m.cle))} ` : ""}n’est pas encore calculé. ${quoi ? `Il reste à remplir : ${quoi}. Je peux le faire avec toi, et ton bilan sera prêt.` : "Tout est rempli : dis-moi « génère mon mois », et ton bilan sera prêt."}`;
}
function duPatrimoine(E, depenses) {
  const s = possede(E), L = [`${eur(s.net)} en tout${s.dette ? `, crédits de ${eur(s.dette)} déjà retirés` : ""}`];
  // Les mêmes chiffres que Patrimoine et Bilan : le gain des placements, sans la maison ni la voiture, et l’argent disponible, comptes compris.
  const G = gainDesPlacements(s), dispo = s.lignes.filter((l) => l.c.groupe === "disponible").reduce((t, l) => t + l.valeur, 0) + s.comptes.reduce((t, c) => t + c.solde, 0);
  if (G) L.push(`Tes placements depuis l’achat : ${G.g < 0 ? "−" : "+"}${eur(Math.abs(G.g))}`);
  if (dispo > 0) { const n = depenses > 0 ? dispo / depenses : 0; L.push(`${eur(dispo)} d’argent disponible, livrets et comptes compris${n ? ` : ${dureeMois(n)} de dépenses` : ""}`); }
  const g = s.parGroupe[0], nom = g && GROUPES.find((x) => x.id === g.id)?.nom; if (nom && s.parGroupe.length > 1) L.push(`Ta plus grosse part : ${nom.toLowerCase()}, ${Math.round((g.valeur / s.brut) * 100)} %`);
  return `Ton patrimoine :\n${L.map((x) => `- ${x}`).join("\n")}`;
}
/** Une seule chose à regarder : d'abord ce qui coince, sinon ce qui aide. */
function regarder(m, E, veut, depenses) {
  const b = m?.genere && veut.mois && m.cle >= cleMois() ? bilanDe(m) : null;
  if (b?.finApres < 0) { return b.sansDepenser >= 100 ? `À regarder d’abord : pour ne pas finir sous zéro, dépense au plus ${eur(b.sansDepenser)} d’ici la fin du mois.` : "À regarder d’abord : la fin de mois passe sous zéro. On cherche ensemble ce qui peut attendre ?"; }
  if (b && b.parCompte.length > 1 && b.parCompte.some((c) => c.apres < 0)) return "À regarder d’abord : un de tes comptes finit sous zéro, alors que l’ensemble tient. Un virement entre tes comptes suffit.";
  if (b && parcours() !== "budget" && b.matelas && b.finApres < b.matelas) return `À regarder d’abord : il manque ${eur(b.matelas - b.finApres)} pour garder ton matelas entier.`;
  const c = veut.patrimoine ? constats(E, { depensesMois: depenses, eur, tous: true }).find((x) => x.ton === "alerte" && !/^(?:achat|date|prix)-/.test(x.regle)) : null; if (c) return `À regarder d’abord : ${c.titre.charAt(0).toLowerCase()}${c.titre.slice(1).replace(/\.$/, "")}. ${c.texte}`;
  if (b?.gel && parcours() !== "budget" && b.gelReste) return b.maintenant < b.gelReste && b.paye ? `Tes ${eur(b.gelReste)} gelés ne sont pas encore virés. Attends « ${b.paye.nom} » : ton compte ne peut pas encore tout donner.` : `Il te reste à virer tes ${eur(b.gelReste)} gelés.`;
  if (b && !b.gel && parcours() !== "budget" && m.matelas !== null && b.maintenant) return `Bonne nouvelle : tu peux encore mettre ${eur(b.maintenant)} de côté sans toucher à ton matelas.`;
  const j = b && joursRestants(m.cle) > PEU_DE_JOURS ? Math.floor(parJour(b, m.cle) / 100) * 100 : 0; return j ? `Pour tes dépenses prévues, ça fait ${eur(j)} par jour jusqu’à la fin du mois.` : "";
}

// « Le bilan de mon PEA », « le point sur mon Bitcoin » : ces lignes-là, pas tout le reste.
const CIBLE = /^(?:.* )?(?:bilan|point|resume|recap|synthese|ou en est|ou en sont) (?:(?:de|du|des|d|sur) )?(?:(?:mon|ma|mes|le|la|les|l) )?(.+)$/;
function uneLigne(dit, E) {
  const s = nu(dit), x = parcours() === "patrimoine" && !AUTRE.test(s) && !montants(dit).length && s.split(" ").length < 12 && s.match(CIBLE), c = x && citer(x[1], E); if (!c?.L?.length || c.reste) return null;
  const r = ACTIONS.lire.preparer({ quoi: "patrimoine", nom: c.L.length === 1 ? c.L[0].nom : c.nom, ids: c.L.map((y) => y.id) }, E); return r.ok ? { texte: r.phrase, perso: true, action: ["aller", { v: "patrimoine" }, "Voir mon patrimoine"] } : null;
}
// « Fais-moi un bilan et ajoute 20 euros d'essence » : la demande qui reste, sans le bilan. Il viendra après, à jour.
export function sansBilan(dit) { const x = String(dit).match(/^(.{4,60}?)(?:,| et| puis)+ (?:puis )?(.{6,})$/i); return x && montants(x[2]).length && demandeBilan(x[1]) ? x[2] : null; }
// « Ouvre mon bilan », « va sur l’onglet bilan » : l’écran, pas la réponse écrite.
const OUVRIR = /^(?:pepite )?(?:ouvre|vas?|aller|emmene|amene)\b.*\bbilan(?: s il te plait| stp)?$|\b(?:onglet|page|ecran) (?:du |de mon |mon |le )?bilan$/;
export function bilan(dit, E) {
  if (OUVRIR.test(nu(dit))) return null;
  if (/^(?:c est quoi|qu est ce qu(?: un| une| c est)?|ca veut dire quoi|definition)(?: qu)?(?: un| le| d un)? bilan(?: financier)?$/.test(nu(dit))) return { texte: "Un bilan, c’est la photo de ton argent à un moment donné : ce qui rentre, ce qui sort et ce qu’il te reste. Dis-moi « fais-moi un bilan », et je te donne le tien." };
  const d = demandeBilan(dit); if (!d) return uneLigne(dit, E);
  const complet = parcours() === "patrimoine", seulPat = d.patrimoine && !d.mois && complet, P = [];
  const veut = { mois: !seulPat, patrimoine: complet && (d.patrimoine || !d.mois) };
  let m = E.mois[E.courant]; if (d.nom && m && +m.cle.slice(5) !== d.nom) m = Object.values(E.mois).filter((x) => +x.cle.slice(5) === d.nom).sort((a, b) => (a.cle < b.cle ? 1 : -1))[0] || null;
  if (d.nom && !m) return { texte: `Je n’ai rien pour ${NOMS[d.nom - 1]} : ce mois n’est pas sur le site.`, perso: true, action: ["aller", { v: "mois" }, "Voir mon mois"] };
  const bilanMois = m?.genere ? bilanDe(m) : null, depenses = bilanMois ? bilanMois.charges + bilanMois.budgets : 0;
  if (d.annee) P.push("Je n’ai pas encore de bilan sur l’année entière. Voilà où tu en es aujourd’hui.");
  if (veut.mois) P.push(m?.genere ? duMois(m, { ...E, courant: m.cle }) : pasPret(m));
  if (veut.patrimoine) P.push(E.actifs.length ? duPatrimoine(E, depenses) : possede(E).net ? `Ton patrimoine :\n- ${eur(possede(E).net)} sur tes comptes du mois\n- Rien d’autre pour l’instant : ni livret, ni placement, ni logement` : "Ton patrimoine est encore vide : ajoute une première ligne, et je l’ajoute au bilan.");
  else if (d.patrimoine && !complet) P.push("Ton patrimoine n’est pas dans ce parcours : je te donne donc ton mois. Tu peux changer de parcours dans les réglages.");
  const fin = regarder(m, E, veut, depenses); if (fin) P.push(fin);
  const vers = seulPat ? ["aller", { v: "patrimoine" }, "Voir mon patrimoine"] : m?.genere && m.cle === cleMois() ? ["bilan", {}, "Voir mon bilan"] : ["aller", { v: "mois" }, m?.genere ? "Voir mon mois" : "Remplir mon mois"];
  return { texte: P.join("\n\n"), perso: true, action: vers, bilan: true };
}
