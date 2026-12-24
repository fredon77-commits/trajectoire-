// Aider à choisir un mot de passe : il ne protège que s'il ne se devine pas. Module pur, rien n'est gardé ni envoyé.
export const MINI = 8, MAXI = 200;
/** Deux claviers n'écrivent pas toujours « é » pareil : une seule forme, sinon le bon mot de passe serait refusé. */
export const normaliser = (m) => String(m ?? "").normalize("NFKC");
const CONNUS = "password motdepasse passe azerty azertyuiop qwerty qwertyuiop soleil marseille doudou loulou chouchou bonjour bonsoir coucou jetaime iloveyou amour france paris lyon bretagne nicolas julien thomas camille maman papa famille vacances liberte secret admin administrateur utilisateur welcome bienvenue superman batman pokemon football psg olympique chocolat princesse licorne dragon monkey master sunshine moncap mon cap pepite budget patrimoine argent banque compte epargne internet ordinateur telephone samsung android google facebook instagram janvier fevrier mars avril mai juin juillet aout septembre octobre novembre decembre lundi dimanche printemps automne hiver".split(" ");
const RANGS = ["abcdefghijklmnopqrstuvwxyz", "azertyuiop", "qsdfghjklm", "wxcvbn", "qwertyuiop", "asdfghjkl", "zxcvbnm", "01234567890"];
const plat = (m) => m.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[@4]/g, "a").replace(/3/g, "e").replace(/[1!]/g, "i").replace(/0/g, "o").replace(/[$5]/g, "s").replace(/7/g, "t");
// Une suite (« 1234 », « azer »), une répétition, une année ou un mot très courant ne comptent presque pas.
function utile(m, mots) {
  let p = plat(m), n = [...m].length; const s = m.toLowerCase();
  for (const mot of [...mots.map(plat), ...CONNUS.map(plat)].filter((x) => x.length > 2).sort((a, b) => b.length - a.length)) while (p.includes(mot)) { n -= mot.length - 1.5; p = p.replace(mot, "\u0001"); }
  for (const a of m.match(/(?:19|20)\d\d/g) || []) n -= a.length - 1.5;
  const c = [...s]; for (let i = 1; i < c.length; i++) { const deux = c[i - 1] + c[i]; if (c[i] === c[i - 1] || RANGS.some((r) => r.includes(deux) || r.includes(c[i] + c[i - 1]))) n -= 0.75; }
  const bloc = m.match(/^(.+?)\1+$/)?.[1]; return bloc ? Math.min(n, [...bloc].length + 1) : n;
}
/** @returns {{ok: boolean, niveau: 0|1|2|3, mot: string}} niveau : 0 refusé, 1 correct, 2 bon, 3 très bon. */
export function juger(brut, mots = []) {
  const m = normaliser(brut), l = [...m].length, non = (mot) => ({ ok: false, niveau: 0, mot });
  if (l < MINI) return non(l ? `Encore ${MINI - l} caractère${MINI - l > 1 ? "s" : ""}` : `${MINI} caractères au moins`);
  if (l > MAXI) return non(`${MAXI} caractères au plus`);
  if (m !== m.trim()) return non("Il commence ou finit par une espace : enlève-la");
  if (/^\d+$/.test(m) && l < 12) return non("Seulement des chiffres : ajoute des lettres");
  const familles = [/[a-z]/, /[A-Z]/, /\d/, /[^A-Za-z0-9]/].filter((r) => r.test(m)).length, bits = utile(m, mots.filter(Boolean)) * Math.log2([10, 26, 40, 62, 80][/^\d+$/.test(m) ? 0 : familles]);
  if (bits < 32 || new Set(m).size < 5) return non("Trop facile à deviner : ajoute un ou deux mots");
  return bits < 50 ? { ok: true, niveau: 1, mot: "Correct. Plus long, il sera meilleur" } : bits < 72 ? { ok: true, niveau: 2, mot: "Bon mot de passe" } : { ok: true, niveau: 3, mot: "Très bon mot de passe" };
}
