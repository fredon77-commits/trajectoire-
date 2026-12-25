// L'oreille de Pépite : la personne parle, le texte arrive. Le son n'est jamais enregistré ni envoyé à Mon Cap.
// Quatre moteurs, une seule porte : le téléphone (greffon Oreille), la dictée du navigateur, celle de claude.ai, et un faux pour les essais.
//
//   possible()                          micro utilisable ici, tout de suite ; suivre(f) prévient quand ça change
//   ecouter({ continu, partiel, phrase, niveau, fin, erreur, silence })   à appeler dans le toucher, sans rien attendre avant
//     fin(raison), toujours une seule fois : "stop" | "silence" | "cest-tout" | "phrase" (si continu: false) | "pause" (appli quittée, appel) | "refus" | "erreur"
//     erreur(code, texte) : "avertir" (accord à demander, voir etat().avertir) | "refus" | "absent" | "reseau" | "occupe" | "panne"
//   arreter({ jeter })                  attend les derniers mots, sauf si jeter
//   etat().secours                     vrai si seul Vosk écoute : il se trompe parfois sur les sommes (« six cents » entendu « cent »), tout doit être relu avant d'être noté
//   accepter(true | false)              la réponse à etat().avertir ; false = seulement ce qui reste sur le téléphone
//   veille({ appel }) / veille(null)    « Hey Pépite », si E.reglages.hey, appli ouverte, déverrouillée, pastille visible
//   surRaccourci(f)                     l'appli vient d'être ouverte par « Parler à Pépite »
import { CONFIG } from "../config.js";
import { E, maj, abonner } from "../etat.js";
import { greffon, natif } from "./natif.js";
import { surVoix, enTrainDeParler, taire, exclusive } from "./voix.js";

const SILENCE = 10000, ECHO = 350, page = globalThis.document;
const S = { pret: false, permis: "ademander", francais: "inconnu", ecoute: false, veille: false };
let I = {}, V = null, T = null, sorti = false, fermeture = null, vu = Promise.resolve(); // I : ce que le téléphone sait faire ; V : la veille ; T : l'écoute en cours ; vu : fin du dernier preparer()

