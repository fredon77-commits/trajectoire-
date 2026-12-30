// Les textes de la page « Mes impôts » : les dates, les oublis fréquents, les phrases de prudence. Rien n'est calculé ici.
// Dates de 2026 : relevées sur impots.gouv.fr. Dates de 2027 : pas encore annoncées, sauf l'envoi des documents fiscaux ; elles sont dites « probables ».
export const RELU = "2026-12-30", CASES_DE = 2026; // l'année de la déclaration dont viennent les cases
export const OUVRIR = "https://www.impots.gouv.fr/accueil", SIMULATEUR = "https://simulateur-ir-ifi.impots.gouv.fr/calcul_impot/2026/index.htm";

/** La campagne d'une année : [date ou null, quand, quoi, précision, sûre]. Les dates servent à savoir ce qui est passé. */
export const CALENDRIER = {
  2026: [
    ["2026-04-09", "9 avril", "La déclaration ouvre en ligne", "Elle est déjà remplie en partie. Tu la relis, tu complètes.", true],
    ["2026-05-19", "19 mai", "Fin de la déclaration papier", "", true],
    ["2026-05-21", "21 mai", "Fin en ligne, départements 01 à 19", "Et si tu vis hors de France.", true],
    ["2026-05-28", "28 mai", "Fin en ligne, départements 20 à 54", "La Corse est dans ce groupe.", true],
    ["2026-06-04", "4 juin", "Fin en ligne, départements 55 à 976", "", true],
    ["2026-07-31", "24 au 31 juillet", "Ton avis d’impôt arrive", "Un remboursement arrive à peu près en même temps.", true],
    ["2026-09-25", "25 septembre", "Le reste à payer est prélevé", "En une fois jusqu’à 300 €. Au-dessus, en quatre fois : septembre, octobre, novembre, décembre.", true],
    ["2026-11-30", "30 novembre", "Dernier jour pour corriger en ligne", "Après, une réclamation reste possible dans ton espace, jusqu’au 31 décembre 2028.", true],
  ],
  2027: [
    ["2027-01-15", "Mi-janvier", "Une avance sur certains crédits d’impôt", "60 % de ce que tu avais eu l’été d’avant, pour la garde ou l’emploi à domicile.", true],
    ["2027-02-15", "15 février au plus tard", "Les banques envoient leur document fiscal", "Range-le : il sert à remplir tes cases.", true],
    ["2027-04-08", "Vers le 8 avril", "La déclaration ouvre en ligne", "Elle est déjà remplie en partie. Tu la relis, tu complètes.", false],
    ["2027-05-18", "Vers le 18 mai", "Fin de la déclaration papier", "", false],
    ["2027-05-20", "Vers le 20 mai", "Fin en ligne, départements 01 à 19", "Et si tu vis hors de France.", false],
    ["2027-05-27", "Vers le 27 mai", "Fin en ligne, départements 20 à 54", "La Corse est dans ce groupe.", false],
    ["2027-06-03", "Vers le 3 juin", "Fin en ligne, départements 55 à 976", "", false],
    ["2027-07-31", "Fin juillet", "Ton avis d’impôt arrive", "Un remboursement arrive à peu près en même temps.", false],
    ["2027-09-27", "Fin septembre", "Le reste à payer est prélevé", "En une fois jusqu’à 300 €. Au-dessus, en quatre fois, jusqu’en décembre.", false],
  ],
};
export const SANS_DATE = "Les dates seront annoncées au printemps de l’année de la déclaration.", PROBABLE = "Probable, à confirmer. Ces dates ressemblent à celles de 2026 : les vraies seront annoncées au printemps.";

