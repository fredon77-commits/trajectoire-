# D'où viennent les formes des relevés d'essai

Tous les relevés de ce dossier sont **fictifs** : noms, montants, IBAN et numéros inventés. Aucun n'est un vrai relevé, et seuls des noms de colonnes et des lignes d'en-tête reprennent ce que montrent les sources.

147 relevés de banques, 46 pays, 126 établissements, et 51 fichiers pièges.

- **Forme réelle** (73) : les noms et l'ordre des colonnes, ou la disposition, ont été lus dans un convertisseur public ou un de ses exemples (paquets PyPI et npm ouverts comme de simples données, jamais installés ni exécutés), ou dans un extrait affiché par la recherche web. Une banque change parfois ses exports : la forme était vraie pour l'auteur de l'outil, elle peut dater. 5 de ces fichiers gardent une part supposée, écrite dans leur ligne.
- **Norme** (14) : le format est normalisé (OFX, QIF, CAMT.053, MT940, CFONB 120). Le fichier suit la norme ; le détail propre à la banque n'a pas été vérifié.
- **Forme supposée** (60) : aucune source lisible trouvée. La forme est imaginée d'après les usages du pays. **Un bon résultat sur ces fichiers ne prouve pas que le vrai export de la banque se lit.**

Limite de la recherche : le réseau de la session bloquait les sites des banques et la plupart des pages d'aide. Les sources sont donc surtout des paquets de code publiés, pas les banques elles-mêmes. Aucun dépôt GitHub n'a été ouvert.

Conventions de `attendu.json` : montants en centièmes de l'unité monétaire, même pour les monnaies sans décimale (1 200 yens = 120000) ; opérations en attente, refusées ou annulées non comptées ; frais déduits du montant quand ils sont à part (Revolut).

## Formes réelles

