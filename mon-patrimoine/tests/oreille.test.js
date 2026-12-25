// L'oreille de Pépite, avec de faux moteurs : aucun micro, aucun son. Les attendus sont écrits à la main.
import { test, mock } from "node:test";
import assert from "node:assert/strict";
import "./vocal.js";
import "./faux-oreille.js";

const tenir = new Map(), stock = { getItem: (k) => tenir.get(k) ?? null, setItem: (k, v) => tenir.set(k, v), removeItem: (k) => tenir.delete(k) };
const ecoutes = {}, racine = { dataset: {}, toggleAttribute() {} };
const page = { hidden: false, documentElement: racine, body: {}, verrou: null, addEventListener: (n, f) => { (ecoutes[n] ??= []).push(f); }, getElementById: (n) => (n === "verrou" ? page.verrou : null) };
Object.assign(globalThis, { window: { localStorage: stock }, localStorage: stock, addEventListener() {}, document: page });
const cacher = (oui) => { page.hidden = oui; (ecoutes.visibilitychange || []).forEach((f) => f()); };
const F = globalThis.fauxOreille, Etat = await import("../app/js/etat.js"), Voix = await import("../app/js/services/voix.js"), Or = await import("../app/js/services/oreille.js");
const E = () => Etat.E, attendre = (ms = 0) => new Promise((ok) => setTimeout(ok, ms));
const poser = (f = {}) => { Object.assign(F, { local: true, permis: "ademander", refuser: false, panne: "", ouvert: null, garde: null, ouvertures: 0 }, f); Object.assign(E().reglages, { voixEnLigne: undefined, hey: false }); return Or.preparer(); };
/** Lance une écoute et note tout ce qui arrive. */
const noter = (o = {}) => { const J = { partiels: [], phrases: [], fins: [], erreurs: [] }; J.ok = Or.ecouter({ partiel: (t) => J.partiels.push(t), phrase: (t) => J.phrases.push(t), fin: (r) => J.fins.push(r), erreur: (c, t) => J.erreurs.push([c, t]), ...o }); return J; };

test("« c'est tout » termine, « ce n'est pas tout » non", () => {
  for (const t of ["C'est tout", "loyer 600 et c’est tout.", "voilà j'ai fini", "j’ai tout fini !", "Stop", "ça sera tout", "c'est terminé"]) assert.equal(Or.finDite(t), true, t);
  for (const t of ["ce n'est pas tout", "j'ai pas fini", "c'est tout ce que je paye pour la box", "loyer 600", "", "tout mon loyer", "je n'ai pas encore terminé la box", "l'étape est terminée"]) assert.equal(Or.finDite(t), false, t);
});

test("« Hey Pépite » est retiré devant une demande, jamais ailleurs", () => {
  const cas = { "Hey Pépite, remplis mes charges": "remplis mes charges", "hé pépite loyer 600": "loyer 600", "Eh, pépite ! Combien il me reste ?": "Combien il me reste ?", "Dis Pépite": "", "OK Pépite ajoute la box": "ajoute la box", "Pépites de chocolat 5 euros": "Pépites de chocolat 5 euros", "ajoute dis pépite": "ajoute dis pépite", "Hey Pépitedor": "Hey Pépitedor", "e pepite oui": "oui" };
  for (const [a, b] of Object.entries(cas)) assert.equal(Or.sansAppel(a), b, a);
});

test("une écoute qui continue entre les phrases, jusqu'à « c'est tout »", async () => {
  await poser(); const J = noter(); assert.equal(await J.ok, true); assert.equal(Or.etat().ecoute, true); assert.equal(racine.dataset.micro, "ecoute");
  await F.dit("loyer six cents", 0); F.sArrete(); await attendre(90); await F.dit("box vingt cinq", 0); assert.equal(F.ouvertures, 2, "rouvert tout seul après un arrêt du moteur");
  await F.dit("et c'est tout", 0);
  assert.deepEqual(J.phrases, ["loyer six cents", "box vingt cinq", "et c'est tout"]); assert.deepEqual(J.fins, ["cest-tout"]); assert.equal(J.partiels[0], "loyer"); assert.equal(Or.etat().ecoute, false); assert.equal(racine.dataset.micro, undefined);
});

