/* ==========================================================================
   demo-backend.js — the offline database.
   Builds the demo store once, replays any changes saved in localStorage,
   and answers exactly the calls api.js makes. Nothing here touches the
   network, so the whole site works from a double-clicked index.html.
   ========================================================================== */
(function (root) {
  'use strict';

  var CS = (root.CS = root.CS || {});
  var OPS_KEY = 'coderspace.demo.ops.v1';
  var AS_KEY = 'coderspace.demo.as.v1';
  var SESSION_KEY = 'coderspace.demo.session.v1';

  var RANK_LADDER = [
    { rank: 'C', score: 0, avg: 0 },
    { rank: 'B', score: 500, avg: 2.5 },
    { rank: 'A', score: 1500, avg: 3.0 },
    { rank: 'S', score: 3500, avg: 3.5 },
    { rank: 'Elite', score: 7000, avg: 4.0 }
  ];

  function rankFor(total, avg) {
    if (total >= 7000 && avg >= 4.0) return 'Elite';
    if (total >= 3500 && avg >= 3.5) return 'S';
    if (total >= 1500 && avg >= 3.0) return 'A';
    if (total >= 500 && avg >= 2.5) return 'B';
    return 'C';
  }

  function dayOf(stamp) { return CS.dates && CS.dates.istDay ? CS.dates.istDay(stamp) : String(stamp).slice(0, 10); }

  function sortBy(rows, key, dir) {
    return rows.slice().sort(function (a, b) {
      if (a[key] === b[key]) return 0;
      return (a[key] < b[key] ? -1 : 1) * (dir === 'desc' ? -1 : 1);
    });
  }

  /* ------------------------------------------------------------------ index */
  function index(store) {
    if (store._idx) return store._idx;
    var idx = {
      profile: {}, subByStudent: {}, subByQuestion: {}, ratingsByStudent: {},
      badgesByStudent: {}, adjByStudent: {}, partsBySession: {}, ratingsBySession: {},
      approvedByStudentDay: {}, calendar: {}, sheetDays: [], sheetByDay: {}, qBySheet: {}
    };
    store.profiles.forEach(function (p) { idx.profile[p.id] = p; });
    store.codesheets.forEach(function (c) { idx.sheetByDay[c.publish_date] = c; });
    idx.sheetDays = sortBy(store.codesheets, 'publish_date', 'asc').map(function (c) { return c.publish_date; });
    store.questions.forEach(function (q) {
      idx.subByQuestion[q.id] = idx.subByQuestion[q.id] || [];
      (idx.qBySheet[q.codesheet_id] = idx.qBySheet[q.codesheet_id] || []).push(q);
    });
    Object.keys(idx.qBySheet).forEach(function (k) {
      idx.qBySheet[k].sort(function (a, b) { return a.position - b.position; });
    });
    store.submissions.forEach(function (s) {
      (idx.subByStudent[s.student_id] = idx.subByStudent[s.student_id] || []).push(s);
      (idx.subByQuestion[s.question_id] = idx.subByQuestion[s.question_id] || []).push(s);
      if (s.status === 'approved') {
        var d = dayOf(s.created_at);
        var k = s.student_id + '|' + d;
        idx.approvedByStudentDay[k] = (idx.approvedByStudentDay[k] || 0) + 1;
        idx.calendar[s.student_id] = idx.calendar[s.student_id] || {};
        idx.calendar[s.student_id][d] = (idx.calendar[s.student_id][d] || 0) + 1;
      }
    });
    store.session_ratings.forEach(function (r) {
      (idx.ratingsByStudent[r.student_id] = idx.ratingsByStudent[r.student_id] || []).push(r);
      (idx.ratingsBySession[r.session_id] = idx.ratingsBySession[r.session_id] || []).push(r);
    });
    store.session_participants.forEach(function (p) {
      (idx.partsBySession[p.session_id] = idx.partsBySession[p.session_id] || []).push(p);
    });
    store.student_badges.forEach(function (b) {
      (idx.badgesByStudent[b.student_id] = idx.badgesByStudent[b.student_id] || []).push(b);
    });
    store.score_adjustments.forEach(function (a) {
      (idx.adjByStudent[a.student_id] = idx.adjByStudent[a.student_id] || []).push(a);
    });
    store._idx = idx;
    return idx;
  }

  /* ------------------------------------------------------------- aggregates */
  function scoreFor(store, id, month) {
    var idx = index(store);
    var inMonth = function (stamp) { return !month || dayOf(stamp).slice(0, 7) === month.slice(0, 7); };
    var ratings = (idx.ratingsByStudent[id] || []).filter(function (r) {
      if (!month) return true;
      var s = store.sessions.filter(function (x) { return x.id === r.session_id; })[0];
      return s && inMonth(s.starts_at);
    });
    var starSum = ratings.reduce(function (a, r) { return a + r.stars; }, 0);
    var avg = ratings.length ? starSum / ratings.length : 0;
    var subs = (idx.subByStudent[id] || []).filter(function (s) { return s.status === 'approved' && inMonth(s.created_at); });
    var sheetPoints = subs.reduce(function (a, s) { return a + s.points; }, 0);
    var bonus = (idx.badgesByStudent[id] || []).filter(function (b) {
      return !month || inMonth(b.awarded_at);
    }).reduce(function (a, b) {
      var def = store.badges.filter(function (d) { return d.code === b.badge_code; })[0];
      return a + (def ? def.bonus_points : 0);
    }, 0);
    var adj = (idx.adjByStudent[id] || []).filter(function (a) { return !month || inMonth(a.created_at); })
      .reduce(function (a, x) { return a + x.delta; }, 0);
    var total = starSum * 10 + sheetPoints + bonus + adj;
    return {
      student_id: id,
      full_name: (idx.profile[id] || {}).full_name || 'Student',
      avatar_url: (idx.profile[id] || {}).avatar_url || null,
      roll_no: (idx.profile[id] || {}).roll_no || '',
      current_rank: (idx.profile[id] || {}).current_rank || 'C',
      star_sum: starSum,
      star_points: starSum * 10,
      session_count: ratings.length,
      avg_stars: Math.round(avg * 100) / 100,
      codesheet_points: sheetPoints,
      solved_count: subs.filter(function (s) { return s.award === 'solved'; }).length,
      attempt_count: subs.filter(function (s) { return s.award === 'attempt'; }).length,
      badge_bonus_points: bonus,
      adjustment_points: adj,
      total_score: total,
      rank_badge: rankFor(total, avg)
    };
  }

  function streakFor(store, id) {
    var idx = index(store);
    var today = store.meta.today;
    var activeDays = idx.calendar[id] || {};
    var days = idx.sheetDays;
    var active = function (d) { return !!activeDays[d]; };

    var current = 0, cursor = days.length - 1, guard = 0;
    while (cursor >= 0 && guard < 500) {
      guard++;
      var d = days[cursor];
      if (d > today) { cursor--; continue; }
      if (active(d)) { current++; cursor--; }
      else if (d === today) { cursor--; }
      else break;
    }
    var longest = 0, run = 0;
    days.forEach(function (d) {
      if (d > today) return;
      if (active(d)) { run++; longest = Math.max(longest, run); } else { run = 0; }
    });
    var activeList = Object.keys(activeDays).sort();
    return {
      current_streak: current,
      longest_streak: Math.max(longest, current),
      total_active_days: activeList.length,
      last_active_date: activeList.length ? activeList[activeList.length - 1] : null
    };
  }

  function leaderboard(store, month) {
    var students = store.profiles.filter(function (p) { return p.role === 'student'; });
    var rows = students.map(function (p) {
      var s = scoreFor(store, p.id, month);
      if (month) s.rank_badge = scoreFor(store, p.id).rank_badge;   // the badge is always the live, all-time one
      var st = streakFor(store, p.id);
      s.current_streak = st.current_streak;
      s.longest_streak = st.longest_streak;
      s.active_days = st.total_active_days;
      return s;
    });
    rows.sort(function (a, b) {
      if (b.total_score !== a.total_score) return b.total_score - a.total_score;
      if (b.star_sum !== a.star_sum) return b.star_sum - a.star_sum;
      return a.full_name.localeCompare(b.full_name);
    });
    rows.forEach(function (r, i) { r.position = i + 1; });
    return rows;
  }

  /* --------------------------------------------------------------- helpers */
  function nextRank(score, avg) {
    var current = rankFor(score.total_score, score.avg_stars);
    var i = RANK_LADDER.map(function (r) { return r.rank; }).indexOf(current);
    var next = RANK_LADDER[i + 1] || null;
    if (!next) return { current: current, next: null, score_pct: 100, avg_pct: 100, ready: true };
    var prev = RANK_LADDER[i];
    var scorePct = Math.max(0, Math.min(1, (score.total_score - prev.score) / (next.score - prev.score)));
    var avgPct = next.avg <= 0 ? 1 : Math.max(0, Math.min(1, (score.avg_stars - prev.avg) / (next.avg - prev.avg)));
    return {
      current: current, next: next,
      score_pct: Math.round(scorePct * 100), avg_pct: Math.round(avgPct * 100),
      score_left: Math.max(0, next.score - score.total_score),
      avg_left: Math.max(0, Math.round((next.avg - score.avg_stars) * 100) / 100),
      ready: scorePct >= 1 && avgPct >= 1
    };
  }

  function calendar(store, id) {
    var idx = index(store);
    var counts = idx.calendar[id] || {};
    var today = store.meta.today;
    var start = CS.demoData.addDays(today, -364);
    return { start: start, end: today, counts: counts };
  }

  /* ------------------------------------------------------------------- api */
  function create() {
    var config = CS.config;
    var store = CS.demoData.build({ seed: config.DEMO_SEED });
    var ops = [];
    try { ops = JSON.parse(localStorage.getItem(OPS_KEY) || '[]'); } catch (e) { ops = []; }
    var qs = new URLSearchParams(location.search);
    var signedInAs = localStorage.getItem(SESSION_KEY) || null;
    if (qs.get('signout')) { try { localStorage.removeItem(SESSION_KEY); } catch (e) {} signedInAs = null; }
    if (qs.get('as') === 'student') {
      signedInAs = demoStudent().email;
      try { localStorage.setItem(SESSION_KEY, signedInAs); } catch (e) {}
    }
    var as = (qs.get('as') === 'admin') ? 'admin' : (localStorage.getItem(AS_KEY) || 'student');

    function persist() {
      try { localStorage.setItem(OPS_KEY, JSON.stringify(ops)); } catch (e) { /* private mode */ }
    }
    function log(action, entity, entityId, before, after) {
      var actor = currentProfile();
      store.audit_logs.unshift({
        id: store.audit_logs.length + 1000 + ops.length, actor_id: actor.id, actor_name: actor.full_name,
        action: action, entity: entity, entity_id: entityId, before: before, after: after,
        created_at: new Date().toISOString()
      });
    }
    function uid() {
      var r = function () { return Math.floor(Math.random() * 0xffffffff).toString(16).padStart(8, '0'); };
      return r() + '-' + r().slice(0, 4) + '-4' + r().slice(4, 7) + '-a' + r().slice(0, 3) + '-' + r() + r().slice(0, 4);
    }

    function students() { return store.profiles.filter(function (p) { return p.role === 'student'; }); }
    function demoStudent() {
      var byEmail = students().filter(function (p) { return p.email === config.DEMO_USER_EMAIL; })[0];
      return byEmail || students()[5] || students()[0];
    }
    function demoAdmin() {
      return store.profiles.filter(function (p) { return p.role === 'admin'; })[0];
    }
    function currentProfile() {
      if (signedInAs) {
        var found = store.profiles.filter(function (p) { return p.email === signedInAs; })[0];
        if (found) return found;
      }
      return as === 'admin' ? demoAdmin() : demoStudent();
    }
    function signedIn() {
      if (!signedInAs) return null;
      var found = store.profiles.filter(function (p) { return p.email === signedInAs; })[0];
      return found || null;
    }

    /* replay saved changes */
    function apply(op) {
      switch (op.t) {
        case 'review': {
          var sub = store.submissions.filter(function (s) { return s.id === op.id; })[0];
          if (!sub) return;
          sub.status = op.decision;
          sub.award = op.decision === 'approved' ? op.award : null;
          sub.points = op.decision === 'approved' ? (op.award === 'solved' ? 3 : 1) : 0;
          sub.reviewed_by = demoAdmin().id;
          sub.reviewed_at = new Date().toISOString();
          break;
        }
        case 'rate': {
          var existing = store.session_ratings.filter(function (r) {
            return r.session_id === op.sessionId && r.student_id === op.studentId;
          })[0];
          if (existing) { existing.stars = op.stars; existing.note = op.note || null; }
          else {
            store.session_ratings.push({
              id: op.rowId, session_id: op.sessionId, student_id: op.studentId, stars: op.stars,
              note: op.note || null, rated_by: demoAdmin().id, created_at: new Date().toISOString()
            });
          }
          break;
        }
        case 'attend': {
          if (!op.attended) {
            store.session_participants = store.session_participants.filter(function (p) {
              return !(p.session_id === op.sessionId && p.student_id === op.studentId);
            });
            store.session_ratings = store.session_ratings.filter(function (r) {
              return !(r.session_id === op.sessionId && r.student_id === op.studentId);
            });
          } else {
            var part = store.session_participants.filter(function (p) {
              return p.session_id === op.sessionId && p.student_id === op.studentId;
            })[0];
            if (part) part.attended = true;
            else store.session_participants.push({
              id: op.rowId, session_id: op.sessionId, student_id: op.studentId,
              attended: true, marked_by: demoAdmin().id, created_at: new Date().toISOString()
            });
          }
          break;
        }
        case 'createSession': store.sessions.push(op.row); break;
        case 'updateSession': {
          var sess = store.sessions.filter(function (s) { return s.id === op.id; })[0];
          if (sess) Object.assign(sess, op.patch);
          break;
        }
        case 'deleteSession': {
          store.sessions = store.sessions.filter(function (s) { return s.id !== op.id; });
          store.session_participants = store.session_participants.filter(function (p) { return p.session_id !== op.id; });
          store.session_ratings = store.session_ratings.filter(function (r) { return r.session_id !== op.id; });
          break;
        }
        case 'createSheet': {
          store.codesheets.push(op.sheet);
          op.questions.forEach(function (q) { store.questions.push(q); });
          break;
        }
        case 'submit': store.submissions.push(op.row); break;
        case 'createStudentQuery': store.student_queries.push(op.row); break;
        case 'studentQueryStatus': {
          var query = store.student_queries.filter(function (q) { return q.id === op.id; })[0];
          if (query) {
            query.status = op.status;
            query.updated_at = op.updated_at;
            query.updated_by = op.updated_by;
          }
          break;
        }
        case 'correct': store.score_adjustments.push(op.row); break;
        case 'closeMonth': {
          op.rows.forEach(function (r) {
            var found = store.monthly_rank_history.filter(function (h) {
              return h.student_id === r.student_id && h.month === r.month;
            })[0];
            if (found) { found.total_score = r.total_score; found.avg_stars = r.avg_stars; found.rank = r.rank; }
            else store.monthly_rank_history.push(r);
          });
          break;
        }
        case 'invite': store.profiles.push(op.row); break;
        case 'rank': {
          store.rank_history = store.rank_history || [];
          store.rank_history.push(op.row);
          var rp = store.profiles.filter(function (x) { return x.id === op.row.student_id; })[0];
          if (rp) rp.current_rank = op.row.to_rank;
          break;
        }
        case 'audit': store.audit_logs.unshift(op.row); break;
      }
      store._idx = null;
    }
    ops.forEach(apply);

    function run(op) { apply(op); ops.push(op); persist(); }

    /* live rank: recomputed whenever stars, points or a correction move */
    function refreshRank(studentId, reason) {
      var p = store.profiles.filter(function (x) { return x.id === studentId; })[0];
      if (!p) return null;
      var s = scoreFor(store, studentId);
      if (p.current_rank === s.rank_badge) return null;
      var row = {
        id: 'rh-' + (store.rank_history ? store.rank_history.length + 1 : 1),
        student_id: studentId, from_rank: p.current_rank, to_rank: s.rank_badge,
        reason: reason, total_score: s.total_score, avg_stars: s.avg_stars,
        created_at: new Date().toISOString()
      };
      run({ t: 'rank', row: row });
      return s.rank_badge;
    }

    /* ------------------------------------------------------------- reads */
    var api = {
      mode: 'demo',

      init: function () { return Promise.resolve(true); },

      getSession: function () {
        var p = signedIn();
        if (!p) return Promise.resolve(null);
        return Promise.resolve({ user: { id: p.id, email: p.email }, profile: p, role: p.role });
      },

      signIn: function (email, password) {
        var found = store.profiles.filter(function (p) {
          return p.email.toLowerCase() === String(email).toLowerCase().trim();
        })[0];
        if (!found) return Promise.reject(new Error('No account found for that email. In demo mode try meera.menon@college.edu or arjun.mehta@college.edu.'));
        var expected = found.role === 'admin' ? config.DEMO_ADMIN_PASSWORD : config.DEMO_STUDENT_PASSWORD;
        if (expected && String(password == null ? '' : password) !== expected) {
          return Promise.reject(new Error('Incorrect password.'));
        }
        as = found.role === 'admin' ? 'admin' : 'student';
        signedInAs = found.email;
        localStorage.setItem(AS_KEY, as);
        localStorage.setItem(SESSION_KEY, found.email);
        return Promise.resolve({ user: { id: found.id, email: found.email }, profile: found, role: found.role });
      },

      signUp: function (email, password, fullName) {
        var exists = store.profiles.some(function (p) { return p.email.toLowerCase() === String(email).toLowerCase(); });
        if (exists) return Promise.reject(new Error('That email is already registered.'));
        var row = {
          id: uid(), email: String(email).toLowerCase().trim(), full_name: fullName || 'New Student',
          roll_no: null, avatar_url: null, role: 'student', current_rank: 'C', created_at: new Date().toISOString()
        };
        run({ t: 'invite', row: row });
        as = 'student'; signedInAs = row.email;
        localStorage.setItem(AS_KEY, as);
        localStorage.setItem(SESSION_KEY, row.email);
        return Promise.resolve({ user: { id: row.id, email: row.email }, profile: row, role: 'student' });
      },

      resetPassword: function () { return Promise.resolve(true); },

      signOut: function () {
        signedInAs = null;
        try { localStorage.removeItem(SESSION_KEY); } catch (e) {}
        return Promise.resolve(true);
      },

      switchRole: function (role, password) {
        if (role === 'admin' && config.DEMO_ADMIN_PASSWORD && String(password == null ? '' : password) !== config.DEMO_ADMIN_PASSWORD) {
          return Promise.reject(new Error('Incorrect admin password.'));
        }
        as = role === 'admin' ? 'admin' : 'student';
        var who = as === 'admin' ? demoAdmin() : demoStudent();
        signedInAs = who.email;
        localStorage.setItem(AS_KEY, as);
        localStorage.setItem(SESSION_KEY, who.email);
        return Promise.resolve(who);
      },

      resetDemo: function () {
        ops = []; persist();
        store = CS.demoData.build({ seed: config.DEMO_SEED });
        return Promise.resolve(true);
      },

      listStudents: function () {
        return Promise.resolve(students().map(function (p) {
          var s = scoreFor(store, p.id);
          return Object.assign({}, p, { total_score: s.total_score, avg_stars: s.avg_stars, star_sum: s.star_sum });
        }).sort(function (a, b) { return a.full_name.localeCompare(b.full_name); }));
      },

      getLeaderboard: function (month) { return Promise.resolve(leaderboard(store, month)); },

      getMe: function () {
        var p = currentProfile();
        return Promise.resolve({ profile: p, role: p.role });
      },

      getStudentBundle: function (id) {
        var idx = index(store);
        var profile = idx.profile[id];
        if (!profile) return Promise.reject(new Error('Student not found'));
        var score = scoreFor(store, id);
        var streak = streakFor(store, id);
        var badges = store.badges.map(function (b) {
          var owned = (idx.badgesByStudent[id] || []).filter(function (x) { return x.badge_code === b.code; })[0];
          return Object.assign({}, b, { earned: !!owned, awarded_at: owned ? owned.awarded_at : null });
        });
        var sessions = store.sessions.filter(function (s) { return new Date(s.starts_at) < new Date(); }).map(function (s) {
          var rating = (idx.ratingsBySession[s.id] || []).filter(function (r) { return r.student_id === id; })[0];
          var attended = (idx.partsBySession[s.id] || []).some(function (p) { return p.student_id === id; });
          return {
            id: s.id, title: s.title, mode: s.mode, starts_at: s.starts_at,
            attended: attended, stars: rating ? rating.stars : null
          };
        }).sort(function (a, b) { return a.starts_at < b.starts_at ? 1 : -1; });

        var submissions = (idx.subByStudent[id] || []).map(function (s) {
          var q = store.questions.filter(function (x) { return x.id === s.question_id; })[0] || {};
          var sheet = store.codesheets.filter(function (c) { return c.id === q.codesheet_id; })[0] || {};
          return Object.assign({}, s, {
            question_title: q.title, difficulty: q.difficulty, topic: q.topic,
            publish_date: sheet.publish_date, sheet_title: sheet.title
          });
        }).sort(function (a, b) { return a.created_at < b.created_at ? 1 : -1; });

        var months = {};
        (idx.subByStudent[id] || []).filter(function (s) { return s.status === 'approved'; }).forEach(function (s) {
          var m = dayOf(s.created_at).slice(0, 7);
          months[m] = (months[m] || 0) + s.points;
        });
        (idx.ratingsByStudent[id] || []).forEach(function (r) {
          var sess = store.sessions.filter(function (x) { return x.id === r.session_id; })[0];
          if (!sess) return;
          var m = dayOf(sess.starts_at).slice(0, 7);
          months[m] = (months[m] || 0) + r.stars * 10;
        });
        var monthly = Object.keys(months).sort().map(function (m) {
          return { month: m, points: months[m] };
        });

        var history = store.monthly_rank_history.filter(function (h) { return h.student_id === id; })
          .sort(function (a, b) { return a.month < b.month ? 1 : -1; });

        return Promise.resolve({
          profile: profile, score: score, streak: streak, rank: nextRank(score, streak),
          badges: badges, sessions: sessions, submissions: submissions, monthly: monthly,
          history: history, calendar: calendar(store, id),
          rank_history: (store.rank_history || []).filter(function (r) { return r.student_id === id; })
            .slice().sort(function (a, b) { return a.created_at < b.created_at ? 1 : -1; }).slice(0, 12),
          adjustments: (idx.adjByStudent[id] || []).slice().reverse()
        });
      },

      getCalendar: function (id) { return Promise.resolve(calendar(store, id)); },

      listSessions: function () {
        var idx = index(store);
        var me = currentProfile();
        return Promise.resolve(store.sessions.map(function (s) {
          var parts = (idx.partsBySession[s.id] || []).map(function (p) {
            var prof = idx.profile[p.student_id] || {};
            var rating = (idx.ratingsBySession[s.id] || []).filter(function (r) { return r.student_id === p.student_id; })[0];
            return {
              student_id: p.student_id, full_name: prof.full_name, roll_no: prof.roll_no,
              avatar_url: prof.avatar_url, attended: p.attended, stars: rating ? rating.stars : null,
              rating_id: rating ? rating.id : null
            };
          }).sort(function (a, b) { return (a.full_name || '').localeCompare(b.full_name || ''); });
          return Object.assign({}, s, {
            participants: parts,
            participant_count: parts.length,
            my_participation: parts.some(function (p) { return p.student_id === me.id; }),
            my_stars: (parts.filter(function (p) { return p.student_id === me.id; })[0] || {}).stars || null,
            is_past: new Date(s.starts_at) < new Date()
          });
        }).sort(function (a, b) { return a.starts_at < b.starts_at ? 1 : -1; }));
      },

      getSessionBoard: function (id) {
        var idx = index(store);
        var session = store.sessions.filter(function (x) { return x.id === id; })[0];
        if (!session) return Promise.reject(new Error('Session not found'));
        var rows = (idx.partsBySession[id] || []).map(function (p) {
          var prof = idx.profile[p.student_id] || {};
          var rating = (idx.ratingsBySession[id] || []).filter(function (r) { return r.student_id === p.student_id; })[0];
          var stars = rating ? rating.stars : 0;
          var score = scoreFor(store, p.student_id);
          var st = streakFor(store, p.student_id);
          return {
            student_id: p.student_id, full_name: prof.full_name, roll_no: prof.roll_no,
            avatar_url: prof.avatar_url, attended: p.attended, stars: stars, points: stars * 10,
            rank_badge: score.rank_badge, current_streak: st.current_streak
          };
        });
        rows.sort(function (a, b) {
          if (b.stars !== a.stars) return b.stars - a.stars;
          if ((b.current_streak || 0) !== (a.current_streak || 0)) return b.current_streak - a.current_streak;
          return (a.full_name || '').localeCompare(b.full_name || '');
        });
        rows.forEach(function (r, i) { r.position = i + 1; });
        return Promise.resolve({ session: session, rows: rows });
      },

      createSession: function (payload) {
        var row = {
          id: uid(), title: payload.title, description: payload.description || null,
          mode: payload.mode, starts_at: payload.starts_at, ends_at: payload.ends_at || null,
          venue: payload.mode === 'offline' ? payload.venue : null,
          meeting_url: payload.mode === 'online' ? payload.meeting_url : null,
          is_published: true, created_by: currentProfile().id, created_at: new Date().toISOString()
        };
        run({ t: 'createSession', row: row });
        log('create_session', 'sessions', row.id, null, { title: row.title, starts_at: row.starts_at });
        return Promise.resolve(row);
      },

      updateSession: function (id, patch) {
        run({ t: 'updateSession', id: id, patch: patch });
        log('update_session', 'sessions', id, null, patch);
        return Promise.resolve(true);
      },

      deleteSession: function (id) {
        run({ t: 'deleteSession', id: id });
        log('delete_session', 'sessions', id, { id: id }, null);
        return Promise.resolve(true);
      },

      markAttendance: function (sessionId, studentId, attended) {
        run({ t: 'attend', sessionId: sessionId, studentId: studentId, attended: attended, rowId: uid() });
        if (!attended) refreshRank(studentId, 'attendance removed');
        return Promise.resolve(true);
      },

      rateParticipant: function (sessionId, studentId, stars, note) {
        run({ t: 'rate', sessionId: sessionId, studentId: studentId, stars: stars, note: note || null, rowId: uid() });
        log('rate_session', 'session_ratings', sessionId, null, { student_id: studentId, stars: stars });
        refreshRank(studentId, 'session stars');
        return Promise.resolve(true);
      },

      listCodesheets: function (limit) {
        return Promise.resolve(sortBy(store.codesheets, 'publish_date', 'desc').slice(0, limit || 30));
      },

      getSheet: function (dateOrId) {
        var idx = index(store);
        var sheet = idx.sheetByDay[dateOrId] || store.codesheets.filter(function (c) { return c.id === dateOrId; })[0];
        if (!sheet) return Promise.resolve(null);
        var me = currentProfile();
        var questions = (idx.qBySheet[sheet.id] || []).map(function (q) {
          var mine = (idx.subByQuestion[q.id] || []).filter(function (s) { return s.student_id === me.id; })[0];
          var all = idx.subByQuestion[q.id] || [];
          return Object.assign({}, q, {
            my_submission: mine || null,
            submission_count: all.length,
            approved_count: all.filter(function (s) { return s.status === 'approved'; }).length
          });
        });
        var approvedToday = 0, pending = 0;
        questions.forEach(function (q) {
          if (q.my_submission && q.my_submission.status === 'approved') approvedToday += q.my_submission.points;
          if (q.my_submission && q.my_submission.status === 'pending') pending++;
        });
        return Promise.resolve({
          sheet: sheet, questions: questions, approved_points: approvedToday, pending_count: pending
        });
      },

      createCodesheet: function (payload) {
        var exists = store.codesheets.some(function (c) { return c.publish_date === payload.publish_date; });
        if (exists) return Promise.reject(new Error('A codesheet already exists for ' + payload.publish_date));
        if (!payload.questions || !payload.questions.length) return Promise.reject(new Error('Add at least one question'));
        var sheet = {
          id: uid(), title: payload.title, publish_date: payload.publish_date, is_published: true,
          created_by: currentProfile().id, created_at: new Date().toISOString()
        };
        var questions = payload.questions.map(function (q, i) {
          return {
            id: uid(), codesheet_id: sheet.id, title: q.title,
            description: q.description || null, difficulty: q.difficulty || 'easy',
            topic: q.topic || null, problem_link: q.problem_link || null,
            deadline_at: CS.demoData.istStamp(CS.demoData.addDays(payload.publish_date, 1), 0, 0),
            position: i + 1, created_at: sheet.created_at
          };
        });
        run({ t: 'createSheet', sheet: sheet, questions: questions });
        log('create_codesheet', 'codesheets', sheet.id, null, { date: sheet.publish_date, questions: questions.length });
        return Promise.resolve(sheet);
      },

      submitAnswer: function (payload) {
        var idx = index(store);
        var me = currentProfile();
        var q = store.questions.filter(function (x) { return x.id === payload.question_id; })[0];
        if (!q) return Promise.reject(new Error('Question not found'));
        if (!String(payload.answer_text || '').trim() && !String(payload.solution_url || '').trim()) {
          return Promise.reject(new Error('Paste your code or a solution link before submitting.'));
        }
        if ((idx.subByQuestion[q.id] || []).some(function (s) { return s.student_id === me.id; })) {
          return Promise.reject(new Error('You have already submitted an answer for this question.'));
        }
        var row = {
          id: uid(), question_id: q.id, student_id: me.id,
          answer_text: payload.answer_text || null, solution_url: payload.solution_url || null,
          status: 'pending', award: null, points: 0, reviewed_by: null, reviewed_at: null,
          created_at: new Date().toISOString()
        };
        run({ t: 'submit', row: row });
        return Promise.resolve(row);
      },

      createStudentQuery: function (message, isAnonymous) {
        var clean = String(message || '').trim();
        if (clean.length < 5 || clean.length > 4000) {
          return Promise.reject(new Error('Your query must be between 5 and 4,000 characters.'));
        }
        var me = currentProfile();
        var row = {
          id: uid(), tracking_id: 'QRY-' + uid().replace(/-/g, '').slice(0, 16).toUpperCase(),
          student_id: me.id, message: clean, is_anonymous: !!isAnonymous, status: 'open',
          created_at: new Date().toISOString(), updated_at: new Date().toISOString(), updated_by: null
        };
        run({ t: 'createStudentQuery', row: row });
        return Promise.resolve({
          id: row.id, tracking_id: row.tracking_id, message: row.message,
          is_anonymous: row.is_anonymous, status: row.status,
          created_at: row.created_at, updated_at: row.updated_at
        });
      },

      listMyQueries: function () {
        var me = currentProfile();
        return Promise.resolve(store.student_queries.filter(function (q) {
          return q.student_id === me.id;
        }).slice().sort(function (a, b) { return a.created_at < b.created_at ? 1 : -1; })
          .map(function (q) {
            return {
              id: q.id, tracking_id: q.tracking_id, message: q.message,
              is_anonymous: q.is_anonymous, status: q.status,
              created_at: q.created_at, updated_at: q.updated_at
            };
          }));
      },

      listAdminQueries: function () {
        if (currentProfile().role !== 'admin') return Promise.reject(new Error('Only admins can view all queries.'));
        var idx = index(store);
        return Promise.resolve(store.student_queries.slice().sort(function (a, b) {
          return a.created_at < b.created_at ? 1 : -1;
        }).map(function (q) {
          var author = idx.profile[q.student_id] || {};
          return {
            query_id: q.id, tracking_id: q.tracking_id, message: q.message,
            is_anonymous: q.is_anonymous, status: q.status,
            created_at: q.created_at, updated_at: q.updated_at,
            student_name: q.is_anonymous ? 'Anonymous' : author.full_name,
            student_email: q.is_anonymous ? null : author.email
          };
        }));
      },

      updateStudentQueryStatus: function (id, status) {
        if (currentProfile().role !== 'admin') return Promise.reject(new Error('Only admins can update query status.'));
        if (['open', 'in_progress', 'resolved'].indexOf(status) === -1) {
          return Promise.reject(new Error('Invalid query status.'));
        }
        var row = store.student_queries.filter(function (q) { return q.id === id; })[0];
        if (!row) return Promise.reject(new Error('Query not found.'));
        if (row.status === status) return Promise.resolve(status);
        var previousStatus = row.status;
        var updatedAt = new Date().toISOString();
        run({ t: 'studentQueryStatus', id: id, status: status, updated_at: updatedAt, updated_by: currentProfile().id });
        log('update_student_query_status', 'student_queries', row.tracking_id,
          { status: previousStatus }, { status: status });
        return Promise.resolve(status);
      },

      listPending: function () {
        var idx = index(store);
        return Promise.resolve(store.submissions.filter(function (s) { return s.status === 'pending'; }).map(function (s) {
          var q = store.questions.filter(function (x) { return x.id === s.question_id; })[0] || {};
          var sheet = store.codesheets.filter(function (c) { return c.id === q.codesheet_id; })[0] || {};
          var prof = idx.profile[s.student_id] || {};
          return Object.assign({}, s, {
            student_name: prof.full_name, roll_no: prof.roll_no,
            question_title: q.title, difficulty: q.difficulty, topic: q.topic,
            publish_date: sheet.publish_date
          });
        }).sort(function (a, b) { return a.created_at < b.created_at ? 1 : -1; }));
      },

      reviewSubmission: function (id, decision, award) {
        var sub = store.submissions.filter(function (s) { return s.id === id; })[0];
        if (!sub) return Promise.reject(new Error('Submission not found'));
        if (decision === 'approved') {
          if (award !== 'solved' && award !== 'attempt') {
            return Promise.reject(new Error('An award (solved or attempt) is required to approve.'));
          }
          var day = dayOf(sub.created_at);
          var dayPoints = store.submissions.filter(function (s) {
            return s.student_id === sub.student_id && s.status === 'approved' && s.id !== sub.id && dayOf(s.created_at) === day;
          }).reduce(function (a, s) { return a + s.points; }, 0);
          var add = award === 'solved' ? 3 : 1;
          if (dayPoints + add > config.DAILY_CAP) {
            return Promise.reject(new Error('Daily cap reached: this student already has ' + dayPoints + ' points on ' + day + '.'));
          }
        }
        run({ t: 'review', id: id, decision: decision, award: award || null });
        log('review_submission', 'submissions', id, { status: 'pending' },
          { status: decision, award: award || null });
        refreshRank(sub.student_id, 'submission reviewed');
        return Promise.resolve(true);
      },

      correctScore: function (studentId, newTotal, reason) {
        if (!String(reason || '').trim()) return Promise.reject(new Error('A reason is required'));
        var score = scoreFor(store, studentId);
        var row = {
          id: uid(), student_id: studentId, previous_score: score.total_score, new_score: Number(newTotal),
          delta: Number(newTotal) - score.total_score, reason: reason, admin_id: currentProfile().id,
          created_at: new Date().toISOString()
        };
        run({ t: 'correct', row: row });
        log('correct_score', 'profiles', studentId, { total_score: score.total_score },
          { total_score: Number(newTotal), reason: reason });
        refreshRank(studentId, 'score corrected');
        return Promise.resolve(row);
      },

      closeMonth: function (month) {
        var key = String(month || '').slice(0, 7);
        var rows = leaderboard(store, key + '-01').map(function (r) {
          return {
            id: uid(), student_id: r.student_id, month: key + '-01',
            total_score: r.total_score, avg_stars: r.avg_stars, rank: r.rank_badge,
            created_at: new Date().toISOString()
          };
        });
        run({ t: 'closeMonth', rows: rows });
        log('close_month', 'monthly_rank_history', key, null, { month: key, students: rows.length });
        return Promise.resolve(rows.length);
      },

      listMonths: function () {
        var set = {};
        store.monthly_rank_history.forEach(function (h) { set[h.month.slice(0, 7)] = true; });
        var months = Object.keys(set).sort().reverse();
        var active = {};
        store.codesheets.forEach(function (c) { active[c.publish_date.slice(0, 7)] = true; });
        return Promise.resolve({
          closed: months,
          available: Object.keys(active).sort().reverse()
        });
      },

      listAudit: function (limit) {
        return Promise.resolve(store.audit_logs.slice(0, limit || 40));
      },

      adminStats: function () {
        var pending = store.submissions.filter(function (s) { return s.status === 'pending'; }).length;
        var today = store.meta.today;
        var todaySubs = store.submissions.filter(function (s) { return dayOf(s.created_at) === today; }).length;
        var week = CS.demoData.addDays(today, -7);
        var weekSubs = store.submissions.filter(function (s) { return dayOf(s.created_at) >= week; }).length;
        var upcoming = store.sessions.filter(function (s) { return new Date(s.starts_at) >= new Date(); }).length;
        return Promise.resolve({
          students: students().length,
          sessions: store.sessions.length,
          upcoming: upcoming,
          pending: pending,
          today_submissions: todaySubs,
          week_submissions: weekSubs,
          sheets: store.codesheets.length,
          unrated_participants: store.session_participants.filter(function (p) {
            return !store.session_ratings.some(function (r) { return r.session_id === p.session_id && r.student_id === p.student_id; });
          }).length
        });
      },

      inviteStudent: function (email, fullName) {
        var clean = String(email || '').toLowerCase().trim();
        if (!clean || clean.indexOf('@') === -1) return Promise.reject(new Error('Enter a valid email address'));
        if (store.profiles.some(function (p) { return p.email.toLowerCase() === clean; })) {
          return Promise.reject(new Error('That email already has an account'));
        }
        var row = {
          id: uid(), email: clean, full_name: fullName || clean.split('@')[0],
          roll_no: null, avatar_url: null, role: 'student', current_rank: 'C', created_at: new Date().toISOString()
        };
        run({ t: 'invite', row: row });
        log('invite_student', 'profiles', row.id, null, { email: clean });
        return Promise.resolve(row);
      }
    };

    return api;
  }

  CS.DemoBackend = { create: create, rankFor: rankFor, RANK_LADDER: RANK_LADDER };
})(window);
