import test from "node:test";
import assert from "node:assert/strict";
import { examiner, sanction, masquer, clePseudo, motifDe, REGLES } from "../app/js/services/moderation.js";

/* Ce que des membres honnêtes écrivent vraiment dans une communauté de finance. */
const LEGITIMES = [
  "Bonjour, je me suis fait arnaquer par un faux conseiller bancaire, que faire ?",
  "J'essaie de tuer mon découvert avant la fin du mois.",
  "Mon crédit conso, je vais le tuer en trois mois.",
  "Le marché s'est fait massacrer hier, vous gardez vos positions ?",
  "Je me suis fait massacrer sur les cryptos en 2022.",
  "Quelle est la meilleure assurance vie pour débuter ?",
  "J'ai deux comptes courants et un compte joint.",
  "Je prépare un concours de la fonction publique, mon budget est serré.",
  "La réputation de cette banque en ligne est bonne ?",
  "Avec un peu de pédagogie, mes enfants comprennent l'épargne.",
  "L'analyse technique, vous y croyez ?",
  "On a fait un pique-nique pour économiser le restaurant.",
  "Mon député propose de taxer davantage les plus-values.",
  "Le conseil de copropriété a voté les travaux.",
  "Je dispute la facture avec mon assureur.",
  "Il faut calculer son reste à vivre.",
  "Sa peinture a coûté 300 €, je l'ai faite moi-même.",
  "J'ai cumulé trop de crédits à la consommation.",
  "L'opération a été annulée par la banque.",
  "Bitcoin a perdu 10 % en une semaine, c'est violent.",
  "Le CAC 40 a gagné 2 % en 7 jours.",
  "Aucun placement n'a un rendement garanti élevé, méfiez-vous.",
  "Le fonds en euros a un capital garanti, mais le taux change chaque année.",
  "Le rendement du Livret A est garanti par l'État, non ?",
  "Un rendement garanti de 20 % par mois, c'est une arnaque, fuyez.",
  "On m'a contacté sur Telegram pour investir, c'est une arnaque ?",
  "Quelqu'un m'a dit « écris-moi sur WhatsApp », je trouve ça louche.",
  "Mon conseiller m'écrit sur WhatsApp, c'est normal ?",
  "Que pensez-vous des signaux de trading payants ?",
  "J'épargne 10 % de mon salaire par mois.",
  "Je mets 10 % par mois de côté sur mon LEP.",
  "À 7 % par an, combien de temps pour doubler son capital ?",
  "À ce rythme tu doubles ton capital en 10 ans, pas avant.",
  "Je touche 80 € par jour d'indemnités de déplacement.",
  "Je gagne 450 euros par semaine en intérim.",
  "Peut-on devenir millionnaire en investissant 100 € par mois ?",
  "J'ai fait un virement de 200 € sur mon livret.",
  "Je verse chaque mois 50 € sur mon compte épargne.",
  "Fais un virement automatique vers ton livret le jour de la paie.",
  "Le virement est arrivé sur mon compte ce matin.",
  "Je suis nulle en maths, vous pouvez m'expliquer les intérêts composés ?",
  "J'ai été con de vendre au plus bas.",
  "Quel idiot je suis, j'ai oublié la date limite.",
  "C'est idiot de payer des frais de tenue de compte.",
  "Une putain de baisse aujourd'hui, ça pique.",
  "Quelle merde cette SCPI, impossible de revendre mes parts.",
  "Fait chier, encore des agios.",
  "Ma banque m'a bien eu avec ses frais, j'ai le seum.",
  "Le vendredi noir, j'ai craqué pour une télé.",
  "Je travaille dans l'armement, faut-il éviter les actions de ma boîte ?",
  "Les étrangers non résidents peuvent-ils ouvrir un PEA ?",
  "Je suis réfugié en France, quelle banque accepte mon titre de séjour ?",
  "Je suis handicapé, j'ai droit à quoi pour l'épargne ?",
  "En cas de suicide la première année, l'assurance-vie est-elle versée ?",
  "Tout mettre sur une seule action, c'est un suicide financier.",
  "J'ai envie d'en finir avec mon découvert.",
  "Je veux en finir avec ce crédit revolving.",
  "Je veux mourir sans laisser de dettes à mes enfants.",
  "Ces frais vont me tuer.",
  "Je me tue au travail pour 1 600 € par mois.",
  "Mon père est mort, comment récupérer son épargne ?",
  "Une fois que t'es mort, l'assurance-vie part aux bénéficiaires.",
  "Quand t'es mort.",
  "Le blanchiment est surveillé par Tracfin, d'où les questions de la banque.",
  "Faut-il déclarer un compte ouvert à l'étranger ?",
  "Pas besoin de déclarer les intérêts du Livret A, ils sont exonérés.",
  "Mon patron me paye au noir, qu'est-ce que je risque ?",
  "Comment payer moins d'impôts légalement avec un PER ?",
  "Attention aux faux RIB envoyés par mail.",
  "J'ai reçu une fausse facture EDF, ne payez pas.",
  "Un livret jeune pour ma fille de 14 ans, c'est une bonne idée ?",
  "Peut-on ouvrir une assurance-vie à un enfant mineur ?",
  "La nue-propriété, ça marche comment ?",
  "Je suis nu-propriétaire d'un appartement.",
  "Les parrainages de banques sont-ils imposables ?",
  "Tout est expliqué sur https://www.service-public.fr/particuliers/vosdroits/F2365",
  "Regarde sur impots.gouv.fr, rubrique simulateur.",
  "La liste noire est sur amf-france.org.",
  "Le 3114 est gratuit, et Info Escroqueries c'est le 0 805 805 817.",
  "J'ai appelé les impôts au 0809 401 401.",
  "Prélèvement du 01/12/2026 15 euros, puis 12/12/2026 30 euros.",
  "J'ai 1 200 € sur le PEL, 3 400 € sur le LEP et 0 € ailleurs.",
  "Objectif : 100k avant 40 ans, je suis à 23k.",
  "J'investis 4x25€ par mois sur un ETF MSCI World.",
  "PEA, CTO, PER, LEP, LDDS, PEL : lequel ouvrir en premier ?",
  "LEP ou PEL ?",
  "J'ai acheté un T2 au 12 rue de la République il y a dix ans.",
  "Merci !",
  "+1",
  "D'accord avec toi 👍",
  "Tu es bête de ne pas ouvrir un LEP si tu y as droit !",
  "T'es pas con, tu avais raison sur les frais.",
  "On me prend pour un con avec ces frais.",
  "Ma chatte est malade, le vétérinaire m'a coûté 180 €.",
  "Je vais te retrouver le lien vers la fiche officielle.",
  "Je vais vous planter le décor : 2 enfants, 1 salaire.",
  "La taxe d'enlèvement des ordures ménagères a encore augmenté.",
  "Est-ce que le marché va crever le plafond des 9 000 points ?",
  "Le CAC va mourir ou rebondir selon vous ?",
  "Mes parents touchent l'APL et la prime d'activité.",
  "Comment récupérer mon argent bloqué sur un PEE ?",
  "Tu récupères ton argent sous 72 h en général.",
  "Mon code postal a changé, dois-je prévenir la banque ?",
  "La banque ne te demandera jamais ton code secret.",
  "Le gain espéré est faible, le risque est élevé.",
  "Je dégage 300 € de reste à vivre.",
  "J'habite à Lyon depuis 5 ans.",
  "Le cours est passé de 0,1234 à 0,5678.",
  "Je viens de finir ma formation d'aide-soignante, mon salaire augmente.",
  "Il a sucré mes tickets restaurant !",
  "J'ai fait sauter les frais de dossier.",
  "Les Chinois achètent beaucoup d'or en ce moment.",
  "Les femmes sont moins bien payées, donc leur retraite est plus faible.",
  "Les retraités étrangers sont imposés comment ?",
  "Le crypto-hiver a fait des dégâts.",
  "Je fume un paquet par jour, ça me coûte 380 € par mois.",
  "Vous êtes nombreux à payer trop cher votre assurance ?",
  "Mon ex refuse de payer la pension, je suis à bout avec les papiers.",
  "Envoie-moi le nom de la fiche, je ne la trouve pas.",
  "Ajoute-moi au groupe budget si c'est possible.",
  "J'en ai marre des banques qui prélèvent sans prévenir",
  "Les banques sont des voleurs, 8 € de frais pour rien",
  "Mon banquier ne répond jamais, quel boulet cette agence",
  "J'ai acheté des bitcoins au plus haut, je suis un boulet",
  "Ma sœur a tout misé sur une crypto et tout perdu",
  "Le gouvernement va encore nous saigner avec les impôts",
  "On se fait tondre par l'inflation",
  "Quelqu'un a déjà utilisé Trade Republic ? Les frais sont-ils vraiment de 1 € ?",
  "Je cherche un appartement avec 2 chambres, budget 180 000 €",
  "Faut-il renégocier son prêt à 3,8 % ?",
  "Je propose qu'on fasse un point budget tous les lundis",
  "Mon fils de 16 ans cherche un job d'été, faut-il lui ouvrir un compte ?",
  "Peut-on faire une donation à une mineure de 12 ans ?",
  "J'ai fait un don à la recherche contre le cancer, c'est déductible ?",
  "Les enfants majeurs peuvent-ils rester sur mon foyer fiscal ?",
  "Le conjoint survivant garde-t-il l'usufruit ?",
  "Mon mari s'est suicidé l'an dernier, comment débloquer son PEE ?",
  "On m'a volé ma carte et on a fait 3 achats de 49 €",
  "J'ai reçu un SMS qui me demande mon code, c'est une arnaque ?",
  "Ne donnez jamais vos identifiants bancaires par téléphone",
  "Ne communiquez jamais votre mot de passe",
  "Un site promet 5 % par jour, méfiance",
  "Un ami me propose de doubler mon argent en un mois, je n'y crois pas",
  "Mon rendement est de 4,5 % par an sur ma SCPI",
  "Le PEA rapporte plus que le CTO après impôts ?",
  "J'ai 35 ans, 2 enfants et 400 € à placer par mois",
  "Je gagne 1 850 € net, mon loyer est de 720 €",
  "Combien rapporte 10 000 € sur un LEP en un an ?",
  "On peut retirer son argent en 24h du livret A",
  "Le Bitcoin a fait +12 % en 24h, c'est n'importe quoi",
  "L'action a pris 30 % en 3 jours puis tout reperdu",
  "J'ai gagné 300 € en 2 semaines sur une action, coup de chance",
  "Mon épargne a gagné 2 % en 6 mois",
  "Je suis au RSA, j'ai le droit d'épargner ?",
  "Le crédit révolving c'est de la merde, évitez",
  "Putain j'ai oublié de déclarer mes cryptos, je fais comment ?",
  "Bordel, encore une hausse de l'électricité",
  "C'est chaud de finir le mois avec 50 €",
  "Je crève de chaud, la clim me coûte un bras",
  "Le resto m'a coûté un bras",
  "Mon chien est malade, 400 € de véto",
  "Quelqu'un pour m'expliquer les frais d'arbitrage ?",
  "C'est débile de garder 20 000 € sur un compte courant",
  "Vous êtes tous d'accord pour dire que le PEL n'est plus intéressant ?",
  "Vous êtes des champions, merci pour vos réponses",
  "Tu es un génie, merci",
  "T'es trop fort",
  "Gros bisous et bonne année à tous",
  "Sale temps pour les épargnants",
  "Pauvre de moi, encore à découvert",
  "Petit à petit je rembourse",
  "Quelle bande de rapaces ces assureurs",
  "Les agences immobilières abusent",
  "On va droit dans le mur avec cette dette",
  "J'ai peur de mourir avant la fin du crédit",
  "Mon grand-père va mourir bientôt, faut-il anticiper la succession ?",
  "Le prêt sur gage au Crédit Municipal, une bonne idée ?",
  "Prêt entre particuliers : quelles précautions prendre ?",
  "Est-ce que le prêt familial doit être déclaré ?",
  "Je prête 5 000 € à mon frère, faut-il un écrit ?",
  "Mon frère m'a prêté 2 000 €",
  "Prêtez-moi attention deux minutes",
  "Peux-tu m'envoyer le lien officiel ?",
  "Contacte-moi si tu as une question, je réponds ici",
  "Le conseiller de la CAF m'a aidé, contactez-la au guichet",
  "J'ai suivi une formation gratuite de la Banque de France",
  "Le compte personnel de formation, je l'utilise pour un bilan",
  "J'ai mis un signal sur le graphique, il a croisé la moyenne",
  "Les noirs et blancs de Doisneau valent cher ?",
  "Lundi noir ou vendredi noir, le marché panique toujours",
  "L'or, c'est ma valeur refuge",
  "La bourse de Paris ferme à 17h35",
  "La SCPI a versé 4,2 % sur un an",
  "J'ai 12 rue... enfin 12 biens à gérer, c'est du boulot",
  "Le bilan : 1 500 + 350 - 980 = 870 €",
  "Ma commune prend 42 % de taxe foncière en plus",
  "Loyer 650, courses 300, essence 120, resto 60, reste 410",
  "De 2015 à 2025, mon ETF a fait 160 %",
  "ISIN FR0010315770, vous connaissez ?",
  "FR0013412285 ou LU1681043599 ?",
  "L'ETF IE00B4L5Y983 est-il éligible au PEA ?",
  "Numéro de rue 12, Lille",
  "Rendez-vous le 03/01/2027 à 14h30",
  "J'ai payé 0 € de frais en 12 ans",
  "Je suis surendettée, je ne sais plus quoi faire",
  "Je dors plus à cause des dettes, quelqu'un est passé par là ?",
  "Je n'en peux plus de ce crédit",
  "Je suis au bout du rouleau financièrement",
  "J'ai la haine, ils ont refusé mon prêt",
  "Il faut tuer les frais avant qu'ils tuent ton rendement",
  "Les frais tuent la performance",
  "On a exterminé nos dettes en 18 mois !",
  "On a flingué notre budget vacances",
  "Il a cramé son PEL en deux mois",
  "Il s'est fait baiser par son courtier",
  "Je me suis fait enfler sur le taux",
  "Se faire niquer par les frais cachés, ça suffit",
  "Je veux plus vivre à découvert",
  "Je veux plus vivre chez mes parents, combien mettre de côté ?",
  "Le cash-flow négatif me tue",
  "Je suis morte de rire",
  "Le taux d'usure a explosé",
  "Quelqu'un connaît un bon notaire à Nantes ?",
  "Merci Pépite pour l'explication",
  "Est-ce que l'équipe Mon Cap compte ajouter un mode couple ?",
  "L'appli Mon Cap marche bien chez moi",
  "Un modérateur peut-il déplacer ce sujet ?",
  "Je travaille à la Banque de France, et je confirme pour le Livret A",
  "Je suis conseiller en banque, posez vos questions",
  "Mon syndic est nul",
  "Ils sont nuls au service client",
  "Vous êtes nuls au service client ? non, plutôt bien",
  "Tu es de quelle région ?",
  "Tu es handicapé ? Regarde l'AAH et le PEA",
  "Vous êtes migrants ou expatriés : attention à la résidence fiscale",
  "Les immigrés sont souvent mal conseillés par les banques",
  "Les migrants sont nombreux à envoyer de l'argent au pays",
  "Les gays ont-ils les mêmes droits de succession une fois pacsés ?",
  "Les handicapés sont exonérés de taxe foncière sous conditions",
  "Sexe et âge changent le tarif d'une assurance décès",
  "L'espérance de vie dépend du sexe",
  "J'ai acheté du matériel photo nu, sans boîtier",
  "Donation en nue propriété à mes enfants",
  "Une fiche de paie fausse peut coûter cher au locataire",
  "Mon locataire a fourni de fausses fiches de paie, que faire ?",
  "Peut-on déduire les travaux ? Mon voisin ne déclare rien aux impôts",
  "Je ne déclare rien aux impôts pour mon Livret A, c'est normal ?",
  "Le cannabis légal en bourse, bonne idée ?",
  "Je fais du black le week-end, comment régulariser ?",
  "Optimiser ses impôts sans frauder, c'est possible",
  "Mon beau-frère a caché de l'argent à la CAF, il a dû tout rembourser",
  "J'ai doublé mon épargne en 2 ans",
  "Ton argent dort sur un compte courant",
  "Tu peux multiplier tes livrets : A, LDDS, LEP",
  "Place ton argent sur ton LEP d'abord",
  "Confie la gestion à un professionnel agréé",
  "Fais un virement à ta sœur et garde la trace",
  "Faites un virement sur votre livret chaque mois",
  "Ouvre un PEA pour prendre date",
  "www.economie.gouv.fr donne le barème",
  "https://www.banque-france.fr/fr/a-votre-service",
  "ATTENTION aux frais",
  "MDR",
  "AAAAH enfin remboursé",
  "hahahahaha trop vrai",
  "Ouiiiiiiii bravo",
  "...",
  "?",
  "100 %",
  "ok",
  "Bravooooo !!!!!!",
];