test("Stop garde les derniers mots, Annuler les jette", async () => {
  await poser(); let J = noter(); await J.ok; F.provisoire("assurance quarante et un euros"); await Or.arreter(); assert.deepEqual([J.phrases, J.fins], [["assurance quarante et un euros"], ["stop"]]);
  J = noter(); await J.ok; F.provisoire("assurance"); await Or.arreter({ jeter: true }); assert.deepEqual([J.phrases, J.fins], [[], ["stop"]]);
});

test("un moteur qui s'arrête au milieu d'une phrase ne perd rien", async () => {
  await poser(); const J = noter(); await J.ok; F.provisoire("crédit auto deux cents"); F.sArrete(); assert.deepEqual(J.phrases, ["crédit auto deux cents"]); await Or.arreter({ jeter: true });
});

test("10 secondes de silence ferment le micro, chaque mot remet le compteur à zéro", async () => {
  await poser(); mock.timers.enable({ apis: ["setTimeout"] }); const souffler = async () => { for (let i = 0; i < 8; i++) await Promise.resolve(); };
  try {
    const J = noter(); await J.ok; mock.timers.tick(9000); F.provisoire("loyer"); mock.timers.tick(9900); assert.deepEqual(J.fins, []); mock.timers.tick(200); await souffler(); assert.deepEqual([J.phrases, J.fins], [["loyer"], ["silence"]]);
    const K = noter({ silence: 6000 }); await souffler(); assert.equal(await K.ok, true); mock.timers.tick(6100); await souffler(); assert.deepEqual([K.phrases, K.fins], [[], ["silence"]]);
  } finally { mock.timers.reset(); }
});

test("refus du micro : une erreur, une fin, et plus aucune demande ensuite", async () => {
  await poser({ refuser: true }); const J = noter(); assert.equal(await J.ok, false); assert.equal(J.erreurs[0][0], "refus"); assert.deepEqual(J.fins, ["refus"]); assert.equal(Or.etat().permis, "non");
  F.refuser = false; const K = noter(); assert.equal(await K.ok, false); assert.equal(F.ouvertures, 0); assert.equal(K.erreurs[0][0], "refus"); assert.equal(await Or.autoriser(), false); assert.equal(await Or.autoriser({ encore: true }), true); assert.equal(Or.etat().permis, "oui");
});

test("appli quittée : tout s'arrête", async () => {
  await poser(); const J = noter(); await J.ok; cacher(true); assert.deepEqual(J.fins, ["pause"]); await attendre(5); assert.equal(F.ouvert, null); cacher(false); await attendre(5);
});

test("Pépite ne s'écoute pas parler", async () => {
  await poser(); const J = noter(); await J.ok; let finir;
  Object.assign(globalThis, { SpeechSynthesisUtterance: class { constructor(t) { this.text = t; } }, speechSynthesis: { speaking: true, getVoices: () => [], speak(u) { finir = () => u.onend(); }, cancel() {} } });
  const lue = Voix.dire("Je note ?"); assert.equal(Or.etat().ecoute, false); await attendre(5); assert.equal(F.ouvert, null, "micro fermé pendant la voix");
  finir(); assert.equal(await lue, true); await attendre(450); assert.notEqual(F.ouvert, null, "micro rouvert après"); await F.dit("oui", 0); assert.deepEqual([J.phrases, J.fins], [["oui"], []]);
  const coupee = Voix.dire("Une longue phrase"); Voix.taire(); assert.equal(await coupee, false); await Or.arreter({ jeter: true }); delete globalThis.speechSynthesis;
});

test("« Hey Pépite » : seulement si la personne l'a activé, appli ouverte, déverrouillée, sans autre écoute", async () => {
  await poser({ permis: "oui" }); let appels = 0; Or.veille({ appel: () => { appels++; } }); await attendre(5); assert.equal(F.garde, null, "réglage éteint : micro fermé");
  Etat.maj(() => { E().reglages.hey = true; }); await attendre(5); assert.notEqual(F.garde, null); assert.equal(racine.dataset.micro, "veille");
  assert.equal(F.heyPepite(), true); assert.equal(appels, 1); const J = noter(); await J.ok; await attendre(850); assert.equal(F.garde, null, "pas de veille pendant l'écoute"); await Or.arreter({ jeter: true }); await attendre(850); assert.notEqual(F.garde, null, "la veille reprend après");
  cacher(true); await attendre(5); assert.equal(F.garde, null, "appli quittée"); cacher(false); await attendre(5); assert.notEqual(F.garde, null);
  page.verrou = {}; const f = F.garde; await Or.preparer(); await attendre(5); assert.equal(F.garde, null, "appli verrouillée"); f(); assert.equal(appels, 1); page.verrou = null;
  Etat.maj(() => { E().reglages.hey = false; }); await attendre(5); assert.equal(Or.etat().veille, false); Or.veille(null);
});

