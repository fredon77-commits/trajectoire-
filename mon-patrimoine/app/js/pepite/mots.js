// Le vocabulaire de Pépite : comment les gens nomment leurs charges, leurs dépenses et leurs revenus à l'oral.
import { sans } from "./nombres.js";
import { IDEES, CLASSES } from "../contenu/classes.js";

export const nu = (s) => sans(s).replace(/[^a-z0-9]+/g, " ").trim();
const PETITS = new Set("le la les l un une des de du d mon ma mes ton ta tes notre nos votre vos son sa ses leur leurs au aux a pour en chez et ce cet cette".split(" "));
export const petit = (m) => PETITS.has(m);
/** Le même texte sans ses petits mots : « l'assurance de la voiture » devient « assurance voiture ». */
export const serrer = (s) => nu(s).split(" ").filter((m) => m && !PETITS.has(m)).join(" ");

// liste | nom affiché | façons de le dire. Un « * » devant le nom : on garde le mot de la personne (Netflix reste Netflix).
const TABLE = `
charges|Loyer|loyer,loyers,logement,appart,appartement,hlm,loyer appart,loyer appartement,loyer maison,loyer studio
charges|Crédit immobilier|credit immobilier,credit immo,credit maison,credit appart,credit appartement,credit logement,pret immobilier,pret immo,pret maison,pret appart,pret appartement,emprunt immobilier,emprunt maison,mensualite maison,credit habitation
charges|Électricité/zap//Électricité, gaz|electricite,elec,lumiere,courant electrique,facture electricite,jus,hydro,hydro quebec
charges|Gaz/zap//Électricité, gaz|gaz,facture gaz,gaz ville
charges|Électricité, gaz|electricite gaz,gaz electricite,energie,chauffage
charges|Eau|eau,facture eau
charges|Internet|internet,box,box internet,fibre,wifi,adsl,fibre internet,internet box,connexion internet
charges|Téléphone|telephone,cellulaire,cellulaires,telephones,telephone portable,telephones portables,portable,portables,mobile,mobiles,forfait,forfaits,forfait telephone,forfait mobile,forfait portable,forfaits telephone,tel,abonnement telephone,ligne telephone,forfait tel,abonnement tel,abo tel,abo telephone,abonnement mobile,forfait telephonique,abonnement portable,ligne mobile,ligne portable,telephone mobile,tel portable,forfait gsm
charges|*Téléphone, internet|box telephone,telephone box,internet telephone,telephone internet
charges|Assurance logement|assurance habitation,assurance maison,assurance logement,assurance appartement,assurance appart,assurance habitat,habitation
charges|Assurance auto|assurance auto,assurance voiture,assurance vehicule,assurance bagnole,assurance automobile
charges|*Assurance moto|assurance moto,assurance scooter
charges|*Assurance|assurance,assurances,assurance telephone,assurance animaux,assurance chien,assurance chat,assurance scolaire,assurance emprunteur,prevoyance
charges|Mutuelle|mutuelle,mutuel,mutuele,mutuelles,complementaire sante,mutuelle sante,complementaire
charges|Crédit auto|credit auto,credit voiture,credit bagnole,pret voiture,pret auto,loa,lld,leasing,leasing voiture,mensualite voiture,location voiture,credit moto
charges|Crédit conso|credit conso,credit consommation,credit renouvelable,pret perso,pret personnel,pret conso,credit perso
charges|*Crédit|credit,credits,pret,emprunt,pret etudiant,credit etudiant,credit travaux,pret travaux
charges|Transports (abonnement)|transports abonnement,abonnement transport,abonnement transports,abonnement bus,abonnement metro,abonnement train,abonnement tram,abonnement sncf,carte transport,carte bus,pass transport
charges|*Navigo/train-front//Transports (abonnement)|navigo,pass navigo,passe navigo
charges|Streaming|streaming
charges|*Netflix/tv|netflix,spotify,disney,disney plus,canal,canal plus,prime video,amazon prime,prime amazon,deezer,youtube,youtube premium,apple music,apple tv,icloud,hbo,hbo max,paramount,molotov,ocs,crunchyroll,qobuz,audible,twitch,tele,television,abonnement tele
charges|*Abonnement/refresh-cw|abonnement,abonnements,xbox,game pass,playstation,ps plus,playstation plus,nintendo,chatgpt,adobe,office,microsoft,google one,dropbox,journal,abonnement journal,abonnement presse,alarme,telesurveillance,abonnement jeu,abonnement jeux
charges|*EDF/zap//Électricité, gaz|edf,engie,total energies,totalenergies,ekwateur,octopus,ilek,vattenfall,eni,fioul,granules,bois chauffage
charges|*Veolia/droplets//Eau|veolia,suez,saur
charges|*Orange/smartphone//Internet|orange,sfr,free,bouygues,bouygues telecom,sosh,red,red sfr,b you,prixtel,la poste mobile,livebox,freebox,bbox,nrj mobile,free mobile
charges|*MAIF/shield|maif,macif,maaf,matmut,axa,allianz,groupama,gmf,mma,direct assurance,luko,lovys
charges|Garde d’enfant|garde enfant,garde enfants,garde,garde petit,garde petite
charges|*Crèche/baby|creche,nounou,nourrice,assistante maternelle,garderie,baby sitter,babysitter,baby sitting,centre aere,centre loisirs,periscolaire
charges|Cantine|cantine,cantine scolaire,cantine enfants
charges|Impôts|impot,impots,impot revenu,impots revenu,prelevement source
charges|*Taxe foncière/landmark|taxe fonciere,taxe habitation,taxe,taxes,taxe ordures,cfe
charges|Pension versée|pension versee,pension que je verse,pension alimentaire versee
charges|Sport|sport,salle sport,salle,gym,salle gym,fitness,muscu,salle muscu,musculation,abonnement sport,abonnement salle
charges|*Basic Fit/dumbbell|basic fit,basicfit,fitness park,keep cool,orange bleue,judo,yoga,pilates,piscine abonnement,danse,foot,tennis,club foot,club sport,licence
charges|Charges de copropriété|charges copropriete,charges copro,copropriete,copro,syndic
charges|Frais bancaires|frais bancaires,frais banque,frais compte,frais carte,cotisation carte,cotisation bancaire,cotisation carte bancaire,carte bancaire
charges|*Parking/car|parking,place parking,box garage,location garage,garage location,garde meuble
charges|*Femme de ménage/house|femme menage,menage,aide menagere,aide domicile,jardinier
charges|*Maison de retraite/house|maison retraite,ehpad
charges|*École/graduation-cap|ecole,ecole privee,frais scolarite,scolarite,internat,etudes
charges|*Dons/heart|don,dons,association,parrainage
charges|*Surendettement/landmark|surendettement,plan surendettement,huissier,echeancier
depenses|Courses|courses,course,alimentation,alimentaire,nourriture,bouffe,supermarche,manger,epicerie,pain,baguette,croissants,marche,boucherie,boucher,primeur,legumes,fruits,viande,fromage,poisson,courses alimentaires,faire courses,courses alimentation
depenses|Restaurant|restaurant,restaurants,resto,restos,restau,restaus,sorties resto,fast food,macdo,mcdo,mac do,mc do,macdonald,mcdonald,mcdonalds,mcdonald s,burger king,kfc,kebab,pizzeria,snack,repas,repas midi,midi,restauration
depenses|Essence|essence,gaz char,carburant,gasoil,gazole,diesel,plein,pleins,plein essence,sans plomb,recharge voiture
depenses|Transport|transport,transports,bus,metro,train,trains,taxi,taxis,uber,tram,ticket bus,tickets metro
depenses|Santé|sante,pharmacie,medecin,medecins,docteur,medicaments,medicament,dentiste,kine,osteo,soins
depenses|Vêtements|vetements,vetement,habits,fringues,chaussures,vetements chaussures,mode,sapes
depenses|Loisirs|sport,piscine,danse,foot,concert,bowling,musee,parc,loisirs,loisir,sorties,sortie,cinema,cine,jeux,jeux video,activites
depenses|Enfants|enfants,enfant,bebe,couches,petits,gamins,gosses,jouets
depenses|Animaux|animaux,animal,chien,chat,chats,chiens,veterinaire,veto,croquettes
depenses|Maison|maison,meubles,deco,decoration,bricolage,travaux,jardin,entretien maison,equipement maison
depenses|Beauté|beaute,coiffeur,cosmetiques,maquillage,esthetique,soins beaute,coiffure
depenses|Cadeaux|cadeaux,cadeau
depenses|*Noël/gift|noel,cadeaux noel,anniversaire,anniversaires,mariage,fetes
depenses|Vacances|vacances,voyage,voyages,week end,week ends,weekend
depenses|Tabac|tabac,cigarettes,cigarette,clopes,vape,vapoteuse
depenses|Café, bar|cafe,cafes,verre,verres,biere,bieres,coca,boissons,bar,bars,apero,aperos,cafe bar
depenses|Voiture|voiture,bagnole,entretien voiture,reparation voiture,reparations voiture,garagiste,garage,pneus,controle technique
depenses|*Péage, parking/car|peage,peages,peage parking,parkings,parking,stationnement
depenses|Culture|culture,livres,livre,librairie
depenses|*Achats en ligne/shopping-bag|achats ligne,shopping,amazon,achats internet,achats
depenses|*Argent de poche/coins|argent poche,especes,liquide,retrait,retraits,distributeur
depenses|*Jeux d’argent/coins|jeux argent,loto,pmu,paris sportifs
depenses|Impôts ponctuels|impots ponctuels
depenses|Autres dépenses|autres,autres depenses,autre,divers,reste depenses,autres trucs,extras
depenses|*Imprévus/package|imprevus,imprevu
revenus|Salaire|salaire,cheque paye,cheque paie,salaires,paye,paie,paies,salaire net,fiche paie,traitement
revenus|*Intérim/banknote|interim,interimaire,paie interim,paye interim,salaire interim,mission interim,missions interim,manpower,adecco,randstad
revenus|Prime|prime,primes,bonus,prime annuelle,prime exceptionnelle,interessement,participation
revenus|*Treizième mois/sparkles/1|13e mois,13eme mois,treizieme mois,13 mois,prime noel,prime vacances
revenus|CAF|caf,allocations familiales,allocs,alloc,allocations,allocation,allocation familiale,allocs familiales
revenus|*APL/baby|apl,rsa,aah,prime activite,aide logement,allocation logement,paje,aeeh,asf,ass,allocation soutien familial,aides,aide
revenus|Chômage|chomage,france travail,pole emploi,assedic,allocation chomage,indemnites chomage,are
revenus|Retraite|retraite,retraites,pension retraite,carsat
revenus|*Retraite complémentaire/banknote|retraite complementaire,complementaire retraite,complementaire agirc,agirc arrco,agirc,arrco
revenus|*Pension d’invalidité/heart-pulse|pension invalidite,invalidite,indemnites journalieres,ij,arret maladie,indemnites,reversion,pension reversion,rente
revenus|Pension reçue|pension recue,pension que je recois,pension alimentaire recue
revenus|Loyer perçu|loyer percu,loyers percus,loyer recu,loyers recus,loyer encaisse,loyers encaisses,revenu locatif,revenus locatifs,location appartement,loyer locataire,locataire
revenus|Activité indépendante|activite independante,auto entreprise,autoentreprise,micro entreprise,freelance,missions,chiffre affaires,activite,independant,auto entrepreneur
revenus|Bourse d’études|bourse etudes,bourse,bourse crous,crous,bourse etudiante
revenus|Remboursement|remboursement,remboursements,remboursement secu,remboursement mutuelle
revenus|Vente d’occasion|vente occasion,vente,ventes,vinted,leboncoin,bon coin,ventes vinted,vide grenier
revenus|*Heures sup/banknote|heures sup,heures supplementaires,pourboires,pourboire,petit boulot,extra,baby sittings,cours particuliers,tickets resto,frais kilometriques,acompte
`;
const ICONES = Object.fromEntries(["charges", "depenses", "revenus"].flatMap((l) => IDEES[l].map(([n, i]) => [`${l}|${n}`, i])));
const DEFAUT = { charges: "receipt", depenses: "tag", revenus: "banknote" };
export const UNEFOIS = new Set(["Prime", "Remboursement", "Vente d’occasion"]);
const MOTS = new Map(); // écriture serrée -> [{ liste, nom, icone, garde }]
for (const l of TABLE.trim().split("\n")) {
  const [liste, brut, alias] = l.split("|"), garde = brut.startsWith("*"), [nom, icone, unefois, parent] = brut.replace("*", "").split("/");
  const x = { liste, nom, garde, icone: icone || ICONES[`${liste}|${nom}`] || { "Téléphone, internet": "smartphone", "Assurance moto": "shield", Assurance: "shield", Crédit: "landmark", Navigo: "train-front", "Autres dépenses": "package" }[nom] || DEFAUT[liste], unefois: !!unefois || UNEFOIS.has(nom), parent: parent || null };
  for (const a of [nu(nom), ...alias.split(",")]) { const k = serrer(a); if (!garde || a !== nu(nom) || alias.split(",").includes(a)) (MOTS.get(k) ?? MOTS.set(k, []).get(k)).push(x); }
}
const VAGUES = new Map([["pension", ["charges", "revenus"]], ["pension alimentaire", ["charges", "revenus"]]]);

