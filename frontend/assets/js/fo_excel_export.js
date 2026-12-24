/* Unduh workbook Excel (template resmi) terisi nilai Awal/Akhir per shift */
(function () {
  'use strict';
  const AREA_SHEET = { FSF: 'FSF FO Inspection', FCF: 'FCF FO Inspection', GH: 'Gas Handling Inspection' };
  let _mapCache = null;

  function setCell(ws, addr, v) {
    if (v === undefined || v === null || v === '') return;
    const cur = ws[addr] || {};
    ws[addr] = Object.assign({}, cur, { v: String(v), t: 's' });
  }

  async function cellMap() {
    if (_mapCache) return _mapCache;
    const url = 'assets/data/fo_workbook_cell_map.json?v=1.3.3';
    _mapCache = await fetch(url).then((r) => {
      if (!r.ok) throw new Error('Peta sel Excel tidak ditemukan');
      return r.json();
    });
    return _mapCache;
  }

  async function loadTemplate() {
    if (typeof XLSX === 'undefined') throw new Error('Library Excel belum dimuat');
    const buf = await fetch('assets/templates/fo-day-shift-template.xlsx?v=1.3.3').then((r) => {
      if (!r.ok) throw new Error('File template Excel tidak ditemukan di server');
      return r.arrayBuffer();
    });
    return XLSX.read(buf, { type: 'array', cellStyles: true, cellNF: true, sheetStubs: true });
  }

  function mergedMap(staticMap, apiMap) {
    const out = Object.assign({}, staticMap || {});
    Object.keys(apiMap || {}).forEach((pid) => {
      out[pid] = Object.assign({}, out[pid] || {}, apiMap[pid]);
    });
    return out;
  }

  function fillSheet(ws, area, block, date, shift, staticAreaMap) {
    const map = mergedMap(staticAreaMap, block && block.map);
    const vals = (block && block.values) || {};
    setCell(ws, 'C1', shift === 'NIGHT' ? 'Night Shift' : 'Day Shift');
    setCell(ws, 'C4', U.fmtPdfDate(date) || date);
    Object.keys(vals).forEach((pid) => {
      const loc = map[pid];
      if (!loc || !loc.row) return;
      const v = vals[pid];
      const sc = loc.startCol || loc.start_col || 'F';
      const ec = loc.endCol || loc.end_col || 'G';
      const row = loc.row;
      if (v.awal) setCell(ws, sc + row, v.awal);
      if (v.akhir) setCell(ws, ec + row, v.akhir);
      if (v.unit) setCell(ws, 'H' + row, v.unit);
      if (v.note) setCell(ws, 'I' + row, v.note);
    });
    // Parameter baru dari logsheet (belum di peta statis): isi item di kolom D jika server kirim map+values
    Object.keys(map).forEach((pid) => {
      if (staticAreaMap[pid]) return;
      const loc = map[pid];
      if (loc.item) setCell(ws, 'D' + loc.row, loc.item);
    });
  }

  async function download(opts) {
    const date = String(opts.date || '');
    const shift = String(opts.shift || 'DAY').toUpperCase();
    if (!date) throw new Error('Tanggal wajib');
    const [data, maps] = await Promise.all([
      Api.workbook.data({ date, shift }),
      cellMap(),
    ]);
    const wb = await loadTemplate();
    ['FSF', 'FCF', 'GH'].forEach((area) => {
      const name = AREA_SHEET[area];
      const ws = wb.Sheets[name];
      if (!ws) throw new Error('Lembar "' + name + '" tidak ada — pastikan template Excel lengkap.');
      const block = data.areas && data.areas[area];
      fillSheet(ws, area, block, data.date || date, data.shift || shift, maps[area]);
    });
    const fname = 'DoubleFlash_OperationReport_' + (shift === 'DAY' ? 'Day' : 'Night') + '_' + date + '.xlsx';
    XLSX.writeFile(wb, fname, { bookType: 'xlsx', compression: true });
  }

  window.FoExcel = { download };
})();
