// Opérations fictives. Les enseignes existent, les personnes, comptes, références et montants sont inventés.
import { hasard, iso, d } from "./outils.mjs";

// genre | nom | ville | montant en unités
export const FRANCE = `
vir+|EMPLOYEUR FICTIF SAS|SALAIRE NOVEMBRE|2134.56
vir+|CAF DE PARIS|ALLOCATIONS|148.52
vir+|CPAM PARIS|REMBOURSEMENT SOINS|26.5
vir-|AGENCE IMMO EXEMPLE|LOYER NOVEMBRE|-745
vir-|LIVRET A MME FICTIVE ZOE|EPARGNE|-150
prlv|EDF CLIENTS PARTICULIERS||-89.9
prlv|FREE MOBILE||-19.99
prlv|ORANGE SA||-42.99
prlv|MAIF||-38.4
prlv|NETFLIX.COM||-13.49
prlv|DIRECTION GENERALE DES FINANCES PUBLIQUES|IMPOT REVENU|-112
prlv|SPOTIFY AB||-11.12
cb|CARREFOUR CITY|PARIS|-34.27
cb|E.LECLERC|MONTREUIL|-86.13
cb|LIDL 1482|VINCENNES|-41.08
cb|BOULANGERIE DU PORT|PARIS|-6.4
cb|PHARMACIE CENTRALE|PARIS|-12.85
cb|TOTALENERGIES STATION|BAGNOLET|-63.7
cb|SNCF CONNECT|PARIS|-58
cb|DECATHLON|BERCY|-47.98
cb|AMAZON EU SARL|PAYLI|-29.99
cb|MC DONALD'S|PARIS|-14.6
cb|PICARD SURGELES|PARIS|-22.35
cb|FNAC|PARIS|-35.5
cb|IKEA|THIAIS|-1259
cb|LE PETIT BISTROT|PARIS|-48.5
dab|DAB BANQUE EXEMPLE|PARIS|-60
frais|COTISATION CARTE||-4.1
chq|0000123||-120
`;

