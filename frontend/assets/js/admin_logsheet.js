/* Admin: kelola section → area → equipment → parameter / sub-parameter + cetak QR */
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

  const st = { areaId: null, equipment: [], sections: [] };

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

  async function loadSections() {
    const { areas } = await Api.logsheet.areasList();
    st.sections = areas || [];
    return st.sections;
  }

  async function refreshEquipment(areaId) {
    if (!areaId) { st.equipment = []; return; }
    const { equipment } = await Api.logsheet.equipmentList({ area_id: areaId });
    st.equipment = equipment || [];
  }

  function plantAreasOf(section) {
    const fromRec = (section && section.plant_areas) || [];
    const by = {};
    fromRec.forEach((z, i) => {
      const code = String(z.code || '').toUpperCase();
      if (!code) return;
      by[code] = { code, name: z.name || code, sort: z.sort != null ? Number(z.sort) : i, active: z.active !== false };
    });
    st.equipment.forEach((e) => {
      const code = String(e.section_code || 'UMUM').toUpperCase();
      if (!by[code]) by[code] = { code, name: code, sort: Object.keys(by).length, active: true };
    });
    return Object.values(by).sort((a, b) => (a.sort || 0) - (b.sort || 0) || a.code.localeCompare(b.code));
  }

  function openSectionForm(section) {
    const isNew = !section;
    section = section || { code: '', name: '', legacy_key: '', active: true };
    const root = Registry.overlayModal(`
      <div class="modal-head"><div class="card-title">${isNew ? 'Tambah Section' : 'Ubah Section'}</div><button class="btn btn-ghost btn-icon" data-close="1">${icon('x')}</button></div>
      <div class="small muted mb-8">Section = FSF, FCF, Gas Handling, atau unit baru. QR section membuka seluruh logsheet di dalamnya.</div>
      <div class="field"><label>Kode section (unik)</label><input class="input mono" id="la-code" value="${esc(section.code)}" placeholder="FSF / GH / AP" ${isNew ? '' : 'disabled'}></div>
      <div class="field"><label>Nama tampilan</label><input class="input" id="la-name" value="${esc(section.name)}" placeholder="Flash Smelting Furnace"></div>
      <div class="field"><label>Legacy key (FSF, FCF, GH — opsional, untuk spreadsheet resmi)</label><input class="input mono" id="la-leg" value="${esc(section.legacy_key || '')}" placeholder="kosongkan untuk section baru"></div>
      <div class="field"><label><input type="checkbox" id="la-active" ${section.active !== false ? 'checked' : ''} style="accent-color:var(--gold-deep)"> Section aktif</label></div>
      ${!isNew && section.qr_token ? qrBox(section.qr_token, 'QR Section') : ''}
      <button class="btn btn-gold btn-block mt-16" id="la-save">${icon('check')} Simpan</button>
      ${!isNew ? `<button type="button" class="btn btn-danger btn-block mt-8" id="la-del">${icon('trash')} Hapus section</button>` : ''}`);
    mountQrCodes(root);
    $$('[data-act="copy-token"]', root).forEach((b) => { b.onclick = () => copyToken(b.dataset.token); });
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
          payload.area_id = section.area_id;
          await Api.logsheet.areasUpdate(payload);
        }
        root.innerHTML = '';
        U.toast('Section disimpan', 'ok');
        App.render();
      } catch (e) { U.toast(e.message, 'err'); }
    };
    const delA = $('#la-del', root);
    if (delA) delA.onclick = async () => {
      try {
        const n = st.equipment.filter((e) => e.area_id === section.area_id).length;
        const msg = `Hapus section ${section.code}? Semua equipment (${n}) di section ini ikut terhapus permanen.`;
        if (!confirm(msg)) return;
        await Api.logsheet.areasDelete(section.area_id);
        root.innerHTML = '';
        if (st.areaId === section.area_id) st.areaId = '';
        U.toast('Section dihapus', 'ok');
        App.render();
      } catch (e) { U.toast(e.message, 'err'); }
    };
  }

  function openPlantAreaForm(section, zone) {
    const isNew = !zone;
    zone = zone || { code: '', name: '' };
    const root = Registry.overlayModal(`
      <div class="modal-head"><div class="card-title">${isNew ? 'Tambah Area' : 'Ubah Area'}</div><button class="btn btn-ghost btn-icon" data-close="1">${icon('x')}</button></div>
      <div class="small muted mb-8">Area di dalam section ${esc(section.code)} — contoh MD01, PS01, TC01. Bisa ditambah selain yang sudah ada.</div>
      <div class="field"><label>Kode area</label><input class="input mono" id="z-code" value="${esc(zone.code)}" placeholder="MD01" ${isNew ? '' : 'disabled'}></div>
      <div class="field"><label>Nama tampilan</label><input class="input" id="z-name" value="${esc(zone.name || zone.code)}" placeholder="MD01"></div>
      <button class="btn btn-gold btn-block mt-16" id="z-save">${icon('check')} Simpan</button>
      ${!isNew ? `<button type="button" class="btn btn-danger btn-block mt-8" id="z-del">${icon('trash')} Hapus area</button>` : ''}`);
    $('#z-save', root).onclick = async () => {
      try {
        const code = $('#z-code', root).value.trim().toUpperCase();
        const name = $('#z-name', root).value.trim() || code;
        if (!code) throw new Error('Kode area wajib');
        const zones = plantAreasOf(section).map((z) => ({ ...z }));
        if (isNew) {
          if (zones.some((z) => z.code === code)) throw new Error('Kode area sudah ada di section ini');
          zones.push({ code, name, sort: zones.length, active: true });
        } else {
          const hit = zones.find((z) => z.code === String(zone.code).toUpperCase());
          if (hit) hit.name = name;
        }
        await Api.logsheet.areasUpdate({ area_id: section.area_id, plant_areas: zones });
        root.innerHTML = '';
        U.toast('Area disimpan', 'ok');
        App.render();
      } catch (e) { U.toast(e.message, 'err'); }
    };
    const delZ = $('#z-del', root);
    if (delZ) delZ.onclick = async () => {
      try {
        const code = String(zone.code).toUpperCase();
        const n = st.equipment.filter((e) => String(e.section_code || '').toUpperCase() === code).length;
        const msg = `Hapus area ${code}? ${n} equipment di area ini ikut terhapus permanen.`;
        if (!confirm(msg)) return;
        await Api.logsheet.plantAreasDelete(section.area_id, code);
        root.innerHTML = '';
        U.toast('Area dihapus', 'ok');
        App.render();
      } catch (e) { U.toast(e.message, 'err'); }
    };
  }

  function typeOptions(sel) {
    return INPUT_TYPES.map((t) => `<option value="${t.v}" ${sel === t.v ? 'selected' : ''}>${t.l}</option>`).join('');
  }

  function subsInheritDefault(p) {
    if (!p) return true;
    if (p.subs_inherit === false) return false;
    if (p.subs_inherit === true) return true;
    const subs = (p.sub_parameters || []).filter((s) => s && (s.label || s.item));
    if (!subs.length) return true;
    const pu = String(p.unit || '').trim();
    const pt = String(p.inputType || 'text');
    return !subs.some((s) => {
      const su = String(s.unit || '').trim();
      if (su && su !== pu) return true;
      if (s.inputType && String(s.inputType) !== pt) return true;
      return false;
    });
  }

  function subParamRowHtml(s, inherit) {
    const sid = (s && s.sub_id) || U.uid('SP');
    const label = (s && (s.label || s.item)) || '';
    const typ = (s && s.inputType) || 'text';
    return `<div class="sub-param-row" data-sub-id="${esc(sid)}">
      <div class="sp-fields">
        <div class="field"><label>Tag / sub-item</label><input class="input sp-label" value="${esc(label)}" placeholder="PS01-BU1101A (GB15)"></div>
        <div class="field sp-extra"><label>Unit</label><input class="input sp-unit" value="${esc((s && s.unit) || '')}" placeholder="kPa"></div>
        <div class="field sp-extra"><label>Tipe input</label><select class="input sp-type">${typeOptions(typ)}</select></div>
      </div>
      <button type="button" class="btn btn-ghost btn-sm" data-act="rm-sub" aria-label="Hapus sub-parameter">${icon('trash', 14)}</button>
    </div>`;
  }

  function paramRowHtml(p, i) {
    p = p || { param_id: U.uid('P'), item: '', sub: '', unit: '', inputType: 'text', options: [], sub_parameters: [], subs_inherit: true, sort: i + 1 };
    const opts = (p.options || []).join(', ');
    const inherit = subsInheritDefault(p);
    const subs = (p.sub_parameters || []).length
      ? (p.sub_parameters || []).map((s) => subParamRowHtml(s, inherit)).join('')
      : '';
    return `<div class="glass card param-row${inherit ? ' subs-inherit' : ''}" style="box-shadow:none;background:var(--surface-2);padding:10px" data-idx="${i}" data-pid="${esc(p.param_id)}">
      <div class="flex items-center justify-between gap-8" style="margin-bottom:6px">
        <span class="small muted">Parameter #${i + 1}</span>
        <button type="button" class="btn btn-danger btn-sm" data-act="rm-param" aria-label="Hapus parameter">${icon('trash', 14)} Hapus parameter</button>
      </div>
      <div class="grid g-2 gap-8">
        <div class="field"><label>Judul parameter / pertanyaan</label><input class="input pr-item" value="${esc(p.item)}" placeholder="Is the burner installed?"></div>
        <div class="field"><label>Catatan (opsional)</label><input class="input pr-sub" value="${esc(p.sub || '')}" placeholder=""></div>
        <div class="field"><label>Unit</label><input class="input pr-unit" value="${esc(p.unit || '')}"></div>
        <div class="field"><label>Tipe input</label><select class="input pr-type">${typeOptions(p.inputType)}</select></div>
        <div class="field g-span-2"><label>Opsi (pisahkan koma, untuk select/status)</label><input class="input pr-opts" value="${esc(opts)}" placeholder="Installed, Not Installed"></div>
        <div class="field g-span-2">
          <label>Sub-parameter <span class="muted">(opsional — tiap tag/burner dalam QR equipment yang sama)</span></label>
          <label class="pr-inherit"><input type="checkbox" class="pr-same" ${inherit ? 'checked' : ''}> Unit dan tipe input sub-parameter sama dengan parameter</label>
          <div class="sub-params-host">${subs || '<div class="small muted pr-sub-hint">Kosong = satu baris isian. Tambah sub-parameter bila satu item punya banyak unit (GB15, GB16, …).</div>'}</div>
          <button type="button" class="btn btn-soft btn-sm mt-8" data-act="add-sub">${icon('plus', 14)} Sub-parameter</button>
        </div>
      </div>
    </div>`;
  }

  function collectParams(root) {
    return $$('.param-row', root).map((row, i) => {
      const optsRaw = $('.pr-opts', row).value.trim();
      const options = optsRaw ? optsRaw.split(',').map((s) => s.trim()).filter(Boolean) : [];
      const inherit = !!($('.pr-same', row) && $('.pr-same', row).checked);
      const parentUnit = $('.pr-unit', row).value.trim();
      const parentType = $('.pr-type', row).value;
      const sub_parameters = $$('.sub-param-row', row).map((sr) => {
        const rec = {
          sub_id: sr.dataset.subId || U.uid('SP'),
          label: $('.sp-label', sr).value.trim(),
        };
        if (!inherit) {
          rec.unit = ($('.sp-unit', sr) && $('.sp-unit', sr).value.trim()) || '';
          rec.inputType = ($('.sp-type', sr) && $('.sp-type', sr).value) || parentType;
        }
        return rec;
      }).filter((s) => s.label);
      return {
        param_id: row.dataset.pid || U.uid('P'),
        item: $('.pr-item', row).value.trim(),
        sub: $('.pr-sub', row).value.trim(),
        unit: parentUnit,
        inputType: parentType,
        options,
        sub_parameters,
        subs_inherit: inherit,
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

  function openEquipmentForm(eq, section, defaultZone) {
    const isNew = !eq;
    eq = eq ? JSON.parse(JSON.stringify(eq)) : { name: '', section_code: defaultZone || '', sort: 0, active: true, parameters: [] };
    const zones = plantAreasOf(section);
    const zoneOpts = zones.map((z) => `<option value="${esc(z.code)}" ${String(eq.section_code || '').toUpperCase() === z.code ? 'selected' : ''}>${esc(z.code)}${z.name && z.name !== z.code ? ' — ' + esc(z.name) : ''}</option>`).join('');
    const rows = (eq.parameters || []).length
      ? (eq.parameters || []).map((p, i) => paramRowHtml(p, i)).join('')
      : paramRowHtml(null, 0);
    const root = Registry.overlayModal(`
      <div class="modal-head"><div class="card-title">${isNew ? 'Tambah Equipment' : 'Ubah Equipment'}</div><button class="btn btn-ghost btn-icon" data-close="1">${icon('x')}</button></div>
      <div class="field"><label>Nama equipment / panel</label><input class="input" id="le-name" value="${esc(eq.name)}"></div>
      <div class="grid g-2 gap-8">
        <div class="field"><label>Area</label>
          <select class="input" id="le-sec">${zoneOpts || '<option value="UMUM">UMUM</option>'}</select>
          <div class="small muted mt-4">Atau ketik kode baru di bawah bila area belum ada.</div>
          <input class="input mono mt-8" id="le-sec-new" placeholder="Kode area baru (opsional)">
        </div>
        <div class="field"><label>Urutan di area</label><input class="input" type="number" id="le-sort" value="${eq.sort || 0}"></div>
      </div>
      <label class="field"><input type="checkbox" id="le-active" ${eq.active !== false ? 'checked' : ''} style="accent-color:var(--gold-deep)"> Equipment aktif</label>
      <div class="divider"></div>
      <div class="card-head"><div class="card-title">Parameter inspeksi</div><button type="button" class="btn btn-soft btn-sm" id="le-add-param">${icon('plus')} Parameter</button></div>
      <div id="le-params" class="flex flex-col gap-8 mt-8">${rows}</div>
      ${!isNew && eq.qr_token ? `<div class="mt-12">${qrBox(eq.qr_token, 'QR Equipment — cetak untuk kotak alat')}</div>` : ''}
      <button class="btn btn-gold btn-block mt-16" id="le-save">${icon('check')} Simpan</button>
      ${!isNew ? `<button type="button" class="btn btn-danger btn-block mt-8" id="le-del">${icon('trash')} Hapus equipment</button>` : ''}`);
    const modalEl = root.querySelector('.modal');
    if (modalEl) modalEl.classList.add('modal-wide');
    mountQrCodes(root);
    $$('[data-act="copy-token"]', root).forEach((b) => { b.onclick = () => copyToken(b.dataset.token); });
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
          const inherit = !!($('.pr-same', row) && $('.pr-same', row).checked);
          const seed = inherit ? null : {
            unit: ($('.pr-unit', row) && $('.pr-unit', row).value) || '',
            inputType: ($('.pr-type', row) && $('.pr-type', row).value) || 'text',
          };
          host.insertAdjacentHTML('beforeend', subParamRowHtml(seed, inherit));
          bindParamRows(row);
        };
      });
      $$('.pr-same', scope).forEach((cb) => {
        cb.onchange = () => {
          const row = cb.closest('.param-row');
          if (!row) return;
          row.classList.toggle('subs-inherit', cb.checked);
          if (!cb.checked) {
            const u = ($('.pr-unit', row) && $('.pr-unit', row).value) || '';
            const ty = ($('.pr-type', row) && $('.pr-type', row).value) || 'text';
            $$('.sub-param-row', row).forEach((sr) => {
              const su = $('.sp-unit', sr);
              const styp = $('.sp-type', sr);
              if (su && !String(su.value || '').trim()) su.value = u;
              if (styp) styp.value = ty;
            });
          }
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
              host.innerHTML = '<div class="small muted pr-sub-hint">Kosong = satu baris isian. Tambah sub-parameter bila satu item punya banyak unit.</div>';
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
        const typed = $('#le-sec-new', root).value.trim().toUpperCase();
        const section_code = typed || $('#le-sec', root).value.trim().toUpperCase() || 'UMUM';
        if (typed && !zones.some((z) => z.code === typed)) {
          const next = plantAreasOf(section).concat([{ code: typed, name: typed, sort: zones.length, active: true }]);
          await Api.logsheet.areasUpdate({ area_id: section.area_id, plant_areas: next });
        }
        const payload = {
          area_id: section.area_id,
          name,
          section_code,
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
    const delEq = $('#le-del', root);
    if (delEq) delEq.onclick = async () => {
      try {
        if (!confirm(`Hapus equipment "${eq.name}"?`)) return;
        await Api.logsheet.equipmentDelete(eq.equipment_id);
        root.innerHTML = '';
        U.toast('Equipment dihapus', 'ok');
        App.render();
      } catch (e) { U.toast(e.message, 'err'); }
    };
  }

  function groupedEquipment(section) {
    const zones = plantAreasOf(section);
    const used = {};
    const groups = zones.map((z) => {
      const items = st.equipment.filter((e) => String(e.section_code || 'UMUM').toUpperCase() === z.code);
      used[z.code] = true;
      return { zone: z, items };
    });
    st.equipment.forEach((e) => {
      const c = String(e.section_code || 'UMUM').toUpperCase();
      if (!used[c]) {
        used[c] = true;
        groups.push({ zone: { code: c, name: c, sort: 99 }, items: [e] });
      }
    });
    const orphans = st.equipment.filter((e) => !String(e.section_code || '').trim());
    if (orphans.length && !used.UMUM) groups.push({ zone: { code: 'UMUM', name: 'UMUM', sort: 99 }, items: orphans });
    return groups;
  }

  function eqRowHtml(e) {
    const subs = (e.parameters || []).some((p) => (p.sub_parameters || []).length);
    return `<tr>
      <td><b class="small">${esc(e.name)}</b></td>
      <td class="small">${paramLeafCount(e)} baris isian${subs ? ' <span class="muted">(sub-param)</span>' : ''}</td>
      <td>${e.active === false ? '<span class="badge b-cancelled">Nonaktif</span>' : '<span class="badge b-done">Aktif</span>'}</td>
      <td class="mono small" style="max-width:140px;overflow:hidden;text-overflow:ellipsis">${esc(e.qr_token || '')}</td>
      <td>
        <button class="btn btn-ghost btn-sm" data-act="eq-up" data-id="${esc(e.equipment_id)}" title="Naikkan">↑</button>
        <button class="btn btn-ghost btn-sm" data-act="eq-down" data-id="${esc(e.equipment_id)}" title="Turunkan">↓</button>
        <button class="btn btn-soft btn-sm" data-act="eq-edit" data-id="${esc(e.equipment_id)}">Ubah</button>
        <button class="btn btn-ghost btn-sm" data-act="eq-qr" data-id="${esc(e.equipment_id)}">QR</button>
        <button class="btn btn-danger btn-sm" data-act="eq-del" data-id="${esc(e.equipment_id)}" title="Hapus">${icon('trash', 14)}</button>
      </td>
    </tr>`;
  }

  async function renderBody() {
    const sections = await loadSections();
    if (!st.areaId && sections.length) st.areaId = sections[0].area_id;
    const cur = sections.find((a) => a.area_id === st.areaId) || null;
    await refreshEquipment(st.areaId);
    const areaOpts = sections.map((a) => `<option value="${esc(a.area_id)}" ${a.area_id === st.areaId ? 'selected' : ''}>${esc(a.code)} — ${esc(a.name)}</option>`).join('');
    const groups = cur ? groupedEquipment(cur) : [];
    const blocks = groups.map((g, gi) => `
      <div class="glass card mt-12" style="box-shadow:none;background:var(--surface-2);padding:12px" data-zone="${esc(g.zone.code)}">
        <div class="card-head" style="margin-bottom:8px">
          <div class="grow min-w-0">
            <div class="card-title">Area ${esc(g.zone.code)}${g.zone.name && g.zone.name !== g.zone.code ? ' · ' + esc(g.zone.name) : ''}</div>
            <div class="small muted">${g.items.length} equipment</div>
          </div>
          <div class="flex gap-8 wrap">
            <button type="button" class="btn btn-ghost btn-sm" data-act="zone-up" data-code="${esc(g.zone.code)}" ${gi === 0 ? 'disabled' : ''}>↑</button>
            <button type="button" class="btn btn-ghost btn-sm" data-act="zone-down" data-code="${esc(g.zone.code)}" ${gi === groups.length - 1 ? 'disabled' : ''}>↓</button>
            <button type="button" class="btn btn-soft btn-sm" data-act="zone-edit" data-code="${esc(g.zone.code)}">Ubah area</button>
            <button type="button" class="btn btn-danger btn-sm" data-act="zone-del" data-code="${esc(g.zone.code)}">${icon('trash', 14)} Hapus</button>
            <button type="button" class="btn btn-gold btn-sm" data-act="add-eq-zone" data-code="${esc(g.zone.code)}">${icon('plus')} Equipment</button>
          </div>
        </div>
        <div class="table-wrap"><table class="tbl">
          <thead><tr><th>Nama</th><th>Parameter</th><th>Status</th><th>Token QR</th><th>Aksi</th></tr></thead>
          <tbody>${g.items.map(eqRowHtml).join('') || '<tr><td colspan="5" class="small muted">Belum ada equipment di area ini.</td></tr>'}</tbody>
        </table></div>
      </div>`).join('');
    return `<div class="glass card">
      <div class="card-head">
        <div class="grow min-w-0">
          <div class="card-title">Kelola Logsheet</div>
          <div class="small muted">Section (FSF/FCF/GH/…) → Area (MD01, PS01, …) → Equipment → Parameter → Sub-parameter. Urutan di sini mengikuti spreadsheet &amp; form FO.</div>
        </div>
        <div class="page-head-actions">
          <button type="button" class="btn btn-soft btn-sm" id="ls-seed">${icon('download')} Seed / isi sub-parameter resmi</button>
          <button type="button" class="btn btn-gold btn-sm" id="ls-add-area">${icon('plus')} Section baru</button>
        </div>
      </div>
      <div class="grid g-2 mt-16" style="align-items:end">
        <div class="field"><label>Pilih section</label><select class="input" id="ls-area-sel">${areaOpts || '<option value="">— belum ada section —</option>'}</select></div>
        <div class="flex gap-8 wrap">
          <button type="button" class="btn btn-soft" id="ls-edit-area" ${cur ? '' : 'disabled'}>Ubah section</button>
          ${cur && cur.qr_token ? `<button type="button" class="btn btn-ghost" id="ls-area-qr">QR section</button>` : ''}
          <button type="button" class="btn btn-danger" id="ls-del-section" ${cur ? '' : 'disabled'}>${icon('trash', 14)} Hapus section</button>
          <button type="button" class="btn btn-gold" id="ls-add-zone" ${cur ? '' : 'disabled'}>${icon('plus')} Tambah area</button>
        </div>
      </div>
      ${cur && cur.qr_token ? `<div class="mt-12" style="max-width:220px">${qrBox(cur.qr_token, `Section ${esc(cur.code)}`)}</div>` : ''}
    </div>
    ${blocks || '<div class="glass card mt-12"><div class="small muted">Belum ada area. Tambah area (MD01, PS01, …) lalu equipment di dalamnya.</div></div>'}`;
  }

  async function persistZones(section, zones) {
    zones.forEach((z, i) => { z.sort = i; });
    await Api.logsheet.areasUpdate({ area_id: section.area_id, plant_areas: zones });
  }

  async function moveZone(code, dir) {
    const section = st.sections.find((a) => a.area_id === st.areaId);
    if (!section) return;
    const zones = plantAreasOf(section);
    const i = zones.findIndex((z) => z.code === code);
    const j = i + dir;
    if (i < 0 || j < 0 || j >= zones.length) return;
    const tmp = zones[i]; zones[i] = zones[j]; zones[j] = tmp;
    await persistZones(section, zones);
    App.render();
  }

  async function moveEquipment(id, dir) {
    const eq = st.equipment.find((e) => e.equipment_id === id);
    if (!eq) return;
    const zone = String(eq.section_code || 'UMUM').toUpperCase();
    const siblings = st.equipment.filter((e) => String(e.section_code || 'UMUM').toUpperCase() === zone);
    const i = siblings.findIndex((e) => e.equipment_id === id);
    const j = i + dir;
    if (i < 0 || j < 0 || j >= siblings.length) return;
    const a = siblings[i]; const b = siblings[j];
    const sa = a.sort || 0; const sb = b.sort || 0;
    const items = [
      { equipment_id: a.equipment_id, sort: sb, section_code: zone },
      { equipment_id: b.equipment_id, sort: sa, section_code: zone },
    ];
    if (sa === sb) {
      siblings.forEach((e, idx) => { e.sort = idx; });
      const i2 = siblings.findIndex((e) => e.equipment_id === id);
      const j2 = i2 + dir;
      const x = siblings[i2]; siblings[i2] = siblings[j2]; siblings[j2] = x;
      await Api.logsheet.equipmentReorder({
        area_id: st.areaId,
        items: siblings.map((e, idx) => ({ equipment_id: e.equipment_id, sort: idx, section_code: zone })),
      });
    } else {
      await Api.logsheet.equipmentReorder({ area_id: st.areaId, items });
    }
    App.render();
  }

  function afterRender() {
    mountQrCodes(document);
    $$('[data-act="copy-token"]').forEach((b) => { b.onclick = () => copyToken(b.dataset.token); });
    const sel = $('#ls-area-sel');
    if (sel) sel.onchange = () => { st.areaId = sel.value; App.render(); };
    const addA = $('#ls-add-area'); if (addA) addA.onclick = () => openSectionForm(null);
    const editA = $('#ls-edit-area');
    if (editA) editA.onclick = () => {
      const cur = st.sections.find((a) => a.area_id === st.areaId);
      if (cur) openSectionForm(cur);
    };
    const qrA = $('#ls-area-qr');
    if (qrA) qrA.onclick = () => {
      const a = st.sections.find((x) => x.area_id === st.areaId);
      if (!a || !a.qr_token) return;
      const root = Registry.overlayModal(`<div class="modal-head"><div class="card-title">QR Section ${esc(a.code)}</div><button class="btn btn-ghost btn-icon" data-close="1">${icon('x')}</button></div>${qrBox(a.qr_token, a.name)}`);
      mountQrCodes(root);
      $$('[data-act="copy-token"]', root).forEach((b) => { b.onclick = () => copyToken(b.dataset.token); });
    };
    const addZ = $('#ls-add-zone');
    if (addZ) addZ.onclick = () => {
      const cur = st.sections.find((a) => a.area_id === st.areaId);
      if (cur) openPlantAreaForm(cur, null);
    };
    const delSec = $('#ls-del-section');
    if (delSec) delSec.onclick = async () => {
      const cur = st.sections.find((a) => a.area_id === st.areaId);
      if (!cur) return;
      try {
        const n = st.equipment.length;
        const msg = `Hapus section ${cur.code}? Semua equipment (${n}) di section ini ikut terhapus permanen.`;
        if (!confirm(msg)) return;
        await Api.logsheet.areasDelete(cur.area_id);
        st.areaId = '';
        U.toast('Section dihapus', 'ok');
        App.render();
      } catch (e) { U.toast(e.message, 'err'); }
    };
    $$('[data-act="zone-edit"]').forEach((b) => {
      b.onclick = () => {
        const cur = st.sections.find((a) => a.area_id === st.areaId);
        const z = plantAreasOf(cur).find((x) => x.code === b.dataset.code);
        if (cur && z) openPlantAreaForm(cur, z);
      };
    });
    $$('[data-act="zone-up"]').forEach((b) => { b.onclick = () => moveZone(b.dataset.code, -1); });
    $$('[data-act="zone-down"]').forEach((b) => { b.onclick = () => moveZone(b.dataset.code, 1); });
    $$('[data-act="zone-del"]').forEach((b) => {
      b.onclick = async () => {
        const cur = st.sections.find((a) => a.area_id === st.areaId);
        if (!cur) return;
        try {
          const code = String(b.dataset.code || '').toUpperCase();
          const n = st.equipment.filter((e) => String(e.section_code || '').toUpperCase() === code).length;
          const msg = `Hapus area ${code}? ${n} equipment di area ini ikut terhapus permanen.`;
          if (!confirm(msg)) return;
          await Api.logsheet.plantAreasDelete(cur.area_id, code);
          U.toast('Area dihapus', 'ok');
          App.render();
        } catch (e) { U.toast(e.message, 'err'); }
      };
    });
    $$('[data-act="add-eq-zone"]').forEach((b) => {
      b.onclick = () => {
        const cur = st.sections.find((a) => a.area_id === st.areaId);
        if (cur) openEquipmentForm(null, cur, b.dataset.code);
      };
    });
    $$('[data-act="eq-edit"]').forEach((b) => {
      b.onclick = async () => {
        const { equipment } = await Api.logsheet.equipmentGet(b.dataset.id);
        const cur = st.sections.find((a) => a.area_id === st.areaId);
        openEquipmentForm(equipment, cur, equipment.section_code);
      };
    });
    $$('[data-act="eq-qr"]').forEach((b) => {
      b.onclick = async () => {
        const { equipment } = await Api.logsheet.equipmentGet(b.dataset.id);
        if (!equipment.qr_token) return;
        const root = Registry.overlayModal(`<div class="modal-head"><div class="card-title">QR ${esc(equipment.name)}</div><button class="btn btn-ghost btn-icon" data-close="1">${icon('x')}</button></div>${qrBox(equipment.qr_token, equipment.name)}`);
        mountQrCodes(root);
        $$('[data-act="copy-token"]', root).forEach((btn) => { btn.onclick = () => copyToken(btn.dataset.token); });
      };
    });
    $$('[data-act="eq-up"]').forEach((b) => { b.onclick = () => moveEquipment(b.dataset.id, -1); });
    $$('[data-act="eq-down"]').forEach((b) => { b.onclick = () => moveEquipment(b.dataset.id, 1); });
    $$('[data-act="eq-del"]').forEach((b) => {
      b.onclick = async () => {
        const eq = st.equipment.find((e) => e.equipment_id === b.dataset.id);
        if (!eq) return;
        try {
          if (!confirm(`Hapus equipment "${eq.name}"?`)) return;
          await Api.logsheet.equipmentDelete(b.dataset.id);
          U.toast('Equipment dihapus', 'ok');
          App.render();
        } catch (e) { U.toast(e.message, 'err'); }
      };
    });
    const seed = $('#ls-seed');
    if (seed) seed.onclick = async () => {
      if (!confirm('Isi section FSF/FCF/GH jika belum ada, dan lengkapi sub-parameter resmi (contoh daftar GB) tanpa menghapus yang sudah Anda atur?')) return;
      try {
        const r = await Api.logsheet.seed();
        U.toast(`Seed selesai (${r.areas || 0} section, ${r.enriched || 0} parameter dilengkapi)`, 'ok');
        App.render();
      } catch (e) { U.toast(e.message, 'err'); }
    };
  }

  App.views.logsheet = async () => {
    const hdr = `<div class="page-head"><div class="grow min-w-0"><h1 class="page-title">Kelola Logsheet</h1><div class="page-sub">Section → Area → Equipment → Parameter / sub-parameter, plus cetak QR untuk Field Operator.</div></div></div>`;
    return hdr + await renderBody();
  };
  App.afterRender.logsheet = afterRender;

  window.AdminLogsheet = { renderBody, afterRender };
})();
