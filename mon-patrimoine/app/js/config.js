// Réglages publics de l'application. Aucun secret ici.
export const CONFIG = {
  version: "1.0.0",
  mail: "contactmonpatrimoine1@gmail.com",
  // Adresse du serveur (communauté, assistant en ligne, vérification d'achat). Vide = ces services restent sur le téléphone.
  serveur: "",
  // Le salon (la communauté). Fermé au lancement : avant d'ouvrir, suivre play-store/ouvrir-le-salon.md, puis true ici et COMMUNAUTE = "oui" sur le serveur.
  communaute: false,
  // « Avec mes chiffres » pour les réponses en ligne du serveur. Fermé tant que l'analyse d'impact (CNIL) n'est pas écrite : play-store/avant-de-vendre.md.
  chiffresEnLigne: false,
  // Cours que le serveur sait donner : "devise", "crypto". Vide = tous les prix sont notés à la main.
  cours: [],
  abonnement: {
    produit: "moncap_patrimoine",
    mensuel: { base: "mensuel", prix: 2.99 },
    annuel: { base: "annuel", prix: 24.99 },
  },
  importsOfferts: 0, // relevés que l’on peut importer sans abonnement
  // Le micro de Pépite : il ouvre la fenêtre d’écoute du téléphone et écrit dans le champ. false l’enlève partout.
  dictee: true,
  // Le livre de Pépite en fichier pour liseuse. Fermé dans la version publique tant que l’éditeur et le numéro ISBN ne sont pas connus : play-store/avant-de-vendre.md.
  livreEnFichier: false,
  paquet: "fr.moncap.app",
};
