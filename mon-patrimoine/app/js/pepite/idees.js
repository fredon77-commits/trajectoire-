// Les relances de Pépite : ce qu'elle remarque dans les chiffres de la personne, et ce qu'elle propose. Module pur : ni écran, ni date cachée.
// idees(E, maintenant) rend [{ id, sujet, poids, humeur, titre, texte, action, bouton, silence, pages, dit }], la plus utile d'abord.
//   E.parcours est le parcours réellement ouvert. action : [nom, paramètres], ou null quand il n'y a rien à faire.
//   silence : jours de calme après « Plus tard ». pages : où la carte peut paraître. dit : l'écran du mois le dit déjà.
// Un titre ne contient jamais de montant : il sert aussi de notification, lisible par tout le monde sur l'écran verrouillé.
import { compteDepuis, jourReel, bilan, aVirer, somme, depense, estPassee, manquePour, etapesDe, cleMois, decaler, joursRestants, parJour, jusquau, leJour, sansApres, virementsFixes } from "../calculs/budget.js";
import { prudent, avantPaye } from "../calculs/epargne.js"; import { dcaGele } from "../calculs/dca.js"; import { regleVirements } from "../calculs/repartir-comptes.js";
import { existant } from "../calculs/patrimoine.js";

const JOUR = 864e5;
const numero = (d) => Math.round(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / JOUR); // un jour de calendrier, sans heure d'été
const duJour = (cle) => { const [a, m, j] = cle.split("-").map(Number); return new Date(a, m - 1, j || 1); };
const moisNom = (cle) => duJour(cle).toLocaleDateString("fr-FR", { month: "long" });
const de = (L, sujet) => L.find((x) => x.sujet === sujet);
const accord = (n, s, p = s + "s") => `${n} ${n > 1 ? p : s}`;
const F0 = new Intl.NumberFormat("fr-FR", { style: "currency", currency: "EUR", maximumFractionDigits: 0 }), F2 = new Intl.NumberFormat("fr-FR", { style: "currency", currency: "EUR", minimumFractionDigits: 2 });

const euroDessous = (c) => Math.floor(c / 100) * 100; // par jour, à l’euro inférieur, comme l’écran
const EXEMPLES = {
  comptes: ["Combien il y a sur ton compte ?", "Un montant à recopier de ta banque, et on passe à la suite."],
  charges: ["On remplit tes charges fixes ?", "Loyer, box, téléphone. À la main, avec ton relevé ou avec ton IA : tu choisis."],
  depenses: ["On prévoit tes dépenses ?", "Courses, essence, restaurant : un montant pour le mois entier, à peu près juste."],
  revenus: ["Qu’est-ce qui rentre ce mois-ci ?", "Salaire, aides, pension : le montant et le jour, et je m’occupe du reste."],
  matelas: ["On choisit ton matelas ?", "La somme sous laquelle tu ne veux pas descendre. Elle te garde des mauvaises surprises."],
};

// Déposer ses documents au lieu de tout taper : le mot change tous les dix jours, pour ne pas radoter.
const DEPOTS = {
  releve: [["Ton relevé, et je remplis tout", "Dépose ton relevé de banque : je lis chaque ligne et je la range. Les chiffres viennent de ta banque, pas de ta mémoire."], ["On part à la pêche aux dépenses ?", "Dépose ton relevé, je ramène tout : courses, abonnements, petits achats oubliés. Toi, tu vérifies."], ["Repose tes doigts, je recopie", "Un relevé de banque, et ton mois se remplit. Bien plus rapide que de tout taper."], ["Et ce que tu as oublié de noter ?", "Ton relevé, lui, s’en souvient. Dépose-le et je range chaque ligne dans la bonne catégorie."]],
  encore: [["Un nouveau relevé est sorti ?", "Dépose-le : je mets ton mois à jour, et je repère les lignes que j’ai déjà."], ["Je te refais ton mois en un geste ?", "Dépose ton dernier relevé. Je range, tu jettes un œil, et tes chiffres sont ceux de ta banque."]],
  portefeuille: [["Tes placements, rangés tout seuls", "PEA, assurance vie, crypto : dépose tes relevés tous ensemble. Je repère le compte et je pose chaque ligne à sa place."], ["Une minute, et ton patrimoine est là", "Dépose les documents de tes banques et de tes courtiers. Les montants viennent d’eux, tu n’as rien à recopier."]],
  "portefeuille-encore": [["On remet tes placements à jour ?", "Dépose tes derniers relevés : je mets à jour les quantités et les montants, sans rien recopier."]],
};

