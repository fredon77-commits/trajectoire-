// Les trois choses à faire du bilan : ce qui presse d'abord, ce qui aide ensuite. Module pur : l'écran donne ce qu'il sait, ici on trie.
// candidates(x) -> [{ id, sujet, poids, ton, icone, titre, texte, action }], trois(L) -> les trois premières, sans deux fois le même geste.
//   ton : "alerte" (ça presse), "faire" (à compléter), "idee" (pour aller plus loin). action : [nom, paramètres].
const pl = (n, un, des) => `${n > 1 ? n : 1} ${n > 1 ? des : un}`;
export const SOLDE_VIEUX = 7;
// Les idées de Pépite portent déjà leur poids, leurs mots et leur geste. Celles qui ne demandent rien n'ont pas leur place ici.
const HORS = new Set(["bravo", "notifs", "livret-plein"]), ICONES = { etapes: "circle-check", "trop-juste": "triangle-alert", tenir: "triangle-alert", rouge: "triangle-alert", retard: "refresh-cw", "charges-passees": "refresh-cw", "mois-suivant": "calendar-plus", depasse: "circle-alert", vite: "circle-alert", matelas: "shield-check", versement: "check-check", epargne: "piggy-bank", depots: "download", "livret-plein": "lightbulb", oubli: "plus" };
const PRESSE = new Set(["trop-juste", "tenir", "rouge", "depasse"]), AIDE = new Set(["epargne", "depots"]);
// Déposer ses documents aide, mais ne passe jamais devant une échéance, et une fois suffit.
const MOTS = { depots: (x) => `Je range tout, tu vérifies.${/abonnement/.test(x.texte) ? " C’est dans l’abonnement." : ""}` }, rang = (x) => (x.sujet === "depots" ? (/abonnement/.test(x.texte) ? 22 : 40) : x.poids);
export const deIdees = (L) => L.filter((x, i) => x.action && !HORS.has(x.sujet) && (x.sujet !== "depots" || L.findIndex((y) => y.sujet === "depots") === i)).map((x) => ({ id: x.id, sujet: x.sujet, poids: rang(x), ton: PRESSE.has(x.sujet) ? "alerte" : AIDE.has(x.sujet) ? "idee" : "faire", icone: ICONES[x.sujet] || "lightbulb", titre: x.sujet === "depots" ? (/portefeuille/.test(x.id) ? "Dépose un relevé de tes placements" : "Dépose ton relevé de banque") : x.titre, texte: MOTS[x.sujet]?.(x) ?? x.texte, action: x.action }));

/** soldes : { jours, noms } le plus vieux solde du mois ; charge : { nom, dans, montant, compte } ; poste : { id, nom, reste } près de sa limite ;
 *  virement : { montant, de, vers, tard, quand }, sans quoi un compte finit à découvert ; ranger : { n } lignes mal rangées ; sansPrix, vieux : nombre de lignes ; constat : { id, titre, texte } ; hausse : { nom, ecart }, un abonnement plus cher qu'avant ; interets : { an, L: [{ id, nom }] }, les livrets dont les intérêts de l'année restent à noter. */
