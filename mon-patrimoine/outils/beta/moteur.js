// Ce qui garde plusieurs appareils pareils, à travers la base privée de la page. Sans écran : partage.js lui donne de quoi lire, écrire et demander.
// Règles : rien ne part tant que la base n'a pas répondu pour de vrai ; ce qui change ailleurs est rejoint, jamais écrasé ; avant chaque envoi, on regarde si quelqu'un d'autre vient d'écrire.
//
// P.col          la collection de la base
// P.lire()       les parts de cet appareil (parts.js), ou null si ce n'est pas le moment (démo, mot de passe)
// P.poser(P, o)  montre et garde ces parts ; o.neuf : l'appareil n'avait rien
// P.libre()      vrai si l'écran peut changer sans gêner (personne n'écrit, aucune feuille ouverte)
// P.base         ce que cet appareil et la base avaient en commun la dernière fois : { part: { rev, v, texte, av } }, ou null
// P.garder(B)    garde cette base sur l'appareil
// P.sale(v)      vrai si la personne a changé quelque chose qui n'est pas encore parti ; avec v, le note
// P.vide(p)      ces parts ne contiennent rien que la personne ait écrit
// P.efface()     la base est vidée, comme la personne l'a demandé sur cet appareil
// P.dire(etat)   debut, ok, envoi, attente, choix, efface, refus, plein, coupe
// P.choc(la, L)  des mois créés à part : l'autre version est à garder de côté
import { texte, couper, enCommun, fondre, relireDocs } from "./parts.js";

