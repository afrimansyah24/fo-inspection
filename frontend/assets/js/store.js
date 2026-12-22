/* AMMAN FO Inspection — Demo / local backend (localStorage).
   Used automatically when FO_CONFIG.API_URL is empty, so the app runs on
   GitHub Pages without a Google Apps Script deployment. */
(function () {
  'use strict';
  const KEY = 'fo_inspection_db_v1';
  const SESSION_KEY = 'fo_inspection_token_v1';
  const nowIso = () => new Date().toISOString();
  const uid = (p) => `${p}-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`.toUpperCase();

  // tiny inline SVG "photo" placeholder (data URL) so demo photos render offline
  function photoSvg(label, hueA, hueB) {
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 320 240"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${hueA}"/><stop offset="1" stop-color="${hueB}"/></linearGradient></defs><rect width="320" height="240" fill="url(#g)"/><rect x="18" y="120" width="284" height="90" rx="10" fill="rgba(11,28,48,.55)"/><text x="30" y="160" font-family="Arial" font-size="18" fill="#FFE9A8" font-weight="700">${label}</text><text x="30" y="186" font-family="Arial" font-size="12" fill="#DCE6F5">Dokumentasi lapangan (demo)</text></svg>`;
    return 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
  }
  const photo = (label, c1, c2, by, at) => ({ photo_id: uid('PH'), url: photoSvg(label, c1, c2), uploaded_by: by, uploaded_at: at, caption: label });

  function seed() {
    const T = new Date(); const today = U.todayStr(T); const yest = U.addDays(today, -1); const d2 = U.addDays(today, -2);
    const at = (date, h, m) => { const d = U.parseDate(date); d.setHours(h, m || 0, 0, 0); return d.toISOString(); };
    const users = [
      { user_id: 'U-ADMIN', username: 'trial', name: 'Admin Trial', id_badge: 'trial', crew: 'A', role: 'ADMIN', area_pic: ['FSF', 'FCF', 'GH'], password: 'trial', must_change_password: false, active: true },
      { user_id: 'U-SUP', username: 'trial.sup', name: 'Rian Kusuma', id_badge: 'trial.sup', crew: 'A', role: 'SUPERVISOR', area_pic: ['FSF', 'FCF', 'GH'], password: 'trial', must_change_password: false, active: true },
      { user_id: 'U-MNT', username: 'trial.maint', name: 'Budi Santoso', id_badge: 'trial.maint', crew: 'B', role: 'MAINTENANCE', area_pic: [], password: 'trial', must_change_password: false, active: true },
      { user_id: 'U-FO-300', username: '10700300', name: 'Andi Pratama', id_badge: '10700300', crew: 'A', role: 'FO', area_pic: ['FSF', 'FCF'], password: 'trial', must_change_password: false, active: true },
      { user_id: 'U-FO-733', username: '10700733', name: 'Baskoro David Berlian', id_badge: '10700733', crew: 'B', role: 'FO', area_pic: ['GH'], password: 'trial', must_change_password: false, active: true },
      { user_id: 'U-FO-879', username: '10700879', name: 'Syamsul Bahri', id_badge: '10700879', crew: 'C', role: 'FO', area_pic: ['FCF'], password: 'trial', must_change_password: false, active: true },
      { user_id: 'U-FO-801', username: '10700801', name: 'Dimas Rafi Ainnurreza', id_badge: '10700801', crew: 'C', role: 'FO', area_pic: ['FSF'], password: 'trial', must_change_password: false, active: true },
    ];

    // ---------- demo reports (small; real forms are filled in-app) ----------
    const findIdx = (area, n) => {
      const list = (window.FO_TEMPLATES[area] && window.FO_TEMPLATES[area].groups) || [];
      if (!list.length) return null;
      return list[n % list.length];
    };
    function demoLeaf(area, groupN, leafN) {
      const g = findIdx(area, groupN);
      if (!g) return null;
      const leaves = U.leavesOfGroup(g);
      const leaf = leaves[leafN];
      return leaf && leaf.id != null ? leaf : null;
    }
    function setDemoVal(report, area, groupN, leafN, val) {
      const leaf = demoLeaf(area, groupN, leafN);
      if (leaf) report.values[leaf.id] = val;
    }
    function mkReport(o) {
      return Object.assign({
        report_id: uid('RPT'), status: 'SUBMITTED', version: 1, created_at: nowIso(), updated_at: nowIso(),
        submitted_at: nowIso(), values: {}, notes: {}, note_bottom: '', findings: [],
      }, o);
    }
    const foA = users[3], foB = users[4], foC = users[5];
    // yesterday night akhir (FSF, by Andi) → reference for today's day awal
    const r1 = mkReport({
      area: 'FSF', report_date: yest, shift: 'NIGHT', inspection_type: 'AKHIR',
      fo_user_id: foA.user_id, fo_name: foA.name, fo_badge: foA.id_badge, fo_crew: foA.crew,
      created_at: at(yest, 19, 5), updated_at: at(yest, 23, 40), submitted_at: at(yest, 23, 42),
    });
    const g21 = findIdx('FSF', 5);
    setDemoVal(r1, 'FSF', 5, 0, '0.65'); setDemoVal(r1, 'FSF', 5, 1, '78.4'); setDemoVal(r1, 'FSF', 5, 2, '71.2');
    setDemoVal(r1, 'FSF', 5, 3, '68'); setDemoVal(r1, 'FSF', 5, 4, '45'); setDemoVal(r1, 'FSF', 5, 5, 'Normal');
    setDemoVal(r1, 'FSF', 6, 0, 'Normal');
    // FCF yesterday night akhir (by Syamsul)
    const r2 = mkReport({
      area: 'FCF', report_date: yest, shift: 'NIGHT', inspection_type: 'AKHIR',
      fo_user_id: foC.user_id, fo_name: foC.name, fo_badge: foC.id_badge, fo_crew: foC.crew,
      created_at: at(yest, 19, 10), updated_at: at(yest, 23, 10), submitted_at: at(yest, 23, 12),
    });
    setDemoVal(r2, 'FCF', 6, 0, 'Yes');
    // today day awal draft (FSF by Andi, partial)
    const r3 = mkReport({
      area: 'FSF', report_date: today, shift: 'DAY', inspection_type: 'AWAL', status: 'DRAFT',
      fo_user_id: foA.user_id, fo_name: foA.name, fo_badge: foA.id_badge, fo_crew: foA.crew,
      created_at: at(today, 7, 12), updated_at: at(today, 8, 3), submitted_at: null, version: 4,
      values: {},
      notes: {}, last_section: '2', last_group: (g21 && g21.id) || '',
    });
    setDemoVal(r3, 'FSF', 5, 0, '0.66'); setDemoVal(r3, 'FSF', 5, 1, '78.9'); setDemoVal(r3, 'FSF', 5, 2, '72.0');
    // GH yesterday day akhir (by Baskoro) with a finding → maintenance ticket
    const r4 = mkReport({
      area: 'GH', report_date: yest, shift: 'DAY', inspection_type: 'AKHIR',
      fo_user_id: foB.user_id, fo_name: foB.name, fo_badge: foB.id_badge, fo_crew: foB.crew,
      created_at: at(yest, 7, 5), updated_at: at(yest, 18, 50), submitted_at: at(yest, 18, 52),
    });
  const ghLeaf = demoLeaf('GH', 3, 0) || { id: 'demo-param-gh' };
    setDemoVal(r4, 'GH', 3, 0, 'No');

    // ---------- findings + tickets (demo) ----------
    const ph1 = photo('Vibrasi tinggi motor FA1001A', '#6b7f99', '#243447', 'Andi Pratama', at(yest, 22, 10));
    const ph2 = photo('Seal bocor pneumatic bin', '#8a6d3b', '#2f2413', 'Syamsul Bahri', at(yest, 21, 30));
    const ph3 = photo('Update: penggantian seal', '#2f6b4f', '#163527', 'Budi Santoso', at(today, 9, 20));
    const ph4 = photo('Isolation valve lever arm macet', '#6d4a8a', '#2b1d3a', 'Baskoro David Berlian', at(yest, 17, 10));
    const findings = [
      { finding_id: 'FND-0001', report_id: r1.report_id, area: 'FSF', param_id: ghLeaf.id, param_label: 'Combustion air fan (111-PS01-FA1001 A/B) — Discharge pressure', value_at_finding: '0.65', description: 'Vibrasi tinggi motor coupling FA1001A saat beban penuh', severity: 'HIGH', reporter_user_id: foA.user_id, reporter_name: foA.name, reporter_crew: foA.crew, found_at: at(yest, 22, 10), status: 'NEW', ticket_id: 'MT-0001', photos: [ph1] },
      { finding_id: 'FND-0002', report_id: r2.report_id, area: 'FCF', param_id: ghLeaf.id, param_label: 'Pneumatic conveyor (111-UC02-CV1003A/B) — Feed valve sealing pressure', value_at_finding: 'Not Normal', description: 'Kebocoran seal pneumatic bin', severity: 'MEDIUM', reporter_user_id: foC.user_id, reporter_name: foC.name, reporter_crew: foC.crew, found_at: at(yest, 21, 30), status: 'NEW', ticket_id: 'MT-0002', photos: [ph2] },
      { finding_id: 'FND-0003', report_id: r4.report_id, area: 'GH', param_id: ghLeaf.id, param_label: 'Dust crusher (111-UC04-CR1001A~D) — Lubrication pump pressure', value_at_finding: 'No', description: 'Isolation valve lever arm CV1005A macet', severity: 'CRITICAL', reporter_user_id: foB.user_id, reporter_name: foB.name, reporter_crew: foB.crew, found_at: at(yest, 17, 10), status: 'NEW', ticket_id: 'MT-0003', photos: [ph4] },
    ];
    const tickets = [
      { ticket_id: 'MT-0001', finding_id: 'FND-0001', area: 'FSF', title: 'Vibrasi tinggi motor coupling FA1001A saat beban penuh', param_label: findings[0].param_label, reporter_name: foA.name, reporter_crew: foA.crew, severity: 'HIGH', report_date: yest, shift: 'NIGHT', inspection_type: 'AKHIR', status: 'IN_PROGRESS', progress: 70, pic_maintenance: 'Budi Santoso', action_plan: 'Cek alignment & bearing; ganti bearing bila perlu', notes: 'Bearing sudah dipesan', postpone_reason: '', postpone_until: '', cancel_reason: '', latest_photo_id: ph1.photo_id, photos: [ph1], source: 'FO', created_at: at(yest, 22, 12), updated_at: at(today, 9, 0), updated_by: 'Budi Santoso', updates: [
        { update_id: uid('UPD'), at: at(yest, 22, 12), by_name: 'Budi Santoso', old_status: 'OPEN', new_status: 'OPEN', progress: 0, note: 'Tiket dibuat otomatis dari finding FO', photo: null, source: 'system' },
        { update_id: uid('UPD'), at: at(today, 8, 15), by_name: 'Budi Santoso', old_status: 'OPEN', new_status: 'IN_PROGRESS', progress: 70, note: 'Alignment selesai, tes getaran', photo: null, source: 'maintenance' },
      ] },
      { ticket_id: 'MT-0002', finding_id: 'FND-0002', area: 'FCF', title: 'Kebocoran seal pneumatic bin', param_label: findings[1].param_label, reporter_name: foC.name, reporter_crew: foC.crew, severity: 'MEDIUM', report_date: yest, shift: 'NIGHT', inspection_type: 'AKHIR', status: 'DONE', progress: 100, pic_maintenance: 'Budi Santoso', action_plan: 'Ganti seal', notes: 'Selesai', postpone_reason: '', postpone_until: '', cancel_reason: '', latest_photo_id: ph3.photo_id, photos: [ph2, ph3], source: 'FO', created_at: at(yest, 21, 35), updated_at: at(today, 9, 25), updated_by: 'Budi Santoso', updates: [
        { update_id: uid('UPD'), at: at(yest, 21, 35), by_name: 'Budi Santoso', old_status: 'OPEN', new_status: 'OPEN', progress: 0, note: 'Tiket dibuat otomatis dari finding FO', photo: null, source: 'system' },
        { update_id: uid('UPD'), at: at(today, 9, 20), by_name: 'Budi Santoso', old_status: 'IN_PROGRESS', new_status: 'DONE', progress: 100, note: 'Seal diganti, uji tekanan ok', photo: ph3.photo_id, source: 'maintenance' },
      ] },
      { ticket_id: 'MT-0003', finding_id: 'FND-0003', area: 'GH', title: 'Isolation valve lever arm CV1005A macet', param_label: findings[2].param_label, reporter_name: foB.name, reporter_crew: foB.crew, severity: 'CRITICAL', report_date: yest, shift: 'DAY', inspection_type: 'AKHIR', status: 'SHUTDOWN', progress: 40, pic_maintenance: 'Budi Santoso', action_plan: 'Perbaikan saat shutdown', notes: 'Dijadwalkan pada shutdown berikutnya', postpone_reason: '', postpone_until: '', cancel_reason: '', latest_photo_id: ph4.photo_id, photos: [ph4], source: 'FO', created_at: at(yest, 17, 15), updated_at: at(today, 8, 40), updated_by: 'Budi Santoso', updates: [
        { update_id: uid('UPD'), at: at(yest, 17, 15), by_name: 'Budi Santoso', old_status: 'OPEN', new_status: 'OPEN', progress: 0, note: 'Tiket dibuat otomatis dari finding FO', photo: null, source: 'system' },
        { update_id: uid('UPD'), at: at(today, 8, 40), by_name: 'Budi Santoso', old_status: 'IN_PROGRESS', new_status: 'SHUTDOWN', progress: 40, note: 'Masuk antrean shutdown', photo: null, source: 'maintenance' },
      ] },
      { ticket_id: 'MT-0004', finding_id: 'FND-0004', area: 'FSF', title: 'Dome valve sealing air pressure rendah', param_label: 'Dust bin and Dust LIW (WE1002) — Dome Valve sealing Air Pressure', reporter_name: 'Dimas Rafi Ainnurreza', reporter_crew: 'C', severity: 'LOW', report_date: d2, shift: 'DAY', inspection_type: 'AKHIR', status: 'POSTPONED', progress: 20, pic_maintenance: 'Budi Santoso', action_plan: 'Cek regulator', notes: '', postpone_reason: 'Menunggu part regulator', postpone_until: U.addDays(today, 5), cancel_reason: '', latest_photo_id: null, photos: [], source: 'FO', created_at: at(d2, 16, 0), updated_at: at(d2, 17, 0), updated_by: 'Budi Santoso', updates: [
        { update_id: uid('UPD'), at: at(d2, 16, 0), by_name: 'Budi Santoso', old_status: 'OPEN', new_status: 'OPEN', progress: 0, note: 'Tiket dibuat otomatis dari finding FO', photo: null, source: 'system' },
        { update_id: uid('UPD'), at: at(d2, 17, 0), by_name: 'Budi Santoso', old_status: 'OPEN', new_status: 'POSTPONED', progress: 20, note: 'Menunggu part', photo: null, source: 'maintenance' },
      ] },
    ];
    const shutdown = [
      { shutdown_id: 'SHD-0001', ticket_id: 'MT-0003', finding_id: 'FND-0003', title: 'Isolation valve lever arm CV1005A macet', area: 'GH', param_label: 'Dust crusher (111-UC04-CR1001A~D) — Lubrication pump pressure', status: 'IN_PROGRESS', progress: 40, target_date: U.addDays(today, 5), shutdown_window: 'Shutdown #12', pic_maintenance: 'Budi Santoso', latest_photo_id: ph4.photo_id, photos: [ph4], created_at: at(yest, 17, 15), updated_at: at(today, 8, 40), updates: [
        { update_id: uid('UPD'), at: at(today, 8, 40), by_name: 'Budi Santoso', old_status: 'SHUTDOWN', new_status: 'IN_PROGRESS', progress: 40, note: 'Masuk antrean shutdown', photo: null, source: 'maintenance' },
      ] },
    ];
    const db = { version: 1, users, reports: [r1, r2, r3, r4], findings, tickets, shutdown, draft_versions: {}, settings: { shift_day: '07:00–19:00', shift_night: '19:00–07:00', roster: {} }, audit: [] };
    return db;
  }

  let db = null;
  let token = null;
  function load() {
    if (db) return db;
    try { const raw = localStorage.getItem(KEY); if (raw) { db = JSON.parse(raw); return db; } } catch (e) {}
    db = seed(); save(); return db;
  }
  function save() { try { localStorage.setItem(KEY, JSON.stringify(db)); } catch (e) { console.warn('localStorage penuh', e); } }
  function reset() { db = null; localStorage.removeItem(KEY); localStorage.removeItem(SESSION_KEY); load(); }

  // ---- session
  function loginUser() {
    const t = token || localStorage.getItem(SESSION_KEY);
    if (!t) return null;
    const m = /^tok\|([^|]+)\|(\d+)$/.exec(t); if (!m) return null;
    if (Date.now() > Number(m[2])) return null;
    return load().users.find((u) => u.user_id === m[1] && u.active !== false) || null;
  }
  function mkToken(u) { return `tok|${u.user_id}|${Date.now() + 12 * 3600 * 1000}`; }
  function pubUser(u) { const c = Object.assign({}, u); delete c.password; return c; }
  function audit(action, entity, entityId, detail) { db.audit = db.audit || []; db.audit.push({ at: nowIso(), user: (loginUser() || {}).name || 'system', action, entity, entity_id: entityId, detail: detail || '' }); if (db.audit.length > 500) db.audit.splice(0, db.audit.length - 500); }

  // ---- helpers
  function curUser() { const u = loginUser(); if (!u) throw new Error('Sesi berakhir. Silakan login kembali.'); return u; }
  function needRole(...roles) { const u = curUser(); if (!roles.includes(u.role) && u.role !== 'ADMIN') throw new Error('Akses ditolak untuk peran ' + u.role); return u; }
  function slotKey(area, date, shift, type) { return `${area}|${date}|${shift}|${type}`; }
  function tickNum(prefix, list, idField) { let max = 0; for (const x of list) { const m = new RegExp(prefix + '-(\\d+)').exec(x[idField] || ''); if (m) max = Math.max(max, Number(m[1])); } return prefix + '-' + String(max + 1).padStart(4, '0'); }

  const H = {};
  H['auth.login'] = ({ username, password }) => {
    const d = load(); const u = d.users.find((x) => String(x.username).toLowerCase() === String(username || '').trim().toLowerCase());
    if (!u || u.password !== String(password || '')) throw new Error('Username atau password salah');
    if (u.active === false) throw new Error('Akun nonaktif. Hubungi admin.');
    token = mkToken(u); localStorage.setItem(SESSION_KEY, token);
    audit('login', 'user', u.user_id);
    return { token, user: pubUser(u) };
  };
  H['auth.me'] = () => ({ user: pubUser(curUser()) });
  H['auth.logout'] = () => { token = null; localStorage.removeItem(SESSION_KEY); return {}; };
  H['auth.changePassword'] = ({ old_password, new_password }) => {
    const u = curUser(); if (u.password !== String(old_password || '')) throw new Error('Password lama tidak sesuai');
    if (String(new_password || '').length < 4) throw new Error('Password baru minimal 4 karakter');
    u.password = String(new_password); u.must_change_password = false; save(); audit('changePassword', 'user', u.user_id); return { user: pubUser(u) };
  };
  H['users.list'] = () => ({ users: load().users.map(pubUser) });
  H['users.create'] = (p) => { const d = load(); if (d.users.some((u) => String(u.username).toLowerCase() === String(p.username || '').toLowerCase())) throw new Error('Username / ID badge sudah dipakai');
    const u = Object.assign({ user_id: uid('U'), crew: 'A', role: 'FO', area_pic: [], password: 'trial', must_change_password: true, active: true }, p); d.users.push(u); save(); audit('users.create', 'user', u.user_id); return { user: pubUser(u) }; };
  H['users.update'] = (p) => { const d = load(); const u = d.users.find((x) => x.user_id === p.user_id); if (!u) throw new Error('User tidak ditemukan'); Object.assign(u, p); if (p.password) delete u.password; delete u.plain_password; save(); audit('users.update', 'user', u.user_id); return { user: pubUser(u) }; };
  H['users.resetPassword'] = ({ user_id, new_password }) => { const d = load(); const u = d.users.find((x) => x.user_id === user_id); if (!u) throw new Error('User tidak ditemukan'); u.password = new_password || 'trial'; u.must_change_password = true; save(); audit('users.resetPassword', 'user', u.user_id); return { user: pubUser(u) }; };

  H['reports.slotInfo'] = ({ area, date, shift }) => {
    const d = load(); const list = d.reports.filter((r) => r.area === area && r.report_date === date && r.shift === shift);
    const u = curUser();
    const withMeta = (r) => Object.assign({}, r, { mine: r.fo_user_id === u.user_id });
    const res = { awalSubmitted: null, akhirSubmitted: null, awalDraft: null, akhirDraft: null };
    for (const r of list) {
      if (r.status === 'SUBMITTED') { if (r.inspection_type === 'AWAL') res.awalSubmitted = withMeta(r); else res.akhirSubmitted = withMeta(r); }
      else if (r.status === 'DRAFT' || r.status === 'REOPENED') { if (r.inspection_type === 'AWAL') res.awalDraft = withMeta(r); else res.akhirDraft = withMeta(r); }
    }
    return res;
  };
  H['reports.list'] = (f) => {
    const d = load(); const u = curUser(); let list = d.reports.slice();
    f = f || {};
    if (u.role === 'FO' && f.mineOnly) list = list.filter((r) => r.fo_user_id === u.user_id);
    if (f.area) list = list.filter((r) => r.area === f.area);
    if (f.status) list = list.filter((r) => r.status === f.status);
    if (f.shift) list = list.filter((r) => r.shift === f.shift);
    if (f.date) list = list.filter((r) => r.report_date === f.date);
    if (f.q) { const q = String(f.q).toLowerCase(); list = list.filter((r) => [r.area, r.fo_name, r.fo_badge, r.report_date, r.status].join(' ').toLowerCase().includes(q)); }
    list.sort((a, b) => (b.report_date + b.updated_at).localeCompare(a.report_date + a.updated_at));
    return { reports: list.map((r) => { const c = Object.assign({}, r); c.mine = r.fo_user_id === u.user_id; c.values = undefined; return c; }), total: list.length };
  };
  H['reports.get'] = ({ report_id }) => {
    const d = load(); const r = d.reports.find((x) => x.report_id === report_id); if (!r) throw new Error('Laporan tidak ditemukan');
    const u = curUser();
    return { report: Object.assign({}, r, { mine: r.fo_user_id === u.user_id }), versions: (d.draft_versions[report_id] || []).map((v) => ({ version: v.version, saved_at: v.saved_at, saved_by: v.saved_by })) };
  };
  H['reports.saveDraft'] = (p) => {
    const d = load(); const u = curUser(); const r = d.reports.find((x) => x.report_id === p.report_id);
    if (!r) throw new Error('Laporan tidak ditemukan');
    if (r.status === 'SUBMITTED') throw new Error('Laporan sudah submitted dan terkunci');
    if (r.fo_user_id !== u.user_id && u.role !== 'SUPERVISOR' && u.role !== 'ADMIN') throw new Error('Hanya pembuat laporan yang dapat mengedit draft');
    if (p.values) r.values = p.values; if (p.notes) r.notes = p.notes; if (p.note_bottom !== undefined) r.note_bottom = p.note_bottom;
    if (p.last_section !== undefined) r.last_section = p.last_section; if (p.last_group !== undefined) r.last_group = p.last_group;
    r.version = (r.version || 0) + 1; r.updated_at = nowIso();
    d.draft_versions[r.report_id] = d.draft_versions[r.report_id] || [];
    d.draft_versions[r.report_id].push({ version: r.version, saved_at: r.updated_at, saved_by: u.name, values: JSON.parse(JSON.stringify(r.values || {})), notes: JSON.parse(JSON.stringify(r.notes || {})) });
    if (d.draft_versions[r.report_id].length > 20) d.draft_versions[r.report_id].splice(0, d.draft_versions[r.report_id].length - 20);
    save(); return { report: r };
  };
  H['reports.create'] = ({ area, date, shift, inspection_type, values, notes, note_bottom }) => {
    const u = curUser(); const d = load();
    if (u.role === 'FO' && !(u.area_pic || []).includes(area)) throw new Error('Anda bukan PIC untuk area ' + area);
    const existing = d.reports.find((r) => r.slot_key === slotKey(area, date, shift, inspection_type) && r.status === 'SUBMITTED');
    if (existing) throw new Error('Slot ini sudah terisi submitted oleh ' + existing.fo_name);
    let r = d.reports.find((x) => x.slot_key === slotKey(area, date, shift, inspection_type) && x.status !== 'SUBMITTED');
    if (r) { if (r.fo_user_id !== u.user_id && u.role === 'FO') throw new Error('Draft slot ini milik ' + r.fo_name); return { report: r }; }
    r = { report_id: uid('RPT'), area, report_date: date, shift, inspection_type, slot_key: slotKey(area, date, shift, inspection_type), status: 'DRAFT', fo_user_id: u.user_id, fo_name: u.name, fo_badge: u.id_badge, fo_crew: u.crew, values: values || {}, notes: notes || {}, note_bottom: note_bottom || '', version: 0, created_at: nowIso(), updated_at: nowIso(), submitted_at: null, findings: [] };
    d.reports.push(r); save(); audit('reports.create', 'report', r.report_id); return { report: r };
  };
  H['reports.submit'] = ({ report_id }) => {
    const d = load(); const u = curUser(); const r = d.reports.find((x) => x.report_id === report_id); if (!r) throw new Error('Laporan tidak ditemukan');
    if (r.status === 'SUBMITTED') throw new Error('Laporan sudah submitted');
    if (r.fo_user_id !== u.user_id && u.role !== 'SUPERVISOR' && u.role !== 'ADMIN') throw new Error('Hanya pembuat laporan yang dapat submit');
    r.status = 'SUBMITTED'; r.submitted_at = nowIso(); r.updated_at = nowIso(); r.submitted_by = u.name;
    d.draft_versions[r.report_id] = d.draft_versions[r.report_id] || [];
    d.draft_versions[r.report_id].push({ version: (r.version || 0) + 1, saved_at: r.updated_at, saved_by: u.name, values: JSON.parse(JSON.stringify(r.values || {})), notes: JSON.parse(JSON.stringify(r.notes || {})), kind: 'SUBMIT' });
    r.version = (r.version || 0) + 1;
    save(); audit('reports.submit', 'report', r.report_id); return { report: r };
  };
  H['reports.reopen'] = ({ report_id, reason }) => { needRole('SUPERVISOR'); const d = load(); const r = d.reports.find((x) => x.report_id === report_id); if (!r) throw new Error('Laporan tidak ditemukan'); r.status = 'REOPENED'; r.reopen_reason = reason || ''; r.reopened_by = curUser().name; r.updated_at = nowIso(); save(); audit('reports.reopen', 'report', r.report_id, reason); return { report: r }; };
  H['reports.deleteDraft'] = ({ report_id }) => { const d = load(); const u = curUser(); const i = d.reports.findIndex((x) => x.report_id === report_id); if (i < 0) throw new Error('Laporan tidak ditemukan'); const r = d.reports[i]; if (r.status === 'SUBMITTED') throw new Error('Laporan submitted tidak dapat dihapus'); if (r.fo_user_id !== u.user_id && u.role !== 'ADMIN' && u.role !== 'SUPERVISOR') throw new Error('Akses ditolak'); d.reports.splice(i, 1); save(); audit('reports.deleteDraft', 'report', report_id); return {}; };
  H['reports.assign'] = ({ report_id, user_id }) => { needRole('SUPERVISOR'); const d = load(); const r = d.reports.find((x) => x.report_id === report_id); const u = d.users.find((x) => x.user_id === user_id); if (!r || !u) throw new Error('Data tidak ditemukan'); r.fo_user_id = u.user_id; r.fo_name = u.name; r.fo_badge = u.id_badge; r.fo_crew = u.crew; r.updated_at = nowIso(); save(); return { report: r }; };
  H['reports.history'] = ({ area, param_id, before_date, shift, type, limit }) => {
    const d = load(); const u = curUser(); const byShift = {};
    const before = before_date || U.todayStr();
    const list = d.reports.filter((r) => r.area === area && r.status === 'SUBMITTED' && r.values && r.values[param_id] !== undefined && r.values[param_id] !== '' && (r.report_date < before || (r.report_date === before && !(r.shift === shift && r.inspection_type === type))));
    list.sort((a, b) => (b.report_date + (b.shift === 'NIGHT' ? '1' : '0') + (b.inspection_type === 'AKHIR' ? '1' : '0')).localeCompare(a.report_date + (a.shift === 'NIGHT' ? '1' : '0') + (a.inspection_type === 'AKHIR' ? '1' : '0')));
    const items = list.slice(0, limit || 40).map((r) => ({ report_id: r.report_id, report_date: r.report_date, shift: r.shift, inspection_type: r.inspection_type, value: r.values[param_id], fo_name: r.fo_name, fo_badge: r.fo_badge, fo_crew: r.fo_crew, submitted_at: r.submitted_at }));
    return { items };
  };
  H['reports.prevRef'] = ({ area, date, shift }) => {
    // nilai referensi dari shift sebelumnya: DAY → NIGHT (date-1), NIGHT → DAY (date)
    const d = load(); const ref = U.prevShiftRef(date, shift);
    const prev = d.reports.filter((r) => r.area === area && r.report_date === ref.date && r.shift === ref.shift && r.status === 'SUBMITTED');
    const map = {};
    for (const r of prev) for (const [k, v] of Object.entries(r.values || {})) map[k + '|' + r.inspection_type] = v;
    return { ref, reports: prev.map((r) => ({ report_id: r.report_id, shift: r.shift, inspection_type: r.inspection_type, fo_name: r.fo_name, submitted_at: r.submitted_at })), values: map };
  };

  // ---------- findings ----------
  H['findings.list'] = (f) => {
    const d = load(); f = f || {}; let list = d.findings.slice();
    if (f.area) list = list.filter((x) => x.area === f.area);
    if (f.crew) list = list.filter((x) => x.reporter_crew === f.crew);
    if (f.q) { const q = String(f.q).toLowerCase(); list = list.filter((x) => [x.description, x.param_label, x.reporter_name, x.ticket_id, x.area].join(' ').toLowerCase().includes(q)); }
    list.sort((a, b) => (b.found_at || '').localeCompare(a.found_at || ''));
    // attach ticket status
    return { findings: list.map((x) => { const t = d.tickets.find((tt) => tt.ticket_id === x.ticket_id); return Object.assign({}, x, { ticket_status: t ? t.status : null, ticket_progress: t ? t.progress : null }); }) };
  };
  H['findings.create'] = (p) => {
    const u = curUser(); const d = load(); const r = d.reports.find((x) => x.report_id === p.report_id); if (!r) throw new Error('Laporan tidak ditemukan');
    if (r.fo_user_id !== u.user_id && u.role !== 'SUPERVISOR' && u.role !== 'ADMIN') throw new Error('Akses ditolak');
    if (r.status === 'SUBMITTED') throw new Error('Laporan sudah submitted; finding tidak dapat diubah');
    const fid = tickNum('FND', d.findings, 'finding_id'); const tid = tickNum('MT', d.tickets, 'ticket_id');
    const f = { finding_id: fid, report_id: r.report_id, area: r.area, param_id: p.param_id, param_label: p.param_label, value_at_finding: p.value_at_finding || '', description: p.description || '', severity: p.severity || 'MEDIUM', reporter_user_id: u.user_id, reporter_name: u.name, reporter_crew: u.crew, found_at: nowIso(), status: 'NEW', ticket_id: tid, photos: p.photos || [] };
    d.findings.push(f);
    const t = { ticket_id: tid, finding_id: fid, area: r.area, title: f.description || f.param_label, param_label: f.param_label, reporter_name: u.name, reporter_crew: u.crew, severity: f.severity, report_date: r.report_date, shift: r.shift, inspection_type: r.inspection_type, status: 'OPEN', progress: 0, pic_maintenance: '', action_plan: '', notes: '', postpone_reason: '', postpone_until: '', cancel_reason: '', latest_photo_id: (f.photos[f.photos.length - 1] || {}).photo_id || null, photos: f.photos || [], source: 'FO', created_at: nowIso(), updated_at: nowIso(), updated_by: '', updates: [{ update_id: uid('UPD'), at: nowIso(), by_name: u.name, old_status: 'NEW', new_status: 'OPEN', progress: 0, note: 'Tiket dibuat otomatis dari finding FO', photo: null, source: 'system' }] };
    d.tickets.push(t);
    r.findings = r.findings || []; r.findings.push(fid); r.updated_at = nowIso(); save(); audit('findings.create', 'finding', fid); return { finding: f, ticket: t };
  };
  H['findings.update'] = (p) => { const u = curUser(); const d = load(); const f = d.findings.find((x) => x.finding_id === p.finding_id); if (!f) throw new Error('Finding tidak ditemukan'); const r = d.reports.find((x) => x.report_id === f.report_id); if (r && r.status === 'SUBMITTED') throw new Error('Laporan sudah submitted'); if (f.reporter_user_id !== u.user_id && u.role !== 'SUPERVISOR' && u.role !== 'ADMIN') throw new Error('Akses ditolak'); Object.assign(f, { description: p.description, severity: p.severity, photos: p.photos || f.photos }); const t = d.tickets.find((x) => x.ticket_id === f.ticket_id); if (t) { t.title = f.description || t.title; t.severity = f.severity; t.photos = f.photos; t.latest_photo_id = (f.photos[f.photos.length - 1] || {}).photo_id || null; } save(); return { finding: f }; };
  H['findings.delete'] = ({ finding_id }) => { const u = curUser(); const d = load(); const i = d.findings.findIndex((x) => x.finding_id === finding_id); if (i < 0) throw new Error('Finding tidak ditemukan'); const f = d.findings[i]; const r = d.reports.find((x) => x.report_id === f.report_id); if (r && r.status === 'SUBMITTED') throw new Error('Laporan sudah submitted'); if (f.reporter_user_id !== u.user_id && u.role !== 'ADMIN') throw new Error('Akses ditolak'); d.findings.splice(i, 1); d.tickets = d.tickets.filter((t) => t.ticket_id !== f.ticket_id); if (r) r.findings = (r.findings || []).filter((x) => x !== finding_id); save(); return {}; };

  // ---------- maintenance ----------
  H['maintenance.list'] = (f) => { const d = load(); f = f || {}; let list = d.tickets.slice();
    if (f.area) list = list.filter((x) => x.area === f.area); if (f.status) list = list.filter((x) => x.status === f.status);
    if (f.crew) list = list.filter((x) => x.reporter_crew === f.crew); if (f.severity) list = list.filter((x) => x.severity === f.severity);
    if (f.q) { const q = String(f.q).toLowerCase(); list = list.filter((x) => [x.ticket_id, x.title, x.param_label, x.reporter_name, x.area, x.pic_maintenance].join(' ').toLowerCase().includes(q)); }
    list.sort((a, b) => (b.updated_at || '').localeCompare(a.updated_at || '')); return { tickets: list }; };
  H['maintenance.get'] = ({ ticket_id }) => { const d = load(); const t = d.tickets.find((x) => x.ticket_id === ticket_id); if (!t) throw new Error('Tiket tidak ditemukan'); return { ticket: t, finding: d.findings.find((f) => f.finding_id === t.finding_id) || null }; };
  H['maintenance.update'] = (p) => {
    const u = curUser(); if (!['MAINTENANCE', 'ADMIN'].includes(u.role)) throw new Error('Hanya tim Maintenance yang dapat mengupdate tiket');
    const d = load(); const t = d.tickets.find((x) => x.ticket_id === p.ticket_id); if (!t) throw new Error('Tiket tidak ditemukan');
    const old = t.status; const st = p.status || t.status;
    let prog = p.progress !== undefined ? Number(p.progress) : t.progress;
    if (st === 'DONE') prog = 100; if (st === 'OPEN') prog = 0;
    t.status = st; t.progress = Math.max(0, Math.min(100, prog));
    if (p.pic_maintenance !== undefined) t.pic_maintenance = p.pic_maintenance; if (p.action_plan !== undefined) t.action_plan = p.action_plan;
    if (p.notes !== undefined) t.notes = p.notes; if (p.postpone_reason !== undefined) t.postpone_reason = p.postpone_reason; if (p.postpone_until !== undefined) t.postpone_until = p.postpone_until; if (p.cancel_reason !== undefined) t.cancel_reason = p.cancel_reason;
    let photoId = null;
    if (p.photo) { const ph = Object.assign({ photo_id: uid('PH'), uploaded_by: u.name, uploaded_at: nowIso() }, p.photo); t.photos = t.photos || []; t.photos.push(ph); t.latest_photo_id = ph.photo_id; photoId = ph.photo_id; }
    t.updated_at = nowIso(); t.updated_by = u.name;
    t.updates = t.updates || []; t.updates.push({ update_id: uid('UPD'), at: nowIso(), by_name: u.name, old_status: old, new_status: st, progress: t.progress, note: p.note || '', photo: photoId, source: 'maintenance' });
    // sync to shutdown
    let sh = d.shutdown.find((x) => x.ticket_id === t.ticket_id);
    if (st === 'SHUTDOWN') {
      if (!sh) { sh = { shutdown_id: tickNum('SHD', d.shutdown, 'shutdown_id'), ticket_id: t.ticket_id, finding_id: t.finding_id, title: t.title, area: t.area, param_label: t.param_label, status: 'IN_PROGRESS', progress: t.progress, target_date: p.target_date || U.addDays(U.todayStr(), 7), shutdown_window: p.shutdown_window || '', pic_maintenance: t.pic_maintenance, latest_photo_id: t.latest_photo_id, photos: t.photos || [], created_at: nowIso(), updated_at: nowIso(), updates: [] }; d.shutdown.push(sh); }
      else { sh.progress = t.progress; sh.title = t.title; }
      sh.updates.push({ update_id: uid('UPD'), at: nowIso(), by_name: u.name, old_status: 'OPEN', new_status: 'SHUTDOWN', progress: t.progress, note: p.note || 'Dikerjakan saat shutdown', photo: null, source: 'maintenance' });
      sh.status = 'IN_PROGRESS'; sh.updated_at = nowIso();
      if (p.target_date) sh.target_date = p.target_date; if (p.shutdown_window !== undefined) sh.shutdown_window = p.shutdown_window;
    } else if (sh) {
      // moving out of SHUTDOWN → close shutdown item
      sh.status = st === 'DONE' ? 'DONE' : (st === 'POSTPONED' ? 'POSTPONED' : (st === 'CANCELLED' ? 'CANCELLED' : 'IN_PROGRESS'));
      sh.progress = t.progress; sh.updated_at = nowIso();
      sh.updates.push({ update_id: uid('UPD'), at: nowIso(), by_name: u.name, old_status: sh.status, new_status: sh.status, progress: t.progress, note: p.note || 'Status diupdate dari menu Maintenance', photo: photoId, source: 'maintenance' });
      if (photoId) { sh.photos = sh.photos || []; sh.photos.push(t.photos[t.photos.length - 1]); sh.latest_photo_id = photoId; }
    }
    save(); audit('maintenance.update', 'ticket', t.ticket_id, `${old} → ${st}`); return { ticket: t, shutdown: sh || null };
  };

  // ---------- shutdown ----------
  H['shutdown.list'] = (f) => { const d = load(); f = f || {}; let list = d.shutdown.slice(); if (f.area) list = list.filter((x) => x.area === f.area); if (f.status) list = list.filter((x) => x.status === f.status); return { items: list.sort((a, b) => (b.updated_at || '').localeCompare(a.updated_at || '')) }; };
  H['shutdown.update'] = (p) => {
    const u = curUser(); if (!['MAINTENANCE', 'ADMIN'].includes(u.role)) throw new Error('Hanya tim Maintenance yang dapat mengupdate item shutdown');
    const d = load(); const sh = d.shutdown.find((x) => x.shutdown_id === p.shutdown_id); if (!sh) throw new Error('Item shutdown tidak ditemukan');
    const old = sh.status; const st = p.status || sh.status;
    let prog = p.progress !== undefined ? Number(p.progress) : sh.progress; if (st === 'DONE') prog = 100; if (st === 'OPEN') prog = 0;
    sh.status = st; sh.progress = Math.max(0, Math.min(100, prog));
    if (p.target_date !== undefined) sh.target_date = p.target_date; if (p.shutdown_window !== undefined) sh.shutdown_window = p.shutdown_window; if (p.pic_maintenance !== undefined) sh.pic_maintenance = p.pic_maintenance; if (p.notes !== undefined) sh.notes = p.notes;
    let photoId = null; if (p.photo) { const ph = Object.assign({ photo_id: uid('PH'), uploaded_by: u.name, uploaded_at: nowIso() }, p.photo); sh.photos = sh.photos || []; sh.photos.push(ph); sh.latest_photo_id = ph.photo_id; photoId = ph.photo_id; }
    sh.updated_at = nowIso(); sh.updates = sh.updates || []; sh.updates.push({ update_id: uid('UPD'), at: nowIso(), by_name: u.name, old_status: old, new_status: st, progress: sh.progress, note: p.note || '', photo: photoId, source: 'shutdown' });
    // sync back to maintenance ticket
    const t = d.tickets.find((x) => x.ticket_id === sh.ticket_id);
    if (t) {
      const mapBack = { IN_PROGRESS: 'SHUTDOWN', DONE: 'DONE', POSTPONED: 'POSTPONED', CANCELLED: 'CANCELLED' };
      const ns = mapBack[st] || 'SHUTDOWN';
      t.status = ns; t.progress = sh.progress; t.updated_at = nowIso(); t.updated_by = u.name;
      if (photoId) { t.photos = t.photos || []; t.photos.push(sh.photos[sh.photos.length - 1]); t.latest_photo_id = photoId; }
      t.updates = t.updates || []; t.updates.push({ update_id: uid('UPD'), at: nowIso(), by_name: u.name, old_status: 'SHUTDOWN', new_status: ns, progress: sh.progress, note: p.note || 'Update dari menu Shutdown', photo: photoId, source: 'shutdown' });
    }
    save(); audit('shutdown.update', 'shutdown', sh.shutdown_id, `${old} → ${st}`); return { item: sh, ticket: t || null };
  };
  H['shutdown.add'] = (p) => { const u = curUser(); if (!['MAINTENANCE', 'ADMIN'].includes(u.role)) throw new Error('Hanya tim Maintenance'); const d = load(); if (d.shutdown.some((x) => x.ticket_id === p.ticket_id)) throw new Error('Tiket sudah ada di antrean shutdown'); const t = d.tickets.find((x) => x.ticket_id === p.ticket_id); if (!t) throw new Error('Tiket tidak ditemukan'); return H['maintenance.update']({ ticket_id: t.ticket_id, status: 'SHUTDOWN', note: p.note || 'Dikerjakan saat shutdown', target_date: p.target_date, shutdown_window: p.shutdown_window }); };

  H['dashboard.summary'] = () => {
    const d = load(); const u = curUser(); const today = U.todayStr();
    const slots = d.reports.filter((r) => r.report_date === today); const byArea = {};
    for (const a of ['FSF', 'FCF', 'GH']) byArea[a] = { submitted: 0, draft: 0, total: 4 };
    const seen = {};
    for (const r of slots) { if (!byArea[r.area]) continue; if (r.status === 'SUBMITTED') { const k = r.slot_key; if (!seen[k]) { seen[k] = 1; byArea[r.area].submitted++; } } else if (!seen[r.slot_key + 'd']) { seen[r.slot_key + 'd'] = 1; byArea[r.area].draft++; } }
    const tks = d.tickets; const st = { OPEN: 0, IN_PROGRESS: 0, DONE: 0, POSTPONED: 0, CANCELLED: 0, SHUTDOWN: 0 }; tks.forEach((t) => { st[t.status] = (st[t.status] || 0) + 1; });
    const myDrafts = d.reports.filter((r) => r.fo_user_id === u.user_id && (r.status === 'DRAFT' || r.status === 'REOPENED'));
    const myToday = d.reports.filter((r) => r.fo_user_id === u.user_id && r.report_date === today && r.status === 'SUBMITTED');
    return { today, kpi: { todaySubmitted: slots.filter((r) => r.status === 'SUBMITTED').length, todaySlots: 12, drafts: myDrafts.length, openTickets: (st.OPEN || 0) + (st.IN_PROGRESS || 0), shutdown: st.SHUTDOWN || 0, avgShutdownProgress: d.shutdown.length ? Math.round(d.shutdown.reduce((a, x) => a + (x.progress || 0), 0) / d.shutdown.length) : 0, statuses: st, ticketsTotal: tks.length }, byArea, myDrafts, myToday, recent: d.tickets.slice().sort((a, b) => (b.updated_at || '').localeCompare(a.updated_at || '')).slice(0, 4), shutdownItems: d.shutdown };
  };

  // ---- exports
  window.LocalBackend = {
    call(action, payload) {
      const fn = H[action]; if (!fn) return Promise.reject(new Error('Aksi tidak dikenal: ' + action));
      try { const res = fn(payload || {}); save(); return Promise.resolve(res); } catch (e) { return Promise.reject(e); }
    },
    reset, load, isLoggedIn: () => !!loginUser(), currentUser: () => { const u = loginUser(); return u ? pubUser(u) : null; },
    TOKEN_KEY: SESSION_KEY,
  };
})();