// Sans IA, le rappel reste (c'est un calcul), mais il mène droit à l'écran : ni Pépite, ni la baguette.
const A_LA_MAIN = "Loyer, box, téléphone : le montant et le jour. À la main, ou avec ton relevé.";
export function idees(E, maintenant, { notifs = false, depots = null } = {}) {
  const sans = E.reglages?.sansIA === true, L = [], reel = cleMois(maintenant), jour = maintenant.getDate(), p = E.parcours, ici = E.mois?.[E.courant];
  if (!p || !ici) return L;
  const eur = (c, rond) => (E.reglages?.discret ? "•••\u00a0€" : (rond || c % 100 === 0 ? F0 : F2).format((rond ? Math.floor(c / 100) * 100 : c) / 100));
  const mettre = (sujet, poids, x) => L.push({ id: `${sujet}-${ici.cle}`, sujet, poids, humeur: "content", action: null, silence: 7, pages: ["mois"], dit: false, ...x });
  const options = (fini, m = null) => ({ fini, personnes: E.personnes || [], partage: E.reglages?.partage, dca: m && !fini && p === "patrimoine" ? dcaGele(E, m) : null, regle: m && !fini ? regleVirements(E.virements, m.comptes) : null, fixes: m && !fini ? virementsFixes(E.mois, m, reel) : [] }), vu = (m) => (p === "budget" ? { ...m, matelas: null, gel: null } : m);

  // --- le mois se prépare : la première étape encore rouge, et Pépite la remplit en une phrase
  if (!ici.genere && !ici.apres && ici.cle >= reel) {
    const e = etapesDe(p).find((x) => !ici.etapes[x] || manquePour(x, ici));
    if (!e) return L;
    const manque = manquePour(e, ici), pleine = !manque && (ici[e]?.length || e === "matelas"), confirmer = /confirmer/.test(manque);
    if (confirmer) mettre("etapes", 80, { silence: 1, titre: "Tes revenus sont arrivés ?", texte: `${accord(ici.revenus.filter((r) => !r.etat).length, "revenu")} à confirmer, et ton reste sera juste.`, action: ["etape", { v: "revenus" }], bouton: "On regarde" });
    else if (pleine) mettre("etapes", 80, { silence: 1, titre: { comptes: "Tes comptes sont prêts", revenus: "Tes revenus sont prêts", charges: "Tes charges sont prêtes", depenses: "Tes dépenses prévues sont prêtes", matelas: "Ton matelas est prêt" }[e] || "Cette étape est prête", texte: "Un coup d’œil, tu valides, et ta fin de mois s’affiche une fois tout au vert.", action: ["etape", { v: e }], bouton: "Je vérifie" });
    else mettre("etapes", 80, { silence: 1, titre: EXEMPLES[e][0], texte: sans && e === "charges" ? A_LA_MAIN : EXEMPLES[e][1], action: sans ? ["etape", { v: e }] : ["pepite", { sujet: e }], bouton: "On remplit" });
    return L;
  }

  // --- après la paye, le mois suivant n'est pas prêt
  const cles = Object.keys(E.mois).sort(), dernier = E.mois[cles.at(-1)];
  if (dernier.genere && dernier.cle < reel) {
    const cle = reel;
    mettre("mois-suivant", 72, { id: `mois-suivant-${cle}`, silence: 2, dit: true, titre: `On prépare ${moisNom(cle)} ?`, texte: "Je reprends tes lignes. Tu mets tes soldes, et c’est prêt.", action: ["nouveau-mois", { v: cle }], bouton: "C’est parti" });
  }

  // Le reste parle du mois en cours. Les gestes portent sur le mois affiché : ailleurs, Pépite se tait.
  const m = ici.cle === reel && ici.genere ? ici : null, b = m && ((x) => (p === "budget" ? x : prudent(x, vu(m), { jour: maintenant })))(bilan(vu(m), options(false, m)));
  if (m) {
    const compte = (x) => (m.comptes.some((c) => c.id === x) ? x : m.comptes[0]?.id), nomCompte = (c) => { const x = m.comptes.find((y) => y.id === c), q = (E.personnes || []).find((y) => y.id === x?.personne); return `« ${(E.personnes || []).length > 1 && q ? `${q.nom} · ` : ""}${x?.nom || "Compte"} »`; };
    const finMois = jour + joursRestants(m.cle, maintenant) - 1, rouge = b.finApres + (b.gelReste || 0) < 0, reste = (d) => (d.budget || 0) - depense(d);
    const genere = new Date(m.genere), debut = cleMois(genere) === m.cle ? genere.getDate() : 1;

    // une charge passe bientôt et le compte sera trop juste
    {
      const V = aVirer(m, { jour: maintenant, options: options(false, m), b }), x = V.charge;
      if (x) {
        const quand = x.jour === jour ? "aujourd’hui" : x.jour === jour + 1 ? "demain" : `dans ${x.jour - jour} jours`, W = V.maintenant, total = somme(W, (v) => v.montant), ou = nomCompte(V.compte);
        // Plusieurs charges sur ce compte d'ici là : on les nomme toutes, sinon le montant qui manque ne se retrouve pas.
        const autres = m.charges.filter((y) => y.id !== x.id && !estPassee(y) && y.montant > 0 && y.jour && compte(y.compte) === V.compte && jourReel(m.cle, y.jour) >= jour && jourReel(m.cle, y.jour) <= x.jour), pour = !autres.length ? `ces ${eur(x.montant)}` : autres.length === 1 ? `ces ${eur(x.montant)} et « ${autres[0].nom} » (${eur(autres[0].montant)})` : `ces ${eur(x.montant)} et ${autres.length} autres charges d’ici là (${eur(somme(autres, (y) => y.montant))})`;
        const vire = `Vire ${W.map((v) => `${eur(v.montant)} depuis ${nomCompte(v.de)}`).join(", puis ")} avec l’appli de ta banque`, T0 = !W.length && m.comptes.length === 1 ? jusquau(vu(m), { jour: maintenant, b }) : null, texte = T0?.revenu && T0.reste < 0 ? `${ou} n’a pas assez pour ${pour}. Avant ${leJour(T0.au)}, il te manquerait ${eur(-T0.reste)}. Mieux vaut le voir maintenant : il y a des solutions.` : !W.length ? `Il manquerait ${eur(V.trou)} sur ${ou} pour ${pour}. Mieux vaut le voir maintenant : il y a des solutions.` : total <= V.trou ? `Il manquerait ${eur(V.trou)} sur ${ou} pour ${pour}. ${vire}, et c’est réglé.` : `${ou} n’a pas assez pour ${pour}. ${vire} : ${V.liste.some((v) => v.tard) ? "ça suffit pour l’instant." : "de quoi tenir tout le mois, pas seulement ce jour-là."}`;
        mettre("trop-juste", 95, { id: `trop-juste-${x.id}-${m.cle}`, humeur: "inquiet", silence: 1, titre: `« ${x.nom} » passe ${quand}, et ton compte sera trop juste`, texte, ...(W.length ? { action: ["virer", { de: W[0].de, vers: W[0].vers, m: W[0].montant }], bouton: "C’est viré" } : { action: ["fiche-aide", { v: "solutions", pour: x.id }], bouton: "Voir les solutions" }) });
      }
    }
    // Une paye dont le jour est passé se demande avant tout le reste : annoncer un trou qu'elle comble peut-être ferait peur pour rien.
    // Un revenu ou des charges dont le jour est venu depuis le dernier solde recopié. Un seul endroit pour le dire : le solde, qui sait ce qui est vraiment passé. Un « oui » d'ici compterait la même paye deux fois.
    const recopie = (y) => { const c = m.comptes.find((z) => z.id === y.compte) || m.comptes[0]; return c?.soldeLe?.slice(0, 7) === m.cle ? +c.soldeLe.slice(8) : 0; }, venus = (L, bout) => L.filter((y) => !estPassee(y) && y.montant && y.jour && y.jour <= bout && y.jour > recopie(y)).sort((a, z) => z.montant - a.montant);
    const r = venus(m.revenus, jour)[0], C = venus(m.charges, jour - 1), majSolde = { action: ["soldes", {}], bouton: "Mettre à jour mes soldes" };
    // rien ne presse aujourd'hui, mais l'argent ne tient pas jusqu'au prochain revenu daté
    const T = !r && !de(L, "trop-juste") && jusquau(vu(m), { jour: maintenant, b });
    if (T?.serre && T.revenu) {
      const x = T.revenu, quel = leJour(T.au), flou = T.sansDate.length ? " en comptant tes charges sans date" : "", c = { id: `tenir-${x.id}-${m.cle}`, humeur: "inquiet", silence: 2 };
      // Loin de la date, c'est une carte (« tenir »), pas une notification. Tout près, c'est urgent.
      if (T.reste < 0) mettre(T.premier.jours <= 4 ? "trop-juste" : "tenir", T.premier.jours <= 4 ? 92 : 76, { ...c, titre: `Ça risque de coincer avant « ${x.nom} »`, texte: `Il manquerait ${eur(-T.reste)} avant ${quel}${flou}. Mieux vaut le voir maintenant : il y a des solutions.`, action: ["fiche-aide", { v: "solutions" }], bouton: "Voir les solutions" });
      else mettre("tenir", 74, { ...c, humeur: "content", dit: true, titre: `C’est serré jusqu’à « ${x.nom} »`, texte: `Il te reste ${eur(T.reste)} jusqu’${quel === "le 1er" ? "au 1er" : `au ${T.au}`}${flou}${T.prevu - T.reste >= 100 ? `, et tu as prévu ${eur(Math.round(T.prevu / 100) * 100)} de dépenses d’ici là. Une d’elles peut attendre ?` : T.jours > 3 ? `, soit ${eur(euroDessous(T.parJour), true)} par jour. À ce rythme, ça passe.` : ". Ça passe si tu ne dépasses pas."}`, action: ["etape", { v: "depenses" }], bouton: "Voir mes dépenses" });
    }
    if (r) mettre("retard", 96, { id: `retard-${r.id}-${m.cle}`, silence: 2, titre: r.jour === jour ? `« ${r.nom} », c’est aujourd’hui` : `« ${r.nom} » a dû arriver`, texte: `${r.jour === jour ? "Dès qu’il est là" : `Tu l’attendais ${leJour(r.jour)}. S’il est là`}, recopie ton solde et coche-le.`, ...majSolde });
    if (rouge) mettre("rouge", 70, { humeur: "inquiet", dit: true, silence: 2, titre: "Ce mois-ci coince un peu, on regarde ?", texte: `Il manquerait ${eur(-b.finApres - (b.gelReste || 0))} fin ${moisNom(m.cle)}. On a encore le temps de changer ça.`, action: ["aller", { v: "mois", racine: 1 }], bouton: "On regarde" });
    if (C.length > 1 && !r) mettre("charges-passees", 58, { silence: 3, titre: `${C.length} charges ont dû passer`, texte: `${C.slice(0, 3).map((y) => y.nom).join(", ")}${C.length > 3 ? "…" : ""}. Recopie ton solde quand tu veux, et coche celles qui sont parties.`, ...majSolde });

    if (!rouge) {
      // un poste dépasse
      const T = m.depenses.filter((d) => d.budget && reste(d) <= -500 && !(compteDepuis(d)?.mois >= depense(d))).sort((a, z) => reste(a) - reste(z))[0];
      if (T) mettre("depasse", 66, { id: `depasse-${T.id}-${m.cle}`, titre: `« ${T.nom} » a débordé`, texte: `${eur(-reste(T))} de plus que prévu, ça arrive. On regarde ce qui peut attendre ?`, action: ["env", { v: T.id }], bouton: "Voir la catégorie" });
      // un poste file plus vite que le mois
      const part = (jour - debut + 1) / (finMois - debut + 1), V = m.depenses.filter((d) => d.budget >= 3000 && !d.unefois && (d.ops || []).length > 1 && reste(d) > 0 && depense(d) / d.budget >= 0.5 && depense(d) / d.budget >= part + 0.25).sort((a, z) => depense(z) / z.budget - depense(a) / a.budget)[0];
      if (V && jour - debut >= 2) { const x = parJour({ resteBudgets: reste(V) }, m.cle, maintenant); mettre("vite", 62, { id: `vite-${V.id}-${m.cle}`, titre: `« ${V.nom} » file un peu vite`, texte: `${eur(depense(V))} sur ${eur(V.budget)}, et on est ${leJour(jour)}. ${x >= 100 ? `Vise ${eur(euroDessous(x), true)} par jour et ça passe.` : `Il reste ${eur(reste(V))} jusqu’au ${finMois}.`}`, action: ["env", { v: V.id }], bouton: "Voir la catégorie" }); }
      // le matelas est entamé (jamais dans le parcours Budget)
      if (p !== "budget" && !b.gel && b.matelas > 0 && b.finApres < b.matelas) { mettre("matelas", 60, { titre: "Ton matelas est un peu entamé", texte: `Il te restera ${eur(b.finApres)}, pour un matelas de ${eur(b.matelas)}. On regarde quelle dépense peut attendre ?`, action: ["etape", { v: "depenses" }], bouton: "On regarde" }); }
      // le mois finit mieux que le précédent
      const av = E.mois[decaler(m.cle, -1)], y = av?.genere && bilan(sansApres(vu(av)), options(!(cleMois(new Date(av.genere)) > av.cle)));
      if (y && !b.gel && jour >= 15 && b.finApres - y.finApres >= 2000) mettre("bravo", 34, { humeur: "fete", silence: 60, titre: "Ce mois finit mieux que le dernier", texte: `Il te restera ${eur(b.finApres)} fin ${moisNom(m.cle)}, contre ${eur(y.finApres)} le mois d’avant. Bien joué.`, bouton: sans ? "Bien vu" : "Merci Pépite" });
    }
    // plus rien de noté depuis plusieurs jours
    if (m.depenses.length) {
      const D = m.depenses.flatMap((d) => d.ops || []).map((o) => o.date).filter((d) => /^\d{4}-\d\d-\d\d$/.test(d || "")).sort().pop(), depuis = numero(maintenant) - (D ? numero(duJour(D)) : numero(new Date(m.genere)));
      if (depuis >= 5) mettre("oubli", 42, { silence: 4, titre: "Tes dernières dépenses, on les note ?", texte: `${D ? `La dernière que j’ai date du ${duJour(D).toLocaleDateString("fr-FR", { day: "numeric", month: "long" })}.` : "Je n’en ai encore aucune."} Un montant, une catégorie, et ton reste redevient juste.`, action: sans ? ["op-neuve", {}] : ["pepite", { amorce: "depense" }], bouton: "Noter une dépense" });
    }
    // tout est rentré : le bon moment pour mettre de côté
    // La même prudence que sur « Mon mois » : quand le début du mois d'après demande plus que ce qui resterait, c'est le montant réduit qui est dit, jamais les deux.
    const Av = p !== "budget" && b.voulu === undefined && b.aMettre ? avantPaye(m, E.mois[decaler(m.cle, 1)]) : null, manqueApres = Av ? Av.total - (b.finApres - b.aMettre) : 0, sage = manqueApres >= 5000 ? Math.max(0, Math.floor((b.aMettre - manqueApres - b.matelas) / 100) * 100) : null, aAbri = sage === null ? b.maintenant : Math.min(b.maintenant, sage);
    if (p !== "budget" && !rouge && !b.gelManque && m.matelas !== null && aAbri >= 1000 && b.parMois && m.revenus.length && m.revenus.every(estPassee) && !m.plan?.valide) mettre("epargne", 52, { silence: 5, titre: b.gelReste ? "Il te reste à virer ton épargne" : "C’est le bon moment pour mettre de côté", texte: b.gelReste ? `Tes revenus sont là. Vire les ${eur(b.gelReste)} que tu as gelés, puis note-le ici.` : `Tes revenus sont là. En gardant ton matelas de ${eur(b.matelas)}${sage === null ? "" : ` et de quoi tenir avant ta paye de ${moisNom(decaler(m.cle, 1))}`}, tu peux mettre ${eur(aAbri)} à l’abri.`, action: p === "patrimoine" ? ["vers-plan", {}] : ["mis-neuf", {}], bouton: p === "patrimoine" ? "On répartit" : "C’est fait, note-le" });
    // versements décidés, pas encore cochés
    const P = p === "patrimoine" && m.plan?.valide ? m.plan.lignes.filter((l) => !l.fait) : [];
    if (P.length && jour >= 8) mettre("versement", 55, { silence: 4, pages: ["mois", "patrimoine"], titre: P.length > 1 ? `${P.length} versements t’attendent` : "Un versement t’attend", texte: `${eur(somme(P, (l) => l.montant))} à placer comme tu l’as décidé. Coche au fur et à mesure.`, action: ["aller", { v: "dca", racine: 1 }], bouton: "Voir ma liste" });
    if (notifs) mettre("notifs", 44, { id: "notifs", silence: 45, titre: "Je te préviens avant que ça coince ?", texte: "Une charge qui passe et un compte trop juste, une paye en retard : je t’envoie un petit mot, sans aucun montant.", action: ["pep-notifs", {}], bouton: "Oui, préviens-moi" });
  }

  // Inviter à déposer ses documents : jamais fait, puis un mois après le dernier dépôt. Rien de payant à qui manque d'argent, et l'abonnement est dit.
  if (depots) {
    const tour = Math.floor(numero(maintenant) / 10), age = (d) => (d ? numero(maintenant) - numero(duJour(d)) : null), inviter = (v, pages, poids) => {
      const vieux = age(depots[v]); if (vieux !== null && vieux < 28) return; const L2 = DEPOTS[vieux === null ? v : v === "releve" ? "encore" : "portefeuille-encore"], [titre, texte] = L2[tour % L2.length];
      mettre("depots", poids, { id: `depots-${v}`, silence: depots.permis ? 10 : 21, pages, titre, texte: depots.permis ? texte : `${texte} C’est dans l’abonnement.`, action: ["importer", { v }], bouton: "Importer mes documents" });
    };
    if (m && b.finApres + (b.gelReste || 0) >= 0) inviter("releve", ["mois"], depots.releve ? 43 : 51); if (p === "patrimoine" && E.actifs?.length) inviter("portefeuille", ["patrimoine"], depots.portefeuille ? 40 : 47);
  }

  // --- patrimoine
  if (p === "patrimoine" && E.actifs?.length) {
    const plein = existant(E.actifs, { personnes: E.personnes || [] }).places.find((x) => !x.reste);
    if (plein) mettre("livret-plein", 46, { id: `livret-plein-${plein.classe}-${plein.qui || ""}`, silence: 60, pages: ["patrimoine"], titre: `${plein.nom} plein${plein.de ? ` pour ${plein.de}` : ""}, bravo`, texte: "Il ne prend plus de versement, seulement des intérêts. Je peux te montrer ce qui existe d’autre, et c’est toi qui choisis.", humeur: "fete", action: ["fiche-aide", { v: "livret-a-plein" }], bouton: "Et la suite ?" });
  }
  return L.sort((a, z) => z.poids - a.poids);
}

