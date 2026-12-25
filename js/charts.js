/* ==========================================================================
   charts.js — hand-drawn SVG charts. No CDN, no build step, works offline.
   ========================================================================== */
(function (root) {
  'use strict';
  var CS = (root.CS = root.CS || {});
  CS.charts = CS.charts || {};

  var MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

  /* monthly points: area + line, one point per month */
  CS.charts.monthly = function (host, rows) {
    if (!host) return;
    if (!rows || rows.length < 2) {
      host.innerHTML = '<div class="empty" style="padding:28px 0">' +
        '<p class="muted">Not enough months yet — the chart fills in as sessions and codesheets are scored.</p></div>';
      return;
    }
    var W = 760, H = 240, P = { t: 18, r: 14, b: 30, l: 42 };
    var max = Math.max.apply(null, rows.map(function (r) { return r.points; }).concat([100]));
    var step = Math.pow(10, Math.floor(Math.log10(max)));
    max = Math.ceil(max / step) * step;

    var x = function (i) { return P.l + (i * (W - P.l - P.r)) / Math.max(1, rows.length - 1); };
    var y = function (v) { return H - P.b - (v / max) * (H - P.t - P.b); };

    var line = rows.map(function (r, i) { return (i ? 'L' : 'M') + x(i).toFixed(1) + ' ' + y(r.points).toFixed(1); }).join(' ');
    var area = line + ' L' + x(rows.length - 1).toFixed(1) + ' ' + y(0) + ' L' + x(0).toFixed(1) + ' ' + y(0) + ' Z';

    var gridLines = [0, 0.5, 1].map(function (f) {
      var v = Math.round(max * f);
      return '<line x1="' + P.l + '" x2="' + (W - P.r) + '" y1="' + y(v) + '" y2="' + y(v) +
        '" stroke="var(--border)" stroke-width="1" stroke-dasharray="' + (f === 0 ? '0' : '3 4') + '"/>' +
        '<text x="' + (P.l - 10) + '" y="' + (y(v) + 4) + '" text-anchor="end" font-size="10" fill="var(--muted)">' +
        v.toLocaleString('en-IN') + '</text>';
    }).join('');

    var xLabels = rows.map(function (r, i) {
      if (rows.length > 7 && i % 2 !== 0 && i !== rows.length - 1) return '';
      var p = r.month.split('-');
      return '<text x="' + x(i) + '" y="' + (H - 8) + '" text-anchor="middle" font-size="10" fill="var(--muted)">' +
        MON[+p[1] - 1] + " '" + p[0].slice(2) + '</text>';
    }).join('');

    var dots = rows.map(function (r, i) {
      return '<circle cx="' + x(i) + '" cy="' + y(r.points) + '" r="3.2" fill="var(--accent)" ' +
        'stroke="var(--surface)" stroke-width="2"><title>' + r.month + ': ' + r.points + ' points</title></circle>';
    }).join('');

    host.innerHTML =
      '<svg class="chart-svg" viewBox="0 0 ' + W + ' ' + H + '" role="img" aria-label="Monthly points">' +
        '<defs><linearGradient id="cs-area" x1="0" y1="0" x2="0" y2="1">' +
          '<stop offset="0%" stop-color="var(--accent)" stop-opacity="0.28"/>' +
          '<stop offset="100%" stop-color="var(--accent)" stop-opacity="0"/>' +
        '</linearGradient></defs>' +
        gridLines +
        '<path d="' + area + '" fill="url(#cs-area)"/>' +
        '<path d="' + line + '" fill="none" stroke="var(--accent)" stroke-width="2.2" stroke-linejoin="round" stroke-linecap="round"/>' +
        dots + xLabels +
      '</svg>';
  };

  /* small horizontal bars: session stars over time */
  CS.charts.bars = function (host, rows) {
    if (!host) return;
    if (!rows || !rows.length) {
      host.innerHTML = '<p class="muted" style="font-size:12px">No rated sessions yet.</p>';
      return;
    }
    host.innerHTML = rows.slice(0, 8).map(function (r) {
      var pct = (r.stars / 5) * 100;
      return '<div class="row" style="gap:10px;margin-bottom:7px">' +
        '<span class="muted" style="font-size:11px;width:64px;flex:0 0 auto">' +
        CS.ui.fmt.dateShort(r.starts_at) + '</span>' +
        '<span class="progress progress-thin grow"><span style="width:' + pct + '%"></span></span>' +
        '<span style="font-size:11px;width:26px;text-align:right;color:var(--text-dim)">' + r.stars + '★</span>' +
        '</div>';
    }).join('');
  };
})(window);
