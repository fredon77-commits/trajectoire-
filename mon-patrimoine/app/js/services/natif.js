// Pont vers Android. Dans un navigateur, tout renvoie null et l'appli s'en passe.
const C = () => globalThis.Capacitor;
export const natif = () => !!C()?.isNativePlatform?.();
const cache = {};
export function greffon(nom) {
  if (!natif()) return null;
  try { return (cache[nom] ??= C().Plugins?.[nom] || C().registerPlugin?.(nom) || globalThis.capacitorExports?.registerPlugin?.(nom) || null); } catch { return null; }
}
