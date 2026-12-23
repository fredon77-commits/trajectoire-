-- Les tables de la communauté. Aucune adresse mail, aucun nom, aucune adresse IP en clair.
-- Les dates sont des millisecondes (comme Date.now()).

CREATE TABLE comptes (
  id TEXT PRIMARY KEY,
  empreinte TEXT NOT NULL UNIQUE,          -- SHA-256 du jeton ; le jeton lui-même n'est jamais stocké
  pseudo TEXT NOT NULL,
  cle_pseudo TEXT NOT NULL UNIQUE,         -- forme simplifiée, pour que « Pépite » et « P3pite » se valent
  avatar TEXT NOT NULL,
  avertissements INTEGER NOT NULL DEFAULT 0,
  pause_jusqua INTEGER,
  a_revoir INTEGER NOT NULL DEFAULT 0,     -- 1 = le pseudo attend le second avis
  essais INTEGER NOT NULL DEFAULT 0,       -- relectures restées sans avis
  achat TEXT,                              -- SHA-256 du jeton d'achat Google Play
  abonne_jusqua INTEGER,
  date INTEGER NOT NULL
);
CREATE INDEX comptes_a_revoir ON comptes (date) WHERE a_revoir = 1;

CREATE TABLE groupes (
  id TEXT PRIMARY KEY,
  nom TEXT NOT NULL,
  cle_nom TEXT NOT NULL UNIQUE,
  sujet TEXT NOT NULL,
  couleur TEXT NOT NULL,
  officiel INTEGER NOT NULL DEFAULT 0,
  createur TEXT,
  membres INTEGER NOT NULL DEFAULT 0,      -- compteurs tenus à jour, pour ne pas tout recompter à chaque lecture
  sujets INTEGER NOT NULL DEFAULT 0,
  dernier INTEGER,
  masque INTEGER NOT NULL DEFAULT 0,
  a_revoir INTEGER NOT NULL DEFAULT 0,
  essais INTEGER NOT NULL DEFAULT 0,
  date INTEGER NOT NULL
);
CREATE INDEX groupes_createur ON groupes (createur);

CREATE TABLE sujets (
  id TEXT PRIMARY KEY,
  groupe TEXT NOT NULL,
  auteur TEXT NOT NULL,
  titre TEXT NOT NULL,
  texte TEXT NOT NULL,
  epingle INTEGER NOT NULL DEFAULT 0,
  reponses INTEGER NOT NULL DEFAULT 0,
  mercis INTEGER NOT NULL DEFAULT 0,
  masque INTEGER NOT NULL DEFAULT 0,       -- 1 = caché en attendant une relecture
  a_revoir INTEGER NOT NULL DEFAULT 0,     -- 1 = le second avis n'a pas encore été rendu
  essais INTEGER NOT NULL DEFAULT 0,
  date INTEGER NOT NULL
);
CREATE INDEX sujets_groupe ON sujets (groupe, epingle, date, id);
CREATE INDEX sujets_auteur ON sujets (auteur, date);
CREATE INDEX sujets_a_revoir ON sujets (date) WHERE a_revoir = 1;

CREATE TABLE reponses (
  id TEXT PRIMARY KEY,
  sujet TEXT NOT NULL,
  auteur TEXT NOT NULL,
  texte TEXT NOT NULL,
  mercis INTEGER NOT NULL DEFAULT 0,
  masque INTEGER NOT NULL DEFAULT 0,
  a_revoir INTEGER NOT NULL DEFAULT 0,
  essais INTEGER NOT NULL DEFAULT 0,
  date INTEGER NOT NULL
);
CREATE INDEX reponses_sujet ON reponses (sujet, date);
CREATE INDEX reponses_auteur ON reponses (auteur, date);
CREATE INDEX reponses_a_revoir ON reponses (date) WHERE a_revoir = 1;

-- Qui a déjà écrit dans quel groupe : c'est ce qui fait le nombre de membres affiché.
CREATE TABLE participations (
  groupe TEXT NOT NULL,
  compte TEXT NOT NULL,
  PRIMARY KEY (groupe, compte)
) WITHOUT ROWID;
CREATE INDEX participations_compte ON participations (compte);

CREATE TABLE mercis (
  type TEXT NOT NULL,                      -- sujet ou reponse
  cible TEXT NOT NULL,
  compte TEXT NOT NULL,
  PRIMARY KEY (type, cible, compte)
) WITHOUT ROWID;
CREATE INDEX mercis_compte ON mercis (compte);

CREATE TABLE signalements (
  type TEXT NOT NULL,                      -- sujet, reponse, compte, groupe ou assistant
  cible TEXT NOT NULL,
  compte TEXT NOT NULL,
  raison TEXT NOT NULL,
  extrait TEXT,
  traite INTEGER NOT NULL DEFAULT 0,
  date INTEGER NOT NULL,
  PRIMARY KEY (type, cible, compte)
) WITHOUT ROWID;
CREATE INDEX signalements_date ON signalements (date);
CREATE INDEX signalements_compte ON signalements (compte);

-- Journal des décisions, gardé 6 mois : il permet à une personne de contester, et à un humain de vérifier.
CREATE TABLE journal (
  reference TEXT PRIMARY KEY,              -- donnée à la personne, à rappeler dans son mail
  compte TEXT NOT NULL,
  pseudo TEXT NOT NULL,
  nature TEXT NOT NULL,                    -- sujet, reponse, groupe ou pseudo
  regle TEXT NOT NULL,
  gravite INTEGER NOT NULL,
  motif TEXT NOT NULL,
  extrait TEXT NOT NULL,                   -- 200 caractères au plus, données personnelles masquées
  empreinte TEXT NOT NULL,                 -- SHA-256 du texte : un double envoi ne compte qu'une fois
  source TEXT NOT NULL,                    -- filtre, ia ou relecture
  sanction TEXT NOT NULL,
  issue TEXT,                              -- rempli à la main après une contestation
  date INTEGER NOT NULL
);
CREATE INDEX journal_compte ON journal (compte, date);
CREATE INDEX journal_date ON journal (date);

-- Jetons des profils supprimés par la modération.
CREATE TABLE bannis (
  empreinte TEXT PRIMARY KEY,
  cle_pseudo TEXT NOT NULL,                -- le pseudo d'un profil supprimé ne se reprend pas tout de suite
  reference TEXT NOT NULL,
  date INTEGER NOT NULL
) WITHOUT ROWID;

-- Compteurs de débit. Pour une adresse IP, la clé est une empreinte salée, effacée en moins de 24 h.
CREATE TABLE limites (
  cle TEXT PRIMARY KEY,
  fin INTEGER NOT NULL,
  compteur INTEGER NOT NULL
) WITHOUT ROWID;
