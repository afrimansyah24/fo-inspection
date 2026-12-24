/** Shift kerja 06:00–18:00 Day, 18:00–06:00 Night (WITA). */
var Shift_ = (function () {
  function parseHm(d) {
    var s = Utilities.formatDate(d, Config_.TZ, 'yyyy-MM-dd HH:mm');
    var p = s.split(' ');
    var hm = p[1].split(':');
    return { date: p[0], h: Number(hm[0]), m: Number(hm[1]) };
  }
  function addDays(dateStr, n) {
    var d = new Date(dateStr + 'T12:00:00');
    d.setDate(d.getDate() + n);
    return Utilities.formatDate(d, Config_.TZ, 'yyyy-MM-dd');
  }
  function context(d) {
    d = d || new Date();
    var p = parseHm(d);
    var shift = (p.h >= 6 && p.h < 18) ? 'DAY' : 'NIGHT';
    var workDate = p.date;
    if (shift === 'NIGHT' && p.h < 6) workDate = addDays(p.date, -1);
    return { shift: shift, workDate: workDate, clockDate: p.date, hours: shift === 'DAY' ? '06:00–18:00' : '18:00–06:00' };
  }
  function assertFoSession(cur, date, shift) {
    if (cur.role !== 'FO') return;
    var live = context(new Date());
    var sh = String(shift || '').toUpperCase();
    var dt = String(date || '');
    if (sh !== live.shift) {
      var lbl = { DAY: 'Day', NIGHT: 'Night' };
      throw new Error('Gagal: shift ' + (lbl[sh] || sh) + ' sudah berakhir. Saat ini shift ' + (lbl[live.shift] || live.shift) + ' (' + live.hours + ' WITA). Pengisian tidak diizinkan.');
    }
    if (dt !== live.workDate) {
      throw new Error('Gagal: tanggal kerja tidak sesuai. Gunakan ' + live.workDate + ' untuk shift ' + (sh === 'DAY' ? 'Day' : 'Night') + ' (' + live.hours + ' WITA).');
    }
  }
  return { context: context, assertFoSession: assertFoSession, addDays: addDays };
})();