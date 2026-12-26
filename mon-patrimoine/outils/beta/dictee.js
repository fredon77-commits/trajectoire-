// Le micro de Pépite sur le site ouvert dans Claude : c'est claude.ai qui écoute et qui rend du texte (capacité « dictation »). Mon Cap ne reçoit jamais le son.
// Absent dans un navigateur qui ne sait pas faire : pas de bouton, et le micro du clavier marche toujours.
const LONGUEUR = 60000; // au bout d'une minute, on rend ce qui a été compris
export function micro(d) {
  let finir = null, pose = false;
  const poser = (quoi, x) => { try { d[quoi]?.(x); } catch { /* pas prévu ici */ } };
  const E = { dit: [], partiel: "" };
  const brancher = () => {
    if (pose) return; pose = true;
    poser("onPartial", ({ text }) => { E.partiel = String(text || ""); });
    poser("onFinal", ({ text }) => { if (text) E.dit.push(String(text).trim()); E.partiel = ""; });
    poser("onState", ({ state }) => { if (state === "idle") finir?.(); });
  };
  return {
    possible: async () => ({ oui: !!d }),
    ecouter: () => new Promise((ok) => {
      E.dit = []; E.partiel = ""; const garde = setTimeout(() => couper(), LONGUEUR);
      finir = () => { finir = null; clearTimeout(garde); ok({ texte: [...E.dit, E.partiel].filter(Boolean).join(" ") }); };
      brancher(); Promise.resolve(d.start()).catch(() => finir?.()); // refus, ou micro occupé : on revient au clavier, sans rien demander de plus
    }),
    arreter: () => couper(),
  };
  function couper() { Promise.resolve(d.stop()).catch(() => {}).then(() => finir?.()); }
}
export async function brancherMicro() { try { const d = await globalThis.claude?.use?.("dictation"); if (d) globalThis.dicteeDuSite = micro(d); return !!d; } catch { return false; } }
