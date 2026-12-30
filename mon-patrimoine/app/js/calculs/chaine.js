// Des simulations à la suite : chaque étape part du capital et de la date où la précédente s'arrête. Montants en euros. Module pur.
//
// Un scénario : { id, nom, depart: { capital, taux, frais, inflation }, etapes: [{ id, t, ... }] }. Une valeur absente vaut null. Au départ, l'écran met les chiffres de la personne, ou un exemple. Dans une étape, le calcul attend qu'elle soit écrite.
// taxe({ retrait, valeur, verse, mois }) -> l'impôt de ce qui sort (une année de revenu, ou une somme), en euros ; depart.mise : ce qui avait été payé pour le capital de départ. Chaque étape a alors son impot, et le tout aussi. mis : ce qui reste de l'argent versé.
// derouler(depart, etapes, { moins, chute, taxe }) -> { R: [une étape déroulée], points: [{ m, valeur }], final, mois, verse, retire, frais, vide, arret }. m : le mois, compté depuis aujourd'hui.
//   une étape déroulée : { id, t, debut, fin, avant, apres, verse, retire, vide, manque, loin, attend, jamais }. vide : le mois où il n'y a plus rien. loin : jamais atteint en 60 ans. attend : il manque un chiffre. jamais : l'étape ne commence pas.
//   moins : des points de rendement en moins. chute : une baisse en %, juste après le premier retrait.
// demanderChaine({ jour, direct }) -> le message pour son IA. lireChaine(texte) -> { depart, etapes, coupe } ou null.
import { tauxMensuel } from "./simulations.js";
import { nombreDit } from "./sections-ia.js";
import { pourLaDirecte } from "./demande-ia.js";

const M = 1e8, C = (nom, unite, min, max, plus = {}) => ({ nom, unite, min, max, ...plus });
// Les étapes possibles. champs : ce qu'on remplit. vide : ce que veut dire une case laissée vide ; sans lui, la case est obligatoire.
export const TYPES = {
  objectif: { nom: "Atteindre une somme", icone: "target", dit: "Tu verses chaque mois, jusqu’à y arriver", champs: { cible: C("Somme visée", "€", 1, M), versement: C("Versement par mois", "€", 0, M) } },
  verser: { nom: "Verser pendant un temps", icone: "repeat", dit: "La même somme chaque mois, quelques années", champs: { versement: C("Versement par mois", "€", 0, M), annees: C("Pendant", "ans", 1, 60) } },
  revenu: { nom: "Me verser un revenu", icone: "hand-coins", dit: "Tu prends une somme chaque mois, qui suit les prix", champs: { retrait: C("Je me verse, par mois", "€", 1, M), annees: C("Pendant", "ans", 1, 60, { vide: "Jusqu’au bout" }), suite: C("Et je continue à verser", "€", 0, M, { vide: "0" }) } },
  attendre: { nom: "Laisser grandir", icone: "sprout", dit: "Tu ne verses rien, tu ne prends rien", champs: { annees: C("Pendant", "ans", 1, 60) } },
  ajouter: { nom: "Ajouter une somme", icone: "plus", dit: "Une prime, un héritage, une vente", champs: { somme: C("Somme ajoutée", "€", 1, M) } },
  retirer: { nom: "Sortir une somme", icone: "wallet", dit: "Un apport, une voiture, des travaux", champs: { somme: C("Somme sortie", "€", 1, M) } },
};
export const DEPART = { capital: C("Capital au départ", "€", 0, M), taux: C("Rendement par an", "%", -50, 50), frais: C("Frais par an", "%", 0, 10), inflation: C("Hausse des prix par an", "%", -5, 30) }, EXEMPLE = { capital: 0, taux: 5, frais: 0.5, inflation: 2 };
export const MAX = { etapes: 60, scenarios: 20 }, DUREE = 720, TOUT = 1200;
const nb = (x) => (typeof x === "number" && Number.isFinite(x) ? x : null), dans = (x, c) => { const n = nb(x); return n === null ? null : Math.min(c.max, Math.max(c.min, c.unite === "ans" ? Math.round(n) : n)); }, texte = (s, n = 40) => String(s ?? "").replace(/[\u0000-\u001f\u200b-\u200f\u2028-\u202e]/g, " ").replace(/\s+/g, " ").trim().slice(0, n);

