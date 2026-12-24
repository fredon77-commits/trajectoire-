// Double authentification, QR code et mots de passe : les calculs, comparés à des valeurs officielles ou relus par un autre chemin.
import { test } from "node:test";
import assert from "node:assert/strict";
import { createHmac } from "node:crypto";
import * as T from "../app/js/services/totp.js";
import { matrice, qr } from "../app/js/services/qr.js";
import { juger, normaliser } from "../app/js/services/motdepasse.js";
const RFC = T.base32(new TextEncoder().encode("12345678901234567890"));

test("TOTP : les vecteurs officiels de la RFC 6238 (SHA-1, 8 chiffres)", async () => {
  for (const [s, attendu] of [[59, "94287082"], [1111111109, "07081804"], [1111111111, "14050471"], [1234567890, "89005924"], [2000000000, "69279037"], [20000000000, "65353130"]]) {
    assert.equal(await T.code(RFC, T.compteurDe(s * 1000), 8), attendu, `à ${s} s`); assert.equal(await T.code(RFC, T.compteurDe(s * 1000)), attendu.slice(2), "les 6 derniers chiffres");
  }
});
test("HOTP : les dix vecteurs officiels de la RFC 4226", async () => {
  for (const [i, x] of ["755224", "287082", "359152", "969429", "338314", "254676", "287922", "162583", "399871", "520489"].entries()) assert.equal(await T.code(RFC, i), x);
});
test("base32 : vecteurs de la RFC 4648, aller et retour, recopie avec espaces", () => {
  const o = (s) => new TextEncoder().encode(s); for (const [a, b] of [["", ""], ["f", "MY"], ["fo", "MZXQ"], ["foo", "MZXW6"], ["foob", "MZXW6YQ"], ["fooba", "MZXW6YTB"], ["foobar", "MZXW6YTBOI"]]) { assert.equal(T.base32(o(a)), b); assert.deepEqual(T.deBase32(b), o(a)); }
  assert.deepEqual(T.deBase32("mzxw 6ytb-oi======"), o("foobar")); assert.equal(T.deBase32("MZ0W"), null);
  const vus = new Set(); for (let i = 0; i < 50; i++) { const s = T.secretNeuf(); assert.match(s, /^[A-Z2-7]{32}$/); assert.equal(T.deBase32(s).length, 20); vus.add(s); } assert.equal(vus.size, 50);
});
test("TOTP : un pas de marge de chaque côté, pas deux, et un code ne sert qu'une fois", async () => {
  const s = T.secretNeuf(), t = 1.8e12, c = T.compteurDe(t), dis = (k) => T.code(s, k);
  for (const d of [-1, 0, 1]) assert.deepEqual(await T.verifier(s, await dis(c + d), { t }), { ok: true, compteur: c + d }, `pas ${d}`);
  for (const d of [-2, 2, 40]) assert.equal((await T.verifier(s, await dis(c + d), { t })).ok, false, `pas ${d}`);
  assert.deepEqual(await T.verifier(s, await dis(c), { t, dernier: c }), { ok: false, deja: true }); assert.equal((await T.verifier(s, await dis(c - 1), { t, dernier: c })).ok, false, "un code plus ancien non plus"); assert.equal((await T.verifier(s, await dis(c + 1), { t, dernier: c })).ok, true);
  for (const x of ["", "12345", "1234567", "abcdef", null, undefined]) assert.equal((await T.verifier(s, x, { t })).ok, false); const v = await dis(c); assert.equal((await T.verifier(s, `${v.slice(0, 3)} ${v.slice(3)}`, { t })).ok, true, "avec l'espace du milieu");
});
test("TOTP : mille codes au hasard, comparés à la cryptographie de Node", async () => {
  for (let i = 0; i < 1000; i++) { const s = T.secretNeuf(), c = Math.floor(Math.random() * 2 ** 33), m = Buffer.alloc(8); m.writeBigUInt64BE(BigInt(c)); const h = createHmac("sha1", T.deBase32(s)).update(m).digest(), k = h[19] & 15; assert.equal(await T.code(s, c), String((h.readUInt32BE(k) & 0x7fffffff) % 1e6).padStart(6, "0")); }
});
test("l'adresse otpauth est lisible par une appli d'authentification", () => {
  const u = new URL(T.adresse("MZXW6YTBOI", "Mon appli")); assert.equal(u.protocol, "otpauth:"); assert.equal(u.host, "totp"); assert.equal(decodeURIComponent(u.pathname), "/Mon Cap:Mon appli"); assert.equal(u.searchParams.get("secret"), "MZXW6YTBOI"); assert.equal(u.searchParams.get("issuer"), "Mon Cap"); assert.doesNotMatch(T.adresse("A"), /\+/, "un « + » s'afficherait tel quel dans certaines applis");
});

/* Un lecteur de QR code écrit à part, qui ne partage rien avec le générateur : il lit le format, enlève le masque, remet les blocs en ordre et vérifie la correction.
   Le générateur a aussi été relu par jsQR (lecteur du commerce) sur 413 dessins, versions 1 à 10. */