test("sans moteur, le clavier suffit", async () => {
  const g = globalThis.fauxOreille; delete globalThis.fauxOreille; await Or.preparer(); assert.equal(Or.possible(), false); const J = noter(); assert.equal(await J.ok, false); assert.equal(J.erreurs[0][0], "absent"); assert.deepEqual(J.fins, ["erreur"]); globalThis.fauxOreille = g;
});

test("dictée du navigateur : accord d'abord, phrases ensuite", async () => {
  const g = globalThis.fauxOreille; delete globalThis.fauxOreille; let R; globalThis.webkitSpeechRecognition = class { constructor() { R = this; } start() { setTimeout(() => this.onstart(), 0); } stop() { setTimeout(() => this.onend(), 0); } abort() { this.stop(); } };
  E().reglages.voixEnLigne = undefined; const O2 = await import("../app/js/services/oreille.js?navigateur"); await O2.preparer(); assert.equal(O2.possible(), true); assert.equal(O2.etat().local, false); assert.match(O2.etat().avertir, /Google/);
  const J = { p: [], f: [], e: [] }, o = { phrase: (t) => J.p.push(t), fin: (r) => J.f.push(r), erreur: (c) => J.e.push(c) }; assert.equal(await O2.ecouter(o), false); assert.deepEqual(J.e, ["avertir"]); assert.equal(R, undefined, "aucun micro avant l'accord");
  O2.accepter(true); assert.equal(await O2.ecouter(o), true); assert.equal(R.lang, "fr-FR"); R.onresult({ resultIndex: 0, results: [Object.assign([{ transcript: "loyer 600", confidence: 0.9 }], { isFinal: true })] }); assert.deepEqual(J.p, ["loyer 600"]); await O2.arreter(); assert.deepEqual(J.f, ["erreur", "stop"]);
  delete globalThis.webkitSpeechRecognition; globalThis.fauxOreille = g; E().reglages.voixEnLigne = undefined;
});

test("dictée de claude.ai : ouverte dans le toucher, ignorée pendant que Pépite parle", async () => {
  const g = globalThis.fauxOreille; delete globalThis.fauxOreille; const h = {}; let debuts = 0, arrets = 0, refus = null;
  const d = { onPartial: (f) => { h.p = f; }, onFinal: (f) => { h.f = f; }, onState: (f) => { h.s = f; }, start: () => { debuts++; return refus ? Promise.reject({ code: refus }) : Promise.resolve(); }, stop: async () => { arrets++; h.s({ state: "idle", reason: "stopped" }); } };
  globalThis.claude = { use: async (n) => (n === "dictation" ? d : null) }; const O4 = await import("../app/js/services/oreille.js?claude"); await O4.preparer(); assert.equal(O4.possible(), true); assert.match(O4.etat().avertir, /Claude/); O4.accepter(true);
  const J = { p: [], f: [], e: [] }, o = { phrase: (t) => J.p.push(t), fin: (r) => J.f.push(r), erreur: (c) => J.e.push(c) }, ok = O4.ecouter(o); assert.equal(debuts, 1, "start() doit partir dans le toucher, sans attendre"); assert.equal(await ok, true);
  h.f({ text: " loyer 600" }); let finir; Object.assign(globalThis, { SpeechSynthesisUtterance: class {}, speechSynthesis: { speaking: true, getVoices: () => [], speak(u) { finir = () => u.onend(); }, cancel() {} } });
  const lue = Voix.dire("C’est noté"); h.f({ text: " c’est noté" }); finir(); await lue; await attendre(420); h.f({ text: " box 25" }); assert.deepEqual(J.p, ["loyer 600", "box 25"], "la voix de Pépite n'est pas prise pour une phrase"); assert.equal(debuts, 1); delete globalThis.speechSynthesis;
  await O4.arreter(); assert.equal(arrets, 1); assert.deepEqual(J.f, ["stop"]); assert.equal(await O4.ecouter(o), true); h.s({ state: "idle", reason: "viewer_stopped" }); assert.deepEqual(J.f, ["stop", "stop"]);
  refus = "not_granted"; assert.equal(await O4.ecouter(o), false); assert.deepEqual(J.e, ["refus"]); assert.equal(J.f.at(-1), "refus"); delete globalThis.claude; globalThis.fauxOreille = g; E().reglages.voixEnLigne = undefined;
});