| Fichier | Banque | Pays | D'où vient la forme | À savoir |
|---|---|---|---|---|
| `fr/societe-generale.csv` | Société Générale | FR | beancount-sog 0.1.1 (PyPI) |  |
| `fr/caisse-epargne.csv` | Caisse d'Épargne | FR | beancount-ce 1.2.0 (PyPI) |  |
| `fr/cic.csv` | CIC | FR | cozy-konnector-bank-cic, extrait affiché par la recherche web |  |
| `fr/boursobank.csv` | BoursoBank | FR | csv2ofx 0.37.0 (PyPI) et cozy-konnector-bank-boursorama | accountbalance est constant. |
| `fr/fortuneo.csv` | Fortuneo | FR | cozy-konnector-bank-fortuneo, extrait affiché par la recherche web |  |
| `fr/n26-6-mois.csv` | N26 | FR | csv2ofx 0.37.0, exemple n26-fr.csv (PyPI) |  |
| `fr/revolut.csv` | Revolut | FR | ofxstatement-revolut 2.0.4, tariochbctools 1.9.2 (PyPI) | Une ligne en attente et une annulée à ne pas compter, 1,50 € de frais à part. |
| `fr/revolut-plusieurs-comptes.csv` | Revolut | FR | ofxstatement-revolut 2.0.4, tariochbctools 1.9.2 (PyPI) | Trois comptes : euros, dollars, poche épargne. Les euros et les dollars ne s'additionnent pas. |
| `fr/paypal.csv` | PayPal | FR | beancount-paypal 0.1.0, exemples (PyPI) | Le net fait foi : brut moins commission. |
| `be/belfius.csv` | Belfius | BE | ofxstatement-be-belfius 0.0.2 (PyPI) |  |
| `be/kbc.csv` | KBC | BE | ofxstatement-be-kbc 0.2.0 (PyPI), 18 champs ; noms de quelques colonnes supposés |  |
| `be/bnp-paribas-fortis.csv` | BNP Paribas Fortis | BE | ofxstatement-be-bnp 0.1.4 (PyPI) |  |
| `be/cbc-deux-comptes.csv` | CBC | BE | ofxstatement-be-cbc 0.1.1 (PyPI), 18 champs | Deux comptes, séparés par leur numéro. |
| `be/argenta.xlsx` | Argenta | BE | ofxstatement-be-argenta 1.0.5 (PyPI) |  |
| `be/keytrade.csv` | Keytrade Bank | BE | ofxstatement-be-keytrade 0.0.1 (PyPI) |  |
| `nl/ing.csv` | ING | NL | ofxstatement-dutch 1.7.1 (PyPI) | Montants sans signe, sens dans « Af Bij ». |
| `nl/rabobank.csv` | Rabobank | NL | beancount-rabobank 0.4.0, exemples (PyPI) |  |
| `nl/abn-amro.tab` | ABN AMRO | NL | csv2ofx 0.37.0, correspondance abnamro (PyPI) | Aucun en-tête, solde avant et solde après. |
| `nl/knab.csv` | Knab | NL | ofxstatement-dutch 1.7.1 (PyPI) |  |
| `ch/ubs.csv` | UBS | CH | csv2ofx 0.37.0, exemple ubs-ch-fr (PyPI) |  |
| `ch/postfinance.tsv` | PostFinance | CH | ofxstatement-postfinance 0.0.1 (PyPI) |  |
| `de/sparkasse.csv` | Sparkasse | DE | beancount-sparkasse 0.2.0, exemple camt.csv (PyPI) | Années sur deux chiffres. |
| `de/dkb.csv` | DKB | DE | beancount-dkb 1.10.0 (PyPI) |  |
| `de/ing-diba.csv` | ING | DE | beancount-ing 1.1.0 (PyPI) | Deux colonnes « Währung ». |
| `de/commerzbank.csv` | Commerzbank | DE | beancount-commerzbank 0.2.1 (PyPI) |  |
| `de/c24.csv` | C24 | DE | csv2ofx 0.37.0, exemple c24 (PyPI) |  |
| `de/gls.csv` | GLS Bank | DE | csv2ofx 0.37.0, exemple gls (PyPI) | Quatorze colonnes de motif. |
| `at/easybank.csv` | easybank | AT | ofxstatement-austrian 0.0.4 (PyPI) | Aucun en-tête. |
| `es/bbva.xlsx` | BBVA | ES | ofxstatement-bbva 0.4 et ofxstatement-bbva-2 1.0.0 (PyPI) |  |
| `es/ing.csv` | ING | ES | csv2ofx 0.37.0, exemple ingesp (PyPI) |  |
| `it/intesa-sanpaolo.xlsx` | Intesa Sanpaolo | IT | ofxstatement-intesasp 0.3.0 (PyPI) |  |
| `it/bancoposta.csv` | BancoPosta | IT | ofxstatement-bancoposta 1.0.5 (PyPI) |  |
| `it/fineco.xlsx` | Fineco | IT | ofxstatement-fineco 0.1.2 (PyPI), noms des colonnes en partie supposés |  |
| `it/webank.xls` | Webank | IT | ofxstatement-it-banks 0.0.1 (PyPI) : tableau HTML enregistré en .xls |  |
| `gb/monzo-4-mois.csv` | Monzo | GB | noms de colonnes cités par la recherche web (communauté Monzo, ledgerbridge) |  |
| `gb/starling.csv` | Starling | GB | csv2ofx 0.37.0, correspondance starling (PyPI) |  |
| `gb/lloyds.csv` | Lloyds | GB | ofxstatement-lloyds 1.1.2 (PyPI) |  |
| `ie/aib.csv` | AIB | IE | aib2ynab 0.2.0, beancount-aib 0.2.0 (PyPI) |  |
| `pl/mbank.csv` | mBank | PL | beancount-mbank 0.1.0, mbank-csv-export 0.3.0 (PyPI) |  |
| `cz/max-banka.csv` | Max banka | CZ | ofxstatement-czech 1.2.5, module maxibps (PyPI) ; ordre des colonnes supposé |  |
| `hu/otp-deux-comptes.xlsx` | OTP Bank | HU | ofxstatement-otp 0.2.0 (PyPI) | Deux comptes dans le même classeur. |
| `se/swedbank.csv` | Swedbank | SE | beancountswedbank 1.0.1 (PyPI) |  |
| `dk/laan-og-spar.csv` | Lån & Spar Bank | DK | ynab-csv-converter 1.0.5, beancount-lsb 1.0.0 (PyPI) |  |
| `no/sparebank1.csv` | SpareBank 1 | NO | beancount-no-sparebank1 0.2.0 (PyPI) |  |
| `lt/swedbank.csv` | Swedbank | LT | ofxstatement-lithuanian 1.2.0, exemple swedbank.csv (PyPI) | Lignes de solde et de total mêlées aux opérations. |
| `ru/tinkoff.csv` | T-Bank (Tinkoff) | RU | ofxstatement-ru 0.5.0 (PyPI) ; intitulés russes supposés | Une opération refusée (FAILED) à ne pas compter. |
| `ua/monobank.csv` | monobank | UA | monobank-parser 0.1.1 (PyPI) |  |
| `us/chase.csv` | Chase | US | beancount-chase 1.0.0 (PyPI) | Chaque ligne finit par une virgule de trop. |
| `us/capital-one.csv` | Capital One | US | beancount-capitalone 0.1.1, csv2ofx 0.37.0, exemple capitalone (PyPI) |  |
| `us/schwab.csv` | Charles Schwab | US | csv2ofx 0.37.0, exemple schwab-checking (PyPI) |  |
| `us/dcu.csv` | Digital Federal Credit Union | US | beancount-reds-importers 1.0.0, exemple dcu (PyPI) |  |
| `us/mint.csv` | Mint (agrégateur) | US | csv2ofx 0.37.0, exemple mint (PyPI) | Montants sans signe, sens dans « Transaction Type ». |
| `ca/pc-mastercard.csv` | PC Financial Mastercard | CA | csv2ofx 0.37.0, exemple pcmastercard (PyPI) |  |
| `cd/tmb.csv` | Trust Merchant Bank | CD | ofxstatement-cd-tmb 2.1.0 (PyPI) | Solde et devise dans la même case ; lignes « Opening Balance » et « Closing Balance ». |
| `in/sbi.csv` | State Bank of India | IN | beancount-india 0.3.0, indian-bank-statement-parser 0.1.0 (PyPI) | Groupement indien : 1,23,456.78. |
| `jp/rakuten-bank.csv` | Rakuten Bank | JP | beancount-multitool 0.7.1, module RakutenBank (PyPI) | Yens sans décimales, encodage Shift-JIS. |
| `jp/sbi-sumishin.csv` | SBI Sumishin Net Bank | JP | beancount-multitool 0.7.1, module SBI Sumishin (PyPI) |  |
| `cn/alipay.csv` | Alipay | CN | beancount-daoru 0.3.1, china-beancount-importers (PyPI) | Encodage GB18030 ; une ligne « 不计收支 » (hors revenus et dépenses) ne compte pas. |
| `cn/wechat-pay.csv` | WeChat Pay | CN | beancount-daoru 0.3.1, china-beancount-importers (PyPI) ; préambule abrégé |  |
| `vn/vietcombank.xlsx` | Vietcombank | VN | ofxstatement-vn-vietcombank 0.0.3 (PyPI) |  |
| `sg/standard-chartered.csv` | Standard Chartered | SG | beancount-reds-importers 1.0.0 (PyPI) |  |
| `au/westpac.csv` | Westpac | AU | guide d'import Saasu et aide Westpac, lus par la recherche web |  |
| `au/commbank.csv` | Commonwealth Bank | AU | bankcsv 0.0.2, module cba (PyPI) | Aucun en-tête, montants avec « + ». |
| `au/ing.csv` | ING Australia | AU | csv2ofx 0.37.0, correspondance ingdirect (PyPI) |  |
| `gb/santander-uk.qif` | Santander UK | GB | ofxstatement-qif 0.14.0 (PyPI) |  |
| `ro/bcr.mt940` | BCR | RO | odoo-addon-l10n-ro-account-bank-statement-import-mt940-bcr, exemple (PyPI) |  |
| `nl/rabobank.swi` | Rabobank | NL | odoo8-addon-account-bank-statement-import-mt940-nl-rabo, exemple (PyPI) | Un relevé par jour dans le même fichier : un seul compte attendu. |
| `fr/pdf/caisse-epargne.pdf` | Caisse d'Épargne | FR | beancount-ce 1.2.0, lecteur du PDF (PyPI) | Sept rubriques avec leur sous-total, dates JJ/MM. |
| `fr/pdf/banque-populaire.pdf` | Banque Populaire | FR | ofxstatement-french 1.5.0 (PyPI) |  |
| `fr/pdf/la-banque-postale-3-mois.pdf` | La Banque Postale | FR | ofxstatement-fr-banquepostale 0.0.1 (PyPI) | Dates JJ/MM de part et d'autre du 31 décembre : janvier appartient à 2026. |
| `gb/pdf/hsbc.pdf` | HSBC UK | GB | beancount-lalitm 0.2.2, exemple hsbc_uk.txt (PyPI) | Date écrite une fois par jour, solde en fin de journée, « D » pour un solde débiteur. |
| `ca/pdf/rbc.pdf` | RBC | CA | rbc-pdf-statement-parser 0.1.1 (PyPI) |  |
| `es/caixabank.xls` | CaixaBank | ES | beancount-caixabank 1.0.0, trytoncommunity-account-statement-caixabank 8.2.0 (PyPI) |  |