const BLOCS = { 1: [[1, 16, 10]], 2: [[1, 28, 16]], 3: [[1, 44, 26]], 4: [[2, 32, 18]], 5: [[2, 43, 24]], 6: [[4, 27, 16]], 7: [[4, 31, 18]], 8: [[2, 38, 22], [2, 39, 22]], 9: [[3, 36, 22], [2, 37, 22]], 10: [[4, 43, 26], [1, 44, 26]] };
const CENTRES = { 1: [], 2: [6, 18], 3: [6, 22], 4: [6, 26], 5: [6, 30], 6: [6, 34], 7: [6, 22, 38], 8: [6, 24, 42], 9: [6, 26, 46], 10: [6, 28, 50] };
const mul = (a, b) => { let r = 0; for (; b; b >>= 1) { if (b & 1) r ^= a; a = (a << 1) ^ (a & 128 ? 0x11d : 0); } return r; };
function relire(M) {
  const N = M.length, v = (N - 17) / 4, F = [...Array(6).keys()].map((c) => M[8][c]).concat(M[8][7], M[8][8], M[7][8], [5, 4, 3, 2, 1, 0].map((l) => M[l][8])); // du bit 14 au bit 0
  const f = parseInt(F.join(""), 2) ^ 0b101010000010010, masque = (f >> 10) & 7; assert.equal(f >> 13, 0, "niveau M");
  const deux = [...Array(7).keys()].map((i) => M[N - 1 - i][8]).concat([...Array(8).keys()].map((i) => M[8][N - 8 + i])); assert.deepEqual(deux, F, "les deux copies du format sont pareilles"); assert.equal(M[N - 8][8], 1);
  const loin = (l, c) => { if ((l < 9 && c < 9) || (l < 9 && c >= N - 8) || (l >= N - 8 && c < 9) || l === 6 || c === 6) return false; if (v >= 7 && ((l < 6 && c >= N - 11) || (c < 6 && l >= N - 11))) return false; const C = CENTRES[v]; return !C.some((a) => C.some((b) => !((a === 6 && b === 6) || (a === 6 && b === N - 7) || (a === N - 7 && b === 6)) && Math.abs(l - a) < 3 && Math.abs(c - b) < 3)); };
  const regle = (i, j) => [(i + j) % 2, i % 2, j % 3, (i + j) % 3, ((i >> 1) + Math.trunc(j / 3)) % 2, ((i * j) % 2) + ((i * j) % 3), (((i * j) % 2) + ((i * j) % 3)) % 2, (((i * j) % 3) + ((i + j) % 2)) % 2][masque] === 0;
  let bits = ""; for (let d = N - 1, haut = true; d > 0; d -= 2, haut = !haut) { if (d === 6) d = 5; for (let i = 0; i < N; i++) { const l = haut ? N - 1 - i : i; for (const c of [d, d - 1]) if (loin(l, c)) bits += M[l][c] ^ (regle(l, c) ? 1 : 0); } }
  const O = bits.match(/.{8}/g).map((x) => parseInt(x, 2)), B = BLOCS[v].flatMap(([n, d, e]) => Array.from({ length: n }, () => ({ d, e, D: [], E: [] }))); let k = 0;
  for (let i = 0; i < Math.max(...B.map((b) => b.d)); i++) for (const b of B) if (i < b.d) b.D.push(O[k++]); for (let i = 0; i < B[0].e; i++) for (const b of B) b.E.push(O[k++]);
  for (const b of B) { let a = 1; for (let i = 0; i < b.e; i++) { assert.equal([...b.D, ...b.E].reduce((s, x) => mul(s, a) ^ x, 0), 0, "correction d'erreurs exacte"); a = mul(a, 2); } }
  const s = B.flatMap((b) => b.D).map((x) => x.toString(2).padStart(8, "0")).join(""), L = v < 10 ? 8 : 16; assert.equal(s.slice(0, 4), "0100"); const n = parseInt(s.slice(4, 4 + L), 2);
  return new TextDecoder().decode(Uint8Array.from({ length: n }, (_, i) => parseInt(s.slice(4 + L + i * 8, 12 + L + i * 8), 2)));
}
test("QR code : toutes les tailles se relisent, masque et correction compris", () => {
  for (let n = 1; n <= 213; n++) { const t = Array.from({ length: n }, (_, i) => String.fromCharCode(33 + ((i * 37 + n * 11) % 90))).join(""); assert.equal(relire(matrice(t)), t, `${n} caractères`); }
  for (let i = 0; i < 60; i++) { const a = T.adresse(T.secretNeuf()); assert.equal(relire(matrice(a)), a); } assert.equal(relire(matrice("Épargne été")), "Épargne été"); assert.throws(() => matrice("x".repeat(214)));
});
test("QR code : noir sur blanc, quatre cases de marge, aucune adresse extérieure", () => {
  const M = matrice("x"), s = qr("x"); assert.match(s, new RegExp(`viewBox="0 0 ${M.length + 8} ${M.length + 8}"`)); assert.match(s, /fill="#fff"/); assert.match(s, /fill="#000" d="M4 4h7/); assert.doesNotMatch(s, /http|url\(|<image/);
});
test("mot de passe : ce qui se devine est refusé, une phrase courte est acceptée", () => {
  for (const x of ["", "court", "azerty12", "motdepasse1", "MotDePasse2024", "12345678", "aaaaaaaaaaaa", "abcabcabc", "P@ssw0rd!", "Marseille13!", "Azerty2024!", "Moncap2026", " chat bleu qui dort", "chat bleu qui dort "]) assert.equal(juger(x).ok, false, x);
  assert.equal(juger("Lucette1954", ["Lucette"]).ok, false, "son propre prénom"); for (const x of ["le chat bleu dort", "cheval agrafe pile", "été à la montagne", "x7#Kd!92pQ", "123 je compte jusqu'à trois"]) assert.ok(juger(x).ok, x);
  assert.equal(juger("le chat bleu dort").niveau, 3); assert.match(juger("chat").mot, /Encore 4 caractères/); assert.equal(juger("x".repeat(5000)).ok, false);
  assert.equal(normaliser("e\u0301te\u0301"), normaliser("été"), "un accent tapé sur un autre clavier donne le même mot de passe");
});
