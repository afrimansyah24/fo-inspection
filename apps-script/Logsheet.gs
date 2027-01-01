/**
 * Master logsheet: area → equipment → parameters + QR token helpers.
 */
var Logsheet_ = (function () {
  var QR_PREFIX = 'FOI';

  function areaToken(areaId) { return QR_PREFIX + '|area|' + areaId; }
  function eqToken(equipmentId) { return QR_PREFIX + '|eq|' + equipmentId; }

  function parseQr(raw) {
    var s = String(raw || '').trim();
    if (!s) throw new Error('Kode QR kosong');
    if (s.indexOf(QR_PREFIX + '|') === 0) {
      var parts = s.split('|');
      if (parts.length < 3) throw new Error('Format QR tidak dikenal');
      return { kind: parts[1], id: parts[2], token: s };
    }
    throw new Error('Format QR tidak dikenal. Harus diawali ' + QR_PREFIX + '|');
  }

  function legacyAreaCode(db, areaRec) {
    if (areaRec.legacy_key) return areaRec.legacy_key;
    var code = String(areaRec.code || '').toUpperCase();
    if (['FSF', 'FCF', 'GH'].indexOf(code) >= 0) return code;
    return null;
  }

  function formInputType(p) {
    var t = String(p.inputType || 'text').toLowerCase();
    if (t === 'yesno' || t === 'normalabnormal' || t === 'status' || t === 'select') return 'choice';
    if (t === 'temp' || t === 'pressure' || t === 'level' || t === 'number') return 'number';
    if (t === 'checkbox') return 'checkbox';
    return t === 'choice' ? 'choice' : 'text';
  }
  function formOptions(p) {
    if (p.options && p.options.length) return p.options;
    var t = String(p.inputType || '').toLowerCase();
    if (t === 'yesno') return ['Yes', 'No'];
    if (t === 'normalabnormal' || t === 'status') return ['Normal', 'Abnormal'];
    return [];
  }

  function subParamId_(parentId, subId) {
    var p = String(parentId || '');
    var s = String(subId || '');
    if (!s) return p;
    if (s.indexOf(p) === 0) return s;
    return p + '-' + s;
  }

  function normalizedSubParams_(p) {
    return (p && p.sub_parameters ? p.sub_parameters : []).filter(function (s) {
      return s && String(s.label || s.item || '').trim();
    });
  }

  /** Satu entri per baris isian FO — parameter biasa, atau tiap sub-parameter bila ada. */
  function parameterLeaves_(p, eq) {
    var out = [];
    if (!p || !p.param_id) return out;
    var eqName = (eq && eq.name) || '';
    var sec = (eq && eq.section_code) || '';
    var subs = normalizedSubParams_(p);
    if (subs.length) {
      subs.forEach(function (s, si) {
        var sid = s.sub_id || ('s' + (si + 1));
        var label = String(s.label || s.item || '').trim();
        var unit = (s.unit != null && String(s.unit).trim() !== '') ? String(s.unit).trim() : (p.unit || '');
        var subDef = s.inputType ? { inputType: s.inputType } : p;
        out.push({
          id: subParamId_(p.param_id, sid),
          item: (p.item || '') + (label ? ' — ' + label : ''),
          sub: label,
          parentItem: p.item || '',
          unit: unit,
          inputType: formInputType(subDef),
          section: sec,
          equipment: eqName,
        });
      });
      return out;
    }
    out.push({
      id: String(p.param_id),
      item: p.item || '',
      sub: p.sub || '',
      parentItem: p.item || '',
      unit: p.unit || '',
      inputType: formInputType(p),
      section: sec,
      equipment: eqName,
    });
    return out;
  }

  function paramRowFromLogsheet_(p) {
    var subs = normalizedSubParams_(p);
    if (subs.length) {
      return {
        id: p.param_id,
        kind: 'block',
        item: p.item || '',
        sub: p.sub || '',
        unit: p.unit || '',
        note: p.note || '',
        inputType: formInputType(p),
        options: formOptions(p),
        highlight: !!p.highlight,
        boxes: p.boxes || [],
        subrows: subs.map(function (s, si) {
          var sid = s.sub_id || ('s' + (si + 1));
          var label = String(s.label || s.item || '').trim();
          var unit = (s.unit != null && String(s.unit).trim() !== '') ? String(s.unit).trim() : (p.unit || '');
          var subDef = s.inputType ? { inputType: s.inputType } : p;
          return {
            id: subParamId_(p.param_id, sid),
            kind: 'row',
            sub: label,
            unit: unit,
            note: s.note || '',
            inputType: formInputType(subDef),
            options: (s.options && s.options.length) ? s.options : formOptions(p),
            highlight: !!p.highlight,
            boxes: [],
          };
        }),
      };
    }
    return {
      id: p.param_id,
      kind: 'row',
      item: p.item || '',
      sub: p.sub || '',
      unit: p.unit || '',
      note: p.note || '',
      inputType: formInputType(p),
      options: formOptions(p),
      highlight: !!p.highlight,
      boxes: p.boxes || [],
    };
  }

  function plantAreaSortMap_(areaRec) {
    var map = {};
    (areaRec && areaRec.plant_areas || []).forEach(function (z, i) {
      map[String(z.code || '').toUpperCase()] = (z.sort != null ? Number(z.sort) : i);
    });
    return map;
  }

  function sortEquipment_(areaRec, list) {
    var zsort = plantAreaSortMap_(areaRec);
    return (list || []).slice().sort(function (a, b) {
      var za = zsort[String(a.section_code || '').toUpperCase()];
      var zb = zsort[String(b.section_code || '').toUpperCase()];
      if (za === undefined) za = 9999;
      if (zb === undefined) zb = 9999;
      if (za !== zb) return za - zb;
      return (a.sort || 0) - (b.sort || 0) || String(a.name || '').localeCompare(String(b.name || ''));
    });
  }

  function syncPlantAreas_(areaRec, equipment) {
    if (!areaRec) return;
    var byCode = {};
    (areaRec.plant_areas || []).forEach(function (z) {
      var c = String(z.code || '').trim().toUpperCase();
      if (!c) return;
      byCode[c] = {
        code: c,
        name: z.name || c,
        sort: z.sort != null ? Number(z.sort) : Object.keys(byCode).length,
        active: z.active !== false,
      };
    });
    (equipment || []).forEach(function (e) {
      if (e.area_id !== areaRec.area_id) return;
      var c = String(e.section_code || '').trim().toUpperCase();
      if (!c) c = 'UMUM';
      e.section_code = c;
      if (!byCode[c]) {
        byCode[c] = { code: c, name: c, sort: Object.keys(byCode).length, active: true };
      }
    });
    areaRec.plant_areas = Object.keys(byCode).map(function (k) { return byCode[k]; });
    areaRec.plant_areas.sort(function (a, b) { return (a.sort || 0) - (b.sort || 0) || String(a.code).localeCompare(String(b.code)); });
    areaRec.plant_areas.forEach(function (z, i) { z.sort = i; });
  }

  function sectionCode_(db, areaRec) {
    return legacyAreaCode(db, areaRec) || String(areaRec && areaRec.code || '').toUpperCase();
  }

  function equipTemplate_(db, areaRec, eq) {
    var params = (eq.parameters || []).slice().sort(function (a, b) { return (a.sort || 0) - (b.sort || 0); });
    var rows = params.map(paramRowFromLogsheet_);
    var sec = String(eq.section_code || 'UMUM').toUpperCase();
    var zone = (areaRec.plant_areas || []).find(function (z) { return String(z.code).toUpperCase() === sec; });
    var title = (zone && zone.name) ? (zone.name + ' · ' + (eq.name || '')) : (eq.name || sec);
    return {
      mode: 'equipment',
      area: sectionCode_(db, areaRec),
      area_id: areaRec.area_id,
      equipment_id: eq.equipment_id,
      equipment_name: eq.name,
      template: {
        area: areaRec.code,
        name: areaRec.name,
        pdf: null,
        pages: [{ n: 1, w: 595.32, h: 841.92 }],
        sections: [{ no: sec, code: sec, title: title, page: 1, y: 800 }],
        groups: [{
          id: eq.equipment_id,
          section: sec,
          sectionCode: sec,
          no: '',
          equipment: eq.name,
          page: 1,
          rows: rows,
        }],
      },
    };
  }

  function templateForSection(db, areaId) {
    var area = (db.logsheet_areas || []).find(function (a) { return a.area_id === areaId && a.active !== false; });
    if (!area) return null;
    syncPlantAreas_(area, db.logsheet_equipment || []);
    var equip = sortEquipment_(area, (db.logsheet_equipment || []).filter(function (e) {
      return e.area_id === area.area_id && e.active !== false;
    }));
    if (!equip.length) return {
      mode: 'area_composite',
      area: sectionCode_(db, area),
      area_id: area.area_id,
      equipment_id: null,
      equipment_name: null,
      template: {
        area: area.code,
        name: area.name,
        pdf: null,
        pages: [{ n: 1, w: 595.32, h: 841.92 }],
        sections: [],
        groups: [],
      },
    };
    var groups = [];
    var sections = [];
    var seenSec = {};
    (area.plant_areas || []).forEach(function (z, i) {
      if (z.active === false) return;
      var code = String(z.code || '').toUpperCase();
      seenSec[code] = 1;
      sections.push({ no: code, code: code, title: z.name || code, page: 1, y: 800 - i });
    });
    equip.forEach(function (eq) {
      var t = equipTemplate_(db, area, eq);
      groups = groups.concat(t.template.groups);
      var sec = String(eq.section_code || 'UMUM').toUpperCase();
      if (!seenSec[sec]) {
        seenSec[sec] = 1;
        sections.push({ no: sec, code: sec, title: sec, page: 1, y: 700 });
      }
    });
    return {
      mode: 'area_composite',
      area: sectionCode_(db, area),
      area_id: area.area_id,
      equipment_id: null,
      equipment_name: null,
      template: {
        area: area.code,
        name: area.name,
        pdf: null,
        pages: [{ n: 1, w: 595.32, h: 841.92 }],
        sections: sections,
        groups: groups,
      },
    };
  }

  function resolve(db, qrRaw) {
    var parsed = parseQr(qrRaw);
    if (parsed.kind === 'area') {
      var area = (db.logsheet_areas || []).find(function (a) { return a.area_id === parsed.id && a.active !== false; });
      if (!area) throw new Error('Section logsheet tidak ditemukan');
      var composite = templateForSection(db, area.area_id);
      if (!composite || !composite.template || !composite.template.groups.length) {
        throw new Error('Belum ada equipment di section ini. Hubungi admin.');
      }
      return composite;
    }
    if (parsed.kind === 'eq') {
      var eq = (db.logsheet_equipment || []).find(function (e) { return e.equipment_id === parsed.id && e.active !== false; });
      if (!eq) throw new Error('Equipment tidak ditemukan');
      var ar = (db.logsheet_areas || []).find(function (a) { return a.area_id === eq.area_id; });
      if (!ar || ar.active === false) throw new Error('Area induk tidak aktif');
      return equipTemplate_(db, ar, eq);
    }
    throw new Error('Tipe QR tidak dikenal: ' + parsed.kind);
  }

  function templateForEquipment(db, equipmentId) {
    var eq = (db.logsheet_equipment || []).find(function (e) {
      return e.equipment_id === equipmentId && e.active !== false;
    });
    if (!eq) return null;
    var ar = (db.logsheet_areas || []).find(function (a) {
      return a.area_id === eq.area_id && a.active !== false;
    });
    if (!ar) return null;
    var t = equipTemplate_(db, ar, eq);
    return {
      area: t.area,
      area_id: t.area_id,
      equipment_id: t.equipment_id,
      equipment_name: t.equipment_name,
      equipment: eq,
      area_rec: ar,
      template: t.template,
      mode: 'equipment',
    };
  }

  function uidEq_(prefix) {
    return prefix + '-' + Date.now().toString(36) + Math.random().toString(36).slice(2, 5).toUpperCase();
  }

  function importLegacyEquipment(db) {
    if (typeof LogsheetSeedData_ === 'undefined') return 0;
    db.logsheet_equipment = db.logsheet_equipment || [];
    var added = 0;
    Object.keys(LogsheetSeedData_).forEach(function (legacy) {
      var area = (db.logsheet_areas || []).find(function (a) {
        return a.legacy_key === legacy || String(a.code || '').toUpperCase() === legacy;
      });
      if (!area) return;
      var existing = db.logsheet_equipment.filter(function (e) { return e.area_id === area.area_id; });
      if (existing.length) return;
      if (existing.some(function (e) { return e.parameters_customized; })) return;
      (LogsheetSeedData_[legacy] || []).forEach(function (eqDef, idx) {
        var eqId = uidEq_('LE');
        db.logsheet_equipment.push({
          equipment_id: eqId,
          area_id: area.area_id,
          name: String(eqDef.name || ('EQ-' + (idx + 1))).trim(),
          section_code: String(eqDef.section_code || '').trim(),
          sort: Number(eqDef.sort) || idx,
          active: true,
          parameters: eqDef.parameters || [],
          qr_token: eqToken(eqId),
          created_at: new Date().toISOString(),
        });
        added++;
      });
    });
    return added;
  }

  /** Katalog area (section) & tag equipment untuk tiket/shutdown manual. */
  function manualCatalog(db) {
    db.logsheet_areas = db.logsheet_areas || [];
    db.logsheet_equipment = db.logsheet_equipment || [];
    var tagRe = /\b([A-Z]{2}\d{3,4}[A-Z]?)\b/g;
    var sections = [];
    var seenSec = {};
    var equipment = [];
    var seenEq = {};
    function plantOf(areaId) {
      var ar = db.logsheet_areas.find(function (a) { return a.area_id === areaId; });
      return (ar && (ar.code || ar.legacy_key)) || '';
    }
    db.logsheet_equipment.forEach(function (e) {
      if (e.active === false) return;
      var plant = plantOf(e.area_id);
      var sec = String(e.section_code || '').trim().toUpperCase();
      if (sec) {
        var sk = plant + '|' + sec;
        if (!seenSec[sk]) {
          seenSec[sk] = 1;
          sections.push({ plant: plant, code: sec, label: sec });
        }
      }
      var name = String(e.name || '');
      var tags = [];
      var m;
      while ((m = tagRe.exec(name)) !== null) tags.push(m[1]);
      tagRe.lastIndex = 0;
      if (!tags.length && name) tags.push(name.length > 48 ? name.substring(0, 48) : name);
      tags.forEach(function (tag) {
        var ek = plant + '|' + sec + '|' + tag;
        if (seenEq[ek]) return;
        seenEq[ek] = 1;
        equipment.push({ plant: plant, section: sec, tag: tag, name: name, equipment_id: e.equipment_id || '' });
      });
    });
    (db.tickets || []).forEach(function (t) {
      var plant = String(t.area || '').trim();
      var sec = String(t.equipment_key || '').trim().toUpperCase();
      var eq = String(t.equipment_name || '').trim();
      if (sec) {
        var sk2 = plant + '|' + sec;
        if (!seenSec[sk2]) { seenSec[sk2] = 1; sections.push({ plant: plant, code: sec, label: sec }); }
      }
      if (eq) {
        var ek2 = plant + '|' + sec + '|' + eq;
        if (!seenEq[ek2]) {
          seenEq[ek2] = 1;
          equipment.push({ plant: plant, section: sec, tag: eq, name: eq, equipment_id: t.equipment_id || '' });
        }
      }
    });
    sections.sort(function (a, b) { return (a.plant + a.code).localeCompare(b.plant + b.code); });
    equipment.sort(function (a, b) { return (a.plant + a.section + a.tag).localeCompare(b.plant + b.section + b.tag); });
    return {
      plants: ['FSF', 'FCF', 'GH'],
      sections: sections,
      equipment: equipment,
    };
  }

  function plantForSection(db, sectionCode, plantHint) {
    if (plantHint && ['FSF', 'FCF', 'GH'].indexOf(plantHint) >= 0) return plantHint;
    var sec = String(sectionCode || '').trim().toUpperCase();
    if (!sec) return plantHint || 'FSF';
    var eq = (db.logsheet_equipment || []).find(function (e) {
      return String(e.section_code || '').toUpperCase() === sec;
    });
    if (eq) {
      var ar = (db.logsheet_areas || []).find(function (a) { return a.area_id === eq.area_id; });
      var pl = ar && (ar.code || ar.legacy_key);
      if (pl) return pl;
    }
    return plantHint || 'FSF';
  }

  /** Hanya mengisi area/equipment bawaan jika belum ada — tidak menimpa konfigurasi admin. */
  function seedDefaults(db, opts) {
    opts = opts || {};
    var forceImport = !!opts.force_import_legacy;
    db.logsheet_areas = db.logsheet_areas || [];
    db.logsheet_equipment = db.logsheet_equipment || [];
    var defs = [
      { area_id: 'LA-FSF', code: 'FSF', name: 'Flash Smelting Furnace', legacy_key: 'FSF' },
      { area_id: 'LA-FCF', code: 'FCF', name: 'Flash Converting Furnace', legacy_key: 'FCF' },
      { area_id: 'LA-GH', code: 'GH', name: 'Gas Handling & Acid Plant', legacy_key: 'GH' },
    ];
    defs.forEach(function (d) {
      if (db.logsheet_areas.some(function (a) { return a.area_id === d.area_id; })) return;
      db.logsheet_areas.push(Object.assign({
        active: true,
        qr_token: areaToken(d.area_id),
        created_at: new Date().toISOString(),
      }, d));
    });
    if (forceImport) importLegacyEquipment(db);
    var enriched = enrichEquipmentFromSeed_(db);
    (db.logsheet_areas || []).forEach(function (a) { syncPlantAreas_(a, db.logsheet_equipment || []); });
    return { areas: (db.logsheet_areas || []).length, equipment: (db.logsheet_equipment || []).length, enriched: enriched };
  }

  /** Isi sub-parameter dari seed PDF bila equipment lama masih 1 baris (tanpa menimpa yang sudah diisi admin). */
  function enrichEquipmentFromSeed_(db) {
    if (typeof LogsheetSeedData_ === 'undefined') return 0;
    var n = 0;
    Object.keys(LogsheetSeedData_).forEach(function (legacy) {
      var area = (db.logsheet_areas || []).find(function (a) {
        return a.legacy_key === legacy || String(a.code || '').toUpperCase() === legacy;
      });
      if (!area) return;
      var defs = LogsheetSeedData_[legacy] || [];
      (db.logsheet_equipment || []).forEach(function (eq) {
        if (eq.area_id !== area.area_id) return;
        var def = defs.find(function (d) {
          return String(d.name || '').trim() === String(eq.name || '').trim();
        });
        if (!def) return;
        if (!eq.section_code && def.section_code) eq.section_code = def.section_code;
        (eq.parameters || []).forEach(function (p) {
          var sp = (def.parameters || []).find(function (x) { return String(x.param_id) === String(p.param_id); });
          if (!sp) return;
          var have = normalizedSubParams_(p);
          var want = normalizedSubParams_(sp);
          if (!have.length && want.length) {
            p.sub_parameters = JSON.parse(JSON.stringify(sp.sub_parameters));
            if (sp.inputType) p.inputType = sp.inputType;
            if (sp.options && sp.options.length) p.options = sp.options.slice();
            n++;
          }
        });
      });
    });
    return n;
  }


  /** Daftar parameter (id, item, unit, tipe) untuk sebuah laporan — dari snapshot template,
   *  atau fallback ke katalog logsheet area (laporan scan area legacy tidak punya snapshot). */
  function reportParamCatalog(db, r) {
    var out = [];
    var seen = {};
    function push(id, item, unit, inputType, section, equipment) {
      if (!id) return;
      var key = String(id);
      if (seen[key]) return;
      seen[key] = 1;
      out.push({ id: key, item: item || '', unit: unit || '', inputType: inputType || 'text', section: section || '', equipment: equipment || '' });
    }
    var tpl = r && r.template_snapshot && r.template_snapshot.template;
    if (tpl && tpl.groups) {
      tpl.groups.forEach(function (g) {
        (g.rows || []).forEach(function (row) {
          if (row.kind === 'block' && row.subrows && row.subrows.length) {
            row.subrows.forEach(function (sr) {
              var label = (row.item || '') + (sr.sub ? ' — ' + sr.sub : '');
              push(sr.id, label, sr.unit || row.unit, sr.inputType || row.inputType, g.sectionCode || g.section || '', g.equipment || '');
            });
          } else {
            push(row.id, row.item, row.unit, row.inputType, g.sectionCode || g.section || '', g.equipment || '');
          }
        });
      });
    }
    if (out.length) return out;
    var area = String((r && r.area) || '').toUpperCase();
    if (!area) return out;
    var areaRec = null;
    if (db) {
      areaRec = (db.logsheet_areas || []).find(function (a) {
        if (a.active === false) return false;
        return legacyAreaCode(db, a) === area || String(a.code || '').toUpperCase() === area;
      });
    }
    if (db && areaRec) {
      var eqs = (db.logsheet_equipment || []).filter(function (e) {
        return e.active !== false && e.area_id === areaRec.area_id;
      });
      eqs = sortEquipment_(areaRec, eqs);
      eqs.forEach(function (eq) {
        var params = (eq.parameters || []).slice().sort(function (a, b) { return (a.sort || 0) - (b.sort || 0); });
        params.forEach(function (p) {
          parameterLeaves_(p, eq).forEach(function (leaf) {
            push(leaf.id, leaf.item, leaf.unit, leaf.inputType, leaf.section, leaf.equipment);
          });
        });
      });
    }
    if (out.length) return out;
    if (typeof LogsheetSeedData_ !== 'undefined' && LogsheetSeedData_[area]) {
      (LogsheetSeedData_[area] || []).forEach(function (eq) {
        (eq.parameters || []).forEach(function (p) {
          parameterLeaves_(p, eq).forEach(function (leaf) {
            push(leaf.id, leaf.item, leaf.unit, leaf.inputType, leaf.section || eq.section_code || '', leaf.equipment || eq.name || '');
          });
        });
      });
    }
    return out;
  }

  return {
    areaToken: areaToken,
    reportParamCatalog: reportParamCatalog,
    parameterLeaves: parameterLeaves_,
    eqToken: eqToken,
    parseQr: parseQr,
    resolve: resolve,
    seedDefaults: seedDefaults,
    legacyAreaCode: legacyAreaCode,
    templateForEquipment: templateForEquipment,
    templateForSection: templateForSection,
    syncPlantAreas: syncPlantAreas_,
    sortEquipment: sortEquipment_,
    enrichEquipmentFromSeed: enrichEquipmentFromSeed_,
    manualCatalog: manualCatalog,
    plantForSection: plantForSection,
  };
})();