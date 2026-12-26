// Le micro de Pépite sur le site ouvert dans Claude : c'est claude.ai qui écoute et qui rend du texte (capacité « dictation »). Mon Cap ne reçoit jamais le son.
// Le texte arrive pendant qu'on parle ; un silence, et c'est fini. Absent dans un navigateur qui ne sait pas faire : pas de bouton, et le micro du clavier marche toujours.
const LIMITE = 120000, RIEN = 9000; // deux minutes au plus ; neuf secondes sans un mot, on arrête d'écouter
// Le silence qui veut dire « j'ai fini » : court après une phrase posée, plus long quand un mot reste en l'air (« loyer 600 et… »).
const POSE = 1500, EN_COURS = 2400, SUSPENDU = 4500, EN_L_AIR = /(?:^|\s)(?:et|puis|de|du|des|d['’]|pour|à|au|aux|sur|le|la|les|un|une|mon|ma|mes|c['’]est|euh|heu|avec|plus)\s*[,.…]*$/i;
export function micro(d) {
  let finir = null, pose = false, suivre = null, silence = 0;
  const poser = (quoi, x) => { try { d[quoi]?.(x); } catch { /* pas prévu ici */ } };
  const E = { dit: "", partiel: "" }, texte = () => `${E.dit}${E.partiel && E.dit && !/^\s/.test(E.partiel) ? " " : ""}${E.partiel}`.replace(/\s+/g, " ").trim();
  const attendre = (ms) => { clearTimeout(silence); silence = setTimeout(() => couper(true), ms); };
  const entendu = (ms) => { if (!finir) return; const t = texte(); suivre?.(t); if (t) attendre(EN_L_AIR.test(t) ? SUSPENDU : ms); };
  const brancher = () => {
    if (pose) return; pose = true;
    poser("onPartial", ({ text }) => { const x = String(text || ""); if (x === E.partiel) return; E.partiel = x; if (x) entendu(EN_COURS); });
    poser("onFinal", ({ text }) => { E.partiel = ""; if (!text) return; const x = String(text); E.dit += E.dit && !/^\s/.test(x) ? ` ${x}` : x; entendu(POSE); });
    // Fini parce qu'elle s'est tue ou qu'elle a touché le bouton : ça part. Page cachée, micro coupé, panne : le texte reste dans le champ.
    poser("onState", ({ state, reason }) => { if (state === "listening" && finir && !texte()) attendre(RIEN); if (state === "idle") finir?.(!reason || reason === "stopped" || reason === "viewer_stopped"); });
  };
  return {
    possible: async () => ({ oui: !!d }),
    ecouter: (vers) => new Promise((ok) => {
      E.dit = E.partiel = ""; suivre = vers; let coupee = false; const garde = setTimeout(() => { coupee = true; couper(true); }, LIMITE);
      finir = (fini) => { finir = suivre = null; clearTimeout(garde); clearTimeout(silence); ok({ texte: texte(), fini: fini && !coupee }); };
      brancher(); Promise.resolve(d.start()).catch(() => finir?.(false)); // refus, ou micro occupé : on revient au clavier, sans rien demander de plus
    }),
    arreter: () => couper(true),
  };
  function couper(fini) { clearTimeout(silence); const moi = finir; Promise.resolve(d.stop()).catch(() => {}).then(() => { if (moi && finir === moi) finir(fini); }); } // jamais l'écoute d'après
}
export async function brancherMicro() { try { const d = await globalThis.claude?.use?.("dictation"); if (d) globalThis.dicteeDuSite = micro(d); return !!d; } catch { return false; } }