## Formats normalisés

| Fichier | Banque | Pays | D'où vient la forme | À savoir |
|---|---|---|---|---|
| `fr/credit-agricole.ofx` | Crédit Agricole | FR | OFX 1.02 ; exemples d'ofxstatement 0.9.4 (PyPI) |  |
| `fr/societe-generale-3-comptes.ofx` | Société Générale | FR | OFX 1.02 | Trois comptes dans un seul fichier. |
| `fr/la-banque-postale-3-mois.ofx` | La Banque Postale | FR | OFX 1.02 ; export confirmé par l'aide de la banque |  |
| `us/citibank.qfx` | Citibank | US | OFX 2.1.1 en XML | Heures avec fuseau [-5:EST], solde disponible en plus du solde. |
| `us/american-express.qfx` | American Express | US | OFX 2.1.1 en XML, bloc carte de crédit | Compte de carte (CREDITCARDMSGSRSV1), solde dû négatif. |
| `br/itau.ofx` | Itaú | BR | OFX 1.02 | Montants à la virgule, contrairement à la norme : variante connue, supposée ici pour cette banque. |
| `ca/td.qfx` | TD Canada Trust | CA | OFX 1.02 |  |
| `fr/bnp-paribas.qif` | BNP Paribas | FR | QIF ; export confirmé par l'aide de la banque |  |
| `us/quicken-deux-comptes.qif` | Quicken | US | QIF, blocs !Account | Deux comptes ; dates 11/ 5'26. |
| `ch/raiffeisen.xml` | Raiffeisen | CH | ISO 20022 camt.053.001.08 ; exemples de camt053 0.0.26 et beangulp-camt 0.2.1 (PyPI) |  |
| `de/volksbank.xml` | Volksbank | DE | ISO 20022 camt.053.001.02 ; exemples de camt053 0.0.26 et beangulp-camt 0.2.1 (PyPI) |  |
| `at/erste-bank.xml` | Erste Bank | AT | ISO 20022 camt.053.001.02 ; exemples de camt053 0.0.26 et beangulp-camt 0.2.1 (PyPI) | Balises avec un préfixe d'espace de noms. |
| `de/deutsche-bank.sta` | Deutsche Bank | DE | MT940 ; exemples de mt940 0.8.1 et beangulp-mt940 0.2.1 (PyPI) | Libellés en sous-champs ?20 à ?33. |
| `fr/palatine-cfonb120.txt` | Banque Palatine | FR | CFONB 120 ; python-cfonb 2.13, odoo12-addon-…-import-fr-cfonb (PyPI) | Deux comptes, dont un qui part à découvert ; signe dans le dernier caractère du montant. |

