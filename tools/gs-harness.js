/* Mock harness to run Apps Script logic (Db_/Auth_/Photos_/ApiRouter_) in Node */
const fs = require('fs');
const vm = require('vm');
const path = require('path');

const GS_DIR = process.argv[2] || '/home/user/Dokumen/FO Inspection/apps-script';

// ---------- Spreadsheet mock ----------
class Sheet {
  constructor(name) { this.name = name; this.rows = []; } // rows[i] = array of cells (row 1 = index 0)
  getLastRow() {
    let last = 0;
    for (let i = 0; i < this.rows.length; i++) {
      const r = this.rows[i] || [];
      if (r.some((c) => c !== '' && c != null)) last = i + 1;
    }
    return last;
  }
  appendRow(arr) { this.rows.push(arr.slice()); }
  deleteRow(n) { this.rows.splice(n - 1, 1); }
  setFrozenRows() {}
  hideSheet() {}
  clear() { this.rows = []; }
  clearContents() { this.rows = []; }
  setColumnWidth() {}
  getRange(rowArg, colArg, numRowsArg, numColsArg) {
    const sheet = this;
    const row = rowArg, col = colArg;
    const numRows = numRowsArg === undefined ? 1 : numRowsArg;
    const numCols = numColsArg === undefined ? 1 : numColsArg;
    if (numRows < 1 || numCols < 1) throw new Error('Jumlah baris/kolom tidak valid: ' + numRows + 'x' + numCols);
    return {
      getValues() {
        const out = [];
        for (let r = 0; r < numRows; r++) {
          const src = sheet.rows[row - 1 + r] || [];
          const rr = [];
          for (let c = 0; c < numCols; c++) rr.push(src[col - 1 + c] === undefined ? '' : src[col - 1 + c]);
          out.push(rr);
        }
        return out;
      },
      setValues(vals) {
        // Apps Script: data rows must match range rows (and cols)
        if (vals.length !== numRows) throw new Error(`Jumlah baris pada data tidak cocok dengan jumlah baris pada rentang. Data ini memiliki ${vals.length} baris, tetapi rentang memiliki ${numRows} baris.`);
        if (vals.some((r) => r.length !== numCols)) throw new Error(`Jumlah kolom pada data tidak cocok dengan jumlah kolom pada rentang.`);
        for (let r = 0; r < numRows; r++) {
          const idx = row - 1 + r;
          if (!sheet.rows[idx]) sheet.rows[idx] = [];
          for (let c = 0; c < numCols; c++) sheet.rows[idx][col - 1 + c] = vals[r][c];
        }
        return this;
      },
      setFontWeight() { return this; },
      setBackground() { return this; },
      setNumberFormat() { return this; },
      createFilter() { return { remove() {} }; },
      getFilter() { return sheet.__filter || (sheet.__filter = { remove() {} }); },
      clearContent() {
        for (let r = 0; r < numRows; r++) {
          const tgt = sheet.rows[row - 1 + r];
          if (!tgt) continue;
          for (let c = 0; c < numCols; c++) tgt[col - 1 + c] = '';
        }
        return this;
      },
      getValue() {
        const v = sheet.rows[row - 1];
        return v && v[col - 1] !== undefined ? v[col - 1] : '';
      },
      setValue(val) {
        const idx = row - 1;
        if (!sheet.rows[idx]) sheet.rows[idx] = [];
        sheet.rows[idx][col - 1] = val;
        return this;
      },
      setColumnWidth() { return this; },
      setDataValidation() { return this; },
      clear() { sheet.rows = []; return this; },
    };
  }
}
class Spreadsheet {
  constructor(name) { this.name = name; this.sheets = [new Sheet('Sheet1')]; }
  getId() { return 'SS-' + this.name; }
  getSheetByName(n) { return this.sheets.find((s) => s.name === n) || null; }
  insertSheet(n) { const s = new Sheet(n); this.sheets.push(s); return s; }
  getSheets() { return this.sheets.slice(); }
  deleteSheet(s) { this.sheets = this.sheets.filter((x) => x !== s); }
}
const spreadsheets = {};
const props = {};
const cache = {};
const toDestroy = [];
const sandbox = {
  console, JSON, Math, Date, String, Number, Array, Object, RegExp, Error, Promise,
  Utilities_FAKE_NOW: null,
  SpreadsheetApp: {
    create(name) { const s = new Spreadsheet(name); spreadsheets[s.getId()] = s; return s; },
    openById(id) { if (!spreadsheets[id]) throw new Error('Spreadsheet tidak ditemukan: ' + id); return spreadsheets[id]; },
    newDataValidation() {
      return {
        requireValueInList() { return this; },
        setAllowInvalid() { return this; },
        build() { return {}; },
      };
    },
  },
  PropertiesService: {
    getScriptProperties() { return { getProperty: (k) => props[k] || null, setProperty: (k, v) => { props[k] = v; } }; },
  },
  CacheService: {
    getScriptCache() { return { put: (k, v, ttl) => { cache[k] = v; }, get: (k) => (cache[k] === undefined ? null : cache[k]), remove: (k) => { delete cache[k]; } }; },
  },
  LockService: { getScriptLock() { return { waitLock: () => {}, releaseLock: () => {} }; } },
  Utilities: {
    getUuid: () => 'uuid-' + Math.random().toString(36).slice(2, 10),
    formatDate: (d, tz, fmt) => { // supports yyyy-MM-dd and yyyy-MM-dd HH:mm
      const dt = (typeof d === 'number') ? new Date(d) : d;
      const y = dt.getFullYear(); const m = String(dt.getMonth() + 1).padStart(2, '0'); const dd = String(dt.getDate()).padStart(2, '0');
      if (String(fmt || '').indexOf('HH:mm') >= 0) return `${y}-${m}-${dd} ${String(dt.getHours()).padStart(2, '0')}:${String(dt.getMinutes()).padStart(2, '0')}`;
      return `${y}-${m}-${dd}`;
    },
    newBlob: () => ({}),
    base64Decode: () => [],
  },
  DriveApp: { getFolderById() { throw new Error('no drive'); }, createFolder() { return { getId: () => 'folder-1' }; }, Access: { ANYONE_WITH_LINK: 1 }, Permission: { VIEW: 1 } },
  Logger: { log: () => {} },
  ContentService: { MimeType: { JSON: 'json' }, createTextOutput: (t) => ({ text: t, setMimeType() { return this; } }) },
};
vm.createContext(sandbox);

