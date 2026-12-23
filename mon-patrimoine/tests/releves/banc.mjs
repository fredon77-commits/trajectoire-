// Banc d'essai : compare ce que l'appli lit à ce qui est attendu, et range chaque relevé dans une seule case.
//   node tests/releves/banc.mjs             tableau complet
//   node tests/releves/banc.mjs --json x    écrit le détail dans x
import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { ICI, lourds } from "./registre.mjs";
import "./mechants.mjs";
import { libelles, ACCEPTES } from "./libelles.mjs";

export const attendu = JSON.parse(readFileSync(join(ICI, "attendu.json"), "utf8"));
export const octets = (chemin) => new Uint8Array(lourds[chemin] ? lourds[chemin]() : readFileSync(join(ICI, chemin)));
const serrer = (s) => String(s ?? "").normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().replace(/[^\p{L}\p{N}]/gu, "");
const SUR = 0.8;

const compter = (ops) => { const j = ops.map((o) => o.date).sort(); return { n: ops.length, entrees: ops.reduce((t, o) => t + (o.montant > 0 ? o.montant : 0), 0), sorties: ops.reduce((t, o) => t + (o.montant < 0 ? o.montant : 0), 0), de: j[0] ?? null, a: j.at(-1) ?? null }; };
// Écarts d'un compte lu avec le compte attendu. chiffres = grave ; textes = libellés témoins introuvables.
function ecarts(c, a, plus) {
  const x = compter(c.ops), chiffres = [], textes = [];
  if (x.n !== a.n && x.n !== a.n + (plus.fraisAPart || 0)) chiffres.push(`${x.n} opérations au lieu de ${a.n}`);
  if (x.entrees !== a.entrees) chiffres.push(`entrées ${x.entrees} au lieu de ${a.entrees}`);
  if (x.sorties !== a.sorties) chiffres.push(`sorties ${x.sorties} au lieu de ${a.sorties}`);
  const v = a.valeur || a, bien = (k) => x[k] === a[k] || x[k] === v[k];
  if (!bien("de") || !bien("a")) chiffres.push(`du ${x.de} au ${x.a} au lieu du ${a.de} au ${a.a}`);
  if (a.soldeFin !== null && c.soldeFin != null && c.soldeFin !== a.soldeFin) chiffres.push(`solde final ${c.soldeFin} au lieu de ${a.soldeFin}`);
  if (!chiffres.length) for (const t of a.temoins) {
    const P = c.ops.filter((o) => (o.date === t.date || o.date === t.valeur) && o.montant === t.montant);
    if (!P.length) chiffres.push(`opération du ${t.date} de ${t.montant} introuvable`);
    else if (!P.some((o) => serrer(o.libelle).includes(serrer(t.contient)))) textes.push(`« ${t.contient} » absent de « ${String(P[0].libelle).slice(0, 60)} »`);
  }
  return { chiffres, textes };
}
export function comparer(res, a) {
  const lus = (res.comptes || []).filter((c) => c.ops?.length), chiffres = [], textes = [], supposees = [], libres = [...lus];
  if (a.zero && !lus.length) return { chiffres, textes, supposees };
  if (lus.length !== a.comptes.length) chiffres.push(`${lus.length} compte(s) au lieu de ${a.comptes.length}`);
  for (const w of a.comptes) {
    const E = libres.map((c) => ({ c, e: ecarts(c, w, a) })).sort((x, y) => x.e.chiffres.length - y.e.chiffres.length)[0]; if (!E) break;
    libres.splice(libres.indexOf(E.c), 1); chiffres.push(...E.e.chiffres); textes.push(...E.e.textes);
    const devise = E.c.devise || res.devise, voulue = w.devise || a.devise;
    if (devise && voulue && devise !== voulue) (res.avis?.some((x) => /monnaie/i.test(x)) ? supposees : chiffres).push(`monnaie ${devise} au lieu de ${voulue}`);
  }
  return { chiffres, textes, supposees };
}
// Cases : seul, aide, refus, alerte (faux mais signalé), libellé (chiffres justes, texte perdu), monnaie (chiffres justes, monnaie fausse mais annoncée comme supposée), faux (faux EN SILENCE), aide-ratée, muet, plante.
const BONS = { lu: ["seul"], prudent: ["seul", "aide", "refus", "alerte", "aide-ratée", "aide-demandée"], refus: ["refus", "aide-demandée"], alerte: ["refus", "aide", "aide-ratée", "aide-demandée", "alerte"] };
const doute = (x) => x.verifie === false || !(x.sur >= SUR);
// Ce que fait la personne devant l'écran des colonnes : elle montre les bonnes, le reste vient de la proposition.
export function aider(tableau, a, lireAvecColonnes) {
  let x; try { x = lireAvecColonnes(tableau, { montant: null, debit: null, credit: null, sens: null, solde: null, devise: null, ...a.colonnes }); } catch (e) { return { cas: "plante", detail: "lireAvecColonnes : " + e.message }; }
  if (!x?.ok) return { cas: "aide-ratée", detail: "refusé même avec les colonnes : " + (x?.erreur || "?") };
  const { chiffres, textes } = comparer(x, a);
  if (chiffres.length) return { cas: doute(x) ? "aide-ratée" : "faux", detail: "avec aide : " + chiffres.join(" ; ") };
  return textes.length ? { cas: "libellé", detail: "avec aide : " + textes.join(" ; ") } : { cas: "aide", detail: "" };
}
// Même fichier, mais en montrant les colonnes même quand l'appli a su lire seule.
export async function essayerAvecAide(chemin, { lireReleve, lireAvecColonnes }) {
  const a = attendu[chemin], r = await lireReleve(octets(chemin), chemin.split("/").at(-1), { montrer: true });
  return { chemin, ...(r?.tableau ? aider(r.tableau, a, lireAvecColonnes) : { cas: "sans tableau", detail: r?.erreur || "" }) };
}
export async function essayer(chemin, { lireReleve, lireAvecColonnes }) {
  const a = attendu[chemin], b = octets(chemin), t0 = performance.now(); let r;
  const rendre = (cas, detail = "") => ({ chemin, cas, bien: BONS[a.mode].includes(cas), detail, ms: Math.round(performance.now() - t0), sur: r?.sur, verifie: r?.verifie, erreur: r?.erreur || null, banque: r?.banque ?? null, devise: r?.devise ?? null });
  try { r = await lireReleve(b, chemin.split("/").at(-1)); } catch (e) { return rendre("plante", String(e?.message || e)); }
  const finir = (x) => ({ ...x, ms: Math.round(tl) }), tl = performance.now() - t0;
  if (!r || typeof r !== "object") return finir(rendre("plante", "rien n'est rendu"));
  if (r.ok) {
    if (a.mode === "refus" && !a.zero) return finir(rendre(doute(r) ? "alerte" : "faux", `lu comme un relevé : ${r.comptes?.reduce((s, c) => s + c.ops.length, 0)} opérations`));
    const { chiffres, textes, supposees } = comparer(r, a);
    if (a.mode === "alerte") return finir(rendre(doute(r) ? "alerte" : "faux", chiffres.join(" ; ") || "aucune alerte"));
    // Un doute montre l'écran des colonnes : la personne les corrige, et le relevé doit devenir juste.
    if (chiffres.length && doute(r)) { const x = r.tableau && a.colonnes ? aider(r.tableau, a, lireAvecColonnes) : {}; return finir(rendre(x.cas === "aide" ? "aide" : "alerte", chiffres.join(" ; ") + (x.cas ? ` ; avec les colonnes : ${x.cas === "aide" ? "juste" : x.detail}` : ""))); }
    if (chiffres.length) return finir(rendre("faux", chiffres.join(" ; ")));
    if (supposees.length) return finir(rendre("monnaie", supposees.join(" ; ")));
    return finir(textes.length ? rendre("libellé", textes.join(" ; ")) : { ...rendre("seul"), aConfirmer: doute(r) });
  }
  if (a.mode === "refus" || !a.comptes.length) return finir(rendre(r.erreur ? "refus" : r.tableau ? "aide-demandée" : "muet"));
  if (r.tableau) {
    if (!a.colonnes) return finir(rendre("aide-demandée", "demande d'aide, sans colonnes à montrer"));
    const x = aider(r.tableau, a, lireAvecColonnes);
    return finir(rendre(x.cas === "faux" && a.mode === "alerte" ? "aide-ratée" : x.cas, x.detail));
  }
  return finir(rendre(r.erreur ? "refus" : "muet"));
}
export const compte = (R, f) => R.reduce((t, r) => { const k = f(r); t[k] = (t[k] || 0) + 1; return t; }, {});

