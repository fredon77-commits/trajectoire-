// Réglages publics de l'application. Aucun secret ici.
export const CONFIG = {
  version: "1.0.0",
  mail: "contactmonpatrimoine1@gmail.com",
  // Adresse du serveur (communauté, assistant en ligne, vérification d'achat). Vide = ces services restent sur le téléphone.
  serveur: "",
  // Cours que le serveur sait donner : "devise", "crypto". Vide = tous les prix sont notés à la main.
  cours: [],
  abonnement: {
    produit: "moncap_patrimoine",
    mensuel: { base: "mensuel", prix: 4.99 },
    annuel: { base: "annuel", prix: 39.99 },
  },
  importsOfferts: 0, // relevés que l’on peut importer sans abonnement
  paquet: "fr.moncap.app",
};