const files = ['Config.gs', 'Shift.gs', 'Db.gs', 'Auth.gs', 'Photos.gs', 'Files.gs', 'Logsheet.gs', 'LogsheetSeed.gs', 'FoWorkbookMap.gs', 'InspectionExport.gs', 'ShiftWorkbookExport.gs', 'ApiRouter.gs', 'Code.gs'];
let code = '';
for (const f of files) code += fs.readFileSync(path.join(GS_DIR, f), 'utf8') + '\n';
vm.runInContext(code, sandbox, { filename: 'bundle.gs' });

// ---------- run tests ----------
// Jam palsu: 2026-12-23 10:00 WITA (DAY). Shift 06:00–18:00 Day, 18:00–06:00 Night.
const REAL_DATE = Date;
let FAKE_NOW = new REAL_DATE(2026, 11, 23, 10, 0, 0).getTime();
function FakeDate(...args) {
  if (!(this instanceof FakeDate)) return new REAL_DATE(FAKE_NOW).toString();
  if (args.length === 0) return new REAL_DATE(FAKE_NOW);
  return new REAL_DATE(...args);
}
FakeDate.now = () => FAKE_NOW;
FakeDate.parse = REAL_DATE.parse;
FakeDate.UTC = REAL_DATE.UTC;
FakeDate.prototype = REAL_DATE.prototype;
sandbox.Date = FakeDate;
sandbox.setNow = (y, mo, d, h, mi) => { FAKE_NOW = new REAL_DATE(y, mo - 1, d, h, mi || 0, 0).getTime(); };

