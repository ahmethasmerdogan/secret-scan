'use strict';

const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const crypto = require('crypto');

const { scanText, scan, mask } = require('../src/scanner');
const { shannonEntropy } = require('../src/entropy');

function ids(findings) { return findings.map((f) => f.ruleId); }

test('AWS access key tespit edilir', () => {
  const f = scanText('const k = "AKIA1234567890ABCDEF";');
  assert.ok(ids(f).includes('aws-access-key'));
});

test('GitHub token (ghp_ + 36) tespit edilir', () => {
  const tok = 'ghp_' + 'a'.repeat(36);
  const f = scanText(`token: "${tok}"`);
  assert.ok(ids(f).includes('github-token'));
});

test('private key blogu tespit edilir', () => {
  const f = scanText('-----BEGIN RSA PRIVATE KEY-----');
  assert.ok(ids(f).includes('private-key'));
});

test('sabit-kodlu parola atamasi tespit edilir', () => {
  const f = scanText('const password = "S3cr3tP@ssw0rd!";');
  assert.ok(ids(f).includes('generic-assignment'));
});

test('baglanti dizesindeki parola tespit edilir', () => {
  const f = scanText('DB=postgres://admin:hunter2pass@db.host:5432/app');
  assert.ok(ids(f).includes('db-url-password'));
});

test('placeholder / env-referansi GOZARDI edilir (yanlis pozitif yok)', () => {
  const f = scanText([
    'const apiKey = "your_api_key_here";',
    'const token = process.env.TOKEN;',
    'password: "changeme"',
    'secret = "${SECRET}"',
  ].join('\n'));
  assert.strictEqual(f.length, 0, `beklenmeyen bulgular: ${JSON.stringify(ids(f))}`);
});

test('temiz metin -> sifir bulgu', () => {
  const f = scanText('function add(a,b){ return a+b; }\nconst g = "hello world";');
  assert.strictEqual(f.length, 0);
});

test('MASKELEME: tam sir asla sizmaz', () => {
  const secret = 'AKIA1234567890ABCDEF';
  const f = scanText(`k="${secret}"`);
  const hit = f.find((x) => x.ruleId === 'aws-access-key');
  assert.ok(hit);
  assert.ok(hit.match.startsWith('AKIA'));
  assert.ok(hit.match.includes('•'));
  assert.ok(!hit.match.includes('1234567890'), 'maskeli deger tam sirri icermemeli');
});

test('mask() kisa degerleri tamamen gizler', () => {
  assert.strictEqual(mask('abc'), '•••');
  assert.ok(!mask('supersecret123').includes('secret'));
});

test('yuksek entropili dizge yakalanir, hash/uuid gozardi', () => {
  const rand = crypto.randomBytes(24).toString('base64');
  const f = scanText(`const s = "${rand}"`);
  assert.ok(f.some((x) => x.ruleId === 'high-entropy' || x.ruleId === 'generic-assignment'));
  // md5-benzeri hex -> gurultu, isaretlenmemeli
  const md5 = scanText('const h = "d41d8cd98f00b204e9800998ecf8427e"');
  assert.ok(!ids(md5).includes('high-entropy'));
});

test('entropi olcumu makul', () => {
  assert.ok(shannonEntropy('aaaaaaaa') < 1);
  assert.ok(shannonEntropy(crypto.randomBytes(32).toString('base64')) > 4);
});

test('hassas dosya adi (.env, .pem) dosya duzeyinde isaretlenir; .env.example atlanir', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ss-'));
  try {
    fs.writeFileSync(path.join(dir, '.env'), 'X=1\n');
    fs.writeFileSync(path.join(dir, '.env.example'), 'X=\n');
    fs.writeFileSync(path.join(dir, 'server.pem'), 'not-really-a-key\n');
    fs.writeFileSync(path.join(dir, 'app.js'), 'const x = 1;\n');
    const { findings } = scan([dir], { entropy: false });
    const files = findings.filter((f) => f.fileLevel).map((f) => path.basename(f.file));
    assert.ok(files.includes('.env'));
    assert.ok(files.includes('server.pem'));
    assert.ok(!files.includes('.env.example'), '.env.example guvenli, isaretlenmemeli');
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('scan() ikili ve node_modules dosyalarini atlar', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ss2-'));
  try {
    fs.mkdirSync(path.join(dir, 'node_modules'));
    fs.writeFileSync(path.join(dir, 'node_modules', 'leak.js'), 'const k="AKIA1234567890ABCDEF"');
    fs.writeFileSync(path.join(dir, 'pic.png'), Buffer.from([0, 1, 2, 0, 3]));
    const { findings } = scan([dir]);
    assert.strictEqual(findings.length, 0, 'node_modules ve ikili atlanmali');
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});
