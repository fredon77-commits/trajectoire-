// Aller plus vite : une seule carte par page pour tout remplir d'un coup, avec son IA ou avec ses documents. C'est la baguette, posée là où on en a besoin.
import { E, M, moisNom, moisReel } from "../etat.js";
import { h, ico, bouton } from "../ui.js";
import { pepite } from "../pepite.js";
import { moisAFaire } from "./baguette.js";
import { importPermis } from "./importer.js";
import { invitation } from "./pepite-accueil.js";

const DOCS = { mois: "releve", patrimoine: "portefeuille" };
/** Pour le mois : celui qu'on regarde s'il est passé, sinon celui qui se prépare ou qui court. rouge : le mois finit mal, on ne propose rien de payant. */
export function carteVite(ou = "mois", { rouge = false } = {}) {
  const m = M(); if (!m) return ""; const pat = ou === "patrimoine", reel = moisReel(), k = m.cle < reel ? m.cle : moisAFaire(), nom = k && moisNom(k), lance = !!E.mois[k]?.genere, permis = importPermis(), docs = pat || m.cle <= reel; if (!k) return "";
  const titre = pat ? "Mettre à jour mon patrimoine" : `${lance ? "Compléter" : k === m.cle ? "Remplir" : "Préparer"} ${nom}`, x = docs && permis ? invitation(ou) : null;
  const dit = pat ? "Ton IA te connaît déjà, ou dépose tes captures et tes PDF : je range tout." : !permis || !docs ? (lance ? "Un oubli, un abonnement en plus ? Ton IA l’ajoute, et tu vois l’effet avant de valider." : "Ton IA te connaît déjà ? Sa réponse remplit tout le mois, et tu vérifies.")
    : k !== m.cle ? `Ton IA prépare ${nom}. Tes relevés complètent ${moisNom(m.cle)}.` : lance ? "Ton IA ou ton relevé ajoute ce qui manque, et tu vois l’effet avant de valider." : "Ton IA te connaît déjà, ou dépose tes relevés : tout se remplit, tu vérifies.";
  return `<div class="carte vite" data-k="vite">${x ? pepite({ t: 54, humeur: x.humeur }) : `<span class="bag-or" aria-hidden="true">${ico("wand-sparkles", 26)}</span>`}<div><b>${titre}</b><small>${x ? `${h(x.titre)}${/[.!?…]$/.test(x.titre) ? "" : "."} ${h(x.texte)}` : dit}</small></div>
  <div class="duo">${bouton("Avec mon IA", "baguette", { cl: "dore", icone: "wand-sparkles", d: { v: ou, ...(k < reel ? { m: k } : {}) } })}${docs && (pat || permis) ? bouton("Mes documents", "importer", { cl: "creux", icone: "file-up", d: { v: DOCS[ou] } }) : ""}</div>
  ${docs && !pat && !permis && !rouge ? `<button class="lien" data-a="importer" data-v="releve">Ou importer un relevé (abonnement)</button>` : ""}</div>`;
}
