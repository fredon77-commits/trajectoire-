// Hors ligne : tout le code est gardé sur l'appareil. Changer VERSION à chaque mise en ligne.
// app/lib (lecteur de PDF, 1,8 Mo) n'est pas dans la liste : il est gardé au premier PDF ouvert ; app/donnees (recherche d'actifs, 1,3 Mo), à la première recherche. tests/import-lecture.test.js vérifie la liste.
const VERSION = "moncap-1.0.0";
const F = ["./", "index.html", "manifest.webmanifest", "css/app.css", "css/patrimoine.css", "css/pepite.css", "fonts/gabarito.woff2", "fonts/figtree.woff2", "img/logo.svg", "img/icone-192.png", ...["confidentialite", "conditions", "regles-communaute", "supprimer-mon-compte", "sources"].map((x) => `legal/${x}.html`),
  ...["config", "demo", "demo-patrimoine", "essai", "etat", "icones", "main", "pepite", "ui", "pepite/nombres", "pepite/mots", "pepite/dialogue", "pepite/comprendre", "pepite/actions", "pepite/idees", "calculs/budget", "calculs/classement", "calculs/constats", "calculs/fiche", "calculs/import", "calculs/mouvements", "calculs/patrimoine", "calculs/performance", "calculs/rapprocher", "calculs/repartition", "calculs/simulations", "calculs/surete", "contenu/classes", "contenu/faq", "contenu/marchands", "contenu/plateformes", "contenu/taux",
    ...["balises", "banques", "classeur", "csv", "mots", "nombres", "pdf", "portefeuille", "structures", "tableau", "texte"].map((x) => `calculs/lecture/${x}`),
    "ecrans/abonnement", "ecrans/aide", "ecrans/chat", "ecrans/communaute", "ecrans/etapes", "ecrans/graphes", "ecrans/importer", "ecrans/importer-lignes", "ecrans/intro", "ecrans/legal", "ecrans/mois", "ecrans/patrimoine", "ecrans/recherche", "ecrans/portefeuille", "ecrans/periodes", "ecrans/actif", "ecrans/pepite-accueil", "ecrans/placer", "ecrans/plan", "ecrans/plus", "ecrans/simuler", "ecrans/verrou",
    "services/achats", "services/api", "services/assistant", "services/cerveau", "services/catalogue", "services/fichiers", "services/moderation", "services/natif", "services/oreille", "services/rappels", "services/verrou", "services/voix"].map((x) => `js/${x}.js`)];
self.addEventListener("install", (e) => e.waitUntil(caches.open(VERSION).then((c) => c.addAll(F)).then(() => self.skipWaiting())));
self.addEventListener("activate", (e) => e.waitUntil(caches.keys().then((L) => Promise.all(L.filter((k) => /^(mp|moncap)-/.test(k) && k !== VERSION).map((k) => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener("fetch", (e) => {
  const u = new URL(e.request.url); if (e.request.method !== "GET" || u.origin !== location.origin) return;
  e.respondWith(caches.open(VERSION).then((c) => c.match(e.request, { ignoreSearch: true }).then((r) => r || fetch(e.request).then((n) => { if (n.ok && /\/(lib|donnees)\//.test(u.pathname)) c.put(e.request, n.clone()).catch(() => {}); return n; }))));
});
