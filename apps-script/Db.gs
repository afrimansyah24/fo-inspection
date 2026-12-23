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
  ];

  function ss() { return SpreadsheetApp.openById(Config_.spreadsheetId()); }
  function sheet(name) {
    var sh = ss().getSheetByName(name);
    if (!sh) throw new Error('Sheet tidak ditemukan: ' + name);
    return sh;
  }
  function initSheets(spreadsheet) {
    var names = Object.keys(Config_.SHEETS).map(function (k) { return Config_.SHEETS[k]; });
    names.forEach(function (n) {
      var sh = spreadsheet.getSheetByName(n);
      if (!sh) sh = spreadsheet.insertSheet(n);
      if (sh.getLastRow() === 0) {
        sh.getRange(1, 1, 1, 3).setValues([['id', 'json', 'updated_at']]);
        sh.setFrozenRows(1);
      }
    });
    try {
      var s1 = spreadsheet.getSheetByName('Sheet1');
      if (s1 && spreadsheet.getSheets().length > 1) spreadsheet.deleteSheet(s1);
    } catch (e) {}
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
  function loadDb() {
    var db = {};
    COLLECTIONS.forEach(function (c) { db[c.key] = listEntities(Config_.SHEETS[c.sheet]); });
    db.draft_versions = loadDraftVersions_();
    db.settings = { shift_day: '07:00–19:00', shift_night: '19:00–07:00', roster: {} };
    return db;
  }
  /** Snapshot JSON semua entitas — dipakai untuk mendeteksi entitas yang berubah saja. */
  function snapshot(db) {
    var snap = {};
    COLLECTIONS.forEach(function (c) {
      (db[c.key] || []).forEach(function (e) { snap[c.key + ':' + e[c.idField]] = JSON.stringify(e); });
    });
    snap['draft_versions'] = JSON.stringify(db.draft_versions || {});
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
      { user_id: 'U-ADMIN', username: 'admin', name: 'Site Admin', id_badge: 'admin', crew: 'A', role: 'ADMIN', area_pic: [], password: 'trial', must_change_password: false, active: true },
      { user_id: 'U-ADMIN-TR', username: 'trial', name: 'Admin Trial', id_badge: 'trial', crew: 'A', role: 'ADMIN', area_pic: ['FSF', 'FCF', 'GH'], password: 'trial', must_change_password: false, active: true },
      { user_id: 'U-SUP', username: 'trial.sup', name: 'Rian Kusuma', id_badge: 'trial.sup', crew: 'A', role: 'SUPERVISOR', area_pic: ['FSF', 'FCF', 'GH'], password: 'trial', must_change_password: false, active: true },
      { user_id: 'U-MNT', username: 'trial.maint', name: 'Budi Santoso', id_badge: 'trial.maint', crew: 'B', role: 'MAINTENANCE', area_pic: [], password: 'trial', must_change_password: false, active: true },
      { user_id: 'U-FO-300', username: '10700300', name: 'Andi Pratama', id_badge: '10700300', crew: 'A', role: 'FO', area_pic: ['FSF', 'FCF'], password: 'trial', must_change_password: false, active: true },
      { user_id: 'U-FO-733', username: '10700733', name: 'Baskoro David Berlian', id_badge: '10700733', crew: 'B', role: 'FO', area_pic: ['GH'], password: 'trial', must_change_password: false, active: true },
      { user_id: 'U-FO-879', username: '10700879', name: 'Syamsul Bahri', id_badge: '10700879', crew: 'C', role: 'FO', area_pic: ['FCF'], password: 'trial', must_change_password: false, active: true },
      { user_id: 'U-FO-801', username: '10700801', name: 'Dimas Rafi Ainnurreza', id_badge: '10700801', crew: 'C', role: 'FO', area_pic: ['FSF'], password: 'trial', must_change_password: false, active: true },
    ];
    // Idempoten: tambahkan akun yang belum ada saja (aman dijalankan berulang).
    var existing = listEntities(Config_.SHEETS.USERS);
    var have = {};
    existing.forEach(function (u) { have[String(u.username).toLowerCase()] = true; });
    var missing = seedUsers.filter(function (u) { return !have[String(u.username).toLowerCase()]; });
    if (!missing.length) return;
    Db_.withDb(function (db) {
      db.users = (db.users || []).concat(missing);
      if (typeof Logsheet_ !== 'undefined') Logsheet_.seedDefaults(db);
    });
  }
  function seedLogsheetDefaults() {
    Db_.withDb(function (db) {
      if (typeof Logsheet_ !== 'undefined') Logsheet_.seedDefaults(db);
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

