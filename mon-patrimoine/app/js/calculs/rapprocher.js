// Ajoute au patrimoine des lignes lues ailleurs (relevé de courtier, tableau, Finary), avec un aperçu et sans jamais créer de doublon.
//
// Une ligne lue : celle de lirePortefeuille (import.js) { nom, isin, symbole, quantite, prix, prixAchat, valeur, cout, devise }, et, si on les connaît, { date, classe, enveloppe, plateforme, taux, ops, lien }.
// rapprocher(lignes, actifs, { enveloppe, plateforme, qui, premier, date }) -> [{ ligne, etat, actif, choix, classe, change, motif, demander }], sans rien modifier.
//   etat : "connu" (sera mis à jour), "proche" (demander : la même ou une nouvelle ? choix = ids possibles), "nouveau", "a-completer" (motif : "devise", "montant", "nom" ou "type").
//   classe : le type deviné, ou null. change : { quantite: [avant, après], prix, prixAchat, valeur }, seulement ce qui bouge. demander : vrai si un montant change sans qu'on sache si c'est un versement ou un gain.
// integrer(E, choisis, { jour, id }) -> { crees, changes, aVerifier } (des ids). choisis : [{ ligne, actif: id ou null pour créer, classe, quoi: "versement" ou "gain" si on le sait }]. À appeler dans maj(), avec photo() pour Annuler, puis noterPatrimoine().
//   Ce qui a été renommé, reclassé ou corrigé à la main ne bouge pas.
import { classeDe, aParts, accorder, ajouterOp, valoriser, changerValeur, verserOuGagner, clePortefeuille, opsDe, derouler, jourDe } from "./mouvements.js";
import { classeDuNom } from "./patrimoine.js";

