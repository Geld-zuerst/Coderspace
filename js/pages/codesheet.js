/* ==========================================================================
   pages/codesheet.js
   ========================================================================== */
(function () {
  'use strict';
  var CS = window.CS;
  var ui = CS.ui;
  var host = document.getElementById('sheet-host');
  var state = { date: null, me: null, role: 'student', sheet: null, streak: 0, past: [] };
  var CAP = CS.config.DAILY_CAP;

  ui.boot({ active: 'codesheet' }).then(function (ctx) {
    state.me = ctx.profile;
    state.role = ctx.role;
    if (state.role === 'admin') document.getElementById('new-sheet').hidden = false;
    var params = new URLSearchParams(location.search);
    state.date = params.get('date') || ui.fmt.istToday();
    return Promise.all([
      CS.api.getSheet(state.date),
      CS.api.listCodesheets(8),
      CS.api.getLeaderboard(null)
    ]).then(function (res) {
      state.sheet = res[0];
      state.past = res[1] || [];
      var mine = (res[2] || []).filter(function (r) { return r.student_id === state.me.id; })[0];
      state.streak = mine ? mine.current_streak : 0;
      render();
    }).catch(function (err) {
      host.innerHTML = ui.empty('Could not open this codesheet', err.message, 'alert');
    });
  });

  function loadPast() {
    return CS.api.listCodesheets(8).then(function (rows) { state.past = rows; });
  }

  function loadSheet() {
    host.innerHTML = '<div class="skeleton" style="height:110px;margin-bottom:16px"></div><div class="skeleton" style="height:220px"></div>';
    return CS.api.getSheet(state.date).then(function (data) {
      state.sheet = data;
      render();
    }).catch(function (err) {
      host.innerHTML = ui.empty('Could not open this codesheet', err.message, 'alert');
    });
  }

  function countdown() {
    var ms = CS.dates && CS.dates.msUntilIstMidnight ? CS.dates.msUntilIstMidnight() : 0;
    var mins = Math.max(0, Math.round(ms / 60000));
    var h = Math.floor(mins / 60), m = mins % 60;
    return h + 'h ' + String(m).padStart(2, '0') + 'm left (IST)';
  }

  function render() {
    var data = state.sheet;
    if (!data) {
      host.innerHTML = ui.empty('No codesheet for ' + ui.fmt.date(state.date),
        state.role === 'admin' ? 'Publish one and it appears here for every student.' : 'Nothing was published for this day. Days without a sheet never break a streak.',
        'file');
      renderPast(null);
      return;
    }
    var sheet = data.sheet;
    var isToday = sheet.publish_date === ui.fmt.istToday();
    var questions = data.questions || [];
    var approvedCount = questions.filter(function (q) { return q.my_submission && q.my_submission.status === 'approved'; }).length;
    var solvedCount = questions.filter(function (q) { return q.my_submission && q.my_submission.status === 'approved' && q.my_submission.award === 'solved'; }).length;
    var attemptCount = questions.filter(function (q) { return q.my_submission && q.my_submission.status === 'approved' && q.my_submission.award === 'attempt'; }).length;
    var pending = data.pending_count || 0;
    var points = data.approved_points || 0;
    var d = new Date(sheet.publish_date + 'T00:00:00+05:30');
    var dayNum = d.getDate();
    var mon = ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC'][d.getMonth()];

    host.innerHTML =
      '<div class="sheet-head">' +
        '<div class="sheet-date">' +
          '<div class="sheet-day"><b>' + dayNum + '</b><span>' + mon + '</span></div>' +
          '<div><h2 style="font-size:19px">' + ui.esc(sheet.title) + '</h2>' +
            '<div class="row-tight wrap" style="margin-top:6px;gap:6px">' +
              '<span class="chip">' + questions.length + ' questions</span>' +
              '<span class="chip">' + (isToday ? ui.icon('clock') + countdown() : 'Closed') + '</span>' +
              (points ? '<span class="chip chip-approved">+' + points + ' pts today</span>' : '') +
            '</div>' +
          '</div>' +
        '</div>' +
        (isToday ? '<span class="chip chip-accent chip-lg">' + ui.icon('flame') + state.streak + '-day streak</span>'
          : '<a class="btn btn-sm btn-outline" href="codesheet.html">Open today\'s sheet</a>') +
      '</div>' +
      '<div class="codesheet-layout">' +
        '<div id="questions">' + questions.map(function (q, i) { return questionCard(q, i, isToday); }).join('') + '</div>' +
        '<aside class="stack">' +
          '<div class="card side-card">' +
            '<div class="row-between"><span class="eyebrow">Today\'s progress</span><span class="chip">' + approvedCount + '/' + questions.length + '</span></div>' +
            '<div class="cap-meter">' +
              '<div class="cap-head"><b>' + points + '<span style="font-size:12px;color:var(--muted)"> / ' + CAP + '</span></b>' +
                '<span>points today</span></div>' +
              '<div class="progress"><span style="width:' + Math.min(100, (points / CAP) * 100) + '%"></span></div>' +
            '</div>' +
            '<div class="kv" style="font-size:12px">' +
              '<dt>Solved</dt><dd>' + solvedCount + ' × 3 pts</dd>' +
              '<dt>Attempts</dt><dd>' + attemptCount + ' × 1 pt</dd>' +
              '<dt>Waiting review</dt><dd>' + pending + '</dd>' +
              '<dt>Left today</dt><dd>' + Math.max(0, questions.length - approvedCount - pending) + '</dd>' +
            '</div>' +
            '<p class="muted" style="font-size:11px;line-height:1.5">A day counts toward your streak once at least one answer is approved before midnight IST.</p>' +
          '</div>' +
          '<div class="card">' +
            '<div class="card-head"><h3>Recent sheets</h3></div>' +
            '<div class="card-body" style="padding:6px 16px 10px" id="past-host"></div>' +
          '</div>' +
        '</aside>' +
      '</div>';

    renderPast(sheet.publish_date);
    bindQuestions(isToday);
  }

  function renderPast(currentDate) {
    var hostEl = document.getElementById('past-host');
    if (!hostEl) return;
    var rows = (state.past || []).filter(function (s) { return s.publish_date !== currentDate; }).slice(0, 6);
    hostEl.innerHTML = rows.length ? rows.map(function (s) {
      var d = new Date(s.publish_date + 'T00:00:00+05:30');
      return '<div class="past-sheet">' +
        '<span class="date-chip">' + String(d.getDate()).padStart(2, '0') + ' ' +
        ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'][d.getMonth()] + '</span>' +
        '<a href="codesheet.html?date=' + s.publish_date + '">' + ui.esc(s.title.replace(/^Day \d+ · /, '')) + '</a>' +
        '<span class="muted" style="font-size:11px">›</span></div>';
    }).join('') : '<p class="muted" style="font-size:12px;padding:6px 0">No other sheets yet.</p>';
  }

  function questionCard(q, i, isToday) {
    var sub = q.my_submission;
    var status = '';
    if (sub) {
      var cls = sub.status === 'approved' ? 'chip-approved' : sub.status === 'pending' ? 'chip-pending' : 'chip-rejected';
      var label = sub.status === 'approved' ? (sub.award === 'solved' ? 'Solved · +3' : 'Attempt · +1')
        : sub.status === 'pending' ? 'Waiting review' : 'Rejected';
      status = '<span class="chip ' + cls + '">' + label + '</span>';
    }
    var body = '';
    if (sub) {
      var safeSol = ui.safeUrl(sub.solution_url);
      body = '<div class="q-result">' + status +
        '<span class="muted">Submitted ' + ui.fmt.relative(sub.created_at) + '</span>' +
        (safeSol ? '<a class="q-link" href="' + ui.esc(safeSol) + '" target="_blank" rel="noopener">' + ui.icon('external') + 'solution link</a>' : '') +
        '</div>' +
        (sub.answer_text ? '<pre class="answer-preview">' + ui.esc(sub.answer_text) + '</pre>' : '');
    } else if (isToday) {
      body = '<div class="field"><textarea class="textarea" data-answer placeholder="Paste your solution, or a link below"></textarea></div>' +
        '<div class="q-toolbar">' +
          '<input class="input input-sm grow" data-url placeholder="Solution link (optional)" style="max-width:320px">' +
          '<button class="btn btn-primary btn-sm" data-submit>Submit answer</button>' +
          '<span class="muted" style="font-size:11px">3 pts solved · 1 pt genuine attempt</span>' +
        '</div>';
    } else {
      body = '<div class="q-result"><span class="chip">Not attempted</span><span class="muted">This sheet has closed.</span></div>';
    }

    return '<article class="question-card" data-q="' + q.id + '">' +
      '<div class="question-head" data-toggle>' +
        '<span class="q-index">' + q.position + '</span>' +
        '<div><div class="question-title"><h4>' + ui.esc(q.title) + '</h4>' +
          '<span class="chip chip-' + (q.difficulty || 'easy') + '">' + ui.esc(q.difficulty || 'easy') + '</span>' +
          (status || '') + '</div>' +
          '<div class="question-meta">' +
            (q.topic ? '<span>' + ui.esc(q.topic) + '</span><span>·</span>' : '') +
            '<span>' + (q.submission_count != null ? q.submission_count : 0) + ' submissions</span>' +
            (ui.safeUrl(q.problem_link) ? '<span>·</span><a class="q-link" href="' + ui.esc(ui.safeUrl(q.problem_link)) + '" target="_blank" rel="noopener">' +
              ui.icon('external') + 'problem</a>' : '') +
          '</div>' +
        '</div>' +
        '<span class="muted" data-chev>' + ui.icon('down') + '</span>' +
      '</div>' +
      '<div class="question-body" hidden>' +
        '<p class="muted" style="font-size:12.5px">' + ui.esc(q.description || '') + '</p>' + body +
      '</div>' +
    '</article>';
  }

  function bindQuestions(isToday) {
    host.querySelectorAll('[data-toggle]').forEach(function (head) {
      head.addEventListener('click', function (e) {
        if (e.target.closest('a,button,input,textarea')) return;
        var body = head.parentElement.querySelector('.question-body');
        body.hidden = !body.hidden;
        var chev = head.querySelector('[data-chev] svg');
        if (chev) chev.style.transform = body.hidden ? '' : 'rotate(180deg)';
      });
    });
    host.querySelectorAll('[data-submit]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var card = btn.closest('.question-card');
        var qid = card.getAttribute('data-q');
        var answer = card.querySelector('[data-answer]').value;
        var url = card.querySelector('[data-url]').value;
        if (!answer.trim() && !url.trim()) {
          ui.toast('Paste your code or a solution link first.', { type: 'error' });
          return;
        }
        btn.classList.add('is-loading');
        CS.api.submitAnswer({ question_id: qid, answer_text: answer, solution_url: url }).then(function () {
          ui.toast('Sent for review. Points land once an admin approves it.', { title: 'Submitted', type: 'success' });
          loadSheet();
        }).catch(function (err) {
          btn.classList.remove('is-loading');
          ui.toast(err.message, { type: 'error' });
        });
      });
    });
  }

  /* ---------------------------------------------------------- new codesheet */
  document.getElementById('new-sheet').addEventListener('click', function () {
    var body =
      '<div class="form-grid">' +
        '<div class="field"><label for="c-date">Publish date</label><input class="input" id="c-date" type="date" value="' + ui.fmt.istToday() + '"></div>' +
        '<div class="field"><label for="c-title">Title</label><input class="input" id="c-title" placeholder="Day 42 · Two Pointers"></div>' +
      '</div>' +
      '<div class="row-between" style="margin:14px 0 8px"><label class="label">Questions</label>' +
        '<button class="btn btn-sm btn-outline" data-add>' + ui.icon('plus') + 'Add question</button></div>' +
      '<div class="q-builder" id="q-rows"></div>' +
      '<p class="hint" style="margin-top:8px">Between 5 and 10 questions. Position sets the order students see.</p>';
    var m = ui.modal({
      title: 'Publish a codesheet', subtitle: 'Every student sees it immediately', body: body, wide: true,
      footer: '<button class="btn" data-close>Cancel</button><button class="btn btn-primary" data-ok>Publish sheet</button>'
    });

    function addRow() {
      var rows = m.el.querySelector('#q-rows');
      var n = rows.children.length + 1;
      var row = document.createElement('div');
      row.className = 'q-builder-row';
      row.innerHTML =
        '<span class="n">' + n + '</span>' +
        '<input class="input input-sm" data-title placeholder="Two Sum">' +
        '<select class="select select-sm" data-diff><option value="easy">easy</option><option value="medium">medium</option><option value="hard">hard</option></select>' +
        '<input class="input input-sm" data-topic placeholder="Arrays">' +
        '<input class="input input-sm" data-link placeholder="Problem link">' +
        '<button class="icon-btn" data-del style="width:28px;height:28px" aria-label="Remove">' + ui.icon('x') + '</button>';
      row.querySelector('[data-del]').addEventListener('click', function () {
        row.remove();
        Array.prototype.forEach.call(rows.children, function (r, i) { r.querySelector('.n').textContent = i + 1; });
      });
      rows.appendChild(row);
    }
    m.el.querySelector('[data-add]').addEventListener('click', addRow);
    for (var i = 0; i < 5; i++) addRow();

    m.el.querySelector('[data-ok]').addEventListener('click', function (e) {
      var btn = e.currentTarget;
      var date = m.el.querySelector('#c-date').value;
      var title = m.el.querySelector('#c-title').value.trim();
      if (!date) { ui.toast('Pick a publish date.', { type: 'error' }); return; }
      var questions = [];
      m.el.querySelectorAll('.q-builder-row').forEach(function (r) {
        var t = r.querySelector('[data-title]').value.trim();
        if (!t) return;
        questions.push({
          title: t,
          difficulty: r.querySelector('[data-diff]').value,
          topic: r.querySelector('[data-topic]').value.trim(),
          problem_link: r.querySelector('[data-link]').value.trim()
        });
      });
      if (questions.length < 5) { ui.toast('Add at least 5 questions.', { type: 'error' }); return; }
      if (questions.length > 10) { ui.toast('Ten questions is the maximum.', { type: 'error' }); return; }
      btn.classList.add('is-loading');
      CS.api.createCodesheet({
        publish_date: date,
        title: title || ('Day · ' + ui.fmt.dateShort(date)),
        questions: questions
      }).then(function () {
        btn.classList.remove('is-loading');
        m.close();
        ui.toast(questions.length + ' questions are live for ' + ui.fmt.dateShort(date) + '.', { title: 'Codesheet published', type: 'success' });
        state.date = date;
        loadSheet();
        loadPast();
      }).catch(function (err) {
        btn.classList.remove('is-loading');
        ui.toast(err.message, { type: 'error' });
      });
    });
  });
})();
