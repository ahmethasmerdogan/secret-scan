'use strict';

const path = require('path');
const { colors: c, visibleLength } = require('./colors');

const SEV = {
  critical: { label: 'CRITICAL', icon: '⛔', color: c.brightRed, rank: 0 },
  high: { label: 'HIGH', icon: '▲', color: c.red, rank: 1 },
  medium: { label: 'MEDIUM', icon: '●', color: c.yellow, rank: 2 },
  low: { label: 'LOW', icon: '◦', color: c.gray, rank: 3 },
};

function sevMeta(s) { return SEV[s] || SEV.low; }
function rel(p) { const r = path.relative(process.cwd(), p); return r.startsWith('..') ? p : r || p; }

// -------------------- kutu cizimi (renk-farkinda hizalama) --------------------

function box(lines, { pad = 1 } = {}) {
  const width = Math.max(...lines.map((l) => visibleLength(l)));
  const horiz = '─'.repeat(width + pad * 2);
  const out = [];
  out.push(c.gray('╭' + horiz + '╮'));
  for (const l of lines) {
    const gap = ' '.repeat(width - visibleLength(l));
    out.push(c.gray('│') + ' '.repeat(pad) + l + gap + ' '.repeat(pad) + c.gray('│'));
  }
  out.push(c.gray('╰' + horiz + '╯'));
  return out.join('\n');
}

// ASCII wordmark ("SSCAN") — sag tarafta tam ad + surum + slogan.
function banner(version) {
  const L = [
    '╔═╗ ╔═╗ ╔═╗ ╔═╗ ╔╗╔',
    '╚═╗ ╚═╗ ║   ╠═╣ ║║║',
    '╚═╝ ╚═╝ ╚═╝ ╩ ╩ ╝╚╝',
  ];
  const v = version ? c.dim(`v${version}`) : '';
  const out = [
    '',
    '  ' + c.brightCyan(c.bold(L[0])),
    '  ' + c.brightCyan(c.bold(L[1])) + '   ' + c.bold(c.white('🔍 secret-scan')) + '  ' + v,
    '  ' + c.cyan(c.bold(L[2])) + '   ' + c.dim('leaked-secret scanner · zero-dependency'),
    '  ' + c.gray('─'.repeat(58)),
    '',
  ];
  return out.join('\n');
}

// -------------------- bulgu render --------------------

function renderFindings(findings) {
  if (findings.length === 0) return '';
  // Dosyaya gore grupla; dosyalari en kotu severity'e gore sirala
  const byFile = new Map();
  for (const f of findings) {
    if (!byFile.has(f.file)) byFile.set(f.file, []);
    byFile.get(f.file).push(f);
  }
  const worst = (list) => Math.min(...list.map((f) => sevMeta(f.severity).rank));
  const files = [...byFile.entries()].sort((a, b) => worst(a[1]) - worst(b[1]) || a[0].localeCompare(b[0]));

  const out = [];
  for (const [file, list] of files) {
    list.sort((a, b) => sevMeta(a.severity).rank - sevMeta(b.severity).rank || a.line - b.line);
    out.push(`  ${c.underline(c.white(rel(file)))}`);
    for (const f of list) {
      const m = sevMeta(f.severity);
      const loc = f.fileLevel ? c.dim('(file)') : c.dim(`line ${f.line}:${f.col}`);
      const badge = m.color(`${m.icon} ${m.label.padEnd(8)}`);
      const extra = f.entropy ? c.dim(` · entropy ${f.entropy}`) : (f.length ? c.dim(` · ${f.length} chars`) : '');
      out.push(`    ${badge} ${c.bold(f.title)}  ${loc}`);
      out.push(`      ${c.gray('↳')} ${c.yellow(f.match)}${extra}`);
    }
    out.push('');
  }
  return out.join('\n');
}

// -------------------- ozet --------------------

function summary(findings, stats) {
  const counts = { critical: 0, high: 0, medium: 0, low: 0 };
  for (const f of findings) counts[f.severity] = (counts[f.severity] || 0) + 1;
  const total = findings.length;

  const badges = [
    counts.critical ? SEV.critical.color(`⛔ ${counts.critical}`) : c.dim(`⛔ 0`),
    counts.high ? SEV.high.color(`▲ ${counts.high}`) : c.dim(`▲ 0`),
    counts.medium ? SEV.medium.color(`● ${counts.medium}`) : c.dim(`● 0`),
    counts.low ? SEV.low.color(`◦ ${counts.low}`) : c.dim(`◦ 0`),
  ].join('   ');

  const headline = total > 0
    ? `${c.brightRed(c.bold(`✖ ${total} potential secret${total === 1 ? '' : 's'} found`))}`
    : `${c.brightGreen(c.bold('✔ No secrets found'))}`;

  const meta = c.dim(`${stats.filesScanned} files scanned · ${stats.durationMs} ms`);

  const lines = [headline, badges, meta];
  return '\n' + box(lines) + '\n';
}

module.exports = { banner, renderFindings, summary, sevMeta, rel };