// --- ne jamais lasser --------------------------------------------------------------------------
// Mémoire de ce qui a été montré : { i: { id: { s: sujet, d: premier jour, v: dernier jour, n: jours où elle a été vue, t: calme jusqu'au jour, l: dernier jour avant ce calme } }, non: { sujet: 1 } }.
export const NIVEAUX = ["discrete", "normale", "presente"];
const URGENT = 90, LASSE = 3;
const memoire = (x) => ({ i: x?.i || {}, non: x?.non || {} });
/** L'idée à montrer, une seule. Normale : une nouvelle par jour. Très présente : une nouvelle par jour et par sujet. Discrète : aucune, sauf si on appelle Pépite. */
export function choisir(liste, vues, { niveau = "normale", page = "mois", maintenant }) {
  if (niveau === "discrete") return null;
  const { i, non } = memoire(vues), auj = numero(maintenant), neuves = Object.entries(i).filter(([, x]) => x.d === auj);
  return liste.find((x) => {
    if (x.dit || !x.pages.includes(page) || non[x.sujet]) return false;
    const y = i[x.id]; if (y) return !(y.t > auj) || y.l === auj;
    return x.poids >= URGENT || !(niveau === "presente" ? neuves.some(([, z]) => z.s === x.sujet) : neuves.length);
  }) || null;
}
/** Ce que Pépite propose quand on l'appelle : tout, sauf ce qu'on ne veut plus entendre. */
export const ouvertes = (liste, vues) => liste.filter((x) => !memoire(vues).non[x.sujet]);
const noter = (vues, x, f) => { const m = memoire(vues), y = m.i[x.id]; return { non: m.non, i: { ...m.i, [x.id]: f(y || { s: x.sujet }) } }; };
const menage = (v, auj) => ({ ...v, i: Object.fromEntries(Object.entries(v.i).filter(([, x]) => Math.max(x.v || 0, x.t || 0) > auj - 120)) });
/** À appeler quand la carte paraît. Vue trois jours sans réponse, elle se tait d'elle-même. */
export const vue = (vues, x, maintenant) => { const auj = numero(maintenant); return menage(noter(vues, x, (y) => { const n = y.v === auj ? y.n : (y.n || 0) + 1; return { ...y, d: y.d ?? auj, v: auj, ...(n >= LASSE && x.silence > 1 ? { n: 0, t: auj + x.silence, l: auj } : { n }) }; }), auj); };
export const plusTard = (vues, x, maintenant, jours = x.silence) => { const auj = numero(maintenant); return noter(vues, x, ({ l, ...y }) => ({ ...y, d: y.d ?? auj, v: auj, n: 0, t: auj + Math.max(1, jours) })); };
export const plusJamais = (vues, x) => { const m = memoire(vues); return { ...m, non: { ...m.non, [x.sujet]: 1 } }; };

