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
    mensuel: { base: "mensuel", prix: 2.99 },
    annuel: { base: "annuel", prix: 24.99 },
  },
  importsOfferts: 0, // relevés que l’on peut importer sans abonnement
  // Le vocal (dicter, parler avec Pépite, « Hey Pépite », réponses à voix haute). Mis de côté le 25/12/2026 : Pépite répond à l’écrit, tout de suite.
  // Pour le remettre : true ici, et -Pvocal=oui à la fabrication Android (play-store/fabriquer.md).
  vocal: false,
  paquet: "fr.moncap.app",
};
