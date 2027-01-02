var ApiRouter_ = (function () {
  function nowIso() { return new Date().toISOString(); }
  function uid(p) { return p + '-' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6).toUpperCase(); }
  function slotKey(area, date, shift, type, equipmentId) {
    var eq = equipmentId ? equipmentId : '_area_';
    return area + '|' + eq + '|' + date + '|' + shift + '|' + type;
  }

  function areaDashboardCode_(db, areaRec) {
    if (typeof Logsheet_ !== 'undefined' && Logsheet_.legacyAreaCode) {
      var leg = Logsheet_.legacyAreaCode(db, areaRec);
      if (leg) return leg;
    }
    return String(areaRec.code || areaRec.area_id || '').toUpperCase();
  }
  function slotQuotaForArea_(db, areaRec) {
    var eqs = (db.logsheet_equipment || []).filter(function (e) {
      return e.area_id === areaRec.area_id && e.active !== false;
    });
    if (eqs.length) return Math.max(eqs.length * 2, 2);
    var leg = areaDashboardCode_(db, areaRec);
    if (['FSF', 'FCF', 'GH'].indexOf(leg) >= 0) return 4;
    return 2;
  }
  function buildDashboardByArea_(db, today) {
    var areas = (db.logsheet_areas || []).filter(function (a) { return a.active !== false; });
    areas.sort(function (a, b) { return String(a.code || '').localeCompare(String(b.code || '')); });
    var byArea = {};
    var totalSlots = 0;
    areas.forEach(function (ar) {
      var code = areaDashboardCode_(db, ar);
      if (!byArea[code]) byArea[code] = { submitted: 0, draft: 0, total: 0 };
      var quota = slotQuotaForArea_(db, ar);
      byArea[code].total += quota;
      totalSlots += quota;
    });
    if (!areas.length) {
      ['FSF', 'FCF', 'GH'].forEach(function (code) {
        byArea[code] = { submitted: 0, draft: 0, total: 4 };
        totalSlots += 4;
      });
    }
    var seen = {};
    (db.reports || []).filter(function (r) { return r.report_date === today; }).forEach(function (r) {
      var code = String(r.area || '').toUpperCase();
      if (!byArea[code]) byArea[code] = { submitted: 0, draft: 0, total: 4 };
      if (r.status === 'SUBMITTED') {
        if (!seen[r.slot_key]) { seen[r.slot_key] = 1; byArea[code].submitted++; }
      } else if (!seen[r.slot_key + 'd']) {
        seen[r.slot_key + 'd'] = 1; byArea[code].draft++;
      }
    });
    return { byArea: byArea, todaySlots: totalSlots };
  }
  function reportFillStats_(r) {
    if (!r) return { status: 'EMPTY', filled: 0, total: 0 };
    var tpl = r.template_snapshot && r.template_snapshot.template;
    var total = 0;
    var filled = 0;
    (tpl && tpl.groups || []).forEach(function (g) {
      (g.rows || []).forEach(function (row) {
        var leaves = [];
        if (row.kind === 'block' && row.subrows && row.subrows.length) leaves = row.subrows;
        else if (row.inputType !== 'static') leaves = [row];
        leaves.forEach(function (leaf) {
          total++;
          var v = (r.values || {})[leaf.id];
          if (v !== undefined && v !== null && String(v) !== '' && v !== false) filled++;
          else if (v === true) filled++;
        });
      });
    });
    if (!total && r.values) {
      Object.keys(r.values).forEach(function (k) {
        total++;
        var v = r.values[k];
        if (v !== undefined && v !== null && String(v) !== '') filled++;
      });
    }
    return {
      status: r.status,
      filled: filled,
      total: total,
      fo_name: r.fo_name || '',
      report_id: r.report_id || '',
    };
  }
  /** Gabungkan banyak laporan submitted (per equipment) jadi satu objek nilai untuk PDF / Excel. */
  function mergeReportValues_(reports) {
    if (!reports || !reports.length) return null;
    var sorted = reports.slice().sort(function (a, b) {
      return String(a.submitted_at || a.updated_at || '').localeCompare(String(b.submitted_at || b.updated_at || ''));
    });
    var base = sorted[sorted.length - 1];
    var values = {};
    var notes = {};
    sorted.forEach(function (r) {
      Object.keys(r.values || {}).forEach(function (k) {
        var v = r.values[k];
        if (v !== undefined && v !== null && v !== '') values[k] = v;
      });
      Object.keys(r.notes || {}).forEach(function (k) {
        if (r.notes[k]) notes[k] = r.notes[k];
      });
    });
    var out = Object.assign({}, base, { values: values, notes: notes });
    if (reports.length > 1) {
      out.equipment_name = 'Gabungan ' + reports.length + ' inspeksi';
      out.equipment_id = '';
      out._merged_report_ids = sorted.map(function (r) { return r.report_id; });
    }
    return out;
  }
  /** Satu lembar PDF per area: nilai Awal/Akhir digabung dari semua laporan submitted (peralatan) shift itu. */
  function shiftAreaPdfSpec_(db, area, date, shift) {
    var sub = db.reports.filter(function (r) {
      return r.area === area && r.report_date === date && r.shift === shift && r.status === 'SUBMITTED';
    });
    var awal = mergeReportValues_(sub.filter(function (r) { return r.inspection_type === 'AWAL'; }));
    var akhir = mergeReportValues_(sub.filter(function (r) { return r.inspection_type === 'AKHIR'; }));
    return { area: area, awal: awal, akhir: akhir };
  }
  function tickNum(prefix, list, idField) {
    var max = 0;
    list.forEach(function (x) {
      var m = new RegExp('^' + prefix + '-(\\d+)$').exec(x[idField] || '');
      if (m) max = Math.max(max, Number(m[1]));
    });
    return prefix + '-' + String(max + 1).padStart(4, '0');
  }
  function todayStr() { return Utilities.formatDate(new Date(), Config_.TZ, 'yyyy-MM-dd'); }
  function prevShiftRef_(date, shift) {
    if (shift === 'DAY') {
      var d = new Date(date + 'T12:00:00');
      d.setDate(d.getDate() - 1);
      return { date: Utilities.formatDate(d, Config_.TZ, 'yyyy-MM-dd'), shift: 'NIGHT', label: 'Night Akhir' };
    }
    return { date: date, shift: 'DAY', label: 'Day Akhir' };
  }
  function addDays_(dateStr, n) {
    var d = new Date(dateStr + 'T12:00:00');
    d.setDate(d.getDate() + n);
    return Utilities.formatDate(d, Config_.TZ, 'yyyy-MM-dd');
  }
  /** Sinkronkan field tiket dari finding + laporan FO (tanpa mengubah progress/status). */
  function syncTicketFromFinding_(db, t, fnd, rpt) {
    if (!t || !fnd) return;
    if (fnd.area) t.area = fnd.area;
    if (fnd.equipment_key !== undefined) t.equipment_key = fnd.equipment_key;
    if (fnd.equipment_name) t.equipment_name = fnd.equipment_name;
    if (fnd.param_label) t.param_label = fnd.equipment_name || fnd.param_label;
    if (fnd.severity) t.severity = fnd.severity;
    if (fnd.reporter_user_id) t.reporter_user_id = fnd.reporter_user_id;
    if (fnd.reporter_name) t.reporter_name = fnd.reporter_name;
    if (fnd.reporter_crew) t.reporter_crew = fnd.reporter_crew;
    if (fnd.description) {
      var eqName = fnd.equipment_name || '';
      var titleBase = eqName ? (eqName + ' — ') : '';
      t.title = titleBase + String(fnd.description).substring(0, 80);
    }
    if (rpt) {
      if (rpt.report_date) t.report_date = rpt.report_date;
      if (rpt.shift) t.shift = rpt.shift;
      if (rpt.inspection_type) t.inspection_type = rpt.inspection_type;
      if (rpt.logsheet_area_id) t.logsheet_area_id = rpt.logsheet_area_id;
      if (rpt.equipment_id && !t.equipment_id) t.equipment_id = rpt.equipment_id;
      if (rpt.equipment_name && !t.equipment_name) t.equipment_name = rpt.equipment_name;
    }
    if (fnd.photos && fnd.photos.length) {
      t.photos = fnd.photos;
      t.latest_photo_id = (fnd.photos[fnd.photos.length - 1] || {}).photo_id || t.latest_photo_id;
    }
  }

  function repairTicketsFromFindings_(db) {
    db.tickets = db.tickets || [];
    var missing = db.findings.some(function (f) {
      return f.ticket_id && !db.tickets.find(function (t) { return t.ticket_id === f.ticket_id; });
    });
    if (!missing) return;
    db.findings.forEach(function (f) {
      if (!f.ticket_id) return;
      var t = db.tickets.find(function (x) { return x.ticket_id === f.ticket_id; });
      var rpt = db.reports.find(function (r) { return r.report_id === f.report_id; });
      if (!t) {
        var eqName = f.equipment_name || '';
        var titleBase = eqName ? (eqName + ' — ') : '';
        t = {
          ticket_id: f.ticket_id, finding_id: f.finding_id, area: f.area, equipment_key: f.equipment_key || '',
          equipment_name: eqName, equipment_id: rpt && rpt.equipment_id ? rpt.equipment_id : '',
          logsheet_area_id: rpt && rpt.logsheet_area_id ? rpt.logsheet_area_id : '',
          title: titleBase + String(f.description || f.param_label || 'Finding').substring(0, 80),
          param_label: eqName || f.param_label || '', reporter_user_id: f.reporter_user_id, reporter_name: f.reporter_name,
          reporter_crew: f.reporter_crew, severity: f.severity || 'MEDIUM',
          report_date: rpt ? rpt.report_date : '', shift: rpt ? rpt.shift : 'DAY', inspection_type: rpt ? rpt.inspection_type : 'AWAL',
          status: 'OPEN', progress: 0, pic_maintenance: '', action_plan: '', notes: '',
          postpone_reason: '', postpone_until: '', cancel_reason: '',
          latest_photo_id: (f.photos && f.photos.length) ? f.photos[f.photos.length - 1].photo_id : null,
          sap_notification_no: '', maintenance_discipline: '', photos: f.photos || [], source: 'FO',
          created_at: f.found_at || nowIso(), updated_at: f.found_at || nowIso(), updated_by: f.reporter_name || 'System',
          updates: [{ update_id: uid('UPD'), at: f.found_at || nowIso(), by_name: 'System', old_status: 'NEW', new_status: 'OPEN', progress: 0, note: 'Tiket dipulihkan dari finding', photo: null, source: 'system' }],
        };
        db.tickets.push(t);
      }
      syncTicketFromFinding_(db, t, f, rpt);
    });
  }

  function enrichTicket_(db, t) {
    var out = Object.assign({}, t);
    var fnd = db.findings.find(function (f) { return f.finding_id === t.finding_id; });
    var rpt = fnd ? db.reports.find(function (r) { return r.report_id === fnd.report_id; }) : null;
    syncTicketFromFinding_(db, out, fnd, rpt);
    return out;
  }

  // Aksi yang hanya MEMBACA data → tidak perlu lock, tidak menulis ulang sheet.
  var READ_ONLY = {
    'auth.me': true,
    'users.list': true,
    'reports.slotInfo': true,
    'reports.list': true,
    'reports.get': true,
    'reports.history': true,
    'reports.prevRef': true,
    'findings.list': true,
    'logsheet.areas.list': true,
    'logsheet.equipment.list': true,
    'logsheet.equipment.get': true,
    'logsheet.resolve': true,
    'logsheet.manualOptions': true,
    'shift.context': true,
    'reports.forPdf': true,
    'reports.pdfSpec': true,
    'workbook.data': true,
    'settings.get': true,
    'cro.notifications': true,
    'dashboard.summary': true,
    'inspection.progress': true,
    'inspection.report': true,
    'files.list': true,
  };
  var PUBLIC = { 'auth.login': true };

  function handle(action, token, payload) {
    payload = payload || {};
    if (!handlers[action]) throw new Error('Aksi tidak dikenal: ' + action);
    if (PUBLIC[action]) return handlers[action](null, token, payload);
    if (READ_ONLY[action]) {
      return Db_.read(function (db) {
        var u = Auth_.curUser(db, token);
        return handlers[action](db, u, payload);
      });
    }
    return Db_.withDb(function (db) {
      var u = Auth_.curUser(db, token);
      return handlers[action](db, u, payload);
    });
  }

  var handlers = {};

  handlers['auth.login'] = function (db, token, p) {
    return Db_.withDb(function (d) {
      var u = d.users.find(function (x) { return String(x.username).toLowerCase() === String(p.username || '').trim().toLowerCase(); });
      if (!u || u.password !== String(p.password || '')) throw new Error('Username atau password salah');
      if (u.active === false) throw new Error('Akun nonaktif. Hubungi admin.');
      var tok = Auth_.mkToken(u.user_id);
      Db_.audit('login', u.name, 'user', u.user_id, '');
      return { token: tok, user: Auth_.pubUser(u) };
    });
  };
  handlers['auth.me'] = function (db, u) { return { user: Auth_.pubUser(u) }; };
  handlers['auth.logout'] = function (db, u, p, token) { Auth_.revoke(token); return {}; };
  handlers['auth.changePassword'] = function (db, u, p) {
    if (u.password !== String(p.old_password || '')) throw new Error('Password lama tidak sesuai');
    if (String(p.new_password || '').length < 4) throw new Error('Password baru minimal 4 karakter');
    u.password = String(p.new_password); u.must_change_password = false;
    Db_.audit('changePassword', u.name, 'user', u.user_id, '');
    return { user: Auth_.pubUser(u) };
  };

  handlers['users.list'] = function (db, u) {
    Auth_.needRole(u, 'ADMIN');
    var list = db.users.filter(function (x) { return x.role !== 'ADMIN'; }).map(Auth_.pubUser);
    return { users: list };
  };

  handlers['shift.context'] = function () {
    var c = Shift_.context(new Date());
    return { shift: c.shift, workDate: c.workDate, clockDate: c.clockDate, hours: c.hours };
  };

  handlers['logsheet.areas.list'] = function (db) {
    (db.logsheet_areas || []).forEach(function (a) {
      if (typeof Logsheet_ !== 'undefined' && Logsheet_.syncPlantAreas) {
        Logsheet_.syncPlantAreas(a, db.logsheet_equipment || []);
      }
    });
    var list = (db.logsheet_areas || []).slice().sort(function (a, b) {
      return (a.sort || 0) - (b.sort || 0) || String(a.code || '').localeCompare(String(b.code || ''));
    });
    return { areas: list };
  };
  handlers['logsheet.areas.create'] = function (db, cur, p) {
    Auth_.needRole(cur, 'ADMIN');
    var code = String(p.code || '').trim().toUpperCase();
    if (!code || code.length < 2) throw new Error('Kode area wajib (min. 2 karakter)');
    if ((db.logsheet_areas || []).some(function (a) { return String(a.code).toUpperCase() === code; })) throw new Error('Kode area sudah dipakai');
    var areaId = uid('LA');
    var rec = {
      area_id: areaId, code: code, name: String(p.name || code).trim(),
      legacy_key: p.legacy_key || '', active: p.active !== false,
      plant_areas: p.plant_areas || [], sort: Number(p.sort) || (db.logsheet_areas || []).length,
      qr_token: Logsheet_.areaToken(areaId), created_at: nowIso(),
    };
    db.logsheet_areas = db.logsheet_areas || [];
    db.logsheet_areas.push(rec);
    Db_.audit('logsheet.areas.create', cur.name, 'logsheet_area', areaId, code);
    return { area: rec };
  };
  handlers['logsheet.areas.update'] = function (db, cur, p) {
    Auth_.needRole(cur, 'ADMIN');
    var a = (db.logsheet_areas || []).find(function (x) { return x.area_id === p.area_id; });
    if (!a) throw new Error('Area tidak ditemukan');
    if (p.name !== undefined) a.name = String(p.name).trim();
    if (p.code !== undefined) a.code = String(p.code).trim().toUpperCase();
    if (p.legacy_key !== undefined) a.legacy_key = p.legacy_key || '';
    if (p.active !== undefined) a.active = !!p.active;
    if (p.sort !== undefined) a.sort = Number(p.sort) || 0;
    if (p.plant_areas) {
      if (!Array.isArray(p.plant_areas)) throw new Error('Format area (MD01/PS01) tidak valid');
      a.plant_areas = p.plant_areas.map(function (z, i) {
        return {
          code: String(z.code || '').trim().toUpperCase(),
          name: String(z.name || z.code || '').trim(),
          sort: z.sort != null ? Number(z.sort) : i,
          active: z.active !== false,
        };
      }).filter(function (z) { return z.code; });
    }
    a.updated_at = nowIso();
    if (typeof Logsheet_ !== 'undefined' && Logsheet_.syncPlantAreas) Logsheet_.syncPlantAreas(a, db.logsheet_equipment || []);
    Db_.audit('logsheet.areas.update', cur.name, 'logsheet_area', a.area_id, '');
    return { area: a };
  };
  handlers['logsheet.areas.delete'] = function (db, cur, p) {
    Auth_.needRole(cur, 'ADMIN');
    if (!p.area_id) throw new Error('area_id wajib');
    var a = (db.logsheet_areas || []).find(function (x) { return x.area_id === p.area_id; });
    if (!a) throw new Error('Section tidak ditemukan');
    var eqRemove = (db.logsheet_equipment || []).filter(function (e) { return e.area_id === p.area_id; });
    eqRemove.forEach(function (e) { Db_.deleteEntity(Config_.SHEETS.LOGSHEET_EQUIPMENT, e.equipment_id); });
    db.logsheet_equipment = (db.logsheet_equipment || []).filter(function (e) { return e.area_id !== p.area_id; });
    db.logsheet_areas = (db.logsheet_areas || []).filter(function (x) { return x.area_id !== p.area_id; });
    Db_.deleteEntity(Config_.SHEETS.LOGSHEET_AREAS, p.area_id);
    var filesRemoved = 0;
    if (typeof Files_ !== 'undefined' && Files_.removeMatching) {
      filesRemoved = Files_.removeMatching(db, function (f) { return f.area_id === p.area_id; });
    }
    Db_.audit('logsheet.areas.delete', cur.name, 'logsheet_area', p.area_id, a.code || '');
    return { ok: true, equipment_removed: eqRemove.length, files_removed: filesRemoved };
  };
  handlers['logsheet.plantAreas.delete'] = function (db, cur, p) {
    Auth_.needRole(cur, 'ADMIN');
    if (!p.area_id) throw new Error('area_id wajib');
    var a = (db.logsheet_areas || []).find(function (x) { return x.area_id === p.area_id; });
    if (!a) throw new Error('Section tidak ditemukan');
    var code = String(p.code || '').trim().toUpperCase();
    if (!code) throw new Error('Kode area wajib');
    var eqRemove = (db.logsheet_equipment || []).filter(function (e) {
      return e.area_id === p.area_id && String(e.section_code || '').toUpperCase() === code;
    });
    eqRemove.forEach(function (e) { Db_.deleteEntity(Config_.SHEETS.LOGSHEET_EQUIPMENT, e.equipment_id); });
    db.logsheet_equipment = (db.logsheet_equipment || []).filter(function (e) {
      return !(e.area_id === p.area_id && String(e.section_code || '').toUpperCase() === code);
    });
    a.plant_areas = (a.plant_areas || []).filter(function (z) { return String(z.code || '').toUpperCase() !== code; });
    a.updated_at = nowIso();
    if (typeof Logsheet_ !== 'undefined' && Logsheet_.syncPlantAreas) Logsheet_.syncPlantAreas(a, db.logsheet_equipment || []);
    var filesRemovedZ = 0;
    if (typeof Files_ !== 'undefined' && Files_.removeMatching) {
      filesRemovedZ = Files_.removeMatching(db, function (f) {
        return f.area_id === p.area_id && String(f.area_code || '').toUpperCase() === code;
      });
    }
    Db_.audit('logsheet.plantAreas.delete', cur.name, 'logsheet_area', a.area_id, code);
    return { ok: true, equipment_removed: eqRemove.length, files_removed: filesRemovedZ, area: a };
  };
  handlers['logsheet.equipment.list'] = function (db, u, p) {
    p = p || {};
    var list = (db.logsheet_equipment || []).slice();
    if (p.area_id) list = list.filter(function (e) { return e.area_id === p.area_id; });
    var ar = p.area_id ? (db.logsheet_areas || []).find(function (a) { return a.area_id === p.area_id; }) : null;
    if (ar && typeof Logsheet_ !== 'undefined' && Logsheet_.sortEquipment) list = Logsheet_.sortEquipment(ar, list);
    else list.sort(function (a, b) { return (a.sort || 0) - (b.sort || 0); });
    return { equipment: list };
  };
  handlers['logsheet.equipment.get'] = function (db, u, p) {
    var eq = (db.logsheet_equipment || []).find(function (e) { return e.equipment_id === p.equipment_id; });
    if (!eq) throw new Error('Equipment tidak ditemukan');
    var area = (db.logsheet_areas || []).find(function (a) { return a.area_id === eq.area_id; });
    return { equipment: eq, area: area || null };
  };
  handlers['logsheet.equipment.create'] = function (db, cur, p) {
    Auth_.needRole(cur, 'ADMIN');
    if (!p.area_id) throw new Error('area_id wajib');
    var ar = (db.logsheet_areas || []).find(function (a) { return a.area_id === p.area_id; });
    if (!ar) throw new Error('Area tidak ditemukan');
    if (!String(p.name || '').trim()) throw new Error('Nama equipment wajib');
    var eqId = uid('LE');
    var rec = {
      equipment_id: eqId, area_id: p.area_id, name: String(p.name).trim(),
      section_code: String(p.section_code || '').trim(), sort: Number(p.sort) || 0,
      active: p.active !== false, parameters: p.parameters || [],
      qr_token: '', created_at: nowIso(),
    };
    rec.qr_token = Logsheet_.eqToken(eqId);
    rec.section_code = String(rec.section_code || 'UMUM').trim().toUpperCase();
    db.logsheet_equipment = db.logsheet_equipment || [];
    db.logsheet_equipment.push(rec);
    if (typeof Logsheet_ !== 'undefined' && Logsheet_.syncPlantAreas) Logsheet_.syncPlantAreas(ar, db.logsheet_equipment);
    Db_.audit('logsheet.equipment.create', cur.name, 'logsheet_eq', eqId, rec.name);
    return { equipment: rec };
  };
  handlers['logsheet.equipment.update'] = function (db, cur, p) {
    Auth_.needRole(cur, 'ADMIN');
    var eq = (db.logsheet_equipment || []).find(function (e) { return e.equipment_id === p.equipment_id; });
    if (!eq) throw new Error('Equipment tidak ditemukan');
    if (p.name !== undefined) eq.name = String(p.name).trim();
    if (p.section_code !== undefined) eq.section_code = String(p.section_code).trim().toUpperCase();
    if (p.sort !== undefined) eq.sort = Number(p.sort) || 0;
    if (p.active !== undefined) eq.active = !!p.active;
    if (p.parameters) {
      if (!Array.isArray(p.parameters)) throw new Error('Format parameter tidak valid');
      eq.parameters = JSON.parse(JSON.stringify(p.parameters));
      eq.parameters_customized = true;
    }
    eq.updated_at = nowIso();
    var arUp = (db.logsheet_areas || []).find(function (a) { return a.area_id === eq.area_id; });
    if (arUp && typeof Logsheet_ !== 'undefined' && Logsheet_.syncPlantAreas) Logsheet_.syncPlantAreas(arUp, db.logsheet_equipment || []);
    Db_.audit('logsheet.equipment.update', cur.name, 'logsheet_eq', eq.equipment_id, '');
    return { equipment: eq };
  };
  handlers['logsheet.equipment.delete'] = function (db, cur, p) {
    Auth_.needRole(cur, 'ADMIN');
    if (!p.equipment_id) throw new Error('equipment_id wajib');
    var eq = (db.logsheet_equipment || []).find(function (e) { return e.equipment_id === p.equipment_id; });
    if (!eq) throw new Error('Equipment tidak ditemukan');
    db.logsheet_equipment = (db.logsheet_equipment || []).filter(function (e) { return e.equipment_id !== p.equipment_id; });
    Db_.deleteEntity(Config_.SHEETS.LOGSHEET_EQUIPMENT, p.equipment_id);
    var arDel = (db.logsheet_areas || []).find(function (a) { return a.area_id === eq.area_id; });
    if (arDel && typeof Logsheet_ !== 'undefined' && Logsheet_.syncPlantAreas) Logsheet_.syncPlantAreas(arDel, db.logsheet_equipment || []);
    Db_.audit('logsheet.equipment.delete', cur.name, 'logsheet_eq', p.equipment_id, eq.name || '');
    return { ok: true };
  };
  handlers['logsheet.equipment.reorder'] = function (db, cur, p) {
    Auth_.needRole(cur, 'ADMIN');
    var items = p.items || p.equipment || [];
    if (!Array.isArray(items) || !items.length) throw new Error('Daftar urutan equipment kosong');
    var byId = {};
    (db.logsheet_equipment || []).forEach(function (e) { byId[e.equipment_id] = e; });
    items.forEach(function (it, i) {
      var eq = byId[it.equipment_id];
      if (!eq) return;
      if (it.sort !== undefined) eq.sort = Number(it.sort);
      else eq.sort = i;
      if (it.section_code !== undefined) eq.section_code = String(it.section_code || '').trim().toUpperCase();
      eq.updated_at = nowIso();
    });
    var ar = p.area_id ? (db.logsheet_areas || []).find(function (a) { return a.area_id === p.area_id; }) : null;
    if (ar && typeof Logsheet_ !== 'undefined' && Logsheet_.syncPlantAreas) Logsheet_.syncPlantAreas(ar, db.logsheet_equipment || []);
    Db_.audit('logsheet.equipment.reorder', cur.name, 'logsheet_eq', p.area_id || '', String(items.length));
    return { ok: true };
  };
  handlers['logsheet.resolve'] = function (db, u, p) {
    return Logsheet_.resolve(db, p.qr_token || p.token || '');
  };
  handlers['logsheet.manualOptions'] = function (db, u) {
    return Logsheet_.manualCatalog(db);
  };
  handlers['logsheet.seed'] = function (db, cur) {
    Auth_.needRole(cur, 'ADMIN');
    var stats = Logsheet_.seedDefaults(db, { force_import_legacy: false });
    return Object.assign({ ok: true }, stats || { areas: (db.logsheet_areas || []).length, enriched: 0 });
  };
  handlers['users.create'] = function (db, u, p) {
    Auth_.needRole(u, 'ADMIN');
    if (db.users.some(function (x) { return String(x.username).toLowerCase() === String(p.username || '').toLowerCase(); })) throw new Error('Username / ID badge sudah dipakai');
    var nu = Object.assign({ user_id: uid('U'), crew: 'A', role: 'FO', area_pic: [], password: 'trial', must_change_password: true, active: true }, p);
    db.users.push(nu);
    Db_.audit('users.create', u.name, 'user', nu.user_id, '');
    return { user: Auth_.pubUser(nu) };
  };
  handlers['users.update'] = function (db, cur, p) {
    Auth_.needRole(cur, 'ADMIN');
    var u = db.users.find(function (x) { return x.user_id === p.user_id; });
    if (!u) throw new Error('User tidak ditemukan');
    Object.assign(u, p); delete u.password;
    Db_.audit('users.update', cur.name, 'user', u.user_id, '');
    return { user: Auth_.pubUser(u) };
  };
  handlers['users.resetPassword'] = function (db, cur, p) {
    Auth_.needRole(cur, 'ADMIN');
    var u = db.users.find(function (x) { return x.user_id === p.user_id; });
    if (!u) throw new Error('User tidak ditemukan');
    u.password = p.new_password || 'trial'; u.must_change_password = true;
    Db_.audit('users.resetPassword', cur.name, 'user', u.user_id, '');
    return { user: Auth_.pubUser(u) };
  };
  handlers['users.delete'] = function (db, cur, p) {
    Auth_.needRole(cur, 'ADMIN');
    var u = db.users.find(function (x) { return x.user_id === p.user_id; });
    if (!u) throw new Error('User tidak ditemukan');
    if (u.role === 'ADMIN') throw new Error('Tidak dapat menghapus akun admin');
    if (String(u.username || '').toLowerCase() === 'trial') throw new Error('Akun FO trial default tidak dapat dihapus');
    db.users = db.users.filter(function (x) { return x.user_id !== p.user_id; });
    Db_.deleteEntity(Config_.SHEETS.USERS, p.user_id);
    Db_.audit('users.delete', cur.name, 'user', u.user_id, '');
    return {};
  };

  handlers['reports.forPdf'] = function (db, u, p) {
    var date = String(p.date || '');
    var shift = String(p.shift || '').toUpperCase();
    if (!date || !shift) throw new Error('Tanggal dan shift wajib');
    var areas = [];
    if (p.area) areas = [String(p.area).toUpperCase()];
    else if (p.mode === 'combined' || !p.areas) areas = ['FSF', 'FCF', 'GH'];
    else areas = (p.areas || []).map(function (a) { return String(a).toUpperCase(); });
    var specs = [];
    areas.forEach(function (area) {
      specs.push(shiftAreaPdfSpec_(db, area, date, shift));
    });
    var hasData = specs.some(function (s) { return s.awal || s.akhir; });
    if (!hasData) throw new Error('Tidak ada data inspeksi untuk tanggal ' + date + ' shift ' + shift + '.');
    return { specs: specs, date: date, shift: shift };
  };

  handlers['workbook.data'] = function (db, u, p) {
    var date = String(p.date || '');
    var shift = String(p.shift || 'DAY').toUpperCase();
    if (!date) throw new Error('Tanggal wajib');
    if (typeof ShiftWorkbookExport_ === 'undefined') throw new Error('Modul workbook belum terpasang di Apps Script');
    return ShiftWorkbookExport_.workbookData(db, date, shift);
  };
  handlers['workbook.applyFilter'] = function (db, cur, p) {
    var date = String(p.date || '');
    var shift = String(p.shift || 'DAY').toUpperCase();
    if (!date) throw new Error('Tanggal wajib');
    if (typeof ShiftWorkbookExport_ === 'undefined') throw new Error('Modul workbook belum terpasang');
    return ShiftWorkbookExport_.applyFilter(date, shift, db);
  };
  handlers['workbook.rebuild'] = function (db, cur, p) {
    Auth_.needRole(cur, 'ADMIN');
    if (typeof ShiftWorkbookExport_ === 'undefined') throw new Error('Modul workbook belum terpasang');
    var r = ShiftWorkbookExport_.rebuildStoreFromDb(db);
    var d = String((p && p.date) || todayStr());
    var sh = String((p && p.shift) || 'DAY').toUpperCase();
    try { ShiftWorkbookExport_.applyFilter(d, sh, db); } catch (e) {}
    return r;
  };

  function slotInfoMeta_(db, u, r) {
    var meta = Object.assign({}, r, { mine: r.fo_user_id === u.user_id });
    delete meta.values;
    delete meta.notes;
    return meta;
  }

  handlers['reports.slotInfo'] = function (db, u, p) {
    var list = db.reports.filter(function (r) { return r.area === p.area && r.report_date === p.date && r.shift === p.shift; });
    if (p.equipment_id) list = list.filter(function (r) { return r.equipment_id === p.equipment_id; });
    var res = { awalSubmitted: null, akhirSubmitted: null, awalDraft: null, akhirDraft: null };
    if (!p.equipment_id) {
      var sub = list.filter(function (r) { return r.status === 'SUBMITTED'; });
      var awalMerged = mergeReportValues_(sub.filter(function (r) { return r.inspection_type === 'AWAL'; }));
      var akhirMerged = mergeReportValues_(sub.filter(function (r) { return r.inspection_type === 'AKHIR'; }));
      if (awalMerged) res.awalSubmitted = slotInfoMeta_(db, u, awalMerged);
      if (akhirMerged) res.akhirSubmitted = slotInfoMeta_(db, u, akhirMerged);
    }
    list.forEach(function (r) {
      var meta = slotInfoMeta_(db, u, r);
      if (r.status === 'SUBMITTED') {
        if (p.equipment_id) {
          if (r.inspection_type === 'AWAL') res.awalSubmitted = meta; else res.akhirSubmitted = meta;
        }
      } else if (r.status === 'DRAFT' || r.status === 'REOPENED') {
        if (r.inspection_type === 'AWAL') res.awalDraft = meta; else res.akhirDraft = meta;
      }
    });
    return res;
  };

  handlers['reports.pdfSpec'] = function (db, u, p) {
    var r = db.reports.find(function (x) { return x.report_id === p.report_id; });
    if (!r) throw new Error('Laporan tidak ditemukan');
    return shiftAreaPdfSpec_(db, r.area, r.report_date, r.shift);
  };
  handlers['reports.list'] = function (db, u, f) {
    f = f || {};
    var list = db.reports.slice();
    if (u.role === 'FO' && f.mineOnly) list = list.filter(function (r) { return r.fo_user_id === u.user_id; });
    if (f.area) list = list.filter(function (r) { return r.area === f.area; });
    if (f.status) list = list.filter(function (r) { return r.status === f.status; });
    if (f.shift) list = list.filter(function (r) { return r.shift === f.shift; });
    if (f.date) list = list.filter(function (r) { return r.report_date === f.date; });
    list.sort(function (a, b) { return (b.report_date + b.updated_at).localeCompare(a.report_date + a.updated_at); });
    return {
      reports: list.map(function (r) {
        var c = Object.assign({}, r); c.mine = r.fo_user_id === u.user_id; delete c.values; return c;
      }),
      total: list.length,
    };
  };
  function freshTemplateSnapshot_(db, r) {
    if (!r || r.status === 'SUBMITTED' || typeof Logsheet_ === 'undefined') return null;
    var fresh = null;
    if (r.equipment_id) fresh = Logsheet_.templateForEquipment(db, r.equipment_id);
    else if (r.logsheet_area_id && Logsheet_.templateForSection) fresh = Logsheet_.templateForSection(db, r.logsheet_area_id);
    if (!fresh || !fresh.template) return null;
    return {
      area: fresh.area,
      area_id: fresh.area_id,
      equipment_id: fresh.equipment_id || null,
      equipment_name: fresh.equipment_name || null,
      template: fresh.template,
      mode: fresh.mode || (r.equipment_id ? 'equipment' : 'area_composite'),
    };
  }
  handlers['reports.get'] = function (db, u, p) {
    var r = db.reports.find(function (x) { return x.report_id === p.report_id; });
    if (!r) throw new Error('Laporan tidak ditemukan');
    var out = Object.assign({}, r, { mine: r.fo_user_id === u.user_id });
    var snap = freshTemplateSnapshot_(db, r);
    if (snap) out.template_snapshot = snap;
    return { report: out, versions: (db.draft_versions[p.report_id] || []).map(function (v) { return { version: v.version, saved_at: v.saved_at, saved_by: v.saved_by }; }) };
  };
  handlers['reports.saveDraft'] = function (db, cur, p) {
    var r = db.reports.find(function (x) { return x.report_id === p.report_id; });
    if (!r) throw new Error('Laporan tidak ditemukan');
    if (r.status === 'SUBMITTED') throw new Error('Laporan sudah submitted dan terkunci');
    if (r.fo_user_id !== cur.user_id && cur.role !== 'SUPERVISOR' && cur.role !== 'ADMIN') throw new Error('Hanya pembuat laporan yang dapat mengedit draft');
    if (cur.role === 'FO' && typeof Shift_ !== 'undefined') {
      Shift_.assertFoSession(cur, r.report_date, r.shift);
    }
    if (p.values) r.values = p.values;
    if (p.notes) r.notes = p.notes;
    if (p.note_bottom !== undefined) r.note_bottom = p.note_bottom;
    if (p.last_section !== undefined) r.last_section = p.last_section;
    if (p.last_group !== undefined) r.last_group = p.last_group;
    r.version = (r.version || 0) + 1; r.updated_at = nowIso();
    db.draft_versions[r.report_id] = db.draft_versions[r.report_id] || [];
    db.draft_versions[r.report_id].push({ version: r.version, saved_at: r.updated_at, saved_by: cur.name, values: JSON.parse(JSON.stringify(r.values || {})), notes: JSON.parse(JSON.stringify(r.notes || {})) });
    if (db.draft_versions[r.report_id].length > 20) db.draft_versions[r.report_id].splice(0, db.draft_versions[r.report_id].length - 20);
    Db_.audit('reports.saveDraft', cur.name, 'report', r.report_id, '');
    return { report: r };
  };
  handlers['reports.create'] = function (db, cur, p) {
    if (cur.role === 'FO' && typeof Shift_ !== 'undefined') {
      Shift_.assertFoSession(cur, p.date, p.shift);
    }
    var eqId = p.equipment_id || null;
    var areaCode = String(p.area || '').toUpperCase();
    var tplSnap = null;
    var eqName = '';
    var logsheetAreaId = p.logsheet_area_id || null;
    var qrRaw = String(p.qr_token || p.token || '').trim();
    if (!eqId && qrRaw) {
      var resolved = Logsheet_.resolve(db, qrRaw);
      if (resolved.equipment_id) {
        eqId = resolved.equipment_id;
        tplSnap = resolved;
        areaCode = String(resolved.area || areaCode || '').toUpperCase();
        eqName = resolved.equipment_name || '';
        logsheetAreaId = resolved.area_id || logsheetAreaId;
      } else if (resolved.mode === 'legacy_area') {
        areaCode = String(resolved.area || areaCode || '').toUpperCase();
        logsheetAreaId = resolved.area_id || logsheetAreaId;
        tplSnap = (Logsheet_.templateForSection && logsheetAreaId)
          ? Logsheet_.templateForSection(db, logsheetAreaId)
          : null;
        p.legacy_scan = true;
      } else if (resolved.template) {
        areaCode = String(resolved.area || areaCode || '').toUpperCase();
        logsheetAreaId = resolved.area_id || logsheetAreaId;
        tplSnap = resolved;
        eqName = resolved.equipment_name || '';
      }
    }
    if (eqId) {
      tplSnap = Logsheet_.templateForEquipment(db, eqId);
      if (!tplSnap) throw new Error('Equipment logsheet tidak ditemukan atau nonaktif');
      areaCode = tplSnap.area || areaCode;
      eqName = tplSnap.equipment_name || (tplSnap.equipment && tplSnap.equipment.name) || p.equipment_name || '';
      logsheetAreaId = tplSnap.area_id || logsheetAreaId;
    } else if (p.template_snapshot && p.template_snapshot.template) {
      tplSnap = p.template_snapshot;
      areaCode = String(tplSnap.area || areaCode || '').toUpperCase();
      eqName = tplSnap.equipment_name || '';
      logsheetAreaId = tplSnap.area_id || logsheetAreaId;
    } else if (p.legacy_scan && areaCode) {
      if (p.logsheet_area_id) logsheetAreaId = p.logsheet_area_id;
      if (!tplSnap && logsheetAreaId && Logsheet_.templateForSection) {
        tplSnap = Logsheet_.templateForSection(db, logsheetAreaId);
      }
    } else if (cur.role === 'FO') {
      throw new Error('Pindai barcode area atau equipment sebelum memulai inspeksi');
    }
    if (!areaCode) throw new Error('Kode area wajib');
    if (cur.role === 'FO' && (cur.area_pic || []).indexOf(areaCode) < 0) throw new Error('Anda bukan PIC untuk area ' + areaCode);
    var sk = slotKey(areaCode, p.date, p.shift, p.inspection_type, eqId);
    var submitted = db.reports.find(function (r) { return r.slot_key === sk && r.status === 'SUBMITTED'; });
    if (submitted) throw new Error('Slot ini sudah terisi submitted oleh ' + submitted.fo_name);
    var draft = db.reports.find(function (x) { return x.slot_key === sk && x.status !== 'SUBMITTED'; });
    if (draft) {
      if (draft.fo_user_id !== cur.user_id && cur.role === 'FO') throw new Error('Draft slot ini milik ' + draft.fo_name);
      return { report: draft };
    }
    var r = {
      report_id: uid('RPT'), area: areaCode, report_date: p.date, shift: p.shift, inspection_type: p.inspection_type,
      slot_key: sk, status: 'DRAFT', fo_user_id: cur.user_id, fo_name: cur.name, fo_badge: cur.id_badge, fo_crew: cur.crew,
      equipment_id: eqId, equipment_name: eqName, logsheet_area_id: logsheetAreaId,
      template_snapshot: tplSnap,
      values: p.values || {}, notes: p.notes || {}, note_bottom: p.note_bottom || '', version: 0,
      created_at: nowIso(), updated_at: nowIso(), submitted_at: null, findings: [],
    };
    db.reports.push(r);
    Db_.audit('reports.create', cur.name, 'report', r.report_id, eqId || areaCode);
    return { report: r };
  };
  handlers['reports.submit'] = function (db, cur, p) {
    var r = db.reports.find(function (x) { return x.report_id === p.report_id; });
    if (!r) throw new Error('Laporan tidak ditemukan');
    if (r.status === 'SUBMITTED') throw new Error('Laporan sudah submitted');
    if (r.fo_user_id !== cur.user_id && cur.role !== 'SUPERVISOR' && cur.role !== 'ADMIN') throw new Error('Hanya pembuat laporan yang dapat submit');
    if (cur.role === 'FO' && typeof Shift_ !== 'undefined') {
      Shift_.assertFoSession(cur, r.report_date, r.shift);
    }
    var snapSubmit = freshTemplateSnapshot_(db, r);
    if (snapSubmit) r.template_snapshot = snapSubmit;
    r.status = 'SUBMITTED'; r.submitted_at = nowIso(); r.updated_at = nowIso(); r.submitted_by = cur.name;
    db.draft_versions[r.report_id] = db.draft_versions[r.report_id] || [];
    db.draft_versions[r.report_id].push({ version: (r.version || 0) + 1, saved_at: r.updated_at, saved_by: cur.name, values: JSON.parse(JSON.stringify(r.values || {})), notes: JSON.parse(JSON.stringify(r.notes || {})), kind: 'SUBMIT' });
    r.version = (r.version || 0) + 1;
    Db_.audit('reports.submit', cur.name, 'report', r.report_id, '');
    try {
      if (typeof InspectionExport_ !== 'undefined') InspectionExport_.syncReport(db, r);
    } catch (e) {
      Db_.audit('reports.submit.exportError', cur.name, 'report', r.report_id, String(e && e.message || e));
    }
    try {
      if (typeof ShiftWorkbookExport_ !== 'undefined') ShiftWorkbookExport_.onReportSubmitted(db, r);
    } catch (e) {
      Db_.audit('reports.submit.workbookError', cur.name, 'report', r.report_id, String(e && e.message || e));
    }
    return { report: r };
  };
  handlers['reports.reopen'] = function (db, cur, p) {
    Auth_.needRole(cur, 'SUPERVISOR');
    var r = db.reports.find(function (x) { return x.report_id === p.report_id; });
    if (!r) throw new Error('Laporan tidak ditemukan');
    r.status = 'REOPENED'; r.reopen_reason = p.reason || ''; r.reopened_by = cur.name; r.updated_at = nowIso();
    try {
      if (typeof InspectionExport_ !== 'undefined') InspectionExport_.purge(r.report_id);
    } catch (e) {}
    try {
      if (typeof ShiftWorkbookExport_ !== 'undefined') ShiftWorkbookExport_.onReportPurged(db, r.report_id);
    } catch (e) {}
    Db_.audit('reports.reopen', cur.name, 'report', r.report_id, p.reason || '');
    return { report: r };
  };
  function deleteReportEntity_(db, cur, reportId) {
    var i = db.reports.findIndex(function (x) { return x.report_id === reportId; });
    if (i < 0) throw new Error('Laporan tidak ditemukan');
    var r = db.reports[i];
    if (r.status === 'SUBMITTED') {
      if (cur.role !== 'ADMIN' && cur.role !== 'SUPERVISOR') throw new Error('Laporan submitted hanya dapat dihapus Admin/Supervisor');
    } else if (r.fo_user_id !== cur.user_id && cur.role !== 'ADMIN' && cur.role !== 'SUPERVISOR') {
      throw new Error('Akses ditolak');
    }
    db.reports.splice(i, 1);
    delete db.draft_versions[reportId];
    Db_.deleteEntity(Config_.SHEETS.REPORTS, reportId);
    Db_.audit('reports.delete', cur.name, 'report', reportId, r.status || '');
    return r;
  }
  handlers['reports.deleteDraft'] = function (db, cur, p) {
    deleteReportEntity_(db, cur, p.report_id);
    return {};
  };
  handlers['reports.deleteBulk'] = function (db, cur, p) {
    var ids = p.report_ids || [];
    if (!ids.length) throw new Error('Tidak ada laporan dipilih');
    var deleted = 0;
    var errors = [];
    ids.forEach(function (id) {
      try {
        deleteReportEntity_(db, cur, id);
        deleted++;
      } catch (e) {
        errors.push({ report_id: id, error: String(e && e.message ? e.message : e) });
      }
    });
    if (!deleted && errors.length) throw new Error(errors[0].error || 'Gagal menghapus');
    return { deleted: deleted, errors: errors };
  };
  handlers['reports.assign'] = function (db, cur, p) {
    Auth_.needRole(cur, 'SUPERVISOR');
    var r = db.reports.find(function (x) { return x.report_id === p.report_id; });
    var target = db.users.find(function (x) { return x.user_id === p.user_id; });
    if (!r || !target) throw new Error('Data tidak ditemukan');
    r.fo_user_id = target.user_id; r.fo_name = target.name; r.fo_badge = target.id_badge; r.fo_crew = target.crew; r.updated_at = nowIso();
    return { report: r };
  };
  handlers['reports.history'] = function (db, u, p) {
    var before = p.before_date || todayStr();
    var list = db.reports.filter(function (r) {
      return r.area === p.area && r.status === 'SUBMITTED' && r.values && r.values[p.param_id] !== undefined && r.values[p.param_id] !== ''
        && (r.report_date < before || (r.report_date === before && !(r.shift === p.shift && r.inspection_type === p.type)));
    });
    list.sort(function (a, b) {
      return (b.report_date + (b.shift === 'NIGHT' ? '1' : '0') + (b.inspection_type === 'AKHIR' ? '1' : '0'))
        .localeCompare(a.report_date + (a.shift === 'NIGHT' ? '1' : '0') + (a.inspection_type === 'AKHIR' ? '1' : '0'));
    });
    return {
      items: list.slice(0, p.limit || 40).map(function (r) {
        return { report_id: r.report_id, report_date: r.report_date, shift: r.shift, inspection_type: r.inspection_type, value: r.values[p.param_id], fo_name: r.fo_name, fo_badge: r.fo_badge, fo_crew: r.fo_crew, submitted_at: r.submitted_at };
      }),
    };
  };
  handlers['reports.prevRef'] = function (db, u, p) {
    var ref = prevShiftRef_(p.date, p.shift);
    var prev = db.reports.filter(function (r) { return r.area === p.area && r.report_date === ref.date && r.shift === ref.shift && r.status === 'SUBMITTED'; });
    var map = {};
    prev.forEach(function (r) {
      Object.keys(r.values || {}).forEach(function (k) { map[k + '|' + r.inspection_type] = r.values[k]; });
    });
    return { ref: ref, reports: prev.map(function (r) { return { report_id: r.report_id, shift: r.shift, inspection_type: r.inspection_type, fo_name: r.fo_name, submitted_at: r.submitted_at }; }), values: map };
  };

  handlers['findings.list'] = function (db, u, f) {
    f = f || {};
    var list = db.findings.slice();
    if (f.area) list = list.filter(function (x) { return x.area === f.area; });
    if (f.crew) list = list.filter(function (x) { return x.reporter_crew === f.crew; });
    if (f.report_id) list = list.filter(function (x) { return x.report_id === f.report_id; });
    list.forEach(function (fnd) {
      var t = db.tickets.find(function (t) { return t.ticket_id === fnd.ticket_id; });
      fnd.ticket_status = t ? t.status : null;
      fnd.ticket_progress = t ? t.progress : 0;
      if (fnd.photos && fnd.photos.length) {
        fnd.photos = Photos_.normalizeList(fnd.photos, u.name || 'System').filter(function (p) { return p; });
      }
    });
    return { findings: list.sort(function (a, b) { return (b.found_at || '').localeCompare(a.found_at || ''); }) };
  };
  handlers['findings.create'] = function (db, cur, p) {
    var r = db.reports.find(function (x) { return x.report_id === p.report_id; });
    if (!r) throw new Error('Laporan tidak ditemukan');
    if (r.status === 'SUBMITTED') throw new Error('Laporan sudah submitted');
    if (cur.role === 'FO' && typeof Shift_ !== 'undefined') {
      Shift_.assertFoSession(cur, r.report_date, r.shift);
    }
    var photos = Photos_.normalizeList(p.photos || [], cur.name);
    var tid = tickNum('MT', db.tickets, 'ticket_id');
    var fid = tickNum('FND', db.findings, 'finding_id');
    var eqKey = p.equipment_key || '';
    var eqName = p.equipment_name || '';
    var paramId = p.param_id || '';
    var paramLabel = p.param_label || (eqName ? ('Equipment: ' + eqName) : 'Finding');
    var titleBase = eqName ? (eqName + ' — ') : '';
    var fnd = {
      finding_id: fid, report_id: r.report_id, area: r.area, equipment_key: eqKey, equipment_name: eqName,
      param_id: paramId, param_label: paramLabel, value_at_finding: p.value_at_finding || '',
      description: p.description, severity: p.severity || 'MEDIUM',
      reporter_user_id: cur.user_id, reporter_name: cur.name, reporter_crew: cur.crew,
      found_at: nowIso(), status: 'NEW', ticket_id: tid, photos: photos,
    };
    var ticket = {
      ticket_id: tid, finding_id: fid, area: r.area, equipment_key: eqKey, equipment_name: eqName,
      equipment_id: r.equipment_id || '', logsheet_area_id: r.logsheet_area_id || '',
      title: titleBase + ((p.description || paramLabel).substring(0, 80)),
      param_label: eqName || paramLabel, reporter_user_id: cur.user_id, reporter_name: cur.name, reporter_crew: cur.crew,
      severity: p.severity || 'MEDIUM', report_date: r.report_date, shift: r.shift, inspection_type: r.inspection_type,
      status: 'OPEN', progress: 0, pic_maintenance: '', action_plan: p.action_plan || '', notes: '',
      postpone_reason: '', postpone_until: '', cancel_reason: '', latest_photo_id: photos.length ? photos[photos.length - 1].photo_id : null,
      sap_notification_no: '', maintenance_discipline: '', photos: photos, source: 'FO', created_at: nowIso(), updated_at: nowIso(), updated_by: cur.name,
      updates: [{ update_id: uid('UPD'), at: nowIso(), by_name: 'System', old_status: 'NEW', new_status: 'OPEN', progress: 0, note: 'Tiket dibuat otomatis dari finding FO', photo: null, source: 'system' }],
    };
    db.findings.push(fnd); db.tickets.push(ticket);
    r.findings = r.findings || []; r.findings.push(fid);
    Db_.audit('findings.create', cur.name, 'finding', fid, tid);
    return { finding: fnd, ticket: ticket };
  };
  handlers['findings.update'] = function (db, cur, p) {
    var f = db.findings.find(function (x) { return x.finding_id === p.finding_id; });
    if (!f) throw new Error('Finding tidak ditemukan');
    var r = db.reports.find(function (x) { return x.report_id === f.report_id; });
    if (r && r.status === 'SUBMITTED') throw new Error('Laporan sudah submitted');
    if (f.reporter_user_id !== cur.user_id && cur.role !== 'SUPERVISOR' && cur.role !== 'ADMIN') throw new Error('Akses ditolak');
    f.description = p.description; f.severity = p.severity;
    if (p.photos) f.photos = Photos_.normalizeList(p.photos, cur.name);
    var t = db.tickets.find(function (x) { return x.ticket_id === f.ticket_id; });
    if (t) {
      var rpt = db.reports.find(function (x) { return x.report_id === f.report_id; });
      syncTicketFromFinding_(db, t, f, rpt);
    }
    return { finding: f };
  };
  handlers['findings.delete'] = function (db, cur, p) {
    var i = db.findings.findIndex(function (x) { return x.finding_id === p.finding_id; });
    if (i < 0) throw new Error('Finding tidak ditemukan');
    var f = db.findings[i];
    var r = db.reports.find(function (x) { return x.report_id === f.report_id; });
    if (r && r.status === 'SUBMITTED') throw new Error('Laporan sudah submitted');
    if (f.reporter_user_id !== cur.user_id && cur.role !== 'ADMIN') throw new Error('Akses ditolak');
    db.findings.splice(i, 1);
    db.tickets = db.tickets.filter(function (t) { return t.ticket_id !== f.ticket_id; });
    Db_.deleteEntity(Config_.SHEETS.FINDINGS, f.finding_id);
    Db_.deleteEntity(Config_.SHEETS.TICKETS, f.ticket_id);
    if (r) r.findings = (r.findings || []).filter(function (x) { return x !== f.finding_id; });
    return {};
  };

  function ensureShutdownFromTicket_(db, t, p) {
    p = p || {};
    var sh = db.shutdown.find(function (x) { return x.ticket_id === t.ticket_id; });
    if (!sh) {
      sh = {
        shutdown_id: tickNum('SHD', db.shutdown, 'shutdown_id'), ticket_id: t.ticket_id, finding_id: t.finding_id || '',
        title: t.title, area: t.area, param_label: t.param_label, equipment_name: t.equipment_name || '',
        status: 'IN_PROGRESS', progress: t.progress,
        target_date: p.target_date || addDays_(todayStr(), 7), shutdown_window: p.shutdown_window || '', pic_maintenance: t.pic_maintenance || '',
        latest_photo_id: t.latest_photo_id, photos: t.photos ? t.photos.slice() : [], created_at: nowIso(), updated_at: nowIso(), updates: [],
      };
      db.shutdown.push(sh);
    } else {
      sh.status = 'IN_PROGRESS'; sh.updated_at = nowIso(); sh.title = t.title; sh.param_label = t.param_label;
      if (p.target_date) sh.target_date = p.target_date;
      if (p.shutdown_window !== undefined) sh.shutdown_window = p.shutdown_window;
    }
    return sh;
  }

  handlers['maintenance.list'] = function (db, u, f) {
    f = f || {};
    repairTicketsFromFindings_(db);
    var list = db.tickets.slice().map(function (t) { return enrichTicket_(db, t); });
    var la = f.logsheet_area_id || f.logsheet_area;
    if (f.area) list = list.filter(function (t) { return t.area === f.area; });
    if (la) list = list.filter(function (t) { return String(t.logsheet_area_id || '') === String(la); });
    if (f.status) list = list.filter(function (t) { return t.status === f.status; });
    if (f.crew) list = list.filter(function (t) { return t.reporter_crew === f.crew; });
    if (f.date) list = list.filter(function (t) { return t.report_date === f.date; });
    if (f.sev) list = list.filter(function (t) { return t.severity === f.sev; });
    if (f.sap_no === 'has') list = list.filter(function (t) { return String(t.sap_notification_no || '').trim(); });
    else if (f.sap_no === 'missing') list = list.filter(function (t) { return !String(t.sap_notification_no || '').trim(); });
  return { tickets: list.sort(function (a, b) { return (b.updated_at || '').localeCompare(a.updated_at || ''); }) };
  };
  handlers['maintenance.get'] = function (db, u, p) {
    repairTicketsFromFindings_(db);
    var t = db.tickets.find(function (x) { return x.ticket_id === p.ticket_id; });
    if (!t) throw new Error('Tiket tidak ditemukan');
    var fnd = db.findings.find(function (f) { return f.finding_id === t.finding_id; }) || null;
    var rpt = fnd ? db.reports.find(function (r) { return r.report_id === fnd.report_id; }) : null;
    syncTicketFromFinding_(db, t, fnd, rpt);
    return { ticket: enrichTicket_(db, t), finding: fnd };
  };
  handlers['maintenance.update'] = function (db, cur, p) {
    var t = db.tickets.find(function (x) { return x.ticket_id === p.ticket_id; });
    if (!t) throw new Error('Tiket tidak ditemukan');
    var fnd = db.findings.find(function (f) { return f.finding_id === t.finding_id; });
    var foReporter = cur.role === 'FO' && fnd && fnd.reporter_user_id === cur.user_id;
    if (foReporter) {
      var oldFo = t.status;
      var progFo = p.progress !== undefined ? Number(p.progress) : t.progress;
      t.progress = Math.max(0, Math.min(100, progFo));
      if (t.progress >= 100) t.status = 'DONE';
      else if (t.progress > 0) t.status = 'IN_PROGRESS';
      else t.status = 'OPEN';
      if (p.note !== undefined) t.notes = p.note;
      if (p.action_plan !== undefined) t.action_plan = p.action_plan;
      var photoIdFo = null;
      if (p.photo) {
        var phFo = Photos_.normalize(Object.assign({ photo_id: uid('PH'), uploaded_by: cur.name, uploaded_at: nowIso() }, p.photo), cur.name);
        t.photos = t.photos || []; t.photos.push(phFo); t.latest_photo_id = phFo.photo_id; photoIdFo = phFo.photo_id;
        if (fnd) { fnd.photos = t.photos; }
      }
      t.updated_at = nowIso(); t.updated_by = cur.name;
      t.updates = t.updates || [];
      t.updates.push({ update_id: uid('UPD'), at: nowIso(), by_name: cur.name, old_status: oldFo, new_status: t.status, progress: t.progress, note: p.note || '', photo: photoIdFo, source: 'fo' });
      Db_.audit('maintenance.update', cur.name, 'ticket', t.ticket_id, 'FO progress');
      return { ticket: t, shutdown: null };
    }
    Auth_.needRole(cur, 'MAINTENANCE', 'CRO');
    var old = t.status; var st = p.status || t.status;
    var prog = p.progress !== undefined ? Number(p.progress) : t.progress;
    if (st === 'DONE') prog = 100; if (st === 'OPEN') prog = 0;
    t.status = st; t.progress = Math.max(0, Math.min(100, prog));
    if (p.pic_maintenance !== undefined) t.pic_maintenance = p.pic_maintenance;
    if (p.note !== undefined) t.notes = p.note;
    if (p.action_plan !== undefined) t.action_plan = p.action_plan;
    if (cur.role === 'CRO') {
      if (p.sap_notification_no !== undefined) t.sap_notification_no = String(p.sap_notification_no || '').trim();
      if (p.maintenance_discipline !== undefined) t.maintenance_discipline = String(p.maintenance_discipline || '').trim();
    }
    if (p.postpone_reason !== undefined) t.postpone_reason = p.postpone_reason;
    if (p.postpone_until !== undefined) t.postpone_until = p.postpone_until;
    if (p.cancel_reason !== undefined) t.cancel_reason = p.cancel_reason;
    var photoId = null;
    if (p.photo) {
      var ph = Photos_.normalize(Object.assign({ photo_id: uid('PH'), uploaded_by: cur.name, uploaded_at: nowIso() }, p.photo), cur.name);
      t.photos = t.photos || []; t.photos.push(ph); t.latest_photo_id = ph.photo_id; photoId = ph.photo_id;
    }
    t.updated_at = nowIso(); t.updated_by = cur.name;
    t.updates = t.updates || [];
    t.updates.push({ update_id: uid('UPD'), at: nowIso(), by_name: cur.name, old_status: old, new_status: st, progress: t.progress, note: p.note || '', photo: photoId, source: 'maintenance' });
    var sh = null;
    if (st === 'SHUTDOWN') {
      sh = ensureShutdownFromTicket_(db, t, p);
    } else {
      sh = db.shutdown.find(function (x) { return x.ticket_id === t.ticket_id; });
      if (sh) {
        sh.status = st === 'DONE' ? 'DONE' : (st === 'POSTPONED' ? 'POSTPONED' : (st === 'CANCELLED' ? 'CANCELLED' : 'IN_PROGRESS'));
        sh.progress = t.progress; sh.updated_at = nowIso();
      }
    }
    Db_.audit('maintenance.update', cur.name, 'ticket', t.ticket_id, old + ' → ' + st);
    return { ticket: t, shutdown: sh };
  };

  handlers['shutdown.list'] = function (db, u, f) {
    f = f || {};
    repairTicketsFromFindings_(db);
    var la = f.logsheet_area_id || f.logsheet_area;
    var list = db.shutdown.slice();
    if (f.area) list = list.filter(function (x) { return x.area === f.area; });
    if (f.status) list = list.filter(function (x) { return x.status === f.status; });
    if (f.date) list = list.filter(function (x) { return x.target_date === f.date || x.report_date === f.date; });
    if (la || f.sap_no) {
      list = list.filter(function (sh) {
        var tk = db.tickets.find(function (t) { return t.ticket_id === sh.ticket_id; });
        if (!tk) return !la && !f.sap_no;
        var et = enrichTicket_(db, tk);
        if (la && String(et.logsheet_area_id || '') !== String(la)) return false;
        if (f.sap_no === 'has' && !String(et.sap_notification_no || '').trim()) return false;
        if (f.sap_no === 'missing' && String(et.sap_notification_no || '').trim()) return false;
        return true;
      });
    }
    return { items: list.sort(function (a, b) { return (b.updated_at || '').localeCompare(a.updated_at || ''); }) };
  };
  handlers['shutdown.update'] = function (db, cur, p) {
    Auth_.needRole(cur, 'MAINTENANCE', 'CRO');
    var sh = db.shutdown.find(function (x) { return x.shutdown_id === p.shutdown_id; });
    if (!sh) throw new Error('Item shutdown tidak ditemukan');
    var old = sh.status; var st = p.status || sh.status;
    var prog = p.progress !== undefined ? Number(p.progress) : sh.progress;
    if (st === 'DONE') prog = 100;
    sh.status = st; sh.progress = Math.max(0, Math.min(100, prog));
    if (p.target_date !== undefined) sh.target_date = p.target_date;
    if (p.shutdown_window !== undefined) sh.shutdown_window = p.shutdown_window;
    if (p.pic_maintenance !== undefined) sh.pic_maintenance = p.pic_maintenance;
    var photoId = null;
    if (p.photo) {
      var ph = Photos_.normalize(Object.assign({ photo_id: uid('PH'), uploaded_by: cur.name, uploaded_at: nowIso() }, p.photo), cur.name);
      sh.photos = sh.photos || []; sh.photos.push(ph); sh.latest_photo_id = ph.photo_id; photoId = ph.photo_id;
    }
    sh.updated_at = nowIso();
    sh.updates = sh.updates || [];
    sh.updates.push({ update_id: uid('UPD'), at: nowIso(), by_name: cur.name, old_status: old, new_status: st, progress: sh.progress, note: p.note || '', photo: photoId, source: 'shutdown' });
    var t = db.tickets.find(function (x) { return x.ticket_id === sh.ticket_id; });
    if (t) {
      var mapBack = { IN_PROGRESS: 'SHUTDOWN', DONE: 'DONE', POSTPONED: 'POSTPONED', CANCELLED: 'CANCELLED' };
      t.status = mapBack[st] || 'SHUTDOWN'; t.progress = sh.progress; t.updated_at = nowIso(); t.updated_by = cur.name;
      if (photoId) { t.photos = t.photos || []; t.photos.push(sh.photos[sh.photos.length - 1]); t.latest_photo_id = photoId; }
    }
    Db_.audit('shutdown.update', cur.name, 'shutdown', sh.shutdown_id, old + ' → ' + st);
    return { item: sh, ticket: t || null };
  };
  handlers['shutdown.add'] = function (db, cur, p) {
    return handlers['maintenance.moveToShutdown'](db, cur, p);
  };
  handlers['maintenance.moveToShutdown'] = function (db, cur, p) {
    Auth_.needRole(cur, 'FO', 'CRO', 'ADMIN', 'MAINTENANCE');
    var t = db.tickets.find(function (x) { return x.ticket_id === p.ticket_id; });
    if (!t) throw new Error('Tiket tidak ditemukan');
    if (t.status === 'SHUTDOWN') throw new Error('Tiket sudah di antrean shutdown');
    if (t.status === 'DONE' || t.status === 'CANCELLED') throw new Error('Tiket sudah selesai atau dibatalkan');
    var old = t.status;
    t.status = 'SHUTDOWN';
    if (p.note !== undefined) t.notes = p.note;
    t.updated_at = nowIso(); t.updated_by = cur.name;
    t.updates = t.updates || [];
    t.updates.push({ update_id: uid('UPD'), at: nowIso(), by_name: cur.name, old_status: old, new_status: 'SHUTDOWN', progress: t.progress, note: p.note || 'Pindah ke antrean shutdown', photo: null, source: cur.role === 'FO' ? 'fo' : 'maintenance' });
    var sh = ensureShutdownFromTicket_(db, t, p);
    Db_.audit('maintenance.moveToShutdown', cur.name, 'ticket', t.ticket_id, '');
    return { ticket: t, shutdown: sh };
  };
  handlers['maintenance.createManual'] = function (db, cur, p) {
    Auth_.needRole(cur, 'FO', 'CRO', 'ADMIN');
    var plant = String(p.plant_area || p.smelter_area || '').trim().toUpperCase();
    var section = String(p.section_code || p.area_code || p.equipment_key || '').trim().toUpperCase();
    if (p.area) {
      var areaUp = String(p.area).trim().toUpperCase();
      if (['FSF', 'FCF', 'GH'].indexOf(areaUp) >= 0) {
        if (!plant) plant = areaUp;
      } else if (!section) {
        section = areaUp;
      }
    }
    if (!section) throw new Error('Area (kode section, mis. PS01) wajib dipilih');
    if (!plant) plant = Logsheet_.plantForSection(db, section, plant) || 'FSF';
    if (['FSF', 'FCF', 'GH'].indexOf(plant) < 0) throw new Error('Plant smelter tidak valid');
    var desc = String(p.description || '').trim();
    if (!desc) throw new Error('Deskripsi wajib diisi');
    var photos = Photos_.normalizeList(p.photos || [], cur.name);
    var eqName = String(p.equipment_name || p.equipment || '').trim();
    if (!eqName) throw new Error('Equipment wajib dipilih');
    var la = (db.logsheet_areas || []).find(function (a) { return (a.code || '').toUpperCase() === plant; });
    var logsheetAreaId = (la && la.area_id) || p.logsheet_area_id || '';
    var equipmentId = String(p.equipment_id || '').trim();
    if (!equipmentId && logsheetAreaId) {
      var tagUp = eqName.toUpperCase();
      var eqHit = (db.logsheet_equipment || []).find(function (e) {
        if (e.active === false || e.area_id !== logsheetAreaId) return false;
        if (section && String(e.section_code || '').toUpperCase() !== section) return false;
        var nm = String(e.name || '').toUpperCase();
        return nm.indexOf(tagUp) >= 0 || String(e.equipment_id || '').toUpperCase() === tagUp;
      });
      if (eqHit) equipmentId = eqHit.equipment_id;
    }
    var area = plant;
    var eqKey = section;
    var fid = tickNum('FND', db.findings, 'finding_id');
    var tid = tickNum('MT', db.tickets, 'ticket_id');
    var today = todayStr();
    var fnd = {
      finding_id: fid, report_id: '', area: area, equipment_key: eqKey || p.equipment_key || '', equipment_name: eqName,
      param_id: '', param_label: eqName || 'Temuan manual', value_at_finding: '',
      description: desc, severity: p.severity || 'MEDIUM',
      reporter_user_id: cur.user_id, reporter_name: cur.name, reporter_crew: cur.crew || '',
      found_at: nowIso(), status: 'NEW', ticket_id: tid, photos: photos,
    };
    var titleBase = eqName ? (eqName + ' — ') : '';
    var ticket = {
      ticket_id: tid, finding_id: fid, area: area, equipment_key: eqKey || '', equipment_name: eqName,
      equipment_id: equipmentId || p.equipment_id || '', logsheet_area_id: logsheetAreaId || p.logsheet_area_id || '',
      title: titleBase + desc.substring(0, 80),
      param_label: eqName || 'Temuan manual', reporter_user_id: cur.user_id, reporter_name: cur.name, reporter_crew: cur.crew || '',
      severity: p.severity || 'MEDIUM',
      report_date: p.report_date || today, shift: p.shift || 'DAY', inspection_type: 'MANUAL',
      status: 'OPEN', progress: 0, pic_maintenance: '', action_plan: p.action_plan || '', notes: '',
      postpone_reason: '', postpone_until: '', cancel_reason: '',
      latest_photo_id: photos.length ? photos[photos.length - 1].photo_id : null,
      sap_notification_no: '', maintenance_discipline: '', photos: photos, source: 'MANUAL',
      created_at: nowIso(), updated_at: nowIso(), updated_by: cur.name,
      updates: [{ update_id: uid('UPD'), at: nowIso(), by_name: cur.name, old_status: 'NEW', new_status: 'OPEN', progress: 0, note: 'Tiket manual', photo: null, source: 'manual' }],
    };
    db.findings.push(fnd); db.tickets.push(ticket);
    Db_.audit('maintenance.createManual', cur.name, 'ticket', tid, fid);
    return { finding: fnd, ticket: ticket };
  };
  handlers['shutdown.createManual'] = function (db, cur, p) {
    Auth_.needRole(cur, 'CRO', 'ADMIN');
    var plant = String(p.plant_area || p.smelter_area || '').trim().toUpperCase();
    var section = String(p.section_code || p.area_code || p.equipment_key || '').trim().toUpperCase();
    if (p.area) {
      var areaUp2 = String(p.area).trim().toUpperCase();
      if (['FSF', 'FCF', 'GH'].indexOf(areaUp2) >= 0) {
        if (!plant) plant = areaUp2;
      } else if (!section) {
        section = areaUp2;
      }
    }
    if (!section) throw new Error('Area (kode section, mis. PS01) wajib dipilih');
    if (!plant) plant = Logsheet_.plantForSection(db, section, plant) || 'FSF';
    if (['FSF', 'FCF', 'GH'].indexOf(plant) < 0) throw new Error('Plant smelter tidak valid');
    var desc = String(p.description || '').trim();
    if (!desc) throw new Error('Deskripsi wajib diisi');
    var eqName = String(p.equipment_name || p.equipment || '').trim();
    if (!eqName) throw new Error('Equipment wajib dipilih');
    var photos = Photos_.normalizeList(p.photos || [], cur.name);
    var la = (db.logsheet_areas || []).find(function (a) { return (a.code || '').toUpperCase() === plant; });
    var logsheetAreaId = (la && la.area_id) || p.logsheet_area_id || '';
    var equipmentId = String(p.equipment_id || '').trim();
    if (!equipmentId && logsheetAreaId) {
      var tagUp2 = eqName.toUpperCase();
      var eqHit2 = (db.logsheet_equipment || []).find(function (e) {
        if (e.active === false || e.area_id !== logsheetAreaId) return false;
        if (section && String(e.section_code || '').toUpperCase() !== section) return false;
        var nm2 = String(e.name || '').toUpperCase();
        return nm2.indexOf(tagUp2) >= 0 || String(e.equipment_id || '').toUpperCase() === tagUp2;
      });
      if (eqHit2) equipmentId = eqHit2.equipment_id;
    }
    var area = plant;
    var eqKey = section;
    var fid = tickNum('FND', db.findings, 'finding_id');
    var tid = tickNum('MT', db.tickets, 'ticket_id');
    var today = todayStr();
    var fnd = {
      finding_id: fid, report_id: '', area: area, equipment_key: eqKey || '', equipment_name: eqName,
      param_id: '', param_label: eqName || 'Shutdown manual', value_at_finding: '',
      description: desc, severity: p.severity || 'MEDIUM',
      reporter_user_id: cur.user_id, reporter_name: cur.name, reporter_crew: cur.crew || '',
      found_at: nowIso(), status: 'NEW', ticket_id: tid, photos: photos,
    };
    var titleBase = eqName ? (eqName + ' — ') : '';
    var ticket = {
      ticket_id: tid, finding_id: fid, area: area, equipment_key: eqKey || '', equipment_name: eqName,
      equipment_id: equipmentId || p.equipment_id || '', logsheet_area_id: logsheetAreaId || p.logsheet_area_id || '',
      title: titleBase + desc.substring(0, 80),
      param_label: eqName || 'Shutdown manual', reporter_user_id: cur.user_id, reporter_name: cur.name, reporter_crew: cur.crew || '',
      severity: p.severity || 'MEDIUM',
      report_date: today, shift: p.shift || 'DAY', inspection_type: 'MANUAL',
      status: 'SHUTDOWN', progress: 0, pic_maintenance: '', action_plan: p.action_plan || '', notes: p.note || '',
      postpone_reason: '', postpone_until: '', cancel_reason: '',
      latest_photo_id: photos.length ? photos[photos.length - 1].photo_id : null,
      sap_notification_no: '', maintenance_discipline: '', photos: photos, source: 'MANUAL_SHUTDOWN',
      created_at: nowIso(), updated_at: nowIso(), updated_by: cur.name,
      updates: [{ update_id: uid('UPD'), at: nowIso(), by_name: cur.name, old_status: 'NEW', new_status: 'SHUTDOWN', progress: 0, note: 'Item shutdown manual', photo: null, source: 'manual' }],
    };
    db.findings.push(fnd); db.tickets.push(ticket);
    var sh = ensureShutdownFromTicket_(db, ticket, p);
    Db_.audit('shutdown.createManual', cur.name, 'shutdown', sh.shutdown_id, tid);
    return { item: sh, ticket: ticket, finding: fnd };
  };


  handlers['files.list'] = function (db, u, p) {
    Auth_.needRole(u, 'FO', 'CRO', 'ADMIN');
    p = p || {};
    var list = (db.db_files || []).slice();
    if (p.area_id) list = list.filter(function (f) { return f.area_id === p.area_id; });
    if (p.area_code) {
      var zc = String(p.area_code).trim().toUpperCase();
      list = list.filter(function (f) { return String(f.area_code || '').toUpperCase() === zc; });
    }
    list.sort(function (a, b) {
      var c = String(a.section_code || '').localeCompare(String(b.section_code || ''));
      if (c) return c;
      c = String(a.area_code || '').localeCompare(String(b.area_code || ''));
      if (c) return c;
      return String(b.updated_at || '').localeCompare(String(a.updated_at || ''));
    });
    var sections = (db.logsheet_areas || []).filter(function (a) { return a.active !== false; }).map(function (a) {
      return { area_id: a.area_id, code: a.code, name: a.name, plant_areas: a.plant_areas || [] };
    });
    sections.sort(function (a, b) { return String(a.code || '').localeCompare(String(b.code || '')); });
    return { files: list, sections: sections };
  };
  handlers['files.upload'] = function (db, cur, p) {
    Auth_.needRole(cur, 'ADMIN');
    if (typeof Files_ === 'undefined') throw new Error('Modul Files belum terpasang di Apps Script');
    if (!p.area_id) throw new Error('Section wajib');
    var sec = (db.logsheet_areas || []).find(function (x) { return x.area_id === p.area_id; });
    if (!sec) throw new Error('Section tidak ditemukan');
    var code = String(p.area_code || '').trim().toUpperCase();
    if (!code) throw new Error('Area wajib');
    var title = String(p.title || '').trim();
    if (!title) throw new Error('Judul file wajib');
    var kind = Files_.normalizeKind(p.kind);
    var saved = Files_.saveBlob(sec.code || sec.area_id, code, p.file_name, p.mime, p.data_url);
    var rec = {
      file_id: uid('DF'),
      area_id: sec.area_id,
      section_code: String(sec.code || '').toUpperCase(),
      section_name: sec.name || '',
      area_code: code,
      title: title,
      kind: kind,
      file_name: p.file_name || title,
      mime: saved.mime,
      media: saved.media,
      size_bytes: saved.size_bytes,
      drive_file_id: saved.drive_file_id,
      thumb_url: saved.thumb_url,
      preview_url: saved.preview_url,
      created_by: cur.name,
      created_at: nowIso(),
      updated_at: nowIso(),
    };
    db.db_files = db.db_files || [];
    db.db_files.push(rec);
    Db_.audit('files.upload', cur.name, 'db_file', rec.file_id, rec.title);
    return { file: rec };
  };
  handlers['files.update'] = function (db, cur, p) {
    Auth_.needRole(cur, 'ADMIN');
    var rec = (db.db_files || []).find(function (f) { return f.file_id === p.file_id; });
    if (!rec) throw new Error('File tidak ditemukan');
    if (p.title !== undefined) {
      var title = String(p.title || '').trim();
      if (!title) throw new Error('Judul wajib');
      rec.title = title;
    }
    if (p.kind !== undefined) rec.kind = Files_.normalizeKind(p.kind);
    rec.updated_at = nowIso();
    Db_.audit('files.update', cur.name, 'db_file', rec.file_id, rec.title);
    return { file: rec };
  };
  handlers['files.delete'] = function (db, cur, p) {
    Auth_.needRole(cur, 'ADMIN');
    if (!p.file_id) throw new Error('file_id wajib');
    var rec = (db.db_files || []).find(function (f) { return f.file_id === p.file_id; });
    if (!rec) throw new Error('File tidak ditemukan');
    if (typeof Files_ !== 'undefined') Files_.trash(rec.drive_file_id);
    db.db_files = (db.db_files || []).filter(function (f) { return f.file_id !== p.file_id; });
    Db_.deleteEntity(Config_.SHEETS.DATABASE_FILES, p.file_id);
    Db_.audit('files.delete', cur.name, 'db_file', p.file_id, rec.title || '');
    return { ok: true };
  };

  handlers['settings.get'] = function (db, u) {
    var s = db.settings || {};
    return {
      settings: {
        wa_group_link: s.wa_group_link || '',
        wa_message_template: s.wa_message_template || '',
        shift_day: s.shift_day || '',
        shift_night: s.shift_night || '',
      },
    };
  };
  handlers['settings.update'] = function (db, cur, p) {
    Auth_.needRole(cur, 'ADMIN');
    db.settings = db.settings || {};
    if (p.wa_group_link !== undefined) db.settings.wa_group_link = String(p.wa_group_link || '').trim();
    if (p.wa_message_template !== undefined) db.settings.wa_message_template = String(p.wa_message_template || '');
    Db_.audit('settings.update', cur.name, 'settings', 'global', '');
    return { settings: db.settings };
  };
  handlers['cro.notifications'] = function (db, u, f) {
    Auth_.needRole(u, 'CRO', 'ADMIN');
    f = f || {};
    var since = String(f.since || '');
    var list = db.findings.slice().filter(function (x) {
      return !since || (x.found_at || '') > since;
    }).sort(function (a, b) { return (a.found_at || '').localeCompare(b.found_at || ''); });
    return { findings: list, server_time: nowIso() };
  };

  handlers['inspection.progress'] = function (db, u, p) {
    if (u.role !== 'ADMIN' && u.role !== 'CRO' && u.role !== 'SUPERVISOR') throw new Error('Akses ditolak');
    p = p || {};
    var date = String(p.date || todayStr());
    var shift = String(p.shift || 'DAY').toUpperCase();
    var areas = (db.logsheet_areas || []).filter(function (a) { return a.active !== false; });
    areas.sort(function (a, b) { return (a.sort || 0) - (b.sort || 0) || String(a.code || '').localeCompare(String(b.code || '')); });
    var dayReports = (db.reports || []).filter(function (r) { return r.report_date === date && r.shift === shift; });
    function pick(eqId, type) {
      return dayReports.find(function (r) { return r.equipment_id === eqId && r.inspection_type === type; }) || null;
    }
    return {
      date: date,
      shift: shift,
      areas: areas.map(function (ar) {
        var eqs = (db.logsheet_equipment || []).filter(function (e) {
          return e.area_id === ar.area_id && e.active !== false;
        });
        eqs.sort(function (a, b) { return (a.sort || 0) - (b.sort || 0) || String(a.name || '').localeCompare(String(b.name || '')); });
        return {
          area_id: ar.area_id,
          code: ar.code,
          name: ar.name,
          legacy: areaDashboardCode_(db, ar),
          equipment: eqs.map(function (eq) {
            return {
              equipment_id: eq.equipment_id,
              name: eq.name,
              awal: reportFillStats_(pick(eq.equipment_id, 'AWAL')),
              akhir: reportFillStats_(pick(eq.equipment_id, 'AKHIR')),
            };
          }),
        };
      }),
    };
  };
  handlers['inspection.report'] = function (db, u, p) {
    if (u.role !== 'ADMIN' && u.role !== 'CRO' && u.role !== 'SUPERVISOR') throw new Error('Akses ditolak');
    p = p || {};
    var r = null;
    if (p.report_id) {
      r = (db.reports || []).find(function (x) { return x.report_id === p.report_id; });
    }
    if (!r && p.equipment_id && p.date && p.shift) {
      r = (db.reports || []).find(function (x) {
        return x.equipment_id === p.equipment_id && x.report_date === p.date &&
          x.shift === String(p.shift).toUpperCase() && x.inspection_type === String(p.inspection_type || 'AWAL').toUpperCase() &&
          x.status === 'SUBMITTED';
      });
    }
    if (!r) throw new Error('Laporan tidak ditemukan');
    var out = {
      report_id: r.report_id,
      area: r.area || '',
      area_name: '',
      equipment_id: r.equipment_id || '',
      equipment_name: r.equipment_name || '',
      report_date: r.report_date,
      shift: r.shift,
      inspection_type: r.inspection_type,
      status: r.status,
      fo_name: r.fo_name || '',
      fo_badge: r.fo_badge || '',
      fo_crew: r.fo_crew || '',
      submitted_at: r.submitted_at || '',
      updated_at: r.updated_at || '',
      note_bottom: r.note_bottom || '',
      values: r.values || {},
      notes: r.notes || {},
      template: null,
      findings: [],
    };
    var tpl = r.template_snapshot && r.template_snapshot.template;
    if (tpl) out.template = tpl;
    try {
      if (typeof Logsheet_ !== 'undefined' && Logsheet_.reportParamCatalog) {
        var cat = Logsheet_.reportParamCatalog(db, r);
        if (cat.length) {
          out.params = cat.map(function (x) {
            return { id: x.id, item: x.item, unit: x.unit, inputType: x.inputType };
          });
        }
      }
    } catch (e) {}
    var areaRec = (db.logsheet_areas || []).find(function (a) {
      return a.area_id === r.logsheet_area_id || (typeof Logsheet_ !== 'undefined' && Logsheet_.legacyAreaCode(db, a) === String(r.area || '').toUpperCase());
    });
    if (areaRec) out.area_name = areaRec.name || '';
    (db.findings || []).filter(function (f) { return f.report_id === r.report_id; }).forEach(function (f) {
      out.findings.push({ finding_id: f.finding_id, param_id: f.param_id || '', param_label: f.param_label || '', description: f.description || '', severity: f.severity || '' });
    });
    return { report: out };
  };
  handlers['dashboard.summary'] = function (db, u) {
    var today = todayStr();
    var slots = db.reports.filter(function (r) { return r.report_date === today; });
    var dashAreas = buildDashboardByArea_(db, today);
    var byArea = dashAreas.byArea;
    repairTicketsFromFindings_(db);
    var st = { OPEN: 0, IN_PROGRESS: 0, DONE: 0, POSTPONED: 0, CANCELLED: 0, SHUTDOWN: 0 };
    db.tickets.forEach(function (t) { st[t.status] = (st[t.status] || 0) + 1; });
    var myDrafts = db.reports.filter(function (r) { return r.fo_user_id === u.user_id && (r.status === 'DRAFT' || r.status === 'REOPENED'); });
    var myToday = db.reports.filter(function (r) { return r.fo_user_id === u.user_id && r.report_date === today && r.status === 'SUBMITTED'; });
    return {
      today: today,
      kpi: {
        todaySubmitted: (function () {
          var seenSub = {};
          var n = 0;
          slots.forEach(function (r) {
            if (r.status === 'SUBMITTED' && !seenSub[r.slot_key]) { seenSub[r.slot_key] = 1; n++; }
          });
          return n;
        })(),
        todaySlots: dashAreas.todaySlots,
        drafts: myDrafts.length,
        openTickets: (st.OPEN || 0) + (st.IN_PROGRESS || 0),
        ticketsDone: st.DONE || 0,
        ticketsOpen: (st.OPEN || 0) + (st.IN_PROGRESS || 0) + (st.SHUTDOWN || 0),
        shutdown: st.SHUTDOWN || 0,
        avgShutdownProgress: db.shutdown.length ? Math.round(db.shutdown.reduce(function (a, x) { return a + (x.progress || 0); }, 0) / db.shutdown.length) : 0,
        statuses: st,
        ticketsTotal: db.tickets.length,
      },
      byArea: byArea,
      myDrafts: myDrafts,
      myToday: myToday,
      recent: db.tickets.slice().map(function (t) { return enrichTicket_(db, t); }).sort(function (a, b) { return (b.updated_at || '').localeCompare(a.updated_at || ''); }).slice(0, 4),
      shutdownItems: db.shutdown,
    };
  };

  // auth.logout needs token — patch handle
  var baseHandle = handle;
  function handleWithLogout(action, token, payload) {
    if (action === 'auth.logout') {
      Auth_.revoke(token);
      return {};
    }
    return baseHandle(action, token, payload);
  }

  return { handle: handleWithLogout };
})();

