#!/usr/bin/env python3
"""Build FO Inspection form templates from raw PDF geometry dumps.

Input : dump.json  (produced by tools/dump_pdf.mjs)
        AREA       (FSF | FCF | GH)
Output: template JSON with sections -> groups -> rows (row or sub-row block),
        including PDF page coordinates for the value overlay.

Usage: python3 extract_templates.py <dump.json> <AREA> <out.json>
"""
import json, re, sys
from collections import defaultdict

AREAS = {
    'FSF': dict(name='Flash Smelting Furnace (FSF)', pdf='assets/forms/fsf.pdf', code='FSF',
                # No | Equipment | Items | Sub | Start | End | Unit | Note
                edges=[51.2, 66.6, 127.5, 207.7, 263.6, 289.5, 314.9, 344.1, 543.7]),
    'FCF': dict(name='Flash Converting Furnace (FCF)', pdf='assets/forms/fcf.pdf', code='FCF',
                edges=[19.7, 41.2, 122.4, 232.0, 294.1, 334.1, 374.2, 414.3, 591.5]),
    'GH':  dict(name='Gas Handling & Acid Plant', pdf='assets/forms/gh.pdf', code='GH',
                edges=[30.4, 51.2, 132.5, 242.4, 292.1, 325.4, 358.6, 398.7, 568.0]),
}


def col_of(x, e):
    for i in range(len(e) - 1):
        if e[i] - 1.6 <= x < e[i + 1] - 0.6:
            return i
    return 7 if x >= e[-1] - 0.6 else 0


def join_texts(txts):
    if not txts:
        return ''
    ts = sorted(txts, key=lambda t: (-round(t['y'], 1), t['x']))
    out = ''
    for t in ts:
        s = t['s'].strip()
        if not out:
            out = s
        elif s.startswith('⁰') or out.endswith('⁰'):
            out += s
        elif out.endswith('-') or out.endswith('/') or s.startswith(')') or s.startswith('(') or s.startswith('/') or s.startswith('*'):
            out += ('' if s.startswith('*') or s.startswith('/') or s.startswith(')') or s.startswith('(') else ' ') + s if not (out.endswith('-') or out.endswith('/')) else s
        else:
            out += ' ' + s
    # normalise spaces around parentheses for equipment tags: "Pump(111-..." -> "Pump (111-...)"
    out = re.sub(r'\s+', ' ', out).strip()
    return out


def norm_tag(text):
    """Split 'Name(TAG)' into 'Name (TAG)'; also 'Name (TAG)' unchanged."""
    t = re.sub(r'([A-Za-z0-9])\s*\(', r'\1 (', text)
    t = re.sub(r'\s+', ' ', t).strip()
    return t


def in_rect(y, r, tol=1.0):
    return r['y0'] - tol <= y <= r['y1'] + tol