// Écart entre deux mots, en fautes de frappe (une lettre ajoutée, oubliée, changée ou inversée).
export function ecart(a, b, max) {
  if (Math.abs(a.length - b.length) > max) return 9; let p = Array.from({ length: b.length + 1 }, (_, i) => i), pp = null;
  for (let i = 1; i <= a.length; i++) { const l = [i]; for (let j = 1; j <= b.length; j++) { l[j] = Math.min(p[j] + 1, l[j - 1] + 1, p[j - 1] + (a[i - 1] !== b[j - 1])); if (pp && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) l[j] = Math.min(l[j], pp[j - 2] + 1); } pp = p; p = l; }
  return p[b.length];
}
const tolere = (k) => (k.length >= 9 ? 2 : k.length >= 5 ? 1 : 0);
const LIVRET = /^livrets?$/, LIVRE = /^livres?$/; // une lettre d'écart, mais un livret n'est jamais un livre
export const proche = (a, b) => a === b || (!(LIVRET.test(a) && LIVRE.test(b)) && !(LIVRE.test(a) && LIVRET.test(b)) && a[0] === b[0] && ecart(a, b, tolere(b)) <= tolere(b));

// « facture d'électricité », « mon abonnement internet » : ces mots n'apprennent rien si le reste est connu.
const HABITS = /^(facture|factures|abonnement|abonnements|mensualite|mensualites|prelevement|prelevements|cotisation|budget|depenses?|charges?|frais|paiement|truc|histoire)$/, DEBUT = /^(factures?|abonnements?|mensualités?|mensualites?|prélèvements?|prelevements?|cotisation|budget|paiement) (?=\S)/i;
/**
 * De quoi parle ce bout de phrase ? -> { liste, nom, icone, unefois, exact, sorte } ou null.
 * nom : le nom à afficher ; sorte : la famille (sert à retrouver une ligne déjà là) ; exact : le texte ne disait rien d'autre.
 */
