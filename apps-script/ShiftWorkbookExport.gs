/**
 * Tiga lembar inspeksi FO (format template Excel) + sheet Filter + WB_Store.
 * Nilai Awal/Akhir diisi otomatis saat submit; filter tanggal/shift untuk riwayat.
 */
var ShiftWorkbookExport_ = (function () {
  var AREA_SHEET = {
    FSF: 'FSF FO Inspection',
    FCF: 'FCF FO Inspection',
    GH: 'Gas Handling Inspection',
  };
  var FILTER_SHEET = 'Filter Laporan';
  var STORE_SHEET = 'WB_Store';
  var MAP_SHEET = 'WB_Map';

  var STORE_HEAD = ['report_date', 'shift', 'area', 'param_id', 'awal', 'akhir', 'unit', 'note', 'fo_name', 'fo_badge', 'updated_at'];

  function ss_() { return SpreadsheetApp.openById(Config_.spreadsheetId()); }

  function ensureFilterSheet_(spreadsheet) {
    var sh = spreadsheet.getSheetByName(FILTER_SHEET);
    if (!sh) sh = spreadsheet.insertSheet(FILTER_SHEET);
    if (sh.getRange('A1').getValue() !== 'Filter laporan inspeksi FO') {
      sh.clear();
      sh.getRange(1, 1, 8, 4).setValues([
        ['Filter laporan inspeksi FO', '', '', ''],
        ['Tanggal kerja (YYYY-MM-DD)', '', '', 'Contoh: 2026-12-26'],
        ['Shift', 'DAY', '', 'DAY atau NIGHT'],
        ['', '', '', ''],
        ['Setelah ubah tanggal/shift:', '', '', ''],
        ['• Spreadsheet: menu FO Inspection → Terapkan filter', '', '', ''],
        ['• Aplikasi web: Download Excel / admin refresh', '', '', ''],
        ['Peringatan', 'Impor tab template dari file Excel asli sekali agar tampilan 100% sama (lihat INSTALL.md).', '', ''],
      ]);
      sh.getRange('B2').setNumberFormat('@');
      var rule = SpreadsheetApp.newDataValidation().requireValueInList(['DAY', 'NIGHT'], true).setAllowInvalid(false).build();
      sh.getRange('B3').setDataValidation(rule);
      sh.setColumnWidth(1, 220);
      sh.setColumnWidth(2, 140);
      sh.setColumnWidth(4, 320);
    }
    return sh;
  }

  function ensureStoreSheet_(spreadsheet) {
    var sh = spreadsheet.getSheetByName(STORE_SHEET);
    if (!sh) sh = spreadsheet.insertSheet(STORE_SHEET);
    if (sh.getLastRow() === 0) {
      sh.appendRow(STORE_HEAD);
      sh.setFrozenRows(1);
      sh.hideSheet();
    }
    return sh;
  }

  function ensureMapSheet_(spreadsheet) {
    var sh = spreadsheet.getSheetByName(MAP_SHEET);
    if (!sh) sh = spreadsheet.insertSheet(MAP_SHEET);
    if (sh.getLastRow() === 0) {
      sh.appendRow(['area', 'param_id', 'row', 'start_col', 'end_col', 'item']);
      sh.setFrozenRows(1);
      sh.hideSheet();
    }
    return sh;
  }

  function seedMapFromEmbeds_(mapSh) {
    if (typeof FoWorkbookMap_ === 'undefined') return;
    var last = mapSh.getLastRow();
    if (last > 1) return;
    var rows = [];
    Object.keys(FoWorkbookMap_).forEach(function (area) {
      var cells = FoWorkbookMap_[area] || {};
      Object.keys(cells).forEach(function (pid) {
        var c = cells[pid];
        rows.push([area, pid, c.row, c.startCol || 'F', c.endCol || 'G', '']);
      });
    });
    if (rows.length) mapSh.getRange(2, 1, rows.length, 6).setValues(rows);
  }

  function ensureAreaSheet_(spreadsheet, area) {
    var name = AREA_SHEET[area];
    if (!name) return null;
    var sh = spreadsheet.getSheetByName(name);
    if (!sh) {
      sh = spreadsheet.insertSheet(name);
      var title = area === 'GH' ? 'GAS HANDLING OPERATION' : area + ' OPERATION';
      sh.getRange('A1').setValue(title + ' — impor layout dari template Excel untuk format identik.');
      sh.getRange('B1').setValue('Shift');
      sh.getRange('B4').setValue('Date');
      sh.getRange(8, 1, 1, 8).setValues([['No', 'Equipment', 'Items', '', 'Start Shift', 'End Shift', 'Unit', 'Note']]);
      sh.getRange('F8:G8').setBackground('#E8F3FF').setFontWeight('bold');
    }
    return sh;
  }

  function ensureWorkbookSheets() {
    var spreadsheet = ss_();
    ensureFilterSheet_(spreadsheet);
    ensureStoreSheet_(spreadsheet);
    var mapSh = ensureMapSheet_(spreadsheet);
    seedMapFromEmbeds_(mapSh);
    ['FSF', 'FCF', 'GH'].forEach(function (a) { ensureAreaSheet_(spreadsheet, a); });
  }

  function mapRows_(mapSh, area) {
    var last = mapSh.getLastRow();
    var out = {};
    if (last < 2) return out;
    var rows = mapSh.getRange(2, 1, last - 1, 6).getValues();
    rows.forEach(function (r) {
      if (String(r[0]) !== area) return;
      out[String(r[1])] = { row: Number(r[2]), startCol: r[3] || 'F', endCol: r[4] || 'G', item: r[5] || '' };
    });
    return out;
  }

  function colIndex_(letter) {
    var n = 0;
    for (var i = 0; i < letter.length; i++) n = n * 26 + (letter.charCodeAt(i) - 64);
    return n;
  }

  function setCell_(sh, colLetter, row, val) {
    if (val === undefined || val === null || val === '') return;
    sh.getRange(row, colIndex_(colLetter)).setValue(val);
  }

  function storeIndex_(rows) {
    var idx = {};
    rows.forEach(function (row, i) {
      idx[[row[0], row[1], row[2], row[3]].join('|')] = i;
    });
    return idx;
  }

  function upsertStoreFromReport_(storeSh, r) {
    if (!r || r.status !== 'SUBMITTED') return;
    var tpl = r.template_snapshot && r.template_snapshot.template;
    var groups = tpl && tpl.groups ? tpl.groups : [];
    if (!groups.length) return;
    var area = String(r.area || '').toUpperCase();
    var now = new Date().toISOString();
    var last = storeSh.getLastRow();
    var rows = last >= 2 ? storeSh.getRange(2, 1, last - 1, STORE_HEAD.length).getValues() : [];
    var index = storeIndex_(rows);
    groups.forEach(function (g) {
      (g.rows || []).forEach(function (row) {
        var pid = row.id;
        var val = (r.values || {})[pid];
        if (val === undefined || val === null) val = '';
        var key = [r.report_date, r.shift, area, pid].join('|');
        var rec = index[key] !== undefined ? rows[index[key]].slice() : [
          r.report_date, r.shift, area, pid, '', '', row.unit || '', '', r.fo_name || '', r.fo_badge || '', now,
        ];
        if (r.inspection_type === 'AWAL') rec[4] = String(val);
        else rec[5] = String(val);
        if (row.unit) rec[6] = row.unit;
        var note = (r.notes && r.notes[pid]) || '';
        if (note) rec[7] = note;
        rec[8] = r.fo_name || rec[8];
        rec[9] = r.fo_badge || rec[9];
        rec[10] = now;
        if (index[key] !== undefined) rows[index[key]] = rec;
        else { index[key] = rows.length; rows.push(rec); }
      });
    });
    storeSh.clearContents();
    storeSh.appendRow(STORE_HEAD);
    if (rows.length) storeSh.getRange(2, 1, rows.length, STORE_HEAD.length).setValues(rows);
  }

  function purgeReportFromStore_(storeSh, reportId, db) {
    var r = (db.reports || []).find(function (x) { return x.report_id === reportId; });
    if (!r) return;
    var last = storeSh.getLastRow();
    if (last < 2) return;
    var rows = storeSh.getRange(2, 1, last - 1, STORE_HEAD.length).getValues();
    var pids = [];
    var tpl = r.template_snapshot && r.template_snapshot.template;
    (tpl && tpl.groups || []).forEach(function (g) {
      (g.rows || []).forEach(function (row) { if (row.id) pids.push(String(row.id)); });
    });
    var keep = rows.filter(function (row) {
      if (String(row[0]) !== String(r.report_date) || String(row[1]) !== String(r.shift)) return true;
      if (String(row[2]) !== String(r.area || '').toUpperCase()) return true;
      return pids.indexOf(String(row[3])) < 0;
    });
    storeSh.clearContents();
    storeSh.appendRow(STORE_HEAD);
    if (keep.length) storeSh.getRange(2, 1, keep.length, STORE_HEAD.length).setValues(keep);
  }

  function mergeStoreForShift_(storeSh, date, shift, area) {
    var last = storeSh.getLastRow();
    var merged = {};
    if (last < 2) return merged;
    var rows = storeSh.getRange(2, 1, last - 1, STORE_HEAD.length).getValues();
    rows.forEach(function (r) {
      if (String(r[0]) !== String(date) || String(r[1]) !== String(shift) || String(r[2]) !== area) return;
      var pid = String(r[3]);
      if (!merged[pid]) merged[pid] = { awal: '', akhir: '', unit: r[6] || '', note: r[7] || '' };
      if (r[4]) merged[pid].awal = r[4];
      if (r[5]) merged[pid].akhir = r[5];
      if (r[6]) merged[pid].unit = r[6];
      if (r[7]) merged[pid].note = r[7];
    });
    return merged;
  }

  function registerDynamicParams_(db, mapSh, area) {
    var sh = ensureAreaSheet_(ss_(), area);
    if (!sh) return;
    var map = mapRows_(mapSh, area);
    var areas = db.logsheet_areas || [];
    var legacy = String(area).toUpperCase();
    var areaRecs = areas.filter(function (a) {
      if (a.active === false) return false;
      var leg = (typeof Logsheet_ !== 'undefined' && Logsheet_.legacyAreaCode)
        ? Logsheet_.legacyAreaCode(db, a) : (a.legacy_key || a.code || '');
      return String(leg || '').toUpperCase() === legacy;
    });
    if (!areaRecs.length && area === 'FSF') areaRecs = areas.filter(function (a) { return String(a.code || '').toUpperCase().startsWith('TC'); });
    var eqs = db.logsheet_equipment || [];
    var nextRow = Math.max(sh.getLastRow(), 8) + 1;
    areaRecs.forEach(function (ar) {
      eqs.filter(function (e) { return e.area_id === ar.area_id && e.active !== false; }).forEach(function (eq) {
        var params = eq.parameters || [];
        params.forEach(function (p) {
          var pid = p.param_id;
          if (!pid || map[pid]) return;
          setCell_(sh, 'D', nextRow, p.item || pid);
          mapSh.appendRow([area, pid, nextRow, 'F', 'G', p.item || '']);
          map[pid] = { row: nextRow, startCol: 'F', endCol: 'G' };
          nextRow++;
        });
      });
    });
  }

  function applyFilter(date, shift, db) {
    if (!date) throw new Error('Tanggal wajib');
    shift = String(shift || 'DAY').toUpperCase();
    if (shift !== 'DAY' && shift !== 'NIGHT') throw new Error('Shift harus DAY atau NIGHT');
    var spreadsheet = ss_();
    ensureWorkbookSheets();
    var filterSh = ensureFilterSheet_(spreadsheet);
    filterSh.getRange('B2').setValue(String(date));
    filterSh.getRange('B3').setValue(shift);
    var storeSh = ensureStoreSheet_(spreadsheet);
    var mapSh = ensureMapSheet_(spreadsheet);
    if (db) ['FSF', 'FCF', 'GH'].forEach(function (area) { registerDynamicParams_(db, mapSh, area); });

    ['FSF', 'FCF', 'GH'].forEach(function (area) {
      var name = AREA_SHEET[area];
      var sh = spreadsheet.getSheetByName(name);
      if (!sh) return;
      try {
        sh.getRange('C1').setValue(shift === 'DAY' ? 'Day Shift' : 'Night Shift');
        sh.getRange('C4').setValue(String(date));
      } catch (e) {}
      var map = mapRows_(mapSh, area);
      var vals = mergeStoreForShift_(storeSh, date, shift, area);
      Object.keys(map).forEach(function (pid) {
        var loc = map[pid];
        var v = vals[pid];
        if (!v) return;
        setCell_(sh, loc.startCol || 'F', loc.row, v.awal);
        setCell_(sh, loc.endCol || 'G', loc.row, v.akhir);
        if (v.unit) setCell_(sh, 'H', loc.row, v.unit);
        if (v.note) setCell_(sh, 'I', loc.row, v.note);
      });
    });
    filterSh.getRange('B7').setValue(new Date().toISOString());
    return { date: String(date), shift: shift };
  }

  function onReportSubmitted(db, r) {
    ensureWorkbookSheets();
    var storeSh = ensureStoreSheet_(ss_());
    upsertStoreFromReport_(storeSh, r);
    try {
      applyFilter(r.report_date, r.shift, db);
    } catch (e) {
      Db_.audit('workbook.applyFilterError', r.fo_name || '', 'report', r.report_id, String(e.message || e));
    }
  }

  function onReportPurged(db, reportId) {
    var storeSh = ensureStoreSheet_(ss_());
    purgeReportFromStore_(storeSh, reportId, db);
  }

  function workbookData(db, date, shift) {
    shift = String(shift || 'DAY').toUpperCase();
    var storeSh = ensureStoreSheet_(ss_());
    var mapSh = ensureMapSheet_(ss_());
    seedMapFromEmbeds_(mapSh);
    var out = { date: String(date), shift: shift, areas: {} };
    ['FSF', 'FCF', 'GH'].forEach(function (area) {
      out.areas[area] = {
        sheet: AREA_SHEET[area],
        map: mapRows_(mapSh, area),
        values: mergeStoreForShift_(storeSh, date, shift, area),
      };
    });
    return out;
  }

  function rebuildStoreFromDb(db) {
    ensureWorkbookSheets();
    var storeSh = ensureStoreSheet_(ss_());
    storeSh.clearContents();
    storeSh.appendRow(STORE_HEAD);
    var rows = [];
    (db.reports || []).forEach(function (r) {
      if (r.status !== 'SUBMITTED') return;
      var tpl = r.template_snapshot && r.template_snapshot.template;
      var groups = tpl && tpl.groups ? tpl.groups : [];
      groups.forEach(function (g) {
        (g.rows || []).forEach(function (row) {
          var pid = row.id;
          var val = (r.values || {})[pid];
          if (val === undefined || val === null) val = '';
          var awal = r.inspection_type === 'AWAL' ? String(val) : '';
          var akhir = r.inspection_type === 'AKHIR' ? String(val) : '';
          rows.push([
            r.report_date, r.shift, String(r.area || '').toUpperCase(), pid, awal, akhir,
            row.unit || '', (r.notes && r.notes[pid]) || '', r.fo_name || '', r.fo_badge || '', r.submitted_at || '',
          ]);
        });
      });
    });
    if (rows.length) {
      var merged = {};
      rows.forEach(function (row) {
        var key = [row[0], row[1], row[2], row[3]].join('|');
        if (!merged[key]) merged[key] = row.slice();
        else {
          if (row[4]) merged[key][4] = row[4];
          if (row[5]) merged[key][5] = row[5];
          if (row[6]) merged[key][6] = row[6];
          if (row[7]) merged[key][7] = row[7];
        }
      });
      var list = Object.keys(merged).map(function (k) { return merged[k]; });
      storeSh.getRange(2, 1, list.length, STORE_HEAD.length).setValues(list);
    }
    return { rows: rows.length };
  }

  return {
    ensureWorkbookSheets: ensureWorkbookSheets,
    onReportSubmitted: onReportSubmitted,
    onReportPurged: onReportPurged,
    applyFilter: applyFilter,
    workbookData: workbookData,
    rebuildStoreFromDb: rebuildStoreFromDb,
    FILTER_SHEET: FILTER_SHEET,
  };
})();