#!/usr/bin/env node
'use strict';

const { execSync, execFileSync } = require('child_process');
const os = require('os');
const fs = require('fs');
const path = require('path');
const { scan } = require('../src/scanner');
const ui = require('../src/ui');
const { setEnabled, colors: c } = require('../src/colors');
const pkg = require('../package.json');

function parseArgs(argv) {
  const positional = [];
  const flags = {};
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a.startsWith('--')) {
      const key = a.slice(2);
      const next = argv[i + 1];
      if (next === undefined || next.startsWith('--')) flags[key] = true;
      else { flags[key] = next; i++; }
    } else positional.push(a);
  }
  return { positional, flags };
}

const SEV_RANK = { critical: 0, high: 1, medium: 2, low: 3 };

function help() {
  return `${c.brightCyan('🔍 secret-scan')} v${pkg.version} — leaked-secret scanner (zero-dependency)

${c.bold('USAGE')}
  sscan [path...] [options]        # default path: current directory

${c.bold('OPTIONS')}
  --repo <owner/name> Scan a remote GitHub repo (shallow-cloned to a temp dir, then removed).
                      Accepts owner/name or a URL. Public repos need no auth; private uses gh.
  --staged            Scan only git-staged files (ideal for a pre-commit hook)
  --min-severity <s>  Only fail (exit 1) at/above: critical|high|medium|low  (default: medium)
  --no-entropy        Disable high-entropy string detection
  --entropy <n>       Entropy threshold in bits/char (default 4.0; lower = more sensitive)
  --json              Machine-readable JSON output (secrets stay masked)
  --no-color          Disable colored output
  --quiet             Suppress the banner
  --help  --version

${c.bold('EXAMPLES')}
  sscan                            # scan the current project
  sscan src/ config/              # scan specific paths
  sscan --repo owner/name          # scan any GitHub repo (clone → scan → clean up)
  sscan --staged                   # pre-commit: scan staged changes
  sscan --json > report.json       # CI / tooling

${c.bold('EXIT CODE')}  0 = clean · 1 = secrets found (at/above --min-severity) · 2 = error

${c.dim('Secrets are always masked in output; the full value is never printed.')}
`;
}

// owner/name veya bir GitHub URL'sini kabul eder. Guvenli sekilde (shell yok,
// execFileSync) sig bir gecici dizine seklinde klonlar; yolu dondurur.
function cloneRepo(spec) {
  const s = String(spec).trim();
  // Kaba dogrulama: owner/name veya github URL'si.
  const ok = /^[\w.\-]+\/[\w.\-]+$/.test(s) || /^https?:\/\/[^\s]+$/.test(s) || /^git@[^\s]+$/.test(s);
  if (!ok) throw new Error(`Gecersiz repo: "${spec}" (owner/ad veya GitHub URL bekleniyor)`);
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'sscan-repo-'));
  try {
    // gh: hem public hem (auth'unla) private repolari klonlar; --depth 1 (sig).
    execFileSync('gh', ['repo', 'clone', s, dir, '--', '--depth', '1', '--quiet'], { stdio: 'pipe' });
  } catch (e1) {
    // gh yoksa/basarisizsa git ile public dene.
    const url = /^https?:\/\//.test(s) ? s : `https://github.com/${s}.git`;
    try {
      execFileSync('git', ['clone', '--depth', '1', '--quiet', url, dir], { stdio: 'pipe' });
    } catch (e2) {
      fs.rmSync(dir, { recursive: true, force: true });
      throw new Error(`Repo klonlanamadi: ${s} (gh/git ile erisilemedi; private ise 'gh auth login')`);
    }
  }
  return dir;
}

function stagedFiles() {
  try {
    const out = execSync('git diff --cached --name-only --diff-filter=ACM', { encoding: 'utf8' });
    return out.split('\n').map((s) => s.trim()).filter(Boolean);
  } catch {
    process.stderr.write(c.yellow('Uyari: git staged dosyalari alinamadi (git repo mu?)\n'));
    return [];
  }
}

function main() {
  const argv = process.argv.slice(2);
  const { positional, flags } = parseArgs(argv);

  if (flags.help || flags.h) { process.stdout.write(help()); return; }
  if (flags.version || flags.v) { process.stdout.write(pkg.version + '\n'); return; }
  if (flags['no-color'] || flags.json) setEnabled(false);

  const opts = {
    entropy: !flags['no-entropy'],
    entropyThreshold: flags.entropy ? parseFloat(flags.entropy) : 4.0,
  };

  const showUI = !flags.json && !flags.quiet;
  if (showUI) process.stdout.write(ui.banner(pkg.version));

  let paths;
  let cleanupDir = null;
  const repoSpec = flags.repo || flags.github;
  if (repoSpec && repoSpec !== true) {
    if (showUI) process.stdout.write(c.dim(`  cloning ${repoSpec} …\n`));
    cleanupDir = cloneRepo(repoSpec);
    paths = [cleanupDir];
  } else if (flags.staged) {
    paths = stagedFiles();
    if (paths.length === 0 && !flags.json) { process.stdout.write(c.dim('  (staged: taranacak dosya yok)\n\n')); return; }
  } else {
    paths = positional.length ? positional : ['.'];
  }

  // Ilerleme (yalnizca TTY, stderr'e)
  const isTTY = process.stderr.isTTY && !flags.json;
  if (isTTY) {
    let last = 0;
    opts.onProgress = (n) => {
      if (n - last >= 25) { last = n; process.stderr.write(`\r  ${c.dim(`scanning… ${n} files`)}   `); }
    };
  }

  let findings, filesScanned;
  const t0 = Date.now();
  try {
    ({ findings, filesScanned } = scan(paths, opts));
  } finally {
    if (cleanupDir) fs.rmSync(cleanupDir, { recursive: true, force: true }); // gecici klonu sil
  }
  const durationMs = Date.now() - t0;
  if (isTTY) process.stderr.write('\r' + ' '.repeat(40) + '\r'); // ilerleme satirini temizle

  // Klon yolunu bulgu ciktisinda repo adiyla degistir (gecici yol gorunmesin)
  if (cleanupDir) {
    const label = String(repoSpec).replace(/^https?:\/\/github\.com\//, '').replace(/\.git$/, '');
    for (const f of findings) f.file = f.file.replace(cleanupDir, label);
  }

  if (flags.json) {
    process.stdout.write(JSON.stringify({ repo: repoSpec || undefined, findings, filesScanned, durationMs }, null, 2) + '\n');
  } else {
    process.stdout.write(ui.renderFindings(findings));
    process.stdout.write(ui.summary(findings, { filesScanned, durationMs }));
  }

  // Cikis kodu: --min-severity ve uzeri bir bulgu varsa 1
  const minRank = SEV_RANK[String(flags['min-severity'] || 'medium')] ?? 2;
  const failing = findings.some((f) => (SEV_RANK[f.severity] ?? 3) <= minRank);
  process.exitCode = failing ? 1 : 0;
}

try { main(); } catch (e) { process.stderr.write(c.red(`Hata: ${e.message}\n`)); process.exitCode = 2; }
