// Les prix et les loyers en France, d'après l'Insee. Chaque chiffre a été relevé dans la publication définitive, jamais calculé ici.
// novembre : la hausse des prix sur un an, en novembre de chaque année. À chaque nouveau chiffre, on ajoute une ligne et on change « connu ».
export const PRIX = {
  connu: "2026-11", verifie: "2026-12-31", source: "https://www.insee.fr/fr/statistiques/9189458", serie: "https://www.insee.fr/fr/statistiques/4268033",
  novembre: { 2018: 1.9, 2019: 1.0, 2020: 0.2, 2021: 2.8, 2022: 6.2, 2023: 3.5, 2024: 1.3, 2025: 0.9, 2026: 2.8 },
};
// L'indice de référence des loyers (IRL), en métropole : trimestre, valeur, hausse sur un an. C'est lui qui borne la hausse d'un loyer d'habitation, quand le bail la prévoit.
export const LOYERS = {
  source: "https://www.insee.fr/fr/statistiques/9081853", regle: "https://www.service-public.gouv.fr/particuliers/vosdroits/F13723",
  trimestres: [["2025-T3", 145.77, 0.87], ["2025-T4", 145.78, 0.79], ["2026-T1", 146.6, 0.78], ["2026-T2", 148.37, 1.15], ["2026-T3", 148.06, 1.57]],
};
