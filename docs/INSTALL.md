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
   - `Code.gs`, `Config.gs`, `Db.gs`, `Auth.gs`, `Photos.gs`, `Shift.gs`, `Logsheet.gs`, `LogsheetSeed.gs`, `FoWorkbookMap.gs`, `InspectionExport.gs`, `ShiftWorkbookExport.gs`, `ApiRouter.gs`
   - **`LogsheetSeed.gs` wajib** di project Apps Script (seed equipment FSF/FCF/GH).
   - **Jangan menambahkan file `logsheet_seed.json` (atau `.json` lain) ke project Apps Script.** Editor menganggapnya manifes dan akan memunculkan error *Manifes tidak valid: kolom tidak diketahui: [FSF, FCF, GH]*. Artefak JSON hanya ada di repo: `tools/logsheet_seed.json` (untuk generate ulang `LogsheetSeed.gs`).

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
- Mengisi **dua akun default saja**: Admin `admin` / `admin` (role ADMIN — hanya kelola logsheet, kelola akun FO, PDF, pengaturan; tidak ada menu inspeksi) dan Field Operator `trial` / `trial` (role FO, PIC semua area). Akun default lain dihapus otomatis oleh `seedIfEmpty`.
- Membuat sheet **LogsheetAreas** / **LogsheetEquipment** dan area seed FSF / FCF / GH (token QR `FOI|area|LA-FSF`, dll.). Equipment seed berasal dari logsheet PDF lama dan dapat diedit/ditambah admin di menu **Kelola Logsheet**; QR per area dan per equipment dapat dicetak dari sana.
- Membuat sheet **InspectionLog** (header 18 kolom dibuat otomatis saat submit pertama): setiap report SUBMITTED ditulis satu baris per parameter dalam urutan logsheet (tanggal, shift, jenis, area, equipment, section, item, sub, unit, tipe input, param_id, nilai, FO, badge, crew, waktu submit, report_id). Sheet ini punya header sendiri sehingga dapat difilter per tanggal/shift layaknya tampilan PDF.
- Membuat sheet **Filter Laporan**, **WB_Store**, **WB_Map**, dan placeholder 3 lembar **FSF FO Inspection**, **FCF FO Inspection**, **Gas Handling Inspection**. Nilai Awal/Akhir terisi otomatis saat laporan di-submit; riwayat lama bisa dilihat lewat filter tanggal/shift.

#### Format Excel 100% sama (wajib sekali)

Agar tampilan di Spreadsheet **identik** dengan file *Double Flash Operation Report* resmi:

1. Buka file contoh di repo: [`frontend/assets/templates/fo-day-shift-template.xlsx`](../frontend/assets/templates/fo-day-shift-template.xlsx) (atau salinan Excel yang Anda kirim).
2. Di Spreadsheet **FO Inspection DB**, **salin (copy sheet)** ketiga tab berikut dari file Excel ke spreadsheet (Replace/overwrite sheet yang sudah ada jika nama sama):
   - `FSF FO Inspection`
   - `FCF FO Inspection`
   - `Gas Handling Inspection`
3. Biarkan sheet **Filter Laporan** (isi kolom **B2** = tanggal `YYYY-MM-DD`, **B3** = `DAY` atau `NIGHT`).
4. Menu **FO Inspection → Terapkan filter** (atau ubah tanggal/shift lalu jalankan menu itu) untuk mengisi kolom Start/End Shift dari data submit FO.

Area/parameter/equipment **baru** dari Kelola Logsheet akan ditambahkan otomatis sebagai baris baru di ketiga lembar saat filter diterapkan (backend `registerDynamicParams_`).

Di aplikasi web: menu **Download PDF** juga punya tombol **Unduh Excel (format resmi)** — memakai template yang sama dari GitHub Pages.

Setelah deploy terbaru, jalankan sekali lagi **`setupDatabase`** atau panggil API **`logsheet.seed`** (login sebagai admin) bila spreadsheet lama belum punya data logsheet. Bila spreadsheet lama sudah ada, jalankan `Db_.seedIfEmpty()` dari editor untuk merapikan akun default (admin + trial) dan mengisi logsheet.

**Shift kerja:** Day 06:00–18:00, Night 18:00–06:00 (WITA, 12 jam). Shift Night yang dimulai sebelum pukul 06:00 memakai tanggal kerja hari sebelumnya. Backend menolak (`Shift_.assertFoSession`) pembuatan inspeksi FO bila shift atau tanggal tidak sesuai jam server saat itu; Night pada tanggal kerja yang sama tetap diizinkan sampai 06:00.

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
| *Manifes tidak valid: kolom tidak diketahui [FSF, FCF, GH]* | Hapus file `logsheet_seed.json` dari project GAS. Hanya pakai `LogsheetSeed.gs`. |
| *SyntaxError: Invalid or unexpected token* baris 2 `LogsheetSeed.gs` | Baris 2 **bukan** JSON mentah (`{"FSF":…}`). Ganti **seluruh isi** file dengan [`LogsheetSeed.gs`](../apps-script/LogsheetSeed.gs) dari repo (harus diawali `var LogsheetSeedData_ = (function () {` lalu `JSON.parse`). Jangan copy-paste hanya isi `tools/logsheet_seed.json`. Regenerate lokal: `python3 tools/export_logsheet_seed.py`. |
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
