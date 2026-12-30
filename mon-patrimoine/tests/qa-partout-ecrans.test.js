// Écrans : rien d'illisible n'est enregistré, Pépite est joignable partout, les mots vont avec la ligne. Tout est inventé.
import test from "node:test";
import assert from "node:assert/strict";
import { E, M, monde, propres } from "./pepite-aide.js";

const ui = await import("../app/js/ui.js"), fiche = await import("../app/js/ecrans/actif.js"), { classeDe } = await import("../app/js/calculs/patrimoine.js");
/** Un champ comme celui de la page : son texte, ses données, et la boîte rouge autour. */
function champ(valeur, data) {
  const cl = new Set(), attrs = { value: valeur }, boite = { classList: { toggle: (n, oui) => (oui ? cl.add(n) : cl.delete(n)) } };
  return { value: valeur, dataset: data, rouge: () => cl.has("faux"), closest: (s) => (s === ".euro" ? boite : null), getAttribute: (n) => attrs[n] ?? null, setAttribute: (n, v) => { attrs[n] = v; }, removeAttribute: (n) => { delete attrs[n]; }, focus() {}, attrs };
}
const frappe = (el, textes) => { ui.entrer(el); return textes.map((t) => { el.value = t; const oui = ui.saisir(el, null); if (oui) ui.faire(el.dataset.i, { ...el.dataset }, el); return oui; }); };

