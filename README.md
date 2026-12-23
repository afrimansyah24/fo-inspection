# AMMAN FO Inspection

Aplikasi web **Double Flash Operation Report** untuk inspeksi **FSF**, **FCF**, dan **Gas Handling**: login per FO (ID badge), pengisian Awal/Akhir shift (Day/Night), draft, riwayat parameter, finding → maintenance, antrean shutdown, dan unduh PDF overlay 100% mengikuti template PDF asli.

## Struktur repo

| Folder | Isi |
|--------|-----|
| [`frontend/`](frontend/) | SPA statis (GitHub Pages) — HTML/CSS/JS, template form, PDF export |
| [`apps-script/`](apps-script/) | Backend Google Apps Script (Spreadsheet + Drive foto) |
| [`docs/PRD.md`](docs/PRD.md) | Product requirements |
| [`docs/INSTALL.md`](docs/INSTALL.md) | Panduan pemasangan lengkap |
| [`tools/`](tools/) | Pipeline ekstraksi template dari PDF (opsional, untuk regenerate `templates.js`) |

## Mode online (tanpa demo lokal)

Aplikasi **full online** — semua data tersimpan di backend Google Apps Script (`FO_CONFIG.API_URL`). Tidak ada lagi mode demo/localStorage untuk data.

URL aplikasi: `https://afrimansyah24.github.io/fo-inspection/` (root repo mengalihkan ke `frontend/index.html`).

## Produksi

1. Deploy **Apps Script** → salin URL Web App `/exec` ke [`frontend/assets/js/config.js`](frontend/assets/js/config.js) (`API_URL`).
2. Publish **GitHub Pages** dari folder `frontend/` (lihat [`docs/INSTALL.md`](docs/INSTALL.md)).
3. Push perubahan dengan [`scripts/push-github.sh`](scripts/push-github.sh).

## Akun trial (seed)

| Username | Password | Peran |
|----------|----------|--------|
| `admin` | `trial` | Site Admin (kelola akun FO & logsheet) |
| `trial` | `trial` | Admin operasi |
| `trial.sup` | `trial` | Supervisor |
| `trial.maint` | `trial` | Maintenance |
| `10700300` | `trial` | FO (Grup A, FSF+FCF) |

Lihat PRD untuk alur bisnis lengkap.