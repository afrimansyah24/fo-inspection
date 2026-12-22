// Dump geometry + text (with widths) from a PDF form using pdfjs-dist.
// Usage: node dump_pdf.mjs <input.pdf> <out.json>
const pdfjsPath = process.env.PDFJS_PATH || 'pdfjs-dist/legacy/build/pdf.mjs';
const pdfjs = await import(pdfjsPath);
import fs from 'fs';

const [f, out] = process.argv.slice(2);
const data = new Uint8Array(fs.readFileSync(f));
const doc = await pdfjs.getDocument({ data, useSystemFonts: true }).promise;
const res = { pages: [] };
const ptsOf = (s) => { const v = Object.values(s); const pts = []; let j = 0; while (j < v.length) { const op = v[j]; if (op === 0 || op === 1) { pts.push([v[j + 1], v[j + 2]]); j += 3; } else if (op === 4 || op === 3) { j += 1; } else if (op === 2) { pts.push([v[j + 1], v[j + 2]]); j += 7; } else j += 1; } return pts; };

for (let i = 1; i <= doc.numPages; i++) {
  const page = await doc.getPage(i);
  const vp = page.getViewport({ scale: 1 });
  const ops = await page.getOperatorList();
  const OPS = pdfjs.OPS;
  let fill = '#000000';
  const rects = [], lines = [];
  for (let k = 0; k < ops.fnArray.length; k++) {
    const fn = ops.fnArray[k], a = ops.argsArray[k];
    if (fn === OPS.setFillRGBColor) fill = a[0];
    else if (fn === OPS.constructPath) {
      let sub = []; try { sub = a[1]; } catch (e) {}
      for (const s of sub) {
        const pts = ptsOf(s); if (pts.length < 2) continue;
        const xs = pts.map(q => q[0]), ys = pts.map(q => q[1]);
        const x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys);
        const w = x1 - x0, h = y1 - y0;
        if (w < 0.8 && h > 1.5) lines.push({ x: +x0.toFixed(2), y0: +y0.toFixed(2), y1: +y1.toFixed(2) });
        else if (h < 0.8 && w > 1.5) lines.push({ y: +y0.toFixed(2), x0: +x0.toFixed(2), x1: +x1.toFixed(2) });
        else if (w >= 0.8 && h >= 0.8) rects.push({ x0: +x0.toFixed(2), y0: +y0.toFixed(2), x1: +x1.toFixed(2), y1: +y1.toFixed(2), fill });
      }
    }
  }
  const tc = await page.getTextContent();
  const items = [];
  for (const it of tc.items) {
    const s = it.str; if (!s || !s.trim()) continue;
    items.push({ x: +(it.transform[4]).toFixed(2), y: +(it.transform[5]).toFixed(2),
      w: +(it.width || 0).toFixed(2), h: +(Math.hypot(it.transform[2], it.transform[3])).toFixed(2), s });
  }
  res.pages.push({ page: i, width: +vp.width.toFixed(2), height: +vp.height.toFixed(2), rects, lines, text: items });
  console.log(`page ${i}: rects ${rects.length} lines ${lines.length} text ${items.length}`);
}
fs.writeFileSync(out, JSON.stringify(res));
console.log('wrote', out);
