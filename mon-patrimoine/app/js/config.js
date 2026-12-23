// Réglages publics de l'application. Aucun secret ici.
export const CONFIG = {
  version: "1.0.0",
  mail: "contactmonpatrimoine1@gmail.com",
  // Adresse du serveur (communauté, assistant en ligne, vérification d'achat). Vide = ces services restent sur le téléphone.
  serveur: "",
  abonnement: {
    produit: "mp_patrimoine",
    mensuel: { base: "mensuel", prix: 4.99 },
    annuel: { base: "annuel", prix: 39.99 },
  },
  paquet: "fr.monpatrimoine.mp",
};
