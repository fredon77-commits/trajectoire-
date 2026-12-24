import { agir, ouvrir, feuille, rendre, bouton, ico } from "../ui.js";
// Les textes légaux s'ouvrent dans l'appli : même page, sans navigateur, même hors connexion.
const NOMS = { confidentialite: "Confidentialité", conditions: "Conditions", "regles-communaute": "Règles du salon", "supprimer-mon-compte": "Supprimer mon compte", sources: "Sources et licences" };
const pages = {};
const charger = async (id) => {
  pages[id] = null;
  try {
    const r = await fetch(`legal/${id}.html`); if (!r.ok) throw 0;
    const d = new DOMParser().parseFromString(await r.text(), "text/html"), m = d.querySelector("main"); if (!m) throw 0;
    for (const a of m.querySelectorAll("a[href]")) { const v = a.getAttribute("href"), k = v.match(/^(?:\.?\/)?([a-z-]+)\.html/)?.[1]; if (NOMS[k]) { a.setAttribute("href", "#"); a.dataset.a = "legal"; a.dataset.v = k; } else if (/^https:/.test(v)) { a.target = "_blank"; a.rel = "noopener"; } }
    pages[id] = `<p class="doux">${d.querySelector(".date")?.innerHTML || ""}</p>` + m.innerHTML;
  } catch { pages[id] = false; }
  rendre();
};
export const legal = (id, texte = NOMS[id]) => `<button class="lien" data-a="legal" data-v="${id}">${texte}</button>`;
agir({
  legal: ({ v }) => { if (!NOMS[v]) return; if (!pages[v]) charger(v); ouvrir("legal-" + v, () => feuille(NOMS[v], pages[v] ? `<div class="legal">${pages[v]}</div>` : pages[v] === false ? `<div class="vide">${ico("triangle-alert", 30)}<p>Ce texte n’a pas pu s’ouvrir.</p>${bouton("Réessayer", "legal", { d: { v } })}</div>` : `<p class="doux" role="status">Ouverture…</p>`)); },
});
