// Le classeur de Pépite : une phrase entre, le sujet le plus probable sort, avec une confiance entre 0 et 1.
// Tout se passe dans le téléphone, sans réseau. Deux avis se réunissent : les poids (contenu/poids.js) et la mémoire d'exemples (contenu/souvenirs.js), écrits par « node outils/entrainer.mjs ».
// Il ne répond jamais lui-même : assistant.js et cerveau.js décident quoi en faire, et dans le doute Pépite dit qu'elle ne sait pas.
import { POIDS } from "../contenu/poids.js";
import { SOUVENIRS } from "../contenu/souvenirs.js";
import { rappeler } from "./souvenirs.js";

/* ---- 1. Les mots : accents, langage SMS, fautes d'oreille ---- */
const SMS = new Map("g=j ai|jai=j ai|jsuis=je suis|jsui=je suis|chui=je suis|chuis=je suis|jveux=je veux|jveu=je veux|jpeux=je peux|jpeu=je peux|jfais=je fais|jfai=je fais|jsais=je sais|jcomprends=je comprends|jarrive=j arrive|javais=j avais|jen=j en|jme=je me|jte=je te|jmets=je mets|jmet=je mets|jdois=je dois|jpaye=je paye|jpaie=je paye|jachete=j achete|jaimerais=j aimerais|jvoudrais=je voudrais|jperds=je perds|jperd=je perds|jgagne=je gagne|jtouche=je touche|c=c est|cest=c est|ces=c est|sa=ca|pk=pourquoi|pq=pourquoi|pkoi=pourquoi|pourkoi=pourquoi|koi=quoi|kwa=quoi|ke=que|ki=qui|kel=quel|kelle=quelle|kan=quand|qd=quand|kom=comme|cb=combien|cmb=combien|combi1=combien|kombien=combien|ya=il y a|yaurait=il y aurait|yavait=il y avait|tt=tout|ts=tous|ds=dans|ds1=dans un|pr=pour|ac=avec|avc=avec|bcp=beaucoup|pb=probleme|tel=telephone|mdp=mot de passe|rdv=rendez vous|svp=|stp=|bjr=|slt=|bonjour=|merci=|pepite=|btc=bitcoin|eth=ethereum|cto=compte titres|av=assurance vie|lav=l assurance vie|rp=residence principale|ir=impot revenu|pfu=flat tax|qqun=quelqu un|kelkun=quelqu un|quelqun=quelqu un|ski=ce qui|ske=ce que|skon=ce qu on|kon=qu on|kil=qu il|esq=est ce que|esk=est ce que|eske=est ce que|estce=est ce|tkt=|ptit=petit|pti=petit|qq=quelque|tjrs=toujours|tjr=toujours|jms=jamais|vs=vous|ns=nous|dc=donc|mtn=maintenant|msg=message|num=numero|appart=appartement|immo=immobilier|conso=consommation|proprio=proprietaire|assu=assurance|perso=personnel|tarpin=tres|balles=euros|balle=euros|eur=euros|e=euros|k=mille|keuros=mille euros|thune=argent|thunes=argent|tune=argent|tunes=argent|fric=argent|pognon=argent|sous=argent|oseille=argent|ble=argent|pa=pas|loye=loyer|taf=travail|boulot=travail|job=travail|bouffe=nourriture|application=appli|app=appli|portable=telephone|mobile=telephone|smartphone=telephone".split("|").map((x) => x.split("=")));
const plat = (s) => String(s).toLowerCase().replace(/œ/g, "oe").normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/€/g, " euros ").replace(/(\d)[ \u00a0\u202f.](?=\d{3}\b)/g, "$1").replace(/(\d),(\d)/g, "$1v$2").replace(/%/g, " pourcent ").replace(/[^a-z0-9?]+/g, " ").replace(/\?+/g, " ? ").replace(/\b(je|tu|on) peu\b/g, "$1 peux").trim();
/** Les mots d'une phrase, abréviations dépliées. */
export const motsDe = (s) => plat(s).split(/ +/).flatMap((w) => (SMS.has(w) ? SMS.get(w).split(" ") : [w])).filter(Boolean);
/** Une clé de prononciation : « coman », « comment » et « koman » se retrouvent. */
export const phon = (w) => { if (/\d/.test(w) || w.length < 3) return w; let x = w.replace(/ph/g, "f").replace(/(.)\1+/g, "$1").replace(/^h/, "").replace(/([^cs])h/g, "$1").replace(/sch|sh/g, "ch").replace(/qu|q/g, "k").replace(/c(?=[aoulrkt]|$)/g, "k").replace(/ck/g, "k").replace(/c(?=[eiy])/g, "s").replace(/g(?=[eiy])/g, "j").replace(/je(?=[ao])/g, "j").replace(/gu(?=[ei])/g, "g").replace(/y/g, "i").replace(/eau|au/g, "o").replace(/ein|ain|aim|un$|ym|im(?=[bp])|yn/g, "in").replace(/en(?=[^aeiou]|$)|em(?=[bp])|am(?=[bp])/g, "an").replace(/om(?=[bp])/g, "on").replace(/ai|ei/g, "e").replace(/oeu|eu/g, "e").replace(/z/g, "s").replace(/x/g, "ks").replace(/w/g, "v").replace(/ti(?=on)/g, "si").replace(/(.)\1+/g, "$1");
  x = x.replace(/(?:er|es|et|ent|ant|ans|ais|ait|e|s|t|d|p|ks|r)+$/, (q, i) => (i >= 3 ? "" : i === 2 ? q.replace(/[estdp]+$/, "") : q)) || x; return x; };
