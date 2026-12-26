// Une fausse boîte Gmail et une fausse API Claude, en mémoire.
// Le script testé est le vrai : a-coller/Code.gs tel que Fred le colle.
import vm from "node:vm";
import { createHash } from "node:crypto";
import { assembler } from "../assembler.mjs";

export const SUPPORT = "contactmonpatrimoine1@gmail.com";
export const FRED = "humain.de.test@example.org";
const MINUTE = 60_000;

export const fiche = (plus = {}) => ({
  categorie: "question", langue: "fr", humain: false, raison_humain: "", confiance: "haute",
  instructions_suspectes: false, resume: "La personne demande comment marche l’appli.",
  reponse: "Bonjour Camille,\n\nLes parcours budget et épargne sont gratuits. Le parcours patrimoine est sur abonnement, à 2,99 € par mois ou 24,99 € par an.\n\nÀ bientôt",
  ...plus,
});

export function monde({ mode = "automatique", proprietes = {}, installe = true } = {}) {
  const m = {
    horloge: Date.parse("2026-12-23T10:00:00Z"),
    props: new Map(), etiquettes: new Map(), fils: [], envoyes: [], brouillons: [], alertes: [],
    appels: [], declencheurs: [], journal: [], attentes: [], ordre: [],
    reponsesApi: [], parDefaut: () => fiche(), quota: 100, verrouPris: false, compteur: 0, avantEnvoi: null,
  };

  const etiquette = (nom) => ({ getName: () => nom });
  class Message {
    constructor(fil, d) { Object.assign(this, { fil, enTetes: {}, brouillon: false, etoile: false, repondreA: "", sujet: "Question", piecesLues: 0 }, d); this.id = `msg${++m.compteur}`; this.date = m.horloge; }
    getId() { return this.id; }
    getFrom() { return this.de; }
    getReplyTo() { return this.repondreA; }
    getSubject() { return this.sujet; }
    getPlainBody() { return this.corps; }
    getDate() { return new Date(this.date); }
    getHeader(nom) { return this.enTetes[nom] ?? ""; }
    getAttachments() { this.piecesLues++; return []; }
    isDraft() { return this.brouillon; }
    isInTrash() { return false; }
    star() { this.etoile = true; return this; }
    reply(corps, options) {
      m.ordre.push("envoi");
      if (m.avantEnvoi) m.avantEnvoi(corps);
      m.envoyes.push({ a: this.repondreA || this.de, corps, options, fil: this.fil });
      this.fil.ajouter({ de: `Mon Cap <${SUPPORT}>`, corps });
      return this;
    }
    createDraftReply(corps, options) {
      m.brouillons.push({ a: this.repondreA || this.de, corps, options, fil: this.fil });
      this.fil.ajouter({ de: `Mon Cap <${SUPPORT}>`, corps, brouillon: true });
      return {};
    }
    replyAll() { throw new Error("replyAll est interdit"); }
    forward() { throw new Error("forward est interdit"); }
  }
  class Fil {
    constructor() { this.id = `fil${++m.compteur}`; this.messages = []; this.noms = new Set(); }
    ajouter(d) { m.horloge += 1000; const msg = new Message(this, d); this.messages.push(msg); return msg; }
    getId() { return this.id; }
    getMessages() { return [...this.messages]; }
    getLastMessageDate() { return new Date(this.messages.at(-1).date); }
    getLabels() { return [...this.noms].map(etiquette); }
    addLabel(e) { this.noms.add(e.getName()); return this; }
    getFirstMessageSubject() { return this.messages[0].sujet; }
  }

  const magasin = {
    getProperty: (c) => m.props.get(c) ?? null,
    getProperties: () => Object.fromEntries(m.props),
    setProperty(c, v) {
      if (typeof v !== "string") throw new Error(`Propriété ${c} : du texte attendu`);
      if (Buffer.byteLength(v) > 9000) throw new Error(`Propriété ${c} trop longue`);
      if (c.startsWith("m_")) m.ordre.push(`marque:${JSON.parse(v).e}`);
      m.props.set(c, v); return magasin;
    },
    deleteProperty(c) { m.props.delete(c); return magasin; },
  };

  const reponseHttp = (code, corps, entetes = {}) => ({
    getResponseCode: () => code, getHeaders: () => entetes,
    getContentText: () => (typeof corps === "string" ? corps : JSON.stringify(corps)),
  });

  class Horloge extends Date {
    constructor(...a) { if (a.length) super(...a); else super(m.horloge); }
    static now() { return m.horloge; }
  }

  const contexte = vm.createContext({
    Date: Horloge,
    console: Object.fromEntries(["log", "warn", "error", "info"].map((n) => [n, (t) => m.journal.push(String(t))])),
    PropertiesService: { getScriptProperties: () => magasin },
    LockService: { getScriptLock: () => ({ tryLock: () => (m.verrouPris ? false : (m.verrouPris = true)), releaseLock: () => { m.verrouPris = false; } }) },
    GmailApp: {
      search: (recherche, debut, max) => { m.recherche = recherche; return [...m.fils].reverse().slice(debut, debut + max); },
      getUserLabelByName: (nom) => m.etiquettes.get(nom) ?? null,
      createLabel: (nom) => { const e = etiquette(nom); m.etiquettes.set(nom, e); return e; },
      sendEmail: () => { throw new Error("GmailApp.sendEmail n’a rien à faire ici"); },
    },
    MailApp: {
      getRemainingDailyQuota: () => m.quota,
      sendEmail: (a, sujet, corps, options) => m.alertes.push({ a, sujet, corps, options }),
    },
    ContentService: { MimeType: { JSON: "json" }, createTextOutput: (t) => ({ setMimeType: () => JSON.parse(t) }) },
    ScriptApp: {
      getProjectTriggers: () => [...m.declencheurs],
      deleteTrigger: (d) => { m.declencheurs = m.declencheurs.filter((x) => x !== d); },
      newTrigger: (fonction) => ({ timeBased: () => ({ everyMinutes: (minutes) => ({ create: () => { const d = { minutes, getHandlerFunction: () => fonction }; m.declencheurs.push(d); return d; } }) }) }),
    },
    Utilities: {
      sleep: (ms) => { m.attentes.push(ms); },
      formatDate: (date, zone, format) => {
        if (zone !== "Europe/Paris" || format !== "yyyy-MM-dd") throw new Error("format inattendu");
        return new Intl.DateTimeFormat("sv-SE", { timeZone: zone }).format(date);
      },
      DigestAlgorithm: { SHA_256: "sha256" },
      computeDigest: (algo, texte) => [...createHash(algo).update(texte).digest()].map((o) => (o > 127 ? o - 256 : o)),
      base64Encode: (octets) => Buffer.from(octets).toString("base64"),
    },
    UrlFetchApp: {
      fetch(url, options) {
        const appel = { url, options, corps: JSON.parse(options.payload) };
        appel.mail = JSON.parse(appel.corps.messages[0].content.match(/<mail_recu>\n(.*)\n<\/mail_recu>/s)[1]);
        m.appels.push(appel);
        const suite = m.reponsesApi.length ? m.reponsesApi.shift() : m.parDefaut;
        const r = typeof suite === "function" ? suite(appel) : suite;
        if (r instanceof Error) throw r;
        if (r.http) return reponseHttp(r.http, r.corps ?? {}, r.entetes);
        const message = r.brut ?? {
          stop_reason: "end_turn", usage: { input_tokens: 4000, output_tokens: 500 },
          content: [{ type: "thinking", thinking: "" }, { type: "text", text: JSON.stringify(r) }],
        };
        return reponseHttp(200, message);
      },
    },
  });
  vm.runInContext(assembler(), contexte, { filename: "a-coller/Code.gs" });
  m.script = contexte;

  if (installe) {
    m.props.set("CLE_CLAUDE", "cle-de-test");
    m.props.set("MAIL_FRED", FRED);
    contexte.installer();
    if (mode === "automatique") contexte.passerEnAutomatique();
  }
  for (const [c, v] of Object.entries(proprietes)) m.props.set(c, v);

  m.recevoir = (d = {}, fil = null) => {
    if (typeof d === "string") d = { corps: d };
    if (!fil) { fil = new Fil(); m.fils.push(fil); }
    // Gmail ajoute lui-même cet en-tête à l’arrivée. Un essai peut le remplacer.
    const enTetes = { "Authentication-Results": "mx.google.com;\r\n       dkim=pass header.i=@example.com header.s=s1;\r\n       spf=pass smtp.mailfrom=example.com;\r\n       dmarc=pass (p=REJECT sp=REJECT dis=NONE) header.from=example.com", ...(d.enTetes || {}) };
    m.dernier = fil.ajouter({ de: "Camille Martin <camille@example.com>", corps: "Bonjour, l’appli est gratuite ?", ...d, enTetes });
    return fil;
  };
  m.passer = (fois = 1) => { let r; for (let i = 0; i < fois; i++) { m.horloge += 5 * MINUTE; r = contexte.relever(); } return r; };
  m.avancer = (ms) => { m.horloge += ms; };
  return m;
}

export const A_TRAITER = "Mon Cap/À traiter par Fred";
export const A_RELIRE = "Mon Cap/Brouillon à relire";
