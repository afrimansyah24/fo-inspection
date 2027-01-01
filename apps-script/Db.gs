/**
 * Spreadsheet persistence — satu baris per entitas (kolom A = id, B = JSON)
 *
 * Penting: getRange(row, col, numRows) menerima jumlah baris data, BUKAN nomor
 * baris terakhir. Karena header ada di baris 1, jumlah baris data = last - 1.
 */
var Db_ = (function () {
  var COLLECTIONS = [
    { key: 'users', idField: 'user_id', sheet: 'USERS' },
    { key: 'reports', idField: 'report_id', sheet: 'REPORTS' },
    { key: 'findings', idField: 'finding_id', sheet: 'FINDINGS' },
    { key: 'tickets', idField: 'ticket_id', sheet: 'TICKETS' },
    { key: 'shutdown', idField: 'shutdown_id', sheet: 'SHUTDOWN' },
    { key: 'logsheet_areas', idField: 'area_id', sheet: 'LOGSHEET_AREAS' },
    { key: 'logsheet_equipment', idField: 'equipment_id', sheet: 'LOGSHEET_EQUIPMENT' },
    { key: 'db_files', idField: 'file_id', sheet: 'DATABASE_FILES' },
  ];

  function ss() { return SpreadsheetApp.openById(Config_.spreadsheetId()); }
  function sheet(name) {
    var sh = ss().getSheetByName(name);
    if (!sh) throw new Error('Sheet tidak ditemukan: ' + name);
    return sh;
  }
  function initSheets(spreadsheet) {
    var created = [];
    var existing = [];
    var names = Object.keys(Config_.SHEETS).map(function (k) { return Config_.SHEETS[k]; });
    names.forEach(function (n) {
      // InspectionLog punya header kolom sendiri (lihat InspectionExport_.syncReport)
      if (n === Config_.SHEETS.INSPECTION_LOG) return;
      var sh = spreadsheet.getSheetByName(n);
      if (!sh) {
        sh = spreadsheet.insertSheet(n);
        created.push(n);
      } else {
        existing.push(n);
      }
      if (sh.getLastRow() === 0) {
        sh.getRange(1, 1, 1, 3).setValues([['id', 'json', 'updated_at']]);
        sh.setFrozenRows(1);
      }
    });
    try {
      var s1 = spreadsheet.getSheetByName('Sheet1');
      if (s1 && spreadsheet.getSheets().length > 1) spreadsheet.deleteSheet(s1);
    } catch (e) {}
    return { created: created, existing: existing };
  }
  function listEntities(sheetName) {
    var sh = sheet(sheetName);
    var last = sh.getLastRow();
    if (last < 2) return [];
    var rows = sh.getRange(2, 1, last - 1, 2).getValues();
    var out = [];
    rows.forEach(function (row) {
      if (!row[0] || !row[1]) return;
      try { out.push(JSON.parse(row[1])); } catch (e) {}
    });
    return out;
  }
  function upsertEntity(sheetName, id, obj) {
    var sh = sheet(sheetName);
    var json = JSON.stringify(obj);
    var now = new Date().toISOString();
    var last = sh.getLastRow();
    if (last < 2) {
      sh.appendRow([id, json, now]);
      return;
    }
    var ids = sh.getRange(2, 1, last - 1, 1).getValues().map(function (r) { return r[0]; });
    var idx = ids.indexOf(id);
    if (idx >= 0) sh.getRange(idx + 2, 2, 1, 2).setValues([[json, now]]);
    else sh.appendRow([id, json, now]);
  }
  function deleteEntity(sheetName, id) {
    var sh = sheet(sheetName);
    var last = sh.getLastRow();
    if (last < 2) return;
    var ids = sh.getRange(2, 1, last - 1, 1).getValues().map(function (r) { return r[0]; });
    var idx = ids.indexOf(id);
    if (idx >= 0) sh.deleteRow(idx + 2);
  }
  function loadDraftVersions_() {
    var sh = sheet(Config_.SHEETS.DRAFT_VERSIONS);
    var last = sh.getLastRow();
    var map = {};
    if (last < 2) return map;
    var rows = sh.getRange(2, 1, last - 1, 2).getValues();
    rows.forEach(function (row) {
      if (!row[0] || !row[1]) return;
      try { map[row[0]] = JSON.parse(row[1]); } catch (e) {}
    });
    return map;
  }
  function saveDraftVersions_(map) {
    var sh = sheet(Config_.SHEETS.DRAFT_VERSIONS);
    var last = sh.getLastRow();
    if (last >= 2) sh.getRange(2, 1, last - 1, 3).clearContent();
    Object.keys(map).forEach(function (rid) {
      sh.appendRow([rid, JSON.stringify(map[rid]), new Date().toISOString()]);
    });
  }
  var DEFAULT_SETTINGS_ = {
    shift_day: '06:00–18:00',
    shift_night: '18:00–06:00',
    roster: {},
    wa_group_link: '',
    wa_message_template: 'Dear {discipline},\n\n{message}\n\n{description}\n\nNO: {sap_no}\nPIC:\n\n@\n\ncc:',
  };
  function loadSettings_() {
    var out = JSON.parse(JSON.stringify(DEFAULT_SETTINGS_));
    try {
      var rows = listEntities(Config_.SHEETS.META);
      var row = rows.find(function (x) { return x._id === 'settings'; });
      if (row) Object.keys(row).forEach(function (k) { if (k !== '_id') out[k] = row[k]; });
    } catch (e) {}
    return out;
  }
  function ensureCollectionSheets() {
    var spreadsheet = ss();
    COLLECTIONS.forEach(function (c) {
      var name = Config_.SHEETS[c.sheet];
      if (!name) return;
      var sh = spreadsheet.getSheetByName(name);
      if (!sh) {
        sh = spreadsheet.insertSheet(name);
        sh.getRange(1, 1, 1, 3).setValues([['id', 'json', 'updated_at']]);
        sh.setFrozenRows(1);
      } else if (sh.getLastRow() === 0) {
        sh.getRange(1, 1, 1, 3).setValues([['id', 'json', 'updated_at']]);
        sh.setFrozenRows(1);
      }
    });
  }
  function loadDb() {
    var db = {};
    ensureCollectionSheets();
    COLLECTIONS.forEach(function (c) { db[c.key] = listEntities(Config_.SHEETS[c.sheet]); });
    db.draft_versions = loadDraftVersions_();
    db.settings = loadSettings_();
    return db;
  }
  /** Snapshot JSON semua entitas — dipakai untuk mendeteksi entitas yang berubah saja. */
  function snapshot(db) {
    var snap = {};
    COLLECTIONS.forEach(function (c) {
      (db[c.key] || []).forEach(function (e) { snap[c.key + ':' + e[c.idField]] = JSON.stringify(e); });
    });
    snap['draft_versions'] = JSON.stringify(db.draft_versions || {});
    snap['settings'] = JSON.stringify(db.settings || {});
    return snap;
  }
  /** Simpan hanya entitas yang JSON-nya berbeda dari snapshot (plus yang baru). */
  function saveChanges(db, snap) {
    COLLECTIONS.forEach(function (c) {
      (db[c.key] || []).forEach(function (e) {
        var k = c.key + ':' + e[c.idField];
        var json = JSON.stringify(e);
        if (snap[k] !== json) upsertEntity(Config_.SHEETS[c.sheet], e[c.idField], e);
      });
    });
    var dv = JSON.stringify(db.draft_versions || {});
    if (snap['draft_versions'] !== dv) saveDraftVersions_(db.draft_versions || {});
    var st = JSON.stringify(db.settings || {});
    if (snap['settings'] !== st) {
      var payload = Object.assign({ _id: 'settings' }, db.settings || {});
      upsertEntity(Config_.SHEETS.META, 'settings', payload);
    }
  }
  /** Simpan SEMUA entitas (dipakai seed awal). */
  function saveDb(db) {
    saveChanges(db, {});
  }
  /** Baca-saja: tanpa lock & tanpa menulis ulang sheet. */
  function read(fn) {
    return fn(loadDb());
  }
  /** Mutasi: lock → load → mutator → simpan hanya yang berubah → unlock. */
  function withDb(mutator) {
    var lock = LockService.getScriptLock();
    lock.waitLock(30000);
    try {
      var db = loadDb();
      var snap = snapshot(db);
      var result = mutator(db);
      saveChanges(db, snap);
      return result;
    } finally {
      lock.releaseLock();
    }
  }
  function audit(action, userName, entity, entityId, detail) {
    var sh = sheet(Config_.SHEETS.AUDIT);
    sh.appendRow([new Date().toISOString(), userName || 'system', action, entity, entityId || '', detail || '']);
  }
  function seedIfEmpty() {
    var seedUsers = [
      { user_id: 'U-ADMIN', username: 'admin', name: 'Site Admin', id_badge: 'admin', crew: 'A', role: 'ADMIN', area_pic: [], password: 'admin', must_change_password: false, active: true },
      { user_id: 'U-FO-TR', username: 'trial', name: 'FO Trial', id_badge: 'trial', crew: 'A', role: 'FO', area_pic: ['FSF', 'FCF', 'GH'], password: 'trial', must_change_password: false, active: true },
      { user_id: 'U-CRO', username: 'cro', name: 'CRO Officer', id_badge: 'cro', crew: 'A', role: 'CRO', area_pic: [], password: 'cro', must_change_password: false, active: true },
    ];
    Db_.withDb(function (db) {
      db.users = db.users || [];
      seedUsers.forEach(function (su) {
        var idx = db.users.findIndex(function (x) {
          return String(x.username).toLowerCase() === String(su.username).toLowerCase();
        });
        if (idx < 0) db.users.push(JSON.parse(JSON.stringify(su)));
      });
    });
  }
  /** Isi area FSF/FCF/GH hanya jika sheet kosong; tidak menjalankan import legacy otomatis. */
  function seedLogsheetDefaults() {
    Db_.withDb(function (db) {
      if (typeof Logsheet_ === 'undefined') return;
      var hasEquip = (db.logsheet_equipment || []).length > 0;
      Logsheet_.seedDefaults(db, { force_import_legacy: !hasEquip });
    });
  }
  return {
    initSheets: initSheets,
    loadDb: loadDb,
    saveDb: saveDb,
    read: read,
    withDb: withDb,
    audit: audit,
    seedIfEmpty: seedIfEmpty,
    seedLogsheetDefaults: seedLogsheetDefaults,
    deleteEntity: deleteEntity,
  };
})();