/** Une étape propre, ou null si on ne peut rien en faire. */
export function etapePropre(e) { const T = Object.hasOwn(TYPES, e?.t) ? TYPES[e.t] : null; if (!T) return null; const r = { id: String(e.id ?? ""), t: e.t }; for (const [k, c] of Object.entries(T.champs)) r[k] = dans(e[k], c); return r; }
/** Il ne manque aucun chiffre à cette étape. */
export const complete = (e) => Object.entries(TYPES[e.t].champs).every(([k, c]) => c.vide || nb(e[k]) !== null);
/** Un scénario tout fait, avec des chiffres inventés, pour voir comment ça marche. */
export const MODELE = [{ t: "objectif", cible: 50000, versement: 300 }, { t: "revenu", retrait: 250, annees: 10, suite: 100 }, { t: "objectif", cible: 80000, versement: 400 }, { t: "revenu", retrait: 400, annees: null, suite: null }];
/** Les scénarios gardés. Une mémoire abîmée ne casse pas la page. */
export const chainesDe = (E) => (Array.isArray(E.chaines) ? E.chaines : []).filter((c) => c && typeof c === "object" && c.id).slice(0, MAX.scenarios).map((c) => ({ id: String(c.id), nom: texte(c.nom), depart: Object.fromEntries(Object.entries(DEPART).map(([k, x]) => [k, dans(c.depart?.[k], x)])), etapes: (Array.isArray(c.etapes) ? c.etapes : []).map(etapePropre).filter((e) => e?.id).slice(0, MAX.etapes) }));

export function derouler(depart, etapes, { moins = 0, chute = 0, taxe = null } = {}) {
  const r = tauxMensuel(depart.taux - moins), garde = (1 - depart.frais / 100) ** (1 / 12), prix = 1 + depart.inflation / 100, points = [{ m: 0, valeur: depart.capital }], R = [];
  let b = depart.capital, m = 0, verse = 0, retire = 0, frais = 0, tombe = !chute, arret = false, vide = null, mis = depart.mise ?? b, impot = 0, a = null;
  const solder = () => { if (a) impot += Math.max(0, taxe({ retrait: a.r, valeur: a.b, verse: a.mis, mois: a.m })); a = null; };
  const sortir = (x) => { const t = Math.min(x, b); if (taxe && t) { a ??= { r: 0, n: 0, b, mis, m }; a.r += t; a.n++; } mis -= b > 0 ? (t * mis) / b : 0; b -= t; retire += t; if (b <= 0.005) b = 0; if (!tombe && t > 0) { tombe = true; b *= 1 - chute / 100; } return t; };
  const mois = (plus = 0, prend = 0) => { b *= 1 + r; const f = b * (1 - garde); b -= f; frais += f; b += plus; verse += plus; mis += plus; if (prend) { sortir(prend); if (a?.n === 12) solder(); } m++; if (m % 12 === 0) points.push({ m, valeur: b }); };
  for (const [i, e] of etapes.entries()) {
    const x = { id: e.id, t: e.t, debut: m, avant: b, vide: null, manque: 0, loin: false, attend: !arret && !complete(e), jamais: arret }, v0 = verse, r0 = retire, i0 = impot; R.push(x); if (x.attend) arret = true; if (arret) { Object.assign(x, { fin: m, apres: b, verse: 0, retire: 0 }); continue; }
    if (e.t === "objectif") { while (b < e.cible && m - x.debut < DUREE && m < TOUT) mois(e.versement); if (b < e.cible) x.loin = arret = true; }
    else if (e.t === "ajouter") { b += e.somme; verse += e.somme; mis += e.somme; points.push({ m, valeur: b }); }
    else if (e.t === "retirer") { x.manque = Math.max(0, e.somme - b); sortir(e.somme); solder(); if (!b) x.vide = m; points.push({ m, valeur: b }); }
    else {
      const sansFin = e.t === "revenu" && e.annees === null, n = sansFin ? DUREE : e.annees * 12; let w = e.retrait || 0;
      for (let k = 0; k < n && m < TOUT; k++) { if (k && k % 12 === 0) w *= prix; if (e.t !== "revenu") mois(e.versement || 0); else if (x.vide === null) { mois(e.suite || 0, w); if (!b) x.vide = m; } else mois(); if (sansFin && x.vide !== null) break; }
      if (sansFin && x.vide === null && i < etapes.length - 1) arret = true;
    }
    solder(); if (m >= TOUT && i < etapes.length - 1) arret = true; if (vide === null) vide = x.vide; Object.assign(x, { fin: m, apres: b, verse: verse - v0, retire: retire - r0, impot: impot - i0 });
  }
  if (points.at(-1).m !== m) points.push({ m, valeur: b }); return { R, points, final: b, mois: m, verse, retire, frais, vide, arret, impot, mis };
}
/** Ce que vaudrait une somme dans m mois, en euros d'aujourd'hui. */
export const reel = (x, m, inflation) => x / (1 + inflation / 100) ** (m / 12);

