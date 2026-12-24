/* AMMAN FO Inspection — API client (online-only).
   Semua data disimpan di backend Google Apps Script (FO_CONFIG.API_URL).
   Tidak ada lagi mode demo/localStorage untuk data. */
(function () {
  'use strict';
  const cfg = window.FO_CONFIG || {};
  const API_URL = (cfg.API_URL || '').trim();
  const TOKEN_KEY = 'fo_inspection_token_v1';
  let session = { token: localStorage.getItem(TOKEN_KEY) || '', user: null };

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
    if (!json.ok) throw new Error(json.error || 'Terjadi kesalahan pada server');
    return json.data;
  }

  async function call(action, payload) {
    return remoteCall(action, payload || {});
  }

  const Api = {
    isRemote: () => true,
    get user() { return session.user; },
    getConfig() { return cfg; },
    async login(username, password) {
      const data = await call('auth.login', { username, password });
      session.token = data.token; session.user = data.user;
      localStorage.setItem(TOKEN_KEY, data.token);
      return data.user;
    },
    logout() {
      try { call('auth.logout', {}); } catch (e) {}
      session.token = ''; session.user = null; localStorage.removeItem(TOKEN_KEY);
    },
    async refreshMe() {
      if (!session.token) return null;
      try {
        const data = await call('auth.me', {});
        session.user = data.user; return data.user;
      } catch (e) { session.token = ''; session.user = null; localStorage.removeItem(TOKEN_KEY); return null; }
    },
    async restoreSession() {
      if (!session.token) return null;
      return this.refreshMe();
    },
    call,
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
      assign: (p) => call('reports.assign', p),
      history: (p) => call('reports.history', p),
      prevRef: (p) => call('reports.prevRef', p),
      forPdf: (p) => call('reports.forPdf', p),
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
    },
    shutdown: {
      list: (f) => call('shutdown.list', f || {}),
      update: (p) => call('shutdown.update', p),
      add: (p) => call('shutdown.add', p),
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
    auth: { changePassword: (p) => call('auth.changePassword', p) },
    logsheet: {
      areasList: () => call('logsheet.areas.list', {}),
      areasCreate: (p) => call('logsheet.areas.create', p),
      areasUpdate: (p) => call('logsheet.areas.update', p),
      equipmentList: (p) => call('logsheet.equipment.list', p || {}),
      equipmentGet: (id) => call('logsheet.equipment.get', { equipment_id: id }),
      equipmentCreate: (p) => call('logsheet.equipment.create', p),
      equipmentUpdate: (p) => call('logsheet.equipment.update', p),
      resolve: (qr) => call('logsheet.resolve', { qr_token: qr }),
      seed: () => call('logsheet.seed', {}),
    },
  };

  window.Api = Api;
})();
