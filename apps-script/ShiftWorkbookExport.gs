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

  function sheetNameForSection_(code) {
    var c = String(code || '').toUpperCase();
    if (AREA_SHEET[c]) return AREA_SHEET[c];
    return c + ' FO Inspection';
  }

  function workbookSectionCodes_(db) {
    var seen = {};
    var out = [];
    function add(code) {
      var c = String(code || '').toUpperCase();
      if (!c || seen[c]) return;
      seen[c] = 1;
      out.push(c);
    }
    add('FSF'); add('FCF'); add('GH');
    (db && db.logsheet_areas || []).forEach(function (a) {
      if (a.active === false) return;
      var c = (typeof Logsheet_ !== 'undefined' && Logsheet_.legacyAreaCode)
        ? (Logsheet_.legacyAreaCode(db, a) || a.code) : (a.legacy_key || a.code);
      add(c);
    });
    return out;
  }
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
    try { sh.getRange(1, 1, sh.getMaxRows(), 1).setNumberFormat('@'); } catch (e) {}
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
    var name = sheetNameForSection_(area);
    if (!name) return null;
    var sh = spreadsheet.getSheetByName(name);
    if (!sh) {
      sh = spreadsheet.insertSheet(name);
      var title = area === 'GH' ? 'GAS HANDLING OPERATION' : area + ' OPERATION';
      sh.getRange('A1').setValue(title + ' — impor layout dari template Excel untuk format identik.');
      sh.getRange('B1').setValue('Shift');
      sh.getRange('B4').setValue('Date');
      sh.getRange(8, 1, 1, 9).setValues([['No', 'Equipment', '', 'Items', '', 'Start Shift', 'End Shift', 'Unit', 'Note']]);
      sh.getRange('F8:G8').setBackground('#E8F3FF').setFontWeight('bold');
    }
    return sh;
  }

  function colLetter_(n) {
    var s = '';
    while (n > 0) { var m = (n - 1) % 26; s = String.fromCharCode(65 + m) + s; n = Math.floor((n - 1) / 26); }
    return s;
  }
  /** Temukan baris header (berisi teks "Start Shift") di 12 baris pertama. */
  function findHeaderRow_(sh) {
    try {
      var rows = sh.getRange(1, 1, Math.min(12, Math.max(1, sh.getLastRow())), 14).getValues();
      for (var r = 0; r < rows.length; r++) {
        for (var c = 0; c < rows[r].length; c++) {
          if (String(rows[r][c] || '').trim().toLowerCase() === 'start shift') return r + 1;
        }
      }
    } catch (e) {}
    return 0;
  }
  /** Deteksi kolom Start/End/Unit/Note/Items dari baris header aktual. */
  function headerCols_(sh, headerRow) {
    var out = { row: 0, start: 'F', end: 'G', unit: 'H', note: 'I', items: 'D', hasStart: false };
    var hr = headerRow || findHeaderRow_(sh);
    if (!hr) return out;
    out.row = hr;
    out.hasStart = true;
    try {
      var row = sh.getRange(hr, 1, 1, 14).getValues()[0] || [];
      for (var i = 0; i < row.length; i++) {
        var t = String(row[i] || '').trim().toLowerCase();
        if (t === 'start shift') out.start = colLetter_(i + 1);
        else if (t === 'end shift') out.end = colLetter_(i + 1);
        else if (t === 'unit') out.unit = colLetter_(i + 1);
        else if (t === 'note') out.note = colLetter_(i + 1);
        else if (t === 'items') out.items = colLetter_(i + 1);
      }
    } catch (e) {}
    return out;
  }
  /** Lembar placeholder: tanpa header "Start Shift", atau header tidak memakai kolom resmi F/G. */
  function isPlaceholderSheet_(sh) {
    try {
      var a1 = String(sh.getRange(1, 1).getValue() || '');
      if (a1.indexOf('impor layout') >= 0) return true;
      var hc = headerCols_(sh);
      if (!hc.hasStart) return true;
      return String(hc.start).toUpperCase() !== 'F' || String(hc.end).toUpperCase() !== 'G';
    } catch (e) {}
    return false;
  }
  function migratePlaceholderHeader_(sh) {
    // Header placeholder dibiarkan apa adanya — kolom dideteksi dari header aktual.
    return false;
  }
  /** Kolom teks item aktual: bandingkan kolom antara header Items dan Start Shift; pilih yang berisi data. */
  function detectItemsCol_(sh, hc, lastRow) {
    var startIdx = colIndex_(hc.start);
    var from = Math.max(1, colIndex_(hc.items));
    var to = Math.max(from, startIdx - 1);
    var best = colIndex_(hc.items), bestCount = -1;
    if (lastRow <= hc.row) return best;
    for (var c = from; c <= to; c++) {
      var count = 0;
      try {
        var vals = sh.getRange(hc.row + 1, c, lastRow - hc.row, 1).getValues();
        vals.forEach(function (v) { if (String(v[0] || '').trim()) count++; });
      } catch (e) {}
      if (count > bestCount) { bestCount = count; best = c; }
    }
    return best;
  }
  /** Katalog parameter untuk laporan — snapshot, atau fallback katalog logsheet area. */
  function paramCatalogForReport_(db, r) {
    if (typeof Logsheet_ !== 'undefined' && Logsheet_.reportParamCatalog) {
      return Logsheet_.reportParamCatalog(db, r);
    }
    var out = [];
    var tpl = r && r.template_snapshot && r.template_snapshot.template;
    (tpl && tpl.groups || []).forEach(function (g) {
      (g.rows || []).forEach(function (row) {
        if (row.kind === 'block' && row.subrows && row.subrows.length) {
          row.subrows.forEach(function (sr) {
            out.push({
              id: sr.id,
              item: (row.item || '') + (sr.sub ? ' — ' + sr.sub : ''),
              unit: sr.unit || row.unit,
              inputType: sr.inputType || row.inputType,
            });
          });
        } else {
          out.push({ id: row.id, item: row.item, unit: row.unit, inputType: row.inputType });
        }
      });
    });
    return out;
  }

  function ensureWorkbookSheets() {
    var spreadsheet = ss_();
    ensureFilterSheet_(spreadsheet);
    ensureStoreSheet_(spreadsheet);
    var mapSh = ensureMapSheet_(spreadsheet);
    seedMapFromEmbeds_(mapSh);
    workbookSectionCodes_(typeof Db_ !== 'undefined' ? (function () { try { return Db_.loadDb(); } catch (e) { return null; } })() : null)
      .forEach(function (a) { ensureAreaSheet_(spreadsheet, a); });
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

  /** Normalisasi nilai tanggal dari Google Sheets (Date / serial / teks) ke yyyy-MM-dd. */
  function normDate_(v) {
    if (v instanceof Date && !isNaN(v.getTime())) {
      try {
        var tz = (typeof Config_ !== 'undefined' && Config_.TZ) ? Config_.TZ : 'Asia/Makassar';
        return Utilities.formatDate(v, tz, 'yyyy-MM-dd');
      } catch (e) { return v.toISOString().slice(0, 10); }
    }
    if (typeof v === 'number' && v > 20000 && v < 80000) {
      try {
        var d = new Date(Math.round((v - 25569) * 86400 * 1000));
        return Utilities.formatDate(d, 'UTC', 'yyyy-MM-dd');
      } catch (e) {}
    }
    var s = String(v === undefined || v === null ? '' : v).trim();
    var m = s.match(/^(\d{4})-(\d{2})-(\d{2})/);
    if (m) return m[1] + '-' + m[2] + '-' + m[3];
    return s;
  }
  /** Baris header template resmi (untuk koreksi offset bila layout bergeser). */
  var AREA_HEADER_ROW = { FSF: 8, FCF: 6, GH: 6 };
  /** Tulis shift & tanggal kerja di samping label "Shift" / "Date" (FCF/GH: C3, FSF: C4). */
  function writeAreaMeta_(sh, date, shift) {
    var shiftText = shift === 'DAY' ? 'Day Shift' : 'Night Shift';
    var dateText = normDate_(date);
    try {
      var block = sh.getRange(1, 1, 6, 10).getValues();
      for (var r = 0; r < block.length; r++) {
        for (var c = 0; c < block[r].length - 1; c++) {
          var label = String(block[r][c] || '').trim().toLowerCase();
          if (label === 'shift') sh.getRange(r + 1, c + 2).setValue(shiftText);
          if (label === 'date') sh.getRange(r + 1, c + 2).setValue(dateText);
        }
      }
    } catch (e) {}
    try { sh.getRange('C1').setValue(shiftText); } catch (e2) {}
  }
  function mapDataRow_(area, hc, mapRow) {
    var row = Number(mapRow);
    if (!row || !hc || !hc.row) return row;
    var ref = AREA_HEADER_ROW[String(area || '').toUpperCase()] || hc.row;
    return row + (hc.row - ref);
  }
  /** Baca isi WB_Store dengan kolom tanggal dinormalisasi ke string yyyy-MM-dd. */
  function readStoreRows_(storeSh) {
    var last = storeSh.getLastRow();
    if (last < 2) return [];
    var rows = storeSh.getRange(2, 1, last - 1, STORE_HEAD.length).getValues();
    rows.forEach(function (r) { r[0] = normDate_(r[0]); });
    return rows;
  }

  function storeIndex_(rows) {
    var idx = {};
    rows.forEach(function (row, i) {
      idx[[normDate_(row[0]), row[1], row[2], row[3]].join('|')] = i;
    });
    return idx;
  }

  function upsertStoreFromReport_(storeSh, r, db) {
    if (!r || r.status !== 'SUBMITTED') return;
    var catalog = paramCatalogForReport_(db, r);
    if (!catalog.length) return;
    var area = String(r.area || '').toUpperCase();
    var now = new Date().toISOString();
    var rows = readStoreRows_(storeSh);
    var index = storeIndex_(rows);
    catalog.forEach(function (row) {
      var pid = row.id;
      var val = (r.values || {})[pid];
      if (val === undefined || val === null) val = '';
      var key = [normDate_(r.report_date), r.shift, area, pid].join('|');
      var rec = index[key] !== undefined ? rows[index[key]].slice() : [
        normDate_(r.report_date), r.shift, area, pid, '', '', row.unit || '', '', r.fo_name || '', r.fo_badge || '', now,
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
    storeSh.clearContents();
    storeSh.appendRow(STORE_HEAD);
    if (rows.length) storeSh.getRange(2, 1, rows.length, STORE_HEAD.length).setValues(rows);
  }

  function purgeReportFromStore_(storeSh, reportId, db) {
    var r = (db.reports || []).find(function (x) { return x.report_id === reportId; });
    if (!r) return;
    var rows = readStoreRows_(storeSh);
    if (!rows.length) return;
    var pids = [];
    paramCatalogForReport_(db, r).forEach(function (row) { if (row.id) pids.push(String(row.id)); });
    var keep = rows.filter(function (row) {
      if (normDate_(row[0]) !== normDate_(r.report_date) || String(row[1]) !== String(r.shift)) return true;
      if (String(row[2]) !== String(r.area || '').toUpperCase()) return true;
      return pids.indexOf(String(row[3])) < 0;
    });
    storeSh.clearContents();
    storeSh.appendRow(STORE_HEAD);
    if (keep.length) storeSh.getRange(2, 1, keep.length, STORE_HEAD.length).setValues(keep);
  }

  function mergeStoreForShift_(storeSh, date, shift, area) {
    var merged = {};
    var rows = readStoreRows_(storeSh);
    if (!rows.length) return merged;
    rows.forEach(function (r) {
      if (normDate_(r[0]) !== normDate_(date) || String(r[1]) !== String(shift) || String(r[2]) !== area) return;
      var pid = String(r[3]);
      if (!merged[pid]) merged[pid] = { awal: '', akhir: '', unit: r[6] || '', note: r[7] || '' };
      if (r[4]) merged[pid].awal = r[4];
      if (r[5]) merged[pid].akhir = r[5];
      if (r[6]) merged[pid].unit = r[6];
      if (r[7]) merged[pid].note = r[7];
    });
    return merged;
  }

  /** Daftar parameter berurutan untuk area (dipakai bila sheet masih placeholder). */
  function areaCatalog_(db, area) {
    var out = [];
    var areas = (db && db.logsheet_areas) || [];
    var legacy = String(area || '').toUpperCase();
    var ar = areas.find(function (a) {
      if (a.active === false) return false;
      var leg = (typeof Logsheet_ !== 'undefined' && Logsheet_.legacyAreaCode)
        ? Logsheet_.legacyAreaCode(db, a) : (a.legacy_key || a.code || '');
      return String(leg || '').toUpperCase() === legacy;
    });
    if (ar) {
      var eqs = (db.logsheet_equipment || []).filter(function (e) { return e.area_id === ar.area_id && e.active !== false; });
      if (typeof Logsheet_ !== 'undefined' && Logsheet_.sortEquipment) eqs = Logsheet_.sortEquipment(ar, eqs);
      else eqs.sort(function (a, b) { return (a.sort || 0) - (b.sort || 0) || String(a.name || '').localeCompare(String(b.name || '')); });
      eqs.forEach(function (eq) {
        var params = (eq.parameters || []).slice().sort(function (a, b) { return (a.sort || 0) - (b.sort || 0); });
        params.forEach(function (p) {
          var leaves = (typeof Logsheet_ !== 'undefined' && Logsheet_.parameterLeaves)
            ? Logsheet_.parameterLeaves(p, eq) : [{ id: String(p.param_id), item: p.item, unit: p.unit || '', equipment: eq.name || '' }];
          leaves.forEach(function (leaf) {
            if (leaf && leaf.id) out.push({ id: String(leaf.id), item: leaf.item || leaf.id, unit: leaf.unit || '', equipment: leaf.equipment || eq.name || '' });
          });
        });
      });
    }
    if (!out.length && typeof LogsheetSeedData_ !== 'undefined' && LogsheetSeedData_[legacy]) {
      (LogsheetSeedData_[legacy] || []).forEach(function (eq) {
        (eq.parameters || []).forEach(function (p) {
          var leaves = (typeof Logsheet_ !== 'undefined' && Logsheet_.parameterLeaves)
            ? Logsheet_.parameterLeaves(p, eq) : [{ id: String(p.param_id), item: p.item, unit: p.unit || '', equipment: eq.name || '' }];
          leaves.forEach(function (leaf) {
            if (leaf && leaf.id) out.push({ id: String(leaf.id), item: leaf.item || leaf.id, unit: leaf.unit || '', equipment: leaf.equipment || eq.name || '' });
          });
        });
      });
    }
    return out;
  }

  function normLabel_(v) {
    return String(v || '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
  }
  /** Sheet placeholder (belum layout template resmi): cocokkan baris Item dengan katalog parameter;
   *  baris yang tidak dikenal (baris judul/section) tidak disentuh; sisa parameter ditambahkan di bawah. */
  function rebuildPlaceholderMap_(db, mapSh, area, sh, hc, itemsCol) {
    var catalog = areaCatalog_(db, area);
    if (!catalog.length) return;
    var mapLast = mapSh.getLastRow();
    var keep = [];
    if (mapLast >= 2) {
      var mapRows = mapSh.getRange(2, 1, mapLast - 1, 6).getValues();
      keep = mapRows.filter(function (r) { return String(r[0]) !== area; });
    }
    var lastRow = Math.max(sh.getLastRow(), 8);
    itemsCol = itemsCol || colIndex_(hc.items);
    var existing = lastRow >= 9 ? sh.getRange(9, itemsCol, lastRow - 8, 1).getValues() : [];
    var used = {};
    var newRows = [];
    function addMap(pid, rowNum, item) {
      newRows.push([area, String(pid), rowNum, hc.start, hc.end, item || '']);
    }
    // Cocokkan tiap baris sheet yang sudah ada dengan parameter: exact dulu, lalu prefix.
    var firstDataRow = 9;
    existing.forEach(function (row, idx) {
      var rowNum = firstDataRow + idx;
      var label = normLabel_(row[0]);
      if (!label) return;
      var hit = catalog.find(function (p) {
        if (used[p.id]) return false;
        return normLabel_(p.item) === label;
      });
      if (!hit) {
        hit = catalog.find(function (p) {
          if (used[p.id]) return false;
          var a = normLabel_(p.item);
          if (!a) return false;
          return a.indexOf(label) === 0 || label.indexOf(a) === 0;
        });
      }
      if (!hit) return;
      used[hit.id] = 1;
      addMap(hit.id, rowNum, hit.item);
    });
    // Parameter yang belum punya baris ditambahkan di bawah baris terakhir.
    var nextRow = lastRow + 1;
    catalog.forEach(function (p) {
      if (used[p.id]) return;
      used[p.id] = 1;
      try {
        sh.getRange(nextRow, itemsCol).setValue(p.item || p.id);
        if (p.unit) sh.getRange(nextRow, colIndex_(hc.unit)).setValue(p.unit);
      } catch (e) {}
      addMap(p.id, nextRow, p.item);
      nextRow++;
    });
    mapSh.clearContents();
    mapSh.appendRow(['area', 'param_id', 'row', 'start_col', 'end_col', 'item']);
    var all = keep.concat(newRows);
    if (all.length) mapSh.getRange(2, 1, all.length, 6).setValues(all);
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
      var eqList = eqs.filter(function (e) { return e.area_id === ar.area_id && e.active !== false; });
      if (typeof Logsheet_ !== 'undefined' && Logsheet_.sortEquipment) eqList = Logsheet_.sortEquipment(ar, eqList);
      eqList.forEach(function (eq) {
        var params = eq.parameters || [];
        params.forEach(function (p) {
          var leaves = (typeof Logsheet_ !== 'undefined' && Logsheet_.parameterLeaves)
            ? Logsheet_.parameterLeaves(p, eq) : [];
          if (!leaves.length && p.param_id) {
            leaves = [{ id: String(p.param_id), item: p.item || p.param_id, sub: '', parentItem: p.item }];
          }
          leaves.forEach(function (leaf) {
            var pid = leaf.id;
            if (!pid || map[pid]) return;
            var sheetLabel = leaf.sub || leaf.item || leaf.parentItem || pid;
            setCell_(sh, 'D', nextRow, sheetLabel);
            mapSh.appendRow([area, pid, nextRow, 'F', 'G', sheetLabel]);
            map[pid] = { row: nextRow, startCol: 'F', endCol: 'G' };
            nextRow++;
          });
        });
      });
    });
  }

  /** Isi ulang WB_Store dari laporan SUBMITTED tanggal/shift ini (pemulihan bila submit lama gagal simpan). */
  function ensureStoreForShift_(storeSh, db, date, shift) {
    if (!db || !db.reports) return 0;
    var hits = db.reports.filter(function (r) {
      return r && r.status === 'SUBMITTED' && String(r.report_date) === String(date) && String(r.shift) === String(shift);
    });
    hits.forEach(function (r) { try { upsertStoreFromReport_(storeSh, r, db); } catch (e) {} });
    return hits.length;
  }

  function applyFilter(date, shift, db) {
    date = normDate_(date);
    if (!date || !/^\d{4}-\d{2}-\d{2}$/.test(date)) throw new Error('Tanggal wajib (format YYYY-MM-DD)');
    shift = String(shift || 'DAY').toUpperCase();
    if (shift !== 'DAY' && shift !== 'NIGHT') throw new Error('Shift harus DAY atau NIGHT');
    var spreadsheet = ss_();
    ensureWorkbookSheets();
    var filterSh = ensureFilterSheet_(spreadsheet);
    filterSh.getRange('B2').setValue(String(date));
    filterSh.getRange('B3').setValue(shift);
    var storeSh = ensureStoreSheet_(spreadsheet);
    var mapSh = ensureMapSheet_(spreadsheet);
    if (db) ensureStoreForShift_(storeSh, db, date, shift);

    workbookSectionCodes_(db).forEach(function (area) {
      var name = sheetNameForSection_(area);
      var sh = spreadsheet.getSheetByName(name) || ensureAreaSheet_(spreadsheet, area);
      if (!sh) return;
      var wasPlaceholder = isPlaceholderSheet_(sh);
      migratePlaceholderHeader_(sh);
      writeAreaMeta_(sh, date, shift);
      var hc = headerCols_(sh);
      if (wasPlaceholder) {
        if (db) rebuildPlaceholderMap_(db, mapSh, area, sh, hc, detectItemsCol_(sh, hc, sh.getLastRow()));
      } else if (db) {
        registerDynamicParams_(db, mapSh, area);
      }
      var map = mapRows_(mapSh, area);
      var vals = mergeStoreForShift_(storeSh, date, shift, area);
      // Kosongkan nilai shift sebelumnya dulu agar tidak menumpuk dengan data tanggal/shift lain.
      Object.keys(map).forEach(function (pid) {
        var loc = map[pid];
        var rowNum = mapDataRow_(area, hc, loc.row);
        if (!rowNum) return;
        try {
          sh.getRange(rowNum, colIndex_(hc.start)).setValue('');
          sh.getRange(rowNum, colIndex_(hc.end)).setValue('');
        } catch (e) {}
      });
      Object.keys(map).forEach(function (pid) {
        var loc = map[pid];
        var v = vals[pid];
        if (!v) return;
        var rowNum = mapDataRow_(area, hc, loc.row);
        if (!rowNum) return;
        setCell_(sh, hc.start, rowNum, v.awal);
        setCell_(sh, hc.end, rowNum, v.akhir);
        if (v.unit) setCell_(sh, hc.unit, rowNum, v.unit);
        if (v.note) setCell_(sh, hc.note, rowNum, v.note);
      });
    });
    filterSh.getRange('B7').setValue(new Date().toISOString());
    return { date: String(date), shift: shift };
  }

  /** Baca tanggal/shift dari sheet Filter Laporan lalu terapkan (menu spreadsheet). */
  function applyFilterFromSheet(db) {
    var spreadsheet = ss_();
    var filterSh = ensureFilterSheet_(spreadsheet);
    var date = normDate_(filterSh.getRange('B2').getValue());
    var shift = String(filterSh.getRange('B3').getValue() || 'DAY').toUpperCase();
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) {
      throw new Error('Tanggal di Filter Laporan!B2 tidak valid. Gunakan YYYY-MM-DD (contoh 2026-12-29) atau pilih tanggal dari kalender.');
    }
    return applyFilter(date, shift, db);
  }

  function onReportSubmitted(db, r) {
    ensureWorkbookSheets();
    var storeSh = ensureStoreSheet_(ss_());
    upsertStoreFromReport_(storeSh, r, db);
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
    workbookSectionCodes_(db).forEach(function (area) {
      out.areas[area] = {
        sheet: sheetNameForSection_(area),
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
      var catalog = paramCatalogForReport_(db, r);
      catalog.forEach(function (row) {
        var pid = row.id;
        var val = (r.values || {})[pid];
        if (val === undefined || val === null) val = '';
        var awal = r.inspection_type === 'AWAL' ? String(val) : '';
        var akhir = r.inspection_type === 'AKHIR' ? String(val) : '';
        rows.push([
          normDate_(r.report_date), r.shift, String(r.area || '').toUpperCase(), pid, awal, akhir,
          row.unit || '', (r.notes && r.notes[pid]) || '', r.fo_name || '', r.fo_badge || '', r.submitted_at || '',
        ]);
      });
    });
    if (rows.length) {
      var merged = {};
      rows.forEach(function (row) {
        var key = [normDate_(row[0]), row[1], row[2], row[3]].join('|');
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
    applyFilterFromSheet: applyFilterFromSheet,
    workbookData: workbookData,
    rebuildStoreFromDb: rebuildStoreFromDb,
    FILTER_SHEET: FILTER_SHEET,
  };
})();