// Des mots différents, une même idée : le premier mot nomme la famille, * veut dire « commence par ».
const FAMILLES = `couple mari femme mec meuf copain copine conjoint* epoux epouse compagn* cheri* amoureu* fiance* partenaire moitie menage deux colocataire* coloc* pacs* marie* mariage
exconjoint ex divorce* separe* separation
enfant enfant* fils fille gamin* gosse* petit* ado* bebe* neveu niece petit-fils cantine creche ecole scolaire* scolarite
parent papa maman mere pere parents mamie papi grand* tante oncle belle* beau* frere soeur cousin*
deces mort* meur* mourir deced* defunt* succession heriti* herite* heritage veuv* leg* transmett* transmission enterr*
maison maison* appart* logement* studio pavillon baraque toit murs immobili* immeuble* villa chalet residence* bien* t2 t3 pierre foncier*
loyer loyer* bail bailleur* proprietaire* locataire* hlm louer loue* location*
credit credit* pret* emprunt* mensualit* cofidis sofinco cetelem revolving renouvelable taeg
rembours rembours* solder rendre
dette dette* huissier* relance* recouvrement surendett* creancier* impaye* arriere*
decouvert decouvert* negatif debiteu* rouge agio* zero moins depass* sec
fraisbanc agio* commission* rejet* incident* penalit* prelev* ponctionn* factur*
banque banque* banquier* conseiller* agence guichet neobanque* boursorama boursobank revolut fortuneo bnp credit-agricole
livret livret* ldds ldd lep a pel cel epargne-logement
epargne epargn* econom* cote bas-de-laine tirelire matelas reserve precaution coussin
urgence urgence* imprev* pepin* coup* tuile* panne* licenci* chomage galere*
bourse bourse action* titre* cac indice* cote* boursier* marche* portefeuille* ligne* part*
etf etf* tracker* indiciel* msci world fonds
baisse baiss* chut* effondr* krach plong* degringol* descend* tombe* fond* perd* perte* tempete rebond*
gain gain* gagn* plus-value* benefice* rendement* rapport* interet* dividende* performance*
pea pea plan
assvie assurance vie assureur contrat* beneficiaire* rachat*
impot impot* fisc fiscal* fiscalite tax* imposab* imposition trésor tresor declar* bareme* tranche* abattement* exoner* percepteur case*
crypto crypto* bitcoin* ethereum ether solana jeton* token* binance coinbase kraken bybit ledger stablecoin* usdt usdc dai wallet monnaie*
retraite retrait* pension* vieux trimestre* carriere annuite* cotis* per
salaire salaire* paye* paie boulot travail* patron employeur* cdi cdd interim* prime* chef remuner* smic
irregulier irreguli* variable* fluctu* independant* freelance* auto-entrepreneur* intermittent* saison* pourboire* mission* cachet* yoyo
aide aide* caf rsa apl msa allocation* prestation* social* droits soutien subvention*
arnaque arnaqu* escro* voleu* vole* pirat* fraud* faux louche piege* bizarre serieu* fiable* mefi* honnete*
code code* sms mot-de-passe identifiant* mdp pin chiffres
carte carte* cb visa mastercard
appelle appel* telephon* numero* message* mail* whatsapp sms contact* joindre ecrire
violence violen* frapp* cogn* tape* batt* coups menac* insult* agress* gifle*
courses course* nourriture supermarch* manger repas magasin* frigo aliment* caddie panier chariot lidl leclerc carrefour auchan resto* restaurant*
voiture voiture* auto moto velo essence garag* permis scooter
facture factur* electricit* gaz eau edf box internet forfait* assurance* mutuelle abonnement* charge*
abonnement abonn* resili* payant* gratuit* version premium formule*
appli appli* application logiciel telecharg* install* ecran* onglet* bouton* icone* menu* page*
telephonechange telephon* iphone samsung android tablette ordinateur ordi
supprime supprim* effac* enlev* vire* vider vide* disparai* disparu* annul* retire*
corrige corrig* modifi* chang* trompe* erreur* faute* faux rectif* arranger
retrouve retrouv* revoir recuper* restaur* historique ancien* precedent*
cache cach* masqu* flout* invisible* montrer oeil* regard* voir
humain humain* personne* quelqu robot* machine* intelligence ia vrai*
debut commenc* debut* premier* premiere* demarr* lancer ouvrir ouvre*
risque risqu* danger* prudent* peur* panique* stress* securis* securite sur surs garanti* protege*
duree an ans annee* mois jour* semaine*
etranger etrang* belgique suisse espagne italie allemagne canada maroc algerie tunisie portugal dubai londres luxembourg* americ* usa europe* afrique pays anglais* irland* malte turquie
avenir 2027 2028 2029 2030 2031 prochain* prochaine* futur* prevision* bientot
moyenne moyenne* francais* gens moyen statistique*
meilleur meilleur* mieux top comparat* choisir laquelle lequel nom recommand* conseill*
cours cours prix aujourd tarif* combien coute* cout* valeur* vaut
date date* quand delai* duree jour* heure*
animal chien* chat* chiot* veterinaire
sante medecin* hopital dentiste* sante secu mutuelle ordonnance* maladie* malade* arret
justice avocat* tribunal juge* plainte* recours litige* amende* loi legal* droit*
entreprise entreprise* societe* boite siret facturer client* tva urssaf associe* patron
don don* donn* offr* cadeau*
communaute communaut* groupe* membre* salon discussion* moder* signal* pseudo profil*
or or lingot* napoleon* piece* bijou* once
notaire notaire* acte* compromis
risquecoeur dors sommeil angoiss* honte ras bout
partage partag* moitie-moitie proportion* equitab* repartition* chacun
regulier programm* automat* chaque tous regulier*
diversifier diversif* panier* oeuf* melang* etal*
gros gros* grosse* annuel* noel vacances rentree cadeaux
corps bras jambe* tete gorge cou ventre visage levre* joue* dos poignet* dent* cheveu* oeil yeux main* doigt* nez cote* peau corps poitrine cuisse* fesse* zizi
arme couteau* lame* rasoir* fusil* carabine* pistolet* arme* revolver corde* poutre javel ceinture* briquet*
hauteur pont toit balcon rebord barriere fenetre vide falaise rail* train saut* jet* poutre
cachets cachet* medicament* comprime* somnifere* plaquette pilule* antidepresseur* aval* overdose surdose
coups frapp* cogn* tap* gifl* baffe* claque* coup* pinc* pouss* secou* serr* etrangl* mord* griff* droite poing tabass* brutalis* bouscul* brul* casse* explos* fractur* tire* lanc* jet* balanc* bleu* hematome* marque*
emprise surveill* interdi* permission enferm* fouill* control* camera* gps debranch* confisqu* prive* rationn* oblige* forc* autoris* droit cachette secret* isole* suit suivi* retrouver* justifi* supplier mendi* serrure* cles cle
menace menac* tuer tue tuera mort* poursui* chantage* chanter publier rode* attend* harcel* insult* humili* rabaiss* hurl* cri* crach* folle rien
peurs peur* terrif* trembl* cach* angoiss* panique* terreur effray* boule noue
larmes pleur* larme* sanglot* cri hurler souffr* souffrance* douleur* mal ame coeur chagrin
desespoir espoir issue sombr* noy* gouffre abime fond trou noir* tunnel vide miettes brise* casse* detrui* eteint* perdu* lache* limite bout force* courage raison sens gout envie
finir fin finir fini* arret* disparai* partir partie adieu* derniere dernier jamais plus exister vivre vie vis vivant* mourir naitre mort* suicid* pend* enterr* cercueil supprim* autre-monde
inutile poids charge boulet dechet* rien personne honte nul* minable* rate* trop fardeau coupable* faute degout* merite* deteste*
sommeil dor* sommeil reveill* nuit* lit matin* endorm* insomni* cauchemar*
abus touch* viol* force* couch* nue* nu photo* intime* caress* embrass* douche* chambre* vestiaire* lit secret*
bourreau il elle mari conjoint compagnon copain ex patron chef pere beau-pere fils proprietaire voisin* tuteur entraineur oncle tonton monsieur
soin operation opere* platre bequille* rhumatisme* migraine* handicap* fauteuil dyslexi* dyspraxi* autis* daltonien* malvoyant* malentendant* sourd* aveugle* diabet* allergi* grossesse enceinte accouch* reeducation kine rendez-vous
metier garde nuits hopital usine chantier infirmier* soignant* pompier* chauffeur* cuisine* serveu* caissier* vigile* ambulanci* postier* macon* interim* equipe service boulot travaill* bosse* taf
quotidien chien* chat* repas four linge vaisselle bus train metro cafe match foot film serie jardin* peche pluie soleil voisin* bruit* telephone batterie reseau lunettes clavier`;
const EXACT = new Map(), DEBUT = []; for (const l of FAMILLES.split("\n")) { const [n, ...L] = l.trim().split(" "); for (const m of L) m.endsWith("*") ? DEBUT.push([m.slice(0, -1), n]) : EXACT.set(m, [...(EXACT.get(m) || []), n]); }
const memo = new Map(), familles = (w) => { let r = memo.get(w); if (!r) { if (memo.size > 4000) memo.clear(); r = [...new Set([...(EXACT.get(w) || []), ...DEBUT.filter(([d]) => w.startsWith(d)).map(([, n]) => n)])]; memo.set(w, r); } return r; };

