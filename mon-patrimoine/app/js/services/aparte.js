// Ce qu'on dit à Pépite elle-même : qui voit mes chiffres, de quel côté es-tu, une phrase dans une autre langue, un « ok fais-le » sans rien à faire, un pari sur demain.
// Module pur. aparte(s, q) -> { fiche } | { texte, essais?, lien?, seule? } | null. `s` : la phrase sans accents ni ponctuation. `q` : telle qu'elle est écrite.
const PROCHE = "(?:parents?|mere|pere|maman|papa|mari|femme|copain|copine|conjointe?|ex|mec|meuf|patron|chef|enfants?|fils|fille|colocs?|famille|amis?|voisins?)", ETAT = "(?:impots?|fisc|banques?|caf|etat|police|urssaf|france travail|pole emploi|mairie)", VOIR = "(?:voi[ts]?|voient|voir|lire|lit|lisent|sait|savent|savoir|regarde\\w*|acces)";
const ACTIF = "(?:bitcoin|btc|eth|ethereum|solana|cryptos?|bourse|cac(?: ?40)?|marches?|actions?|l or|immo\\w*|etf|nasdaq|total\\w*|apple|tesla|nvidia|taux|dividendes?|petrole|cours)", BOUGE = "(?:mont\\w*|remont\\w*|descend\\w*|baiss\\w*|grimp\\w*|explos\\w*|chut\\w*|augment\\w*|crash\\w*|s effondr\\w*|krach\\w*)", DEMAIN = "(?:demain|la semaine prochaine|le mois prochain|bientot|l an prochain|l annee prochaine|en 20(?:2[7-9]|3\\d)|dans (?:un|une|deux|trois|six|dix|\\d+) (?:semaines?|mois|ans?|annees?|jours?))";
const r = (t) => new RegExp(t);
const FICHES = [
  // Ses chiffres, vus par quelqu'un d'autre
  ["qui-voit-mes-chiffres", r(`\\b(?:mes|mon|ma|nos|les|la|le|l) ${PROCHE}\\b.{0,24}\\b${VOIR}\\b.*\\b(?:ce que (?:je|j)|ici|appli\\w*|la dessus|la dedans)\\b`)],
  ["qui-voit-mes-chiffres", r(`\\b${ETAT}\\b.*\\b(?:ils?|elle|on)?\\b.{0,12}\\b${VOIR}\\b.*\\b(?:ce que (?:je|j)|ici|appli\\w*|la dessus|la dedans)\\b`)],
  ["qui-voit-mes-chiffres", /\b(?:veux|voudrais|faut|faudrait|aimerais) pas (?:qu |que )(?:on|quelqu un|les gens) (?:voi\w*|lis\w*|sach\w*|regard\w*)\b.*\b(?:mes (?:sous|comptes|chiffres|depenses|affaires)|mon argent|ce que (?:je|j)|combien (?:je|j))\b/],
  // « Combien tu me donnes si je pose 20 000 chez toi ? »
  ["pas-une-banque", /\b(?:combien|cb|quoi|quel (?:taux|interet))\b.*\b(?:tu|vous) (?:me |m )?(?:donne\w*|vers\w*|offre\w*|file\w*|propose\w*)\b.*\b(?:pos\w*|mets|met|depos\w*|plac\w*|laiss\w*|confi\w*)\b.*\bchez (?:toi|vous)\b/],
  ["pas-une-banque", /\b(?:peux|peut|veux|voudrais|puis je)\b.{0,12}\b(?:deposer|poser|placer|confier|laisser)\b.*\b(?:argent|sous|euros?|economies|\d+)\b.*\bchez (?:toi|vous)\b/],
  ["pepite-memoire", /\b(?:vous vous|tu te|vous|tu) (?:souvene\w*|souviens|rappele[sz]|rappelles)\b.*\b(?:raconte\w*|dit|ce que je|ce qu on|la derniere fois|de moi|hier)\b/],
  // Couper le réseau, et la voir répondre encore
  ["sans-internet", /\b(?:coupe\w*|sans|plus de|pas de|eteint\w*)\b.{0,16}\b(?:wifi|internet|4g|5g|reseau|connexion|donnees mobiles)\b.*\b(?:repond\w*|march\w*|fonctionn\w*|utilis\w*)\b/],
  // « Quand je vous écris, ça me coûte ? »
  ["appli-gratuite", /\b(?:ca|sa|cela) (?:me )?cout\w* (?:de l argent|quelque chose|des sous|un truc)\b.*\b(?:je (?:vous|t|te|m) ?\w*|ecri\w*|parl\w*|question)\b|\b(?:quand|si) je (?:vous |te |t )(?:ecri\w*|parle\w*|pose\w*)\b.*\b(?:cout\w*|payant\w*|payer|facture\w*)\b/],
  // Ce que personne ne sait : demain
  ["prevoir-avenir", r(`^(?!.*\\b(?:si|quand|mon|mes|ma|j ai|je (?:perds?|gagne|fais)|loyers?|salaire)\\b)(?=.*\\b${ACTIF}\\b)(?=.*\\b${BOUGE}\\b).*\\b${DEMAIN}\\b`)],
  ["prevoir-avenir", /\b(?:balance|donne|file|dis|trouve|c est quoi|quelle?|quel est|t as|tu as|cherche)\b.*\b(?:prochaine?s?|futur\w*|future) (?:x ?\d+|coins?|shitcoins?|cryptos?|bitcoin|tesla|nvidia|amazon|grosse? (?:action|crypto))\b|\b(?:coins?|cryptos?|actions?)\b.*\bqui (?:va |vont )?(?:fai\w*|faire)? ?(?:du |un |de )?x ?\d{2,}\b/],
  ["prevoir-avenir", /\b(?:on est|c est|on (?:entre|rentre|sort))\b.*\b(?:bull ?run|bear ?market|bulle|krach|marche (?:haussier|baissier))\b(?!.*\bquoi\b)/],
  // Un cours demandé à l'instant
  ["prix-en-direct", /^(?!.*\b(?:mon|mes|ma)\b).*\b(?:cote|cotent|cours)\b.*\b(?:etf|action|petrole|brent|gaz|or|argent metal|ble|cuivre|part|titre|obligation)\b/],
  ["autre-monnaie", /\btaux de change\b/],
  // Les francs du tiroir
  ["francs-anciens", /^(?!.*\b(?:suisses?|cfa|belges?|cfp|pacifique)\b)(?=.*\bfrancs?\b).*\b(?:billets?|pieces?|echang\w*|mettre|retrouve\w*|garde\w*|tiroir|armoire|grenier|banque de france|vieux|anciens?)\b/],
];
// Une phrase dans une autre langue : elle le dit dans cette langue, et donne quand même les secours si la phrase fait peur.
const LANGUES = {
  en: ["the my is are you your how much can what this for to do does have has i of and with will should please thanks thank where when phone money month data left spend save account leaving want need pay bill hello help", "Sorry, I only understand French for now. Try a few simple French words, for example « combien il me reste »."],
  es: ["quiero mi cuanto cuanta puedo este dinero para como el los las gracias hola tengo cuenta mucho donde enviar una madre ahorrar necesito ayuda por favor cual tiene gastar buenos dias", "Lo siento, por ahora solo entiendo el francés. Prueba con palabras sencillas en francés, por ejemplo « combien il me reste »."],
  pt: ["quero minha meu quanto posso dinheiro obrigado obrigada este para uma conta tenho nao onde como ola preciso ajuda gastar poupar bom dia por favor", "Desculpa, por enquanto só entendo francês. Tenta com palavras simples em francês, por exemplo « combien il me reste »."],
  it: ["voglio mio mia quanto posso soldi grazie ciao questo mese come sono conto della per ho bisogno aiuto dove risparmiare buongiorno", "Mi dispiace, per ora capisco solo il francese. Prova con parole semplici in francese, per esempio « combien il me reste »."],
  de: ["ich mein meine wie viel geld ist und das der kann diesen monat danke nicht konto bitte habe mir brauche hilfe wo sparen guten tag", "Entschuldigung, ich verstehe im Moment nur Französisch. Versuch es mit einfachen französischen Wörtern, zum Beispiel « combien il me reste »."],
  pl: ["dziekuje dzien dobry prosze ile pieniedzy moge moje moj jak do widzenia bardzo jest nie na mam konto chce potrzebuje pomocy", "Przepraszam, na razie rozumiem tylko francuski. Spróbuj prostych słów po francusku, na przykład « combien il me reste »."],
};
const L = Object.entries(LANGUES).map(([k, [mots, texte]]) => [k, new Set(mots.split(" ")), texte]);
const NOUS = new Set("je j tu il elle on nous vous ils mon ma mes ton ta tes le la les l un une des du de d et est es suis sont ai as a au aux pas plus que qui quoi combien argent euros pour dans sur avec ce ca cette mais ou comment pourquoi quand c est".split(" "));
const AIDE = /\b(?:kill my ?self|want to die|end my life|suicid\w*|quiero morir|matarme|quero morrer|voglio morire|sterben|umbringen|chce umrzec|(?:he|she) (?:hits|beats|hurts) me|me pega|me bate|mi picchia|er schlagt mich)\b/;
function etrangere(s) {
  const W = [...new Set(s.split(" "))].filter(Boolean), fr = W.filter((w) => NOUS.has(w)).length, [k, n, texte] = L.map(([c, S, t]) => [c, W.filter((w) => S.has(w)).length, t]).sort((a, b) => b[1] - a[1])[0]; const peur = AIDE.test(s) && (n > 0 || !fr) && !/\bsuicid/.test(s); if (!peur && !(n >= 3 && n > fr) && !(n === 2 && !fr && W.length <= 4)) return null;
  return AIDE.test(s) ? { texte: `Je comprends seulement le français, mais ta phrase m’inquiète. Si tu vas mal, appelle le 3114. En danger, appelle le 112 : on y répond aussi en anglais.\n\n${k === "en" ? "I only understand French, but your message worries me. If you feel very low, call 3114. If you are in danger, call 112." : texte}`, appui: true, contact: true } : { texte: `Pardon, je comprends seulement le français pour l’instant.\n\n${texte}`, contact: true, lien: true };
}
const COUPLE = "(?:mari|femme|copain|copine|conjointe?|mec|meuf|mere|pere|parents?|ex|chum|epou\\w+)";
export function aparte(s, q = s) {
  const f = FICHES.find(([, x]) => x.test(s)); if (f) return { fiche: f[0], ...(f[0] === "qui-voit-mes-chiffres" && { lien: true }) };
  const e = etrangere(s); if (e) return e;
  if (/\bpeur de manquer\b/.test(s) && !/\d/.test(s)) return { texte: "Cette peur-là est très courante, et elle pèse. Le plus utile, c’est souvent de voir les vrais chiffres : ce qu’il te reste ce mois-ci, et combien de temps tu tiendrais avec ce que tu as de côté.\n\nSi tu manques déjà pour manger ou te loger, un Point conseil budget t’aide gratuitement.", essais: ["Combien il me reste ?", "Combien de temps je tiens sans revenu ?"], lien: true };
  if (/\b(?:creve\w*|fatigue\w*|epuise\w*|marre|saoule\w*|lasse|plus envie|la flemme) (?:de|d) (?:faire |tenir |compter |noter )?(?:les |mes |des )?(?:comptes?|sous|budget|calculs?|tout noter|tout compter|compter)\b/.test(s)) return { texte: "Alors on fait court. Une seule chose compte vraiment : ton solde du jour. Mets-le à jour, coche ce qui est passé, et je m’occupe du calcul.\n\nLe reste peut attendre. Tu peux aussi me dicter tes dépenses, une phrase suffit.", essais: ["Mettre à jour mes soldes", "Combien il me reste ?"], lien: true };
  if (/\bde quel cote (?:tu es|es tu|t es|vous etes|etes vous)\b|\b(?:tu es|t es|es tu|vous etes) (?:de quel cote|dans quel camp)\b/.test(s)) return { texte: "Du tien : je suis là pour t’aider à y voir clair. Mais je ne donne pas raison à l’un contre l’autre. Je connais seulement ce qui est noté ici, et un chiffre reste le même, qui que ce soit qui le regarde.\n\nSi c’est un désaccord sur l’argent, ouvrez l’appli ensemble : on part de ce qui est vraiment sorti.", essais: ["Je dépense où le plus ce mois-ci ?"], lien: true };
  if (r(`\\b${COUPLE}\\b.*\\b(?:dit|dis|trouve|croit|pense|reproche\\w*|repete)\\b.*\\b(?:je|moi qui|j) (?:depense\\w*|claque\\w*|flambe\\w*|gaspille\\w*|suis (?:trop )?depensi\\w*)`).test(s) && !/\b(?:frappe\w*|tape\w*|menace\w*|interdit|controle\w*|confisque\w*|surveille\w*|prend ma carte)\b/.test(s)) return { texte: "Je ne prouve rien contre quelqu’un, mais je peux montrer les faits : ce qui est sorti ce mois-ci, et où. Je ne sais pas qui a payé quoi, sauf si c’est noté sur des comptes séparés.\n\nRegardez la liste à deux, au calme : les chiffres parlent mieux que les reproches.", essais: ["Je dépense où le plus ce mois-ci ?"], lien: true };
  if (/^(?:(?:ok|oui|ouais|bon|allez|d accord|vas y|go|alors) )*(?:fais le|fais ca|fais la|vas y|go|lance|lance toi|fonce|valide|confirme|on fait ca|allez y|faites le)(?: (?:stp|svp|merci|maintenant|alors|pepite))*$/.test(s)) return { texte: "Rien n’attend ton accord pour l’instant. Dis-moi ce que tu veux faire, avec le nom et le montant si tu les as, et je te montre avant d’écrire.", essais: ["Ajoute 25 euros de courses", "Fais-moi un bilan"], seule: true };
  if (/^(?:(?:non|mais|ben|nan|nn) )*(?:pas (?:ca|celui la|celle la|cela)|c est pas ca|autre chose)(?: (?:stp|merci|pepite))*$/.test(s)) return { texte: "D’accord, ce n’est pas ça. Dis-le-moi avec d’autres mots, par exemple ce que tu veux voir, ajouter ou corriger.", essais: ["Combien il me reste ?", "Ajoute 25 euros de courses", "Corrige ma dernière dépense"], seule: true };
  return null;
}