// Rangement : un mois type (postes de départ, un compte), aucun apprentissage.
export function mesurerRangement(classer, { DEPENSES_DEPART }) {
  const postes = DEPENSES_DEPART.map(([nom], i) => ({ id: "p" + i, nom })), noms = new Map(postes.map((p) => [p.id, p.nom]));
  const ops = libelles.map((l, i) => ({ id: "o" + i, date: "2026-11-15", montant: l.montant, libelle: l.libelle })), R = [];
  // Un par un : rien ne doit dépendre des voisins inventés de la liste.
  ops.forEach((o, i) => {
    const l = libelles[i], r = [classer([o], { postes, charges: [], revenus: [], comptes: [{ id: "a", nom: "Compte courant" }], appris: {} })].flat()[0] || {}, poste = noms.get(r.poste) ?? r.poste ?? null, F = l.famille;
    const permis = ACCEPTES[F], juste = F === "?" ? poste === "Autres dépenses" || r.genre === "a-ignorer" : F === "retrait" ? r.genre === "retrait" : F === "epargne" ? ["epargne", "virement-interne"].includes(r.genre) : F === "remboursement" ? r.genre === "remboursement" || poste === "Remboursement"
      : permis.some((x) => serrer(x) === serrer(poste)) && (l.montant > 0) === ["revenu", "remboursement"].includes(r.genre);
    R.push({ ...l, cas: !r.sur ? "à vérifier" : juste ? "bien" : "mal", juste, genre: r.genre, poste, raison: r.raison });
  });
  return R;
}

