/**
 * Menulis nilai inspeksi submitted ke sheet InspectionLog (urutan logsheet).
 */
var InspectionExport_ = (function () {
  var HEAD = [
    'report_date', 'shift', 'inspection_type', 'area_code', 'equipment_name', 'equipment_id',
    'section', 'item', 'sub', 'unit', 'input_type', 'param_id', 'value',
    'fo_name', 'fo_badge', 'fo_crew', 'submitted_at', 'report_id',
  ];

  function sheet_() {
    var ss = SpreadsheetApp.openById(Config_.spreadsheetId());
    var name = Config_.SHEETS.INSPECTION_LOG;
    var sh = ss.getSheetByName(name);
    if (!sh) {
      sh = ss.insertSheet(name);
      sh.appendRow(HEAD);
      sh.setFrozenRows(1);
      sh.getRange(1, 1, 1, HEAD.length).setFontWeight('bold').setBackground('#E8F3FF');
    }
    return sh;
  }

  function rowsFromReport(r) {
    var out = [];
    var tpl = r.template_snapshot && r.template_snapshot.template;
    var groups = tpl && tpl.groups ? tpl.groups : [];
    if (!groups.length) return out;
    groups.forEach(function (g) {
      var rows = g.rows || [];
      rows.forEach(function (row) {
        var val = (r.values || {})[row.id];
        if (val === undefined || val === null) val = '';
        out.push([
          r.report_date, r.shift, r.inspection_type,
          r.area || '', r.equipment_name || g.equipment || '', r.equipment_id || '',
          g.sectionCode || g.section || '', row.item || '', row.sub || '', row.unit || '',
          row.inputType || 'text', row.id, String(val),
          r.fo_name || '', r.fo_badge || '', r.fo_crew || '',
          r.submitted_at || '', r.report_id,
        ]);
      });
    });
    return out;
  }

  function purgeReport(sh, reportId) {
    var last = sh.getLastRow();
    if (last < 2) return;
    var col = HEAD.length;
    var ids = sh.getRange(2, col, last - 1, 1).getValues();
    for (var i = ids.length - 1; i >= 0; i--) {
      if (String(ids[i][0]) === String(reportId)) sh.deleteRow(i + 2);
    }
  }

  function syncReport(db, r) {
    if (!r || r.status !== 'SUBMITTED') return;
    var sh = sheet_();
    purgeReport(sh, r.report_id);
    var rows = rowsFromReport(r);
    if (!rows.length) return;
    var start = sh.getLastRow() + 1;
    sh.getRange(start, 1, rows.length, HEAD.length).setValues(rows);
    try {
      var f = sh.getFilter();
      if (!f) sh.getRange(1, 1, Math.max(2, sh.getLastRow()), HEAD.length).createFilter();
    } catch (e) {}
  }

  function purge(reportId) {
    try {
      var ss = SpreadsheetApp.openById(Config_.spreadsheetId());
      var sh = ss.getSheetByName(Config_.SHEETS.INSPECTION_LOG);
      if (sh) purgeReport(sh, reportId);
    } catch (e) {}
  }

  return { syncReport: syncReport, purge: purge, rowsFromReport: rowsFromReport, HEAD: HEAD };
})();