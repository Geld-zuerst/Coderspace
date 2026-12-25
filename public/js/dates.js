/* ==========================================================================
   dates.js — the IST calendar helpers every page needs.
   Kept separate from demo-data.js so a production build can ship without
   the demo dataset at all. All club dates are Asia/Kolkata, no DST.
   ========================================================================== */
(function (root) {
  'use strict';

  var CS = (root.CS = root.CS || {});

  var IST_FMT = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Kolkata', year: 'numeric', month: '2-digit', day: '2-digit'
  });

  function istToday() { return IST_FMT.format(new Date()); }
  function istDay(stamp) {
    if (!stamp) return '';
    var s = String(stamp);
    if (/^\d{4}-\d{2}-\d{2}$/.test(s)) return s;
    var d = new Date(s);
    return isNaN(d.getTime()) ? s.slice(0, 10) : IST_FMT.format(d);
  }
  function msUntilIstMidnight() {
    var today = istToday();
    var nextMidnight = new Date(istStamp(addDays(today, 1), 0, 0));
    return Math.max(0, nextMidnight.getTime() - Date.now());
  }

  function toDate(key) { var p = key.split('-'); return new Date(Date.UTC(+p[0], +p[1] - 1, +p[2])); }
  function toKey(d) { return d.toISOString().slice(0, 10); }
  function addDays(key, n) { var d = toDate(key); d.setUTCDate(d.getUTCDate() + n); return toKey(d); }
  function monthStart(key) { return key.slice(0, 8) + '01'; }
  function istStamp(key, hh, mm) {
    var h = String(hh).padStart(2, '0'), m = String(mm).padStart(2, '0');
    return key + 'T' + h + ':' + m + ':00+05:30';
  }

  CS.dates = {
    istToday: istToday, istDay: istDay, msUntilIstMidnight: msUntilIstMidnight,
    addDays: addDays, istStamp: istStamp,
    monthStart: monthStart, toDate: toDate, toKey: toKey
  };
  if (typeof module !== 'undefined' && module.exports) module.exports = CS.dates;
})(typeof window !== 'undefined' ? window : globalThis);
