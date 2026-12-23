// Écrit SOURCES.md à partir du registre : ainsi il ne ment jamais sur ce que contient le dossier.
export function sources(attendu) {
  const L = Object.entries(attendu), banques = L.filter(([, a]) => a.forme !== "piège"), par = (x) => banques.filter(([, a]) => a.forme === x), nb = (x) => new Set(banques.map(([, a]) => a[x])).size;
  const t = (l) => ["| Fichier | Banque | Pays | D'où vient la forme | À savoir |", "|---|---|---|---|---|", ...l.map(([k, a]) => `| \`${k}\` | ${a.banque} | ${a.pays} | ${a.source || "—"} | ${a.note || ""} |`)].join("\n");
  return `# D'où viennent les formes des relevés d'essai

Tous les relevés de ce dossier sont **fictifs** : noms, montants, IBAN et numéros inventés. Aucun n'est un vrai relevé, et seuls des noms de colonnes et des lignes d'en-tête reprennent ce que montrent les sources.

${banques.length} relevés de banques, ${nb("pays")} pays, ${nb("banque")} établissements, et ${L.length - banques.length} fichiers pièges.

- **Forme réelle** (${par("réelle").length}) : les noms et l'ordre des colonnes, ou la disposition, ont été lus dans un convertisseur public ou un de ses exemples (paquets PyPI et npm ouverts comme de simples données, jamais installés ni exécutés), ou dans un extrait affiché par la recherche web. Une banque change parfois ses exports : la forme était vraie pour l'auteur de l'outil, elle peut dater. ${par("réelle").filter(([, a]) => /suppos|abrég/.test(a.source)).length} de ces fichiers gardent une part supposée, écrite dans leur ligne.
- **Norme** (${par("norme").length}) : le format est normalisé (OFX, QIF, CAMT.053, MT940, CFONB 120). Le fichier suit la norme ; le détail propre à la banque n'a pas été vérifié.
- **Forme supposée** (${par("supposée").length}) : aucune source lisible trouvée. La forme est imaginée d'après les usages du pays. **Un bon résultat sur ces fichiers ne prouve pas que le vrai export de la banque se lit.**

Limite de la recherche : le réseau de la session bloquait les sites des banques et la plupart des pages d'aide. Les sources sont donc surtout des paquets de code publiés, pas les banques elles-mêmes. Aucun dépôt GitHub n'a été ouvert.

Conventions de \`attendu.json\` : montants en centièmes de l'unité monétaire, même pour les monnaies sans décimale (1 200 yens = 120000) ; opérations en attente, refusées ou annulées non comptées ; frais déduits du montant quand ils sont à part (Revolut).

## Formes réelles

${t(par("réelle"))}

## Formats normalisés

${t(par("norme"))}

## Formes supposées

${t(par("supposée"))}

## Fichiers pièges

« lu » : doit être lu seul. « prudent » : juste, ou demande d'aide, ou refus, ou alerte, mais jamais faux en silence. « refus » : aucune opération rendue. « alerte » : le fichier est incohérent, il faut le dire.

| Fichier | Attendu | Piège |
|---|---|---|
${L.filter(([, a]) => a.forme === "piège").map(([k, a]) => `| \`${k}\` | ${a.mode} | ${a.note} |`).join("\n")}
`;
}