export const PAYS = {
  be: `
Loon november Fictief NV|2345.67
Delhaize Gent|-54.12
Colruyt Aalst 3312|-76.45
Domiciliëring Engie Electrabel|-92.5
Domiciliëring Proximus|-61.25
Huur appartement november|-820
Bancontact Bakkerij Voorbeeld|-7.8
NMBS/SNCB Brussel|-14.6
Apotheek Test Leuven|-18.35
Q8 Mechelen|-65.02
Bpost|-5.4
Terugbetaling Mutualiteit|32.1
Geldopname Bancontact|-50
Netflix International|-13.99`,
  nl: `
Salaris november Voorbeeld BV|2789.4
Albert Heijn 1532 UTRECHT|-48.23
Jumbo Amersfoort|-61.77
Huur november Stichting Voorbeeldwonen|-912.5
Vattenfall Klantenservice|-135
Ziggo Services|-52.5
Zilveren Kruis Zorgverzekering|-141.25
NS GROEP IZ UTRECHT|-18.4
Bol.com|-34.95
Kruidvat 7411|-9.98
Shell Bunnik|-71.32
Belastingdienst Zorgtoeslag|123
Tikkie van testpersoon|15
Geldautomaat Utrecht|-40`,
  de: `
Gehalt November Muster GmbH|2873.14
REWE SAGT DANKE 45012 Berlin|-43.87
EDEKA Zentrum Berlin|-28.16
Miete November Musterstr. 1|-845
Stadtwerke Musterstadt Abschlag Strom|-78
Telekom Deutschland Mobilfunk|-39.95
Allianz Versicherung Beitrag|-24.7
Rundfunk ARD ZDF Beitragsservice|-55.08
DM Drogeriemarkt|-17.45
Deutsche Bahn Fernverkehr|-59.9
Aral Tankstelle|-68.41
Bargeldauszahlung Geldautomat|-100
Kindergeld Familienkasse|255
Lieferando.de|-23.8
Amazon EU|-1149.99`,
  es: `
Nomina Empresa Ficticia SL|1874.32
Mercadona Valencia|-52.14
Carrefour Express Madrid|-23.6
Recibo Iberdrola Clientes|-64.18
Recibo Alquiler Noviembre|-690
Movistar Fijo y Movil|-48.9
Farmacia Ejemplo|-11.25
Repsol Gasolinera|-55.4
Renfe Viajeros|-32.7
Bizum de prueba|20
Cajero automatico retirada|-60
Seguro Hogar Mapfre|-21.35
Zara Gran Via|-45.95
Bar La Prueba|-1012.4`,
  it: `
Stipendio Azienda Esempio SRL|1756.8
Esselunga Milano|-67.35
Conad City|-19.42
Affitto novembre|-650
Enel Energia bolletta|-58.77
TIM ricarica automatica|-12.99
Farmacia Prova|-14.3
Trenitalia|-29.9
Eni Station|-50
Prelievo contanti ATM|-80
Canone mensile conto|-2.5
Assicurazione auto Generali|-1043.2
Rimborso 730|212
Ristorante Il Test|-38`,
  pt: `
Ordenado Empresa Ficticia Lda|1287.45
Continente Lisboa|-46.21
Pingo Doce Porto|-18.93
Renda Novembro|-575
EDP Comercial|-49.6
MEO Servicos|-37.99
Farmacia Teste|-8.75
Galp Combustivel|-45
CP Comboios|-21.2
Levantamento Multibanco|-40
Seguro Fidelidade|-1026.4
MB Way recebido|12.5
Comissao de manutencao de conta|-5.2`,
  gb: `
EXAMPLE EMPLOYER LTD SALARY|2456.78
TESCO STORES 3297|-38.42
SAINSBURYS S/MKTS|-27.15
RENT NOVEMBER EXAMPLE LETTINGS|-950
BRITISH GAS|-84
O2 UK PAY MONTHLY|-22
COUNCIL TAX TESTSHIRE|-143
TFL TRAVEL CH|-12.6
BOOTS 1204|-9.49
SHELL FILLING STATION|-61.03
DELIVEROO|-18.75
LINK CASH WITHDRAWAL|-50
NETFLIX.COM|-10.99
AVIVA CAR INSURANCE|-1036.12
AMAZON REFUND|24.99`,
  ie: `
VDP-TESCO STORES 5312|-44.18
D/D ELECTRIC IRELAND|-88.7
SALARY EXAMPLE CO|2345.1
D/D VODAFONE IE|-35
VDP-SUPERVALU|-26.54
VDP-APPLEGREEN|-60.01
RENT EXAMPLE LETTINGS|-1150
VDA-ATM DUBLIN|-70
VDP-LEAP CARD|-20
VDP-BOOTS CORK|-13.45
D/D IRISH LIFE HEALTH|-92.13
VDP-DUNNES STORES|-39.99`,
  pl: `
WYNAGRODZENIE FIRMA PRZYKLADOWA|6543.21
BIEDRONKA 1432 WARSZAWA|-87.34
LIDL KRAKOW|-56.12
CZYNSZ LISTOPAD|-1890
PGE OBROT ENERGIA|-164.5
ORANGE POLSKA|-55
ROSSMANN 211|-43.99
ORLEN STACJA PALIW|-250.03
PKP INTERCITY|-69
WYPŁATA BANKOMAT|-200
ŻABKA Z1234|-12.48
ALLEGRO|-119.9
PZU UBEZPIECZENIE|-1204
ZWROT PODATKU|312`,
  cz: `
Mzda Vzorová firma s.r.o.|38456.7
ALBERT PRAHA|-456.9
KAUFLAND BRNO|-1289.3
Nájem listopad|-14500
ČEZ Prodej záloha|-1870
T-Mobile Czech Republic|-499
Lékárna U Testu|-215.5
Benzina čerpací stanice|-1243.8
České dráhy|-189
Výběr z bankomatu|-2000
Alza.cz|-899
Pojištění Kooperativa|-745
Vrácení přeplatku|633.4`,
  ro: `
Salariu Firma Exemplu SRL|5234.5
KAUFLAND BUCURESTI|-187.45
MEGA IMAGE 0123|-65.2
Chirie noiembrie|-1850
ENEL ENERGIE factura|-214.33
DIGI ROMANIA|-49
FARMACIA TESTULUI|-38.9
OMV PETROM|-250
Retragere numerar ATM|-300
Comision administrare|-5
CFR CALATORI|-72.5
Asigurare RCA|-1123.6`,
  hu: `
Munkabér Példa Kft.|412350
TESCO BUDAPEST|-12480
SPAR MAGYARORSZÁG|-8765
Lakbér november|-145000
MVM Next Energiakereskedelmi|-14230
Telekom díjbeszedés|-8990
Gyógyszertár Teszt|-3450
MOL töltőállomás|-21560
MÁV-START|-4300
Készpénzfelvétel ATM|-20000
Számlavezetési díj|-1250
Allianz biztosítás|-9800`,
  se: `
Lön Exempelbolaget AB|28456
ICA NÄRA STOCKHOLM|-412.5
COOP KONSUM|-238.9
Hyra november|-7890
Vattenfall Kundservice|-645
Telia Sverige|-399
Apotek Hjärtat|-129
SL Stockholms Lokaltrafik|-970
Circle K|-587.4
Swish betalning|-150
Systembolaget|-319
Uttag Bankomat|-500
Folksam försäkring|-1204`,
  dk: `
Løn Eksempel ApS|24567.8
NETTO KØBENHAVN|-312.45
FØTEX AARHUS|-198.2
Husleje november|-6450
Ørsted el|-745.6
YouSee|-399
Apoteket Prøven|-89.95
DSB|-152
Circle K Danmark|-512.33
MobilePay test|-120
Hævning pengeautomat|-500
Tryg Forsikring|-1387`,
  no: `
Lønn Eksempel AS|31250.4
REMA 1000 OSLO|-423.7
KIWI 512|-187.9
Husleie november|-9800
Hafslund Strøm|-1245.3
Telenor Mobil|-449
Vitus Apotek|-134.5
Ruter AS|-853
Circle K Oslo|-698.2
Vipps test|-200
Minibank uttak|-500
Gjensidige forsikring|-612`,
  fi: `
Palkka Esimerkki Oy|2456.3
K-MARKET HELSINKI|-32.18
PRISMA TAMPERE|-87.45
Vuokra marraskuu|-780
Helen Oy sähkö|-64.2
DNA Oyj|-24.9
Apteekki Testi|-15.6
Neste asema|-58.33
VR-Yhtymä|-27.5
Nosto automaatti|-40
OP Vakuutus|-1031.7
Kela etuus|112`,
  lt: `
Darbo užmokestis UAB Pavyzdys|1432.55
MAXIMA LT Vilnius|-34.12
IKI Kaunas|-18.76
Nuoma lapkritis|-450
Ignitis elektra|-41.3
Telia Lietuva|-19.9
Vaistinė Testas|-9.45
Circle K Lietuva|-52.07
LTG Link|-13.5
Grynųjų išėmimas|-60
Draudimas ERGO|-1012.2
Lidl Lietuva|-27.88`,
  gr: `
Μισθοδοσία Εταιρεία Δοκιμή|1123.4
ΑΒ ΒΑΣΙΛΟΠΟΥΛΟΣ ΑΘΗΝΑ|-45.67
ΣΚΛΑΒΕΝΙΤΗΣ|-62.13
Ενοίκιο Νοεμβρίου|-480
ΔΕΗ λογαριασμός|-73.5
COSMOTE|-34.9
Φαρμακείο Δοκιμή|-12.3
ΕΚΟ πρατήριο|-50
Ανάληψη ΑΤΜ|-100
Ασφάλεια αυτοκινήτου|-1018.6
ΟΑΣΑ εισιτήριο|-27
Προμήθεια τράπεζας|-0.8`,
  tr: `
Maaş Örnek Ltd Şti|42350.75
MİGROS İSTANBUL|-1234.5
BİM MAĞAZASI|-456.8
Kira Kasım|-15500
CK Enerji elektrik faturası|-875.4
TURKCELL fatura|-349.9
Eczane Deneme|-212.35
SHELL akaryakıt|-1850
İstanbulkart dolum|-300
ATM para çekme|-2000
A101 MARKET|-389.95
Trafik sigortası|-6420`,
  ru: `
Зарплата ООО Пример|85400
Пятёрочка|-1245.3
Магнит|-876.45
Аренда квартиры|-32000
Мосэнергосбыт|-1540.2
МТС|-650
Аптека Тест|-432.1
Лукойл АЗС|-2350.5
РЖД|-1890
Снятие наличных|-5000
Перекрёсток|-2134.99
Кофейня Проба|-340`,
  ua: `
Зарплата ТОВ Приклад|32450.6
Сільпо|-845.32
АТБ-Маркет|-412.7
Оренда квартири|-9500
Укренерго світло|-1120.45
Київстар|-250
Аптека Тест|-186.9
ОККО АЗС|-1500
Укрзалізниця|-645.8
Зняття готівки|-2000
Кавʼярня Проба|-95
Новус|-1034.15`,
  us: `
PAYROLL EXAMPLE CORP DIR DEP|2345.67
WALMART SUPERCENTER #1234|-87.45
TRADER JOE'S #512|-54.32
RENT EXAMPLE PROPERTIES|-1450
CON EDISON UTILITY PMT|-112.6
VERIZON WIRELESS|-75.5
CVS/PHARMACY #04321|-14.99
SHELL OIL 57444|-48.75
UBER TRIP HELP.UBER.COM|-23.18
ATM WITHDRAWAL 001234|-100
STARBUCKS STORE 01234|-6.85
GEICO AUTO INSURANCE|-128.4
AMAZON.COM*TEST REFUND|32.1
ZELLE FROM TEST PERSON|40`,
  ca: `
PAYROLL DEPOSIT EXAMPLE INC|2187.35
LOBLAWS #1012 TORONTO|-96.24
METRO QUEBEC|-43.18
RENT E-TRANSFER|-1375
HYDRO ONE|-88.4
ROGERS WIRELESS|-65
SHOPPERS DRUG MART|-21.76
PETRO-CANADA|-59.05
PRESTO MOBL|-20
TIM HORTONS #0456|-7.35
ATM WITHDRAWAL|-80
INTACT INSURANCE|-1104.6
CANADA CARBON REBATE|140`,
  br: `
Salário Empresa Exemplo LTDA|4321.9
PAO DE ACUCAR SAO PAULO|-187.65
CARREFOUR BAIRRO|-94.3
Aluguel novembro|-1650
ENEL DISTRIBUICAO SP|-176.42
VIVO CELULAR|-59.99
DROGASIL 0123|-43.8
POSTO IPIRANGA|-200
UBER *TRIP|-23.45
Pix enviado Pessoa Teste|-150
Pix recebido Pessoa Exemplo|80
IFOOD *RESTAURANTE TESTE|-1048.7
SAQUE 24H|-100`,
  mx: `
NOMINA EMPRESA EJEMPLO SA|14560.4
WALMART MEXICO|-1245.6
OXXO TEST CDMX|-86.5
RENTA NOVIEMBRE|-7800
CFE SUMINISTRO|-456
TELCEL RECARGA|-200
FARMACIAS DEL AHORRO|-178.9
PEMEX 1234|-650
SORIANA HIPER|-987.35
RETIRO CAJERO AUTOMATICO|-1000
SEGURO GNP|-1320
SPEI RECIBIDO PRUEBA|500`,
  cl: `
REMUNERACION EMPRESA EJEMPLO|1245000
JUMBO SANTIAGO|-48990
LIDER EXPRESS|-23450
ARRIENDO NOVIEMBRE|-420000
ENEL DISTRIBUCION|-38700
ENTEL PCS|-19990
FARMACIAS CRUZ VERDE|-12480
COPEC|-35000
GIRO CAJERO AUTOMATICO|-60000
METRO DE SANTIAGO BIP|-10000
FALABELLA|-54990
COMISION MANTENCION|-1890`,
  ma: `
VIREMENT RECU SALAIRE SOCIETE EXEMPLE|8450
PAIEMENT CB MARJANE CASABLANCA|-645.3
PAIEMENT CB CARREFOUR MARKET RABAT|-218.75
LOYER NOVEMBRE|-3200
PRELEVEMENT LYDEC|-412.6
PRELEVEMENT MAROC TELECOM|-249
PHARMACIE TEST|-87.5
AFRIQUIA STATION|-350
RETRAIT GAB|-500
ONCF|-124
FRAIS TENUE DE COMPTE|-16.5
ASSURANCE WAFA|-1284
BIM STORES|-96.4`,
  dz: `
VIREMENT SALAIRE ENTREPRISE EXEMPLE|58400
PAIEMENT TPE ARDIS ALGER|-6540
SONELGAZ FACTURE|-3245.5
LOYER NOVEMBRE|-22000
ALGERIE TELECOM|-1999
MOBILIS RECHARGE|-1000
PHARMACIE TEST|-1420
NAFTAL|-2500
RETRAIT DAB|-10000
FRAIS TENUE DE COMPTE|-238
SEAAL EAU|-1875.4
CNAS REMBOURSEMENT|980`,
  tn: `
VIREMENT SALAIRE SOCIETE EXEMPLE|1845.65
PAIEMENT TPE MONOPRIX TUNIS|-87.45
CARREFOUR LA MARSA|-124.3
LOYER NOVEMBRE|-650
STEG FACTURE|-98.72
TUNISIE TELECOM|-35.5
PHARMACIE TEST|-21.89
AGIL STATION|-60
RETRAIT DAB|-200
FRAIS TENUE DE COMPTE|-4.76
ASSURANCE STAR|-1240.5
SONEDE EAU|-28.33`,
  xof: `
VIREMENT SALAIRE SOCIETE EXEMPLE|385000
PAIEMENT CARTE AUCHAN DAKAR|-24500
SENELEC WOYOFAL|-15000
LOYER NOVEMBRE|-120000
ORANGE MONEY TRANSFERT|-10000
SONATEL FACTURE|-23600
PHARMACIE TEST|-8750
TOTAL STATION|-20000
RETRAIT GAB|-50000
FRAIS TENUE DE COMPTE|-3510
CANAL+ REABONNEMENT|-12000
CARREFOUR MARKET|-31275
VIREMENT RECU PERSONNE TEST|15000`,
  cd: `
SALARY PAYMENT EXAMPLE SARL|1250
CARD PURCHASE KIN MARCHE|-84.35
CARD PURCHASE CARREFOUR KINSHASA|-62.1
RENT NOVEMBER|-600
SNEL ELECTRICITY|-45
VODACOM AIRTIME|-20
PHARMACY TEST|-18.4
ATM CASH WITHDRAWAL|-100
MONTHLY FEE|-5.8
REGIDESO WATER|-22.5
TOTAL FILLING STATION|-55
TRANSFER FROM TEST PERSON|75`,
  eg: `
راتب شركة مثال|14500
كارفور القاهرة|-1245.5
إيجار نوفمبر|-5200
فاتورة كهرباء|-645.25
فودافون|-250
صيدلية اختبار|-187.4
محطة وقود|-600
سحب نقدي|-2000
رسوم شهرية|-15
سبينيس|-890.75
مترو ماركت|-432.1
تحويل وارد|500`,
  za: `
SALARY EXAMPLE PTY LTD|18450
CHECKERS SANDTON|-845.6
WOOLWORTHS FOOD|-412.35
RENT NOVEMBER|-7200
ESKOM PREPAID|-600
VODACOM|-349
CLICKS PHARMACY|-187.9
ENGEN GARAGE|-950
ATM CASH WITHDRAWAL|-500
MONTHLY ACCOUNT FEE|-69
OUTSURANCE|-1245.5
UBER EATS|-214.8`,
  in: `
NEFT CR SALARY EXAMPLE PVT LTD|84500
UPI-BIGBASKET-TEST@UPI|-1245.5
UPI-SWIGGY-TEST@UPI|-432
RENT NOV UPI-TEST LANDLORD|-22000
BESCOM BILL PAYMENT|-1876
AIRTEL POSTPAID|-599
APOLLO PHARMACY|-745.25
INDIAN OIL PETROL|-2500
ATM WDL MG ROAD|-10000
IRCTC RAIL|-1340.6
ACH D- LIC PREMIUM|-104500
UPI-DMART-TEST@UPI|-3215.75
INT.PD|412`,
  jp: `
給与 カ)サンプル|284500
セブン－イレブン|-1280
イオンリテール|-4560
家賃 11月分|-78000
東京電力エナジー|-7840
ソフトバンク|-6980
ドラッグストア テスト|-1980
ENEOS|-5200
JR東日本 チャージ|-3000
ATM出金|-20000
スターバックス|-590
保険料 サンプル生命|-8400`,
  cn: `
盒马鲜生|-128.5
美团外卖|-36.8
滴滴出行|-24.3
中国移动|-58
国家电网电费|-164.2
瑞幸咖啡|-16.9
京东商城|-1299
测试药房|-42.6
地铁充值|-50
房租十一月|-3200
沃尔玛超市|-215.4
测试朋友转账|200`,
  vn: `
LUONG THANG 11 CONG TY VI DU|18500000
WINMART HA NOI|-456000
CIRCLE K VIETNAM|-78000
TIEN THUE NHA THANG 11|-6500000
EVN TIEN DIEN|-845000
VIETTEL|-200000
NHA THUOC THU NGHIEM|-125000
PETROLIMEX|-350000
RUT TIEN ATM|-2000000
GRAB|-64000
PHI QUAN LY TAI KHOAN|-11000
HIGHLANDS COFFEE|-59000`,
  au: `
SALARY EXAMPLE PTY LTD|2876.4
WOOLWORTHS 1234 SYDNEY|-94.35
COLES 0567|-62.8
RENT NOVEMBER|-1980
AGL ELECTRICITY|-187.4
TELSTRA|-65
CHEMIST WAREHOUSE|-23.49
AMPOL|-72.15
OPAL TRANSPORT|-40
ATM WITHDRAWAL|-100
MEDICARE BENEFIT|41.2
BUNNINGS|-138.9
NRMA INSURANCE|-1062.35`,
  sg: `
SALARY EXAMPLE PTE LTD|4350
NTUC FAIRPRICE|-68.45
COLD STORAGE|-42.1
RENT NOVEMBER|-1650
SP SERVICES|-112.35
SINGTEL|-45.9
GUARDIAN PHARMACY|-18.75
BUS/MRT|-32.6
ATM WITHDRAWAL|-100
GRAB*RIDE|-16.4
PRUDENTIAL|-1087.5
PAYNOW TEST PERSON|25`,
  id: `
GAJI PT CONTOH|8750000
INDOMARET JAKARTA|-125500
ALFAMART|-87300
SEWA RUMAH NOVEMBER|-2500000
PLN PREPAID|-300000
TELKOMSEL|-150000
APOTEK UJI|-64200
PERTAMINA|-200000
TARIKAN ATM|-500000
GOJEK|-32000
BIAYA ADM|-15000
TOKOPEDIA|-1245750`,
  ae: `
SALARY EXAMPLE LLC|12500
CARREFOUR HYPERMARKET DUBAI|-345.75
LULU EXPRESS|-128.4
RENT NOVEMBER|-4800
DEWA BILL|-412.6
ETISALAT|-299
ASTER PHARMACY|-64.5
ENOC FUEL|-150
ATM CASH WITHDRAWAL|-500
CAREEM RIDE|-38.25
TALABAT|-1072.9
TRANSFER IN TEST|250`,
};

