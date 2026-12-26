// Ce que Pépite a raté pendant les essais simulés, et d'autres façons de le dire. Tout est inventé.
// foyer | phrase / phrase suivante / >bouton => ce qui est écrit (armee-aide.js). « * » : la phrase d'origine. « # » : le raté.
export const CAS = `
# 1a. une liste où tout se mélange : rien ne se perd
* mois | courses 300, restaurant 60, essence 0, transport 0, autres dépenses 120, salaire 1720 pas encore arrivé, matelas 150 => budget Courses 300 + budget Restaurant 60 + budget Essence 0 + budget Transport 0 + budget Autres dépenses 120 + Salaire 1720 + matelas 150
mois | courses 280 restaurant 45 essence 90 matelas 250 => budget Courses 280 + budget Restaurant 45 + budget Essence 90 + matelas 250
mois | matelas 300, courses 350, salaire 1650 pas encore recu => matelas 300 + budget Courses 350 + Salaire 1650
mois | salaire 1900 pas encore tombé, caf 180, courses 310, resto 0 => Salaire 1900 + CAF 180 + budget Courses 310 + budget Restaurant 0
mois | loyer 620, courses 300, salaire 1720, matelas 100 => Loyer 620 + budget Courses 300 + Salaire 1720 + matelas 100
mois | essence 60 courses 420 autres depenses 80 et matelas 150 => budget Essence 60 + budget Courses 420 + budget Autres dépenses 80 + matelas 150
mois | mon matelas 180 euros, les courses 260, le resto 30 et ma paye 1810 elle est pas arrivée => matelas 180 + budget Courses 260 + budget Restaurant 30 + Salaire 1810
mois | courses 300, restaurant 60, salaire 1720 déjà arrivé, matelas 150 => budget Courses 300 + budget Restaurant 60 + Salaire 1720 arrivé + matelas 150
mois | internet 32, mutuelle 51, courses 380, essence 0, matelas 120 => Internet 32 + Mutuelle 51 + budget Courses 380 + budget Essence 0 + matelas 120
budget | courses 250, resto 40, essence 70, salaire 1600 pas encore arrivé => budget Courses 250 + budget Restaurant 40 + budget Essence 70 + Salaire 1600

# 1b. le compte d'abord, puis une liste
* pro | sur le perso loyer 820 électricité 70 internet 30 => charge Loyer 820 à venir @cp + charge Électricité 70 à venir @cp + charge Internet 30 à venir @cp
pro | sur le pro loyer 540 assurance 210 téléphone 40 => charge Loyer 540 à venir @cq + charge Assurance 210 à venir @cq + charge Téléphone 40 à venir @cq
pro | sur le compte perso loyer 700, eau 25, mutuelle 48 => charge Loyer 700 à venir @cp + charge Eau 25 à venir @cp + charge Mutuelle 48 à venir @cp
pro | loyer 820 électricité 70 internet 30, tout sur le perso => charge Loyer 820 à venir @cp + charge Électricité 70 à venir @cp + charge Internet 30 à venir @cp
pro | loyer 820 électricité 70 internet 30 sur le perso => ?Loyer.*quel compte
pro | coté perso loyer 650 gaz 45 internet 25 => charge Loyer 650 à venir @cp + charge Gaz 45 à venir @cp + charge Internet 25 à venir @cp
pro | avec le compte pro : internet 35 téléphone 20 et assurance 90 => charge Internet 35 à venir @cq + charge Téléphone 20 à venir @cq + charge Assurance 90 à venir @cq
pro | sur le perso le loyer 820 euros l'électricité 70 euros et internet 30 euros => charge Loyer 820 à venir @cp + charge Électricité 70 à venir @cp + charge Internet 30 à venir @cp
joint | sur le joint internet 35 mutuelle 60 électricité 95 => Internet 35 + charge Mutuelle 60 à venir @cj + Électricité, gaz 95
joint | sur le compte de karim téléphone 20 et salle de sport 30 => charge Téléphone 20 à venir @cn + charge Sport 30 à venir @cn
pro | sur le perso loyer 820 électricité 70 internet 30, et sur le pro téléphone 40 => charge Loyer 820 à venir @cp + charge Électricité 70 à venir @cp + charge Internet 30 à venir @cp + charge Téléphone 40 à venir @cq

# 1c. la paye reçue, puis les dépenses
* poches | jai recu ma paye 3650, carrefour 212, essence 70, cinema 24 / >Autres dépenses => Salaire arrivé + payé 212 Courses + payé 70 Essence + payé 24 Autres dépenses
mois | j'ai reçu mon salaire 1800, courses 64, essence 50 => Salaire arrivé + payé 64 Courses + payé 50 Essence
mois | paye reçue 1750, lidl 48,20, resto 32 => Salaire 1750 arrivé + payé 48.2 Courses + payé 32 Restaurant
mois | jai touché ma paye 1790 et jai payé 55 de courses et 40 d'essence => Salaire 1790 arrivé + payé 55 Courses + payé 40 Essence
mois | salaire arrivé 1800, leclerc 88, essence 62,50 => Salaire arrivé + payé 88 Courses + payé 62.5 Essence
mois | carrefour 71, essence 45 et jai recu la caf 200 => payé 71 Courses + payé 45 Essence + CAF arrivé
mois | ma paie est tombée 1822, auchan 93, resto 27 => Salaire 1822 arrivé + payé 93 Courses + payé 27 Restaurant
mois | reçu la caf 215, courses 40 => CAF 215 arrivé + payé 40 Courses
mois | on a recu la pension 300, intermarché 61,30, macdo 14 => Pension arrivé + payé 61.3 Courses + payé 14 Restaurant
mois | jai eu ma paye 1800 puis lidl 35 puis gasoil 60 => Salaire arrivé + payé 35 Courses + payé 60 Essence

# 1d. la même, avec un dividende
* poches | jai recu ma paye 3650, carrefour 212, essence 70, cinema 24 et 31,50 de dividende total sur le pea / >Autres dépenses => Salaire arrivé + payé 212 Courses + payé 70 Essence + payé 24 Autres dépenses + PEA (montant global) 1271.5
poches | jai recu ma paye 3650 et 31,50 de dividende sur le pea => Salaire arrivé + PEA (montant global) 1271.5
poches | salaire arrivé 3650, courses 80 et 12 euros de dividende sur mon pea => Salaire arrivé + payé 80 Courses + PEA (montant global) 1252
poches | 20 de dividendes sur le pea, courses 45, essence 60 => PEA (montant global) 1260 + payé 45 Courses + payé 60 Essence
poches | recu 14,20 de dividende air liquide sur le pea et la paye 3650 => PEA (montant global) 1254.2 + Salaire arrivé
poches | paye recue 3700, 31,50 de dividende total sur le pea, resto 42 => Salaire 3700 arrivé + PEA (montant global) 1271.5 + payé 42 Restaurant
poches | dividende de 9 euros sur le pea et carrefour 51 => PEA (montant global) 1249 + payé 51 Courses
poches | jai touché 25 de dividende sur mon pea, la caf 200 est arrivée => PEA (montant global) 1265 + CAF arrivé
poches | ma paye 3650 est arrivée, jai mis 100 sur le livret a et payé 212 a carrefour => Salaire arrivé + Livret A 3100 + versé 100 Livret A + payé 212 Courses

# 1e. le bon compte, dit à sa façon
* joint | j'ai payé 60 euros de courses sur mon compte => payé 60 Courses @cc
* joint | j'ai payé 60 euros de courses avec ma carte à moi => payé 60 Courses @cc
* joint | la secu m'a remboursé 42 euros sur mon compte => revenu Remboursement Secu 42 arrivé @cc une fois
* joint | 230 de courses sur le joint et 60 avec ma carte => payé 230 Courses @cj + payé 60 Courses @cc
joint | 35 euros de resto avec ma carte => payé 35 Restaurant @cc
joint | jai pris 50 d'essence sur mon compte à moi => payé 50 Essence @cc
joint | payé 18 euros de courses avec ma cb perso => payé 18 Courses @cc
joint | courses 44 payées sur mon compte perso => payé 44 Courses @cc
joint | la mutuelle ma remboursé 18 euros sur mon compte => revenu Remboursement Mutuelle 18 arrivé @cc une fois
joint | j'ai payé 60 de courses de ma poche => payé 60 Courses @cc
joint | g payé 25 de resto avec mon compte => payé 25 Restaurant @cc
joint | j'ai payé 90 d'essence avec la carte du joint => payé 90 Essence @cj
joint | 70 de courses avec ma carte et 40 d'essence sur le compte commun => payé 70 Courses @cc + payé 40 Essence @cj
joint | karim a payé 30 de courses avec sa carte => payé 30 Courses @cn
joint | j'ai payé 60 euros de courses sur le compte de karim => payé 60 Courses @cn

# 1f. le versement prévu est parti
* poches | les 50 euros du PEA sont partis => PEA (montant global) 1290 + versé 50 PEA (montant global)
* poches | les 50 euros du LEP sont partis => LEP 7650 + versé 50 LEP
* poches | les 50 euros du livret A sont partis => Livret A 3050 + versé 50 Livret A
* poches | les 100 euros de l'assurance vie sont partis => Assurance vie 10100 + versé 100 Assurance vie
* poches | le virement de 100 sur le livret A est passé => Livret A 3100 + versé 100 Livret A
poches | le virement de 80 euros sur le PEA est fait => PEA (montant global) 1320 + versé 80 PEA (montant global)
poches | mes 150 du lep sont passés => LEP 7750 + versé 150 LEP
poches | les 60 du pea c'est parti => PEA (montant global) 1300 + versé 60 PEA (montant global)
poches | le prelevement de 100 pour l'assurance vie est passé => Assurance vie 10100 + versé 100 Assurance vie
poches | virement de 200 vers le livret a passé => Livret A 3200 + versé 200 Livret A
poches | 50 euros sont partis sur le pea => PEA (montant global) 1290 + versé 50 PEA (montant global)
poches | le versement de 75 sur mon lep est parti ce matin => LEP 7675 + versé 75 LEP
poches | ca y est les 100 du livret a sont virés => Livret A 3100 + versé 100 Livret A
poches | je mets 50 euros tous les mois sur mon PEA / oui / les 50 euros du PEA sont partis => charge PEA (épargne) 50 passée + PEA (montant global) 1290

# 1g. une monnaie étrangère, puis sa valeur en euros
* nu | jai un compte en suisse avec 14000 francs suisses / 15050 euros => actif compte-courant « Compte en Suisse » 15050
nu | j'ai 14000 francs suisses sur un compte en suisse / ça fait 15050 euros => actif compte-courant « Compte en Suisse » 15050
nu | jai un compte en tunisie avec 5000 dinars / 1500 => actif compte-courant « Compte en Tunisie » 1500
nu | j'ai un compte en angleterre avec 3000 livres sterling / environ 3500 euros => actif compte-courant « Compte en Angleterre » 3500
nu | jai un compte au maroc avec 40000 dirhams / 3700 euros => actif compte-courant « Compte au Maroc » 3700
nu | jai 2000 francs suisses en liquide / 2150 euros => actif especes « Espèces » 2150
nu | mon compte suisse 14000 chf / 15050 => actif compte-courant « Compte en Suisse » 15050
nu | jai un compte en suisse avec 14000 francs suisses / je sais pas => rien
nu | jai un compte en suisse avec 14000 francs suisses / quinze mille euros => actif compte-courant « Compte en Suisse » 15000

# 2a. salaire arrivé, et autre chose
* poches | salaire arrivé et 2000 sur le LEP => ?LEP
* poches | salaire arrivé et 2000 sur le LEP / >De l’argent ajouté => Salaire arrivé + LEP 9600 + versé 2000 LEP
* mois | salaire arrivé, le loyer de la maison aussi, toutes les charges sont passées => Salaire arrivé + Loyer passée + Internet passée + Électricité, gaz passée + Mutuelle passée + Crédit immobilier passée
* mois | payé 190 de courses, 70 de gazole, toutes les charges sont passées => payé 190 Courses + payé 70 Essence + Loyer passée + Internet passée + Électricité, gaz passée + Mutuelle passée + Crédit immobilier passée
* mois | 2330 sur le compte, la paye est arrivée et le crédit de la maison est passé => solde 2330 + Salaire arrivé + Crédit immobilier passée
mois | la caf est arrivée et le loyer est passé => CAF arrivé + Loyer passée
mois | la paye est tombée, internet aussi est passé => Salaire arrivé + Internet passée
mois | j'ai 1450 sur le compte et la paye est arrivée => solde 1450 + Salaire arrivé
mois | loyer passé, mutuelle passée, salaire arrivé => Loyer passée + Mutuelle passée + Salaire arrivé
mois | toutes les charges sont passées et la paye est arrivée => Loyer passée + Internet passée + Électricité, gaz passée + Mutuelle passée + Crédit immobilier passée + Salaire arrivé
mois | jai payé 40 de courses, le loyer est passé et la caf est tombée => payé 40 Courses + Loyer passée + CAF arrivé
mois | le credit de la maison est passé, il me reste 1310 sur le compte => Crédit immobilier passée + solde 1310
poches | la paye est arrivée et j'ai mis 200 sur le LEP => Salaire arrivé + LEP 7800 + versé 200 LEP
mois | la paye est arrivée mais pas la caf => Salaire arrivé
mois | salaire arrivé, le loyer pas encore, lidl 32 => Salaire arrivé + payé 32 Courses

# 2b. plusieurs arrivées d'un coup
* mois | jai eu mon salaire, la caf et la pension 360 euros => Salaire arrivé + CAF arrivé + Pension 360 arrivé
mois | j'ai reçu la caf, la pension et mon salaire 1780 => CAF arrivé + Pension arrivé + Salaire 1780 arrivé
mois | la caf et la paye sont arrivées => CAF arrivé + Salaire arrivé
mois | jai touché la caf 210 et la pension => CAF 210 arrivé + Pension arrivé
mois | salaire, caf et pension sont tombés => Salaire arrivé + CAF arrivé + Pension arrivé
mois | on a eu le salaire 1810 et la caf => Salaire 1810 arrivé + CAF arrivé
mois | recu mon salaire et la pension 310 => Salaire arrivé + Pension 310 arrivé
mois | la pension 280 et la caf 190 sont arrivées => Pension 280 arrivé + CAF 190 arrivé
mois | jai eu la pension 305 euros la caf 200 euros et ma paye => Pension 305 arrivé + CAF arrivé + Salaire arrivé

# 2c. la bourse d'études n'est pas la Bourse
* etu | bourse arrivée et salaire 402 reçu => Bourse d’études arrivé + Salaire 402 arrivé
etu | la bourse est arrivée => Bourse d’études arrivé
etu | ma bourse est tombée => Bourse d’études arrivé
etu | bourse tombée 467 => Bourse d’études arrivé
etu | jai reçu ma bourse et mon salaire 395 => Bourse d’études arrivé + Salaire 395 arrivé
etu | ma bourse est pas encore arrivée => rien
etu | jai eu la bourse 467 et 25 de courses => Bourse d’études arrivé + payé 25 Courses
etu | la bourse du crous est arrivée => Bourse d’études arrivé
etu | salaire recu 402 et la bourse aussi => Salaire 402 arrivé + Bourse d’études arrivé
etu | bourse 480 arrivée ce matin => Bourse d’études 480 arrivé

# 3a. le prix d'achat inconnu
* poches | je connais pas le prix d'achat de mon assurance vie j'ai que le total du courrier => rien && :Pas grave
poches | je connais plus le prix d'achat de mon pea => rien && :Pas grave
poches | je sais pas combien j'ai payé mon assurance vie, j'ai que la valeur => rien && :Pas grave
poches | jai pas le prix d'achat du PEA jai juste le total => rien && :Pas grave
poches | je me souviens plus du prix d'achat => rien && :Pas grave
poches | on me demande un prix d'achat je l'ai pas => rien && :Pas grave
poches | je ne connais que le montant total sur le relevé, pas le prix d'achat => rien && :Pas grave
poches | c'est obligé le prix d'achat ? je l'ai plus => rien && :Pas grave
poches | mon courrier dit juste le total de l'assurance vie, pas ce que j'ai payé => rien && :Pas grave

# 3b. le crédit compté ou pas
* mois | et mon crédit de la maison il est compté ? => rien && :mensualité.*(?:reste à rembourser|reste dû)
poches | et mon crédit de la maison il est compté ? => rien && :mensualité.*patrimoine
poches | le crédit de la maison est compté dans mon patrimoine ? => rien && :mensualité.*patrimoine
poches | est ce que mon credit immobilier est pris en compte => rien && :mensualité.*patrimoine
poches | tu comptes mon crédit maison ? => rien && :mensualité.*patrimoine
poches | mon credit il est compté ou pas => rien && :mensualité.*patrimoine
poches | le crédit immo est déduit de mon patrimoine ? => rien && :moins ce qu’il te reste à rembourser
poches | et le pret de la maison tu l'as compté ? => rien && :mensualité.*patrimoine
poches | ce que je dois à la banque pour la maison c'est compté ? => rien && :mensualité.*patrimoine
poches | mon emprunt immobilier il est compté dedans ? => rien && :mensualité.*patrimoine

# 3c. « payé » en tête : c'est fait
* mois | payé courses 51,20 et chaussures sécurité 78 / >Autres dépenses => payé 51.2 Courses + payé 78 Autres dépenses
mois | payé courses 48 et essence 60 => payé 48 Courses + payé 60 Essence
mois | payé resto 22 => payé 22 Restaurant
mois | payer courses 51,20 et essence 78 => payé 51.2 Courses + payé 78 Essence
mois | paye courses 30 et resto 25 => payé 30 Courses + payé 25 Restaurant
mois | réglé courses 74 et essence 55 => payé 74 Courses + payé 55 Essence
mois | acheté courses 33,10 et essence 20 => payé 33.1 Courses + payé 20 Essence
mois | payé 51,20 courses 78 essence => payé 51.2 Courses + payé 78 Essence
mois | payé hier courses 41 et resto 19 => payé 41 Courses HIER + payé 19 Restaurant HIER
mois | déjà payé courses 27 et essence 45 => payé 27 Courses + payé 45 Essence

# 3d. « dépensé » le dit
* mois | dépensé courses 48 kebab 9 => payé 48 Courses + payé 9 Restaurant
mois | depensé 48 courses 9 kebab => payé 48 Courses + payé 9 Restaurant
mois | dépensé courses 48 => payé 48 Courses
mois | jai depensé courses 52 et essence 40 => payé 52 Courses + payé 40 Essence
mois | claqué 25 au resto et 30 en courses => payé 25 Restaurant + payé 30 Courses
mois | dépenser courses 48 kebab 9 => payé 48 Courses + payé 9 Restaurant
mois | aujourd'hui dépensé essence 50 resto 18,50 => payé 50 Essence + payé 18.5 Restaurant
mois | sorti 40 de courses et 12 de kebab => payé 40 Courses + payé 12 Restaurant
mois | dépensé : courses 61, essence 30, kebab 8 => payé 61 Courses + payé 30 Essence + payé 8 Restaurant

# 3e. des dépenses, dont une sans poste
* mois | kebab 9,50, essence 20 et 45 euros de baskets => ?payé
* mois | kebab 9,50, essence 20 et 45 euros de baskets / >Déjà payé / >Autres dépenses => payé 9.5 Restaurant + payé 20 Essence + payé 45 Autres dépenses
mois | essence 20, kebab 9,50 => payé 20 Essence + payé 9.5 Restaurant
mois | pizza 14, essence 30 et 12 de pain => ?payé
mois | essence 40 et 25 euros de courses / >Déjà payé => payé 40 Essence + payé 25 Courses
mois | 45 euros de baskets, essence 20 et kebab 9,50 / >Déjà payé / >Autres dépenses => payé 45 Autres dépenses + payé 20 Essence + payé 9.5 Restaurant
mois | courses 33 et essence 50 / >Déjà payé => payé 33 Courses + payé 50 Essence
mois | resto 28, courses 60 et essence 35 / >Déjà payé => payé 28 Restaurant + payé 60 Courses + payé 35 Essence
mois | kebab 9,50 et essence 20 et j'ai 45 euros de baskets => ?payé
mois | macdo 11 essence 25 courses 38 / >Déjà payé => payé 11 Restaurant + payé 25 Essence + payé 38 Courses
mois | essence 20 / >Déjà payé => payé 20 Essence

# 3f. un poste partagé entre deux comptes
* joint | les courses c'est 750 sur le joint et 150 sur mon compte => budget Courses 900 (cj 750, cc 150)
joint | courses 750 sur le joint et 150 sur mon compte => budget Courses 900 (cj 750, cc 150)
joint | pour les courses 600 sur le joint et 200 sur mon compte => budget Courses 800 (cj 600, cc 200)
joint | les courses c'est 500 sur le commun et 100 sur le compte de karim => budget Courses 600 (cj 500, cn 100)
joint | budget courses 900 : 750 sur le joint et 150 sur mon compte => budget Courses 900 (cj 750, cc 150)
joint | l'essence c'est 100 sur mon compte et 80 sur le joint => budget Essence 180 (cc 100, cj 80)
joint | les restos c'est 60 sur le joint et 40 sur mon compte => budget Restaurant 100 (cj 60, cc 40)
joint | mes courses c est 750 euros sur le compte joint et 150 euros sur le mien => budget Courses 900 (cj 750, cc 150)
joint | les courses 750 sur le joint, 150 sur mon compte par mois => budget Courses 900 (cj 750, cc 150)

# 3g. enlever une dépense notée
* mois | j'ai payé 12 euros de pain / j'ai payé 12 euros de pain / vous l'avez noté deux fois, enlevez-en un => payé 12 Courses
* mois | j'ai payé 12 euros de pain / supprimer une dépense de pain => rien
* mois | j'ai payé 12 euros de pain / enlève les 12 euros de pain => rien
mois | j'ai payé 12 euros de pain / supprime le pain => rien
mois | j'ai payé 12 euros de pain / enleve la dépense de pain => rien
mois | j'ai payé 9 euros de kebab / j'ai payé 30 de courses / retire les 9 euros de kebab => payé 30 Courses
mois | j'ai payé 30 de courses / j'ai payé 9 de kebab / supprimer une dépense de kebab => payé 30 Courses
mois | j'ai payé 12 euros de pain / j'ai payé 12 euros de pain / c'est en double enlève un => payé 12 Courses
mois | j'ai payé 20 d'essence / j'ai payé 20 d'essence / tu l'as mis deux fois enleve le => payé 20 Essence
mois | j'ai payé 20 d'essence / j'ai payé 20 d'essence / y en a une en trop => payé 20 Essence
mois | j'ai payé 15 de resto / efface les 15 euros du resto => rien
mois | j'ai payé 15 de resto / supprimer la depense resto => rien
mois | j'ai payé 12 euros de pain / enlève 12 euros de pain => rien

# 3h. le bon compte, après coup
* joint | j'ai payé 60 euros de courses / non c'était sur mon compte => payé 60 Courses @cc
joint | j'ai payé 60 euros de courses / c'était sur mon compte => payé 60 Courses @cc
joint | j'ai payé 60 euros de courses / non sur mon compte => payé 60 Courses @cc
joint | j'ai payé 60 euros de courses / c'était avec ma carte => payé 60 Courses @cc
joint | j'ai payé 60 euros de courses / non c'est sur le compte de karim => payé 60 Courses @cn
joint | j'ai payé 60 euros de courses / en fait c'était avec ma carte à moi => payé 60 Courses @cc
joint | j'ai payé 45 de resto / pas le joint, mon compte => payé 45 Restaurant @cc
joint | j'ai payé 45 de resto avec ma carte / non c'était sur le joint => payé 45 Restaurant @cj
joint | j'ai payé 60 euros de courses / nan c etait mon compte a moi => payé 60 Courses @cc
joint | j'ai payé 60 euros de courses / ah non je l'ai payé avec mon compte => payé 60 Courses @cc

# 3i. le virement proposé est fait
* joint | qui doit virer quoi ? / karim a fait son virement => rien && :la somme et les deux comptes
* joint | c'est fait karim a viré 800 sur le joint => virement 800 cn>cj
joint | j'ai fait mon virement => rien && :la somme et les deux comptes
* joint | le virement de karim est fait => rien && :la somme et les deux comptes
joint | karim a fait son virement de 200 => virement 200 cn>cj
joint | c'est bon karim a mis 300 sur le joint => virement 300 cn>cj
joint | ça y est karim a fait le virement de 250 euros => virement 250 cn>cj
joint | mon virement est fait => rien && :la somme et les deux comptes
joint | j'ai fait le virement vers le joint => rien && :la somme et les deux comptes
joint | le virement est fait => rien && :la somme et les deux comptes
joint | c'est fait j'ai viré 170 sur le joint => virement 170 cc>cj
joint | mon virement de 120 sur le joint est passé => virement 120 cc>cj
joint | karim a viré 800 euros sur le compte joint c'est fait => virement 800 cn>cj

# 3j. comment noter un virement entre ses comptes
* joint | comment on fait pour un virement entre nos comptes ? => rien && :vir[ée]
joint | comment je note un virement entre deux comptes => rien && :vir[ée]
joint | comment faire un virement entre nos deux comptes => rien && :vir[ée]
joint | je fais comment pour noter un virement vers le compte joint ? => rien && :vir[ée]
joint | un virement entre mes comptes ça se note comment => rien && :vir[ée]
joint | comment dire que j'ai viré de l'argent sur le joint => rien && :vir[ée]
joint | ou je mets les virements entre nos comptes ? => rien && :vir[ée]
joint | on fait comment quand on vire du compte de karim au joint => rien && :vir[ée]
joint | coment on fait pour un virment entre nos compte => rien && :vir[ée]

# 3k. un virement de tous les mois, d'un de ses comptes à l'autre
* pro | je me verse 1800 du pro sur le perso tous les mois => rien && :(?:chaque mois|tous les mois).*j’ai viré
pro | tous les mois je me vire 1800 du pro au perso => rien && :j’ai viré
pro | je me verse 1500 par mois du compte pro sur le perso => rien && :j’ai viré
pro | chaque mois je passe 1200 du pro vers le perso => rien && :j’ai viré
pro | je me fais un virement de 1800 du pro au perso chaque mois => rien && :j’ai viré
pro | je vire 2000 euros du pro sur mon perso tous les mois => rien && :j’ai viré
joint | karim verse 800 sur le joint tous les mois => rien && :j’ai viré|a viré
joint | je mets 600 sur le compte joint tous les mois => rien && :j’ai viré
joint | tous les mois je verse 700 de mon compte sur le joint => rien && :j’ai viré
pro | je me suis versé 1800 du pro sur le perso => virement 1800 cq>cp

# 4a. le jour de la paye
* mois | je suis payé le 5 => Salaire j5
* mois | je suis payée le 5 du mois => Salaire j5
* mois | ma paye tombe le 28 => Salaire j28
* mois | mon salaire arrive le 2 => Salaire j2
mois | je suis payer le 5 => Salaire j5
mois | on me paye le 30 => Salaire j30
mois | je touche ma paye le 10 => Salaire j10
mois | jsuis payé le 27 de chaque mois => Salaire j27
mois | la paye c'est le 28 => Salaire j28
mois | je suis payé tous les 5 du mois => Salaire j5
mois | la caf tombe le 6 => CAF j6
mois | mon salaire est versé le 3 => Salaire j3
mois | ma paie arrive toujours le 29 => Salaire j29
interim | je suis payé le 12 => Paye intérim j12

# 4b. une ligne qui change
* mois | mon loyer il augmente 432 maintenant => ?Loyer.*nouveau montant
* mois | le loyer passe à 605 => Loyer 605
* mois | la paye elle est venue => Salaire arrivé
* mois | deuxième paye ce mois 402 euros 15 => ?arrivé
mois | mon loyer a augmenté 645 maintenant => Loyer 645
mois | le loyer il est à 612 maintenant => Loyer 612
mois | maintenant le loyer c'est 630 => Loyer 630
mois | la mutuelle augmente 54 euros => Mutuelle 54
mois | la mutuelle elle passe a 53,20 => Mutuelle 53.2
mois | internet il a augmenté c'est 34 maintenant => Internet 34
mois | mon loyer a baissé 580 maintenant => Loyer 580
mois | la caf elle est venue => CAF arrivé
mois | ma paye est venue ce matin => Salaire arrivé
mois | la pension elle est là => Pension arrivé
mois | une deuxième paye de 402,15 est arrivée => revenu Deuxième paye 402.15 arrivé une fois
mois | jai eu une 2eme paye ce mois 310 euros => revenu Deuxième paye 310 arrivé une fois

# 4c. ce que ça vaut
* nu | ma voiture vaut 8500 => actif voiture « Voiture » 8500
* nu | j'ai une voiture à 8500 => actif voiture « Voiture » 8500
* nu | jai un tracteur qui vaut 42000 euros => actif materiel « Tracteur » 42000
* nu | jai 18 hectares de terre ça vaut 126000 euros => actif foret « 18 hectares de terre » 126000
* nu | ma maison en location vaut 180000 et j'en ai la moitié => actif locatif « Maison en location » 90000 && :moitié
nu | mon tracteur vaut 38000 => actif materiel « Tracteur » 38000
nu | jai une moto qui vaut 3200 => actif moto « Moto » 3200
nu | la voiture vaut dans les 6000 euros => actif voiture « Voiture » 6000
nu | j'ai un camping car a 25000 => actif bateau « Camping car » 25000
nu | mes terres valent 90000 euros => actif foret « Terres » 90000
nu | un terrain de 1200 m2 qui vaut 45000 euros => actif terrain « Terrain » 45000
nu | on a un bateau qui vaut 15000 => actif bateau « Bateau » 15000
nu | jai une vieille 2cv elle vaut 9000 euros => actif voiture « Voiture » 9000
nu | l'appartement que je loue vaut 120000 et j'en possède la moitié => actif locatif « Appartement en location » 60000 && :moitié
nu | ma bagnole vaut 4000 balles => actif voiture « Voiture » 4000
nu | j'ai la moitié d'une maison en location qui vaut 200000 => actif locatif « Maison en location » 100000 && :moitié
nu | jai des bijoux ca vaut 2500 euros => actif bijoux « Bijoux » 2500

# 4d. la participation
* poches | j'ai eu 900 de participation sur mon PEE => PEE 2900
poches | 900 de participation sur le pee => PEE 2900
poches | jai recu ma participation 750 euros sur mon PEE => PEE 2750
poches | l'intéressement 600 est arrivé sur mon pee => PEE 2600
poches | ma boite m'a versé 1200 d'interessement sur le PEE => PEE 3200
poches | participation 900 euros mise sur le PEE => PEE 2900
poches | j'ai eu un abondement de 300 sur mon pee => PEE 2300
poches | jai placé ma participation de 900 sur le pee => PEE 2900
poches | la participation 850 a été versée sur mon pee => PEE 2850

# 4e. une charge payée plus cher que prévu
* mois | ce mois ci je paye l'urssaf en vrai 1900 => charge Urssaf 1900 à venir une fois
mois | ce mois ci je paye le loyer 640 en vrai => Loyer 640
mois | en vrai l'électricité c'est 95 ce mois ci => Électricité, gaz 95
mois | ce mois-ci l'urssaf c'est 1900 => charge Urssaf 1900 à venir une fois
mois | ce mois ci je paie 1900 d'urssaf => charge Urssaf 1900 à venir une fois
mois | en vrai ce mois ci je paye la mutuelle 52 => Mutuelle 52
mois | je paye l'urssaf 1900 ce mois ci => charge Urssaf 1900 à venir une fois
mois | ce mois je paye internet 31 en fait => Internet 31
mois | jpaye l'urssaf 1900 ce mois en vrai => charge Urssaf 1900 à venir une fois

# 5a. ce qu'elle possède : noté, sans question
* nu | j'ai 300 euros de bitcoin (sur binance) => actif bitcoin « Bitcoin » 300
* nu | j'ai 300 euros de bitcoin (sur binance) / mon livret a 6400 et mon LEP 7200 => actif bitcoin « Bitcoin » 300 + actif livret-a « Livret A » 6400 + actif lep « LEP » 7200
nu | jai 300 euros en bitcoin sur binance => actif bitcoin « Bitcoin » 300
nu | j'ai pour 500 euros d'ethereum => actif ethereum « Ethereum » 500
nu | 250 euros de bitcoin sur coinbase => actif bitcoin « Bitcoin » 250
nu | jai un peu de bitcoin 150 euros => actif bitcoin « Bitcoin » 150
nu | bitcoin 300 et ethereum 200 => actif bitcoin « Bitcoin » 300 + actif ethereum « Ethereum » 200
nu | je possede 1000 euros de bitcoin => actif bitcoin « Bitcoin » 1000
nu | mon bitcoin vaut 320 euros => actif bitcoin « Bitcoin » 320
nu | mon livret a 6400 et mon LEP 7200 => actif livret-a « Livret A » 6400 + actif lep « LEP » 7200
nu | j'ai 300 euros de bitcoin / j'ai 6400 sur le livret a => actif bitcoin « Bitcoin » 300 + actif livret-a « Livret A » 6400

# 5b. une autre phrase fait tomber la question
* mois | 15 euros de tabac / j'ai payé 40 de courses => payé 40 Courses && !tabac.*\\?
mois | 112 euros de pain / le loyer est passé => Loyer passée && !pain.*\\?
mois | 112 euros de pain / la paye est arrivée => Salaire arrivé && !pain.*\\?
mois | 45 euros de baskets / j'ai payé 20 d'essence => payé 20 Essence && !baskets.*\\?
joint | 230 de courses / karim a viré 800 sur le joint => virement 800 cn>cj && !230.*\\?
poches | 45 euros de baskets / j'ai versé 100 sur le livret A => Livret A 3100 + versé 100 Livret A && !baskets.*\\?
mois | 112 euros de pain / combien il me reste ? / j'ai payé 40 de courses => payé 40 Courses && !pain.*\\?
mois | 112 euros de pain / j'ai 1450 sur mon compte => solde 1450 && !pain.*\\?
mois | j'ai reçu 80 de tante lucie / le loyer est passé / la caf est arrivée => Loyer passée + CAF arrivé + revenu Tante lucie 80 arrivé une fois

# 5c. « non, j'ai ajouté 200 »
* poches | 2000 sur mon lep / non j'ai ajouté 200 => LEP 7800 + versé 200 LEP
poches | mon lep 2000 / non j'ai ajouté 200 => LEP 7800 + versé 200 LEP
poches | livret a 500 / non j'ai versé 100 => Livret A 3100 + versé 100 Livret A
poches | mon livret a est à 500 / non j'ai mis 500 en plus => Livret A 3500 + versé 500 Livret A
poches | mon lep est à 2000 / non c'est 200 que j'ai ajouté => LEP 7800 + versé 200 LEP
poches | mon livret a est à 400 / non j'ai rajouté 400 => Livret A 3400 + versé 400 Livret A
poches | mon lep est à 300 / nan jai ajouter 300 => LEP 7900 + versé 300 LEP
poches | mon assurance vie est à 150 / non j'ai versé 150 dessus => Assurance vie 10150 + versé 150 Assurance vie
poches | mon lep est à 2000 / non j'ai retiré 200 => LEP 7400 + revenu Retrait LEP 200 arrivé JAUJ une fois

# 5d. un seul revenu a ce nom : c'est lui
* interim | j'ai reçu 498,75 de l'intérim pas 512 => Paye intérim 498.75 arrivé
* interim | j'ai reçu 462 euros 30 paye intérim => Paye intérim 462.3 arrivé
interim | l'intérim m'a versé 480 => Paye intérim 480 arrivé
interim | paye interim reçue 501,20 => Paye intérim 501.2 arrivé
interim | intérim 470 arrivé => Paye intérim 470 arrivé
interim | j'ai touché 455 de l'interim => Paye intérim 455 arrivé
interim | ma paye d'intérim est tombée 499 => Paye intérim 499 arrivé
interim | jai recu la paye de l'intérim 512 => Paye intérim arrivé
interim | reçu 498,75 paye intérim au lieu de 512 => Paye intérim 498.75 arrivé
interim | j'ai été payé 498,75 par l'intérim => Paye intérim 498.75 arrivé

# 6a. « tombé 1690 » : le montant, et c'est arrivé
* mois | salaire tombé 1690 cette fois => Salaire 1690 arrivé
* mois | la paye est tombée 1650 => Salaire 1650 arrivé
* mois | salaire arrivé 1720 => Salaire 1720 arrivé
* mois | la caf est tombée 340 => CAF 340 arrivé
mois | la caf 215 est tombée => CAF 215 arrivé
mois | paye tombée 1733,40 ce matin => Salaire 1733.4 arrivé
mois | ma paye est là 1702 => Salaire 1702 arrivé
mois | salaire recu 1688 ce mois ci => Salaire 1688 arrivé
mois | la pension est arrivée 312 euros => Pension 312 arrivé
mois | cette fois la paye c'est 1690 et elle est arrivée => Salaire 1690 arrivé
mois | jai recu 1690 de salaire cette fois => Salaire 1690 arrivé
mois | la paye est rentrée 1745 => Salaire 1745 arrivé

# 6b. « payé » dit après le nom
* mois | courses payé 41 30 => payé 41.3 Courses
mois | courses payé 41,30 => payé 41.3 Courses
mois | essence payée 52 => payé 52 Essence
mois | resto payé 23 90 => payé 23.9 Restaurant
mois | courses 41 30 payé => payé 41.3 Courses
mois | courses payées 87,34 hier => payé 87.34 Courses HIER
mois | kebab payé 9 => payé 9 Restaurant
mois | courses réglé 36 => payé 36 Courses
mois | plein payé 61 => payé 61 Essence
mois | essence c'est payé 40 => payé 40 Essence

# 6c. « non 16 » corrige la dernière dépense, une seule question reste
* mois | courses 41 / j'ai payé 60 euros d'essence / non 16 euros => payé 16 Essence + payé 41 Courses
mois | j'ai payé 60 euros d'essence / non 16 euros => payé 16 Essence
mois | j'ai payé 60 d'essence / non 16 => payé 16 Essence
mois | j'ai payé 60 de courses / non seize euros => payé 16 Courses
mois | 12 euros de pain / j'ai payé 60 d'essence / non 16 => payé 12 Courses + payé 16 Essence
mois | 45 euros de baskets / j'ai payé 30 de courses / non 13 euros => payé 13 Courses && !baskets.*baskets
mois | j'ai payé 60 euros de resto / pardon 16 => payé 16 Restaurant
mois | j'ai payé 60 euros de resto / non c'est 16 => payé 16 Restaurant
mois | j'ai payé 50 de courses / non pas 50, 15 => payé 15 Courses

# 6d. une dépense racontée après une petite phrase
* mois | J'ai oublié de vous dire, j'ai mis 45 euros d'essence jeudi dernier => payé 45 Essence JEUDI
mois | j'ai oublié de te dire j'ai payé 30 de courses hier => payé 30 Courses HIER
mois | ah oui j'oubliais, 22 de resto hier => payé 22 Restaurant HIER
mois | au fait j'ai mis 50 d'essence => payé 50 Essence
mois | j'avais oublié, j'ai payé 18 euros de courses => payé 18 Courses
mois | je t'ai pas dit j'ai pris 40 d'essence hier => payé 40 Essence HIER
mois | j'ai mis 45 euros d'essence jeudi dernier => payé 45 Essence JEUDI
mois | jeudi dernier j'ai mis 45 euros d'essence => payé 45 Essence JEUDI
mois | pendant que j'y pense j'ai payé 12 euros au kebab => payé 12 Restaurant
mois | j'ai oublié de noter 27 euros de courses => payé 27 Courses

# 6e. prélevé deux fois, débité en trop
* mois | edf ma prélevé 2 fois => ?Électricité|deux fois
* mois | jai été débitée 78 euros en trop pour lelectricité => ?Électricité|en trop && rien
mois | la mutuelle m'a prélevé deux fois => ?Mutuelle|deux fois
mois | edf m'a débité deux fois ce mois ci => ?Électricité|deux fois
mois | on m'a prélevé 2 fois internet => ?Internet|deux fois
mois | la mutuelle est passée deux fois => ?Mutuelle|deux fois
mois | j'ai été prélevé 48 euros en trop par la mutuelle => ?Mutuelle|en trop && rien
mois | edf m'a pris 30 euros en trop => ?Électricité|en trop && rien
mois | on m'a débité 25 euros de trop pour internet => ?Internet|en trop && rien
mois | jai été débité deux fois du loyer => ?Loyer|deux fois
mois | edf ma prélevé 2 fois / >Oui => Électricité, gaz passée + charge Électricité, gaz (2e prélèvement) 80 passée une fois

# 6f. déjà payé, une fois pour toutes
* mois | 12 euros de pain / >Déjà payé / 8 euros de fromage => payé 12 Courses + payé 8 Courses
mois | 12 euros de pain / déjà payé / 25 euros de courses => payé 12 Courses + payé 25 Courses
mois | kebab 9 / >Déjà payé / essence 40 => payé 9 Restaurant + payé 40 Essence
mois | 30 de courses / >Déjà payé / 12 euros de pain / resto 18 => payé 30 Courses + payé 12 Courses + payé 18 Restaurant
mois | 12 euros de pain / c'est payé / 8 euros de fromage => payé 12 Courses + payé 8 Courses
mois | courses 41 et essence 20 / >Déjà payé / kebab 9 => payé 41 Courses + payé 20 Essence + payé 9 Restaurant
mois | 12 euros de pain / >Déjà payé / loyer 610 => payé 12 Courses + Loyer 610
mois | 12 euros de pain / >Déjà payé / mes courses par mois c'est 350 => payé 12 Courses + budget Courses 350
mois | 12 euros de pain / >Déjà payé / 8 euros de fromage / 5 euros de pain => payé 12 Courses + payé 8 Courses + payé 5 Courses

# 6g. « non pas encore », à « c'est déjà arrivé ? »
* mois | prime 250 / non pas encore => revenu Prime 250 à venir une fois
mois | prime 250 / pas encore => revenu Prime 250 à venir une fois
mois | prime 250 / non pas encore elle arrive la semaine prochaine => revenu Prime 250 à venir une fois
mois | prime 250 / nan toujours pas => revenu Prime 250 à venir une fois
mois | prime 250 / non elle est pas arrivée => revenu Prime 250 à venir une fois
mois | prime 250 / pas encore non => revenu Prime 250 à venir une fois
mois | prime 250 / oui c'est arrivé => revenu Prime 250 arrivé une fois
mois | mon salaire 1690 est arrivé / non pas encore => Salaire 1690
mois | la paye est arrivée / non pas encore => rien

# 7a. « reçu » dit un revenu, quel que soit le nom
* etapes | mcdo 386 déjà reçus => revenu Mcdo 386 arrivé
etapes | macdo 412 deja recu => revenu Macdo 412 arrivé
etapes | reçu 386 de mcdo => revenu Mcdo 386 arrivé
etapes | carrefour 640 reçu => revenu Carrefour 640 arrivé
etapes | j'ai déjà reçu 386 euros de mcdo => revenu Mcdo 386 arrivé
etapes | burger king 720 déjà reçu => revenu Burger king 720 arrivé
etapes | leclerc 510 euros, déjà touché => revenu Leclerc 510 arrivé
etapes | auchan m'a versé 480 => revenu Auchan 480 arrivé
mois | jai recu 386 de mcdo => revenu Mcdo 386 arrivé

# 7b. une paye déjà arrivée ne s'efface jamais toute seule
* paye | jai recu ma paye 835 => ?deuxième paye, ou tu corriges && rien
paye | ma paye est tombée 835 => ?deuxième paye, ou tu corriges
paye | salaire arrivé 912 => ?deuxième paye, ou tu corriges
paye | j'ai touché mon salaire 1200 euros => ?deuxième paye, ou tu corriges
paye | paye reçue 640,50 => ?deuxième paye, ou tu corriges
paye | jai recu ma paye 835 / >Une deuxième => revenu Deuxième paye 835 arrivé une fois
paye | jai recu ma paye 835 / >Je corrige => Salaire 835
paye | corrige ma paye c'est 1850 => Salaire 1850
paye | j'ai reçu ma paye 1810 et 40 de courses => ?deuxième paye, ou tu corriges

# 7c. deux fois la même ligne
* double | j'ai une ligne en double ? => :Pain.*12.*2 fois
double | j'ai mis deux fois le pain => :Pain.*12.*2 fois
double | il y a un doublon dans mes dépenses => :Pain.*12
double | est ce que j'ai des doublons => :Pain.*12
double | le pain est en double => :Pain.*12
double | jai noté 2 fois la meme chose => :Pain.*12
double | supprime le doublon => retiré 12 Courses
double | enlève le pain en double => retiré 12 Courses
double | le pain est compté deux fois enlève en un => retiré 12 Courses

# 7d. d'où vient ce qui reste
* mois | comment tu calcules mon reste ? => :revenus.*charges.*dépenses prévues
* mois | D'où vient le chiffre de 1398 euros ? => :revenus.*charges.*dépenses prévues
mois | d ou sort ce chiffre => :revenus.*charges.*dépenses prévues
mois | comment tu trouves ce qui me reste => :revenus.*charges.*dépenses prévues
mois | explique moi le calcul du reste => :revenus.*charges.*dépenses prévues
mois | c'est quoi le calcul de fin de mois ? => :revenus.*charges.*dépenses prévues
mois | pourquoi il me reste ça ? => :revenus.*charges.*dépenses prévues
mois | je comprends pas d'où vient le reste => :revenus.*charges.*dépenses prévues
mois | détaille moi ce qu'il me restera => :revenus.*charges.*dépenses prévues
budget | tu calcules comment ce qu'il me reste ? => :revenus.*charges.*dépenses prévues

# 7e. un revenu ne fait jamais changer de parcours
* etu | bourse arrivée => Bourse d’études arrivé && !parcours
etu | ma bourse est tombée => Bourse d’études arrivé && !parcours
etu | la bourse est arrivée => Bourse d’études arrivé && !parcours
etu | bourse reçue => Bourse d’études arrivé && !parcours
etu | j'ai recu ma bourse 467 => Bourse d’études arrivé && !parcours
budget | bourse 467 => !parcours
budget | la bourse du crous est arrivée 467 => revenu Bourse d’études 467 arrivé && !parcours
budget | j'ai touché 45 euros d'intérêts => !parcours
etu | bourse 467 et salaire 380 arrivés => Bourse d’études arrivé + Salaire arrivé && !parcours

# 7f. un rangement appris reste appris
* mois | starbucks 6 euros payé / >Restaurant / starbucks 7 euros payé => payé 6 Restaurant + payé 7 Restaurant
mois | payé 12 chez zeeman / >Autres dépenses / payé 9 chez zeeman => payé 12 Autres dépenses + payé 9 Autres dépenses
mois | starbucks 6 payé / >Restaurant / j'ai pris un starbucks à 5,50 => payé 6 Restaurant + payé 5.5 Restaurant
mois | starbucks 6 payé / >Restaurant / j'ai payé 8 euros au starbucks => payé 6 Restaurant + payé 8 Restaurant
mois | gifi 14 payé / >Autres dépenses / gifi 22,90 payé => payé 14 Autres dépenses + payé 22.9 Autres dépenses
mois | j'ai payé 30 à la jardinerie / >Autres dépenses / jardinerie 18 payé => payé 30 Autres dépenses + payé 18 Autres dépenses
mois | bricorama 25 payé / >Autres dépenses / payé 12 à bricorama => payé 25 Autres dépenses + payé 12 Autres dépenses
mois | starbucks 6 payé / >Restaurant / Starbuks 7 payé => payé 6 Restaurant + payé 7 Restaurant

# 7g. le nom d'un compte à elle est compris
* dubois | j'ai viré 50 euros de bnp vers revolut => virement 50 bn>rv && !Pas compris
dubois | viré 80 de bnp a revolut => virement 80 bn>rv && !Pas compris
dubois | jai viré 120 de la bnp sur revolut => virement 120 bn>rv && !Pas compris
dubois | j'ai transféré 30 euros depuis revolut vers bnp => virement 30 rv>bn && !Pas compris
dubois | j'ai passé 40 de revolut à bnp => virement 40 rv>bn && !Pas compris
dubois | courses 41 payé avec revolut => payé 41 Courses @rv && !Pas compris
dubois | j'ai payé 22 de resto sur bnp => payé 22 Restaurant @bn && !Pas compris
dubois | il me reste 410 sur revolut => solde @rv 410 && !Pas compris

# 8a. un revenu reçu s'ajoute
* paye | encore une paye 298 euros 75 vendredi => revenu Deuxième paye 298.75 arrivé une fois
* paye | vendredi j'ai touché 298 euros 75 nouvelle mission => revenu Deuxième paye 298.75 arrivé une fois
paye | j'ai eu une deuxième paye de 410 => revenu Deuxième paye 410 arrivé une fois
paye | encore une paye de 215 euros => revenu Deuxième paye 215 arrivé une fois
paye | une autre paye 330 est arrivée => revenu Deuxième paye 330 arrivé une fois
paye | jai recu une nouvelle paye 512,40 => revenu Deuxième paye 512.4 arrivé une fois
paye | 2eme paye recue 298 => revenu Deuxième paye 298 arrivé une fois
paye | jai aussi recu une paye de 180 => revenu Deuxième paye 180 arrivé une fois
paye | encore une paye tombée 298 => revenu Deuxième paye 298 arrivé une fois
paye | encore une paye 298 / encore une paye 145 => revenu Deuxième paye 298 arrivé une fois + revenu Troisième paye 145 arrivé une fois

# 8b. monsieur, M., Mr : la même personne
* dubois | j'ai reçu 96 de monsieur Dubois et 260,10 de madame Cohen => M. Dubois arrivé + Mme Cohen arrivé
dubois | monsieur dubois 96 reçu => M. Dubois arrivé
dubois | mr dubois m'a payé 96 euros => M. Dubois arrivé
dubois | madame cohen a payé 260,10 => Mme Cohen arrivé
dubois | mme cohen 260,10 recu et mr dubois 96 recu => M. Dubois arrivé + Mme Cohen arrivé
dubois | jai recu 260,10 de mme cohen => Mme Cohen arrivé
dubois | m. dubois est arrivé => M. Dubois arrivé
dubois | madame Cohen m'a versé 260,10 et monsieur Dubois 96 => M. Dubois arrivé + Mme Cohen arrivé
dubois | dubois m'a payé 96 => M. Dubois arrivé

# 8c. « sur X » à la fin ne vaut que pour la dernière ligne
* dubois | loyer 745,50 le 5, électricité 62,18 le 8, internet 29,99 le 20 sur revolut => ?quel compte
dubois | loyer 745,50 le 5, électricité 62,18 le 8, internet 29,99 le 20, tout sur revolut => charge Loyer 745.5 à venir j5 @rv + charge Électricité 62.18 à venir j8 @rv + charge Internet 29.99 à venir j20 @rv
dubois | loyer 600, internet 30, les deux sur bnp => charge Loyer 600 à venir @bn + charge Internet 30 à venir @bn
dubois | loyer 700 sur bnp et internet 25 sur revolut => charge Loyer 700 à venir @bn + charge Internet 25 à venir @rv
dubois | loyer 700, électricité 60, internet 25, les trois sur revolut => charge Loyer 700 à venir @rv + charge Électricité 60 à venir @rv + charge Internet 25 à venir @rv
dubois | loyer 700 et internet 25 tout ça sur bnp => charge Loyer 700 à venir @bn + charge Internet 25 à venir @bn
dubois | internet 25 sur revolut, loyer 700 sur bnp => charge Internet 25 à venir @rv + charge Loyer 700 à venir @bn
dubois | loyer 700 sur revolut / oui / non, le loyer c'est sur BNP => charge Loyer 700 à venir @bn
dubois | mutuelle 40 et téléphone 15 sur revolut => ?quel compte

# 8d. un client qui paye est un revenu
* dubois | monsieur Dubois a payé 96 => M. Dubois arrivé
* dubois | madame Martin me paye 184,60 le 5 => revenu Madame Martin 184.6 à venir j5 @bn une fois
* etapes | madame Martin 184 euros 60 monsieur Dubois 96 => revenu Madame Martin 184.6 à venir + revenu Monsieur Dubois 96 à venir
dubois | mme leroy m'a payé 75 euros => revenu Mme Leroy 75 arrivé @bn une fois
dubois | monsieur petit m'a versé 120 => revenu Monsieur Petit 120 arrivé @bn une fois
dubois | j'ai été payé 88 par madame roux => revenu Madame Roux 88 arrivé @bn une fois
dubois | mr garnier me doit 60 il me paye le 12 => revenu Mr Garnier 60 à venir j12 @bn une fois
etapes | m. henry 210 euros mme faure 95 => revenu M. Henry 210 à venir + revenu Mme Faure 95 à venir
etapes | madame Blanc 140 déjà reçu => revenu Madame Blanc 140 arrivé
dubois | mme cohen a enfin réglé 260,10 => Mme Cohen arrivé

# 8e. deux fois la même somme
* mois | 8 euros de commission, deux fois / >Déjà payé / >Autres dépenses => payé 16 Autres dépenses
mois | j'ai payé 8 euros de commission deux fois / >Autres dépenses => payé 16 Autres dépenses
mois | deux fois 8 euros de commission payé / >Autres dépenses => payé 16 Autres dépenses
mois | payé 12 euros de courses 2 fois => payé 24 Courses
mois | j'ai payé 20 de frais / >Autres dépenses / j'ai payé 20 de frais => ?déjà noté.*en plus
mois | j'ai payé 20 de frais / >Autres dépenses / encore 20 de frais => payé 20 Autres dépenses + payé 20 Autres dépenses
mois | j'ai payé 5 de parking trois fois / >Autres dépenses => payé 15 Autres dépenses
mois | j'ai mis 30 d'essence deux fois => payé 60 Essence

# 8f. payé, pour une charge qui existe : elle est cochée
* mois | internet payé => Internet passée
mois | j'ai payé internet 25 => Internet passée
mois | jai payé la mutuelle => Mutuelle passée
mois | mutuelle 48 payé => Mutuelle passée
mois | j'ai payé mon loyer => Loyer passée
mois | le crédit de la maison est payé => Crédit immobilier passée
mois | électricité payée => Électricité, gaz passée
mois | jai réglé internet hier => Internet passée

# 8g. à combien elle sera un jour donné
* mois | je serai à combien le 27 ? => :le 27
mois | il me restera combien le 20 => :le 20
mois | combien j'aurai le 15 ? => :le 15
mois | je serai a combien le 10 => :le 10
mois | ça fera combien sur mon compte le 28 => :le 28
mois | jaurai combien le 25 => :le 25
mois | au 20 il me reste combien => :le 20
mois | combien sur mon compte le 12 => :le 12

# 8h. le découvert autorisé ne rassure jamais
* mois | mon découvert autorisé c'est 400 euros => !Ça reste dans && rien
mois | j'ai 400 de découvert autorisé => !Ça reste dans && rien
mois | j'ai droit à 300 euros de découvert => !Ça reste dans && rien
mois | découvert autorisé 500 => !Ça reste dans && rien
mois | ma banque m'autorise 200 de découvert => !Ça reste dans && rien
mois | je suis à découvert de combien avec 400 autorisés => !Ça reste dans && rien
mois | mon decouvert autorise est de 800 => !Ça reste dans && rien
mois | est ce que je dépasse mon découvert de 400 ? => !Ça reste dans && rien

# 9a. un remboursement de tous les mois est une charge
* mois | remboursement parents 400 tous les mois => charge Remboursement parents 400 à venir
mois | je rembourse mes parents 400 par mois => charge Remboursement parents 400 à venir
mois | remboursement prêt papa 150 chaque mois => charge Remboursement prêt papa 150 à venir
mois | rembourser ma soeur 50 euros tous les mois => charge Remboursement soeur 50 à venir
mois | je rembourse 80 euros par mois à mon frère => charge Remboursement frère 80 à venir
mois | tous les mois je rends 100 à ma mère => charge Remboursement mère 100 à venir
mois | remboursement voiture parents 200 mensuel => charge Remboursement voiture parents 200 à venir
mois | remboursement ami 60/mois => charge Remboursement ami 60 à venir

# 9b. un livret garde son vrai nom
* nu | Mon livret A 3200 => actif livret-a « Livret A » 3200
nu | j'ai 3200 sur mon livret a => actif livret-a « Livret A » 3200
nu | livret a : 5400 euros => actif livret-a « Livret A » 5400
nu | mon ldds 4100 => actif ldds « LDDS » 4100
nu | j'ai un lep avec 7600 dessus => actif lep « LEP » 7600
nu | pel 12000 => actif pel « PEL » 12000
nu | mon pea vaut 8200 => actif pea « PEA » 8200
nu | jai 3000 sur le livret A et 2000 sur le LEP => actif livret-a « Livret A » 3000 + actif lep « LEP » 2000
nu | mon livret A => ?combien

# 10a. toute autre phrase de virement ouvre l'écran, sans rien changer
* joint | je vire 900 de mon compte vers le joint tous les mois => :Compte par compte && rien
* joint | supprime les virements compte joint => :Compte par compte && rien
joint | chaque mois je vire 700 sur le joint => :Compte par compte && rien
joint | mets un virement de 300 vers le compte joint => :Compte par compte && rien
joint | modifie le virement du joint => :Compte par compte && rien
joint | je dois virer 200 à karim => :Compte par compte && rien
joint | programme un virement de 500 vers le compte de karim => :Compte par compte && rien
joint | enlève le virement vers le joint => :Compte par compte && rien
joint | qui doit virer combien => rien
joint | annule mes virements automatiques => :Compte par compte && rien
joint | j'ai viré 200 de mon compte vers le joint => virement 200 cc>cj
joint | j'ai viré 150 du compte de karim vers le joint => virement 150 cn>cj

# 10b. un compte ne se supprime jamais par une phrase
* joint | supprime le compte joint => :étape des comptes|Tes comptes && rien
joint | enlève le compte de karim => :étape des comptes|Tes comptes && rien
joint | efface mon compte courant => :étape des comptes|Tes comptes && rien
joint | je veux plus du compte joint => :étape des comptes|Tes comptes && rien
joint | j'ai fermé le compte joint => :étape des comptes|Tes comptes && rien
pro | supprime mon compte pro => :étape des comptes|Tes comptes && rien
pro | vire le compte pro => :étape des comptes|Tes comptes && rien
joint | retire le compte joint stp => :étape des comptes|Tes comptes && rien

# 10c. un revenu qui tombe en plusieurs fois
* uber | uber m'a versé 1020 / uber m'a versé 2130 => Uber 1050 + revenu Uber (reçu) 3150 arrivé
uber | uber m'a versé 1020 => Uber 3180 + revenu Uber (reçu) 1020 arrivé
uber | j'ai reçu 850 de uber => Uber 3350 + revenu Uber (reçu) 850 arrivé
uber | virement uber 640 arrivé => Uber 3560 + revenu Uber (reçu) 640 arrivé
uber | uber 900 reçu => Uber 3300 + revenu Uber (reçu) 900 arrivé
uber | uber m'a payé 1020 euros => Uber 3180 + revenu Uber (reçu) 1020 arrivé
uber | jai touché 700 de uber et 40 de courses => Uber 3500 + revenu Uber (reçu) 700 arrivé + payé 40 Courses
uber | uber m'a versé 4200 => Uber arrivé
uber | reçu uber 1020, reçu uber 500 => Uber 2680 + revenu Uber (reçu) 1520 arrivé

# 10d. « moi » est la personne principale
* joint | moi 4210, karim 3262 => solde @cc 4210 + solde @cn 3262
joint | moi 4210 et karim 3262 => solde @cc 4210 + solde @cn 3262
joint | karim 1200, moi 950 => solde @cn 1200 + solde @cc 950
joint | moi 2100, karim 1800, joint 640 => solde @cc 2100 + solde @cn 1800 + solde @cj 640
joint | sur mon compte 1500 et karim 800 => solde @cc 1500 + solde @cn 800
joint | nadia 1500 karim 800 => solde @cc 1500 + solde @cn 800
joint | moi j'ai 1500 et karim a 800 => solde @cc 1500 + solde @cn 800
joint | le joint 700 moi 1300 => solde @cj 700 + solde @cc 1300

# 10e. une somme dite sert au calcul, ou renvoie au guide
* poches | Combien rapportent 150 € par mois ? => !1 000 €
poches | combien ça rapporte 200 euros par mois => !1 000 €
poches | si je mets 100 euros par mois ça rapporte combien => !1 000 €
poches | 150 par mois ça fait combien au bout de 10 ans => !1 000 €
poches | combien rapporte 5000 euros sur un livret a => :5 000 €
poches | ça rapporte combien 300 euros par mois pendant 5 ans => !1 000 €
poches | combien rapportent 2000 euros => !1 000 €
poches | 50 euros par mois ça donne quoi => !1 000 €

# 10f. un prélèvement en double est une dépense de ce mois-ci
* mois | prélèvement en double 25 euros => ?ce mois-ci|en double && !tous les mois
mois | edf en double 80 => ?ce mois-ci|en double
mois | j'ai eu un prélèvement en double de 48 euros => ?ce mois-ci|en double
mois | la mutuelle a été prélevée en double => ?ce mois-ci|en double|deux fois
mois | internet prélevé en double 25 => ?ce mois-ci|en double|deux fois
mois | on m'a prélevé en double 48 euros => ?ce mois-ci|en double|deux fois
mois | double prélèvement mutuelle 48 => ?ce mois-ci|en double|deux fois
mois | prelevement double edf 80 euros => ?ce mois-ci|en double|deux fois

# 11a. douze cents, onze cent quarante-cinq
* posee | mon solde c'est douze cents euros => solde 1200
* posee | mon solde c'est onze cent quarante-cinq euros => solde 1145
posee | quinze cent quatre-vingts euros sur mon compte => solde 1580
posee | j'ai onze cents euros sur mon compte => solde 1100
posee | mon solde est de treize cent vingt euros => solde 1320
posee | sur mon compte il y a dix-huit cent cinquante euros => solde 1850
posee | mon solde c'est seize cents euros et cinquante centimes => solde 1600.5
posee | mon compte dix-neuf cent quatre-vingt-dix-neuf euros => solde 1999
posee | mon solde c'est quatorze cent deux => solde 1402
mois | mon salaire c'est dix-sept cent trente euros => Salaire 1730
mois | loyer onze cent quarante euros => Loyer 1140

# 11b. deux nombres collés : elle demande, ou elle montre avant d'écrire
* mois | loyer 600 40 => ?600,40.*640 && rien
mois | loyer 500 25 => ?500,25.*525 && rien
mois | mutuelle 100 20 => ?100,20.*120 && rien
mois | j'ai payé 100 20 de courses => ?100,20.*120 && rien
mois | j'ai mis 200 10 dans l'essence => ?200,10.*210 && rien
mois | mon loyer c'est 700 45 => ?700,45.*745 && rien
mois | électricité 60 10 => ?60,10.*70 && rien
mois | mutuelle 80 12 => ?80,12.*92 && rien
mois | j'ai payé 41 30 de courses => carte && payé 41.3 Courses
mois | loyer 600 euros 40 => Loyer 600.4
mois | loyer 600,40 => Loyer 600.4

# 11c. ce qui « arrive » est un revenu
* retraite | la complémentaire elle est arrivée hier => Retraite complémentaire arrivé
retraite | la complémentaire est arrivée => Retraite complémentaire arrivé
retraite | la retraite complémentaire est arrivée => Retraite complémentaire arrivé
retraite | ma complémentaire est tombée ce matin => Retraite complémentaire arrivé
retraite | la complémentaire vient d'arriver => Retraite complémentaire arrivé
retraite | ça y est la complémentaire est rentrée => Retraite complémentaire arrivé
retraite | j'ai reçu la complémentaire => Retraite complémentaire arrivé
retraite | la complémentaire c'est arrivé => Retraite complémentaire arrivé
mois | la mutuelle est arrivée => rien && ?.
mois | l'assurance est arrivée hier => rien
mois | la mutuelle est passée => Mutuelle passée

# 11d. la correction vise ce qui vient d'être dit
* mois | j'ai payé 64 euros / j'ai payé des courses pour 60 euros / non 70 euros pas 60 => payé 70 Courses
mois | j'ai payé 64 euros / j'ai payé 60 euros de courses / non 70 => payé 70 Courses
mois | j'ai payé 64 euros / courses 60 euros payé / en fait c'était 70 => payé 70 Courses
mois | j'ai payé 30 euros / j'ai mis 50 d'essence / non 55 pas 50 => payé 55 Essence
mois | j'ai payé 64 euros / resto 42 euros payé / pardon 45 euros => payé 45 Restaurant
mois | j'ai dépensé 20 euros / j'ai payé 60 de courses / non c'est 70 euros => payé 70 Courses
mois | j'ai payé des courses pour 60 euros / non 70 euros pas 60 => payé 70 Courses
mois | j'ai payé 64 euros / plein d'essence 50 euros payé / non 58 euros => payé 58 Essence

# 11e. « j'en ai eu pour 46 euros 30 »
* mois | bonjour ma petite alors aujourd'hui j'ai été aux courses j'en ai eu pour 46 euros 30 => payé 46.3 Courses
* mois | aujourd'hui j'ai été aux courses j'en ai eu pour euh 46 euros 30 => payé 46.3 Courses
mois | j'ai été faire les courses j'en ai eu pour 52 euros 10 => payé 52.1 Courses
mois | je suis allée aux courses, j'en ai eu pour 38 euros => payé 38 Courses
mois | j'ai fait les courses j'en ai eu pour 61 euros 45 => payé 61.45 Courses
mois | on est allés au resto j'en ai eu pour 27 euros 50 => payé 27.5 Restaurant
mois | aujourd'hui les courses j'en ai eu pour 46 euros 30 => payé 46.3 Courses
mois | ce matin je suis allé faire le plein j'en ai eu pour 55 euros 20 => payé 55.2 Essence
mois | bonjour alors j'ai fait mes courses ça m'a coûté 46 euros 30 => payé 46.3 Courses
mois | je reviens des courses j'en ai eu pour 46 euros 30 => payé 46.3 Courses

# 11f. combien pour le loyer, la dernière dépense
* retraite | combien pour le loyer => :450 € && !« Loyer » : 0 €
* double | quelle est ma dernière dépense => :Pain.*12 €
retraite | c'est combien le loyer => :450 €
retraite | combien pour la mutuelle ? => :65 €
retraite | le loyer c'est combien => :450 €
retraite | combien je paye de loyer => :450 €
retraite | combien pour l'électricité => :48 €
double | c'est quoi la dernière dépense => :Pain.*12 €
double | ma dernière dépense c'était quoi => :Pain.*12 €
double | c'est quoi le dernier truc que j'ai payé => :Pain.*12 €
double | montre-moi ma dernière dépense => :Pain.*12 €
retraite | quelle est ma dernière dépense => :(aucune|pas|rien)

# 11g. le nom d'un compte, puis une somme : son solde
* posee | la poste 915 euros => solde 915
posee | la poste 915 => solde 915
posee | la poste : 915,20 € => solde 915.2
posee | à la poste 915 euros => solde 915
posee | la poste c'est 915 euros => solde 915
posee | sur la poste j'ai 915 euros => solde 915
posee | la poste il y a 915 euros => solde 915
dubois | bnp 700 => solde @bn 700
dubois | bnp 700 revolut 150 => solde @bn 700 + solde @rv 150
dubois | revolut 150 euros => solde @rv 150

# 11h. « en mars » répond à « dans quel mois ? »
* tourne | j'ai payé 30 euros de courses / en MOISCI => payé 30 Courses ce mois
tourne | j'ai payé 30 euros de courses / MOISCI => payé 30 Courses ce mois
tourne | j'ai payé 30 euros de courses / en MOISAVANT => payé 30 Courses avant
tourne | j'ai payé 30 euros de courses / MOISAVANT => payé 30 Courses avant
tourne | j'ai payé 30 euros de courses / dans le mois de MOISCI => payé 30 Courses ce mois
tourne | j'ai payé 30 euros de courses / ce mois-ci => payé 30 Courses ce mois
tourne | j'ai payé 30 euros de courses / prépare MOISCI => payé 30 Courses ce mois
tourne | j'ai payé 30 euros de courses / celui de MOISCI => payé 30 Courses ce mois
tourne | j'ai payé 30 euros de courses / le mois d'avant => payé 30 Courses avant

# 11i. plus de question en l'air
* arrivees | la paye oui les allocations non => !Tu veux |Tu voulais
mois | non le 10 => !Tu veux |Tu voulais
mois | corriger => !Tu veux corriger|Tu voulais
mois | la dépense d'avant hier elle est pas bonne => !Tu veux corriger|Tu voulais
mois | regarde ma paie => !Tu veux |Tu voulais
mois | ce qui est rentré => !Tu veux |Tu voulais
mois | c'est pas ça le chiffre => !Tu veux |Tu voulais
mois | la fin du mois ça va => !Tu veux |Tu voulais

# 11j. « c'est déjà arrivé sur ton compte ? »
* arrivees | remplis mes revenus / c'est tout / la paye oui les allocations non => Paye arrivé + Allocations à venir
arrivees | remplis mes revenus / c'est tout / les allocations non la paye oui => Paye arrivé + Allocations à venir
arrivees | remplis mes revenus / c'est tout / non pas encore => Paye à venir + Allocations à venir
arrivees | remplis mes revenus / c'est tout / que la paye => Paye arrivé + Allocations à venir
arrivees | remplis mes revenus / c'est tout / la paye oui mais pas les allocations => Paye arrivé + Allocations à venir
arrivees | remplis mes revenus / c'est tout / oui les deux => Paye arrivé + Allocations arrivé
seule | remplis mes revenus / c'est tout / non pas encore => Paye à venir
seule | remplis mes revenus / c'est tout / non le 28 => Paye à venir j28
seule | remplis mes revenus / c'est tout / non elle arrive le 28 => Paye à venir j28
seule | remplis mes revenus / c'est tout / oui elle est là => Paye arrivé

# 11k. « remplis les étapes avec moi »
* vierge | remplis les étapes avec moi => :Dis-moi chaque compte
vierge | on remplit les étapes ensemble => :Dis-moi chaque compte
vierge | remplis les étapes => :Dis-moi chaque compte
vierge | aide moi à remplir les étapes => :Dis-moi chaque compte
vierge | on fait les étapes => :Dis-moi chaque compte
vierge | fais les étapes avec moi => :Dis-moi chaque compte
vierge | vas-y remplis les étapes avec moi => :Dis-moi chaque compte
vierge | je veux remplir les étapes avec toi => :Dis-moi chaque compte
arrivees | remplis les étapes avec moi => :revenu

# 11l. une seule question à la fois
* mois | kebab 109 euros 50 / clopes 112 euros 50 / macdo 113 euros 90 => ?Macdo && :une par une && rien
mois | pain 103 euros / tabac 112 euros / biere 105 euros => ?Bi[eè]re && :une par une && rien
mois | kebab 109 euros 50 / clopes 112 euros 50 => ?Clopes && !une par une && rien
mois | kebab 109 euros 50 / clopes 112 euros 50 / >Déjà payé / >Autres dépenses => payé 109.5 Restaurant + payé 112.5 Autres dépenses
mois | kebab 109 euros 50 / clopes 112 euros 50 / macdo 113 euros 90 / fleurs 120 euros => ?Fleurs && !Kebab && rien
mois | kebab 109 euros 50 / j'ai payé 40 euros de courses => payé 40 Courses && :Kebab
mois | kebab 109 euros 50 / internet 32 par mois => Internet 32 && :Kebab
mois | kebab 109 euros 50 / combien il me reste => ?Kebab && rien

# 11m. « piasses », « dollars », « pis »
* posee | bon ben j'ai 1320 piasses dans mon compte chèques => solde 1320
* mois | l'hydro 95 piasses pis l'internet 60 pis le loyer 1050 => Électricité, gaz 95 + Internet 60 + Loyer 1050
mois | j'ai payé 42 piasses d'épicerie => payé 42 Courses
mois | loyer 900 dollars pis internet 55 dollars => Loyer 900 + Internet 55
mois | j'ai payé 30 piasses de courses pis 50 piasses d'essence => payé 30 Courses + payé 50 Essence
mois | ma paye c'est 1900 dollars => Salaire 1900
mois | j'ai payé 12 piasses au resto => payé 12 Restaurant
mois | j'ai 640 dollars dans mon compte => solde 640
mois | internet 60 piasses 50 => Internet 60.5
mois | loyer 1050 pis mutuelle 45 pis internet 60 => Loyer 1050 + Mutuelle 45 + Internet 60

# 11n. la liste avec les montants, et « répète »
* retraite | lis-moi mes charges => :Loyer.*450 €.*Mutuelle.*65 €.*lectricit.*48 €
* retraite | quelles sont mes charges => :Loyer.*450 €.*Mutuelle.*65 €.*lectricit.*48 €
* retraite | combien pour le loyer / répète => :450 €
retraite | lis moi le détail des charges => :Loyer.*450 €.*Mutuelle.*65 €.*lectricit.*48 €
retraite | c'est quoi mes charges => :Loyer.*450 €.*Mutuelle.*65 €.*lectricit.*48 €
retraite | donne-moi mes charges => :Loyer.*450 €.*Mutuelle.*65 €.*lectricit.*48 €
retraite | dis-moi toutes mes charges => :Loyer.*450 €.*Mutuelle.*65 €.*lectricit.*48 €
retraite | la liste de mes charges => :Loyer.*450 €.*Mutuelle.*65 €.*lectricit.*48 €
retraite | quels sont mes revenus => :Retraite.*1 180 €.*312 €
retraite | lis-moi mes dépenses prévues => :Courses.*400 €.*Restaurant.*100 €
retraite | combien pour le loyer / tu peux répéter => :450 €
retraite | combien pour le loyer / répète s'il te plaît => :450 €
retraite | combien pour le loyer / redis => :450 €
retraite | combien pour le loyer / j'ai pas entendu => :450 €

# 12a. la dictée : « euh », « attends », la somme reprise, le mot mal entendu
* retraite | alors pour les charges euh j'ai le loyer c'est 600 euh non 640 euros et puis l'électricité 58 la mutuelle attends 92 euros => Loyer 640 + Électricité 58 + Mutuelle 92
* retraite | alors pour les courses je compte euh trois cents euros enfin 320 plutôt par mois => budget Courses 320
* mois | jai mis 22 dessence et 12 au ciné => ?22|Ciné && rien
* mois | macdo treize quatre-vingt-dix => payé 13.9 Restaurant
mois | j'ai mis euh 30 euros d'essence => payé 30 Essence
mois | la mutuelle c'est 45 non 48,50 euros => Mutuelle 48.5
mois | alors euh le loyer attends 612 euros => Loyer 612
mois | internet 30 enfin 33 euros => Internet 33
mois | j'ai payé 18 euros au resto et 25 de lessence => payé 18 Restaurant + payé 25 Essence
mois | l'oyer 640 => Loyer 640
mois | bonjour alors sur mon compte j'ai neuf cent quinze euros => solde 915
mois | kebab neuf cinquante => payé 9.5 Restaurant
mois | j'ai dépensé euh voyons 14 euros de resto => payé 14 Restaurant
mois | j'ai payé vingt euros je crois oui vingt euros de courses => payé 20 Courses

# 12b. « il a pris 420 » : la ligne est passée, son montant ne grimpe pas
* mois | le loyer il a pris 600 => Loyer passée
mois | le loyer a pris 600 euros => Loyer passée
mois | la mutuelle ils ont pris 48 => Mutuelle passée
mois | la mutuelle ils m'ont pris 52 => Mutuelle 52 passée
mois | internet il a pris 25 euros => Internet passée
mois | le loyer m'a pris 620 => Loyer 620 passée
mois | ils ont pris 600 pour le loyer => ?pour quoi && rien
mois | le loyer a pris 20 euros => Loyer 620
mois | mon loyer a pris 15 euros => Loyer 615

# 12c. zéro partout, d'un coup
* mois | restaurant zéro essence zéro => budget Restaurant 0 + budget Essence 0
* mois | le restaurant l'essence et les autres dépenses c'est zéro => budget Restaurant 0 + budget Essence 0 + budget Autres dépenses 0
mois | zéro pour l'essence j'ai pas de voiture => budget Essence 0
mois | essence zéro euro => budget Essence 0
mois | restaurant 0, essence 0 => budget Restaurant 0 + budget Essence 0
mois | l'essence c'est zéro => budget Essence 0
mois | pour le restaurant et l'essence je mets 0 => budget Restaurant 0 + budget Essence 0
mois | l'essence rien du tout => budget Essence 0
mois | les courses zéro ce mois-ci => budget Courses 0
mois | essence 0 on n'a pas de voiture => budget Essence 0

# 12d. un revenu d'un nom nouveau, déjà versé
* mois | uber m'a versé 1020 euros => revenu Uber 1020 arrivé une fois
* pro | uber m'a versé 2130 sur le pro => revenu Uber 2130 arrivé @cq une fois
pro | uber m'a versé 1020 euros => ?quel compte && rien
mois | deliveroo m'a payé 340 => revenu Deliveroo 340 arrivé une fois
mois | vinted m'a viré 62 euros => revenu Vinted 62 arrivé une fois
mois | etsy m'a versé 215,40 => revenu Etsy 215.4 arrivé une fois
pro | stripe m'a versé 1840 sur le compte pro => revenu Stripe 1840 arrivé @cq une fois
mois | airbnb m'a envoyé 480 euros => revenu Airbnb 480 arrivé une fois
mois | la mairie m'a versé 150 euros => revenu Mairie 150 arrivé une fois
mois | uber m'a versé 1020 euros et j'ai payé 40 de courses => revenu Uber 1020 arrivé une fois + payé 40 Courses

# 12e. chacun, tout est payé, deux semaines : elle demande
* joint | on a mis 60 euros d'essence chacun hier => ?chacun && rien
* mois | tout est payé => ?Toutes tes charges && rien
* mois | mon chèque de paye c'est 950 aux deux semaines => ?1.900 && rien
joint | on a payé 45 euros chacun de resto => ?chacun && rien
joint | hier on a mis 30 euros chacun pour le resto => ?chacun && rien
joint | on a donné chacun 25 euros => ?25 && rien
mois | c'est bon tout est payé => ?Toutes tes charges && rien
mois | oui tout est déjà payé => ?Toutes tes charges && rien
mois | tout est payé / >Non, pas toutes => rien
mois | je touche 800 toutes les deux semaines => ?1.600 && rien
mois | ma paye c'est 870 tous les quinze jours => ?1.740 && rien
mois | mon salaire est de 700 toutes les 2 semaines => ?1.400 && rien

# 12f. enlever ou changer ce qui n'existe pas
* mois | enlève les 7 euros 20 du pain => :ne trouve pas && rien
* mois | remets le kfc à 32 => :ne trouve pas && rien
mois | supprime la dépense de fleurs => :ne trouve pas && rien
mois | efface le coiffeur de 27 euros => :ne trouve pas && rien
mois | retire la dépense pharmacie => :ne trouve pas && rien
mois | enlève les 13 euros du macdo => :ne trouve pas && rien
mois | j'ai payé 23 euros au kfc / remets le kfc à 32 => payé 32 Restaurant
mois | j'ai payé 14 euros au macdo / passe le macdo à 16 => payé 16 Restaurant
mois | corrige le mcdo à 12 => :ne trouve pas && rien
double | enlève les 42 euros de courses => retiré 42 Courses

# 12g. elle répond à côté : la question meurt, rien n'est écrit
* uber | je vais avoir 3900 de courses uber ce mois ci / non l'urssaf c'est en mai, pas ce mois ci => :pas compris && rien
* poches | paye arrivée et 2000 sur le LEP / non j'ai ajouté 200 => Salaire arrivé + versé 200 LEP + LEP 7800
uber | je vais avoir 3900 de courses uber ce mois ci / non, à la place => Uber 3900
uber | je vais avoir 3900 de courses uber ce mois ci / non, le loyer est pas encore passé => rien
poches | 1500 sur le LEP / non j'ai ajouté 150 => versé 150 LEP + LEP 7750
poches | 1500 sur le LEP / j'ai retiré 100 => LEP 7500 + revenu Retrait LEP 100 arrivé JAUJ une fois
poches | 1500 sur le LEP / >Ce qu’il y a dessus => LEP 1500
uber | je vais avoir 3900 de courses uber ce mois ci / oui en plus => revenu Courses uber 3900 à venir une fois

# 12h. quelques questions qui méritent une vraie réponse
* poches | si je mets 150 par mois sur mon livret A ça me rapporte combien au bout de 5 ans => :9 000 € versés.*d’intérêts && rien
* poches | mes actions apple sont en dollars je fais comment => :en euros && rien
* poches | est ce que je dois declarer mon compte en suisse ? => :formulaire 3916 && rien
* mois | qu'est-ce que tu as noté ce mois-ci => :Tes revenus.*Tes charges && rien
poches | combien rapportent 5000 euros sur un LEP pendant 3 ans => :d’intérêts && rien
poches | 200 euros par mois sur le livret A pendant 10 ans ça rapporte combien => :24 000 € versés.*d’intérêts && rien
poches | sur un LDDS 100 par mois pendant 2 ans je gagne combien => :2 400 € versés && rien
poches | j'ai des actions en dollars, je les mets comment => :en euros && rien
poches | je dois déclarer mon compte en belgique ? => :3916 && rien
mois | t'as noté quoi ce mois-ci => :Tes revenus && rien
mois | montre moi ce que j'ai noté => :Tes revenus && rien

# 12i. ce qui était mêlé se démêle
* joint | j'ai fait 230 de courses sur le joint et 60 avec ma carte => payé 230 Courses @cj + payé 60 Courses @cc
* joint | nadia 2010 et compte joint 975 / non, il y a 2010 sur mon compte et 975 sur le compte joint => solde @cc 2010 + solde @cj 975
* poches | jai payé 340 de courses 115 d'essence, la paye est arrivée et j'ai mis 200 sur le LEP => payé 340 Courses + payé 115 Essence + Salaire arrivé + versé 200 LEP + LEP 7800
* mois | jai eu mon salaire, la caf et la pension 360 euros il a rattrapé => Salaire arrivé + CAF arrivé + Pension 360 arrivé
joint | il y a 1250 sur mon compte et 640 sur le joint => solde @cc 1250 + solde @cj 640
joint | j'ai fait 80 de courses sur le joint et 22 avec ma carte => payé 80 Courses @cj + payé 22 Courses @cc
mois | j'ai payé 40 de courses, la paye est arrivée => payé 40 Courses + Salaire arrivé
mois | la paye est arrivée, j'ai payé 40 de courses et 20 de resto => Salaire arrivé + payé 40 Courses + payé 20 Restaurant
mois | la caf est arrivée et j'ai payé 60 d'essence => CAF arrivé + payé 60 Essence
mois | je travaille chez trois personnes madame Martin 184 euros 60 monsieur Dubois 96 famille Leroy 152,75 => revenu Madame Martin 184.6 à venir + revenu Monsieur Dubois 96 à venir + revenu Famille Leroy 152.75 à venir
mois | la tva 980 euros à payer juste ce mois-ci => charge Tva 980 à venir une fois
mois | l'impôt foncier 640 à régler ce mois-ci => charge Impôt foncier 640 à venir une fois

# 13a. « … et la caf aussi »
* mois | la paye est arrivée et la caf aussi => Salaire arrivé + CAF arrivé
mois | mon salaire est arrivé et la pension aussi => Salaire arrivé + Pension arrivé
mois | la caf est tombée et la paye également => CAF arrivé + Salaire arrivé
mois | internet est passé et la mutuelle aussi => Internet passée + Mutuelle passée
mois | le loyer est payé, et l'électricité aussi => Loyer passée + Électricité, gaz passée
mois | la pension est bien arrivée et la caf pareil => Pension arrivé + CAF arrivé
mois | la mutuelle est passée et internet aussi => Mutuelle passée + Internet passée
mois | ma paye elle est tombée et la caf aussi => Salaire arrivé + CAF arrivé
mois | le crédit est passé et le loyer aussi => Crédit immobilier passée + Loyer passée

# 13b. zéro pour un poste qui n'existe pas : rien à noter, et aucune question
* mois | les transports zéro euro => :À zéro && rien
mois | pharmacie zéro => :À zéro && rien
mois | zéro pour les vêtements => :À zéro && rien
mois | les cadeaux c'est zéro => :À zéro && rien
mois | vacances 0 euro => :À zéro && rien
mois | le tabac zéro => :À zéro && rien
mois | la culture c'est zéro euro ce mois-ci => :À zéro && rien
mois | pour le coiffeur je mets zéro => :À zéro && rien
mois | zéro => :pour quoi && rien
mois | mets la pension à 0 => Pension 0
mois | la caf à zéro => CAF 0

# 13c. « c'est payé », sans dire quoi : elle demande quoi, et n'écrit rien
* mois | ben oui c'est payé => :Dis-moi quoi && rien
mois | c'est déjà payé => :Dis-moi quoi && rien
mois | bah c'est réglé => :Dis-moi quoi && rien
mois | oui c'est bien payé => :Dis-moi quoi && rien
mois | mais c'est déjà réglé => :Dis-moi quoi && rien
mois | si c'est payé => :Dis-moi quoi && rien
mois | ça y est c'est fait => :Dis-moi quoi && rien
mois | bon ben c'est payé => :Dis-moi quoi && rien
mois | et voilà c'est réglé => :Dis-moi quoi && rien

# 13d. lire à voix haute
* mois | tu peux me lire l'écran => :Je réponds à l’écrit && rien
mois | lis-moi l'écran => :Je réponds à l’écrit && rien
mois | lis moi ta réponse => :Je réponds à l’écrit && rien
mois | parle plus fort => :Je réponds à l’écrit && rien
mois | peux-tu me lire l'écran stp => :Je réponds à l’écrit && rien
mois | lis à voix haute => :Je réponds à l’écrit && rien
mois | tu peux parler ? => :Je réponds à l’écrit && rien
mois | parle un peu plus fort => :Je réponds à l’écrit && rien
mois | mets la voix => :Je réponds à l’écrit && rien

# 13e. plusieurs jours, une seule sorte de dépense
* mois | j'ai payé 8 euros de courses le 12 puis 3 le 14 => payé 8 Courses le 12 + payé 3 Courses le 14
mois | resto 20 le 3 et 15 le 9 / Déjà payé => payé 20 Restaurant le 3 + payé 15 Restaurant le 9
mois | j'ai dépensé 12 euros d'essence le 2 et 30 le 10 => payé 12 Essence le 2 + payé 30 Essence le 10
mois | j'ai fait 20 € de courses le 1er, 35 € le 4 et 18 € le 9 => payé 20 Courses le 1 + payé 35 Courses le 4 + payé 18 Courses le 9
mois | le 3 j'ai payé 20 de courses et le 5 j'ai payé 12 => :une somme et son jour à la fois && rien
mois | le 3 courses 20 et le 5 resto 12 / Déjà payé => payé 20 Courses le 3 + payé 12 Restaurant le 5
mois | essence le 2 40 euros et le 9 45 euros / Déjà payé => payé 40 Essence le 2 + payé 45 Essence le 9
mois | j'ai pris 40 d'essence le 2 et encore 45 le 11 => payé 40 Essence le 2 + payé 45 Essence le 11
mois | courses : 20 le 3, 35 le 6 / Déjà payé => payé 20 Courses le 3 + payé 35 Courses le 6

# 13f. « j'ai eu la caf »
mois | j'ai eu la caf => CAF arrivé
mois | j'ai eu la pension => Pension arrivé
mois | on a eu la caf => CAF arrivé
mois | j'ai enfin eu la caf => CAF arrivé
mois | j'ai bien eu la pension => Pension arrivé
mois | ça y est j'ai eu ma paye => Salaire arrivé
mois | jai eu la caf => CAF arrivé
mois | j'ai déjà eu mon salaire => Salaire arrivé
mois | j'ai eu ma pension ce matin => Pension arrivé

# 13g. une partie de la paye : le reste est encore attendu
mois | j'ai reçu une partie de ma paye 300 euros => Salaire 1500 + revenu Salaire (reçu) 300 arrivé
mois | une partie de ma paye est arrivée 300 euros => Salaire 1500 + revenu Salaire (reçu) 300 arrivé
mois | j'ai eu la moitié de ma paye 900 => Salaire 900 + revenu Salaire (reçu) 900 arrivé
mois | la première moitié de mon salaire est arrivée 900 euros => Salaire 900 + revenu Salaire (reçu) 900 arrivé
mois | j'ai reçu 300 sur ma paye => Salaire 1500 + revenu Salaire (reçu) 300 arrivé
mois | j'ai touché une partie de mon salaire, 700 => Salaire 1100 + revenu Salaire (reçu) 700 arrivé
mois | on m'a versé une partie de la paye 450 euros => Salaire 1350 + revenu Salaire (reçu) 450 arrivé
mois | jai recu un bout de mon salaire 250 => Salaire 1550 + revenu Salaire (reçu) 250 arrivé
mois | j'ai touché une partie de mon salaire => :Combien est arrivé && rien
mois | une partie de la pension est tombée => :Combien est arrivé && rien
mois | j'ai reçu 300 sur ma paye / le reste de ma paye est arrivé => Salaire 1500 arrivé + revenu Salaire (reçu) 300 arrivé
mois | j'ai reçu 300 sur ma paye / j'ai reçu le reste de ma paye 1500 => Salaire 1500 arrivé + revenu Salaire (reçu) 300 arrivé
`;
