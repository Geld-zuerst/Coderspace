/* ==========================================================================
   pages/admin.js — the club admin dashboard.
   ========================================================================== */
(function () {
  'use strict';
  var CS = window.CS;
  var ui = CS.ui;
  var loaded = {};
  var state = { pending: [], filter: 'all', sessions: [], students: [], months: null, queries: [] };

  ui.boot({ active: 'admin', admin: true }).then(function () {
    return refreshStats();
  }).then(function () {
    var wanted = (location.hash || '').replace('#', '');
    var btn = wanted && document.querySelector('#admin-tabs [data-panel="' + wanted + '"]');
    if (btn) btn.click();
    else loadPanel('overview');
  });

  /* ------------------------------------------------------------------ tabs */
  document.getElementById('admin-tabs').addEventListener('click', function (e) {
    var btn = e.target.closest('[data-panel]');
    if (!btn) return;
    var name = btn.getAttribute('data-panel');
    if (location.hash !== '#' + name) history.replaceState(null, '', '#' + name);
    this.querySelectorAll('button').forEach(function (b) { b.setAttribute('aria-selected', String(b === btn)); });
    document.querySelectorAll('.admin-panel').forEach(function (p) {
      p.classList.toggle('active', p.getAttribute('data-panel') === name);
    });
    loadPanel(name);
  });
  document.querySelectorAll('[data-goto]').forEach(function (b) {
    b.addEventListener('click', function () {
      document.querySelector('#admin-tabs [data-panel="' + b.getAttribute('data-goto') + '"]').click();
    });
  });

  function loadPanel(name) {
    if (loaded[name]) return;
    loaded[name] = true;
    if (name === 'overview') { loadOverviewReviews(); loadOverviewAudit(); loadOverviewTop(); }
    if (name === 'reviews') loadReviews();
    if (name === 'queries') loadAdminQueries();
    if (name === 'sessions') loadSessions();
    if (name === 'students') loadStudents();
    if (name === 'months') loadMonths();
    if (name === 'audit') loadAudit();
  }

  /* ----------------------------------------------------------------- stats */
  function refreshStats() {
    return CS.api.adminStats().then(function (s) {
      var hero = document.getElementById('admin-hero-stats');
      if (hero) {
        hero.innerHTML =
          '<div class="hero-stat"><b data-count="' + s.pending + '">' + s.pending + '</b><span>Pending</span></div>' +
          '<div class="hero-stat"><b data-count="' + s.week_submissions + '">' + ui.fmt.num(s.week_submissions) + '</b><span>This week</span></div>' +
          '<div class="hero-stat"><b data-count="' + s.students + '">' + s.students + '</b><span>Students</span></div>' +
          '<div class="hero-stat"><b data-count="' + s.upcoming + '">' + s.upcoming + '</b><span>Upcoming</span></div>';
        hero.querySelectorAll('[data-count]').forEach(function (el) {
          ui.countUp(el, Number(el.getAttribute('data-count')));
        });
      }
      var state = document.getElementById('admin-state');
      if (state) {
        state.textContent = s.pending
          ? s.pending + ' answer' + (s.pending === 1 ? '' : 's') + ' waiting on you'
          : 'queue clear';
      }
      var badge = document.getElementById('review-count');
      badge.textContent = s.pending;
      badge.hidden = !s.pending;
      return s;
    });
  }

  function stat(label, value, icon, sub) {
    return '<div class="stat"><div class="stat-icon">' + ui.icon(icon) + '</div>' +
      '<span class="stat-label">' + label + '</span>' +
      '<span class="stat-value">' + ui.fmt.num(value) + '</span>' +
      '<span class="stat-sub">' + sub + '</span></div>';
  }

  /* --------------------------------------------------------------- overview */
  function loadOverviewReviews() {
    CS.api.listPending().then(function (rows) {
      var el = document.getElementById('overview-reviews');
      if (!rows.length) { el.innerHTML = ui.empty('Queue is clear', 'Nothing waiting on review right now.', 'check'); return; }
      el.innerHTML = '<div class="panel-rows">' + rows.slice(0, 4).map(function (r) {
        return '<div class="row-between" style="padding:9px 0;border-bottom:1px solid var(--border)">' +
          '<div class="row-tight" style="min-width:0;gap:9px">' + ui.avatar({ full_name: r.student_name }) +
            '<div style="min-width:0"><div style="font-size:12.5px;color:var(--text);white-space:nowrap;overflow:hidden;text-overflow:ellipsis">' +
            ui.esc(r.student_name) + '</div><div class="muted" style="font-size:11px">' + ui.esc(r.question_title) + '</div></div></div>' +
          '<span class="muted" style="font-size:11px;white-space:nowrap">' + ui.fmt.relative(r.created_at) + '</span></div>';
      }).join('') + '</div><div style="padding-top:10px"><span class="muted" style="font-size:12px">' +
        (rows.length > 4 ? (rows.length - 4) + ' more waiting' : 'That is the whole queue') + '</span></div>';
    }).catch(function (err) {
      document.getElementById('overview-reviews').innerHTML = ui.empty('Could not load queue', err.message, 'alert');
    });
  }

  function loadOverviewAudit() {
    CS.api.listAudit(5).then(function (rows) {
      var el = document.getElementById('overview-audit');
      el.innerHTML = rows.length ? '<div class="panel-rows">' + rows.map(function (a) {
        return '<div class="row-between" style="padding:8px 0;border-bottom:1px solid var(--border)">' +
          '<div><div style="font-size:12.5px;color:var(--text)">' + ui.esc(pretty(a.action)) + '</div>' +
          '<div class="muted" style="font-size:11px">' + ui.esc(a.actor_name || 'Admin') + '</div></div>' +
          '<span class="muted" style="font-size:11px">' + ui.fmt.relative(a.created_at) + '</span></div>';
      }).join('') + '</div>' : ui.empty('No admin actions yet', 'Everything you do here lands in this list.', 'shield');
    }).catch(function (err) {
      document.getElementById('overview-audit').innerHTML = ui.empty('Could not load activity', err.message, 'alert');
    });
  }

  function loadOverviewTop() {
    CS.api.getLeaderboard(null).then(function (rows) {
      document.getElementById('overview-top').innerHTML = rows.slice(0, 5).map(function (r) {
        return '<a class="board-row board-row-link" href="profile.html?id=' + encodeURIComponent(r.student_id) + '">' +
          '<span class="board-rank top">' + r.position + '</span>' +
          '<div class="board-person">' + ui.avatar({ full_name: r.full_name, avatar_url: r.avatar_url }) +
            '<div><div class="name">' + ui.esc(r.full_name) + '</div><div class="sub">' + ui.esc(r.roll_no || '') + '</div></div></div>' +
          '<div>' + ui.rankChip(r.rank_badge) + '</div>' +
          '<div class="board-stars"><b>' + r.star_sum + '</b> ★</div>' +
          '<div class="board-score">' + ui.fmt.num(r.total_score) + '</div>' +
          '<div class="board-streak">' + ui.icon('flame') + r.current_streak + 'd</div></a>';
      }).join('');
    }).catch(function (err) {
      document.getElementById('overview-top').innerHTML = ui.empty('Could not load leaders', err.message, 'alert');
    });
  }

  /* ---------------------------------------------------------------- reviews */
  function loadReviews() {
    var host = document.getElementById('review-list');
    host.innerHTML = '<div class="skeleton" style="height:160px"></div>';
    CS.api.listPending().then(function (rows) {
      state.pending = rows;
      renderReviews();
    }).catch(function (err) {
      host.innerHTML = ui.empty('Could not load the queue', err.message, 'alert');
    });
  }

  function renderReviews() {
    var host = document.getElementById('review-list');
    var today = ui.fmt.istToday();
    var rows = state.pending.filter(function (r) {
      if (state.filter === 'today') return String(r.publish_date) === today;
      if (state.filter === 'older') return String(r.publish_date) !== today;
      return true;
    });
    if (!rows.length) {
      host.innerHTML = ui.empty('Nothing to review', state.pending.length
        ? 'No submissions match this filter.'
        : 'Every answer has been reviewed. New submissions appear here instantly.', 'check');
      return;
    }
    host.innerHTML = rows.map(function (r) {
      return '<div class="review-card" data-sub="' + r.id + '">' +
        '<div class="review-top">' +
          '<div class="review-who">' + ui.avatar({ full_name: r.student_name }) +
            '<div><b>' + ui.esc(r.student_name) + '</b>' +
            '<span>' + ui.esc(r.roll_no || '') + ' · ' + ui.esc(r.question_title) + '</span></div></div>' +
          '<div class="row-tight wrap" style="gap:6px">' +
            '<span class="chip chip-' + (r.difficulty || 'easy') + '">' + ui.esc(r.difficulty || '') + '</span>' +
            '<span class="chip">' + ui.fmt.dateShort(r.publish_date || r.created_at) + '</span>' +
            '<span class="muted" style="font-size:11px">' + ui.fmt.relative(r.created_at) + '</span>' +
          '</div>' +
        '</div>' +
        (r.answer_text ? '<pre class="answer-preview">' + ui.esc(r.answer_text) + '</pre>' : '') +
        '<div class="row-between wrap" style="gap:8px">' +
          (ui.safeUrl(r.solution_url) ? '<a class="q-link" href="' + ui.esc(ui.safeUrl(r.solution_url)) + '" target="_blank" rel="noopener">' + ui.icon('external') + 'Open solution link</a>'
            : '<span class="muted" style="font-size:11.5px">No link attached</span>') +
          '<div class="review-actions">' +
            '<button class="btn btn-sm btn-success" data-decide="solved">' + ui.icon('check') + 'Solved +3</button>' +
            '<button class="btn btn-sm" data-decide="attempt">Attempt +1</button>' +
            '<button class="btn btn-sm btn-danger" data-decide="reject">' + ui.icon('x') + 'Reject</button>' +
          '</div>' +
        '</div>' +
      '</div>';
    }).join('');

    host.querySelectorAll('[data-decide]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var card = btn.closest('[data-sub]');
        var id = card.getAttribute('data-sub');
        var decision = btn.getAttribute('data-decide');
        var row = state.pending.filter(function (r) { return r.id === id; })[0];
        var award = decision === 'reject' ? null : decision;

        function go() {
          card.style.opacity = '0.5';
          card.querySelectorAll('[data-decide]').forEach(function (b) { b.disabled = true; });
          CS.api.reviewSubmission(id, decision === 'reject' ? 'rejected' : 'approved', award).then(function () {
            ui.toast(decision === 'reject' ? 'Rejected, no points awarded.' : 'Approved for ' + (award === 'solved' ? '3' : '1') + ' points.',
              { title: 'Reviewed', type: 'success' });
            state.pending = state.pending.filter(function (r) { return r.id !== id; });
            renderReviews();
            refreshStats();
            loaded.overview = false;
          }).catch(function (err) {
            card.style.opacity = '';
            card.querySelectorAll('[data-decide]').forEach(function (b) { b.disabled = false; });
            ui.toast(err.message, { type: 'error', title: 'Not approved' });
          });
        }

        if (decision === 'reject') {
          ui.confirm('Reject this submission?', 'No points are awarded and the student sees it as rejected. The decision is logged.', 'Reject').then(function (ok) {
            if (ok) go();
          });
        } else {
          go();
        }
      });
    });
  }

  document.getElementById('review-filter').addEventListener('click', function (e) {
    var b = e.target.closest('[data-f]');
    if (!b) return;
    state.filter = b.getAttribute('data-f');
    this.querySelectorAll('button').forEach(function (x) { x.setAttribute('aria-selected', String(x === b)); });
    renderReviews();
  });

  /* ---------------------------------------------------------------- queries */
  function loadAdminQueries() {
    var host = document.getElementById('admin-query-list');
    host.innerHTML = '<div class="skeleton" style="height:160px"></div>';
    CS.api.listAdminQueries().then(function (rows) {
      state.queries = rows || [];
      renderAdminQueries();
    }).catch(function (err) {
      host.innerHTML = ui.empty('Could not load queries', err.message, 'alert');
    });
  }

  function renderAdminQueries() {
    var host = document.getElementById('admin-query-list');
    var openCount = state.queries.filter(function (q) { return q.status !== 'resolved'; }).length;
    document.getElementById('query-count').textContent =
      state.queries.length + ' total · ' + openCount + ' open or in progress';
    if (!state.queries.length) {
      host.innerHTML = ui.empty('No student queries yet', 'New student questions will appear here.', 'check');
      return;
    }

    host.innerHTML = state.queries.map(function (query) {
      var name = query.is_anonymous ? 'Anonymous' : (query.student_name || 'Student');
      var status = query.status.replace('_', '-');
      return '<article class="review-card query-admin-card">' +
        '<div class="query-card-head">' +
          '<div><span class="query-id">' + ui.esc(query.tracking_id) + '</span>' +
            '<div class="muted query-author">' + ui.esc(name) +
              (query.is_anonymous ? '' : (query.student_email ? ' · ' + ui.esc(query.student_email) : '')) +
            '</div></div>' +
          '<span class="query-status query-status-' + ui.esc(status) + '">' + ui.esc(queryStatusLabel(query.status)) + '</span>' +
        '</div>' +
        '<p class="query-message">' + ui.esc(query.message) + '</p>' +
        '<div class="query-admin-foot">' +
          '<span class="muted">Submitted ' + ui.fmt.relative(query.created_at) + '</span>' +
          '<label class="sr-only" for="query-status-' + ui.esc(query.query_id) + '">Update status for ' + ui.esc(query.tracking_id) + '</label>' +
          '<select class="select select-sm" id="query-status-' + ui.esc(query.query_id) + '" data-query-status="' + ui.esc(query.query_id) + '">' +
            ['open', 'in_progress', 'resolved'].map(function (value) {
              return '<option value="' + value + '"' + (query.status === value ? ' selected' : '') + '>' +
                ui.esc(queryStatusLabel(value)) + '</option>';
            }).join('') +
          '</select>' +
        '</div>' +
      '</article>';
    }).join('');
  }

  document.getElementById('admin-query-list').addEventListener('change', function (e) {
    var select = e.target.closest('[data-query-status]');
    if (!select) return;
    var id = select.getAttribute('data-query-status');
    var status = select.value;
    var previous = state.queries.filter(function (query) { return query.query_id === id; })[0];
    select.disabled = true;
    CS.api.updateStudentQueryStatus(id, status).then(function () {
      ui.toast('Query status updated.', { type: 'success' });
      loadAdminQueries();
    }).catch(function (err) {
      ui.toast(err.message, { type: 'error', title: 'Status was not updated' });
      if (previous) select.value = previous.status;
      select.disabled = false;
    });
  });

  function queryStatusLabel(status) {
    return status === 'in_progress' ? 'In progress' : status.charAt(0).toUpperCase() + status.slice(1);
  }

  /* --------------------------------------------------------------- sessions */
  function loadSessions() {
    var host = document.getElementById('session-list');
    host.innerHTML = '<div class="skeleton" style="height:160px"></div>';
    CS.api.listSessions().then(function (rows) {
      state.sessions = rows;
      host.innerHTML = rows.map(function (s) {
        var rated = s.participants.filter(function (p) { return p.stars; }).length;
        return '<div class="review-card" data-session="' + s.id + '">' +
          '<div class="review-top">' +
            '<div><b style="font-size:13px">' + ui.esc(s.title) + '</b>' +
              '<div class="muted" style="font-size:11.5px">' + ui.fmt.date(s.starts_at) + ' · ' + ui.fmt.time(s.starts_at) +
              ' · ' + s.mode + (s.venue ? ' · ' + ui.esc(s.venue) : '') + '</div></div>' +
            '<div class="row-tight wrap" style="gap:6px">' +
              (s.is_past ? '<span class="chip">Past</span>' : '<span class="chip chip-accent">' + ui.fmt.relative(s.starts_at) + '</span>') +
              '<span class="chip">' + s.participant_count + ' present</span>' +
              '<span class="chip ' + (rated === s.participant_count && rated ? 'chip-approved' : 'chip-pending') + '">' + rated + ' rated</span>' +
            '</div>' +
          '</div>' +
          '<div class="review-actions" style="justify-content:flex-end">' +
            '<a class="btn btn-sm btn-outline" href="session.html?id=' + encodeURIComponent(s.id) + '">Scoreboard</a>' +
            '<button class="btn btn-sm" data-edit>' + ui.icon('edit') + 'Edit</button>' +
            '<button class="btn btn-sm btn-danger" data-delete>' + ui.icon('trash') + 'Delete</button>' +
            '<button class="btn btn-sm btn-primary" data-rate>' + ui.icon('star') + 'Attendance &amp; stars</button>' +
          '</div>' +
        '</div>';
      }).join('');
      host.querySelectorAll('[data-rate]').forEach(function (btn) {
        btn.addEventListener('click', function () {
          var id = btn.closest('[data-session]').getAttribute('data-session');
          openRating(state.sessions.filter(function (s) { return s.id === id; })[0]);
        });
      });
      host.querySelectorAll('[data-edit]').forEach(function (btn) {
        btn.addEventListener('click', function () {
          var id = btn.closest('[data-session]').getAttribute('data-session');
          openEditSession(state.sessions.filter(function (s) { return s.id === id; })[0]);
        });
      });
      host.querySelectorAll('[data-delete]').forEach(function (btn) {
        btn.addEventListener('click', function () {
          var id = btn.closest('[data-session]').getAttribute('data-session');
          var s = state.sessions.filter(function (x) { return x.id === id; })[0];
          if (!s) return;
          ui.confirm('Delete "' + s.title + '"?',
            'This removes the session along with its attendance and star ratings. This cannot be undone.',
            'Delete session').then(function (ok) {
            if (!ok) return;
            CS.api.deleteSession(id).then(function () {
              ui.toast('Session deleted.', { title: 'Removed', type: 'success' });
              loaded.sessions = false; loaded.overview = false;
              loadSessions(); refreshStats();
            }).catch(function (err) {
              ui.toast(err.message, { type: 'error' });
            });
          });
        });
      });
    }).catch(function (err) {
      host.innerHTML = ui.empty('Could not load sessions', err.message, 'alert');
    });
  }

  function openEditSession(s) {
    if (!s) return;
    var body =
      '<div class="form-grid">' +
        '<div class="field full"><label for="es-title">Title</label>' +
          '<input class="input" id="es-title" value="' + ui.esc(s.title) + '"></div>' +
        '<div class="field full"><label for="es-desc">Description</label>' +
          '<textarea class="textarea" id="es-desc" style="font-family:var(--font-sans);font-size:13px;min-height:70px">' + ui.esc(s.description || '') + '</textarea></div>' +
        '<div class="field"><label for="es-mode">Mode</label>' +
          '<select class="select" id="es-mode">' +
            '<option value="offline"' + (s.mode === 'offline' ? ' selected' : '') + '>Offline</option>' +
            '<option value="online"' + (s.mode === 'online' ? ' selected' : '') + '>Online</option>' +
          '</select></div>' +
        '<div class="field" id="es-venue-field"' + (s.mode === 'online' ? ' hidden' : '') + '><label for="es-venue">Venue</label>' +
          '<input class="input" id="es-venue" value="' + ui.esc(s.venue || '') + '"></div>' +
        '<div class="field" id="es-link-field"' + (s.mode !== 'online' ? ' hidden' : '') + '><label for="es-link">Meeting link</label>' +
          '<input class="input" id="es-link" value="' + ui.esc(s.meeting_url || '') + '"></div>' +
      '</div>';
    var m = ui.modal({
      title: 'Edit session', subtitle: ui.fmt.date(s.starts_at), body: body,
      footer: '<button class="btn" data-close>Cancel</button><button class="btn btn-primary" data-save>Save changes</button>'
    });
    var modeSel = m.el.querySelector('#es-mode');
    modeSel.addEventListener('change', function () {
      m.el.querySelector('#es-venue-field').hidden = modeSel.value === 'online';
      m.el.querySelector('#es-link-field').hidden = modeSel.value !== 'online';
    });
    m.el.querySelector('[data-save]').addEventListener('click', function (e) {
      var btn = e.currentTarget;
      var title = m.el.querySelector('#es-title').value.trim();
      if (!title) { ui.toast('Title is required.', { type: 'error' }); return; }
      btn.classList.add('is-loading');
      CS.api.updateSession(s.id, {
        title: title,
        description: m.el.querySelector('#es-desc').value.trim() || null,
        mode: modeSel.value,
        venue: modeSel.value === 'offline' ? m.el.querySelector('#es-venue').value.trim() || null : null,
        meeting_url: modeSel.value === 'online' ? m.el.querySelector('#es-link').value.trim() || null : null
      }).then(function () {
        btn.classList.remove('is-loading');
        m.close();
        ui.toast('Session updated.', { title: 'Saved', type: 'success' });
        loaded.sessions = false; loaded.overview = false;
        loadSessions();
      }).catch(function (err) {
        btn.classList.remove('is-loading');
        ui.toast(err.message, { type: 'error' });
      });
    });
  }

  function openRating(s) {
    if (!s) return;
    CS.api.listStudents().then(function (students) {
      var participating = {};
      s.participants.forEach(function (p) { participating[p.student_id] = p; });
      var body = '<p class="lead" style="font-size:12.5px">' + ui.esc(s.title) + ' · ' + ui.fmt.date(s.starts_at) +
        '. Tick who attended, then set 1 to 5 stars.</p>' +
        '<div style="max-height:48vh;overflow:auto">' + students.map(function (st) {
          var p = participating[st.id];
          var stars = p && p.stars ? p.stars : 0;
          return '<div class="rate-row" data-student="' + st.id + '">' +
            '<label class="check" style="min-width:0"><input type="checkbox" data-present ' + (p ? 'checked' : '') + '>' +
              '<span style="min-width:0"><span style="display:block;font-size:12.5px;color:var(--text);white-space:nowrap;overflow:hidden;text-overflow:ellipsis">' +
              ui.esc(st.full_name) + '</span><span class="muted" style="font-size:11px">' + ui.esc(st.roll_no || '') + '</span></span></label>' +
            '<div class="star-picker" data-stars="' + stars + '">' + [1, 2, 3, 4, 5].map(function (n) {
              return '<button type="button" data-v="' + n + '" class="' + (n <= stars ? 'on' : '') + '">' +
                '<svg viewBox="0 0 24 24" fill="' + (n <= stars ? 'currentColor' : 'none') + '" stroke="currentColor" stroke-width="1.5">' +
                '<path d="m12 3 2.9 5.9 6.1.9-4.5 4.3 1.1 6.1L12 17.4 6.4 20.2l1.1-6.1L3 9.8l6.1-.9z"/></svg></button>';
            }).join('') + '</div>' +
            '<span style="width:30px;text-align:right;font-size:11.5px;color:var(--muted)" data-pts>' +
              (stars ? '+' + stars * 10 : '—') + '</span>' +
          '</div>';
        }).join('') + '</div>';

      var m = ui.modal({
        title: 'Attendance and stars', subtitle: s.title, body: body, wide: true,
        footer: '<button class="btn" data-close>Cancel</button><button class="btn btn-primary" data-save>Save</button>'
      });

      m.el.querySelectorAll('.star-picker').forEach(function (picker) {
        picker.addEventListener('click', function (e) {
          var b = e.target.closest('[data-v]');
          if (!b) return;
          var v = Number(b.getAttribute('data-v'));
          picker.setAttribute('data-stars', String(v));
          picker.querySelectorAll('[data-v]').forEach(function (x) {
            var on = Number(x.getAttribute('data-v')) <= v;
            x.classList.toggle('on', on);
            x.querySelector('svg').setAttribute('fill', on ? 'currentColor' : 'none');
          });
          var row = picker.closest('.rate-row');
          row.querySelector('[data-present]').checked = true;
          row.querySelector('[data-pts]').textContent = '+' + v * 10;
        });
      });

      m.el.querySelector('[data-save]').addEventListener('click', function (e) {
        var btn = e.currentTarget;
        btn.classList.add('is-loading');
        var jobs = [];
        m.el.querySelectorAll('.rate-row').forEach(function (row) {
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
          m.close();
          ui.toast('Saved. Session points are on the leaderboard.', { title: 'Stars recorded', type: 'success' });
          loaded.sessions = false; loadSessions(); refreshStats(); loaded.overview = false;
        }).catch(function (err) {
          btn.classList.remove('is-loading');
          ui.toast(err.message, { type: 'error' });
        });
      });
    });
  }

  /* --------------------------------------------------------------- students */
  function loadStudents() {
    Promise.all([CS.api.listStudents(), CS.api.getLeaderboard(null)]).then(function (res) {
      var byId = {};
      res[1].forEach(function (r) { byId[r.student_id] = r; });
      state.students = res[0].map(function (s) {
        return Object.assign({}, s, { board: byId[s.id] || {} });
      });
      renderStudents();
    }).catch(function (err) {
      document.getElementById('student-rows').innerHTML = '<tr><td colspan="8">' + ui.empty('Could not load students', err.message, 'alert') + '</td></tr>';
    });
  }

  function renderStudents() {
    var q = document.getElementById('student-search').value.trim().toLowerCase();
    var rows = state.students.filter(function (s) {
      return !q || s.full_name.toLowerCase().indexOf(q) !== -1 || (s.roll_no || '').toLowerCase().indexOf(q) !== -1;
    });
    document.getElementById('student-count').textContent = rows.length + ' students';
    document.getElementById('student-rows').innerHTML = rows.length ? rows.map(function (s) {
      var b = s.board;
      var score = b.total_score != null ? b.total_score : (s.total_score != null ? s.total_score : 0);
      var avg = b.avg_stars != null ? b.avg_stars : (s.avg_stars != null ? s.avg_stars : 0);
      return '<tr>' +
        '<td><a class="row-tight" style="gap:9px;color:inherit" href="profile.html?id=' + encodeURIComponent(s.id) + '">' + ui.avatar({ full_name: s.full_name, avatar_url: s.avatar_url }) +
          '<span class="strong">' + ui.esc(s.full_name) + '</span></a></td>' +
        '<td>' + ui.esc(s.roll_no || '—') + '</td>' +
        '<td>' + ui.rankChip(b.rank_badge || s.current_rank) + '</td>' +
        '<td class="right">' + (b.star_sum || 0) + '</td>' +
        '<td class="right">' + Number(avg).toFixed(2) + '</td>' +
        '<td class="right strong">' + ui.fmt.num(score) + '</td>' +
        '<td class="right">' + (b.current_streak || 0) + 'd</td>' +
        '<td class="right"><button class="btn btn-xs" data-correct="' + s.id + '">Correct</button></td>' +
      '</tr>';
    }).join('') : '<tr><td colspan="8">' + ui.empty('No match', 'Try a different name or roll number.', 'search') + '</td></tr>';

    document.querySelectorAll('[data-correct]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var id = btn.getAttribute('data-correct');
        var s = state.students.filter(function (x) { return x.id === id; })[0];
        var current = (s.board && s.board.total_score) || s.total_score || 0;
        var body = '<div class="auth-banner">' + ui.icon('info') +
          '<div>A correction is stored as a delta with your name and the reason. Nothing is overwritten, and the student sees the change on their profile.</div></div>' +
          '<div class="field"><label>Student</label><div class="row" style="gap:9px">' + ui.avatar({ full_name: s.full_name }) +
          '<b>' + ui.esc(s.full_name) + '</b></div></div>' +
          '<div class="form-grid">' +
            '<div class="field"><label>Current total</label><input class="input" value="' + current + '" disabled></div>' +
            '<div class="field"><label for="new-total">New total</label><input class="input" id="new-total" type="number" value="' + current + '"></div>' +
            '<div class="field full"><label for="reason">Reason</label>' +
              '<input class="input" id="reason" placeholder="Session 3 stars missed during review"></div>' +
          '</div>';
        var m = ui.modal({
          title: 'Correct a score', subtitle: s.full_name, body: body,
          footer: '<button class="btn" data-close>Cancel</button><button class="btn btn-primary" data-save>Save correction</button>'
        });
        m.el.querySelector('[data-save]').addEventListener('click', function (e) {
          var btn2 = e.currentTarget;
          var val = Number(m.el.querySelector('#new-total').value);
          var reason = m.el.querySelector('#reason').value.trim();
          if (isNaN(val)) { ui.toast('Enter a number.', { type: 'error' }); return; }
          if (!reason) { ui.toast('A reason is required.', { type: 'error' }); return; }
          btn2.classList.add('is-loading');
          CS.api.correctScore(id, val, reason).then(function () {
            btn2.classList.remove('is-loading');
            m.close();
            ui.toast('Score corrected and logged.', { title: 'Saved', type: 'success' });
            loaded.students = false; loadStudents(); loaded.overview = false; refreshStats();
          }).catch(function (err) {
            btn2.classList.remove('is-loading');
            ui.toast(err.message, { type: 'error' });
          });
        });
      });
    });
  }

  document.getElementById('student-search').addEventListener('input', ui.debounce(renderStudents, 140));

  /* ----------------------------------------------------------------- months */
  function loadMonths() {
    CS.api.listMonths().then(function (m) {
      state.months = m;
      var sel = document.getElementById('close-month');
      sel.innerHTML = (m.available || []).slice(0, 12).map(function (x) {
        return '<option value="' + x + '">' + ui.fmt.month(x) + (m.closed.indexOf(x) !== -1 ? ' · closed' : '') + '</option>';
      }).join('');
      var closed = m.closed || [];
      document.getElementById('month-count').textContent = closed.length + ' closed';
      document.getElementById('month-list').innerHTML = closed.length ? closed.map(function (x) {
        return '<div class="month-item"><span><b>' + ui.fmt.month(x) + '</b></span>' +
          '<span class="chip chip-approved">' + ui.icon('check') + 'closed</span>' +
          '<span class="muted" style="font-size:11px">' + x + '</span></div>';
      }).join('') : ui.empty('No month closed yet', 'Close the current month to snapshot ranks.', 'calendar');
    }).catch(function (err) {
      document.getElementById('month-list').innerHTML = ui.empty('Could not load months', err.message, 'alert');
    });
  }

  document.getElementById('close-btn').addEventListener('click', function (e) {
    var btn = e.currentTarget;
    var month = document.getElementById('close-month').value;
    if (!month) return;
    ui.confirm('Close ' + ui.fmt.month(month) + '?',
      'Every student\'s score, average and rank for that month is recorded as a snapshot. Ranks are live, so this records where they stood rather than resetting any badge.',
      'Close month').then(function (ok) {
      if (!ok) return;
      btn.classList.add('is-loading');
      CS.api.closeMonth(month).then(function (n) {
        btn.classList.remove('is-loading');
        ui.toast(n + ' students snapshotted.', { title: ui.fmt.month(month) + ' closed', type: 'success' });
        loaded.months = false; loadMonths(); loaded.overview = false;
      }).catch(function (err) {
        btn.classList.remove('is-loading');
        ui.toast(err.message, { type: 'error' });
      });
    });
  });

  /* ------------------------------------------------------------------ audit */
  function loadAudit() {
    CS.api.listAudit(60).then(function (rows) {
      var el = document.getElementById('audit-list');
      el.innerHTML = rows.length ? '<div class="panel-rows">' + rows.map(function (a) {
        return '<div class="audit-row">' +
          '<span class="muted">' + ui.fmt.date(a.created_at) + ' ' + ui.fmt.time(a.created_at) + '</span>' +
          '<span class="who">' + ui.esc(a.actor_name || 'Admin') + '</span>' +
          '<span class="act">' + ui.esc(pretty(a.action)) + ' <span class="muted">· ' + ui.esc(a.entity) + '</span></span>' +
          '<span class="muted right">' + ui.esc(String(a.entity_id || '').slice(0, 8)) + '</span>' +
        '</div>';
      }).join('') + '</div>' : ui.empty('Nothing logged yet', 'Reviews, corrections and month closes show up here.', 'shield');
    }).catch(function (err) {
      document.getElementById('audit-list').innerHTML = ui.empty('Could not load audit log', err.message, 'alert');
    });
  }

  function pretty(action) {
    return String(action || '').replace(/_/g, ' ').replace(/^\w/, function (c) { return c.toUpperCase(); });
  }

  /* ----------------------------------------------------------------- invite */
  document.getElementById('invite-btn').addEventListener('click', function () {
    var body = '<p class="lead" style="font-size:12.5px">An invite creates the account and sends a sign-in link. Students land on the leaderboard with a C Coder rank.</p>' +
      '<div class="field"><label for="inv-email">College email</label>' +
        '<input class="input" id="inv-email" type="email" placeholder="student@college.edu"></div>' +
      '<div class="field"><label for="inv-name">Full name</label>' +
        '<input class="input" id="inv-name" placeholder="Ishita Raj"></div>';
    var m = ui.modal({
      title: 'Invite a student', body: body,
      footer: '<button class="btn" data-close>Cancel</button><button class="btn btn-primary" data-send>Send invite</button>'
    });
    m.el.querySelector('[data-send]').addEventListener('click', function (e) {
      var btn = e.currentTarget;
      var email = m.el.querySelector('#inv-email').value.trim();
      var name = m.el.querySelector('#inv-name').value.trim();
      if (!email) { ui.toast('Enter an email address.', { type: 'error' }); return; }
      if (!CS.auth.checkDomain(email)) {
        ui.toast('Use a college email (@' + CS.config.EMAIL_DOMAIN + ').', { type: 'error' });
        return;
      }
      btn.classList.add('is-loading');
      CS.api.inviteStudent(email, name).then(function () {
        btn.classList.remove('is-loading');
        m.close();
        ui.toast(CS.config.isDemo ? 'Added to the demo club.' : 'Invite sent.', { title: 'Student invited', type: 'success' });
        loaded.students = false;
        loaded.overview = false;
        var studentsPanel = document.getElementById('panel-students');
        if (studentsPanel && studentsPanel.classList.contains('active')) loadStudents();
        refreshStats();
      }).catch(function (err) {
        btn.classList.remove('is-loading');
        ui.toast(err.message, { type: 'error' });
      });
    });
  });
})();