if (process.argv[1]?.endsWith("banc.mjs")) {
  const lecteur = await import("../../app/js/calculs/import.js"), R = [];
  for (const k of Object.keys(attendu)) R.push(await essayer(k, lecteur));
  const de = (g) => R.filter((r) => (attendu[r.chemin].forme === "piège") === g), titre = (x) => console.log("\n== " + x);
  titre(`${de(false).length} relevés de banques`); console.log(compte(de(false), (r) => r.cas), "à confirmer :", de(false).filter((r) => r.aConfirmer).length);
  for (const f of ["réelle", "norme", "supposée"]) console.log(f, compte(de(false).filter((r) => attendu[r.chemin].forme === f), (r) => r.cas));
  titre("fichiers pièges"); console.log(compte(de(true), (r) => r.cas), "comportement voulu :", de(true).filter((r) => r.bien).length, "/", de(true).length);
  const A = []; for (const k of Object.keys(attendu)) if (attendu[k].colonnes && attendu[k].mode === "lu") A.push(await essayerAvecAide(k, lecteur));
  titre(`${A.length} fichiers relus en montrant les colonnes`); console.log(compte(A, (r) => r.cas)); for (const r of A.filter((r) => r.cas !== "aide")) console.log(`${r.chemin} | ${r.cas} | ${r.detail}`);
  titre("ratés"); for (const r of R.filter((r) => !r.bien)) console.log([r.chemin, r.cas, `sur ${r.sur} vérifié ${r.verifie}`, r.detail || r.erreur].join(" | "));
  titre("banque ou monnaie non reconnue"); console.log(R.filter((r) => ["seul", "aide"].includes(r.cas) && attendu[r.chemin].banque && !r.banque).length, "sans nom de banque ;", R.filter((r) => ["seul", "aide"].includes(r.cas) && !r.devise && !attendu[r.chemin].sansDevise).map((r) => r.chemin).join(" "));
  titre("lents"); console.log([...R].sort((a, b) => b.ms - a.ms).slice(0, 6).map((r) => `${r.chemin} ${r.ms} ms`).join(" ; "));
  const { classer } = await import("../../app/js/calculs/classement.js"), Q = mesurerRangement(classer, await import("../../app/js/contenu/classes.js"));
  titre(`rangement de ${Q.length} libellés`); console.log(compte(Q, (q) => q.cas), "France", compte(Q.filter((q) => q.zone === "fr"), (q) => q.cas), "monde", compte(Q.filter((q) => q.zone === "monde"), (q) => q.cas));
  for (const q of Q.filter((q) => q.cas === "mal")) console.log(`mal | ${q.libelle} | attendu ${q.famille} | rangé ${q.genre} / ${q.poste} | ${q.raison}`);
  const j = process.argv.indexOf("--json"); if (j > 0) writeFileSync(process.argv[j + 1], JSON.stringify({ R, Q, A }));
}