// --- avec son IA --------------------------------------------------------------------------------------------------------------
const MOTS = { objectif: "objectif", verser: "verser", revenu: "revenu", attendre: "attendre", ajouter: "ajouter", retirer: "sortir" }, CLES = { cible: "somme", versement: "versement", retrait: "retrait", annees: "annees", suite: "versement", somme: "somme" };
const plat = (s) => String(s ?? "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
export function demanderChaine({ jour, direct = null } = {}) {
  return `Aide-moi à écrire un scénario dans Mon Cap, le site où je fais des simulations. Nous sommes le ${jour}.

TA MISSION
Transforme mon projet en étapes qui se suivent, avec ${direct ? "ce que je te dis" : "ce que tu sais déjà de moi et de mon projet : nos conversations, ta mémoire, les documents que je t’ai donnés"}. Chaque étape commence quand la précédente se termine.

TES RÈGLES
1. N’invente rien. Une valeur que tu ne connais pas : ne l’écris pas, je la remplirai moi-même.
2. ${direct ? "S’il te manque l’essentiel, pose-moi des questions comme c’est écrit à la fin." : "S’il te manque l’essentiel, pose-moi d’abord tes questions, cinq au plus, simples et courtes. Quand je dis « c’est bon », donne la réponse finale."}
3. Ne choisis jamais un rendement à ma place : c’est moi qui dis lequel tester.
4. Aucun conseil, aucun avis sur mon projet, aucun placement à choisir.
5. N’écris jamais un mot de passe, un code, un numéro de carte ou un IBAN.

LES ÉTAPES
- objectif : je verse chaque mois jusqu’à une somme (somme, versement)
- verser : je verse chaque mois pendant un temps (versement, annees)
- revenu : je me verse une somme chaque mois (retrait, annees si je dis combien de temps, versement si je continue à verser)
- attendre : je laisse grandir sans rien verser (annees)
- ajouter : j’ajoute une somme d’un coup (somme)
- sortir : je sors une somme d’un coup (somme)

LE FORMAT DE TA RÉPONSE FINALE
Un seul bloc de code, sans rien dedans que ces lignes. La première est MON CAP SCENARIO, la dernière est FIN. Les montants en euros, les durées en années. DEPART : ce que j’ai déjà, et le rendement et les frais par an seulement si je les donne. Voici un exemple, avec des valeurs inventées à ne pas recopier :

\`\`\`
MON CAP SCENARIO
DEPART | capital=1500 | rendement=3 | frais=0,4
ETAPE | objectif | somme=12000 | versement=110
ETAPE | revenu | retrait=70 | annees=6
ETAPE | sortir | somme=2500
FIN
\`\`\`

${direct ? pourLaDirecte(direct) : "Après le bloc, écris seulement : « Copie ce bloc et colle-le dans Mon Cap, là où tu as pris ce message. »"}`;
}
const RECOPIE = /valeurs invent[ée]es [àa] ne pas recopier/i, BOUT = /là où tu as pris ce message|COMMENT RÉPONDRE/;
export const estDemandeChaine = (t) => /Aide-moi à écrire un scénario dans Mon Cap/.test(String(t ?? "")) && RECOPIE.test(String(t ?? ""));
export function lireChaine(brut) {
  let t = String(brut ?? ""); const i = t.search(RECOPIE); if (i >= 0) { const j = t.slice(i).search(BOUT); t = j < 0 ? "" : t.slice(i + j); } const L = t.split(/\r?\n/).map((l) => texte(l.replace(/[*`]/g, ""), 300).replace(/^[-•>\s|]+/, "")), d = L.findIndex((l) => /^mon cap scenario\b/.test(plat(l))); if (d < 0) return null; const reste = L.slice(d + 1), f = reste.findIndex((l) => /^fin\W*$/i.test(l)), depart = {}, etapes = [];
  for (const l of f < 0 ? reste : reste.slice(0, f)) {
    const c = l.split("|").map((x) => x.trim()), V = Object.fromEntries(c.slice(1).map((x) => /^([^=]+)=(.*)$/.exec(x)).filter(Boolean).map((x) => [plat(x[1]).replace(/^rendement.*/, "taux").replace(/^hausse des prix.*/, "inflation"), nombreDit(x[2])]));
    if (/^depart$/.test(plat(c[0]))) { for (const [k, x] of Object.entries(DEPART)) if (nb(V[k]) !== null && V[k] >= x.min && V[k] <= x.max) depart[k] = V[k]; continue; }
    if (!/^etape$/.test(plat(c[0]))) continue; const mot = plat(c[1]), T = Object.keys(MOTS).find((k) => MOTS[k] === mot || k === mot); if (!T || etapes.length >= MAX.etapes) continue; const e = { t: T }; const K = TYPES[T].champs; let trop = false; for (const [k, x] of Object.entries(K)) { const v = nb(V[CLES[k]]); if (v !== null && (v < x.min || v > x.max)) trop = true; else if (v !== null) e[k] = v; }
    if (trop || !Object.keys(K).some((k) => e[k] !== undefined)) continue; etapes.push(e);
  }
  return { depart, etapes, coupe: f < 0 };
}