## Formes supposées

| Fichier | Banque | Pays | D'où vient la forme | À savoir |
|---|---|---|---|---|
| `fr/credit-agricole.csv` | Crédit Agricole | FR | — |  |
| `fr/bnp-paribas.csv` | BNP Paribas | FR | — |  |
| `fr/lcl.csv` | LCL | FR | — | La dernière ligne est le solde du compte, pas une opération. |
| `fr/banque-populaire.csv` | Banque Populaire | FR | — |  |
| `fr/credit-mutuel-3-mois.csv` | Crédit Mutuel | FR | — |  |
| `fr/la-banque-postale.csv` | La Banque Postale | FR | — | CSV, TSV et OFX confirmés par l'aide de la banque ; noms des colonnes supposés. |
| `fr/la-banque-postale.tsv` | La Banque Postale | FR | — | CSV, TSV et OFX confirmés par l'aide de la banque ; noms des colonnes supposés. |
| `fr/hello-bank.xlsx` | Hello bank! | FR | — |  |
| `fr/monabanq.csv` | Monabanq | FR | — |  |
| `fr/trade-republic.csv` | Trade Republic | FR | — |  |
| `fr/qonto.csv` | Qonto | FR | — | Champs confirmés par l'aide de Qonto (statut, dates UTC, montant TTC, contrepartie) ; ordre des colonnes supposé. |
| `lu/spuerkeess.csv` | Spuerkeess | LU | — |  |
| `ch/neon.csv` | Neon | CH | — |  |
| `es/santander.csv` | Santander | ES | — |  |
| `pt/cgd.csv` | Caixa Geral de Depósitos | PT | — |  |
| `pt/millennium-bcp.csv` | Millennium BCP | PT | — |  |
| `gb/nationwide.csv` | Nationwide | GB | — |  |
| `cz/fio.csv` | Fio banka | CZ | — |  |
| `ro/banca-transilvania.csv` | Banca Transilvania | RO | — |  |
| `fi/op.csv` | OP | FI | — |  |
| `gr/eurobank.csv` | Eurobank | GR | — |  |
| `tr/garanti-bbva.csv` | Garanti BBVA | TR | — |  |
| `tr/is-bankasi.xlsx` | İş Bankası | TR | — |  |
| `us/bank-of-america.csv` | Bank of America | US | — | Un petit tableau de soldes avant le vrai tableau ; une ligne « Beginning balance » sans montant. |
| `us/wells-fargo.csv` | Wells Fargo | US | — | Aucun en-tête ; colonnes « * » et vide. |
| `ca/rbc.csv` | RBC | CA | — |  |
| `ca/desjardins.csv` | Desjardins | CA | — | Aucun en-tête, retrait et dépôt séparés, solde à la fin. |
| `br/nubank.csv` | Nubank | BR | — | Export CSV confirmé, colonnes supposées. |
| `br/banco-inter.csv` | Banco Inter | BR | — |  |
| `mx/bbva-mexico.csv` | BBVA México | MX | — |  |
| `mx/banorte.txt` | Banorte | MX | — | Export .txt confirmé, colonnes et séparateur « | » supposés. |
| `cl/banco-de-chile.csv` | Banco de Chile | CL | — | Pesos sans décimales, milliers au point : 12.990 vaut 12 990 pesos. |
| `ma/attijariwafa.xlsx` | Attijariwafa bank | MA | — |  |
| `ma/cih.csv` | CIH Bank | MA | — |  |
| `dz/bna.csv` | BNA Algérie | DZ | — |  |
| `tn/biat.csv` | BIAT | TN | — | Dinar à trois décimales : 12,350 vaut 12 dinars 350 millimes, pas 12 350. |
| `sn/cbao.csv` | CBAO | SN | — | Francs CFA sans décimales, milliers à l'espace. |
| `ci/ecobank.xlsx` | Ecobank | CI | — |  |
| `ci/wave-mobile-money.csv` | Mobile money (forme type) | CI | — | Portefeuille mobile : frais dans leur propre colonne, déjà compris dans le montant net. |
| `za/fnb.csv` | FNB | ZA | — |  |
| `eg/cib.csv` | CIB Egypt | EG | — |  |
| `in/hdfc.csv` | HDFC Bank | IN | — |  |
| `id/bca.csv` | BCA | ID | — | Sens collé au montant : « 125,000.00 DB ». |
| `ae/emirates-nbd.csv` | Emirates NBD | AE | — |  |
| `fr/axa-banque.qif` | AXA Banque | FR | — | QIF avec années sur deux chiffres et virgule décimale. |
| `ie/open-banking.json` | Bank of Ireland | IE | — | Forme inspirée du schéma Berlin Group (booked / pending) ; les opérations « pending » ne comptent pas. |
| `fr/pdf/credit-agricole.pdf` | Crédit Agricole | FR | — | Dates sans année : l'année vient de la date d'arrêté. |
| `fr/pdf/bnp-paribas.pdf` | BNP Paribas | FR | — | PDF confirmé, disposition supposée. Dates sans année. |
| `fr/pdf/societe-generale-2-pages.pdf` | Société Générale | FR | — | Deux pages, report du total en bas et en haut de page, frais marqués d'un astérisque. |
| `fr/pdf/lcl.pdf` | LCL | FR | — |  |
| `fr/pdf/credit-mutuel-deux-comptes.pdf` | Crédit Mutuel | FR | — | Deux comptes à la suite, chacun avec ses soldes. |
| `fr/pdf/boursobank.pdf` | BoursoBank | FR | — |  |
| `fr/pdf/fortuneo.pdf` | Fortuneo | FR | — |  |
| `ci/pdf/sgci.pdf` | Société Générale Côte d'Ivoire | CI | — | Milliers à l'espace, aucune décimale. |
| `us/pdf/us-bank.pdf` | U.S. Bank | US | — | Sorties sans signe moins : seul le titre de la rubrique donne le sens. |
| `de/pdf/postbank.pdf` | Postbank | DE | — | Signe moins après le montant. |
| `ma/pdf/banque-populaire-maroc.pdf` | Banque Populaire (Maroc) | MA | — |  |
| `fr/pdf/ccf-mars-2023.pdf` | CCF | FR | — | Relevé de 2023 : l'année ne se lit que dans la période, elle n'est pas celle d'aujourd'hui. |
| `in/icici.xls` | ICICI Bank | IN | — | Tout est du texte, colonnes décalées d'une case, légende en bas de page. |
| `br/bradesco.xls` | Bradesco | BR | — | Lignes « SALDO ANTERIOR » et « Total » autour des opérations. |