test("un montant illisible remet la donnée d'avant, jamais la moitié déjà tapée", () => {
  let garde = 612; ui.agir({ "essai-prix": (d, el) => { garde = ui.lire(el.value); } });
  for (const [t, fin] of [[["1", "12", "12.", "12.."], "12.."], [["5", "50", "50e"], "50e"], [["a", "ab", "abc"], "abc"]]) {
    garde = 612; const el = champ("6,12", { i: "essai-prix", euro: "true" }), r = frappe(el, t);
    assert.equal(r.at(-1), false, fin); assert.equal(garde, 612, `${fin} : la donnée d'avant`); assert.equal(el.value, fin, "le texte tapé reste visible"); assert.ok(el.rouge()); assert.equal(el.attrs["aria-invalid"], "true");
    el.value = "45,50"; assert.equal(ui.saisir(el, null), true); assert.ok(!el.rouge(), "corrigé, le rouge s'en va");
  }
});
test("une quantité ou un taux illisible aussi", () => {
  let q = 3; ui.agir({ "essai-q": (d, el) => { q = ui.nombre(el.value); } }); const el = champ("3", { i: "essai-q", nombre: "" });
  assert.deepEqual(frappe(el, ["0", "0,", "0,2", "0,2.1"]), [true, true, true, false]); assert.equal(q, 3); assert.ok(el.attrs["aria-invalid"]);
});
test("un texte libre n'est jamais refusé, un champ vide non plus", () => {
  const nom = champ("Maison", { i: "x" }); nom.value = "12..5"; assert.equal(ui.saisir(nom, null), true);
  const vide = champ("12", { i: "essai-q", nombre: "" }); assert.deepEqual(frappe(vide, [""]), [true]);
});
test("« Enregistrer » est refusé tant qu'un champ de la feuille est illisible", () => {
  const mauvais = champ("6", { i: "essai-q", nombre: "" }); frappe(mauvais, ["6..1"]); const zone = { querySelectorAll: () => [mauvais] };
  const b = (cl) => ({ matches: (s) => (/:not\(\.creux\)/.test(s) ? !cl.includes("creux") && !cl.includes("danger") : true), closest: () => zone, animate() {} });
  assert.equal(ui.bloquee(b("btn plein")), true); assert.equal(ui.bloquee(b("btn creux rouge")), false, "supprimer reste possible");
  assert.match(propres(ui.bulleVue()), /6\.\.1.*illisible/); mauvais.value = "6,1"; ui.saisir(mauvais, null); assert.equal(ui.bloquee(b("btn plein")), false);
});
test("la bulle « Annuler » attend sous une feuille ouverte après elle, et revient ensuite", () => {
  ui.taire(); ui.nav.feuilles = []; ui.dire("C’est noté", { annuler() {} }); assert.match(ui.bulleVue(), /bulle-annuler/);
  ui.ouvrir("essai", () => ui.feuille("Essai", "")); assert.equal(ui.bulleVue(), "", "elle ne couvre aucun bouton de la feuille");
  ui.dire("Il manque un montant.", { ton: "non" }); assert.match(ui.bulleVue(), /Il manque un montant/); assert.doesNotMatch(ui.bulleVue(), /bulle-annuler/);
  ui.nav.feuilles = []; assert.match(ui.bulleVue(), /bulle-annuler/); ui.taire();
});
test("Pépite est dans l'en-tête de chaque feuille, et aucune pastille n'y annonce un micro ouvert en fond", () => {
  monde("riche"); const f = ui.feuille("Titre", "corps"); assert.match(f, /data-a="pepite"/); assert.doesNotMatch(f, /micro/); assert.match(f, /data-a="fermer"/);
});
test("le contexte suit la feuille la plus haute qui porte sur quelque chose", () => {
  Object.assign(ui.nav, { page: "actif", p: { v: "a2" }, feuilles: [] }); assert.equal(ui.ouvertSur().actif, "a2");
  ui.nav.feuilles = [{ cle: "mv", sur: () => ({ actif: "a2", ligne: "o7" }) }]; assert.deepEqual([ui.ouvertSur().actif, ui.ouvertSur().ligne], ["a2", "o7"]);
  Object.assign(ui.nav, { page: "mois", p: {}, feuilles: [{ cle: "env", sur: () => ({ enveloppe: "d1" }) }, { cle: "op", sur: () => ({ enveloppe: "d1", ligne: "o1", liste: "ops" }) }] });
  assert.deepEqual(ui.ouvertSur(), { page: "mois", actif: null, ligne: "o1", liste: "ops", enveloppe: "d1", portefeuille: null });
  ui.nav.feuilles[1].sort = true; assert.equal(ui.ouvertSur().ligne, null, "une feuille qui se ferme ne compte plus"); ui.nav.feuilles = [];
});
test("Pépite a changé la ligne sous une feuille ouverte : la frappe est gardée, le reste est à jour", () => {
  const base = { nom: "A", prix: 1, quantite: 5 }; assert.deepEqual(ui.rebaser(base, { nom: "B", prix: 1, quantite: 5 }, { nom: "A", prix: 2, quantite: 4 }), { nom: "B", prix: 2, quantite: 4 });
});
test("les mots vont avec la ligne", () => {
  const m = (classe, o = {}) => fiche.mots({ classe, valeur: 1000, quantite: null, ...o });
  assert.equal(m("residence").revenu, "", "pas de loyer sur la maison où l'on vit"); assert.equal(m("locatif").revenu, "Loyer reçu"); assert.equal(m("scpi").revenu, "Loyer reçu"); assert.match(m("scpi").achat, /parts/);
  assert.equal(m("bitcoin", { quantite: 1, prix: 5 }).revenu, ""); assert.equal(m("or", { quantite: 1, prix: 5 }).revenu, ""); assert.match(m("etf", { quantite: 1, prix: 5 }).revenu, /Dividende/);
  assert.doesNotMatch(m("voiture").achat, /travaux/); assert.match(m("residence").achat, /travaux/);
});
test("un écart énorme pose une question, une hausse normale non", () => {
  assert.ok(fiche.enorme(612, 1200, true)); assert.ok(!fiche.enorme(612, 700, true)); assert.ok(!fiche.enorme(null, 700, true));
  assert.ok(fiche.enorme(500000, 5000000, false)); assert.ok(!fiche.enorme(500000, 900000, false)); assert.ok(!fiche.enorme(500000, 0, false), "un compte vidé se note sans question"); assert.ok(!fiche.enorme(1000, 9000, false), "petites sommes");
});
test("un PEA noté en entier et sa ligne détaillée : prévenu avant de compter double", () => {
  const L = [{ id: "g", classe: "pea", nom: "Mon PEA", valeur: 900000, enveloppe: "pea" }], n = { id: "n", classe: "etf", nom: "ETF Monde", quantite: 10, prix: 5000, enveloppe: "pea" };
  assert.match(fiche.doublons(n, L)[0] || "", /déjà comptée dedans/); assert.equal(fiche.doublons({ ...n, enveloppe: "cto" }, L).length, 0); assert.match(fiche.doublons({ id: "h", classe: "pea", nom: "PEA", valeur: 1, enveloppe: "pea" }, [n])[0] || "", /déjà dans ce montant global/);
  const b = { id: "b", classe: "bitcoin", nom: "Mes bitcoins", quantite: 1, prix: 5000, enveloppe: "crypto" }; assert.match(fiche.doublons({ ...b, id: "c", nom: "Bitcoin" }, [b])[0] || "", /déjà/); assert.equal(classeDe(b).id, "bitcoin");
});

