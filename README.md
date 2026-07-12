<div align="center">

# 🔍 secret-scan

**Zero-dependency CLI that scans your code for leaked secrets — with a clean, colorful terminal UI.**

[![CI](https://github.com/ahmethasmerdogan/secret-scan/actions/workflows/ci.yml/badge.svg)](https://github.com/ahmethasmerdogan/secret-scan/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/license-MIT-blue.svg)](LICENSE)
[![Node](https://img.shields.io/badge/node-%E2%89%A518-brightgreen.svg)](package.json)
[![Dependencies](https://img.shields.io/badge/dependencies-zero-brightgreen.svg)](package.json)

**English** · [Türkçe](README.tr.md)

</div>

---

`sscan` finds secrets that shouldn't be in your code — API keys, tokens, private keys, hardcoded passwords, and committed `.env` files — before you push them. It's a single, auditable Node.js CLI with **no dependencies** and a genuinely nice terminal output. Secrets are always **masked**; the full value is never printed.

## ✨ Features

- **Rule-based detection** (low false-positive): AWS, GitHub, Stripe, Slack, Google, SendGrid, npm, private-key blocks, JWTs, DB connection strings, and hardcoded `secret = "…"` assignments.
- **Entropy-based** detection for generic high-entropy secrets, with hash/UUID/placeholder filtering to cut noise.
- **Sensitive-file detection** — flags committed `.env`, `*.pem`, `id_rsa`, keystores (`.env.example` is treated as safe).
- **Masked output** — only the first few characters are shown; the rest is `••••`.
- **Pre-commit ready** — `--staged` scans only staged changes; non-zero exit code fails the commit / CI.
- **Machine-readable** `--json`, adjustable `--min-severity`, `--no-color`.
- **Zero dependencies**, fast, and works on any Node ≥ 18.

## 📦 Installation

```bash
git clone https://github.com/ahmethasmerdogan/secret-scan.git
cd secret-scan
npm install -g .        # installs the global `sscan` command
sscan --help
```

> If the npm global bin dir isn't on your `PATH`: `export PATH="$(npm config get prefix)/bin:$PATH"`.

## 🚀 Usage

```bash
sscan                          # scan the current directory
sscan src/ config/             # scan specific paths
sscan --repo owner/name        # scan ANY GitHub repo (clone → scan → clean up)
sscan --staged                 # pre-commit: scan only staged files
sscan --json > report.json     # CI / tooling (secrets stay masked)
```

### Scan any GitHub repo

Point `--repo` at any repository (yours or someone else's). It's shallow-cloned to a temp directory, scanned, and the clone is removed afterwards. Public repos need no auth; private repos use your `gh`/`git` credentials.

```bash
sscan --repo ahmethasmerdogan/hcrypt
sscan --repo https://github.com/owner/name
```

Example output:

```
  🔍 secret-scan  · leaked-secret scanner

  config.js
    ⛔ CRITICAL AWS Access Key ID            line 2:25
      ↳ AKIA••••••••••••••••  · 20 chars
    ▲ HIGH     Hardcoded secret assignment   line 4:19
      ↳ S3cr•••••••••••  · 15 chars

╭─────────────────────────────╮
│ ✖ 5 potential secrets found │
│ ⛔ 2   ▲ 3   ● 0   ◦ 0       │
│ 3 files scanned · 3 ms      │
╰─────────────────────────────╯
```

## 🪝 Pre-commit hook

Block secrets before they ever get committed. Add to `.git/hooks/pre-commit` (and `chmod +x` it):

```bash
#!/bin/sh
sscan --staged || {
  echo "Commit blocked: potential secret detected. Use 'sscan --staged' to review."
  exit 1
}
```

## ⚙️ Options

| Option | Description |
|---|---|
| `--repo <owner/name>` | Scan a remote GitHub repo (shallow-clone → scan → remove); accepts a URL too |
| `--staged` | Scan only git-staged files (pre-commit) |
| `--min-severity <s>` | Fail (exit 1) at/above `critical\|high\|medium\|low` (default `medium`) |
| `--no-entropy` | Disable high-entropy string detection |
| `--entropy <n>` | Entropy threshold in bits/char (default `4.0`) |
| `--json` | Machine-readable output (secrets stay masked) |
| `--no-color` | Disable colored output |
| `--quiet` | Suppress the banner |

**Exit code:** `0` clean · `1` secrets found (at/above `--min-severity`) · `2` error.

## 🔒 Notes

- Secrets are **always masked** in output; the full value is never printed or written to the JSON.
- Detection is heuristic — treat findings as *candidates* to review, and rotate anything real.
- Files under `node_modules`, `.git`, `dist`, binaries, and files > 1 MiB are skipped by default.

## 🧪 Testing

```bash
npm test        # node --test — detection, masking, placeholder filtering, file skipping
```

## 📄 License

[MIT](LICENSE) © 2026 Ahmet Erdoğan · Built with [Claude Code](https://claude.com/claude-code).
