/* AMMAN FO Inspection — reports, findings, maintenance, shutdown, pdf, settings views */
(function () {
  'use strict';
  const { $, $$, esc, icon } = U;

  // ---------- helpers ----------
  function chipBtn(label, active, attrs) { return `<button class="chip ${active ? 'active' : ''}" ${attrs || ''}>${esc(label)}</button>`; }
  const canEditMaint = () => { const r = App.state.user && App.state.user.role; return r === 'MAINTENANCE' || r === 'CRO'; };
  const isCroUser = () => App.isCro && App.isCro();
  const foOwnsTicket = (t) => {
    const u = App.state.user;
    return !!(u && u.role === 'FO' && t && String(t.reporter_user_id || '') === String(u.user_id || ''));
  };
  const canMoveToShutdown = (t) => {
    const u = App.state.user;
    if (!u || !t) return false;
    if (['FO', 'CRO', 'ADMIN', 'MAINTENANCE'].indexOf(u.role) < 0) return false;
    return ['OPEN', 'IN_PROGRESS', 'POSTPONED'].indexOf(t.status) >= 0;
  };
  const canAddManualMaint = () => {
    const r = App.state.user && App.state.user.role;
    return r === 'FO' || r === 'CRO' || r === 'ADMIN';
  };
  const canAddShutdownManual = () => {
    const r = App.state.user && App.state.user.role;
    return r === 'CRO' || r === 'ADMIN';
  };
  function ticketEquipLabel(t) {
    if (!t) return '—';
    if (t.equipment_name) return t.equipment_name;
    const pl = t.param_label || '';
    if (pl.indexOf('Equipment:') === 0) return pl.slice(10).trim() || pl;
    return pl || '—';
  };
  const FO_FILTER_AREA = { key: 'area', label: 'Area kerja', type: 'segment', empty: '', options: [{ v: '', l: 'Semua' }, { v: 'FSF', l: 'FSF' }, { v: 'FCF', l: 'FCF' }, { v: 'GH', l: 'GH' }] };
  const FO_FILTER_CREW = { key: 'crew', label: 'Grup', type: 'segment', empty: '', options: [{ v: '', l: 'Semua' }, { v: 'A', l: 'A' }, { v: 'B', l: 'B' }, { v: 'C', l: 'C' }] };
  const FO_FILTER_STATUS_MAINT = { key: 'status', label: 'Status', type: 'select', empty: '', options: [{ v: '', l: 'Semua (kecuali Shutdown)' }, { v: 'OPEN', l: 'Open' }, { v: 'IN_PROGRESS', l: 'In Progress' }, { v: 'DONE', l: 'Done' }, { v: 'POSTPONED', l: 'Postponed' }, { v: 'CANCELLED', l: 'Cancelled' }, { v: 'SHUTDOWN', l: 'Shutdown saja' }] };
  const FO_FILTER_STATUS_SH = { key: 'status', label: 'Status', type: 'select', empty: '', options: [{ v: '', l: 'Semua status' }, { v: 'IN_PROGRESS', l: 'In Progress' }, { v: 'DONE', l: 'Done' }, { v: 'POSTPONED', l: 'Postponed' }, { v: 'CANCELLED', l: 'Cancelled' }] };
  const FO_FILTER_DATE = { key: 'date', label: 'Tanggal', type: 'date', empty: '' };
  const FO_FILTER_SAP = { key: 'sap_no', label: 'No. notifikasi SAP', type: 'segment', empty: '', options: [{ v: '', l: 'Semua' }, { v: 'has', l: 'Sudah ada NO' }, { v: 'missing', l: 'Belum ada NO' }] };
  const FO_FILTER_SEV = { key: 'sev', label: 'Severitas', type: 'select', empty: '', options: [{ v: '', l: 'Semua' }, { v: 'LOW', l: 'Low' }, { v: 'MEDIUM', l: 'Medium' }, { v: 'HIGH', l: 'High' }, { v: 'CRITICAL', l: 'Critical' }] };
  function areaChip(a) { return `<span class="badge ${a === 'FSF' ? 'b-soft' : a === 'FCF' ? 'b-progress' : 'b-shutdown'}">${esc(a)}</span>`; }
  function ticketRow(t, small) {
    const pc = U.progressClass(t.status);
    const moveBtn = canMoveToShutdown(t)
      ? `<button type="button" class="btn btn-soft btn-sm" data-act="move-shutdown" data-id="${esc(t.ticket_id)}" title="Pindah ke Shutdown">${icon('power', 14)}</button>`
      : '';
    return `<tr data-id="${esc(t.ticket_id)}" style="cursor:pointer">
      <td data-act="open-ticket" data-id="${esc(t.ticket_id)}"><b class="mono small">${esc(t.ticket_id)}</b><div class="small muted">${esc(U.fmtDateShort(t.report_date))} · ${esc(U.curShiftLabel(t.shift))} ${esc(U.typeLabel(t.inspection_type))}</div></td>
      <td data-act="open-ticket" data-id="${esc(t.ticket_id)}"><b class="small">${esc(t.title)}</b><div class="small muted mono">${esc(ticketEquipLabel(t))}</div></td>
      <td data-act="open-ticket" data-id="${esc(t.ticket_id)}" class="small">${esc(t.reporter_name)}<div>${U.crewBadge(t.reporter_crew)}</div></td>
      <td data-act="open-ticket" data-id="${esc(t.ticket_id)}">${photoThumb(t.latest_photo_id, t.photos)}</td>
      <td data-act="open-ticket" data-id="${esc(t.ticket_id)}">${U.statusBadge(t.status)}${t.severity ? ` ${U.sevBadge(t.severity)}` : ''}</td>
      <td class="mono small">${esc(t.sap_notification_no || '—')}</td>
      <td class="col-progress">${U.progressRow(t.progress || 0, pc)}</td>
      <td><div class="flex gap-6 wrap"><button type="button" class="btn btn-gold btn-sm" data-act="open-ticket" data-id="${esc(t.ticket_id)}">${foOwnsTicket(t) ? 'Progress' : 'Detail'}</button>${moveBtn}</div></td></tr>`;
  }
  function photoThumb(id, photos) {
    const arr = photos || [];
    const p = arr.find((x) => x.photo_id === id) || arr[arr.length - 1];
    if (!p) return '<span class="thumb">—</span>';
    return `<span class="thumb" data-photo-preview="${esc(U.photoUrl(p))}"><img src="${esc(U.photoUrl(p))}" alt="foto"></span>`;
  }
  function bindPhotoPreviews(root) {
    $$('[data-photo-preview]', root || document).forEach((t) => {
      t.onclick = (e) => {
        if (e.target.closest('[data-photo-dl]')) return;
        e.stopPropagation();
        openPhotoViewer(t.dataset.photoPreview, t.dataset.photoDownload || t.dataset.photoPreview);
      };
    });
  }
  function ticketPhotoTile(ph, t) {
    const prev = U.photoUrl(ph);
    const dl = U.photoDownloadUrl(ph);
    const latest = ph.photo_id === t.latest_photo_id ? ' latest' : '';
    const dlBtn = isCroUser()
      ? `<span class="photo-tile-actions"><button type="button" class="photo-tile-dl" data-photo-dl="${esc(dl)}" title="Unduh foto">${icon('download', 14)}</button></span>`
      : '';
    return `<div class="photo-tile${latest}" data-photo-preview="${esc(prev)}" data-photo-download="${esc(dl)}"><img src="${esc(prev)}" alt="foto">${dlBtn}</div>`;
  }
  function moveShutdownDetailBtn(t) {
    if (!canMoveToShutdown(t)) return '';
    return `<button type="button" class="btn btn-soft btn-sm btn-block mt-12" data-act="move-shutdown" data-id="${esc(t.ticket_id)}">${icon('power', 14)} Pindah ke Antrean Shutdown</button>`;
  }
  function bindPhotoDownloads(root) {
    $$('[data-photo-dl]', root || document).forEach((b) => {
      b.onclick = async (e) => {
        e.stopPropagation();
        const url = b.dataset.photoDl;
        if (!url) return;
        try {
          const ok = await U.downloadUrlAsFile(url, `foto-${Date.now()}.jpg`);
          U.toast(ok ? 'Unduhan dimulai' : 'Buka tab baru — simpan foto dari sana', ok ? 'ok' : 'err');
        } catch (err) { U.toast(err.message || 'Gagal mengunduh', 'err'); }
      };
    });
  }
  async function moveTicketToShutdown(ticketId) {
    if (!ticketId) return;
    if (!confirm('Pindahkan tiket ini ke antrean Shutdown? Tiket tidak lagi muncul di daftar maintenance (kecuali filter Shutdown).')) return;
    await Api.maintenance.moveToShutdown({ ticket_id: ticketId });
    App.invalidateSummary();
    U.toast('Tiket dipindah ke Shutdown', 'ok');
    App.render();
  }
  async function pushManualPhotos(files, draft) {
    for (const file of Array.from(files || [])) {
      if (draft.photos.length >= 5) { U.toast('Maksimal 5 foto', 'err'); break; }
      try {
        const dataUrl = await U.compressImage(file, 1400, 0.8);
        draft.photos.push({ photo_id: U.uid('PH'), url: dataUrl, data_url: dataUrl, caption: file.name || '' });
      } catch (e) { U.toast(e.message, 'err'); }
    }
  }
  function manualPhotoGrid(root, draft, boxId) {
    const redraw = () => {
      const box = $(boxId, root);
      if (!box) return;
      box.innerHTML = draft.photos.map((ph, i) => `<div class="photo-tile"><img src="${esc(U.photoUrl(ph))}" alt="foto"><button type="button" class="btn btn-ghost btn-sm photo-rm" data-rm-manual-ph="${i}" aria-label="Hapus">${icon('x', 14)}</button></div>`).join('');
      $$('[data-rm-manual-ph]', box).forEach((b) => b.onclick = (ev) => { ev.preventDefault(); const idx = Number(b.dataset.rmManualPh); if (idx >= 0 && idx < draft.photos.length) { draft.photos.splice(idx, 1); redraw(); } });
    };
    redraw();
    return redraw;
  }
  const MANUAL_NEW = '__new__';
  function mergeManualCatalog(a, b) {
    const out = { plants: ['FSF', 'FCF', 'GH'], sections: [], equipment: [] };
    const seenS = new Set();
    const seenE = new Set();
    for (const src of [a, b]) {
      if (!src) continue;
      (src.sections || []).forEach((x) => {
        const k = x.plant + '|' + x.code;
        if (seenS.has(k)) return;
        seenS.add(k);
        out.sections.push(x);
      });
      (src.equipment || []).forEach((x) => {
        const k = x.plant + '|' + x.section + '|' + x.tag;
        if (seenE.has(k)) return;
        seenE.add(k);
        out.equipment.push(x);
      });
    }
    out.sections.sort((x, y) => (x.plant + x.code).localeCompare(y.plant + y.code));
    out.equipment.sort((x, y) => (x.plant + x.section + x.tag).localeCompare(y.plant + y.section + y.tag));
    return out;
  }
  async function buildManualCatalogFromLogsheet() {
    const sections = [];
    const equipment = [];
    const seenSec = Object.create(null);
    const seenEq = Object.create(null);
    const pushSec = (plant, code) => {
      if (!plant || !code) return;
      const sk = plant + '|' + code;
      if (seenSec[sk]) return;
      seenSec[sk] = 1;
      sections.push({ plant, code, label: code });
    };
    const pushEq = (plant, section, tag, name, equipment_id) => {
      if (!plant || !tag) return;
      const ek = plant + '|' + section + '|' + tag;
      if (seenEq[ek]) return;
      seenEq[ek] = 1;
      equipment.push({ plant, section, tag, name: name || tag, equipment_id: equipment_id || '' });
    };
    let areas = (App._logsheetAreas || []).filter((a) => a.active !== false);
    if (!areas.length) {
      const arRes = await Api.logsheet.areasList().catch(() => null);
      areas = ((arRes && arRes.areas) || []).filter((a) => a.active !== false);
      App._logsheetAreas = areas;
    }
    const lists = await Promise.all(areas.map((ar) => Api.logsheet.equipmentList({ area_id: ar.area_id }).catch(() => ({ equipment: [] }))));
    areas.forEach((ar, i) => {
      const plant = String(ar.code || ar.legacy_key || '').toUpperCase();
      (lists[i].equipment || []).forEach((e) => {
        if (e.active === false) return;
        const sec = String(e.section_code || '').trim().toUpperCase();
        pushSec(plant, sec);
        const name = String(e.name || '');
        const tags = [];
        const re = /\b([A-Z]{2}\d{3,4}[A-Z]?)\b/g;
        let m;
        while ((m = re.exec(name)) !== null) tags.push(m[1]);
        if (!tags.length && name) tags.push(name.length > 48 ? name.substring(0, 48) : name);
        tags.forEach((tag) => pushEq(plant, sec, tag, name, e.equipment_id));
      });
    });
    try {
      const tRes = await Api.maintenance.list({});
      (tRes.tickets || []).forEach((t) => {
        const plant = String(t.area || '').trim().toUpperCase();
        const sec = String(t.equipment_key || '').trim().toUpperCase();
        const eq = String(t.equipment_name || '').trim();
        pushSec(plant, sec);
        if (eq) pushEq(plant, sec, eq, eq, t.equipment_id);
      });
    } catch (e) {}
    sections.sort((a, b) => (a.plant + a.code).localeCompare(b.plant + b.code));
    equipment.sort((a, b) => (a.plant + a.section + a.tag).localeCompare(b.plant + b.section + b.tag));
    return { plants: ['FSF', 'FCF', 'GH'], sections, equipment };
  }
  async function getManualCatalog(force) {
    if (!force && App._manualCatalog) return App._manualCatalog;
    let remote = null;
    try { remote = await Api.logsheet.manualOptions(); } catch (e) { remote = null; }
    const local = await buildManualCatalogFromLogsheet();
    App._manualCatalog = remote ? mergeManualCatalog(remote, local) : local;
    return App._manualCatalog;
  }
  function manualCreatePayload(pick, extra) {
    const plant = String(pick.plant_area || 'FSF').trim().toUpperCase();
    const section = String(pick.section_code || '').trim().toUpperCase();
    const areas = App._logsheetAreas || [];
    const la = areas.find((a) => String(a.code || a.legacy_key || '').toUpperCase() === plant);
    return Object.assign({}, extra, {
      plant_area: plant,
      smelter_area: plant,
      area: plant,
      section_code: section,
      area_code: section,
      equipment_key: section,
      equipment_name: pick.equipment_name,
      equipment_id: pick.equipment_id || undefined,
      logsheet_area_id: pick.logsheet_area_id || (la && la.area_id) || undefined,
    });
  }
  function plantLogsheetAreaId(plant) {
    const la = (App._logsheetAreas || []).find((a) => String(a.code || a.legacy_key || '').toUpperCase() === String(plant || '').toUpperCase());
    return la && la.area_id ? la.area_id : '';
  }
  function manualPickHtml(prefix, draft) {
    return `
      <div class="field mt-12"><label>Plant smelter</label><div class="seg" id="${prefix}-plant">${['FSF', 'FCF', 'GH'].map((a) => `<button type="button" class="${draft.plant === a ? 'active' : ''}" data-a="${a}">${a}</button>`).join('')}</div><div class="small muted mt-4">Memfilter daftar area & equipment</div></div>
      <div class="field"><label>Area (kode section)</label><select class="input" id="${prefix}-sec"></select><input class="input mt-8" id="${prefix}-sec-new" placeholder="Kode area baru, mis. PS01" style="display:none"></div>
      <div class="field"><label>Equipment</label><select class="input" id="${prefix}-eq"></select><input class="input mt-8" id="${prefix}-eq-new" placeholder="Kode equipment baru, mis. DR1001" style="display:none"></div>`;
  }
  function bindManualPickers(root, draft, catalog, prefix) {
    const plantSeg = `#${prefix}-plant`;
    const secSel = $(`#${prefix}-sec`, root);
    const secNew = $(`#${prefix}-sec-new`, root);
    const eqSel = $(`#${prefix}-eq`, root);
    const eqNew = $(`#${prefix}-eq-new`, root);
    const sections = () => (catalog.sections || []).filter((s) => !draft.plant || s.plant === draft.plant);
    const equipment = () => (catalog.equipment || []).filter((e) => {
      if (draft.plant && e.plant !== draft.plant) return false;
      if (draft.section && e.section !== draft.section) return false;
      return true;
    });
    const fillSelect = (sel, items, valueKey, labelFn, current) => {
      if (!sel) return;
      const opts = items.map((it) => {
        const v = it[valueKey];
        return `<option value="${esc(v)}"${v === current ? ' selected' : ''}>${esc(labelFn(it))}</option>`;
      }).join('');
      sel.innerHTML = `<option value="">— Pilih —</option>${opts}<option value="${MANUAL_NEW}">+ Tambah baru…</option>`;
    };
    const syncSection = () => {
      fillSelect(secSel, sections(), 'code', (s) => s.code, draft.section);
      if (secNew) { secNew.style.display = draft.sectionMode === 'new' ? '' : 'none'; if (draft.sectionMode !== 'new') secNew.value = ''; }
    };
    const syncEq = () => {
      fillSelect(eqSel, equipment(), 'tag', (e) => `${e.tag}${e.name && e.name !== e.tag ? ` — ${String(e.name).substring(0, 42)}` : ''}`, draft.equipment);
      if (eqNew) { eqNew.style.display = draft.equipmentMode === 'new' ? '' : 'none'; if (draft.equipmentMode !== 'new') eqNew.value = ''; }
    };
    const refresh = () => { syncSection(); syncEq(); };
    $$(`${plantSeg} button`, root).forEach((b) => {
      b.onclick = () => {
        $$(`${plantSeg} button`, root).forEach((x) => x.classList.remove('active'));
        b.classList.add('active');
        draft.plant = b.dataset.a; draft.section = ''; draft.equipment = ''; draft.equipment_id = '';
        draft.logsheet_area_id = plantLogsheetAreaId(b.dataset.a);
        draft.sectionMode = ''; draft.equipmentMode = '';
        refresh();
      };
    });
    if (secSel) secSel.onchange = () => {
      const v = secSel.value;
      if (v === MANUAL_NEW) { draft.sectionMode = 'new'; draft.section = ''; }
      else { draft.sectionMode = ''; draft.section = v; draft.equipment = ''; draft.equipment_id = ''; }
      syncSection(); syncEq();
    };
    if (eqSel) eqSel.onchange = () => {
      const v = eqSel.value;
      if (v === MANUAL_NEW) { draft.equipmentMode = 'new'; draft.equipment = ''; draft.equipment_id = ''; }
      else {
        draft.equipmentMode = ''; draft.equipment = v;
        const hit = (catalog.equipment || []).find((e) => e.tag === v && (!draft.section || e.section === draft.section) && (!draft.plant || e.plant === draft.plant));
        draft.equipment_id = hit && hit.equipment_id ? hit.equipment_id : '';
      }
      syncEq();
    };
    refresh();
    return () => {
      let section = draft.section;
      if (draft.sectionMode === 'new') section = (secNew && secNew.value ? secNew.value : '').trim().toUpperCase();
      let equipment = draft.equipment;
      if (draft.equipmentMode === 'new') equipment = (eqNew && eqNew.value ? eqNew.value : '').trim();
      return { plant_area: draft.plant, section_code: section, equipment_name: equipment, equipment_id: draft.equipment_id || undefined, logsheet_area_id: draft.logsheet_area_id || plantLogsheetAreaId(draft.plant) };
    };
  }
  async function openManualMaintModal() {
    const catalog = await getManualCatalog(true);
    const draft = { photos: [], severity: 'MEDIUM', plant: 'FSF', section: '', equipment: '', equipment_id: '', logsheet_area_id: plantLogsheetAreaId('FSF') };
    const root = Registry.overlayModal(`
      <div class="modal-head"><div class="card-title">${icon('plus', 15)} Tambah Temuan Manual</div><button type="button" class="btn btn-ghost btn-icon" data-close="1">${icon('x')}</button></div>
      <div class="small muted">Tiket baru tanpa logsheet — pilih area section & equipment dari master, atau tambah baru.</div>
      ${manualPickHtml('mm', draft)}
      <div class="field"><label>Deskripsi temuan</label><textarea class="input" id="mm-desc" rows="3" placeholder="Jelaskan kondisi…"></textarea></div>
      <div class="field"><label>Severitas</label><div class="seg" id="mm-sev">${['LOW', 'MEDIUM', 'HIGH', 'CRITICAL'].map((s) => `<button type="button" class="${draft.severity === s ? 'active' : ''}" data-s="${s}">${s}</button>`).join('')}</div></div>
      <div class="field"><label>Foto (opsional, maks. 5)</label><div class="flex gap-8 wrap"><label class="btn btn-soft btn-sm" style="cursor:pointer">${icon('camera', 15)} Kamera<input type="file" id="mm-file" accept="image/*" capture="environment" hidden></label><label class="btn btn-ghost btn-sm" style="cursor:pointer">Galeri<input type="file" id="mm-file2" accept="image/*" hidden></label></div><div class="photo-grid mt-8" id="mm-photos"></div></div>
      <button class="btn btn-gold btn-block mt-16" id="mm-save">${icon('check')} Simpan Tiket</button>`);
    Registry.bindOverlayClose(root);
    const readPick = bindManualPickers(root, draft, catalog, 'mm');
    $$('#mm-sev button', root).forEach((b) => b.onclick = () => { $$('#mm-sev button', root).forEach((x) => x.classList.remove('active')); b.classList.add('active'); draft.severity = b.dataset.s; });
    const redraw = manualPhotoGrid(root, draft, '#mm-photos');
    const onPick = async (e) => { await pushManualPhotos(e.target.files, draft); e.target.value = ''; redraw(); };
    $('#mm-file', root).onchange = onPick; $('#mm-file2', root).onchange = onPick;
    $('#mm-save', root).onclick = async () => {
      const desc = ($('#mm-desc', root).value || '').trim();
      const pick = readPick();
      if (!pick.section_code) { U.toast('Area (section) wajib dipilih atau diisi', 'err'); return; }
      if (!pick.equipment_name) { U.toast('Equipment wajib dipilih atau diisi', 'err'); return; }
      if (!desc) { U.toast('Deskripsi wajib diisi', 'err'); return; }
      try {
        const r = await Api.maintenance.createManual(manualCreatePayload(pick, { description: desc, severity: draft.severity, photos: draft.photos }));
        App.invalidateSummary();
        App._manualCatalog = null;
        root.innerHTML = '';
        U.toast('Tiket manual dibuat', 'ok');
        if (r && r.ticket && r.ticket.ticket_id) App.go('#/ticket/' + r.ticket.ticket_id);
        else App.render();
      } catch (e) { U.toast(e.message, 'err'); }
    };
  }
  async function openShutdownManualModal() {
    const catalog = await getManualCatalog(true);
    const draft = { photos: [], severity: 'MEDIUM', plant: 'FSF', section: '', equipment: '', equipment_id: '', logsheet_area_id: plantLogsheetAreaId('FSF') };
    const defDate = U.addDays(U.todayStr(), 7);
    const root = Registry.overlayModal(`
      <div class="modal-head"><div class="card-title">${icon('power', 15)} Tambah Item Shutdown Manual</div><button type="button" class="btn btn-ghost btn-icon" data-close="1">${icon('x')}</button></div>
      <div class="small muted">Langsung masuk antrean shutdown — pilih area section & equipment dari master, atau tambah baru.</div>
      ${manualPickHtml('shm', draft)}
      <div class="field"><label>Deskripsi pekerjaan</label><textarea class="input" id="shm-desc" rows="3" placeholder="Jelaskan pekerjaan shutdown…"></textarea></div>
      <div class="field"><label>Target tanggal shutdown</label><input class="input" type="date" id="shm-date" value="${esc(defDate)}"></div>
      <div class="field"><label>Severitas</label><div class="seg" id="shm-sev">${['LOW', 'MEDIUM', 'HIGH', 'CRITICAL'].map((s) => `<button type="button" class="${draft.severity === s ? 'active' : ''}" data-s="${s}">${s}</button>`).join('')}</div></div>
      <div class="field"><label>Foto (opsional, maks. 5)</label><div class="flex gap-8 wrap"><label class="btn btn-soft btn-sm" style="cursor:pointer">${icon('camera', 15)} Kamera<input type="file" id="shm-file" accept="image/*" capture="environment" hidden></label><label class="btn btn-ghost btn-sm" style="cursor:pointer">Galeri<input type="file" id="shm-file2" accept="image/*" hidden></label></div><div class="photo-grid mt-8" id="shm-photos"></div></div>
      <button class="btn btn-gold btn-block mt-16" id="shm-save">${icon('check')} Simpan ke Shutdown</button>`);
    Registry.bindOverlayClose(root);
    const readPick = bindManualPickers(root, draft, catalog, 'shm');
    $$('#shm-sev button', root).forEach((b) => b.onclick = () => { $$('#shm-sev button', root).forEach((x) => x.classList.remove('active')); b.classList.add('active'); draft.severity = b.dataset.s; });
    const redraw = manualPhotoGrid(root, draft, '#shm-photos');
    const onPick = async (e) => { await pushManualPhotos(e.target.files, draft); e.target.value = ''; redraw(); };
    $('#shm-file', root).onchange = onPick; $('#shm-file2', root).onchange = onPick;
    $('#shm-save', root).onclick = async () => {
      const desc = ($('#shm-desc', root).value || '').trim();
      const pick = readPick();
      if (!pick.section_code) { U.toast('Area (section) wajib dipilih atau diisi', 'err'); return; }
      if (!pick.equipment_name) { U.toast('Equipment wajib dipilih atau diisi', 'err'); return; }
      if (!desc) { U.toast('Deskripsi wajib diisi', 'err'); return; }
      try {
        const r = await Api.shutdown.createManual(manualCreatePayload(pick, {
          description: desc, severity: draft.severity, photos: draft.photos,
          target_date: ($('#shm-date', root).value || defDate),
        }));
        App.invalidateSummary();
        App._manualCatalog = null;
        root.innerHTML = '';
        U.toast('Item shutdown ditambahkan', 'ok');
        if (r && r.item && r.item.shutdown_id) App.go('#/shutdown/' + r.item.shutdown_id);
        else App.render();
      } catch (e) { U.toast(e.message, 'err'); }
    };
  }

  // ---------- reports list ----------
  const rf = { mine: false, status: '', area: '' };
  const RF_FIELDS = [
    { key: 'status', label: 'Status', type: 'segment', empty: '', options: [{ v: '', l: 'Semua' }, { v: 'DRAFT', l: 'Draft' }, { v: 'SUBMITTED', l: 'Submitted' }, { v: 'REOPENED', l: 'Reopened' }] },
    FO_FILTER_AREA,
  ];
  const RF_ID = 'fo-reports';
  let _reportsDeletableIds = [];
  let _maintPdfList = [];
  let _shutdownPdfList = [];
  function canDeleteReport(r) {
    const u = App.state.user;
    if (!u || !r) return false;
    if (r.status === 'SUBMITTED') return u.role === 'ADMIN' || u.role === 'SUPERVISOR';
    if (r.mine) return true;
    return u.role === 'ADMIN' || u.role === 'SUPERVISOR';
  }
  function reportDeleteBtn(r) {
    if (!canDeleteReport(r)) return '';
    return `<button type="button" class="btn btn-ghost btn-sm" data-act="delete-report" data-id="${esc(r.report_id)}" data-status="${esc(r.status)}" title="Hapus">${icon('trash', 14)}</button>`;
  }
  async function deleteReportsByIds(ids, confirmMsg) {
    const arr = (ids || []).filter(Boolean);
    if (!arr.length) { U.toast('Tidak ada laporan yang dapat dihapus', 'err'); return; }
    if (!confirm(confirmMsg || `Hapus ${arr.length} laporan? Tindakan ini tidak dapat dibatalkan.`)) return;
    try {
      const r = await Api.reports.deleteBulk({ report_ids: arr });
      const n = (r && r.deleted) || arr.length;
      U.toast(n + ' laporan dihapus', 'ok');
      App.invalidateSummary && App.invalidateSummary();
      App.render();
    } catch (e) { U.toast(e.message, 'err'); }
  }
  App.views.reports = async () => {
    const data = await Api.reports.list({ mineOnly: false });
    let list = data.reports || [];
    if (rf.mine) list = list.filter((r) => r.mine);
    if (rf.status) list = list.filter((r) => r.status === rf.status);
    if (rf.area) list = list.filter((r) => r.area === rf.area);
    _reportsDeletableIds = list.filter(canDeleteReport).map((r) => r.report_id);
    const delAllBtn = _reportsDeletableIds.length
      ? `<button type="button" class="btn btn-ghost btn-sm" data-act="delete-reports-all">${icon('trash', 14)} Hapus semua (${_reportsDeletableIds.length})</button>`
      : '';
    const rows = list.map((r) => `<tr data-act="open-report-row" data-id="${esc(r.report_id)}" data-status="${esc(r.status)}" style="cursor:pointer">
        <td data-act="open-report" data-id="${esc(r.report_id)}"><b class="mono small">${esc(r.report_id)}</b></td>
        <td data-act="open-report" data-id="${esc(r.report_id)}">${areaChip(r.area)}<div class="small muted">${esc(U.curShiftLabel(r.shift))} · ${esc(U.typeLabel(r.inspection_type))}</div></td>
        <td data-act="open-report" data-id="${esc(r.report_id)}">${esc(U.fmtDate(r.report_date))}</td>
        <td data-act="open-report" data-id="${esc(r.report_id)}"><b class="small">${esc(r.fo_name)}</b><div class="small muted mono">${esc(r.fo_badge)} ${r.fo_crew ? '· Grup ' + esc(r.fo_crew) : ''}</div></td>
        <td data-act="open-report" data-id="${esc(r.report_id)}">${U.statusBadge(r.status)}</td>
        <td data-act="open-report" data-id="${esc(r.report_id)}" class="small muted">${esc(U.fmtDateTime(r.updated_at))}</td>
        <td><div class="flex gap-6 wrap"><button class="btn ${r.status === 'SUBMITTED' ? 'btn-soft' : 'btn-gold'} btn-sm" data-act="open-report" data-id="${esc(r.report_id)}">${r.status === 'SUBMITTED' ? 'Lihat' : 'Lanjutkan'}</button>${reportDeleteBtn(r)}</div></td>
      </tr>`).join('');
    const my = data.reports.filter((r) => r.mine && r.status !== 'SUBMITTED');
    return `<div class="page-head">
        <div class="grow min-w-0"><h1 class="page-title">Laporan &amp; Draft</h1><div class="page-sub">Draft dan riwayat pengisian logsheet tersimpan di server per akun — tetap ada setelah logout (login ulang untuk melanjutkan).</div></div>
        <div class="page-head-actions"><button class="btn btn-gold" data-nav="start">${icon('plus')} Mulai Inspeksi</button></div></div>
      ${my.length ? `<div class="glass card"><div class="card-title">Draft yang belum selesai (${my.length})</div><div class="grid g-2 mt-12">${my.map((r) => `<div class="area-card active" style="cursor:default"><span class="area-ico">${esc(r.area)}</span><div class="grow"><b class="small">${esc(r.area)} · ${esc(U.curShiftLabel(r.shift))} · ${esc(U.typeLabel(r.inspection_type))}</b><div class="small muted">${esc(U.fmtDate(r.report_date))} · ${esc(r.fo_name)} · ${esc(U.fmtDateTime(r.updated_at))}</div></div><div class="flex gap-6 wrap"><button class="btn btn-gold btn-sm" data-act="open-report" data-id="${esc(r.report_id)}">Lanjutkan Draft</button>${reportDeleteBtn(r)}</div></div>`).join('')}</div></div>` : ''}
      <div class="glass card">
        <div class="filter-row"><span class="small muted">Filter</span>${U.filterCompactBtn(RF_ID, rf, RF_FIELDS)}${delAllBtn}</div>
        <div class="table-wrap mt-12"><table class="tbl"><thead><tr><th>ID Laporan</th><th>Area / Slot</th><th>Tanggal Kerja</th><th>FO Pengisi (PIC)</th><th>Status</th><th>Update Terakhir</th><th>Aksi</th></tr></thead><tbody>${rows || '<tr><td colspan="7"><div class="empty">Belum ada laporan.</div></td></tr>'}</tbody></table></div>
        <div class="fc-cards mt-12" style="display:none">${list.map((r) => `<div class="pcard"><div class="flex justify-between items-center"><div>${areaChip(r.area)} <b class="small">${esc(U.curShiftLabel(r.shift))} · ${esc(U.typeLabel(r.inspection_type))}</b></div>${U.statusBadge(r.status)}</div><div class="small muted mt-8">${esc(U.fmtDate(r.report_date))} · ${esc(r.fo_name)} · Grup ${esc(r.fo_crew || '—')}</div><div class="flex gap-6 mt-8"><button class="btn ${r.status === 'SUBMITTED' ? 'btn-soft' : 'btn-gold'} btn-sm grow" data-act="open-report" data-id="${esc(r.report_id)}">${r.status === 'SUBMITTED' ? 'Lihat Laporan' : 'Lanjutkan Draft'}</button>${reportDeleteBtn(r)}</div></div>`).join('')}</div>
      </div>`;
  };
  function bindReportsList() {
    U.registerFilterPanel(RF_ID, rf, RF_FIELDS, () => App.render());
    U.bindFilterButtons(document, RF_ID);
    $$('[data-act="open-report"]').forEach((b) => b.onclick = (e) => { e.stopPropagation(); App.openReport(b.dataset.id); });
    $$('[data-act="open-report-row"]').forEach((tr) => tr.onclick = (e) => {
      if (e.target.closest('[data-act="delete-report"]')) return;
      App.openReport(tr.dataset.id);
    });
    $$('[data-act="delete-report"]').forEach((b) => b.onclick = async (e) => {
      e.stopPropagation();
      const id = b.dataset.id;
      const submitted = b.dataset.status === 'SUBMITTED';
      const msg = submitted ? 'Laporan submitted akan dihapus permanen. Lanjutkan?' : 'Hapus laporan ini? Riwayat draft akan hilang.';
      await deleteReportsByIds([id], msg);
    });
    const delAll = $('[data-act="delete-reports-all"]');
    if (delAll) delAll.onclick = () => deleteReportsByIds(_reportsDeletableIds.slice(), `Hapus semua ${_reportsDeletableIds.length} laporan yang tampil di filter ini?`);
    const cards = document.querySelector('.fc-cards');
    const table = document.querySelector('.table-wrap');
    if (window.matchMedia('(max-width:1023px)').matches) { if (table) table.style.display = 'none'; if (cards) cards.style.display = ''; }
  };
  function bindMaintPdfDownload() {
    const btn = $('[data-act="maint-pdf-dl"]');
    if (!btn || !window.ListPdfExporter) return;
    btn.onclick = async () => {
      const prev = btn.innerHTML;
      btn.disabled = true;
      btn.textContent = 'Menyusun PDF…';
      try {
        await ListPdfExporter.downloadMaintenance(_maintPdfList);
        U.toast('PDF daftar maintenance diunduh', 'ok');
      } catch (e) { U.toast(e.message, 'err'); }
      finally { btn.disabled = false; btn.innerHTML = prev; }
    };
  }
  function bindShutdownPdfDownload() {
    const btn = $('[data-act="shutdown-pdf-dl"]');
    if (!btn || !window.ListPdfExporter) return;
    btn.onclick = async () => {
      const prev = btn.innerHTML;
      btn.disabled = true;
      btn.textContent = 'Menyusun PDF…';
      try {
        await ListPdfExporter.downloadShutdown(_shutdownPdfList);
        U.toast('PDF daftar shutdown diunduh', 'ok');
      } catch (e) { U.toast(e.message, 'err'); }
      finally { btn.disabled = false; btn.innerHTML = prev; }
    };
  }

  // ---------- FO Inspection progress (admin / CRO, read-only) ----------
  const ipf = { date: U.shiftWorkDate(), shift: U.currentShift() };
  function inspProgressCell(st) {
    if (!st || st.status === 'EMPTY') return '<span class="muted">—</span>';
    const badge = st.status === 'SUBMITTED' ? 'b-done' : st.status === 'DRAFT' || st.status === 'REOPENED' ? 'b-progress' : 'b-soft';
    const frac = st.total ? `${st.filled}/${st.total}` : (st.filled ? String(st.filled) : '0');
    const who = st.fo_name ? `<div class="small muted">${esc(st.fo_name)}</div>` : '';
    const viewBtn = st.report_id ? `<button type="button" class="btn btn-soft btn-sm mt-4" data-act="insp-report" data-id="${esc(st.report_id)}">${icon('eye', 13)} Lihat isi</button>` : '';
    return `<div><span class="badge ${badge} small">${esc(st.status)}</span><div class="small mono mt-4">${esc(frac)}</div>${who}${viewBtn}</div>`;
  }
  App.views.foInspection = async () => {
    if (!App.isAdmin() && !App.isCro()) return '<div class="glass card">Akses FO Inspection hanya untuk Admin dan CRO.</div>';
    let data;
    try { data = await Api.inspection.progress({ date: ipf.date, shift: ipf.shift }); } catch (e) { return `<div class="glass card">${esc(e.message)}</div>`; }
    const areas = data.areas || [];
  const areaBlocks = areas.map((ar) => {
      const code = ar.code || ar.legacy || ar.area_id;
      const rows = (ar.equipment || []).map((eq) => `<tr>
          <td class="small"><b>${esc(eq.name || eq.equipment_id)}</b></td>
          <td class="small">${inspProgressCell(eq.awal)}</td>
          <td class="small">${inspProgressCell(eq.akhir)}</td>
        </tr>`).join('');
      return `<div class="glass card mt-12"><div class="card-title">${areaChip(String(code).slice(0, 3))} ${esc(ar.name || code)}</div>
        <div class="table-wrap mt-12"><table class="tbl"><thead><tr><th>Equipment</th><th>Awal Shift</th><th>Akhir Shift</th></tr></thead>
        <tbody>${rows || '<tr><td colspan="3"><div class="empty">Belum ada equipment aktif di area ini.</div></td></tr>'}</tbody></table></div></div>`;
    }).join('');
    return `<div class="page-head"><div class="grow min-w-0"><h1 class="page-title">FO Inspection</h1><div class="page-sub">Progres pengisian logsheet per area dan equipment — hanya lihat. FO yang belum mengisi tampil kosong.</div></div></div>
      <div class="glass card"><div class="grid g-2" style="gap:10px"><div><div class="card-title">Tanggal kerja</div><input class="input mt-8" type="date" id="ipf-date" value="${esc(ipf.date)}"></div>
        <div><div class="card-title">Shift</div><div class="seg seg-full mt-8" id="ipf-shift"><button type="button" class="${ipf.shift === 'DAY' ? 'active' : ''}" data-v="DAY">Day</button><button type="button" class="${ipf.shift === 'NIGHT' ? 'active' : ''}" data-v="NIGHT">Night</button></div></div></div>
        <button class="btn btn-gold btn-block mt-12" id="ipf-apply">${icon('search')} Tampilkan</button></div>
      ${areaBlocks || '<div class="glass card mt-12"><div class="empty">Belum ada area logsheet aktif.</div></div>'}`;
  };
  App.afterRender.foInspection = () => {
    const { sub } = App.parseHash();
    if (sub) {
      const back = $('[data-act="insp-back"]');
      if (back) back.onclick = () => App.go('#/foInspection');
      return;
    }
    const d = $('#ipf-date');
    if (d) d.onchange = () => { ipf.date = d.value || U.shiftWorkDate(); };
    $$('#ipf-shift button').forEach((b) => b.onclick = () => {
      $$('#ipf-shift button').forEach((x) => x.classList.remove('active'));
      b.classList.add('active');
      ipf.shift = b.dataset.v;
    });
    const go = $('#ipf-apply');
    if (go) go.onclick = () => App.render();
    $$('[data-act="insp-report"]').forEach((b) => b.onclick = (e) => { e.stopPropagation(); App.go('#/foInspection/' + b.dataset.id); });
  };

  // ---------- FO Inspection detail (read-only isi hasil inspeksi) ----------
  function inspValueText(v) {
    if (v === undefined || v === null || v === '') return '<span class="muted">—</span>';
    if (v === true) return '☑';
    if (v === false) return '☐';
    return esc(String(v));
  }
  function inspDetailRows(tpl, values, notes) {
    const rows = [];
    if (tpl && Array.isArray(tpl.groups)) {
      for (const g of tpl.groups) {
        const gr = (g.rows || []);
        if (!gr.length) continue;
        rows.push(`<tr class="sec-row"><td colspan="5" style="padding:8px 10px;font-weight:800;background:#FFF8DC">${esc(g.sectionCode || g.section || '')} · ${esc(g.equipment || g.no || '')}</td></tr>`);
        for (const leaf of U.leavesOfGroup(g)) {
          if (leaf.inputType === 'static') continue;
          const v = values ? values[leaf.id] : undefined;
          const note = notes ? notes[leaf.id] : '';
          const label = U.leafFullLabel(leaf);
          rows.push(`<tr><td class="small">${esc(label)}</td><td><b class="mono">${inspValueText(v)}</b></td><td class="small muted">${esc(leaf.unit || '')}</td><td class="small">${esc(note || '')}</td><td class="small muted mono">${esc(leaf.id || '')}</td></tr>`);
        }
      }
      return rows.join('');
    }
    if (tpl && Array.isArray(tpl.params)) {
      for (const p of tpl.params) {
        const v = values ? values[p.id] : undefined;
        const note = notes ? notes[p.id] : '';
        rows.push(`<tr><td class="small">${esc(p.item || p.id)}</td><td><b class="mono">${inspValueText(v)}</b></td><td class="small muted">${esc(p.unit || '')}</td><td class="small">${esc(note || '')}</td><td class="small muted mono">${esc(p.id || '')}</td></tr>`);
      }
      return rows.join('');
    }
    return '';
  }
  App.views.foInspectionDetail = async (id) => {
    if (!App.isAdmin() && !App.isCro()) return '<div class="glass card">Akses FO Inspection hanya untuk Admin dan CRO.</div>';
    let data;
    try {
      data = await Api.inspection.report({ report_id: id });
    } catch (e) {
      // Fallback: backend lama belum punya inspection.report → pakai reports.get (endpoint lama).
      if (/Aksi tidak dikenal/i.test(e.message || '')) {
        try {
          const old = await Api.reports.get(id);
          const r0 = old.report || {};
          const snap = r0.template_snapshot && r0.template_snapshot.template;
          data = { report: Object.assign({}, r0, { template: snap || null }) };
        } catch (e2) { return `<div class="glass card">${esc(e2.message)}</div>`; }
      } else {
        return `<div class="glass card">${esc(e.message)}</div>`;
      }
    }
    const r = data.report || {};
    const tpl = (r.template && Array.isArray(r.template.groups)) ? r.template : (Array.isArray(r.params) ? { params: r.params } : null);
    const body = inspDetailRows(tpl, r.values, r.notes) || '<tr><td colspan="5"><div class="empty">Belum ada nilai parameter yang dapat ditampilkan.</div></td></tr>';
    const findings = (r.findings || []).map((f) => `<div class="small mt-8"><b>${esc(f.finding_id)}</b> · ${esc(String(f.severity || ''))} — ${esc(f.description || '')}</div>`).join('');
    return `<div class="page-head"><div class="grow min-w-0"><h1 class="page-title page-title-sm">Isi Hasil Inspeksi ${esc(r.equipment_name || r.area || '')}</h1><div class="page-sub">${esc(U.fmtDate(r.report_date))} · ${esc(U.curShiftLabel(r.shift))} · ${esc(U.typeLabel(r.inspection_type))} · ${esc(r.fo_name || '')} ${U.statusBadge(r.status)}</div></div>
        <div class="page-head-actions"><button type="button" class="btn btn-ghost" data-act="insp-back">${icon('chevron')} Kembali</button></div></div>
      <div class="glass card"><div class="flex gap-8 wrap"><span class="badge b-soft">${esc(r.area || '')}</span>${r.equipment_name ? `<span class="badge b-progress">${esc(r.equipment_name)}</span>` : ''}<span class="small muted">${esc(r.fo_badge || '')}${r.fo_crew ? ' · Grup ' + esc(r.fo_crew) : ''}</span><span class="small muted">Submit: ${esc(U.fmtDateTime(r.submitted_at || ''))}</span></div>
        <div class="table-wrap mt-12"><table class="tbl"><thead><tr><th>Parameter</th><th>Nilai</th><th>Unit</th><th>Catatan</th><th>ID</th></tr></thead><tbody>${body}</tbody></table></div>
        ${r.note_bottom ? `<div class="card-title mt-12">Catatan Umum</div><div class="small mt-8" style="white-space:pre-wrap">${esc(r.note_bottom)}</div>` : ''}
        ${findings ? `<div class="card-title mt-12">Finding</div>${findings}` : ''}
      </div>`;
  };

  // ---------- report detail (read-only + PDF) ----------
  App.views.reportDetail = async (id) => {
    let data; try { data = await Api.reports.get(id); } catch (e) { return `<div class="glass card">${esc(e.message)}</div>`; }
    const r = data.report; const u = App.state.user;
    const tpl = window.FO_TEMPLATES[r.area];
    // values summary by section
    let valRows = ''; const bySec = {};
    for (const g of tpl.groups) for (const leaf of U.leavesOfGroup(g)) {
      if (leaf.inputType === 'static') continue;
      const v = (r.values || {})[leaf.id]; if (!U.isValueFilled(leaf, v)) continue;
      (bySec[g.section] = bySec[g.section] || []).push({ leaf, g, v });
    }
    for (const s of tpl.sections) {
      const arr = bySec[s.no]; if (!arr) continue;
      valRows += `<tr class="sec-row"><td colspan="4" style="padding:8px 10px;font-weight:800;background:#FFF8DC">${esc(s.no)}. ${esc(s.code)} - ${esc(s.title)}</td></tr>`;
      for (const x of arr) valRows += `<tr><td class="c-no small muted mono">${esc(x.g.no || '')}</td><td class="small">${esc(U.leafFullLabel(x.leaf))}</td><td><b class="mono">${esc(x.v === true ? '☑' : x.v)}</b></td><td class="small muted">${esc(x.leaf.unit || '')}</td></tr>`;
    }
    const versions = (data.versions || []).map((v) => `<div class="tl-item"><span class="tl-dot"></span><div class="tl-body"><b>Versi ${v.version}</b> · <small>${esc(v.saved_by)} · ${esc(U.fmtDateTime(v.saved_at))}</small></div></div>`).join('');
    const findings = (r.findings || []).length;
    return `<div class="page-head"><div class="grow min-w-0"><h1 class="page-title page-title-sm">Detail Laporan ${esc(r.area)}</h1><div class="page-sub">${esc(U.fmtDate(r.report_date))} · ${esc(U.curShiftLabel(r.shift))} · ${esc(U.typeLabel(r.inspection_type))} · ${U.statusBadge(r.status)}</div></div>
        <div class="page-head-actions"><button class="btn btn-gold" id="btn-dl-pdf">${icon('pdf')} Download PDF ${esc(r.area)}</button><button class="btn btn-soft" id="btn-dl-all">${icon('download')} Gabungan 3 Area (9 hal.)</button>${(u.role === 'SUPERVISOR' || u.role === 'ADMIN') && r.status === 'SUBMITTED' ? '<button class="btn btn-ghost" id="btn-reopen">Reopen</button>' : ''}</div></div>
      <div class="glass card"><div class="form-head" style="margin:0 0 12px 0">
        <div><div class="fh-k">Area</div><div class="fh-v">${esc(r.area)} · ${esc(U.areaName[r.area].split(' · ')[1])}</div></div>
        <div><div class="fh-k">Shift &amp; Tanggal</div><div class="fh-v">${esc(U.curShiftLabel(r.shift))} · ${esc(U.fmtPdfDate(r.report_date))}</div></div>
        <div><div class="fh-k">FO Pengisi (PIC)</div><div class="fh-v">${esc(r.fo_name)}</div></div>
        <div><div class="fh-k">ID Badge</div><div class="fh-v">${esc(r.fo_badge)} · ${r.fo_crew ? 'Grup ' + esc(r.fo_crew) : ''}</div></div></div>
        <div class="flex gap-12 wrap small muted"><span>${icon('clock', 13)} Submit: ${esc(U.fmtDateTime(r.submitted_at))}</span><span>${icon('file', 13)} Draft terakhir: ${esc(U.fmtDateTime(r.updated_at))}</span><span>${icon('search', 13)} Finding: ${findings} parameter</span></div>
        <div class="grid g-2 split-detail mt-12"><div class="min-w-0"><div class="card-title">Nilai Terisi</div>
          <div class="table-wrap mt-8" style="max-height:420px"><table class="tbl"><thead><tr><th>No</th><th>Parameter</th><th>Nilai</th><th>Unit</th></tr></thead><tbody>${valRows || '<tr><td colspan="4"><div class="empty">Belum ada nilai.</div></td></tr>'}</tbody></table></div></div>
          <div><div class="card-title">Riwayat Draft</div><div class="timeline mt-8">${versions || '<div class="empty">Belum ada versi.</div>'}</div>
            ${r.note_bottom ? `<div class="card-title mt-12">Catatan Umum</div><div class="small mt-8" style="white-space:pre-wrap">${esc(r.note_bottom)}</div>` : ''}</div></div>
      </div>`;
  };
  // ---------- findings (redirect — temuan FO ada di Maintenance) ----------
  App.views.findings = async () => {
    App.go('#/maintenance');
    return '';
  };
  App.afterRender.findings = () => {};

  // ---------- shutdown list (nav route without id) ----------
  const shf = { status: '', area: '', date: '', logsheet_area: '', sap_no: '' };
  const SHF_ID = 'fo-shutdown';
  function shutdownRow(sh) {
    const st = sh.status === 'IN_PROGRESS' ? 'IN_PROGRESS' : sh.status;
    return `<tr data-act="open-shutdown" data-id="${esc(sh.shutdown_id)}" style="cursor:pointer">
      <td><b class="mono small">${esc(sh.shutdown_id)}</b><div class="small muted">${esc(sh.ticket_id)}</div></td>
      <td><b class="small">${esc(sh.title)}</b><div class="small muted mono">${esc(sh.param_label || '')}</div></td>
      <td>${areaChip(sh.area)}<div class="small muted mt-8">Target ${esc(U.fmtDate(sh.target_date))}</div></td>
      <td>${photoThumb(sh.latest_photo_id, sh.photos)}</td>
      <td>${U.statusBadge(st)}</td>
      <td class="col-progress">${U.progressRow(sh.progress, U.progressClass(sh.status))}</td>
    </tr>`;
  }
  function shFilterFields(areas) {
    const base = [FO_FILTER_AREA, logsheetAreaField(areas), FO_FILTER_DATE, FO_FILTER_STATUS_SH];
    if (isCroUser()) base.push(FO_FILTER_SAP);
    return base;
  }
  App.views.shutdown = async () => {
    const isAdmin = App.isAdmin();
    let laAreas = App._logsheetAreas;
    const q = { area: shf.area || undefined, status: shf.status || undefined, date: shf.date || undefined, logsheet_area_id: shf.logsheet_area || undefined, sap_no: isCroUser() ? (shf.sap_no || undefined) : undefined };
    const needAreas = !(laAreas && laAreas.length);
    const [arRes, sdata] = await Promise.all([
      needAreas ? Api.logsheet.areasList().catch(() => null) : Promise.resolve(null),
      Api.shutdown.list(q),
    ]);
    if (needAreas && arRes) { laAreas = (arRes.areas || []).filter((a) => a.active !== false); App._logsheetAreas = laAreas; }
    const items = sdata.items || [];
    _shutdownPdfList = items;
    const shPdfBtn = items.length ? `<button type="button" class="btn btn-soft btn-sm" data-act="shutdown-pdf-dl">${icon('pdf', 15)} Download PDF</button>` : '';
    const title = isAdmin ? 'Shutdown (lihat saja)' : 'Antrean Shutdown';
    const subtxt = isAdmin
      ? 'Daftar item shutdown — filter area, tanggal, status. Hanya baca; update progress oleh FO tim Maintenance.'
      : 'Item maintenance dikerjakan saat shutdown — lintas grup A / B / C.';
    const addShBtn = canAddShutdownManual() ? `<div class="page-head-actions"><button type="button" class="btn btn-gold btn-sm" data-act="shutdown-manual-add">${icon('plus')} Tambah manual</button></div>` : '';
    return `<div class="page-head"><div class="grow min-w-0"><h1 class="page-title">${title}</h1><div class="page-sub">${subtxt}</div></div>${addShBtn}</div>
      <div class="glass card">
        <div class="filter-row"><span class="small muted">Filter</span>${U.filterCompactBtn(SHF_ID, shf, shFilterFields(App._logsheetAreas || []))}${shPdfBtn}</div>
        <div class="table-wrap mt-12"><table class="tbl"><thead><tr><th>ID</th><th>Judul</th><th>Area / Target</th><th>Foto</th><th>Status</th><th>Progress</th></tr></thead>
        <tbody>${items.map(shutdownRow).join('') || '<tr><td colspan="7"><div class="empty">Tidak ada data sesuai filter.</div></td></tr>'}</tbody></table></div></div>`;
  };
  App.afterRender.shutdown = function () {
    const { sub } = App.parseHash();
    if (sub) return App.afterRender.shutdownItem && App.afterRender.shutdownItem();
    U.registerFilterPanel(SHF_ID, shf, shFilterFields(App._logsheetAreas || []), () => App.render());
    U.bindFilterButtons(document, SHF_ID);
    bindPhotoPreviews();
    $$('[data-act="open-shutdown"]').forEach((b) => b.onclick = () => App.go('#/shutdown/' + b.dataset.id));
    const shAdd = $('[data-act="shutdown-manual-add"]');
    if (shAdd) shAdd.onclick = () => openShutdownManualModal();
    bindShutdownPdfDownload();
  };

  // ---------- maintenance list ----------
  const mf = { status: '', area: '', date: '', crew: '', sev: '', q: '', sap_no: '', logsheet_area: '' };
  const MF_ID = 'fo-maint';
  function logsheetAreaField(areas) {
    const opts = [{ v: '', l: 'Semua area logsheet' }].concat((areas || []).map((a) => ({ v: a.area_id, l: (a.code ? a.code + ' — ' : '') + (a.name || a.area_id) })));
    return { key: 'logsheet_area', label: 'Area Logsheet', type: 'select', empty: '', options: opts };
  }
  function maintFilterFields(areas) {
    const base = [FO_FILTER_AREA, logsheetAreaField(areas), FO_FILTER_DATE, FO_FILTER_STATUS_MAINT, FO_FILTER_CREW, FO_FILTER_SEV];
    if (isCroUser()) base.push(FO_FILTER_SAP);
    return base;
  }
  function applyTicketFilters(list) {
    let out = list.slice();
    if (!mf.status) out = out.filter((x) => x.status !== 'SHUTDOWN');
    if (mf.crew) out = out.filter((x) => x.reporter_crew === mf.crew);
    if (mf.sev) out = out.filter((x) => x.severity === mf.sev);
    if (mf.logsheet_area) out = out.filter((x) => String(x.logsheet_area_id || '') === String(mf.logsheet_area));
    if (mf.sap_no === 'has') out = out.filter((x) => String(x.sap_notification_no || '').trim());
    else if (mf.sap_no === 'missing') out = out.filter((x) => !String(x.sap_notification_no || '').trim());
    if (mf.q) {
      const q = mf.q.toLowerCase();
      out = out.filter((x) => [x.ticket_id, x.title, x.param_label, x.reporter_name, x.area, x.pic_maintenance, x.sap_notification_no].join(' ').toLowerCase().includes(q));
    }
    return out;
  }
  let maintTab = 'tiket';
  App.views.maintenance = async () => App.views.maintenanceTab(maintTab);
  App.views.maintenanceTab = async (tab) => {
    const isAdmin = App.isAdmin();
    const apiQ = { area: mf.area || undefined, date: mf.date || undefined, status: mf.status || undefined, logsheet_area_id: mf.logsheet_area || undefined, sap_no: isCroUser() ? (mf.sap_no || undefined) : undefined };
    // Ambil area logsheet, tiket, dan shutdown bersamaan agar hanya satu jeda jaringan.
    const [arRes, tRes, sRes] = await Promise.all([
      Api.logsheet.areasList().catch(() => null),
      Api.maintenance.list(apiQ),
      isAdmin ? Promise.resolve(null) : Api.shutdown.list({}).catch(() => null),
    ]);
    let laAreas = ((arRes && arRes.areas) || []).filter((a) => a.active !== false);
    App._logsheetAreas = laAreas;
    const tdata = tRes;
    let list = applyTicketFilters(tdata.tickets || []);
    _maintPdfList = list;
    const maintPdfBtn = list.length ? `<button type="button" class="btn btn-soft btn-sm" data-act="maint-pdf-dl">${icon('pdf', 15)} Download PDF</button>` : '';
    if (isAdmin) {
      const addMaintBtn = canAddManualMaint() ? `<div class="page-head-actions"><button type="button" class="btn btn-gold btn-sm" data-act="maint-manual-add">${icon('plus')} Tambah manual</button></div>` : '';
      return `<div class="page-head"><div class="grow min-w-0"><h1 class="page-title">Maintenance (lihat saja)</h1><div class="page-sub">Riwayat tiket finding semua tanggal — sinkron dengan upload FO. Admin hanya melihat; nomor SAP diisi CRO.</div></div>${addMaintBtn}</div>
        <div class="glass card">
          <div class="filter-row"><input class="input" id="m-q" placeholder="Cari ID / pelapor / SAP…" value="${esc(mf.q)}"><span class="small muted">Filter</span>${U.filterCompactBtn(MF_ID, mf, maintFilterFields(App._logsheetAreas || []))}${maintPdfBtn}</div>
          <div class="table-wrap mt-12"><table class="tbl"><thead><tr><th>ID Tiket</th><th>Temuan</th><th>Area / Pelapor</th><th>No. SAP</th><th>Foto</th><th>Status</th><th>Progress</th><th>Aksi</th></tr></thead>
          <tbody>${list.map((t) => {
            const moveBtn = canMoveToShutdown(t)
              ? `<button type="button" class="btn btn-soft btn-sm" data-act="move-shutdown" data-id="${esc(t.ticket_id)}" title="Pindah ke Shutdown">${icon('power', 14)}</button>`
              : '';
            return `<tr data-id="${esc(t.ticket_id)}" style="cursor:pointer"><td data-act="open-ticket" data-id="${esc(t.ticket_id)}"><b class="mono small">${esc(t.ticket_id)}</b></td><td data-act="open-ticket" data-id="${esc(t.ticket_id)}"><b class="small">${esc(t.title)}</b><div class="small muted mono">${esc(ticketEquipLabel(t))}</div></td><td data-act="open-ticket" data-id="${esc(t.ticket_id)}">${areaChip(t.area)}<div class="small mt-8">${esc(t.reporter_name)} ${U.crewBadge(t.reporter_crew)}</div><div class="small muted">${esc(U.fmtDate(t.report_date))}</div></td><td data-act="open-ticket" data-id="${esc(t.ticket_id)}" class="mono small">${esc(t.sap_notification_no || '—')}</td><td data-act="open-ticket" data-id="${esc(t.ticket_id)}">${photoThumb(t.latest_photo_id, t.photos)}</td><td data-act="open-ticket" data-id="${esc(t.ticket_id)}">${U.statusBadge(t.status)}</td><td data-act="open-ticket" data-id="${esc(t.ticket_id)}" class="col-progress">${U.progressRow(t.progress || 0, U.progressClass(t.status))}</td><td><div class="flex gap-6 wrap">${moveBtn}</div></td></tr>`;
          }).join('') || '<tr><td colspan="8"><div class="empty">Tidak ada data sesuai filter.</div></td></tr>'}</tbody></table></div></div>`;
    }
    const all = tdata.tickets || [];
    const cnt = { OPEN: 0, IN_PROGRESS: 0, DONE: 0, POSTPONED: 0, CANCELLED: 0, SHUTDOWN: 0 };
    all.forEach((t) => { cnt[t.status] = (cnt[t.status] || 0) + 1; });
    const sdata = sRes || { items: [] };
    const sItems = sdata.items || [];
    const shTab = tab === 'shutdown';
    const activeTickets = all.filter((t) => t.status !== 'SHUTDOWN');
    const addMaintBtn = canAddManualMaint() ? `<button type="button" class="btn btn-gold btn-sm" data-act="maint-manual-add">${icon('plus')} Tambah manual</button>` : '';
    const shCards = sItems.map((sh) => `<div class="pcard" data-act="open-shutdown" data-id="${esc(sh.shutdown_id)}" style="cursor:pointer">
        <div class="flex justify-between items-center"><span class="mono small muted">${esc(sh.shutdown_id)} · ${esc(sh.ticket_id)}</span>${U.statusBadge(sh.status === 'IN_PROGRESS' ? 'IN_PROGRESS' : sh.status)}</div>
        <b class="small" style="display:block;margin-top:6px;font-family:var(--font-head)">${esc(sh.title)}</b>
        <div class="small muted">${areaChip(sh.area)} Target: ${esc(U.fmtDate(sh.target_date))} · ${esc(sh.shutdown_window || '—')} · PIC: ${esc(sh.pic_maintenance || '—')}</div>
        <div class="mt-8">${U.progressRow(sh.progress, U.progressClass(sh.status))}</div></div>`).join('');
    const headActions = [];
    if (addMaintBtn && !shTab) headActions.push(addMaintBtn);
    if (canEditMaint() || isCroUser()) {
      headActions.push(`<div class="seg seg-full"><button class="${!shTab ? 'active' : ''}" data-tab="tiket">Semua Tiket (${activeTickets.length})</button><button class="${shTab ? 'active' : ''}" data-tab="shutdown">Antrean Shutdown (${sItems.length})</button></div>`);
    }
    const headActionsHtml = headActions.length ? `<div class="page-head-actions flex gap-8 wrap items-center">${headActions.join('')}</div>` : '';
    return `<div class="page-head"><div class="grow min-w-0"><h1 class="page-title">Maintenance &amp; Shutdown</h1><div class="page-sub">Temuan dari inspeksi FO otomatis masuk di sini (lintas shift & tanggal). FO lihat nomor SAP setelah diisi CRO.</div></div>
        ${headActionsHtml}</div>
      <div class="grid g-4 kpi-grid logsheet-kpi">
        ${kpiMini('Open', cnt.OPEN, 'red')}${kpiMini('In Progress', cnt.IN_PROGRESS, 'blue')}${kpiMini('Done', cnt.DONE, 'green')}${kpiMini('Postponed', cnt.POSTPONED, 'amber')}${kpiMini('Cancelled', cnt.CANCELLED, '')}${kpiMini('Shutdown', cnt.SHUTDOWN, 'purple')}
      </div>
      ${shTab ? (() => { _shutdownPdfList = sItems; const shPdfBtn2 = sItems.length ? `<button type="button" class="btn btn-soft btn-sm" data-act="shutdown-pdf-dl">${icon('pdf', 15)} Download PDF</button>` : ''; return `<div class="glass card"><div class="flex justify-between items-center wrap gap-8"><div class="card-title">Antrean Shutdown (${sItems.length} item)</div>${shPdfBtn2}</div><div class="grid g-3 mt-12">${shCards || '<div class="empty">Belum ada item shutdown.</div>'}</div></div>`; })() : `
      <div class="glass card">
        <div class="filter-row"><input class="input" id="m-q" placeholder="Cari ID / pelapor…" value="${esc(mf.q)}"><span class="small muted">Filter</span>${U.filterCompactBtn(MF_ID, mf, maintFilterFields(App._logsheetAreas || []))}${maintPdfBtn}</div>
        <div class="table-wrap mt-12"><table class="tbl"><thead><tr><th>ID Tiket</th><th>Temuan &amp; Equipment</th><th>Pelapor (Grup)</th><th>Foto Terakhir</th><th>Status</th><th>No. SAP</th><th>Progress</th><th>Aksi</th></tr></thead><tbody>${list.map((t) => ticketRow(t)).join('') || '<tr><td colspan="8"><div class="empty">Tidak ada tiket sesuai filter.</div></td></tr>'}</tbody></table></div>
      </div>`}`;
  };
  function kpiMini(label, val, cls) { return `<div class="glass kpi" style="min-height:86px;padding:12px"><div class="k-top"><span class="small">${esc(label)}</span></div><div class="k-val" style="font-size:22px;color:${cls === 'red' ? 'var(--open)' : cls === 'green' ? 'var(--done)' : cls === 'blue' ? 'var(--progress)' : cls === 'purple' ? 'var(--shutdown)' : cls === 'amber' ? 'var(--postponed)' : 'inherit'}">${val}</div></div>`; }

  App.afterRender.maintenance = () => {
    U.registerFilterPanel(MF_ID, mf, maintFilterFields(App._logsheetAreas || []), () => App.render());
    U.bindFilterButtons(document, MF_ID);
    $$('[data-tab]').forEach((b) => b.onclick = () => { maintTab = b.dataset.tab; App.render(); });
    const q = $('#m-q'); if (q) q.oninput = U.debounce(() => { mf.q = q.value; App.render(); }, 400);
    $$('[data-act="open-ticket"]').forEach((b) => b.onclick = (e) => { e.stopPropagation(); App.go('#/ticket/' + (b.dataset.id || b.closest('[data-id]').dataset.id)); });
    $$('[data-act="open-shutdown"]').forEach((b) => b.onclick = () => App.go('#/shutdown/' + b.dataset.id));
    bindPhotoPreviews();
    $$('[data-act="move-shutdown"]').forEach((b) => b.onclick = async (e) => {
      e.stopPropagation();
      const id = b.dataset.id;
      if (!id) return;
      b.disabled = true;
      try { await moveTicketToShutdown(id); } catch (err) { U.toast(err.message, 'err'); b.disabled = false; }
    });
    const maintAdd = $('[data-act="maint-manual-add"]');
    if (maintAdd) maintAdd.onclick = () => openManualMaintModal();
    bindMaintPdfDownload();
    bindShutdownPdfDownload();
    $$('tr[data-id]').forEach((tr) => {
      tr.onclick = (e) => {
        if (e.target.closest('[data-act="move-shutdown"]') || e.target.closest('[data-act="open-ticket"]')) return;
        const id = tr.dataset.id;
        if (id) App.go('#/ticket/' + id);
      };
    });
  };

  // ---------- ticket detail ----------
  App.views.ticket = async (id) => {
    let data; try { data = await Api.maintenance.get(id); } catch (e) { return `<div class="glass card">${esc(e.message)}</div>`; }
    const t = data.ticket; const f = data.finding; const isMaint = canEditMaint(); const isFoOwner = foOwnsTicket(t);
    const updates = (t.updates || []).map((u) => `<div class="tl-item"><span class="tl-dot"></span><div class="tl-body"><div class="flex justify-between wrap"><b>${esc(u.old_status)} → ${esc(u.new_status)} ${u.progress !== undefined ? '· ' + u.progress + '%' : ''}</b><small>${esc(U.fmtDateTime(u.at))}</small></div><small>oleh ${esc(u.by_name)}${u.source ? ' · ' + esc(u.source) : ''}</small>${u.note ? `<div class="small mt-8">${esc(u.note)}</div>` : ''}${u.photo ? `<div class="mt-8">${photoThumb(u.photo, t.photos)}</div>` : ''}</div></div>`).join('');
    const photos = (t.photos || []).map((ph) => ticketPhotoTile(ph, t)).join('');
    const statusOpts = ['OPEN', 'IN_PROGRESS', 'DONE', 'POSTPONED', 'CANCELLED', 'SHUTDOWN'];
    const foForm = `<div class="glass card" style="background:var(--surface-2);box-shadow:none" data-fo-ticket="1"><div class="card-title">${icon('activity', 15)} Update Progress (FO)</div>
        <div class="small muted">Tiket dari temuan Anda — ubah progress, catatan, dan foto opsional.</div>
        <div class="field mt-12"><label>Progress: <b class="mono" id="tk-pct">${t.progress || 0}%</b></label><input type="range" min="0" max="100" step="5" value="${t.progress || 0}" id="tk-range" class="w-full" style="width:100%;accent-color:var(--gold-deep)"></div>
        <div class="field"><label>Catatan / tindak lanjut</label><input class="input" id="tk-note" value="${esc(t.action_plan || '')}" placeholder="Contoh: sudah dilaporkan ke crew, menunggu spare part"></div>
        <div class="field"><label>Foto update (opsional)</label><div class="flex gap-8 flex-wrap"><label class="btn btn-soft btn-sm" style="cursor:pointer">${icon('camera', 15)} Kamera<input type="file" id="tk-file" accept="image/*" capture="environment" hidden></label><label class="btn btn-ghost btn-sm" style="cursor:pointer">Galeri<input type="file" id="tk-file2" accept="image/*" hidden></label></div><div id="tk-newphoto" class="photo-grid mt-8"></div></div>
        ${moveShutdownDetailBtn(t)}
        <button class="btn btn-gold btn-block mt-12" id="tk-save" data-ticket-id="${esc(t.ticket_id)}">${icon('check')} Simpan Progress</button></div>`;
    const maintForm = `<div class="glass card" style="background:var(--surface-2);box-shadow:none"><div class="card-title">${icon('wrench', 15)} Update Tiket</div>
        <div class="field"><label>Status</label><div class="seg seg-wrap" id="tk-status">${statusOpts.map((s) => `<button type="button" class="${t.status === s ? 'active' : ''}" data-v="${s}">${s === 'IN_PROGRESS' ? 'In Progress' : s[0] + s.slice(1).toLowerCase()}</button>`).join('')}</div></div>
        <div class="field"><label>Progress: <b class="mono" id="tk-pct">${t.progress || 0}%</b></label><input type="range" min="0" max="100" step="5" value="${t.progress || 0}" id="tk-range" class="w-full" style="width:100%;accent-color:var(--gold-deep)"></div>
        <div class="grid g-2" style="gap:10px"><div class="field"><label>PIC Maintenance</label><input class="input" id="tk-pic" value="${esc(t.pic_maintenance || '')}"></div><div class="field"><label>Tindak lanjut / catatan</label><input class="input" id="tk-note" placeholder="Contoh: bearing diganti, uji getaran OK"></div></div>
        <div id="tk-condition">${condFields(t)}</div>
        <div class="field"><label>Upload Foto Update (mengganti foto terakhir; riwayat tetap)</label><div class="flex gap-8 flex-wrap"><label class="btn btn-soft btn-sm" style="cursor:pointer">${icon('camera', 15)} Ambil Foto<input type="file" id="tk-file" accept="image/*" capture="environment" hidden></label><label class="btn btn-ghost btn-sm" style="cursor:pointer">Pilih Galeri<input type="file" id="tk-file2" accept="image/*" hidden></label></div><div id="tk-newphoto" class="photo-grid mt-8"></div></div>
        ${moveShutdownDetailBtn(t)}
        <button class="btn btn-gold btn-block mt-12" id="tk-save" data-ticket-id="${esc(t.ticket_id)}">${icon('check')} Simpan Update</button></div>`;
    const croForm = `<div class="glass card" style="background:var(--surface-2);box-shadow:none"><div class="card-title">${icon('wrench', 15)} Update Tiket (CRO)</div>
        <div class="grid g-2 mt-12" style="gap:10px"><div class="field"><label>Discipline</label><select class="input" id="tk-disc"><option value="">— pilih —</option><option value="Mechanic" ${(t.maintenance_discipline || '') === 'Mechanic' ? 'selected' : ''}>Mechanic</option><option value="Instrument" ${(t.maintenance_discipline || '') === 'Instrument' ? 'selected' : ''}>Instrument</option><option value="Electric" ${(t.maintenance_discipline || '') === 'Electric' ? 'selected' : ''}>Electric</option></select></div><div class="field"><label>No. notifikasi SAP</label><input class="input mono" id="tk-sap" value="${esc(t.sap_notification_no || '')}" placeholder="Nomor SAP"></input></div></div>
        <div class="flex gap-8 flex-wrap mt-8"><button type="button" class="btn btn-soft btn-sm" id="tk-copy-desc">${icon("clipboard", 14)} Salin deskripsi finding</button><button type="button" class="btn btn-soft btn-sm" id="tk-wa" style="background:#25D366;color:#fff;border-color:#1da851">${icon('message', 14)} Buka WhatsApp</button></div>
        <div class="small muted mt-4">Pesan penuh disalin ke clipboard. WhatsApp dibuka dengan teks terisi — pilih kontak atau grup di aplikasi. Di HP, foto bisa ikut lewat Bagikan bila didukung.</div>
        <div class="field mt-12"><label>Status</label><div class="seg seg-wrap" id="tk-status">${statusOpts.map((s) => `<button type="button" class="${t.status === s ? 'active' : ''}" data-v="${s}">${s === 'IN_PROGRESS' ? 'In Progress' : s[0] + s.slice(1).toLowerCase()}</button>`).join('')}</div></div>
        <div class="field"><label>Progress: <b class="mono" id="tk-pct">${t.progress || 0}%</b></label><input type="range" min="0" max="100" step="5" value="${t.progress || 0}" id="tk-range" class="w-full" style="width:100%;accent-color:var(--gold-deep)"></div>
        <div class="grid g-2" style="gap:10px"><div class="field"><label>PIC Maintenance</label><input class="input" id="tk-pic" value="${esc(t.pic_maintenance || '')}"></div><div class="field"><label>Tindak lanjut / catatan</label><input class="input" id="tk-note" placeholder="Contoh: bearing diganti, uji getaran OK"></div></div>
        <div id="tk-condition">${condFields(t)}</div>
        <div class="field"><label>Upload Foto Update (mengganti foto terakhir; riwayat tetap)</label><div class="flex gap-8 flex-wrap"><label class="btn btn-soft btn-sm" style="cursor:pointer">${icon('camera', 15)} Ambil Foto<input type="file" id="tk-file" accept="image/*" capture="environment" hidden></label><label class="btn btn-ghost btn-sm" style="cursor:pointer">Pilih Galeri<input type="file" id="tk-file2" accept="image/*" hidden></label></div><div id="tk-newphoto" class="photo-grid mt-8"></div></div>
        ${moveShutdownDetailBtn(t)}
        <button class="btn btn-gold btn-block mt-12" id="tk-save" data-ticket-id="${esc(t.ticket_id)}">${icon('check')} Simpan Update</button></div>`;
    const form = isCroUser() ? croForm : (isMaint ? maintForm : (isFoOwner ? foForm :
      `<div class="glass card" style="background:var(--surface-2);box-shadow:none"><div class="card-title">${icon('shield', 15)} Akses Read-only</div><div class="small muted mt-8">Hanya tim Maintenance, CRO, atau FO pelapor yang dapat memperbarui tiket ini.</div></div>`));
    return `<div class="page-head"><div class="grow min-w-0"><h1 class="page-title page-title-sm">${esc(t.ticket_id)} <span class="small muted" style="font-family:var(--font-body)">${esc(t.finding_id)}</span></h1><div class="page-sub">${esc(t.title)}</div></div><div class="page-head-actions"><button class="btn btn-ghost" data-nav="maintenance">${icon('chevron')} Kembali</button></div></div>
      <div class="split-2">
        <div class="stack-col">
          <div class="glass card"><div class="flex justify-between items-center wrap gap-8"><div class="flex gap-8">${areaChip(t.area)}${U.statusBadge(t.status)}${U.sevBadge(t.severity)}</div><span class="small muted">Dibuat ${esc(U.fmtDateTime(t.created_at))}</span></div>
            <div class="card-title mt-12">${esc(t.title)}</div>${f && f.description ? `<div class="small mt-8" id="finding-desc">${esc(f.description)}</div>` : ''}<div class="small muted mono">${esc(ticketEquipLabel(t))}</div>
            <div class="grid g-2 mt-12"><div><div class="small muted">Pelapor</div><b class="small">${esc(t.reporter_name)}</b> ${U.crewBadge(t.reporter_crew)}</div><div><div class="small muted">Slot inspeksi</div><b class="small">${esc(U.fmtDate(t.report_date))} · ${esc(U.curShiftLabel(t.shift))} ${esc(U.typeLabel(t.inspection_type))}</b></div></div>
            ${t.action_plan ? `<div class="mt-12"><div class="small muted">Tindak lanjut</div><div class="small">${esc(t.action_plan)}</div></div>` : ''}
            ${(t.sap_notification_no || t.maintenance_discipline) ? `<div class="mt-12 grid g-2" style="gap:8px"><div><div class="small muted">No. notifikasi SAP</div><b class="mono small">${esc(t.sap_notification_no || '—')}</b></div><div><div class="small muted">Discipline</div><b class="small">${esc(t.maintenance_discipline || '—')}</b></div></div>` : ''}
            <div class="mt-12"><div class="flex justify-between small"><span class="muted">Progress</span><b class="mono">${t.progress || 0}%</b></div><div class="mt-8">${U.progress(t.progress || 0, U.progressClass(t.status))}</div></div>
            ${t.status === 'POSTPONED' ? `<div class="row-note mt-12">Postponed: ${esc(t.postpone_reason || '—')} ${t.postpone_until ? '· target ' + esc(U.fmtDate(t.postpone_until)) : ''}</div>` : ''}
            ${t.status === 'CANCELLED' ? `<div class="row-note mt-12">Cancelled: ${esc(t.cancel_reason || '—')}</div>` : ''}
            ${t.status === 'SHUTDOWN' ? `<div class="mt-12"><button class="btn btn-soft btn-sm" data-act="open-shutdown-by-ticket" data-id="${esc(t.ticket_id)}">${icon('power', 14)} Lihat di Antrean Shutdown</button></div>` : ''}
          </div>
          <div class="glass card"><div class="card-title">Foto (${(t.photos || []).length}) ${t.latest_photo_id ? '<span class="badge b-gold small">Terakhir disorot</span>' : ''}</div><div class="photo-grid mt-12">${photos || '<div class="empty">Belum ada foto.</div>'}</div></div>
          <div class="glass card"><div class="card-title">Timeline Update</div><div class="timeline mt-8">${updates || '<div class="empty">Belum ada update.</div>'}</div></div>
        </div>
        <div class="stack-col">${form}</div>
      </div>`;
  };
  function condFields(t) {
    return `<div class="field"><label>Jika Postponed — alasan</label><input class="input" id="tk-postponed-reason" value="${esc(t.postpone_reason || '')}"></div>
      <div class="field"><label>Jika Postponed — target tanggal</label><input class="input" type="date" id="tk-postponed-until" value="${esc(t.postpone_until || '')}"></div>
      <div class="field"><label>Jika Cancelled — alasan</label><input class="input" id="tk-cancel-reason" value="${esc(t.cancel_reason || '')}"></div>
      <div class="field"><label>Jika Dikerjakan saat Shutdown — target tanggal shutdown</label><input class="input" type="date" id="tk-shutdown-date" value="${esc(U.addDays(U.todayStr(), 7))}"></div>`;
  }
  App.afterRender.ticket = () => {
    bindPhotoPreviews();
    bindPhotoDownloads();
    $$('[data-act="move-shutdown"]').forEach((b) => b.onclick = async (e) => {
      e.stopPropagation();
      const id = b.dataset.id;
      if (!id) return;
      b.disabled = true;
      try { await moveTicketToShutdown(id); } catch (err) { U.toast(err.message, 'err'); b.disabled = false; }
    });
    const status = { v: null };
    $$('#tk-status button').forEach((b) => b.onclick = () => { $$('#tk-status button').forEach((x) => x.classList.remove('active')); b.classList.add('active'); status.v = b.dataset.v; const r = $('#tk-range'); if (b.dataset.v === 'DONE') { r.value = 100; $('#tk-pct').textContent = '100%'; } if (b.dataset.v === 'OPEN') { r.value = 0; $('#tk-pct').textContent = '0%'; } });
    const range = $('#tk-range'); if (range) range.oninput = () => { $('#tk-pct').textContent = range.value + '%'; };
    const newPhoto = { value: null };
    const onFile = async (e) => { const file = e.target.files[0]; if (!file) return; try { const url = await U.compressImage(file, 1400, 0.8); newPhoto.value = { url, caption: file.name }; $('#tk-newphoto').innerHTML = `<div class="photo-tile latest"><img src="${url}" alt="foto baru"></div>`; } catch (ex) { U.toast(ex.message, 'err'); } };
    const f1 = $('#tk-file'), f2 = $('#tk-file2'); if (f1) f1.onchange = onFile; if (f2) f2.onchange = onFile;
    const save = $('#tk-save'); if (save) save.onclick = async () => {
      const ticketId = save.dataset.ticketId || App.parseHash().sub;
      const data = await Api.maintenance.get(ticketId);
      const t = data.ticket;
      const foOnly = !!$('[data-fo-ticket]');
      let p;
      if (foOnly) {
        p = { ticket_id: t.ticket_id, progress: Number($('#tk-range').value), note: ($('#tk-note') && $('#tk-note').value) || '', action_plan: ($('#tk-note') && $('#tk-note').value) || '' };
      } else {
        const sel = $$('#tk-status button').find((b) => b.classList.contains('active'));
        p = { ticket_id: t.ticket_id, status: status.v || (sel && sel.dataset.v), progress: Number($('#tk-range').value), pic_maintenance: ($('#tk-pic') && $('#tk-pic').value) || '', note: ($('#tk-note') && $('#tk-note').value) || '', action_plan: ($('#tk-note') && $('#tk-note').value) || '', postpone_reason: ($('#tk-postponed-reason') && $('#tk-postponed-reason').value) || '', postpone_until: ($('#tk-postponed-until') && $('#tk-postponed-until').value) || '', cancel_reason: ($('#tk-cancel-reason') && $('#tk-cancel-reason').value) || '' };
        if (p.status === 'SHUTDOWN') { p.target_date = ($('#tk-shutdown-date') && $('#tk-shutdown-date').value) || ''; p.shutdown_window = ''; }
        if ($('#tk-sap')) p.sap_notification_no = $('#tk-sap').value.trim();
        if ($('#tk-disc')) p.maintenance_discipline = $('#tk-disc').value;
      }
      if (newPhoto.value) p.photo = newPhoto.value;
      try { await Api.maintenance.update(p); U.toast(foOnly ? 'Progress disimpan' : 'Tiket diupdate', 'ok'); App.state.summary = await Api.dashboard.summary().catch(() => null); App.render(); } catch (e) { U.toast(e.message, 'err'); }
    };

    const copyDesc = $('#tk-copy-desc'); if (copyDesc) copyDesc.onclick = async () => {
      const el = $('#finding-desc');
      const text = el ? el.textContent.trim() : '';
      try { await navigator.clipboard.writeText(text); U.toast(text ? 'Deskripsi disalin' : 'Tidak ada deskripsi', text ? 'ok' : 'err'); } catch (e) { U.toast('Gagal menyalin', 'err'); }
    };
    const waBtn = $('#tk-wa'); if (waBtn) waBtn.onclick = async () => {
      const ticketId = ($('#tk-save') && $('#tk-save').dataset.ticketId) || App.parseHash().sub;
      const prevLabel = waBtn.innerHTML;
      waBtn.disabled = true;
      waBtn.textContent = 'Menyiapkan…';
      try {
        const [st, tdata] = await Promise.all([Api.settings.get(), Api.maintenance.get(ticketId)]);
        const tpl = (st.settings && st.settings.wa_message_template) || '';
        const disc = ($('#tk-disc') && $('#tk-disc').value) || 'Mechanic';
        const sap = ($('#tk-sap') && $('#tk-sap').value.trim()) || '';
        const descEl = $('#finding-desc');
        const description = descEl ? descEl.textContent.trim() : '';
        const message = ($('#tk-note') && $('#tk-note').value.trim()) || '';
        const body = U.waFillTemplate(tpl, { discipline: disc, message, description, sap_no: sap });
        const photos = U.uniquePhotos([(tdata.finding && tdata.finding.photos) || [], (tdata.ticket && tdata.ticket.photos) || []]);
        const r = await U.openWhatsAppTicket({ text: body, photos });
        if (r.mode === 'cancel') return;
        if (r.mode === 'share-files') {
          U.toast(`Pilih WhatsApp · ${r.files} foto · pesan disalin`, 'ok');
        } else if (r.mode === 'wa-text') {
          U.toast(photos.length ? 'Pesan disalin · lampirkan foto dari panel Foto jika perlu' : 'Pesan disalin — WhatsApp dibuka dengan teks', 'ok');
        }
      } catch (e) { U.toast(e.message || 'Gagal menyiapkan pesan WA', 'err'); }
      finally { waBtn.disabled = false; waBtn.innerHTML = prevLabel; }
    };
    const shLink = $('[data-act="open-shutdown-by-ticket"]'); if (shLink) shLink.onclick = async () => { const s = await Api.shutdown.list({}); const it = (s.items || []).find((x) => x.ticket_id === shLink.dataset.id); if (it) App.go('#/shutdown/' + it.shutdown_id); else U.toast('Item shutdown belum ada', 'err'); };
  };

  // ---------- shutdown detail ----------
  App.views.shutdownItem = async (id) => {
    let data; try { data = await Api.shutdown.list({}); } catch (e) { return `<div class="glass card">${esc(e.message)}</div>`; }
    const sh = (data.items || []).find((x) => x.shutdown_id === id); if (!sh) return '<div class="glass card">Item shutdown tidak ditemukan.</div>';
    const isMaint = canEditMaint();
    const stOpts = ['IN_PROGRESS', 'DONE', 'POSTPONED', 'CANCELLED'];
    const updates = (sh.updates || []).map((u) => `<div class="tl-item"><span class="tl-dot"></span><div class="tl-body"><div class="flex justify-between wrap"><b>${esc(u.old_status)} → ${esc(u.new_status)} · ${u.progress}%</b><small>${esc(U.fmtDateTime(u.at))}</small></div><small>oleh ${esc(u.by_name)} · ${esc(u.source || '')}</small>${u.note ? `<div class="small mt-8">${esc(u.note)}</div>` : ''}</div></div>`).join('');
    const photos = (sh.photos || []).map((ph) => ticketPhotoTile(ph, sh)).join('');
    return `<div class="page-head"><div class="grow min-w-0"><h1 class="page-title page-title-sm">${esc(sh.shutdown_id)} <span class="small muted" style="font-family:var(--font-body)">${esc(sh.ticket_id)}</span></h1><div class="page-sub">${esc(sh.title)}</div></div><div class="page-head-actions"><button class="btn btn-ghost" data-nav="maintenance">${icon('chevron')} Kembali</button></div></div>
      <div class="split-2">
        <div class="stack-col">
          <div class="glass card"><div class="flex gap-8 wrap">${areaChip(sh.area)}${U.statusBadge(sh.status === 'IN_PROGRESS' ? 'IN_PROGRESS' : sh.status)}<span class="badge b-shutdown badge-dot">Shutdown Queue</span></div>
            <div class="card-title mt-12">${esc(sh.title)}</div><div class="small muted mono">${esc(sh.param_label)}</div>
            <div class="grid g-2 mt-12"><div><div class="small muted">Target tanggal shutdown</div><b class="small">${esc(U.fmtDate(sh.target_date))}</b></div><div><div class="small muted">Shutdown window</div><b class="small">${esc(sh.shutdown_window || '—')}</b></div><div><div class="small muted">PIC Maintenance</div><b class="small">${esc(sh.pic_maintenance || '—')}</b></div><div><div class="small muted">Update terakhir</div><b class="small">${esc(U.fmtDateTime(sh.updated_at))}</b></div></div>
            <div class="mt-12">${U.progressRow(sh.progress, U.progressClass(sh.status))}</div></div>
          <div class="glass card"><div class="card-title">Foto (${(sh.photos || []).length})</div><div class="photo-grid mt-12">${photos || '<div class="empty">Belum ada foto.</div>'}</div></div>
          <div class="glass card"><div class="card-title">Timeline Update</div><div class="timeline mt-8">${updates || '<div class="empty">Belum ada update.</div>'}</div></div>
        </div>
        <div>${isMaint ? `<div class="glass card" style="background:var(--surface-2);box-shadow:none"><div class="card-title">${icon('power', 15)} Update Item Shutdown</div>
            <div class="field"><label>Status</label><div class="seg" id="sh-status">${stOpts.map((s) => `<button type="button" class="${sh.status === s ? 'active' : ''}" data-v="${s}">${s === 'IN_PROGRESS' ? 'In Progress' : s[0] + s.slice(1).toLowerCase()}</button>`).join('')}</div></div>
            <div class="field"><label>Progress: <b class="mono" id="sh-pct">${sh.progress}%</b></label><input type="range" min="0" max="100" step="5" value="${sh.progress}" id="sh-range" style="width:100%;accent-color:var(--gold-deep)"></div>
            <div class="grid g-2" style="gap:10px"><div class="field"><label>Target tanggal</label><input class="input" type="date" id="sh-date" value="${esc(sh.target_date)}"></div><div class="field"><label>Shutdown window</label><input class="input" id="sh-win" value="${esc(sh.shutdown_window || '')}" placeholder="Shutdown #12"></div></div>
            <div class="field"><label>Catatan update</label><input class="input" id="sh-note" placeholder="Progres pekerjaan saat shutdown…"></div>
            <div class="field"><label>Upload Foto Update (mengganti foto terakhir; riwayat tetap)</label><div class="flex gap-8"><label class="btn btn-soft btn-sm" style="cursor:pointer">${icon('camera', 15)} Ambil Foto<input type="file" id="sh-file" accept="image/*" capture="environment" hidden></label><label class="btn btn-ghost btn-sm" style="cursor:pointer">Pilih Galeri<input type="file" id="sh-file2" accept="image/*" hidden></label></div><div id="sh-newphoto" class="photo-grid mt-8"></div></div>
            <button class="btn btn-gold btn-block mt-12" id="sh-save">${icon('check')} Simpan Update</button></div>` :
          `<div class="glass card" style="background:var(--surface-2);box-shadow:none"><div class="card-title">${icon('shield', 15)} Akses Read-only</div><div class="small muted mt-8">Status, progress, dan foto terakhir item shutdown dapat dilihat oleh semua grup A / B / C. Perubahan hanya oleh tim Maintenance.</div></div>`}</div>
      </div>`;
  };
  App.afterRender.shutdownItem = () => {
    bindPhotoPreviews();
    bindPhotoDownloads();
    const st = { v: null }; const id = App.parseHash().sub;
    $$('#sh-status button').forEach((b) => b.onclick = () => { $$('#sh-status button').forEach((x) => x.classList.remove('active')); b.classList.add('active'); st.v = b.dataset.v; const r = $('#sh-range'); if (b.dataset.v === 'DONE') { r.value = 100; $('#sh-pct').textContent = '100%'; } });
    const range = $('#sh-range'); if (range) range.oninput = () => { $('#sh-pct').textContent = range.value + '%'; };
    const np = { value: null };
    const onFile = async (e) => { const file = e.target.files[0]; if (!file) return; try { const url = await U.compressImage(file, 1400, 0.8); np.value = { url, caption: file.name }; $('#sh-newphoto').innerHTML = `<div class="photo-tile latest"><img src="${url}" alt="foto baru"></div>`; } catch (ex) { U.toast(ex.message, 'err'); } };
    const f1 = $('#sh-file'), f2 = $('#sh-file2'); if (f1) f1.onchange = onFile; if (f2) f2.onchange = onFile;
    const save = $('#sh-save'); if (save) save.onclick = async () => {
      const sel = $$('#sh-status button').find((b) => b.classList.contains('active'));
      const p = { shutdown_id: id, status: st.v || sel.dataset.v, progress: Number($('#sh-range').value), target_date: $('#sh-date').value, shutdown_window: $('#sh-win').value, note: $('#sh-note').value };
      if (np.value) p.photo = np.value;
      try { await Api.shutdown.update(p); U.toast('Item shutdown diupdate', 'ok'); App.state.summary = await Api.dashboard.summary().catch(() => null); App.render(); } catch (e) { U.toast(e.message, 'err'); }
    };
  };

  // ---------- PDF page ----------
  const pf = { mode: 'single', area: 'FSF', date: U.todayStr(), shift: U.currentShift(), previewUrl: null, slotsCache: null, searched: false };
  const PF_FILTER_ID = 'pdf-dl';
  const PF_FILTER_FIELDS = [
    { key: 'date', label: 'Tanggal kerja', type: 'date', empty: '' },
    {
      key: 'shift',
      label: 'Shift',
      type: 'segment',
      empty: '',
      options: [{ v: 'DAY', l: 'Day' }, { v: 'NIGHT', l: 'Night' }],
    },
  ];
  function markPdfFilterDirty() {
    pf.searched = false;
    pf.slotsCache = null;
    pf.previewUrl = null;
  }
  function closePdfFullscreen() {
    const el = $('#pdf-full-viewer');
    if (el) {
      if (document.fullscreenElement) {
        try { document.exitFullscreen(); } catch (e) {}
      }
      el.remove();
    }
    document.removeEventListener('keydown', onPdfViewerKey);
  }
  function onPdfViewerKey(ev) {
    if (ev.key === 'Escape') { ev.preventDefault(); closePdfFullscreen(); }
    if (ev.key === 'f' || ev.key === 'F') { ev.preventDefault(); togglePdfFullscreen(); }
  }
  function togglePdfFullscreen() {
    const el = $('#pdf-full-viewer');
    if (!el) return;
    if (!document.fullscreenElement) {
      const fn = el.requestFullscreen || el.webkitRequestFullscreen;
      if (fn) fn.call(el);
    } else {
      try { document.exitFullscreen(); } catch (e) {}
    }
  }
  function openPdfFullscreen(url, title) {
    if (!url) return;
    closePdfFullscreen();
    const host = document.createElement('div');
    host.id = 'pdf-full-viewer';
    host.className = 'file-viewer';
    host.setAttribute('role', 'dialog');
    host.setAttribute('aria-modal', 'true');
    host.innerHTML = `
      <div class="file-viewer-bar">
        <div class="min-w-0 grow">
          <div class="file-viewer-kicker">Pratinjau PDF</div>
          <div class="file-viewer-title">${esc(title || 'PDF')}</div>
        </div>
        <button type="button" class="btn btn-soft btn-sm" id="pv-full">${icon('expand', 16)} Layar penuh</button>
        <button type="button" class="btn btn-ghost btn-icon" id="pv-close" aria-label="Tutup">${icon('x')}</button>
      </div>
      <div class="file-viewer-stage"><iframe title="${esc(title || 'PDF')}" src="${esc(url)}"></iframe></div>`;
    document.body.appendChild(host);
    document.addEventListener('keydown', onPdfViewerKey);
    $('#pv-close', host).onclick = closePdfFullscreen;
    $('#pv-full', host).onclick = togglePdfFullscreen;
  }
  async function refreshPdfSlots() {
    const slotsCache = {};
    for (const a of ['FSF', 'FCF', 'GH']) {
      // eslint-disable-next-line no-await-in-loop
      const s = await Api.reports.slotInfo({ area: a, date: pf.date, shift: pf.shift }).catch(() => null);
      slotsCache[a] = { awal: s && s.awalSubmitted, akhir: s && s.akhirSubmitted };
    }
    pf.slotsCache = slotsCache;
    pf.searched = true;
    return slotsCache;
  }
  function pdfHasAnyData(cache) {
    const c = cache || pf.slotsCache;
    if (!c) return null;
    return ['FSF', 'FCF', 'GH'].some((a) => c[a] && (c[a].awal || c[a].akhir));
  }
  App.views.pdf = async () => {
    const slotsCache = pf.slotsCache || { FSF: { awal: null, akhir: null }, FCF: { awal: null, akhir: null }, GH: { awal: null, akhir: null } };
    const areaPick = ['FSF', 'FCF', 'GH'].map((a) => { const s = slotsCache[a] || {}; const cnt = [s.awal, s.akhir].filter(Boolean).length; return `<div class="area-card ${pf.area === a ? 'active' : ''}" data-act="pdf-area" data-a="${a}" style="padding:12px"><span class="area-ico">${a}</span><div class="grow"><b class="small">${esc(U.areaName[a])}</b><div class="small muted">${a === 'FCF' ? 'Letter' : 'A4'} · Start ${s.awal ? 'Submitted' : 'Kosong'} &amp; End ${s.akhir ? 'Submitted' : 'Kosong'}</div></div><span class="badge ${cnt === 2 ? 'b-done' : cnt === 1 ? 'b-progress' : 'b-cancelled'}">${cnt === 2 ? 'Siap' : cnt === 1 ? 'Parsial' : 'Kosong'}</span></div>`; }).join('');
    const summaryFor = (a) => { const s = slotsCache[a] || {}; return `<div class="small"><div>Start: <b>${s.awal ? `Awal Shift · Submitted (${esc(s.awal.fo_name)})` : 'Kosong'}</b></div><div>End: <b>${s.akhir ? `Akhir Shift · Submitted (${esc(s.akhir.fo_name)})` : 'Kosong'}</b></div></div>`; };
    const searchHint = !pf.searched
      ? '<div class="demo-hint mt-8">Pilih tanggal &amp; shift lalu tekan <b>Cari riwayat</b> — lintas grup A / B / C.</div>'
      : (pdfHasAnyData() ? '' : '<div class="row-note mt-8">Tidak ada laporan submitted untuk tanggal/shift ini.</div>');
    const pdfReady = pf.searched && pdfHasAnyData();
    return `<div class="page-head"><div class="grow min-w-0"><h1 class="page-title">Generate &amp; Download PDF</h1><div class="page-sub">Gabungkan laporan Awal Shift dan Akhir Shift menjadi PDF Double Flash Operation Report per area atau gabungan 3 area. <span class="badge b-gold">100% Template Resmi</span></div></div>
      <div class="page-head-actions"><span class="badge b-soft">${icon('clock', 13)} ${esc(U.curShiftLabel(pf.shift))} Shift · ${esc(U.fmtDate(pf.date))}</span></div></div>
      <div class="split-pdf">
        <div class="stack-col">
          <div class="glass card"><div class="card-title">Format Output PDF</div><div class="mt-12"><div class="seg seg-full"><button class="${pf.mode === 'single' ? 'active' : ''}" data-pf="mode" data-v="single">Per Area (3 Hal.)</button><button class="${pf.mode === 'combined' ? 'active' : ''}" data-pf="mode" data-v="combined">Gabungan (9 Hal.)</button></div></div>
            ${pf.mode === 'single' ? `<div class="card-title mt-16">Pilih Area Smelter</div><div class="stack-col mt-8" style="gap:8px">${areaPick}</div>` : `<div class="card-title mt-16">Area Digabung</div><div class="small muted mt-8">Urutan halaman: FSF (3) → FCF (3) → Gas Handling (3). Area tanpa laporan tetap dirender sebagai form kosong.</div>`}
          </div>
          <div class="glass card">
            <div class="filter-row"><span class="small muted">Filter</span>${U.filterCompactBtn(PF_FILTER_ID, pf, PF_FILTER_FIELDS)}</div>
            ${searchHint}
            <button class="btn btn-gold btn-block mt-12" id="pf-search">${icon('search')} Cari riwayat inspeksi</button>
            <div class="glass card mt-12" style="padding:12px;background:var(--surface-2);box-shadow:none"><div class="card-title small">Sumber Penggabungan Kolom PDF</div><div class="mt-8">${summaryFor(pf.mode === 'single' ? pf.area : 'FSF')}${pf.mode === 'combined' ? `<div class="mt-8">${summaryFor('FCF')}</div><div class="mt-8">${summaryFor('GH')}</div>` : ''}</div></div>
            <button class="btn btn-gold btn-block mt-12" id="pf-gen" ${(!pdfReady) ? 'disabled' : ''}>${icon('download')} Generate &amp; Unduh PDF</button>
            <button class="btn btn-soft btn-block mt-8" id="pf-excel" ${(!pdfReady) ? 'disabled' : ''}>${icon('download')} Unduh Excel (format resmi)</button>
            <button class="btn btn-soft btn-block mt-8" id="pf-view" ${(!pdfReady) ? 'disabled' : ''}>${icon('pdf')} Pratinjau PDF</button>
          </div>
        </div>
        <div class="glass card pdf-preview-card" style="padding:0;overflow:hidden;background:var(--inverse)">
          <div class="pdf-preview-head">
            <div class="flex items-center gap-8 min-w-0">
              <span style="color:var(--gold)">${icon('pdf', 16)}</span>
              <b class="small mono" style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${esc(previewName())}</b>
            </div>
            <div class="flex items-center gap-8 shrink-0">
              <span class="small" style="color:#B9C7DB">${pf.mode === 'combined' ? '9 Halaman' : '3 Halaman'}</span>
              ${pf.previewUrl ? `<button type="button" class="btn btn-soft btn-sm" id="pf-full">${icon('expand', 16)} Layar penuh</button>` : ''}
            </div>
          </div>
          <div id="pdf-preview" class="pdf-preview-pane"${pf.previewUrl ? ' title="Klik di sini untuk layar penuh"' : ''}>${pf.previewUrl ? `<iframe src="${esc(pf.previewUrl)}" title="Preview PDF"></iframe>` : `<div class="empty">Tekan <b>Pratinjau PDF</b> untuk melihat hasil overlay pada template resmi — semua nilai Start/End terisi otomatis.</div>`}</div>
        </div>
      </div>`;
  };
  function previewName() {
    const a = pf.mode === 'combined' ? 'All' : pf.area;
    return `DoubleFlash_${pf.mode === 'combined' ? 'Combined' : 'Report'}_${a}_${pf.shift === 'DAY' ? 'Day' : 'Night'}_${pf.date}.pdf`;
  }
  async function buildSpecs() {
    const areas = pf.mode === 'combined' ? ['FSF', 'FCF', 'GH'] : [pf.area];
    // Server memeriksa ketersediaan data dulu; jika kosong mengembalikan pesan "Tidak ada data inspeksi…".
    const res = await Api.reports.forPdf({ date: pf.date, shift: pf.shift, areas, mode: pf.mode, area: pf.mode === 'single' ? pf.area : undefined });
    const specs = res.specs || [];
    return areas.map((a) => specs.find((x) => x.area === a) || { area: a, awal: null, akhir: null });
  }
  App.afterRender.pdf = () => {
    const markDirty = () => markPdfFilterDirty();
    U.registerFilterPanel(PF_FILTER_ID, pf, PF_FILTER_FIELDS, () => {
      if (!pf.date) pf.date = U.todayStr();
      if (!pf.shift) pf.shift = U.currentShift();
      markPdfFilterDirty();
      App.render();
    });
    U.bindFilterButtons(document, PF_FILTER_ID);
    $$('[data-pf]').forEach((b) => b.onclick = () => { pf[b.dataset.pf] = b.dataset.v; markDirty(); App.render(); });
    $$('[data-act="pdf-area"]').forEach((b) => b.onclick = () => { pf.area = b.dataset.a; pf.previewUrl = null; App.render(); });
    const openPreviewFs = () => {
      if (pf.previewUrl) openPdfFullscreen(pf.previewUrl, previewName());
    };
    const pfFull = $('#pf-full');
    if (pfFull) pfFull.onclick = (e) => { e.stopPropagation(); openPreviewFs(); };
    const prevPane = $('#pdf-preview');
    if (prevPane && pf.previewUrl) {
      prevPane.onclick = (e) => {
        if (e.target.tagName === 'IFRAME') return;
        openPreviewFs();
      };
    }
    const searchBtn = $('#pf-search');
    if (searchBtn) searchBtn.onclick = async () => {
      searchBtn.disabled = true;
      const prevHtml = searchBtn.innerHTML;
      searchBtn.textContent = 'Mencari…';
      markDirty();
      try {
        const cache = await refreshPdfSlots();
        pf.previewUrl = null;
        if (!pdfHasAnyData(cache)) {
          alert('Data tidak ditemukan. Tidak ada laporan submitted untuk tanggal dan shift yang dipilih.');
        } else {
          U.toast('Data ditemukan — Anda dapat mengunduh PDF atau pratinjau.', 'ok');
        }
      } catch (e) {
        alert('Gagal: ' + (e.message || 'Tidak dapat memuat data dari server.'));
      } finally {
        searchBtn.disabled = false;
        searchBtn.innerHTML = prevHtml;
        App.render();
      }
    };
    const xl = $('#pf-excel'); if (xl) xl.onclick = async () => {
      try {
        xl.disabled = true; xl.textContent = 'Menyusun Excel…';
        await FoExcel.download({ date: pf.date, shift: pf.shift });
        U.toast('Excel berhasil diunduh', 'ok');
      } catch (e) { U.toast(e.message, 'err'); }
      finally { xl.disabled = false; xl.innerHTML = U.icon('download') + ' Unduh Excel (format resmi)'; }
    };
    const gen = $('#pf-gen'); if (gen) gen.onclick = async () => {
      try { gen.disabled = true; gen.textContent = 'Menyusun PDF…'; const specs = await buildSpecs(); await PdfExporter.download(specs); U.toast('PDF berhasil diunduh', 'ok'); }
      catch (e) { U.toast(e.message, 'err'); } finally { gen.disabled = false; gen.innerHTML = U.icon('download') + ' Generate &amp; Unduh PDF'; }
    };
    const view = $('#pf-view'); if (view) view.onclick = async () => {
      try { view.disabled = true; const specs = await buildSpecs(); const url = await PdfExporter.preview(specs); pf.previewUrl = url; App.render(); }
      catch (e) { U.toast(e.message, 'err'); view.disabled = false; }
    };
  };

  // ---------- settings (profile, change password, admin users) ----------
  let settingsTab = 'profile';
  App.views.settings = async (params) => {
    const u = App.state.user; const admin = u.role === 'ADMIN';
    if (params && params.pw) settingsTab = 'profile';
    if (params && params.tab) settingsTab = params.tab;
    if (!admin && (settingsTab === 'users' || settingsTab === 'templates' || settingsTab === 'wa')) settingsTab = 'profile';
    const tabs = [`<button class="${settingsTab === 'profile' ? 'active' : ''}" data-st="profile">Profil &amp; Password</button>`];
    if (admin) tabs.push(`<button class="${settingsTab === 'users' ? 'active' : ''}" data-st="users">Kelola Akun FO/CRO</button>`, `<button class="${settingsTab === 'wa' ? 'active' : ''}" data-st="wa">WhatsApp</button>`, `<button class="${settingsTab === 'templates' ? 'active' : ''}" data-st="templates">Template Form</button>`);
    let body = '';
    if (settingsTab === 'profile') {
      body = `<div class="glass card" style="max-width:560px"><div class="card-title">Profil Pengguna</div><div class="grid g-2 mt-12"><div><div class="small muted">Nama</div><b>${esc(u.name)}</b></div><div><div class="small muted">ID Badge / Username</div><b class="mono">${esc(u.id_badge)}</b></div><div><div class="small muted">Grup / Crew</div><b>${esc(u.crew || '—')}</b></div><div><div class="small muted">Peran</div><b>${esc(U.roleLabel[u.role] || u.role)}</b></div><div><div class="small muted">Area PIC</div><b>${esc((u.area_pic || []).join(', ') || '—')}</b></div></div>
        ${u.must_change_password ? '<div class="demo-hint">Wajib ganti password saat login pertama.</div>' : ''}
        <div class="divider"></div><div class="card-title">Ganti Password</div>
        <div class="field"><label>Password lama</label><input class="input" type="password" id="pw-old"></div>
        <div class="field"><label>Password baru</label><input class="input" type="password" id="pw-new"></div>
        <div class="field"><label>Ulangi password baru</label><input class="input" type="password" id="pw-new2"></div>
        <button class="btn btn-gold mt-16" id="pw-save">${icon('check')} Simpan Password</button></div>`;
    } else if (settingsTab === 'wa') {
      const st = await Api.settings.get();
      const s = (st && st.settings) || {};
      body = `<div class="glass card" style="max-width:640px"><div class="card-title">Pesan WhatsApp (CRO)</div><div class="small muted">Tombol <b>Buka WhatsApp</b> pada tiket menyalin teks penuh ke clipboard dan membuka WA dengan pesan terisi. Grup atau kontak dipilih di aplikasi WhatsApp.</div>
        <div class="field mt-12"><label>Format pesan ({discipline}, {message}, {description}, {sap_no})</label><textarea class="input" id="wa-tpl" rows="10" style="resize:vertical;font-family:var(--font-mono,monospace);font-size:12px">${esc(s.wa_message_template || '')}</textarea></div>
        <button class="btn btn-gold mt-12" id="wa-save">${icon('check')} Simpan</button></div>`;
    } else if (settingsTab === 'users') {
      body = await accountsBody();
    } else {
      const tpls = Object.keys(window.FO_TEMPLATES).map((a) => { const t = window.FO_TEMPLATES[a]; const n = t.groups.reduce((s, g) => s + U.leavesOfGroup(g).length, 0); return `<div class="glass card" style="box-shadow:none;background:var(--surface-2)"><b>${esc(U.areaName[a])}</b><div class="small muted mt-8">${t.sections.length} section · ${t.groups.length} grup alat · ${n} parameter · ${t.pages.length} halaman ${t.pages[0].w > 600 ? 'Letter' : 'A4'}</div><div class="small muted">Sumber: ${esc(t.pdf)}</div></div>`; }).join('');
      body = `<div class="glass card"><div class="card-title">Template Form (read-only)</div><div class="small muted">Template dibangkitkan otomatis dari PDF resmi — perubahan struktur dilakukan oleh admin melalui tools/build_templates.py.</div><div class="grid g-3 mt-12">${tpls}</div>
        <div class="divider"></div><div class="card-title">Pengaturan Shift</div><div class="small muted mt-8">Day: 06:00–18:00 · Night: 18:00–06:00 (WITA, 12 jam). Shift Night sebelum pukul 06:00 tercatat pada tanggal kerja sebelumnya.</div></div>`;
    }
    return `<div class="page-head"><div class="grow min-w-0"><h1 class="page-title">Pengaturan</h1><div class="page-sub">Profil pengguna, ganti password, dan master data FO / crew / template.</div></div></div>
      <div class="seg seg-full">${tabs.join('')}</div>${body}`;
  };
  App.afterRender.settings = () => {
    $$('[data-st]').forEach((b) => b.onclick = () => { settingsTab = b.dataset.st; App.render(); });
    $$('#set-lang button').forEach((b) => b.onclick = () => {
      if (window.I18n) I18n.setLang(b.dataset.lang);
      $$('#set-lang button').forEach((x) => x.classList.toggle('active', x === b));
      App.render();
    });
    const pw = $('#pw-save'); if (pw) pw.onclick = async () => {
      const o = $('#pw-old').value, n = $('#pw-new').value, n2 = $('#pw-new2').value;
      if (n !== n2) { U.toast('Password baru tidak sama', 'err'); return; }
      try { const r = await Api.auth.changePassword({ old_password: o, new_password: n }); App.state.user = r.user; U.toast('Password diubah', 'ok'); App.render(); } catch (e) { U.toast(e.message, 'err'); }
    };
    const waSave = $('#wa-save'); if (waSave) waSave.onclick = async () => { try { await Api.settings.update({ wa_message_template: $('#wa-tpl').value }); U.toast('Pengaturan WA disimpan', 'ok'); } catch (e) { U.toast(e.message, 'err'); } };
    const add = $('#u-add'); if (add) add.onclick = () => openUserForm(null);
    $$('[data-act="u-edit"]').forEach((b) => b.onclick = async () => { const d = await Api.users.list(); openUserForm(d.users.find((x) => x.user_id === b.dataset.id)); });
    $$('[data-act="u-reset"]').forEach((b) => b.onclick = async () => { if (!confirm('Reset password ke "trial" dan wajib ganti saat login?')) return; try { await Api.users.resetPassword({ user_id: b.dataset.id, new_password: 'trial' }); U.toast('Password direset ke trial', 'ok'); } catch (e) { U.toast(e.message, 'err'); } });
    $$('[data-act="u-delete"]').forEach((b) => b.onclick = async () => { if (!confirm('Hapus akun FO ini? Tindakan ini tidak dapat dibatalkan.')) return; try { await Api.users.remove({ user_id: b.dataset.id }); U.toast('Akun FO dihapus', 'ok'); App.render(); } catch (e) { U.toast(e.message, 'err'); } });
  };
  App.afterRender.foAccounts = () => { App.afterRender.settings(); };
  async function accountsBody() {
    const data = await Api.users.list(); const all = data.users || [];
    const users = all.filter((x) => x.role === 'FO' || x.role === 'CRO');
    const rows = users.map((x) => {
      const isDefaultTrial = String(x.username || '').toLowerCase() === 'trial';
      return `<tr><td><b class="small">${esc(x.name)}</b></td><td class="mono small">${esc(x.id_badge)}</td><td>${U.crewBadge(x.crew)}</td><td class="small">${esc(U.roleLabel[x.role] || x.role)}</td><td class="small">${esc((x.area_pic || []).join(', ') || '—')}</td><td>${x.active === false ? '<span class="badge b-cancelled">Nonaktif</span>' : '<span class="badge b-done">Aktif</span>'}</td><td><button class="btn btn-soft btn-sm" data-act="u-edit" data-id="${esc(x.user_id)}">Ubah</button> <button class="btn btn-ghost btn-sm" data-act="u-reset" data-id="${esc(x.user_id)}">Reset PW</button>${isDefaultTrial ? '' : ` <button class="btn btn-ghost btn-sm" style="color:var(--danger)" data-act="u-delete" data-id="${esc(x.user_id)}">${icon('trash', 14)} Hapus</button>`}</td></tr>`;
    }).join('');
    return `<div class="glass card"><div class="page-head" style="margin-bottom:12px"><div class="grow min-w-0"><div class="card-title">Kelola Akun FO / CRO</div><div class="small muted">Daftar akun Field Operator & CRO (username = ID badge). Akun admin tidak termasuk di sini dan akun FO trial default tidak dapat dihapus.</div></div><div class="page-head-actions"><button class="btn btn-gold btn-sm" id="u-add">${icon('plus')} Tambah Akun FO</button></div></div>
        <div class="table-wrap mt-12"><table class="tbl"><thead><tr><th>Nama</th><th>ID Badge / Username</th><th>Grup</th><th>Peran</th><th>Area PIC</th><th>Aktif</th><th>Aksi</th></tr></thead><tbody>${rows || '<tr><td colspan="7" class="small muted">Belum ada akun FO.</td></tr>'}</tbody></table></div></div>`;
  }
  App.views.foAccounts = async () => `<div class="page-head"><div class="grow min-w-0"><h1 class="page-title">Kelola Akun FO</h1><div class="page-sub">Tambah, ubah, reset password, atau hapus akun Field Operator. Akun ini dipakai FO untuk login dan memindai QR inspeksi.</div></div></div>` + await accountsBody();

  function openUserForm(u) {
    const isNew = !u; u = u || { name: '', id_badge: '', crew: 'A', role: 'FO', area_pic: [], active: true };
    const root = Registry.overlayModal(`
      <div class="modal-head"><div class="card-title">${isNew ? 'Tambah Akun' : 'Ubah Akun'}</div><button class="btn btn-ghost btn-icon" data-close="1">${icon('x')}</button></div>
      <div class="field"><label>Nama lengkap</label><input class="input" id="uf-name" value="${esc(u.name)}"></div>
      <div class="field"><label>ID Badge (username)</label><input class="input mono" id="uf-badge" value="${esc(u.id_badge)}" ${isNew ? '' : 'disabled'}></div>
      <div class="field"><label>Grup / Crew</label><div class="seg" id="uf-crew">${['A', 'B', 'C'].map((c) => `<button type="button" class="${u.crew === c ? 'active' : ''}" data-v="${c}">Grup ${c}</button>`).join('')}</div></div>
      <div class="field"><label>Peran</label><div class="seg" id="uf-role"><button type="button" class="${(u.role || 'FO') === 'FO' ? 'active' : ''}" data-v="FO">FO</button><button type="button" class="${u.role === 'CRO' ? 'active' : ''}" data-v="CRO">CRO</button></div></div>
      <div class="field"><label>Area PIC (Field Operator)</label><div class="flex gap-8">${['FSF', 'FCF', 'GH'].map((a) => `<label class="chip ${(u.area_pic || []).includes(a) ? 'active' : ''}" style="cursor:pointer"><input type="checkbox" class="uf-area" value="${a}" ${(u.area_pic || []).includes(a) ? 'checked' : ''} style="accent-color:var(--gold-deep)"> ${a}</label>`).join('')}</div></div>
      <div class="field"><label><input type="checkbox" id="uf-active" ${u.active === false ? '' : 'checked'} style="accent-color:var(--gold-deep)"> Akun aktif</label></div>
      ${isNew ? '<div class="demo-hint">Password awal: <b class="mono">trial</b> — pengguna wajib menggantinya saat login pertama.</div>' : ''}
      <button class="btn btn-gold btn-block mt-16" id="uf-save">${icon('check')} Simpan</button>`);
    const st = { crew: u.crew || 'A', role: u.role || 'FO' };
    $$('#uf-crew button', root).forEach((b) => b.onclick = () => { $$('#uf-crew button', root).forEach((x) => x.classList.remove('active')); b.classList.add('active'); st.crew = b.dataset.v; });
    $$('#uf-role button', root).forEach((b) => b.onclick = () => { $$('#uf-role button', root).forEach((x) => x.classList.remove('active')); b.classList.add('active'); st.role = b.dataset.v; });
    $('#uf-save', root).onclick = async () => {
      const p = { name: $('#uf-name', root).value.trim(), crew: st.crew, role: st.role || 'FO', area_pic: $$('.uf-area:checked', root).map((i) => i.value), active: $('#uf-active', root).checked };
      try {
        if (isNew) { p.id_badge = $('#uf-badge', root).value.trim(); p.username = p.id_badge; if (!p.name || !p.id_badge) throw new Error('Nama dan ID badge wajib diisi'); await Api.users.create(p); }
        else { p.user_id = u.user_id; await Api.users.update(p); }
        root.innerHTML = ''; U.toast('Akun disimpan', 'ok'); App.render();
      } catch (e) { U.toast(e.message, 'err'); }
    };
  }

  App.afterRender.reports = function () {
    const { sub } = App.parseHash();
    if (sub) {
      const dl = $('#btn-dl-pdf'), dla = $('#btn-dl-all'), ro = $('#btn-reopen');
      if (dl) dl.onclick = async () => { const { report } = await Api.reports.get(sub); await PdfExporter.download([await specFromReport(report)]); U.toast('PDF diunduh', 'ok'); };
      if (dla) dla.onclick = async () => { try { const { report } = await Api.reports.get(sub); const r = await Api.reports.forPdf({ mode: 'combined', date: report.report_date, shift: report.shift }); await PdfExporter.download(r.specs || []); U.toast('PDF gabungan diunduh', 'ok'); } catch (e) { U.toast(e.message, 'err'); } };
      if (ro) ro.onclick = async () => { const reason = prompt('Alasan reopen:'); if (reason === null) return; try { await Api.reports.reopen({ report_id: sub, reason }); U.toast('Laporan dibuka kembali'); App.render(); } catch (e) { U.toast(e.message, 'err'); } };
      return;
    }
    bindReportsList();
  };
})();
