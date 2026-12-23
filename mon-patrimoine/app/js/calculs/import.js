// Lecture des relevés sur le téléphone : CSV, OFX, QIF. Rien n'est envoyé.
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

export function releve(texte) {
  if (/<OFX>/i.test(texte)) return ofx(texte);
  if (/^!Type:/im.test(texte)) return qif(texte);
  const T = colonnes(texte);
  const it = T.findIndex((l) => { const x = l.map(sans); return x.some((c) => NOMS.date.test(c)) && x.some((c) => NOMS.montant.test(c) || NOMS.debit.test(c) || NOMS.credit.test(c)); });
  if (it < 0) return { ops: [], solde: null, erreur: "Je ne trouve pas les colonnes date et montant." };
  const t = T[it], iD = trouver(t, "date"), iL = [t.findIndex((c) => /simplifie|label/.test(sans(c))), trouver(t, "libelle")].find((i) => i >= 0) ?? -1, iM = trouver(t, "montant"), iDe = trouver(t, "debit", [iD, iL]), iCr = trouver(t, "credit", [iD, iL]), iS = trouver(t, "solde");
  const ops = [];
  for (const l of T.slice(it + 1)) {
    const d = jour(l[iD]); if (!d) continue;
    let m = iM >= 0 ? argent(l[iM]) : null;
    if (m === null) { const de = iDe >= 0 ? argent(l[iDe]) : null, cr = iCr >= 0 ? argent(l[iCr]) : null; if (de || cr) m = (cr || 0) - Math.abs(de || 0); }
    if (m === null || !m) continue;
    ops.push({ date: d, libelle: (l[iL] || "Opération").replace(/\s+/g, " ").slice(0, 80), montant: Math.round(m * 100) });
  }
  let solde = soldeEnTete(T.slice(0, it));
  if (solde === null && iS >= 0) { const S = T.slice(it + 1).filter((l) => jour(l[iD]) && argent(l[iS]) !== null); if (S.length) { const recent = jour(S[0][iD]) >= jour(S[S.length - 1][iD]) ? S[0] : S[S.length - 1]; solde = Math.round(argent(recent[iS]) * 100); } }
  return { ops, solde, erreur: ops.length ? "" : "Aucune opération lisible dans ce fichier." };
}
// Le solde écrit au-dessus du tableau. On écarte les dates ; dans le doute, rien plutôt qu'un faux chiffre.
function soldeEnTete(lignes) {
  for (const l of lignes) {
    const i = l.findIndex((c) => /solde/i.test(c)); if (i < 0) continue;
    const C = l.slice(i).map((c) => c.replace(/\d{4}-\d{2}-\d{2}|\d{1,2}[/.-]\d{1,2}[/.-]\d{2,4}/g, " ")), entier = C.slice(1).map((c) => (/^[^a-zà-ÿ]*(€|eur)?$/i.test(c.trim()) ? argent(c) : null)).find((x) => x !== null);
    const v = entier ?? argent(C.join(" ¤ ").match(/[+\-\u2212]?\s?\d{1,3}(?:[\s\u00a0\u202f.]?\d{3})*[.,]\d{2}(?!\d)/)?.[0]);
    if (v !== null) return Math.round(v * 100);
  }
  return null;
}
function ofx(t) {
  const v = (b, k) => b.match(new RegExp(`<${k}>([^<\\r\\n]*)`, "i"))?.[1].trim() ?? "";
  const ops = t.split(/<STMTTRN>/i).slice(1).map((b) => ({ date: jour(v(b, "DTPOSTED")), libelle: [v(b, "NAME"), v(b, "MEMO")].filter(Boolean).join(" ").replace(/&amp;/g, "&").slice(0, 80) || "Opération", montant: Math.round((argent(v(b, "TRNAMT")) || 0) * 100) })).filter((o) => o.date && o.montant);
  const s = argent(v(t.split(/<LEDGERBAL>/i)[1] || "", "BALAMT")); return { ops, solde: s === null ? null : Math.round(s * 100), erreur: ops.length ? "" : "Aucune opération lisible dans ce fichier." };
}
function qif(t) {
  const ops = t.split(/^\^/m).map((b) => { const v = (k) => b.match(new RegExp(`^${k}(.*)$`, "m"))?.[1].trim(); return { date: jour(v("D")), libelle: (v("P") || v("M") || "Opération").slice(0, 80), montant: Math.round((argent(v("T")) || 0) * 100) }; }).filter((o) => o.date && o.montant);
  return { ops, solde: null, erreur: ops.length ? "" : "Aucune opération lisible dans ce fichier." };
}

// --- lecture universelle ----------------------------------------------------------------------------
// Première version (CSV, OFX, QIF par l'ancien lecteur) dans la forme définitive ; les autres formats arrivent.
// → { ok, format, banque, devise, comptes: [{ cle, nom, fin4, devise, ops: [{ date, libelle, montant, categorie?, type?, mcc? }], soldeDebut, soldeFin, dateSolde }],
//     verifie: true|false|null, sur: 0..1, tableau: null | { empreinte, lignes, proposition, questions }, avis: [texte], erreur }
// tableau n'est là que s'il faut demander quelque chose. questions : [{ quoi, texte, choix: [{ texte, valeur }] }], valeur = morceau de proposition à remplacer.
export async function lireReleve(octets, nom = "", { formats = {} } = {}) {
  let t; try { t = new TextDecoder("utf-8", { fatal: true }).decode(octets); } catch { t = new TextDecoder("windows-1252").decode(octets); }
  const r = releve(t), format = /<OFX>/i.test(t) ? "ofx" : /^!Type:/im.test(t) ? "qif" : "csv", ok = r.ops.length > 0;
  return { ok, format, banque: null, devise: null, comptes: ok ? [{ cle: "1", nom: "Compte", fin4: null, devise: null, ops: r.ops, soldeDebut: null, soldeFin: r.solde, dateSolde: r.solde === null ? null : r.ops.map((o) => o.date).sort().pop() }] : [], verifie: null, sur: ok ? 0.8 : 0, tableau: null, avis: [], erreur: r.erreur || null };
}
export const lireAvecColonnes = (tableau, choix) => ({ ok: false, format: "csv", banque: null, devise: null, comptes: [], verifie: null, sur: 0, tableau, avis: [], erreur: "Pas encore prêt." });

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