const plat = (s) => String(s || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim(), VIDES = new Set("ucits etf acc dist eur usd the sa se nv plc inc de la le les du des of c d".split(" ")), utiles = (s) => plat(s).split(" ").filter((x) => x.length > 1 && !VIDES.has(x));
const code = (l) => (l.isin || (l.lien?.crypto ? l.symbole : "") || "").toUpperCase(), euro = (l) => !l.devise || l.devise === "EUR", nb = (x) => (typeof x === "number" && Number.isFinite(x) ? x : null);
// Un prix dans une autre monnaie n'est jamais enregistré comme des euros.
const enEuros = (l) => (euro(l) ? l : { ...l, prix: null, prixAchat: null, valeur: null, cout: null, ops: null });

export function devinerClasse(l, enveloppe) {
  if (l.classe) return l.classe; const n = plat(l.nom), s = String(l.symbole || "").toUpperCase(); if (enveloppe === "crypto") return s === "BTC" || /\bbitcoin\b/.test(n) ? "bitcoin" : s === "ETH" || /\bethereum\b/.test(n) ? "ethereum" : /^(USDT|USDC|DAI|EURC|FDUSD)$/.test(s) ? "stablecoin" : "altcoin";
  if (/\b(etf|ucits|tracker|ishares|xtrackers|lyxor)\b/.test(n)) return "etf"; const c = classeDuNom(l.nom); if (c) return c; if (/\bopc(vm)?\b|\bsicav\b|\bfcp\b/.test(n)) return "fonds"; if (enveloppe === "assurance-vie" || enveloppe === "per") return l.quantite ? "unites-de-compte" : null;
  return l.quantite && (l.isin || l.symbole) ? "action" : null;
}
const ressemble = (a, b) => { const A = utiles(a), B = utiles(b); if (!A.length || !B.length) return false; const n = A.filter((x) => B.includes(x)).length; return n / Math.min(A.length, B.length) >= 0.75 && n >= Math.min(2, A.length, B.length); };

// Un montant global qui change : le total versé, s'il est écrit des deux côtés, dit ce qui a été ajouté. Sinon, seule la personne le sait.
const verseLu = (a, l) => (nb(l.cout) !== null && nb(a.cout) !== null ? l.cout - a.cout : null);
const demander = (a, l, d) => !(l.quantite > 0) && nb(l.valeur) !== null && !aParts(a) && !classeDe(a).dette && !(a.maj && d < a.maj) && verseLu(a, l) === null && verserOuGagner(a, l.valeur, d) === "demander";

export function rapprocher(lignes, actifs, { enveloppe = null, plateforme = "", qui = null, premier = null, date = null } = {}) {
  const pris = new Set(), biens = actifs.filter((a) => a && a.classe);
  return lignes.map((brute) => {
    const ligne = { date, enveloppe, plateforme, ...Object.fromEntries(Object.entries(brute).filter(([, v]) => v !== undefined)), ...(qui ? { qui } : {}) }, l = enEuros(ligne), c = code(l), n = plat(l.nom), classe = devinerClasse(l, ligne.enveloppe);
    // Au même endroit : même enveloppe et même personne ; la plateforme départage seulement si les deux sont connues.
    const ici = (a) => { const [e, p, q] = clePortefeuille(a, premier).split("|"), [f, r, s] = clePortefeuille({ classe: a.classe, enveloppe: ligne.enveloppe || a.enveloppe, plateforme: ligne.plateforme, qui: ligne.qui }, premier).split("|"); return e === f && (!p || !r || p === r) && (!q || !s || q === s); };
    const lie = ligne.lien && biens.find((a) => a.lien?.source === ligne.lien.source && a.lien.id === ligne.lien.id), libres = biens.filter((a) => !pris.has(a.id) && !(ligne.lien && a.lien)), meme = (a) => (l.classe === "especes-titres" && euro(ligne) && a.classe === l.classe) || (c && a.ref?.code ? a.ref.code.toUpperCase() === c : !!n && plat(a.nom) === n), exacts = libres.filter((a) => meme(a) && ici(a));
    const sur = lie || (exacts.length === 1 ? exacts[0] : null), choix = sur ? [sur.id] : [...new Set([...exacts, ...libres.filter(meme), ...libres.filter((a) => !(c && a.ref?.code) && ici(a) && ressemble(a.nom, l.nom))].map((a) => a.id))]; if (sur) pris.add(sur.id);
    const montant = l.quantite > 0 || nb(l.valeur) !== null, motif = !euro(ligne) ? "devise" : !montant ? "montant" : !n && !sur ? "nom" : !sur && !classe && !choix.length ? "type" : null, change = {};
    if (sur) for (const k of ["quantite", "prix", "prixAchat", "valeur"]) { const v = nb(l[k]), w = nb(sur[k]); if (v !== null && (k !== "valeur" || !(l.quantite > 0)) && v !== w && !(w && Math.abs(v - w) / Math.abs(w) < 1e-6)) change[k] = [w, v]; }
    return { ligne, etat: motif ? "a-completer" : sur ? "connu" : choix.length ? "proche" : "nouveau", actif: sur?.id ?? null, choix, classe: sur?.classe ?? classe, change, motif, demander: !!sur && demander(sur, l, ligne.date || jourDe()) };
  });
}

// Les achats et ventes lus ne servent que s'ils retombent sur la quantité détenue : une histoire incomplète donnerait un faux gain.
const opsSures = (l) => { if (!l.ops?.length || !(l.quantite > 0)) return null; const r = derouler(l.ops, true); return !r.erreur && Math.abs(r.q - l.quantite) <= Math.max(1e-8, l.quantite * 1e-6) ? l.ops : null; };
export function integrer(E, choisis, { jour = jourDe(), id }) {
  const R = { crees: [], changes: [], aVerifier: [] };
  for (const x of choisis) {
    const brut = x.ligne, l = enEuros(brut), d = l.date && l.date <= jour ? l.date : jour, parts = l.quantite > 0, c = code(l), ref = c ? { type: l.isin ? "isin" : "crypto", code: c } : null, ops = opsSures(l), lien = l.lien ? { ...l.lien, lu: jour, vu: { quantite: nb(l.quantite), prixAchat: nb(l.prixAchat) } } : null, i = E.actifs.findIndex((a) => a.id === x.actif);
    if (i < 0) {
      if (!parts && nb(l.valeur) === null) continue; const classe = x.classe || devinerClasse(l, l.enveloppe) || "autre", dette = classeDe({ classe }).dette;
      let a = { id: id(), classe, nom: l.nom || classeDe({ classe }).nom, enveloppe: dette ? null : l.enveloppe || null, plateforme: l.plateforme || "", valeur: parts ? null : Math.round(l.valeur), cout: parts || dette ? null : nb(l.cout), quantite: parts ? l.quantite : null, prix: parts ? nb(l.prix) ?? (l.valeur ? l.valeur / l.quantite : null) : null, prixAchat: parts ? nb(l.prixAchat) : null, ...(brut.qui ? { qui: brut.qui } : {}), ...(nb(l.taux) !== null ? { taux: l.taux } : {}), ...(ref ? { ref } : {}), ...(lien ? { lien } : {}) };
      if (!parts || a.prix !== null) a.maj = d; if (ops) { const r = derouler(ops, true); a = { ...a, ops, prixAchat: r.cout !== null && r.q ? r.cout / r.q : a.prixAchat }; }
      E.actifs.push(a); R.crees.push(a.id); continue;
    }
    const avant = E.actifs[i]; let a = { ...avant, ...(ref && !avant.ref ? { ref } : {}), ...(lien ? { lien } : {}), ...(l.plateforme && !avant.plateforme ? { plateforme: l.plateforme } : {}) }; const vu = avant.lien?.vu || {}, main = (k) => lien && nb(vu[k]) !== null && nb(avant[k]) !== null && Math.abs(vu[k] - avant[k]) > Math.abs(vu[k]) * 1e-6;
    if (parts && (aParts(avant) || (!avant.ops && !classeDe(avant).dette))) {
      const deFinary = !avant.ops || avant.ops.every((o) => o.lu), q = main("quantite") ? avant.quantite : l.quantite, pa = main("prixAchat") ? avant.prixAchat : nb(l.prixAchat) ?? avant.prixAchat ?? null;
      if (!aParts(avant)) a = { ...a, valeur: null, cout: null, quantite: q, prixAchat: pa }; else if (ops && deFinary && !main("quantite") && !main("prixAchat")) { const r = derouler(ops, true); a = { ...a, ops, quantite: r.q, prixAchat: r.cout !== null && r.q ? r.cout / r.q : pa }; } else if (avant.ops) a = accorder({ ...a, quantite: q, prixAchat: pa }, d); else a = { ...a, quantite: q, prixAchat: pa };
      const prix = nb(l.prix) ?? (l.valeur ? l.valeur / l.quantite : null);
      if (prix !== null) { if (!avant.maj || d >= avant.maj || a.prix === null || a.prix === undefined) a = valoriser(a, prix, d); else if (!a.suivi?.some(([j]) => j === d)) a.suivi = [...(a.suivi || []), [d, prix]].sort((m, n) => (m[0] < n[0] ? -1 : 1)); } // un relevé plus ancien complète l'historique, sans écraser le prix du jour
    } else if (!parts && nb(l.valeur) !== null && !aParts(avant)) {
      if (avant.maj && d < avant.maj) { R.aVerifier.push(avant.id); continue; }
      const juge = classeDe(avant).dette ? "gain" : verserOuGagner(avant, l.valeur, d), verse = verseLu(avant, l), quoi = juge === "demander" && verse === null && x.quoi ? x.quoi : juge;
      if (quoi === "demander" && verse) { const r = ajouterOp({ ...a, maj: a.maj && a.maj <= d ? a.maj : d }, { id: id(), d, t: verse > 0 ? "achat" : "vente", montant: Math.abs(Math.round(verse)) }, { jour }); if (r.ok) a = r.a; else R.aVerifier.push(avant.id); a = valoriser(a, l.valeur, d); }
      else if (quoi === "demander") { a = valoriser(a, l.valeur, d); if (verse === null) R.aVerifier.push(avant.id); }
      else { const r = changerValeur(a, l.valeur, quoi, id(), d); a = r.ok ? r.a : valoriser(a, l.valeur, d); }
    } else { R.aVerifier.push(avant.id); continue; }
    E.actifs[i] = a; R.changes.push(a.id);
  }
  return R;
}
