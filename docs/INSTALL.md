# Panduan pemasangan AMMAN FO Inspection

Dokumen ini menjelaskan cara menjalankan frontend di **GitHub Pages**, backend di **Google Apps Script**, menghubungkan keduanya, dan **push otomatis** dari terminal.

---

## 1. Prasyarat

- Akun Google (untuk Apps Script + Spreadsheet + Drive)
- Akun GitHub (untuk hosting frontend)
- Git di komputer: `git --version`
- (Opsional) Node.js untuk tool ekstraksi PDF di folder `tools/`

---


## 2. Frontend — GitHub Pages

### 2.1 Buat repository

```bash
cd "/home/user/Dokumen/FO Inspection"
git init
git add .
git commit -m "Initial FO Inspection app"
```

Buat repo kosong di GitHub (mis. `username/fo-inspection`), lalu:

```bash
git remote add origin https://github.com/USERNAME/fo-inspection.git
git branch -M main
git push -u origin main
```

### 2.2 Aktifkan GitHub Pages

Di GitHub: **Settings → Pages → Build and deployment**

- **Source**: Deploy from a branch  
- **Branch**: `main`  
- **Folder**: `/frontend` (jika opsi tersedia) **atau** gunakan workflow di bawah jika hanya ada `/ (root)`

Jika Pages hanya bisa dari root, salin isi `frontend/` ke root **atau** gunakan Actions:

Buat file `.github/workflows/pages.yml` (sudah disediakan di `scripts/pages-workflow.yml` — salin ke `.github/workflows/pages.yml`).

Setelah deploy, URL frontend: `https://USERNAME.github.io/fo-inspection/` (atau sesuai nama repo).Repo ini memiliki `index.html` di root yang mengalihkan ke `frontend/index.html` (dan `.nojekyll` agar tidak diproses Jekyll), sehingga URL root langsung membuka aplikasi meski Pages memakai *Deploy from a branch main / (root)*. Alternatif yang disarankan: **Settings → Pages → Source: GitHub Actions** (workflow `.github/workflows/pages.yml` sudah mengunggah folder `frontend/`).

### 2.3 Konfigurasi API backend

Edit [`frontend/assets/js/config.js`](../frontend/assets/js/config.js):

```javascript
window.FO_CONFIG = {
  API_URL: 'https://script.google.com/macros/s/XXXX/exec',  // URL Web App Apps Script
  APP_NAME: 'AMMAN FO Inspection',
};
```

`API_URL` **wajib** diisi — aplikasi berjalan full online, tanpa mode demo/localStorage.

---

## 3. Backend — Google Apps Script

### 3.1 Buat project

1. Buka [Google Apps Script](https://script.google.com) → **New project**.
2. Salin semua file dari folder [`apps-script/`](../apps-script/) ke project:
   - `appsscript.json` (Project settings → tampilkan manifest, atau gunakan **clasp**)
   - `Code.gs`, `Config.gs`, `Db.gs`, `Auth.gs`, `Photos.gs`, `ApiRouter.gs`

**Metode clasp (disarankan jika terpasang):**

```bash
npm install -g @google/clasp
clasp login
cd apps-script
clasp create --title "FO Inspection API" --type standalone
# Salin .clasp.json, lalu:
clasp push
```

### 3.2 Inisialisasi database

Di editor Apps Script, pilih fungsi **`setupDatabase`** → **Run**.

- Membuat Spreadsheet **FO Inspection DB**
- Menulis `SPREADSHEET_ID` ke Script Properties
- Mengisi akun trial awal (Site Admin `admin`, Admin `trial`, Supervisor, Maintenance, FO contoh)
- Membuat sheet **LogsheetAreas** / **LogsheetEquipment** dan area seed FSF / FCF / GH (token QR `FOI|area|LA-FSF`, dll.)

Setelah deploy terbaru, jalankan sekali lagi **`setupDatabase`** atau panggil API **`logsheet.seed`** (login sebagai admin) bila spreadsheet lama belum punya data logsheet.

Salin **Spreadsheet ID** dari log jika perlu backup manual.

### 3.3 Deploy Web App

1. **Deploy → New deployment**
2. Type: **Web app**
3. Execute as: **Me**
4. Who has access: **Anyone** (pengguna login lewat aplikasi, bukan Google Account publik)
5. Salin URL yang berakhiran **`/exec`** → paste ke `config.js` → `API_URL`

### 3.4 CORS / POST

Frontend mengirim `POST` dengan body JSON sebagai `text/plain` (politik Apps Script). Pastikan deployment **versi terbaru** setelah setiap `clasp push`.

### 3.5 Foto finding / maintenance

Foto base64 dari browser diunggah ke folder Drive **FO Inspection Photos** (otomatis dibuat). Link dibuat **Anyone with link can view** agar bisa ditampilkan di UI.

---

## 4. PDF template

File PDF asli disalin ke:

- `frontend/assets/forms/{fsf,fcf,gh}.pdf` — dipakai `pdf-lib` di browser untuk unduhan
- `apps-script/forms/` — arsip untuk tim (export PDF tetap di frontend)

Regenerate struktur form (jika PDF berubah): lihat komentar di `tools/build_templates.py` di README proyek / PRD.

---

## 5. Push dari terminal

### 5.1 Skrip sekali jalan

```bash
./scripts/push-github.sh "Pesan commit"
```

Skrip akan `git add`, `commit` (jika ada perubahan), dan `push` ke `origin` cabang saat ini.

### 5.2 Alias shell (opsional)

Tambahkan ke `~/.bashrc` atau `~/.config/fish/config.fish`:

```bash
alias fo-push='cd "/path/ke/FO Inspection" && ./scripts/push-github.sh'
```

### 5.3 Watch otomatis (opsional)

Push setiap ada perubahan file (debounce 30 detik):

```bash
./scripts/watch-push.sh
```

Perlu `inotify-tools` (`inotifywait`) di Linux.

### 5.4 Backend Apps Script

Setelah edit file di `apps-script/`:

```bash
cd apps-script && clasp push && clasp deploy
```

Atau deploy manual dari UI **Deploy → Manage deployments → Edit → New version**.

---

## 6. Keamanan produksi

- Ganti password default semua akun trial setelah UAT.
- Pertimbangkan hash password (saat ini plain text di Sheet — sesuai MVP; tingkatkan di fase berikutnya).
- Batasi sharing Spreadsheet hanya ke admin.
- Audit log ada di sheet **Audit**.

---

## 7. Troubleshooting

| Gejala | Solusi |
|--------|--------|
| Login gagal di Pages, OK di lokal | `API_URL` kosong/salah; atau Web App belum deploy *Anyone* |
| `SPREADSHEET_ID belum diset` | Jalankan `setupDatabase()` sekali |
| PDF kosong / error font | Pastikan `vendor/pdf-lib.min.js` dan `assets/forms/*.pdf` ter-load (cek Network tab) |
| Draft hilang | Pastikan backend Apps Script aktif (login berhasil) dan Spreadsheet tidak dihapus |
| Foto tidak muncul | Cek izin folder Drive; buka URL foto di tab baru |

---

## 8. Struktur API

Semua aksi: `POST` JSON `{ "action": "reports.list", "token": "...", "payload": { ... } }`  
Respons: `{ "ok": true, "data": { ... } }` atau `{ "ok": false, "error": "..." }`

Daftar `action` mengikuti [`frontend/assets/js/api.js`](../frontend/assets/js/api.js) dan handler di [`apps-script/ApiRouter.gs`](../apps-script/ApiRouter.gs).
