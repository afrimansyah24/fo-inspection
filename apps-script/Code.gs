/**
 * AMMAN FO Inspection — Google Apps Script Web App API
 * POST text/plain JSON: { action, token, payload } → { ok, data, error }
 */

function doGet() {
  return jsonOut_({ ok: true, data: { service: 'AMMAN FO Inspection API', version: 1 } });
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

/** Jalankan sekali dari editor: buat Spreadsheet + seed akun trial */
function setupDatabase() {
  const ss = SpreadsheetApp.create('FO Inspection DB');
  const id = ss.getId();
  PropertiesService.getScriptProperties().setProperty('SPREADSHEET_ID', id);
  Db_.initSheets(ss);
  Db_.seedIfEmpty();
  Db_.seedLogsheetDefaults();
  if (typeof ShiftWorkbookExport_ !== 'undefined') ShiftWorkbookExport_.ensureWorkbookSheets();
  if (typeof ShiftWorkbookExport_ !== 'undefined') {
    try { ShiftWorkbookExport_.rebuildStoreFromDb(Db_.loadDb()); } catch (e) {}
  }
  Logger.log('Spreadsheet ID: ' + id);
  Logger.log('Setelah deploy Web App, salin URL /exec ke frontend/assets/js/config.js → API_URL');
}

/** Menu di Spreadsheet: terapkan filter tanggal/shift ke 3 lembar inspeksi */
function onOpen() {
  try {
    SpreadsheetApp.getUi()
      .createMenu('FO Inspection')
      .addItem('Terapkan filter (dari sheet Filter Laporan)', 'applyWorkbookFilterFromSheet')
      .addToUi();
  } catch (e) { /* UI tidak tersedia saat run dari editor */ }
}

function applyWorkbookFilterFromSheet() {
  if (typeof ShiftWorkbookExport_ === 'undefined') throw new Error('ShiftWorkbookExport belum terpasang');
  var ss = SpreadsheetApp.openById(Config_.spreadsheetId());
  var sh = ss.getSheetByName(ShiftWorkbookExport_.FILTER_SHEET);
  if (!sh) throw new Error('Sheet Filter Laporan belum ada — jalankan setupDatabase');
  var date = String(sh.getRange('B2').getValue() || '');
  var shift = String(sh.getRange('B3').getValue() || 'DAY');
  Db_.read(function (db) {
    ShiftWorkbookExport_.applyFilter(date, shift, db);
  });
  SpreadsheetApp.getActiveSpreadsheet().toast('Filter diterapkan: ' + date + ' · ' + shift, 'FO Inspection', 5);
}