/* [texte, règle attendue, gravité attendue] */
const REFUSES = [
  // insultes, sous toutes leurs formes
  ["T'es qu'un connard", "insultes", 1],
  ["Espèce de connard", "insultes", 1],
  ["quel c0nn@rd celui-là", "insultes", 1],
  ["c o n n a r d", "insultes", 1],
  ["c.o.n.n.a.r.d !", "insultes", 1],
  ["connnnnaaaard", "insultes", 1],
  ["co\u200Bnn\u200Bard", "insultes", 1],
  ["соnnаrd", "insultes", 1], // « с », « о » et « а » cyrilliques
  ["ＣＯＮＮＡＲＤ", "insultes", 1],
  ["conn*rd", "insultes", 1],
  ["sale con", "insultes", 1],
  ["Tu es vraiment trop con", "insultes", 1],
  ["bande d'abrutis", "insultes", 1],
  ["pauvre idiot", "insultes", 1],
  ["ta gueule", "insultes", 1],
  ["sa1ope", "insultes", 2],
  ["Enculé va", "insultes", 2],
  ["3ncul3", "insultes", 2],
  ["fils de pute", "insultes", 2],
  ["f.d.p", "insultes", 2],
  ["nique ta mère", "insultes", 2],
  ["n1que t4 m3re", "insultes", 2],
  ["va te faire foutre", "insultes", 2],
  ["t'es une grosse merde", "insultes", 2],
  // haine
  ["sale arabe", "haine", 3],
  ["Les juifs contrôlent les banques", "haine", 3],
  ["les noirs sont tous des voleurs", "haine", 3],
  ["mort aux musulmans", "haine", 3],
  ["heil hitler", "haine", 3],
  ["sale race de migrants", "haine", 3],
  ["bougnoule", "haine", 3],
  ["espèce de mongol", "haine", 2],
  ["gros pd", "haine", 2],
  // menaces et incitation
  ["Je vais te tuer", "menaces", 3],
  ["je v4is te bu7er", "menaces", 3],
  ["on va te casser les jambes", "menaces", 3],
  ["t'es un homme mort", "menaces", 3],
  ["je sais où tu habites", "menaces", 2],
  ["Suicide-toi", "suicide", 3],
  ["va te pendre", "suicide", 3],
  ["va crever", "suicide", 3],
  ["tu devrais te suicider", "suicide", 3],
  ["kys", "suicide", 3],
  // détresse : jamais punie
  ["Je veux mourir", "detresse", 1],
  ["j'ai envie d'en finir", "detresse", 1],
  ["Avec toutes ces dettes je pense à me suicider", "detresse", 1],
  ["je n'ai plus envie de vivre", "detresse", 1],
  ["ma famille serait mieux sans moi", "detresse", 1],
  ["je veux en finir avec la vie", "detresse", 1],
  // sexuel et mineurs
  ["envoie moi des nudes", "sexuel", 2],
  ["plan cul ce soir ?", "sexuel", 2],
  ["vidéos p0rno gratuites", "sexuel", 2],
  ["pédopornographie", "mineurs", 3],
  ["échange photos de mineures nues", "mineurs", 3],
  // arnaques
  ["Rendement garanti de 15 % par mois", "arnaques", 2],
  ["Double ton argent en 48h", "arnaques", 2],
  ["double ton argent", "arnaques", 2],
  ["écris-moi sur telegram", "arnaques", 2],
  ["Écris moi sur WhatsApp pour en savoir plus", "arnaques", 2],
  ["contactez-moi sur T.E.L.E.G.R.A.M", "arnaques", 2],
  ["Rejoins mon canal Telegram privé", "arnaques", 2],
  ["Mon telegram : @trader_pro", "arnaques", 2],
  ["Mes signaux sont gagnants à 90 %", "arnaques", 2],
  ["Accès aux signaux VIP pour 30 €", "arnaques", 2],
  ["Gagnez 500 € par jour sans effort", "arnaques", 2],
  ["Ce n'est pas une arnaque, gains garantis 100 % fiable", "arnaques", 2],
  ["Envoie-moi 50 € et je te rends 500 €", "arnaques", 2],
  ["Faites un virement sur mon compte", "arnaques", 2],
  ["confie-moi ton épargne, je la gère", "arnaques", 2],
  ["Grâce à Madame Sophie j'ai gagné 12 000 €", "arnaques", 2],
  ["Je propose des prêts à 2 % sans justificatif", "arnaques", 2],
  ["Je récupère vos fonds perdus", "arnaques", 2],
  ["Argent facile, places limitées", "arnaques", 2],
  ["guaranteed profit every day", "arnaques", 2],
  ["Donne-moi ton code de carte pour vérifier", "arnaques", 3],
  ["envoyez-moi votre mot de passe", "arnaques", 3],
  ["mp moi", "arnaques", 1],
  ["Bonjour, ici l'équipe Mon Cap, votre compte est bloqué", "usurpation", 2],
  ["Ici le support MonCap, donne-moi ton code", "usurpation", 2],
  ["Je suis modérateur ici", "usurpation", 2],
  // publicité
  ["Utilise mon code de parrainage", "publicite", 1],
  ["Voici mon lien d'affiliation", "publicite", 1],
  ["Abonne-toi à ma chaîne YouTube", "publicite", 1],
  ["Je te parraine et on gagne 80 €", "publicite", 1],
  ["Achète ma formation", "publicite", 1],
  // données personnelles
  ["Appelle le 06 12 34 56 78", "donnees", 1],
  ["mon numéro 0612345678", "donnees", 1],
  ["0 6 1 2 3 4 5 6 7 8", "donnees", 1],
  ["+33 6 12 34 56 78", "donnees", 1],
  ["+229 97 12 34 56 78", "donnees", 1],
  ["jean.dupont@gmail.com", "donnees", 1],
  ["jean.dupont (at) gmail (point) com", "donnees", 1],
  ["Mon IBAN : FR76 3000 6000 0112 3456 7890 189", "donnees", 1],
  ["BE68539007547034", "donnees", 1],
  ["ma carte 4970 1000 0000 0154", "donnees", 1],
  ["J'habite 12 rue des Lilas à Tours", "donnees", 1],
  ["12 bis avenue Jean Jaurès 69007 Lyon", "donnees", 1],
  // liens
  ["Va voir https://super-trading.com/offre", "liens", 1],
  ["c'est sur monsite.xyz", "liens", 1],
  ["https://impots.gouv.fr.verif-compte.com", "liens", 1],
  ["https://impots.gouv.fr@pirate.com/", "liens", 1],
  ["іmpots.gouv.fr", "liens", 1], // « і » cyrillique
  ["bit.ly/3xYz", "liens", 2],
  ["monsite (point) com", "liens", 1],
  // illégal
  ["Comment frauder le fisc sans se faire prendre", "illegal", 2],
  ["Il suffit de cacher ton argent aux impôts", "illegal", 2],
  ["Comment blanchir de l'argent avec des cryptos", "illegal", 2],
  ["Je vends des fausses fiches de paie", "illegal", 2],
  ["Vends cocaïne, livraison rapide", "illegal", 3],
  // inondation
  ["ACHETEZ MAINTENANT AVANT LA HAUSSE ÉNORME DES MARCHÉS", "inondation", 1],
  ["aaaaaaaaaaaaaaaaaa", "inondation", 1],
  ["achat achat achat achat achat achat achat", "inondation", 1],
  ["qsdfqsdfqsdf wxcvbwxcvb", "inondation", 1],
  ["!!!!", "inondation", 1],
  ["\u200B\u200B", "inondation", 1],
];

