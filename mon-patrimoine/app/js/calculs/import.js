// Lecture des relevés et des portefeuilles sur le téléphone. Rien n'est envoyé.
import { decoder } from "./lecture/texte.js";
import { separer } from "./lecture/csv.js";
import { lireTableau, nettoyer, nomsEnTete, derouler, deroulerEnDouceur } from "./lecture/tableau.js";
import { lireOfx, lireCamt, lireMt940, lireCfonb, tableQif, tableJson } from "./lecture/structures.js";
import { tableaux } from "./lecture/balises.js";
import { banqueDe, deviseBanque } from "./lecture/banques.js";
import { lireTablePortefeuille, estTitrePortefeuille } from "./lecture/portefeuille.js";
import { roles } from "./lecture/mots.js";
import { contratDe } from "./lecture/contrat.js";
import { relireExport } from "./tableau-export.js";
export function argent(t) {
  let s = String(t ?? "").replace(/[\s\u00a0\u202f€"]/g, "").replace(/EUR/i, "").replace(/\u2212/g, "-");
  if (!s) return null;
  const neg = /^\(.*\)$/.test(s) || /-$/.test(s); s = s.replace(/[()]/g, "").replace(/-$/, "");
  if (s.includes(",") && s.includes(".")) s = s.lastIndexOf(",") > s.lastIndexOf(".") ? s.replaceAll(".", "").replace(",", ".") : s.replaceAll(",", "");
  else s = s.replace(",", ".");
  return /^[+-]?(\d+\.?\d*|\.\d+)(e[+-]?\d{1,2})?$/i.test(s) ? (neg ? -1 : 1) * +s : null;
}
export function jour(t) {
  const s = String(t ?? "").trim(); let m;
  if ((m = s.match(/^(\d{4})[-/.]?(\d{2})[-/.]?(\d{2})/))) return ok(m[1], m[2], m[3]);
  if ((m = s.match(/^(\d{1,2})[-/. '](\d{1,2})[-/. '](\d{4}|\d{2})/))) return ok(m[3].length === 2 ? "20" + m[3] : m[3], m[2], m[1]);
  return null;
}
const ok = (a, m, j) => { const M = +m, J = +j, d = new Date(Date.UTC(+a, M - 1, J)); return d.getUTCMonth() === M - 1 && d.getUTCDate() === J ? `${a}-${String(M).padStart(2, "0")}-${String(J).padStart(2, "0")}` : null; };

// --- lecture universelle ----------------------------------------------------------------------------
// lireReleve(octets, nom, { formats, motDePasse, montrer }) → Promise de
// { ok, format, banque, devise, comptes: [{ cle, nom, fin4, devise, titulaire?, ops: [{ date, libelle, montant, categorie?, type?, mcc?, detail? }], soldeDebut, soldeFin, dateSolde }],
//   detail : le texte des autres colonnes, jamais dans le nom (« Lohn Dezember »). titulaire : le nom écrit en tête du fichier.
//   verifie: true|false|null, sur: 0..1, tableau, avis: [phrases à montrer], erreur, motDePasse?: "demande"|"faux", deviseSupposee?: true }
// - devise null : le fichier ne la dit pas. deviseSupposee : la monnaie est déduite de la langue, du signe $ ou de la banque, à faire confirmer.
// - montant et soldes : centimes signés (centièmes de l'unité, même pour une monnaie sans centimes), dans la monnaie du compte.
// - tableau : null quand la lecture est sûre (sur >= 0,8). Sinon { empreinte, lignes, proposition, questions } ; avec montrer: true il est toujours donné, pour « ce n'est pas la bonne colonne ».
// - questions : [{ quoi: "ordre|decimale|signe|centimes|annee|frais|colonnes", texte, choix: [{ texte, valeur }] }].
//   Répondre : lireAvecColonnes(tableau, { ...proposition, ...valeur }). « colonnes » n'a pas de choix : c'est l'écran « Montre-moi les colonnes ».
// - à retenir pour la prochaine fois : formats[empreinte] = le choix complet qui a donné un résultat sûr.
export const TAILLE_MAX = 20e6;
const VIDE = { ok: false, format: "csv", banque: null, devise: null, comptes: [], verifie: null, sur: 0, tableau: null, avis: [], erreur: null };
const rendre = (r, plus) => {
  const { appris, code, titres, ...x } = r, y = { ...VIDE, ...x, ...plus, ok: x.comptes.length > 0 }, d = y.ok && !y.devise && y.comptes.every((c) => !c.devise) ? deviseBanque(y.banque) : null;
  return d ? { ...y, devise: d, deviseSupposee: true, comptes: y.comptes.map((c) => ({ ...c, devise: d })), avis: [...y.avis, `Le fichier ne dit pas sa monnaie. ${y.banque} compte d'habitude en ${d} : à confirmer.`] } : y;
};
const RIEN = "Je ne reconnais pas ce fichier. Demande à ta banque un export CSV, OFX ou Excel, ou ton relevé en PDF.";
const IMAGE = "C’est une image, et ce navigateur ne sait pas les lire. Mets-le à jour, ou télécharge le relevé sur le site de ta banque, en PDF, CSV ou OFX."; // image : l'écran la donne à l'œil de Pépite (services/oeil.js), et ce refus ne s'affiche que s'il manque
export async function lireReleve(octets, nom = "", options = {}) {
  try { const b = octets instanceof Uint8Array ? octets : new Uint8Array(octets); if (!b.length) return { ...VIDE, erreur: "Ce fichier est vide." }; if (b.length > TAILLE_MAX) return { ...VIDE, erreur: "Ce fichier est trop gros (20 Mo au plus). Demande une période plus courte à ta banque." }; return await ouvrir(b, String(nom || ""), options, 0); }
  catch (e) { return { ...VIDE, format: e?.format || VIDE.format, erreur: e?.constructor?.name === "Refus" || e?.clair ? e.message : "Je n'arrive pas à lire ce fichier. Télécharge-le à nouveau, ou essaie le format CSV ou OFX.", ...(e?.nous && { nous: true }), ...(e?.image && { image: true }), ...(e?.images && { images: e.images }), ...(e?.motDePasse && { motDePasse: e.motDePasse }) }; }
}
// Nos propres fichiers ne sont pas des relevés : leurs montants sont en centimes, les lire comme une banque les multiplierait par cent.
const aNous = (t) => /^\s*\{/.test(t) && /"parcours"\s*:/.test(t) && /"mois"\s*:/.test(t) && /"actifs"\s*:/.test(t) ? "C’est une sauvegarde de Mon Cap, pas un relevé de banque. Pour la remettre sur le site, va dans « Plus », puis « Restaurer une sauvegarde »." : /^\s*"?Mon Cap"?[;,\t]"?Export en tableau/.test(t) ? "C’est un tableau exporté de Mon Cap, pas un relevé de banque. Pour retrouver tes chiffres sur un autre téléphone, utilise plutôt la sauvegarde : « Plus », puis « Restaurer une sauvegarde »." : null;
const clair = (message, plus = {}) => Object.assign(new Error(message), { clair: true, ...plus }), souffler = () => new Promise((r) => setTimeout(r));
async function ouvrir(b, nom, o, niveau) {
  const s = String.fromCharCode(...b.subarray(0, 1024)), debut = s.trimStart(), commence = (...x) => x.every((v, i) => b[i] === v);
  if (s.includes("%PDF-")) { const { lirePdf } = await import("./lecture/pdf.js"); return tablerPdf(await lirePdf(b, { motDePasse: o.motDePasse, titres: o.portefeuille && estTitrePortefeuille }), nom, o); }
  if (commence(0xff, 0xd8, 0xff) || commence(0x89, 0x50, 0x4e, 0x47) || s.startsWith("GIF8") || /^RIFF.{4}WEBP/s.test(s) || /^.{4}ftyp(heic|heix|mif1|avif)/s.test(s) || commence(0x49, 0x49, 0x2a) || commence(0x4d, 0x4d, 0x00, 0x2a)) throw clair(IMAGE, { image: true });
  if (commence(0x50, 0x4b, 3, 4)) return archive(b, nom, o, niveau);
  if (commence(0xd0, 0xcf, 0x11, 0xe0) || (b[0] === 9 && (b[1] === 8 || b[1] === 4 || b[1] === 2 || b[1] === 0) && b[2] < 32 && b[3] === 0)) { const { lireXls } = await import("./lecture/classeur.js"); return feuilles(lireXls(b), "xls", nom, o); }
  if (commence(0x1f, 0x8b) || s.startsWith("Rar!") || s.startsWith("7z")) throw clair("C'est une archive compressée. Ouvre-la d'abord, puis choisis le relevé qui est dedans.");
  let nuls = 0; for (let i = 0; i < Math.min(b.length, 4000); i++) if (b[i] < 9 || (b[i] > 13 && b[i] < 32 && b[i] !== 27 && b[i] !== 26)) nuls++;
  const t = decoder(b).replace(/^\ufeff/, ""), bout = t.slice(0, 6000); await souffler(); if (nuls > 40 && !/^\s*[<{[:!\dA-Za-z"']/.test(bout) || (t.slice(0, 4000).match(/[\ufffd\u0000-\u0008]/g)?.length || 0) > 100) throw clair(RIEN);
  const nous = aNous(t); if (nous) throw clair(nous, { nous: true });
  const signer = (r, format, texte = "") => rendre(r, { format, banque: r.banque || banqueDe({ nom, texte, code: r.code }) });
  if (o.portefeuille && (/<OFX\b|BkToCstmr/i.test(t.slice(0, 20000)) || /^!Type|^:20:/m.test(bout))) throw clair("Ce fichier est un relevé de compte, pas un portefeuille.");
  if (/<OFX\b/i.test(t.slice(0, 20000))) return signer(lireOfx(t), "ofx");
  if (/<(?:\w+:)?(BkToCstmr(Stmt|AcctRpt|DbtCdtNtfctn))\b/.test(t.slice(0, 20000)) || /camt\.05[234]/.test(bout)) return signer(lireCamt(t), "camt");
  if (/urn:schemas-microsoft-com:office:spreadsheet/.test(bout)) { const { lireXml2003 } = await import("./lecture/classeur.js"); return feuilles(lireXml2003(t), "xls", nom, o); }
  if (/<(html|table|!doctype html|body|div|meta)\b/i.test(bout) || /<table\b/i.test(t.slice(0, 200000))) return tabler(tableaux(t), { format: "html", nom, banque: banqueDe({ nom, texte: /<title[^>]*>([^<]{0,200})/i.exec(t)?.[1] || "" }) }, o);
  if (/^\s*[[{]/.test(bout)) { let j; try { j = tableJson(t); } catch { if (/^\s*[[{]\s*["[{]/.test(bout)) throw clair("Ce fichier est coupé ou abîmé. Télécharge-le à nouveau.", { format: "json" }); } if (j) { if (!j.T.length) throw clair("Ce fichier ne contient pas d'opérations que je sache lire.", { format: "json" }); return tabler(j.T, { format: "json", nom, avis: j.attente ? [`${j.attente} opération${j.attente > 1 ? "s" : ""} en attente, pas encore comptée${j.attente > 1 ? "s" : ""}.`] : [] }, o); } }
  if (/^!(Type|Account|Option):?/im.test(bout)) { const T = tableQif(t); if (!T.length) throw clair("Ce fichier ne contient aucune opération.", { format: "qif" }); return tabler(T, { format: "qif", nom, langue: null }, o); }
  if (/^:(20|25|60[FM]|61):/m.test(bout) && /^:(61|60[FM]|62[FM]):/m.test(t)) return signer(lireMt940(t), "mt940");
  if (/^0[1457]\d{5}/.test(debut) && t.split(/\r?\n/).filter((l) => l.trim()).slice(0, 5).every((l) => /^0[1457]/.test(l) && (l.length >= 100 && l.length <= 122 || l.length % 120 === 0))) return signer(lireCfonb(t), "cfonb");
  if (/^\s*<\?xml|^\s*<\w/.test(bout)) throw clair(RIEN);
  const C = separer(t); await souffler(); return tabler(C.lignes, { format: "csv", nom, sep: C.sep }, o);
}
async function tablerPdf(x, nom, o) {
  const ctx = { format: "pdf", nom, banque: banqueDe({ nom, texte: x.entete }), dates: x.dates, avis: x.avis }, r = await tabler(x.lignes, ctx, o), bis = o.portefeuille || (r.ok && r.verifie !== false && r.sur >= 0.8) ? null : x.autre?.();
  const lu = bis ? mieux(r, await tabler(bis.lignes, { ...ctx, avis: bis.avis }, o)) : r, noms = nomsEnTete(x.lignes); if (noms.length) for (const c of lu.comptes || []) c.noms ??= noms; return lu;
}
/** Un relevé en papier, lu sur une image : pages = [[{ x, x1, y, h, s }]], posées comme celles d'un PDF. null si ce n'est pas un tableau d'opérations, ou si une question reste ouverte. */
export async function lireMots(pages, nom = "", o = {}) { const { aTitres, enTableau } = await import("./lecture/pdf.js"); if (!aTitres(pages)) return null; const r = await tablerPdf(enTableau(pages), nom, o); return r.ok && !r.tableau?.questions?.length && r.sur >= 0.5 ? r : null; }
// Deux lectures du même PDF : le solde tranche, puis la certitude, puis le nombre d'opérations lues.
const nOps = (r) => r.comptes.reduce((n, c) => n + c.ops.length, 0), valeur = (r) => (!r.ok ? -1 : (r.verifie === true ? 4 : r.verifie === false ? 0 : 2) + r.sur);
const mieux = (a, b) => (!b.ok ? a : !a.ok ? b : valeur(b) > valeur(a) + 0.05 && (b.verifie === true || nOps(b) >= nOps(a)) ? b : Math.abs(valeur(b) - valeur(a)) <= 0.05 && nOps(b) > nOps(a) ? b : a);
async function tabler(lignes, ctx, { formats = {}, montrer = false, aujourdhui, portefeuille: enPortefeuille } = {}) { // aujourdhui : pour les essais
  const T = nettoyer(lignes); await souffler(); if (enPortefeuille) return lireTablePortefeuille(T, { ...ctx, banque: ctx.banque || banqueDe({ nom: ctx.nom }), aujourdhui }); const r = await deroulerEnDouceur(lireTableau(T, { ...ctx, formats, montrer, aujourdhui, propre: true })), tete = r.titres ?? 12;
  return rendre(r, { format: ctx.format, banque: ctx.banque || banqueDe({ nom: ctx.nom, texte: T.slice(0, Math.min(12, Math.max(0, tete))).filter((l) => !l.some((c) => jour(c))).map((l) => l.join(" ")).join(" ") }) });
}
// Plusieurs feuilles ou plusieurs fichiers : chacun est lu à part, rien n'est compté deux fois.
function reunir(R, format) {
  // Portefeuille : une feuille par compte (« PEA », « Compte-titres ») donne autant de documents. Sinon, la feuille la plus fournie, car les autres sont souvent des résumés.
  if (R[0]?.lignes) { const L = R.sort((a, b) => b.lignes.length - a.lignes.length), C = L.filter((r) => r.ok && r.lignes.length && r.titre && contratDe({ produit: r.titre }).sur === "ecrit"); return C.length > 1 ? { ...C[0], autres: C.slice(1) } : L[0]; }
  const B = R.filter((r) => r.ok); if (!B.length) return R.sort((a, b) => (b.tableau?.lignes.length || 0) - (a.tableau?.lignes.length || 0))[0] || { ...VIDE, format, erreur: "Ce fichier ne contient aucune opération." }; if (B.length === 1) return B[0];
  const doute = B.find((r) => r.tableau); if (doute) return doute.avis.push("Ce fichier contient plusieurs tableaux : je t'en montre un à la fois."), doute;
  const comptes = [], vus = new Set(), cles = new Set(); for (const r of B) for (const c of r.comptes) { const k = JSON.stringify(c.ops); if (vus.has(k)) continue; vus.add(k); let cle = c.cle; while (cles.has(cle)) cle += "b"; cles.add(cle); comptes.push({ ...c, cle, nom: c.nom === "Compte" && r.titre ? r.titre : c.nom }); }
  return { ...B[0], format, comptes, verifie: B.some((r) => r.verifie === false) ? false : B.every((r) => r.verifie) ? true : null, sur: Math.min(...B.map((r) => r.sur)), avis: [...new Set(B.flatMap((r) => r.avis))] };
}
async function feuilles(F, format, nom, o) { const R = []; for (const f of F) if (f.lignes.length) { const r = await tabler(f.lignes, { format, nom }, o); r.titre = f.nom; R.push(r); } const r = reunir(R, format); if (!r.autres) delete r.titre; return r; }
async function archive(b, nom, o, niveau) {
  const { ouvrirZip, lireXlsx, lireOds, lireDocx } = await import("./lecture/classeur.js"), z = ouvrirZip(b), P = z.noms.filter((n) => /\.(jpe?g|png|webp|heic|gif)$/i.test(n) && !/__MACOSX|\/\.|^(xl|docProps)\/|Thumbnails?\//.test(n)).sort().slice(0, 60);
  // Des captures collées dans un document, ou un dossier compressé de photos : c'est à l'œil de les lire.
  const photos = async (dedans) => { const I = []; for (const [i, n] of P.entries()) I.push({ nom: dedans ? `${nom}${P.length > 1 ? `, image ${i + 1}` : ""}` : n.split("/").at(-1), octets: await z.lire(n) }); throw clair(IMAGE, { image: true, images: I }); };
  if (z.noms.includes("word/document.xml")) { const D = lireDocx((await z.texte("word/document.xml")) || ""); if (P.length && D.tableau < 2) await photos(true); return feuilles([{ nom: "", lignes: D.lignes }], "docx", nom, o); }
  if (z.noms.includes("xl/workbook.xml")) return feuilles(await lireXlsx(z, souffler), "xlsx", nom, o); if (z.noms.includes("xl/workbook.bin")) throw clair("Ce classeur est au format XLSB. Enregistre-le en XLSX ou en CSV."); if (z.noms.includes("content.xml")) { const F = lireOds(await z.texte("content.xml")); if (P.length && !F.some((f) => f.lignes.length > 1)) await photos(true); return feuilles(F, "xlsx", nom, o); }
  const L = z.noms.filter((n) => /\.(csv|txt|tsv|ofx|qfx|qbo|qif|xml|sta|940|mt9\d\d|pdf|xlsx?|json|html?)$/i.test(n) && !/__MACOSX|\/\./.test(n)).sort().slice(0, 40); if (!L.length && P.length && !niveau) await photos(); if (!L.length || niveau) throw clair("Cette archive ne contient pas de relevé que je sache lire.");
  const X = L.every((n) => /\.xml$/i.test(n)) ? await Promise.all(L.map((n) => z.texte(n))) : null; if (X?.every((x) => /camt\.05|BkToCstmr/.test(x.slice(0, 5000)))) return rendre(lireCamt(X.join("\n")), { format: "camt" });
  const R = []; for (const n of L) { try { R.push(await ouvrir(await z.lire(n), n, o, niveau + 1)); } catch (e) { if (L.length === 1) throw e; } } const r = reunir(R, "csv"); if (P.length && r.avis) r.avis = [...r.avis, `Cette archive contient aussi ${P.length > 1 ? `${P.length} images` : "une image"} : ouvre-la, puis choisis ${P.length > 1 ? "ces images" : "cette image"} à part.`]; return r;
}
// Après l'écran « Montre-moi les colonnes » ou une réponse à une question. Synchrone.
export function lireAvecColonnes(tableau, choix = {}) {
  if (!tableau?.lignes?.length) return { ...VIDE, erreur: "Ce fichier est vide." };
  const c = { ...tableau.proposition, ...choix }; try { return rendre(derouler(lireTableau(tableau.lignes, { propre: true, format: tableau.format, nom: tableau.nom, banque: tableau.banque, langue: tableau.langue, dates: tableau.dates, choix: c, proposition: tableau.proposition })), { format: tableau.format, banque: tableau.banque }); }
  catch { return { ...VIDE, format: tableau.format, tableau, erreur: "Je n'arrive pas à lire ce fichier avec ces colonnes." }; }
}

// La forme d'un relevé non reconnu, pour le support : titres de colonnes gardés, chaque lettre devient « a » et chaque chiffre « 9 ». Ni nom, ni montant, ni numéro.
export function forme(lignes, { max = 1200 } = {}) {
  const voiler = (c) => { const s = String(c ?? "").trim(); if (!s) return ""; const r = roles(s)[0]; if (r?.note >= 200 && !/\d/.test(s)) return s; return s.replace(/\d/g, "9").replace(/\p{Lu}/gu, "A").replace(/[\p{Ll}\p{Lo}]/gu, "a").replace(/([aA])\1{5,}/g, "$1$1$1$1$1").slice(0, 40); };
  const L = (lignes || []).slice(0, 60).map((l) => l.map(voiler).join(" | ").replace(/[ |]+$/, "")).filter(Boolean); let t = "", vu = ""; for (const l of L) { if (l === vu) continue; vu = l; if (t.length + l.length > max) break; t += `${l}\n`; } return t.trim();
}

// Ancien écran d'import : même moteur, forme courte. Un doute devient une erreur, jamais un chiffre au hasard.
export function releve(texte) {
  const t = String(texte ?? ""), r = /<OFX>/i.test(t) ? lireOfx(t) : derouler(lireTableau(/^!Type:/im.test(t) ? tableQif(t) : separer(t).lignes, { format: "csv", ...(/^!Type:/im.test(t) && { langue: null }) }));
  const ops = r.comptes.flatMap((c) => c.ops).map(({ date, libelle, montant }) => ({ date, libelle: libelle.slice(0, 80), montant }));
  if (!ops.length) return { ops: [], solde: null, erreur: r.erreur || "Aucune opération lisible dans ce fichier." }; if (r.sur < 0.5 || r.tableau?.questions.some((q) => q.quoi !== "colonnes")) return { ops: [], solde: null, erreur: "Je ne suis pas sûre de bien lire ce fichier." };
  return { ops, solde: r.comptes.length === 1 ? r.comptes[0].soldeFin : null, erreur: "" };
}

// lirePortefeuille(octets, nom, { motDePasse }) → Promise de { ok, format, banque, devise, date, lignes: [{ nom, isin, symbole, quantite, prix, prixAchat, valeur, cout, devise }],
//   liquidites, total, verifie, sur, avis, erreur, texte : ce qui est écrit au-dessus du tableau, autres? : les autres feuilles d'un classeur, motDePasse? }. prix et prixAchat : centimes par unité, avec décimales. valeur et cout : centimes entiers. Ce qui manque vaut null.
export async function lirePortefeuille(octets, nom = "", options = {}) {
  const b = octets instanceof Uint8Array ? octets : new Uint8Array(octets), mien = b.length <= TAILLE_MAX ? relireExport(b) : null; if (mien) return mien; // le tableau que l'appli a écrit elle-même
  const r = await lireReleve(octets, nom, { ...options, portefeuille: true }); if (r.lignes) return r;
  return { ok: false, format: r.format, banque: null, devise: null, date: null, lignes: [], liquidites: null, total: null, verifie: null, sur: 0, avis: [], erreur: r.erreur || RIEN, ...(r.image && { image: true }), ...(r.motDePasse && { motDePasse: r.motDePasse }) };
}
// Forme courte, pour l'écran actuel.
export function portefeuille(texte) {
  const r = lireTablePortefeuille(nettoyer(separer(String(texte ?? "")).lignes)), lignes = r.lignes.filter((l) => l.quantite && l.prix !== null).map(({ nom, quantite, prix, prixAchat }) => ({ nom, quantite, prix, prixAchat }));
  return { lignes, erreur: lignes.length ? "" : r.erreur || "Aucune ligne lisible dans ce fichier." };
}
