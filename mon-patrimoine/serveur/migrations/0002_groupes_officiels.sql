-- Les 6 groupes officiels, avec chacun un sujet épinglé qui donne le cadre.
-- Aucun faux membre, aucun faux message : le seul auteur est l'« Équipe Mon Cap », annoncée comme telle.
-- L'empreinte « aucune » ne correspond à aucun jeton : personne ne peut se connecter à ce compte.

INSERT INTO comptes (id, empreinte, pseudo, cle_pseudo, avatar, date)
VALUES ('equipe-moncap', 'aucune', 'Équipe Mon Cap', 'equipemoncap', '1', 1798020000000);

INSERT INTO groupes (id, nom, cle_nom, sujet, couleur, officiel, sujets, dernier, date) VALUES
('budget', 'Budget du quotidien', 'budgetduquotidien', 'Finir le mois, réduire ses charges, s’organiser à deux ou en solo.', '1', 1, 1, 1798020000000, 1798020000000),
('bourse', 'Premiers pas en bourse', 'premierspasenbourse', 'PEA, ETF, frais, patience : comprendre avant d’investir.', '3', 1, 1, 1798020000000, 1798020000000),
('livrets', 'Livrets et assurance-vie', 'livretsetassurancevie', 'Livret A, LEP, LDDS, fonds en euros : l’épargne tranquille.', '4', 1, 1, 1798020000000, 1798020000000),
('immobilier', 'Immobilier et SCPI', 'immobilieretscpi', 'Acheter, louer, emprunter, ou investir dans la pierre à plusieurs.', '6', 1, 1, 1798020000000, 1798020000000),
('crypto', 'Crypto sans se brûler', 'cryptosanssebruler', 'Comprendre, limiter la casse, déclarer correctement.', '8', 1, 1, 1798020000000, 1798020000000),
('impots', 'Impôts et déclarations', 'impotsetdeclarations', 'Cases, abattements, dates : on s’aide à y voir clair.', '2', 1, 1, 1798020000000, 1798020000000);

INSERT INTO sujets (id, groupe, auteur, titre, texte, epingle, date) VALUES
('cadre-budget', 'budget', 'equipe-moncap', 'À lire en premier : le cadre du groupe',
'Ici, on parle du quotidien : loyer, courses, abonnements, imprévus, fins de mois difficiles. Aucune question n’est trop simple et personne ne juge les revenus des autres.

Partage ce qui marche chez toi, avec des montants arrondis si tu veux. Ne donne jamais ton adresse, ton téléphone ni tes numéros de compte.

Si tes dettes te dépassent, les Points conseil budget aident gratuitement partout en France, et la Banque de France reçoit les dossiers de surendettement sans frais.', 1, 1798020000000),
('cadre-bourse', 'bourse', 'equipe-moncap', 'À lire en premier : le cadre du groupe',
'Ici, on apprend ensemble : à quoi sert un PEA, ce qu’est un ETF, comment lire des frais, pourquoi le temps compte plus que le bon moment.

Raconte ton expérience, mais ne dis à personne quoi acheter. Un conseil sur mesure est un métier réglementé, et ce qui te convient peut coûter cher à quelqu’un d’autre. En bourse, on peut perdre de l’argent.

Personne ne peut te garantir un gain : les messages qui le promettent sont refusés. Avant d’ouvrir un compte, vérifie le nom du site sur les listes de l’AMF : amf-france.org.', 1, 1798020000000),
('cadre-livrets', 'livrets', 'equipe-moncap', 'À lire en premier : le cadre du groupe',
'Ici, on parle de l’épargne prudente : livrets, LEP, LDDS, fonds en euros, assurance-vie.

Les taux et les plafonds changent. Quand tu cites un chiffre, donne sa date et, si possible, le lien officiel : service-public.fr ou banque-france.fr. Les messages d’hier ne valent pas toujours pour aujourd’hui.

Pour un choix qui engage beaucoup d’argent ou une succession, un notaire ou un conseiller agréé reste la bonne personne.', 1, 1798020000000),
('cadre-immobilier', 'immobilier', 'equipe-moncap', 'À lire en premier : le cadre du groupe',
'Ici, on parle d’achat, de crédit, de location, de travaux et de SCPI.

Décris ta situation sans donner d’adresse précise ni de nom, y compris ceux de tes locataires ou de ton propriétaire. Les annonces, les programmes à vendre et les liens de parrainage sont refusés.

Une SCPI n’est pas un livret : le capital n’est pas garanti et la revente peut prendre du temps. Pour une question de droit au logement, les ADIL répondent gratuitement : anil.org.', 1, 1798020000000),
('cadre-crypto', 'crypto', 'equipe-moncap', 'À lire en premier : le cadre du groupe',
'Ici, on parle de crypto sans s’enflammer : comment ça marche, ce qu’on risque, comment déclarer. Le cours peut s’effondrer, et on peut tout perdre.

Ne donne jamais ta phrase secrète ni tes clés, à personne, même à quelqu’un qui dit vouloir t’aider. Personne dans l’équipe ne te les demandera.

Les signaux, les robots miracles, les invitations sur une autre messagerie et les promesses de gain sont refusés. Pour vérifier une plateforme, l’AMF tient une liste blanche : amf-france.org.', 1, 1798020000000),
('cadre-impots', 'impots', 'equipe-moncap', 'À lire en premier : le cadre du groupe',
'Ici, on s’aide à comprendre les impôts : quelle case, quel abattement, quelle date.

Les réponses viennent d’autres membres, pas de l’administration. Vérifie toujours sur impots.gouv.fr, ou écris au service des impôts depuis ta messagerie sécurisée : c’est gratuit, et tu gardes une trace de la réponse.

Payer moins en respectant la loi, oui. Cacher des revenus, non : ces messages sont refusés. Ne publie ni ton numéro fiscal ni ton avis d’impôt.', 1, 1798020000000);
