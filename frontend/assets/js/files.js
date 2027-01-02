/* Database File — PFD/PID library: explorer list + side preview + fullscreen */
(function () {
  'use strict';
  const { $, $$, esc, icon } = U;
  const MAX_BYTES = 12 * 1024 * 1024;
  const KIND_LABEL = { PFD: 'PFD', PID: 'P&ID', OTHER: 'Lainnya' };
  const st = { sectionId: '', areaCode: '', q: '', kind: '', files: [], sections: [], selectedId: '' };
  const DF_ID = 'db-files';

  function dfFilterFields() {
    const secOpts = [{ v: '', l: 'Semua section' }].concat(
      st.sections.map((s) => ({ v: s.area_id, l: (s.code || s.area_id) + (s.name && s.name !== s.code ? ' — ' + s.name : '') }))
    );
    const areaMap = new Map();
    st.sections.forEach((s) => {
      zonesOf(s).forEach((z) => {
        const c = String(z.code || '').toUpperCase();
        if (!c) return;
        const lbl = c + (z.name && z.name !== z.code ? ' — ' + z.name : '');
        areaMap.set(c, lbl);
      });
    });
    const areaOpts = [{ v: '', l: 'Semua area' }].concat(
      [...areaMap.entries()].sort((a, b) => a[0].localeCompare(b[0])).map(([v, l]) => ({ v, l }))
    );
    return [
      { key: 'sectionId', label: 'Section', type: 'select', empty: '', options: secOpts },
      { key: 'areaCode', label: 'Area plant', type: 'select', empty: '', options: areaOpts },
      {
        key: 'kind',
        label: 'Jenis',
        type: 'segment',
        empty: '',
        options: [{ v: '', l: 'Semua' }, { v: 'PFD', l: 'PFD' }, { v: 'PID', l: 'P&ID' }, { v: 'OTHER', l: 'Lainnya' }],
      },
    ];
  }

  function isAdmin() { return App.isAdmin(); }
  function zonesOf(section) {
    const z = (section && section.plant_areas) || [];
    return z.slice().sort((a, b) => String(a.code || '').localeCompare(String(b.code || '')));
  }
  function curSection() {
    if (!st.sectionId) return null;
    return st.sections.find((s) => s.area_id === st.sectionId) || null;
  }
  function uploadSection() {
    return curSection() || st.sections[0] || null;
  }
  function fmtSize(n) {
    n = Number(n) || 0;
    if (n < 1024) return n + ' B';
    if (n < 1024 * 1024) return (n / 1024).toFixed(0) + ' KB';
    return (n / (1024 * 1024)).toFixed(1) + ' MB';
  }
  function kindBadge(kind) {
    const k = String(kind || 'OTHER').toUpperCase();
    const cls = k === 'PFD' ? 'b-gold' : k === 'PID' ? 'b-progress' : 'b-neutral';
    return `<span class="badge ${cls}">${esc(KIND_LABEL[k] || k)}</span>`;
  }
  function visibleFiles() {
    const q = st.q.trim().toLowerCase();
    return st.files.filter((f) => {
      if (st.sectionId && f.area_id !== st.sectionId) return false;
      if (st.areaCode && String(f.area_code || '').toUpperCase() !== st.areaCode) return false;
      if (st.kind && String(f.kind || '').toUpperCase() !== st.kind) return false;
      if (!q) return true;
      const hay = [f.title, f.area_code, f.section_code, f.kind, f.file_name].join(' ').toLowerCase();
      return hay.indexOf(q) >= 0;
    });
  }

  function readFile(file) {
    return new Promise((resolve, reject) => {
      if (!file) return reject(new Error('Pilih file PDF atau gambar'));
      const mime = String(file.type || '').toLowerCase();
      const ok = mime === 'application/pdf' || /^image\/(jpeg|jpg|png|webp)$/.test(mime);
      if (!ok) return reject(new Error('Hanya PDF, JPG, PNG, atau WEBP'));
      if (file.size > MAX_BYTES) return reject(new Error('Ukuran file maksimal 12 MB'));
      const r = new FileReader();
      r.onload = () => resolve({ data_url: r.result, mime: mime === 'image/jpg' ? 'image/jpeg' : mime, file_name: file.name, size: file.size });
      r.onerror = () => reject(new Error('Gagal membaca file'));
      r.readAsDataURL(file);
    });
  }

  function closeViewer() {
    const el = $('#file-viewer');
    if (el) {
      if (document.fullscreenElement) {
        try { document.exitFullscreen(); } catch (e) {}
      }
      el.remove();
    }
    document.removeEventListener('keydown', onViewerKey);
  }
  function onViewerKey(ev) {
    const el = $('#file-viewer');
    if (!el) return;
    if (ev.key === 'Escape') { ev.preventDefault(); closeViewer(); }
    if (ev.key === 'ArrowRight') { ev.preventDefault(); stepViewer(1); }
    if (ev.key === 'ArrowLeft') { ev.preventDefault(); stepViewer(-1); }
    if (ev.key === 'f' || ev.key === 'F') { ev.preventDefault(); toggleFullscreen(); }
  }
  function stepViewer(dir) {
    const el = $('#file-viewer');
    if (!el) return;
    const list = visibleFiles();
    if (!list.length) return;
    let i = Number(el.dataset.index || 0) + dir;
    if (i < 0) i = list.length - 1;
    if (i >= list.length) i = 0;
    paintViewer(list, i);
  }
  function toggleFullscreen() {
    const el = $('#file-viewer');
    if (!el) return;
    if (!document.fullscreenElement) {
      const fn = el.requestFullscreen || el.webkitRequestFullscreen;
      if (fn) fn.call(el);
    } else {
      try { document.exitFullscreen(); } catch (e) {}
    }
  }
  function paintViewer(list, index) {
    const f = list[index];
    if (!f) return;
    let host = $('#file-viewer');
    if (!host) {
      host = document.createElement('div');
      host.id = 'file-viewer';
      host.className = 'file-viewer';
      host.setAttribute('role', 'dialog');
      host.setAttribute('aria-modal', 'true');
      document.body.appendChild(host);
      document.addEventListener('keydown', onViewerKey);
    }
    host.dataset.index = String(index);
    const isPdf = f.media === 'pdf' || f.mime === 'application/pdf';
    const stage = isPdf
      ? `<iframe title="${esc(f.title)}" src="${esc(f.preview_url)}" allow="fullscreen" referrerpolicy="no-referrer"></iframe>`
      : `<img alt="${esc(f.title)}" src="${esc(f.preview_url || f.thumb_url)}" />`;
    host.innerHTML = `
      <div class="file-viewer-bar">
        <div class="min-w-0 grow">
          <div class="file-viewer-kicker">${esc(f.section_code || '')} · ${esc(f.area_code || '')} · ${esc(KIND_LABEL[f.kind] || f.kind || '')}</div>
          <div class="file-viewer-title">${esc(f.title)}</div>
        </div>
        <span class="small muted">${index + 1} / ${list.length}</span>
        <button type="button" class="btn btn-ghost btn-sm" id="fv-prev" ${list.length < 2 ? 'disabled' : ''}>‹</button>
        <button type="button" class="btn btn-ghost btn-sm" id="fv-next" ${list.length < 2 ? 'disabled' : ''}>›</button>
        <button type="button" class="btn btn-soft btn-sm" id="fv-full">${icon('expand', 16)} Layar penuh</button>
        <button type="button" class="btn btn-ghost btn-icon" id="fv-close" aria-label="Tutup">${icon('x')}</button>
      </div>
      <div class="file-viewer-stage">${stage}</div>`;
    $('#fv-close', host).onclick = closeViewer;
    $('#fv-full', host).onclick = toggleFullscreen;
    $('#fv-prev', host).onclick = () => stepViewer(-1);
    $('#fv-next', host).onclick = () => stepViewer(1);
  }
  function openViewer(fileId) {
    const list = visibleFiles();
    const i = Math.max(0, list.findIndex((x) => x.file_id === fileId));
    paintViewer(list, i);
  }

  function previewStageHtml(f) {
    if (!f || !f.preview_url) {
      return `<div class="file-expl-empty muted small">Pratinjau tidak tersedia.</div>`;
    }
    const isPdf = f.media === 'pdf' || f.mime === 'application/pdf';
    if (isPdf) {
      return `<iframe title="${esc(f.title)}" src="${esc(f.preview_url)}" allow="fullscreen" referrerpolicy="no-referrer"></iframe>`;
    }
    return `<img alt="${esc(f.title)}" src="${esc(f.preview_url || f.thumb_url)}" referrerpolicy="no-referrer" />`;
  }
  function listRowHtml(f, active, admin) {
    const thumb = f.thumb_url
      ? `<img class="file-expl-thumb" src="${esc(f.thumb_url)}" alt="" loading="lazy" referrerpolicy="no-referrer" onerror="this.parentElement.classList.add('no-img')">`
      : '';
    const adminBtns = admin
      ? `<span class="file-expl-actions">
           <button type="button" class="btn btn-ghost btn-icon btn-sm" data-act="f-edit" data-id="${esc(f.file_id)}" title="Ubah">${icon('settings', 14)}</button>
           <button type="button" class="btn btn-ghost btn-icon btn-sm" data-act="f-del" data-id="${esc(f.file_id)}" title="Hapus">${icon('trash', 14)}</button>
         </span>`
      : '';
    return `<div class="file-expl-row ${active ? 'active' : ''}" role="button" tabindex="0" data-act="f-pick" data-id="${esc(f.file_id)}" aria-selected="${active ? 'true' : 'false'}">
      <div class="file-expl-thumb-wrap ${f.thumb_url ? '' : 'no-img'}">${thumb}${kindBadge(f.kind)}</div>
      <div class="file-expl-text min-w-0 grow">
        <div class="file-expl-title">${esc(f.title)}</div>
        <div class="file-expl-meta mono small muted">${esc(f.section_code || '')} · ${esc(f.area_code || '—')} · ${esc(fmtSize(f.size_bytes))}</div>
      </div>
      ${adminBtns}
    </div>`;
  }
  function selectedFile(files) {
    if (!st.selectedId) return null;
    return files.find((f) => f.file_id === st.selectedId) || null;
  }
  function previewPanelInnerHtml(f) {
    return `
        <div class="file-expl-preview-bar">
          <div class="file-expl-head min-w-0 grow">
            <div class="file-expl-head-k">${esc(f.section_code || '')} · ${esc(f.area_code || '')}</div>
            <b class="file-expl-head-t">${esc(f.title)}</b>
          </div>
          <button type="button" class="btn btn-soft btn-sm" data-act="f-open" data-id="${esc(f.file_id)}">${icon('expand', 15)} Layar penuh</button>
          <button type="button" class="btn btn-ghost btn-icon btn-sm file-expl-close" data-act="f-preview-close" aria-label="Tutup pratinjau">${icon('x')}</button>
        </div>
        <div id="df-preview-stage" class="file-expl-stage">${previewStageHtml(f)}</div>
        <div class="file-expl-hint small muted">Klik dua kali baris untuk layar penuh</div>`;
  }
  function explorerHtml(files, admin) {
    const pick = selectedFile(files);
    const list = files.map((f) => listRowHtml(f, pick && f.file_id === pick.file_id, admin)).join('');
    const preview = pick
      ? `<div class="file-expl-preview">${previewPanelInnerHtml(pick)}</div>`
      : '';
    return `<div class="file-explorer glass${pick ? ' has-preview' : ''}">
      <div class="file-expl-list" id="df-file-list">${list || '<div class="empty small" style="padding:16px">Tidak ada file.</div>'}</div>
      ${preview}
    </div>`;
  }

  function uploadPanel(sec) {
    if (!isAdmin() || !sec) return '';
    const zones = zonesOf(sec);
    const opts = zones.map((z) => {
      const c = String(z.code || '').toUpperCase();
      return `<option value="${esc(c)}">${esc(c)}${z.name && z.name !== z.code ? ' — ' + esc(z.name) : ''}</option>`;
    }).join('');
    return `<div class="glass card file-upload">
      <div class="card-title">Unggah ke ${esc(sec.code)}</div>
      <div class="small muted mt-8">PDF atau gambar PFD/P&amp;ID, maksimal 12 MB. FO dan CRO hanya bisa melihat.</div>
      <div class="grid g-2 mt-12">
        <div class="field"><label>Area</label><select class="input" id="df-area">${opts || '<option value="">Tambah area di Kelola Logsheet dulu</option>'}</select></div>
        <div class="field"><label>Jenis</label><select class="input" id="df-kind"><option value="PFD">PFD</option><option value="PID">P&amp;ID</option><option value="OTHER">Lainnya</option></select></div>
      </div>
      <div class="field"><label>Judul</label><input class="input" id="df-title" placeholder="PFD MD01 — Process Flow"></div>
      <label class="file-drop" id="df-drop">
        <input type="file" id="df-file" accept="application/pdf,image/jpeg,image/png,image/webp" hidden>
        <span class="file-drop-ico">${icon('file', 22)}</span>
        <span><b>Pilih PDF atau gambar</b><br><span class="small muted">atau jatuhkan ke sini</span></span>
        <span class="small muted" id="df-fname"></span>
      </label>
      <button type="button" class="btn btn-gold btn-block mt-12" id="df-save" ${zones.length ? '' : 'disabled'}>${icon('plus')} Unggah file</button>
    </div>`;
  }

  function pageHtml() {
    const sec = uploadSection();
    const files = visibleFiles();
    if (st.selectedId && !files.some((f) => f.file_id === st.selectedId)) st.selectedId = '';
    const admin = isAdmin();
    const explorer = files.length ? explorerHtml(files, admin) : `<div class="empty glass">${admin ? 'Belum ada file di filter ini. Unggah PFD atau P&ID di panel kanan.' : 'Belum ada PFD/P&ID untuk filter ini.'}</div>`;
    return `<div class="page-head">
        <div class="grow min-w-0">
          <h1 class="page-title">Database File</h1>
          <div class="page-sub">${admin ? 'Kelola PFD, P&ID, dan gambar per section dan area. Klik baris untuk pratinjau; tombol silang menutup panel.' : 'PFD dan P&ID per section dan area. Klik baris untuk pratinjau; tutup dengan silang; klik dua kali untuk layar penuh.'}</div>
        </div>
      </div>
      <div class="file-lib ${admin ? 'file-lib-admin' : ''}">
        <div class="file-lib-main">
          <div class="glass card">
            <div class="filter-row">
              <input class="input" id="df-q" value="${esc(st.q)}" placeholder="Cari judul atau kode area">
              <span class="small muted">Filter</span>
              ${U.filterCompactBtn(DF_ID, st, dfFilterFields())}
            </div>
          </div>
          <div class="mt-16">${explorer}</div>
        </div>
        ${admin ? `<aside class="file-lib-side">${uploadPanel(sec)}</aside>` : ''}
      </div>`;
  }

  async function load() {
    const data = await Api.files.list({});
    st.files = data.files || [];
    st.sections = (data.sections || []).slice().sort((a, b) => String(a.code || '').localeCompare(String(b.code || '')));
    if (st.sectionId && !st.sections.some((s) => s.area_id === st.sectionId)) st.sectionId = '';
  }

  function openEdit(file) {
    const root = Registry.overlayModal(`<div class="modal-head"><div class="card-title">Ubah file</div><button type="button" class="btn btn-ghost btn-icon" data-close="1">${icon('x')}</button></div>
      <div class="field"><label>Judul</label><input class="input" id="fe-title" value="${esc(file.title)}"></div>
      <div class="field"><label>Jenis</label><select class="input" id="fe-kind">
        <option value="PFD" ${file.kind === 'PFD' ? 'selected' : ''}>PFD</option>
        <option value="PID" ${file.kind === 'PID' ? 'selected' : ''}>P&amp;ID</option>
        <option value="OTHER" ${file.kind === 'OTHER' ? 'selected' : ''}>Lainnya</option>
      </select></div>
      <button type="button" class="btn btn-gold btn-block mt-16" id="fe-save">${icon('check')} Simpan</button>`);
    $('#fe-save', root).onclick = async () => {
      try {
        const title = $('#fe-title', root).value.trim();
        if (!title) throw new Error('Judul wajib');
        await Api.files.update({ file_id: file.file_id, title, kind: $('#fe-kind', root).value });
        root.innerHTML = '';
        U.toast('File diubah', 'ok');
        App.render();
      } catch (e) { U.toast(e.message, 'err'); }
    };
  }

  function bind() {
    U.registerFilterPanel(DF_ID, st, dfFilterFields(), () => App.render());
    U.bindFilterButtons(document, DF_ID);
    const q = $('#df-q');
    if (q) q.oninput = U.debounce(() => { st.q = q.value; App.render(); }, 400);
    const bindPreviewPanel = (root) => {
      if (!root) return;
      const openBtn = $('[data-act="f-open"]', root);
      if (openBtn) openBtn.onclick = () => openViewer(openBtn.dataset.id);
      const closeBtn = $('[data-act="f-preview-close"]', root);
      if (closeBtn) closeBtn.onclick = (ev) => { ev.stopPropagation(); closePreview(); };
    };
    const closePreview = () => {
      st.selectedId = '';
      const explorer = $('.file-explorer');
      if (explorer) {
        explorer.classList.remove('has-preview');
        const prev = $('.file-expl-preview', explorer);
        if (prev) prev.remove();
      }
      $$('.file-expl-row').forEach((r) => {
        r.classList.remove('active');
        r.setAttribute('aria-selected', 'false');
      });
    };
    const pickRow = (id) => {
      st.selectedId = id;
      const files = visibleFiles();
      const f = files.find((x) => x.file_id === id);
      if (!f) return;
      const explorer = $('.file-explorer');
      if (!explorer) return;
      explorer.classList.add('has-preview');
      let prev = $('.file-expl-preview', explorer);
      if (!prev) {
        prev = document.createElement('div');
        prev.className = 'file-expl-preview';
        explorer.appendChild(prev);
      }
      prev.innerHTML = previewPanelInnerHtml(f);
      bindPreviewPanel(prev);
      $$('.file-expl-row').forEach((r) => {
        const on = r.dataset.id === id;
        r.classList.toggle('active', on);
        r.setAttribute('aria-selected', on ? 'true' : 'false');
      });
    };
    $$('[data-act="f-pick"]').forEach((row) => {
      row.onclick = (ev) => {
        if (ev.target.closest('[data-act="f-edit"],[data-act="f-del"]')) return;
        pickRow(row.dataset.id);
      };
      row.ondblclick = (ev) => {
        if (ev.target.closest('[data-act="f-edit"],[data-act="f-del"]')) return;
        openViewer(row.dataset.id);
      };
      row.onkeydown = (ev) => {
        if (ev.key === 'Enter') { ev.preventDefault(); pickRow(row.dataset.id); }
      };
    });
    bindPreviewPanel($('.file-expl-preview'));
    $$('[data-act="f-open"]').forEach((b) => { b.onclick = () => openViewer(b.dataset.id); });
    $$('[data-act="f-edit"]').forEach((b) => {
      b.onclick = (ev) => {
        ev.stopPropagation();
        const f = st.files.find((x) => x.file_id === b.dataset.id);
        if (f) openEdit(f);
      };
    });
    $$('[data-act="f-del"]').forEach((b) => {
      b.onclick = async (ev) => {
        ev.stopPropagation();
        const f = st.files.find((x) => x.file_id === b.dataset.id);
        if (!f) return;
        if (!confirm(`Hapus "${f.title}"? File di Drive ikut dihapus.`)) return;
        try {
          await Api.files.remove(f.file_id);
          U.toast('File dihapus', 'ok');
          App.render();
        } catch (e) { U.toast(e.message, 'err'); }
      };
    });
    const drop = $('#df-drop');
    const input = $('#df-file');
    const fname = $('#df-fname');
    const areaSel = $('#df-area');
    if (drop && input) {
      drop.ondragover = (ev) => { ev.preventDefault(); drop.classList.add('over'); };
      drop.ondragleave = () => drop.classList.remove('over');
      drop.ondrop = (ev) => {
        ev.preventDefault();
        drop.classList.remove('over');
        const file = ev.dataTransfer.files && ev.dataTransfer.files[0];
        if (file) {
          input.files = ev.dataTransfer.files;
          if (fname) fname.textContent = file.name;
        }
      };
      input.onchange = () => {
        const file = input.files && input.files[0];
        if (fname) fname.textContent = file ? file.name : '';
      };
    }
    const save = $('#df-save');
    if (save) save.onclick = async () => {
      try {
        const sec = uploadSection();
        if (!sec) throw new Error('Belum ada section — isi di Kelola Logsheet');
        const area = $('#df-area') && $('#df-area').value;
        if (!area) throw new Error('Pilih area');
        const title = ($('#df-title') && $('#df-title').value.trim()) || '';
        if (!title) throw new Error('Judul wajib');
        const file = input && input.files && input.files[0];
        const packed = await readFile(file);
        save.disabled = true;
        save.textContent = 'Mengunggah…';
        await Api.files.upload({
          area_id: sec.area_id,
          area_code: area,
          title,
          kind: $('#df-kind').value,
          file_name: packed.file_name,
          mime: packed.mime,
          data_url: packed.data_url,
        });
        U.toast('File tersimpan', 'ok');
        App.render();
      } catch (e) { U.toast(e.message, 'err'); }
      finally { if (save) { save.disabled = false; save.innerHTML = `${icon('plus')} Unggah file`; } }
    };
  }

  App.views.files = async () => {
    await load();
    return pageHtml();
  };
  App.afterRender.files = bind;
})();
