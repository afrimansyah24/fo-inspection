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
  function localKey(id) { return 'fo_form_scratch_v1_' + id; }
  function saveScratch(report) {
    try { localStorage.setItem(localKey(report.report_id), JSON.stringify({ values: report.values, notes: report.notes, note_bottom: report.note_bottom, at: Date.now() })); } catch (e) {}
  }
  function clearScratch(id) { try { localStorage.removeItem(localKey(id)); } catch (e) {} }
  function loadScratch(id) { try { const raw = localStorage.getItem(localKey(id)); return raw ? JSON.parse(raw) : null; } catch (e) { return null; } }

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

  // ---------- view ----------
  App.views.form = async (params) => {
    const id = params.id; if (!id) return '<div class="glass card">Parameter laporan tidak lengkap.</div>';
    let data;
    try { data = await Api.reports.get(id); } catch (e) { return `<div class="glass card">${esc(e.message)}</div>`; }
    const report = data.report; const tpl = reportTpl(report);
    if (!tpl) return '<div class="glass card">Template logsheet tidak ditemukan. Hubungi admin.</div>';
    const u = App.state.user;
    const locked = report.status === 'SUBMITTED';
    const canEdit = !locked && (report.mine || u.role === 'SUPERVISOR' || u.role === 'ADMIN');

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
      <div class="glass card" style="padding:0;overflow:hidden" id="form-body">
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
    const found = (report.findings || []).includes(leaf.id) || (State.findingsByLeaf && State.findingsByLeaf[leaf.id + '.' + (type === 'AWAL' ? 'start' : 'end')]);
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
  function findingBtn(leaf, report) {
    const has = (report.findings || []).includes(leaf.id);
    return `<button class="finding-btn ${has ? 'has' : ''}" data-find="${esc(leaf.id)}" title="Catat finding untuk parameter ini">📎${has ? ' Finding' : ' Finding'}</button>`;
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
      html += `<tr class="grp-row"><td class="c-no">${esc(g.no || '')}</td><td colspan="2"><b>${esc(g.equipment || 'General')}</b></td><td colspan="2" class="small muted">${esc(leaves.length)} parameter</td><td colspan="3"></td></tr>`;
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
          <td class="c-note">${noteHtml}<div class="mt-8">${findingBtn(leaf, report)}</div></td>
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
          <div class="pc-foot"><button class="hist" data-hist="${esc(leaf.id)}">${hHas ? `${icon('history', 12)} ${esc(hlabel)}: ${esc(hv)}` : `${icon('history', 12)} Riwayat`}</button>${findingBtn(leaf, report)}</div>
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
      $$('[data-find]').forEach((b) => { if (b._bound) return; b._bound = true; b.onclick = () => openFinding(b.dataset.find); });
      $$('[data-sec-toggle]').forEach((b) => { if (b._bound) return; b._bound = true; b.onclick = () => { const no = b.dataset.secToggle; ctx.expanded[no] = !ctx.expanded[no]; cards.innerHTML = renderCards(State.current, computeCounts(report, tpl)); bindInputs(); }; });
    }
    bindInputs();
    // note bottom
    const nb = $('#note-bottom'); if (nb) nb.addEventListener('input', markDirty);

    $$('[data-act="save"]').forEach((b) => b.onclick = () => saveDraft(false));
    $$('[data-act="submit"]').forEach((b) => b.onclick = () => submitReport());
    $$('[data-act="reopen"]').forEach((b) => b.onclick = async () => { const reason = prompt('Alasan reopen laporan:'); if (reason === null) return; try { await Api.reports.reopen({ report_id: report.report_id, reason }); U.toast('Laporan dibuka kembali'); App.render(); } catch (e) { U.toast(e.message, 'err'); } });
    $$('[data-act="download"]').forEach((b) => b.onclick = async () => { try { await PdfExporter.download([specFromReport(report)]); U.toast('PDF diunduh', 'ok'); } catch (e) { U.toast(e.message, 'err'); } });

    // user changed section pill → save last_section silently
    const secPills = $$('.sec-pill'); secPills.forEach((p) => p.addEventListener('click', () => { if (ctx.canEdit) saveDraft(true); }));

    async function submitReport() {
      if (ctx.dirty) { const ok = await saveDraft(true); if (!ok) return; }
      else if (ctx.canEdit) { await saveDraft(true); }
      const c = computeCounts(report, tpl);
      const msg = c.filled < c.total ? `Masih ada ${c.total - c.filled} parameter yang belum diisi. Tetap submit ${U.typeLabel(report.inspection_type)}?` : `Submit laporan ${report.area} · ${U.typeLabel(report.inspection_type)} sekarang? Setelah submit, laporan terkunci.`;
      if (!confirm(msg)) return;
      try {
        const data = await Api.reports.saveDraft({ report_id: report.report_id, values: report.values, notes: report.notes, note_bottom: report.note_bottom, last_section: report.last_section });
        const res = await Api.reports.submit({ report_id: report.report_id });
        clearScratch(report.report_id); U.toast('Laporan berhasil di-submit', 'ok');
        if (App.invalidateSummary) App.invalidateSummary();
        App.go('#/reports/' + report.report_id);
      } catch (e) { U.toast(e.message, 'err'); }
    }
    // auto-save when leaving
    window.onbeforeunload = () => { if (ctx.dirty && ctx.canEdit) { saveScratch(report); saveDraft(true); } };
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
    const root = $('#overlay-root'); root.innerHTML = `<div class="scrim open" data-close="1"></div><div class="sheet open" role="dialog" aria-modal="true"><div class="sheet-handle"></div>${html}</div>`;
    return root;
  }
  function overlayModal(html, cb) {
    const root = $('#overlay-root'); root.innerHTML = `<div class="modal-back open" data-close="backdrop"><div class="modal" role="dialog" aria-modal="true">${html}</div></div>`;
    bindOverlayClose(root, cb);
    return root;
  }
  function bindOverlayClose(root, cb) {
    const closeNow = () => { root.innerHTML = ''; if (cb) cb(); };
    root.addEventListener('click', (ev) => { if (ev.target.closest('[data-close]')) closeNow(); });
    document.addEventListener('keydown', function escClose(e) { if (e.key === 'Escape') { closeNow(); document.removeEventListener('keydown', escClose); } });
  }
  window.Registry = { overlaySheet, overlayModal, bindOverlayClose };

  // ---------- finding modal ----------
  function openFinding(leafId) {
    const ctx = State.current; if (!ctx) return; const { report, tpl, canEdit } = ctx;
    if (!canEdit) { U.toast('Laporan terkunci — finding tidak dapat diubah', 'err'); return; }
    const p = U.paramIndex(report)[leafId]; if (!p) return; const leaf = p.leaf;
    const existing = (State.findings || []).find((f) => f.finding_id && f._leafId === leafId) || (State.findings || []).find((f) => f.param_id === leafId && f.ticket_id);
    const curVal = valOf(report, leaf, report.inspection_type) || '';
    const f = existing || { description: '', severity: 'MEDIUM', photos: [] };
    const photos = (f.photos || []).map((ph) => photoTile(ph)).join('');
    const root = overlayModal(`
      <div class="flex justify-between items-start gap-12"><div><div class="card-title">${icon('search', 15)} Catat Finding</div><div class="small muted">${esc(U.leafFullLabel(leaf))}</div></div><button class="btn btn-ghost btn-icon" data-close="1">${icon('x')}</button></div>
      <div class="glass card mt-12" style="padding:10px 12px;background:var(--surface-2);box-shadow:none"><div class="small muted">Nilai saat ini (${esc(U.typeLabel(report.inspection_type))})</div><b class="mono">${esc(curVal === '' ? '—' : curVal)} ${esc(leaf.unit || '')}</b></div>
      <div class="field"><label>Deskripsi temuan untuk Maintenance</label><textarea class="input" id="fnd-desc" rows="3" placeholder="Contoh: vibrasi tinggi motor, seal bocor, pressure rendah…">${esc(f.description || '')}</textarea></div>
      <div class="field"><label>Severitas</label><div class="seg" id="fnd-sev">${['LOW', 'MEDIUM', 'HIGH', 'CRITICAL'].map((s) => `<button type="button" class="${ (f.severity || 'MEDIUM') === s ? 'active' : ''}" data-sev="${s}">${s === 'LOW' ? 'Low' : s === 'MEDIUM' ? 'Medium' : s === 'HIGH' ? 'High' : 'Critical'}</button>`).join('')}</div></div>
      <div class="field"><label>Foto (opsional, maks 5)</label>
        <div class="flex gap-8 wrap"><label class="btn btn-soft btn-sm" style="cursor:pointer">${icon('camera', 15)} Ambil Foto<input type="file" id="fnd-file" accept="image/*" capture="environment" multiple hidden></label><label class="btn btn-ghost btn-sm" style="cursor:pointer">Pilih Galeri<input type="file" id="fnd-file2" accept="image/*" multiple hidden></label></div>
        <div class="photo-grid mt-8" id="fnd-photos">${photos}</div></div>
      <div class="flex gap-8 mt-16">${existing ? `<button class="btn btn-danger" id="fnd-del">${icon('trash')} Hapus Finding</button>` : ''}<button class="btn btn-gold grow" id="fnd-save">${icon('check')} Simpan Finding${existing ? '' : ' & Buat Tiket'}</button></div>`);
    State.findingDraft = { leafId, severity: f.severity || 'MEDIUM', photos: (f.photos || []).slice(), finding: existing || null, description: f.description || '' };
    $$('#fnd-sev button').forEach((b) => b.onclick = () => { $$('#fnd-sev button').forEach((x) => x.classList.remove('active')); b.classList.add('active'); State.findingDraft.severity = b.dataset.sev; });
    const addPhotos = async (files) => {
      for (const file of Array.from(files).slice(0, 5 - State.findingDraft.photos.length)) {
        try { const dataUrl = await U.compressImage(file, 1400, 0.8); State.findingDraft.photos.push({ photo_id: U.uid('PH'), url: dataUrl, caption: file.name || '', local: true, uploaded_at: new Date().toISOString() }); } catch (e) { U.toast(e.message, 'err'); }
      }
      $('#fnd-photos').innerHTML = State.findingDraft.photos.map((ph, i) => photoTile(ph, i)).join('');
      bindPhotoRemove(root, 'fnd-photos', () => State.findingDraft.photos, () => { $('#fnd-photos').innerHTML = State.findingDraft.photos.map((ph, i) => photoTile(ph, i)).join(''); });
    };
    $('#fnd-file').onchange = (e) => addPhotos(e.target.files); $('#fnd-file2').onchange = (e) => addPhotos(e.target.files);
    $('#fnd-desc').oninput = (e) => { State.findingDraft.description = e.target.value; };
    $('#fnd-save').onclick = async () => {
      const d = State.findingDraft; const desc = ($('#fnd-desc').value || '').trim();
      if (!desc) { U.toast('Deskripsi finding wajib diisi', 'err'); return; }
      try {
        if (d.finding) { await Api.findings.update({ finding_id: d.finding.finding_id, description: desc, severity: d.severity, photos: d.photos }); U.toast('Finding diperbarui', 'ok'); }
        else { await Api.findings.create({ report_id: report.report_id, param_id: leafId, param_label: U.leafFullLabel(leaf), value_at_finding: String(curVal), description: desc, severity: d.severity, photos: d.photos }); U.toast('Finding tersimpan → tiket Maintenance dibuat', 'ok'); }
        report.findings = report.findings || []; if (!report.findings.includes(leafId)) report.findings.push(leafId);
        root.innerHTML = ''; await reloadFindings(); refreshFindingButtons();
      } catch (e) { U.toast(e.message, 'err'); }
    };
    const delBtn = $('#fnd-del'); if (delBtn) delBtn.onclick = async () => { if (!confirm('Hapus finding ini beserta tiket maintenance-nya?')) return; try { await Api.findings.remove({ finding_id: State.findingDraft.finding.finding_id }); report.findings = (report.findings || []).filter((x) => x !== leafId); U.toast('Finding dihapus'); root.innerHTML = ''; await reloadFindings(); refreshFindingButtons(); } catch (e) { U.toast(e.message, 'err'); } };
    bindOverlayClose(root);
  }
  function photoTile(ph, i) {
    return `<div class="photo-tile" data-photo-preview="${esc(U.photoUrl(ph))}"><img src="${esc(U.photoUrl(ph))}" alt="foto"><button type="button" class="x" data-photo-remove="${i == null ? '' : i}" ${i == null ? 'hidden' : ''}>✕</button></div>`;
  }
  function bindPhotoRemove(root, containerId, getter, rerender) {
    const c = $('#' + containerId); if (!c) return; c.querySelectorAll('[data-photo-preview]').forEach((t) => t.onclick = (ev) => { if (ev.target.closest('[data-photo-remove]')) return; openPhotoViewer(t.dataset.photoPreview); });
    c.querySelectorAll('[data-photo-remove]').forEach((b) => b.onclick = (ev) => { ev.stopPropagation(); const i = Number(b.dataset.photoRemove); getter().splice(i, 1); rerender(); });
  }
  window.openPhotoViewer = (url) => { const root = $('#overlay-root'); root.innerHTML = `<div class="modal-back open" data-close="1" style="z-index:120"><div class="modal" style="max-width:820px;background:#0B1C30;border:1px solid rgba(255,255,255,.15)"><img class="photo-big" src="${esc(url)}" alt="Foto"><div class="flex justify-end mt-12"><button class="btn btn-ghost" data-close="1">Tutup</button></div></div></div>`; bindOverlayClose(root); };

  async function reloadFindings() {
    const ctx = State.current; if (!ctx) return;
    try { const all = await Api.findings.list({}); State.findings = (all.findings || []).filter((f) => f.report_id === ctx.report.report_id); } catch (e) { State.findings = State.findings || []; }
  }
  function refreshFindingButtons() {
    const ctx = State.current; if (!ctx) return; const set = new Set((State.findings || []).map((f) => f._leafId || f.param_id));
    $$('[data-find]').forEach((b) => { b.classList.toggle('has', set.has(b.dataset.find)); });
    $$('[data-leaf-row]').forEach((row) => { if (set.has(row.dataset.leafRow)) row.querySelector('[data-find]')?.classList.add('has'); });
  }
  // reload findings once per form render
  const origAfter = App.afterRender.form;
  App.afterRender.form = function () {
    origAfter();
    const ctx = State.current; if (!ctx) return;
    (async () => {
      await reloadFindings();
      // map finding.param_id → leaf id (findings store param_id = leaf id)
      State.findings.forEach((f) => f._leafId = f.param_id);
      refreshFindingButtons();
    })();
  };
})();
