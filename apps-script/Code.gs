/**
 * AMMAN FO Inspection — Google Apps Script Web App API
 * POST text/plain JSON: { action, token, payload } → { ok, data, error }
 */

/**
 * === Database spreadsheet (pilih di sini) ===
 * Salin ID dari URL: https://docs.google.com/spreadsheets/d/ID_INI/edit
 * Jalankan fungsi linkExistingSpreadsheet() sekali dari editor — tidak membuat file baru.
 */
var FO_INSPECTION_SPREADSHEET_ID = '';

/** Set true untuk mengisi ulang WB_Store dari laporan SUBMITTED (sheet Reports tetap utuh). */
var FO_LINK_REBUILD_WB_STORE = true;

function doGet() {
  return jsonOut_({ ok: true, data: { service: 'AMMAN FO Inspection API', version: '1.8.0' } });
}

function doPost(e) {
  try {
    const body = JSON.parse(e.postData.contents || '{}');
    const action = body.action;
    const token = body.token || '';
    const payload = body.payload || {};
    if (!action) throw new Error('action wajib diisi');
    const data = ApiRouter_.handle(action, token, payload);
    return jsonOut_({ ok: true, data: data });
  } catch (err) {
    const msg = err && err.message ? err.message : String(err);
    return jsonOut_({ ok: false, error: msg });
  }
}

function jsonOut_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}

/** Sheet + seed + workbook — dipakai setup baru dan link spreadsheet lama. */
function prepareSpreadsheetDb_(ss, options) {
  options = options || {};
  var sheets = Db_.initSheets(ss);
  Db_.seedIfEmpty();
  Db_.seedLogsheetDefaults();
  if (typeof ShiftWorkbookExport_ !== 'undefined') ShiftWorkbookExport_.ensureWorkbookSheets();
  var rebuild = options.rebuildStore !== false && FO_LINK_REBUILD_WB_STORE;
  if (rebuild && typeof ShiftWorkbookExport_ !== 'undefined') {
    try { ShiftWorkbookExport_.rebuildStoreFromDb(Db_.loadDb()); } catch (e) {
      Logger.log('rebuildStoreFromDb: ' + (e && e.message ? e.message : e));
    }
  }
  return sheets || { created: [], existing: [] };
}

function spreadsheetIdForLink_() {
  var fromCode = String(FO_INSPECTION_SPREADSHEET_ID || '').trim();
  if (fromCode) return fromCode;
  return PropertiesService.getScriptProperties().getProperty('SPREADSHEET_ID') || '';
}

/**
 * Jalankan dari editor setelah isi FO_INSPECTION_SPREADSHEET_ID di atas.
 * Menghubungkan Apps Script ke spreadsheet yang sudah ada; data inspeksi & logsheet dipertahankan.
 */
function linkExistingSpreadsheet() {
  var id = spreadsheetIdForLink_();
  if (!id) {
    throw new Error(
      'Isi FO_INSPECTION_SPREADSHEET_ID di Code.gs (ID dari URL spreadsheet), lalu Run lagi.'
    );
  }
  var ss;
  try {
    ss = SpreadsheetApp.openById(id);
  } catch (e) {
    throw new Error('Tidak bisa membuka spreadsheet ' + id + '. Pastikan ID benar & akun deploy punya akses edit.');
  }
  PropertiesService.getScriptProperties().setProperty('SPREADSHEET_ID', id);
  var prepared = prepareSpreadsheetDb_(ss, { rebuildStore: FO_LINK_REBUILD_WB_STORE });
  var created = (prepared && prepared.created) || [];
  Logger.log('Terhubung ke: ' + ss.getName());
  Logger.log('Spreadsheet ID: ' + id);
  Logger.log('Sheet baru ditambahkan: ' + (created.length ? created.join(', ') : '(tidak ada)'));
  Logger.log('Data lama (Reports, Users, Logsheet, dll.) tidak dihapus.');
  Logger.log('Setelah mengubah .gs, Deploy → Manage deployments → Edit → New version.');
  return { spreadsheet_id: id, name: ss.getName(), sheets_created: created };
}