sandbox.setupDatabase();
let call = (action, payload, token) => {
  const e = { postData: { contents: JSON.stringify({ action, token: token || '', payload: payload || {} }) } };
  const out = sandbox.doPost(e);
  return JSON.parse(out.text);
};
const results = [];
function ok(name, cond, extra) { results.push({ name, pass: !!cond, extra }); console.log((cond ? 'PASS ' : 'FAIL ') + name + (extra ? ' — ' + extra : '')); }
function step(name, fn) { try { fn(); } catch (e) { ok(name, false, 'THROW: ' + e.message); } }

step('seedIfEmpty idempoten (2x)', () => { sandbox.Db_.seedIfEmpty(); const r = call('auth.login', { username: 'admin', password: 'admin' }); if (!r.ok) throw new Error(r.error); const r2 = call('users.list', {}, r.data.token); ok('seed idempoten → 1 akun FO (admin disembunyikan)', r2.ok && r2.data.users.length === 1 && r2.data.users[0].username === 'trial', 'count=' + (r2.data && r2.data.users.length)); });

let token = '';
step('auth.login admin', () => {
  const r = call('auth.login', { username: 'admin', password: 'admin' });
  ok('login admin/admin ok (peran ADMIN)', r.ok && r.data.user.role === 'ADMIN', r.error || (r.data && r.data.user && r.data.user.name));
  if (r.ok) token = r.data.token;
});
step('auth.login trial FO', () => { const r = call('auth.login', { username: 'trial', password: 'trial' }); ok('login trial/trial ok (peran FO)', r.ok && r.data.user.role === 'FO', r.error || (r.data && r.data.user && r.data.user.name)); });
step('auth.login wrong', () => { const r = call('auth.login', { username: 'trial', password: 'x' }); ok('login wrong rejected', !r.ok && /salah/.test(r.error)); });
step('auth.me', () => { const r = call('auth.me', {}, token); ok('auth.me', r.ok && r.data.user.username === 'admin', r.error); });
step('users.list', () => { const r = call('users.list', {}, token); ok('users.list', r.ok && r.data.users.length === 1 && r.data.users.every((u) => !u.password) && !r.data.users.some((u) => u.role === 'ADMIN'), r.error); });
step('users.list no token', () => { const r = call('users.list', {}, ''); ok('no token rejected', !r.ok && /Sesi/.test(r.error)); });
step('users.create + update + reset', () => {
  let r = call('users.create', { username: '10700001', id_badge: '10700001', name: 'Test FO', crew: 'B', role: 'FO', area_pic: ['FSF'] }, token);
  ok('users.create', r.ok && r.data.user.user_id, r.error);
  const uid = r.ok ? r.data.user.user_id : '';
  r = call('users.update', { user_id: uid, name: 'Test FO 2', crew: 'C', role: 'FO', area_pic: ['FSF', 'GH'], active: true }, token);
  ok('users.update', r.ok && r.data.user.crew === 'C', r.error);
  r = call('users.resetPassword', { user_id: uid }, token);
  ok('users.resetPassword', r.ok && r.data.user.must_change_password === true, r.error);
  r = call('auth.login', { username: '10700001', password: 'trial' });
  ok('new user login trial', r.ok, r.error);
  const newId = uid;
  r = call('users.delete', { user_id: newId }, token);
  ok('users.delete akun FO baru', r.ok, r.error);
  r = call('users.delete', { user_id: 'U-ADMIN' }, token);
  ok('users.delete akun admin ditolak', !r.ok && /admin/i.test(r.error || ''), r.error);
  r = call('users.delete', { user_id: 'U-FO-TR' }, token);
  ok('users.delete akun FO trial default ditolak', !r.ok && /trial/i.test(r.error || ''), r.error);
});

