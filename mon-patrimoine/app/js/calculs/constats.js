// Les conseils du patrimoine : des constats et des explications, jamais un ordre d'achat ou de vente.
//
// constats(E, { depensesMois = 0, jour = "AAAA-MM-JJ", tous = false, eur }) -> au plus trois, les plus utiles d'abord (tous : la liste entière, sans les « C'est noté »).
//   eur : la fonction eur de ui.js, pour que le mode discret masque aussi ces montants.
//   { id, regle, ton: "ok" | "info" | "alerte", titre, texte, pourquoi, action: { texte, a, d } | null, sur: [id des actifs concernés] }
//   titre, texte et pourquoi sont du texte simple : à passer par h(). action s'affiche avec bouton(action.texte, action.a, { d: action.d }).
//   Actions possibles : "actif" {v}, "actualiser", "actif-prix" {v}, "actif-achat" {v}, "actif-date" {v}, "vers-plan", "portefeuille" {v: clé}, "aller" {v: page, o}, "actif-classe" {v: classe}.
// noterConstat(E, id, jour) : « C'est noté », le conseil se repose trois mois. À appeler dans maj().
import { positions, portefeuilles } from "./performance.js";
import { classeDe, enPlacement, jourDe } from "./mouvements.js";
import { somme } from "./budget.js";
import { dureeMois } from "./epargne.js";
import { PLACEMENTS, FISCAL } from "../contenu/taux.js";

