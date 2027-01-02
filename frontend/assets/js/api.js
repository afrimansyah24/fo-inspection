/* AMMAN FO Inspection — API client (online-only).
   Semua data disimpan di backend Google Apps Script (FO_CONFIG.API_URL).
   Tidak ada lagi mode demo/localStorage untuk data. */
(function () {
  'use strict';
  const cfg = window.FO_CONFIG || {};
  const API_URL = (cfg.API_URL || '').trim();
  /* Token hanya di memori — tiap buka/reload aplikasi wajib login lagi (lebih aman). */
  let session = { token: '', user: null };

  async function remoteCall(action, payload) {
    if (!API_URL) throw new Error('API backend belum dikonfigurasi (FO_CONFIG.API_URL kosong).');
    // text/plain body avoids CORS preflight problems with Apps Script
    const res = await fetch(API_URL, {
      method: 'POST', redirect: 'follow',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify({ action, token: session.token, payload: payload || {} }),
    });
    const text = await res.text();
    let json;
    try { json = JSON.parse(text); } catch (e) { throw new Error('Respons server tidak valid: ' + text.slice(0, 160)); }
    if (!json.ok) {
      const err = json.error || 'Terjadi kesalahan pada server';
      if (/Aksi tidak dikenal:/i.test(err)
        || /Area wajib \(FSF, FCF, atau GH\)/i.test(err)) {
        throw new Error(err + '. Backend Apps Script masih versi lama — push file apps-script/ terbaru lalu Deploy → Manage deployments → Edit → New version (atau New deployment) di Apps Script.');
      }
      throw new Error(err);
    }
    return json.data;
  }

  const CACHE_TTL = {
    'auth.me': 60000,
    'dashboard.summary': 28000,
    'maintenance.list': 14000,
    'maintenance.get': 15000,
    'shutdown.list': 14000,
    'findings.list': 14000,
    'logsheet.areas.list': 180000,
    'logsheet.manualOptions': 120000,
    'reports.list': 10000,
    'settings.get': 120000,
    'workbook.data': 45000,
    'reports.slotInfo': 8000,
    'files.list': 20000,
  };
  const _cache = new Map();
  const _inflight = new Map();
  let _writeGen = 0;
  function cacheKey(action, payload) { return action + '|' + JSON.stringify(payload || {}); }
  function clone(v) { return v === undefined ? v : JSON.parse(JSON.stringify(v)); }
  function bustCache(prefix) {
    for (const k of [..._cache.keys()]) {
      if (k === prefix || k.startsWith(prefix + '|')) _cache.delete(k);
    }
  }
  function bustAfterWrite(action) {
    _writeGen++;
    if (/^(auth\.login|auth\.logout|auth\.changePassword)$/.test(action)) {
      _cache.clear();
      _inflight.clear();
    }
    if (/^(maintenance|shutdown|findings|reports)\./.test(action)) {
      bustCache('maintenance.list');
      bustCache('maintenance.get');
      bustCache('shutdown.list');
      bustCache('findings.list');
      bustCache('dashboard.summary');
      bustCache('reports.list');
      bustCache('reports.slotInfo');
      bustCache('logsheet.manualOptions');
    }
    if (/^logsheet\./.test(action) && !/\.(list|get|resolve|manualOptions)$/.test(action)) {
      bustCache('logsheet.areas.list');
      bustCache('logsheet.manualOptions');
      bustCache('dashboard.summary');
      bustCache('files.list');
    }
    if (/^files\./.test(action) && !/\.list$/.test(action)) {
      bustCache('files.list');
    }
  }
  // Ambil data baru dari server; request identik yang sedang berjalan digabung (dedup).
  function fetchFresh(action, payload, key) {
    const fk = cacheKey(action, payload);
    if (_inflight.has(fk)) return _inflight.get(fk);
    const gen = _writeGen;
    const p = remoteCall(action, payload).then((data) => {
      if (gen === _writeGen) _cache.set(key, { at: Date.now(), data });
      return data;
    }).finally(() => { if (_inflight.get(fk) === p) _inflight.delete(fk); });
    _inflight.set(fk, p);
    return p;
  }
  async function call(action, payload) {
    payload = payload || {};
    const ttl = CACHE_TTL[action];
    if (!ttl) {
      const data = await remoteCall(action, payload);
      bustAfterWrite(action);
      return data;
    }
    const key = cacheKey(action, payload);
    const hit = _cache.get(key);
    if (hit && Date.now() - hit.at < ttl) return clone(hit.data);
    if (hit) {
      // Stale-while-revalidate: tampilkan data lama seketika, perbarui di latar belakang.
      fetchFresh(action, payload, key).then((fresh) => {
        if (JSON.stringify(fresh) !== JSON.stringify(hit.data)) {
          try { window.dispatchEvent(new CustomEvent('api:refresh', { detail: { action, key } })); } catch (e) {}
        }
      }).catch(() => {});
      return clone(hit.data);
    }
    return clone(await fetchFresh(action, payload, key));
  }
  function invalidateCache(prefix) {
    if (prefix) bustCache(prefix);
    else { _cache.clear(); _inflight.clear(); }
  }

  const Api = {
    isRemote: () => true,
    get user() { return session.user; },
    getConfig() { return cfg; },
    async login(username, password) {
      const data = await call('auth.login', { username, password });
      session.token = data.token; session.user = data.user;
      _cache.clear();
      return data.user;
    },
    logout() {
      try { call('auth.logout', {}); } catch (e) {}
      session.token = ''; session.user = null;
      _cache.clear(); _inflight.clear();
    },
    async refreshMe() {
      if (!session.token) return null;
      try {
        const data = await call('auth.me', {});
        session.user = data.user; return data.user;
      } catch (e) { session.token = ''; session.user = null; localStorage.removeItem(TOKEN_KEY); return null; }
    },
    async restoreSession() {
      return null;
    },
    call,
    invalidateCache,
    peek(action, payload) {
      const hit = _cache.get(cacheKey(action, payload || {}));
      return hit ? clone(hit.data) : undefined;
    },
    // convenience wrappers --------------------------------------------------
    reports: {
      slotInfo: (p) => call('reports.slotInfo', p),
      list: (f) => call('reports.list', f),
      get: (id) => call('reports.get', { report_id: id }),
      create: (p) => call('reports.create', p),
      saveDraft: (p) => call('reports.saveDraft', p),
      submit: (p) => call('reports.submit', p),
      reopen: (p) => call('reports.reopen', p),
      deleteDraft: (p) => call('reports.deleteDraft', p),
      deleteBulk: (p) => call('reports.deleteBulk', p),
      assign: (p) => call('reports.assign', p),
      history: (p) => call('reports.history', p),
      prevRef: (p) => call('reports.prevRef', p),
      forPdf: (p) => call('reports.forPdf', p),
      pdfSpec: (p) => call('reports.pdfSpec', p),
    },
    workbook: {
      data: (p) => call('workbook.data', p),
      applyFilter: (p) => call('workbook.applyFilter', p),
    },
    findings: {
      list: (f) => call('findings.list', f || {}),
      create: (p) => call('findings.create', p),
      update: (p) => call('findings.update', p),
      remove: (p) => call('findings.delete', p),
    },
    maintenance: {
      list: (f) => call('maintenance.list', f || {}),
      get: (id) => call('maintenance.get', { ticket_id: id }),
      update: (p) => call('maintenance.update', p),
      moveToShutdown: (p) => call('maintenance.moveToShutdown', p),
      createManual: (p) => call('maintenance.createManual', p),
    },
    shutdown: {
      list: (f) => call('shutdown.list', f || {}),
      update: (p) => call('shutdown.update', p),
      add: (p) => call('shutdown.add', p),
      createManual: (p) => call('shutdown.createManual', p),
    },
    users: {
      list: () => call('users.list', {}),
      create: (p) => call('users.create', p),
      update: (p) => call('users.update', p),
      resetPassword: (p) => call('users.resetPassword', p),
      remove: (p) => call('users.delete', p),
    },
    shift: { context: () => call('shift.context', {}) },
    dashboard: { summary: () => call('dashboard.summary', {}) },
    inspection: { progress: (p) => call('inspection.progress', p || {}), report: (p) => call('inspection.report', p || {}) },
    settings: {
      get: () => call('settings.get', {}),
      update: (p) => call('settings.update', p),
    },
    cro: { notifications: (p) => call('cro.notifications', p || {}) },
    auth: { changePassword: (p) => call('auth.changePassword', p) },
    files: {
      list: (p) => call('files.list', p || {}),
      upload: (p) => call('files.upload', p),
      update: (p) => call('files.update', p),
      remove: (id) => call('files.delete', { file_id: id }),
    },
    logsheet: {
      areasList: () => call('logsheet.areas.list', {}),
      areasCreate: (p) => call('logsheet.areas.create', p),
      areasUpdate: (p) => call('logsheet.areas.update', p),
      areasDelete: (id) => call('logsheet.areas.delete', { area_id: id }),
      plantAreasDelete: (areaId, code) => call('logsheet.plantAreas.delete', { area_id: areaId, code }),
      equipmentList: (p) => call('logsheet.equipment.list', p || {}),
      equipmentGet: (id) => call('logsheet.equipment.get', { equipment_id: id }),
      equipmentCreate: (p) => call('logsheet.equipment.create', p),
      equipmentUpdate: (p) => call('logsheet.equipment.update', p),
      equipmentDelete: (id) => call('logsheet.equipment.delete', { equipment_id: id }),
      equipmentReorder: (p) => call('logsheet.equipment.reorder', p),
      resolve: (qr) => call('logsheet.resolve', { qr_token: qr }),
      manualOptions: () => call('logsheet.manualOptions', {}),
      seed: () => call('logsheet.seed', {}),
    },
  };

  window.Api = Api;
})();
