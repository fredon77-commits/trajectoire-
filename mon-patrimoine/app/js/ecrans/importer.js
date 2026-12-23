import { E, M, maj, photo, id, noterPatrimoine, compteNom, moisNom, parcours, auChangement } from "../etat.js";
import { releve, portefeuille, ranger, dejaNotees, soldeDuMois, appliquerReleve } from "../calculs/import.js";
import { h, ico, eur, agir, faire, bouton, aller, rendre, nav, dire, vibrer, pluie, dateCourte, pluriel, segments } from "../ui.js";
import { parle } from "../pepite.js";
import { lireFichier } from "../services/fichiers.js";

// Import d'un relevé ou d'un portefeuille. Le fichier est lu sur le téléphone.
const S = { ops: null, lignes: null, solde: null, autreMois: false, paires: new Map(), compte: null, nom: "", erreur: "" };
export function importer() {
  const complet = parcours() === "patrimoine", t = complet && nav.p.v === "portefeuille" ? "portefeuille" : "releve", m = M();
  return `<section class="page-importer" data-k="imp-${t}"><h1>Importer</h1>${!complet ? "" : segments("imp-type", [["releve", "Un relevé de compte"], ["portefeuille", "Un portefeuille"]], t, { nom: "Type de fichier" })}
  ${S.ops && t === "releve" ? apercuOps(m) : S.lignes && t === "portefeuille" ? apercuLignes() : `${parle(t === "releve" ? "Dans l’appli ou le site de ta banque, cherche « Exporter » ou « Télécharger mes opérations ». Prends le format CSV ou OFX." : "Chez ton courtier, ouvre ton portefeuille et cherche « Exporter ». Prends le format CSV.")}
  <label class="depot">${ico("file-up", 40)}<b>Choisir le fichier</b><small>${t === "releve" ? "CSV, OFX ou QIF" : "CSV"}</small><input type="file" accept="${t === "releve" ? ".csv,.ofx,.qfx,.qif,.txt,text/csv,text/plain,application/x-ofx" : ".csv,.txt,text/csv,text/plain"}" data-c="imp-fichier"></label>
  ${S.erreur ? `<div class="carte constat alerte">${ico("triangle-alert", 22)}<div><b>Fichier non reconnu</b><p>${h(S.erreur)} Essaie un autre format d’export.</p></div></div>` : ""}<p class="aide">${ico("lock", 16)} Le fichier est lu sur ton téléphone. Il n’est envoyé nulle part.</p>`}</section>`;
}
function apercuOps(m) {
  const dans = S.ops.filter((o) => o.date.startsWith(m.cle)), hors = S.ops.length - dans.length, D = dans.filter((o) => o.montant < 0), R = dans.filter((o) => o.montant > 0), n = D.filter((o) => o.poste).length;
  return `<p class="doux">${h(S.nom)} : ${pluriel(dans.length, "opération")} en ${moisNom(m.cle)}${hors ? `, ${hors} hors du mois ignorée${hors > 1 ? "s" : ""}` : ""}.</p>
  ${m.comptes.length > 1 ? `<div class="puces">${m.comptes.map((c) => `<button class="puce ${S.compte === c.id ? "on" : ""}" data-a="imp-compte" data-v="${c.id}">${h(compteNom(c.id, m))}</button>`).join("")}</div>` : ""}
  ${S.solde !== null ? `<div class="total"><span>Solde lu dans le fichier</span><b>${eur(S.solde)}</b></div>` : `<p class="aide">${ico("info", 16)} ${S.autreMois ? `Le solde de ce fichier n’est pas celui de ${moisNom(m.cle)}, je ne le prends pas.` : "Ce fichier ne donne pas ton solde."} Je te le demande juste après.</p>`}
  ${D.length ? `<h3>Dépenses à ranger</h3><p class="aide">${ico("info", 16)} J’ai rangé ce que j’ai reconnu. Change le poste si besoin, « ne pas importer » pour tes charges fixes déjà comptées.</p><div class="carte liste">${D.map((o) => `<div class="imp" data-k="${o.id}"><span><b>${h(o.libelle)}</b><small>${dateCourte(o.date)}${S.paires.has(o.id) && !o.poste ? " · déjà notée à la main" : ""}</small></span><em>${eur(o.montant)}</em><select data-c="imp-poste" data-v="${o.id}" aria-label="Poste pour ${h(o.libelle)}"><option value="" ${o.poste ? "" : "selected"}>Ne pas importer</option>${m.depenses.map((d) => `<option value="${d.id}" ${o.poste === d.id ? "selected" : ""}>${h(d.nom)}</option>`).join("")}</select></div>`).join("")}</div>` : `<p class="vide-texte">Aucune dépense de ${moisNom(m.cle)} dans ce fichier.</p>`}
  ${R.length ? `<p class="aide">${ico("info", 16)} ${pluriel(R.length, "rentrée")} d’argent (${eur(R.reduce((t, o) => t + o.montant, 0))}) : elles sont déjà dans ton solde, je ne les ajoute pas.</p>` : ""}
  <div class="collant">${bouton(n || S.solde !== null ? `Importer ${n ? pluriel(n, "dépense") : "le solde"}` : "Rien à importer", "imp-ok", { off: !n && S.solde === null, icone: "check" })}<button class="lien" data-a="imp-autre">Choisir un autre fichier</button></div>`;
}
const apercuLignes = () => `<p class="doux">${h(S.nom)} : ${pluriel(S.lignes.length, "ligne")} trouvée${S.lignes.length > 1 ? "s" : ""}.</p>${segments("imp-env", [["pea", "PEA"], ["cto", "Compte-titres"], ["assurance-vie", "Assurance vie"]], S.env || "pea", { nom: "Portefeuille" })}<div class="carte liste">${S.lignes.map((l) => `<div class="ligne-info"><span>${h(l.nom)}<small>${l.quantite.toLocaleString("fr-FR", { maximumFractionDigits: 6 })} × ${eur(l.prix)}</small></span><b>${eur(l.quantite * l.prix)}</b></div>`).join("")}</div><p class="aide">${ico("info", 16)} Une ligne qui porte le même nom sera mise à jour, pas doublée.</p><div class="collant">${bouton("Ajouter à mon patrimoine", "imp-lignes-ok", { icone: "check" })}<button class="lien" data-a="imp-autre">Choisir un autre fichier</button></div>`;
const vider = () => Object.assign(S, { ops: null, lignes: null, solde: null, autreMois: false, paires: new Map(), erreur: "" });
auChangement(vider);
const signature = (o) => `${o.date}|${o.montant}|${o.libelle}`;

