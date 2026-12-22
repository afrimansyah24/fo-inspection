/**
 * Spreadsheet persistence — satu baris per entitas (kolom A = id, B = JSON)
 */
var Db_ = (function () {
  function ss() { return SpreadsheetApp.openById(Config_.spreadsheetId()); }
  function sheet(name) {
    const sh = ss().getSheetByName(name);
    if (!sh) throw new Error('Sheet tidak ditemukan: ' + name);
    return sh;
  }
  function initSheets(spreadsheet) {
    const names = Object.values(Config_.SHEETS);
    names.forEach(function (n) {
      let sh = spreadsheet.getSheetByName(n);
      if (!sh) sh = spreadsheet.insertSheet(n);
      if (sh.getLastRow() === 0) {
        sh.getRange(1, 1, 1, 3).setValues([['id', 'json', 'updated_at']]);
        sh.setFrozenRows(1);
      }
    });
    try {
      const s1 = spreadsheet.getSheetByName('Sheet1');
      if (s1 && spreadsheet.getSheets().length > 1) spreadsheet.deleteSheet(s1);
    } catch (e) {}
  }
  function listEntities(sheetName) {
    const sh = sheet(sheetName);
    const last = sh.getLastRow();
    if (last < 2) return [];
    const rows = sh.getRange(2, 1, last, 2).getValues();
    const out = [];
    rows.forEach(function (row) {
      if (!row[0] || !row[1]) return;
      try { out.push(JSON.parse(row[1])); } catch (e) {}
    });
    return out;
  }
  function upsertEntity(sheetName, id, obj) {
    const sh = sheet(sheetName);
    const json = JSON.stringify(obj);
    const now = new Date().toISOString();
    const last = sh.getLastRow();
    if (last < 2) {
      sh.appendRow([id, json, now]);
      return;
    }
    const ids = sh.getRange(2, 1, last, 1).getValues().flat();
    const idx = ids.indexOf(id);
    if (idx >= 0) sh.getRange(idx + 2, 2, idx + 2, 3).setValues([[json, now]]);
    else sh.appendRow([id, json, now]);
  }
  function deleteEntity(sheetName, id) {
    const sh = sheet(sheetName);
    const last = sh.getLastRow();
    if (last < 2) return;
    const ids = sh.getRange(2, 1, last, 1).getValues().flat();
    const idx = ids.indexOf(id);
    if (idx >= 0) sh.deleteRow(idx + 2);
  }
  function loadDb() {
    return {
      users: listEntities(Config_.SHEETS.USERS),
      reports: listEntities(Config_.SHEETS.REPORTS),
      findings: listEntities(Config_.SHEETS.FINDINGS),
      tickets: listEntities(Config_.SHEETS.TICKETS),
      shutdown: listEntities(Config_.SHEETS.SHUTDOWN),
      draft_versions: loadDraftVersions_(),
      settings: { shift_day: '07:00–19:00', shift_night: '19:00–07:00', roster: {} },
    };
  }
  function loadDraftVersions_() {
    const sh = sheet(Config_.SHEETS.DRAFT_VERSIONS);
    const last = sh.getLastRow();
    const map = {};
    if (last < 2) return map;
    const rows = sh.getRange(2, 1, last, 2).getValues();
    rows.forEach(function (row) {
      if (!row[0] || !row[1]) return;
      try { map[row[0]] = JSON.parse(row[1]); } catch (e) {}
    });
    return map;
  }
  function saveDraftVersions_(map) {
    const sh = sheet(Config_.SHEETS.DRAFT_VERSIONS);
    sh.getRange(2, 1, Math.max(2, sh.getLastRow()), 3).clearContent();
    const keys = Object.keys(map);
    keys.forEach(function (rid) {
      sh.appendRow([rid, JSON.stringify(map[rid]), new Date().toISOString()]);
    });
  }
  function saveDb(db) {
    const lock = LockService.getScriptLock();
    lock.waitLock(30000);
    try {
      db.users.forEach(function (u) { upsertEntity(Config_.SHEETS.USERS, u.user_id, u); });
      db.reports.forEach(function (r) { upsertEntity(Config_.SHEETS.REPORTS, r.report_id, r); });
      db.findings.forEach(function (f) { upsertEntity(Config_.SHEETS.FINDINGS, f.finding_id, f); });
      db.tickets.forEach(function (t) { upsertEntity(Config_.SHEETS.TICKETS, t.ticket_id, t); });
      db.shutdown.forEach(function (s) { upsertEntity(Config_.SHEETS.SHUTDOWN, s.shutdown_id, s); });
      saveDraftVersions_(db.draft_versions || {});
    } finally { lock.releaseLock(); }
  }
  function withDb(mutator) {
    const lock = LockService.getScriptLock();
    lock.waitLock(30000);
    try {
      const db = loadDb();
      const result = mutator(db);
      saveDb(db);
      return result;
    } finally { lock.releaseLock(); }
  }
  function audit(action, userName, entity, entityId, detail) {
    const sh = sheet(Config_.SHEETS.AUDIT);
    sh.appendRow([new Date().toISOString(), userName || 'system', action, entity, entityId || '', detail || '']);
  }
  function seedIfEmpty() {
    const users = listEntities(Config_.SHEETS.USERS);
    if (users.length) return;
    const seedUsers = [
      { user_id: 'U-ADMIN', username: 'trial', name: 'Admin Trial', id_badge: 'trial', crew: 'A', role: 'ADMIN', area_pic: ['FSF', 'FCF', 'GH'], password: 'trial', must_change_password: false, active: true },
      { user_id: 'U-SUP', username: 'trial.sup', name: 'Rian Kusuma', id_badge: 'trial.sup', crew: 'A', role: 'SUPERVISOR', area_pic: ['FSF', 'FCF', 'GH'], password: 'trial', must_change_password: false, active: true },
      { user_id: 'U-MNT', username: 'trial.maint', name: 'Budi Santoso', id_badge: 'trial.maint', crew: 'B', role: 'MAINTENANCE', area_pic: [], password: 'trial', must_change_password: false, active: true },
      { user_id: 'U-FO-300', username: '10700300', name: 'Andi Pratama', id_badge: '10700300', crew: 'A', role: 'FO', area_pic: ['FSF', 'FCF'], password: 'trial', must_change_password: false, active: true },
      { user_id: 'U-FO-733', username: '10700733', name: 'Baskoro David Berlian', id_badge: '10700733', crew: 'B', role: 'FO', area_pic: ['GH'], password: 'trial', must_change_password: false, active: true },
      { user_id: 'U-FO-879', username: '10700879', name: 'Syamsul Bahri', id_badge: '10700879', crew: 'C', role: 'FO', area_pic: ['FCF'], password: 'trial', must_change_password: false, active: true },
      { user_id: 'U-FO-801', username: '10700801', name: 'Dimas Rafi Ainnurreza', id_badge: '10700801', crew: 'C', role: 'FO', area_pic: ['FSF'], password: 'trial', must_change_password: false, active: true },
    ];
    const db = { users: seedUsers, reports: [], findings: [], tickets: [], shutdown: [], draft_versions: {}, settings: {} };
    saveDb(db);
  }
  return {
    initSheets: initSheets,
    loadDb: loadDb,
    saveDb: saveDb,
    withDb: withDb,
    audit: audit,
    seedIfEmpty: seedIfEmpty,
    deleteEntity: deleteEntity,
  };
})();