export function reconnaitre(texte, liste = null) {
  const k = serrer(texte); if (!k) return null;
  const ok = (L) => { const M = (L || []).filter((x) => !liste || x.liste === liste); return M.length ? M[0] : null; };
  const rendre = (x, exact, faute = false) => { const nom = x.garde || !exact ? propre(exact ? propre(texte).replace(DEBUT, "") : texte) : x.nom; return { liste: x.liste, nom, icone: x.icone, unefois: x.unefois, exact, faute, sorte: x.garde || !exact ? nu(nom) : x.nom, parent: exact ? x.parent : null, marque: x.garde }; };
  if (VAGUES.has(k)) return liste && liste !== "depenses" ? { liste, nom: liste === "charges" ? "Pension versée" : "Pension reçue", icone: "users", exact: true, sorte: liste === "charges" ? "Pension versée" : "Pension reçue" } : { vague: VAGUES.get(k), nom: "Pension", icone: "users", exact: true };
  let x = ok(MOTS.get(k)); if (x) return rendre(x, true);
  const L = k.split(" "), court = L.filter((m) => !HABITS.test(m)).join(" "); if (court && court !== k && (x = ok(MOTS.get(court)))) return rendre(x, true);
  const un = (court || k).replace(/(?<=[a-z]{3})s\b/g, ""); if (un !== k && (x = ok(MOTS.get(un)))) return rendre(x, true); // « pains » : du pain, pas une faute pour « paies »
  if (!MOTS.has(k) && !MOTS.has(un)) for (const [a, y] of MOTS) if (a.length >= 5 && (x = ok(y)) && proche(court || k, a)) return rendre(x, true, true);
  // Un mot connu au milieu d'autres : « assurance habitation du studio ». On garde ce que la personne a dit.
  let mieux = null; for (let i = 0; i < L.length; i++) for (let j = L.length; j > i; j--) { const m = L.slice(i, j).join(" "); if (m.length > 2 && (x = ok(MOTS.get(m))) && (!mieux || j - i > mieux.n || (j - i === mieux.n && i < mieux.i))) mieux = { x, n: j - i, i }; }
  return mieux && L.length <= 6 ? rendre(mieux.x, false) : null;
}