def extract(dump, area):
    cfg = AREAS[area]; e = cfg['edges']
    out = dict(area=area, name=cfg['name'], pdf=cfg['pdf'], pages=[], sections=[], groups=[])
    all_secs = []
    for p in dump['pages']:
        pg = p['page']
        out['pages'].append(dict(n=pg, w=round(p['width'], 2), h=round(p['height'], 2)))
        texts = [t for t in p['text'] if t['s'].strip()]
        rects = p['rects']; lines = p['lines']

        # ---- section titles
        secs_here = []
        for t in texts:
            m = re.match(r'^(\d+)\.\s*([A-Z0-9]+)\s*-\s*(.+)$', t['s'].strip())
            if m and t['x'] > e[2]:
                secs_here.append(dict(no=m.group(1), code=m.group(2),
                                      title=re.sub(r'\s+', ' ', m.group(3)).strip(),
                                      page=pg, y=round(t['y'], 1)))
        all_secs.extend(secs_here)

        # ---- merged anchors: equipment cell (col 1), item blocks (col 2)
        eq_rects = [r for r in rects if abs(r['x1'] - e[2]) < 3 and abs(r['x0'] - e[1]) < 4.5 and (r['y1'] - r['y0']) > 3]
        item_rects = [r for r in rects if abs(r['x0'] - e[2]) < 3 and abs(r['x1'] - e[3]) < 3 and (r['y1'] - r['y0']) > 6]
        # normalize x0/x1
        for r in eq_rects:
            r['lx'] = min(r['x0'], e[1]); r['rx'] = e[2]

        # ---- row boundaries
        ys = set()
        for l in lines:
            if 'y' in l and (l['x1'] - l['x0']) >= (e[3] - e[4]) * 1.2:
                ys.add(round(l['y'], 1))
        for r in rects:
            w = r['x1'] - r['x0']; h = r['y1'] - r['y0']
            if w >= (e[-1] - e[3]) * 0.9 and 1 < h < 26:
                ys.add(round(r['y0'], 1)); ys.add(round(r['y1'], 1))
        for r in eq_rects:
            ys.add(round(r['y0'], 1)); ys.add(round(r['y1'], 1))
        ylist = []
        for y in sorted(ys, reverse=True):
            if ylist and abs(ylist[-1] - y) < 1.2:
                continue
            ylist.append(y)

        # ---- bands
        bands = []
        for i in range(len(ylist) - 1):
            y1, y0 = ylist[i], ylist[i + 1]
            if y1 - y0 < 1.5:
                continue
            cells = defaultdict(list)
            for t in texts:
                cy = t['y'] + t.get('h', 0) * 0.3
                if y0 - 0.3 <= cy <= y1 + 0.3:
                    cells[col_of(t['x'], e)].append(t)
            bands.append(dict(y0=y0, y1=y1, cells=cells))

        # ---- checkbox rects
        boxes = []
        for r in rects:
            w = r['x1'] - r['x0']; h = r['y1'] - r['y0']
            if 3.5 <= w <= 9.5 and 3.5 <= h <= 9.5 and e[4] - 3 < r['x0'] < e[6] + 3:
                cx = (r['x0'] + r['x1']) / 2; cy = (r['y0'] + r['y1']) / 2
                sides = ['start', 'end'] if cx < (e[5] + e[6]) / 2 - 2 else ['end']
                col = 'start' if cx < (e[5] + e[6]) / 2 - 2 else 'end'
                boxes.append(dict(x0=round(r['x0'], 1), x1=round(r['x1'], 1), y0=round(r['y0'], 1), y1=round(r['y1'], 1), cy=cy, col=col))
        bb = []
        for b in boxes:
            if not any(abs(b['x0'] - o['x0']) < 1 and abs(b['y0'] - o['y0']) < 1 for o in bb):
                bb.append(b)
        boxes = bb
        # note yellow highlight
        nhl = [r for r in rects if r.get('fill') == '#ffff00' and r['x0'] > e[5] + 2 and (r['x1'] - r['x0']) > 40]

        # ---- section lookup for a y on this page
        def section_at(y):
            prev = [s for s in all_secs if s['page'] < pg or (s['page'] == pg and s['y'] >= y - 4)]
            if not prev:
                return None
            same = [s for s in prev if s['page'] == pg]
            if same:
                return min(same, key=lambda s: s['y'])
            return max(prev, key=lambda s: (s['page'], -s['y']))

        # ---- groups from equipment rects (exclude header row 'No/Equipment')
        for r in sorted(eq_rects, key=lambda r: -r['y1']):
            eq_txt = [t for t in texts if col_of(t['x'], e) == 1 and r['y0'] - 1 <= t['y'] <= r['y1'] + 1]
            no_txt = [t for t in texts if col_of(t['x'], e) == 0 and r['y0'] - 1 <= t['y'] <= r['y1'] + 1]
            equip = norm_tag(join_texts(eq_txt))
            gno = ' '.join(t['s'].strip() for t in no_txt).strip()
            if equip == 'Equipment':
                continue
            sec = section_at((r['y0'] + r['y1']) / 2)
            g = dict(section=sec['no'] if sec else None, sectionCode=sec['code'] if sec else None,
                     no=gno, equipment=equip, page=pg, y0=round(r['y0'], 1), y1=round(r['y1'], 1), rows=[])
            # bands strictly inside
            rows = []
            for b in bands:
                cy = (b['y0'] + b['y1']) / 2
                if not (r['y0'] + 0.25 < cy < r['y1'] - 0.25):
                    continue
                rows.append(b)
            # merge with item blocks (rect in items column covers row band) -> block id
            def block_of(b):
                cy = (b['y0'] + b['y1']) / 2
                cands = [ir for ir in item_rects if ir['y0'] - 0.5 <= cy <= ir['y1'] + 0.5]
                if not cands:
                    return None
                ir = min(cands, key=lambda x: (x['y1'] - x['y0']))
                return (round(ir['y0'], 1), round(ir['y1'], 1))

            blocks = {}
            for b in rows:
                bl = block_of(b)
                blocks.setdefault(bl, []).append(b)

            ordered = []
            seen = set()
            for b in rows:
                bl = block_of(b)
                key = bl if bl else ('row', round(b['y0'], 1), round(b['y1'], 1))
                if key in seen:
                    continue
                seen.add(key)
                ordered.append((bl, blocks[bl] if bl else [b]))
            for bl, brs in ordered:
                b0 = brs[0]; bN = brs[-1]
                if bl:
                    # parent item label from item column across the block
                    its = [t for t in texts if col_of(t['x'], e) == 2 and bl[0] - 1 <= t['y'] <= bl[1] + 1]
                    label = join_texts(its)
                else:
                    label = join_texts(b0['cells'].get(2, []))
                subrows = []
                # For merged block: each band is a sub-row with its own sub label / unit / boxes
                if bl:
                    for sb in brs:
                        item_extra = join_texts(sb['cells'].get(2, []))
                        subrows.append(dict(sub=join_texts(sb['cells'].get(3, [])),
                                            unit=join_texts(sb['cells'].get(6, [])),
                                            y0=round(sb['y0'], 1), y1=round(sb['y1'], 1),
                                            note=join_texts(sb['cells'].get(7, [])),
                                            sample=join_texts(sb['cells'].get(4, [])) or join_texts(sb['cells'].get(5, [])),
                                            itemExtra=item_extra,
                                            boxes=[dict(col=x['col'], x0=x['x0'], x1=x['x1'], y0=x['y0'], y1=x['y1']) for x in boxes if abs(x['cy'] - (sb['y0'] + sb['y1']) / 2) <= (sb['y1'] - sb['y0']) / 2 + 1.5],
                                            noteHL=any(abs(sb['y0'] - h['y0']) < 2.5 for h in nhl)))
                row = dict(kind='block' if bl else 'row', item=re.sub(r'\s+', ' ', label).strip(),
                           unit=join_texts(b0['cells'].get(6, [])) if not bl else '',
                           sub=join_texts(b0['cells'].get(3, [])) if not bl else '',
                           note=join_texts(b0['cells'].get(7, [])) if not bl else '',
                           sample=(join_texts(b0['cells'].get(4, [])) or join_texts(b0['cells'].get(5, []))) if not bl else '',
                           y0=round(b0['y0'], 1), y1=round(bN['y1'], 1),
                           boxes=[dict(col=x['col'], x0=x['x0'], x1=x['x1'], y0=x['y0'], y1=x['y1']) for x in boxes if abs(x['cy'] - (b0['y0'] + bN['y1']) / 2) <= (bN['y1'] - b0['y0']) / 2 + 1.5] if not bl else [],
                           noteHL=any(abs(b0['y0'] - h['y0']) < 2.5 for h in nhl),
                           subrows=subrows if bl else [])
                if not row['item'] and not row['sub'] and not row['unit'] and not row['boxes'] and not row['subrows'] and not row['sample']:
                    continue
                g['rows'].append(row)
            if g['rows']:
                out['groups'].append(g)
    # ---- finalize ids + section list ordering
    out['sections'] = sorted(all_secs, key=lambda s: (s['page'], -s['y']))
    gi = 0
    for g in out['groups']:
        gi += 1
        g['id'] = '%s-%02d' % (area, gi)
        for ri, row in enumerate(g['rows']):
            row['id'] = '%s-%02d-%02d' % (area, gi, ri + 1)
            for si, sr in enumerate(row.get('subrows', [])):
                sr['id'] = row['id'] + '-' + 'abcdefghij'[si % 10]
    return out


if __name__ == '__main__':
    dump = json.load(open(sys.argv[1]))
    res = extract(dump, sys.argv[2])
    json.dump(res, open(sys.argv[3], 'w'), indent=1)
    rows = sum(len(g['rows']) for g in res['groups'])
    subs = sum(len(r['subrows']) for g in res['groups'] for r in g['rows'])
    print(res['area'], 'sections', len(res['sections']), 'groups', len(res['groups']), 'rows', rows, 'subrows', subs)
