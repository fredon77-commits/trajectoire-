// Une année entière à l'écran, par des foyers inventés à qui il arrive tout ce qui trompait l'appli : paye en plusieurs fois, virement d'un compte à l'autre, livret, découvert, charge ajoutée après coup.
// Un carnet à part tient le vrai compte et dit, à chaque solde recopié, ce que l'appli doit annoncer pour la fin du mois. La personne répond vrai à chaque question, et l'appli doit tomber juste au centime.
import test, { mock } from "node:test"; import assert from "node:assert/strict";
const minuterie = globalThis.setTimeout; globalThis.setTimeout = (...a) => { const t = minuterie(...a); t.unref?.(); return t; };
mock.timers.enable({ apis: ["Date"], now: new Date(2027, 0, 1, 10) });
const { monde, E, M } = await import("./pepite-aide.js"); globalThis.scrollY = 0; globalThis.scrollTo ??= () => {}; globalThis.requestAnimationFrame ??= (f) => setTimeout(f, 0);
document.getElementById = () => ({ offsetHeight: 0, firstElementChild: null, querySelector: () => null, querySelectorAll: () => [] }); document.querySelectorAll ??= () => [];
const Etat = await import("../app/js/etat.js"), { faire, nav, taire } = await import("../app/js/ui.js"), Bu = await import("../app/js/calculs/budget.js"); await import("../app/js/ecrans/mois.js"); await import("../app/js/ecrans/etapes.js");
let g = 1; const alea = () => { g = (g + 0x6d2b79f5) | 0; let t = Math.imul(g ^ (g >>> 15), 1 | g); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }, entre = (a, b) => a + Math.floor(alea() * (b - a + 1)), chance = (p) => alea() < p, de = (L) => L[entre(0, L.length - 1)], tous = (L, f) => L.reduce((t, x) => t + f(x), 0);
const el = (value = "") => ({ value, animate() {}, closest: () => ({ classList: { toggle() {} } }), getBoundingClientRect: () => ({ left: 0, top: 0, width: 0, height: 0 }) }), euros = (c) => String(c / 100).replace(".", ","), deux = (n) => String(n).padStart(2, "0");
const POSTES = ["Courses", "Restaurant", "Essence", "Loisirs"], compte = { questions: 0, parties: 0, livret: 0, autre: 0, virements: 0, signes: 0, ajouts: 0, controles: 0, oublis: 0, routes: 0 }; let hasards = 0;

