// Repère les sommes, les dates et les durées dans une phrase dite ou tapée. En chiffres, en lettres, avec les fautes de la dictée.
//
// reperer(texte) -> [{ type, debut, fin, texte, … }] dans l'ordre de la phrase :
//   montant   { centimes, devise (dite ou non), moins, environ, autre (l'autre lecture possible, en centimes) }
//   jour      { jour, mois?, annee? }      « le 12 », « le 5 janvier », « 12/01 »
//   mois      { mois, annee? }             « janvier 2027 »
//   duree     { valeur, unite: "ans" | "mois" | "semaines" | "jours" }
//   taux      { valeur }                   « 3,5 % »
//   nombre    { valeur, unite }            « 2 comptes », « 3 fois » : jamais une somme
export const sans = (s) => String(s ?? "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/œ/g, "oe").replace(/æ/g, "ae");
export const MOIS = ["janvier", "fevrier", "mars", "avril", "mai", "juin", "juillet", "aout", "septembre", "octobre", "novembre", "decembre"];

const table = (t) => { const r = new Map(); for (const l of t.trim().split(/\s*;\s*/)) { const [v, mots] = l.split(":"); for (const m of mots.trim().split(/\s+/)) r.set(m, +v); } return r; };
const UNITES = table("0:zero; 1:un une; 2:deux; 3:trois troi; 4:quatre quattre quatres katre; 5:cinq cinque sinq cink; 6:six; 7:sept; 8:huit; 9:neuf; 10:dix; 11:onze onse; 12:douze doze; 13:treize treise; 14:quatorze quatorse; 15:quinze quinse; 16:seize seise");
const DIZAINES = table("20:vingt vingts vint vints vinght; 30:trente trent trante; 40:quarante quarente quarant carante; 50:cinquante cinquente cinquant cincante sinquante; 60:soixante soixente soixant soisante; 70:septante; 80:huitante octante; 90:nonante");
const GROS = table("10:dizaine dizaines; 15:quinzaine; 20:vingtaine; 30:trentaine; 40:quarantaine; 50:cinquantaine; 60:soixantaine; 100:centaine centaines; 1000:millier milliers");
const CENT = /^(cents?|cen)$/, MILLE = /^(milles?|mil)$/, MILLION = /^millions?$/;
const DEVISE = /^(€|euros?|eur|eurs|euro|balles?|e|ros|roros?|piass?es?|dollars?|\$)$/, CENTIMES = /^(centimes?|cts?|cents)$/, ETRANGER = /^(£|francs?|chf|usd|gbp|dirhams?|dinars?)$/;
const DUREE = { an: "ans", ans: "ans", annee: "ans", annees: "ans", mois: "mois", semaine: "semaines", semaines: "semaines", jour: "jours", jours: "jours" };
const COMPTER = /^(fois|comptes?|charges|personnes?|enfants?|litres?|km|kilometres?|kilos?|kg|grammes?|onces?|parts?|actions?|titres?|tokens?|lingots?|pieces?|bitcoins?|btc|ethereums?|ethers?|eth|heures?|h|minutes?|min|lignes?|postes|revenus|depenses|etapes?|livrets|metres?|m2|go|giga|ampoules?|trimestres?)$/;
const SECABLE = /^(bitcoins?|btc|ethereums?|ethers?|eth|tokens?)$/, PARTS = /^(parts?|actions?|titres?|onces?|grammes?|lingots?)$/; // « 1,005 bitcoin » n'est pas mille cinq
const RANG = /^(mois|compte|jour|fois|personne|semaine|etage|arrondissement|enfant|ligne)$/;

function decouper(texte) {
  const T = []; for (const m of String(texte ?? "").matchAll(/\d+(?:[.,]\d+)*|\p{L}+\p{M}*|[^\s\p{L}\p{M}\d]/gu)) T.push({ t: sans(m[0]), d: m.index, f: m.index + m[0].length });
  return T;
}

const SEMAINE = ["dimanche", "lundi", "mardi", "mercredi", "jeudi", "vendredi", "samedi"];
// Ce jour du mois tombe-t-il ce jour de la semaine, ce mois-ci ou le suivant ? « j'ai payé » : un jour déjà passé.
const bonJour = (nom, n, passe) => { const d = new Date(); return (passe ? [-1, 0] : [0, 1]).some((k) => { const x = new Date(d.getFullYear(), d.getMonth() + k, n); return x.getDate() === n && x.getDay() === SEMAINE.indexOf(nom) && (!passe || x <= d); }); };

export function reperer(texte) {
  const T = decouper(texte), t = (i) => T[i]?.t ?? "", colle = (i) => !!T[i] && !!T[i - 1] && T[i].d === T[i - 1].f, chiffre = (i) => /^\d/.test(t(i)), R = [];
  const saute = (i) => (t(i) === "-" && colle(i) && colle(i + 1) ? i + 1 : i); // vingt-cinq

  // --- un nombre écrit en chiffres : 600, 1 200,50, 1.200, 2 500
  function enChiffres(i) {
    let s = t(i), j = i + 1; if (/^0\d/.test(s)) return null;
    const groupes = () => { while (/^\d{1,3}$/.test(s.replace(/ /g, "").slice(-3)) && /^\d{1,3}( \d{3})*$/.test(s) && /^\d{3}(,\d{1,2})?$/.test(t(j)) && s !== "0") { s += ` ${t(j)}`; j++; } };
    const seul = /^\d+$/.test(s); if (seul && s.length <= 3) groupes();
    const large = /^\d{3} /.test(s); s = s.replace(/ /g, "");
    let v; if (/^[1-9]\d{0,2}([.,]\d{3})+$/.test(s) && !(/^\d+[.,]\d+$/.test(s) && (SECABLE.test(t(j)) || (s.includes(",") && PARTS.test(t(j)))))) v = +s.replace(/[.,]/g, "");
    else if (/^\d{1,3}(\.\d{3})+,\d+$/.test(s)) v = +s.replace(/\./g, "").replace(",", "."); else if (/^\d+([.,]\d+)?$/.test(s)) v = +s.replace(",", "."); else return null;
    return { v, j, entier: !/[.,]/.test(s) || Number.isInteger(v), decimales: /[.,]\d{1,2}$/.test(s), brut: s, large };
  }
  // --- un nombre dit en lettres
  function dizaine(i) {
    const w = t(i); let j = i + 1;
    if (UNITES.get(w) === 4 && DIZAINES.get(t(saute(j))) === 20) { // quatre-vingts
      j = saute(j) + 1; const k = saute(j), u = UNITES.get(t(k)); if (u > 0 && !(u === 4 && DIZAINES.get(t(saute(k + 1))) === 20)) { const x = dixPlus(k); return { v: 80 + x.v, j: x.j }; } return { v: 80, j };
    }
    if (UNITES.has(w)) { const x = dixPlus(i); return x; }
    if (!DIZAINES.has(w)) return null; const d = DIZAINES.get(w); let k = saute(j);
    if (t(k) === "et" && (["un", "une"].includes(t(k + 1)) || (d === 60 && t(k + 1) === "onze"))) return { v: d + UNITES.get(t(k + 1)), j: k + 2 };
    const u = UNITES.get(t(k)); if (!(u > 0) || (u >= 10 && d !== 60) || (u === 1 && t(k) === "une")) return { v: d, j };
    if (u === 4 && DIZAINES.get(t(saute(k + 1))) === 20) { const apres = UNITES.get(t(saute(saute(k + 1) + 1))); return { v: d, j, autre: apres >= 10 ? null : [d + 4, k + 1] }; } // « trente quatre vingt » : 30 puis 80, ou 34 puis 20
    const x = d === 60 ? dixPlus(k) : { v: u, j: k + 1 }; return { v: d + x.v, j: x.j };
  }
  function dixPlus(i) { const u = UNITES.get(t(i)), k = saute(i + 1), v = UNITES.get(t(k)); return u === 10 && v >= 7 && v <= 9 ? { v: 10 + v, j: k + 1 } : { v: u, j: i + 1 }; }
  function centaine(i, bas) {
    let v = 0, j = i, n = 0;
    if (CENT.test(t(i))) { v = 100; j = i + 1; n = 1; }
    else {
      const u = chiffre(i) && /^[2-9]$/.test(t(i)) ? +t(i) : UNITES.get(t(i)), k = saute(i + 1);
      if (u >= 2 && u <= 9 && CENT.test(t(k)) && !(chiffre(i) && CENTIMES.test(t(k)) && t(k) !== "cents")) { v = u * 100; j = k + 1; n = 1; }
      else if (u >= 10 && !chiffre(i) && !bas) { const d = dixPlus(i), c = saute(d.j); if (d.v > 10 && CENT.test(t(c))) { v = d.v * 100; j = c + 1; n = 1; } } // onze cents à dix-neuf cents
    }
    const k = n ? saute(j) : j, x = n && chiffre(k) ? null : dizaine(k); if (x) return { v: v + x.v, j: x.j, autre: n ? null : x.autre }; return n ? { v, j } : null;
  }
  function enLettres(i, bas) {
    let x = MILLE.test(t(i)) ? { v: 1, j: i } : centaine(i, bas); if (!x) return null; let v = x.v, j = x.j, autre = null, doute = x.autre; const k = saute(j);
    if (MILLION.test(t(k))) { v *= 1e6; j = k + 1; }
    else if (MILLE.test(t(k))) {
      v *= 1000; j = k + 1; doute = null; const y = saute(j), z = chiffre(y) && /^\d{1,3}$/.test(t(y)) ? { v: +t(y), j: y + 1 } : centaine(y);
      if (z && !(z.v === 1 && t(y) === "une")) { if (z.j === y + 1 && z.v >= 2 && z.v <= 9 && !chiffre(y)) { autre = v + z.v; v += z.v * 100; } else v += z.v; j = z.j; } // « deux mille cinq » : 2 500 à l'oral, 2 005 peut-être
    }
    return { v, j, autre, doute, entier: true, lettres: true, seul: j === i + 1 };
  }
  function lire(i, bas) {
    if (GROS.has(t(i))) return null;
    if (chiffre(i)) {
      const c = /^[2-9]$/.test(t(i)) && CENT.test(t(saute(i + 1))) && t(i + 1) !== "centimes" ? centaine(i) : null; if (c) return { ...c, entier: true };
      const x = enChiffres(i); if (!x) return null; const k = saute(x.j), dix = (n) => Math.round(x.v * n * 100) / 100;
      if ((t(k) === "k" && (colle(k) || true)) || t(k) === "ke") return { ...x, v: dix(1000), j: k + 1, entier: true, decimales: false, k: true };
      if (MILLION.test(t(k))) return { ...x, v: dix(1e6), j: k + 1, entier: true, decimales: false };
      if (MILLE.test(t(k)) && x.v < 1000) { const y = saute(k + 1), z = /^\d{1,3}$/.test(t(y)) ? { v: +t(y), j: y + 1 } : centaine(y); return { ...x, v: dix(1000) + (z?.v || 0), j: z?.j ?? k + 1, entier: true, decimales: false }; }
      return x;
    }
    return enLettres(i, bas);
  }
  const petits = (i) => { const x = lire(i, true); return x && x.entier && !x.k && !x.autre && x.v >= 1 && x.v <= 99 && !(chiffre(i) && !/^\d\d$/.test(t(i))) ? x : null; };
  const unite = (i) => DEVISE.test(t(i)) || CENTIMES.test(t(i)) || t(i) === "%" || DUREE[t(i)] || COMPTER.test(t(i)) || (t(i) === "pour" && /^(cents?|100)$/.test(t(i + 1))) || MOIS.includes(t(i));
  const poser = (type, i, j, o) => { R.push({ type, debut: T[i].d, fin: T[j - 1].f, texte: texte.slice(T[i].d, T[j - 1].f), ...o }); return j; };

  for (let i = 0; i < T.length;) {
    const w = t(i), avant = t(i - 1);
    // dates
    if (/^(le|au|du|chaque|les)$/.test(avant) && (w === "premier" || w === "1er" || (w === "1" && t(i + 1) === "er")) ) { let j = w === "1" ? i + 2 : i + 1; if (["mois", "compte", "salaire", "revenu", "loyer"].includes(t(j))) { i = j; continue; } const m = MOIS.indexOf(t(j)); i = poser("jour", i, m < 0 ? j : j + 1, { jour: 1, ...(m < 0 ? {} : { mois: m + 1 }) }); continue; }
    if (/^\d{1,2}$/.test(w) && t(i + 1) === "/" && /^\d{1,2}$/.test(t(i + 2)) && +w >= 1 && +w <= 31 && +t(i + 2) >= 1 && +t(i + 2) <= 12) { const an = t(i + 3) === "/" && /^(20)?\d\d$/.test(t(i + 4)); i = poser("jour", i, an ? i + 5 : i + 3, { jour: +w, mois: +t(i + 2), ...(an ? { annee: +t(i + 4) % 100 + 2000 } : {}) }); continue; }
    // « lundi 28 » : une date, quand ce jour-là tombe bien un lundi et qu'une autre somme est dite
    if (/^\d{1,2}$/.test(w) && SEMAINE.includes(avant) && !DEVISE.test(t(i + 1)) && !CENTIMES.test(t(i + 1)) && !(t(i + 1) === "," && colle(i + 1) && colle(i + 2)) && (MOIS.includes(t(i + 1)) || ((bonJour(avant, +w, /(?<!\p{L})(?:j['’]?\s?ai|on a)(?!\p{L})/iu.test(texte)) || /^(?:arriv|tomb|pass|prelev|vers|vir|debit|pay|part|recu)/.test(t(i - 2))) && T.filter((x, k) => k !== i && /^\d/.test(x.t)).length))) { const m = MOIS.indexOf(t(i + 1)); i = poser("jour", i - 1, m < 0 ? i + 1 : i + 2, { jour: +w, ...(m < 0 ? {} : { mois: m + 1 }) }); continue; }
    if (MOIS.includes(w)) { const an = /^20\d\d$/.test(t(i + 1)); i = poser("mois", i, an ? i + 2 : i + 1, { mois: MOIS.indexOf(w) + 1, ...(an ? { annee: +t(i + 1) } : {}) }); continue; }
    const n0 = chiffre(i) || UNITES.has(w) || DIZAINES.has(w) || CENT.test(w) || MILLE.test(w); if (!n0 && !GROS.has(w)) { i++; continue; }
    if (GROS.has(w) || ((w === "une" || UNITES.get(w) > 1 || /^\d$/.test(w)) && GROS.has(t(i + 1)))) { // une centaine d'euros
      const k = GROS.has(w) ? i : i + 1, n = k === i || w === "une" ? 1 : UNITES.get(w) ?? +w; let j = k + 1; if (/^(d|de)$/.test(t(j))) { let e = j + 1; if (/^['’]$/.test(t(e))) e++; if (DEVISE.test(t(e))) j = e + 1; else { i = j; continue; } }
      i = poser("montant", i, j, { centimes: n * GROS.get(t(k)) * 100, devise: j > k + 1, moins: false, environ: true, autre: null }); continue;
    }
    // un numéro de téléphone, un code : pas une somme
    if (/^0\d+$/.test(w)) { let j = i + 1; while (/^\d\d$/.test(t(j)) || (/^[.\-]$/.test(t(j)) && /^\d\d$/.test(t(j + 1)))) j++; i = j; continue; }
    if (/^\d{9,}$/.test(w)) { i++; continue; }
    // « un T2 », « un F4 », « ma N26 » : le nom d'un logement ou d'une banque, pas une somme.
    if (colle(i) && !DEVISE.test(t(i + 1)) && ((/^[tf]$/.test(avant) && /^[1-9]$/.test(w)) || (avant === "n" && w === "26"))) { i++; continue; }
    // « x10 », « 10x », « multiplié par 3 » : un nombre de fois, pas une somme. « 3 x 20 euros » reste une somme.
    if (chiffre(i) && ((avant === "x" && !chiffre(i - 2)) || (avant === "par" && /^multipli/.test(t(i - 2))) || (t(i + 1) === "x" && colle(i + 1) && !chiffre(i + 2))) && !DEVISE.test(t(i + 1))) { i++; continue; }
    if (/^20\d\d$/.test(w) && /^(en|annee|debut|fin|janv|depuis)$/.test(avant) && !DEVISE.test(t(i + 1))) { i++; continue; }
    // rang : 1er, 2e compte, 13e mois
    if (chiffre(i) && colle(i + 1) && (/^(er|ere|eme|ieme|nd|nde)$/.test(t(i + 1)) || (t(i + 1) === "e" && RANG.test(t(i + 2))))) { i += 2; continue; }
    if (avant === "les" && t(i - 2) !== "tous" && (/^(?:deux|trois|quatre|cinq|six|sept|huit|neuf|dix)$/.test(w) ? !/^(?:du|de|chaque|et)$/.test(t(i + 1)) && !MOIS.includes(t(i + 1)) && !DEVISE.test(t(i + 1)) : /^[2-9]$/.test(w) && /^(?:sur|pour|depuis)$/.test(t(i + 1)))) { i++; continue; } // « les deux sur le pro » : deux choses, pas le 2 du mois
    // « le 12 80 euros » : le jour d'abord, la somme ensuite. « les 1 500 euros » : un millier, pas le 1er.
    const millier = avant === "les" && t(i - 2) !== "tous" && chiffre(i) && /^\d{3}$/.test(t(i + 1));
    if (/^(le|au|du|chaque|les)$/.test(avant) && t(i - 2) !== "-" && !millier) {
      const x = chiffre(i) && /^\d{1,2}$/.test(w) ? { v: +w, j: i + 1 } : UNITES.has(w) || DIZAINES.has(w) ? dizaine(i) : null, u = x && t(x.j), rang = x && chiffre(i) && u === "e" && colle(x.j);
      if (x && x.v >= 1 && x.v <= 31 && !DEVISE.test(u) && !CENT.test(u) && !MILLE.test(u) && u !== "%" && u !== "k" && (u !== "," || !colle(x.j + 1)) && !(u === "pour" && CENT.test(t(x.j + 1))) && !COMPTER.test(u) && !rang && !(DUREE[u] && u !== "mois") && !(u === "mois" && avant === "les" && t(i - 2) === "tous")) { // « tous les deux mois » est un rythme
        const m = MOIS.indexOf(u); let j = m < 0 ? x.j : x.j + 1; const an = m >= 0 && /^20\d\d$/.test(t(j)); if (an) j++; if (m < 0 && /^(du|de|le|chaque)$/.test(u) && /^(mois|chaque)$/.test(t(j + 1))) j += t(j + 1) === "mois" ? 2 : 1;
        i = poser("jour", i, j, { jour: x.v, ...(m < 0 ? {} : { mois: m + 1 }), ...(an ? { annee: +t(j - 1) } : {}) }); continue;
      }
    }
    const x = lire(i); if (!x) { i++; continue; } let { v, j } = x; const fin = t(j);
    if (/^\d{1,2}$/.test(w) && MOIS.includes(fin) && x.v >= 1 && x.v <= 31) { i = poser("jour", i, j + 1, { jour: x.v, mois: MOIS.indexOf(fin) + 1 }); continue; } // 5 janvier
    if (fin === "%" || (fin === "pour" && /^(cents?|100)$/.test(t(j + 1))) || /^pourcents?$/.test(fin)) { i = poser("taux", i, fin === "pour" ? j + 2 : j + 1, { valeur: v }); continue; }
    // décimales dites : « douze virgule cinq »
    let decimales = x.decimales, autre = x.autre ?? null, devise = false, colles = false;
    if ((fin === "virgule" || (fin === "," && colle(j) && colle(j + 1))) && x.entier) { let k = j + 1, zero = 0; while (UNITES.get(t(k)) === 0 || t(k) === "0") { zero++; k++; } const y = lire(k); if (y && y.entier && y.v < 100) { const s = "0".repeat(zero) + y.v; v += +`0.${s}`; j = y.j; decimales = true; } else if (zero) j = k; if (t(j) === "%" || (t(j) === "pour" && /^(cents?|100)$/.test(t(j + 1)))) { i = poser("taux", i, t(j) === "%" ? j + 1 : j + 2, { valeur: v }); continue; } }
    if (CENTIMES.test(t(j)) && x.entier && v < 100 && !(x.lettres && t(j) === "cents")) { i = poser("montant", i, j + 1, { centimes: v, devise: true, moins: false, environ: false, autre: null }); continue; }
    if (ETRANGER.test(t(j)) || (/^livres?$/.test(t(j)) && t(j + 1) === "sterling")) { i = poser("nombre", i, j + 1, { valeur: v, unite: "etranger" }); continue; }
    const e = t(j) === "e" && !colle(j) && T[j + 1] && colle(j + 1) && /^['’]$/.test(t(j + 1));
    if (DEVISE.test(t(j)) && !e) {
      devise = true; j++; const et = t(j) === "et" ? j + 1 : j, z = decimales ? null : lire(et, true), y = decimales ? null : z?.entier && z.v < 100 && CENTIMES.test(t(z.j)) ? z : petits(et), demi = t(j) === "et" && /^demie?$/.test(t(j + 1));
      if (demi) { v += 0.5; j += 2; }
      // 41 euros 50 ; « 3 euros 5 » reste lisible de deux façons
      else if (y && (CENTIMES.test(t(y.j)) || (et === j && !unite(y.j) && !(y.lettres && y.seul && y.v < 10)))) { v += y.v / 100; j = CENTIMES.test(t(y.j)) ? y.j + 1 : y.j; }
      // « 18 euros 5 de pain » : 18,05 ou 18,50, l'appli demande ; le 5 n'est jamais la somme d'après
      else if (!decimales && x.entier) { const k = lire(j); if (k?.entier && k.v >= 1 && k.v <= 9 && k.j === j + 1 && /^(?:|de|d|du|en|au|aux|a|à|chez|pour|hier|ce|et|,|\.)$/.test(t(k.j))) { autre = v + k.v / 10; v += k.v / 100; j = k.j; } }
    } else if (DUREE[t(j)] && x.entier) { i = poser("duree", i, j + 1, { valeur: v, unite: DUREE[t(j)] }); continue; }
    else if (COMPTER.test(t(j)) && !(/^(?:comptes?|charges|revenus|depenses|postes|livrets|personnes?|enfants?)$/.test(t(j)) && x.v > 40)) { i = poser("nombre", i, j + 1, { valeur: v, unite: t(j) }); continue; }
    else if (x.entier && !x.k && !autre) { // 25 99, « vingt-cinq quatre-vingt-dix-neuf » : euros puis centimes
      if (x.seul && x.lettres && (x.v === 1 || (w === "neuf" && lire(j)?.v >= 100))) { i = j; continue; } // un, une, un ordinateur neuf
      const y = petits(j), suite = y && !CENTIMES.test(t(y.j)) && !(unite(y.j) && !DEVISE.test(t(y.j))) && !petits(y.j);
      if (suite && y.v >= 10 && v < 100000) { if (x.doute) autre = Math.round((x.doute[0] + 0.2) * 100) / 100; else if (y.v < 100 && (v % 100 === 0 || ((v === 60 || v === 80) && y.v < 20))) autre = v + y.v; v += y.v / 100; j = y.j; colles = true; if (DEVISE.test(t(j))) { devise = true; j++; } } // « 600 40 » : 600,40 ou 640, elle demande
    }
    let de = i, moins = false; if (/^[-−]$/.test(avant) && colle(i) && (i < 2 || !colle(i - 1))) { moins = true; de = i - 1; } else if (avant === "moins" && !/^(au|le|du|de)$/.test(t(i - 2))) { moins = true; de = i - 1; }
    i = poser("montant", de, j, { centimes: Math.round(v * 100), devise, moins, environ: /^(environ|vers|presque|approximativement)$/.test(avant), ...(colles ? { colles } : {}), autre: autre === null ? x.large && !devise ? Math.round(+x.brut.slice(-3) * 100) : null : Math.round(autre * 100), ...(Math.abs(v * 100 - Math.round(v * 100)) > 1e-7 ? { valeur: v } : {}) }); // « 0,0015 » : une quantité, trop fine pour des centimes
  }
  return R;
}

/** Les sommes seulement, en centimes, avec leur place dans la phrase. */
export const montants = (texte) => reperer(texte).filter((x) => x.type === "montant");

/** « 46 euros 30 » devient « 46,30 euros », et « pis » devient « et » : la même phrase, telle que tous les lecteurs la lisent. */
export function droite(phrase) {
  let p = String(phrase ?? ""); if (/(?<!\p{L})pis(?!\p{L})/iu.test(p)) p = p.replace(/(?<!(?:tant|en|au|de)\s+)(?<!\p{L})pis(?=\s+\S)/giu, "et"); if (!/\d\s*(?:€|euros?|balles?|piass?es?|dollars?|\$)\s+\d\d(?!\s*[/%])/iu.test(p)) return p;
  for (const x of montants(p).reverse()) { const m = /^(\d+)\s*(?:€|euros?|balles?|piass?es?|dollars?|\$)\s+(\d\d)$/iu.exec(x.texte); if (m && x.centimes === +m[1] * 100 + +m[2]) p = `${p.slice(0, x.debut)}${m[1]},${m[2]} euros${p.slice(x.fin)}`; } return p;
}

// --- un nombre abîmé : « 12..5 », « 7 00 », « 70O », « ,50 ». Jamais deviné : on le fait redire. -----------------------------------------
const EUROS = "(?=\\s*(?:€|euros?(?!\\p{L})))", BLANC = "[ \\u00a0\\u202f]";
const JUSTE = [/^\d+(?:[.,]\d+)?$/, /^[1-9]\d{0,2}([.,])\d{3}(?:\1\d{3})*$/, /^[1-9]\d{0,2}(?:\.\d{3})+,\d{1,2}$/, /^\d{1,2}\.\d{1,2}\.(?:\d\d|\d{4})$/, /^0\d(?:\.\d\d)+$/]; // 12,50 ; 1.200 ; 1.200,50 ; une date ; un téléphone
const COLLES = [new RegExp(`\\d+(?:[.,]\\d+)?[-−–+_*'’;:]+(?:\\d+(?:[.,]\\d+)?)?${EUROS}`, "giu"), /(?<![\p{L}\d.,])\d+(?:[.,]\d+)?o[o\d]*(?![\p{L}\d])/giu, /(?<![\p{L}\d.,])o[.,]\d+/giu];
/** Le premier nombre qu'on ne peut pas lire sans deviner : { texte, avant, apres }, ou null. */
export function abime(texte) {
  const s = String(texte ?? ""), L = [], garder = (i, t) => L.push({ i, t });
  for (const m of s.matchAll(/[.,]*\d[\d.,]*/g)) {
    const euros = new RegExp(`^${EUROS}`, "iu").test(s.slice(m.index + m[0].length)), fin = /[.,]*$/.exec(m[0])[0], tete = /^[.,]*/.exec(m[0])[0], coeur = m[0].slice(tete.length, m[0].length - fin.length);
    if (tete && (m.index === 0 || /\s/.test(s[m.index - 1]))) garder(m.index, tete + coeur); else if (!JUSTE.some((re) => re.test(coeur)) || (fin.length > 1 && euros) || (euros && /[.,]\d{4,}$/.test(coeur) && !/(?:^|\s)(?:[àa]|cours|prix|d[eu]|vau[tx]|valent)\s+$/i.test(s.slice(0, m.index)))) garder(m.index + tete.length, fin.length > 1 && euros ? coeur + fin : coeur);
  }
  for (const m of s.matchAll(new RegExp(`(?<![\\p{L}\\d.,/-])\\d[\\d.,]*(?:${BLANC}\\d[\\d.,]*)+`, "gu"))) { // « 7 00 », « 0 002 », « 1 2000 »
    const G = m[0].replace(/[.,]+$/, "").split(/\s/); if (/(?:^|\s)(?:le|du|au|les)\s+$/i.test(s.slice(0, m.index)) || (/^0\d$/.test(G[0]) && G.every((g) => /^\d\d$/.test(g)))) continue;
    if (G.slice(1).some((g) => /^0\d?$/.test(g)) || G[0] === "0" || (/^\d{1,3}$/.test(G[0]) && /^\d{4,}$/.test(G[1]))) garder(m.index, m[0].replace(/[.,]+$/, ""));
  }
  for (const re of COLLES) for (const m of s.matchAll(re)) garder(m.index, m[0].trimEnd());
  const x = L.sort((a, b) => a.i - b.i || b.t.length - a.t.length)[0]; return x ? { texte: x.t, avant: s.slice(0, x.i), apres: s.slice(x.i + x.t.length) } : null;
}
const BOUCHE = /^(?:c|est|ete|etait|non|oui|euh|pardon|plutot|alors|en|fait|je|j|ai|voulais|veux|dire|dit|dis|disais|d|accord|exactement|juste|euros?|eur)$/;
/** « 12,50 », dit après la question : la phrase d'avant, avec ce nombre à la place. null si la personne parle d'autre chose. */
export function completer(n, reponse) {
  if (n.jour) return completerJour(n, reponse); const L = abime(reponse) ? [] : reperer(reponse).filter((x) => ["montant", "nombre", "taux"].includes(x.type)); if (L.length !== 1) return null; const x = L[0], autour = sans(`${reponse.slice(0, x.debut)} ${reponse.slice(x.fin)}`);
  if (autour.split(/[^a-z0-9]+/).some((w) => w && !BOUCHE.test(w))) return null;
  const mot = (t) => (DEVISE.test(t) ? "€" : t), suite = mot(sans(/^\s*(€|\p{L}+|%)/u.exec(n.apres)?.[1] ?? "")), bout = /\s*(€|\p{L}+|%)$/u.exec(x.texte), dit = bout && suite && mot(sans(bout[1])) === suite && /\S/.test(x.texte.slice(0, bout.index)) ? x.texte.slice(0, bout.index) : x.texte;
  return `${n.avant}${dit}${n.apres}`;
}
// « Le 28 », « 28 février », « le 1er mars » ou « 28 » tout court, après « le 31 février n'existe pas ».
function completerJour(n, reponse) {
  const nue = /^\s*(\d{1,2})\s*[.!]?\s*$/.exec(reponse), L = reperer(nue ? `le ${nue[1]}` : reponse).filter((x) => x.type === "jour"); if (L.length !== 1) return null; const x = L[0], autour = nue ? "" : sans(`${reponse.slice(0, x.debut)} ${reponse.slice(x.fin)}`).replace(/\b(?:le|du|au|plutot|c|etait|est|non|euh|pardon)\b/g, " "); if (/[a-z0-9]/.test(autour)) return null;
  const mois = x.mois ?? (/[a-zéû]{3}/i.test(n.texte) ? MOIS.findIndex((m) => sans(n.texte).includes(m)) + 1 : 0), jour = x.jour === 1 ? "1er" : x.jour, lie = /(?:^|\s)(?:le|du|au)\s*$/i.test(n.avant) ? "" : "le "; return `${n.avant}${lie}${jour}${mois ? ` ${MOIS[mois - 1]}` : ""}${n.apres}`;
}
/** « 12..6 » et rien d'autre : la question d'avant reste ouverte. */
export const rienQue = (n) => !sans(`${n.avant} ${n.apres}`).split(/[^a-z0-9]+/).some((w) => w && !BOUCHE.test(w));
export const redis = (n) => `Je ne suis pas sûre d’avoir bien lu « ${n.texte} ».`;