// --- la carte « Ce qui a bougé », les plafonds, le plan, le fil de Pépite ---------------------------------------
const { bouge, phrase, champArgent } = await import("../app/js/ecrans/bouge.js"), { chezMoi } = await import("../app/js/ecrans/recherche.js"), P = await import("../app/js/ecrans/periodes.js"), { plan } = await import("../app/js/ecrans/plan.js"), { fiscal, compteurCrypto } = await import("../app/js/ecrans/fiscal.js"), { support } = await import("../app/js/ecrans/aide.js"); await import("../app/js/ecrans/chat.js"); await import("../app/js/ecrans/patrimoine.js");
const haute = () => propres(ui.nav.feuilles.filter((f) => !f.sort).at(-1)?.vue() || ""), seul = () => { ui.taire(); ui.nav.feuilles = []; }, saisir = (i, v, d = {}) => { const el = champ("", { i, euro: "true", ...d }); el.value = v; ui.faire(i, el.dataset, el); return propres(el.value); };
const L6 = [{ cle: "quantite", nom: "ETF Monde", avant: 10, apres: 5, unite: "parts" }, { cle: "encaisse", nom: "Gain encaissé", avant: 0, apres: 12000, unite: "eur" }, { cle: "net", nom: "Patrimoine net", avant: 100000, apres: 100000, unite: "eur" }, { cle: "impot", nom: "Impôt", avant: null, apres: 3600, unite: "eur", estime: true }, { cle: "x", nom: "Espèces", avant: null, apres: 60000, unite: "eur" }, { cle: "y", nom: "Sixième", avant: 1, apres: 2, unite: "parts" }];

