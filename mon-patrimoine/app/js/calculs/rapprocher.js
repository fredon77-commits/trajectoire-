// Ajoute au patrimoine des lignes lues ailleurs (relevé de courtier, tableau, service relié), avec un aperçu et sans jamais créer de doublon.
//
// Une ligne lue : celle de lirePortefeuille (import.js) { nom, isin, symbole, quantite, prix, prixAchat, valeur, cout, devise }, et, si on les connaît, { date, classe, enveloppe, plateforme, taux, ops, lien, ref, fiche }. fiche : des champs recopiés tels quels sur une ligne nouvelle (tableau-export.js).
// l.sur : l'id de la ligne déjà notée, quand celui qui lit en est certain ; l.peut : des ids à proposer.
// rapprocher(lignes, actifs, { enveloppe, plateforme, qui, premier, date }) -> [{ ligne, etat, actif, choix, classe, change, motif, demander }], sans rien modifier.
//   etat : "connu" (sera mis à jour), "proche" (demander : la même ou une nouvelle ? choix = ids possibles), "nouveau", "a-completer" (motif : "devise", "montant", "nom" ou "type").
//   classe : le type deviné, ou null. change : { quantite: [avant, après], prix, prixAchat, valeur }, seulement ce qui bouge. demander : vrai si un montant change sans qu'on sache si c'est un versement ou un gain.
// integrer(E, choisis, { jour, id }) -> { crees, changes, aVerifier } (des ids). choisis : [{ ligne, actif: id ou null pour créer, classe, quoi: "versement" ou "gain" si on le sait }]. À appeler dans maj(), avec photo() pour Annuler, puis noterPatrimoine().
//   le (facultatif) : le jour où la banque a donné la quantité, quand le prix est plus frais qu'elle. date reste le jour du prix.
//   Une quantité lue dans un relevé plus ancien qu'un mouvement noté n'est jamais reprise d'office : rapprocher rend garde = { quantite (la tienne), lu, avait (ce que tu avais ce jour-là) }, integrer laisse la ligne et la met dans aVerifier. forcer: true dans choisis ajoute l'écart à la date du relevé, sans rien retirer.
//   Une quantité qui change ne réécrit pas l'histoire : le premier achat reste, l'écart devient un achat ou une vente à la date du relevé. rapprocher l'annonce : mouvement = { t: "achat" ou "vente", q, d }.
//   Ce qui a été renommé, reclassé ou corrigé à la main ne bouge pas.
//   suivi : cette ligne se met déjà à jour toute seule, par un compte relié, et ses chiffres sont au moins aussi récents que le document. On ne l'ajoute pas et on n'y touche pas, sauf pour remplir une case vide.
import { caler, suivie, tient } from "./courtier.js";
import { classeDe, aParts, enUnites, accorder, ajouterOp, valoriser, changerValeur, verserOuGagner, clePortefeuille, opsDe, derouler, jourDe, relireActif } from "./mouvements.js";
import { classeDuNom } from "./patrimoine.js";

