// Les relances de Pépite : ce qu'elle remarque dans les chiffres de la personne, et ce qu'elle propose. Module pur : ni écran, ni date cachée.
// idees(E, maintenant) rend [{ id, sujet, poids, humeur, titre, texte, action, bouton, silence, pages, dit }], la plus utile d'abord.
//   E.parcours est le parcours réellement ouvert. action : [nom, paramètres], ou null quand il n'y a rien à faire.
//   silence : jours de calme après « Plus tard ». pages : où la carte peut paraître. dit : l'écran du mois le dit déjà.
// Un titre ne contient jamais de montant : il sert aussi de notification, lisible par tout le monde sur l'écran verrouillé.
import { bilan, estimation, somme, depense, estPassee, comptesDe, manquePour, etapesDe, cleMois, decaler, joursRestants, parJour, jusquau, leJour } from "../calculs/budget.js";
import { existant } from "../calculs/patrimoine.js";

const JOUR = 864e5;
const numero = (d) => Math.round(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / JOUR); // un jour de calendrier, sans heure d'été
const duJour = (cle) => { const [a, m, j] = cle.split("-").map(Number); return new Date(a, m - 1, j || 1); };
const moisNom = (cle) => duJour(cle).toLocaleDateString("fr-FR", { month: "long" });
const de = (L, sujet) => L.find((x) => x.sujet === sujet);
const accord = (n, s, p = s + "s") => `${n} ${n > 1 ? p : s}`;
const F0 = new Intl.NumberFormat("fr-FR", { style: "currency", currency: "EUR", maximumFractionDigits: 0 }), F2 = new Intl.NumberFormat("fr-FR", { style: "currency", currency: "EUR", minimumFractionDigits: 2 });

const EXEMPLES = {
  comptes: ["Dis-moi ce qu’il y a sur ton compte", "« Compte courant, 1 200 euros. » Je note, et on passe à la suite."],
  charges: ["Dicte-moi tes charges fixes", "« Loyer 600, box 25, téléphone 12. » Je remplis les lignes, tu vérifies."],
  depenses: ["Tes dépenses prévues, en une phrase", "« Courses 350, essence 80, restaurant 60. » Je range tout au bon endroit."],
  revenus: ["Qu’est-ce qui rentre ce mois-ci ?", "« Salaire 1 800, arrivé le 28. » Je m’occupe du reste."],
  matelas: ["On choisit ton matelas ?", "La somme sous laquelle tu ne veux pas descendre. « Garde-moi 200 euros. »"],
};