## Fichiers pièges

« lu » : doit être lu seul. « prudent » : juste, ou demande d'aide, ou refus, ou alerte, mais jamais faux en silence. « refus » : aucune opération rendue. « alerte » : le fichier est incohérent, il faut le dire.

| Fichier | Attendu | Piège |
|---|---|---|
| `mechants/sans-entete.csv` | lu | Aucun en-tête, ni compte ni solde. |
| `mechants/sans-entete-debit-credit.csv` | prudent | Aucun en-tête, sorties et entrées dans deux colonnes, solde à la fin. |
| `mechants/colonnes-inconnues.csv` | prudent | En-têtes dans une langue qui n'existe pas. |
| `mechants/utf16-sans-marque.csv` | lu | UTF-16 sans marque d'ordre au début. |
| `mechants/macintosh.csv` | lu | Accents Mac et fins de ligne par retour chariot seul. |
| `mechants/dates-ambigues-us.csv` | prudent | Mois et jour tous inférieurs à 13 ; lues en jour/mois, les dates ne se suivent plus. |
| `mechants/dates-indecidables.csv` | alerte | Rien ne dit si 03/04/2026 est en avril ou en mars : il faut demander. |
| `mechants/dates-ambigues-fr.csv` | lu | Jours tous inférieurs à 13, mais tout le fichier est en français. |
| `mechants/montants-tordus.csv` | prudent | Huit façons d'écrire un montant dans la même colonne. |
| `mechants/coupe-libelle.csv` | lu | Fichier coupé au milieu du dernier libellé : cette ligne n'a pas de montant. |
| `mechants/coupe-montant.csv` | prudent | Coupé au milieu du dernier montant (-1 au lieu de -145,20) : la ligne ne doit pas compter pour 1 €. |
| `mechants/coupe.ofx` | prudent | OFX coupé au milieu d'une opération, sans solde ni fin. |
| `mechants/enorme-5000.csv` | lu | 5000 opérations sur près de six ans, fabriquées à la volée ; 1 s au plus. |
| `mechants/enorme-20000.csv` | lu | 20000 opérations sur près de six ans, fabriquées à la volée ; 5 s au plus. |
| `mechants/vide.csv` | refus | Zéro octet. |
| `mechants/blanc.csv` | refus | Des espaces et des lignes vides. |
| `mechants/entete-seul.csv` | refus | Un en-tête, aucune opération. |
| `mechants/image.csv` | refus | Une image PNG renommée en .csv. |
| `mechants/classeur-nomme.csv` | lu | Un classeur Excel renommé en .csv. |
| `mechants/ofx-nomme.txt` | lu | Un OFX sans son en-tête, renommé en .txt. |
| `mechants/formules.csv` | lu | Libellés qui commencent par = + - @ : du texte, à garder tel quel. |
| `mechants/formules.xlsx` | lu | Soldes calculés par formule, valeur gardée dans le fichier. |
| `mechants/code.csv` | lu | Libellés qui ressemblent à du code ou à des noms internes de JavaScript. |
| `mechants/code.json` | prudent | Clés « __proto__ » et « constructor » dans le fichier : rien ne doit fuir hors du relevé. |
| `mechants/libelles-pieges.csv` | lu | Points-virgules, retours à la ligne, dates et montants dans les libellés ; « SOLDE DE TOUT COMPTE » et « TOTAL » sont de vraies opérations. |
| `mechants/doublons.csv` | lu | Trois tickets identiques le même jour : trois opérations, pas une. |
| `mechants/contacts.csv` | refus | Un carnet d'adresses, pas un relevé. |
| `mechants/texte.txt` | refus | Une lettre. |
| `mechants/soldes-au-milieu.csv` | prudent | Une ligne de solde datée et un sous-total au milieu des opérations. |
| `mechants/dates-excel.csv` | prudent | Dates écrites comme Excel les compte : 46329 pour le 3 novembre 2026. |
| `mechants/devise-origine.csv` | lu | Le montant d'origine en dollars vient avant le vrai montant en euros. |
| `mechants/sens-soll-haben.csv` | lu | Montants sans signe, S pour Soll (sortie), H pour Haben (entrée). |
| `mechants/carte-signes-inverses.csv` | prudent | Carte American Express : achats sans signe, paiement de la carte en négatif. Forme vue dans beancount-reds-importers (PyPI). |
| `mechants/sep-en-tete.csv` | lu | Première ligne « sep=; » laissée par Excel, avec une marque UTF-8. |
| `mechants/lignes-entre-guillemets.csv` | prudent | Chaque ligne entière est entre guillemets, avec les guillemets internes doublés. |
| `mechants/chiffres-arabes.csv` | prudent | Dates et montants en chiffres arabes orientaux. |
| `mechants/annee-bouddhiste.csv` | prudent | Année thaïlandaise : 2569 est 2026. |
| `mechants/ere-japonaise.csv` | prudent | Année de l'ère Reiwa : R8.11.03 est le 3 novembre 2026. |
| `mechants/solde-faux.sta` | alerte | MT940 dont le solde final ne correspond pas aux opérations (100 € d'écart). |
| `mechants/ligne-manquante.csv` | alerte | Une opération a été effacée : les soldes ne se suivent plus. |
| `mechants/colonnes-decalees.csv` | prudent | Deux libellés contiennent un point-virgule sans guillemets : la ligne a une case de trop. |
| `mechants/page-web.xls` | lu | Page web renommée en .xls : un tableau de publicité, puis le vrai tableau, avec entités et espaces insécables. |
| `mechants/norma43.txt` | prudent | Norma 43 espagnole, format hors de la liste promise : lu juste ou refusé. |
| `mechants/abime.xlsx` | refus | Classeur coupé en deux. |
| `mechants/entites.xml` | refus | XML piégé : des entités qui se multiplient. Ne doit ni bloquer ni remplir la mémoire. |
| `mechants/gonfle.xlsx` | refus | Classeur minuscule qui se déplie en 300 Mo, fabriqué à la volée. |
| `mechants/pdf-nomme.csv` | lu | Un PDF renommé en .csv. |
| `mechants/scan.pdf` | refus | PDF qui ne contient qu'une image de la page. |
| `mechants/protege.pdf` | refus | PDF protégé par un mot de passe à l'ouverture. |
| `mechants/verrou-proprietaire.pdf` | prudent | PDF qui s'ouvre sans mot de passe mais chiffré (impression verrouillée) : fréquent chez les banques. |
| `mechants/facture.pdf` | refus | Une facture de garage, pas un relevé. |
