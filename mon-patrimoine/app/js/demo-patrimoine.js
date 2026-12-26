// Le patrimoine de la démo : un foyer, des prix et des dates inventés, mais des calculs vrais. Ne dépend ni d'etat.js ni d'ui.js.
import { soldesDuJour } from "./calculs/budget.js";
const JOUR = 864e5, dd = (n) => String(n).padStart(2, "0"), iso = (d) => `${d.getFullYear()}-${dd(d.getMonth() + 1)}-${dd(d.getDate())}`;

export function patrimoineExemple(e, id, jour = new Date()) {
  const fin = new Date(jour.getFullYear(), jour.getMonth(), jour.getDate(), 12), il_y_a = (n) => new Date(fin - n * JOUR);
  // Un prix qui finit pile sur sa valeur du jour : une pente, et des vagues longues et courtes. Toujours la même courbe.
  const cours = (final, pente, force, phase) => { const f = (n) => Math.exp(-(pente * n) / 365) * (1 + force * (0.5 * Math.sin(n / 151 + phase) + 0.26 * Math.sin(n / 47 + phase * 2.3) + 0.15 * Math.sin(n / 13 + phase * 4.1) + 0.09 * Math.sin(n / 3.1 + phase * 7.7))), un = f(0); return (n) => (n <= 0 ? final : +((final * f(n)) / un).toPrecision(5)); };
  // Les jours où le prix a été relevé : chaque jour depuis six semaines, chaque semaine depuis un an, chaque mois avant.
  const releves = (depuis) => [...Array(Math.max(0, depuis) + 1).keys()].reverse().filter((n) => n <= 42 || (n <= 400 && n % 7 === 0) || n % 30 === 0 || n === depuis);
  const suivi = (f, depuis) => releves(depuis).map((n) => [iso(il_y_a(n)), f(n)]), maj = iso(fin);
  const ligne = (classe, nom, x) => ({ id: id(), classe, nom, enveloppe: null, plateforme: "", quantite: null, prix: null, prixAchat: null, valeur: null, cout: null, maj, ...x });
  // Une ligne avec des parts : m = [jours en arrière, type, quantité, montant pour un revenu ou des frais].
  const parts = (classe, nom, f, m, x) => {
    let q = 0, cout = 0; const ops = m.map(([n, t, k, montant]) => {
      if (t === "revenu" || t === "frais") return { id: id(), d: iso(il_y_a(n)), t, q: null, prix: null, montant };
      const prix = f(n), total = Math.round(k * prix); if (t === "achat") { q += k; cout += total; } else { cout -= Math.round((cout * k) / q); q -= k; } q = +q.toFixed(8); return { id: id(), d: iso(il_y_a(n)), t, q: k, prix, montant: total };
    });
    return ligne(classe, nom, { quantite: q, prix: f(0), prixAchat: cout / q, ops, suivi: suivi(f, m[0][0]), ...x });
  };
  // Une ligne sans parts : des versements et des intérêts, le dernier montant tombe sur leur somme.
  const contrat = (classe, nom, m, x) => { const ops = m.map(([n, t, montant]) => ({ id: id(), d: iso(il_y_a(n)), t, q: null, prix: null, montant })), s = (T, n = -1) => m.filter(([k, t]) => T.includes(t) && k >= n).reduce((t, [, , v]) => t + v, 0); return ligne(classe, nom, { valeur: s(["achat", "revenu"]), cout: s(["achat"]), ops, suivi: releves(m[0][0]).map((n) => [iso(il_y_a(n)), s(["achat", "revenu"], n)]), ...x }); };
  const banque = "Banque Exemple", courtier = "Courtier Exemple";
  const monde = cours(612, 0.085, 0.13, 0.6), emergents = cours(2480, 0.015, 0.2, 2.4), sante = cours(4130, -0.03, 0.14, 4.2), climat = cours(1286, 0.05, 0.12, 1.2), bitcoin = cours(6240000, 0.3, 0.34, 1.1), ether = cours(214000, 0.02, 0.34, 4.6);
  e.actifs = [
    contrat("livret-a", "Livret A", [[1040, "achat", 400000], [720, "revenu", 9200], [560, "achat", 100000], [357, "revenu", 11300], [90, "achat", 30000]], { plateforme: banque }),
    contrat("ldds", "LDDS", [[820, "achat", 150000], [357, "revenu", 2600], [120, "achat", 20000]], { plateforme: banque }),
    contrat("fonds-euros", "Fonds euros", [[1460, "achat", 300000], [1090, "revenu", 7400], [900, "achat", 100000], [725, "revenu", 10900], [500, "achat", 100000], [357, "revenu", 13600]], { enveloppe: "assurance-vie", plateforme: "Assureur Exemple" }),
    parts("etf", "ETF Monde", monde, [[1180, "achat", 260], [1000, "achat", 220], [820, "achat", 200], [640, "achat", 180], [460, "achat", 170], [280, "achat", 150], [190, "vente", 120], [100, "achat", 140], [22, "achat", 60]], { enveloppe: "pea", plateforme: courtier }),
    parts("etf", "ETF marchés émergents", emergents, [[640, "achat", 30], [300, "achat", 18], [70, "achat", 12]], { enveloppe: "pea", plateforme: courtier, divPart: 0 }),
    parts("action", "Action Santé Exemple", sante, [[520, "achat", 14], [240, "achat", 8], [160, "revenu", null, 1900]], { enveloppe: "cto", plateforme: courtier, divPart: 90 }),
    parts("fonds", "Fonds climat", climat, [[700, "achat", 40], [210, "achat", 15]], { enveloppe: "assurance-vie", plateforme: "Assureur Exemple" }),
    ligne("scpi", "SCPI diversifiée", { valeur: 300000, cout: 300000, depuis: iso(il_y_a(800)), suivi: suivi(() => 300000, 800), enveloppe: "scpi", divAn: 13500 }),
    parts("bitcoin", "Bitcoin", bitcoin, [[900, "achat", 0.012], [610, "achat", 0.006], [130, "vente", 0.005]], { enveloppe: "crypto", plateforme: "Plateforme Exemple" }),
    parts("ethereum", "Ethereum", ether, [[420, "achat", 0.09]], { enveloppe: "crypto", plateforme: "Plateforme Exemple" }),
    ligne("voiture", "Voiture", { valeur: 750000, cout: 1190000, depuis: iso(il_y_a(1000)), suivi: [[iso(il_y_a(1000)), 1190000], [iso(il_y_a(640)), 960000], [iso(il_y_a(300)), 830000], [iso(il_y_a(220)), 810000], [iso(il_y_a(150)), 790000], [iso(il_y_a(90)), 775000], [iso(il_y_a(45)), 760000], [iso(il_y_a(12)), 752000], [maj, 750000]] }),
    ligne("credit-auto", "Crédit auto", { valeur: 310000, mensualite: 14500, taux: 4.2, plateforme: banque }),
  ];
  // La photo du total, reconstruite à partir des mêmes achats et des mêmes prix. comptes : l'argent sur les comptes du mois, le même qu'aujourd'hui.
  const vaut = (a, n) => { const d = iso(il_y_a(n)), p = (a.suivi || []).filter(([x]) => x <= d).pop(); if (!p) return 0; if (!(a.quantite > 0)) return p[1]; return Math.round((a.ops || []).filter((o) => o.d <= d && o.q).reduce((t, o) => t + (o.t === "achat" ? o.q : -o.q), 0) * p[1]); };
  const m = e.mois?.[e.courant], comptes = m ? Object.values(soldesDuJour(m, { personnes: e.personnes })).reduce((t, v) => t + v, 0) : 0;
  e.histo = releves(990).filter((n) => n).map((n) => { const brut = e.actifs.filter((a) => a.classe !== "credit-auto").reduce((t, a) => t + vaut(a, n), 0); return { d: iso(il_y_a(n)), brut, net: brut - 310000 - Math.round((n / 30.4) * 13200), comptes }; });
}