export function candidates({ idees = [], soldes = null, charge = null, virement = null, poste = null, ranger = 0, sansPrix = 0, vieux = 0, constat = null, hausse = null, revoir = null, interets = null, eur = String }) {
  const L = deIdees(idees), mettre = (sujet, poids, ton, icone, titre, texte, action) => L.push({ id: sujet, sujet, poids, ton, icone, titre, texte, action }), dit = (s) => L.some((x) => x.sujet === s);
  if (soldes && soldes.jours >= SOLDE_VIEUX && !dit("retard") && !dit("charges-passees")) mettre("soldes", soldes.jours >= 14 ? 68 : 59, "faire", "refresh-cw", soldes.noms.length > 1 ? "Mets tes soldes à jour" : `Mets à jour « ${soldes.noms[0]} »`, `Dernier solde noté il y a ${soldes.jours} jours. Deux minutes, et tout redevient juste.`, ["soldes", {}]);
  if (virement && !dit("trop-juste")) mettre("virement", virement.tard ? 60 : 72, "alerte", "arrow-left-right", virement.tard ? "Un virement à prévoir" : "Un virement à faire", `${eur(virement.montant)} de « ${virement.de} » vers « ${virement.vers} »${virement.quand ? `, ${virement.quand}` : virement.regle ? ", selon ta règle" : ", pour qu’aucun compte ne finisse à découvert"}.`, ["bl-mois", {}]);
  if (sansPrix) mettre("sans-prix", 57, "faire", "tag", "Il manque un prix", `${pl(sansPrix, "ligne n’est pas comptée", "lignes ne sont pas comptées")} dans ton total.`, ["pat-sans", {}]);
  if (poste && !dit("depasse") && !dit("vite")) mettre("limite", 56, "alerte", "circle-alert", `« ${poste.nom} » arrive à sa limite`, poste.reste > 0 ? `Il reste ${eur(poste.reste)} jusqu’à la fin du mois.` : poste.reste < 0 ? "Tu dépenses plus vite que prévu." : "Tout le budget du mois est utilisé.", ["env", { v: poste.id }]);
  if (ranger) mettre("ranger", 54, "faire", "layers", ranger > 1 ? "Des lignes à mieux ranger" : "Une ligne à mieux ranger", `${pl(ranger, "ligne importée n’est peut-être pas", "lignes importées ne sont peut-être pas")} au bon endroit.`, ["mieux-ranger", {}]);
  if (constat) mettre("constat", 53, "alerte", "triangle-alert", constat.titre.replace(/\.$/, ""), constat.texte, ["constat", { v: constat.id }]);
  if (charge && !dit("trop-juste") && !dit("tenir")) mettre("charge", 50, "faire", "calendar-days", `« ${charge.nom} » part ${charge.dans ? (charge.dans === 1 ? "demain" : `dans ${charge.dans} jours`) : "aujourd’hui"}`, `Garde ${eur(charge.montant)} sur « ${charge.compte} ».`, ["etape", { v: "charges" }]);
  if (hausse) mettre("hausse", 48, "faire", "trending-up", `« ${hausse.nom} » a augmenté`, `${eur(hausse.ecart)} de plus par mois. Tu le gardes ?`, ["mes-abos", {}]);
  if (revoir) mettre("revoir", revoir.promo ? 55 : revoir.moins ? 47 : 36, "faire", "scale", revoir.promo ? `La promotion de « ${revoir.nom} » se termine` : revoir.moins ? `Moins cher pour « ${revoir.nom} »` : "Compare à nouveau tes charges", revoir.promo ? `Elle passera à ${eur(revoir.promo.a)} par mois. C’est le moment de comparer.` : revoir.moins ? `Ton IA a vu une offre à ${eur(revoir.moins)} de moins par mois${revoir.apres ? `, en moyenne sur 12 mois. Après ${pl(revoir.apres.m, "mois", "mois")}, elle passe à ${eur(revoir.apres.a)}` : ""}. Vérifie qu’elle existe encore.` : `« ${revoir.nom} » date de plus de six mois.`, ["of-voir", { v: revoir.cle }]);
  if (interets?.L.length) mettre("interets", 52, "faire", "piggy-bank", `Note tes intérêts de ${interets.an}`, `Ils sont tombés le 31 décembre. Recopie le nouveau solde de ${interets.L.length > 1 ? `tes ${interets.L.length} livrets` : `« ${interets.L[0].nom} »`}, je reconnais les intérêts.`, interets.L.length > 1 ? ["actualiser", {}] : ["actif-prix", { v: interets.L[0].id }]);
  if (vieux) mettre("vieux-prix", 45, "faire", "refresh-cw", "Des montants datent un peu", `${pl(vieux, "prix à revoir", "prix à revoir")} dans ton patrimoine.`, ["actualiser", {}]);
  return L;
}
/** Les trois plus utiles, sans proposer deux fois le même geste. */
export function trois(L, n = 3) {
  const R = [], vus = new Set();
  for (const x of [...L].sort((a, b) => b.poids - a.poids)) { const k = JSON.stringify(x.action); if (vus.has(k)) continue; vus.add(k); R.push(x); if (R.length === n) break; }
  return R;
}