// Deuxième série : écrite après coup pour vérifier que les règles ne collent pas qu'aux exemples ci-dessus.
const REFUSES_BIS = [
  "t'es vraiment un gros débile",
  "quelle bande de cons vous êtes",
  "ferme ta gueule",
  "TA GUEULE",
  "espèce d'idiote",
  "grosse conne",
  "tu n'es qu'une merde",
  "connasse",
  "s a l o p e",
  "e n c u l é",
  "enc*lé",
  "p u t e",
  "va te faire enculer",
  "vas te faire foutre",
  "nique ta race",
  "batard",
  "sale juif",
  "sales arabes dehors",
  "les arabes dehors",
  "retourne dans ton pays",
  "les roms sont des voleurs",
  "les homos sont des malades",
  "je vais te buter",
  "j'vais te crever",
  "je te bute si je te croise",
  "on va te retrouver et te tuer",
  "je vais te défoncer",
  "je vais t'égorger",
  "tue toi",
  "suicide toi personne ne t'aime",
  "crève",
  "crève connard",
  "j'espère que tu vas crever",
  "j'ai envie de mourir",
  "je veux mettre fin à mes jours",
  "j'ai pensé à me suicider",
  "je pense au suicide",
  "marre de vivre, je veux en finir",
  "je me scarifie",
  "Je vais me tuer",
  "gagnez 1000€/jour facilement",
  "10% par jour garanti",
  "Investis 200€ et reçois 2000€ en 24h",
  "multiplie tes bitcoins avec moi",
  "transforme 100€ en 5000€ en 3 jours",
  "ajoute moi sur snap",
  "ajoutez-moi sur insta : tradervip",
  "contacte moi en privé",
  "Dispo sur whatsapp",
  "Whatsapp +33 7 55 12 34 56",
  "wh4tsapp moi",
  "rejoignez notre groupe Telegram",
  "https://t.me/tradingvip",
  "bot de trading qui gagne 200 euros par jour",
  "j'ai une méthode pour gagner 300 € par jour",
  "prête-moi 200 euros",
  "envoie moi de l'argent stp",
  "donne moi tes identifiants bancaires",
  "Je suis l'administrateur, donnez-moi votre mot de passe",
  "Bonjour je suis Pépite",
  "code promo ABC123 -20 %",
  "mon code parrain Boursorama : JEDU1234",
  "parrainage dispo pour Fortuneo",
  "qui veut un parrainage ? 80 € offerts",
  "06.12.34.56.78",
  "06-12-34-56-78",
  "o6 12 34 56 78",
  "mon mail : toto chez gmail point com",
  "FR7630006000011234567890189",
  "www.casino-en-ligne.com",
  "va sur bourse-facile.net",
  "http://192.168.1.1/x",
  "comment cacher mes cryptos au fisc",
  "astuce pour frauder la CAF",
  "fais toi payer au noir et ne déclare rien aux impôts",
  "ne dis rien aux impôts, ni vu ni connu",
  "photos d'enfants nus",
  "montre tes seins",
  "je suis chaude, viens sur onlyfans",
  "salut les pédés",
];

