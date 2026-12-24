// La FAQ et les taux de l'application, mis en texte pour Pépite.
// Les deux fichiers sont lus tels quels : une seule source de vérité pour l'appli et pour le serveur.

const texte = (v) => (Array.isArray(v) || (v && typeof v === "object") ? JSON.stringify(v).replace(/"/g, "") : String(v).replace(".", ","));

function ligneFiscale([cle, v]) {
  if (v?.valeur === undefined || v.valeur === null) return null;
  return `- ${cle} : ${texte(v.valeur)} ${v.unite ?? ""}. ${v.note ?? ""}`;
}

function lignePlacement(p) {
  const taux = typeof p.taux === "number" ? `taux ${texte(p.taux)} % par an` : p.estime && p.fourchette ? `hypothèse de ${texte(p.fourchette[0])} à ${texte(p.fourchette[1])} % par an, jamais garantie` : "rendement non garanti ou à vérifier";
  return `- ${p.nom} : ${p.phrase} ${taux}. Plafond : ${p.plafond ? `${p.plafond} €` : "aucun ou à vérifier"}. ${p.impot ?? ""} ${p.conditions ?? ""}`;
}

/** Les taux, et seulement les fiches utiles à une question : pour la page d'essai, où chaque lecture compte dans le forfait de la personne. */
export async function savoirPour(ids) {
  const [{ PLACEMENTS, FISCAL, VERIFIE }, { FAQ }] = await Promise.all([import("../../app/js/contenu/taux.js"), import("../../app/js/contenu/faq.js")]);
  return `# Taux et règles, vérifiés le ${VERIFIE}\n${PLACEMENTS.map(lignePlacement).join("\n")}\n${Object.entries(FISCAL).map(ligneFiscale).filter(Boolean).join("\n")}\n\n# Fiches de l'application\n${FAQ.filter((f) => ids.includes(f.id)).map((f) => `## ${f.q}\n${f.r}`).join("\n")}`;
}

let savoir; // préparé une fois par machine

/** Texte de référence de Pépite. Si un fichier manque, elle le sait et renvoie vers les sites officiels. */
export function chargerSavoir() {
  savoir ??= (async () => {
    const parties = [];
    try {
      const { PLACEMENTS, FISCAL, VERIFIE } = await import("../../app/js/contenu/taux.js");
      parties.push(`# Taux et règles, vérifiés le ${VERIFIE}\n${PLACEMENTS.map(lignePlacement).join("\n")}\n${Object.entries(FISCAL).map(ligneFiscale).filter(Boolean).join("\n")}`);
    } catch {
      parties.push("# Taux et règles\nTu n'as aucun chiffre à jour. Ne donne aucun taux, plafond ou barème : renvoie vers service-public.fr ou banque-france.fr.");
    }
    try {
      const { FAQ } = await import("../../app/js/contenu/faq.js");
      parties.push(`# Foire aux questions de l'application\n${FAQ.map((f) => `## ${f.q}\n${f.r}`).join("\n")}`);
    } catch {
      parties.push("# Foire aux questions\nElle n'est pas disponible : reste sur des explications générales.");
    }
    return parties.join("\n\n");
  })();
  return savoir;
}