const GOMME = "vide"; // ce document dit qu'un appareil a tout effacé : les autres demandent avant d'en faire autant
const nom = () => Math.random().toString(36).slice(2, 10) + Date.now().toString(36);
export function moteur(P, { pause = 900, relance = 2000, rythme = 150, horloge = setTimeout, stop = clearTimeout } = {}) {
  let B = P.base || null, R = null, manque = new Set(), occupe = false, encore = false, essais = 0, minuteur = 0, finir = null, mort = "", effacer = 0, etat = "debut", dernier = 0, vues = 0, doute = false;
  const passe = new Map(), surs = new Set(), parti = [];
  const dire = (e) => { if (e !== etat) { etat = e; P.dire(e); } };
  const plusTard = (ms) => { stop(minuteur); minuteur = horloge(tour, ms); };
  const lu = (t) => (t === null || t === undefined ? undefined : JSON.parse(t)), pleines = (X) => Object.keys(X).filter((k) => k !== GOMME && X[k].texte !== null), communs = (X) => Object.fromEntries(Object.entries(X).map(([k, x]) => [k, { rev: x.rev, v: x.v, texte: x.texte }]));
  const enParts = (X) => Object.fromEntries(Object.keys(X).filter((k) => k !== GOMME).map((k) => [k, lu(X[k]?.texte)]).filter(([, v]) => v !== undefined));
  const memoriser = (k, a) => { if (!a) return; passe.set(`${k}|${a.rev}`, a.texte); if (passe.size > 80) passe.delete(passe.keys().next().value); };
  // av : la version d'avant un envoi tout frais, gardée une minute même si la page se ferme. Un autre appareil a pu écrire au même instant, sans voir le nôtre.
  const noter = (k, x, envoi = 0) => { const a = B[k]; memoriser(k, a); B[k] = { rev: x.rev, v: x.v, texte: x.texte, ...(envoi && a ? { av: { rev: a.rev, texte: a.texte, le: envoi } } : {}) }; };
  const garder = () => { if (mort) return; for (const x of Object.values(B)) if (x.av && Date.now() - x.av.le > 6e4) delete x.av; P.garder(B); };
  for (const [k, x] of Object.entries(B || {})) if (x.av) memoriser(k, x.av);
  const sur = () => { surs.clear(); for (const [k, x] of Object.entries(R)) if (x.rev !== B?.[k]?.rev) surs.add(x.rev); }; // ce que la base vient de confirmer, en réponse à une question
  const recu = (docs) => { const x = relireDocs(docs); R = x.R; manque = x.incomplet; };
  /** La base dit d'elle-même ce qu'elle contient. Une version plus ancienne que celle déjà vue est une nouvelle en retard : à vérifier avant de se croire à jour. */
  const nouvelles = (docs) => { const avant = R; recu(docs); vues++; if (avant && Object.keys(avant).some((k) => avant[k].rev !== R[k]?.rev && avant[k].v >= (R[k]?.v || 0))) doute = true; };
  /** On demande à la base. Si elle a parlé pendant la question, la réponse peut dater d'avant : on garde ce qu'elle vient de dire, et on redemandera. */
  async function relire() {
    const n = vues, s = await P.col.get(); if (s.metadata?.fromCache) throw { code: "unavailable" }; if (n !== vues) return void (doute = true); recu(s.docs); sur(); doute = false;
  }

  /** Une part change dans la base. Rend faux si un autre appareil a écrit entre-temps : il faut d'abord le rejoindre. */
  async function ecrire(k, t) {
    const tete = P.col.doc(k), s = await tete.get(); if (s.metadata?.fromCache) throw { code: "unavailable" };
    const d = s.exists ? s.data() : null, v = Math.max(+d?.v || 0, B[k]?.v || 0) + 1, avant = d ? [d.rev, ...(Array.isArray(d.avant) ? d.avant : [])].slice(0, 100) : []; if (d && d.rev !== B[k]?.rev) { await relire(); return false; }
    const L = couper(t ?? "null"), rev = nom(), cote = d?.s === "a" ? "b" : "a", le = Date.now(), n = vues;
    for (let i = 1; i < L.length; i++) await P.col.doc(`${k}~${cote}${i}`).set({ rev, t: L[i] }); // la tête part en dernier : jusque-là, l'ancienne version reste lisible en entier
    await tete.set({ rev, v, avant, n: L.length, s: cote, t: L[0], le, par: P.qui || "" }); noter(k, { rev, v, texte: t }, le); dernier = le;
    if (n === vues) { if (R) R[k] = { rev, v, avant, texte: t, le, par: P.qui || "" }; } else if (R[k]?.rev !== rev) doute = true; // la base a parlé pendant l'envoi : ce qu'elle a dit reste, un autre appareil a pu écrire juste après
    return true;
  }
  const changees = (L) => [...new Set([...Object.keys(L), ...pleines(B)])].filter((k) => !manque.has(k)).map((k) => [k, k in L ? texte(L[k]) : null]).filter(([k, t]) => t !== (B[k]?.texte ?? null));

  async function pas() {
    if (effacer) { dire("envoi"); B ||= {}; if (B[GOMME]?.texte !== String(effacer)) { if (R[GOMME]) B[GOMME] = communs(R)[GOMME]; if (!(await ecrire(GOMME, String(effacer)))) return true; } for (const k of pleines(R).filter((x) => R[x].le <= effacer)) { B[k] = communs(R)[k]; if (!(await ecrire(k, null))) return true; } effacer = 0; P.sale(false); garder(); P.efface?.(); }
    const L = P.lire(); if (!L) return void dire("pause");
    if (!B) { // la première fois sur cet appareil
      const la = enParts(R), rien = !pleines(R).length; if (manque.size) return;
      if (rien) { B = communs(R); garder(); }
      else if (P.vide(L)) { if (!P.libre(true)) return void plusTard(700); prendre(); return true; }
      else if (texte(la) === texte(L)) { B = communs(R); garder(); }
      else return void dire("choix");
    }
    if (R[GOMME] && R[GOMME].rev !== B[GOMME]?.rev) { if (!P.vide(L)) return void dire("efface"); B[GOMME] = communs(R)[GOMME]; }
    // Un numéro qui n'avance pas : une réponse en retard, ou deux appareils qui ont écrit ensemble. On redemande laquelle est restée.
    const neuves = Object.keys(R).filter((k) => k !== GOMME && R[k].rev !== B[k]?.rev);
    if (neuves.some((k) => B[k] && R[k].v <= B[k].v && !surs.has(R[k].rev))) { await relire(); return true; }
    if (neuves.length) {
      if (!P.libre()) return void plusTard(700);
      // Le point de départ commun : notre dernière version, si celle de la base en descend. Sinon deux appareils ont écrit au même instant : on remonte à la dernière que les deux connaissent.
      const commun = enParts(B); let croise = false; for (const k of neuves) { if (!B[k] || R[k].avant.includes(B[k].rev) || B[k].v < R[k].v - R[k].avant.length) continue; /* fermé depuis longtemps : la liste ne remonte pas si loin, mais elle en descend */ const r = R[k].avant.find((x) => passe.has(`${k}|${x}`)), v = r && passe.get(`${k}|${r}`); croise = true; if (v === undefined) { const x = lu(R[k].texte); if (x === undefined) croise = false; else if (k in L) commun[k] = enCommun(x, L[k]); } else { if (v === null) delete commun[k]; else commun[k] = JSON.parse(v); } }
      const la = { ...commun }; for (const k of neuves) { const v = lu(R[k].texte); if (v === undefined) delete la[k]; else la[k] = v; }
      let sortie, choc = []; if (P.sale() || croise) { ({ P: sortie, choc } = fondre(la, commun, L)); P.sale(true); } /* ce qui vient d'être sauvé n'est pas encore reparti */ else { sortie = { ...L }; for (const k of neuves) if (k in la) sortie[k] = la[k]; else delete sortie[k]; }
      for (const k of neuves) { surs.delete(R[k].rev); noter(k, R[k]); } if (choc.length) P.choc?.(la, sortie); P.poser(sortie, {}); garder(); return true;
    }
    const aFaire = P.vide(L) && !pleines(B).length ? [] : changees(L); if (!aFaire.length) { if (doute) { await relire(); return true; } P.sale(false); return void dire("ok"); }
    const t = Date.now(); while (parti.length && t - parti[0] > 6e4) parti.shift(); if (parti.length > rythme) { dire("attente"); return void plusTard(3e4); } // deux appareils qui se répondraient sans fin : on souffle
    dire("envoi"); for (const [k, v] of aFaire) { parti.push(t); if (!(await ecrire(k, v))) return true; garder(); } return true;
  }
  async function tour() {
    if (mort || !R) return; if (occupe) { encore = true; return; } occupe = true; stop(minuteur);
    try { let n = 0; do { encore = false; } while ((await pas() || encore) && ++n < 12 && !mort); essais = 0; if (n >= 12) plusTard(1500); }
    catch (e) {
      const c = e?.code; if (["invalid_argument", "transform_error"].includes(c)) { mort = c; dire("refus"); } else if (c === "quota_exceeded") { mort = c; dire("plein"); } else if (["revoked", "not_granted", "capability_disabled", "capability_removed"].includes(c)) { mort = c; dire("coupe"); }
      else { dire("attente"); plusTard(c === "resource_exhausted" ? 3e4 : Math.min(6e4, relance * 2 ** Math.min(5, essais++))); if (!c) console.error("partage", e); }
    } finally { occupe = false; }
  }
  /** Prend la version de la base, telle quelle. */
  function prendre() { const la = enParts(R), avant = P.lire(); B = communs(R); P.sale(false); P.poser(la, { neuf: true, avant }); garder(); }
  function ecouter() {
    finir?.(); const t = horloge(() => { if (!R) dire("attente"); }, 1e4);
    finir = P.col.onSnapshot((s) => { if (s.metadata?.fromCache || s.metadata?.hasPendingWrites) return; stop(t); nouvelles(s.docs); tour(); }, (e) => { stop(t); if (e?.code === "unavailable" || e?.code === "resource_exhausted") { dire("attente"); horloge(ecouter, 8000); } else { mort = e?.code || "coupe"; dire(e?.code === "invalid_argument" ? "refus" : "coupe"); } });
  }
  return {
    ecouter, tour,
    /** Quelque chose a changé ici : envoyé après une courte pause, pour ne pas écrire à chaque lettre. */
    bouge: () => plusTard(pause),
    /** La réponse à « Quelle version garder ? » ou « Effacer ici aussi ? ». ici : cet appareil l'emporte partout. */
    choisir: (ici) => { if (!R) return; if (ici) { B = communs(R); P.sale(true); garder(); } else prendre(); tour(); },
    /** La personne a tout effacé ici, à cette heure-là : la base est vidée aussi. */
    vider: (le = Date.now()) => { effacer = le; B = {}; passe.clear(); if (R) tour(); },
    distant: () => (R ? enParts(R) : null), quand: () => Math.max(dernier, ...Object.values(R || {}).map((x) => x.le), 0), par: () => Object.values(R || {}).sort((a, b) => b.le - a.le)[0]?.par || "", etat: () => etat, arreter: () => { mort = "arret"; finir?.(); stop(minuteur); },
  };
}