export function idees(E, maintenant, { notifs = false } = {}) {
  const L = [], reel = cleMois(maintenant), jour = maintenant.getDate(), p = E.parcours, ici = E.mois?.[E.courant];
  if (!p || !ici) return L;
  const eur = (c, rond) => (E.reglages?.discret ? "•••\u00a0€" : (rond || c % 100 === 0 ? F0 : F2).format((rond ? Math.floor(c / 100) * 100 : c) / 100));
  const mettre = (sujet, poids, x) => L.push({ id: `${sujet}-${ici.cle}`, sujet, poids, humeur: "content", action: null, silence: 7, pages: ["mois"], dit: false, ...x });
  const options = (fini) => ({ fini, personnes: E.personnes || [], partage: E.reglages?.partage }), vu = (m) => (p === "budget" ? { ...m, matelas: null, gel: null } : m);

  // --- le mois se prépare : la première étape encore rouge, et Pépite la remplit à la voix
  if (!ici.genere && !ici.apres && ici.cle >= reel) {
    const e = etapesDe(p).find((x) => !ici.etapes[x] || manquePour(x, ici));
    if (!e) return L;
    const manque = manquePour(e, ici), pleine = !manque && (ici[e]?.length || e === "matelas"), confirmer = /confirmer/.test(manque);
    if (confirmer) mettre("etapes", 80, { silence: 1, titre: "Tes revenus sont arrivés ?", texte: `${accord(ici.revenus.filter((r) => !r.etat).length, "revenu")} à confirmer, et ton reste sera juste.`, action: ["etape", { v: "revenus" }], bouton: "On regarde" });
    else if (pleine) mettre("etapes", 80, { silence: 1, titre: "Cette étape est prête", texte: "Un coup d’œil, tu valides, et elle passe au vert.", action: ["etape", { v: e }], bouton: "Je vérifie" });
    else mettre("etapes", 80, { silence: 1, titre: EXEMPLES[e][0], texte: EXEMPLES[e][1], action: ["pepite", { sujet: e }], bouton: "Je te dicte" });
    return L;
  }

  // --- après la paye, le mois suivant n'est pas prêt
  const cles = Object.keys(E.mois).sort(), dernier = E.mois[cles.at(-1)];
  if (dernier.genere && (dernier.cle < reel || (dernier.cle === reel && jour >= 25))) {
    const cle = dernier.cle < reel ? reel : decaler(reel, 1);
    mettre("mois-suivant", 72, { id: `mois-suivant-${cle}`, silence: 2, dit: true, titre: `On prépare ${moisNom(cle)} ?`, texte: "Je reprends tes lignes. Tu me dis tes soldes, et c’est prêt.", action: ["nouveau-mois", { v: cle }], bouton: "C’est parti" });
  }

  // Le reste parle du mois en cours. Les gestes portent sur le mois affiché : ailleurs, Pépite se tait.
  const m = ici.cle === reel && ici.genere ? ici : null, b = m && bilan(vu(m), options(false));
  if (m) {
    const compte = (x) => (m.comptes.some((c) => c.id === x) ? x : m.comptes[0]?.id), nomCompte = (c) => { const x = m.comptes.find((y) => y.id === c), q = (E.personnes || []).find((y) => y.id === x?.personne); return `« ${(E.personnes || []).length > 1 && q ? `${q.nom} · ` : ""}${x?.nom || "Compte"} »`; };
    const finMois = jour + joursRestants(m.cle, maintenant) - 1, rouge = b.finApres + (b.gelReste || 0) < 0, reste = (d) => (d.budget || 0) - depense(d), estime = m.comptes.some((c) => c.estime);
    const genere = new Date(m.genere), debut = cleMois(genere) === m.cle ? genere.getDate() : 1;

    // une charge passe bientôt et le compte sera trop juste
    if (!estime) {
      // Solde d'aujourd'hui : le même calcul que la fin de mois, avec seulement ce qui est déjà passé. Une épargne gelée n'est pas encore partie.
      const { gel, ...sans } = m, auj = estimation({ ...sans, charges: m.charges.filter(estPassee), revenus: m.revenus.filter(estPassee) }, options(true));
      const sort = (c, j) => somme(m.charges.filter((x) => !estPassee(x) && x.jour && x.jour <= j && compte(x.compte) === c), (x) => x.montant), rentre = (c, j) => somme(m.revenus.filter((x) => !estPassee(x) && x.jour > jour && x.jour <= j && compte(x.compte) === c), (x) => x.montant);
      const x = m.charges.filter((y) => !estPassee(y) && y.montant && y.jour >= jour && y.jour <= jour + 3).sort((a, z) => a.jour - z.jour || z.montant - a.montant).find((y) => { const c = compte(y.compte); return auj[c] + rentre(c, y.jour) - sort(c, y.jour) < 0; });
      if (x) {
        const c = compte(x.compte), trou = Math.ceil((sort(c, x.jour) - auj[c] - rentre(c, x.jour)) / 100) * 100, qui = (y) => m.comptes.find((z) => z.id === y).personne, fin = Object.fromEntries(b.parCompte.map((y) => [y.id, y.fin])), commun = (y) => (b.parCompte.find((z) => z.id === y).commun ? 1 : 0);
        const libre = (y) => Math.min(auj[y] - sort(y, Math.min(finMois, x.jour + 3)), fin[y]), donneur = m.comptes.map((y) => y.id).filter((y) => y !== c && libre(y) >= trou).sort((a, z) => (qui(z) === qui(c)) - (qui(a) === qui(c)) || commun(a) - commun(z) || libre(z) - libre(a))[0];
        const quand = x.jour === jour ? "aujourd’hui" : x.jour === jour + 1 ? "demain" : `dans ${x.jour - jour} jours`;
        mettre("trop-juste", 95, { id: `trop-juste-${x.id}-${m.cle}`, humeur: "inquiet", silence: 1, titre: `« ${x.nom} » passe ${quand}, et ton compte sera trop juste`, texte: `Il manquerait ${eur(trou)} sur ${nomCompte(c)} pour ces ${eur(x.montant)}. ${donneur ? `Vire ${eur(trou)} depuis ${nomCompte(donneur)} avec l’appli de ta banque, et c’est réglé.` : "Mieux vaut le voir maintenant : il y a des solutions."}`, ...(donneur ? { action: ["virer", { de: donneur, vers: c, m: trou }], bouton: "C’est viré" } : { action: ["fiche-aide", { v: "dans-le-rouge" }], bouton: "Voir les solutions" }) });
      }
    }
    // rien ne presse aujourd'hui, mais l'argent ne tient pas jusqu'au prochain revenu daté
    const T = !estime && !de(L, "trop-juste") && jusquau(vu(m), { jour: maintenant, b });
    if (T?.serre && T.revenu) {
      const x = T.revenu, quel = leJour(T.au), flou = T.sansDate.length ? " en comptant tes charges sans date" : "", c = { id: `tenir-${x.id}-${m.cle}`, humeur: "inquiet", silence: 2 };
      // Loin de la date, c'est une carte (« tenir »), pas une notification. Tout près, c'est urgent.
      if (T.reste < 0) mettre(T.jours <= 4 ? "trop-juste" : "tenir", T.jours <= 4 ? 92 : 76, { ...c, titre: `Ça risque de coincer avant « ${x.nom} »`, texte: `Il manquerait ${eur(-T.reste)} avant ${quel}${flou}. Mieux vaut le voir maintenant : il y a des solutions.`, action: ["fiche-aide", { v: "dans-le-rouge" }], bouton: "Voir les solutions" });
      else mettre("tenir", 74, { ...c, humeur: "content", dit: true, titre: `C’est serré jusqu’à « ${x.nom} »`, texte: `Il te reste ${eur(T.reste)} jusqu’${quel === "le 1er" ? "au 1er" : `au ${T.au}`}${flou}, soit ${eur(T.parJour, true)} par jour. À ce rythme, ça passe.`, action: ["etape", { v: "depenses" }], bouton: "Voir mes dépenses" });
    }
    // un revenu attendu, pas encore coché
    const r = m.revenus.filter((y) => !estPassee(y) && y.montant && y.jour && y.jour <= jour).sort((a, z) => z.montant - a.montant)[0];
    if (r) mettre("retard", 78, { id: `retard-${r.id}-${m.cle}`, silence: 2, titre: `« ${r.nom} » est arrivé ?`, texte: r.jour === jour ? "C’est aujourd’hui que tu l’attendais. Dis-moi oui, et je le coche." : `Tu l’attendais ${leJour(r.jour)}. Dis-moi oui, et je le coche.`, action: ["passer", { l: "revenus", v: r.id }], bouton: "Oui, il est là" });
    if (rouge) mettre("rouge", 70, { humeur: "inquiet", dit: true, silence: 2, titre: "Ce mois-ci coince un peu, on regarde ?", texte: `Il manquerait ${eur(-b.finApres - (b.gelReste || 0))} fin ${moisNom(m.cle)}. On a encore le temps de changer ça.`, action: ["aller", { v: "mois", racine: 1 }], bouton: "On regarde" });
    // des charges dont le jour est passé
    const C = m.charges.filter((y) => !estPassee(y) && y.montant && y.jour && y.jour < jour);
    if (C.length) mettre("charges-passees", 58, { silence: 3, titre: C.length > 1 ? `${C.length} charges ont dû passer` : `« ${C[0].nom} » est passé ?`, texte: C.length > 1 ? `${C.slice(0, 3).map((y) => y.nom).join(", ")}${C.length > 3 ? "…" : ""} Je les coche pour toi ?` : `C’était prévu ${leJour(C[0].jour)}. Je coche la ligne pour toi ?`, action: ["pep-passees", { v: C.map((y) => y.id).join(" ") }], bouton: C.length > 1 ? "Oui, coche-les" : "Oui, coche-la" });

    if (!rouge) {
      // un poste dépasse, un autre a de la place
      const gros = m.depenses.filter((d) => d.budget && reste(d) > 0).sort((a, z) => reste(z) - reste(a))[0];
      const T = m.depenses.filter((d) => d.budget && reste(d) <= -500).sort((a, z) => reste(a) - reste(z))[0];
      if (T) mettre("depasse", 66, { id: `depasse-${T.id}-${m.cle}`, titre: `« ${T.nom} » a débordé`, texte: `${eur(-reste(T))} de plus que prévu, ça arrive. ${gros && reste(gros) >= -reste(T) ? `Il reste ${eur(reste(gros))} dans « ${gros.nom} » : je pioche dedans, et ton mois revient comme avant ?` : "On regarde ce qui peut attendre ?"}`, ...(gros && reste(gros) >= -reste(T) ? { action: ["pep-alleger", { v: gros.id, n: -reste(T) }], bouton: "Oui, équilibre" } : { action: ["env", { v: T.id }], bouton: "Voir le poste" }) });
      // un poste file plus vite que le mois
      const part = (jour - debut + 1) / (finMois - debut + 1), V = m.depenses.filter((d) => d.budget >= 3000 && !d.unefois && (d.ops || []).length > 1 && reste(d) > 0 && depense(d) / d.budget >= 0.5 && depense(d) / d.budget >= part + 0.25).sort((a, z) => depense(z) / z.budget - depense(a) / a.budget)[0];
      if (V && jour - debut >= 2) { const x = parJour({ resteBudgets: reste(V) }, m.cle, maintenant); mettre("vite", 62, { id: `vite-${V.id}-${m.cle}`, titre: `« ${V.nom} » file un peu vite`, texte: `${eur(depense(V))} sur ${eur(V.budget)}, et on est ${leJour(jour)}. ${x >= 100 ? `Vise ${eur(x, true)} par jour et ça passe.` : `Il reste ${eur(reste(V))} jusqu’au ${finMois}.`}`, action: ["env", { v: V.id }], bouton: "Voir le poste" }); }
      // le matelas est entamé (jamais dans le parcours Budget)
      if (p !== "budget" && !b.gel && b.matelas > 0 && b.finApres < b.matelas) { const trou = b.matelas - b.finApres, ok = gros && reste(gros) >= trou; mettre("matelas", 60, { titre: "Ton matelas est un peu entamé", texte: `Il te restera ${eur(b.finApres)}, pour un matelas de ${eur(b.matelas)}. ${ok ? `J’enlève ${eur(trou)} à « ${gros.nom} » pour le remettre d’aplomb ?` : "On regarde quelle dépense peut attendre ?"}`, ...(ok ? { action: ["pep-alleger", { v: gros.id, n: trou }], bouton: "Oui, fais-le" } : { action: ["etape", { v: "depenses" }], bouton: "On regarde" }) }); }
      // le mois finit mieux que le précédent
      const av = E.mois[decaler(m.cle, -1)], y = av?.genere && bilan(vu(av), options(!(cleMois(new Date(av.genere)) > av.cle)));
      if (y && !b.gel && jour >= 15 && b.finApres - y.finApres >= 2000) mettre("bravo", 34, { humeur: "fete", silence: 60, titre: "Ce mois finit mieux que le dernier", texte: `Il te restera ${eur(b.finApres)} fin ${moisNom(m.cle)}, contre ${eur(y.finApres)} le mois d’avant. Bien joué.`, bouton: "Merci Pépite" });
    }
    // une charge a augmenté depuis le mois dernier
    const avant = E.mois[m.reprise] || E.mois[decaler(m.cle, -1)], H = avant && avant !== m && m.charges.map((x) => ({ x, y: avant.charges.find((z) => z.id === x.id) || avant.charges.find((z) => z.nom === x.nom) })).filter(({ x, y }) => y?.montant && x.montant - y.montant >= 100 && x.montant < y.montant * 2).sort((a, z) => z.x.montant - z.y.montant - (a.x.montant - a.y.montant))[0];
    if (H) mettre("hausse", 48, { id: `hausse-${H.x.id}-${H.x.montant}`, silence: 90, titre: `« ${H.x.nom} » a augmenté`, texte: `De ${eur(H.y.montant)} à ${eur(H.x.montant)}. Sur un an, ça fait ${eur((H.x.montant - H.y.montant) * 12)} de plus. C’était prévu ?`, action: ["ligne-ouvrir", { l: "charges", v: H.x.id }], bouton: "Voir la charge" });
    // plus rien de noté depuis plusieurs jours
    if (m.depenses.length) {
      const D = m.depenses.flatMap((d) => d.ops || []).map((o) => o.date).filter((d) => /^\d{4}-\d\d-\d\d$/.test(d || "")).sort().pop(), depuis = numero(maintenant) - (D ? numero(duJour(D)) : numero(new Date(m.genere)));
      if (depuis >= 5) mettre("oubli", 42, { silence: 4, titre: "Raconte-moi tes dernières dépenses", texte: `${D ? `La dernière que j’ai date du ${duJour(D).toLocaleDateString("fr-FR", { day: "numeric", month: "long" })}.` : "Je n’en ai encore aucune."} « 42 euros de courses, 12 au café » : je range tout.`, action: ["pepite", { amorce: "depense" }], bouton: "Je te raconte" });
    }
    // tout est rentré : le bon moment pour mettre de côté
    if (p !== "budget" && !rouge && !b.gelManque && b.resteAPlacer >= 1000 && b.parMois && m.revenus.length && m.revenus.every(estPassee) && !m.plan?.valide) mettre("epargne", 52, { silence: 5, titre: "C’est le bon moment pour mettre de côté", texte: `Tes revenus sont là. En gardant ton matelas de ${eur(b.matelas)}, tu peux mettre ${eur(b.resteAPlacer)} à l’abri.`, action: p === "patrimoine" ? ["vers-plan", {}] : ["mis-neuf", {}], bouton: p === "patrimoine" ? "On répartit" : "C’est fait, note-le" });
    // versements décidés, pas encore cochés
    const P = p === "patrimoine" && m.plan?.valide ? m.plan.lignes.filter((l) => !l.fait) : [];
    if (P.length && jour >= 8) mettre("versement", 55, { silence: 4, pages: ["mois", "patrimoine"], titre: P.length > 1 ? `${P.length} versements t’attendent` : "Un versement t’attend", texte: `${eur(somme(P, (l) => l.montant))} à placer comme tu l’as décidé. Coche au fur et à mesure.`, action: ["aller", { v: "plan" }], bouton: "Voir ma liste" });
    if (notifs) mettre("notifs", 44, { id: "notifs", silence: 45, titre: "Je te préviens avant que ça coince ?", texte: "Une charge qui passe et un compte trop juste, une paye en retard : je t’envoie un petit mot, sans aucun montant.", action: ["pep-notifs", {}], bouton: "Oui, préviens-moi" });
  }

  // --- patrimoine
  if (p === "patrimoine" && E.actifs?.length) {
    const X = existant(E.actifs, { personnes: E.personnes || [] }).places, plein = X.find((x) => !x.reste), suite = plein && X.find((x) => x.reste && x.qui === plein.qui);
    if (plein) mettre("livret-plein", 46, { id: `livret-plein-${plein.classe}-${plein.qui || ""}`, silence: 60, pages: ["patrimoine"], titre: `${plein.nom} plein${plein.de ? ` pour ${plein.de}` : ""}, bravo`, texte: suite ? `Il ne prend plus de versement. Le ${suite.nom} fonctionne pareil et peut encore recevoir ${eur(suite.reste, true)}.` : "Il ne prend plus de versement. Voyons où peut aller la suite.", humeur: "fete", action: ["fiche-aide", { v: "livret-a-plein" }], bouton: "Et la suite ?" });
    const d = E.histo?.at(-1)?.d, vieux = d ? numero(maintenant) - numero(duJour(d)) : 0;
    if (vieux >= 30) mettre("valeurs", 38, { silence: 10, pages: ["patrimoine"], titre: "On met tes valeurs à jour ?", texte: `Elles datent du ${duJour(d).toLocaleDateString("fr-FR", { day: "numeric", month: "long" })}. Deux minutes, et ta courbe repart.`, action: ["aller", { v: "actualiser" }], bouton: "On y va" });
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
