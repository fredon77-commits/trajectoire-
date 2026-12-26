-- Les preuves que la loi demande au vendeur : l'accord sur les conditions, et les rétractations.
-- Les dates sont des millisecondes (comme Date.now()).

-- Qui a accepté quoi, et quand. L'achat est une empreinte : ni nom, ni mail, ni jeton lisible.
CREATE TABLE accords (
  achat TEXT NOT NULL,                     -- SHA-256 du jeton d'achat Google Play
  version TEXT NOT NULL,                   -- version des conditions acceptées
  texte TEXT,                              -- SHA-256 du texte affiché ce jour-là
  accepte INTEGER NOT NULL,                -- le moment noté par le téléphone
  recu INTEGER NOT NULL,                   -- le moment où le serveur l'a reçu
  fin INTEGER NOT NULL,                    -- dernière fin d'abonnement connue ; effacé cinq ans après
  PRIMARY KEY (achat, version)
) WITHOUT ROWID;
CREATE INDEX accords_fin ON accords (fin);

-- Les personnes qui renoncent à leur contrat dans les 14 jours.
CREATE TABLE retractations (
  reference TEXT PRIMARY KEY,              -- donnée à la personne
  date INTEGER NOT NULL,                   -- le moment de la demande : c'est lui qui compte
  nom TEXT NOT NULL,
  mail TEXT NOT NULL,
  produit TEXT NOT NULL,
  commande TEXT,                           -- numéro GPA, si le téléphone le connaît
  achete INTEGER,                          -- date d'achat, dite par Google ou par le téléphone
  achat TEXT UNIQUE,                       -- SHA-256 du jeton d'achat : un double envoi rend la même référence
  jeton TEXT,                              -- le jeton lui-même, effacé dès que l'argent est rendu
  etat TEXT NOT NULL,                      -- recue (à rembourser), rembourse, verifier (un humain regarde la date)
  rembourse INTEGER,                       -- le moment où Google a accepté le remboursement
  accuse INTEGER,                          -- le moment où l'accusé de réception est parti
  alerte INTEGER,                          -- le moment où l'équipe a été prévenue
  essais INTEGER NOT NULL DEFAULT 0
);
CREATE INDEX retractations_date ON retractations (date);
CREATE INDEX retractations_a_finir ON retractations (date) WHERE accuse IS NULL OR etat = 'recue';
