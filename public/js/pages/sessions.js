/* ==========================================================================
   pages/sessions.js
   ========================================================================== */
(function () {
  'use strict';
  var CS = window.CS;
  var ui = CS.ui;
  var host = document.getElementById('session-host');
  var state = { scope: 'upcoming', sessions: [], me: null, role: 'student', students: [] };

  ui.boot({ active: 'sessions' }).then(function (ctx) {
    state.me = ctx.profile;
    state.role = ctx.role;
    if (state.role === 'admin') document.getElementById('new-session').hidden = false;
    return load();
  });

  function load() {
    host.innerHTML = '<div class="session-grid"><div class="skeleton" style="height:200px"></div><div class="skeleton" style="height:200px"></div></div>';
    return CS.api.listSessions().then(function (rows) {
      state.sessions = rows;
      render();
    }).catch(function (err) {
      host.innerHTML = ui.empty('Could not load sessions', err.message, 'alert');
    });
  }

  function render() {
    var upcoming = state.sessions.filter(function (s) { return !s.is_past; }).sort(function (a, b) {
      return a.starts_at < b.starts_at ? -1 : 1;
    });
    var past = state.sessions.filter(function (s) { return s.is_past; });
    var rows = state.scope === 'upcoming' ? upcoming : past;

    if (!rows.length) {
      host.innerHTML = ui.empty(
        state.scope === 'upcoming' ? 'No session scheduled' : 'No past sessions yet',
        state.scope === 'upcoming'
          ? 'The next monthly session will show up here as soon as an admin publishes it.'
          : 'Once a session happens and attendance is marked, it appears here with its stars.',
        'calendar');
      return;
    }

    var extra = '';
    if (state.scope === 'upcoming' && past.length) {
      extra = '<div class="section-head" style="margin-top:32px">' +
          '<h2>Recently finished</h2>' +
          '<button class="btn btn-sm btn-outline" data-see-past>All past sessions' + ui.icon('chevron') + '</button>' +
        '</div>' +
        '<div class="session-grid">' + past.slice(0, 3).map(card).join('') + '</div>';
    }

    host.innerHTML = '<div class="session-grid">' + rows.map(card).join('') + '</div>' + extra;
    host.querySelectorAll('[data-session]').forEach(function (el) {
      el.addEventListener('click', function (e) {
        if (e.target.closest('[data-rate]')) return;
        location.href = 'session.html?id=' + encodeURIComponent(el.getAttribute('data-session'));
      });
      el.addEventListener('keydown', function (e) {
        if (e.key !== 'Enter' && e.key !== ' ') return;
        if (e.target.closest('[data-rate]')) return;
        e.preventDefault();
        location.href = 'session.html?id=' + encodeURIComponent(el.getAttribute('data-session'));
      });
    });
    host.querySelectorAll('[data-rate]').forEach(function (btn) {
      btn.addEventListener('click', function (e) {
        e.stopPropagation();
        open(btn.getAttribute('data-rate'));
      });
    });
    var seePast = host.querySelector('[data-see-past]');
    if (seePast) seePast.addEventListener('click', function () {
      state.scope = 'past';
      document.querySelectorAll('#scope-tabs button').forEach(function (b) {
        b.setAttribute('aria-selected', String(b.getAttribute('data-scope') === 'past'));
      });
      render();
    });
  }

  function card(s) {
    var when = new Date(s.starts_at);
    var modeChip = s.mode === 'online'
      ? '<span class="chip chip-online">' + ui.icon('video') + 'Online</span>'
      : '<span class="chip chip-offline">' + ui.icon('pin') + 'Offline</span>';
    var where = s.mode === 'online'
      ? '<span class="where">' + ui.icon('link') + '<span>' + ui.esc(s.meeting_url || 'Link on RSVP') + '</span></span>'
      : '<span class="where">' + ui.icon('pin') + '<span>' + ui.esc(s.venue || 'Venue TBC') + '</span></span>';
    var starsLine = '';
    if (s.is_past) {
      starsLine = s.my_stars
        ? '<span class="row-tight" style="gap:5px">' + ui.stars(s.my_stars) + '<span class="muted" style="font-size:11px">your rating</span></span>'
        : '<span class="muted" style="font-size:11.5px">' + (s.my_participation ? 'Awaiting rating' : 'You were not marked present') + '</span>';
    } else {
      starsLine = '<span class="chip chip-accent">' + ui.icon('clock') + ui.fmt.relative(s.starts_at) + '</span>';
    }

    return '<article class="session-card' + (s.is_past ? '' : ' is-upcoming') + '" data-session="' + s.id + '" tabindex="0" role="button">' +
      '<div class="row-between">' + modeChip +
        '<span class="muted" style="font-size:11px">' + ui.fmt.weekday(s.starts_at) + '</span></div>' +
      '<div class="session-when">' + ui.icon('calendar') +
        ui.fmt.dateShort(when) + ' · ' + ui.fmt.time(when) + ' IST</div>' +
      '<div><h3>' + ui.esc(s.title) + '</h3><p style="margin-top:6px">' + ui.esc(s.description || '') + '</p></div>' +
      '<div class="session-foot">' + where + starsLine + '</div>' +
      '<div class="row-between" style="padding-top:2px">' +
        '<span class="muted" style="font-size:11.5px">' + s.participant_count + ' on the board</span>' +
        '<span class="row-tight" style="gap:6px">' +
          (state.role === 'admin' ? '<button class="btn btn-xs" data-rate="' + s.id + '">' + ui.icon('star') + 'Rate</button>' : '') +
          '<span class="btn btn-xs btn-outline">Scoreboard' + ui.icon('chevron') + '</span>' +
        '</span>' +
      '</div>' +
    '</article>';
  }

  /* ---------------------------------------------------------------- detail */
  function open(id) {
    var s = state.sessions.filter(function (x) { return x.id === id; })[0];
    if (!s) return;
    var isAdmin = state.role === 'admin';
    var rows = s.participants.map(function (p) {
      return '<div class="rate-row" data-student="' + p.student_id + '">' +
        '<div class="row-tight" style="gap:9px;min-width:0">' + ui.avatar({ full_name: p.full_name }) +
          '<div style="min-width:0"><div style="font-size:12.5px;color:var(--text);white-space:nowrap;overflow:hidden;text-overflow:ellipsis">' +
          ui.esc(p.full_name) + '</div><div class="muted" style="font-size:11px">' + ui.esc(p.roll_no || '') + '</div></div></div>' +
        '<div>' + (p.stars ? ui.stars(p.stars) : '<span class="chip chip-pending">Unrated</span>') + '</div>' +
        '<div style="width:34px;text-align:right;font-size:11.5px;color:var(--muted)">' + (p.stars ? '+' + p.stars * 10 : '—') + '</div>' +
      '</div>';
    }).join('');

    var body =
      '<div class="row wrap" style="gap:8px">' +
        (s.mode === 'online' ? '<span class="chip chip-online">' + ui.icon('video') + 'Online</span>'
          : '<span class="chip chip-offline">' + ui.icon('pin') + 'Offline</span>') +
        '<span class="chip">' + ui.fmt.weekday(s.starts_at) + ', ' + ui.fmt.date(s.starts_at) + ' · ' + ui.fmt.time(s.starts_at) + ' IST</span>' +
        (s.is_past ? '<span class="chip">Past</span>' : '<span class="chip chip-accent">' + ui.fmt.relative(s.starts_at) + '</span>') +
      '</div>' +
      '<p class="lead">' + ui.esc(s.description || '') + '</p>' +
      '<div class="kv">' +
        (s.mode === 'online'
          ? '<dt>Meeting link</dt><dd>' + (ui.safeUrl(s.meeting_url) ? '<a href="' + ui.esc(ui.safeUrl(s.meeting_url)) + '" target="_blank" rel="noopener">Join</a>' : '—') + '</dd>'
          : '<dt>Venue</dt><dd>' + ui.esc(s.venue || '—') + '</dd>') +
        '<dt>Participants</dt><dd>' + s.participant_count + '</dd>' +
        '<dt>Points on offer</dt><dd>' + s.participant_count * 50 + ' max</dd>' +
      '</div>' +
      '<div><div class="row-between" style="margin-bottom:6px"><h4>Who came</h4>' +
        (isAdmin ? '<span class="muted" style="font-size:11px">Tap a star to rate</span>' : '') + '</div>' +
        (s.participants.length ? rows : ui.empty('Nobody marked yet', 'Admins mark attendance after the session.', 'users')) +
      '</div>';

    var footer = '<button class="btn" data-close>Close</button>' +
      (isAdmin ? '<button class="btn btn-primary" data-rate-all>' + ui.icon('star') + 'Mark attendance &amp; rate</button>' : '');

    var m = ui.modal({
      title: s.title, subtitle: ui.fmt.date(s.starts_at) + ' · ' + s.mode, body: body, footer: footer, wide: true
    });

    if (isAdmin) {
      m.el.querySelector('[data-rate-all]').addEventListener('click', function () { ratePanel(s, m); });
    }
  }

  function ratePanel(s, m) {
    m.close();
    CS.api.listStudents().then(function (students) {
      var participating = {};
      s.participants.forEach(function (p) { participating[p.student_id] = p; });
      var body =
        '<p class="lead" style="font-size:12.5px">Tick everyone who attended, then set 1 to 5 stars. A rating cannot exist for a student who is not marked present — the database enforces it.</p>' +
        '<div id="rate-list" style="max-height:46vh;overflow:auto">' +
        students.map(function (st) {
          var p = participating[st.id];
          var stars = p && p.stars ? p.stars : 0;
          return '<div class="rate-row" data-student="' + st.id + '">' +
            '<label class="check" style="min-width:0"><input type="checkbox" data-present ' + (p ? 'checked' : '') + '>' +
              '<span style="min-width:0"><span style="display:block;font-size:12.5px;color:var(--text);white-space:nowrap;overflow:hidden;text-overflow:ellipsis">' +
              ui.esc(st.full_name) + '</span><span class="muted" style="font-size:11px">' + ui.esc(st.roll_no || '') + '</span></span></label>' +
            '<div class="star-picker" data-stars="' + stars + '">' +
              [1, 2, 3, 4, 5].map(function (n) {
                return '<button type="button" data-v="' + n + '" class="' + (n <= stars ? 'on' : '') + '" aria-label="' + n + ' stars">' +
                  '<svg viewBox="0 0 24 24" fill="' + (n <= stars ? 'currentColor' : 'none') + '" stroke="currentColor" stroke-width="1.5">' +
                  '<path d="m12 3 2.9 5.9 6.1.9-4.5 4.3 1.1 6.1L12 17.4 6.4 20.2l1.1-6.1L3 9.8l6.1-.9z"/></svg></button>';
              }).join('') + '</div>' +
            '<span style="width:30px;text-align:right;font-size:11.5px;color:var(--muted)" data-pts>' + (stars ? '+' + stars * 10 : '—') + '</span>' +
          '</div>';
        }).join('') + '</div>';

      var panel = ui.modal({
        title: 'Attendance and stars', subtitle: s.title, body: body, wide: true,
        okLabel: 'Save', footer: '<button class="btn" data-close>Cancel</button>' +
          '<button class="btn btn-primary" data-save>Save ratings</button>'
      });

      panel.el.querySelectorAll('.star-picker').forEach(function (picker) {
        picker.addEventListener('click', function (e) {
          var btn = e.target.closest('[data-v]');
          if (!btn) return;
          var v = Number(btn.getAttribute('data-v'));
          picker.setAttribute('data-stars', String(v));
          picker.querySelectorAll('[data-v]').forEach(function (b) {
            var on = Number(b.getAttribute('data-v')) <= v;
            b.classList.toggle('on', on);
            b.querySelector('svg').setAttribute('fill', on ? 'currentColor' : 'none');
          });
          var row = picker.closest('.rate-row');
          row.querySelector('[data-present]').checked = true;
          row.querySelector('[data-pts]').textContent = '+' + v * 10;
        });
      });

      panel.el.querySelector('[data-save]').addEventListener('click', function (e) {
        var btn = e.currentTarget;
        btn.classList.add('is-loading');
        var jobs = [];
        panel.el.querySelectorAll('.rate-row').forEach(function (row) {
          var sid = row.getAttribute('data-student');
          var present = row.querySelector('[data-present]').checked;
          var stars = Number(row.querySelector('.star-picker').getAttribute('data-stars'));
          var had = !!participating[sid];
          if (present && (!had || (participating[sid].stars || 0) !== stars)) {
            jobs.push(CS.api.markAttendance(s.id, sid, true).then(function () {
              if (stars > 0) return CS.api.rateParticipant(s.id, sid, stars);
            }));
          } else if (!present && had) {
            jobs.push(CS.api.markAttendance(s.id, sid, false));
          }
        });
        Promise.all(jobs).then(function () {
          btn.classList.remove('is-loading');
          panel.close();
          ui.toast('Attendance and stars saved.', { title: 'Session updated', type: 'success' });
          load();
        }).catch(function (err) {
          btn.classList.remove('is-loading');
          ui.toast(err.message, { type: 'error' });
        });
      });
    });
  }

  /* ------------------------------------------------------------ new session */
  document.getElementById('new-session').addEventListener('click', function () {
    var body =
      '<div class="form-grid">' +
        '<div class="field full"><label for="s-title">Title</label>' +
          '<input class="input" id="s-title" placeholder="Monthly Session · Graph Algorithms"></div>' +
        '<div class="field full"><label for="s-desc">Description</label>' +
          '<textarea class="textarea" id="s-desc" style="font-family:var(--font-sans);font-size:13px;min-height:70px" placeholder="What the session covers"></textarea></div>' +
        '<div class="field"><label for="s-mode">Mode</label>' +
          '<select class="select" id="s-mode"><option value="offline">Offline</option><option value="online">Online</option></select></div>' +
        '<div class="field"><label for="s-date">Date</label><input class="input" id="s-date" type="date"></div>' +
        '<div class="field"><label for="s-time">Start time (IST)</label><input class="input" id="s-time" type="time" value="18:30"></div>' +
        '<div class="field"><label for="s-dur">Duration (minutes)</label><input class="input" id="s-dur" type="number" value="120" min="30" step="15"></div>' +
        '<div class="field full" id="venue-field"><label for="s-venue">Venue</label>' +
          '<input class="input" id="s-venue" placeholder="CS Lab 2, Block C"></div>' +
        '<div class="field full" id="link-field" hidden><label for="s-link">Meeting link</label>' +
          '<input class="input" id="s-link" placeholder="https://meet.google.com/..."></div>' +
      '</div>';
    var m = ui.modal({
      title: 'New session', subtitle: 'Students see it the moment you publish', body: body, okLabel: 'Create session',
      footer: '<button class="btn" data-close>Cancel</button><button class="btn btn-primary" data-ok>Create session</button>'
    });
    var modeSel = m.el.querySelector('#s-mode');
    modeSel.addEventListener('change', function () {
      m.el.querySelector('#venue-field').hidden = modeSel.value === 'online';
      m.el.querySelector('#link-field').hidden = modeSel.value !== 'online';
    });
    var today = ui.fmt.istToday();
    m.el.querySelector('#s-date').value = CS.dates.addDays(today, 7);
    m.el.querySelector('[data-ok]').addEventListener('click', function (e) {
      var btn = e.currentTarget;
      var title = m.el.querySelector('#s-title').value.trim();
      var date = m.el.querySelector('#s-date').value;
      var time = m.el.querySelector('#s-time').value || '18:30';
      if (!title) { ui.toast('Give the session a title.', { type: 'error' }); return; }
      if (!date) { ui.toast('Pick a date.', { type: 'error' }); return; }
      var start = CS.dates.istStamp(date, time.slice(0, 2), time.slice(3, 5));
      var dur = Math.max(15, Number(m.el.querySelector('#s-dur').value || 120));
      var end = new Date(new Date(start).getTime() + dur * 60000).toISOString();
      btn.classList.add('is-loading');
      CS.api.createSession({
        title: title,
        description: m.el.querySelector('#s-desc').value.trim(),
        mode: modeSel.value,
        starts_at: start,
        ends_at: end,
        venue: m.el.querySelector('#s-venue').value.trim(),
        meeting_url: m.el.querySelector('#s-link').value.trim()
      }).then(function () {
        btn.classList.remove('is-loading');
        m.close();
        ui.toast('Session created and published.', { title: 'On the calendar', type: 'success' });
        load();
      }).catch(function (err) {
        btn.classList.remove('is-loading');
        ui.toast(err.message, { type: 'error' });
      });
    });
  });

  document.getElementById('scope-tabs').addEventListener('click', function (e) {
    var btn = e.target.closest('[data-scope]');
    if (!btn) return;
    state.scope = btn.getAttribute('data-scope');
    this.querySelectorAll('button').forEach(function (b) { b.setAttribute('aria-selected', String(b === btn)); });
    render();
  });
})();