/* ---- 2. Les traits : mots, paires de mots, bouts de mots, familles ---- */
export const CASES = 16384;
const hache = (s) => { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } h ^= h >>> 15; h = Math.imul(h, 2246822519); h ^= h >>> 13; return (h >>> 0) % CASES; };
/** Case -> importance. Le même calcul sert à l'entraînement et dans l'appli. */
export function traits(phrase) {
  const f = new Map(), W = motsDe(phrase), P = W.map(phon), X = new Set(), poser = (k, p) => { const i = hache(k); if (p > (f.get(i) || 0)) f.set(i, p); };
  P.forEach((w, i) => {
    poser("w" + w, 1); if (i) poser(`b${P[i - 1]} ${w}`, 0.7); for (const n of familles(W[i])) X.add(n);
    const z = `_${W[i]}_`; for (let n = 3; n <= 5; n++) for (let j = 0; j + n <= z.length; j++) poser("g" + z.slice(j, j + n), 0.35);
  });
  const L = [...X].sort(); L.forEach((a, i) => { poser("f" + a, 1); for (let j = i + 1; j < L.length; j++) poser(`p${a} ${L[j]}`, 0.4); });
  return f;
}
/** Le même vecteur, pesé par la rareté de chaque case puis ramené à une longueur de 1. */
export function vecteur(f, rarete) { let n = 0; const V = []; for (const [i, p] of f) { const v = p * rarete[i]; V.push([i, v]); n += v * v; } n = Math.sqrt(n) || 1; for (const x of V) x[1] /= n; return V; }

