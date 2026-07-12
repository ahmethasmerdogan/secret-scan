'use strict';

// ============================================================================
// ENTROPI TABANLI TESPIT
// ============================================================================
// Bilinen desene uymayan jenerik sirlari yakalamak icin: yuksek Shannon
// entropili, uzun base64/hex benzeri dizgeler "olasi sir" olarak isaretlenir.
// Yanlis pozitifi azaltmak icin yalnizca tirnak/atama baglaminda ve placeholder
// olmayan degerlere bakilir. Varsayilan olarak MEDIUM/LOW severity.

function shannonEntropy(s) {
  const freq = Object.create(null);
  for (const ch of s) freq[ch] = (freq[ch] || 0) + 1;
  let H = 0;
  const n = s.length;
  for (const k in freq) {
    const p = freq[k] / n;
    H -= p * Math.log2(p);
  }
  return H; // bit/karakter
}

// Bir dizge base64/hex "token" gibi mi gorunuyor?
const TOKEN_RE = /['"`]([A-Za-z0-9+/=_\-]{20,})['"`]/g;

// Yaygin yanlis pozitifleri ele: saf hex (muhtemel hash/checksum) ve saf rakam.
function isLikelyNoise(v) {
  if (/^[0-9]+$/.test(v)) return true;                 // sadece rakam
  if (/^[a-f0-9]{32}$/i.test(v)) return true;          // md5- benzeri
  if (/^[a-f0-9]{40}$/i.test(v)) return true;          // sha1-benzeri
  if (/^[a-f0-9]{64}$/i.test(v)) return true;          // sha256-benzeri
  if (/^[0-9a-f]{8}-[0-9a-f]{4}-/i.test(v)) return true; // UUID
  if (/^(https?|data|file):/i.test(v)) return true;    // URL / data-uri
  return false;
}

// threshold: bit/karakter esigi (varsayilan 4.0 — base64 icin ~5'e yakin gercek sir).
function findHighEntropy(line, { threshold = 4.0, minLen = 20 } = {}) {
  const hits = [];
  let m;
  TOKEN_RE.lastIndex = 0;
  while ((m = TOKEN_RE.exec(line)) !== null) {
    const value = m[1];
    if (value.length < minLen) continue;
    if (isLikelyNoise(value)) continue;
    const H = shannonEntropy(value);
    if (H >= threshold) {
      hits.push({ value, entropy: H, index: m.index + m[0].indexOf(value) });
    }
  }
  return hits;
}

module.exports = { shannonEntropy, findHighEntropy, isLikelyNoise };
