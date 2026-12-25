/* ==========================================================================
   pages/leaderboard.js
   ========================================================================== */
(function () {
  'use strict';
  var CS = window.CS;
  var ui = CS.ui;
  var state = { scope: 'month', month: null, rankFilter: 'all', rows: [], allTime: {}, me: null, months: [] };

  var boardEl = document.getElementById('board');
  var podiumEl = document.getElementById('podium');
  var stripEl = document.getElementById('you-strip');
  var countEl = document.getElementById('board-count');
  var monthSelect = document.getElementById('month-select');
  var rankFilter = document.getElementById('rank-filter');
  var exportBtn = document.getElementById('export-csv');

  ui.boot({ active: 'leaderboard' }).then(function (ctx) {
    state.me = ctx.profile;
    boardEl.innerHTML = ui.skeletonRows(8);
    return Promise.all([CS.api.listMonths(), CS.api.getLeaderboard(null)]);
  }).then(function (res) {
    state.months = res[0] || { available: [], closed: [] };
    state.allTime = {};
    (res[1] || []).forEach(function (r) { state.allTime[r.student_id] = r; });
    var available = state.months.available || [];
    var thisMonth = ui.fmt.istToday().slice(0, 7);
    if (available.indexOf(thisMonth) === -1) available = [thisMonth].concat(available);
    state.month = available[0];
    monthSelect.innerHTML = available.slice(0, 12).map(function (m) {
      return '<option value="' + m + '">' + ui.fmt.month(m) + '</option>';
    }).join('');
    monthSelect.value = state.month;
    return load();
  }).catch(function (err) {
    boardEl.innerHTML = ui.empty('Could not load the board', err.message, 'alert');
  });

  function load() {
    boardEl.innerHTML = ui.skeletonRows(8);
    var month = state.scope === 'month' ? state.month : null;
    return CS.api.getLeaderboard(month).then(function (rows) {
      state.rows = rows || [];
      render();
    }).catch(function (err) {
      boardEl.innerHTML = ui.empty('Could not load the board', err.message, 'alert');
    });
  }

  function filteredRows() {
    var q = document.getElementById('board-search').value.trim().toLowerCase();
    var rf = state.rankFilter || 'all';
    return state.rows.filter(function (r) {
      if (rf !== 'all' && (r.rank_badge || 'C') !== rf) return false;
      return !q || String(r.full_name || '').toLowerCase().indexOf(q) !== -1 || String(r.roll_no || '').toLowerCase().indexOf(q) !== -1;
    });
  }

  function render() {
    var q = document.getElementById('board-search').value.trim();
    var rf = state.rankFilter || 'all';
    var rows = filteredRows();
    var isFiltered = !!(q || rf !== 'all');
    countEl.textContent = (isFiltered ? rows.length + ' of ' + state.rows.length : state.rows.length) + ' students · ' +
      (state.scope === 'month' ? ui.fmt.month(state.month) : 'all time');

    document.getElementById('board-eyebrow').textContent =
      'Coderspace · ' + (state.scope === 'month' ? ui.fmt.month(state.month) : 'All-time standings');

    var monthPoints = state.rows.reduce(function (a, r) { return a + r.total_score; }, 0);
    var bestStreak = state.rows.reduce(function (a, r) { return Math.max(a, r.current_streak || 0); }, 0);
    var hero = document.getElementById('hero-stats');
    if (hero) {
      hero.innerHTML =
        '<div class="hero-stat"><b data-count="' + state.rows.length + '">' + state.rows.length + '</b><span>Students</span></div>' +
        '<div class="hero-stat"><b data-count="' + monthPoints + '">' + ui.fmt.num(monthPoints) + '</b><span>Points on the board</span></div>' +
        '<div class="hero-stat"><b data-count="' + bestStreak + '">' + bestStreak + '</b><span>Longest live streak</span></div>';
      hero.querySelectorAll('[data-count]').forEach(function (el) {
        ui.countUp(el, Number(el.getAttribute('data-count')));
      });
    }

    renderPodium(state.rows);
    renderStrip();

    if (!rows.length) {
      boardEl.innerHTML = ui.empty(isFiltered ? 'No matching students' : 'Nobody on the board yet',
        isFiltered ? 'Try clearing your search or rank filter.' : 'Scores appear once sessions are rated and codesheet answers are approved.', 'search');
      return;
    }

    boardEl.innerHTML = rows.map(function (r, i) {
      var mine = state.me && r.student_id === state.me.id;
      var rankKey = 'rank-' + String(r.rank_badge || 'C').toLowerCase();
      var all = (state.allTime && state.allTime[r.student_id]) || r;
      var next = CS.api.nextRank(all.total_score, all.avg_stars);
      var pct = next && next.next ? Math.max(3, Math.min(100, next.score_pct)) : 100;
      var nextLabel = next && next.next ? next.score_left + ' pts to ' + ui.RANK_NAME[next.next.rank] : 'Top rank reached';
      return '<a class="board-row board-row-link ' + rankKey + (mine ? ' is-me' : '') + '" href="profile.html?id=' + encodeURIComponent(r.student_id) + '" style="animation-delay:' + Math.min(i * 18, 260) + 'ms">' +
        '<span class="board-rank' + (r.position <= 3 ? ' top' : '') + '">' + r.position + '</span>' +
        '<div class="board-person">' + ui.avatar({ full_name: r.full_name, avatar_url: r.avatar_url }) +
          '<div style="min-width:0"><div class="name">' + ui.esc(r.full_name) + (mine ? ' <span class="chip chip-accent" style="height:18px;font-size:10px">You</span>' : '') + '</div>' +
          '<div class="sub">' + ui.esc(r.roll_no || '') + '</div>' +
          '<span class="board-progress" data-tip="' + ui.esc(nextLabel) + '">' +
            '<i style="width:' + pct + '%"></i></span></div></div>' +
        '<div>' + ui.rankChip(r.rank_badge) + '</div>' +
        '<div class="board-stars"><b>' + r.star_sum + '</b> ★</div>' +
        '<div class="board-score" data-count="' + r.total_score + '">' + ui.fmt.num(r.total_score) + '</div>' +
        '<div class="board-streak">' + ui.icon('flame') + (r.current_streak || 0) + 'd</div>' +
      '</a>';
    }).join('');

    boardEl.querySelectorAll('[data-count]').forEach(function (el, i) {
      if (i > 14) return;
      ui.countUp(el, Number(el.getAttribute('data-count')));
    });
  }

  function renderPodium(rows) {
    var top = rows.slice(0, 3);
    if (top.length < 3) { podiumEl.innerHTML = ''; return; }
    var order = [top[1], top[0], top[2]];   // 2nd, 1st, 3rd
    var places = [2, 1, 3];
    podiumEl.innerHTML = order.map(function (r, i) {
      var place = places[i];
      return '<a class="podium-card" data-place="' + place + '" href="profile.html?id=' + encodeURIComponent(r.student_id) + '">' +
        (place === 1 ? '<span class="podium-crown">' + ui.icon('crown') + '</span>' : '') +
        '<span class="podium-place">' + (place === 1 ? '1st' : place === 2 ? '2nd' : '3rd') + '</span>' +
        ui.avatar({ full_name: r.full_name, avatar_url: r.avatar_url }, 'lg') +
        '<span class="podium-name">' + ui.esc(r.full_name) + '</span>' +
        '<span class="podium-score"><span data-count="' + r.total_score + '">' + ui.fmt.num(r.total_score) + '</span><small>pts</small></span>' +
        '<span class="podium-meta">' + ui.rankChip(r.rank_badge) + '</span>' +
      '</a>';
    }).join('');
    podiumEl.querySelectorAll('[data-count]').forEach(function (el) {
      ui.countUp(el, Number(el.getAttribute('data-count')), { duration: 1100 });
    });
  }

  function renderStrip() {
    if (!state.me) { stripEl.hidden = true; return; }
    var mine = state.rows.filter(function (r) { return r.student_id === state.me.id; })[0];
    if (!mine) {
      stripEl.hidden = true;
      return;
    }
    stripEl.hidden = false;
    stripEl.innerHTML =
      '<span class="chip chip-accent">' + ui.icon('user') + 'You</span>' +
      '<span>Ranked <b>#' + mine.position + '</b> of ' + state.rows.length + ' this ' + (state.scope === 'month' ? 'month' : 'season') + '</span>' +
      '<span class="muted">·</span><span><b>' + ui.fmt.num(mine.total_score) + '</b> pts</span>' +
      '<span class="muted">·</span><span>' + mine.current_streak + '-day streak</span>' +
      '<span class="spacer"></span>' +
      '<a href="profile.html" class="btn btn-sm btn-outline">View my profile' + ui.icon('chevron') + '</a>';
  }

  function csvCell(v) {
    var s = String(v == null ? '' : v);
    if (/[",\n\r]/.test(s)) return '"' + s.replace(/"/g, '""') + '"';
    return s;
  }

  function exportCsv() {
    var rows = filteredRows();
    if (!rows.length) {
      ui.toast('Nothing to export for this filter.', { type: 'error' });
      return;
    }
    var header = ['Position', 'Name', 'Roll No', 'Rank', 'Stars', 'Avg Stars', 'Points', 'Streak (days)', 'Active Days'];
    var lines = [header.join(',')].concat(rows.map(function (r) {
      return [
        r.position, r.full_name, r.roll_no || '', r.rank_badge || 'C',
        r.star_sum || 0, Number(r.avg_stars || 0).toFixed(2),
        r.total_score || 0, r.current_streak || 0, r.active_days || 0
      ].map(csvCell).join(',');
    }));
    var blob = new Blob([lines.join('\n')], { type: 'text/csv;charset=utf-8;' });
    var url = URL.createObjectURL(blob);
    var a = document.createElement('a');
    a.href = url;
    a.download = 'coderspace-leaderboard-' + (state.scope === 'month' ? state.month : 'all-time') + '.csv';
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
    ui.toast('Exported ' + rows.length + ' rows to CSV.', { title: 'Download ready', type: 'success' });
  }

  /* controls */
  document.getElementById('scope-tabs').addEventListener('click', function (e) {
    var btn = e.target.closest('[data-scope]');
    if (!btn) return;
    state.scope = btn.getAttribute('data-scope');
    this.querySelectorAll('button').forEach(function (b) { b.setAttribute('aria-selected', String(b === btn)); });
    monthSelect.style.visibility = state.scope === 'month' ? 'visible' : 'hidden';
    load();
  });

  monthSelect.addEventListener('change', function () {
    state.month = monthSelect.value;
    load();
  });

  if (rankFilter) {
    rankFilter.addEventListener('change', function () {
      state.rankFilter = rankFilter.value;
      render();
    });
  }

  if (exportBtn) exportBtn.addEventListener('click', exportCsv);

  document.getElementById('board-search').addEventListener('input', ui.debounce(function () {
    render();
  }, 140));
})();