const GRANDS = { edf: "EDF", caf: "CAF", apl: "APL", rsa: "RSA", aah: "AAH", sfr: "SFR", maif: "MAIF", macif: "MACIF", maaf: "MAAF", gmf: "GMF", mma: "MMA", hbo: "HBO", ocs: "OCS", tv: "TV", loa: "LOA", lld: "LLD", ehpad: "EHPAD", icloud: "iCloud", pmu: "PMU", cfe: "CFE", scpi: "SCPI", etf: "ETF", pea: "PEA", lep: "LEP", ldds: "LDDS", pel: "PEL", cel: "CEL", per: "PER" };
/** Un nom propre à afficher, tiré de ce qui a été dit : « l'assurance du chat » devient « Assurance du chat ». */
export function propre(texte) {
  let s = String(texte ?? "").replace(/[<>{}[\]"]/g, " ").replace(/\s+/g, " ").trim();
  for (let avant = null; avant !== s;) { avant = s; s = s.replace(/^(?:(?:le|la|les|un|une|des|de|du|mon|ma|mes|notre|nos|pour|en|et|au|aux|chez|à|a)\s+|(?:l|d)\s*['’]\s*|[\s,;:.='’-]+)/i, "").replace(/(?:\s+(?:le|la|les|l|de|du|d|des|à|a|et|en|pour|sur|c|est|sera|c['’]est|ça|ca|fait|au|aux|mon|ma|mes)|[\s,;:.='’-]+)$/i, ""); }
  s = s.split(" ").map((m) => GRANDS[sans(m)] || m).join(" ").slice(0, 40).trim(); return s ? s[0].toUpperCase() + s.slice(1) : "";
}

// --- le patrimoine ------------------------------------------------------------------------------------------
const BIENS = [["livret-a", /\blivret a\b/], ["ldds", /\bldds?\b|developpement durable/], ["lep", /\blep\b|epargne populaire/], ["livret-jeune", /\blivret jeune\b/], ["cel", /\bcel\b|compte epargne logement/], ["pel", /\bpel\b|plan epargne logement/], ["per", /\bper\b|plan epargne retraite/], ["pee", /\bpee\b|epargne salariale/], ["perco", /\bperco\b/],
  ["pea", /\bpea\b/], ["cto", /\bcompte titres?\b|\bcto\b/], ["fonds-euros", /\bfonds? (en )?euros?\b/], ["assurance-vie", /\bassurances? vie\b/], ["scpi", /\bscpi\b/], ["bitcoin", /\bbitcoins?\b|\bbtc\b/], ["ethereum", /\bethereum\b|\bether\b|\beth\b/], ["altcoin", /\bcryptos?\b/], ["etf", /\betf\b|\btracker\b/], ["action", /\bactions?\b/], ["or", /\bor\b|\blingots?\b|\bnapoleons?\b/],
  ["livret-bancaire", /\blivrets?\b/], ["residence", /\bresidence principale\b|\b(ma|notre) maison\b|\b(mon|notre) (appart|appartement)\b/], ["locatif", /\b(appart|appartement|studio|maison) (en location|loue|locatif)\b/], ["secondaire", /\bresidence secondaire\b/], ["terrain", /\bterrain\b/], ["voiture", /\bvoiture\b/], ["moto", /\bmoto\b|\bscooter\b/], ["bijoux", /\bbijoux?\b/], ["montre", /\bmontres?\b/], ["credit-immo", /\b(credit|pret|emprunt) (immobilier|immo|maison)\b/], ["especes", /\bespeces\b|\bliquide\b/], ["crowdfunding-immo", /\bcrowdfunding\b/]];
/** « CW8 », « EWLD » : les ETF que tout le monde appelle par leur sigle. */
export const sigleEtf = (nom) => /^(?:cw ?8|ewld|pe ?500|wpea|dcam|paeem|pust|panx|psp5|mwrd|iwda|vwce|cspx|sxr8|eqqq)$/.test(nu(nom));
/** La classe d'actif nommée, ou null. */
export function bien(texte) { const s = nu(texte), x = BIENS.find(([, r]) => r.test(s)); const c = x && CLASSES.find((y) => y.id === x[0]); return c ? { classe: c.id, nom: c.nom, icone: c.icone, ou: s.search(x[1]) } : null; }

// --- les noms à chiffres : « S&P 500 » n'est pas 500 euros -------------------------------------------------------------------------------
// Chaque indice s'écrit d'un seul mot, comme un nom : sp500, cac40, nasdaq.
const INDICES = [[/\bs ?(?:et|n)? ?p ?500\b/g, "sp500", "S&P 500"], [/\bcac ?40\b/g, "cac40", "CAC 40"], [/\bnasdaq ?100\b/g, "nasdaq"], [/\b(?:euro ?)?stoxx(?: europe)? ?50\b/g, "stoxx50", "Euro Stoxx 50"], [/\bstoxx(?: europe)? ?600\b/g, "stoxx600", "Stoxx 600"], [/\bsbf ?120\b/g, "sbf120", "SBF 120"], [/\bdax ?40\b/g, "dax"], [/\bftse ?100\b/g, "ftse"], [/\brussell ?2000\b/g, "russell"], [/\bnikkei ?225\b/g, "nikkei"], [/\bair liquide\b/g, "airliquide", "Air Liquide"], [/\btotal ?energies?\b/g, "totalenergies", "TotalEnergies"], [/\b(?:msci )?world\b/g, "monde"]];
/** Une phrase déjà passée par nu(), où chaque titre connu tient en un mot. */
export const souder = (s) => INDICES.reduce((x, [r, y]) => x.replace(r, y), s);
export const decouper = (mot) => INDICES.find(([, y]) => y === mot)?.[2] ?? null;
const CHIFFRES = /s\s?(?:&|et|n)?\s?p\s?500|cac\s?40|nasdaq[ -]?100|stoxx(?: europe)?\s?(?:50|600)|sbf\s?120|dax\s?40|ftse\s?100|russell\s?2000|nikkei\s?225/giu;
// « 12 parts de CW8 », « une PS5 450 € », « l'iPhone 15 à 900 € », « 60 € de SP95 » : ce chiffre-là fait partie du nom.
const MODELES = /(?<![\p{L}\d])(?:cw\s?8|pe\s?500|(?:ps|playstation)\s?[1-6]|sp\s?9[58]|e(?:10|85)|iphone\s?\d{1,2}|ipad\s?\d{1,2}|galaxy\s?[sa]?\d{1,2}|windows\s?1[01]|mp[34]|[45]g)(?![\p{L}\d]|[.,]\d|\s*(?:€|euros?))/giu, SIGLE = /(?<![\p{L}\d])([A-Z]{2,4})\d{1,2}(?![\p{L}\d]|[.,]\d|\s*(?:€|euros?))/gu, VOITURES = /(?<![\p{L}\d])(?:clio|golf|polo|peugeot|renault|switch|audi [aq]|bmw s[ée]rie|m[ée]gane|c)\s?\d{1,4}(?=\s+(?:[àa]|pour)\s+\d{3})/giu;
/** La même phrase, de la même longueur, où les chiffres d'un nom de titre ne se lisent plus comme une somme. noms : ceux de la personne. */
export function abriter(phrase, noms = []) {
  const cache = (x) => x.replace(/\d/g, "z"); let p = phrase.replace(new RegExp(`(?<![\\p{L}\\d])(?:${CHIFFRES.source})(?!\\d)`, "giu"), cache).replace(MODELES, cache).replace(VOITURES, cache).replace(SIGLE, (x, m) => (reconnaitre(m) ? x : cache(x)));
  for (const n of noms) if (/\d/.test(n) && /\p{L}{2}/u.test(n)) p = p.replace(new RegExp(`(?<![\\p{L}\\d])${n.trim().replace(/[.*+?^${}()|[\]\\/]/g, "\\$&").replace(/\s+/g, "\\s+")}(?!\\d)`, "giu"), cache); return p;
}
