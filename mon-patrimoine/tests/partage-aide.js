// Une fausse base partagée, comme celle de la page dans Claude : des réponses en retard, des coupures, et chaque appareil qui voit les écritures des autres.
export function fausseBase({ delai = 2 } = {}) {
  const D = new Map(), ecoutes = new Set(), j = { ecrits: 0, lus: 0 };
  const attendre = () => new Promise((ok) => setTimeout(ok, Math.random() * delai));
  const doc = (id, x, m = {}) => ({ id, exists: x !== undefined, data: () => (x === undefined ? undefined : JSON.parse(x)), metadata: { fromCache: false, hasPendingWrites: false, ...m } });
  const photo = (m) => ({ docs: [...D].map(([id, x]) => doc(id, x)), metadata: { fromCache: false, hasPendingWrites: false, ...m } });
  const prevenir = () => { for (const e of ecoutes) { const s = photo(); setTimeout(() => { if (!e.coupe() && ecoutes.has(e)) e.f(s); }, Math.random() * delai * 2); } };
  /** Ce que voit un appareil. reseau.coupe : plus rien ne passe. */
  const collection = (reseau = { coupe: false }) => {
    const passe = async () => { await attendre(); if (reseau.coupe) throw { code: "unavailable" }; if (reseau.refus) throw { code: reseau.refus }; };
    return {
      doc: (id) => ({ id,
        get: async () => { j.lus++; await attendre(); return reseau.coupe ? doc(id, D.get(id), { fromCache: true }) : doc(id, D.get(id)); },
        set: async (x) => { await passe(); const t = JSON.stringify(x); if (Buffer.byteLength(t) > 256 * 1024) throw { code: "invalid_argument" }; D.set(id, t); j.ecrits++; prevenir(); await attendre(); } }),
      get: async () => { await attendre(); return photo(reseau.coupe ? { fromCache: true } : {}); },
      onSnapshot: (f) => { const e = { f, coupe: () => reseau.coupe }; ecoutes.add(e); setTimeout(() => (reseau.coupe ? f(photo({ fromCache: true })) : f(photo())), Math.random() * delai); return () => ecoutes.delete(e); },
    };
  };
  return { D, j, collection, reveiller: prevenir };
}
