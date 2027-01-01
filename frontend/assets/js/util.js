/* AMMAN FO Inspection — helpers */
(function () {
  'use strict';
  const U = {};

  // ---------- DOM ----------
  U.$ = (sel, root) => (root || document).querySelector(sel);
  U.$$ = (sel, root) => Array.from((root || document).querySelectorAll(sel));
  U.h = (html) => { const t = document.createElement('template'); t.innerHTML = html.trim(); return t.content.firstElementChild; };
  U.esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  U.attr = (s) => U.esc(s).replace(/\n/g, ' ');

  // ---------- dates ----------
  const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
  const MON_EN = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const monList = () => (window.I18n && I18n.lang === 'en') ? MON_EN : MON;
  U.pad = (n) => String(n).padStart(2, '0');
  U.todayStr = (d) => { d = d || new Date(); return `${d.getFullYear()}-${U.pad(d.getMonth() + 1)}-${U.pad(d.getDate())}`; };
  U.parseDate = (s) => { const [y, m, d] = String(s).split('-').map(Number); return new Date(y, m - 1, d); };
  U.fmtDate = (s) => { if (!s) return '—'; const d = U.parseDate(s); const m = monList(); return `${U.pad(d.getDate())} ${m[d.getMonth()]} ${d.getFullYear()}`; };
  U.fmtDateShort = (s) => { if (!s) return '—'; const d = U.parseDate(s); const m = monList(); return `${d.getDate()} ${m[d.getMonth()]}`; };
  U.fmtPdfDate = (s) => { if (!s) return ''; const d = U.parseDate(s); return `${U.pad(d.getDate())}-${MON_EN[d.getMonth()]}-${String(d.getFullYear()).slice(-2)}`; };
  U.addDays = (s, n) => { const d = U.parseDate(s); d.setDate(d.getDate() + n); return U.todayStr(d); };
  U.fmtDateTime = (iso) => { if (!iso) return '—'; const d = new Date(iso); if (isNaN(d)) return String(iso); const m = monList(); return `${U.pad(d.getDate())} ${m[d.getMonth()]} ${d.getFullYear()} · ${U.pad(d.getHours())}:${U.pad(d.getMinutes())}`; };
  U.fmtTime = (iso) => { const d = new Date(iso); return `${U.pad(d.getHours())}:${U.pad(d.getMinutes())}`; };
  U.nowIso = () => new Date().toISOString();

  // ---------- shift (07:00→ diganti 06:00–06:00 / 12 jam, WITA) ----------
  U.SHIFT = { DAY: { label: 'Day', hours: '06:00–18:00' }, NIGHT: { label: 'Night', hours: '18:00–06:00' } };
  // konteks shift dari server (shift.context) — dipakai sebagai acuan agar sama dengan jam server
  U._shiftCtx = null; U._shiftCtxAt = 0;
  U.setShiftContext = (ctx) => { if (ctx && ctx.shift) { U._shiftCtx = ctx; U._shiftCtxAt = Date.now(); } };
  U.syncShiftContext = async (force) => {
    if (!force && U._shiftCtx && (Date.now() - U._shiftCtxAt) < 60000) return U._shiftCtx;
    try {
      const ctx = await Api.call('shift.context', {});
      U.setShiftContext(ctx);
      return ctx;
    } catch (e) { return U._shiftCtx; }
  };
  U.witaParts = (d) => {
    d = d || new Date();
    const parts = {};
    new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Makassar', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hour12: false })
      .formatToParts(d).forEach((p) => { parts[p.type] = p.value; });
    return { date: `${parts.year}-${parts.month}-${parts.day}`, h: Number(parts.hour), m: Number(parts.minute) };
  };
  U.currentShift = (d) => {
    if (!d && U._shiftCtx && (Date.now() - U._shiftCtxAt) < 60000) return U._shiftCtx.shift;
    const p = U.witaParts(d);
    return (p.h >= 6 && p.h < 18) ? 'DAY' : 'NIGHT';
  };
  // Tanggal kerja untuk shift Night yang dimulai sebelum jam 06:00 = tanggal sebelumnya (WITA).
  U.shiftWorkDate = (d) => {
    if (!d && U._shiftCtx && (Date.now() - U._shiftCtxAt) < 60000 && U._shiftCtx.workDate) return U._shiftCtx.workDate;
    const p = U.witaParts(d);
    if (p.h < 6) return U.addDays(p.date, -1);
    return p.date;
  };
  U.liveShiftRef = () => ({
    shift: (U._shiftCtx && U._shiftCtx.shift) || U.currentShift(),
    workDate: (U._shiftCtx && U._shiftCtx.workDate) || U.shiftWorkDate(),
    hours: (U._shiftCtx && U._shiftCtx.hours) || U.SHIFT[U.currentShift()].hours,
  });
  /** FO: tolak isian jika shift/tanggal laporan bukan shift kerja aktif (WITA). */
  U.assertFoShiftLive = async (date, shift, opts) => {
    opts = opts || {};
    await U.syncShiftContext(true);
    const live = U.liveShiftRef();
    const sh = String(shift || '').toUpperCase();
    const dt = String(date || '');
    if (sh !== live.shift) {
      const msg = `Gagal: shift ${U.curShiftLabel(sh)} sudah berakhir. Saat ini shift ${U.curShiftLabel(live.shift)} (${live.hours} WITA). Pengisian tidak diizinkan.`;
      if (opts.alert !== false) alert(msg);
      const err = new Error(msg);
      err.code = 'SHIFT_ENDED';
      throw err;
    }
    if (dt !== live.workDate) {
      const msg = `Gagal: tanggal kerja tidak sesuai. Gunakan ${U.fmtDate(live.workDate)} untuk shift ${U.curShiftLabel(sh)} (${live.hours} WITA).`;
      if (opts.alert !== false) alert(msg);
      const err = new Error(msg);
      err.code = 'SHIFT_DATE';
      throw err;
    }
    return live;
  };
  U.foMayEditReport = (report, user) => {
    if (!report || !user || user.role !== 'FO') return true;
    const live = U.liveShiftRef();
    return String(report.shift) === live.shift && String(report.report_date) === String(live.workDate);
  };
  U.prevShift = (shift) => flowPrev(shift);
  function flowPrev(shift) { return shift === 'DAY' ? 'NIGHT' : 'DAY'; }
  // shift before the given (date, shift): DAY looks at NIGHT of previous date; NIGHT looks at DAY of same date
  U.prevShiftRef = (date, shift) => shift === 'DAY'
    ? { date: U.addDays(date, -1), shift: 'NIGHT', label: 'Night Akhir' }
    : { date: date, shift: 'DAY', label: 'Day Akhir' };
  U.curShiftLabel = (shift) => shift === 'DAY' ? 'Day' : 'Night';
  U.typeLabel = (t) => t === 'AWAL' ? 'Awal Shift' : 'Akhir Shift';
  U.colLetter = (t) => t === 'AWAL' ? 'start' : 'end';

  // ---------- icons ----------
  const ICONS = {
    home: '<path d="M3 11l9-8 9 8"/><path d="M5 10v10h14V10"/><path d="M9 20v-6h6v6"/>',
    list: '<rect x="4" y="4" width="16" height="16" rx="3"/><path d="M8 9h8M8 13h8M8 17h5"/>',
    file: '<path d="M6 3h9l4 4v14H6z"/><path d="M14 3v5h5"/>',
    search: '<circle cx="11" cy="11" r="7"/><path d="M20 20l-3.5-3.5"/>',
    alert: '<path d="M12 3l10 18H2z"/><path d="M12 10v5M12 18h.01"/>',
    wrench: '<path d="M14.5 6.5a4 4 0 015.2 5.2L11 20l-3-3 8.3-8.3a4 4 0 01-1.8-2.2z"/><path d="M4 20l3-3"/>',
    power: '<path d="M12 3v9"/><path d="M7 6.3a8 8 0 1010 0"/>',
    download: '<path d="M12 4v11"/><path d="M7 11l5 5 5-5"/><path d="M5 20h14"/>',
    settings: '<circle cx="12" cy="12" r="3.2"/><path d="M12 2.5v3M12 18.5v3M2.5 12h3M18.5 12h3M5 5l2 2M17 17l2 2M19 5l-2 2M7 17l-2 2"/>',
    plus: '<path d="M12 5v14M5 12h14"/>',
    check: '<path d="M5 12l4.5 4.5L19 7"/>',
    clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
    camera: '<path d="M4 8h3l2-2h6l2 2h3v11H4z"/><circle cx="12" cy="13" r="3.4"/>',
    trash: '<path d="M5 7h14M9 7V4h6v3M7 7l1 13h8l1-13"/>',
    chevron: '<path d="M9 6l6 6-6 6"/>',
    down: '<path d="M6 9l6 6 6-6"/>',
    up: '<path d="M6 15l6-6 6 6"/>',
    x: '<path d="M6 6l12 12M18 6L6 18"/>',
    menu: '<path d="M4 7h16M4 12h16M4 17h16"/>',
    logout: '<path d="M10 4H5v16h5"/><path d="M14 8l4 4-4 4M18 12H9"/>',
    filter: '<path d="M3 5h18l-7 8v6l-4 2v-8z"/>',
    history: '<path d="M4 12a8 8 0 101.5-4.7"/><path d="M4 4v4h4"/><path d="M12 8v4l3 2"/>',
    pdf: '<path d="M6 3h9l4 4v14H6z"/><path d="M14 3v5h5"/><path d="M9 13h6M9 17h6"/>',
    user: '<circle cx="12" cy="8" r="4"/><path d="M4 21c1.5-4 5-6 8-6s6.5 2 8 6"/>',
    clipboard: '<rect x="5" y="4" width="14" height="17" rx="2"/><path d="M9 4h6v3H9zM9 11h6M9 15h4"/>',
    shield: '<path d="M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6z"/>',
    activity: '<path d="M22 12h-4l-3 9L9 3l-3 9H2"/>',
    message: '<path d="M21 11.5a8.4 8.4 0 01-1.9 5.4 8.5 8.5 0 01-6.6 3.1 8.4 8.4 0 01-5.4-1.9L3 21l1.9-4.1A8.4 8.4 0 013 11.5 8.5 8.5 0 0111.5 3 8.4 8.4 0 0116.9 4.9 8.5 8.5 0 0121 11.5z"/>',
    eye: '<path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>',
    layers: '<path d="M12 3l9 5-9 5-9-5z"/><path d="M3 13l9 5 9-5"/><path d="M3 17l9 5 9-5"/>',
    expand: '<path d="M9 3H3v6M15 3h6v6M9 21H3v-6M21 15v6h-6"/>',
  };
  U.icon = (n, size) => `<svg width="${size || 18}" height="${size || 18}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICONS[n] || ''}</svg>`;

  // ---------- toast ----------
  U.toast = (msg, kind) => {
    let wrap = U.$('.toast-wrap'); if (!wrap) { wrap = U.h('<div class="toast-wrap"></div>'); document.body.appendChild(wrap); }
    const t = U.h(`<div class="toast ${kind || ''}">${U.esc(msg)}</div>`); wrap.appendChild(t);
    setTimeout(() => { t.style.opacity = '0'; t.style.transition = 'opacity .3s'; setTimeout(() => t.remove(), 320); }, 2600);
  };

  // ---------- badges ----------
  U.statusBadge = (st) => {
    const map = { DRAFT: ['b-draft', 'Draft'], SUBMITTED: ['b-submitted', 'Submitted'], REOPENED: ['b-progress', 'Reopened'],
      OPEN: ['b-open', 'Open'], IN_PROGRESS: ['b-progress', 'In Progress'], DONE: ['b-done', 'Done'], POSTPONED: ['b-postponed', 'Postponed'],
      CANCELLED: ['b-cancelled', 'Cancelled'], SHUTDOWN: ['b-shutdown', 'Shutdown'], NEW: ['b-open', 'New'] };
    const m = map[st] || ['b-neutral', st];
    return `<span class="badge ${m[0]}">${U.esc(m[1])}</span>`;
  };
  U.sevBadge = (sv) => { const m = { LOW: ['b-done', 'Low'], MEDIUM: ['b-postponed', 'Medium'], HIGH: ['b-open', 'High'], CRITICAL: ['b-open', 'Critical'] }[sv] || ['b-neutral', sv || '—']; return `<span class="badge ${m[0]}">${U.esc(m[1])}</span>`; };
  U.progress = (pct, cls) => `<div class="progress ${cls || ''}"><i style="width:${Math.max(0, Math.min(100, Number(pct) || 0))}%"></i></div>`;
  U.progressRow = (pct, cls) => `<div class="progress-row">${U.progress(pct, cls)}<span class="mono small">${Number(pct) || 0}%</span></div>`;
  U.progressClass = (st) => ({ IN_PROGRESS: 'p-blue', DONE: 'p-green', SHUTDOWN: 'p-purple', POSTPONED: 'p-amber' }[st] || '');

  // ---------- media helpers ----------
  U.photoWatermarkText = (d) => {
    const dt = d || new Date();
    const p = U.witaParts(dt);
    const mm = String(p.m || 0).padStart(2, '0');
    return `${U.fmtDate(p.date)} · ${String(p.h).padStart(2, '0')}:${mm} WITA`;
  };
  U.compressImage = (file, maxSide, quality, watermarkText) => new Promise((resolve, reject) => {
    const img = new Image(); const url = URL.createObjectURL(file);
    img.onload = () => {
      const side = maxSide || 1400; let w = img.width, hgt = img.height;
      if (Math.max(w, hgt) > side) { const k = side / Math.max(w, hgt); w = Math.round(w * k); hgt = Math.round(hgt * k); }
      const c = document.createElement('canvas'); c.width = w; c.height = hgt;
      const ctx = c.getContext('2d');
      ctx.drawImage(img, 0, 0, w, hgt);
      const label = watermarkText || U.photoWatermarkText(new Date());
      const pad = Math.max(8, Math.round(Math.min(w, hgt) * 0.018));
      const fontSize = Math.max(10, Math.round(Math.min(w, hgt) * 0.022));
      ctx.font = `600 ${fontSize}px "Instrument Sans", Arial, sans-serif`;
      ctx.textBaseline = 'bottom';
      const x = pad; const y = hgt - pad;
      ctx.strokeStyle = 'rgba(11,28,48,0.65)';
      ctx.lineWidth = Math.max(2, Math.round(fontSize * 0.14));
      ctx.strokeText(label, x, y);
      ctx.fillStyle = 'rgba(255,255,255,0.92)';
      ctx.fillText(label, x, y);
      URL.revokeObjectURL(url);
      resolve(c.toDataURL('image/jpeg', quality || 0.8));
    };
    img.onerror = () => { URL.revokeObjectURL(url); reject(new Error('Gagal membaca gambar')); };
    img.src = url;
  });

  U.drivePhotoId = (p) => {
    if (!p) return '';
    if (p.drive_file_id) return String(p.drive_file_id);
    const raw = p.url || p.data_url || p.dataUrl || '';
    const m1 = /[?&]id=([^&]+)/.exec(raw);
    if (m1) return m1[1];
    const m2 = /\/d\/([a-zA-Z0-9_-]+)/.exec(raw);
    return m2 ? m2[1] : '';
  };
  U.photoUrl = (p) => {
    if (!p) return '';
    const raw = p.url || p.dataUrl || p.data_url || '';
    const fid = U.drivePhotoId(p);
    if (fid) return `https://drive.google.com/thumbnail?id=${encodeURIComponent(fid)}&sz=w1200`;
    if (raw.startsWith('data:') && raw.length < 256) return '';
    return raw;
  };
  U.photoDownloadUrl = (p) => {
    if (!p) return '';
    const raw = p.url || p.dataUrl || p.data_url || '';
    const fid = U.drivePhotoId(p);
    if (fid) return `https://drive.google.com/uc?export=download&id=${encodeURIComponent(fid)}`;
    return U.photoUrl(p);
  };
  U.photoImgAttrs = 'referrerpolicy="no-referrer" loading="lazy" decoding="async"';

  U.waFillTemplate = (tpl, vars) => {
    const t = tpl || 'Dear {discipline},\n\n{message}\n\n{description}\n\nNO: {sap_no}\nPIC:\n\n@\n\ncc:';
    const v = vars || {};
    return t
      .replace(/\{discipline\}/g, v.discipline || '')
      .replace(/\{message\}/g, v.message || '')
      .replace(/\{description\}/g, v.description || '')
      .replace(/\{sap_no\}/g, v.sap_no || '');
  };

  U.uniquePhotos = (lists) => {
    const out = [];
    const seen = new Set();
    (lists || []).forEach((list) => {
      (list || []).forEach((p) => {
        if (!p) return;
        const id = p.photo_id || U.drivePhotoId(p) || U.photoUrl(p);
        if (!id || seen.has(id)) return;
        seen.add(id);
        out.push(p);
      });
    });
    return out;
  };

  U.copyText = async (text) => {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      await navigator.clipboard.writeText(text);
      return true;
    }
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.setAttribute('readonly', '');
    ta.style.position = 'fixed';
    ta.style.left = '-9999px';
    document.body.appendChild(ta);
    ta.select();
    const ok = document.execCommand('copy');
    document.body.removeChild(ta);
    return ok;
  };

  U.photoToFile = async (p, idx, prefix) => {
    const url = U.photoUrl(p);
    if (!url) return null;
    const name = `${prefix || 'foto'}-${idx + 1}.jpg`;
    try {
      if (url.startsWith('data:')) {
        const res = await fetch(url);
        const blob = await res.blob();
        return new File([blob], name, { type: blob.type || 'image/jpeg' });
      }
      const fid = U.drivePhotoId(p);
      const tryUrls = fid
        ? [`https://drive.google.com/uc?export=download&id=${encodeURIComponent(fid)}`, url]
        : [url];
      for (const u of tryUrls) {
        try {
          const res = await fetch(u, { mode: 'cors', credentials: 'omit', referrerPolicy: 'no-referrer' });
          if (!res.ok) continue;
          const blob = await res.blob();
          if (!blob.size) continue;
          const type = blob.type || 'image/jpeg';
          if (!type.startsWith('image/')) continue;
          return new File([blob], name, { type });
        } catch (e) { /* coba URL berikutnya */ }
      }
    } catch (e) { /* */ }
    return null;
  };

  U.photosToShareFiles = async (photos, max) => {
    const limit = max == null ? 5 : max;
    const files = [];
    for (let i = 0; i < Math.min((photos || []).length, limit); i++) {
      const f = await U.photoToFile(photos[i], i, 'finding');
      if (f) files.push(f);
    }
    return files;
  };

  U.downloadUrlAsFile = async (url, filename) => {
    if (!url) throw new Error('URL tidak valid');
    try {
      const res = await fetch(url, { mode: 'cors', credentials: 'omit', referrerPolicy: 'no-referrer' });
      if (!res.ok) throw new Error('Gagal mengunduh');
      const blob = await res.blob();
      const blobUrl = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = blobUrl;
      a.download = filename || 'foto.jpg';
      a.rel = 'noopener';
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(blobUrl), 5000);
      return true;
    } catch (e) {
      window.open(url, '_blank', 'noopener');
      return false;
    }
  };

  /** Buka WhatsApp dengan teks terisi; salin teks penuh ke clipboard. Grup dipilih di aplikasi WA. */
  U.openWhatsAppTicket = async ({ text, photos }) => {
    const body = String(text || '').trim();
    if (!body) throw new Error('Pesan kosong');
    const photosList = photos || [];
    const files = photosList.length ? await U.photosToShareFiles(photosList, 5) : [];
    const canShare = typeof navigator.share === 'function';
    if (canShare && files.length) {
      const withFiles = body ? { files, text: body } : { files };
      try {
        if (navigator.canShare && navigator.canShare(withFiles)) {
          await navigator.share(withFiles);
          await U.copyText(body).catch(() => {});
          return { mode: 'share-files', files: files.length };
        }
        if (navigator.canShare && navigator.canShare({ files })) {
          await navigator.share({ files });
          await U.copyText(body).catch(() => {});
          return { mode: 'share-files', files: files.length };
        }
      } catch (e) {
        if (e && e.name === 'AbortError') return { mode: 'cancel' };
      }
    }
    await U.copyText(body);
    const waUrl = `https://wa.me/?text=${encodeURIComponent(body)}`;
    window.open(waUrl, '_blank', 'noopener');
    return { mode: 'wa-text', files: files.length };
  };

  /** @deprecated gunakan openWhatsAppTicket */
  U.shareWaTicket = async ({ text, photos, groupLink }) => {
    const body = text || '';
    const files = (photos && photos.length) ? await U.photosToShareFiles(photos, 5) : [];
    const canShare = typeof navigator.share === 'function';
    if (canShare) {
      const withText = { title: 'FO Inspection', text: body };
      const withFiles = files.length ? Object.assign({ files }, body ? { text: body } : {}) : null;
      try {
        if (withFiles && navigator.canShare && navigator.canShare(withFiles)) {
          await navigator.share(withFiles);
          return { mode: 'share', files: files.length };
        }
        if (withFiles && navigator.canShare && navigator.canShare({ files })) {
          await navigator.share({ files });
          if (body) await U.copyText(body).catch(() => {});
          return { mode: 'share-files', files: files.length };
        }
        if (navigator.canShare && navigator.canShare(withText)) {
          await navigator.share(withText);
          return { mode: 'share', files: 0 };
        }
        if (!navigator.canShare) {
          await navigator.share(withText);
          return { mode: 'share', files: 0 };
        }
      } catch (e) {
        if (e && e.name === 'AbortError') return { mode: 'cancel' };
      }
    }
    await U.copyText(body);
    if (groupLink) window.open(groupLink, '_blank', 'noopener');
    return { mode: 'clipboard', files: 0, photosSkipped: files.length < (photos || []).length };
  };

  // ---------- report value helpers ----------
  // A leaf is either the row itself or one of its subrows.
  U.leavesOfGroup = (g) => {
    const out = [];
    for (const r of (g.rows || [])) {
      if (r.kind === 'block') for (const sr of (r.subrows || [])) out.push(Object.assign({}, sr, { parent: r }));
      else out.push(r);
    }
    return out;
  };
  U.leafLabel = (leaf) => leaf.kind === 'block' || leaf.parent ? `${leaf.parent ? leaf.parent.item : ''}${leaf.sub ? ' · ' + leaf.sub : ''}` : leaf.item;
  U.leafFullLabel = (leaf) => {
    if (leaf.parent) return `${leaf.parent.item}${leaf.sub ? ' — ' + leaf.sub : ''}`;
    return leaf.item || leaf.sub || '';
  };
  // editable flag for current report type
  U.leafBoxes = (leaf) => (leaf.boxes || []);
  U.leafHasBothBoxes = (leaf) => {
    if (leaf.inputType !== 'checkbox') return false;
    const cols = new Set((leaf.boxes || []).map((b) => b.col));
    return cols.has('start') && cols.has('end');
  };
  U.leafEditable = (leaf, type) => {
    if (leaf.inputType === 'checkbox') {
      // two separate boxes (Start + End) → each type edits its own box; a single box belongs to its column only
      const boxes = leaf.boxes || [];
      if (U.leafHasBothBoxes(leaf)) return boxes.some((b) => b.col === (type === 'AWAL' ? 'start' : 'end'));
      return boxes.length > 0 && boxes[0].col === (type === 'AWAL' ? 'start' : 'end');
    }
    return true;
  };
  U.leafKey = (leaf, type) => {
    if (leaf.inputType === 'checkbox' && U.leafHasBothBoxes(leaf)) return leaf.id + '.' + (type === 'AWAL' ? 'start' : 'end');
    return leaf.id;
  };
  U.isValueFilled = (leaf, v) => {
    if (leaf.inputType === 'checkbox') return v === true;
    return v !== undefined && v !== null && String(v).trim() !== '';
  };
  U.isBadValue = (leaf, v) => {
    if (!U.isValueFilled(leaf, v)) return false;
    const s = String(v).trim().toLowerCase();
    if (leaf.inputType === 'choice') {
      if (['no', 'not normal', 'leakage', 'not installed', 'false', 'ng', 'abnormal', 'off'].includes(s)) return true;
      return false;
    }
    if (leaf.inputType === 'checkbox') return false;
    return false;
  };

  // param index for quick lookup: key -> {area, group, leaf, section}
  const idxCache = {};
  U.reportTemplate = (report) => {
    const snap = report && report.template_snapshot;
    if (snap && snap.template) return snap.template;
    const area = report && report.area;
    return (window.FO_TEMPLATES && area && window.FO_TEMPLATES[area]) || null;
  };
  U.paramIndex = (areaOrReport) => {
    const report = areaOrReport && areaOrReport.report_id ? areaOrReport : null;
    const area = report ? report.area : areaOrReport;
    const cacheKey = report ? report.report_id : area;
    if (idxCache[cacheKey]) return idxCache[cacheKey];
    const tpl = report ? U.reportTemplate(report) : (window.FO_TEMPLATES && window.FO_TEMPLATES[area]);
    const idx = {};
    if (tpl) for (const g of tpl.groups) for (const leaf of U.leavesOfGroup(g)) idx[leaf.id] = { area, group: g, leaf, section: g.section };
    idxCache[cacheKey] = idx; return idx;
  };
  U.paramLabelById = (areaOrReport, id) => {
    const p = U.paramIndex(areaOrReport)[id]; if (!p) return id; return U.leafFullLabel(p.leaf);
  };
  U.areaLabel = (code, name) => (name ? `${code} · ${name}` : (U.areaName[code] || code));
  U.defaultValue = (leaf) => leaf.inputType === 'checkbox' ? false : '';

  // ---------- misc ----------
  U.areaName = { FSF: 'FSF · Flash Smelting Furnace', FCF: 'FCF · Flash Converting Furnace', GH: 'Gas Handling & Acid Plant' };
  U.areaShort = { FSF: 'FSF', FCF: 'FCF', GH: 'GH' };
  U.debounce = (fn, ms) => { let t; return (...a) => { clearTimeout(t); t = setTimeout(() => fn(...a), ms); }; };
  U.uid = (prefix) => `${prefix}-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`.toUpperCase();
  U.crewBadge = (c) => c ? `<span class="badge b-neutral">Grup ${U.esc(c)}</span>` : '';
  U.roleLabel = { FO: 'Field Operator', SUPERVISOR: 'Supervisor', MAINTENANCE: 'Maintenance', CRO: 'CRO', ADMIN: 'Admin' };

  // ---------- filter compact (ikon pop-up) ----------
  const _filterPanels = {};
  U.filterCompactBtn = (id, state, fields) => {
    const n = (fields || []).filter((f) => {
      const v = state[f.key];
      const empty = f.empty != null ? f.empty : '';
      return v != null && v !== '' && v !== empty;
    }).length;
    return `<button type="button" class="btn btn-soft filter-compact-btn" data-filter-open="${U.esc(id)}" aria-label="Filter">${U.icon('filter', 17)}${n ? `<span class="filter-badge">${n}</span>` : ''}</button>`;
  };
  U.registerFilterPanel = (id, state, fields, onApply) => { _filterPanels[id] = { state, fields, onApply }; };
  U.bindFilterButtons = (root, id) => {
    U.$$(`[data-filter-open="${id}"]`, root || document).forEach((btn) => { btn.onclick = (e) => { e.preventDefault(); U.openFilterPanel(id); }; });
  };
  U.openFilterPanel = (id) => {
    const cfg = _filterPanels[id]; if (!cfg || !window.Registry) return;
    const { state, fields, onApply } = cfg;
    const mkField = (f) => {
      const val = state[f.key] != null ? state[f.key] : (f.empty != null ? f.empty : '');
      if (f.type === 'date') return `<div class="field"><label>${U.esc(f.label)}</label><input class="input" type="date" data-fk="${U.esc(f.key)}" value="${U.esc(val)}"></div>`;
      if (f.type === 'text') return `<div class="field"><label>${U.esc(f.label)}</label><input class="input" data-fk="${U.esc(f.key)}" value="${U.esc(val)}" placeholder="${U.esc(f.placeholder || '')}"></div>`;
      const opts = f.options || [];
      if (f.type === 'segment') {
        return `<div class="field"><label>${U.esc(f.label)}</label><div class="seg" data-fk="${U.esc(f.key)}">${opts.map((o) => `<button type="button" class="${String(val) === String(o.v) ? 'active' : ''}" data-fv="${U.esc(o.v)}">${U.esc(o.l)}</button>`).join('')}</div></div>`;
      }
      return `<div class="field"><label>${U.esc(f.label)}</label><select class="input" data-fk="${U.esc(f.key)}">${opts.map((o) => `<option value="${U.esc(o.v)}" ${String(val) === String(o.v) ? 'selected' : ''}>${U.esc(o.l)}</option>`).join('')}</select></div>`;
    };
    const root = Registry.overlayModal(`<div class="modal-head"><div class="card-title">${U.icon('filter', 16)} Filter</div><button type="button" class="btn btn-ghost btn-icon" data-close="1">${U.icon('x')}</button></div>
      <div class="mt-12" style="display:flex;flex-direction:column;gap:10px">${fields.map(mkField).join('')}</div>
      <div class="flex gap-8 mt-16"><button type="button" class="btn btn-gold grow" id="fp-apply">${U.icon('check')} Terapkan</button><button type="button" class="btn btn-ghost" id="fp-reset">Reset</button></div>`);
    fields.filter((f) => f.type === 'segment').forEach((f) => {
      const seg = U.$(`[data-fk="${f.key}"]`, root);
      if (!seg) return;
      U.$$('button', seg).forEach((b) => b.onclick = () => { U.$$('button', seg).forEach((x) => x.classList.remove('active')); b.classList.add('active'); });
    });
    const collect = () => {
      fields.forEach((f) => {
        if (f.type === 'segment') {
          const seg = U.$(`[data-fk="${f.key}"]`, root);
          const act = seg && U.$$('button', seg).find((b) => b.classList.contains('active'));
          state[f.key] = act ? act.dataset.fv : (f.empty != null ? f.empty : '');
        } else {
          const el = U.$(`[data-fk="${f.key}"]`, root);
          state[f.key] = el ? el.value : (f.empty != null ? f.empty : '');
        }
      });
    };
    U.$('#fp-reset', root).onclick = () => {
      fields.forEach((f) => { state[f.key] = f.empty != null ? f.empty : ''; });
      root.innerHTML = '';
      if (onApply) onApply();
    };
    U.$('#fp-apply', root).onclick = () => { collect(); root.innerHTML = ''; if (onApply) onApply(); };
  };

  U.croPlayNotify = () => {
    try {
      const Ctx = window.AudioContext || window.webkitAudioContext;
      if (!Ctx) return;
      const ctx = new Ctx();
      [880, 660].forEach((freq, i) => {
        const o = ctx.createOscillator();
        const g = ctx.createGain();
        o.type = "sine"; o.frequency.value = freq;
        g.gain.value = 0.12;
        o.connect(g); g.connect(ctx.destination);
        const t0 = ctx.currentTime + i * 0.38;
        o.start(t0); o.stop(t0 + 0.28);
      });
    } catch (e) {}
  };

  window.U = U;
})();
