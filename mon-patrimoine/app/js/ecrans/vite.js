// Aller plus vite : une seule carte par page pour tout remplir d'un coup, avec son IA ou avec ses documents. C'est la baguette, posée là où on en a besoin.
import { E, M, moisNom, moisReel } from "../etat.js";
import { h, ico, bouton } from "../ui.js";
import { pepite } from "../pepite.js";
import { moisAFaire } from "./baguette.js";
import { importPermis } from "./importer.js";
import { invitation } from "./pepite-accueil.js"; import { sansIA } from "../sans-ia.js";

const DOCS = { mois: "releve", patrimoine: "portefeuille" };
const notees = (m) => m.charges.length + m.revenus.filter((r) => !r.essai).length + m.versements.length + m.depenses.filter((d) => d.budget > 0 || d.ops?.length).length;
/** Son IA n'est proposée ici que si elle épargne vraiment du travail : rien n'est encore noté. Ensuite, la baguette reste en haut de l'écran, et la main va plus vite pour une ligne.
 *  Pour le mois : celui qu'on regarde s'il est passé, sinon celui qui se prépare ou qui court. rouge : le mois finit mal, on ne propose rien de payant. */
export function carteVite(ou = "mois", { rouge = false } = {}) {
  const m = M(); if (!m) return ""; const pat = ou === "patrimoine", reel = moisReel(), k = m.cle < reel ? m.cle : moisAFaire(), nom = k && moisNom(k), permis = importPermis(), docs = pat || m.cle <= reel; if (!k) return "";
  const vide = pat ? !E.actifs.length : !notees(m), x = docs && permis ? invitation(ou) : null, importer = (cl) => bouton("Mes documents", "importer", { cl, icone: "file-up", d: { v: DOCS[ou] } }), dite = x && `${h(x.titre)}${/[.!?…]$/.test(x.titre) ? "" : "."} ${h(x.texte)}`;
  if (!vide) return x ? `<div class="carte vite" data-k="vite">${pepite({ t: 54, humeur: x.humeur })}<div><b>${pat ? "Mettre à jour mon patrimoine" : `Compléter ${moisNom(m.cle)}`}</b><small>${dite}</small></div><div class="duo">${importer("creux")}</div></div>` : "";
  if (sansIA()) return docs && (pat || permis) ? `<div class="carte vite" data-k="vite">${pepite({ t: 54 })}<div><b>${pat ? "Remplir mon patrimoine" : `${k === m.cle ? "Remplir" : "Compléter"} ${moisNom(m.cle)}`}</b><small>${dite || (pat ? "Des relevés ou un tableau : tout se range, tu vérifies." : "Tes relevés de banque : tout se remplit, tu vérifies.")}</small></div><div class="duo">${importer("creux")}</div></div>` : docs && !permis && !rouge ? `<button class="lien" data-k="vite" data-a="importer" data-v="releve">Importer un relevé (abonnement)</button>` : "";
  const titre = pat ? "Remplir mon patrimoine" : `${k === m.cle ? "Remplir" : "Préparer"} ${nom}`, dit = !docs || !permis ? "Ton IA remplit, tu vérifies." : pat ? "Une phrase, des captures ou des PDF : tout se range, tu vérifies." : "Une phrase à ton IA, ou tes relevés : tout se remplit, tu vérifies.";
  return `<div class="carte vite" data-k="vite">${x ? pepite({ t: 54, humeur: x.humeur }) : `<span class="bag-or" aria-hidden="true">${ico("wand-sparkles", 26)}</span>`}<div><b>${titre}</b><small>${dite || dit}</small></div>
  <div class="duo">${bouton("Avec mon IA", "baguette", { cl: "dore", icone: "wand-sparkles", d: { v: ou, ...(k < reel ? { m: k } : {}) } })}${docs && (pat || permis) ? importer("creux") : ""}</div>
  ${docs && !pat && !permis && !rouge ? `<button class="lien" data-a="importer" data-v="releve">Ou importer un relevé (abonnement)</button>` : ""}</div>`;
}
