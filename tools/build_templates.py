#!/usr/bin/env python3
"""Build final frontend template data (form structure + PDF overlay geometry)
from the three PDF dumps.

Usage: python3 build_templates.py <out.js> <dump_fsf.json> <dump_fcf.json> <dump_gh.json>
"""
import json, re, sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from extract_templates import extract, AREAS

HEADER_LABELS = {'Shift', 'Date', 'FO Name', 'ID Badge', 'Start', 'Shift', 'End Shift', 'Note', 'Unit', 'No', 'Equipment', 'Items'}

def infer_input(row):
    """Decide the input widget for a leaf parameter.

    Returns dict(inputType, options?) with inputType in: number | checkbox | choice | text.
    """
    item = (row.get('item') or '').strip()
    sub = (row.get('sub') or '').strip()
    unit = (row.get('unit') or '').strip()
    sample = (row.get('sample') or '').strip()
    label = (item + ' ' + sub).lower()
    if re.match(r'^(description\b|t?hot side$|t?cold side$)', item.lower()):
        return dict(inputType='static')
    if item.lower().startswith('description'):
        return dict(inputType='static')
    if row.get('boxes'):
        return dict(inputType='checkbox')
    if unit:
        return dict(inputType='number')
    if sample in ('Yes', 'No'):
        return dict(inputType='choice', options=['Yes', 'No'])
    if sample in ('Normal', 'Not Normal'):
        return dict(inputType='choice', options=['Normal', 'Not Normal'])
    if re.search(r'\(ok/no\)', label):
        return dict(inputType='choice', options=['OK', 'No'])
    if re.search(r'normal\s*/\s*leakage', label) or 'tower condition' in label:
        return dict(inputType='choice', options=['Normal', 'Leakage', 'etc'])
    if 'online pump' in label or 'online tank' in label:
        return dict(inputType='choice', options=['Online', 'Standby', 'Off'])
    if 'burner installed' in label:
        return dict(inputType='choice', options=['Installed', 'Not Installed'])
    if 'please write' in label or 'anomaly' in label:
        return dict(inputType='text')
    if 'dosing pump condition' in label:
        return dict(inputType='choice', options=['OK', 'No'])
    # wording heuristics for rows without a sample value
    if '?' in label or re.search(r'\b(leakage|spillage|stable|clean|done|operational|full|swelling|running)\b', label):
        if re.search(r'\bnormal\b', label) and '?' not in label.split('normal')[0][-3:]:
            return dict(inputType='choice', options=['Yes', 'No'])
        return dict(inputType='choice', options=['Yes', 'No'])
    if re.search(r'\b(normal|level|oil|greasing|grease)\b', label):
        if re.search(r'\blevel\b', label) and 'oil level' not in label and 'classifier' not in label:
            pass
        return dict(inputType='choice', options=['Normal', 'Not Normal'])
    return dict(inputType='text')


