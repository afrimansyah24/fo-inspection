/* AMMAN FO Inspection — inspection form view (desktop table + mobile cards, history, finding, draft & submit) */
(function () {
  'use strict';
  const { $, $$, esc, icon } = U;

  const State = {};
  const expandedSec = new Set(); // mobile accordions open
  const filterMode = { mode: 'all' }; // all | empty | filled

  function reportTpl(report) { return U.reportTemplate(report); }
  function reportAreaLabel(report) {
    if (report.equipment_name) return `${report.area} · ${report.equipment_name}`;
    const n = U.areaName[report.area];
    return n || report.area;
  }
  function reportLeaves(report) {
    const tpl = reportTpl(report); if (!tpl) return [];
    const out = [];
    for (const g of tpl.groups) for (const leaf of U.leavesOfGroup(g)) out.push({ group: g, leaf, section: g.section });
    return out;
  }
  function keyOf(leaf, type) { return leaf.id; }
  function valOf(report, leaf, type) { return (report.values || {})[keyOf(leaf, type)]; }
  function setVal(report, leaf, type, v) {
    const k = keyOf(leaf, type); report.values = report.values || {};
    if (v === '' || v === undefined || v === null) delete report.values[k]; else report.values[k] = v;
  }
  function scratchUid() {
    const u = App.state && App.state.user;
    return u && u.user_id ? String(u.user_id) : 'anon';
  }
  function localKey(id) { return 'fo_form_scratch_v1_' + scratchUid() + '_' + id; }
  function legacyScratchKey(id) { return 'fo_form_scratch_v1_' + id; }
  function saveScratch(report) {
    try { localStorage.setItem(localKey(report.report_id), JSON.stringify({ values: report.values, notes: report.notes, note_bottom: report.note_bottom, at: Date.now() })); } catch (e) {}
  }
  function clearScratch(id) { try { localStorage.removeItem(localKey(id)); } catch (e) {} }
  function loadScratch(id) {
    try {
      let raw = localStorage.getItem(localKey(id));
      if (!raw) raw = localStorage.getItem(legacyScratchKey(id));
      return raw ? JSON.parse(raw) : null;
    } catch (e) { return null; }
  }

  function histValue(prev, leaf, type) {
    // prev = { values: { "leafId|AKHIR": v, "leafId|AWAL": v } }
    if (!prev || !prev.values) return undefined;
    const k = leaf.id;
    // For AWAL: reference = shift sebelumnya AKHIR. For AKHIR: reference = shift yang sama AWAL (nilai awal Boleh sama-sama ada di map dgn kunci |AKHIR).
    return prev.values[k + '|' + (type === 'AWAL' ? 'AKHIR' : 'AWAL')];
  }
  function histLabel(type, ref, report) {
    if (type === 'AWAL') return (ref && ref.shift === 'DAY' ? 'Day Akhir' : 'Night Akhir');
    return report.shift === 'DAY' ? 'Day Awal' : 'Night Awal';
  }

  function equipmentKey(g) {
    const sec = g.section != null ? String(g.section) : '';
    const no = g.no != null ? String(g.no) : '';
    const eq = (g.equipment || 'general').trim();
    return sec + '|' + no + '|' + eq;
  }
  function equipmentMeta(g) {
    const eq = g.equipment || 'General';
    const eqName = eq.replace(/\s*\(([^)]+)\)\s*$/, '').trim() || eq;
    const eqTag = (eq.match(/\(([^)]+)\)\s*$/) || [])[1] || '';
    return { key: equipmentKey(g), name: eqName, tag: eqTag, label: eq };
  }
  function findingsForEq(eqKey) {
    return (State.findings || []).filter((f) => String(f.equipment_key || '') === String(eqKey));
  }
  function groupByEqKey(ctx, eqKey) {
    if (!ctx || !ctx.tpl) return null;
    for (const g of ctx.tpl.groups) if (equipmentKey(g) === eqKey) return g;
    return null;
  }
  function equipmentFindingBar(meta, canEdit) {
    const n = findingsForEq(meta.key).length;
    const btn = canEdit
      ? `<button type="button" class="btn btn-soft btn-sm finding-btn ${n ? 'has' : ''}" data-eq-find="${esc(meta.key)}">${icon('plus', 14)} ${n ? 'Kelola Finding (' + n + ')' : 'Tambah Finding'}</button>`
      : (n ? `<button type="button" class="btn btn-ghost btn-sm" data-eq-find="${esc(meta.key)}">Lihat ${n} finding</button>` : '<span class="small muted">—</span>');
    return `<div class="eq-find-bar flex justify-between items-center wrap gap-8">${btn}</div>`;
  }


  // ---------- view ----------
  App.views.form = async (params) => {
    const id = params.id; if (!id) return '<div class="glass card">Parameter laporan tidak lengkap.</div>';
    let data;
    try { data = await Api.reports.get(id); } catch (e) { return `<div class="glass card">${esc(e.message)}</div>`; }
    const report = data.report; const tpl = reportTpl(report);
    if (!tpl) return '<div class="glass card">Template logsheet tidak ditemukan. Hubungi admin.</div>';
    const u = App.state.user;
    const locked = report.status === 'SUBMITTED';
    await U.syncShiftContext();
    const shiftBlocked = u.role === 'FO' && !locked && !U.foMayEditReport(report, u);
    const canEdit = !locked && (report.mine || u.role === 'SUPERVISOR' || u.role === 'ADMIN') && !shiftBlocked;

    // merge offline scratch if newer than server
    const scratch = loadScratch(id);
    if (canEdit && scratch && scratch.values && (scratch.at || 0) > new Date(report.updated_at || 0).getTime()) {
      report.values = Object.assign({}, report.values, scratch.values); if (scratch.notes) report.notes = Object.assign({}, report.notes, scratch.notes);
    }

    // reference values from previous shift (submitted)
    const ref = await Api.reports.prevRef({ area: report.area, date: report.report_date, shift: report.shift }).catch(() => null);
    State.current = { report, tpl, canEdit, locked, ref, versions: data.versions || [], dirty: false, saving: false, timer: null, expanded: {} };

    // section nav
    const secs = tpl.sections;
    if (!report.last_section) report.last_section = secs[0] ? secs[0].no : '1';
    const counts = computeCounts(report, tpl);
    const sectionPills = secs.map((s) => `<button class="sec-pill" data-sec="${esc(s.no)}">${esc(s.no)}. ${esc(s.code)}</button>`).join('');
    const title = `${esc(U.fmtDate(report.report_date))} · ${esc(U.curShiftLabel(report.shift))} · ${esc(U.typeLabel(report.inspection_type))}`;
    App.state.title = report.equipment_name ? report.equipment_name : `Inspeksi ${report.area}`;
    let shiftWarnHtml = '';
    if (shiftBlocked) {
      const live = U.liveShiftRef();
      shiftWarnHtml = `<div class="demo-hint mt-8" style="background:rgba(211,47,47,.08);border-color:rgba(211,47,47,.25)"><b>Shift tidak aktif (WITA).</b> Laporan ini untuk ${esc(U.curShiftLabel(report.shift))} · ${esc(U.fmtDate(report.report_date))}. Saat ini ${esc(U.curShiftLabel(live.shift))} · ${esc(U.fmtDate(live.workDate))} (${esc(live.hours)}). Pengisian diblokir — tunggu shift yang sesuai atau hubungi supervisor.</div>`;
    }

    return `<div class="glass card" style="padding:14px 16px">
        <div class="flex justify-between items-center gap-12 wrap">
          <div><div class="flex items-center gap-8 wrap"><h1 class="page-title" style="font-size:22px">${esc(report.equipment_name || 'Form Inspeksi ' + report.area)}</h1><span class="badge b-soft">${esc(U.curShiftLabel(report.shift))} Shift</span><span class="badge ${report.inspection_type === 'AWAL' ? 'b-progress' : 'b-shutdown'}">${esc(U.typeLabel(report.inspection_type))}</span>${locked ? '<span class="badge b-submitted">Submitted</span>' : '<span class="badge b-draft">Draft</span>'}</div>
            <div class="small muted mt-8"><span id="autosave" class="autosave">● Tersimpan</span> · <span id="fill-text">${counts.filled}/${counts.total} parameter terisi (${counts.pct}%)</span> · Format ${tpl.pages[0].w > 600 ? 'Letter' : 'A4'}</div></div>
          <div class="form-actions ic-desktop">
            ${locked ? `<button class="btn btn-gold" data-act="download">${icon('pdf')} Download PDF</button>${(u.role === 'SUPERVISOR' || u.role === 'ADMIN') ? `<button class="btn btn-ghost" data-act="reopen">Reopen</button>` : ''}` :
              `<button class="btn btn-soft" data-act="save" id="btn-save">${icon('check')} Simpan Draft</button>${canEdit ? `<button class="btn btn-gold" data-act="submit" id="btn-submit">Submit Laporan</button>` : ''}`}
          </div>
        </div>
        <div id="auto-bar" class="mt-8" style="display:none"></div>
      </div>
      ${shiftWarnHtml}
      <div class="form-head">
        <div><div class="fh-k">Area &amp; Form</div><div class="fh-v">${esc(reportAreaLabel(report))}</div></div>
        <div><div class="fh-k">Shift &amp; Tanggal</div><div class="fh-v">${esc(U.curShiftLabel(report.shift))} · ${esc(U.fmtPdfDate(report.report_date))}</div></div>
        <div><div class="fh-k">FO Bertugas</div><div class="fh-v">${esc(report.fo_name)}</div></div>
        <div><div class="fh-k">ID Badge</div><div class="fh-v">${esc(report.fo_badge)} · ${report.fo_crew ? 'Grup ' + esc(report.fo_crew) : ''}</div></div>
      </div>
      <div class="flex justify-between items-center wrap gap-8">
        <div class="section-pills">${sectionPills}<button class="sec-pill" data-sec="all">Semua</button></div>
        <div class="flex gap-8 items-center"><span class="chip ${filterMode.mode === 'all' ? 'active' : ''}" id="f-all">Semua (${counts.total})</span><span class="chip ${filterMode.mode === 'empty' ? 'active' : ''}" id="f-empty">Belum diisi (${counts.total - counts.filled})</span></div>
      </div>
      <div class="glass card" style="padding:0" id="form-body">
        <div class="fc-table-x ic-desktop" id="table-wrap">${renderTable(State.current, counts)}</div>
        <div class="fc-cards" id="cards-wrap" style="padding:10px;display:none">${renderCards(State.current, counts)}</div>
        <div id="form-bottom" class="card" style="border-top:1px solid rgba(11,28,48,.08)">
          <div class="card-title">Catatan Umum Laporan (blok Note di bagian bawah form)</div>
          <textarea class="input mt-8" id="note-bottom" rows="3" placeholder="Catatan keseluruhan inspeksi, handover, atau kejadian penting…" ${canEdit ? '' : 'readonly'} style="min-height:72px;font-size:13.5px">${esc(report.note_bottom || '')}</textarea>
        </div>
      </div>
      <div class="sticky-actions" id="sticky-actions">
        ${locked ? `<button class="btn btn-gold" data-act="download">${icon('pdf')} Download PDF</button>` :
          `${canEdit ? `<button class="btn btn-soft" data-act="save">${icon('check')} Simpan Draft</button><button class="btn btn-gold" data-act="submit">Submit Laporan</button>` : ''}`}
        <button class="btn btn-ghost" data-nav="start">${icon('chevron')} Kembali</button>
      </div>`;
  };

  function computeCounts(report, tpl) {
    let total = 0, filled = 0; const type = report.inspection_type;
    for (const g of tpl.groups) for (const leaf of U.leavesOfGroup(g)) {
      if (!U.leafEditable(leaf, type)) continue;
      if (leaf.inputType === 'static') continue;
      total++; if (U.isValueFilled(leaf, valOf(report, leaf, type))) filled++;
    }
    return { total, filled, pct: total ? Math.round(filled / total * 100) : 0 };
  }

  function leafCompactValue(leaf, type, report) {
    const v = valOf(report, leaf, type); return U.isValueFilled(leaf, v) ? String(v) : '';
  }
  function renderValueCell(leaf, report, ref, type, editable) {
    const v = valOf(report, leaf, type) || '';
    const hv = histValue(ref, leaf, type); const hHas = hv !== undefined && hv !== '';
    const hlabel = histLabel(type, ref && ref.ref, report);
    if (leaf.inputType === 'static') return '';
    if (leaf.inputType === 'checkbox') {
      return ''; // rendered by the row-level cell renderer (so only existing boxes show)
    }
    if (leaf.inputType === 'number') {
      return `<input class="val-input num" inputmode="decimal" value="${esc(v)}" ${editable ? '' : 'readonly'} data-leaf="${esc(leaf.id)}" data-type="${type}" placeholder="${esc(hHas && type === 'AKHIR' ? '' : '')}">` + (hHas ? `<button class="hist-badge" data-hist="${esc(leaf.id)}" title="Lihat riwayat parameter"><b>${esc(hlabel)}: ${esc(hv)}</b></button>` : '');
    }
    if (leaf.inputType === 'choice') {
      const opts = leaf.options || ['Yes', 'No'];
      return `<select class="val-input choice" ${editable ? '' : 'disabled'} data-leaf="${esc(leaf.id)}" data-type="${type}"><option value="">—</option>${opts.map((o) => `<option value="${esc(o)}" ${String(v) === o ? 'selected' : ''}>${esc(o)}</option>`).join('')}</select>` + (hHas ? `<button class="hist-badge" data-hist="${esc(leaf.id)}"><b>${esc(hlabel)}: ${esc(hv)}</b></button>` : '');
    }
    return `<input class="val-input" value="${esc(v)}" ${editable ? '' : 'readonly'} data-leaf="${esc(leaf.id)}" data-type="${type}" placeholder="Tulis…">` + (hHas ? `<button class="hist-badge" data-hist="${esc(leaf.id)}"><b>${esc(hlabel)}: ${esc(hv)}</b></button>` : '');
  }
  function renderTable(ctx, counts) {
    const { report, tpl, ref, canEdit } = ctx; const type = report.inspection_type;
    let html = `<table class="fc-table" id="fc-table"><thead><tr><th>No</th><th>Equipment</th><th>Items</th><th></th><th>Start Shift</th><th>End Shift</th><th>Unit</th><th>Note &amp; Aksi</th></tr></thead><tbody>`;
    const secMap = {}; for (const s of tpl.sections) (secMap[s.no] = secMap[s.no] || []).push(s);
    let curSec = null;
    const activeFilter = filterMode.mode;
    const cellFor = (leaf, colType) => {
      if (leaf.inputType === 'checkbox') {
        if (!U.leafEditable(leaf, colType)) return `<span class="small muted">—</span>`;
        // values are stored per report under leaf.id; a report only edits its own column (AWAL → Start, AKHIR → End)
        const isOwn = report.inspection_type === colType;
        const checked = !!report.values[leaf.id];
        const disabled = !(isOwn && canEdit);
        return `<input type="checkbox" class="chk" ${checked ? 'checked' : ''} ${disabled ? 'disabled' : ''} data-chk="${esc(leaf.id)}" data-type="${colType}" aria-label="checkbox">`;
      }
      if (report.inspection_type !== colType) return `<span class="small muted">—</span>`;
      const editable = canEdit && U.leafEditable(leaf, colType);
      return renderValueCell(leaf, report, ref, colType, editable);
    };
    for (const g of tpl.groups) {
      const secKey = g.section + '|' + (g.sectionCode || '');
      if (curSec !== secKey) {
        curSec = secKey; const s = tpl.sections.find((x) => x.no === g.section);
        if (s) html += `<tr class="sec-row"><td colspan="8">${esc(s.no)}. ${esc(s.code)} - ${esc(s.title)}</td></tr>`;
      }
      const leaves = U.leavesOfGroup(g).filter((l) => l.inputType !== 'static');
      if (activeFilter === 'empty' && !leaves.some((l) => !U.isValueFilled(l, valOf(report, l, type)))) continue;
      if (activeFilter === 'filled' && !leaves.some((l) => U.isValueFilled(l, valOf(report, l, type)))) continue;
      const _eqMeta = equipmentMeta(g);
      html += `<tr class="grp-row"><td class="c-no">${esc(g.no || '')}</td><td colspan="2"><b>${esc(g.equipment || 'General')}</b></td><td colspan="2" class="small muted">${esc(leaves.length)} parameter</td><td colspan="3"></td></tr>`;
      html += `<tr class="eq-find-row"><td colspan="8">${equipmentFindingBar(_eqMeta, canEdit)}</td></tr>`;
      for (const leaf of leaves) {
        const isBlock = !!leaf.parent;
        const editable = canEdit && U.leafEditable(leaf, type);
        const filled = U.isValueFilled(leaf, valOf(report, leaf, type));
        const eq = g.equipment || ''; // tag split: "Name (111-...)"
        const eqName = eq.replace(/\s*\(([^)]+)\)\s*$/, ''); const eqTag = (eq.match(/\(([^)]+)\)\s*$/) || [])[1] || '';
        const item = isBlock ? leaf.parent.item : leaf.item;
        const sub = isBlock ? leaf.sub : (leaf.sub || '');
        const stat = (!filled && leaf.inputType !== 'static') ? 'miss' : '';
        const noteHtml = leaf.note ? `<span class="row-note">${esc(leaf.note)}</span>` : (leaf.highlight ? '<span class="row-note">instruksi form</span>' : '');
        html += `<tr data-leaf-row="${esc(leaf.id)}" class="${stat}">
          <td class="c-no">${esc(g.no || '')}</td>
          <td class="c-eq">${isBlock ? `<span class="muted small">↳</span>` : esc(eqName)}${eqTag ? `<span class="eq-tag">(${esc(eqTag)})</span>` : ''}</td>
          <td class="c-items">${esc(item)}${leaf.sub && !isBlock ? `<span class="item-sub">${esc(leaf.sub)}</span>` : ''}</td>
          <td class="c-sub">${isBlock ? esc(sub) : ''}</td>
          <td class="c-val">${cellFor(leaf, 'AWAL')}</td>
          <td class="c-val">${cellFor(leaf, 'AKHIR')}</td>
          <td class="c-unit">${esc(leaf.unit || '')}</td>
          <td class="c-note">${noteHtml}</td>
        </tr>`;
      }
    }
    html += '</tbody></table>';
    return html;
  }
  function renderCards(ctx, counts) {
    const { report, tpl, ref, canEdit } = ctx; const type = report.inspection_type;
    const activeFilter = filterMode.mode;
    let html = ''; let curSec = null; let secOpen = true;
    for (const g of tpl.groups) {
      const s = tpl.sections.find((x) => x.no === g.section);
      if (curSec !== g.section) {
        curSec = g.section;
        const prevSec = State.current && State.current.expanded;
        // open the first not-fully-filled section by default; others closed unless toggled
        const secLeaves = tpl.groups.filter((x) => x.section === g.section).flatMap((x) => U.leavesOfGroup(x)).filter((l) => l.inputType !== 'static');
        const secFilled = secLeaves.filter((l) => U.isValueFilled(l, valOf(report, l, type))).length;
        const defaultOpen = secFilled < secLeaves.length && (State.current && State.current.expanded[g.section] !== undefined ? State.current.expanded[g.section] : false);
        secOpen = (State.current && State.current.expanded[g.section]) || false;
        if (s) html += `<button class="fc-sec-head" data-sec-toggle="${esc(s.no)}"><span>${esc(s.no)}. ${esc(s.code)} - ${esc(s.title)}</span><span class="cnt">${secFilled}/${secLeaves.length} parameter terisi ${secOpen ? '▴' : '▾'}</span></button>`;
      }
      if (!secOpen) continue;
      const leaves = U.leavesOfGroup(g).filter((l) => l.inputType !== 'static');
      const _eqM = equipmentMeta(g);
      html += `<div class="eq-find-bar" style="margin:8px 0">${equipmentFindingBar(_eqM, canEdit)}</div>`;
      if (activeFilter === 'empty' && !leaves.some((l) => !U.isValueFilled(l, valOf(report, l, type)))) continue;
      for (const leaf of leaves) {
        const isBlock = !!leaf.parent;
        const editable = canEdit && U.leafEditable(leaf, type);
        const filled = U.isValueFilled(leaf, valOf(report, leaf, type));
        const eq = g.equipment || ''; const eqName = eq.replace(/\s*\(([^)]+)\)\s*$/, ''); const eqTag = (eq.match(/\(([^)]+)\)\s*$/) || [])[1] || '';
        const hHas = histValue(ref, leaf, type) !== undefined && histValue(ref, leaf, type) !== '';
        const hlabel = histLabel(type, ref && ref.ref, report); const hv = histValue(ref, leaf, type);
        const item = isBlock ? leaf.parent.item : leaf.item;
        let inputArea = '';
        if (leaf.inputType === 'checkbox') {
          if (!U.leafEditable(leaf, type)) continue;
          const checked = !!report.values[leaf.id];
          inputArea = `<label style="display:flex;align-items:center;gap:8px;min-height:44px"><input type="checkbox" class="chk" ${checked ? 'checked' : ''} ${editable ? '' : 'disabled'} data-chk="${esc(leaf.id)}" data-type="${type}"> <span>Selesai / OK</span></label>`;
        } else if (leaf.inputType === 'number') {
          inputArea = `<input class="input" inputmode="decimal" value="${esc(valOf(report, leaf, type) || '')}" ${canEdit ? '' : 'readonly'} data-leaf="${esc(leaf.id)}" data-type="${type}" placeholder="Nilai"><span class="small muted">${esc(leaf.unit || '')}</span>`;
        } else if (leaf.inputType === 'choice') {
          inputArea = `<select class="input" ${canEdit ? '' : 'disabled'} data-leaf="${esc(leaf.id)}" data-type="${type}"><option value="">— Pilih —</option>${(leaf.options || ['Yes', 'No']).map((o) => `<option value="${esc(o)}" ${String(valOf(report, leaf, type)) === o ? 'selected' : ''}>${esc(o)}</option>`).join('')}</select>`;
        } else {
          inputArea = `<input class="input" value="${esc(valOf(report, leaf, type) || '')}" ${canEdit ? '' : 'readonly'} data-leaf="${esc(leaf.id)}" data-type="${type}" placeholder="Tulis…">`;
        }
        html += `<div class="pcard ${filled ? '' : 'miss'}" data-leaf-row="${esc(leaf.id)}">
          <div class="pc-meta"><span>${esc(g.no || '')}${isBlock ? ' · ' + esc(leaf.sub) : ''}</span><span>${esc(leaf.unit ? 'satuan ' + leaf.unit : '')}</span></div>
          <div class="pc-eq">${esc(eqName)}${eqTag ? ` <span class="eq-tag" style="display:inline">(${esc(eqTag)})</span>` : ''}</div>
          <div class="pc-item">${esc(item)}</div>
          ${leaf.note ? `<div class="mt-8"><span class="row-note">${esc(leaf.note)}</span></div>` : ''}
          <div class="pc-inputs" style="grid-template-columns:${leaf.inputType === 'checkbox' ? '1fr' : '1fr'}">
            <div><label>${leaf.inputType === 'checkbox' ? 'Tandai' : esc(U.typeLabel(type)) + (leaf.unit ? ' (' + esc(leaf.unit) + ')' : '')}</label>${inputArea}</div>
          </div>
          <div class="pc-foot"><button class="hist" data-hist="${esc(leaf.id)}">${hHas ? `${icon('history', 12)} ${esc(hlabel)}: ${esc(hv)}` : `${icon('history', 12)} Riwayat`}</button></div>
        </div>`;
      }
    }
    return html;
  }

  App.afterRender.form = () => {
    const ctx = State.current; if (!ctx) return;
    const { report, tpl } = ctx;
    const cards = $('#cards-wrap'), tableWrap = $('#table-wrap');
    function applyResponsive() {
      const small = window.matchMedia('(max-width: 1023px)').matches;
      if (small) { cards.style.display = ''; tableWrap.style.display = 'none'; }
      else { cards.style.display = 'none'; tableWrap.style.display = ''; }
    }
    applyResponsive(); window.addEventListener('resize', applyResponsive);

    // mark active section pill
    $$('.sec-pill').forEach((p) => p.classList.toggle('active', p.dataset.sec === (report.last_section || 'all')));
    const scrollToSec = (no) => {
      if (no === 'all') { report.last_section = 'all'; return; }
      const s = tpl.sections.find((x) => x.no === no); if (!s) return;
      report.last_section = no;
      // expand mobile section
      State.current.expanded[no] = true;
      // re-render current presentation if mobile and section was closed
      const row = $(`#table-wrap tbody tr[data-leaf-row]`) ;
      const firstGroup = tpl.groups.find((g) => g.section === no);
      // desktop: scroll to group row via CSS
      const secRow = $$('#fc-table tr.sec-row').find((tr) => tr.textContent.startsWith(`${s.no}.`));
      if (secRow && tableWrap.style.display !== 'none') secRow.scrollIntoView({ behavior: 'smooth', block: 'start' });
      else if (cards.style.display !== 'none') {
        // rebuild cards then scroll to the section header
        cards.innerHTML = renderCards(State.current, computeCounts(report, tpl));
        bindInputs();
        const hdrs = $$('.fc-sec-head', cards); const target = hdrs.find((hh) => hh.textContent.startsWith(`${s.no}.`));
        if (target) target.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }
    };
    $$('.sec-pill').forEach((p) => p.onclick = () => { $$('.sec-pill').forEach((x) => x.classList.remove('active')); p.classList.add('active'); scrollToSec(p.dataset.sec); });
    $('#f-all').onclick = () => { filterMode.mode = 'all'; App.render(); };
    $('#f-empty').onclick = () => { filterMode.mode = filterMode.mode === 'empty' ? 'all' : 'empty'; App.render(); };

    function markDirty() {
      ctx.dirty = true; setAuto('saving');
      clearTimeout(ctx.timer); ctx.timer = setTimeout(() => { saveDraft(true); }, 850);
    }
    function setAuto(st, text) {
      const el = $('#autosave'); if (!el) return; el.className = 'autosave ' + (st === 'saving' ? 'saving' : st === 'err' ? 'err' : '');
      el.textContent = st === 'saving' ? '● Menyimpan…' : st === 'err' ? '● Gagal menyimpan' : '● ' + (text || 'Tersimpan');
    }
    async function saveDraft(silent) {
      if (!ctx.canEdit) return true;
      if (ctx.saving) return false;
      ctx.saving = true; setAuto('saving');
      try {
        const nb = $('#note-bottom'); if (nb) report.note_bottom = nb.value;
        const u = App.state.user;
        if (u && u.role === 'FO') await U.assertFoShiftLive(report.report_date, report.shift);
        await Api.reports.saveDraft({ report_id: report.report_id, values: report.values, notes: report.notes, note_bottom: report.note_bottom, last_section: report.last_section });
        ctx.dirty = false; clearScratch(report.report_id); setAuto('ok', `Autosave ${U.fmtTime(U.nowIso())}`);
        if (!silent) U.toast('Draft tersimpan', 'ok');
        ctx.saving = false; return true;
      } catch (e) { ctx.saving = false; saveScratch(report); setAuto('err'); if (!silent) U.toast(e.message, 'err'); return false; }
    }
    ctx.saveDraft = saveDraft;
    function refreshCounts() {
      const c = computeCounts(report, tpl);
      const ft = $('#fill-text'); if (ft) ft.textContent = `${c.filled}/${c.total} parameter terisi (${c.pct}%)`;
    }
    function useChoiceSheet() {
      return window.matchMedia('(max-width: 1023px)').matches;
    }
    function openChoiceSelect(sel) {
      if (sel.disabled) return;
      const opts = Array.from(sel.options);
      const cur = sel.value;
      const param = U.paramIndex(report)[sel.dataset.leaf];
      const title = param && param.leaf ? U.leafFullLabel(param.leaf) : 'Pilih nilai';
      const sheet = overlaySheet(`
        <div class="flex justify-between items-center gap-12">
          <div><div class="card-title">Pilih nilai</div><div class="small muted">${esc(title)}</div></div>
          <button type="button" class="btn btn-ghost btn-icon" data-close="1" aria-label="Tutup">${icon('x')}</button>
        </div>
        <div class="choice-sheet-list" role="listbox">
          ${opts.map((o) => `<button type="button" class="choice-sheet-opt${o.value === cur ? ' active' : ''}" data-val="${esc(o.value)}" role="option">${esc(o.textContent)}</button>`).join('')}
        </div>`);
      bindOverlayClose(sheet);
      $$('.choice-sheet-opt', sheet).forEach((b) => {
        b.onclick = () => {
          sel.value = b.dataset.val;
          sel.dispatchEvent(new Event('change', { bubbles: true }));
          sheet.innerHTML = '';
        };
      });
    }
    function bindChoiceSheet(sel) {
      if (sel._choiceBound) return;
      sel._choiceBound = true;
      const intercept = (ev) => {
        if (!useChoiceSheet() || sel.disabled) return;
        ev.preventDefault();
        sel.blur();
        if (document.querySelector('.choice-sheet-list')) return;
        openChoiceSelect(sel);
      };
      sel.addEventListener('mousedown', intercept);
      sel.addEventListener('touchstart', intercept, { passive: false });
      sel.addEventListener('keydown', (ev) => {
        if (!useChoiceSheet() || sel.disabled) return;
        if (ev.key === 'Enter' || ev.key === ' ') { intercept(ev); }
      });
    }
    function bindInputs() {
      $$('[data-leaf]').forEach((inp) => {
        if (inp._bound) return; inp._bound = true;
        const leafId = inp.dataset.leaf;
        inp.addEventListener('input', () => {
          const leaf = U.paramIndex(report)[leafId]; if (!leaf) return;
          const type = leaf.leaf.inputType === 'checkbox' ? report.inspection_type : (report.inspection_type === 'AWAL' ? 'AWAL' : 'AKHIR');
          // For a report, values always belong to its own column type — inputs show Start for AWAL report and End for AKHIR report
          const t = (inp.dataset.type === 'AWAL' && report.inspection_type === 'AKHIR') || (inp.dataset.type === 'AKHIR' && report.inspection_type === 'AWAL') ? report.inspection_type : report.inspection_type;
          setVal(report, leaf.leaf, report.inspection_type, inp.value.trim());
          const row = inp.closest('[data-leaf-row]'); if (row) row.classList.toggle('miss', !U.isValueFilled(leaf.leaf, valOf(report, leaf.leaf, report.inspection_type)));
          markDirty(); refreshCounts();
        });
        inp.addEventListener('change', () => { if (inp.tagName === 'SELECT' || inp.type === 'checkbox') inp.dispatchEvent(new Event('input', { bubbles: true })); });
        if (inp.tagName === 'SELECT' && !inp.disabled) bindChoiceSheet(inp);
      });
      $$('[data-chk]').forEach((chk) => {
        if (chk._bound) return; chk._bound = true;
        chk.addEventListener('change', () => {
          const leafId = chk.dataset.chk; const leaf = U.paramIndex(report)[leafId]; if (!leaf) return;
          report.values = report.values || {}; if (chk.checked) report.values[leafId] = true; else delete report.values[leafId];
          const row = chk.closest('[data-leaf-row]'); if (row) row.classList.toggle('miss', !U.isValueFilled(leaf.leaf, valOf(report, leaf.leaf, chk.dataset.type)));
          markDirty(); refreshCounts();
        });
      });
      $$('[data-hist]').forEach((b) => { if (b._bound) return; b._bound = true; b.onclick = () => openHistory(b.dataset.hist); });
      bindEqFindings();
      $$('[data-sec-toggle]').forEach((b) => { if (b._bound) return; b._bound = true; b.onclick = () => { const no = b.dataset.secToggle; ctx.expanded[no] = !ctx.expanded[no]; cards.innerHTML = renderCards(State.current, computeCounts(report, tpl)); bindInputs(); }; });
      window.__formRebindInputs = bindInputs;
    }
    bindInputs();
    // note bottom
    const nb = $('#note-bottom'); if (nb) nb.addEventListener('input', markDirty);

    $$('[data-act="save"]').forEach((b) => b.onclick = () => saveDraft(false));
    $$('[data-act="submit"]').forEach((b) => b.onclick = () => submitReport());
    $$('[data-act="reopen"]').forEach((b) => b.onclick = async () => { const reason = prompt('Alasan reopen laporan:'); if (reason === null) return; try { await Api.reports.reopen({ report_id: report.report_id, reason }); U.toast('Laporan dibuka kembali'); App.render(); } catch (e) { U.toast(e.message, 'err'); } });
    $$('[data-act="download"]').forEach((b) => b.onclick = async () => { try { await PdfExporter.download([await specFromReport(report)]); U.toast('PDF diunduh', 'ok'); } catch (e) { U.toast(e.message, 'err'); } });

    // user changed section pill → save last_section silently
    const secPills = $$('.sec-pill'); secPills.forEach((p) => p.addEventListener('click', () => { if (ctx.canEdit) saveDraft(true); }));


    function confirmSubmitModal(message) {
      return new Promise((resolve) => {
        const root = Registry.overlayModal(
          `<div class="modal-head"><div class="card-title">Konfirmasi Submit</div><button type="button" class="btn btn-ghost btn-icon" data-close="1">${U.icon('x')}</button></div>
          <p class="small" style="margin:12px 0 0;line-height:1.5">${esc(message)}</p>
          <div class="flex gap-8 mt-16">
            <button type="button" class="btn btn-ghost grow" id="sub-cancel">Batal</button>
            <button type="button" class="btn btn-gold grow" id="sub-ok">Ya, Submit</button>
          </div>`,
          () => resolve(false)
        );
        const done = (v) => { root.innerHTML = ''; resolve(v); };
        $('#sub-cancel', root).onclick = () => done(false);
        $('#sub-ok', root).onclick = () => done(true);
      });
    }
    async function submitReport() {
      if (ctx.dirty) { const ok = await saveDraft(true); if (!ok) return; }
      else if (ctx.canEdit) { await saveDraft(true); }
      const c = computeCounts(report, tpl);
      const msg = c.filled < c.total ? `Masih ada ${c.total - c.filled} parameter yang belum diisi. Tetap submit ${U.typeLabel(report.inspection_type)}?` : `Submit laporan ${report.area} · ${U.typeLabel(report.inspection_type)} sekarang? Setelah submit, laporan terkunci.`;
      const ok = await confirmSubmitModal(msg);
      if (!ok) return;
      const btn = $$('[data-act="submit"]')[0];
      const prev = btn ? btn.innerHTML : '';
      if (btn) { btn.disabled = true; btn.textContent = 'Mengirim…'; }
      try {
        const u = App.state.user;
        if (u && u.role === 'FO') await U.assertFoShiftLive(report.report_date, report.shift);
        await Api.reports.submit({ report_id: report.report_id });
        clearScratch(report.report_id); U.toast('Laporan berhasil di-submit', 'ok');
        if (App.invalidateSummary) App.invalidateSummary();
        App.go('#/start');
      } catch (e) { U.toast(e.message, 'err'); }
      finally { if (btn) { btn.disabled = false; btn.innerHTML = prev; } }
    }
    // auto-save when leaving
    window.onbeforeunload = () => { if (ctx.dirty && ctx.canEdit) { saveScratch(report); saveDraft(true); } };
    (async () => { await reloadFindings(); rerenderFormGrid(); })();
  };

  // ---------- history drawer ----------
  async function openHistory(leafId) {
    const ctx = State.current; if (!ctx) return; const { report, tpl } = ctx;
    const p = U.paramIndex(report)[leafId]; if (!p) return; const leaf = p.leaf;
    let items = [];
    try { const r = await Api.reports.history({ area: report.area, param_id: leafId, before_date: undefined, limit: 40 }); items = r.items || []; } catch (e) {}
    // also include current report value
    const curV = U.isValueFilled(leaf, valOf(report, leaf, report.inspection_type)) ? valOf(report, leaf, report.inspection_type) : '';
    const tplLbl = U.leafFullLabel(leaf);
    const sheet = overlaySheet(`
      <div class="flex justify-between items-center"><div><div class="card-title">${icon('history', 15)} Riwayat Parameter</div><div class="small muted">${esc(tplLbl)}</div></div><button class="btn btn-ghost btn-icon" data-close="1" aria-label="Tutup">${icon('x')}</button></div>
      <div class="mt-12" id="hist-list">
        ${curV !== '' ? `<div class="glass card" style="padding:12px;background:var(--gold-soft);border-color:rgba(242,183,5,.35);box-shadow:none"><div class="flex justify-between"><b class="small">Laporan ini · ${esc(U.typeLabel(report.inspection_type))} ${esc(U.curShiftLabel(report.shift))}</b><span class="mono"><b>${esc(curV)}</b> ${esc(leaf.unit || '')}</span></div><div class="small muted">${esc(U.fmtDate(report.report_date))} · oleh ${esc(report.fo_name)}</div></div>` : ''}
        ${items.length ? `<div class="timeline mt-8">${items.map((it) => `<div class="tl-item"><span class="tl-dot"></span><div class="tl-body"><div class="flex justify-between"><b>${esc(it.value)} ${esc(leaf.unit || '')}</b><span class="small muted">${esc(U.fmtDateShort(it.report_date))} · ${esc(U.curShiftLabel(it.shift))} ${esc(U.typeLabel(it.inspection_type))}</span></div><small>oleh ${esc(it.fo_name)} (${esc(it.fo_badge)} · Grup ${esc(it.fo_crew || '—')}) · ${esc(it.submitted_at ? U.fmtDateTime(it.submitted_at).split(' · ')[1] : '')}</small></div></div>`).join('')}</div>` : '<div class="empty mt-12">Belum ada riwayat submitted untuk parameter ini.</div>'}
      </div>`);
    bindOverlayClose(sheet);
  }
  function overlaySheet(html) {
    const root = $('#overlay-root'); root.innerHTML = `<div class="scrim open" data-close="backdrop"></div><div class="sheet open" role="dialog" aria-modal="true"><div class="sheet-handle"></div>${html}</div>`;
    return root;
  }
  function overlayModal(html, cb) {
    const root = $('#overlay-root'); root.innerHTML = `<div class="modal-back open" data-close="backdrop"><div class="modal" role="dialog" aria-modal="true">${html}</div></div>`;
    bindOverlayClose(root, cb);
    return root;
  }
  function bindOverlayClose(root, cb) {
    const closeNow = () => { root.innerHTML = ''; if (cb) cb(); };
    root.addEventListener('click', (ev) => {
      if (ev.target.closest('[data-close="1"], [data-close="true"]')) { closeNow(); return; }
      const back = ev.target.closest('.modal-back[data-close], .scrim[data-close]');
      if (back && ev.target === back) closeNow();
    });
    document.addEventListener('keydown', function escClose(e) { if (e.key === 'Escape') { closeNow(); document.removeEventListener('keydown', escClose); } });
  }
  window.Registry = { overlaySheet, overlayModal, bindOverlayClose };

  // ---------- finding per equipment ----------
  function bindEqFindings(root) {
    const scope = root || document;
    $$( '[data-eq-find]', scope).forEach((b) => {
      if (b._eqBound) return; b._eqBound = true;
      b.onclick = () => openEquipmentFindings(b.dataset.eqFind);
    });
  }
  function rerenderFormGrid() {
    const ctx = State.current; if (!ctx) return;
    const counts = computeCounts(ctx.report, ctx.tpl);
    const tw = $('#table-wrap'); if (tw) { tw.innerHTML = renderTable(ctx, counts); bindEqFindings(tw); }
    const cw = $('#cards-wrap'); if (cw) { cw.innerHTML = renderCards(ctx, counts); bindEqFindings(cw); }
    if (typeof window.__formRebindInputs === 'function') window.__formRebindInputs();
  }
  function photoTile(ph, i) {
    const url = U.photoUrl(ph);
    return `<div class="photo-tile"><img src="${esc(url)}" alt="foto" ${U.photoImgAttrs}><button type="button" class="btn btn-ghost btn-sm photo-rm" data-rm-photo="${i}" aria-label="Hapus">${icon('x', 14)}</button></div>`;
  }
  function bindPhotoRemove(root, containerId, getPhotos, redraw) {
    const box = typeof containerId === 'string' ? $('#' + containerId, root) : containerId;
    if (!box) return;
    $$('[data-rm-photo]', box).forEach((b) => {
      b.onclick = (ev) => {
        ev.preventDefault();
        const photos = getPhotos();
        const idx = Number(b.dataset.rmPhoto);
        if (idx >= 0 && idx < photos.length) { photos.splice(idx, 1); redraw(); }
      };
    });
  }
  async function addFindingPhotos(files, draft) {
    for (const file of Array.from(files)) {
      if (draft.photos.length >= 5) { U.toast('Maksimal 5 foto per finding', 'err'); break; }
      try {
        const dataUrl = await U.compressImage(file, 1400, 0.8);
        draft.photos.push({ photo_id: U.uid('PH'), url: dataUrl, data_url: dataUrl, caption: file.name || '', local: true, uploaded_at: new Date().toISOString() });
      } catch (e) { U.toast(e.message, 'err'); }
    }
  }
  function renderFindingEditor(root, draft, onPhotosChange) {
    const photos = (draft.photos || []).map((ph, i) => photoTile(ph, i)).join('');
    const host = $('#fnd-editor', root);
    if (!host) return;
    host.innerHTML = `
      <div class="field"><label>Deskripsi temuan</label><textarea class="input" id="fnd-desc" rows="3" placeholder="Jelaskan kondisi equipment…">${esc(draft.description || '')}</textarea></div>
      <div class="field"><label>Severitas</label><div class="seg" id="fnd-sev">${['LOW', 'MEDIUM', 'HIGH', 'CRITICAL'].map((s) => `<button type="button" class="${(draft.severity || 'MEDIUM') === s ? 'active' : ''}" data-sev="${s}">${s}</button>`).join('')}</div></div>
      <div class="field"><label>Foto temuan (opsional, max 5) — tanggal WITA otomatis di pojok kiri bawah</label>
        <div class="flex gap-8 wrap"><label class="btn btn-soft btn-sm" style="cursor:pointer">${icon('camera', 15)} Kamera<input type="file" id="fnd-file" accept="image/*" capture="environment" hidden></label>
        <label class="btn btn-ghost btn-sm" style="cursor:pointer">Galeri<input type="file" id="fnd-file2" accept="image/*" hidden></label></div>
        <div class="photo-grid mt-8" id="fnd-photos">${photos}</div></div>
      <div class="flex gap-8 mt-12 wrap"><button class="btn btn-gold grow" id="fnd-save">${icon('check')} Simpan Finding</button>
      ${draft.editId ? `<button class="btn btn-danger btn-sm" id="fnd-del">${icon('trash')} Hapus</button>` : ''}
      ${!draft.editId ? '<button class="btn btn-ghost btn-sm" id="fnd-cancel-add">Batal</button>' : ''}</div>`;
    $$('#fnd-sev button', root).forEach((b) => b.onclick = () => { $$('#fnd-sev button', root).forEach((x) => x.classList.remove('active')); b.classList.add('active'); draft.severity = b.dataset.sev; });
    $('#fnd-desc', root).oninput = (e) => { draft.description = e.target.value; };
    const redraw = () => { $('#fnd-photos', root).innerHTML = draft.photos.map((ph, i) => photoTile(ph, i)).join(''); bindPhotoRemove(root, 'fnd-photos', () => draft.photos, redraw); };
    redraw();
    $('#fnd-file', root).onchange = async (e) => { await addFindingPhotos(e.target.files, draft); e.target.value = ''; redraw(); onPhotosChange && onPhotosChange(); };
    $('#fnd-file2', root).onchange = async (e) => { await addFindingPhotos(e.target.files, draft); e.target.value = ''; redraw(); onPhotosChange && onPhotosChange(); };
    return host;
  }
  function openEquipmentFindings(eqKey) {
    const ctx = State.current; if (!ctx) return;
    const g = groupByEqKey(ctx, eqKey); if (!g) return;
    const meta = equipmentMeta(g);
    const report = ctx.report;
    function paintList(root) {
      const list = findingsForEq(eqKey);
      const box = $('#fnd-list', root);
      if (!box) return;
      box.innerHTML = list.length ? list.map((f) => `
        <div class="glass card" style="padding:10px 12px;box-shadow:none;margin-bottom:8px">
          <div class="flex justify-between items-start gap-8 wrap">
            <div><b class="small">${esc(f.description || '')}</b>
            <div class="flex gap-8 mt-4">${U.sevBadge(f.severity)}<span class="mono small muted">${esc(f.ticket_id || '')}</span></div></div>
          </div>
          <div class="small muted mt-4">${esc(U.fmtDateTime(f.found_at))}</div>
          ${(f.photos || []).length ? `<div class="photo-grid mt-8" style="grid-template-columns:repeat(auto-fill,minmax(72px,1fr))">${(f.photos || []).slice(0, 4).map((ph) => { const u = U.photoUrl(ph); return u ? `<div class="photo-tile"><img src="${esc(u)}" alt="foto" ${U.photoImgAttrs}></div>` : ''; }).join('')}</div>` : ''}
          <div class="mt-8 flex gap-8 wrap"><button type="button" class="btn btn-ghost btn-sm" data-fnd-edit="${esc(f.finding_id)}">Edit</button>
          <button type="button" class="btn btn-soft btn-sm" data-nav-ticket="${esc(f.ticket_id)}">Maintenance</button></div>
        </div>`).join('') : '<span class="small muted">Belum ada finding untuk equipment ini.</span>';
      $$('[data-fnd-edit]', box).forEach((b) => b.onclick = () => startEdit(root, b.dataset.fndEdit));
      $$('[data-nav-ticket]', box).forEach((b) => b.onclick = () => { root.innerHTML = ''; App.go('#/ticket/' + b.dataset.navTicket); });
    }
    function blankDraft() { return { severity: 'MEDIUM', photos: [], description: '', editId: null }; }
    let draft = blankDraft();
    let adding = false;
    const root = overlayModal(`
      <div class="flex justify-between items-start gap-12"><div><div class="card-title">${icon('search', 15)} Finding — ${esc(meta.name)}</div>
      <div class="small muted">${esc(meta.label)}${meta.tag ? ' · ' + esc(meta.tag) : ''}</div></div>
      <button class="btn btn-ghost btn-icon" data-close="1">${icon('x')}</button></div>
      <div id="fnd-list" class="mt-12"></div>
      <div id="fnd-add-bar" class="mt-12"></div>
      <div id="fnd-editor" class="mt-12" style="display:none"></div>`);
    Registry.bindOverlayClose(root);
    const addBar = $('#fnd-add-bar', root);
    function refreshAddBar() {
      if (!ctx.canEdit) { addBar.innerHTML = ''; return; }
      if (adding) return;
      addBar.innerHTML = `<button type="button" class="btn btn-gold btn-sm w-full" id="fnd-new">${icon('plus')} Tambah Finding</button>`;
      $('#fnd-new', root).onclick = () => startAdd(root);
    }
    function startAdd(r) {
      if (!ctx.canEdit) return;
      adding = true; draft = blankDraft();
      $('#fnd-editor', r).style.display = '';
      addBar.innerHTML = '';
      renderFindingEditor(r, draft);
      bindSave(r);
    }
    function startEdit(r, fid) {
      const f = (State.findings || []).find((x) => x.finding_id === fid); if (!f) return;
      adding = true; draft = { severity: f.severity || 'MEDIUM', photos: (f.photos || []).slice(), description: f.description || '', editId: fid, finding: f };
      $('#fnd-editor', r).style.display = '';
      addBar.innerHTML = '';
      renderFindingEditor(r, draft);
      bindSave(r);
    }
    function bindSave(r) {
      $('#fnd-save', r).onclick = async () => {
        const desc = ($('#fnd-desc', r).value || '').trim();
        if (!desc) { U.toast('Deskripsi wajib diisi', 'err'); return; }
        try {
          const u = App.state.user;
          if (u && u.role === 'FO') await U.assertFoShiftLive(report.report_date, report.shift);
          if (draft.editId) {
            await Api.findings.update({ finding_id: draft.editId, description: desc, severity: draft.severity, photos: draft.photos });
            U.toast('Finding diperbarui', 'ok');
          } else {
            await Api.findings.create({
              report_id: report.report_id,
              equipment_key: meta.key,
              equipment_name: meta.name,
              param_id: '',
              param_label: 'Equipment: ' + meta.name,
              value_at_finding: '',
              description: desc,
              severity: draft.severity,
              photos: draft.photos,
            });
            U.toast('Finding tersimpan → tiket Maintenance dibuat', 'ok');
          }
          await reloadFindings();
          adding = false; draft = blankDraft();
          $('#fnd-editor', r).style.display = 'none';
          paintList(r); refreshAddBar(); rerenderFormGrid();
        } catch (e) { U.toast(e.message, 'err'); }
      };
      const del = $('#fnd-del', r); if (del) del.onclick = async () => {
        if (!confirm('Hapus finding ini beserta tiket maintenance-nya?')) return;
        try {
          await Api.findings.remove({ finding_id: draft.editId });
          U.toast('Finding dihapus'); await reloadFindings();
          adding = false; $('#fnd-editor', r).style.display = 'none'; paintList(r); refreshAddBar(); rerenderFormGrid();
        } catch (e) { U.toast(e.message, 'err'); }
      };
      const cancel = $('#fnd-cancel-add', r); if (cancel) cancel.onclick = () => { adding = false; $('#fnd-editor', r).style.display = 'none'; refreshAddBar(); };
    }
    paintList(root); refreshAddBar();
  }

  async function reloadFindings() {
    const ctx = State.current; if (!ctx) return;
    try {
      const all = await Api.findings.list({ report_id: ctx.report.report_id });
      State.findings = all.findings || [];
    } catch (e) { State.findings = State.findings || []; }
  }

  window.openPhotoViewer = (url, downloadUrl) => {
    const root = $('#overlay-root');
    const dl = downloadUrl || url;
    const canDl = !!(window.App && App.isCro && App.isCro());
    const dlHtml = canDl ? `<button type="button" class="btn btn-soft btn-sm" id="pv-dl">${U.icon('download', 14)} Unduh</button>` : '';
    root.innerHTML = `<div class="modal-back open" data-close="backdrop" style="z-index:120"><div class="modal" style="max-width:820px;background:#0B1C30;border:1px solid rgba(255,255,255,.15)"><img class="photo-big" src="${esc(url)}" alt="Foto" ${U.photoImgAttrs}><div class="flex justify-end gap-8 mt-12 wrap">${dlHtml}<button class="btn btn-ghost" data-close="1">Tutup</button></div></div></div>`;
    bindOverlayClose(root);
    const dlBtn = $('#pv-dl', root);
    if (dlBtn) dlBtn.onclick = async () => { try { const ok = await U.downloadUrlAsFile(dl, 'foto-inspection.jpg'); U.toast(ok ? 'Unduhan dimulai' : 'Buka tab baru — simpan foto dari sana', ok ? 'ok' : 'err'); } catch (e) { U.toast(e.message || 'Gagal mengunduh', 'err'); } };
  };
})();
