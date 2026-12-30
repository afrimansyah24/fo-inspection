/* Admin: kelola area & equipment logsheet + cetak QR */
(function () {
  'use strict';
  const { $, $$, esc, icon } = U;

  const INPUT_TYPES = [
    { v: 'text', l: 'Teks' },
    { v: 'number', l: 'Angka' },
    { v: 'select', l: 'Pilihan (select)' },
    { v: 'status', l: 'Status RUN/STOP' },
    { v: 'checkbox', l: 'Checkbox (selesai / OK)' },
    { v: 'yesno', l: 'Yes / No' },
    { v: 'normalabnormal', l: 'Normal / Abnormal' },
    { v: 'temp', l: 'Suhu (angka)' },
    { v: 'pressure', l: 'Tekanan (angka)' },
    { v: 'level', l: 'Level (angka)' },
  ];

  const st = { areaId: null, equipment: [] };

  function qrBox(token, label) {
    const mountId = 'qr-' + Math.random().toString(36).slice(2, 9);
    return `<div class="glass card" style="padding:12px;text-align:center;box-shadow:none;background:var(--surface-2)">
      <div class="small muted">${esc(label)}</div>
      <div id="${mountId}" class="qr-mount mt-8" style="display:inline-block;padding:8px;background:#fff;border-radius:8px" data-token="${esc(token)}"></div>
      <div class="mono small mt-8" style="word-break:break-all">${esc(token)}</div>
      <button type="button" class="btn btn-soft btn-sm mt-8" data-act="copy-token" data-token="${esc(token)}">${icon('clipboard', 14)} Salin token</button>
    </div>`;
  }

  function mountQrCodes(root) {
    if (typeof window.QRCode !== 'function') return;
    $$('.qr-mount', root).forEach((el) => {
      const token = el.dataset.token;
      if (!token || el.dataset.mounted) return;
      el.dataset.mounted = '1';
      el.innerHTML = '';
      try {
        new QRCode(el, { text: token, width: 144, height: 144, correctLevel: QRCode.CorrectLevel.M });
      } catch (e) {
        el.textContent = 'QR gagal';
      }
    });
  }

  function copyToken(tok) {
    const s = String(tok || '');
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(s).then(() => U.toast('Token disalin', 'ok')).catch(() => U.toast(s, 'ok'));
    } else {
      U.toast(s, 'ok');
    }
  }

  async function loadAreas() {
    const { areas } = await Api.logsheet.areasList();
    return areas || [];
  }

  async function refreshEquipment(areaId) {
    if (!areaId) { st.equipment = []; return; }
    const { equipment } = await Api.logsheet.equipmentList({ area_id: areaId });
    st.equipment = equipment || [];
  }

  function openAreaForm(area) {
    const isNew = !area;
    area = area || { code: '', name: '', legacy_key: '', active: true };
    const root = Registry.overlayModal(`
      <div class="modal-head"><div class="card-title">${isNew ? 'Tambah Area Logsheet' : 'Ubah Area'}</div><button class="btn btn-ghost btn-icon" data-close="1">${icon('x')}</button></div>
      <div class="field"><label>Kode area (unik)</label><input class="input mono" id="la-code" value="${esc(area.code)}" placeholder="FSF / PUMP-1" ${isNew ? '' : 'disabled'}></div>
      <div class="field"><label>Nama tampilan</label><input class="input" id="la-name" value="${esc(area.name)}"></div>
      <div class="field"><label>Legacy key (FSF, FCF, GH — opsional)</label><input class="input mono" id="la-leg" value="${esc(area.legacy_key || '')}" placeholder="kosongkan untuk area baru"></div>
      <div class="field"><label><input type="checkbox" id="la-active" ${area.active !== false ? 'checked' : ''} style="accent-color:var(--gold-deep)"> Area aktif</label></div>
      ${!isNew && area.qr_token ? qrBox(area.qr_token, 'QR Area') : ''}
      <button class="btn btn-gold btn-block mt-16" id="la-save">${icon('check')} Simpan</button>`);
    mountQrCodes(root);
    $$('[data-act="copy-token"]', root).forEach((b) => b.onclick = () => copyToken(b.dataset.token));
    $('#la-save', root).onclick = async () => {
      try {
        const payload = {
          name: $('#la-name', root).value.trim(),
          legacy_key: $('#la-leg', root).value.trim(),
          active: $('#la-active', root).checked,
        };
        if (isNew) {
          payload.code = $('#la-code', root).value.trim();
          await Api.logsheet.areasCreate(payload);
        } else {
          payload.area_id = area.area_id;
          await Api.logsheet.areasUpdate(payload);
        }
        root.innerHTML = '';
        U.toast('Area disimpan', 'ok');
        App.render();
      } catch (e) { U.toast(e.message, 'err'); }
    };
  }

  function subParamRowHtml(s) {
    const sid = (s && s.sub_id) || U.uid('SP');
    const label = (s && (s.label || s.item)) || '';
    return `<div class="sub-param-row flex gap-8 items-end mt-4" data-sub-id="${esc(sid)}">
      <div class="field grow min-w-0"><label class="small muted">Tag / sub-item</label><input class="input sp-label" value="${esc(label)}" placeholder="PS01-BU1101A (GB15)"></div>
      <div class="field" style="min-width:88px;flex-shrink:0"><label class="small muted">Unit</label><input class="input sp-unit" value="${esc((s && s.unit) || '')}" placeholder="ops."></div>
      <button type="button" class="btn btn-ghost btn-sm" data-act="rm-sub" aria-label="Hapus sub-parameter">${icon('trash', 14)}</button>
    </div>`;
  }

  function paramRowHtml(p, i) {
    p = p || { param_id: U.uid('P'), item: '', sub: '', unit: '', inputType: 'text', options: [], sub_parameters: [], sort: i + 1 };
    const opts = (p.options || []).join(', ');
    const subs = (p.sub_parameters || []).length
      ? (p.sub_parameters || []).map((s) => subParamRowHtml(s)).join('')
      : '';
    return `<div class="glass card param-row" style="box-shadow:none;background:var(--surface-2);padding:10px" data-idx="${i}" data-pid="${esc(p.param_id)}">
      <div class="flex items-center justify-between gap-8" style="margin-bottom:6px">
        <span class="small muted">Parameter #${i + 1}</span>
        <button type="button" class="btn btn-danger btn-sm" data-act="rm-param" aria-label="Hapus parameter">${icon('trash', 14)} Hapus parameter</button>
      </div>
      <div class="grid g-2 gap-8">
        <div class="field"><label>Judul parameter / panel</label><input class="input pr-item" value="${esc(p.item)}" placeholder="Natural Gas Burner"></div>
        <div class="field"><label>Pertanyaan / sub judul (opsional)</label><input class="input pr-sub" value="${esc(p.sub || '')}" placeholder="Is the burner installed?"></div>
        <div class="field"><label>Unit</label><input class="input pr-unit" value="${esc(p.unit || '')}"></div>
        <div class="field"><label>Tipe input</label><select class="input pr-type">${INPUT_TYPES.map((t) => `<option value="${t.v}" ${p.inputType === t.v ? 'selected' : ''}>${t.l}</option>`).join('')}</select></div>
        <div class="field g-span-2"><label>Opsi (pisahkan koma, untuk select/status)</label><input class="input pr-opts" value="${esc(opts)}" placeholder="RUN, STOP"></div>
        <div class="field g-span-2">
          <label>Sub-parameter <span class="muted">(opsional — tiap tag/burner dalam QR yang sama)</span></label>
          <div class="sub-params-host mt-4">${subs || '<div class="small muted pr-sub-hint">Kosong = satu baris isian biasa. Tambah sub-parameter bila satu item punya banyak unit (contoh tiap GB15/GB16).</div>'}</div>
          <button type="button" class="btn btn-soft btn-sm mt-8" data-act="add-sub">${icon('plus', 14)} Sub-parameter</button>
        </div>
      </div>
    </div>`;
  }

  function collectParams(root) {
    return $$('.param-row', root).map((row, i) => {
      const optsRaw = $('.pr-opts', row).value.trim();
      const options = optsRaw ? optsRaw.split(',').map((s) => s.trim()).filter(Boolean) : [];
      const sub_parameters = $$('.sub-param-row', row).map((sr) => ({
        sub_id: sr.dataset.subId || U.uid('SP'),
        label: $('.sp-label', sr).value.trim(),
        unit: $('.sp-unit', sr).value.trim(),
      })).filter((s) => s.label);
      return {
        param_id: row.dataset.pid || U.uid('P'),
        item: $('.pr-item', row).value.trim(),
        sub: $('.pr-sub', row).value.trim(),
        unit: $('.pr-unit', row).value.trim(),
        inputType: $('.pr-type', row).value,
        options,
        sub_parameters,
        sort: i + 1,
      };
    }).filter((p) => p.item);
  }

  function paramLeafCount(eq) {
    return (eq.parameters || []).reduce((n, p) => {
      const subs = (p.sub_parameters || []).filter((s) => s && (s.label || s.item));
      return n + (subs.length ? subs.length : 1);
    }, 0);
  }

  function openEquipmentForm(eq, areaId) {
    const isNew = !eq;
    eq = eq ? JSON.parse(JSON.stringify(eq)) : { name: '', section_code: '', sort: 0, active: true, parameters: [] };
    const rows = (eq.parameters || []).length
      ? (eq.parameters || []).map((p, i) => paramRowHtml(p, i)).join('')
      : paramRowHtml(null, 0);
    const root = Registry.overlayModal(`
      <div class="modal-head"><div class="card-title">${isNew ? 'Tambah Equipment' : 'Ubah Equipment'}</div><button class="btn btn-ghost btn-icon" data-close="1">${icon('x')}</button></div>
      <div class="field"><label>Nama equipment / panel</label><input class="input" id="le-name" value="${esc(eq.name)}"></div>
      <div class="grid g-2 gap-8">
        <div class="field"><label>Kode section (opsional)</label><input class="input mono" id="le-sec" value="${esc(eq.section_code || '')}"></div>
        <div class="field"><label>Urutan</label><input class="input" type="number" id="le-sort" value="${eq.sort || 0}"></div>
      </div>
      <label class="field"><input type="checkbox" id="le-active" ${eq.active !== false ? 'checked' : ''} style="accent-color:var(--gold-deep)"> Equipment aktif</label>
      <div class="divider"></div>
      <div class="card-head"><div class="card-title">Parameter inspeksi</div><button type="button" class="btn btn-soft btn-sm" id="le-add-param">${icon('plus')} Parameter</button></div>
      <div id="le-params" class="flex flex-col gap-8 mt-8">${rows}</div>
      ${!isNew && eq.qr_token ? `<div class="mt-12">${qrBox(eq.qr_token, 'QR Equipment — cetak untuk kotak alat')}</div>` : ''}
      <button class="btn btn-gold btn-block mt-16" id="le-save">${icon('check')} Simpan</button>`);
    mountQrCodes(root);
    $$('[data-act="copy-token"]', root).forEach((b) => b.onclick = () => copyToken(b.dataset.token));
    const paramsHost = $('#le-params', root);
    $('#le-add-param', root).onclick = () => {
      paramsHost.insertAdjacentHTML('beforeend', paramRowHtml(null, $$('.param-row', root).length));
      bindParamRows(root);
    };
    function bindParamRows(scope) {
      $$('[data-act="rm-param"]', scope).forEach((b) => {
        b.onclick = () => {
          const row = b.closest('.param-row');
          const label = row && $('.pr-item', row) ? $('.pr-item', row).value.trim() : '';
          if (label && !confirm(`Hapus parameter "${label}" dari equipment ini?`)) return;
          if (row) row.remove();
        };
      });
      $$('[data-act="add-sub"]', scope).forEach((b) => {
        b.onclick = () => {
          const row = b.closest('.param-row');
          if (!row) return;
          const host = $('.sub-params-host', row);
          if (!host) return;
          const hint = $('.pr-sub-hint', host);
          if (hint) hint.remove();
          host.insertAdjacentHTML('beforeend', subParamRowHtml(null));
          bindParamRows(row);
        };
      });
      $$('[data-act="rm-sub"]', scope).forEach((b) => {
        b.onclick = () => {
          const sr = b.closest('.sub-param-row');
          const row = b.closest('.param-row');
          if (sr) sr.remove();
          if (row) {
            const host = $('.sub-params-host', row);
            if (host && !$$('.sub-param-row', host).length) {
              host.innerHTML = '<div class="small muted pr-sub-hint">Kosong = satu baris isian biasa. Tambah sub-parameter bila satu item punya banyak unit.</div>';
            }
          }
        };
      });
    }
    bindParamRows(root);
    $('#le-save', root).onclick = async () => {
      try {
        const name = $('#le-name', root).value.trim();
        if (!name) throw new Error('Nama equipment wajib');
        const payload = {
          area_id: areaId,
          name,
          section_code: $('#le-sec', root).value.trim(),
          sort: Number($('#le-sort', root).value) || 0,
          active: $('#le-active', root).checked,
          parameters: collectParams(root),
        };
        if (isNew) await Api.logsheet.equipmentCreate(payload);
        else { payload.equipment_id = eq.equipment_id; await Api.logsheet.equipmentUpdate(payload); }
        root.innerHTML = '';
        U.toast('Equipment disimpan', 'ok');
        App.render();
      } catch (e) { U.toast(e.message, 'err'); }
    };
  }

  async function renderBody() {
    const areas = await loadAreas();
    if (!st.areaId && areas.length) st.areaId = areas[0].area_id;
    const curArea = areas.find((a) => a.area_id === st.areaId) || null;
    await refreshEquipment(st.areaId);
    const areaOpts = areas.map((a) => `<option value="${esc(a.area_id)}" ${a.area_id === st.areaId ? 'selected' : ''}>${esc(a.code)} — ${esc(a.name)}</option>`).join('');
    const eqRows = st.equipment.map((e) => `<tr>
      <td><b class="small">${esc(e.name)}</b>${e.section_code ? `<div class="mono small muted">${esc(e.section_code)}</div>` : ''}</td>
      <td class="small">${paramLeafCount(e)} baris isian${(e.parameters || []).some((p) => (p.sub_parameters || []).length) ? ' <span class="muted">(sub-param)</span>' : ''}</td>
      <td>${e.active === false ? '<span class="badge b-cancelled">Nonaktif</span>' : '<span class="badge b-done">Aktif</span>'}</td>
      <td class="mono small" style="max-width:140px;overflow:hidden;text-overflow:ellipsis">${esc(e.qr_token || '')}</td>
      <td><button class="btn btn-soft btn-sm" data-act="eq-edit" data-id="${esc(e.equipment_id)}">Ubah</button>
          <button class="btn btn-ghost btn-sm" data-act="eq-qr" data-id="${esc(e.equipment_id)}">QR</button></td>
    </tr>`).join('');
    return `<div class="glass card">
      <div class="card-head">
        <div class="grow min-w-0">
          <div class="card-title">Kelola Logsheet (Area &amp; Equipment)</div>
          <div class="small muted">Tambah area/equipment, atur parameter inspeksi, dan cetak QR untuk FO memindai sebelum mengisi form.</div>
        </div>
        <div class="page-head-actions">
          <button type="button" class="btn btn-soft btn-sm" id="ls-seed">${icon('download')} Seed default FSF/FCF/GH</button>
          <button type="button" class="btn btn-gold btn-sm" id="ls-add-area">${icon('plus')} Area baru</button>
        </div>
      </div>
      <div class="grid g-2 mt-16" style="align-items:end">
        <div class="field"><label>Pilih area</label><select class="input" id="ls-area-sel">${areaOpts || '<option value="">— belum ada area —</option>'}</select></div>
        <div class="flex gap-8 wrap">
          <button type="button" class="btn btn-soft" id="ls-edit-area" ${curArea ? '' : 'disabled'}>Ubah area</button>
          ${curArea && curArea.qr_token ? `<button type="button" class="btn btn-ghost" id="ls-area-qr">QR area</button>` : ''}
        </div>
      </div>
      ${curArea && curArea.qr_token ? `<div class="mt-12" style="max-width:220px">${qrBox(curArea.qr_token, `Area ${esc(curArea.code)}`)}</div>` : ''}
      <div class="divider"></div>
      <div class="card-head">
        <div class="card-title">Equipment di area ini</div>
        <button type="button" class="btn btn-gold btn-sm" id="ls-add-eq" ${st.areaId ? '' : 'disabled'}>${icon('plus')} Tambah equipment</button>
      </div>
      <div class="table-wrap mt-12"><table class="tbl">
        <thead><tr><th>Nama</th><th>Parameter</th><th>Status</th><th>Token QR</th><th>Aksi</th></tr></thead>
        <tbody>${eqRows || '<tr><td colspan="5" class="small muted">Belum ada equipment — tambah satu per alat/panel.</td></tr>'}</tbody>
      </table></div>
    </div>`;
  }

  function afterRender() {
    mountQrCodes(document);
    $$('[data-act="copy-token"]').forEach((b) => b.onclick = () => copyToken(b.dataset.token));
    const sel = $('#ls-area-sel');
    if (sel) sel.onchange = () => { st.areaId = sel.value; App.render(); };
    const addA = $('#ls-add-area'); if (addA) addA.onclick = () => openAreaForm(null);
    const editA = $('#ls-edit-area');
    if (editA) editA.onclick = async () => {
      const areas = await loadAreas();
      openAreaForm(areas.find((a) => a.area_id === st.areaId));
    };
    const qrA = $('#ls-area-qr');
    if (qrA) qrA.onclick = async () => {
      const areas = await loadAreas();
      const a = areas.find((x) => x.area_id === st.areaId);
      if (!a || !a.qr_token) return;
      const root = Registry.overlayModal(`<div class="modal-head"><div class="card-title">QR Area ${esc(a.code)}</div><button class="btn btn-ghost btn-icon" data-close="1">${icon('x')}</button></div>${qrBox(a.qr_token, a.name)}`);
      mountQrCodes(root);
      $$('[data-act="copy-token"]', root).forEach((b) => b.onclick = () => copyToken(b.dataset.token));
    };
    const addE = $('#ls-add-eq'); if (addE) addE.onclick = () => openEquipmentForm(null, st.areaId);
    $$('[data-act="eq-edit"]').forEach((b) => b.onclick = async () => {
      const { equipment } = await Api.logsheet.equipmentGet(b.dataset.id);
      openEquipmentForm(equipment, st.areaId);
    });
    $$('[data-act="eq-qr"]').forEach((b) => b.onclick = async () => {
      const { equipment } = await Api.logsheet.equipmentGet(b.dataset.id);
      if (!equipment.qr_token) return;
      const root = Registry.overlayModal(`<div class="modal-head"><div class="card-title">QR ${esc(equipment.name)}</div><button class="btn btn-ghost btn-icon" data-close="1">${icon('x')}</button></div>${qrBox(equipment.qr_token, equipment.name)}`);
      mountQrCodes(root);
      $$('[data-act="copy-token"]', root).forEach((btn) => btn.onclick = () => copyToken(btn.dataset.token));
    });
    const seed = $('#ls-seed');
    if (seed) seed.onclick = async () => {
      if (!confirm('Muat area legacy FSF/FCF/GH (jika belum ada)?')) return;
      try {
        const r = await Api.logsheet.seed();
        U.toast(`Seed selesai (${r.areas || 0} area)`, 'ok');
        App.render();
      } catch (e) { U.toast(e.message, 'err'); }
    };
  }

  App.views.logsheet = async () => {
    const hdr = `<div class="page-head"><div class="grow min-w-0"><h1 class="page-title">Kelola Logsheet</h1><div class="page-sub">Area, equipment, parameter inspeksi, dan cetak QR untuk Field Operator.</div></div></div>`;
    return hdr + await renderBody();
  };
  App.afterRender.logsheet = afterRender;

  window.AdminLogsheet = { renderBody, afterRender };
})();