// reports flow (as FO 10700300)
let foToken = '';
step('login FO', () => { const r = call('auth.login', { username: 'trial', password: 'trial' }); foToken = r.ok ? r.data.token : ''; ok('login FO trial', r.ok, r.error); });
let reportId = '';
let eqIdFSF = '';
const QR_FSF = 'FOI|area|LA-FSF';
const QR_GH = 'FOI|area|LA-GH';
step('logsheet.resolve FSF', () => {
  const r = call('logsheet.resolve', { qr_token: QR_FSF }, foToken);
  ok('logsheet.resolve legacy FSF', r.ok && r.data.mode === 'legacy_area' && r.data.area === 'FSF', r.error);
});
step('FO reports.create without QR denied', () => {
  const r = call('reports.create', { area: 'FSF', date: '2026-12-23', shift: 'DAY', inspection_type: 'AWAL' }, foToken);
  ok('FO must scan QR', !r.ok && /barcode|QR|Pindai/i.test(r.error || ''), r.error);
});
step('logsheet.equipment.list FSF (hasil seed legacy)', () => {
  const r = call('logsheet.equipment.list', { area_id: 'LA-FSF' }, foToken);
  ok('seed equipment FSF ada', r.ok && r.data.equipment.length > 0, r.error || ('n=' + (r.data && r.data.equipment.length)));
  if (r.ok && r.data.equipment.length) eqIdFSF = r.data.equipment[0].equipment_id;
});
step('reports.create via QR', () => {
  const r = call('reports.create', { qr_token: 'FOI|eq|' + eqIdFSF, date: '2026-12-23', shift: 'DAY', inspection_type: 'AWAL' }, foToken);
  ok('reports.create', r.ok && r.data.report.report_id, r.error); reportId = r.ok ? r.data.report.report_id : '';
  ok('reports.create menyimpan equipment_id + template_snapshot', r.ok && r.data.report.equipment_id === eqIdFSF && r.data.report.template_snapshot && r.data.report.template_snapshot.template && r.data.report.template_snapshot.template.groups.length > 0, r.ok ? '' : r.error);
});
step('reports.create slot sama → draft yang sama (tidak dobel)', () => {
  const r = call('reports.create', { qr_token: 'FOI|eq|' + eqIdFSF, date: '2026-12-23', shift: 'DAY', inspection_type: 'AWAL' }, foToken);
  ok('slot sama mengembalikan draft lama', r.ok && r.data.report.report_id === reportId, r.error);
});
step('shift.context (jam palsu 10:00 WITA → DAY)', () => {
  const r = call('shift.context', {}, foToken);
  ok('shift.context DAY 06:00–18:00', r.ok && r.data.shift === 'DAY' && r.data.workDate === '2026-12-23' && r.data.hours === '06:00–18:00', JSON.stringify(r.data || r.error));
});
step('FO reports.create shift salah ditolak', () => {
  const r = call('reports.create', { qr_token: QR_FSF, date: '2026-12-23', shift: 'NIGHT', inspection_type: 'AWAL' }, foToken);
  ok('shift salah ditolak', !r.ok && /Shift tidak sesuai/i.test(r.error || ''), r.error);
});
step('FO reports.create tanggal salah ditolak', () => {
  const r = call('reports.create', { qr_token: QR_FSF, date: '2026-12-22', shift: 'DAY', inspection_type: 'AWAL' }, foToken);
  ok('tanggal salah ditolak', !r.ok && /Tanggal kerja salah/i.test(r.error || ''), r.error);
});
step('shift Night sebelum 06:00 → workDate kemarin', () => {
  sandbox.setNow(2026, 12, 24, 2, 30);
  const r = call('shift.context', {}, foToken);
  sandbox.setNow(2026, 12, 23, 10, 0);
  ok('NIGHT dini hari → workDate 2026-12-23', r.ok && r.data.shift === 'NIGHT' && r.data.workDate === '2026-12-23' && r.data.hours === '18:00–06:00', JSON.stringify(r.data || r.error));
});