agir({
  importer: (d) => { vider(); aller("importer", { v: d.v || "releve" }); }, "imp-type": (d) => { vider(); nav.p = { v: d.o }; rendre(); }, "imp-autre": () => { vider(); rendre(); },
  "imp-fichier": async (d, el) => {
    const f = el.files?.[0]; if (!f) return; vider(); S.nom = f.name;
    if (f.size > 8e6) { S.erreur = "Ce fichier est trop gros (8 Mo au plus)."; return rendre(); }
    try {
      const t = await lireFichier(f);
      if (nav.p.v === "portefeuille") { const r = portefeuille(t); S.erreur = r.erreur; S.lignes = r.erreur ? null : r.lignes; }
      else { const r = releve(t), m = M(), deja = new Set(m.depenses.flatMap((x) => (x.ops || []).map((o) => o.sig))), bon = r.solde !== null && soldeDuMois(r.ops, m.cle), O = r.ops.map((o) => ({ ...o, id: id(), sig: signature(o) }));
        S.erreur = r.erreur; S.solde = bon ? r.solde : null; S.autreMois = r.solde !== null && !bon; S.compte = m.comptes[0]?.id;
        S.paires = dejaNotees(O.filter((o) => !deja.has(o.sig)), m.depenses);
        S.ops = r.erreur ? null : O.map((o) => ({ ...o, poste: o.montant < 0 && !m.charges.some((c) => c.montant === -o.montant) && !deja.has(o.sig) && !S.paires.has(o.id) ? ranger(o.libelle, m.depenses) : null })); }
    } catch { S.erreur = "Je n’arrive pas à lire ce fichier."; } rendre();
  },
  "imp-poste": (d, el) => { S.ops.find((o) => o.id === d.v).poste = el.value || null; rendre(); }, "imp-compte": (d) => { S.compte = d.v; rendre(); }, "imp-env": (d) => { S.env = d.o; rendre(); },
  "imp-ok": () => {
    const m = M(), n = S.ops.filter((o) => o.poste && o.montant < 0 && o.date.startsWith(m.cle)).length, demander = S.solde === null; if (!n && demander) return;
    const r = photo(), mois = appliquerReleve(m, { ops: S.ops, solde: S.solde, compte: S.compte, paires: S.paires });
    maj(() => { E.mois[m.cle] = mois; });
    vider(); vibrer(); pluie(20); aller("mois", {}, { racine: true }); dire(n ? `${pluriel(n, "dépense")} importée${n > 1 ? "s" : ""}` : "Solde mis à jour", { annuler: r });
    if (demander) setTimeout(() => faire("soldes"), 350); // sans solde dans le fichier, on le recopie : rien n'est compté deux fois
  },
  "imp-lignes-ok": () => {
    const r = photo(), n = S.lignes.length, sans = (s) => s.trim().toLowerCase();
    maj(() => { for (const l of S.lignes) { const a = E.actifs.find((x) => sans(x.nom) === sans(l.nom)); if (a) Object.assign(a, { quantite: l.quantite, prix: l.prix, prixAchat: l.prixAchat ?? a.prixAchat ?? null, valeur: null, cout: null }); else E.actifs.push({ id: id(), classe: /etf|ucits|tracker|amundi|ishares|lyxor|vanguard/i.test(l.nom) ? "etf" : "action", nom: l.nom, quantite: l.quantite, prix: l.prix, prixAchat: l.prixAchat, valeur: null, cout: null, enveloppe: S.env || "pea", plateforme: "" }); } noterPatrimoine(); });
    vider(); vibrer(); pluie(20); aller("patrimoine", {}, { racine: true }); dire(`${pluriel(n, "ligne")} importée${n > 1 ? "s" : ""}`, { annuler: r });
  },
});
