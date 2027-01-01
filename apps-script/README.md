# Google Apps Script — FO Inspection API

## File

| File | Fungsi |
|------|--------|
| `Code.gs` | Entry `doGet` / `doPost`, `setupDatabase()` |
| `Config.gs` | Konstanta sheet, timezone |
| `Db.gs` | Spreadsheet CRUD, seed user |
| `Auth.gs` | Token session (Cache) |
| `Photos.gs` | Upload base64 → Drive |
| `Files.gs` | Database File (PFD/PID) → Drive, sheet `DatabaseFiles` otomatis |
| `ApiRouter.gs` | Semua `action` API |
| `Shift.gs` | Konteks shift 06:00–06:00, validasi FO |
| `Logsheet.gs` | Master area/equipment/parameter + QR |
| `LogsheetSeed.gs` | Data seed legacy FSF/FCF/GH |
| `InspectionExport.gs` | Sheet **InspectionLog** saat submit |
| `FoWorkbookMap.gs` | Peta sel F/G per `param_id` (dari template Excel) |
| `ShiftWorkbookExport.gs` | 3 lembar inspeksi FO + **Filter Laporan** + auto isi saat submit |

**Jangan upload `logsheet_seed.json` ke Apps Script** — file `.json` di root project dianggap manifes (error kolom FSF/FCF/GH). Seed sudah ada di `LogsheetSeed.gs`.

**Error sintaks baris 2 di `LogsheetSeed.gs`:** biasanya isi file hanya JSON (`{"FSF":…}`) tanpa JavaScript. Salin ulang file `.gs` lengkap dari repo, atau jalankan `python3 tools/export_logsheet_seed.py` lalu `clasp push`. Baris pertama kode harus `var LogsheetSeedData_ = (function () {`, bukan `{`.

## Setup singkat

1. Upload / `clasp push` semua `.gs` + `appsscript.json` (termasuk `Files.gs` bila ada)
2. Spreadsheet **baru**: Run **`setupDatabase`**. Spreadsheet **lama**: jangan `setupDatabase` — Run **`linkExistingSpreadsheet`** sekali, lalu untuk sheet tambahan (mis. `DatabaseFiles`) Run **`syncExistingSheets`**
3. Deploy **Web App** → **New version** (bukan hanya save di editor)
4. Tempel URL `/exec` ke `frontend/assets/js/config.js`

`syncExistingSheets()` hanya menambah tab yang belum ada. Tidak membuat spreadsheet baru dan tidak menghapus data.
Error `Aksi tidak dikenal: files.list` artinya Web App masih kode lama — `Files.gs` harus ada di project, lalu Deploy New version. Bukan karena sheet belum dibuat.

Folder `forms/` berisi PDF referensi; tidak wajib di-upload ke Apps Script untuk MVP (PDF dihasilkan di browser).