// --- notifications -------------------------------------------------------------------------------
// L'appli ne tourne pas en fond : à la fermeture, on rejoue les jours à venir et on programme ce que Pépite dirait. Une par jour au plus, trois par quinzaine hors urgence.
const PREVENIR = { normale: ["trop-juste", "retard", "mois-suivant"], presente: ["trop-juste", "retard", "mois-suivant", "versement", "charges-passees", "oubli"] };
export function prevoir(E, maintenant, vues, { niveau = "normale", jours = 14, heure = [18, 30], sauf = [] } = {}) {
  const S = PREVENIR[niveau] || [], { i, non } = memoire(vues), L = [], dites = new Set(); let reste = 3;
  for (let k = 0; k <= jours && L.length < 8; k++) {
    const d = new Date(maintenant.getFullYear(), maintenant.getMonth(), maintenant.getDate() + k, ...heure); if (d <= maintenant) continue;
    const cle = cleMois(d), F = E.mois?.[cle] ? { ...E, courant: cle } : E;
    const x = idees(F, d).find((y) => S.includes(y.sujet) && !sauf.includes(y.sujet) && !non[y.sujet] && !dites.has(y.id) && !(i[y.id]?.t > numero(d)) && (y.poids >= URGENT || reste > 0));
    if (!x) continue;
    dites.add(x.id); if (x.poids < URGENT) reste--; L.push({ quand: d, titre: x.titre, sujet: x.sujet });
  }
  return L;
}