// Tire n opérations du mois : dates croissantes, montants un peu changés, toujours les mêmes pour une même graine.
export function tirer(pays, graine, { n = 0, mois = 11, annee = 2026, debut = 1, fin = 28, entier = false } = {}) {
  const r = hasard(graine * 7919 + 13), lignes = (pays === "fr" ? FRANCE : PAYS[pays]).trim().split("\n").map((l) => l.split("|"));
  const garde = lignes.map((l, i) => [i < 1 ? -1 : r(), i, l]).sort((a, b) => a[0] - b[0]).slice(0, n || lignes.length).map((x) => x[2]);
  const jours = garde.map(() => debut + Math.floor(r() * (fin - debut + 1))).sort((a, b) => a - b);
  jours[jours.length - 1] = fin; if (jours.length > 3) jours[0] = debut;
  for (let i = garde.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [garde[i], garde[j]] = [garde[j], garde[i]]; }
  return garde.map((l, i) => {
    const v = +l.at(-1), c = Math.round(v * (0.9 + r() * 0.25) * (entier ? 1 : 100)) * (entier ? 100 : 1);
    return pays === "fr" ? { d: iso(annee, mois, jours[i]), g: l[0], nom: l[1], lieu: l[2], m: c } : { d: iso(annee, mois, jours[i]), l: l[0], m: c };
  });
}

