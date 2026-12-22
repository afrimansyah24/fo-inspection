/* AMMAN FO Inspection — API client
   Uses Google Apps Script Web App when FO_CONFIG.API_URL is set, otherwise the
   built-in local demo backend (LocalBackend) so the app runs standalone. */
(function () {
  'use strict';
  const cfg = window.FO_CONFIG || {};
  const API_URL = (cfg.API_URL || '').trim();
  const TOKEN_KEY = 'fo_inspection_token_v1';
  let session = { token: localStorage.getItem(TOKEN_KEY) || '', user: null };

  function isRemote() { return !!API_URL; }

  async function remoteCall(action, payload) {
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
    if (isRemote()) return remoteCall(action, payload);
    if (!window.LocalBackend) throw new Error('Backend lokal tidak tersedia');
    return window.LocalBackend.call(action, payload || {});
  }

  const Api = {
    isRemote,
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
      if (!isRemote()) {
        // local backend reads token from localStorage itself
        const u = window.LocalBackend ? window.LocalBackend.currentUser() : null;
        session.user = u; session.token = u ? (localStorage.getItem(TOKEN_KEY) || 'local') : '';
        return u;
      }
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
    },
    dashboard: { summary: () => call('dashboard.summary', {}) },
    auth: { changePassword: (p) => call('auth.changePassword', p) },
  };

  window.Api = Api;
})();
