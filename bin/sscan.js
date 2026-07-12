#!/usr/bin/env node
'use strict';

const { execSync } = require('child_process');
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
  sscan --staged                   # pre-commit: scan staged changes
  sscan --json > report.json       # CI / tooling

${c.bold('EXIT CODE')}  0 = clean · 1 = secrets found (at/above --min-severity) · 2 = error

${c.dim('Secrets are always masked in output; the full value is never printed.')}
`;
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

  let paths;
  if (flags.staged) {
    paths = stagedFiles();
    if (paths.length === 0 && !flags.json) { process.stdout.write(ui.banner() + c.dim('  (staged: taranacak dosya yok)\n\n')); return; }
  } else {
    paths = positional.length ? positional : ['.'];
  }

  const showUI = !flags.json && !flags.quiet;
  if (showUI) process.stdout.write(ui.banner());

  // Ilerleme (yalnizca TTY, stderr'e)
  const isTTY = process.stderr.isTTY && !flags.json;
  if (isTTY) {
    let last = 0;
    opts.onProgress = (n, total) => {
      if (n - last >= 25 || n === total) { last = n; process.stderr.write(`\r  ${c.dim(`scanning… ${n} files`)}   `); }
    };
  }

  const t0 = Date.now();
  const { findings, filesScanned } = scan(paths, opts);
  const durationMs = Date.now() - t0;
  if (isTTY) process.stderr.write('\r' + ' '.repeat(40) + '\r'); // ilerleme satirini temizle

  if (flags.json) {
    process.stdout.write(JSON.stringify({ findings, filesScanned, durationMs }, null, 2) + '\n');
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