function vivre(graine, nC, nbMois) {
  g = graine; const an = 2027, depart = entre(1, 9); let mois = 1, jour = depart; const cle = () => `${an}-${deux(mois)}`, le = (j) => { jour = j; mock.timers.setTime(+new Date(an, mois - 1, j, 12)); }, iso = (j) => `${cle()}-${deux(j)}`, long = () => new Date(an, mois, 0).getDate();
  const CC = Array.from({ length: nC }, (_, i) => ({ id: `c${i}`, personne: "p1", nom: `Compte ${i + 1}`, solde: entre(-200, 2500) * 100 + entre(0, 99) })), banque = Object.fromEntries(CC.map((c) => [c.id, c.solde])), sou = (a, b) => entre(a, b) * 100 + (chance(0.5) ? entre(1, 99) : 0);
  const ligne = (k, i, a, b) => ({ id: `${k}${i}`, nom: `${k} ${i}`, icone: "tag", montant: sou(a, b), jour: entre(depart + 1, 27), etat: "avenir", compte: de(CC).id });
  le(depart); monde("vide", "budget"); E().mois = { [cle()]: { ...Bu.moisVide(cle()), comptes: CC.map((c) => ({ ...c, soldeLe: iso(depart) })), charges: Array.from({ length: entre(1, 5) }, (_, i) => ligne("Charge", i, 10, 600)), revenus: Array.from({ length: entre(1, 3) }, (_, i) => ligne("Revenu", i, 300, 2200)), depenses: POSTES.slice(0, entre(1, 4)).map((nom, i) => ({ id: `d${i}`, nom, icone: "tag", budget: entre(5, 40) * 1000, compte: de(CC).id, ops: [] })), etapes: { comptes: 1, charges: 1, depenses: 1, revenus: 1 }, genere: +new Date() } }; E().courant = cle(); nav.page = "mois"; nav.feuilles = []; taire();
  // le carnet : ce qui reste vraiment à passer (par nom), ce qui a été dépensé dans chaque poste, ce qui a été viré du livret ou vers lui
  let C = {}, R = {}, D = {}; const carnet = () => { const m = M(); C = Object.fromEntries(m.charges.map((x) => [x.id, { ...x, reste: x.montant }])); R = Object.fromEntries(m.revenus.map((x) => [x.id, { ...x, reste: x.montant }])); D = Object.fromEntries(m.depenses.map((d) => [d.id, { budget: d.budget, fait: 0, compte: d.compte }])); }; carnet();
  const attendu = () => tous(CC, (c) => banque[c.id]) + tous(Object.values(R), (r) => r.reste) - tous(Object.values(C), (c) => c.reste) - tous(Object.values(D), (d) => Math.max(0, d.budget - d.fait)), ou = () => `foyer ${graine} (${nC} compte${nC > 1 ? "s" : ""}), ${iso(jour)}`;
  const verifier = (quoi) => { compte.controles++; assert.equal(Etat.B().finApres, attendu(), `${ou()} : ${quoi}`); };
  const noter = (d, montant) => { faire("op-neuve", { v: d.id }); faire("op-montant", {}, el(euros(montant))); if (nC > 1) faire("op-compte", { v: D[d.id].compte }); faire("op-deja", { o: "0" }); faire("op-ok", {}, el()); };
  const vue = () => nav.feuilles.filter((f) => !f.sort).at(-1)?.vue() || "", nomDe = (s) => s.replace(/&#39;/g, "’");
  // evt : ce que la personne sait de ce qui a bougé sans être noté depuis la dernière fois
  const recopier = (evt) => {
    faire("soldes", {}); const prevu = Etat.soldesDuJourDe(M()); for (const c of CC) { faire("solde-neuf", { v: c.id }, el(euros(Math.abs(banque[c.id])))); const s = new RegExp(`data-a="solde-sens" data-o="1" data-v="${c.id}"`).test(vue()); if (s) { compte.signes++; faire("solde-sens", { v: c.id, o: banque[c.id] < 0 ? "-1" : "1" }); } else if (new RegExp(`class="signe on" data-a="solde-signe" data-v="${c.id}"`).test(vue()) !== banque[c.id] < 0) faire("solde-signe", { v: c.id }); }
    // Une question à la fois : les soldes, puis ce qui est passé (rien n'est coché d'avance), puis d'où vient le reste.
    const suite = () => faire("soldes-ok", {}, el()); suite();
    const cocher = () => { if (!vue().includes('role="checkbox"')) return; for (const x of [...M().charges, ...M().revenus].filter((y) => !Bu.estPassee(y) || (y.auto && y.etat === "passe"))) { const m = vue().match(new RegExp(`data-v="${x.id}" role="checkbox" aria-checked="(true|false)"`)); assert.ok(m, `${ou()} : ${x.nom} proposé`); assert.equal(m[1], String(!!x.auto), `${ou()} : ${x.nom}, seule sa date coche une charge d'avance`); if (m[1] !== String((C[x.id] || R[x.id]).reste === 0)) faire("solde-passe", { v: x.id }); } suite(); };
    // « Ta banque l'a déjà retiré ? » : ici, oui, toujours. On passe alors aux autres questions.
    const route = () => { if (!vue().includes('data-a="solde-hors"')) return; compte.routes++; faire("solde-hors", {}); }; route(); cocher(); route();
    const v = vue(), parti = v.includes('data-a="ecart-ou"'), venu = v.includes('data-k="arrivee"'); if (parti || venu) compte.questions++;
    if (parti) { if (evt?.sens !== -1) { console.log(ou(), evt, v.replace(/<svg.*?<\/svg>/gs, '').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' '), JSON.stringify(M().comptes), JSON.stringify([...M().charges, ...M().revenus]), JSON.stringify(M().depenses.map((d) => d.ops)), banque, JSON.stringify(Object.values(C).map((x) => [x.nom, x.jour, x.retard, x.reste]))); } assert.ok(evt?.sens === -1, `${ou()} : « partis sans être notés » sans raison (${JSON.stringify(evt)})`); for (const w of evt.vers) faire("ecart-ou", { v: w }); if (vue().includes('data-a="solde-vu"')) { compte.oublis++; assert.ok(Object.values(C).some((c) => c.reste), `${ou()} : la question porte sur une charge vraiment attendue`); faire("solde-vu", {}); } }
    if (venu) { assert.ok(evt?.sens === 1, `${ou()} : « arrivés sans être notés » sans raison (${JSON.stringify(evt)})`); assert.ok(vue().includes(`data-v="${evt.de}"`), `${ou()} : la réponse ${evt.de} est proposée`); faire("arrive-de", { v: evt.de }); if (evt.de.startsWith("partie:")) faire("arrive-reste", { v: "partie" }); }
    if (vue()) suite(); assert.equal(nav.feuilles.filter((f) => !f.sort).length, 0, `${ou()} : la feuille se ferme`); for (const c of CC) assert.equal(M().comptes.find((x) => x.id === c.id).solde, banque[c.id]);
    // Le hasard : ce qui est arrivé vaut, à moins de cinq euros près, ce qui est parti. Le solde tombe juste, rien n'est demandé. La fiche de chaque ligne remet tout d'aplomb.
    const oubliees = [["revenus", ...M().revenus], ["charges", ...M().charges]].flatMap(([l, ...X]) => X.filter((x) => (C[x.id] || R[x.id])?.reste === 0 && !Bu.estPassee(x)).map((x) => [l, x.id]));
    if (!parti && !venu && (evt || oubliees.length)) {
      hasards++; assert.ok(Math.abs(tous(CC, (c) => banque[c.id] - prevu[c.id])) < 500, `${ou()} : ${JSON.stringify(evt)}, rien demandé`);
      for (const [l, v] of oubliees) { faire("ligne-ouvrir", { l, v }); faire("f-etat", { o: "1" }); faire("f-dedans", { o: "1" }); faire("f-ok", {}, el()); }
      if (evt?.de?.startsWith("partie:")) { const v = evt.de.slice(7); faire("ligne-ouvrir", { l: "revenus", v }); faire("f-montant", {}, el(euros(R[v].reste))); faire("f-ok", {}, el()); }
      if (D[evt?.vers?.[0]]) { faire("op-neuve", { v: evt.vers[0] }); faire("op-montant", {}, el(euros(evt.x))); if (nC > 1) faire("op-compte", { v: D[evt.vers[0]].compte }); faire("op-deja", { o: "1" }); faire("op-ok", {}, el()); }
      assert.equal(nav.feuilles.filter((f) => !f.sort).length, 0, `${ou()} : les fiches se ferment`);
    }
    // un revenu arrivé en partie a été coupé en deux : le carnet suit la ligne qui reste
    for (const x of M().revenus) if (!R[x.id]) R[x.id] = { ...x, reste: 0 }; verifier("solde recopié");
  };
  const passer = (j) => { for (const x of Object.values(C)) if (x.reste && x.jour + (x.retard || 0) <= j) { banque[x.compte] -= x.reste; x.reste = 0; } for (const x of Object.values(R)) if (x.reste && x.jour <= j) { banque[x.compte] += x.reste; x.reste = 0; } };
  for (let n = 0; n < nbMois; n++) {
    if (n) { // le mois suivant, préparé puis généré avec les soldes du jour
      mois++; le(entre(1, 5)); faire("nouveau-mois", { v: cle() }); const m = M(); m.charges = m.charges.map((x) => ({ ...x, jour: entre(jour + 1, 27), montant: x.montant ?? sou(10, 300) })); m.revenus = m.revenus.map((x) => ({ ...x, jour: entre(jour + 1, 27), etat: "avenir", montant: x.montant ?? sou(300, 900) })); m.comptes = m.comptes.map((c) => ({ ...c, solde: banque[c.id], soldeLe: iso(jour) })); m.etapes = { comptes: 1, charges: 1, depenses: 1, revenus: 1 };
      m.charges = m.charges.map((x) => ({ ...x, etat: "avenir" })); m.genere = +new Date(); nav.page = "mois"; nav.feuilles = []; assert.ok(!m.revenus.some((x) => x.repris || x.unefois), `${ou()} : une rentrée d'un seul mois est revenue`); carnet(); verifier("mois généré");
    }
    for (const x of Object.values(C)) if (chance(0.15)) x.retard = entre(1, 3);
    let dernier = jour, evt = null;
    while (jour < long()) {
      const j = Math.min(long(), jour + entre(1, 6)); for (let k = jour + 1; k <= j; k++) { le(k); passer(k); if (chance(0.5)) { const d = de(M().depenses), x = sou(1, 80); banque[D[d.id].compte] -= x; D[d.id].fait += x; noter(d, x); } }
      const T = [...M().comptes], libre = Object.values(R).filter((r) => r.reste > 2000 && M().revenus.some((y) => y.id === r.id && !Bu.estPassee(y)));
      if (nC > 1 && chance(0.35)) { const [a, b] = [de(CC), de(CC)]; if (a !== b) { const x = sou(20, 900); banque[a.id] -= x; banque[b.id] += x; compte.virements++; } } // d'un compte à l'autre : rien à dire, rien ne change
      const quoi = entre(1, 7); evt = null;
      if (quoi === 1 && libre.length) { const r = de(libre), x = entre(500, r.reste - 500); r.reste -= x; banque[r.compte] += x; evt = { sens: 1, de: `partie:${r.id}`, x }; compte.parties++; }
      else if (quoi === 2) { const x = sou(20, 600); banque[de(CC).id] += x; evt = { sens: 1, de: "epargne", x }; compte.livret++; }
      else if (quoi === 3) { const x = sou(10, 300); banque[de(CC).id] += x; evt = { sens: 1, de: "autre", x }; compte.autre++; }
      else if (quoi === 4) { const x = sou(20, 500); banque[de(CC).id] -= x; evt = { sens: -1, vers: ["mis"], x }; }
      else if (quoi === 5) { const d = de(M().depenses), x = sou(5, 120); banque[D[d.id].compte] -= x; D[d.id].fait += x; evt = { sens: -1, vers: [d.id], x }; }
      else if (quoi === 6) { const x = sou(5, 200); banque[de(CC).id] -= x; evt = { sens: -1, vers: ["autre"], x }; }
      recopier(evt); dernier = jour;
      // une charge ajoutée après coup, déjà partie ou pas : à la date près, ou en répondant à la question
      if (jour < long() && chance(0.2)) {
        const passee = chance(0.6), dedans = passee && chance(0.6), x = sou(5, 90), jx = !passee ? "" : dedans ? (chance(0.5) && jour > 2 ? String(jour - 1) : "") : ""; if (passee && !dedans) banque[CC[0].id] -= x; if (dedans) { /* elle était dans le dernier « Autre chose » : le solde la contient, le reste ne bouge pas */ }
        faire("ligne-neuve", { l: "charges" }); faire("f-nom", {}, el(`Ajout ${compte.ajouts}`)); faire("f-montant", {}, el(euros(x))); if (jx) faire("f-jour", {}, el(jx)); if (nC > 1) faire("f-compte", { v: CC[0].id }); if (passee) { faire("f-etat", { o: "1" }); if (/data-a="f-dedans"/.test(vue())) faire("f-dedans", { o: dedans ? "1" : "0" }); else assert.ok(dedans && jx, `${ou()} : la question est posée`); } faire("f-ok", {}, el()); assert.equal(nav.feuilles.filter((f) => !f.sort).length, 0, `${ou()} : charge ajoutée`); compte.ajouts++;
        const y = M().charges.at(-1); C[y.id] = { ...y, jour: passee ? 0 : Math.min(27, jour + 2), reste: passee ? 0 : x }; if (!passee && jour >= 27) C[y.id].jour = 99; verifier("charge ajoutée");
      }
    }
    for (const x of Object.values(C)) if (x.reste) { banque[x.compte ?? CC[0].id] -= x.reste; x.reste = 0; } for (const x of Object.values(R)) if (x.reste) { banque[x.compte] += x.reste; x.reste = 0; } recopier(null); const b = Etat.B(); assert.equal(b.finApres + b.resteBudgets, tous(CC, (c) => banque[c.id]), `${ou()} : à la fin du mois, l'appli dit ce que dit la banque`);
  }
}
for (const [nC, n, mois] of [[1, 60, 6], [2, 60, 6], [3, 40, 6]]) test(`${n} foyers, ${mois} mois, ${nC} compte${nC > 1 ? "s" : ""} : chaque solde recopié donne la bonne fin de mois`, async () => { for (let k = 1; k <= n; k++) { vivre(nC * 10000 + k, nC, mois); await new Promise((r) => minuterie(r, 0)); } });
test("les pièges ont vraiment été joués", () => { for (const [k, v] of Object.entries(compte)) assert.ok(v > (k === "routes" ? 0 : 20), `${k} : ${v}`); console.log(`${hasards} hasards sur ${compte.questions} questions`); assert.ok(hasards < compte.questions / 50, `${hasards} hasards`); });
