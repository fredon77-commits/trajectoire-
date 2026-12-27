// Correction automatique de l'orthographe et d'un peu de grammaire, quand un mot est fini. Tout se fait sur l'appareil : rien n'est envoyé.
// Seulement des formes fausses à coup sûr : dans le doute, on ne touche pas. Si la personne remet son mot, il reste. (Le correcteur du téléphone est activé dans gestes.js.)
const MOTS = Object.fromEntries("depense:dépense depenses:dépenses depence:dépense depences:dépenses dépence:dépense dépences:dépenses epargne:épargne electricite:électricité electricité:électricité éléctricité:électricité ecole:école creche:crèche medecin:médecin medicament:médicament medicaments:médicaments sante:santé telephone:téléphone vetement:vêtement vetements:vêtements cinema:cinéma peage:péage impot:impôt impots:impôts credit:crédit societe:société generale:générale securite:sécurité epicerie:épicerie interet:intérêt interets:intérêts periode:période categorie:catégorie categories:catégories activite:activité velo:vélo metro:métro gouter:goûter fevrier:février aout:août decembre:décembre ete:été tres:très apres:après deja:déjà voila:voilà meme:même etre:être bientot:bientôt plutot:plutôt francais:français ca:ça garcon:garçon recu:reçu abonement:abonnement abonements:abonnements abonnemant:abonnement abbonnement:abonnement asurance:assurance assurence:assurance restorant:restaurant remboursment:remboursement boulangrie:boulangerie farmacie:pharmacie parmacie:pharmacie parmis:parmi malgrés:malgré biensur:bien_sûr biensûr:bien_sûr aujourdhui:aujourd’hui aujourdui:aujourd’hui apartement:appartement addresse:adresse connection:connexion language:langage suplement:supplément ocasion:occasion developement:développement chaques:chaque beaucou:beaucoup cest:c’est jai:j’ai".split(" ").map((x) => x.replace("_", " ").split(":")));

const entier = (source) => new RegExp(String.raw`(?<![\p{L}\p{N}-])(?:${source})(?![\p{L}\p{N}'’-])`, "giu");
const accent = (v) => v.replace(/^d[eé](?=pens)/i, (x) => `${x[0]}é`).replace(/^e(?=conom|pargn)/i, "é");
// La grammaire : des tournures qui ne laissent pas de doute.
const REGLES = [
  [entier("j ai"), () => "j’ai"], [entier("c est"), () => "c’est"], [entier("sa va"), () => "ça va"], [entier("tout les"), () => "tous les"], [entier("toute les"), () => "toutes les"],
  // « j’ai payer » : « j’ai payé »
  [entier("(j['’]ai|jai|tu as|il a|elle a|on a|nous avons|vous avez|ils ont|elles ont)( pas)? (acheter|payer|d[ée]penser|d[ée]pense|donner|commander|retirer|rembourser|changer|manger|noter|ajouter|toucher|[ée]conomiser|[ée]pargner|[ée]pargne)"), (m, qui, pas, v) => `${qui}${pas || ""} ${accent(v.replace(/er$|e$/i, "é"))}`],
  // « je vais payé » : « je vais payer »
  [entier("(vais|vas|va|vont|allons|allez|pour) (achet|pay|d[ée]pens|donn|command|retir|rembours|chang|mang|not|ajout|touch|[ée]conomis|[ée]pargn)é"), (m, avant, radical) => `${avant} ${accent(`${radical}er`)}`],
  // « mes course » : « mes courses »
  [entier("(mes|ces|des|tes|nos|vos|ses|plusieurs|quelques) (d[ée]pense|course|charge|facture|abonnement|imp[oô]t|revenu|m[ée]dicament|v[êe]tement|cadeau)"), (m, det, nom) => `${det} ${nom}${nom.toLowerCase() === "cadeau" ? "x" : "s"}`],
  [entier(String.raw`\p{L}+`), (m) => (Object.hasOwn(MOTS, m.toLowerCase()) ? MOTS[m.toLowerCase()] : m)],
];

// Ni mot de passe (même affiché), ni code, ni montant, ni prénom ou nom de personne.
const INTERDIT = '.c-secret input, .c-nom, .c-six, .c-code, [inputmode="numeric"], [inputmode="decimal"], [inputmode="email"], [autocomplete="username"], [autocomplete="name"], [autocomplete="given-name"], [data-i="prenom"], [data-i="personne-nom"]';
const libre = (el) => !!el?.matches?.('textarea, input[type="text"], input:not([type])') && !el.matches(INTERDIT) && !el.value.includes("@");
const memoire = new WeakMap(); let tape = null;
const de = (el) => memoire.get(el) || memoire.set(el, { vu: "", faits: new Map() }).get(el);

function corrige(el, texte) {
  const { faits } = de(el), ici = el.value.toLowerCase();
  return REGLES.reduce((t, [regle, faire]) => t.replace(regle, (m, ...g) => {
    if (m === m.toUpperCase()) return m; // les libellés de banque et les sigles (« CB », « CA ») restent tels quels
    let n = faire(m, ...g); if (n === m) return m; if (m[0] !== m[0].toLowerCase()) n = n[0].toUpperCase() + n.slice(1);
    const k = m.toLowerCase(); if (faits.has(k) && !ici.includes(faits.get(k))) return m; // la personne a remis son mot : on le lui laisse
    faits.set(k, n.toLowerCase()); return n;
  }), texte);
}
function poser(el, neuf, curseur) {
  if (neuf === el.value || (el.maxLength > 0 && neuf.length > el.maxLength)) return false;
  const la = curseur + neuf.length - el.value.length; el.value = neuf; de(el).vu = neuf; if (document.activeElement === el) el.setSelectionRange(la, la); return true;
}
// Le dernier mot, quand on quitte le champ ou qu'on valide.
function finir(el) {
  if (!el || el !== tape || !el.isConnected || !libre(el)) return; tape = null;
  if (poser(el, corrige(el, el.value), el.selectionStart)) el.dispatchEvent(new Event("input", { bubbles: true }));
}
// En capture : l'appli lit le texte déjà corrigé.
document.addEventListener("input", (ev) => {
  const el = ev.target; if (!libre(el)) return; const m = de(el), v = el.value; if (v.length <= 1 && m.vu.length > 2) m.faits.clear(); m.vu = v;
  if (!ev.inputType) return; tape = el; const p = el.selectionStart;
  if (ev.isComposing || !ev.inputType.startsWith("insert") || !/[\s.,;:!?]/.test(v[p - 1] || "")) return;
  poser(el, corrige(el, v.slice(0, p)) + v.slice(p), p);
}, true);
document.addEventListener("focusout", (ev) => finir(ev.target));
document.addEventListener("keydown", (ev) => { if (ev.key === "Enter" && !ev.isComposing) finir(ev.target); }, true);
document.addEventListener("click", (ev) => { if (ev.target !== tape) finir(tape); }, true);
