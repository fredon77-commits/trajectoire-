// La foule : des milliers de foyers inventés vivent plusieurs mois dans la vraie appli. Un petit carnet à part refait chaque compte.
// Usage : node outils/foule.mjs [foyers] [mois] [graine] [fils]. Rien n'est réel, rien ne sort de la machine.
import { Worker, isMainThread, parentPort, workerData } from "node:worker_threads";

if (isMainThread) {
  const [N = "400", MOIS = "6", GRAINE = "1", FILS = "3"] = process.argv.slice(2), T = Date.now(), tout = { foyers: 0, gestes: 0, ecrans: 0, controles: 0, fautes: {}, parcours: {} };
  const un = (k) => new Promise((ok, ko) => { const w = new Worker(new URL(import.meta.url), { workerData: { n: Math.ceil(+N / +FILS), de: +GRAINE * 1e6 + k * 1e5, mois: +MOIS } }); w.on("message", ok); w.on("error", ko); });
  for (const r of await Promise.all(Array.from({ length: +FILS }, (_, k) => un(k)))) {
    for (const c of ["foyers", "gestes", "ecrans", "controles"]) tout[c] += r[c];
    for (const [c, n] of Object.entries(r.parcours)) tout.parcours[c] = (tout.parcours[c] || 0) + n;
    for (const [c, f] of Object.entries(r.fautes)) { const x = (tout.fautes[c] ??= { n: 0, ex: [] }); x.n += f.n; x.ex.push(...f.ex); }
  }
  const { fautes, ...reste } = tout; console.log(JSON.stringify(reste), `${Math.round((Date.now() - T) / 1000)} s`);
  for (const [c, f] of Object.entries(fautes).sort((a, b) => b[1].n - a[1].n)) { console.log(`✗ ${c} : ${f.n}`); f.ex.slice(0, 3).forEach((x) => console.log("   ", x)); }
  if (!Object.keys(fautes).length) console.log("aucune faute"); process.exit(Object.keys(fautes).length ? 1 : 0);
}

// ---- le téléphone et le calendrier ----
const Vrai = Date; let ici = new Vrai(2026, 0, 3, 10).getTime();
globalThis.Date = class extends Vrai { constructor(...a) { a.length ? super(...a) : super(ici); } static now() { return ici; } };
const auJour = (cle, j) => { const [a, m] = cle.split("-").map(Number); ici = new Vrai(a, m - 1, j, 10).getTime(); };
const mem = {}; Object.defineProperty(globalThis, "localStorage", { configurable: true, value: { getItem: (k) => mem[k] ?? null, setItem: (k, v) => { mem[k] = String(v); }, removeItem: (k) => { delete mem[k]; } } });
globalThis.window = globalThis; globalThis.addEventListener = () => {}; globalThis.matchMedia = () => ({ matches: true, addEventListener() {} });
globalThis.document = { addEventListener() {}, documentElement: { toggleAttribute() {}, setAttribute() {}, dataset: {}, style: { setProperty() {} } }, querySelector: () => null, querySelectorAll: () => [], getElementById: () => null, body: { classList: { toggle() {}, add() {}, remove() {} } } };
const app = (f) => import(`../app/js/${f}`), Etat = await app("etat.js"), { executer } = await app("pepite/actions.js"), { nav } = await app("ui.js"), Budget = await app("calculs/budget.js"), { etatDe } = await app("calculs/mouvements.js"), { synthese } = await app("calculs/patrimoine.js"), { bilanDe } = await app("ecrans/mois.js").then(async (m) => ({ ...m, ...(await app("ecrans/etapes.js")), ...Etat }));
const { appendFileSync } = await import("node:fs"), trace = (...x) => appendFileSync(process.env.TRACE_VERS || "/dev/stderr", x.join(" ") + "\n");
const V = Object.fromEntries((await Promise.all([["mois", "mois"], ["etapes", "etape"], ["patrimoine", "patrimoine"], ["patrimoine", "actualiser"], ["patrimoine", "ajouter"], ["plan", "plan"], ["placer", "placer"], ["simuler", "simuler"], ["actif", "actif"], ["portefeuille", "portefeuille"], ["fiscal", "fiscal"], ["plus", "plus"], ["aide", "aide"], ["abonnement", "abonnement"], ["mes-abos", "mesAbos"], ["rapporte", "mesRevenus"], ["recherche", "recherche"]].map(async ([f, n]) => [n, (await app(`ecrans/${f}.js`))[n]])))); V.bilan = (await app("ecrans/bilan.js")).bilanPage; V.dca = V.plan;
const { fermer } = await app("ui.js"), oubli = new Set(["VOID"]);

