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
  Logger.log('Spreadsheet ID: ' + id);
  Logger.log('Setelah deploy Web App, salin URL /exec ke frontend/assets/js/config.js → API_URL');
}