test("la carte montre avant et après, trois lignes puis « Voir tout », et dit « estimation » près d'un impôt", () => {
  monde("riche"); const t = propres(bouge(L6, "essai")); assert.equal(t.match(/<li/g).length, 3); assert.match(t, /Voir tout \(6\)/); assert.match(t, /10.*devient.*5/s); assert.match(t, /1 000 €<\/b><small>ne change pas/); assert.match(t, /Impôt<\/b><em>estimation/);
  ui.faire("bouge-tout", { v: "essai" }); assert.equal(propres(bouge(L6, "essai")).match(/<li/g).length, 6); assert.equal(bouge([], "vide"), "");
});
test("la carte se lit en une phrase, sans ce qui n'a pas bougé", () => { const t = propres(phrase("Vente, ETF Monde", L6)); assert.match(t, /^Vente, ETF Monde : etf monde passe à 5, 120 € de gain et impôt estimé à 36 €\.$/); });
test("d'où vient l'argent : le choix probable est coché, « Je ne sais pas » reste possible", () => {
  const s = { argents: [{ id: "c1", nom: "Compte A", solde: 5 }, { id: "c2", nom: "Compte B", solde: 5 }], argent: "c2", manque: [] }, t = champArgent(s, -1); assert.match(t, /aria-checked="true"[^>]*data-v="c2"/); assert.match(t, /Je ne sais pas/); assert.doesNotMatch(champArgent({ ...s, argent: null, manque: ["argent"] }, 1), /aria-checked="true"/);
});
test("un livret se bloque à son plafond, sauf intérêts ; un PEA jamais sur sa valeur", () => {
  monde("riche"); E().actifs = [{ id: "la", classe: "livret-a", nom: "Livret A", valeur: 2200000 }, { id: "lep", classe: "lep", nom: "LEP", valeur: 1050000 }, { id: "pe", classe: "pea", nom: "PEA", valeur: 20000000, cout: 14000000 }]; seul();
  ui.faire("mouvement", { v: "la", t: "achat" }); assert.match(haute(), /Il reste 950 € de place/); assert.equal(saisir("mv-montant", "2000"), "950"); assert.match(haute(), /J’ai bloqué là/); seul();
  ui.faire("mouvement", { v: "lep", t: "achat" }); assert.match(haute(), /est atteint, tu ne peux plus verser/); seul();
  ui.faire("actif-prix", { v: "la" }); assert.equal(saisir("prix-x", "24000"), "22 950"); assert.match(haute(), /avec les intérêts/); ui.faire("prix-interets", {}); assert.equal(saisir("prix-x", "24000"), "24000", "les intérêts dépassent le plafond"); seul();
  ui.faire("actif-prix", { v: "pe" }); assert.equal(saisir("prix-x", "250000"), "250000", "un PEA peut valoir plus que ses versements"); seul();
  ui.faire("actif-modifier", { v: "pe" }); assert.equal(saisir("ac-cout", "160000"), "150 000"); seul();
});
test("la recherche connaît les surnoms, pardonne une faute, et ne trouve pas n'importe quoi", () => {
  const A = [{ id: "b", classe: "bitcoin", nom: "Mes pièces", quantite: 1, prix: 5 }, { id: "p", classe: "etf", nom: "ETF Monde", quantite: 1, prix: 5, enveloppe: "pea" }, { id: "l", classe: "livret-a", nom: "Livret A", valeur: 5 }], noms = (q) => { const r = chezMoi(q, A); return (Array.isArray(r) ? r : [...(r.surs || []), ...(r.proches || [])]).map((x) => (x.a || x).id); };
  assert.deepEqual(noms("btc"), ["b"]); assert.ok(noms("pea").includes("p")); assert.ok(noms("livert").includes("l"), "petite faute"); assert.deepEqual(noms("zzzzzz"), []);
});
test("sept périodes au plus, et une ligne sans prix n'affiche ni 0 € ni gain", () => {
  assert.deepEqual(P.PERIODES.map((p) => p[0]), ["1j", "7j", "1m", "6m", "1a", "5a", "achat"]); monde("riche"); E().actifs = [{ id: "z", classe: "action", nom: "Action", quantite: 12 }];
  const t = propres(P.ligneActif(P.position("z"), "1m")); assert.match(t, /prix à noter/i); assert.doesNotMatch(t, /\b0 €/);
});
test("le plan du mois est rangé par plateforme et dit toujours ce qui manque", () => {
  monde("riche"); const l = (id, plateforme, montant, fait) => ({ id, nom: id, enveloppe: "pea", plateforme, montant, fait, poche: "monde", actif: null }), m = M(); m.plan = { montant: 30000, valide: true, lignes: [l("A", "Courtier Exemple", 12000, true), l("B", "Courtier Exemple", 8000, false), l("C", "Banque Exemple", 10000, false)], dernier: { cle: "2026-11", faits: 2, sur: 3, place: 20000 } };
  const t = propres(plan()); assert.equal(t.match(/data-k="g-/g).length, 2); assert.match(t.replace(/<[^>]+>/g, " ").replace(/\s+/g, " "), /PEA, Courtier Exemple 1 sur 2 faits 200 € A 120 € B 80 € PEA, Banque Exemple C 100 € Total 300 €/); assert.match(t, /120 €<em> placés sur 300 €<.*2 versements pas encore cochés, 180 € prévus/s);
  m.plan.valide = false; m.plan.lignes[2].montant = 4000; assert.match(propres(plan()), /dca-tot.*Il manque 60 €.*Ajuster/s);
});
test("ventes crypto : deux années au moins, et ce qui est prévu ou à vérifier compte dans l'alerte", () => {
  monde("riche"); const an = new Date().getFullYear(); E().actifs = []; E().cessions = [{ id: "c1", d: null, annee: an, contre: "euros", montant: 20000, nom: "X", statut: "fait" }, { id: "c2", d: null, annee: an, contre: "euros", montant: 12000, nom: "Y", statut: "prevu" }];
  const t = propres(fiscal()); assert.match(t, new RegExp(`data-v="${an}".*data-v="${an - 1}"`, "s")); assert.match(propres(compteurCrypto()), /Avec ce qui est prévu.*320 €.*au-dessus du seuil/s);
});
test("une question sans réponse part au support avec la question, encodée", () => { const u = support("le taux & « le reste » ?"); assert.match(u, /^mailto:[^?]+\?subject=/); assert.match(decodeURIComponent(u.split("body=")[1]), /le taux & « le reste » \?/); assert.equal(u.split("body=")[1].includes("&"), false); });

// --- ce que le cerveau rend, montré dans le chat ------------------------------------------------------------------
globalThis.requestAnimationFrame ??= (f) => setTimeout(f, 0); const Cerveau = await import("../app/js/services/cerveau.js"), foisDit = (t, r) => (t.match(r) || []).length;
const chat = () => propres(ui.nav.feuilles.find((f) => f.cle === "pepite" && !f.sort).vue()).replace(/<p class="lu"[^>]*>.*?<\/p>/gs, ""), dis = async (v) => { ui.faire("chat-idee", { v }); await new Promise((ok) => setTimeout(ok, 700)); };
const discuter = () => { monde("riche"); seul(); ui.faire("pepite", {}); ui.faire("conv-neuve", {}); };
test("un avertissement se lit sur sa propre ligne avant de noter, une seule fois", async () => {
  discuter(); const avant = JSON.stringify(E().actifs); await dis("J'ai versé 160000 euros sur mon PEA"); const t = chat(), recap = t.slice(t.indexOf("carnet recap"), t.indexOf("pep-oui")); assert.match(recap, /aide alerte pc-al/); assert.equal(foisDit(recap, /le plafond est de/g), 1); assert.equal(JSON.stringify(E().actifs), avant); ui.faire("pep-non", {}); assert.equal(JSON.stringify(E().actifs), avant);
});
test("plusieurs effets : une seule carte, un seul Annuler, et tout revient", async () => {
  discuter(); const avant = JSON.stringify([E().actifs, M().depenses]); await dis("J'ai payé 42 euros de courses, 12 euros de restaurant et j'ai acheté 2 parts d'ETF Monde à 510 euros"); assert.equal(JSON.stringify([E().actifs, M().depenses]), avant, "rien avant le oui"); ui.faire("pep-oui", {}); const t = chat();
  assert.equal(foisDit(t, /class="bouge"/g), 1); assert.equal(foisDit(t, /data-a="pep-defaire"/g), 1); const n = t.match(/data-a="pep-defaire" data-n="(\d+)"/)[1]; ui.faire("pep-defaire", { n }); assert.equal(JSON.stringify([E().actifs, M().depenses]), avant);
});
test("un mélange : l'autre sujet reçoit sa phrase une seule fois, même après une question", async () => { discuter(); await dis("J'ai acheté 2 parts d'ETF Monde et raconte-moi une blague"); assert.equal(foisDit(chat(), /habilitée/g), 1); await dis("510 euros la part"); const t = chat(); assert.match(t, /Achat noté/); assert.equal(foisDit(t, /habilitée/g), 1); });
test("une opération ancienne dit que les comptes n'ont pas bougé", async () => { discuter(); await dis("J'ai retiré 100 euros de mon livret A le 3 janvier 2025"); assert.match(chat(), /opération est ancienne/); });
test("une conversation neuve ne sait plus de quoi on parlait", async () => {
  const quoi = async () => (await Cerveau.demanderPlan("j'en ai vendu 3 à 510 euros", { page: "patrimoine", maintenant: new Date() })).actions.map((a) => a.args.nom || a.args.id).join(); discuter(); await dis("Combien vaut mon ETF Monde ?"); assert.match(await quoi(), /ETF Monde|a2/); ui.faire("conv-neuve", {}); assert.doesNotMatch(await quoi(), /ETF Monde|a2/); seul();
});