// Habillage des libellés français, banque par banque.
const D = (o, f) => d(o.d, f);
export const STYLES = {
  ca: { cb: (o) => `PAIEMENT PAR CARTE X1234 ${o.nom} ${o.lieu} ${D(o, "jj/mm")}`, prlv: (o) => `PRELEVEMENT ${o.nom} ${o.lieu} REF000${D(o, "jjmm")}`, "vir+": (o) => `VIREMENT EN VOTRE FAVEUR ${o.nom} ${o.lieu}`, "vir-": (o) => `VIREMENT EMIS WEB ${o.nom} ${o.lieu}`, dab: (o) => `RETRAIT AU DISTRIBUTEUR X1234 ${o.lieu} ${D(o, "jj/mm")}`, frais: (o) => `COTISATION OFFRE GROUPEE`, chq: (o) => `CHEQUE EMIS ${o.nom}` },
  bnp: { cb: (o) => `FACTURE CARTE DU ${D(o, "jjmmaa")} ${o.nom} ${o.lieu} CARTE 4974XXXXXXXX1234`, prlv: (o) => `PRLV SEPA ${o.nom} ECH/${D(o, "jjmmaa")} ID EMETTEUR/FR00ZZZ000000 MDT/TEST0001 REF/${D(o, "aammjj")} LIB/${o.lieu || "FACTURE"}`, "vir+": (o) => `VIR SEPA RECU /DE ${o.nom} /MOTIF ${o.lieu} /REF NOTPROVIDED`, "vir-": (o) => `VIR SEPA EMIS /MOTIF ${o.lieu} /BEN ${o.nom} /REFDO /REFBEN`, dab: (o) => `RETRAIT DAB ${D(o, "jj/mm/aa")} 18H42 ${o.lieu} BNP PARIBAS`, frais: () => "*COMMISSIONS COTISATION A UNE OFFRE GROUPEE", chq: (o) => `CHEQUE N${o.nom}` },
  sg: { cb: (o) => `CARTE X1234 ${D(o, "jj/mm")} ${o.nom} ${o.lieu}`, prlv: (o) => `PRELEVEMENT EUROPEEN ${D(o, "aammjj")}0001 DE: ${o.nom} ID: FR00ZZZ000000 MOTIF: ${o.lieu || "FACTURE"} REF: TEST${D(o, "jjmm")} MANDAT TESTMDT01`, "vir+": (o) => `VIR RECU ${D(o, "aammjj")}0002 DE: ${o.nom} MOTIF: ${o.lieu}`, "vir-": (o) => `VIR EUROPEEN EMIS LOGITEL POUR: ${o.nom} ${D(o, "jj mm")} BQ 00000000000 CPT 0000 MOTIF: ${o.lieu}`, dab: (o) => `CARTE X1234 RETRAIT DAB ${D(o, "jj/mm")} 12H05 ${o.lieu}`, frais: () => "COTISATION MENSUELLE SOBRIO", chq: (o) => `CHEQUE ${o.nom}` },
  lcl: { cb: (o) => `CB ${o.nom} ${D(o, "jj/mm/aa")}`, prlv: (o) => `PRLV SEPA ${o.nom}`, "vir+": (o) => `VIR SEPA ${o.nom} ${o.lieu}`, "vir-": (o) => `VIREMENT ${o.nom} ${o.lieu}`, dab: (o) => `CB RETRAIT DU ${D(o, "jj/mm")} ${o.lieu}`, frais: () => "COTISATION MENSUELLE CARTE 1234", chq: (o) => `CHEQUE ${o.nom}` },
  ce: { cb: (o) => `CB ${o.nom} FACT ${D(o, "jjmmaa")}`, prlv: (o) => `PRLV ${o.nom}`, "vir+": (o) => `VIR SEPA ${o.nom}`, "vir-": (o) => `VIR ${o.nom} ${o.lieu}`, dab: (o) => `RETRAIT CB DU ${D(o, "jj/mm/aa")} ${o.lieu}`, frais: () => "COTIS BOUQUET LIB ESSENTIEL", chq: (o) => `CHEQUE N ${o.nom}` },
  bp: { cb: (o) => `${D(o, "jjmmaa")} CB****1234 ${o.nom} 75${o.lieu}`, prlv: (o) => `PRLV SEPA ${o.nom}`, "vir+": (o) => `VIR ${o.nom} ${o.lieu}`, "vir-": (o) => `EVI ${o.nom} ${o.lieu}`, dab: (o) => `${D(o, "jjmmaa")} RETRAIT ${o.lieu}`, frais: () => "COTIS CRISTAL ESSENTIEL", chq: (o) => `CHEQUE ${o.nom}` },
  lbp: { cb: (o) => `ACHAT CB ${o.nom} ${D(o, "jj.mm.aa")} CARTE NUMERO 1234`, prlv: (o) => `PRELEVEMENT DE ${o.nom} REF : TEST000001`, "vir+": (o) => `VIREMENT DE ${o.nom} ${o.lieu} REFERENCE : TEST${D(o, "jjmm")}`, "vir-": (o) => `VIREMENT POUR ${o.nom} ${o.lieu}`, dab: (o) => `RETRAIT DE ESPECES ${D(o, "jj.mm.aa")} ${o.lieu} CARTE NUMERO 1234`, frais: () => "COTISATION TRIMESTRIELLE DE VOTRE FORMULE DE COMPTE", chq: (o) => `CHEQUE N° ${o.nom}` },
  cm: { cb: (o) => `PAIEMENT CB ${D(o, "jjmm")} ${o.lieu} ${o.nom} CARTE 1234`, prlv: (o) => `PRLV SEPA ${o.nom} ICS000000 RUMTEST`, "vir+": (o) => `VIR ${o.nom} ${o.lieu}`, "vir-": (o) => `VIR SEPA ${o.nom} ${o.lieu}`, dab: (o) => `RETRAIT DAB ${D(o, "jjmm")} ${o.lieu} CARTE 1234`, frais: () => "F COTIS EUC.CONFORT", chq: (o) => `CHEQUE ${o.nom}` },
  bourso: { cb: (o) => `CARTE ${D(o, "jj/mm/aa")} ${o.nom} CB*1234`, prlv: (o) => `PRLV SEPA ${o.nom}`, "vir+": (o) => `VIR SEPA ${o.nom}`, "vir-": (o) => `VIR ${o.lieu} ${o.nom}`, dab: (o) => `RETRAIT DAB ${D(o, "jj/mm/aa")} ${o.lieu} CB*1234`, frais: () => "*COTISATION CARTE", chq: (o) => `CHQ. ${o.nom}` },
  fortuneo: { cb: (o) => `CARTE ${D(o, "jj/mm")} ${o.nom} ${o.lieu}`, prlv: (o) => `PRLV ${o.nom}`, "vir+": (o) => `VIR ${o.nom} ${o.lieu}`, "vir-": (o) => `VIR INST ${o.nom} ${o.lieu}`, dab: (o) => `RETRAIT ${D(o, "jj/mm")} ${o.lieu}`, frais: () => "FRAIS CARTE", chq: (o) => `CHEQUE ${o.nom}` },
};
const RIEN = { cb: (o) => o.nom, prlv: (o) => o.nom, "vir+": (o) => o.nom, "vir-": (o) => o.nom, dab: () => "Retrait", frais: () => "Cotisation carte", chq: (o) => `Chèque ${o.nom}` };
export const habiller = (ops, banque) => ops.map((o) => ({ ...o, l: (STYLES[banque] || RIEN)[o.g](o).replace(/\s+/g, " ").trim() }));

// Plusieurs mois de suite, avec les mêmes montants chaque mois pour le loyer, les abonnements et le salaire.
export function suite(pays, graine, moisListe, opt = {}) {
  return moisListe.flatMap(([annee, mois], k) => tirer(pays, graine + k, { ...opt, annee, mois }).map((o) => {
    if (pays !== "fr" || !["prlv", "vir+", "vir-"].includes(o.g)) return o;
    const l = FRANCE.trim().split("\n").map((x) => x.split("|")).find((x) => x[1] === o.nom);
    return { ...o, lieu: o.lieu.replace("NOVEMBRE", d(o.d, "MMMM").toUpperCase()), m: Math.round(+l[3] * 100) };
  }));
}
