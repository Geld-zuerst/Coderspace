/* ==========================================================================
   pages/session.js — one session, ranked. The contest scoreboard.
   ========================================================================== */
(function () {
  'use strict';
  var CS = window.CS;
  var ui = CS.ui;
  var host = document.getElementById('session-host');
  var state = { id: null, me: null, role: 'student', board: null };

  ui.boot({ active: 'sessions' }).then(function (ctx) {
    state.me = ctx.profile;
    state.role = ctx.role;
    var id = new URLSearchParams(location.search).get('id');
    if (!id) {
      host.innerHTML = ui.empty('Pick a session', 'Open a session from the sessions page to see its scoreboard.', 'calendar');
      return;
    }
    state.id = id;
    return CS.api.getSessionBoard(id).then(function (board) {
      state.board = board;
      render();
    }).catch(function (err) {
      host.innerHTML = ui.empty('Could not open this session', err.message, 'alert');
    });
  });

  function render() {
    var b = state.board;
    if (!b || !b.session) {
      host.innerHTML = ui.empty('Session not found', 'It may have been deleted.', 'alert');
      return;
    }
    var s = b.session;
    var rows = b.rows || [];
    var mine = rows.filter(function (r) { return r.student_id === state.me.id; })[0];
    var isPast = new Date(s.starts_at) < new Date();
    var rated = rows.filter(function (r) { return r.stars; }).length;
    var starsGiven = rows.reduce(function (a, r) { return a + (r.stars || 0); }, 0);
    var avg = rated ? (starsGiven / rated) : 0;

    document.title = s.title + ' · Scoreboard · Coderspace';

    host.innerHTML =
      '<section class="card card-pad session-hero">' +
        '<div class="row-between wrap" style="gap:12px;align-items:flex-start">' +
          '<div style="min-width:0">' +
            '<div class="session-status">' +
              '<span class="live-dot"></span>' +
              '<span>' + (isPast ? 'Final' : 'Upcoming') + '</span><span class="sep">/</span>' +
              '<span>' + s.mode + '</span><span class="sep">/</span>' +
              '<span>' + ui.fmt.weekday(s.starts_at) + ', ' + ui.fmt.date(s.starts_at) + '</span><span class="sep">/</span>' +
              '<span>' + ui.fmt.time(s.starts_at) + ' IST</span><span class="sep">/</span>' +
              '<span>' + (isPast ? 'rated session' : ui.fmt.relative(s.starts_at)) + '</span>' +
            '</div>' +
            '<h1 style="font-size:26px;letter-spacing:-0.03em">' + ui.esc(s.title) + '</h1>' +
            '<p class="lead" style="margin-top:6px;max-width:64ch">' + ui.esc(s.description || '') + '</p>' +
            '<div class="row-tight wrap" style="gap:14px;margin-top:12px;font-size:12px;color:var(--muted)">' +
              (s.mode === 'online'
                ? '<span class="row-tight" style="gap:5px">' + ui.icon('link') + ui.esc(s.meeting_url || 'Link on RSVP') + '</span>'
                : '<span class="row-tight" style="gap:5px">' + ui.icon('pin') + ui.esc(s.venue || 'Venue TBC') + '</span>') +
              '<span>' + rows.length + ' participants</span>' +
              '<span>' + rated + ' rated</span>' +
            '</div>' +
          '</div>' +
          '<div class="session-hero-stats">' +
            '<div><b>' + (mine && mine.position ? '#' + mine.position : '—') + '</b><span>your position</span></div>' +
            '<div><b>' + (mine && mine.stars ? mine.stars + '★' : '—') + '</b><span>your stars</span></div>' +
            '<div><b>' + avg.toFixed(2) + '</b><span>average</span></div>' +
          '</div>' +
        '</div>' +
      '</section>' +

      (mine ? '<div class="you-strip" style="margin-top:16px">' +
        '<span class="chip chip-accent">' + ui.icon('user') + 'You</span>' +
        '<span>Ranked <b>#' + mine.position + '</b> of ' + rows.length + ' in this session</span>' +
        '<span class="muted">·</span><span><b>' + (mine.points || 0) + '</b> pts</span>' +
        '<span class="muted">·</span><span>' + (mine.stars ? mine.stars + ' stars' : 'not rated yet') + '</span>' +
        '<span class="spacer"></span>' +
        '<a href="profile.html" class="btn btn-sm btn-outline">My profile' + ui.icon('chevron') + '</a>' +
      '</div>' : '') +

      (rows.length ? '<div class="session-stage">' +
        '<div class="podium" style="margin-bottom:0">' + podium(rows) + '</div>' +
        '<div class="card card-pad star-card">' +
          '<span class="eyebrow">Star distribution</span>' +
          '<h3 style="font-size:15px;margin:2px 0 12px">How the room was rated</h3>' +
          '<div class="star-spread">' + starSpread(rows) + '</div>' +
        '</div>' +
      '</div>' : '') +

      '<section class="card" style="margin-top:20px">' +
        '<div class="card-head">' +
          '<div><span class="eyebrow">Session standings</span><h3 style="margin-top:2px">Stars decide the order</h3></div>' +
          '<span class="chip">' + starsGiven + ' stars awarded</span>' +
        '</div>' +
        '<div class="board-head board-head-session">' +
          '<span>#</span><span>Student</span><span>Stars</span><span>Points</span><span>Rank</span><span>Streak</span>' +
        '</div>' +
        '<div class="board" id="session-board">' + boardRows(rows) + '</div>' +
      '</section>' +

      (rows.length ? '' : ui.empty('No one marked present yet',
        state.role === 'admin' ? 'Open Sessions and mark attendance to start the scoreboard.' : 'Attendance is marked by an admin after the session.',
        'users'));

    var board = document.getElementById('session-board');
    if (board) {
      board.querySelectorAll('[data-count]').forEach(function (el, i) {
        if (i > 14) return;
        ui.countUp(el, Number(el.getAttribute('data-count')));
      });
    }
  }

  function podium(rows) {
    var top = rows.slice(0, 3);
    if (top.length < 3) return '';
    var order = [top[1], top[0], top[2]];
    var places = [2, 1, 3];
    return order.map(function (r, i) {
      var place = places[i];
      return '<a class="podium-card" data-place="' + place + '" href="profile.html?id=' + encodeURIComponent(r.student_id) + '">' +
        (place === 1 ? '<span class="podium-crown">' + ui.icon('crown') + '</span>' : '') +
        '<span class="podium-place">' + (place === 1 ? '1st' : place === 2 ? '2nd' : '3rd') + '</span>' +
        ui.avatar({ full_name: r.full_name, avatar_url: r.avatar_url }, 'lg') +
        '<span class="podium-name">' + ui.esc(r.full_name) + '</span>' +
        '<span class="podium-score">' + (r.points || 0) + '<small>pts</small></span>' +
        '<span class="podium-meta">' + (r.stars ? ui.stars(r.stars) : '<span class="chip">Unrated</span>') + '</span>' +
      '</a>';
    }).join('');
  }

  function starSpread(rows) {
    var counts = { 5: 0, 4: 0, 3: 0, 2: 0, 1: 0 };
    rows.forEach(function (r) { if (r.stars) counts[r.stars] = (counts[r.stars] || 0) + 1; });
    var max = Math.max.apply(null, [1].concat(Object.keys(counts).map(function (k) { return counts[k]; })));
    return [5, 4, 3, 2, 1].map(function (star) {
      var n = counts[star] || 0;
      return '<div class="star-spread-row">' +
        '<span>' + star + ' star' + (star > 1 ? 's' : '') + '</span>' +
        '<span class="bar"><i style="width:' + Math.round((n / max) * 100) + '%"></i></span>' +
        '<b>' + n + '</b></div>';
    }).join('');
  }

  function boardRows(rows) {
    if (!rows.length) return '';
    return rows.map(function (r, i) {
      var mine = r.student_id === state.me.id;
      return '<a class="board-row board-row-session board-row-link' + (mine ? ' is-me' : '') + '" href="profile.html?id=' + encodeURIComponent(r.student_id) + '" style="animation-delay:' + Math.min(i * 18, 260) + 'ms">' +
        '<span class="board-rank' + (r.position <= 3 ? ' top' : '') + '">' + r.position + '</span>' +
        '<div class="board-person">' + ui.avatar({ full_name: r.full_name, avatar_url: r.avatar_url }) +
          '<div style="min-width:0"><div class="name">' + ui.esc(r.full_name) +
            (mine ? ' <span class="chip chip-accent" style="height:18px;font-size:10px">You</span>' : '') + '</div>' +
            '<div class="sub">' + ui.esc(r.roll_no || '') + '</div></div></div>' +
        '<div class="board-stars">' + (r.stars ? ui.stars(r.stars) : '<span class="muted" style="font-size:11px">unrated</span>') + '</div>' +
        '<div class="board-score" data-count="' + (r.points || 0) + '">' + (r.points || 0) + '</div>' +
        '<div>' + ui.rankChip(r.rank_badge || 'C') + '</div>' +
        '<div class="board-streak">' + ui.icon('flame') + (r.current_streak || 0) + 'd</div>' +
      '</a>';
    }).join('');
  }
})();