test("greffon Android : le bon moteur, l'accord, les mots privés gardés sur le téléphone", async () => {
  const L = {}, appels = []; let info = { local: true, service: true, vosk: false, veille: false, permis: "ademander", francais: "pret" }, rend = "oui";
  const G = { addListener: async (n, f) => { L[n] = f; }, etat: async () => info, autoriser: async () => ({ permis: rend }), ecouter: async (o) => { appels.push(o); }, arreter: async () => {}, veiller: async () => { appels.push("veiller"); }, finVeille: async () => {}, reglages: async () => { appels.push("reglages"); } };
  globalThis.Capacitor = { isNativePlatform: () => true, Plugins: { Oreille: G } }; E().courant = "2026-12"; E().mois = { "2026-12": { comptes: [{ nom: "Compte de Zoé" }], charges: [{ nom: "Loyer Zoé" }], depenses: [], revenus: [] } };
  const O3 = await import("../app/js/services/oreille.js?android"); await O3.preparer(); const J = { p: [], e: [], f: [] }, o = { phrase: (t) => J.p.push(t), erreur: (c) => J.e.push(c), fin: (r) => J.f.push(r) };
  assert.deepEqual([O3.etat().local, O3.etat().avertir], [true, ""]); assert.equal(await O3.ecouter(o), true); assert.equal(appels[0].mode, "local"); assert.ok(appels[0].mots.includes("Compte de Zoé"));
  L.phrase({ n: appels[0].n, texte: "loyer 600" }); L.phrase({ n: 999, texte: "vieille écoute" }); assert.deepEqual(J.p, ["loyer 600"]);
  // Le français manque : la reconnaissance habituelle demande un accord, et n'a jamais les noms de la personne.
  L.erreur({ n: appels[0].n, code: "langue" }); assert.deepEqual([J.e, J.f], [["avertir"], ["erreur"]]); O3.accepter(true); assert.equal(await O3.ecouter(o), true); assert.equal(appels.at(-1).mode, "service"); assert.ok(!appels.at(-1).mots.includes("Compte de Zoé")); await O3.arreter();
  // Refus d'envoyer la voix : Vosk avec les mots de l'appli et ceux de la personne.
  info = { ...info, local: false, vosk: true, permis: "oui" }; O3.accepter(false); await O3.preparer(); assert.deepEqual([O3.etat().local, O3.etat().avertir], [true, ""]); assert.equal(await O3.ecouter(o), true); assert.equal(appels.at(-1).mode, "vosk"); assert.equal(O3.etat().secours, true); for (const m of ["loyer zoé", "six cents euros", "sept cent vingt euros", "quatre vingt dix neuf euros", "soixante et onze", "quatre vingts", "quatre vingt un", "mille huit cent cinquante euros"]) assert.ok(appels.at(-1).mots.includes(m), m); assert.equal(appels.at(-1).mots.at(-1), "[unk]"); await O3.arreter();
  // Pas de réseau alors que Vosk est là : on bascule sans rien demander.
  O3.accepter(true); assert.equal(await O3.ecouter(o), true); assert.equal(appels.at(-1).mode, "service"); L.erreur({ n: appels.at(-1).n, code: "reseau" }); await attendre(5); assert.equal(appels.at(-1).mode, "vosk"); assert.equal(O3.etat().ecoute, true); L.fini({ n: appels.at(-1).n, raison: "pause" }); assert.equal(J.f.at(-1), "pause");
  // Refus déjà donné : pas de nouvelle demande ; bloqué par Android : l'écran des réglages.
  info = { ...info, permis: "refuse" }; await O3.preparer(); const avant = appels.length; assert.equal(await O3.ecouter(o), false); assert.equal(appels.length, avant); info = { ...info, permis: "bloque" }; rend = "bloque"; await O3.preparer(); assert.equal(await O3.autoriser({ encore: true }), false); assert.equal(appels.at(-1), "reglages");
  delete globalThis.Capacitor;
});