/** Les oublis fréquents. pour(X) : ce qu'il faut avoir pour être concerné (X : placementsDe, F : profil). de : 2 = seulement avec le patrimoine. */
export const OUBLIS = [
  { id: "relire", t: "Relire la déclaration déjà remplie", d: "Un oubli dedans reste ta responsabilité. Compare chaque case avec tes papiers.", tous: true },
  { id: "dix", t: "Ne pas retirer les abattements soi-même", d: "Les 10 % des salaires, les 30 % des loyers vides, les 50 % du meublé : le calcul officiel les enlève tout seul.", tous: true },
  { id: "etranger", t: "Un compte ouvert hors de France", d: "Un IBAN qui ne commence pas par FR se déclare chaque année, même vide : formulaire 3916. L’amende va jusqu’à 1 500 € par compte oublié.", pour: (X, E) => E.fiscal?.etranger !== false },
  { id: "garde", t: "La garde d’un enfant ou l’aide à la maison", d: "La moitié de ce que tu paies peut te revenir, dans une limite. Il faut l’avoir écrit dans la déclaration.", pour: (X, E, P) => P.enfants + P.alternes > 0 },
  { id: "vente", de: 2, t: "L’impôt d’une vente n’est pas déjà payé", d: "Pour des titres ou des cryptos, rien n’est retenu le jour de la vente. L’impôt arrive en septembre, l’année d’après.", pour: (X) => X.ventes || X.crypto.ventes },
  { id: "pertes", de: 2, t: "Déclarer aussi ses pertes", d: "Une perte sur des titres se garde dix ans et réduit tes gains suivants, si tu l’as écrite en 3VH.", pour: (X) => X.gains < 0 },
  { id: "2ck", de: 2, t: "La case 2CK restée vide", d: "Elle dit que ta banque a déjà pris 12,8 % sur tes dividendes et intérêts. Vide, tu paierais deux fois.", pour: (X) => X.dividendes || X.interets },
  { id: "brut", de: 2, t: "Écrire le net au lieu du brut", d: "Pour un dividende, la case attend le montant avant impôt, pas ce qui est arrivé sur ton compte.", pour: (X) => X.dividendes || X.interets },
  { id: "bourse-monde", de: 2, t: "Des dividendes venus d’un autre pays", d: "Une partie est souvent retenue là-bas. Le formulaire 2047 évite de la payer deux fois.", pour: (X) => X.dividendes },
  { id: "av", de: 2, t: "Assurance vie : seulement les gains", d: "La case attend la part de gain du retrait, pas la somme reçue. Le relevé de ton assureur la donne.", pour: (X) => X.contrats.some((c) => c.genre === "assurance") },
  { id: "crypto", de: 2, t: "Un compte crypto hors de France", d: "Un formulaire 3916 bis par plateforme, même sans aucune vente. L’amende va jusqu’à 750 € par compte oublié.", pour: (X, E) => E.actifs.some((a) => ["bitcoin", "ethereum", "stablecoin", "altcoin", "staking"].includes(a.classe)) },
  { id: "cryptogain", de: 2, t: "Crypto : un seul calcul pour tout", d: "Le gain se calcule sur l’ensemble de tes cryptos. Payer un achat en crypto compte comme une vente.", pour: (X) => X.crypto.ventes },
  { id: "meuble", de: 2, t: "Vide ou meublé : pas la même case", d: "Un logement vide va en 4BE. Un meublé loué longtemps va en 5NI, l’ancienne case 5ND n’est plus la bonne.", pour: (X) => X.loyers.length || X.meubles || X.tourisme },
  { id: "per", de: 2, t: "Un versement sur un PER", d: "Il compte pour l’année où il arrive, en 6NS ou 6NT. À deux, chaque personne a sa case.", pour: (X, E) => E.actifs.some((a) => a.classe === "per") },
];

export const COMPARE = (ou) => (ou === "ta situation" ? "D’après ta situation. Regarde si c’est déjà rempli sur impots.gouv.fr." : `D’après ce que tu as noté. Compare avec ${ou} et avec ce qui est déjà rempli sur impots.gouv.fr. Si c’est différent, cherche pourquoi avant de valider.`);
export const RECOPIE = (ou) => `Recopie ce que ${/^(?:tes|les) /.test(ou) ? "disent" : "dit"} ${ou}.`;
/** « à recopier du document fiscal », jamais « de le ». */
export const deOu = (ou) => (ou.startsWith("le ") ? `du ${ou.slice(3)}` : ou.startsWith("les ") ? `des ${ou.slice(4)}` : `de ${ou}`);
export const CASES_CHANGENT = `Cases de la déclaration ${CASES_DE}. Elles peuvent changer au printemps.`;
export const MOINS_HAUT = "Pas compté ici : une activité à ton compte, une pension alimentaire, des dons, des revenus de l’étranger, un handicap. Avec eux, ton impôt réel peut être différent.";
export const A_TON_COMPTE = "Tu travailles à ton compte ? Je ne sais pas encore calculer cet impôt-là : le simulateur officiel, dans l’onglet « Dates », le fait.";
export const NE_NOTE_PAS = "Ne note pas ici ton état de santé, tes dons ou ton syndicat.";