step('reports.saveDraft', () => {
  const r = call('reports.saveDraft', { report_id: reportId, values: { k1: '10' }, notes: {}, note_bottom: 'catatan', last_section: '1' }, foToken);
  ok('reports.saveDraft', r.ok && r.data.report.version === 1, r.error);
});
step('reports.get', () => { const r = call('reports.get', { report_id: reportId }, foToken); ok('reports.get', r.ok && r.data.report.values.k1 === '10' && r.data.versions.length === 1, r.error); });
step('reports.saveDraft 2', () => { const r = call('reports.saveDraft', { report_id: reportId, values: { k1: '11', k2: 'x' } }, foToken); ok('reports.saveDraft 2', r.ok && r.data.report.version === 2, r.error); });
step('reports.slotInfo', () => { const r = call('reports.slotInfo', { area: 'FSF', date: '2026-12-23', shift: 'DAY' }, foToken); ok('reports.slotInfo draft', r.ok && r.data.awalDraft && r.data.awalDraft.report_id === reportId, r.error); });
step('reports.prevRef', () => { const r = call('reports.prevRef', { area: 'FSF', date: '2026-12-23', shift: 'DAY' }, foToken); ok('reports.prevRef', r.ok && r.data.ref && r.data.ref.date === '2026-12-22', r.error); });
step('reports.list', () => { const r = call('reports.list', { mineOnly: false }, foToken); ok('reports.list', r.ok && r.data.reports.length >= 1 && r.data.reports[0].values === undefined, r.error); });
step('findings.create (draft)', () => {
  const r = call('findings.create', { report_id: reportId, param_id: 'l1', param_label: 'Param 1', value_at_finding: '11', description: 'Temuan uji', severity: 'HIGH', photos: [] }, foToken);
  ok('findings.create', r.ok && r.data.ticket.ticket_id === 'MT-0001', r.error);
});
step('reports.submit', () => { const r = call('reports.submit', { report_id: reportId }, foToken); ok('reports.submit', r.ok && r.data.report.status === 'SUBMITTED', r.error); });
step('reports.create slot submitted → ditolak (tidak dobel)', () => {
  const r = call('reports.create', { qr_token: 'FOI|eq|' + eqIdFSF, date: '2026-12-23', shift: 'DAY', inspection_type: 'AWAL' }, foToken);
  ok('slot sudah submitted ditolak', !r.ok && /sudah terisi submitted/i.test(r.error || ''), r.error);
});
step('InspectionLog sheet terisi sesuai logsheet', () => {
  const ss = spreadsheets[Object.keys(spreadsheets)[0]];
  const sh = ss.getSheetByName('InspectionLog');
  ok('InspectionLog sheet ada', !!sh, '');
  if (!sh) return;
  const head = sh.getRange(1, 1, 1, 18).getValues()[0];
  ok('header InspectionLog 18 kolom', head[0] === 'report_date' && head[11] === 'param_id' && head[17] === 'report_id', head.join(','));
  const n = sh.getLastRow() - 1;
  const first = sh.getRange(2, 1, 1, 18).getValues()[0];
  ok('baris InspectionLog dari report submitted', n > 0 && first[0] === '2026-12-23' && first[1] === 'DAY' && first[2] === 'AWAL' && first[3] === 'FSF' && first[17] === reportId && first[13] === 'FO Trial', 'rows=' + n + ' first=' + JSON.stringify(first));
});
step('reports.forPdf ada data', () => {
  const r = call('reports.forPdf', { date: '2026-12-23', shift: 'DAY', mode: 'combined', areas: ['FSF', 'FCF', 'GH'] }, foToken);
  const fsf = r.ok ? r.data.specs.find((x) => x.area === 'FSF') : null;
  ok('forPdf combined memuat FSF awal submitted', r.ok && fsf && fsf.awal && fsf.awal.report_id === reportId && fsf.akhir === null, r.error || JSON.stringify(r.data));
});
step('reports.forPdf tanpa data → alert', () => {
  const r = call('reports.forPdf', { date: '2026-01-01', shift: 'DAY', area: 'FSF' }, foToken);
  ok('forPdf tanpa data → error jelas', !r.ok && /Tidak ada data inspeksi/i.test(r.error || ''), r.error);
});
step('admin (bukan FO) tidak pernah memvalidasi shift / tetap bisa membuat laporan untuk migrasi', () => {
  const ad = call('auth.login', { username: 'admin', password: 'admin' });
  const r = call('reports.create', { qr_token: 'FOI|eq|' + eqIdFSF, date: '2026-12-21', shift: 'NIGHT', inspection_type: 'AKHIR' }, ad.ok ? ad.data.token : '');
  ok('admin boleh create lintas tanggal (tanpa assertFoSession)', r.ok && r.data.report, r.error);
  if (r.ok) {
    const id = r.data.report.report_id;
    call('reports.saveDraft', { report_id: id, values: { x: '1' } }, ad.data.token);
    const sub = call('reports.submit', { report_id: id }, ad.data.token);
    const st = call('reports.slotInfo', { area: 'FSF', date: '2026-12-21', shift: 'NIGHT' }, ad.data.token);
    ok('admin migrate NIGHT AKHIR 2026-12-21 tersimpan', sub.ok && st.ok && st.data.akhirSubmitted && st.data.akhirSubmitted.report_id === id, sub.error);
  }
});
step('saveDraft after submit rejected', () => { const r = call('reports.saveDraft', { report_id: reportId, values: {} }, foToken); ok('saveDraft locked', !r.ok && /terkunci/.test(r.error || ''), r.error); });
step('reports.history', () => { const r = call('reports.history', { area: 'FSF', param_id: 'k1', before_date: '2026-12-23', limit: 10 }, foToken); ok('reports.history (value k1 not stored)', r.ok && Array.isArray(r.data.items), r.error); });
step('reports.list submitted', () => { const r = call('reports.list', { status: 'SUBMITTED' }, foToken); ok('list submitted', r.ok && r.data.reports.some((x) => x.report_id === reportId), r.error); });
step('slotInfo submitted', () => { const r = call('reports.slotInfo', { area: 'FSF', date: '2026-12-23', shift: 'DAY' }, foToken); ok('slotInfo submitted', r.ok && r.data.awalSubmitted && r.data.awalSubmitted.report_id === reportId, r.error); });