/* --- ce qui se lit dans une phrase, sans micro (testé dans tests/oreille.test.js) --- */
const plat = (t) => String(t ?? "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
/** « … et c'est tout » : la personne a fini. « Ce n'est pas tout » ne compte pas. */
export const finDite = (t) => /(^| )(c est tout|ce sera tout|ca sera tout|j ai (tout )?(fini|termine)|stop|termine)$/.test(plat(t)) && !/(pas|jamais) (fini|termine)$/.test(plat(t));
/** Retire « Hey Pépite » devant une demande. « Pépites de chocolat 5 euros » reste entier. */
export const sansAppel = (t) => String(t ?? "").trim().replace(/^(?:h?[eé]y?|eh|ok|okay|dis|bonjour|salut)[\s,]+p[eé]pites?(?=$|[\s,.!:;?])[\s,.!:;?]*/i, "").trim();

/* --- les mots que la personne va sûrement dire : ils aident le téléphone à bien entendre --- */
const MOTS = "Pépite,mes charges fixes,mes revenus du mois,mes dépenses prévues,mon loyer,ma box,mon téléphone,mon électricité,mon assurance,ma mutuelle,mon crédit,mon abonnement,mes impôts,les courses,le restaurant,l'essence,mon salaire,ma prime,mes allocations,le compte joint,mon compte courant,mon livret,mon matelas,virement,euros,centimes,combien il me reste,ajoute,enlève,remplace,annule,c'est tout,oui,non".split(",");
const DITS = "remplis moi mes charges fixes|remplis mes revenus du mois|remplis mes dépenses attendues|remplis mes dépenses prévues|ajoute une charge|ajoute une dépense|ajoute un revenu|ajoute un compte|mets mon loyer à|mets ma box à|change le montant|enlève la box|supprime l'électricité|non c'est|combien il me reste ce mois ci|combien j'ai dépensé en courses|qu'est ce qui passe encore cette semaine|j'ai payé|j'ai reçu mon salaire|sur le compte joint|sur mon compte courant|le livret a|loyer|box|internet|téléphone|électricité|gaz|eau|assurance voiture|assurance habitation|mutuelle|crédit|impôts|cantine|transport|courses|restaurant|essence|santé|vêtements|loisirs|cadeaux|épargne|salaire|prime|allocations|aide au logement|pension|chômage|retraite|remboursement|euros|euro|centimes|virgule|et|le premier|le|du mois|oui|non|annule|c'est tout|c'est bon|montre moi|ouvre|génère mon mois|un virement|valide";
const UN = "zéro un deux trois quatre cinq six sept huit neuf dix onze douze treize quatorze quinze seize dix-sept dix-huit dix-neuf".split(" "), DIX = ["", "", "vingt", "trente", "quarante", "cinquante", "soixante", "soixante", "quatre vingt", "quatre vingt"];
const petit = (n) => { if (n < 20) return UN[n]; const d = Math.floor(n / 10), r = n - 10 * d + (d === 7 || d === 9 ? 10 : 0); return `${DIX[d]}${r ? `${(r === 1 || r === 11) && d < 8 ? " et " : " "}${UN[r]}` : d === 8 ? "s" : ""}`; };
/** Les montants comme on les dit : sans eux, Vosk perd les centaines (« six cents » devient « cents »). */
const SOMMES = () => { const L = []; for (let n = 0; n < 100; n++) L.push(petit(n), `${petit(n)} euros`, `virgule ${petit(n)}`, `cent ${petit(n)} euros`, `mille ${petit(n)} euros`); for (let c = 1; c < 10; c++) { const d = c > 1 ? `${UN[c]} cent` : "cent"; L.push(`${d}${c > 1 ? "s" : ""} euros`, `mille ${d}${c > 1 ? "s" : ""} euros`, `${UN[c]} mille euros`); for (let n = 5; n < 100; n += 5) L.push(`${d} ${petit(n)} euros`, `mille ${d} ${petit(n)} euros`); } return L; };
/** Les noms choisis par la personne. Donnés seulement à un moteur qui reste sur le téléphone. */
const miens = () => { const m = E.mois?.[E.courant]; return m ? [...new Set([m.comptes, m.charges, m.depenses, m.revenus].flatMap((L) => (L || []).map((x) => x?.nom)).concat((E.personnes || []).map((p) => p?.nom)).filter((n) => typeof n === "string" && n.trim()).map((n) => n.trim().slice(0, 40)))].slice(0, 80) : []; };
const indices = (local) => [...(local ? miens() : []), ...MOTS].slice(0, 100);
export const grammaire = () => [...new Set([...DITS.split("|"), ...SOMMES(), ...miens()].map((x) => x.toLowerCase().replace(/’/g, "'").replace(/[^\p{L}' ]+/gu, " ").replace(/\s+/g, " ").trim()).filter(Boolean)), "[unk]"];

const TEXTES = {
  refus: "Le micro est fermé pour Mon Cap. Tu peux l’ouvrir dans les réglages de ton téléphone, ou taper ta demande.",
  avertir: "Avant de t’écouter, il me faut ton accord.", absent: "Le micro n’est pas disponible ici. Tape ta demande, je m’en occupe.",
  reseau: "Je n’ai pas de réseau pour t’écouter. Tape ta demande, ça marche sans Internet.", occupe: "Le micro est déjà pris par une autre application. Réessaie dans un instant.",
  panne: "Je n’ai pas réussi à t’écouter. Réessaie, ou tape ta demande.",
};
const AVERTIR = {
  telephone: "Pour t’écouter, je me sers de la reconnaissance vocale de ton téléphone. Elle peut envoyer ta voix à son service en ligne, souvent celui de Google. Mon Cap n’enregistre rien.",
  navigateur: "Pour t’écouter, je me sers de la dictée de ton navigateur. Elle peut envoyer ta voix à son éditeur, souvent Google. Mon Cap n’enregistre rien.",
  claude: "Dans cette page d’essai, c’est Claude, en ligne, qui transforme ta voix en texte. Mon Cap n’enregistre rien.",
};

/* --- les moteurs : { nom, local, geste, ouvrir(options, vers), fermer(jeter) } --- */
const O = () => greffon("Oreille");
let numero = 0, vers = null, branche = false;
function brancher() {
  if (branche || !O()) return; branche = true;
  const sur = (nom, f) => O().addListener(nom, f)?.catch?.(() => {});
  const mien = (f) => (d) => { if (vers && d?.n === vers.n) f(vers.r, d); };
  sur("partiel", mien((r, d) => r.partiel(d.texte))); sur("phrase", mien((r, d) => r.phrase(d.texte))); sur("niveau", mien((r, d) => r.niveau(d.v)));
  sur("fini", mien((r, d) => r.fini(d.raison))); sur("erreur", mien((r, d) => r.erreur(d.code)));
  O().arreter({ jeter: true })?.catch?.(() => {}); // la page vient de se recharger : aucune ancienne écoute ne doit rester ouverte
  sur("appel", () => { S.veille = false; appele(); }); sur("veilleFinie", () => { S.veille = false; dire(); });
}
// Sur le téléphone : d'abord la reconnaissance qui reste dessus, puis la reconnaissance habituelle si la personne est d'accord, puis Vosk avec les mots de l'appli.
const accordDe = (nom) => E.reglages.voixEnLigne === nom, refuse = () => E.reglages.voixEnLigne === "non";
const mode = () => (I.local ? "local" : I.service && !(refuse() && I.vosk) ? "service" : I.vosk ? "vosk" : null);
const telephone = {
  nom: "telephone", get local() { return ["local", "vosk"].includes(mode()); },
  async ouvrir(o, r) {
    if (S.permis !== "oui" && !(await autoriser())) throw { code: "refus" };
    const n = ++numero, m = mode(); vers = { n, r }; brancher();
    await O().ecouter({ n, mode: m, continu: o.continu, mots: m === "vosk" ? grammaire() : indices(m === "local") });
  },
  async fermer(jeter) { await O().arreter({ jeter: !!jeter }); },
};
const duNavigateur = (R) => {
  let x = null; const android = /Android/i.test(globalThis.navigator?.userAgent || "");
  const CODES = { "not-allowed": "refus", "service-not-allowed": "absent", "audio-capture": "occupe", network: "reseau", "language-not-supported": "absent", "no-speech": "", aborted: "" };
  return {
    nom: "navigateur", local: false,
    ouvrir(o, r) {
      const moi = x = new R(); let ouvert = false, code = null;
      Object.assign(moi, { lang: "fr-FR", interimResults: true, continuous: !!o.continu && !android });
      // Chrome Android annonce des phrases « finies » de confiance nulle qui ne le sont pas : on les garde comme provisoires.
      moi.onresult = (e) => { let p = ""; for (let i = e.resultIndex; i < e.results.length; i++) { const s = e.results[i], t = s[0].transcript; if (s.isFinal && !(android && s[0].confidence === 0)) r.phrase(t); else p += t; } if (p) r.partiel(p); };
      moi.onerror = (e) => { code = CODES[e.error] ?? "panne"; };
      return new Promise((ok, ko) => {
        moi.onstart = () => { ouvert = true; ok(); };
        moi.onend = () => { if (x === moi) x = null; moi.finie?.(); if (!ouvert) ko({ code: code || "panne" }); else if (code) r.erreur(code); else r.fini(); };
        try { moi.start(); } catch { ko({ code: "panne" }); }
      });
    },
    fermer(jeter) { const moi = x; if (!moi) return Promise.resolve(); return new Promise((ok) => { moi.finie = ok; setTimeout(ok, 1200); try { if (jeter) moi.abort(); else moi.stop(); } catch { ok(); } }); },
  };
};
const deClaude = (d) => {
  let r = null; const CODES = { not_granted: "refus", unavailable: "absent", rate_limited: "occupe", dismissed: "ferme", stopped: "ferme" }, FINS = { hidden: "pause", viewer_stopped: "stop", time_limit: "stop" };
  d.onPartial(({ text }) => r?.partiel(text)); d.onFinal(({ text }) => r?.phrase(text));
  d.onState(({ state, reason }) => { if (state !== "idle" || !r?.pret) return; const moi = r; r = null; if (FINS[reason] || reason === "stopped") moi.fini(FINS[reason] || "stop"); else moi.erreur(CODES[reason] || "panne"); });
  return {
    nom: "claude", local: false, geste: true, // ne peut s'ouvrir que dans un toucher : on ne le referme pas pendant que Pépite parle, on l'ignore
    ouvrir(o, vers) { const moi = r = vers; return d.start({ language: "fr" }).then(() => { moi.pret = true; }, (e) => { if (r === moi) r = null; throw { code: CODES[e?.code] || "panne" }; }); },
    fermer: () => d.stop(),
  };
};
let web = null;
const moteur = () => (!CONFIG.vocal ? null : natif() ? (O() && mode() ? telephone : null) : globalThis.fauxOreille || web); // fauxOreille : posé par les essais seulement, jamais lu dans l'appli Android

/** Regarde ce que cet appareil sait faire. Lancé tout seul au chargement, et à chaque retour dans l'appli. */
export async function preparer() {
  if (CONFIG.vocal) try {
    if (natif()) {
      if (O()) { brancher(); I = await O().etat(); S.francais = I.francais || "inconnu"; S.permis = { oui: "oui", ademander: "ademander" }[I.permis] || "non"; }
    } else if (globalThis.fauxOreille) { S.permis = globalThis.fauxOreille.permis || "ademander"; } else if (globalThis.claude?.use) {
      if (!web) { const d = await globalThis.claude.use("dictation").catch(() => null); if (d) web = deClaude(d); }
    } else {
      const R = globalThis.SpeechRecognition || globalThis.webkitSpeechRecognition; if (R) {
        web ??= duNavigateur(R); // ne pas appeler R.available() : dans certains Chromium il tue la page entière, et rien ne peut l'attraper
        const p = await globalThis.navigator?.permissions?.query?.({ name: "microphone" }).catch(() => null); if (p) { const lu = () => { S.permis = { granted: "oui", denied: "non" }[p.state] || "ademander"; }; lu(); p.onchange = () => { lu(); dire(); }; }
      }
    }
  } catch { /* pas de micro ici : le clavier suffit */ }
  S.pret = true; ajuster(); dire(); return etat();
}

/* --- l'état, pour l'écran --- */
const suiveurs = new Set();
/** Prévient l'écran à chaque changement. Rend de quoi se désabonner. */
export const suivre = (f) => { suiveurs.add(f); return () => suiveurs.delete(f); };
let avant = "";
function dire() {
  const micro = S.ecoute ? "ecoute" : S.veille ? "veille" : "", R = page?.documentElement;
  if (R?.dataset) { if (micro) R.dataset.micro = micro; else delete R.dataset.micro; } // la pastille « micro ouvert » se lit là, en css
  const e = etat(), t = JSON.stringify(e); if (t === avant) return; avant = t; suiveurs.forEach((f) => { try { f(e); } catch { /* l'écran n'est plus là */ } });
}
export const possible = () => !!moteur();
const avertir = () => { const m = moteur(); return m && !m.local && AVERTIR[m.nom] && !accordDe(m.nom) ? AVERTIR[m.nom] : ""; };
export const etat = () => ({ pret: S.pret, possible: possible(), ecoute: S.ecoute, veille: S.veille, permis: S.permis, local: !!moteur()?.local, secours: natif() && mode() === "vosk", avertir: avertir(), hey: CONFIG.vocal && !!(natif() ? I.veille : globalThis.fauxOreille?.veiller), francais: S.francais });
export const permis = async () => { if (!S.pret) await vu; return S.permis; };
/** Réponse à la phrase d'avertissement. Non : seul un moteur qui reste sur le téléphone pourra servir. */
export function accepter(oui) { const m = moteur(); maj(() => { E.reglages.voixEnLigne = oui ? m?.nom ?? null : "non"; }); dire(); return etat(); }
/** Demande le micro. Après un refus, la demande ne revient que si la personne touche un bouton fait pour ça : autoriser({ encore: true }). */
export async function autoriser({ encore = false } = {}) {
  if (S.permis === "oui") return true; if (S.permis === "non" && !encore) return false;
  if (!natif()) { const f = globalThis.fauxOreille; if (f) S.permis = f.autoriser ? await f.autoriser() : "oui"; dire(); return S.permis === "oui"; }
  const bloque = I.permis === "bloque", { permis: p } = await O().autoriser().catch(() => ({})); I.permis = p; S.permis = p === "oui" ? "oui" : "non";
  if (bloque && p !== "oui") O().reglages().catch(() => {}); // Android ne pose plus la question : seul l'écran des réglages peut rouvrir le micro
  ajuster(); dire(); return p === "oui";
}
/** Fait venir le français sur le téléphone, pour que la voix n'en sorte plus. Vrai si le téléphone a accepté la demande. */
export const telecharger = async () => { if (!natif() || S.francais !== "telechargeable") return false; const { ok } = await O().telecharger().catch(() => ({ ok: false })); if (ok) { S.francais = "en-cours"; dire(); } return !!ok; };

/* --- l'écoute --- */
const rappel = (t, nom, ...x) => { try { t[nom]?.(...x); } catch (e) { console.warn("oreille", nom, e); } };
const compter = (t) => { clearTimeout(t.horloge); if (T === t && !t.pause) t.horloge = setTimeout(() => terminer(t, "silence"), t.silence); };
function clore(t, raison) {
  if (T !== t) return; T = null; t.tour++; clearTimeout(t.horloge); clearTimeout(t.reprise); S.ecoute = false; dire(); rappel(t, "fin", raison); setTimeout(ajuster, 800);
}
const fermer = (t, jeter) => { const f = Promise.race([Promise.resolve().then(() => t.m.fermer(jeter)).catch(() => {}), new Promise((ok) => setTimeout(ok, 1500))]); fermeture = f; f.then(() => { if (fermeture === f) fermeture = null; }); return f; };
function rater(t, code) {
  if (T !== t) return;
  if (natif() && code === "langue") { I.local = false; S.francais = "absent"; if (!avertir() && moteur()) return ouvrir(t); code = moteur() ? "avertir" : "absent"; }
  if (natif() && code === "reseau" && I.vosk) { I.service = false; return ouvrir(t); }
  if (code === "refus") S.permis = "non";
  if (code === "ferme") return clore(t, "stop");
  if (code === "absent" && !natif()) web = null;
  rappel(t, "erreur", code, TEXTES[code] || TEXTES.panne); clore(t, code === "refus" ? "refus" : "erreur"); return false;
}
function entendu(t, texte) {
  t.brouillon = ""; const x = sansAppel(texte); compter(t); if (!x) return;
  rappel(t, "partiel", ""); rappel(t, "phrase", x); if (T !== t) return;
  if (finDite(x)) { fermer(t, true); clore(t, "cest-tout"); } else if (!t.continu) { fermer(t, true); clore(t, "phrase"); }
}
/** Laisse arriver les derniers mots, puis rend la main. */
async function terminer(t, raison, jeter = false) {
  if (T !== t || t.fin_) return; t.fin_ = true; clearTimeout(t.horloge); if (!t.pause) await fermer(t, jeter);
  if (T !== t) return; if (!jeter && t.brouillon) { const x = sansAppel(t.brouillon); t.brouillon = ""; if (x) { rappel(t, "partiel", ""); rappel(t, "phrase", x); } }
  clore(t, raison);
}
function ouvrir(t) {
  const n = ++t.tour, m = t.m = moteur(), bon = () => T === t && t.tour === n, debut = Date.now();
  if (!m) return Promise.resolve(rater(t, "absent"));
  const r = {
    partiel: (x) => { if (!bon() || t.sourd) return; t.brouillon = String(x || "").trim(); compter(t); if (t.brouillon) rappel(t, "partiel", sansAppel(t.brouillon)); },
    phrase: (x) => { if (bon() && !t.sourd) entendu(t, x); },
    niveau: (v) => { if (bon() && !t.sourd) rappel(t, "niveau", Math.min(1, Math.max(0, +v || 0))); },
    // Un moteur s'arrête souvent tout seul après une phrase : on garde ce qui était en cours et on rouvre.
    fini: (raison) => { if (!bon() || t.fin_) return; const b = t.brouillon; if (b) { entendu(t, b); if (!bon()) return; } if (raison) return clore(t, raison); t.vite = Date.now() - debut < 500 ? t.vite + 1 : 0; if (t.vite > 4) return rater(t, "panne"); t.reprise = setTimeout(() => { if (bon()) ouvrir(t); }, 60); },
    erreur: (code) => { if (bon() && !t.fin_) rater(t, code); },
  };
  const go = () => { try { return m.ouvrir({ continu: t.continu }, r); } catch { return Promise.reject({ code: "panne" }); } };
  return (fermeture && !m.geste ? fermeture.then(() => (bon() ? go() : null)) : go()).then(() => {
    if (!bon()) { if (!T || (T === t && t.pause)) fermer(t, true); return T === t; }
    S.permis = "oui"; S.ecoute = true; compter(t); dire(); return true;
  }, (e) => (bon() ? rater(t, e?.code || "panne") : false));
}
/** Commence à écouter. Rend une promesse : true si le micro est ouvert. Une nouvelle écoute remplace la précédente. */
export function ecouter(o = {}) {
  if (T) { const v = T; if (!v.pause) fermer(v, true); clore(v, "stop"); }
  const t = T = { partiel: o.partiel, phrase: o.phrase, niveau: o.niveau, fin: o.fin, erreur: o.erreur, continu: o.continu !== false, silence: o.silence || SILENCE, tour: 0, vite: 0, brouillon: "", horloge: 0 };
  if (!moteur()) return Promise.resolve(rater(t, "absent"));
  if (avertir()) return Promise.resolve(rater(t, "avertir"));
  if (S.permis === "non") return Promise.resolve(rater(t, "refus"));
  taire(); if (S.veille) endormir(); return ouvrir(t);
}
/** Arrête d'écouter. Les derniers mots arrivent encore dans phrase(), sauf avec { jeter: true }. */
export const arreter = async ({ jeter = false } = {}) => { if (T) await terminer(T, "stop", jeter); };

// Pépite ne s'écoute pas parler : micro fermé pendant sa voix, rouvert juste après.
surVoix((oui) => {
  const t = T; if (!t) return ajuster();
  if (oui) { clearTimeout(t.reprise); clearTimeout(t.horloge); t.brouillon = ""; if (t.m?.geste && !exclusive()) { t.sourd = true; return; } if (!t.pause) { t.pause = true; t.tour++; fermer(t, true); S.ecoute = false; dire(); } } else t.reprise = setTimeout(() => { if (T !== t) return; if (t.sourd) { t.sourd = false; return compter(t); } if (t.pause) { t.pause = false; ouvrir(t); } }, ECHO);
});

/* --- « Hey Pépite » : seulement appli ouverte à l'écran, déverrouillée, et si la personne l'a voulu --- */
const verrouille = () => !!page?.getElementById?.("verrou");
// Le micro de la veille ne reste jamais ouvert sans que la pastille soit visible : une feuille ouverte doit avoir la sienne, un écran sans en-tête n'en a pas.
const pastilleCachee = () => { if (!page?.querySelector) return false; const F = [...(page.querySelectorAll?.("#feuilles .feuille") || [])].filter((f) => !f.closest(".sort")); return !(F.length ? F[F.length - 1] : page).querySelector(".micro-ouvert"); };
const guet = () => (natif() ? { veiller: () => O().veiller(), finir: () => O().finVeille() } : globalThis.fauxOreille);
function endormir() { S.veille = false; dire(); return Promise.resolve(guet()?.finir?.()).catch(() => {}); }
let enCours = false;
async function ajuster() {
  if (enCours) return; const voulue = !!(V?.appel && E.reglages.hey && etat().hey && S.permis === "oui" && !T && !enTrainDeParler() && !sorti && !verrouille() && !pastilleCachee());
  if (voulue === S.veille) return;
  if (!voulue) return endormir();
  enCours = true; try { await fermeture; if (!T) { await guet().veiller(appele); S.veille = true; } } catch { S.veille = false; } enCours = false; dire(); if (T || sorti || verrouille() || pastilleCachee()) ajuster();
}
function appele() { S.veille = false; dire(); if (V?.appel && !T && !sorti && !verrouille()) rappel(V, "appel"); setTimeout(ajuster, 800); }
/** Dit quoi faire quand on entend « Hey Pépite ». Le micro ne s'ouvre que si le réglage est actif et le micro déjà permis. */
export function veille(o) { V = o?.appel ? o : null; ajuster(); return S.veille; }

/* --- raccourci Android « Parler à Pépite » (appui long sur l'icône) --- */
export function surRaccourci(f) {
  if (!natif() || !O()) return; O().addListener("raccourci", () => { let essais = 200; const go = () => { if (verrouille()) return void (essais-- && setTimeout(go, 300)); f(); }; vu.then(go); })?.catch?.(() => {});
}

if (page?.addEventListener) {
  // Appli quittée : tout s'arrête. Au retour, on relit l'autorisation, qui a pu changer dans les réglages du téléphone.
  page.addEventListener("visibilitychange", () => { sorti = page.hidden; if (sorti) { if (T) { const t = T; if (!t.pause) fermer(t, true); clore(t, "pause"); } if (S.veille) endormir(); } else { vu = preparer(); } });
  if (globalThis.MutationObserver) { const oeil = new MutationObserver(() => { if (V) ajuster(); }); for (const z of [page.body, page.getElementById("app"), page.getElementById("feuilles")]) if (z) oeil.observe(z, { childList: true }); }
}
abonner?.(() => ajuster()); // le réglage « Hey Pépite » vient de changer
if (page) vu = preparer();
