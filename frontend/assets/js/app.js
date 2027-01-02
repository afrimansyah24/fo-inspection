/* AMMAN FO Inspection — core app: shell, router, login, dashboard, start inspection */
(function () {
  'use strict';
  const { $, $$, h, esc, icon } = U;
  const App = { state: { route: '', params: {}, user: null, summary: null, slot: null, booted: false }, views: {} };
  window.App = App;

  const FO_NAV = [
    { route: 'dashboard', label: 'Beranda', icon: 'home' },
    { route: 'start', label: 'Mulai Inspeksi', icon: 'clipboard' },
    { route: 'reports', label: 'Laporan & Draft', icon: 'file', countKey: 'drafts' },
    { route: 'files', label: 'Database File', icon: 'layers' },
    { route: 'maintenance', label: 'Maintenance', icon: 'wrench', countKey: 'openFindings' },
    { route: 'shutdown', label: 'Shutdown', icon: 'power', countKey: 'shutdown' },
    { route: 'pdf', label: 'Download PDF', icon: 'download' },
  ];
  App.nav = FO_NAV.slice();
  App.tabs = [
    { route: 'dashboard', label: 'Beranda', icon: 'home' },
    { route: 'maintenance', label: 'Maint.', icon: 'wrench' },
    { route: 'start', label: '', icon: 'plus', plus: true },
    { route: 'shutdown', label: 'Shutdown', icon: 'power' },
    { route: 'files', label: 'File', icon: 'layers' },
  ];

  const CRO_NAV = [
    { route: 'dashboard', label: 'Beranda', icon: 'home' },
    { route: 'foInspection', label: 'FO Inspection', icon: 'clipboard' },
    { route: 'files', label: 'Database File', icon: 'layers' },
    { route: 'maintenance', label: 'Maintenance', icon: 'wrench', countKey: 'openFindings' },
    { route: 'shutdown', label: 'Shutdown', icon: 'power', countKey: 'shutdown' },
    { route: 'pdf', label: 'Download PDF', icon: 'download' },
  ];
  const CRO_TABS = [
    { route: 'dashboard', label: 'Beranda', icon: 'home' },
    { route: 'maintenance', label: 'Maint.', icon: 'wrench' },
    { route: 'shutdown', label: 'Shutdown', icon: 'power' },
    { route: 'files', label: 'File', icon: 'layers' },
  ];
  const ADMIN_NAV = [
    { route: 'dashboard', label: 'Beranda', icon: 'home' },
    { route: 'logsheet', label: 'Kelola Logsheet', icon: 'list' },
    { route: 'files', label: 'Database File', icon: 'layers' },
    { route: 'foInspection', label: 'FO Inspection', icon: 'clipboard' },
    { route: 'foAccounts', label: 'Kelola Akun FO', icon: 'user' },
    { route: 'maintenance', label: 'Maintenance', icon: 'wrench' },
    { route: 'shutdown', label: 'Shutdown', icon: 'power' },
    { route: 'pdf', label: 'Download PDF', icon: 'download' },
  ];
  // Admin tidak melakukan inspeksi; hanya lihat maintenance/shutdown + kelola data.
  App.navForRole = (u) => {
    if (!u) return App.nav.slice();
    if (u.role === 'ADMIN') return ADMIN_NAV.slice();
    if (u.role === 'CRO') return CRO_NAV.slice();
    if (u.role === 'FO') return FO_NAV.slice();
    return App.nav.filter((n) => n.route !== 'files');
  };
  App.tabsForRole = (u) => {
    if (u && u.role === 'CRO') return CRO_TABS.slice();
    return App.tabs.slice();
  };

  App.isAdmin = () => App.state.user && App.state.user.role === 'ADMIN';
  App.isCro = () => App.state.user && App.state.user.role === 'CRO';
  App.isFo = () => App.state.user && App.state.user.role === 'FO';
  const ADMIN_ONLY_ROUTES = ['logsheet', 'foAccounts'];
  const INSPECTION_VIEW_ROUTES = ['foInspection'];
  const ADMIN_BLOCKED_ROUTES = ['start', 'form', 'reports', 'findings', 'ticket'];
  const FO_BLOCKED_ROUTES = ['findings'];
  const CRO_BLOCKED_ROUTES = ['start', 'form', 'reports', 'findings'];

  // ---------- routing ----------
  App.parseHash = () => {
    const raw = (location.hash || '#/dashboard').replace(/^#\/?/, '');
    const [path, qs] = raw.split('?');
    const parts = path.split('/').filter(Boolean);
    const params = {}; new URLSearchParams(qs || '').forEach((v, k) => params[k] = v);
    return { route: parts[0] || 'dashboard', sub: parts[1] || '', sub2: parts[2] || '', params };
  };
  App.go = (hash) => { if (location.hash === hash) App.render(); else location.hash = hash; };
  App.routeHash = (r, p, q) => '#/' + r + (p ? '/' + p : '') + (q ? '?' + new URLSearchParams(q).toString() : '');

  App.counts = () => {
    const s = App.state.summary; if (!s) return {};
    return { drafts: s.kpi.drafts, openFindings: s.kpi.openTickets, shutdown: s.kpi.shutdown };
  };

  // ---------- shell ----------
  function userBlock(u) {
    const ini = (u.name || '?').split(' ').map((x) => x[0]).slice(0, 2).join('').toUpperCase();
    return `<div class="user-chip"><span class="avatar">${esc(ini)}</span><div class="grow"><b>${esc(u.name)}</b><small>${esc(u.id_badge)} · ${u.crew ? 'Grup ' + esc(u.crew) : ''} · ${esc(U.roleLabel[u.role] || u.role)}</small></div></div>`;
  }
  function sidebarHtml(route) {
    const c = App.counts(); const u = App.state.user;
    return `<aside class="sidebar glass" style="background:rgba(255,255,255,.66)">
      <div class="brand brand--mark"><img class="brand-logo" src="assets/img/logo-doubleflash-512.png?v=1.5.0" alt="AMMAN"><span>FO Inspection</span></div>
      ${App.navForRole(u).map((n) => `<button class="nav-item ${route === n.route || (route === 'form' && n.route === 'start') ? 'active' : ''}" data-nav="${n.route}">${icon(n.icon)}<span>${n.label}</span>${n.countKey && c[n.countKey] ? `<span class="count ${n.countKey === 'shutdown' ? 'c-purple' : n.countKey === 'drafts' ? 'c-amber' : ''}">${c[n.countKey]}</span>` : ''}</button>`).join('')}
      <div class="nav-spacer"></div>
      ${userBlock(u)}
      <div class="flex items-center justify-between small muted" style="padding:6px 8px 0"><span>Double Flash Smelter</span><span style="color:var(--done);font-weight:700">● Online</span></div>
    </aside>`;
  }
  function bottomTabs(route) {
    const active = route === 'form' ? 'start' : route;
    return App.tabsForRole(App.state.user).map((t) => t.plus
      ? `<button data-nav="${t.route}" aria-label="Mulai Inspeksi"><span class="bt-plus">${icon('plus', 24)}</span></button>`
      : `<button class="${active === t.route ? 'active' : ''}" data-nav="${t.route}">${icon(t.icon, 20)}<span>${t.label}</span></button>`).join('');
  }

  App.mountShell = () => {
    const root = $('#app');
    root.innerHTML = `<div class="shell">${sidebarHtml(App.state.route)}<main class="main" id="main"></main></div>
      <div class="scrim" id="scrim"></div><nav class="drawer" id="drawer" aria-label="Menu"></nav>
      <div id="overlay-root"></div><div class="toast-wrap"></div>`;
    bindShellEvents();
  };
  function openDrawer() {
    const route = App.state.route;
    const d = $('#drawer'); d.innerHTML = `<div class="brand brand--mark"><img class="brand-logo" src="assets/img/logo-doubleflash-512.png?v=1.5.0" alt="AMMAN"><span>FO Inspection</span></div>
      ${App.navForRole(App.state.user).map((n) => `<button class="nav-item ${route === n.route || (route === 'form' && n.route === 'start') ? 'active' : ''}" data-nav="${n.route}">${icon(n.icon)}<span>${n.label}</span></button>`).join('')}
      <div class="nav-spacer"></div>${userBlock(App.state.user)}`;
    d.classList.add('open'); $('#scrim').classList.add('open');
  }
  function closeDrawer() { const d = $('#drawer'); if (d) d.classList.remove('open'); const s = $('#scrim'); if (s) s.classList.remove('open'); }

  function bindShellEvents() {
    document.addEventListener('pointerdown', (ev) => {
      const nav = ev.target.closest('[data-nav]');
      if (nav && App.prefetchRoute) App.prefetchRoute(nav.dataset.nav);
    }, { passive: true });
    document.addEventListener('click', (ev) => {
      const nav = ev.target.closest('[data-nav]');
      if (nav) {
        closeDrawer();
        const dest = nav.dataset.nav;
        updateNavActive(dest === 'form' ? 'start' : dest);
        if (App.prefetchRoute) App.prefetchRoute(dest);
        App.go(App.routeHash(dest));
        return;
      }
      const act = ev.target.closest('[data-act]');
      if (act && act.dataset.act === 'logout') { Api.logout(); location.hash = '#/login'; location.reload(); }
      if (ev.target.id === 'scrim') closeDrawer();
    });
    window.addEventListener('hashchange', () => App.render());
  }

  // ---------- login ----------
  App.renderLogin = () => {
    document.body.innerHTML = '<div id="app" class="app-root" aria-live="polite"></div><div id="overlay-root"></div><div id="toast-root" class="toast-root" aria-live="assertive"></div>';
    const root = $('#app');
    root.innerHTML = `<div class="login-wrap"><div class="login-card">
      <section class="login-left">
        <div class="login-logo-wrap"><img class="login-logo" src="assets/img/logo-doubleflash-512.png?v=1.5.0" alt="Double Flash"></div>
        <div class="login-brand-text">
          <span class="login-org">PT Amman Mineral Industri</span>
          <h1 class="login-title">Field Operator Inspection</h1>
          <span class="login-doubleflash">Double Flash</span>
        </div>
      </section>
      <section class="login-right">
        <div class="login-lang"><div class="seg" id="lg-lang" role="group" aria-label="Bahasa / Language">
          <button type="button" data-lang="id" class="${(window.I18n && I18n.lang) === 'en' ? '' : 'active'}">ID</button>
          <button type="button" data-lang="en" class="${(window.I18n && I18n.lang) === 'en' ? 'active' : ''}">EN</button>
        </div></div>
        <form id="login-form" autocomplete="on">
          <div class="field"><label for="lg-user">Username (ID Badge)</label>
            <input id="lg-user" class="input" name="username" placeholder="ID Badge / username Anda" autocomplete="username" required></div>
          <div class="field"><label for="lg-pass">Password</label>
            <div class="pw-row"><input id="lg-pass" class="input" name="password" type="password" placeholder="Masukkan password" autocomplete="current-password" required>
              <button type="button" class="btn btn-ghost btn-icon" id="toggle-pw" aria-label="Tampilkan password">${icon('search')}</button></div></div>
          <div id="lg-err" class="small" style="color:var(--danger);font-weight:700;margin-top:10px;display:none"></div>
          <button class="btn btn-gold btn-block mt-16" type="submit" style="min-height:50px;border-radius:14px;font-size:15px"><span class="btn-txt">Masuk</span><span class="btn-tail">${icon('chevron', 16)}</span></button>
        </form>
        <div class="login-foot"><span>Sesi berakhir saat tab ditutup</span><span class="mono">v1.6.5</span></div>
      </section></div></div>`;
    $('#toggle-pw').onclick = () => { const i = $('#lg-pass'); i.type = i.type === 'password' ? 'text' : 'password'; };
    $$('#lg-lang button').forEach((b) => b.onclick = () => {
      if (window.I18n) I18n.setLang(b.dataset.lang);
      $$('#lg-lang button').forEach((x) => x.classList.toggle('active', x === b));
    });
    $('#login-form').onsubmit = async (e) => {
      e.preventDefault(); const err = $('#lg-err'); err.style.display = 'none';
      const btn = e.target.querySelector('button[type=submit]'); btn.disabled = true;
      const txtEl = btn.querySelector('.btn-txt');
      if (txtEl) txtEl.textContent = (window.I18n ? I18n.t('Memeriksa…') : 'Memeriksa…');
      try {
        const u = await Api.login($('#lg-user').value.trim(), $('#lg-pass').value);
        App.state.user = u;
        await U.syncShiftContext(true);
        const dest = u.must_change_password ? '#/settings?pw=1' : '#/dashboard';
        App.go(dest);
        await App.boot();
        await App.render();
      } catch (ex) { err.textContent = ex.message || 'Login gagal'; err.style.display = 'block'; }
      btn.disabled = false; if (txtEl) txtEl.textContent = (window.I18n ? I18n.t('Masuk') : 'Masuk');
    };
  };

  // ---------- boot / render ----------
  App.boot = async () => {
    if (!App.state.user) return;
    try { App.state.summary = await Api.dashboard.summary(); } catch (e) { App.state.summary = null; }
    App.state.booted = true;
    if (App.isCro()) App.croPollStart();
  };
  App._croSince = '';
  App.croPollStart = () => {
    if (!App.isCro() || App._croPollTimer) return;
    const tick = async () => {
      if (!App.state.user || !App.isCro()) return;
      try {
        const data = await Api.cro.notifications({ since: App._croSince || '' });
        const list = data.findings || [];
        if (App._croSince && list.length) { U.croPlayNotify(); U.toast('Finding baru: ' + list.length + ' temuan dari FO', 'ok'); }
        const last = list[list.length - 1];
        if (last && last.found_at) App._croSince = last.found_at;
        else if (!App._croSince && data.server_time) App._croSince = data.server_time;
      } catch (e) {}
    };
    tick();
    App._croPollTimer = setInterval(tick, 28000);
  };


  App._renderGen = 0;
  function isSubRoute(route, sub) {
    return route === 'form' || route === 'ticket' || (route === 'reports' && !!sub) || (route === 'shutdown' && !!sub) || (route === 'foInspection' && !!sub);
  }
  function headerToolsHtml() {
    const cur = (window.I18n && I18n.lang) || 'id';
    const onSet = App.state.route === 'settings' ? ' is-on' : '';
    return `<div class="header-tools">
      <div class="seg header-lang" id="hdr-lang" role="group" aria-label="Bahasa / Language">
        <button type="button" data-lang="id" class="${cur === 'en' ? '' : 'active'}">ID</button>
        <button type="button" data-lang="en" class="${cur === 'en' ? 'active' : ''}">EN</button>
      </div>
      <button type="button" class="btn btn-ghost btn-icon${onSet}" data-nav="settings" aria-label="Pengaturan" title="Pengaturan">${icon('settings', 18)}</button>
      <button type="button" class="btn btn-ghost btn-icon" data-act="logout" aria-label="Keluar" title="Keluar">${icon('logout', 18)}</button>
    </div>`;
  }
  function mobileTopHtml(route, isSub) {
    const u = App.state.user;
    const topName = u.name.split(' ')[0];
    const topMeta = u.crew ? `Grup ${esc(u.crew)}` : esc(U.roleLabel[u.role] || u.role);
    const lead = isSub
      ? `<button class="btn btn-ghost btn-icon hdr-back" data-act="back" aria-label="Kembali">${icon('chevron')}</button><div class="hdr-lead grow min-w-0"><b class="mobile-top-title">${esc(App.state.title || 'AMMAN FO Inspection')}</b></div>`
      : `<button class="btn btn-ghost btn-icon hdr-menu" id="btn-drawer" aria-label="Menu">${icon('menu')}</button><img class="brand-logo hdr-logo" src="assets/img/logo-doubleflash-512.png?v=1.5.0" alt="AMMAN"><div class="hdr-lead grow min-w-0"><b class="mobile-top-title">FO Inspection</b><div class="small muted text-ellipsis">${esc(topName)} · ${topMeta}</div></div>`;
    return `<div class="app-header mobile-top">${lead}${headerToolsHtml()}</div>`;
  }
  function pageSkeleton() {
    return `<div class="page-skeleton" aria-hidden="true"><div class="sk-line skeleton"></div><div class="sk-block skeleton"></div><div class="sk-line skeleton" style="width:42%;max-width:200px"></div><div class="sk-block skeleton" style="height:88px"></div></div>`;
  }
  function mainScrollEl(main) {
    const m = main || $('#main');
    return (m && m.querySelector('.page-body')) || m;
  }
  function scrollMainTop(main) {
    const el = mainScrollEl(main);
    if (el) el.scrollTop = 0;
    else window.scrollTo(0, 0);
  }
  function wireMainChrome(main, route, sub, keepScroll) {
    const isSub = isSubRoute(route, sub);
    let bt = $('#bottom-tabs');
    if (!bt) { bt = h('<nav class="bottom-tabs" id="bottom-tabs"></nav>'); document.body.appendChild(bt); }
    bt.innerHTML = bottomTabs(route);
    bt.classList.toggle('has-plus', App.tabsForRole(App.state.user).some((t) => t.plus));
    updateNavActive(route);
    bt.style.display = (isSub || App.isAdmin()) ? 'none' : '';
    main.classList.toggle('has-bottom-tabs', !(isSub || App.isAdmin()));
    const db = $('#btn-drawer'); if (db) db.onclick = openDrawer;
    const back = main.querySelector('[data-act="back"]');
    if (back) back.onclick = () => (history.length > 1 ? history.back() : App.go('#/dashboard'));
    $$('#hdr-lang button', main).forEach((b) => {
      b.onclick = () => {
        if (window.I18n) I18n.setLang(b.dataset.lang);
        $$('#hdr-lang button', main).forEach((x) => x.classList.toggle('active', x === b));
        App.render();
      };
    });
    if (!keepScroll) scrollMainTop(main);
  }
  // Route yang datanya sudah tersedia di cache → render langsung tanpa skeleton.
  App.isRouteWarm = (route, sub) => {
    if (sub) return false;
    if (route === 'maintenance') return !!(Api.peek && Api.peek('maintenance.list', {}) && Api.peek('logsheet.areas.list', {}));
    if (route === 'shutdown') return !!(Api.peek && Api.peek('shutdown.list', {}) && Api.peek('logsheet.areas.list', {}));
    if (route === 'dashboard' || route === 'dashboardAdmin' || route === 'dashboardCro') return !!(App.state.summary || (Api.peek && Api.peek('dashboard.summary', {})));
    if (route === 'reports') return !!(Api.peek && Api.peek('reports.list', { mineOnly: false }));
    if (route === 'foInspection') return !!(Api.peek && Api.peek('inspection.progress', { date: U.shiftWorkDate(), shift: U.currentShift() }));
    if (route === 'files') return !!(Api.peek && Api.peek('files.list', {}));
    return false;
  };
  App.prefetchRoute = (route) => {
    if (!route || !App.state.user) return;
    const safe = (p) => p.catch(() => {});
    if (route === 'maintenance') {
      safe(Api.logsheet.areasList());
      safe(Api.logsheet.manualOptions());
      safe(Api.maintenance.list({}));
      safe(Api.shutdown.list({}));
    } else if (route === 'shutdown') {
      safe(Api.logsheet.areasList());
      safe(Api.logsheet.manualOptions());
      safe(Api.shutdown.list({}));
    } else if (route === 'dashboard' || route === 'start') {
      safe(Api.dashboard.summary());
    } else if (route === 'reports') {
      safe(Api.reports.list({ mineOnly: false }));
    } else if (route === 'files') {
      safe(Api.files.list({}));
      safe(Api.logsheet.areasList());
    } else if (route === 'foInspection') {
      safe(Api.inspection.progress({ date: U.shiftWorkDate(), shift: U.currentShift() }));
    }
  };
  function paintShellEarly(route, sub) {
    const main = $('#main');
    if (!main) return;
    const isSub = isSubRoute(route, sub);
    main.innerHTML = `${mobileTopHtml(route, isSub)}<div class="page-body">${pageSkeleton()}</div>`;
    wireMainChrome(main, route, sub);
  }
  function runAfterRender(route, sub, params) {
    if (route === 'shutdown' && sub && App.afterRender.shutdownItem) App.afterRender.shutdownItem();
    else if (App.afterRender[route]) App.afterRender[route](params);
  }
  App.paintMain = async (route, sub, params, gen, opts) => {
    opts = opts || {};
    const isSub = isSubRoute(route, sub);
    let html = '';
    const page = sub ? (route + '.' + sub) : route;
    if (route === 'form') html = await App.views.form(params);
    else if (route === 'ticket') html = await App.views.ticket(sub);
    else if (route === 'shutdown' && sub) html = await App.views.shutdownItem(sub);
    else if (route === 'reports' && sub) html = await App.views.reportDetail(sub);
    else if (route === 'foInspection' && sub) html = await App.views.foInspectionDetail(sub);
    else if (App.views[page]) html = await App.views[page](params);
    else if (App.views[route]) html = await App.views[route](params);
    else html = `<div class="glass card">Halaman tidak ditemukan.</div>`;
    if (gen !== App._renderGen) return;
    const main = $('#main');
    if (!main) return;
    const body = $('.page-body', main);
    const scrollEl = mainScrollEl(main);
    const scrollY = scrollEl ? scrollEl.scrollTop : window.scrollY;
    if (body) body.innerHTML = html;
    else main.innerHTML = `${mobileTopHtml(route, isSub)}<div class="page-body">${html}</div>`;
    wireMainChrome(main, route, sub, !!opts.keepScroll);
    if (opts.keepScroll) {
      const el = mainScrollEl(main);
      if (el) el.scrollTop = scrollY;
      else window.scrollTo(0, scrollY);
    }
    runAfterRender(route, sub, params);
  };

  App.render = async () => {
    const { route, sub, sub2, params } = App.parseHash();
    App.state.route = route; App.state.params = params; App.state.sub = sub; App.state.sub2 = sub2;
    if (route === 'login' || !App.state.user) {
      App.renderLogin();
      return;
    }
    if (INSPECTION_VIEW_ROUTES.indexOf(route) >= 0 && !App.isAdmin() && !App.isCro()) {
      U.toast('Menu ini hanya untuk admin / CRO.', 'err');
      App.go('#/dashboard');
      return;
    }
    if (route === 'files' && !App.isAdmin() && !App.isCro() && !App.isFo()) {
      U.toast('Database File hanya untuk FO, CRO, dan admin.', 'err');
      App.go('#/dashboard');
      return;
    }
        if (ADMIN_ONLY_ROUTES.indexOf(route) >= 0 && !App.isAdmin()) {
      U.toast('Menu ini hanya untuk admin.', 'err');
      App.go('#/dashboard');
      return;
    }
    if (ADMIN_BLOCKED_ROUTES.indexOf(route) >= 0 && App.isAdmin()) {
      U.toast('Akun admin tidak mengerjakan inspeksi. Gunakan menu Kelola Logsheet / Kelola Akun FO.', 'err');
      App.go('#/dashboard');
      return;
    }

    if (FO_BLOCKED_ROUTES.indexOf(route) >= 0 && App.isFo()) {
      U.toast('Temuan FO tampil di menu Maintenance.', 'ok');
      App.go('#/maintenance');
      return;
    }
    if (CRO_BLOCKED_ROUTES.indexOf(route) >= 0 && App.isCro()) {
      U.toast('Akun CRO tidak melakukan inspeksi. Gunakan menu Maintenance & Finding.', 'err');
      App.go('#/dashboard');
      return;
    }
    if (App.isAdmin() && route === 'shutdown' && sub) {
      U.toast('Admin hanya dapat melihat daftar shutdown. Detail & edit hanya untuk FO Maintenance.', 'err');
      App.go('#/shutdown');
      return;
    }
    if (!$('#main')) App.mountShell();
    const gen = ++App._renderGen;
    updateNavActive(route);
    if (!App.isRouteWarm(route, sub)) paintShellEarly(route, sub);
    const main = $('#main');
    const dashRoutes = ['dashboard', 'reports', 'findings', 'maintenance', 'shutdown'];
    void App.refreshSummary(dashRoutes.indexOf(route) >= 0).then(() => {
      if (gen !== App._renderGen) return;
      updateNavActive(App.state.route);
      App.refreshSidebarCounts();
    });
    try { await App.paintMain(route, sub, params, gen); }
    catch (e) {
      if (gen !== App._renderGen) return;
      main.innerHTML = `<div class="mobile-top"></div><div class="page-body"><div class="glass card">Gagal memuat halaman: ${esc(e.message || 'error')}</div></div>`;
    }
  };
  // Render ulang senyap setelah data latar belakang (stale-while-revalidate) berubah.
  let _softTimer = null;
  function scheduleSoftRender() {
    clearTimeout(_softTimer);
    _softTimer = setTimeout(() => {
      if (!App.state.user || App.state.route === 'login') return;
      if (document.querySelector('.modal-back.open')) return;
      if (document.querySelector('#overlay-root .modal-back.open, #overlay-root .modal')) return;
      const ae = document.activeElement;
      if (ae && /^(INPUT|TEXTAREA|SELECT)$/.test(ae.tagName)) return;
      const { route, sub, params } = App.parseHash();
      if (route !== App.state.route || sub !== App.state.sub) return;
      if (isSubRoute(route, sub)) return;
      const summary = Api.peek && Api.peek('dashboard.summary', {});
      if (summary) App.state.summary = summary;
      const gen = ++App._renderGen;
      App.paintMain(route, sub, params, gen, { keepScroll: true }).catch(() => {});
    }, 250);
  }
  window.addEventListener('api:refresh', scheduleSoftRender);
  App.afterRender = {};
  // PENTING: jangan pernah menimpa App.views dari app.js — app.js dimuat lebih dulu,
  // sedangkan view (dashboard/start/...) didaftarkan oleh file lain setelahnya.
  // (Sebelumnya `App.views = {}` di sini mengosongkan pendaftaran view dan memicu
  //  "Halaman tidak ditemukan" pada klik navigasi.)

  App._summaryAt = 0;
  App.refreshSummary = async (force) => {
    const stale = !App.state.summary || (Date.now() - App._summaryAt) > 42000;
    if (!force && !stale) return App.state.summary;
    try {
      App.state.summary = await Api.dashboard.summary();
      App._summaryAt = Date.now();
      App.refreshSidebarCounts();
    } catch (e) { /* keep cache */ }
    return App.state.summary;
  };
  App.invalidateSummary = () => { App._summaryAt = 0; if (Api.invalidateCache) Api.invalidateCache(); };
  function updateNavActive(route) {
    const activeTab = route === 'form' ? 'start' : route;
    $$('.sidebar .nav-item').forEach((btn) => {
      const r = btn.dataset.nav;
      btn.classList.toggle('active', route === r || (route === 'form' && r === 'start'));
    });
    const bt = $('#bottom-tabs');
    if (bt) {
      $$('#bottom-tabs button[data-nav]').forEach((btn) => {
        if (btn.querySelector('.bt-plus')) return;
        btn.classList.toggle('active', btn.dataset.nav === activeTab);
      });
    }
  }
  App.refreshSidebarCounts = () => {
    const c = App.counts();
    const nav = App.navForRole(App.state.user);
    $$('.sidebar .nav-item').forEach((btn) => {
      const n = nav.find((x) => x.route === btn.dataset.nav);
      if (!n || !n.countKey) return;
      let badge = btn.querySelector('.count');
      const val = c[n.countKey] || 0;
      if (!val) { if (badge) badge.remove(); return; }
      if (!badge) { badge = document.createElement('span'); btn.appendChild(badge); }
      badge.className = 'count ' + (n.countKey === 'shutdown' ? 'c-purple' : n.countKey === 'drafts' ? 'c-amber' : '');
      badge.textContent = val;
    });
  };

  // ---------- dashboard ----------

  function shutdownStats(items) {
    const list = items || [];
    const by = { IN_PROGRESS: 0, DONE: 0, POSTPONED: 0, CANCELLED: 0 };
    list.forEach((x) => { const k = x.status || 'IN_PROGRESS'; by[k] = (by[k] || 0) + 1; });
    const avg = list.length ? Math.round(list.reduce((a, x) => a + (x.progress || 0), 0) / list.length) : 0;
    return { by, total: list.length, avg };
  }
  function dashKpiMini(label, val, col) {
    return `<div class="glass kpi" style="min-height:86px;padding:12px"><div class="k-top"><span class="small">${esc(label)}</span></div><div class="k-val" style="font-size:22px;color:${col}">${val}</div></div>`;
  }
  function siteAreaMonitorCards(s) {
    const keys = Object.keys(s.byArea || {}).sort((a, b) => a.localeCompare(b));
    const list = keys.length ? keys : ['FSF', 'FCF', 'GH'];
    return list.map((a) => {
      const b = s.byArea[a] || { submitted: 0, draft: 0, total: 4 };
      const total = b.total || 4;
      const pctArea = total ? Math.min(100, Math.round((b.submitted / total) * 100)) : 0;
      const label = U.areaName[a] || a;
      const done = b.submitted >= total;
      return `<div class="area-card ${done ? 'active' : ''}">
        <span class="area-ico">${esc(a.length <= 4 ? a : a.slice(0, 3))}</span>
        <div class="grow"><b style="font-family:var(--font-head);font-size:14px">${esc(label)}</b>
          <div class="small muted">${b.submitted || 0}/${total} slot submitted hari ini · ${b.draft || 0} draft aktif</div>
          <div class="flex gap-8 mt-8 wrap items-center">${U.progress(pctArea)}<span class="small mono">${pctArea}%</span></div>
        </div></div>`;
    }).join('');
  }
  function dashMaintShutdownPanels(s, darkBg) {
    const c = s.kpi || {};
    const st = c.statuses || {};
    const sh = shutdownStats(s.shutdownItems);
    const shAvg = c.avgShutdownProgress != null ? c.avgShutdownProgress : sh.avg;
    const subMuted = darkBg ? 'color:#B9C7DB' : '';
    const cardCls = darkBg
      ? 'glass card" style="background:var(--inverse);color:#EAF1FF;border-color:rgba(255,255,255,.12)'
      : 'glass card';
    const progTrack = darkBg ? 'rgba(255,255,255,.14)' : 'var(--surface-3)';
    const pl = (label, val, pct, cls) => {
      const p = Math.max(0, Math.min(100, Number(pct) || 0));
      return `<div><div class="flex justify-between small"><span>${esc(label)} (${esc(val)})</span><b class="mono">${p}%</b></div><div class="progress ${cls}" style="margin-top:6px;background:${progTrack}"><i style="width:${p}%"></i></div></div>`;
    };
    return `<div class="${cardCls}">
      <div class="card-head"><b class="grow min-w-0" style="font-family:var(--font-head)">Progres Maintenance</b><span class="small" style="${subMuted}">${c.ticketsTotal || 0} tiket total</span></div>
      <div class="mt-12" style="display:flex;flex-direction:column;gap:12px">
        ${pl('Open', `${st.OPEN || 0} Tiket`, avgProgress(s.recent, 'OPEN'), 'p-blue')}
        ${pl('In Progress', `${st.IN_PROGRESS || 0} Tiket`, avgProgress(s.recent, 'IN_PROGRESS'), 'p-blue')}
        ${pl('Selesai', `${st.DONE || 0} Tiket`, st.DONE ? 100 : 0, 'p-green')}
        ${pl('Shutdown / Postponed', `${(st.SHUTDOWN || 0) + (st.POSTPONED || 0)} Tiket`, avgProgress(s.recent, 'SHUTDOWN') || avgProgress(s.recent, 'POSTPONED'), 'p-purple')}
      </div>
      <div class="card-head mt-20"><b class="grow min-w-0" style="font-family:var(--font-head)">Progres Shutdown</b><span class="small" style="${subMuted}">${sh.total} item antrian</span></div>
      <div class="mt-12" style="display:flex;flex-direction:column;gap:12px">
        ${pl('Aktif / In Progress', `${sh.by.IN_PROGRESS || 0} Item`, shAvg, 'p-purple')}
        ${pl('Postponed', `${sh.by.POSTPONED || 0} Item`, avgProgress(s.shutdownItems, 'POSTPONED'), 'p-blue')}
        ${pl('Selesai', `${sh.by.DONE || 0} Item`, sh.by.DONE ? 100 : 0, 'p-green')}
        ${pl('Rata-rata progres queue', `${sh.total} Item`, shAvg, 'p-purple')}
      </div>
    </div>`;
  }

  App.views.dashboardAdmin = async () => {
    const s = App.state.summary || await Api.dashboard.summary();
    const c = s.kpi || {};
    const st = c.statuses || {};
    const shift = U.currentShift();
    const today = U.shiftWorkDate();
    const pct = c.todaySlots ? Math.round(c.todaySubmitted / c.todaySlots * 100) : 0;
    const recent = (s.recent || []).map((tk) => ticketMini(tk)).join('') || '<div class="empty">Belum ada tiket.</div>';
    return `<div class="page-head"><div class="grow min-w-0"><h1 class="page-title">Beranda</h1><div class="page-sub">Pantau kepatuhan inspeksi hari ini, progres maintenance & shutdown seluruh site.</div></div>
      <div class="page-head-actions"><span class="badge b-soft">${icon('clock', 13)} ${esc(U.curShiftLabel(shift))} · ${esc(U.SHIFT[shift].hours)}</span><button class="btn btn-soft btn-sm" data-nav="pdf">${icon('pdf')} PDF</button></div></div>
      <div class="glass card dash-hero">
        <div><div class="flex gap-8 wrap"><span class="badge b-soft badge-dot">Site-wide · FSF · FCF · GH</span></div>
          <div class="mt-12 flex gap-16 items-center wrap"><div><div style="font-family:var(--font-head);font-weight:800;font-size:22px">${esc(today && U.fmtDate(today))}</div><div class="small muted">${icon('clock', 12)} Shift ${esc(U.curShiftLabel(shift))} · ${esc(U.SHIFT[shift].hours)} WITA</div></div>
          <div class="flex gap-16"><div><div class="small muted">Laporan Hari Ini</div><b class="mono" style="font-size:20px">${c.todaySubmitted || 0}<span class="muted">/${c.todaySlots || 0}</span></b></div>
          <div><div class="small muted">Kepatuhan Shift</div><div class="flex items-center gap-8"><b class="mono" style="font-size:20px">${pct}%</b>${U.progress(pct)}</div></div></div></div></div>
        <div class="glass card" style="background:var(--surface-2);box-shadow:none"><div class="small muted">Tiket Maintenance</div><div class="flex items-center gap-12 mt-8"><b class="mono" style="font-size:20px">${c.ticketsOpen || 0}</b><div class="small">belum selesai · <span class="muted">selesai ${c.ticketsDone || 0} / total ${c.ticketsTotal || 0}</span></div></div></div>
      </div>
      <div class="grid g-4 kpi-grid">
        ${kpiCard('Laporan Hari Ini', `${c.todaySubmitted || 0} / ${c.todaySlots || 0} Slot`, 'FSF · FCF · GH', 'check', 'green')}
        ${kpiCard('Tiket Aktif', `${c.ticketsOpen || 0} Open`, `Selesai ${c.ticketsDone || 0} · Total ${c.ticketsTotal || 0}`, 'wrench', 'red')}
        ${kpiCard('Maintenance Status', `${(st.OPEN || 0) + (st.IN_PROGRESS || 0)} Proses`, `Done ${st.DONE || 0} · Postponed ${st.POSTPONED || 0}`, 'activity', '')}
        ${kpiCard('Item Shutdown', `${c.shutdown || 0} Item`, `Rata-rata ${c.avgShutdownProgress || 0}% progres`, 'power', 'purple')}
      </div>
      <div class="grid g-4 kpi-grid logsheet-kpi mt-8">${dashKpiMini('Open', st.OPEN || 0, 'var(--open)')}${dashKpiMini('In Progress', st.IN_PROGRESS || 0, 'var(--progress)')}${dashKpiMini('Selesai', st.DONE || 0, 'var(--done)')}${dashKpiMini('Shutdown tiket', st.SHUTDOWN || 0, 'var(--shutdown)')}</div>
      <div class="dash-mid" id="dash-mid">
        <div class="glass card"><div class="card-head"><div class="grow min-w-0"><div class="card-title">Status Inspeksi per Area</div><div class="small muted">Slot submitted & draft aktif — hari ini.</div></div><button class="btn btn-soft btn-sm" data-nav="pdf">${icon('pdf', 14)} Laporan PDF</button></div>
          <div class="flex gap-12 mt-12" style="flex-direction:column">${siteAreaMonitorCards(s)}</div></div>
        ${dashMaintShutdownPanels(s, true)}
      </div>
      <div class="glass card"><div class="card-head"><div class="card-title">Tiket Maintenance Terbaru</div><div class="flex gap-8 wrap"><button class="btn btn-soft btn-sm" data-nav="maintenance">${icon('wrench')} Maintenance</button><button class="btn btn-soft btn-sm" data-nav="shutdown">${icon('power')} Shutdown</button></div></div>
        <div class="grid g-3 mt-12">${recent}</div></div>`;
  };

  App.views.dashboardCro = async () => {
    const u = App.state.user;
    const s = App.state.summary || await Api.dashboard.summary();
    const hour = new Date().getHours();
    const greet = hour < 11 ? 'Selamat Pagi' : hour < 15 ? 'Selamat Siang' : hour < 19 ? 'Selamat Sore' : 'Selamat Malam';
    const c = s.kpi || {};
    const st = c.statuses || {};
    const shift = U.currentShift();
    const today = U.shiftWorkDate();
    const pct = c.todaySlots ? Math.round(c.todaySubmitted / c.todaySlots * 100) : 0;
    const recent = (s.recent || []).map((tk) => ticketMini(tk)).join('') || '<div class="empty">Belum ada tiket maintenance.</div>';
    return `<div class="page-head"><div class="grow min-w-0"><h1 class="page-title">${greet}, ${esc(u.name.split(' ')[0])}</h1><div class="page-sub">Semua temuan FO masuk Maintenance. Isi nomor SAP di tiket; pantau progres maintenance & shutdown di bawah.</div></div>
      <div class="page-head-actions"><span class="badge b-soft">${icon('clock', 13)} CRO</span></div></div>
      <div class="glass card dash-hero">
        <div class="flex gap-16 items-center wrap justify-between"><div><div style="font-family:var(--font-head);font-weight:800;font-size:22px">${esc(today && U.fmtDate(today))}</div><div class="small muted">Shift ${esc(U.curShiftLabel(shift))} · Kepatuhan inspeksi ${pct}%</div></div>
        <div><div class="small muted">Tiket belum selesai</div><b class="mono" style="font-size:22px;color:var(--open)">${c.ticketsOpen || 0}</b></div>
        <div><div class="small muted">Selesai / Total</div><b class="mono" style="font-size:22px">${c.ticketsDone || 0}<span class="muted"> / ${c.ticketsTotal || 0}</span></b></div></div>
      </div>
      <div class="grid g-4 kpi-grid">
        ${kpiCard('Belum selesai', `${c.ticketsOpen || 0} Tiket`, 'Open + In Progress + Shutdown', 'wrench', 'red')}
        ${kpiCard('Selesai', `${c.ticketsDone || 0} Tiket`, 'Status DONE', 'check', 'green')}
        ${kpiCard('Open / Proses', `${st.OPEN || 0} · ${st.IN_PROGRESS || 0}`, `Postponed ${st.POSTPONED || 0}`, 'activity', '')}
        ${kpiCard('Shutdown Queue', `${c.shutdown || 0} Item`, `Rata-rata ${c.avgShutdownProgress || 0}%`, 'power', 'purple')}
      </div>
      <div class="grid g-4 kpi-grid logsheet-kpi mt-8">${dashKpiMini('Open', st.OPEN || 0, 'var(--open)')}${dashKpiMini('In Progress', st.IN_PROGRESS || 0, 'var(--progress)')}${dashKpiMini('Done', st.DONE || 0, 'var(--done)')}${dashKpiMini('Cancelled', st.CANCELLED || 0, 'inherit')}</div>
      <div class="dash-mid">${dashMaintShutdownPanels(s, true)}</div>
      <div class="glass card"><div class="card-head"><div class="card-title">Tiket terbaru</div><div class="flex gap-8 wrap"><button class="btn btn-soft btn-sm" data-nav="maintenance">Maintenance</button><button class="btn btn-soft btn-sm" data-nav="shutdown">Shutdown</button></div></div>
        <div class="stack-col mt-12">${recent}</div></div>`;
  };
  App.views.dashboard = async () => {
    if (App.isAdmin() || App.isCro() || App.isFo()) return App.views.dashboardAdmin();
    if (false && App.isCro()) return App.views.dashboardCro();
    const u = App.state.user; const s = App.state.summary || await Api.dashboard.summary();
    const hour = new Date().getHours(); const greet = hour < 11 ? 'Selamat Pagi' : hour < 15 ? 'Selamat Siang' : hour < 19 ? 'Selamat Sore' : 'Selamat Malam';
    const c = s.kpi; const shift = U.currentShift(); const today = U.shiftWorkDate();
    const st = c.statuses || {};
    const picAreas = (u.area_pic && u.area_pic.length) ? u.area_pic : ['FSF', 'FCF', 'GH'];
    const areaCards = picAreas.map((a) => {
      const b = s.byArea[a] || { submitted: 0, draft: 0 };
      const drafts = (s.myDrafts || []).filter((r) => r.area === a);
      const draft = drafts[0];
      const draftBtns = drafts.slice(0, 3).map((d) => `<button class="btn btn-gold btn-sm" data-act="open-report" data-id="${esc(d.report_id)}">${esc(d.equipment_name || d.area)} · ${esc(U.typeLabel(d.inspection_type))}</button>`).join(' ');
      return `<div class="area-card ${draft ? 'active' : ''}">
        <span class="area-ico">${a === 'GH' ? 'GH' : a}</span>
        <div class="grow"><b style="font-family:var(--font-head);font-size:14px">${esc(U.areaName[a] || a)}</b>
          <div class="small muted">${b.submitted}/4 slot submitted · ${b.draft} draft aktif</div>
          <div class="flex gap-8 mt-8 wrap">${draft ? draftBtns : b.submitted >= 4 ? '<span class="badge b-done">Slot hari ini lengkap</span>' : `<span class="small muted">Pindai QR di lokasi untuk mulai inspeksi baru</span><button class="btn btn-soft btn-sm" data-nav="start">${icon('search', 14)} Scan QR</button>`}</div>
        </div></div>`;
    }).join('');
    const recent = (s.recent || []).map((t) => ticketMini(t)).join('') || '<div class="empty">Belum ada tiket maintenance.</div>';
    const pct = c.todaySlots ? Math.round(c.todaySubmitted / c.todaySlots * 100) : 0;
    const myDraft = (s.myDrafts || [])[0];
    const tasks = [];
    if (myDraft) tasks.push(`<div class="glass card" style="padding:12px"><div class="flex gap-8 items-center"><span class="badge b-gold">${esc(myDraft.area)}</span><div class="grow"><b class="small">Lanjutkan Draft — ${esc(U.typeLabel(myDraft.inspection_type))} ${esc(U.curShiftLabel(myDraft.shift))}</b><div class="small muted">terakhir ${esc(U.fmtDateTime(myDraft.updated_at))}</div></div></div><button class="btn btn-gold btn-sm btn-block mt-8" data-act="open-report" data-id="${esc(myDraft.report_id)}">Lanjutkan Draft</button></div>`);
    else tasks.push(`<div class="glass card" style="padding:12px"><b class="small">Belum ada draft aktif</b><div class="small muted">Mulai inspeksi ${U.curShiftLabel(shift)} — Awal atau Akhir Shift.</div></div>`);
    const roster = (s.roster || []).slice(0, 3);
    return `<div class="page-head">
        <div class="grow min-w-0"><h1 class="page-title">${greet}, ${esc(u.name.split(' ')[0])}</h1><div class="page-sub">Mulai inspeksi dengan <b>memindai barcode/QR</b> di area atau peralatan. Nilai handover <b>${esc(shift === 'DAY' ? 'Night Akhir' : 'Day Akhir')}</b> tampil di form setelah scan.</div></div>
        <div class="page-head-actions"><span class="badge b-soft">${icon('clock', 13)} ${esc(U.curShiftLabel(shift))} · ${esc(U.SHIFT[shift].hours)}</span><button class="btn btn-gold btn-sm" data-nav="start">${icon('plus')} Mulai</button></div>
      </div>
      <div class="glass card dash-hero">
        <div><div class="flex gap-8 wrap"><span class="badge b-soft badge-dot">PIC Area: ${esc((u.area_pic || []).map((a) => a).join(', ') || '—')} · Grup ${esc(u.crew || '—')}</span></div>
          <div class="mt-12 flex gap-16 items-center wrap"><div><div style="font-family:var(--font-head);font-weight:800;font-size:22px">${esc(today && U.fmtDate(today))}</div><div class="small muted">${icon('clock', 12)} Shift ${esc(U.curShiftLabel(shift))} · ${esc(U.SHIFT[shift].hours)} WITA</div></div>
          <div class="flex gap-16"><div><div class="small muted">Laporan Hari Ini</div><b class="mono" style="font-size:20px">${c.todaySubmitted}<span class="muted">/${c.todaySlots}</span></b></div>
          <div><div class="small muted">Kepatuhan Shift</div><div class="flex items-center gap-8"><b class="mono" style="font-size:20px">${pct}%</b>${U.progress(pct)}</div></div></div></div></div>
        <div class="glass card" style="background:var(--surface-2);box-shadow:none"><div class="small muted">Kepatuhan Shift</div><div class="flex items-center gap-12 mt-8"><div class="badge b-gold" style="font-size:18px;padding:10px 16px">${pct}%</div><div class="small">${c.todaySubmitted}/${c.todaySlots} slot terisi hari ini<br><span class="muted">Draft tersimpan otomatis</span></div></div></div>
      </div>
      <div class="grid g-4 kpi-grid">
        ${kpiCard('Laporan Hari Ini', `${c.todaySubmitted} / ${c.todaySlots} Slot`, 'FSF · FCF · GH', 'check', 'green')}
        ${kpiCard('Draft Menunggu', `${c.drafts} Draft`, myDraft ? `${myDraft.area} ${U.typeLabel(myDraft.inspection_type)}` : 'Tidak ada draft', 'file', '')}
        ${kpiCard('Tiket Maintenance', `${c.ticketsTotal || 0} Total`, `Selesai ${c.ticketsDone || 0} · Aktif ${c.ticketsOpen || 0}`, 'wrench', 'red')}
        ${kpiCard('Item Shutdown', `${c.shutdown} Item`, `Rata-rata ${c.avgShutdownProgress}% progres`, 'power', 'purple')}
      </div>
      <div class="dash-mid" id="dash-mid">
        <div class="glass card"><div class="card-head"><div class="grow min-w-0"><div class="card-title">Status Area PIC Anda</div><div class="small muted">Lanjutkan draft yang ada, atau buka <b>Mulai Inspeksi</b> untuk scan QR.</div></div><button class="btn btn-soft btn-sm" data-nav="pdf">${icon('pdf', 14)} PDF</button></div>
          <div class="flex gap-12 mt-12" style="flex-direction:column">${areaCards}</div></div>
        <div style="display:flex;flex-direction:column;gap:12px">
        ${dashMaintShutdownPanels(s, true)}
          <div class="glass card" style="background:rgba(255,255,255,.08);border-color:rgba(255,255,255,.12);color:#EAF1FF"><div class="small" style="color:#B9C7DB">Laporan Gabungan (9 Hal.)</div><div class="flex items-center justify-between mt-8"><b class="small">FSF + FCF + GH · Format Asli</b><button class="btn btn-gold btn-sm" data-nav="pdf">${icon('download', 14)} Unduh</button></div></div>
          <div class="small" style="color:#FFE9A8;padding:0 4px">Catatan Handover (${shift === 'DAY' ? 'Night Akhir' : 'Day Akhir'}) — nilai referensi tiap parameter tampil di kolom riwayat form.</div>
        </div>
      </div>
      <div class="glass card"><div class="card-head"><div class="card-title">Finding & Tiket Maintenance Terbaru</div><button class="btn btn-soft btn-sm" data-nav="maintenance">Lihat Semua</button></div>
        <div class="grid g-3 mt-12">${recent}</div></div>
      `;
  };
  App.picName = (area) => {
    // PIC name is derived from the roster-ish info in summary; fallback known names
    const s = App.state.summary || {}; if (s.picByArea && s.picByArea[area]) return s.picByArea[area];
    return { FSF: 'Andi P.', FCF: 'Syamsul B.', GH: 'Baskoro D.' }[area] || '';
  };
  function avgProgress(list, status) { const a = (list || []).filter((x) => x.status === status); if (!a.length) return 0; return Math.round(a.reduce((s, x) => s + (x.progress || 0), 0) / a.length); }
  function kpiCard(title, val, sub, ic, cls) {
    return `<div class="glass kpi"><div class="k-top"><span>${esc(title)}</span><span class="k-ico">${icon(ic)}</span></div><div class="k-val">${esc(val)}</div><div class="k-sub ${cls || ''}">${esc(sub)}</div></div>`;
  }
  function progLine(label, val, pct, cls) {
    return `<div><div class="flex justify-between small"><span>${esc(label)} (${esc(val)})</span><b class="mono">${pct}%</b></div><div class="progress ${cls}" style="margin-top:6px;background:rgba(255,255,255,.14)"><i style="width:${pct}%"></i></div></div>`;
  }
  function ticketMini(t) {
    const pc = U.progressClass(t.status);
    return `<div class="glass card" style="padding:12px;cursor:pointer" data-act="open-ticket" data-id="${esc(t.ticket_id)}">
      <div class="flex justify-between items-start gap-8"><span class="mono small muted">${esc(t.ticket_id)}</span>${U.statusBadge(t.status)}</div>
      <b class="small" style="display:block;margin-top:6px;font-family:var(--font-head)">${esc(t.title)}</b>
      <div class="small muted">${esc(t.area)} · ${esc(t.severity)} · Pelapor: ${esc(t.reporter_name)} (Grup ${esc(t.reporter_crew)})</div>
      <div class="mt-8">${U.progressRow(t.progress || 0, pc)}</div></div>`;
  }

  // dashboard actions
  App.afterRender.dashboard = () => {
    $$('[data-act="open-report"]').forEach((el) => el.addEventListener('click', (e) => { e.stopPropagation(); App.openReport(el.dataset.id); }));
    $$('[data-act="open-ticket"]').forEach((el) => el.addEventListener('click', () => App.go('#/ticket/' + el.dataset.id)));
  };

  App.openReport = async (id) => {
    try {
      const data = await Api.reports.get(id);
      const r = data.report;
      if (r.status === 'SUBMITTED') App.go('#/reports/' + id);
      else App.go(App.routeHash('form', '', { id: r.report_id }));
    } catch (e) { U.toast(e.message, 'err'); }
  };

  // ---------- start inspection (scan QR) ----------
  App.views.start = async (params) => {
    await U.syncShiftContext();
    const st = App.state.start || (App.state.start = {
      date: U.shiftWorkDate(),
      shift: U.currentShift(),
      type: 'AWAL',
      tokenInput: '',
      resolved: null,
      scanConfirmed: false,
      err: '',
      slot: null,
      prev: null,
    });
    // Ikuti konteks shift live server (06:00–06:00) — jika sudah ganti shift, tanggal/shift default ikut menyesuaikan.
    const live = U._shiftCtx;
    if (live && st.scanConfirmed && !st._manualDate) {
      if (st.date !== live.workDate || st.shift !== live.shift) {
        st.date = live.workDate; st.shift = live.shift; st.slot = null; st.prev = null;
      }
    }
    if (params && params.qr) st.tokenInput = FOScan.normalize(params.qr);
    const hashQr = FOScan.qrFromHash && FOScan.qrFromHash();
    if (hashQr && !st.scanConfirmed && !st._hashApplied) {
      st.tokenInput = hashQr;
      st._hashApplied = true;
    }
    const target = st.scanConfirmed ? st.resolved : null;
    let slot = null;
    let prev = null;
    if (target && target.area) {
      const slotPayload = { area: target.area, date: st.date, shift: st.shift };
      if (target.equipment_id) slotPayload.equipment_id = target.equipment_id;
      slot = await Api.reports.slotInfo(slotPayload).catch(() => null);
      prev = await Api.reports.prevRef(slotPayload).catch(() => null);
      st.slot = slot;
      st.prev = prev;
    }

    const scanHint = FOScan.supported()
      ? 'Arahkan kamera ke QR di label area atau peralatan.'
      : 'Browser ini tidak mendukung pemindaian kamera otomatis. Tempel token QR di bawah (format FOI|area|… atau FOI|eq|…).';
    const targetLabel = target
      ? (target.equipment_name
        ? `${U.areaLabel(target.area, target.template && target.template.name)} · ${target.equipment_name}`
        : U.areaLabel(target.area, (target.template && target.template.name) || (target.area_rec && target.area_rec.name)))
      : 'Belum ada lokasi terpilih';

    const curSlot = slot ? (st.type === 'AWAL' ? { sub: slot.awalSubmitted, draft: slot.awalDraft } : { sub: slot.akhirSubmitted, draft: slot.akhirDraft }) : { sub: null, draft: null };
    const others = st.type === 'AWAL' ? slot && slot.akhirSubmitted : slot && slot.awalSubmitted;
    const refLabel = prev && prev.ref ? prev.ref.label : (st.shift === 'DAY' ? 'Night Akhir' : 'Day Akhir');
    const refWho = prev && prev.reports && prev.reports.length
      ? prev.reports.map((r) => `${r.fo_name} · ${U.typeLabel(r.inspection_type)} ${U.curShiftLabel(r.shift)}`).join(', ')
      : 'Belum ada laporan submitted pada shift sebelumnya';
    const refDate = prev && prev.ref ? prev.ref.date : U.todayStr();

    let actionHtml = '<div class="small muted">Pindai atau masukkan token QR, lalu pilih shift dan jenis inspeksi.</div>';
    if (target) {
      if (curSlot.sub) {
        actionHtml = `<div class="badge b-done">✓ Sudah submitted oleh ${esc(curSlot.sub.fo_name)}</div><div class="flex gap-8 mt-12 wrap"><button class="btn btn-soft" data-act="view-report" data-id="${esc(curSlot.sub.report_id)}">${icon('file')} Lihat Laporan</button><button class="btn btn-gold" data-act="download-one" data-id="${esc(curSlot.sub.report_id)}">${icon('pdf')} Download PDF</button></div>`;
      } else if (curSlot.draft) {
        const mine = curSlot.draft.mine;
        actionHtml = `<div class="badge b-draft">Draft milik ${esc(curSlot.draft.fo_name)} · terakhir ${esc(U.fmtDateTime(curSlot.draft.updated_at))}</div><div class="flex gap-8 mt-12 wrap"><button class="btn btn-gold" data-act="resume" data-id="${esc(curSlot.draft.report_id)}">${icon('chevron')} Lanjutkan Draft</button>${mine ? `<button class="btn btn-ghost" data-act="delete-draft" data-id="${esc(curSlot.draft.report_id)}">${icon('trash')} Hapus Draft</button>` : ''}</div>`;
      } else {
        actionHtml = `<button class="btn btn-gold" data-act="begin">${icon('plus')} Mulai Inspeksi ${esc(U.typeLabel(st.type))}</button>`;
      }
    }

    const seg = (name, opts, cur) => `<div class="seg" role="tablist">${opts.map((o) => `<button class="${o.v === cur ? 'active' : ''}" data-set="${name}" data-v="${o.v}">${o.l}</button>`).join('')}</div>`;

    const scanBlock = `
        <div class="glass card" style="max-width:520px">
          <div class="card-title">${icon('search', 16)} Pindai barcode / QR</div>
          <p class="small muted mt-8">${esc(scanHint)} Arahkan ke kotak tengah kamera.</p>
          <div id="scan-video-wrap" class="mt-12" style="display:${FOScan.supported() ? 'block' : 'none'};max-width:100%;border-radius:12px;overflow:hidden;background:#000;position:relative">
            <video id="scan-video" playsinline muted style="width:100%;max-height:260px;object-fit:cover"></video>
            <div style="pointer-events:none;position:absolute;inset:14%;border:2px solid rgba(255,255,255,.75);border-radius:12px;box-shadow:0 0 0 9999px rgba(0,0,0,.35)"></div>
          </div>
          <div class="flex gap-8 mt-12 wrap">
            ${FOScan.supported() ? `<button type="button" class="btn btn-soft" id="scan-start">${icon('search')} Buka Kamera</button><button type="button" class="btn btn-ghost" id="scan-stop">Stop</button>` : ''}
          </div>
          <div class="field mt-16"><label for="st-token">Token QR (manual)</label>
            <input id="st-token" class="input mono" placeholder="FOI|area|… atau FOI|eq|…" value="${esc(st.tokenInput)}" autocomplete="off"></div>
          <button type="button" class="btn btn-gold btn-block mt-8" id="st-resolve">${icon('check')} Verifikasi barcode</button>
          ${st.err ? `<div class="small mt-8" style="color:var(--danger);font-weight:700">${esc(st.err)}</div>` : ''}
        </div>`;

    if (!st.scanConfirmed) {
      return `<div class="page-head"><div class="grow min-w-0"><h1 class="page-title">Mulai Inspeksi</h1><div class="page-sub">Langkah 1: <b>pindai QR</b> di label area atau peralatan. Setelah lokasi dikonfirmasi, baru atur shift dan mulai form.</div></div></div>
      ${scanBlock}`;
    }

    const sum = scanTargetSummary(st.resolved);
    return `<div class="page-head"><div class="grow min-w-0"><h1 class="page-title">Mulai Inspeksi</h1><div class="page-sub">Lokasi dikonfirmasi — atur <b>sesi kerja</b> lalu mulai atau lanjutkan inspeksi.</div></div>
      <div class="page-head-actions"><button type="button" class="btn btn-ghost btn-sm" id="st-reset-scan">${icon('search')} Ganti lokasi / scan ulang</button></div></div>
      <div class="glass card mt-12" style="padding:14px;background:var(--surface-2);box-shadow:none">
        <div class="small muted">Lokasi inspeksi</div><b style="font-family:var(--font-head)">${esc(sum.kind)} · ${esc(sum.title)}</b>
        ${sum.sub ? `<div class="small muted mt-4">${esc(sum.sub)}</div>` : ''}
      </div>
      <div class="grid g-2 mt-12">
        <div class="glass card">
          <div class="card-title">Sesi kerja</div>
          <div class="mt-12">${seg('shift', [{ v: 'DAY', l: '☀ Day · ' + U.SHIFT.DAY.hours }, { v: 'NIGHT', l: '☾ Night · ' + U.SHIFT.NIGHT.hours }], st.shift)}</div>
          <div class="card-title mt-16">Jenis Inspeksi</div>
          <div class="mt-12">${seg('type', [{ v: 'AWAL', l: 'Awal Shift' }, { v: 'AKHIR', l: 'Akhir Shift' }], st.type)}</div>
          <div class="field mt-16"><label for="st-date">Tanggal Kerja</label>
            <input class="input" type="date" id="st-date" value="${esc(st.date)}" style="max-width:220px"></div>
        </div>
        <div class="glass card" style="background:var(--surface-2);box-shadow:none">
          <div class="card-title">${target ? esc(U.typeLabel(st.type)) + ' · ' + esc(U.curShiftLabel(st.shift)) : 'Slot inspeksi'}</div>
          <div class="mt-8 small muted">${target ? (others ? `Slot pasangan sudah submitted oleh <b>${esc(others.fo_name)}</b>.` : 'Slot pasangan belum submitted.') : ''}</div>
          <div class="mt-12 flex wrap gap-8 items-center">${actionHtml}</div>
        </div>
      </div>
      <div class="glass card mt-12" style="background:#E8F3FF;border-color:#CFE4FF;box-shadow:none">
        <div class="card-title">${icon('history', 15)} Handover shift sebelumnya</div>
        <div class="small mt-8"><b>${esc(refLabel)}</b> — ${esc(U.fmtDate(refDate))}<br>${esc(refWho)}</div>
        <div class="small muted mt-8">Nilai referensi tampil di kolom riwayat pada form setelah inspeksi dimulai.</div>
      </div>`;
  };

  const T = {
    count: (a) => {
      const t = window.FO_TEMPLATES[a];
      if (!t) return 0;
      let n = 0;
      for (const g of t.groups) n += U.leavesOfGroup(g).length;
      return n;
    },
    paper: (a) => (a === 'FCF' ? 'Letter' : 'A4'),
  };


  function scanTargetSummary(resolved) {
    if (!resolved) return { title: '—', sub: '', kind: '' };
    if (resolved.equipment_id && resolved.equipment_name) {
      return {
        kind: 'Equipment',
        title: resolved.equipment_name,
        sub: U.areaLabel(resolved.area, (resolved.template && resolved.template.name) || ''),
      };
    }
    if (resolved.mode === 'legacy_area') {
      return { kind: 'Section', title: U.areaLabel(resolved.area, ''), sub: 'Seluruh area di section ini (logsheet admin)' };
    }
    if (resolved.mode === 'area_composite') {
      const nm = (resolved.template && resolved.template.name) || '';
      const n = ((resolved.template && resolved.template.groups) || []).length;
      return { kind: 'Section', title: U.areaLabel(resolved.area, nm), sub: 'Semua equipment di section ini · ' + n + ' panel' };
    }
    return { kind: 'Lokasi', title: U.areaLabel(resolved.area, ''), sub: resolved.mode || '' };
  }

  function openScanVerifyModal(st, resolved, token) {
    const sum = scanTargetSummary(resolved);
    const root = Registry.overlayModal(`
      <div class="modal-head">
        <div class="grow min-w-0">
          <div class="card-title">${icon('search', 16)} Verifikasi lokasi scan</div>
          <div class="small muted">Pastikan barcode yang terbaca sesuai lokasi Anda berada.</div>
        </div>
        <button class="btn btn-ghost btn-icon" data-close="1" type="button">${icon('x')}</button>
      </div>
      <div class="glass card mt-16" style="padding:16px;box-shadow:none;background:var(--surface-2)">
        <div class="small muted">Tipe</div><div style="font-weight:700">${esc(sum.kind)}</div>
        <div class="small muted mt-12">Nama</div><div style="font-family:var(--font-head);font-size:18px;font-weight:700">${esc(sum.title)}</div>
        ${sum.sub ? `<div class="small muted mt-8">${esc(sum.sub)}</div>` : ''}
        <div class="mono small mt-12" style="word-break:break-all;color:var(--muted)">${esc(token)}</div>
      </div>
      <div class="flex gap-8 mt-20 flex-col">
        <button type="button" class="btn btn-gold btn-block" id="scan-ok">${icon('check')} Benar — lanjutkan</button>
        <button type="button" class="btn btn-ghost btn-block" id="scan-retry">${icon('search')} Salah — kembali</button>
      </div>
    `);
    const ok = $('#scan-ok', root);
    const retry = $('#scan-retry', root);
    if (ok) ok.onclick = async () => {
      st.resolved = resolved;
      st.tokenInput = token;
      st.scanConfirmed = true;
      st.err = '';
      st.slot = null;
      st.prev = null;
      root.innerHTML = '';
      U.toast('Lokasi dikonfirmasi', 'ok');
      await App.render();
    };
    if (retry) retry.onclick = async () => {
      st.resolved = null;
      st.scanConfirmed = false;
      st.tokenInput = '';
      st.err = '';
      st.slot = null;
      st.prev = null;
      st._camAutoStarted = false;
      root.innerHTML = '';
      U.toast('Silakan pindai ulang QR', 'info');
      await App.render();
    };
    Registry.bindOverlayClose(root, () => {
      FOScan.stop();
    });
  }

  App.afterRender.start = () => {
    const st = App.state.start;
    if (!st) return;

    $$('[data-set]').forEach((el) => el.addEventListener('click', () => {
      if (el.dataset.set === 'shift') {
        // Night sebelum 06:00 masih tanggal kerja sebelumnya
        const h = new Date().getHours();
        if (el.dataset.v === 'NIGHT' && h < 6) st.date = U.addDays(U.todayStr(), -1);
        else if (el.dataset.v === 'DAY') st.date = U.todayStr();
      }
      st[el.dataset.set] = el.dataset.v;
      st._manualDate = false;
      App.render();
    }));

    const d = $('#st-date');
    if (d) d.onchange = () => { st.date = d.value || U.shiftWorkDate(); st._manualDate = true; App.render(); };

    const tok = $('#st-token');
    if (tok) tok.oninput = () => { st.tokenInput = tok.value; };

    const doResolve = async () => {
      const raw = FOScan.normalize((tok && tok.value) || st.tokenInput);
      if (!raw) { U.toast('Masukkan atau pindai token QR', 'err'); return; }
      if (!FOScan.isFoToken(raw)) {
        st.err = 'Format QR tidak valid. Harus diawali FOI|area|… atau FOI|eq|…';
        U.toast(st.err, 'err');
        await App.render();
        return;
      }
      FOScan.stop();
      st.tokenInput = raw;
      st.resolved = null;
      st.scanConfirmed = false;
      st.err = '';
      st.slot = null;
      st.prev = null;
      try {
        const resolved = await Api.logsheet.resolve(raw);
        if (tok) tok.value = raw;
        openScanVerifyModal(st, resolved, raw);
      } catch (e) {
        st.err = e.message || 'QR tidak dikenali';
        U.toast(st.err, 'err');
        await App.render();
      }
    };

    const resolveBtn = $('#st-resolve');
    if (resolveBtn) resolveBtn.onclick = () => doResolve();

    const vid = $('#scan-video');
    const scanStart = $('#scan-start');
    const scanStop = $('#scan-stop');
    const onCamToken = async (raw) => {
      const n = FOScan.normalize(raw);
      st.tokenInput = n;
      if (tok) tok.value = n;
      await doResolve();
    };
    const startCam = async () => {
      if (!vid) return;
      try {
        await FOScan.startCamera(vid, onCamToken, (err) => U.toast(err.message || 'Kamera gagal', 'err'));
      } catch (e) { U.toast(e.message || 'Kamera gagal', 'err'); }
    };
    if (scanStart && vid) scanStart.onclick = () => startCam();
    if (scanStop) scanStop.onclick = () => FOScan.stop();
    if (!st.scanConfirmed && vid && FOScan.supported() && !st._camAutoStarted) {
      st._camAutoStarted = true;
      startCam();
    }
    if (st._hashApplied && st.tokenInput && !st._hashResolved && !st.scanConfirmed) {
      st._hashResolved = true;
      doResolve();
    }

    const resetScan = $('#st-reset-scan');
    if (resetScan) resetScan.onclick = async () => {
      st.scanConfirmed = false;
      st.resolved = null;
      st.tokenInput = '';
      st.err = '';
      st.slot = null;
      st.prev = null;
      st._camAutoStarted = false;
      FOScan.stop();
      await App.render();
    };

    $$('[data-act="begin"]').forEach((el) => el.addEventListener('click', async () => {
      if (!st.scanConfirmed || !st.resolved) { U.toast('Konfirmasi lokasi QR terlebih dahulu', 'err'); return; }
      const pay = { date: st.date, shift: st.shift, inspection_type: st.type, qr_token: st.tokenInput };
      if (st.resolved.equipment_id) pay.equipment_id = st.resolved.equipment_id;
      if (st.resolved.area) pay.area = st.resolved.area;
      if (st.resolved.area_id) pay.logsheet_area_id = st.resolved.area_id;
      if (st.resolved.mode === 'legacy_area') pay.legacy_scan = true;
      if (st.resolved.template) pay.template_snapshot = st.resolved;
      try {
        const u = App.state.user;
        if (u.role === 'FO') await U.assertFoShiftLive(st.date, st.shift);
        const data = await Api.reports.create(pay);
        FOScan.stop();
        App.go(App.routeHash('form', '', { id: data.report.report_id }));
      } catch (e) { U.toast(e.message, 'err'); }
    }));

    $$('[data-act="resume"]').forEach((el) => el.addEventListener('click', () => App.go(App.routeHash('form', '', { id: el.dataset.id }))));
    $$('[data-act="view-report"]').forEach((el) => el.addEventListener('click', () => App.go('#/reports/' + el.dataset.id)));
    $$('[data-act="delete-draft"]').forEach((el) => el.addEventListener('click', async () => {
      if (!confirm('Hapus draft ini? Riwayat versi draft akan hilang.')) return;
      try { await Api.reports.deleteDraft({ report_id: el.dataset.id }); U.toast('Draft dihapus'); App.render(); } catch (e) { U.toast(e.message, 'err'); }
    }));
    $$('[data-act="download-one"]').forEach((el) => el.addEventListener('click', async () => {
      try { const spec = await specFromReport({ report_id: el.dataset.id }); await PdfExporter.download([spec], { single: true }); U.toast('PDF diunduh', 'ok'); } catch (e) { U.toast(e.message, 'err'); }
    }));
  };

  window.specFromReport = async (r) => {
    if (r && r.report_id) return Api.reports.pdfSpec({ report_id: r.report_id });
    return { area: r.area, awal: r.inspection_type === 'AWAL' ? r : null, akhir: r.inspection_type === 'AKHIR' ? r : null };
  };

  // boot
  (async function boot() {
    const u = await Api.restoreSession();
    if (u) { App.state.user = u; }
    await App.render();
    window.addEventListener('hashchange', () => { /* handled in bindShellEvents once shell mounted */ });
  })();

  // global helpers for other modules
  window.AppUtil = { T, kpiCard, ticketMini, userBlock };
})();
