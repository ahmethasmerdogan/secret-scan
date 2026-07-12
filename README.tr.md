<div align="center">

# 🔍 secret-scan

**Kodundaki sızmış sırları tarayan sıfır bağımlılıklı CLI — şık, renkli bir terminal arayüzüyle.**

[![CI](https://github.com/ahmethasmerdogan/secret-scan/actions/workflows/ci.yml/badge.svg)](https://github.com/ahmethasmerdogan/secret-scan/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/license-MIT-blue.svg)](LICENSE)
[![Node](https://img.shields.io/badge/node-%E2%89%A518-brightgreen.svg)](package.json)
[![Dependencies](https://img.shields.io/badge/dependencies-zero-brightgreen.svg)](package.json)

[English](README.md) · **Türkçe**

</div>

---

`sscan`, kodunda olmaması gereken sırları bulur — API anahtarı, token, private key, sabit-kodlu parola ve commit'lenmiş `.env` dosyaları — sen push etmeden önce. Tek, denetlenebilir, **sıfır bağımlılıklı** bir Node.js CLI'si ve gerçekten şık bir terminal çıktısı sunar. Sırlar her zaman **maskelenir**; tam değer asla yazdırılmaz.

## ✨ Özellikler

- **Kural tabanlı tespit** (düşük yanlış-pozitif): AWS, GitHub, Stripe, Slack, Google, SendGrid, npm, private-key blokları, JWT, DB bağlantı dizeleri ve sabit-kodlu `secret = "…"` atamaları.
- **Entropi tabanlı** jenerik sır tespiti; gürültüyü azaltmak için hash/UUID/placeholder filtresi.
- **Hassas dosya tespiti** — commit'lenmiş `.env`, `*.pem`, `id_rsa`, keystore işaretlenir (`.env.example` güvenli sayılır).
- **Maskeli çıktı** — yalnızca ilk birkaç karakter gösterilir, gerisi `••••`.
- **Pre-commit uyumlu** — `--staged` yalnızca staged değişiklikleri tarar; sıfır olmayan çıkış kodu commit'i/CI'yi düşürür.
- **Makine-okunur** `--json`, ayarlanabilir `--min-severity`, `--no-color`.
- **Sıfır bağımlılık**, hızlı, Node ≥ 18.

## 📦 Kurulum

```bash
git clone https://github.com/ahmethasmerdogan/secret-scan.git
cd secret-scan
npm install -g .        # global `sscan` komutunu kurar
sscan --help
```

> npm global bin dizini `PATH`'te değilse: `export PATH="$(npm config get prefix)/bin:$PATH"`.

## 🚀 Kullanım

```bash
sscan                          # mevcut dizini tara
sscan src/ config/             # belirli yolları tara
sscan --repo owner/ad          # HERHANGİ bir GitHub reposunu tara (klonla → tara → sil)
sscan --staged                 # pre-commit: yalnızca staged dosyalar
sscan --json > report.json     # CI / araçlar (sırlar maskeli kalır)
```

### Herhangi bir GitHub reposunu tara

`--repo`'yu herhangi bir repoya yönelt (seninki ya da başkasının). Geçici bir dizine sığ (shallow) klonlanır, taranır ve klon sonra silinir. Public repolar auth istemez; private repolar `gh`/`git` kimlik bilgilerini kullanır.

```bash
sscan --repo ahmethasmerdogan/hcrypt
sscan --repo https://github.com/owner/ad
```

Örnek çıktı:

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

Sırları commit'e hiç girmeden engelle. `.git/hooks/pre-commit` içine ekle (ve `chmod +x`):

```bash
#!/bin/sh
sscan --staged || {
  echo "Commit engellendi: olası sır tespit edildi. 'sscan --staged' ile incele."
  exit 1
}
```

## ⚙️ Seçenekler

| Seçenek | Açıklama |
|---|---|
| `--repo <owner/ad>` | Uzak bir GitHub reposunu tara (sığ klonla → tara → sil); URL de kabul eder |
| `--staged` | Yalnızca git-staged dosyaları tara (pre-commit) |
| `--min-severity <s>` | Şu ve üstünde başarısız (kod 1): `critical\|high\|medium\|low` (varsayılan `medium`) |
| `--no-entropy` | Yüksek-entropi tespitini kapat |
| `--entropy <n>` | Entropi eşiği (bit/karakter, varsayılan `4.0`) |
| `--json` | Makine-okunur çıktı (sırlar maskeli) |
| `--no-color` | Renkli çıktıyı kapat |
| `--quiet` | Banner'ı gizle |

**Çıkış kodu:** `0` temiz · `1` sır bulundu (`--min-severity` ve üstü) · `2` hata.

## 🔒 Notlar

- Sırlar çıktıda **her zaman maskelidir**; tam değer asla yazdırılmaz veya JSON'a yazılmaz.
- Tespit sezgiseldir — bulguları incelenecek *aday* olarak gör ve gerçek olanları yenile (rotate).
- `node_modules`, `.git`, `dist`, ikili dosyalar ve > 1 MiB dosyalar varsayılan olarak atlanır.

## 🧪 Test

```bash
npm test        # node --test — tespit, maskeleme, placeholder filtresi, dosya atlama
```

## 📄 Lisans

[MIT](LICENSE) © 2026 Ahmet Erdoğan · Built with [Claude Code](https://claude.com/claude-code).