// findings list + maintenance
step('findings.list', () => { const r = call('findings.list', {}, foToken); ok('findings.list', r.ok && r.data.findings.length === 1 && r.data.findings[0].ticket_status === 'OPEN', r.error); });
let mtToken = '';
step('login admin (bukan maintenance)', () => { const r = call('auth.login', { username: 'admin', password: 'admin' }); mtToken = r.ok ? r.data.token : ''; ok('login admin admin/admin', r.ok, r.error); });
step('maintenance.list', () => { const r = call('maintenance.list', {}, mtToken); ok('maintenance.list', r.ok && r.data.tickets.length === 1, r.error); });
step('logsheet.manualOptions', () => {
  const r = call('logsheet.manualOptions', {}, foToken);
  ok('logsheet.manualOptions', r.ok && Array.isArray(r.data.sections) && Array.isArray(r.data.equipment), r.error);
});
step('maintenance.createManual', () => {
  const r = call('maintenance.createManual', { plant_area: 'FSF', section_code: 'PS01', equipment_name: 'FA1001', description: 'Uji temuan manual', severity: 'LOW' }, foToken);
  ok('maintenance.createManual', r.ok && r.data.ticket && r.data.ticket.ticket_id, r.error);
});

step('maintenance.get', () => { const r = call('maintenance.get', { ticket_id: 'MT-0001' }, mtToken); ok('maintenance.get', r.ok && r.data.ticket.ticket_id === 'MT-0001' && r.data.finding && r.data.finding.finding_id === 'FND-0001', r.error); });
step('maintenance.update → IN_PROGRESS', () => {
  const r = call('maintenance.update', { ticket_id: 'MT-0001', status: 'IN_PROGRESS', progress: 50, note: 'mulai', pic_maintenance: 'Budi' }, mtToken);
  ok('maintenance.update IN_PROGRESS', r.ok && r.data.ticket.progress === 50 && r.data.ticket.status === 'IN_PROGRESS', r.error);
});
step('maintenance.update → SHUTDOWN', () => {
  const r = call('maintenance.update', { ticket_id: 'MT-0001', status: 'SHUTDOWN', progress: 50, target_date: '2026-12-30', note: 'saat shutdown' }, mtToken);
  ok('maintenance.update SHUTDOWN + shutdown item', r.ok && r.data.shutdown && r.data.shutdown.shutdown_id === 'SHD-0001', r.error);
});
step('shutdown.list', () => { const r = call('shutdown.list', {}, mtToken); ok('shutdown.list', r.ok && r.data.items.length === 1 && r.data.items[0].status === 'IN_PROGRESS', r.error); });
step('shutdown.update → DONE', () => {
  const r = call('shutdown.update', { shutdown_id: 'SHD-0001', status: 'DONE', progress: 100, note: 'selesai' }, mtToken);
  ok('shutdown.update DONE syncs ticket', r.ok && r.data.item.status === 'DONE' && r.data.ticket && r.data.ticket.status === 'DONE', r.error);
});
step('FO cannot update maintenance', () => { const r = call('maintenance.update', { ticket_id: 'MT-0001', status: 'OPEN' }, foToken); ok('FO forbidden maintenance.update', !r.ok && /Akses|Maintenance/.test(r.error || ''), r.error); });
step('dashboard.summary', () => { const r = call('dashboard.summary', {}, foToken); ok('dashboard.summary', r.ok && r.data.kpi && r.data.byArea && r.data.today, r.error); });
step('reopen as supervisor', () => {
  const s = call('auth.login', { username: 'admin', password: 'admin' }); const st = s.ok ? s.data.token : '';
  const r = call('reports.reopen', { report_id: reportId, reason: 'koreksi' }, st);
  ok('reports.reopen by supervisor', r.ok && r.data.report.status === 'REOPENED', r.error);
});
step('data persisted to sheets', () => {
  const ss = spreadsheets[Object.keys(spreadsheets)[0]];
  const reps = ss.getSheetByName('Reports');
  ok('Reports sheet has rows', reps.getLastRow() >= 2, 'lastRow=' + reps.getLastRow());
  const users = ss.getSheetByName('Users');
  ok('Users sheet hanya admin + trial (akun uji dihapus)', users.getLastRow() === 3, 'lastRow=' + users.getLastRow() + ' rows=' + JSON.stringify(users.rows.map((r) => (r || [])[0])));
  const tk = ss.getSheetByName('Tickets');
  ok('Tickets sheet has rows', tk.getLastRow() >= 2, 'lastRow=' + tk.getLastRow());
});
step('auth.logout', () => { const r = call('auth.logout', {}, foToken); ok('logout ok', r.ok, r.error); const r2 = call('auth.me', {}, foToken); ok('token revoked after logout', !r2.ok, r2.error); });

const failed = results.filter((x) => !x.pass);
console.log('\n==== ' + (failed.length ? failed.length + ' FAILED' : 'ALL PASS') + ' (' + results.length + ' checks) ====');
process.exit(failed.length ? 1 : 0);
