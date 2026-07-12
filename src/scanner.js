'use strict';

const fs = require('fs');
const path = require('path');
const { RULES, looksPlaceholder, checkSensitiveFilename } = require('./rules');
const { findHighEntropy } = require('./entropy');

const DEFAULT_IGNORE_DIRS = new Set([
  '.git', 'node_modules', 'vendor', 'dist', 'build', '.next', 'out', 'coverage',
  '.cache', '.turbo', 'tmp', 'target', '__pycache__', '.venv', 'venv', 'env',
  'bower_components', '.gradle', 'Pods', '.idea', '.vscode', '.parcel-cache',
]);

const BINARY_EXT = new Set([
  '.png', '.jpg', '.jpeg', '.gif', '.webp', '.ico', '.bmp', '.tiff', '.svg',
  '.pdf', '.zip', '.gz', '.tar', '.tgz', '.rar', '.7z', '.jar', '.war',
  '.mp3', '.mp4', '.mov', '.avi', '.wav', '.flac', '.ogg', '.webm',
  '.woff', '.woff2', '.ttf', '.eot', '.otf',
  '.exe', '.dll', '.so', '.dylib', '.bin', '.class', '.o', '.a', '.wasm',
  '.lock', '.min.js', '.min.css', '.map',
]);

const DEFAULT_MAX_BYTES = 1024 * 1024; // 1 MiB
const MAX_LINE_LEN = 4000; // asiri uzun (minified) satirlari atla

// Sirri maskele: ilk 4 karakter + geri kalani nokta. Kuyruk gosterilmez.
function mask(secret) {
  const s = String(secret);
  if (s.length <= 6) return '•'.repeat(s.length);
  const head = s.slice(0, 4);
  const dots = '•'.repeat(Math.min(s.length - 4, 16));
  return `${head}${dots}`;
}

function isProbablyBinary(buf) {
  const n = Math.min(buf.length, 4096);
  for (let i = 0; i < n; i++) if (buf[i] === 0) return true;
  return false;
}

function* walk(dir, ignoreDirs) {
  let entries;
  try {
    entries = fs.readdirSync(dir, { withFileTypes: true });
  } catch {
    return;
  }
  for (const e of entries) {
    const full = path.join(dir, e.name);
    if (e.isSymbolicLink()) continue;
    if (e.isDirectory()) {
      if (ignoreDirs.has(e.name)) continue;
      yield* walk(full, ignoreDirs);
    } else if (e.isFile()) {
      yield full;
    }
  }
}

function scanText(text, { entropy = true, entropyThreshold = 4.0 } = {}) {
  const findings = [];
  const seen = new Set();
  const lines = text.split(/\r?\n/);
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    if (line.length > MAX_LINE_LEN) continue;

    for (const rule of RULES) {
      rule.re.lastIndex = 0;
      let m;
      while ((m = rule.re.exec(line)) !== null) {
        const value = rule.group ? m[rule.group] : m[0];
        if (!value) continue;
        if (rule.group && looksPlaceholder(value)) continue; // atama/URL degerleri icin
        const col = (rule.group ? line.indexOf(value, m.index) : m.index) + 1;
        const key = `${i}:${rule.id}:${col}`;
        if (seen.has(key)) continue;
        seen.add(key);
        findings.push({
          line: i + 1, col, ruleId: rule.id, title: rule.title,
          severity: rule.severity, match: mask(value), length: value.length,
        });
      }
    }

    if (entropy) {
      for (const h of findHighEntropy(line, { threshold: entropyThreshold })) {
        if (looksPlaceholder(h.value)) continue;
        const col = h.index + 1;
        const key = `${i}:entropy:${col}`;
        if (seen.has(key)) continue;
        // Ayni yerde zaten bir kural eslesmisse entropiyi tekrarlama
        if ([...seen].some((k) => k.startsWith(`${i}:`) && k.endsWith(`:${col}`))) continue;
        seen.add(key);
        findings.push({
          line: i + 1, col, ruleId: 'high-entropy', title: 'High-entropy string (possible secret)',
          severity: 'medium', match: mask(h.value), length: h.value.length,
          entropy: Number(h.entropy.toFixed(2)),
        });
      }
    }
  }
  return findings;
}

function scanFile(filePath, opts = {}) {
  const findings = [];
  const base = path.basename(filePath);

  // 1) Hassas dosya adi (icerigi okumadan)
  const sensitive = checkSensitiveFilename(base);
  if (sensitive) {
    findings.push({ line: 0, col: 0, ruleId: sensitive.id, title: sensitive.title, severity: sensitive.severity, match: base, length: 0, fileLevel: true });
  }

  // 2) Icerik taramasi (metin dosyalari)
  const ext = path.extname(filePath).toLowerCase();
  if (BINARY_EXT.has(ext)) return findings.map((f) => ({ ...f, file: filePath }));
  let stat;
  try { stat = fs.statSync(filePath); } catch { return findings.map((f) => ({ ...f, file: filePath })); }
  if (stat.size > (opts.maxBytes || DEFAULT_MAX_BYTES)) return findings.map((f) => ({ ...f, file: filePath }));

  let buf;
  try { buf = fs.readFileSync(filePath); } catch { return findings.map((f) => ({ ...f, file: filePath })); }
  if (isProbablyBinary(buf)) return findings.map((f) => ({ ...f, file: filePath }));

  for (const f of scanText(buf.toString('utf8'), opts)) findings.push(f);
  return findings.map((f) => ({ ...f, file: filePath }));
}

// paths: dosya veya dizin yollari. Donen: { findings, filesScanned }.
function scan(paths, opts = {}) {
  const ignoreDirs = new Set([...DEFAULT_IGNORE_DIRS, ...(opts.ignoreDirs || [])]);
  const files = [];
  for (const p of paths) {
    let st;
    try { st = fs.statSync(p); } catch { continue; }
    if (st.isDirectory()) for (const f of walk(p, ignoreDirs)) files.push(f);
    else if (st.isFile()) files.push(p);
  }
  const findings = [];
  let filesScanned = 0;
  for (const f of files) {
    filesScanned++;
    if (opts.onProgress) opts.onProgress(filesScanned, files.length, f);
    for (const finding of scanFile(f, opts)) findings.push(finding);
  }
  return { findings, filesScanned };
}

module.exports = { scan, scanFile, scanText, mask, walk, DEFAULT_IGNORE_DIRS };