/* ---- 3. Les poids : une suite de caractères, lue une seule fois ---- */
export const SIGNES = Array.from({ length: 92 }, (_, i) => String.fromCharCode(35 + i)).filter((c) => c !== "\\").join(""), SAUT = SIGNES.length - 1, MILIEU = SAUT / 2;
const lireSigne = (() => { const T = new Int16Array(128); [...SIGNES].forEach((c, i) => { T[c.charCodeAt(0)] = i; }); return (s, i) => T[s.charCodeAt(i)]; })();
/** Un jeu de poids, prêt à lire une phrase : [[id, score]], du plus fort au plus faible. Rien n'est déplié avant la première phrase. */
export function lecteur(poids) {
  let m = null; const ouvrir = () => {
    const rarete = Float32Array.from({ length: CASES }, (_, i) => (lireSigne(poids.rarete, i) / SAUT) * poids.rareteMax);
    // Rangé par case : une phrase ne lit que ses propres cases.
    const parCase = Array.from({ length: CASES }, () => null);
    poids.classes.forEach(([, , pas, s], k) => { let i = -1; for (let j = 0; j < s.length; j += 2) { const d = lireSigne(s, j); if (d === SAUT) { i += SAUT; j--; continue; } i += d + 1; (parCase[i] ||= []).push(k, (lireSigne(s, j + 1) - MILIEU) * pas); } });
    return { rarete, parCase, noms: poids.classes.map((c) => c[0]), biais: poids.classes.map((c) => c[1]) };
  };
  return (phrase) => {
    const { rarete, parCase, noms, biais } = (m ||= ouvrir()), S = Float64Array.from(biais);
    for (const [i, v] of vecteur(traits(phrase), rarete)) { const L = parCase[i]; if (L) for (let j = 0; j < L.length; j += 2) S[L[j]] += L[j + 1] * v; }
    return noms.map((id, k) => [id, S[k]]).sort((a, b) => b[1] - a[1]);
  };
}
/** Le score de chaque sujet, du plus fort au plus faible : [[id, score]]. */
export const scores = lecteur(POIDS);

