/* ==========================================================================
   calendar.js — the one-year activity heatmap (GitHub style, 53 x 7).
   ========================================================================== */
(function (root) {
  'use strict';
  var CS = (root.CS = root.CS || {});

  function parse(key) { var p = key.split('-'); return new Date(Date.UTC(+p[0], +p[1] - 1, +p[2])); }
  function keyOf(d) { return d.toISOString().slice(0, 10); }
  function add(d, n) { var c = new Date(d.getTime()); c.setUTCDate(c.getUTCDate() + n); return c; }

  var MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

  function level(n) {
    if (!n) return 0;
    if (n >= 4) return 4;
    return n;
  }

  CS.charts = CS.charts || {};

  CS.charts.calendar = function (host, data) {
    if (!host || !data) return;
    var start = parse(data.start);
    var end = parse(data.end);
    var counts = data.counts || {};
    var total = 0;
    Object.keys(counts).forEach(function (k) { total += counts[k]; });

    /* start the grid on the Sunday of the first week */
    var gridStart = add(start, -start.getUTCDay());
    var cols = [];
    var cursor = new Date(gridStart.getTime());
    var guard = 0;
    while (cursor <= end && guard < 60) {
      var col = [];
      for (var i = 0; i < 7; i++) col.push(new Date(cursor.getTime() + i * 86400000));
      cols.push(col);
      cursor = add(cursor, 7);
      guard++;
    }

    var todayKey = data.end;

    /* month labels */
    var labels = [];
    var lastMonth = -1;
    cols.forEach(function (col, ci) {
      var first = col[0];
      var month = first.getUTCMonth();
      if (month !== lastMonth && ci < cols.length - 1) {
        lastMonth = month;
        labels.push({ ci: ci, text: MON[month] });
      }
    });

    var monthsHtml = labels.map(function (l) {
      return '<span class="heat-month" style="grid-column:' + (l.ci + 1) + '">' + l.text + '</span>';
    }).join('');

    var cells = '';
    var activeDays = 0;
    cols.forEach(function (col) {
      col.forEach(function (d) {
        var k = keyOf(d);
        var n = counts[k] || 0;
        var inRange = k >= data.start && k <= data.end;
        var lvl = inRange ? level(n) : 0;
        if (inRange && n) activeDays++;
        cells += '<span class="heat-cell" data-level="' + lvl + '"' +
          (k === todayKey ? ' data-today="true"' : '') +
          (inRange ? '' : ' style="opacity:.25"') +
          ' title="' + k + ' · ' + (n ? n + ' approved submission' + (n > 1 ? 's' : '') : 'no activity') + '"></span>';
      });
    });

    host.innerHTML =
      '<div class="calendar-wrap">' +
        '<div class="calendar-months" style="grid-template-columns:repeat(' + cols.length + ',12px)">' + monthsHtml + '</div>' +
        '<div class="calendar-body">' +
          '<div class="calendar-days">' +
            ['', 'M', '', 'W', '', 'F', ''].map(function (d) { return '<span>' + d + '</span>'; }).join('') +
          '</div>' +
          '<div class="heatmap" style="grid-template-columns:repeat(' + cols.length + ',12px);grid-auto-flow:row dense;grid-template-rows:none">' +
            cells +
          '</div>' +
        '</div>' +
      '</div>';

    /* the heatmap needs column-major flow: undo the row flow used above */
    var grid = host.querySelector('.heatmap');
    grid.style.gridAutoFlow = 'column';
    grid.style.gridTemplateRows = 'repeat(7, 12px)';
    grid.style.gridTemplateColumns = 'repeat(' + cols.length + ', 12px)';

    return { total: total, activeDays: activeDays };
  };
})(window);
