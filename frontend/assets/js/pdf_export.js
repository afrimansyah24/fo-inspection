/* AMMAN FO Inspection — PDF exporter (overlay on the original form PDFs)
   Draws filled inspection values on top of the official form PDF so the output
   is identical to the source: same header, tables, fonts, numbering and page size.
   Requires: window.PDFLib (pdf-lib UMD) and window.FO_TEMPLATES. */
(function () {
  'use strict';
  const { PDFDocument, StandardFonts, rgb } = window.PDFLib;

  const ASSET_BASE = (window.FO_CONFIG && window.FO_CONFIG.assetBase) || 'assets/forms/';
  const PDF_FILES = { FSF: 'fsf.pdf', FCF: 'fcf.pdf', GH: 'gh.pdf' };
  const AREA_ORDER = ['FSF', 'FCF', 'GH'];
  const AREA_TITLE = { FSF: 'Flash Smelting Furnace', FCF: 'Flash Converting Furnace', GH: 'Gas Handling' };

  function hexToRgb(hex) {
    const m = /^#?([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i.exec(hex || '#ffffff');
    if (!m) return rgb(1, 1, 1);
    return rgb(parseInt(m[1], 16) / 255, parseInt(m[2], 16) / 255, parseInt(m[3], 16) / 255);
  }

  async function fetchBytes(area) {
    const url = ASSET_BASE + PDF_FILES[area];
    const res = await fetch(url);
    if (!res.ok) throw new Error(`Gagal memuat template PDF ${area} (${res.status})`);
    return new Uint8Array(await res.arrayBuffer());
  }

  // Value of a leaf for a specific inspection type (AWAL→Start column, AKHIR→End column)
  function colOfType(type) { return type === 'AWAL' ? 'start' : 'end'; }
  function leafKeyFor(leaf, type) { return leaf.id; }
  function valueOf(report, type) {
    if (!report || !report.values) return () => undefined;
    return (leaf) => report.values[leafKeyFor(leaf, type)];
  }

  function bothBoxes(leaf) {
    if (leaf.inputType !== 'checkbox') return false;
    const cols = new Set((leaf.boxes || []).map((b) => b.col));
    return cols.has('start') && cols.has('end');
  }

  // ---------- drawing helpers ----------
  function fitSize(font, text, maxWidth, want) {
    let size = want;
    while (size > 3 && font.widthOfTextAtSize(text, size) > maxWidth) size -= 0.2;
    return Math.max(3, size);
  }
  function drawCentered(page, font, text, x0, x1, y0, y1, wantSize) {
    const w = x1 - x0 - 2.4;
    const size = fitSize(font, text, Math.max(6, w), wantSize);
    const tw = font.widthOfTextAtSize(text, size);
    const x = x0 + Math.max(1.2, (x1 - x0 - tw) / 2);
    const y = (y0 + y1) / 2 - size * 0.34;
    page.drawText(text, { x, y, size, font, color: rgb(0, 0, 0) });
  }
  function drawLeft(page, font, text, x0, x1, y0, y1, wantSize) {
    const w = x1 - x0 - 3.2;
    const size = fitSize(font, text, Math.max(6, w), wantSize);
    page.drawText(text, { x: x0 + 2.0, y: (y0 + y1) / 2 - size * 0.34, size, font, color: rgb(0, 0, 0) });
  }
  function drawTick(page, box, color) {
    const cx = (box.x0 + box.x1) / 2, cy = (box.y0 + box.y1) / 2;
    const s = Math.max(1.6, (box.x1 - box.x0) * 0.30);
    page.drawLine({ start: { x: cx - s, y: cy + 0.1 }, end: { x: cx - s * 0.2, y: cy - s * 1.1 }, thickness: 0.75, color: color || rgb(0, 0, 0) });
    page.drawLine({ start: { x: cx - s * 0.2, y: cy - s * 1.1 }, end: { x: cx + s * 1.2, y: cy + s * 1.0 }, thickness: 0.75, color: color || rgb(0, 0, 0) });
  }
  function txt(v) {
    if (v === undefined || v === null) return '';
    let s = String(v).trim();
    if (!s) return '';
    s = s.replace(/⁰C/g, '°C').replace(/⁰/g, '°').replace(/[₀₁₂₃₄₅₆₇₈₉]/g, '');
    // WinAnsi-safe fallback for characters not in Helvetica
    s = s.replace(/[^\x20-\x7E°±µØ×÷]/g, '?');
    return s;
  }

  /**
   * Fill one area's PDFDocument in place.
   * spec = { area, awal: report|null, akhir: report|null, roster: [{name, badge}] }
   */
  async function fillArea(spec) {
    const tpl = window.FO_TEMPLATES[spec.area];
    if (!tpl) throw new Error('Template tidak tersedia untuk ' + spec.area);
    const bytes = await fetchBytes(spec.area);
    const doc = await PDFDocument.load(bytes, { ignoreEncryption: true, updateMetadata: false });
    const font = await doc.embedFont(StandardFonts.Helvetica);
    const pages = doc.getPages();
    const awal = spec.awal || null, akhir = spec.akhir || null;

    // ---- 1. clear sample values (white for cells, gold for header)
    for (let i = 0; i < pages.length; i++) {
      const page = pages[i];
      const rects = (tpl.clear && tpl.clear[String(i + 1)]) || [];
      for (const r of rects) {
        const fill = r.fill === '#e9f40b' ? hexToRgb('#e9f40b') : rgb(1, 1, 1);
        page.drawRectangle({ x: r.x0, y: r.y0, width: r.x1 - r.x0, height: r.y1 - r.y0, color: fill, borderWidth: 0 });
      }
    }

    // ---- 2. header (page 1)
    const p0 = pages[0];
    const hdr = tpl.header;
    const shift = (awal && awal.shift) || (akhir && akhir.shift) || 'DAY';
    const date = (awal && awal.report_date) || (akhir && akhir.report_date) || '';
    const shiftLabel = shift === 'DAY' ? 'Day' : 'Night';
    const drawHeaderCell = (cell, text, center) => {
      if (!cell || !text) return;
      const want = Math.min(8, Math.max(4.2, (cell.y1 - cell.y0) * 0.66));
      if (center) drawCentered(p0, font, text, cell.x0, cell.x1, cell.y0, cell.y1, want);
      else drawLeft(p0, font, text, cell.x0, cell.x1, cell.y0, cell.y1, want);
    };
    drawHeaderCell(hdr.shift, shiftLabel, true);
    drawHeaderCell(hdr.date, date ? window.U.fmtPdfDate(date) : '', true);
    // FO rows: FO pengisi (Awal, Akhir) + roster tambahan (unik)
    const people = [];
    const pushP = (name, badge) => { if (!name) return; if (people.some((p) => p.badge === badge && p.name === name)) return; people.push({ name, badge: badge || '' }); };
    if (awal) pushP(awal.fo_name, awal.fo_badge);
    if (akhir) pushP(akhir.fo_name, akhir.fo_badge);
    for (const p of (spec.roster || [])) pushP(p.name, p.badge);
    (hdr.foRows || []).forEach((cell, i) => { if (people[i]) drawHeaderCell(cell, txt(people[i].name), false); });
    (hdr.badgeRows || []).forEach((cell, i) => { if (people[i]) drawHeaderCell(cell, txt(people[i].badge), false); });

    // ---- 3. values
    const cols = tpl.cols; // [tableLeft, no→eq, eq→items, items→sub, sub→start, start→end, end→unit, unit→note, note→right]
    const colX = (t) => t === 'AWAL' ? [cols[4], cols[5]] : [cols[5], cols[6]];
    const vAwal = valueOf(awal, 'AWAL'), vAkhir = valueOf(akhir, 'AKHIR');
    for (const g of tpl.groups) {
      const page = pages[g.page - 1];
      for (const r of g.rows) {
        if (r.kind === 'block') {
          for (const sr of (r.subrows || [])) {
            if (sr.inputType === 'checkbox') {
              for (const b of (sr.boxes || [])) {
                const isStart = b.col === 'start';
                const v = isStart ? vAwal(sr) : vAkhir(sr);
                if (v === true || v === 'true' || v === 1) drawTick(page, b);
              }
              continue;
            }
            drawLeaf(page, sr, r);
          }
        } else {
          drawLeaf(page, r, null);
        }
      }
      function drawLeaf(page, leaf, parent) {
        if (leaf.inputType === 'checkbox') {
          // single checkbox rows (e.g. FSF 2.3 furnace maintenance): the box lives in Start and End columns
          const boxes = leaf.boxes || [];
          const startBox = boxes.find((b) => b.col === 'start');
          const endBox = boxes.find((b) => b.col === 'end');
          // when only a start box exists the same rendered box is used for both columns (as in the source form)
          // values are stored per report under leaf.id; AWAL report → Start column, AKHIR report → End column
          if (bothBoxes(leaf)) {
            if (startBox) { const v = vAwal(leaf); if (v === true) drawTick(page, startBox); }
            if (endBox) { const v = vAkhir(leaf); if (v === true) drawTick(page, endBox); }
          } else if (startBox || endBox) {
            const b = startBox || endBox;
            // single box belongs to its column: start → AWAL report, end → AKHIR report
            const v = b === startBox ? vAwal(leaf) : vAkhir(leaf);
            if (v === true) drawTick(page, b);
          }
          return;
        }
        const y0 = leaf.y0, y1 = leaf.y1;
        const want = Math.min(7, Math.max(3.6, (y1 - y0) * 0.62));
        const va = txt(vAwal(leaf)), vb = txt(vAkhir(leaf));
        if (va) { const [x0, x1] = colX('AWAL'); drawCentered(page, font, va, x0, x1, y0, y1, want); }
        if (vb) { const [x0, x1] = colX('AKHIR'); drawCentered(page, font, vb, x0, x1, y0, y1, want); }
      }
    }
    return doc;
  }

  /**
   * Build final PDF bytes.
   * specs: array of { area, awal, akhir, roster } in desired order.
   */
  async function build(specs) {
    if (!window.PDFLib) throw new Error('pdf-lib belum dimuat');
    if (!specs || !specs.length) throw new Error('Tidak ada data laporan untuk dibuat PDF');
    let out = null;
    for (const spec of specs) {
      const filled = await fillArea(spec);
      if (!out) { out = filled; continue; }
      const copied = await out.copyPages(filled, filled.getPageIndices());
      copied.forEach((pg) => out.addPage(pg));
    }
    out.setTitle('Double Flash Operation Report');
    out.setProducer('AMMAN FO Inspection');
    return await out.save();
  }

  function fileName(specs, meta) {
    const m = meta || {};
    const areas = specs.length > 1 ? 'All' : specs[0].area;
    const rep = specs[0].awal || specs[0].akhir || {};
    const dt = rep.report_date || window.U.todayStr();
    const sh = rep.shift || 'DAY';
    const ty = rep.inspection_type ? (rep.inspection_type === 'AWAL' ? 'AWAL' : 'AKHIR') : 'AWAL-AKHIR';
    const prefix = specs.length > 1 ? 'Combined' : 'Report';
    return `DoubleFlash_${prefix}_${areas}_${sh === 'DAY' ? 'Day' : 'Night'}_${dt}.pdf`;
  }

  async function download(specs, meta) {
    const bytes = await build(specs);
    const blob = new Blob([bytes], { type: 'application/pdf' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url; a.download = fileName(specs, meta);
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 30000);
    return blob;
  }

  async function preview(specs, meta) {
    const bytes = await build(specs);
    const blob = new Blob([bytes], { type: 'application/pdf' });
    return URL.createObjectURL(blob);
  }

  window.PdfExporter = { build, download, preview, fileName, fillArea, AREA_ORDER, AREA_TITLE };
})();
