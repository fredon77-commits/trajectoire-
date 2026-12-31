// Ce qu'il faut pour essayer Pépite sans écran : un faux téléphone et des mondes tout prêts. Tout est inventé.
const mem = {}; Object.defineProperty(globalThis, "localStorage", { configurable: true, value: { getItem: (k) => mem[k] ?? null, setItem: (k, v) => { mem[k] = String(v); }, removeItem: (k) => { delete mem[k]; } } });
globalThis.window ??= globalThis; globalThis.addEventListener ??= () => {}; globalThis.matchMedia ??= () => ({ matches: true });
globalThis.document ??= { addEventListener() {}, documentElement: { toggleAttribute() {}, setAttribute() {}, dataset: {} }, querySelector: () => null, getElementById: () => null };
const etat = await import("../app/js/etat.js"), { cleMois, mettreComptes, nouvellePhoto } = await import("../app/js/calculs/budget.js");
export const E = () => etat.E, M = () => etat.M(), CLE = cleMois();
/** La personne regarde la feuille « Mettre à jour mes soldes » que Pépite vient de remplir, et valide. La feuille elle-même a ses essais à part. */
export function feuilleValidee(ecran) {
  if (ecran?.[0] !== "soldes-dits") return; const { mois, ...V } = ecran[1], m = etat.E.mois[mois]; feuilleValidee.dits = Object.keys(V); for (const id of Object.keys(V)) if (!m.comptes.some((c) => c.id === id)) throw new Error(`compte inconnu : ${id}`);
  const n = nouvellePhoto(m, { ...etat.soldesDuJourDe(m), ...V }, []); etat.E.mois[mois] = { ...n, comptes: n.comptes.map((c) => ({ ...c, soldeLe: etat.auj() })) };
}
/** Les dates de fraîcheur changent chaque jour : on les retire du texte lu, leur propre essai (fraicheur.test.js) les regarde. */
export const sansDates = (s) => String(s ?? "").replace(/<span class="fra-d"[^>]*><i[^>]*><\/i><span[^>]*>[^<]*<\/span>[^<]*<\/span>(, )?/g, "").replace(/<i class="fra[^>]*><\/i><span class="lecteur">[^<]*<\/span>/g, "");
export const propres = (s) => sansDates(s).replace(/[\u00a0\u202f]/g, " ");
/** Les charges « à venir » de ces mondes le restent, quel que soit le jour où l'essai tourne : la personne les a dites pas encore passées. La règle de la date a ses essais (deja-parti). */
export const figer = () => { for (const m of Object.values(etat.E.mois)) { if (m.genere) m.dates = 1; for (const c of m.charges) if (c.etat === "avenir" && !c.reporte) c.main = true; } };
const L = (id, nom, montant, o = {}) => ({ id, nom, icone: "receipt", montant, etat: "avenir", compte: "cc", ...o }), P = (id, nom, budget, o = {}) => ({ id, nom, icone: "tag", budget, compte: "cc", ops: [], ...o });
await (await import("../app/js/services/moteur.js")).chargerTard(); // les pages qui arrivent après le premier écran
// On n'écrit à Pépite qu'avec une IA connectée. Ici elle se tait : tout ce qui s'affiche vient de l'appli. sansIA() : le guide à choix.
const IA = await import("../app/js/services/ia.js"), MUETTE = { nom: "Claude", demander: async () => null }, AVEC = { ia: true };
export const sansIA = () => { AVEC.ia = false; IA.brancher(null); };
/** vide : rien n'est rempli. simple : un compte, un mois généré. couple : trois comptes, deux personnes. riche : le parcours complet. */
export function monde(quoi = "simple", parcours = quoi === "riche" ? "patrimoine" : "epargne") {
  const x = etat.neuf(); x.parcours = parcours; x.intro = true; x.abo = { ...x.abo, actif: true, source: "simulation" }; x.personnes = [{ id: "p1", nom: "Moi", couleur: 1 }];
  const m = { cle: CLE, comptes: [{ id: "cc", personne: "p1", nom: "Compte courant", solde: null }], charges: [], depenses: [], revenus: [], versements: [], virementsFaits: [], matelas: null, etapes: {}, genere: null, plan: null };
  if (quoi !== "vide") {
    m.comptes[0].solde = 90000; m.charges = [L("c1", "Loyer", 60000, { etat: "inclus" }), L("c2", "Internet", 2500, { jour: 28 }), L("c3", "Électricité, gaz", 8000)]; m.revenus = [L("r1", "Salaire", 180000, { etat: "inclus", icone: "banknote", jour: 1 }), L("r2", "CAF", 20000)];
    m.depenses = [P("d1", "Courses", 40000, { ops: [{ id: "o1", montant: 4200, note: "", date: `${CLE}-01` }] }), P("d2", "Restaurant", 10000), P("d3", "Essence", 12000), P("d4", "Autres dépenses", 5000, { fin: true })]; m.matelas = 20000; m.etapes = { comptes: 1, charges: 1, depenses: 1, revenus: 1, matelas: 1 }; m.genere = 1;
  }
  if (quoi === "couple") {
    x.personnes = [{ id: "p1", nom: "Alix", couleur: 1 }, { id: "p2", nom: "Noa", couleur: 2 }, { id: "p3", nom: "Commun", couleur: 5, commun: true }]; m.comptes = [{ id: "cc", personne: "p1", nom: "Compte courant", solde: 90000 }, { id: "cn", personne: "p2", nom: "Compte courant", solde: 70000 }, { id: "cj", personne: "p3", nom: "Compte joint", solde: 50000 }];
    m.depenses = m.depenses.map((d) => mettreComptes(d, ["cj"]));
  }
  if (quoi === "riche") {
    const a = (id, classe, nom, o) => ({ id, classe, nom, valeur: null, cout: null, quantite: null, prix: null, prixAchat: null, enveloppe: null, plateforme: "", ...o });
    x.actifs = [a("a1", "livret-a", "Livret A", { valeur: 300000 }), a("a2", "etf", "ETF Monde", { quantite: 10, prix: 50000, prixAchat: 40000, enveloppe: "pea" }), a("a3", "bitcoin", "Bitcoin", { quantite: 0.05, prix: 6000000, prixAchat: 5000000, enveloppe: "crypto" })];
    m.plan = { lignes: [{ id: "l1", nom: "Livret A", montant: 10000, enveloppe: "livret", classe: "livret-a", fait: false }, { id: "l2", nom: "ETF Monde", montant: 20000, enveloppe: "pea", classe: "etf", fait: false }] };
  }
  x.mois = { [CLE]: m }; for (const c of m.charges) if (c.etat === "avenir") c.main = true; etat.remplacer(x); etat.E.courant = CLE; figer(); if (AVEC.ia) { IA.brancher(MUETTE); IA.choisir("question"); } else IA.brancher(null); return etat.E;
}

// Un plan en une ligne courte, une fois passé par le registre : « charges Loyer 600 j5 », « dépense 42 Courses », « ?compte » pour une question.
const registre = await import("../app/js/pepite/actions.js"), { comprendre } = await import("../app/js/pepite/comprendre.js");
const COURT = { "actif-mettre": (a, p) => `${p.nom} ${a.quantite ?? p.montant / 100}`, "actif-mouvement": (a, p) => `${a.sens} ${p.nom} ${[a.quantite, p.montant && p.montant / 100].filter(Boolean).join(" ")}`, solde: (a, p) => `${p.nom} ${p.montant / 100}`, "compte-ajouter": (a, p) => [p.nom, p.montant && p.montant / 100].filter(Boolean).join(" "), "depense-corriger": (a) => [a.montant && a.montant / 100, a.poste].filter(Boolean).join(" "), "depense-supprimer": (a) => [a.cherche, a.somme && a.somme / 100].filter(Boolean).join(" "), "virement-noter": (a, p) => `${p.montant / 100} ${p.detail}`,
  simuler: (a) => [a.outil, ...["capital", "versement", "montant", "cible"].filter((k) => a[k]).map((k) => `${k} ${a[k] / 100}`), a.annees && `${a.annees} ans`, a.taux !== undefined && `${a.taux} %`].filter(Boolean).join(" "), "versement-cocher": (a, p) => p.nom, "epargne-geler": (a, p) => p.montant / 100, "epargne-noter": (a, p) => p.montant / 100, matelas: (a, p) => p.montant / 100, "ligne-renommer": (a, p) => `${p.avant} > ${p.apres}`, "compte-renommer": (a, p) => `${p.avant} > ${p.apres}`, "personne-renommer": (a, p) => `${p.avant} > ${p.apres}`, "personne-ajouter": (a, p) => p.nom, prenom: (a, p) => p.nom, "ligne-supprimer": (a, p) => p.nom, "compte-supprimer": (a, p) => p.nom, "actif-supprimer": (a, p) => p.nom, "actif-fiche": (a, p) => p.nom, "ligne-passee": (a, p) => `${p.nom} ${a.passee === false ? "non" : "oui"}`, "lignes-passees": (a) => `${a.liste} ${a.passee === false ? "non" : "oui"}` };
export function court({ nom, args }) {
  if (!Object.hasOwn(registre.ACTIONS, nom)) return `INCONNUE ${nom}`; const p = registre.ACTIONS[nom].preparer(args, etat.E), compte = args.compte && (M().comptes.find((c) => c.id === args.compte)?.id ?? args.compte);
  if (!p.ok) return p.hors ? "hors parcours" : p.question ? `?${p.question.champ}` : `non ${nom}`;
  const plus = [args.jour && `j${args.jour}`, compte && !/^(solde|compte-)/.test(nom) && `@${compte}`, args.passee === true && nom === "ligne-mettre" && "passé", args.passee === false && nom === "ligne-mettre" && "à venir", /ce mois-ci seulement/.test(p.detail) && "une fois"].filter(Boolean).map((x) => ` ${x}`).join("");
  const poste = String(p.detail || "").replace(/, (?:le \d|déjà comptée|pas encore sortie).*$/, ""); // la carte dit aussi le jour, et si le solde compte déjà la dépense
  if (nom === "ligne-mettre") return `${p.liste} ${p.nom} ${p.montant === null ? "" : p.montant / 100}`.trim() + plus; if (nom === "depense-noter") return `dépense ${p.montant / 100} ${poste}${p.nom === poste ? "" : ` (${p.nom})`}${args.date && args.date !== etat.auj() ? " avant" : ""}${plus}`;
  return `${nom} ${COURT[nom]?.(args, p) ?? Object.values(args).join(" ")}`.trim() + (["compte-ajouter"].includes(nom) ? "" : plus);
}
/** Ce que Pépite comprend, en une ligne. Une phrase non comprise donne « rien ». */
export function lu(phrase, o = {}) { const r = comprendre(phrase, { E: etat.E, maintenant: new Date(), ...o }); const L = r.actions.map(court); if (r.question) L.push(`?${r.question.attend || ""}`); return { ...r, dit: L.join(" + ") || "rien" }; }