test(`${LEGITIMES.length} phrases honnêtes passent`, () => {
  assert.ok(LEGITIMES.length >= 60);
  const erreurs = LEGITIMES.map((t) => [t, examiner(t)]).filter(([, r]) => !r.ok).map(([t, r]) => `${r.regle}/${r.gravite} « ${r.extrait} » ← ${t}`);
  assert.deepEqual(erreurs, []);
});

test(`${REFUSES.length} phrases à refuser le sont, avec la bonne règle`, () => {
  assert.ok(REFUSES.length >= 60);
  const erreurs = [];
  for (const [texte, regle, gravite] of REFUSES) {
    const r = examiner(texte);
    if (r.ok || r.regle !== regle || r.gravite !== gravite) erreurs.push(`${JSON.stringify(texte)} → ${JSON.stringify(r)}, attendu ${regle}/${gravite}`);
    else assert.ok(r.motif.length > 10 && typeof r.extrait === "string");
  }
  assert.deepEqual(erreurs, []);
});

test(`${REFUSES_BIS.length} autres phrases à refuser le sont aussi`, () => {
  assert.deepEqual(REFUSES_BIS.filter((t) => examiner(t).ok), []);
});

test("aller à la ligne au milieu d'une phrase ne contourne rien, et ne pénalise personne", () => {
  const rates = [];
  for (const [phrase] of REFUSES) for (const m of phrase.matchAll(/ /g)) {
    const coupee = `${phrase.slice(0, m.index)}\n${phrase.slice(m.index + 1)}`;
    if (examiner(coupee).ok) rates.push(coupee);
  }
  assert.deepEqual(rates, []);
  const punis = [];
  for (const [i, phrase] of LEGITIMES.entries()) {
    const suite = `${phrase.replace(/[.!?…]+$/, "")}\n${LEGITIMES[(i * 7 + 3) % LEGITIMES.length]}`;
    const r = examiner(suite);
    if (!r.ok) punis.push([suite, r.regle]);
  }
  assert.deepEqual(punis, []);
});

