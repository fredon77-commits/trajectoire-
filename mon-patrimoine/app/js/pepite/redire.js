// Quelques tournures que tout le monde emploie, redites comme comprendre.js les lit déjà. redire(phrase) -> la phrase plus simple, ou null si rien ne change.
// Rien n'est ajouté ni supposé : les mêmes noms, les mêmes nombres. La sécurité a déjà jugé la phrase d'origine (cerveau.js).
const N = "(\\d{1,3}(?:[ \\u00a0\\u202f.]\\d{3})+(?:,\\d{1,2})?|\\d+(?:[.,]\\d{1,2})?)", E = "\\s*(?:€|euros?|balles|e(?!\\p{L}))?", r = (t) => new RegExp(t, "iu");
const nombre = (x) => parseFloat(x.replace(/[ \u00a0\u202f]|\.(?=\d{3})/g, "").replace(",", ".")), beau = (v) => String(+v.toFixed(2)).replace(".", ","), jour = (j) => +j >= 1 && +j <= 31;
const PROCHES = "(?:ma|mon|mes|sa|son|ses|leur|un|une)?\\s*(?:m[èe]re|p[èe]re|maman|papa|s(?:œ|oe)ur|fr[èe]re|fils|fille|enfants?|femme|mari|copain|copine|ami\\p{L}*|pote|cousin\\p{L}*|coloc\\p{L}*|voisin\\p{L}*|parents|ex)";
const REGLES = [
  // « …, ne le dites pas à mon fils » : un secret de cadeau, pas un refus
  [r("\\s*[,;.(]\\s*(?:mais\\s+|et\\s+|surtout\\s+)*(?:ne\\s+)?(?:le\\s+|lui\\s+|rien\\s+)*(?:dis|dites|r[ée]p[èe]te[sz]?|parle[sz]?)(?:[\\s-]+(?:le|lui|en))*\\s+(?:pas|rien)\\s+(?:à|a)\\s+[^,;.]*[.!)]*\\s*$"), () => ""],
  // « bascule la mutuelle du 5 au 10 »
  [r("^\\s*(?:bascule|passe|d[ée]cale|d[ée]place|change|mets?|avance|recule)[sz]?\\s+(.{2,40}?)\\s+du\\s+(\\d{1,2})\\s+au\\s+(\\d{1,2})(?:\\s+du\\s+mois)?\\s*[.!]*$"), (x, q, a, b) => (jour(a) && jour(b) ? `${q} passe le ${b} au lieu du ${a}` : x)],
  // « rent 1150 + hydro 90, rentre ça dans mes charges »
  [r("^(.*\\d.*?)\\s*[,;.:]?\\s*(?:rentre|mets?|note|ajoute|colle|range|enregistre|inscris)[sz]?[\\s-]*(?:moi\\s+)?(?:[çc]a|tout\\s+[çc]a|tout|les|le\\s+tout)\\s+(?:dans|en|aux?)\\s+(?:mes\\s+|les\\s+|nos\\s+)?(charges|d[ée]penses|revenus)(?:\\s+fixes?)?(?:\\s+(?:stp|svp|merci))?\\s*[.!]*$"), (x, q, ou) => (!/\+/.test(q) && !/(?:rentre|colle|enregistre|inscris)[sz]?[\s-]*(?:moi\s+)?(?:[çc]a|tout|les?)(?!\p{L})/iu.test(x) ? x : q.split(/\s*(?:\+|,|\bet\b)\s*/).filter((y) => /\d/.test(y)).map((y) => `ajoute ${y.trim()} en ${/charges/i.test(ou) ? "charge fixe" : ou}`).join(", "))],
  // « pension alimentaire 380 par mois à mon ex, à mettre en charge fixe le 1er »
  [r(`^\\s*(?!(?:ajoute|mets?|note|rajoute|et|je|j['’]|on)(?!\\p{L}))([\\p{L}][\\p{L}'’ -]{2,38}?)\\s+(?:de\\s+)?${N}${E}\\s*(?:par\\s+mois|/\\s*mois|chaque\\s+mois|tous\\s+les\\s+mois)?(?:\\s+(?:à|pour)\\s+[\\p{L}'’ ]{2,25})?\\s*,\\s*(?:c['’]est\\s+)?(?:à|il\\s+faut|faut|tu\\s+peux)\\s+(?:le\\s+|la\\s+)?(?:mettre|noter|ranger|ajouter)\\s+(?:dans|en)\\s+(?:les\\s+|mes\\s+)?charges?(?:\\s+fixes?)?(\\s+le\\s+\\d{1,2}(?:er)?)?\\s*[.!]*$`), (x, q, n, j) => `ajoute ${q} ${n} euros en charge fixe${j || ""}`],
  // « assurance décennale 2700 par an, faut diviser par mois et mettre dans les charges »
  [r(`^\\s*(?:ajoute\\s+)?([\\p{L}][\\p{L}'’ -]{2,38}?)\\s+(?:de\\s+)?${N}${E}\\s*(?:par\\s+an|/\\s*an|l['’]ann[ée]e|à\\s+l['’]ann[ée]e)\\s*,?\\s*[^\\d]{0,20}\\bdivis\\p{L}*\\s+(?:[çc]a\\s+)?(?:par|en|sur)\\s+(?:mois|12|douze)(?=.*(?:charge|mets?|mettre|ajoute|note)).*$`), (x, q, n) => `ajoute ${q} ${beau(nombre(n) / 12)} euros en charge fixe`],
  // « change la valeur de l'appartement de Nantes, l'agence me l'a estimé 187 000 »
  [r(`^\\s*(?:change|corrige|modifie|actualise|mets?\\s+[àa]\\s+jour)[rz]?\\s+(?:la\\s+valeur|le\\s+prix|l['’]estimation)\\s+(?:de\\s+la\\s+|de\\s+l['’]|du\\s+|de\\s+(?:mon|ma|notre)\\s+|de\\s+)(.{3,45}?)\\s*[,;:]\\s*[^\\d]*?${N}\\s*(k|mille)?${E}\\s*[.!]*$`), (x, q, n, k) => `${q} vaut ${beau(nombre(n) * (k ? 1000 : 1))} euros`],
  // « la roue est cassée, j'ai donné 35 au monsieur de la réparation »
  [r(`^(?:[^\\d]{3,60}?\\s)??(?:j['’]?ai|on\\s+a)\\s+(?:donn|fil|laiss|vers|refil|gliss|l[âa]ch)[ée]\\s+${N}${E}\\s+(?:au|à\\s+la|à\\s+l['’]|à\\s+un|à\\s+une|aux)\\s*(?!${PROCHES}(?!\\p{L})|banque|caisse|livret|compte|pea|bourse|total|d[ée]but|d[ée]part|fur|mois|jour|[ée]cole\\s+de\\s+mon)(\\p{L}[\\p{L}'’ -]{2,34}?)\\s*[.!]*$`), (x, n, q) => `j’ai payé ${n} euros à ${q.replace(/^(?:monsieur|dame|gars|type|mec|madame)\s+(?:de\s+(?:la\s+)?|du\s+|des\s+|qui\s+)/iu, "")}`.replace(/ à (?=\p{L}[\p{L}'’ -]*$)/u, " de ")],
];
export function redire(phrase) {
  let p = String(phrase ?? ""); if (!/\d/.test(p) || p.length > 200 || /\?\s*$/.test(p)) return null; const d = p; for (const [re, par] of REGLES) p = p.replace(re, par).trim(); return p && p !== d.trim() ? p : null;
}