const REPOS = 90, TAUX = Object.fromEntries(PLACEMENTS.map((p) => [p.id, p])), NB = "\u00a0", nombre = (x, d = 1) => x.toLocaleString("fr-FR", { maximumFractionDigits: d });
const euros = (c) => (c / 100).toLocaleString("fr-FR", { style: "currency", currency: "EUR", maximumFractionDigits: 0 }), plat = (s) => String(s || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim();
const age = (d, jour) => Math.round((Date.parse(jour) - Date.parse(d)) / 864e5), pc = (x) => `${x >= 99.5 && x < 100 ? 99 : Math.round(x)}${NB}%`;
const LIVRETS = ["livret-a", "ldds", "lep"], DEPOTS = ["compte-courant", "livret-jeune", "livret-bancaire", "cel", "pel", "compte-a-terme", "neobanque"], ASSURANCES = ["assurance-vie", "fonds-euros", "unites-de-compte", "capitalisation"];
const CHERES = ["revolving", "decouvert", "credit-conso"];

// Une ligne trop lourde : seulement ce dont la valeur bouge ou se revend lentement, et avec les bons mots.
// Un ETF, un fonds ou un contrat est déjà réparti ; la résidence principale n'est jamais visée ; la crypto a sa règle.
const REPARTIS = ["etf", "fonds", "unites-de-compte", "obligations", "monetaire", "opci", "residence"];
function lourde({ c }) {
  if (REPARTIS.includes(c.id) || c.contrat || c.groupe === "crypto" || !["variable", "peu-liquide"].includes(c.nature)) return null;
  if (c.id === "derives") return { seuil: 20, titre: "Un produit à effet de levier pèse lourd", suite: "Ce type de produit peut perdre toute sa valeur.", pourquoi: "Le levier multiplie les hausses comme les baisses. Une petite variation suffit à effacer la mise." };
  if (["action", "siic"].includes(c.id)) return { seuil: 20, titre: "Une seule entreprise pèse lourd", suite: "Si elle va mal, une bonne partie de ton épargne baisse avec elle.", pourquoi: "Une entreprise peut décevoir ou disparaître, même une grande. Répartie sur beaucoup d’entreprises, une mauvaise nouvelle compte moins." };
  if (c.groupe === "metaux") return { seuil: 30, titre: "Les métaux précieux pèsent lourd", suite: "Leur prix monte et descend, et ils ne versent aucun revenu.", pourquoi: "L’or et l’argent servent souvent à équilibrer un patrimoine. Au-delà d’une petite part, c’est leur prix qui décide du tien." };
  if (c.groupe === "immobilier") return { seuil: 60, titre: "Un seul bien pèse lourd", suite: "Il se revend lentement, et sa valeur dépend de son quartier.", pourquoi: "Ce n’est pas forcément un problème. Garde juste de quoi faire face à des travaux ou à un loyer impayé sans devoir vendre." };
  if (c.id === "structure") return { seuil: 30, titre: "Un produit structuré pèse lourd", suite: "Son résultat dépend d’une formule écrite à l’avance et de la banque qui l’émet.", pourquoi: "Relis dans quel cas ton argent n’est pas rendu en entier : c’est écrit dans la fiche du produit." };
  return { seuil: 20, titre: "Un placement bloqué pèse lourd", suite: "L’argent peut rester bloqué plusieurs années, et une partie peut être perdue.", pourquoi: "Ce type de projet se revend difficilement avant la fin. Sur plusieurs projets, un échec compte moins." };
}

export function constats(E, { depensesMois = 0, jour = jourDe(), tous = false, eur = euros } = {}) {
  const lignes = positions(E, { vue: "biens" }), biens = lignes.filter((p) => p.valeur > 0), brut = somme(biens, (p) => p.valeur), place = biens.filter((p) => enPlacement(p.c)), financier = somme(place, (p) => p.valeur), dettes = E.actifs.filter((a) => classeDe(a).dette && a.valeur > 0), L = [];
  const dire = (regle, poids, ton, titre, texte, pourquoi, action = null, sur = [], cible = "") => L.push({ id: (cible ? `${regle}:${cible}` : regle).slice(0, 64), regle, ton, titre, texte, pourquoi, action, sur, poids }), voir = (id, texte = "Voir la ligne") => ({ texte, a: "actif", d: { v: id } }), ids = (X) => X.map((p) => p.id);

  // Les dettes chères, avant toute idée de placement
  const cheres = dettes.filter((a) => CHERES.includes(a.classe) && (a.classe !== "credit-conso" || a.taux >= 5)).sort((a, b) => (b.taux || 0) - (a.taux || 0));
  if (cheres.length) {
    const a = cheres[0]; dire("dettes-cheres", 100, "alerte", "Une dette coûte cher", `${a.nom || classeDe(a).nom}${a.taux ? ` coûte ${nombre(a.taux, 2)}${NB}% par an` : " fait partie des dettes qui coûtent le plus"}. Il reste ${eur(somme(cheres, (x) => x.valeur))} à rembourser${cheres.length > 1 ? " sur ce type de dettes" : ""}.`,
      "Aucun placement garanti ne rapporte autant que ce que coûte ce genre de dette. Chaque euro remboursé en avance évite des intérêts, à coup sûr.", voir(a.id, "Voir cette dette"), ids(cheres));
  }

  // L'épargne de secours : ce qui est disponible tout de suite et ne baisse pas
  const dispo = somme(biens.filter((p) => p.groupe === "disponible" && p.c.dispo === "immediate"), (p) => p.valeur), mois = depensesMois > 0 ? dispo / depensesMois : null, faite = mois !== null && mois >= 3;
  if (mois !== null && brut) {
    const pourquoi = "Une panne, un déménagement, un salaire en retard : cette réserve évite un découvert, ou de vendre un placement au mauvais moment. Le repère courant est de 3 à 6 mois de dépenses.";
    if (faite) dire("secours", 20, "ok", "Épargne de secours en place", `${dureeMois(mois).replace(/^./, (x) => x.toUpperCase())} de dépenses disponibles tout de suite.`, pourquoi);
    else dire("secours", 95, "alerte", "Épargne de secours légère", `Tu as de quoi tenir ${dureeMois(mois)} sans revenu. Le repère courant est de 3 à 6 mois.`, pourquoi, { texte: "Voir mon plan du mois", a: "vers-plan", d: {} });
  }

  // Un contrat noté en un seul montant, et ses lignes en plus : le même argent compte deux fois.
  for (const pf of portefeuilles(biens)) {
    const G = pf.positions.filter((p) => p.c.contrat && !p.parts), D = pf.positions.filter((p) => !p.c.contrat && p.c.id !== "especes-titres" && ["bourse", "assurance"].includes(p.groupe)); if (!G.length || !D.length || !["pea", "cto", "assurance-vie", "per"].includes(pf.enveloppe)) continue;
    dire("compte-double", 97, "alerte", "Le même argent compté deux fois ?", `${G[0].nom} est noté en un seul montant, ${eur(G[0].valeur)}, et ${D.length > 1 ? `${D.length} de ses lignes sont notées` : `${D[0].nom} est noté`} à part. Si c’est le même argent, ton total est trop haut.`, "Garde l’un ou l’autre : le montant global est plus simple, le détail montre ce que chaque placement gagne. Si ce sont deux contrats différents, note une banque ou un courtier différent.", voir(G[0].id, "Voir le montant global"), ids([...G, ...D]), G[0].id);
  }

  // Une ligne qui pèse lourd. La même entreprise dans deux enveloppes compte ensemble.
  const memes = {}; for (const p of biens) (memes[p.a.ref?.code || `${p.c.id}|${plat(p.nom)}`] ??= []).push(p);
  if (biens.length > 1) for (const G of Object.values(memes)) {
    const r = lourde(G[0]), fin = enPlacement(G[0].c), base = fin ? financier : brut, part = base ? (somme(G, (p) => p.valeur) / base) * 100 : 0;
    if (r && part > r.seuil) dire("ligne-lourde", 80 + part / 20, G[0].groupe === "immobilier" ? "info" : "alerte", r.titre, `${G[0].nom} représente ${pc(part)} de ${fin ? "tes placements" : "tes biens"}. ${r.suite}`, r.pourquoi, voir(G[0].id), ids(G), G[0].id);
  }
  const crypto = place.filter((p) => p.groupe === "crypto").sort((a, b) => b.valeur - a.valeur), partCrypto = financier ? (somme(crypto, (p) => p.valeur) / financier) * 100 : 0;
  if (partCrypto > 10) dire("crypto", 78, "alerte", "Beaucoup de crypto", `${pc(partCrypto)} de tes placements sont en crypto, l’un des placements qui bougent le plus.`, "Une crypto peut perdre plus de la moitié de sa valeur en quelques mois, et aucune garantie ne la protège. Beaucoup de gens s’en tiennent à une petite part, celle qu’ils peuvent accepter de perdre.", voir(crypto[0].id, "Voir ma plus grosse crypto"), ids(crypto));

  // Les livrets : jamais une alarme sur un montant qui ne baisse pas
  const tenu = (qui, cl) => somme(biens.filter((p) => p.c.id === cl && p.qui === qui), (p) => p.valeur);
  for (const p of biens.filter((x) => TAUX[x.c.id]?.plafond && x.nature === "garanti")) {
    const plafond = TAUX[p.c.id].plafond * 100; if (p.valeur < plafond * 0.995) continue;
    // Le LEP dépend des revenus : on n'y parle de place restante qu'à qui en a déjà un.
    const autres = LIVRETS.filter((cl) => cl !== p.c.id && (cl !== "lep" || tenu(p.qui, "lep"))).map((cl) => [TAUX[cl].nom, TAUX[cl].plafond * 100 - tenu(p.qui, cl)]).filter(([, v]) => v >= 5000);
    dire("livret-plafond", 50, "info", `${p.nom} : plafond atteint`, `${p.valeur > plafond * 1.15 ? `Le plafond est de ${euros(plafond)} et tu as noté plus que ça : vérifie le montant.` : "Tu ne peux plus y verser, mais les intérêts continuent de s’ajouter."}${autres.length ? ` Il reste ${autres.map(([n, v]) => `${eur(v)} de place sur le ${n}`).join(" et ")}, garanti${autres.length > 1 ? "s" : ""} aussi.` : ""}`,
      `Le plafond de ${euros(plafond)} concerne tes versements. Les intérêts peuvent le faire dépasser, c’est normal.`, voir(p.id), [p.id], p.id);
  }
  const lep = biens.find((p) => p.c.id === "lep");
  if (lep) dire("lep-revenus", 25, "info", "LEP : une condition de revenus", "Ta banque vérifie chaque année que tu y as toujours droit. Si tes revenus dépassent la limite, elle te prévient.", `${TAUX.lep.conditions} C’est le livret garanti qui rapporte le plus : ${nombre(TAUX.lep.taux, 2)}${NB}% par an, sans impôt.`, voir(lep.id), [lep.id]);
  const surs = place.filter((p) => p.nature === "garanti").sort((a, b) => b.valeur - a.valeur), partSure = financier ? (somme(surs, (p) => p.valeur) / financier) * 100 : 0;
  if (partSure > 60 && mois >= 6 && !cheres.length) {
    const t = TAUX[surs[0].c.id]?.taux; dire("garanti-beaucoup", 45, "info", "Ton épargne est à l’abri", `${pc(partSure)} de tes placements sont garantis : ce montant ne baisse pas. En revanche, les prix peuvent monter plus vite que le taux.`,
      `Sur un an, les prix ont monté de ${nombre(FISCAL.inflation.valeur)}${NB}%${t ? `, et ${surs[0].nom} rapporte ${nombre(t, 2)}${NB}%` : ""}. Tout garder à l’abri est un choix valable. D’autres personnes acceptent des hauts et des bas pour une partie de leur argent. C’est toi qui décides.`, voir(surs[0].id), ids(surs));
  }

  // Les garanties : seulement quand on s'en approche, et seulement si le nom de la banque est connu
  const parLieu = (classes) => { const G = {}; for (const p of biens) if (classes.includes(p.c.id) && plat(p.a.plateforme)) (G[`${plat(p.a.plateforme)}|${p.qui}`] ??= []).push(p); return Object.values(G).map((X) => ({ X, v: somme(X, (p) => p.valeur), lieu: X[0].a.plateforme })); };
  const { depots, assuranceVie, titres: garantieTitres } = FISCAL.garantie.valeur, D = depots * 100, V = assuranceVie * 100, ouvrir = (p, texte) => ({ texte, a: "portefeuille", d: { v: p.portefeuille } });
  for (const { X, v, lieu } of parLieu(DEPOTS)) if (v > D * 0.8) dire("garantie-depots", v > D ? 85 : 42, v > D ? "alerte" : "info", v > D ? "Au-dessus de la garantie des dépôts" : "Tu approches de la garantie des dépôts", `Chez ${lieu}, tu as ${eur(v)} sur tes comptes. Si une banque fait faillite, ${euros(D)} sont garantis par personne.`, "Cette limite se compte par personne et par banque. Le Livret A, le LDDS et le LEP n’entrent pas dedans : l’État les garantit à part, jusqu’au même montant.", ouvrir(X[0], "Voir ces comptes"), ids(X), X[0].id);
  for (const { X, v, lieu } of parLieu(ASSURANCES)) if (v > V * 0.8) dire("garantie-assurance", 40, "info", v > V ? "Au-dessus de la garantie des assureurs" : "Tu approches de la garantie des assureurs", `Tu as ${eur(v)} en assurance vie chez ${lieu}. Si un assureur fait faillite, ${euros(V)} sont garantis par personne.`, "Cette limite se compte par personne et par assureur. Le nom de l’assureur est sur ton contrat : ce n’est pas toujours celui de la banque ou du site où tu l’as ouvert.", ouvrir(X[0], "Voir ces contrats"), ids(X), X[0].id);
  const bougent = place.filter((p) => p.nature === "variable" && plat(p.a.plateforme)), vB = somme(bougent, (p) => p.valeur);
  if (bougent.length > 2 && new Set(bougent.map((p) => plat(p.a.plateforme))).size === 1 && vB >= 3000000) dire("une-plateforme", 35, "info", "Tout au même endroit", `Tes ${bougent.length} placements qui bougent sont chez ${bougent[0].a.plateforme}, pour ${eur(vB)}.`, `C’est plus simple à suivre. Mais en cas de panne ou de compte bloqué, tu n’as plus accès à rien pendant ce temps. Tes titres restent à toi si le courtier ferme ; s’ils manquaient, la garantie va jusqu’à ${euros(garantieTitres * 100)} par personne. Elle ne couvre pas la crypto.`, ouvrir(bougent[0], "Voir ce portefeuille"), ids(bougent));

  // Les frais notés depuis un an
  for (const p of biens) {
    const f = somme(p.ops.filter((o) => o.t === "frais" && o.d && age(o.d, jour) <= 365), (o) => o.montant || 0), t = (f / p.valeur) * 100;
    if (t > 1.5 && f >= 2000) dire("frais", 58, "info", "Des frais qui comptent", `${p.nom} t’a coûté ${eur(f)} de frais en un an, soit ${nombre(t)}${NB}% de sa valeur.`, `Des frais de 1 ou 2${NB}% par an semblent petits, mais ils se paient chaque année, que le placement monte ou non. Tu peux comparer avec d’autres offres du même type.`, voir(p.id), [p.id], p.id);
  }

  // Ce qui manque pour que les chiffres soient justes
  const noms = (X) => (X.length > 1 ? `${X.length} lignes` : X[0].nom), suivies = biens.filter((p) => p.parts || (p.nature === "variable" && p.c.financier));
  const sansPrix = suivies.filter((p) => p.parts && p.prix === null), vieux = suivies.filter((p) => p.prixJour && !sansPrix.includes(p) && age(p.prixJour, jour) > 35), sansCout = suivies.filter((p) => p.cout === null), sansDate = suivies.filter((p) => p.cout !== null && p.parts && !p.depuis);
  const inconnues = lignes.filter((p) => p.inconnue && p.parts);
  if (inconnues.length) dire("prix-inconnu", 62, "info", "Il manque un prix", `${noms(inconnues)} : sans aucun prix, ${inconnues.length > 1 ? "ces lignes ne comptent" : "cette ligne ne compte"} pas dans ton total.`, "Je préfère ne rien compter que d’inventer une valeur. Le prix du jour suffit.", { texte: "Ajouter le prix", a: "actif-prix", d: { v: inconnues[0].id } }, ids(inconnues));
  if (sansPrix.length) dire("prix-manquant", 60, "info", "Il manque un prix", `${noms(sansPrix)} : sans le prix du jour, ${sansPrix.length > 1 ? "elles sont comptées" : "la ligne est comptée"} au prix d’achat.`, "Avec le prix du jour, tu vois la vraie valeur et la plus ou moins-value.", { texte: "Ajouter le prix", a: "actif-prix", d: { v: sansPrix[0].id } }, ids(sansPrix));
  if (vieux.length) {
    const j = Math.max(...vieux.map((p) => age(p.prixJour, jour))), n = vieux.length > 1;
    dire("prix-anciens", 55, "info", n ? "Des prix datent un peu" : "Un prix date un peu", `${noms(vieux)} : prix vu${n ? "s" : ""} pour la dernière fois il y a ${j < 60 ? `${j} jours` : `${Math.round(j / 30.4)} mois`}${n ? " pour le plus ancien" : ""}.`, "Une mise à jour par mois suffit pour suivre tes performances. Tout se fait sur un seul écran.", { texte: "Mettre à jour mes prix", a: "actualiser", d: {} }, ids(vieux));
  }
  if (sansCout.length) dire("achat-manquant", 32, "info", "Il manque un prix d’achat", `${noms(sansCout)} : sans ${sansCout.length > 1 ? "leur" : "son"} prix d’achat, impossible de dire ce que tu gagnes.`, "Tu le trouves sur ton relevé, souvent sous le nom « prix de revient » ou « PRU ».", { texte: "Compléter", a: "actif-achat", d: { v: sansCout[0].id } }, ids(sansCout));
  if (sansDate.length) dire("date-manquante", 30, "info", "Il manque une date d’achat", `${noms(sansDate)} : avec la date, la performance « depuis l’achat » sait d’où partir.`, "Une date approximative suffit, le mois et l’année par exemple.", { texte: "Ajouter la date", a: "actif-date", d: { v: sansDate[0].id } }, ids(sansDate));

  // Vue d'ensemble
  const dette = somme(dettes, (a) => a.valeur), immo = somme(dettes.filter((a) => a.classe === "credit-immo"), (a) => a.valeur) > dette / 2;
  // Un crédit immobilier sans aucun bien immobilier : ce n'est pas la dette qui est trop lourde, c'est le logement qui manque.
  const sansToit = dettes.find((a) => a.classe === "credit-immo" && !lignes.some((p) => p.groupe === "immobilier"));
  if (sansToit) dire("logement-manquant", 64, "info", "Il manque le logement de ce crédit", `Tu as noté « ${sansToit.nom || classeDe(sansToit).nom} », ${eur(sansToit.valeur)} à rembourser, mais pas le bien qu’il a payé. Ton patrimoine net paraît donc bien plus bas qu’il ne l’est.`, "Un crédit immobilier compte en moins, et le logement compte en plus. Avec un seul des deux, le total est faux. Une estimation suffit : tu pourras la corriger.", { texte: "Ajouter le logement", a: "aller", d: { v: "ajouter", g: "immobilier" } }, [sansToit.id]);
  else if (brut && dette / brut > 0.6) dire("endettement", 48, immo ? "info" : "alerte", "Les crédits pèsent lourd", `Tes crédits représentent ${pc((dette / brut) * 100)} de tes biens.`, immo ? "C’est courant au début d’un crédit immobilier. La part baisse à chaque mensualité." : "Plus cette part est haute, moins il reste de marge en cas d’imprévu. Elle baisse à chaque mensualité.", voir([...dettes].sort((a, b) => b.valeur - a.valeur)[0].id, "Voir ce crédit"), ids(dettes));
  const familles = new Set(biens.map((p) => p.groupe)).size;
  if (familles >= 4 && Math.max(...biens.map((p) => p.valeur)) < brut * 0.4 && !L.some((x) => ["ligne-lourde", "crypto"].includes(x.regle))) dire("variete", 15, "ok", "Bonne variété", `Ton patrimoine est réparti sur ${familles} familles différentes.`, "Toutes ne montent ni ne descendent en même temps : l’ensemble bouge moins que chaque ligne prise seule.");

  L.sort((a, b) => b.poids - a.poids); const fini = ({ poids, ...x }) => x; if (tous) return L.map(fini);
  // Trois au plus, une seule fois chaque règle. « Plafond atteint » parle déjà du surplus : « ton épargne est à l'abri » attend son tour.
  const notes = E.vus?.constats || {}, R = [];
  for (const x of L) {
    if (R.length === 3) break; if (notes[x.id] && age(notes[x.id], jour) < REPOS) continue;
    if (R.some((y) => y.regle === x.regle) || (x.regle === "garanti-beaucoup" && L.some((y) => y.regle === "livret-plafond")) || (x.regle === "lep-revenus" && R.some((y) => y.sur.includes(x.sur[0])))) continue;
    R.push(x);
  }
  return R.map(fini);
}
export function noterConstat(E, id, jour = jourDe()) { const garde = Object.entries(E.vus?.constats || {}).filter(([, d]) => age(d, jour) < REPOS); E.vus = { ...E.vus, constats: { ...Object.fromEntries(garde), [id]: jour } }; }
