/* Maintenance & Shutdown — list PDF (table + last update photo) */
(function () {
  'use strict';
  if (!window.PDFLib || !window.U) return;
  const { PDFDocument, StandardFonts, rgb } = window.PDFLib;
  const U = window.U;

  const PAGE_W = 841.92;
  const PAGE_H = 595.32;
  const M = 32;
  const ROW_H = 56;
  const THUMB = 42;

  function txt(s, max) {
    let t = String(s == null ? '' : s).replace(/\s+/g, ' ').trim();
    if (max && t.length > max) t = t.slice(0, max - 1) + '…';
    return t.replace(/[^\x20-\x7E]/g, '?');
  }

  function latestPhoto(item) {
    const arr = item.photos || [];
    if (!arr.length) return null;
    if (item.latest_photo_id) {
      const hit = arr.find((p) => p.photo_id === item.latest_photo_id);
      if (hit) return hit;
    }
    return arr[arr.length - 1];
  }

  async function fetchImageBytes(p) {
    const url = U.photoUrl(p);
    if (!url) return null;
    try {
      if (url.startsWith('data:')) {
        const res = await fetch(url);
        const buf = new Uint8Array(await res.arrayBuffer());
        return { bytes: buf, png: url.includes('image/png') };
      }
      const res = await fetch(url, { mode: 'cors', credentials: 'omit', referrerPolicy: 'no-referrer' });
      if (!res.ok) return null;
      const bytes = new Uint8Array(await res.arrayBuffer());
      const ct = (res.headers.get('content-type') || '').toLowerCase();
      return { bytes, png: ct.includes('png') };
    } catch (e) {
      return null;
    }
  }

  async function embedPhotoInDoc(doc, p) {
    const got = await fetchImageBytes(p);
    if (!got) return null;
    try {
      if (got.png) return doc.embedPng(got.bytes);
      return doc.embedJpg(got.bytes);
    } catch (e) {
      try { return doc.embedPng(got.bytes); } catch (e2) { return null; }
    }
  }

  async function buildTablePdf(opts) {
    const { title, subtitle, columns, buildRows } = opts;
    const doc = await PDFDocument.create();
    const font = await doc.embedFont(StandardFonts.Helvetica);
    const fontB = await doc.embedFont(StandardFonts.HelveticaBold);
    const rows = await buildRows(doc);

    let page = doc.addPage([PAGE_W, PAGE_H]);
    let y = PAGE_H - M;

    page.drawText(txt(title, 90), { x: M, y: y - 14, size: 13, font: fontB, color: rgb(0.04, 0.11, 0.19) });
    y -= 20;
    if (subtitle) {
      page.drawText(txt(subtitle, 140), { x: M, y: y - 10, size: 8, font, color: rgb(0.35, 0.4, 0.48) });
      y -= 14;
    }
    y -= 6;

    const usable = PAGE_W - M * 2;
    const widths = columns.map((c) => c.w || 1);
    const sum = widths.reduce((a, b) => a + b, 0);
    const scaled = widths.map((w) => (w / sum) * usable);

    function newPageIf(need) {
      if (y - need < M) {
        page = doc.addPage([PAGE_W, PAGE_H]);
        y = PAGE_H - M;
      }
    }

    function drawColHeader() {
      newPageIf(20);
      let x = M;
      columns.forEach((c, i) => {
        page.drawRectangle({ x, y: y - 17, width: scaled[i], height: 17, color: rgb(0.9, 0.93, 0.97), borderWidth: 0 });
        page.drawText(txt(c.label, 28), { x: x + 3, y: y - 12, size: 7, font: fontB, color: rgb(0.12, 0.18, 0.26) });
        x += scaled[i];
      });
      y -= 17;
    }

    drawColHeader();

    for (const row of rows) {
      newPageIf(ROW_H);
      const rowY = y - ROW_H;
      let x = M;
      for (let i = 0; i < columns.length; i++) {
        page.drawRectangle({ x, y: rowY, width: scaled[i], height: ROW_H, borderColor: rgb(0.82, 0.86, 0.9), borderWidth: 0.35 });
        const cell = row.cells[i];
        if (cell && cell.image) {
          const img = cell.image;
          const scale = Math.min(THUMB / img.width, (ROW_H - 10) / img.height);
          const iw = img.width * scale;
          const ih = img.height * scale;
          page.drawImage(img, { x: x + (scaled[i] - iw) / 2, y: rowY + (ROW_H - ih) / 2, width: iw, height: ih });
        } else {
          const lines = (cell && cell.lines) || ['—'];
          let ly = rowY + ROW_H - 11;
          lines.slice(0, 4).forEach((line) => {
            page.drawText(txt(line, 42), { x: x + 3, y: ly, size: 6.8, font, color: rgb(0.08, 0.1, 0.14) });
            ly -= 8.5;
          });
        }
        x += scaled[i];
      }
      y -= ROW_H;
    }

    doc.setTitle(title);
    doc.setProducer('AMMAN FO Inspection');
    return doc.save();
  }

  function triggerDownload(bytes, name) {
    const blob = new Blob([bytes], { type: 'application/pdf' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = name;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 30000);
  }

  function statusLabel(st) {
    if (!st) return '—';
    if (st === 'IN_PROGRESS') return 'In Progress';
    return String(st).replace(/_/g, ' ');
  }

  async function downloadMaintenance(tickets, meta) {
    const list = tickets || [];
    if (!list.length) throw new Error('Tidak ada tiket untuk diekspor');
    const subtitle = `Diekspor ${U.fmtDateTime(new Date().toISOString())} · ${list.length} tiket${meta && meta.note ? ' · ' + meta.note : ''}`;
    const bytes = await buildTablePdf({
      title: 'Daftar Maintenance — Progress & Foto Update',
      subtitle,
      columns: [
        { label: 'ID', w: 72 },
        { label: 'Temuan / Equipment', w: 140 },
        { label: 'Area / Pelapor', w: 115 },
        { label: 'Status / SAP', w: 95 },
        { label: 'Progress', w: 52 },
        { label: 'Update', w: 100 },
        { label: 'Foto', w: 58 },
      ],
      buildRows: async (doc) => {
        const out = [];
        for (const t of list) {
          const ph = latestPhoto(t);
          const img = ph ? await embedPhotoInDoc(doc, ph) : null;
          const equip = (t.equipment_name || t.param_label || '').trim();
          out.push({
            cells: [
              { lines: [t.ticket_id || '—', (t.finding_id || '').slice(0, 20)] },
              { lines: [t.title || '—', equip.slice(0, 44)] },
              { lines: [t.area || '—', t.reporter_name || '', t.reporter_crew ? 'Grup ' + t.reporter_crew : ''] },
              { lines: [statusLabel(t.status), t.sap_notification_no ? 'SAP ' + t.sap_notification_no : ''] },
              { lines: [(t.progress != null ? t.progress + '%' : '—')] },
              { lines: [U.fmtDate(t.report_date), U.fmtDateTime(t.updated_at)] },
              img ? { image: img } : { lines: ['—'] },
            ],
          });
        }
        return out;
      },
    });
    const dt = U.todayStr();
    triggerDownload(bytes, `Maintenance_List_${dt}.pdf`);
  }

  async function downloadShutdown(items, meta) {
    const list = items || [];
    if (!list.length) throw new Error('Tidak ada item shutdown untuk diekspor');
    const subtitle = `Diekspor ${U.fmtDateTime(new Date().toISOString())} · ${list.length} item${meta && meta.note ? ' · ' + meta.note : ''}`;
    const bytes = await buildTablePdf({
      title: 'Daftar Shutdown — Progress & Foto Update',
      subtitle,
      columns: [
        { label: 'ID Shutdown', w: 78 },
        { label: 'Judul', w: 150 },
        { label: 'Area / Target', w: 115 },
        { label: 'Status', w: 72 },
        { label: 'Progress', w: 52 },
        { label: 'PIC / Window', w: 100 },
        { label: 'Update', w: 88 },
        { label: 'Foto', w: 58 },
      ],
      buildRows: async (doc) => {
        const out = [];
        for (const sh of list) {
          const ph = latestPhoto(sh);
          const img = ph ? await embedPhotoInDoc(doc, ph) : null;
          out.push({
            cells: [
              { lines: [sh.shutdown_id || '—', sh.ticket_id || ''] },
              { lines: [sh.title || '—', (sh.param_label || '').slice(0, 44)] },
              { lines: [sh.area || '—', 'Target ' + U.fmtDate(sh.target_date)] },
              { lines: [statusLabel(sh.status)] },
              { lines: [(sh.progress != null ? sh.progress + '%' : '—')] },
              { lines: [sh.pic_maintenance || '—', sh.shutdown_window || ''] },
              { lines: [U.fmtDateTime(sh.updated_at)] },
              img ? { image: img } : { lines: ['—'] },
            ],
          });
        }
        return out;
      },
    });
    triggerDownload(bytes, `Shutdown_List_${U.todayStr()}.pdf`);
  }

  window.ListPdfExporter = { downloadMaintenance, downloadShutdown };
})();