// ---- le hasard, toujours le même pour une même graine ----
let g = 1; const alea = () => { g = (g + 0x6d2b79f5) | 0; let t = Math.imul(g ^ (g >>> 15), 1 | g); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const de = (L) => L[Math.floor(alea() * L.length)], entre = (a, b) => a + Math.floor(alea() * (b - a + 1)), chance = (p) => alea() < p, cents = (a, b) => (chance(0.6) ? entre(a, b) * 100 : entre(a * 100, b * 100)), melange = (L) => L.map((x) => [alea(), x]).sort((a, b) => a[0] - b[0]).map((x) => x[1]);
const R = { foyers: 0, gestes: 0, ecrans: 0, controles: 0, fautes: {}, parcours: {} }; let qui = "";
const faute = (c, ex) => { const x = (R.fautes[c] ??= { n: 0, ex: [] }); x.n++; if (x.ex.length < 3) x.ex.push(`[${qui}] ${String(ex).slice(0, process.env.DETAIL ? 9000 : 420)}`); };
const egal = (c, a, b, plus = "", marge = 0.5) => { R.controles++; if (Math.abs((a ?? NaN) - (b ?? NaN)) > marge || Number.isNaN((a ?? NaN) - (b ?? NaN))) faute(c, `appli ${a}, carnet ${b} ${plus}`); };
const somme = (L, f) => L.reduce((t, x) => t + f(x), 0), fmt = (c) => `${(Math.round(Math.abs(c)) / 100).toLocaleString("fr-FR", { minimumFractionDigits: Math.round(c) % 100 ? 2 : 0, maximumFractionDigits: 2 })}`.replace(/[\u00a0\u202f]/g, " ");
const nu = (h) => h.replace(/<(script|style|svg)\b.*?<\/\1>/gs, " ").replace(/<[^>]+>/g, " ").replace(/[\u00a0\u202f]/g, " ").replace(/&[a-z#0-9]+;/g, " ").replace(/\s+/g, " ");
const SEULES = new Set(["input", "img", "br", "hr", "path", "circle", "rect", "line", "use", "polyline", "polygon", "ellipse", "stop"]);
function balises(h) { const P = []; for (const [, f, n, s] of h.matchAll(/<(\/?)([a-zA-Z][\w-]*)(?:\s+[^\s=>/]+(?:\s*=\s*(?:"[^"]*"|'[^']*'|[^\s"'>]+))?)*\s*(\/?)>/g)) { if (s || SEULES.has(n)) continue; if (!f) P.push(n); else if (P.pop() !== n) return `</${n}> de trop`; } return P.length ? `<${P.at(-1)}> jamais fermé` : ""; }
function voir(page, p = {}) {
  nav.page = page; nav.p = p; R.ecrans++; let h; try { h = String(V[page]()); } catch (e) { return faute(`écran ${page} : plantage`, `${e.message} ${(e.stack || "").split("\n")[1]?.trim()}`), ""; }
  const t = nu(h), mal = t.match(/.{0,30}(?:\bNaN\b|undefined|\bnull\b|Infinity|\[object|- ?0 €(?! )).{0,25}/); if (mal) faute(`écran ${page} : texte faux`, mal[0]); const b = balises(h); if (b) faute(`écran ${page} : balises`, b); if (t.trim().length < 5) faute(`écran ${page} : vide`, JSON.stringify(p)); return t;
}
// « Ton solde compte déjà « Loyer » ? » : non, le carnet le voit passer après le solde.
const agir = (nom, args, doux = false) => { R.gestes++; let r; if (process.env.TRACE && qui.endsWith(process.env.TRACE)) { const m = M(); trace(new Date().toISOString().slice(0, 10), nom, JSON.stringify(args), "avant:", m.comptes.map((c) => `${c.solde}@${c.soldeLe}`).join("|"), m.revenus.map((d) => `${d.nom} ${d.montant} ${d.etat}`).join("|"), m.depenses.map((d) => (d.ops || []).map((o) => `${o.montant}${o.inclus ? "i" : ""}`).join(",")).join("|")); } try { r = executer([{ nom, args }]); if (process.env.TRACE && qui.endsWith(process.env.TRACE)) trace("   →", r.faits.map((f) => f.phrase).join(), r.rates.map((x) => x.phrase || x.question.texte).join()); const q = r.rates[0]?.question, oui = q?.choix?.find((c) => (q.champ === "solde" ? /^non\b/i : /^oui\b/i).test(c.texte)); if (oui) { R.confirmes = (R.confirmes || 0) + 1; r = executer(oui.actions || [{ nom, args: { ...args, ...oui.args } }]); } } catch (e) { faute(`geste ${nom} : plantage`, `${e.message} ${JSON.stringify(args)} ${(e.stack || "").split("\n")[1]?.trim()}`); return null; } if (!r.faits.length && !doux) faute(`geste ${nom} : refusé`, `${JSON.stringify(args)} : ${r.rates[0]?.phrase || r.rates[0]?.question?.texte} ${JSON.stringify(r.rates[0]?.question?.choix || "").slice(0, 160)}`); for (const f of r.faits) if (/NaN|undefined|null|Infinity|\[object/.test(`${f.phrase} ${f.avant ?? ""} ${f.apres ?? ""}`)) faute(`geste ${nom} : phrase fausse`, f.phrase); return r.faits.length ? r : null; };
const M = () => Etat.E.mois[Etat.E.courant];
// « Mon bilan » : les parts affichées font le grand chiffre, au centime.
function voirBilan(ou) {
  voir("bilan"); const h = String(V.bilan()), cases = h.match(/<button data-k="bl-[^"]*"[^>]*><span>/g) || [], L = [...h.matchAll(/<button data-k="bl-[^"]*"[^>]*><span>(?:(?!<\/button>)[\s\S])*?<b class="[^"]*">([^<]*)<\/b><\/button>/g)].map((x) => Math.round(Number(x[1].replace(/[−–]/g, "-").replace(/[^\d,-]/g, "").replace(",", ".")) * 100)), m = Etat.E.mois[Etat.moisReel()], net = Etat.parcours() === "patrimoine";
  R.controles++; if (L.length !== cases.length) faute(`bilan (${ou}) : des cases ne sont pas lues`, `${L.length} sur ${cases.length}`);
  if (L.length) egal(`bilan (${ou})`, somme(L, (x) => x), /possède vraiment/.test(h) ? Etat.avoir().net : bilanDe(m).finApres, `${L} ${net}`);
}

const difference = (a, b) => { let i = 0; while (a[i] === b[i] && i < a.length) i++; return `…${a.slice(Math.max(0, i - 60), i + 60)}… devient …${b.slice(Math.max(0, i - 60), i + 60)}…`; };

// ---- les vies ----
const PRENOMS = ["Awa", "Chloé", "Mehdi", "Li", "Fatou", "João", "Oksana", "Yanis", "Marguerite", "Tomasz", "Aïcha", "Kévin", "Soline", "Émile", "Nour", "Thi Lan", "José", "Bérénice", "Ousmane", "Anne-Sophie"];
const VIES = [["étudiant", 300, 1100, 0.2], ["smic", 1200, 1500, 0.9], ["employé", 1500, 2400, 1], ["cadre", 2500, 6000, 1], ["retraité", 800, 2600, 1], ["sans emploi", 550, 1200, 0.6], ["indépendant", 0, 5000, 0.3], ["intérim", 200, 2100, 0.3], ["frontalier", 3500, 7000, 1], ["aisé", 7000, 40000, 1], ["parent seul", 900, 2300, 0.9]];
const CHARGES = [["Loyer", 250, 1600], ["Crédit immobilier", 400, 2400], ["Électricité", 30, 220], ["Gaz", 20, 150], ["Eau", 10, 60], ["Internet", 15, 60], ["Téléphone", 5, 80], ["Assurance auto", 20, 140], ["Assurance habitation", 8, 50], ["Mutuelle", 15, 240], ["Impôts", 20, 900], ["Cantine", 20, 180], ["Garde d’enfant", 80, 900], ["Netflix", 6, 22], ["Spotify", 6, 18], ["Salle de sport", 15, 60], ["Crédit auto", 90, 500], ["Pension versée", 80, 500], ["Transport", 20, 90], ["Copropriété", 40, 400], ["Parking", 20, 160], ["Frais bancaires", 1, 15]];
const POSTES = [["Courses", 60, 900], ["Restaurant", 20, 400], ["Essence", 30, 350], ["Santé", 10, 150], ["Vêtements", 20, 250], ["Loisirs", 10, 300], ["Cadeaux", 10, 200], ["Animaux", 15, 150], ["Tabac", 30, 300], ["Coiffeur", 10, 90], ["Bébé", 30, 250], ["Jardin", 10, 120]];
const BIENS = [["Livret A", "v", 10, 22950], ["LDDS", "v", 10, 12000], ["LEP", "v", 10, 10000], ["Assurance vie fonds euros", "v", 100, 150000], ["PEL", "v", 200, 61200], ["Résidence principale", "v", 60000, 700000], ["Or physique", "v", 100, 20000]];
const TITRES = [["ETF Monde", "etf", "pea"], ["Air Liquide", "action", "pea"], ["Nvidia", "action", "cto"], ["TotalEnergies", "action", "pea"], ["ETF Emergents", "etf", "cto"], ["Bitcoin", null, null], ["Ethereum", null, null]];

function foyer(graine, nbMois) {
  g = graine; qui = `foyer ${graine}`; R.foyers++; fermer?.(); const parcours = chance(0.45) ? "budget" : chance(0.6) ? "epargne" : "patrimoine"; R.parcours[parcours] = (R.parcours[parcours] || 0) + 1;
  const [vie, bas, haut, regle] = de(VIES), depart = `${de([2025, 2026, 2027])}-${String(entre(1, 12)).padStart(2, "0")}`; auJour(depart, entre(1, 28));
  const x = Etat.neuf(); x.parcours = parcours; x.intro = true; x.prenom = de(PRENOMS); x.accord = { version: "2", date: "2026-12-26" }; x.abo = { ...x.abo, actif: true, source: "simulation" }; const p1 = "p1"; x.personnes = [{ id: p1, nom: x.prenom, couleur: 1 }];
  x.mois = { [depart]: { ...Budget.moisVide(depart), comptes: [{ id: "c1", personne: p1, nom: "Compte courant", solde: null }] } }; x.courant = depart; Etat.remplacer(x); Etat.E.courant = depart;
  // Le carnet : la vérité de la banque, tenue à part.
  const B = { comptes: { c1: 0 }, charges: [], postes: [], revenus: [], actifs: {} };
  voir("mois"); for (const e of ["comptes", "charges", "depenses", "revenus"]) voir("etape", { v: e });
  if (chance(0.35)) { const n = de(PRENOMS.filter((p) => p !== x.prenom)); if (agir("personne-ajouter", { prenom: n })) { const c = M().comptes.at(-1); B.comptes[c.id] = 0; } }
  for (const nom of melange(["Compte joint", "Boursorama", "Revolut", "Lydia"]).slice(0, chance(0.35) ? entre(1, 3) : 0)) { const r = agir("compte-ajouter", { nom, commun: nom === "Compte joint" || undefined }, true); if (r) { const c = M().comptes.at(-1); if (!(c.id in B.comptes)) B.comptes[c.id] = 0; } }
  const C = () => Object.keys(B.comptes), pauvre = haut < 1500;
  for (const c of C()) { const v = chance(0.12) ? -cents(5, 600) : cents(0, pauvre ? 900 : 6000); B.comptes[c] = v; agir("solde", { compte: c, montant: v }); }
  const ch = melange(CHARGES).slice(0, entre(0, chance(0.1) ? 22 : 9)); for (const [nom, a, b] of ch) { const l = { nom, montant: cents(a, pauvre ? Math.max(a + 1, b / 3) : b), jour: chance(0.7) ? entre(1, 31) : null, compte: de(C()), passee: false }; if (agir("ligne-mettre", { liste: "charges", nom, montant: l.montant, compte: l.compte, ...(l.jour ? { jour: l.jour } : {}) })) B.charges.push({ ...l, id: M().charges.at(-1).id }); }
  for (const [nom, a, b] of melange(POSTES).slice(0, entre(1, 8))) { const l = { nom, budget: cents(a, pauvre ? Math.max(a + 1, b / 3) : b), depense: 0, compte: C()[0] }; if (agir("ligne-mettre", { liste: "depenses", nom, montant: l.budget, compte: l.compte })) B.postes.push({ ...l, id: M().depenses.at(-1).id }); }
  const rentre = (a, b) => (a >= b ? a * 100 : cents(a, b)); const revs = [["Salaire", rentre(bas, haut)], ...(C().length > 1 && chance(0.6) ? [["Pension", cents(300, 2500)]] : []), ...(chance(0.4) ? [["CAF", cents(30, 700)]] : []), ...(chance(0.1) ? [["Loyer reçu", cents(300, 900)]] : [])];
  for (const [nom, montant] of revs) { const l = { nom, montant, jour: chance(0.7) ? entre(1, 31) : null, compte: de(C()), arrive: false }; if (agir("ligne-mettre", { liste: "revenus", nom, montant, compte: l.compte, passee: false, ...(l.jour ? { jour: l.jour } : {}) })) B.revenus.push({ ...l, id: M().revenus.at(-1).id }); }
  let matelas = 0; if (parcours !== "budget") { matelas = de([0, 5000, 10000, 20000, 50000, cents(0, 900)]); agir("matelas", { montant: matelas }); }
  // Ce que le carnet attend en fin de mois : la banque d'aujourd'hui, ce qui doit encore entrer, moins ce qui doit encore sortir.
  let mis = 0, gel = 0; const vus = new Set();
  const attendu = () => somme(C(), (c) => B.comptes[c]) + somme(B.revenus, (r) => (r.arrive ? 0 : r.montant)) - somme(B.charges, (c) => (c.passee ? 0 : c.montant)) - somme(B.postes, (p) => Math.max(0, p.budget - p.depense));
  const ecarts = (m) => { const D = []; for (const c of C()) { const y = m.comptes.find((z) => z.id === c); if (y?.solde !== B.comptes[c]) D.push(`compte ${y?.nom} ${y?.solde}/${B.comptes[c]}`); } for (const [L, l, v, p] of [[B.charges, "charges", (z) => z.montant, (z) => z.passee], [B.revenus, "revenus", (z) => z.montant, (z) => z.arrive], [B.postes, "depenses", (z) => z.budget, () => null]]) { for (const z of L) { const y = m[l].find((k) => k.id === z.id); if (!y) D.push(`${l} manque ${z.nom}`); else if ((y.montant ?? y.budget) !== v(z)) D.push(`${l} ${z.nom} ${y.montant ?? y.budget}/${v(z)}`); else if (p(z) !== null && p(z) !== Budget.estPassee(y)) D.push(`${l} ${z.nom} passée ${Budget.estPassee(y)}/${p(z)} ${y.etat}`); else if (l === "depenses" && Budget.depense(y) !== z.depense) D.push(`poste ${z.nom} dépensé ${Budget.depense(y)}/${z.depense}`); } if (m[l].length !== L.length) D.push(`${l} ${m[l].map((k) => k.nom)} / ${L.map((k) => k.nom)}`); } return ` : ${D.join(" ; ") || "aucune ligne différente"} gel ${m.gel}/${gel} ${globalThis.process?.env.DETAIL ? JSON.stringify({ c: m.comptes, d: m.depenses, B: B.postes, bilan: bilanDe(m) }) : ""}`; };
  // Une charge part à sa date, le lundi si elle tombe un week-end, au plus tard le dernier jour du mois. Au remplissage, ce qui est déjà parti est dans le solde ; ensuite, la banque l'enlève le jour dit, sans aucun geste.
  const vraiJour = (cle, jour) => { const [a, m] = cle.split("-").map(Number), dernier = new Vrai(a, m, 0).getDate(), d = new Vrai(a, m - 1, Math.min(jour, dernier)); while (d.getDay() % 6 === 0) d.setDate(d.getDate() + 1); return d.getMonth() === m - 1 ? d.getDate() : dernier; };
  const dejaDansLeSolde = () => { const a = new Date().getDate(), cle = M().cle; for (const c of B.charges) if (!c.passee && (c.jour ? vraiJour(cle, c.jour) < a : a >= 15)) c.passee = true; };
  const laBanqueAvance = (cle, j) => { for (const c of B.charges) if (!c.passee && c.jour && vraiJour(cle, c.jour) < j) { c.passee = true; B.comptes[c.compte] -= c.montant; } };
  const comparer = (ou) => { const m = M(), b = bilanDe(m), reste = attendu() - Math.max(0, gel - mis); egal(`fin de mois (${ou})`, b.finApres, reste, `${vie}, ${m.cle}${Math.abs(b.finApres - reste) > 0.5 ? ecarts(m) : ""}`); egal(`somme des comptes (${ou})`, somme(b.parCompte, (c) => c.fin), b.fin); if (parcours !== "budget") { const brut = Budget.bilan(m), plein = attendu() + mis - matelas - brut.garde - brut.repris, conseil = Math.max(0, Math.floor(plein / 100) * 100); egal(`épargne conseillée (${ou})`, brut.conseil, conseil, `matelas ${matelas}`); R.controles++; if (b.conseil > brut.conseil) faute("conseil prudent plus haut que le conseil brut", `${b.conseil} ${brut.conseil}`); } const t = voir("mois"); R.controles++; if (m.genere && t && !t.includes(fmt(b.finApres).replace(/,\d\d$/, "")) && !V.mois().includes(`data-n="${b.finApres}"`)) faute(`écran mois : reste absent (${ou})`, `${fmt(b.finApres)} dans ${t.slice(0, 200)}`); };
  for (const e of Budget.etapesDe(parcours)) if (!M().etapes[e]) agir("etape-valider", { etape: e }); dejaDansLeSolde(); if (!agir("mois-generer", {})) return; comparer("généré");
  // Un budget donné après le 8 ne vaut que pour la fin du mois : le carnet refait le mois entier au même rythme, aux 5 € près.
  const jours = (cle) => { const [a, m] = cle.split("-").map(Number); return new Vrai(a, m, 0).getDate(); }; let entame = new Date().getDate() > 8 ? jours(depart) - new Date().getDate() + 1 : 0;

  const ajouterBien = () => { if (chance(0.5)) { const [nom, , a, b] = de(BIENS); if (B.actifs[nom]) return; const v = cents(a, b); if (agir("actif-mettre", { nom, montant: v })) B.actifs[nom] = { v }; } else {
    const [nom, genre, enveloppe] = de(TITRES); if (B.actifs[nom]) return; const q = chance(0.6) ? entre(1, 60) : entre(1, 900000) / 1e5, prix = cents(2, nom === "Bitcoin" ? 90000 : 900), achat = Math.max(1, Math.round(prix * (0.4 + alea() * 1.3))), r = genre ? agir("titre-ajouter", { nom, genre, enveloppe, quantite: q, prix, prixAchat: achat }, true) : agir("actif-mettre", { nom, quantite: q, montant: q * prix, prixAchat: achat });
    if (r) { const a = Etat.E.actifs.at(-1); B.actifs[nom] = { id: a.id, q, prix, cout: q * achat, gagne: 0 }; } } };
  const verifierBiens = (ou) => { let total = 0, dettes = 0; for (const a of Etat.E.actifs) { const e = etatDe(a), c = Object.values(B.actifs).find((y) => y.id === a.id); if (c) { egal(`valeur d’un titre (${ou})`, e.valeur, Math.round(c.q * c.prix), `${a.nom} q ${c.q} prix ${c.prix}`, 1); if (c.q > 0) egal(`plus-value (${ou})`, e.latent, Math.round(c.q * c.prix) - Math.round(c.cout), `${a.nom} coût ${c.cout}`, 2); } if ((e.valeur || 0) < 0) dettes += e.valeur; else total += e.valeur || 0; } const s = synthese(Etat.E.actifs); egal(`patrimoine total (${ou})`, s.net ?? s.total, total + dettes); };
  // Un geste fait puis annulé : tout redevient exactement comme avant.
  const essayerPuisAnnuler = () => { const image = () => JSON.stringify([bilanDe(M()), M(), Etat.E.actifs, synthese(Etat.E.actifs)]), avant = image(), c = de(B.charges), p = de(B.postes), T = Object.entries(B.actifs).filter(([, a]) => a.id && a.q > 0), k = de(C());
    const geste = de([() => p && agir("depense-noter", { montant: cents(1, 200), poste: p.nom, compte: p.compte }, true), () => c && agir("ligne-passee", { liste: "charges", nom: c.nom, passee: !c.passee }, true), () => c && agir("ligne-supprimer", { liste: "charges", nom: c.nom }, true), () => p && agir("ligne-supprimer", { liste: "depenses", nom: p.nom }, true), () => c && agir("ligne-mettre", { liste: "charges", nom: c.nom, montant: cents(5, 700) }, true), () => agir("solde", { compte: k, montant: cents(0, 3000) }, true), () => agir("ligne-mettre", { liste: "depenses", nom: "Piscine", montant: 2000 }, true), () => { const t = de(T); return t && agir("actif-mouvement", { nom: t[0], id: t[1].id, sens: "vente", quantite: Math.min(1, t[1].q), prix: t[1].prix }, true); }, () => { const n = de(Object.keys(B.actifs)); return n && agir("actif-supprimer", { nom: n }, true); }])();
    if (!geste || avant === image()) return; if (!agir("annuler", { sur: true })) return; R.controles++; if (image() !== avant) faute("« annule » ne remet pas tout", `${JSON.stringify(geste.faits[0]?.phrase)} ${difference(avant, image())}`); };
  voirBilan("départ"); if (parcours === "patrimoine") { voir("patrimoine"); for (let i = entre(0, 7); i > 0; i--) ajouterBien(); verifierBiens("ajout"); }

  for (let n = 0; n < nbMois; n++) {
    const cle = M().cle, debut = new Date().getDate(), J = Array.from({ length: entre(1, 9) }, () => entre(debut, Budget.finDuMois(cle).slice(8) | 0)).sort((a, b) => a - b);
    for (const j of J) { auJour(cle, j); laBanqueAvance(cle, j); Etat.alaDate();
      for (const c of B.charges) if (!c.passee && (c.jour || 5) <= j && agir("ligne-passee", { liste: "charges", nom: c.nom, passee: true })) { c.passee = true; B.comptes[c.compte] -= c.montant; }
      for (const r of B.revenus) if (!r.arrive && (r.jour || 28) <= j && r.montant && agir("ligne-passee", { liste: "revenus", nom: r.nom, passee: true })) { r.arrive = true; B.comptes[r.compte] += r.montant; }
      for (let k = entre(0, 3); k > 0; k--) { const p = de(B.postes); if (!p) break; const v = chance(0.03) ? cents(400, 3000) : cents(1, 90); if (agir("depense-noter", { montant: v, poste: p.nom, compte: p.compte })) { p.depense += v; B.comptes[p.compte] -= v; } }
      if (chance(0.15)) essayerPuisAnnuler();
      if (chance(0.1) && B.charges.length) { const c = de(B.charges); if (!c.passee) { const v = cents(5, 700); if (agir("ligne-mettre", { liste: "charges", nom: c.nom, montant: v })) c.montant = v; } }
      if (chance(0.1) && B.postes.length) { const p = de(B.postes), v = cents(5, 700); if (agir("ligne-mettre", { liste: "depenses", nom: p.nom, montant: v })) p.budget = v; }
      if (chance(0.06)) { const c = B.charges.find((y) => !y.passee); if (c && agir("ligne-supprimer", { liste: "charges", nom: c.nom })) B.charges = B.charges.filter((y) => y !== c); }
      if (chance(0.15)) { const c = de(C()); agir("solde", { compte: c, montant: B.comptes[c] }); comparer("solde recopié"); }
      if (parcours !== "budget" && chance(0.12) && !gel) { const v = Math.floor(Math.max(0, attendu() + mis - matelas) / 200) * 100; if (v > 0 && agir("epargne-geler", { montant: v }, true)) gel = M().gel || 0; }
      comparer("en cours de mois");
      if (parcours === "patrimoine") { if (chance(0.25)) ajouterBien(); const T = Object.entries(B.actifs).filter(([, a]) => a.id); if (T.length && chance(0.4)) { const [nom, a] = de(T); if (chance(0.5)) { const q = entre(1, 10), prix = Math.max(1, Math.round(a.prix * (0.8 + alea() * 0.4))); if (agir("actif-mouvement", { nom, id: a.id, sens: "achat", quantite: q, prix }, true)) { a.q += q; a.cout += q * prix; a.prix = prix; } } else if (a.q > 0) { const q = a.q > 2 ? entre(1, Math.floor(a.q)) : a.q, prix = Math.max(1, Math.round(a.prix * (0.8 + alea() * 0.4))); if (agir("actif-mouvement", { nom, id: a.id, sens: "vente", quantite: q, prix }, true)) { a.cout -= (a.cout * q) / a.q; a.q = Math.round((a.q - q) * 1e8) / 1e8; a.prix = prix; } } } verifierBiens("achats et ventes"); const V2 = M().versements.filter((v) => !vus.has(v.id)); for (const v of V2) { vus.add(v.id); mis += v.montant; B.comptes[v.compte ?? C()[0]] -= v.montant; } }
    }
    for (const e of ["comptes", "charges", "depenses", "revenus"]) voir("etape", { v: e }); voir("plus"); voir("mesAbos"); if (parcours !== "budget") { voir("etape", { v: "matelas" }); voir("placer"); }
    if (parcours === "patrimoine") { for (const e of ["patrimoine", "actualiser", "ajouter", "dca", "fiscal", "mesRevenus", "recherche", "simuler"]) voir(e); for (const a of Etat.E.actifs.slice(0, 4)) voir("actif", { v: a.id }); }
    // Fermer puis rouvrir l'appli ne change rien.
    R.controles++; const avant = JSON.stringify(bilanDe(M())); const e = Etat.relire(JSON.stringify(Etat.E)); e.courant = M().cle; Etat.remplacer(e); Etat.E.courant = cle; if (JSON.stringify(bilanDe(M())) !== avant) faute("réouverture : les chiffres changent", cle);
    // Fin du mois : ce qui restait arrive ou part, puis le mois suivant.
    for (const c of B.charges) if (!c.passee) B.comptes[c.compte] -= c.montant; for (const r of B.revenus) if (!r.arrive) B.comptes[r.compte] += r.montant; for (const c of C()) if (chance(0.3)) B.comptes[c] += chance(0.5) ? cents(1, 200) : -cents(1, 200);
    for (const c of B.charges) c.passee = false; for (const r of B.revenus) r.arrive = false; for (const p of B.postes) p.depense = 0; mis = 0; gel = 0;
    const suite = Budget.decaler(cle, 1); auJour(suite, entre(1, 6)); if (entame) { for (const p of B.postes) p.budget = Math.max(p.budget, Math.round((p.budget * jours(suite)) / entame / 500) * 500); entame = 0; } if (!agir("mois-preparer", { mois: suite })) return; voirBilan("mois nouveau"); voir("mois"); for (const c of C()) agir("solde", { compte: c, montant: B.comptes[c] });
    if (!regle || chance(0.2)) for (const r of B.revenus) if (r.nom === "Salaire" && chance(1 - regle + 0.1)) { const v = cents(bas || 1, haut); if (agir("ligne-mettre", { liste: "revenus", nom: r.nom, montant: v, passee: false })) r.montant = v; }
    for (const r of B.revenus) agir("ligne-passee", { liste: "revenus", nom: r.nom, passee: false }, true);
    for (const e of Budget.etapesDe(parcours)) if (!M().etapes[e]) agir("etape-valider", { etape: e }); dejaDansLeSolde(); if (!agir("mois-generer", {})) return; comparer("mois suivant");
  }
}
void oubli; for (let i = 0; i < workerData.n; i++) { try { foyer(workerData.de + i, workerData.mois); } catch (e) { faute("foyer interrompu", `${e.message} ${(e.stack || "").split("\n").slice(1, 3).join(" ")}`); } }
parentPort.postMessage(R);