def build_area(area, dump):
    tpl = extract(dump, area)
    # ---------- finalize rows
    out_groups = []
    for g in tpl['groups']:
        rows = []
        for r in g['rows']:
            base = dict(id=r['id'], kind=r['kind'], item=r['item'], sub=r['sub'], unit=r['unit'],
                        note=r['note'], highlight=bool(r['noteHL']), page=g['page'],
                        y0=r['y0'], y1=r['y1'],
                        boxes=[dict(col=b['col'], x0=b['x0'], x1=b['x1'], y0=b['y0'], y1=b['y1']) for b in r['boxes']])
            if r['kind'] == 'block':
                base['subrows'] = []
                for sr in r['subrows']:
                    srow = dict(id=sr['id'], sub=sr['sub'], unit=sr['unit'], note=sr['note'],
                                highlight=bool(sr['noteHL']), y0=sr['y0'], y1=sr['y1'],
                                boxes=[dict(col=b['col'], x0=b['x0'], x1=b['x1'], y0=b['y0'], y1=b['y1']) for b in sr['boxes']],
                                itemExtra=sr.get('itemExtra', ''), sample=sr.get('sample', ''))
                    srow.update(infer_input(dict(item=sr.get('itemExtra') or base['item'], sub=sr['sub'],
                                                   unit=sr['unit'], sample=sr.get('sample', ''), boxes=sr['boxes'])))
                    base['subrows'].append(srow)
            else:
                base.update(infer_input(dict(item=r['item'], sub=r['sub'], unit=r['unit'], sample=r.get('sample', ''), boxes=r['boxes'])))
            rows.append(base)
        if rows:
            out_groups.append(dict(id=g['id'], section=g['section'], sectionCode=g['sectionCode'],
                                   no=g['no'], equipment=g['equipment'], page=g['page'],
                                   y0=g['y0'], y1=g['y1'], rows=rows))

    # ---------- sections (with index for quick lookups)
    sections = [dict(no=s['no'], code=s['code'], title=s['title'], page=s['page'], y=s['y']) for s in tpl['sections']]

    edges = AREAS[area]['edges']
    # ---------- header geometry (fixed per source PDF) + clear rects per page
    HDR = {
        'FSF': dict(
            shift=dict(x0=93.1, x1=127.7, y0=765.6, y1=784.3),
            date=dict(x0=93.1, x1=127.7, y0=747.9, y1=765.6),
            foCol=dict(x0=127.7, x1=315.2), badgeCol=dict(x0=315.2, x1=543.7),
            rows=[(771.5, 777.4), (765.6, 771.5), (759.7, 765.6), (753.8, 759.7), (747.9, 753.8)]),
        'FCF': dict(
            shift=dict(x0=77.3, x1=122.4, y0=719.3, y1=737.0),
            date=dict(x0=77.3, x1=122.4, y0=703.2, y1=719.3),
            foCol=dict(x0=122.4, x1=374.6), badgeCol=dict(x0=374.6, x1=591.8),
            rows=[(719.8, 726.8), (711.7, 718.8), (703.7, 710.7)]),
        'GH': dict(
            shift=dict(x0=87.7, x1=132.9, y0=805.2, y1=823.0),
            date=dict(x0=87.7, x1=132.9, y0=789.1, y1=805.2),
            foCol=dict(x0=132.9, x1=359.0), badgeCol=dict(x0=359.0, x1=568.3),
            rows=[(805.7, 812.8), (797.6, 804.7), (789.6, 796.7)]),
    }[area]
    header = dict(shift=HDR['shift'], date=HDR['date'],
                  foRows=[dict(x0=HDR['foCol']['x0'], x1=HDR['foCol']['x1'], y0=a, y1=b) for a, b in HDR['rows']],
                  badgeRows=[dict(x0=HDR['badgeCol']['x0'], x1=HDR['badgeCol']['x1'], y0=a, y1=b) for a, b in HDR['rows']])
    pages = []
    clear = {}
    for p in dump['pages']:
        pg = p['page']
        pages.append(dict(n=pg, w=p['width'], h=p['height']))
        rects = []
        if pg == 1:
            HDR_FILL = '#e9f40b'
            rects.append(dict(header['shift'], fill=HDR_FILL))
            rects.append(dict(header['date'], fill=HDR_FILL))
            for r in header['foRows']: rects.append(dict(r, fill=HDR_FILL))
            for r in header['badgeRows']: rects.append(dict(r, fill=HDR_FILL))
        # clear sample values in Start / End columns (exclude static headings + section titles)
        def bg_fill(t):
            cx = t['x'] + max(t['w'], 2) / 2.0; cy = t['y'] + (t.get('h', 4) * 0.35)
            for r in p['rects']:
                if r['x0'] - 0.5 <= cx <= r['x1'] + 0.5 and r['y0'] - 0.5 <= cy <= r['y1'] + 0.5:
                    if r.get('fill') == '#d0cece':
                        return '#d0cece'
            return '#ffffff'
        for t in p['text']:
            s = t['s'].strip()
            if not s: continue
            col = None
            for i in range(len(edges) - 1):
                if edges[i] - 1.5 <= t['x'] < edges[i + 1] - 0.5:
                    col = i; break
            if col not in (4, 5): continue
            if s in ('Start', 'Shift', 'Start Shift', 'End Shift', 'Note'): continue
            if re.match(r'^\d+\.\s', s): continue
            # checkbox glyphs (private-use area font) must stay visible — ticks are drawn over them
            if any(ord(ch) >= 0xE000 for ch in s): continue
            rects.append(dict(x0=round(t['x'] - 1.0, 2), y0=round(t['y'] - 1.2, 2),
                              x1=round(t['x'] + max(t['w'], 2) + 3.0, 2), y1=round(t['y'] + t['h'] + 0.8, 2), fill=bg_fill(t)))
        merged = []
        for r in rects:
            if not any(abs(r['x0']-m['x0'])<0.8 and abs(r['y0']-m['y0'])<0.8 and abs(r['x1']-m['x1'])<1.5 for m in merged):
                merged.append({k: (round(v, 2) if isinstance(v, (int, float)) else v) for k, v in r.items()})
        clear[str(pg)] = merged

    return dict(area=area, name=tpl['name'], pdf=tpl['pdf'], cols=AREAS[area]['edges'], pages=pages, sections=sections,
                groups=out_groups, header=header, clear=clear)


def main():
    out = sys.argv[1]
    dumps = dict(FSF=json.load(open(sys.argv[2])), FCF=json.load(open(sys.argv[3])), GH=json.load(open(sys.argv[4])))
    data = {}
    for a in ('FSF', 'FCF', 'GH'):
        data[a] = build_area(a, dumps[a])
        n = sum(len(g['rows']) for g in data[a]['groups'])
        ns = sum(len(r.get('subrows', [])) for g in data[a]['groups'] for r in g['rows'])
        print(a, 'sections', len(data[a]['sections']), 'groups', len(data[a]['groups']), 'rows', n, 'subrows', ns,
              'clearRects', sum(len(v) for v in data[a]['clear'].values()), 'header', {k: (len(v) if isinstance(v, list) else bool(v)) for k, v in data[a]['header'].items()})
    js = "// AUTO-GENERATED by tools/build_templates.py — do not edit by hand.\nwindow.FO_TEMPLATES = " + json.dumps(data, ensure_ascii=False) + ";\n"
    open(out, 'w', encoding='utf-8').write(js)
    print('wrote', out, os.path.getsize(out))

if __name__ == '__main__':
    main()
