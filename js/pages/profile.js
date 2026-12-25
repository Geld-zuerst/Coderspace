/* ==========================================================================
   pages/profile.js
   ========================================================================== */
(function () {
  'use strict';
  var CS = window.CS;
  var ui = CS.ui;
  var root = document.getElementById('profile-root');

  ui.boot({ active: 'profile' }).then(function (ctx) {
    var params = new URLSearchParams(location.search);
    var id = params.get('id') || ctx.profile.id;
    var isMe = id === ctx.profile.id;
    document.title = isMe ? 'Your profile · Coderspace' : 'Profile · Coderspace';
    return CS.api.getStudentBundle(id).then(function (bundle) { render(bundle, isMe); });
  }).catch(function (err) {
    root.innerHTML = ui.empty('Could not load this profile', err.message, 'alert');
  });

  function render(b, isMe) {
    var p = b.profile, score = b.score, rank = b.rank, streak = b.streak;
    var rankName = ui.RANK_NAME[rank.current];
    var tone = 'rank-' + rank.current.toLowerCase();

    var tags = '<div class="profile-tags">' +
      ui.rankChip(rank.current, true) +
      (streak.current_streak > 0 ? '<span class="chip chip-accent">' + ui.icon('flame') + streak.current_streak + '-day streak</span>' : '') +
      (b.badges.filter(function (x) { return x.earned; }).length ?
        '<span class="chip">' + ui.icon('award') + b.badges.filter(function (x) { return x.earned; }).length + ' badges</span>' : '') +
      '</div>';

    var nextLine = rank.next
      ? 'Next: <b>' + ui.RANK_NAME[rank.next.rank] + '</b> at ' + ui.fmt.num(rank.next.score) + ' pts and ' + rank.next.avg.toFixed(1) + '★ average'
      : 'Top of the ladder — nothing left to climb.';

    root.innerHTML =
      '<section class="profile-hero">' +
        '<div class="card profile-id ' + tone + '">' +
          ui.avatar({ full_name: p.full_name, avatar_url: p.avatar_url }, 'xl') +
          '<div style="min-width:0">' +
            '<h1>' + ui.esc(p.full_name) + '</h1>' +
            '<div class="handle">' + ui.esc(p.roll_no || '') + (p.roll_no ? ' · ' : '') + ui.esc(p.email) + '</div>' +
            tags +
            '<div class="row-between wrap" style="gap:10px;margin-top:10px">' +
              '<span class="muted" style="font-size:11.5px">Member since ' + ui.fmt.date(p.created_at) + '</span>' +
              (isMe ? '<button class="btn btn-xs btn-outline" id="profile-signout">' + ui.icon('logout') + 'Sign out</button>' : '') +
            '</div>' +
          '</div>' +
        '</div>' +
        '<div class="card rank-panel ' + tone + '">' +
          '<div class="rank-panel-head">' +
            '<div><span class="eyebrow">Current rank</span><h2 style="font-size:20px;margin-top:2px">' + rankName + '</h2></div>' +
            '<img src="' + ui.rankSlug(rank.current) + '" alt="">' +
          '</div>' +
          '<div class="rank-next">' + nextLine + '</div>' +
          '<div class="meter"><div class="meter-label"><span>Score</span><span><b>' + ui.fmt.num(score.total_score) + '</b>' +
            (rank.next ? ' / ' + ui.fmt.num(rank.next.score) : '') + '</span></div>' +
            '<div class="progress"><span style="width:' + rank.score_pct + '%"></span></div></div>' +
          '<div class="meter"><div class="meter-label"><span>Average stars</span><span><b>' + Number(score.avg_stars).toFixed(2) + '★</b>' +
            (rank.next ? ' / ' + rank.next.avg.toFixed(1) + '★' : '') + '</span></div>' +
            '<div class="progress"><span style="width:' + rank.avg_pct + '%"></span></div></div>' +
          '<p class="muted" style="font-size:11.5px;margin-top:2px">Your rank moves the moment your stars or points do. Every rating, review and correction counts.</p>' +
        '</div>' +
      '</section>' +

      '<section class="profile-stats">' +
        stat('Total points', ui.fmt.num(score.total_score), 'trophy', 'Stars ' + ui.fmt.num(score.star_points) + ' · Sheets ' + ui.fmt.num(score.codesheet_points)) +
        stat('Session stars', ui.fmt.num(score.star_sum), 'star', score.session_count + ' sessions · ' + Number(score.avg_stars).toFixed(2) + '★ avg') +
        stat('Current streak', streak.current_streak + '<small> days</small>', 'flame', streak.last_active_date ? 'Last active ' + ui.fmt.dateShort(streak.last_active_date) : 'No activity yet') +
        stat('Longest streak', streak.longest_streak + '<small> days</small>', 'zap', streak.total_active_days + ' active days') +
      '</section>' +

      '<section class="card card-pad calendar-card">' +
            '<div class="section-head" style="margin-bottom:0">' +
              '<div><span class="eyebrow">Activity</span><h2 style="font-size:16px;margin-top:2px">' + streak.total_active_days + ' active days in the last year</h2></div>' +
              '<div class="calendar-legend"><span>Less</span>' +
                '<span class="heat-cell" data-level="0"></span><span class="heat-cell" data-level="1"></span>' +
                '<span class="heat-cell" data-level="2"></span><span class="heat-cell" data-level="3"></span>' +
                '<span class="heat-cell" data-level="4"></span><span>More</span></div>' +
            '</div>' +
            '<div class="calendar-scroll" id="calendar"></div>' +
            '<div class="calendar-foot muted" style="font-size:11.5px">' +
              '<span>Shaded by approved answers per day, in IST.</span>' +
              '<span>Best ' + streak.longest_streak + ' days in a row</span>' +
            '</div>' +
      '</section>' +
      '<section class="profile-cols">' +
        '<div class="stack">' +
          '<div class="card card-pad chart-card">' +
            '<div class="row-between">' +
              '<div><span class="eyebrow">Score history</span><h2 style="font-size:16px;margin-top:2px">Points earned each month</h2></div>' +
              '<div class="chart-legend"><span><i style="background:var(--accent)"></i>Session stars + codesheets</span></div>' +
            '</div>' +
            '<div id="chart"></div>' +
          '</div>' +
          sessionCard(b) +
        '</div>' +
        '<div class="stack">' +
          '<div class="card card-pad">' +
            '<div class="row-between" style="margin-bottom:12px">' +
              '<div><span class="eyebrow">Badges</span><h2 style="font-size:16px;margin-top:2px">Streak milestones</h2></div>' +
              '<span class="chip">' + b.badges.filter(function (x) { return x.earned; }).length + ' of ' + b.badges.length + '</span>' +
            '</div>' +
            '<div class="badge-grid">' + b.badges.map(badgeTile).join('') + '</div>' +
          '</div>' +
          '<div class="card">' +
            '<div class="card-head"><h3>Rank history</h3><span class="muted" style="font-size:11px">' +
              (b.rank_history ? b.rank_history.length : 0) + ' changes</span></div>' +
            '<div class="card-body" style="padding:8px 16px 12px">' +
              (b.rank_history && b.rank_history.length ? '<div class="timeline">' + b.rank_history.map(function (r) {
                return '<div class="timeline-item">' +
                  '<div class="timeline-when">' + ui.fmt.date(r.created_at) + '</div>' +
                  '<div class="timeline-what">' +
                    (r.from_rank ? ui.rankChip(r.from_rank) : '<span class="muted" style="font-size:11px">start</span>') +
                    '<span class="muted" style="font-size:11px">' + ui.icon('chevron') + '</span>' +
                    ui.rankChip(r.to_rank) +
                  '</div>' +
                  '<div class="timeline-why">' + ui.esc(r.reason || '') + '</div>' +
                '</div>';
              }).join('') + '</div>' : ui.empty('No rank changes yet', 'Your rank updates the moment your stars or points move.', 'award')) +
            '</div>' +
          '</div>' +
          milestoneCard(b, score, rank, streak) +
        '</div>' +
      '</section>' +

      '<section class="card">' +
        '<div class="card-head">' +
          '<div><span class="eyebrow">Codesheets</span><h3 style="margin-top:2px">Submission history</h3></div>' +
          '<span class="chip chip-approved">' + score.solved_count + ' solved</span>' +
        '</div>' +
        '<div class="table-wrap">' +
          '<table class="table">' +
            '<thead><tr><th>Date</th><th>Question</th><th>Difficulty</th><th>Status</th><th class="right">Points</th></tr></thead>' +
            '<tbody>' + (b.submissions.length ? b.submissions.slice(0, 14).map(function (s) {
              var cls = s.status === 'approved' ? 'chip-approved' : s.status === 'pending' ? 'chip-pending' : 'chip-rejected';
              var label = s.status === 'approved' ? (s.award === 'solved' ? 'Solved' : 'Attempt') : (s.status === 'pending' ? 'Pending' : 'Rejected');
              var diff = (s.difficulty === 'easy' || s.difficulty === 'medium' || s.difficulty === 'hard') ? s.difficulty : 'easy';
              return '<tr>' +
                '<td class="nowrap">' + (s.publish_date ? ui.fmt.dateShort(s.publish_date) : ui.fmt.dateShort(s.created_at)) + '</td>' +
                '<td class="strong">' + ui.esc(s.question_title || '—') + '</td>' +
                '<td><span class="chip chip-' + diff + '">' + ui.esc(s.difficulty || '—') + '</span></td>' +
                '<td><span class="chip ' + cls + '">' + label + '</span></td>' +
                '<td class="right strong">' + (s.points ? '+' + s.points : '0') + '</td>' +
              '</tr>';
            }).join('') : '<tr><td colspan="5">' + ui.empty('No submissions yet', 'Open today\'s codesheet and answer your first question.', 'code') + '</td></tr>') +
            '</tbody>' +
          '</table>' +
        '</div>' +
      '</section>';

    var so = document.getElementById('profile-signout');
    if (so) so.addEventListener('click', ui.signOut);
    CS.charts.calendar(document.getElementById('calendar'), b.calendar);
    CS.charts.monthly(document.getElementById('chart'), b.monthly);
    var sc = document.querySelector('.calendar-scroll');
    if (sc) sc.scrollLeft = sc.scrollWidth;
  }

  function sessionCard(b) {
    return '<div class="card">' +
      '<div class="card-head"><h3>Session history</h3><span class="muted" style="font-size:11px">' +
        b.sessions.length + ' sessions</span></div>' +
      '<div class="card-body" style="padding:6px 16px 12px">' +
        (b.sessions.length ? b.sessions.slice(0, 8).map(function (s) {
          return '<a class="rate-row" href="session.html?id=' + s.id + '" style="grid-template-columns:minmax(0,1fr) auto auto;color:inherit">' +
            '<div style="min-width:0"><div style="font-size:12.5px;color:var(--text);white-space:nowrap;overflow:hidden;text-overflow:ellipsis">' +
            ui.esc(s.title) + '</div><div class="muted" style="font-size:11px">' + ui.fmt.dateShort(s.starts_at) + ' · ' + s.mode + '</div></div>' +
            '<div>' + (s.stars ? ui.stars(s.stars)
              : (s.attended ? '<span class="chip chip-pending">Unrated</span>' : '<span class="chip">Absent</span>')) + '</div>' +
            '<div style="font-size:11.5px;color:var(--muted);width:34px;text-align:right">' + (s.stars ? '+' + s.stars * 10 : '—') + '</div>' +
          '</a>';
        }).join('') : ui.empty('No sessions yet', 'Attend a club session to start earning stars.', 'calendar')) +
      '</div>' +
    '</div>';
  }

  function milestoneCard(b, score, rank, streak) {
    var nextBadge = null;
    b.badges.forEach(function (x) {
      if (!x.earned && !nextBadge) nextBadge = x;
    });
    var badgeLeft = nextBadge ? Math.max(0, nextBadge.required_days - streak.longest_streak) : 0;
    var badgePct = nextBadge ? Math.min(100, Math.round((streak.longest_streak / nextBadge.required_days) * 100)) : 100;
    var row = function (label, value, pct, note) {
      return '<div class="meter">' +
        '<div class="meter-label"><span>' + label + '</span><span>' + value + '</span></div>' +
        '<div class="progress progress-thin"><span style="width:' + Math.max(2, Math.min(100, pct)) + '%"></span></div>' +
        (note ? '<span class="muted" style="font-size:11px">' + note + '</span>' : '') +
        '</div>';
    };
    return '<div class="card card-pad">' +
      '<div class="row-between" style="margin-bottom:12px">' +
        '<div><span class="eyebrow">Next milestone</span><h2 style="font-size:16px;margin-top:2px">What is in reach</h2></div>' +
        '<img src="' + ui.rankSlug(rank.next ? rank.next.rank : rank.current) + '" alt="" width="34" height="34">' +
      '</div>' +
      (rank.next
        ? row('To ' + ui.RANK_NAME[rank.next.rank], ui.fmt.num(rank.score_left) + ' pts left', rank.score_pct, 'Score ' + ui.fmt.num(score.total_score) + ' of ' + ui.fmt.num(rank.next.score)) +
          row('Average stars', rank.avg_left.toFixed(2) + ' to go', rank.avg_pct, Number(score.avg_stars).toFixed(2) + ' of ' + rank.next.avg.toFixed(1))
        : row('Top rank held', 'Elite Coder', 100, 'Nothing left to climb this season')) +
      (nextBadge
        ? row('Badge: ' + nextBadge.name, badgeLeft + ' days', badgePct, streak.longest_streak + ' of ' + nextBadge.required_days + ' day streak')
        : row('Badges', 'All earned', 100, 'Every streak milestone is yours')) +
    '</div>';
  }

  function stat(label, value, icon, sub) {
    return '<div class="stat"><div class="stat-icon">' + ui.icon(icon) + '</div>' +
      '<span class="stat-label">' + label + '</span>' +
      '<span class="stat-value">' + value + '</span>' +
      '<span class="stat-sub">' + sub + '</span></div>';
  }

  function badgeTile(b) {
    var tone = { bronze: '#CD7F32', silver: '#C0C0C0', gold: '#FFD700', diamond: '#4FC3F7' }[b.code];
    return '<div class="badge-tile ' + (b.earned ? 'unlocked' : 'locked') + '" style="--tone:' + tone + '" ' +
      'data-tip="' + b.required_days + ' day streak · +' + b.bonus_points + ' pts">' +
      '<img src="assets/badges/' + b.code + '.svg" alt="' + b.name + '">' +
      '<b>' + b.name + '</b><span>' + (b.earned ? 'Earned' : b.required_days + ' days') + '</span></div>';
  }
})();
