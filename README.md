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

## Coba cepat (mode demo)

Tanpa backend: data disimpan di **localStorage** browser.

```bash
cd frontend
python3 -m http.server 8080
```

Buka `http://localhost:8080` — login **trial** / **trial** (atau FO contoh `10700300` / `trial`).

## Produksi

1. Deploy **Apps Script** → salin URL Web App `/exec` ke [`frontend/assets/js/config.js`](frontend/assets/js/config.js) (`API_URL`).
2. Publish **GitHub Pages** dari folder `frontend/` (lihat [`docs/INSTALL.md`](docs/INSTALL.md)).
3. Push perubahan dengan [`scripts/push-github.sh`](scripts/push-github.sh).

## Akun trial (seed)

| Username | Password | Peran |
|----------|----------|--------|
| `trial` | `trial` | Admin |
| `trial.sup` | `trial` | Supervisor |
| `trial.maint` | `trial` | Maintenance |
| `10700300` | `trial` | FO (Grup A, FSF+FCF) |

Lihat PRD untuk alur bisnis lengkap.