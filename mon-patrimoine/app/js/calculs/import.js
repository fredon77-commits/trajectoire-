// Lecture des relevés et des portefeuilles sur le téléphone. Rien n'est envoyé.
import { decoder } from "./lecture/texte.js";
import { separer } from "./lecture/csv.js";
import { lireTableau, nettoyer, derouler, deroulerEnDouceur } from "./lecture/tableau.js";
import { lireOfx, lireCamt, lireMt940, lireCfonb, tableQif, tableJson } from "./lecture/structures.js";
import { tableaux } from "./lecture/balises.js";
import { banqueDe } from "./lecture/banques.js";
const sans = (s) => String(s ?? "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim();
export function argent(t) {
  let s = String(t ?? "").replace(/[\s\u00a0\u202f€"]/g, "").replace(/EUR/i, "").replace(/\u2212/g, "-");
  if (!s) return null;
  const neg = /^\(.*\)$/.test(s) || /-$/.test(s); s = s.replace(/[()]/g, "").replace(/-$/, "");
  if (s.includes(",") && s.includes(".")) s = s.lastIndexOf(",") > s.lastIndexOf(".") ? s.replaceAll(".", "").replace(",", ".") : s.replaceAll(",", "");
  else s = s.replace(",", ".");
  return /^[+-]?(\d+\.?\d*|\.\d+)$/.test(s) ? (neg ? -1 : 1) * +s : null;
}
export function jour(t) {
  const s = String(t ?? "").trim(); let m;
  if ((m = s.match(/^(\d{4})[-/.]?(\d{2})[-/.]?(\d{2})/))) return ok(m[1], m[2], m[3]);
  if ((m = s.match(/^(\d{1,2})[-/. '](\d{1,2})[-/. '](\d{4}|\d{2})/))) return ok(m[3].length === 2 ? "20" + m[3] : m[3], m[2], m[1]);
  return null;
}
const ok = (a, m, j) => { const M = +m, J = +j, d = new Date(Date.UTC(+a, M - 1, J)); return d.getUTCMonth() === M - 1 && d.getUTCDate() === J ? `${a}-${String(M).padStart(2, "0")}-${String(J).padStart(2, "0")}` : null; };

export function colonnes(texte) {
  const lignes = texte.replace(/^\ufeff/, "").split(/\r?\n/).filter((l) => l.trim()), tete = lignes.slice(0, 12).join("\n");
  const sep = [";", "\t", ",", "|"].map((s) => [s, tete.split(s).length]).sort((a, b) => b[1] - a[1])[0][0];
  const T = []; let champ = "", ligne = [], cite = false; const src = lignes.join("\n");
  for (let i = 0; i < src.length; i++) { const c = src[i];
    if (cite) { if (c === '"') { if (src[i + 1] === '"') { champ += '"'; i++; } else cite = false; } else champ += c; }
    else if (c === '"' && !champ.trim()) { cite = true; champ = ""; } else if (c === sep) { ligne.push(champ.trim()); champ = ""; } else if (c === "\n") { ligne.push(champ.trim()); T.push(ligne); ligne = []; champ = ""; } else champ += c; }
  ligne.push(champ.trim()); T.push(ligne); return T;
}
const NOMS = {
  date: /^(date|date op|dateop|date operation|date de l'operation|date comptable|date de comptabilisation|date valeur)/, libelle: /libelle|label|description|intitule|nature|motif|details|beneficiaire/, montant: /^(montant|amount|valeur|somme)/, debit: /debit|sortie/, credit: /credit|entree/, solde: /^solde|accountbalance|balance/,
  nom: /^(name|nom|libelle|valeur|titre|instrument|support|designation|produit|actif)/, isin: /isin|code/, quantite: /quantit|qte|nombre|parts|shares|quantity/, achat: /pru|prix (de )?revient|prix d'?achat|buying|achat|cout moyen|average/, cours: /cours|dernier|last|prix|price|valeur liquidative|vl/, total: /valorisation|montant|amount|valeur (totale|estimee)|total/,
};
const trouver = (tete, k, pris = []) => tete.findIndex((c, i) => !pris.includes(i) && NOMS[k].test(sans(c)));

// --- lecture universelle ----------------------------------------------------------------------------
// lireReleve(octets, nom, { formats, motDePasse, montrer }) → Promise de
// { ok, format, banque, devise, comptes: [{ cle, nom, fin4, devise, ops: [{ date, libelle, montant, categorie?, type?, mcc? }], soldeDebut, soldeFin, dateSolde }],
//   verifie: true|false|null, sur: 0..1, tableau, avis: [phrases à montrer], erreur, motDePasse?: "demande"|"faux" }
// - montant et soldes : centimes signés (centièmes de l'unité, même pour une monnaie sans centimes), dans la monnaie du compte.
// - tableau : null quand la lecture est sûre (sur >= 0,8). Sinon { empreinte, lignes, proposition, questions } ; avec montrer: true il est toujours donné, pour « ce n'est pas la bonne colonne ».
// - questions : [{ quoi: "ordre|decimale|signe|centimes|annee|frais|colonnes", texte, choix: [{ texte, valeur }] }].
//   Répondre : lireAvecColonnes(tableau, { ...proposition, ...valeur }). « colonnes » n'a pas de choix : c'est l'écran « Montre-moi les colonnes ».
// - à retenir pour la prochaine fois : formats[empreinte] = le choix complet qui a donné un résultat sûr.
export const TAILLE_MAX = 20e6;
const VIDE = { ok: false, format: "csv", banque: null, devise: null, comptes: [], verifie: null, sur: 0, tableau: null, avis: [], erreur: null };
const rendre = (r, plus) => { const { appris, code, ...x } = r; return { ...VIDE, ...x, ...plus, ok: x.comptes.length > 0 }; };
const RIEN = "Je ne reconnais pas ce fichier. Demande à ta banque un export CSV, OFX ou Excel, ou ton relevé en PDF.";
const IMAGE = "C'est une photo ou une image : je ne sais pas la lire. Télécharge le relevé depuis le site de ta banque, en PDF, CSV ou OFX.";
export async function lireReleve(octets, nom = "", options = {}) {
  try { const b = octets instanceof Uint8Array ? octets : new Uint8Array(octets); if (!b.length) return { ...VIDE, erreur: "Ce fichier est vide." }; if (b.length > TAILLE_MAX) return { ...VIDE, erreur: "Ce fichier est trop gros (20 Mo au plus). Demande une période plus courte à ta banque." }; return await ouvrir(b, String(nom || ""), options, 0); }
  catch (e) { return { ...VIDE, format: e?.format || VIDE.format, erreur: e?.constructor?.name === "Refus" || e?.clair ? e.message : "Je n'arrive pas à lire ce fichier. Télécharge-le à nouveau, ou essaie le format CSV ou OFX.", ...(e?.motDePasse && { motDePasse: e.motDePasse }) }; }
}
const clair = (message, plus = {}) => Object.assign(new Error(message), { clair: true, ...plus }), souffler = () => new Promise((r) => setTimeout(r));
async function ouvrir(b, nom, o, niveau) {
  const s = String.fromCharCode(...b.subarray(0, 1024)), debut = s.trimStart(), commence = (...x) => x.every((v, i) => b[i] === v);
  if (s.includes("%PDF-")) { const { lirePdf } = await import("./lecture/pdf.js"); const x = await lirePdf(b, { motDePasse: o.motDePasse }); return tabler(x.lignes, { format: "pdf", nom, banque: banqueDe({ nom, texte: x.entete }), dates: x.dates }, o); }
  if (commence(0xff, 0xd8, 0xff) || commence(0x89, 0x50, 0x4e, 0x47) || s.startsWith("GIF8") || /^RIFF.{4}WEBP/s.test(s) || /^.{4}ftyp(heic|heix|mif1|avif)/s.test(s) || commence(0x49, 0x49, 0x2a) || commence(0x4d, 0x4d, 0x00, 0x2a)) throw clair(IMAGE);
  if (commence(0x50, 0x4b, 3, 4)) return archive(b, nom, o, niveau);
  if (commence(0xd0, 0xcf, 0x11, 0xe0) || (b[0] === 9 && (b[1] === 8 || b[1] === 4 || b[1] === 2 || b[1] === 0) && b[2] < 32 && b[3] === 0)) { const { lireXls } = await import("./lecture/classeur.js"); return feuilles(lireXls(b), "xls", nom, o); }
  if (commence(0x1f, 0x8b) || s.startsWith("Rar!") || s.startsWith("7z")) throw clair("C'est une archive compressée. Ouvre-la d'abord, puis choisis le relevé qui est dedans.");
  let nuls = 0; for (let i = 0; i < Math.min(b.length, 4000); i++) if (b[i] < 9 || (b[i] > 13 && b[i] < 32 && b[i] !== 27 && b[i] !== 26)) nuls++;
  const t = decoder(b).replace(/^\ufeff/, ""), bout = t.slice(0, 6000); await souffler(); if (nuls > 40 && !/^\s*[<{[:!\dA-Za-z"']/.test(bout) || (t.slice(0, 4000).match(/[\ufffd\u0000-\u0008]/g)?.length || 0) > 100) throw clair(RIEN);
  const signer = (r, format, texte = "") => rendre(r, { format, banque: r.banque || banqueDe({ nom, texte, code: r.code }) });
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
async function tabler(lignes, ctx, { formats = {}, montrer = false, aujourdhui } = {}) { // aujourdhui : pour les essais
  const T = nettoyer(lignes); await souffler(); const r = await deroulerEnDouceur(lireTableau(T, { ...ctx, formats, montrer, aujourdhui, propre: true })), tete = r.tableau?.proposition?.tete ?? 12;
  return rendre(r, { format: ctx.format, banque: ctx.banque || banqueDe({ nom: ctx.nom, texte: T.slice(0, Math.min(12, Math.max(0, tete))).filter((l) => !l.some((c) => jour(c))).map((l) => l.join(" ")).join(" ") }) });
}
// Plusieurs feuilles ou plusieurs fichiers : chacun est lu à part, rien n'est compté deux fois.
function reunir(R, format) {
  const B = R.filter((r) => r.ok); if (!B.length) return R.sort((a, b) => (b.tableau?.lignes.length || 0) - (a.tableau?.lignes.length || 0))[0] || { ...VIDE, format, erreur: "Ce fichier ne contient aucune opération." }; if (B.length === 1) return B[0];
  const doute = B.find((r) => r.tableau); if (doute) return doute.avis.push("Ce fichier contient plusieurs tableaux : je t'en montre un à la fois."), doute;
  const comptes = [], vus = new Set(), cles = new Set(); for (const r of B) for (const c of r.comptes) { const k = JSON.stringify(c.ops); if (vus.has(k)) continue; vus.add(k); let cle = c.cle; while (cles.has(cle)) cle += "b"; cles.add(cle); comptes.push({ ...c, cle, nom: c.nom === "Compte" && r.titre ? r.titre : c.nom }); }
  return { ...B[0], format, comptes, verifie: B.some((r) => r.verifie === false) ? false : B.every((r) => r.verifie) ? true : null, sur: Math.min(...B.map((r) => r.sur)), avis: [...new Set(B.flatMap((r) => r.avis))] };
}
async function feuilles(F, format, nom, o) { const R = []; for (const f of F) if (f.lignes.length) { const r = await tabler(f.lignes, { format, nom }, o); r.titre = f.nom; R.push(r); } const r = reunir(R, format); delete r.titre; return r; }
async function archive(b, nom, o, niveau) {
  const { ouvrirZip, lireXlsx, lireOds } = await import("./lecture/classeur.js"), z = ouvrirZip(b);
  if (z.noms.includes("xl/workbook.xml")) return feuilles(await lireXlsx(z, souffler), "xlsx", nom, o); if (z.noms.includes("xl/workbook.bin")) throw clair("Ce classeur est au format XLSB. Enregistre-le en XLSX ou en CSV."); if (z.noms.includes("content.xml")) return feuilles(lireOds(await z.texte("content.xml")), "xlsx", nom, o);
  const L = z.noms.filter((n) => /\.(csv|txt|tsv|ofx|qfx|qbo|qif|xml|sta|940|mt9\d\d|pdf|xlsx?|json|html?)$/i.test(n) && !/__MACOSX|\/\./.test(n)).sort().slice(0, 40); if (!L.length || niveau) throw clair("Cette archive ne contient pas de relevé que je sache lire.");
  const X = L.every((n) => /\.xml$/i.test(n)) ? await Promise.all(L.map((n) => z.texte(n))) : null; if (X?.every((x) => /camt\.05|BkToCstmr/.test(x.slice(0, 5000)))) return rendre(lireCamt(X.join("\n")), { format: "camt" });
  const R = []; for (const n of L) { try { R.push(await ouvrir(await z.lire(n), n, o, niveau + 1)); } catch (e) { if (L.length === 1) throw e; } } return reunir(R, "csv");
}
// Après l'écran « Montre-moi les colonnes » ou une réponse à une question. Synchrone.
export function lireAvecColonnes(tableau, choix = {}) {
  if (!tableau?.lignes?.length) return { ...VIDE, erreur: "Ce fichier est vide." };
  const c = { ...tableau.proposition, ...choix }; try { return rendre(derouler(lireTableau(tableau.lignes, { propre: true, format: tableau.format, nom: tableau.nom, banque: tableau.banque, langue: tableau.langue, dates: tableau.dates, choix: c, proposition: tableau.proposition })), { format: tableau.format, banque: tableau.banque }); }
  catch { return { ...VIDE, format: tableau.format, tableau, erreur: "Je n'arrive pas à lire ce fichier avec ces colonnes." }; }
}

// Ancien écran d'import : même moteur, forme courte. Un doute devient une erreur, jamais un chiffre au hasard.
export function releve(texte) {
  const t = String(texte ?? ""), r = /<OFX>/i.test(t) ? lireOfx(t) : derouler(lireTableau(/^!Type:/im.test(t) ? tableQif(t) : separer(t).lignes, { format: "csv", ...(/^!Type:/im.test(t) && { langue: null }) }));
  const ops = r.comptes.flatMap((c) => c.ops).map(({ date, libelle, montant }) => ({ date, libelle: libelle.slice(0, 80), montant }));
  if (!ops.length) return { ops: [], solde: null, erreur: r.erreur || "Aucune opération lisible dans ce fichier." }; if (r.sur < 0.5 || r.tableau?.questions.some((q) => q.quoi !== "colonnes")) return { ops: [], solde: null, erreur: "Je ne suis pas sûre de bien lire ce fichier." };
  return { ops, solde: r.comptes.length === 1 ? r.comptes[0].soldeFin : null, erreur: "" };
}

// --- ranger un relevé dans le mois ------------------------------------------------------------------
const jours = (a, b) => Math.abs(Date.parse(a) - Date.parse(b)) / 864e5;
// Une dépense notée à la main puis retrouvée dans le relevé : même montant, à trois jours près. Chacune ne sert qu'une fois.
export function dejaNotees(ops, depenses) {
  const libres = depenses.flatMap((d) => (d.ops || []).filter((o) => !o.sig)), paires = new Map();
  for (const o of ops) {
    if (o.montant >= 0) continue;
    const x = libres.filter((y) => y.montant === -o.montant && jours(y.date, o.date) <= 3).sort((a, b) => jours(a.date, o.date) - jours(b.date, o.date))[0];
    if (x) { paires.set(o.id, x.id); libres.splice(libres.indexOf(x), 1); }
  }
  return paires;
}
// Le solde du fichier ne vaut que pour le mois de sa dernière opération.
export const soldeDuMois = (ops, cle) => { const d = ops.map((o) => o.date).sort().pop(); return !!d && d.startsWith(cle); };
// ops : lignes du fichier, avec le poste choisi. solde : null si le fichier n'en donne pas de valable.
export function appliquerReleve(mois, { ops, solde = null, compte, paires = new Map() }) {
  const dedans = ops.filter((o) => o.date.startsWith(mois.cle)), seul = mois.comptes.length < 2, ici = (x) => seul || x.compte === compte;
  const restants = [...dedans], vu = (montant) => { const i = restants.findIndex((o) => o.montant === montant); if (i < 0) return false; restants.splice(i, 1); return true; };
  const passer = (x, montant) => { if (x.etat === "inclus" || !ici(x)) return x; const trouve = vu(montant); return solde !== null && (trouve || x.etat === "passe") ? { ...x, etat: "inclus" } : trouve ? { ...x, etat: "passe" } : x; };
  const charges = mois.charges.map((x) => passer(x, -x.montant)), revenus = mois.revenus.map((x) => passer(x, x.montant));
  const jumeaux = new Set(paires.values()), importees = new Set(), sigs = new Set(dedans.map((o) => o.sig).filter(Boolean));
  let depenses = mois.depenses.map((d) => { const L = dedans.filter((o) => o.montant < 0 && o.poste === d.id); L.forEach((o) => importees.add(o.id)); return L.length ? { ...d, ops: [...(d.ops || []), ...L.map((o) => ({ id: o.id, montant: -o.montant, note: o.libelle.slice(0, 40), date: o.date, sig: o.sig }))] } : d; });
  if (solde === null) return { ...mois, charges, revenus, depenses };
  // Tout ce qui est dans le fichier est dans son solde, même un achat rangé dans un poste lié à un autre compte.
  depenses = depenses.map((d) => ({ ...d, ops: (d.ops || []).map((o) => (importees.has(o.id) || jumeaux.has(o.id) || sigs.has(o.sig) || ici(d) ? { ...o, inclus: true } : o)) }));
  const versements = mois.versements.map((v) => (v.inclus || !(seul || vu(-v.montant)) ? v : { ...v, inclus: true }));
  return { ...mois, charges, revenus, depenses, versements, comptes: mois.comptes.map((c) => (c.id === (seul ? mois.comptes[0].id : compte) ? { ...c, solde } : c)) };
}

// Portefeuille exporté par un courtier.
export function portefeuille(texte) {
  const T = colonnes(texte), it = T.findIndex((l) => l.some((c) => NOMS.quantite.test(sans(c))) && l.length > 2);
  if (it < 0) return { lignes: [], erreur: "Je ne trouve pas de colonne quantité." };
  const t = T[it], q = trouver(t, "quantite"), isin = trouver(t, "isin", [q]), nom = trouver(t, "nom", [q, isin]), a = trouver(t, "achat", [q, nom, isin]), c = trouver(t, "cours", [q, nom, isin, a]), v = trouver(t, "total", [q, nom, isin, a, c]);
  const c100 = (x) => (x === null ? null : Math.round(x * 1e4) / 100);
  const lignes = T.slice(it + 1).map((l) => { const n = argent(l[q]), prix = c >= 0 ? argent(l[c]) : null, tot = v >= 0 ? argent(l[v]) : null; return n > 0 && l[nom] ? { nom: l[nom].slice(0, 60), quantite: n, prix: prix !== null ? c100(prix) : tot !== null ? c100(tot / n) : null, prixAchat: a >= 0 ? c100(argent(l[a])) : null } : null; }).filter((l) => l && l.prix !== null);
  return { lignes, erreur: lignes.length ? "" : "Aucune ligne lisible dans ce fichier." };
}

// Range une dépense dans un poste, à partir de mots courants des relevés français.
const MOTS = [
  ["Courses", /carrefour|leclerc|lidl|aldi|auchan|intermarche|super ?u\b|hyper ?u\b|u express|monoprix|franprix|casino|picard|biocoop|grand frais|naturalia|cora\b|boulang|primeur|boucher|epicerie|netto/],
  ["Restaurant", /restau|mcdo|mc donald|burger|kfc|deliveroo|uber ?eats|just eat|pizz|sushi|brasserie|bistro|cafe\b|starbucks|domino|kebab|tacos/],
  ["Essence", /total ?energies|esso\b|shell|\bbp\b|\bavia\b|station|carburant|essence|\bdac\b|ionity|tesla supercharger/],
  ["Transport", /sncf|ratp|navigo|uber(?! ?eats)|bolt|blablacar|taxi|tisseo|rtm\b|tcl\b|parking|autoroute|vinci|peage|velib|\blime\b/],
  ["Santé", /pharma|docteur|\bdr\b|medecin|dentiste|opticien|laboratoire|hopital|kine/], ["Vêtements", /zara|h ?& ?m|kiabi|vinted|zalando|celio|jules|decathlon|chauss/],
  ["Loisirs", /cinema|fnac|ugc|pathe|concert|steam|playstation|nintendo|ticketmaster|musee/], ["Maison", /ikea|leroy merlin|castorama|brico|maisons du monde|conforama|\bbut\b/],
];
export function ranger(libelle, postes) {
  const s = sans(libelle), direct = postes.find((p) => sans(p.nom).length > 3 && s.includes(sans(p.nom))); if (direct) return direct.id;
  const m = MOTS.find(([, r]) => r.test(s)); const p = m && postes.find((x) => sans(x.nom) === sans(m[0])); if (p) return p.id;
  return postes.find((x) => x.fin || sans(x.nom).startsWith("autre"))?.id ?? null;
}