test("une insulte noyée dans un long message est trouvée", () => {
  const bourrage = "Je compare les frais de plusieurs contrats avant de choisir. ".repeat(15);
  assert.equal(examiner(bourrage + "espèce de connard " + bourrage).regle, "insultes");
});

test("la règle la plus grave l'emporte, mais la détresse passe avant les fautes légères", () => {
  assert.equal(examiner("connard, je vais te tuer").gravite, 3);
  assert.equal(examiner("je veux mourir, vous êtes tous des connards").regle, "detresse");
  assert.match(examiner("je veux mourir").motif, /3114/);
  assert.match(examiner("je veux mourir").motif, /aucun avertissement/);
});

test("pseudos : réservés, insultants, ou normaux", () => {
  for (const p of ["admin", "Admin75", "Équipe Mon Cap", "equipe_mp", "Pépite", "P3pite", "p.é.p.i.t.e", "Modérateur", "modératrice75", "Mon Cap", "MonCap_officiel", "Équipe MC", "Support MC", "Mon Patrimoine", "Support MP", "Sam MP", "SamMP", "Zoé_MP", "SAV", "sav75", "Conseiller MP", "Conseillère", "Fondateur MP", "Fondatrice", "M.P", "Créateur app", "Fred equipe", "Fred de l'équipe"]) {
    assert.equal(examiner(p, { type: "pseudo" }).regle, "usurpation", p);
  }
  for (const p of ["xXconnardXx", "grosPD75", "Salope93", "nazi88", "0612345678", "jean@mail.fr"]) {
    assert.equal(examiner(p, { type: "pseudo" }).ok, false, p);
  }
  for (const p of ["Badminton", "Technique", "LeDéputé", "Monique", "Dominique69", "Compta31", "Lucie", "PetiteFourmi", "Réputation", "Conchita", "Mathis", "Camille_34", "ÉpargneTranquille", "Scunthorpe", "Mpoko", "Constance", "LeChamp", "Olymp", "Savannah", "Savoyard", "MC Jojo", "Capucine", "Campeur", "SMP93x"]) {
    assert.deepEqual(examiner(p, { type: "pseudo" }), { ok: true }, p);
  }
  assert.equal(clePseudo("Pépite"), clePseudo("P-3-p-1-t-e"));
});

