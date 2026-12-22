# Google Apps Script — FO Inspection API

## File

| File | Fungsi |
|------|--------|
| `Code.gs` | Entry `doGet` / `doPost`, `setupDatabase()` |
| `Config.gs` | Konstanta sheet, timezone |
| `Db.gs` | Spreadsheet CRUD, seed user |
| `Auth.gs` | Token session (Cache) |
| `Photos.gs` | Upload base64 → Drive |
| `ApiRouter.gs` | Semua `action` API |

## Setup singkat

1. Upload / `clasp push` semua `.gs` + `appsscript.json`
2. Run **`setupDatabase`**
3. Deploy **Web App** (Anyone)
4. Tempel URL `/exec` ke `frontend/assets/js/config.js`

Folder `forms/` berisi PDF referensi; tidak wajib di-upload ke Apps Script untuk MVP (PDF dihasilkan di browser).