const plat = (s) => String(s || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim(), VIDES = new Set("ucits etf acc dist eur usd the sa se nv plc inc de la le les du des of c d".split(" ")), utiles = (s) => plat(s).split(" ").filter((x) => x.length > 1 && !VIDES.has(x));
const code = (l) => (l.ref?.code || l.isin || (l.lien?.crypto ? l.symbole : "") || "").toUpperCase(), euro = (l) => !l.devise || l.devise === "EUR", nb = (x) => (typeof x === "number" && Number.isFinite(x) ? x : null), net = (q) => +q.toFixed(10);
// Un prix dans une autre monnaie n'est jamais enregistré comme des euros.
const enEuros = (l) => (euro(l) ? l : { ...l, prix: null, prixAchat: null, valeur: null, cout: null, ops: null });

// Du non coté : ELTIF, FCPR, rubrique « Private Markets ». Un courtier écrit seulement « EQT » ou « Apollo » pour ces fonds ; avec un code ou un sigle, c'est l'action du même nom.
const NON_COTE = /\b(?:eltif|fcpr|fcpi|fip|private (?:equity|markets?)|capital investissement|non cotee?s?|eqt nexus)\b/, ELTIF = ["LU3176111881", "LU3170240538"];
export const nonCote = (l) => { const n = plat(l.nom); return ELTIF.includes(String(l.isin || "").toUpperCase()) || (NON_COTE.test(n) && !/\b(?:etf|ucits)\b/.test(n)) || (/^(?:eqt|apollo)$/.test(n) && !l.isin && !l.symbole); };
export function devinerClasse(l, enveloppe) {
  if (l.classe) return l.classe; if (enveloppe !== "crypto" && nonCote(l)) return "private-equity"; const n = plat(l.nom), s = String(l.symbole || "").toUpperCase(); if (enveloppe === "crypto") return s === "BTC" || /\bbitcoin\b/.test(n) ? "bitcoin" : s === "ETH" || /\bethereum\b/.test(n) ? "ethereum" : /^(USDT|USDC|DAI|EURC|FDUSD)$/.test(s) ? "stablecoin" : "altcoin";
  if (/\b(etf|ucits|tracker|ishares|xtrackers|lyxor)\b/.test(n)) return "etf"; const c = classeDuNom(l.nom); if (c) return c; if (/\bopc(vm)?\b|\bsicav\b|\bfcp\b/.test(n)) return "fonds"; if (enveloppe === "assurance-vie" || enveloppe === "per") return l.quantite ? "unites-de-compte" : null;
  return l.quantite && (l.isin || l.symbole) ? "action" : null;
}
// « Amundi S&P 500 » et « ETF Amundi S&P500 » : les mêmes lettres, aux espaces près.
const serre = (s) => plat(s).replace(/\b(?:etf|tracker|ucits|acc|dist|eur|usd)\b/g, "").replace(/ /g, "");
export const ressemble = (a, b) => { if (serre(a).length > 5 && serre(a) === serre(b)) return true; const A = utiles(a), B = utiles(b); if (!A.length || !B.length) return false; const n = A.filter((x) => B.includes(x)).length; return n / Math.min(A.length, B.length) >= 0.75 && n >= Math.min(2, A.length, B.length); };

// Un montant global qui change : le total versé, s'il est écrit des deux côtés, dit ce qui a été ajouté. Sinon, seule la personne le sait.
const verseLu = (a, l) => (nb(l.cout) !== null && nb(a.cout) !== null ? l.cout - a.cout : null);
// Un compte relié se relit sans arrêt : ce qu'il dit avoir reçu se compare à sa lecture d'avant. La première fois, un écart de frais entre lui et ce qui est noté n'est pas un versement.
const memeLien = (a, l) => !!l.lien && a.lien?.source === l.lien.source && a.lien.id === l.lien.id;
const verseDe = (a, l) => { if (!l.lien) return verseLu(a, l); if (memeLien(a, l) && nb(a.lien.vu?.cout) !== null && nb(l.cout) !== null) return l.cout - a.lien.vu.cout; const v = verseLu(a, l); return v !== null && Math.abs(v) <= Math.max(100, Math.abs(a.cout) * 0.02) ? 0 : null; };
// Entre deux lectures, un petit mouvement est la vie du placement : sa valeur suit, sans question. Un vrai saut se demande.
const petit = (a, l) => memeLien(a, l) && Math.abs(l.valeur - (a.valeur || 0)) <= Math.max(5000, (a.valeur || 0) * 0.05);
// Il redit son montant d'avant alors que la ligne a changé ici entre-temps : il est en retard, son chiffre n'efface rien.
const enRetard = (a, l) => memeLien(a, l) && nb(a.lien.vu?.valeur) !== null && a.lien.vu.valeur !== a.valeur && Math.round(l.valeur) === a.lien.vu.valeur;
const demander = (a, l, d) => !(l.quantite > 0) && nb(l.valeur) !== null && !aParts(a) && !classeDe(a).dette && !(a.maj && d < a.maj) && !enRetard(a, l) && verseDe(a, l) === null && !petit(a, l) && verserOuGagner(a, l.valeur, d) === "demander";

// Un relevé plus ancien qu'un mouvement déjà noté ne connaît pas ce mouvement : il n'efface rien. -> null, ou { avait : la quantité ce jour-là, juste : le relevé dit la même chose }.
const pareil = (a, b) => Math.abs(a - b) <= Math.max(1e-8, Math.abs(b) * 1e-6);
const depasse = (a, q, d) => { const ops = opsDe(a); if (!ops.some((o) => o.d > d && o.q) || (!a.ops?.length && pareil(a.quantite, q))) return null; const avait = derouler(ops.filter((o) => !o.d || o.d <= d), true).q; return { avait, juste: pareil(avait, q) }; };
// Sans date ni prix d'achat, la ligne n'a pas d'histoire à garder : ses chiffres sont simplement remplacés.
const raconte = (a) => !!a.ops?.length || !!a.depuis || nb(a.prixAchat) !== null;

// Cocher un versement du DCA estime les parts, au dernier prix connu. Quand la vraie quantité arrive, elle corrige ce versement : personne n'a rien vendu.
const juste = (a, q, d) => { const e = net(q - (a.quantite || 0)), i = (a.ops || []).findLastIndex((o) => o.estime && o.t === "achat" && o.q > 0 && (!o.d || o.d <= d)), o = a.ops?.[i]; if (!o || !e || Math.abs(e) >= Math.min(1, o.q)) return null; const { estime, ...x } = o, n = net(o.q + e); return a.ops.map((y, k) => (k === i ? { ...x, q: n, prix: x.montant ? x.montant / n : x.prix } : y)); };

// Ce qu'une ligne lue sait, et que la ligne déjà notée ne dit pas encore. Rien de ce qui est noté n'est remplacé. Seules les lignes qui portent une fiche (tableau exporté, réponse d'une IA) en savent autant. Un compte relié, lui, peut dire ce qu'une ligne suivie en montant a coûté, quand personne ne l'a noté.
const creux = (x) => x === null || x === undefined || x === "";
export function aCombler(a, l) {
  const f = l.fiche, R = {}, c = classeDe(a); if (!f) return l.lien && !c.dette && !aParts(a) && !a.ops?.length && nb(a.cout) === null && nb(l.cout) !== null ? { cout: l.cout } : null; const mettre = (k, v) => { if (!creux(v) && creux(a[k])) R[k] = v; }, seul = !a.ops?.length;
  if (c.dette) { mettre("mensualite", f.mensualite); mettre("emprunte", f.emprunte); mettre("taux", nb(l.taux)); } else { if (!aParts(a) && seul) mettre("cout", nb(l.cout)); if (seul) mettre("depuis", f.depuis); mettre("enveloppe", f.enveloppe); mettre("loyer", f.loyer); mettre("charges", f.charges); if (!a.verse?.length) { if (aParts(a)) mettre("divPart", f.divPart ?? (nb(f.divAn) !== null && a.quantite > 0 ? f.divAn / a.quantite : null)); else mettre("divAn", f.divAn); } if (!a.ref?.code) mettre("isin", l.isin); }
  mettre("plateforme", l.plateforme); return Object.keys(R).length ? R : null;
}

// Une ligne lue en parts, pour un placement suivi en montant et qui a déjà une histoire : c'est sa valeur qui compte, l'histoire reste.
const auMontant = (l, a) => { if (!a || !(l.quantite > 0) || aParts(a) || !a.ops?.length || classeDe(a).dette) return l; const v = nb(l.valeur) ?? (nb(l.prix) !== null ? l.quantite * l.prix : null); return v === null ? l : { ...l, quantite: null, prix: null, prixAchat: null, valeur: Math.round(v), cout: nb(l.cout) ?? (nb(l.prixAchat) !== null ? Math.round(l.quantite * l.prixAchat) : null) }; };
const tenue = (a, l, d) => !!a?.lien && !l.lien && !!a.maj && a.maj >= d;
// Une capture du jour montre ce que dit le courtier, là, maintenant : son prix passe devant celui du compte relié (courtier.js). Un fichier sans date, lui, peut être vieux : il ne change rien.
export const prixCourtier = (a, l, d, jour) => { if (!l.photo || d !== jour || !tenue(a, l, d) || !suivie(a) || (l.devise && l.devise !== "EUR") || (l.quantite > 0 && Math.abs(l.quantite - a.quantite) > a.quantite * 0.001)) return null; const p = nb(l.prix) ?? (l.valeur > 0 ? l.valeur / a.quantite : null); return p > 0 && a.prix > 0 && Math.abs(Math.round(p * a.quantite) - Math.round(a.prix * a.quantite)) > 1 ? p : null; };
export function rapprocher(lignes, actifs, { enveloppe = null, plateforme = "", qui = null, premier = null, date = null } = {}) {
  const pris = new Set(), biens = actifs.filter((a) => a && a.classe);
  return lignes.map((brute) => {
    let ligne = { date, enveloppe, plateforme, ...Object.fromEntries(Object.entries(brute).filter(([, v]) => v !== undefined)), ...(qui ? { qui } : {}) }, l = enEuros(ligne); const c = code(l), n = plat(l.nom), classe = devinerClasse(l, ligne.enveloppe);
    // Au même endroit : même enveloppe et même personne ; la plateforme départage seulement si les deux sont connues.
    const ici = (a) => { const [e, p, q] = clePortefeuille(a, premier).split("|"), [f, r, s] = clePortefeuille({ classe: a.classe, enveloppe: ligne.enveloppe || a.enveloppe, plateforme: ligne.plateforme, qui: ligne.qui }, premier).split("|"); return e === f && (!p || !r || p === r) && (!q || !s || q === s); };
    const lie = ligne.lien && biens.find((a) => a.lien?.source === ligne.lien.source && a.lien.id === ligne.lien.id), libres = biens.filter((a) => !pris.has(a.id) && !(ligne.lien && a.lien)), meme = (a) => (l.classe === "especes-titres" && euro(ligne) && a.classe === l.classe) || (c && a.ref?.code ? a.ref.code.toUpperCase() === c : !!n && (plat(a.nom) === n || !!a.alias?.includes(n))), exacts = libres.filter((a) => meme(a) && ici(a));
    const sur = lie || (ligne.sur && libres.find((a) => a.id === ligne.sur)) || (exacts.length === 1 ? exacts[0] : null), choix = sur ? [sur.id] : [...new Set([...exacts, ...libres.filter(meme), ...libres.filter((a) => l.classe !== "especes-titres" && !(l.fiche && l.classe && a.classe !== l.classe && a.classe !== "autre") && !(c && a.ref?.code) && ici(a) && ressemble(a.nom, l.nom)), ...libres.filter((a) => ligne.peut?.includes(a.id))].map((a) => a.id))]; if (sur) pris.add(sur.id);
    if (sur && auMontant(l, sur) !== l) { ligne = { ...auMontant(l, sur), devise: "EUR" }; l = ligne; }
    const montant = l.quantite > 0 || nb(l.valeur) !== null, motif = !euro(ligne) ? "devise" : !montant ? "montant" : !n && !sur ? "nom" : !sur && !classe && !choix.length ? "type" : null, change = {};
    if (sur) for (const k of ["quantite", "prix", "prixAchat", "valeur"]) { const v = nb(l[k]), w = nb(sur[k]); if (v !== null && (k !== "valeur" || !(l.quantite > 0)) && v !== w && !(w && Math.abs(v - w) / Math.abs(w) < 1e-6)) change[k] = [w, v]; }
    const vieux = sur && l.quantite > 0 ? depasse(sur, l.quantite, ligne.le || ligne.date || jourDe()) : null, garde = vieux && !vieux.juste ? { quantite: nb(sur.quantite), lu: l.quantite, avait: vieux.avait } : null; if (vieux) { delete change.quantite; delete change.prixAchat; }
    const histoire = sur && opsSures(l) && (!sur.ops || sur.ops.every((o) => o.lu)), plus = change.quantite && sur.quantite > 0 && !histoire && raconte(sur) && !juste(sur, l.quantite, ligne.date || jourDe()) ? net(l.quantite - sur.quantite) : 0;
    const comble = sur ? aCombler(sur, l) : null;
    const vraiPrix = sur && !motif ? prixCourtier(sur, ligne, ligne.date || jourDe(), jourDe()) : null; if (vraiPrix) return { courtier: true, ligne, etat: "connu", actif: sur.id, choix, classe: sur.classe, change: { prix: [sur.prix, vraiPrix] }, motif, demander: false };
    if (sur && !motif && tenue(sur, ligne, ligne.date || jourDe())) return { ...(comble ? { comble } : {}), suivi: true, ligne, etat: "connu", actif: sur.id, choix, classe: sur.classe, change: {}, motif, demander: false };
    return { ...(garde ? { garde } : {}), ...(comble ? { comble } : {}), ...(plus ? { mouvement: { t: plus > 0 ? "achat" : "vente", q: Math.abs(plus), d: ligne.date || jourDe() } } : {}), ligne, etat: motif ? "a-completer" : sur ? "connu" : choix.length ? "proche" : "nouveau", actif: sur?.id ?? null, choix, classe: sur?.classe ?? classe, change, motif, demander: !!sur && demander(sur, l, ligne.date || jourDe()) };
  });
}

// Les achats et ventes lus ne servent que s'ils retombent sur la quantité détenue : une histoire incomplète donnerait un faux gain.
const opsSures = (l) => { if (!l.ops?.length || !(l.quantite > 0)) return null; const ops = l.ops[0].d > l.ops.at(-1).d ? [...l.ops].reverse() : l.ops, r = derouler(ops, true); return !r.erreur && Math.abs(r.q - l.quantite) <= Math.max(1e-8, l.quantite * 1e-6) ? ops : null; }; // un relevé commence souvent par le plus récent
// Des parts en plus ou en moins depuis la dernière fois : un mouvement de l'écart, à la date du relevé. Le prix d'achat moyen du relevé dit ce que les nouvelles parts ont coûté ; s'il manque, on prend le prix du relevé.
function ecartNote(a, avant, { q, pa, prix, d }) {
  const ops = avant.ops?.length ? avant.ops : opsDe(avant).map((o) => (o.prix === null && pa !== null ? { ...o, prix: pa, montant: Math.round(o.q * pa) } : o));
  return { ...accorder({ ...a, ops, quantite: q, prixAchat: pa, prix: prix ?? nb(avant.prix) }, d), prix: avant.prix ?? null };
}
// Ce chiffre a été changé à la main depuis la dernière lecture du compte relié.
const retouche = (a, k) => nb(a.lien?.vu?.[k]) !== null && nb(a[k]) !== null && !pareil(a[k], a.lien.vu[k]);
// Une vente ou un achat noté ici avant que le compte relié ne le montre : tant que sa quantité ne bouge pas, la nôtre reste. Dès qu'elle bouge à son tour, il l'a vu, et on reprend la sienne.
const rattrape = (a, q, le) => {
  const v = nb(a.lien?.vu?.quantite); if (v === null || nb(a.quantite) === null || pareil(q, v)) return false; const ecart = net(a.quantite - v); let n = 0;
  for (const o of [...(a.ops || [])].reverse()) { if (!o.d || o.initial || !o.q || !["achat", "vente"].includes(o.t)) continue; if (o.d > le) return false; n = net(n + (o.t === "achat" ? o.q : -o.q)); if (Math.abs(n - ecart) <= 1e-6 * Math.abs(v)) return true; }
  return false;
};
export function integrer(E, choisis, { jour = jourDe(), id }) {
  const R = { crees: [], changes: [], aVerifier: [] };
  for (const x of choisis) {
    const brut = x.ligne, l = auMontant(enEuros(brut), E.actifs.find((a) => a.id === x.actif)), d = l.date && l.date <= jour ? l.date : jour, parts = l.quantite > 0, c = code(l), ref = l.ref || (c ? { type: l.isin ? "isin" : "crypto", code: c } : null), ops = opsSures(l), lien = l.lien ? { ...l.lien, lu: jour, vu: { quantite: nb(l.quantite), prixAchat: nb(l.prixAchat), ...(nb(l.cout) !== null ? { cout: l.cout } : {}), ...(!parts && nb(l.valeur) !== null ? { valeur: Math.round(l.valeur) } : {}) } } : null, i = E.actifs.findIndex((a) => a.id === x.actif);
    if (i < 0) {
      if (!parts && nb(l.valeur) === null) continue; const classe = x.classe || devinerClasse(l, l.enveloppe) || "autre", dette = classeDe({ classe }).dette;
      let a = { id: id(), classe, nom: l.nom || classeDe({ classe }).nom, enveloppe: dette ? null : l.enveloppe || null, plateforme: l.plateforme || "", valeur: parts ? null : Math.round(l.valeur), cout: parts || dette ? null : nb(l.cout), quantite: parts ? l.quantite : null, prix: parts ? nb(l.prix) ?? (l.valeur ? l.valeur / l.quantite : null) : null, prixAchat: parts ? nb(l.prixAchat) : null, ...(brut.qui ? { qui: brut.qui } : {}), ...(nb(l.taux) !== null ? { taux: l.taux } : {}), ...(ref ? { ref } : {}), ...(lien ? { lien } : {}), ...(l.fiche ? relireActif(l.fiche) : {}) };
      if (!parts || a.prix !== null) a.maj = d; if (ops) { const r = derouler(ops, true); a = { ...a, ops, prixAchat: r.cout !== null && r.q ? r.cout / r.q : a.prixAchat }; }
      E.actifs.push(a); R.crees.push(a.id); continue;
    }
    if (prixCourtier(E.actifs[i], brut, d, jour)) { E.actifs[i] = caler(E.actifs[i], prixCourtier(E.actifs[i], brut, d, jour), jour); R.changes.push(E.actifs[i].id); continue; }
    if (tenue(E.actifs[i], brut, d)) { const { isin: _, ...plus } = aCombler(E.actifs[i], l) || {}; if (Object.keys(plus).length) { E.actifs[i] = { ...E.actifs[i], ...relireActif(plus) }; R.changes.push(E.actifs[i].id); } continue; }
    const avant = E.actifs[i], autreNom = plat(l.nom); let a = { ...avant, ...(l.fiche && autreNom && autreNom !== plat(avant.nom) && !avant.alias?.includes(autreNom) ? { alias: [...(avant.alias || []), autreNom].slice(-6) } : {}), ...(ref && !avant.ref ? { ref } : {}), ...(lien ? { lien } : {}), ...(l.plateforme && !avant.plateforme ? { plateforme: l.plateforme } : {}) }; const vu = avant.lien?.vu || {}, le = l.le && l.le < d ? l.le : d, main = (k) => lien && nb(vu[k]) !== null && nb(avant[k]) !== null && Math.abs(vu[k] - avant[k]) > Math.abs(vu[k]) * (k === "prixAchat" && avant.ops?.length ? 0.01 : 1e-6) && !(k === "quantite" && rattrape(avant, l.quantite, le));
    if (parts && (aParts(avant) || (!avant.ops && !classeDe(avant).dette))) {
      const deLa = !avant.ops || avant.ops.every((o) => o.lu), q = main("quantite") ? avant.quantite : l.quantite, pa = main("prixAchat") ? avant.prixAchat : nb(l.prixAchat) ?? avant.prixAchat ?? null;
      const vieux = aParts(avant) ? depasse(avant, l.quantite, le) : null, ecart = vieux && !vieux.juste ? l.quantite - vieux.avait : 0;
      if (ecart && !x.forcer) R.aVerifier.push(avant.id);
      else if (ecart) { const r = ajouterOp(a, { id: id(), d: le, t: ecart > 0 ? "achat" : "vente", q: Math.abs(ecart), prix: nb(l.prix) ?? avant.prix ?? avant.prixAchat }, { jour, prix: false }); if (r.ok) a = r.a; else R.aVerifier.push(avant.id); }
      if (!vieux) { if (!aParts(avant)) a = enUnites({ ...a, valeur: null, cout: null, quantite: q, prixAchat: pa }, avant); else if (ops && deLa && !main("quantite") && !main("prixAchat")) { const r = derouler(ops, true); a = { ...a, ops, quantite: r.q, prixAchat: r.cout !== null && r.q ? r.cout / r.q : pa }; } else if (juste(avant, q, d)) a = accorder({ ...a, ops: juste(avant, q, d), quantite: q }, d); else if (raconte(avant) && !pareil(avant.quantite, q)) a = ecartNote(a, avant, { q, pa: main("prixAchat") ? avant.prixAchat : nb(l.prixAchat), prix: nb(l.prix) ?? (l.valeur ? l.valeur / l.quantite : null), d }); else if (avant.ops) a = accorder({ ...a, quantite: q, prixAchat: pa }, d); else a = { ...a, quantite: q, prixAchat: pa }; }
      const prix = nb(l.prix) ?? (l.valeur ? l.valeur / l.quantite : null);
      const garde = lien ? tient(avant, prix, jour) : null; if (garde) a = { ...a, prix: avant.prix, cale: garde }; else if (prix !== null) { delete a.cale; if (!avant.maj || d >= avant.maj || a.prix === null || a.prix === undefined) a = valoriser(a, prix, d); else if (!a.suivi?.some(([j]) => j === d)) a.suivi = [...(a.suivi || []), [d, prix]].sort((m, n) => (m[0] < n[0] ? -1 : 1)); } // un relevé plus ancien complète l'historique, sans écraser le prix du jour
    } else if (!parts && nb(l.valeur) !== null && !aParts(avant)) {
      if ((avant.maj && d < avant.maj) || enRetard(avant, l)) { if (lien) { E.actifs[i] = { ...a, ...relireActif({ ...a, ...(l.fiche ? null : aCombler(avant, l)) }) }; R.changes.push(avant.id); } else R.aVerifier.push(avant.id); continue; } // son montant est plus récent que celui du compte relié : il reste, et la ligne se relie quand même
      const juge = classeDe(avant).dette ? "gain" : verserOuGagner(avant, l.valeur, d), verse = verseDe(avant, l), quoi = juge === "demander" && verse === null && x.quoi ? x.quoi : juge;
      if (quoi === "demander" && verse) { const r = ajouterOp({ ...a, maj: a.maj && a.maj <= d ? a.maj : d }, { id: id(), d, t: verse > 0 ? "achat" : "vente", montant: Math.abs(Math.round(verse)) }, { jour }); if (r.ok) a = r.a; else R.aVerifier.push(avant.id); a = valoriser(a, l.valeur, d); }
      else if (quoi === "demander") { a = valoriser(a, l.valeur, d); if (verse === null && !petit(avant, l)) R.aVerifier.push(avant.id); }
      else { const r = changerValeur(a, l.valeur, quoi, id(), d); a = r.ok ? r.a : valoriser(a, l.valeur, d); }
    } else { R.aVerifier.push(avant.id); continue; }
    const { isin, ...comble } = aCombler(avant, l) || {}; if (Object.keys(comble).length) a = { ...a, ...relireActif(comble) }; void isin;
    if (a.lien && !lien) a = { ...a, lien: { ...a.lien, vu: { ...a.lien.vu, ...(retouche(avant, "quantite") ? {} : { quantite: nb(a.quantite) }), ...(retouche(avant, "prixAchat") ? {} : { prixAchat: nb(a.prixAchat) }) } } }; // un document plus récent n'est pas une correction à la main : la lecture suivante reprend la suite
    E.actifs[i] = a; R.changes.push(a.id);
  }
  return R;
}