/** Les mots tels que la mémoire les compare : écrits comme on les entend. */
export const sonsDe = (t) => motsDe(t).map(phon);
const memoire = rappeler(SOUVENIRS, SIGNES, sonsDe);
/** Prépare la mémoire à un moment calme, une petite tranche à la fois : la première question n'attend pas, et l'écran ne se fige pas. reveil.js appelle la suite. */
let prete = false; export const eveiller = () => { prete ||= !memoire.avancer(); return prete; };
export const pret = () => prete;
/** Combien de phrases d'exemple la mémoire garde. */
export const exemplesAppris = () => SOUVENIRS.classes.reduce((n, [, , p]) => n + p.split(" ").length, 0);

/* ---- 4. La confiance ---- */
// Ces sujets ne sont pas des fiches : « inconnu » (rien dans les fiches n'y répond), « action » (une ligne à noter, un écran à ouvrir), « chiffres » (une question sur ses propres montants),
// et quatre signes d'alerte : « detresse » (elle va très mal), « danger » (quelqu'un lui fait du mal ou la prive de son argent), « mineur » (un enfant), « urgence » (la santé ou un danger immédiat : urgence.js). assistant.js s'en sert pour donner l'aide, jamais pour la retirer.
// « alerte » (vie) : le même signe, jugé seulement face à la vie de tous les jours. Il ne vaut que pour une phrase que rien d'autre ne reconnaît.
export const ALERTES = ["detresse", "danger", "mineur", "urgence"];
export const HORS_FICHES = new Set(["inconnu", "action", "chiffres", "alerte", ...ALERTES]);
// La cheffe : chaque sujet gagne ce que la mémoire en dit. Un signe d'alerte gagne un peu plus, moins une retenue : sur des phrases jamais vues, Pépite reconnaît nettement plus d'appels à l'aide pour autant de fausses alertes.
const AVIS = 0.6, AVIS_ALERTE = 0.8, RETENUE = 0.15;
/** S : les scores ; m : { max, parts } de la mémoire. Rend les scores réunis, du plus fort au plus faible. */
export const reunir = (S, m) => S.map(([id, s]) => [id, ALERTES.includes(id) ? s + AVIS_ALERTE * (m.parts.get(id) || 0) - RETENUE : s + AVIS * (m.parts.get(id) || 0)]).sort((a, b) => b[1] - a[1]);
/** Ce que la calibration regarde. Partagé avec outils/entrainer.mjs. */
export function indices(S, phrase, m) {
  const F = S.filter(([id]) => !HORS_FICHES.has(id)), de = (id) => S.find(([x]) => x === id)?.[1] ?? -1, n = motsDe(phrase).length;
  return [1, F[0][1], F[0][1] - F[1][1], F[1][1] - F[2][1], de("inconnu"), Math.max(de("action"), de("chiffres")), Math.min(n, 25) / 10, Math.min(1, 3 / Math.max(1, n)), m.max, m.parts.get(F[0][0]) || 0];
}
let vu = null;
/** { id, sur, fiches: [{ id, score }], inconnu, acte, proche, alerte: { id, score, vie } } ; proche : la ressemblance avec la phrase apprise la plus voisine ; sur : chance que la fiche `id` soit la bonne. */
export function classer(phrase) {
  if (vu?.phrase === phrase) return vu; const m = memoire(phrase), S = reunir(scores(phrase), m), x = indices(S, phrase, m), z = x.reduce((s, v, i) => s + v * (POIDS.confiance[i] || 0), 0), fiches = S.filter(([id]) => !HORS_FICHES.has(id)).slice(0, 4).map(([id, score]) => ({ id, score }));
  return (vu = { phrase, id: fiches[0].id, sur: 1 / (1 + Math.exp(-z)), fiches, inconnu: x[4], acte: x[5], proche: m.max, alerte: ((a) => ({ id: a?.[0] ?? null, score: a?.[1] ?? -1, vie: S.find(([id]) => id === "alerte")?.[1] ?? -1 }))(S.find(([id]) => ALERTES.includes(id))) });
}