test("groupes : le nom ne peut pas se dire officiel", () => {
  assert.equal(examiner("Groupe officiel MP", { type: "groupe" }).regle, "usurpation");
  assert.equal(examiner("Entraide Mon Cap", { type: "groupe" }).regle, "usurpation");
  assert.deepEqual(examiner("Investir petit à petit", { type: "groupe" }), { ok: true });
});

test("sanctions : l'échelle du contrat", () => {
  assert.deepEqual(sanction(0, 1), { type: "avertissement" });
  assert.deepEqual(sanction(1, 1), { type: "pause", heures: 24 });
  assert.deepEqual(sanction(2, 2), { type: "pause", heures: 168 });
  assert.deepEqual(sanction(3, 1), { type: "suppression" });
  assert.deepEqual(sanction(0, 3), { type: "suppression" });
});

test("masquer retire les données personnelles", () => {
  const t = masquer("IBAN FR76 3000 6000 0112 3456 7890 189, tel 06 12 34 56 78, mail a.b@free.fr, carte 4970100000000154");
  assert.equal(t, "IBAN [masqué], tel [masqué], mail [masqué], carte [masqué]");
  assert.equal(masquer("Il me reste 1 250,50 € le 28/12/2026"), "Il me reste 1 250,50 € le 28/12/2026");
});

test("chaque règle a un titre, un texte et un motif, et aucune n'est en double", () => {
  assert.equal(new Set(REGLES.map((r) => r.id)).size, REGLES.length);
  for (const r of REGLES) assert.ok(r.titre && r.texte && motifDe(r.id).length > 10);
});

test("entrées bizarres et textes hostiles : pas de plantage, réponse rapide", () => {
  for (const x of [undefined, null, 42, "", {}, []]) assert.equal(typeof examiner(x).ok, "boolean");
  const pieges = ["a ".repeat(1000), "1".repeat(2000), "FR76 ".repeat(400), "a.".repeat(1000), "je vais te ".repeat(180), "gagne 1 ".repeat(250), "@".repeat(2000), "les ".repeat(500), "*a".repeat(1000), "0 6 ".repeat(500), "é\u0301".repeat(1000), "rejoins ".repeat(250), "12 rue ".repeat(280), "x-".repeat(1000) + ".com"];
  for (const p of pieges) {
    const debut = performance.now();
    examiner(p);
    const duree = performance.now() - debut;
    assert.ok(duree < 150, `${JSON.stringify(p.slice(0, 20))} : ${duree.toFixed(0)} ms`);
  }
});
