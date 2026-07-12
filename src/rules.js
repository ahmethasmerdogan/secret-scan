'use strict';

// ============================================================================
// SIR TESPIT KURALLARI
// ============================================================================
// Yuksek sinyalli (dusuk yanlis-pozitif) desenler. Her kural: id, baslik,
// severity, ve global bir regex. `group` verilirse maskeleme icin o yakalama
// grubu, yoksa tum eslesme kullanilir.

const SEVERITY = { CRITICAL: 'critical', HIGH: 'high', MEDIUM: 'medium', LOW: 'low' };

const RULES = [
  {
    id: 'aws-access-key',
    title: 'AWS Access Key ID',
    severity: SEVERITY.CRITICAL,
    re: /\b(AKIA|ASIA|AGPA|AIDA|AROA|ANPA|ANVA)[0-9A-Z]{16}\b/g,
  },
  {
    id: 'private-key',
    title: 'Private key block',
    severity: SEVERITY.CRITICAL,
    re: /-----BEGIN (?:RSA |EC |DSA |OPENSSH |PGP |ENCRYPTED )?PRIVATE KEY-----/g,
  },
  {
    id: 'github-token',
    title: 'GitHub token',
    severity: SEVERITY.CRITICAL,
    re: /\b(ghp|gho|ghu|ghs|ghr)_[A-Za-z0-9]{36}\b|\bgithub_pat_[A-Za-z0-9_]{22,}\b/g,
  },
  {
    id: 'stripe-secret',
    title: 'Stripe secret key',
    severity: SEVERITY.CRITICAL,
    re: /\b(sk|rk)_live_[0-9A-Za-z]{20,}\b/g,
  },
  {
    id: 'slack-token',
    title: 'Slack token',
    severity: SEVERITY.HIGH,
    re: /\bxox[baprs]-[0-9A-Za-z-]{10,}\b/g,
  },
  {
    id: 'google-api-key',
    title: 'Google API key',
    severity: SEVERITY.HIGH,
    re: /\bAIza[0-9A-Za-z_\-]{35}\b/g,
  },
  {
    id: 'slack-webhook',
    title: 'Slack webhook URL',
    severity: SEVERITY.HIGH,
    re: /https:\/\/hooks\.slack\.com\/services\/[A-Za-z0-9_\/]+/g,
  },
  {
    id: 'sendgrid-key',
    title: 'SendGrid API key',
    severity: SEVERITY.HIGH,
    re: /\bSG\.[A-Za-z0-9_\-]{20,}\.[A-Za-z0-9_\-]{20,}\b/g,
  },
  {
    id: 'npm-token',
    title: 'npm access token',
    severity: SEVERITY.HIGH,
    re: /\bnpm_[A-Za-z0-9]{36}\b/g,
  },
  {
    id: 'jwt',
    title: 'JSON Web Token (JWT)',
    severity: SEVERITY.MEDIUM,
    re: /\beyJ[A-Za-z0-9_-]{10,}\.eyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\b/g,
  },
  {
    id: 'db-url-password',
    title: 'Connection string with password',
    severity: SEVERITY.HIGH,
    // scheme://user:password@host   (password grubu maskelenir)
    re: /\b[a-z][a-z0-9+.\-]*:\/\/[^\s:@/]+:([^\s:@/]{3,})@[^\s/]+/gi,
    group: 1,
  },
  {
    id: 'generic-assignment',
    title: 'Hardcoded secret assignment',
    severity: SEVERITY.HIGH,
    // password / api_key / secret / token = "..."   (deger grubu maskelenir)
    re: /\b(?:password|passwd|pwd|secret|api[_-]?key|apikey|access[_-]?token|auth[_-]?token|client[_-]?secret|private[_-]?key)\b\s*[:=]\s*['"`]([^'"`\n]{6,})['"`]/gi,
    group: 1,
  },
];

// Placeholder / ornek / env-referansi degerler -> gozardi et (yanlis pozitif azalt).
const PLACEHOLDER = /^(?:x{3,}|\*{3,}|\.{3,}|<[^>]+>|\{\{?[^}]+\}?\}|\$\{?[a-z0-9_.]+\}?|process\.env\.[a-z0-9_]+|import\.meta\.env\.[a-z0-9_]+|your[_-]?|my[_-]?|example|sample|placeholder|changeme|change[_-]?me|todo|dummy|test|fake|foo|bar|baz|none|null|undefined|true|false|redacted|secret|password|token)/i;

// AWS dokumanindaki bilinen ornek anahtar.
const KNOWN_EXAMPLES = new Set(['AKIAIOSFODNN7EXAMPLE']);

function looksPlaceholder(value) {
  const v = String(value).trim();
  if (v.length === 0) return true;
  if (KNOWN_EXAMPLES.has(v)) return true;
  if (PLACEHOLDER.test(v)) return true;
  return false;
}

// Hassas dosya adlari (commit'lenmis olmasi baslibasina risktir).
const SENSITIVE_FILES = [
  { id: 'dotenv', title: 'Committed .env file', severity: SEVERITY.HIGH, re: /^\.env(\.[a-z]+)?$/i, allow: /\.(example|sample|template|dist)$/i },
  { id: 'private-key-file', title: 'Private key file', severity: SEVERITY.CRITICAL, re: /(^id_rsa$|^id_dsa$|^id_ecdsa$|^id_ed25519$|\.pem$|\.key$|\.pkcs12$|\.p12$|\.pfx$)/i },
  { id: 'keystore', title: 'Keystore / credentials file', severity: SEVERITY.HIGH, re: /(\.keystore$|\.jks$|^credentials$|^\.npmrc$|^\.pypirc$|\.htpasswd$)/i },
];

function checkSensitiveFilename(basename) {
  for (const s of SENSITIVE_FILES) {
    if (s.re.test(basename) && !(s.allow && s.allow.test(basename))) {
      return { id: s.id, title: s.title, severity: s.severity };
    }
  }
  return null;
}

module.exports = { SEVERITY, RULES, looksPlaceholder, checkSensitiveFilename, SENSITIVE_FILES };