/**
 * Spreadsheet yang SUDAH dipakai: tambah sheet yang belum ada (mis. DatabaseFiles).
 * Tidak membuat spreadsheet baru, tidak menghapus data, tidak rebuild WB_Store.
 * Jalankan dari editor (pilih fungsi ini → Run) SETELAH Files.gs / Config.gs terbaru ada di project.
 */
function syncExistingSheets() {
  var id = spreadsheetIdForLink_();
  if (!id) {
    throw new Error(
      'Spreadsheet belum terhubung. Isi FO_INSPECTION_SPREADSHEET_ID di Code.gs, atau jalankan linkExistingSpreadsheet() sekali.'
    );
  }
  var ss;
  try {
    ss = SpreadsheetApp.openById(id);
  } catch (e) {
    throw new Error('Tidak bisa membuka spreadsheet ' + id + '.');
  }
  PropertiesService.getScriptProperties().setProperty('SPREADSHEET_ID', id);
  var sheets = Db_.initSheets(ss);
  var created = sheets.created || [];
  var msg = created.length
    ? ('Sheet baru: ' + created.join(', '))
    : 'Tidak ada sheet baru — semua tab dari Config sudah ada.';
  Logger.log('Spreadsheet: ' + ss.getName());
  Logger.log('ID: ' + id);
  Logger.log(msg);
  Logger.log('Data lama tidak diubah. Tidak membuat file spreadsheet baru.');
  try {
    SpreadsheetApp.getUi().alert(
      'Sinkron sheet',
      msg + '\n\nError "files.list tidak dikenal" = kode Web App masih lama.\nSalin Files.gs + ApiRouter.gs + Config.gs + Db.gs, lalu Deploy → New version.',
      SpreadsheetApp.getUi().ButtonSet.OK
    );
  } catch (e2) {}
  return { spreadsheet_id: id, name: ss.getName(), sheets_created: created, sheets_existing: sheets.existing || [] };
}

/** Jalankan sekali dari editor: buat Spreadsheet baru (jangan dipakai bila sudah punya file lama). */
function setupDatabase() {
  const ss = SpreadsheetApp.create('FO Inspection DB');
  const id = ss.getId();
  PropertiesService.getScriptProperties().setProperty('SPREADSHEET_ID', id);
  prepareSpreadsheetDb_(ss, { rebuildStore: true });
  Logger.log('Spreadsheet BARU dibuat. ID: ' + id);
  Logger.log('Bila Anda sudah punya spreadsheet lama, hapus file ini jika tidak perlu dan pakai linkExistingSpreadsheet() instead.');
  Logger.log('Setelah deploy Web App, salin URL /exec ke frontend/assets/js/config.js → API_URL');
}

/** Menu di Spreadsheet: terapkan filter tanggal/shift ke 3 lembar inspeksi */
function onOpen() {
  try {
    SpreadsheetApp.getUi()
      .createMenu('FO Inspection')
      .addItem('Terapkan filter (dari sheet Filter Laporan)', 'applyWorkbookFilterFromSheet')
      .addItem('Tambah sheet baru (spreadsheet lama)', 'syncExistingSheets')
      .addToUi();
  } catch (e) { /* UI tidak tersedia saat run dari editor */ }
}

function applyWorkbookFilterFromSheet() {
  if (typeof ShiftWorkbookExport_ === 'undefined') throw new Error('ShiftWorkbookExport belum terpasang');
  var result;
  Db_.read(function (db) {
    result = ShiftWorkbookExport_.applyFilterFromSheet(db);
  });
  SpreadsheetApp.getActiveSpreadsheet().toast('Filter diterapkan: ' + (result && result.date) + ' · ' + (result && result.shift), 'FO Inspection', 5);
}

