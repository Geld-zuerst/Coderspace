/* ==========================================================================
   api.js — the only file in the app that talks to Supabase.
   Every page calls CS.api.* and never touches the client directly.
   In demo mode the calls are answered by demo-backend.js instead, with the
   same signatures, so the UI code never knows the difference.
   ========================================================================== */
(function (root) {
  'use strict';

  var CS = (root.CS = root.CS || {});
  var backend = null;

  /* --------------------------------------------------------------- helpers */
  function unwrap(res) {
    if (res.error) throw new Error(res.error.message || 'Request failed');
    return res.data;
  }
  function rankFor(total, avg) {
    if (total >= 7000 && avg >= 4.0) return 'Elite';
    if (total >= 3500 && avg >= 3.5) return 'S';
    if (total >= 1500 && avg >= 3.0) return 'A';
    if (total >= 500 && avg >= 2.5) return 'B';
    return 'C';
  }
  var LADDER = [
    { rank: 'C', score: 0, avg: 0 }, { rank: 'B', score: 500, avg: 2.5 },
    { rank: 'A', score: 1500, avg: 3.0 }, { rank: 'S', score: 3500, avg: 3.5 },
    { rank: 'Elite', score: 7000, avg: 4.0 }
  ];
  function nextRank(total, avg) {
    var cur = rankFor(total, avg);
    var i = LADDER.map(function (r) { return r.rank; }).indexOf(cur);
    var next = LADDER[i + 1];
    if (!next) return { current: cur, next: null, score_pct: 100, avg_pct: 100, ready: true };
    var prev = LADDER[i];
    var sp = Math.max(0, Math.min(1, (total - prev.score) / (next.score - prev.score)));
    var ap = next.avg <= 0 ? 1 : Math.max(0, Math.min(1, (avg - prev.avg) / (next.avg - prev.avg)));
    return {
      current: cur, next: next,
      score_pct: Math.round(sp * 100), avg_pct: Math.round(ap * 100),
      score_left: Math.max(0, next.score - total),
      avg_left: Math.max(0, Math.round((next.avg - avg) * 100) / 100),
      ready: sp >= 1 && ap >= 1
    };
  }
  function dayOf(s) { return CS.dates && CS.dates.istDay ? CS.dates.istDay(s) : String(s).slice(0, 10); }
  function normalizeMonthDate(month) {
    if (!month) return null;
    var m = String(month).trim().slice(0, 7);
    return /^\d{4}-\d{2}$/.test(m) ? m + '-01' : null;
  }

  /* ------------------------------------------------------- supabase backend */
  function createSupabaseBackend(sb) {
    var meCache = null;

    async function profileOf(userId) {
      return unwrap(await sb.from('profiles').select('*').eq('id', userId).single());
    }

    async function current() {
      var sess = unwrap(await sb.auth.getSession());
      if (!sess || !sess.session) return null;
      var p = await profileOf(sess.session.user.id);
      meCache = { user: sess.session.user, profile: p, role: p.role };
      return meCache;
    }

    async function calendarFor(id) {
      var rows = unwrap(await sb.from('submissions').select('created_at').eq('student_id', id).eq('status', 'approved'));
      var counts = {};
      rows.forEach(function (r) {
        var d = dayOf(r.created_at);
        counts[d] = (counts[d] || 0) + 1;
      });
      var today = CS.dates.istToday();
      return { start: CS.dates.addDays(today, -364), end: today, counts: counts };
    }

    return {
      mode: 'supabase',

      init: function () { return current().catch(function () { return null; }); },

      getSession: function () { return current(); },

      signIn: async function (email, password) {
        var res = await sb.auth.signInWithPassword({ email: email, password: password });
        if (res.error) throw new Error(res.error.message);
        return current();
      },

      signUp: async function (email, password, fullName) {
        var res = await sb.auth.signUp({
          email: email, password: password,
          options: { data: { full_name: fullName || email.split('@')[0] } }
        });
        if (res.error) throw new Error(res.error.message);
        return current();
      },

      resetPassword: async function (email) {
        var res = await sb.auth.resetPasswordForEmail(email, { redirectTo: location.origin + location.pathname });
        if (res.error) throw new Error(res.error.message);
        return true;
      },

      signOut: async function () { await sb.auth.signOut(); meCache = null; return true; },

      getMe: function () { return current(); },

      listStudents: async function () {
        var rows = unwrap(await sb.from('profiles').select('*').eq('role', 'student').order('full_name'));
        var scores = unwrap(await sb.from('v_student_scores').select('*'));
        var byId = {};
        scores.forEach(function (s) { byId[s.student_id] = s; });
        return rows.map(function (p) {
          return Object.assign({}, p, {
            total_score: byId[p.id] ? Number(byId[p.id].total_score || 0) : 0,
            avg_stars: byId[p.id] ? Number(byId[p.id].avg_stars || 0) : 0,
            star_sum: byId[p.id] ? Number(byId[p.id].star_sum || 0) : 0
          });
        });
      },

      getLeaderboard: async function (month) {
        var monthDate = normalizeMonthDate(month);
        var rows = unwrap(await sb.rpc('fn_leaderboard', { p_month: monthDate }));
        if (monthDate) {
          var live = unwrap(await sb.rpc('fn_leaderboard', { p_month: null }));
          var byId = {};
          live.forEach(function (r) { byId[r.student_id] = r.rank_badge; });
          rows.forEach(function (r) { if (byId[r.student_id]) r.rank_badge = byId[r.student_id]; });
        }
        return rows.map(function (r, i) {
          return Object.assign({}, r, {
            position: i + 1,
            total_score: Number(r.total_score || 0),
            star_sum: Number(r.star_sum || 0),
            avg_stars: Number(r.avg_stars || 0),
            current_streak: Number(r.current_streak || 0),
            longest_streak: Number(r.longest_streak || 0),
            active_days: Number(r.active_days || 0)
          });
        });
      },

      getStudentBundle: async function (id) {
        var profile = await profileOf(id);
        var scoreRow = (unwrap(await sb.from('v_student_scores').select('*').eq('student_id', id)) || [])[0] || {
          star_sum: 0, avg_stars: 0, codesheet_points: 0, badge_bonus_points: 0,
          adjustment_points: 0, total_score: 0, solved_count: 0, attempt_count: 0, session_count: 0
        };
        var streak = (unwrap(await sb.from('streaks').select('*').eq('student_id', id)) || [])[0] || {
          current_streak: 0, longest_streak: 0, total_active_days: 0, last_active_date: null
        };
        var badgeDefs = unwrap(await sb.from('badges').select('*').order('required_days'));
        var owned = unwrap(await sb.from('student_badges').select('*').eq('student_id', id));
        var badges = badgeDefs.map(function (b) {
          var o = owned.filter(function (x) { return x.badge_code === b.code; })[0];
          return Object.assign({}, b, { earned: !!o, awarded_at: o ? o.awarded_at : null });
        });

        var sessions = unwrap(await sb.from('sessions').select('*').order('starts_at', { ascending: false }));
        var myParts = unwrap(await sb.from('session_participants').select('*').eq('student_id', id));
        var myRatings = unwrap(await sb.from('session_ratings').select('*').eq('student_id', id));
        var sessionRows = sessions.filter(function (s) { return new Date(s.starts_at) < new Date(); }).map(function (s) {
          var r = myRatings.filter(function (x) { return x.session_id === s.id; })[0];
          return {
            id: s.id, title: s.title, mode: s.mode, starts_at: s.starts_at,
            attended: myParts.some(function (p) { return p.session_id === s.id; }),
            stars: r ? r.stars : null
          };
        });

        var subs = unwrap(await sb.from('submissions')
          .select('*,questions(title,difficulty,topic,codesheet_id,codesheets(publish_date,title))')
          .eq('student_id', id).order('created_at', { ascending: false }));
        var submissions = subs.map(function (s) {
          var q = s.questions || {};
          var sheet = q.codesheets || {};
          return Object.assign({}, s, {
            question_title: q.title, difficulty: q.difficulty, topic: q.topic,
            publish_date: sheet.publish_date, sheet_title: sheet.title
          });
        });

        var months = {};
        submissions.filter(function (s) { return s.status === 'approved'; }).forEach(function (s) {
          var m = dayOf(s.created_at).slice(0, 7);
          months[m] = (months[m] || 0) + s.points;
        });
        myRatings.forEach(function (r) {
          var sess = sessions.filter(function (x) { return x.id === r.session_id; })[0];
          if (!sess) return;
          var m = dayOf(sess.starts_at).slice(0, 7);
          months[m] = (months[m] || 0) + r.stars * 10;
        });
        var monthly = Object.keys(months).sort().map(function (m) { return { month: m, points: months[m] }; });

        var history = unwrap(await sb.from('monthly_rank_history').select('*').eq('student_id', id).order('month', { ascending: false }));
        var rankHistory = [];
        try {
          rankHistory = unwrap(await sb.from('rank_history').select('*').eq('student_id', id).order('created_at', { ascending: false }).limit(12));
        } catch (e) { rankHistory = []; }
        var adjustments = [];
        try {
          adjustments = unwrap(await sb.from('score_adjustments').select('*').eq('student_id', id).order('created_at', { ascending: false }));
        } catch (e) { adjustments = []; }

        var score = Object.assign({}, scoreRow, {
          student_id: id, full_name: profile.full_name, avatar_url: profile.avatar_url,
          roll_no: profile.roll_no,
          total_score: Number(scoreRow.total_score || 0),
          avg_stars: Number(scoreRow.avg_stars || 0),
          star_sum: Number(scoreRow.star_sum || 0),
          rank_badge: rankFor(Number(scoreRow.total_score || 0), Number(scoreRow.avg_stars || 0))
        });

        return {
          profile: profile, score: score, streak: streak,
          rank: nextRank(scoreRow.total_score, Number(scoreRow.avg_stars)),
          badges: badges, sessions: sessionRows, submissions: submissions,
          monthly: monthly, history: history, adjustments: adjustments, rank_history: rankHistory,
          calendar: await calendarFor(id)
        };
      },

      getCalendar: function (id) { return calendarFor(id); },

      listSessions: async function () {
        var me = await current();
        var sessions = unwrap(await sb.from('sessions').select('*').order('starts_at', { ascending: false }));
        var parts = unwrap(await sb.from('session_participants').select('*,profiles(full_name,roll_no,avatar_url)'));
        var ratings = unwrap(await sb.from('session_ratings').select('*'));
        return sessions.map(function (s) {
          var rows = parts.filter(function (p) { return p.session_id === s.id; }).map(function (p) {
            var r = ratings.filter(function (x) { return x.session_id === s.id && x.student_id === p.student_id; })[0];
            return {
              student_id: p.student_id, full_name: (p.profiles || {}).full_name,
              roll_no: (p.profiles || {}).roll_no, avatar_url: (p.profiles || {}).avatar_url,
              attended: p.attended, stars: r ? r.stars : null
            };
          }).sort(function (a, b) { return (a.full_name || '').localeCompare(b.full_name || ''); });
          var mine = me ? rows.filter(function (r) { return r.student_id === me.profile.id; })[0] : null;
          return Object.assign({}, s, {
            participants: rows, participant_count: rows.length,
            my_participation: !!mine, my_stars: mine ? mine.stars : null,
            is_past: new Date(s.starts_at) < new Date()
          });
        });
      },

      getSessionBoard: async function (id) {
        var session = unwrap(await sb.from('sessions').select('*').eq('id', id).single());
        var parts = unwrap(await sb.from('session_participants')
          .select('*,profiles(full_name,roll_no,avatar_url,current_rank)').eq('session_id', id));
        var ratings = unwrap(await sb.from('session_ratings').select('*').eq('session_id', id));
        var streaks = unwrap(await sb.from('streaks').select('student_id,current_streak'));
        var streakBy = {};
        streaks.forEach(function (r) { streakBy[r.student_id] = r.current_streak; });
        var rows = parts.map(function (p) {
          var prof = p.profiles || {};
          var rating = ratings.filter(function (r) { return r.student_id === p.student_id; })[0];
          var stars = rating ? rating.stars : 0;
          return {
            student_id: p.student_id, full_name: prof.full_name, roll_no: prof.roll_no,
            avatar_url: prof.avatar_url, attended: p.attended, stars: stars, points: stars * 10,
            rank_badge: prof.current_rank || 'C', current_streak: streakBy[p.student_id] || 0
          };
        });
        rows.sort(function (a, b) {
          if (b.stars !== a.stars) return b.stars - a.stars;
          if (b.current_streak !== a.current_streak) return b.current_streak - a.current_streak;
          return (a.full_name || '').localeCompare(b.full_name || '');
        });
        rows.forEach(function (r, i) { r.position = i + 1; });
        return { session: session, rows: rows };
      },

      createSession: async function (payload) {
        var me = await current();
        var row = {
          title: payload.title, description: payload.description || null, mode: payload.mode,
          starts_at: payload.starts_at, ends_at: payload.ends_at || null,
          venue: payload.mode === 'offline' ? payload.venue : null,
          meeting_url: payload.mode === 'online' ? payload.meeting_url : null,
          is_published: true, created_by: me.profile.id
        };
        return unwrap(await sb.from('sessions').insert(row).select().single());
      },

      updateSession: async function (id, patch) {
        return unwrap(await sb.from('sessions').update(patch).eq('id', id).select().single());
      },

      deleteSession: async function (id) {
        unwrap(await sb.from('sessions').delete().eq('id', id));
        return true;
      },

      markAttendance: async function (sessionId, studentId, attended) {
        var me = await current();
        var existing = unwrap(await sb.from('session_participants').select('id').eq('session_id', sessionId).eq('student_id', studentId));
        if (!attended) {
          // remove any rating first so absent students never keep stars/points
          await sb.from('session_ratings').delete().eq('session_id', sessionId).eq('student_id', studentId);
        }
        if (existing && existing.length) {
          if (!attended) {
            unwrap(await sb.from('session_participants').delete().eq('id', existing[0].id));
          } else {
            unwrap(await sb.from('session_participants').update({ attended: true }).eq('id', existing[0].id));
          }
        } else if (attended) {
          unwrap(await sb.from('session_participants').insert({
            session_id: sessionId, student_id: studentId, attended: true, marked_by: me.profile.id
          }));
        }
        return true;
      },

      rateParticipant: async function (sessionId, studentId, stars, note) {
        var me = await current();
        var existing = unwrap(await sb.from('session_ratings').select('id').eq('session_id', sessionId).eq('student_id', studentId));
        if (existing && existing.length) {
          unwrap(await sb.from('session_ratings').update({ stars: stars, note: note || null }).eq('id', existing[0].id));
        } else {
          unwrap(await sb.from('session_ratings').insert({
            session_id: sessionId, student_id: studentId, stars: stars, note: note || null, rated_by: me.profile.id
          }));
        }
        return true;
      },

      listCodesheets: async function (limit) {
        return unwrap(await sb.from('codesheets').select('*').order('publish_date', { ascending: false }).limit(limit || 30));
      },

      getSheet: async function (dateOrId) {
        var me = await current();
        var q = sb.from('codesheets').select('*,questions(*)');
        var res = dateOrId.length > 10
          ? await q.eq('id', dateOrId).maybeSingle()
          : await q.eq('publish_date', dateOrId).maybeSingle();
        var sheet = unwrap(res);
        if (!sheet) return null;
        var mine = unwrap(await sb.from('submissions').select('*').eq('student_id', me.profile.id));
        var questions = (sheet.questions || []).sort(function (a, b) { return a.position - b.position; }).map(function (qq) {
          var m = mine.filter(function (s) { return s.question_id === qq.id; })[0] || null;
          return Object.assign({}, qq, { my_submission: m, submission_count: m ? 1 : 0 });
        });
        if (questions.length && me.role === 'admin') {
          try {
            var qIds = questions.map(function (qq) { return qq.id; });
            var allSubs = unwrap(await sb.from('submissions').select('question_id').in('question_id', qIds));
            var countMap = {};
            allSubs.forEach(function (s) { countMap[s.question_id] = (countMap[s.question_id] || 0) + 1; });
            questions.forEach(function (qq) { qq.submission_count = countMap[qq.id] || 0; });
          } catch (e) { /* keep fallback count */ }
        }
        var approved = 0, pending = 0;
        questions.forEach(function (qq) {
          if (!qq.my_submission) return;
          if (qq.my_submission.status === 'approved') approved += qq.my_submission.points;
          if (qq.my_submission.status === 'pending') pending++;
        });
        return { sheet: sheet, questions: questions, approved_points: approved, pending_count: pending };
      },

      createCodesheet: async function (payload) {
        var me = await current();
        var sheet = unwrap(await sb.from('codesheets').insert({
          title: payload.title, publish_date: payload.publish_date, is_published: true, created_by: me.profile.id
        }).select().single());
        var rows = payload.questions.map(function (qq, i) {
          return {
            codesheet_id: sheet.id, title: qq.title, description: qq.description || null,
            difficulty: qq.difficulty || 'easy', topic: qq.topic || null,
            problem_link: qq.problem_link || null,
            deadline_at: CS.dates.istStamp(CS.dates.addDays(payload.publish_date, 1), 0, 0),
            position: i + 1
          };
        });
        unwrap(await sb.from('questions').insert(rows));
        return sheet;
      },

      submitAnswer: async function (payload) {
        var me = await current();
        return unwrap(await sb.from('submissions').insert({
          question_id: payload.question_id, student_id: me.profile.id,
          answer_text: payload.answer_text || null, solution_url: payload.solution_url || null
        }).select().single());
      },

      createStudentQuery: async function (message, isAnonymous) {
        var me = await current();
        return unwrap(await sb.from('student_queries').insert({
          student_id: me.profile.id, message: message, is_anonymous: !!isAnonymous
        }).select('id,tracking_id,message,is_anonymous,status,created_at,updated_at').single());
      },

      listMyQueries: async function () {
        var me = await current();
        return unwrap(await sb.from('student_queries')
          .select('id,tracking_id,message,is_anonymous,status,created_at,updated_at')
          .eq('student_id', me.profile.id).order('created_at', { ascending: false }));
      },

      listAdminQueries: async function () {
        return unwrap(await sb.rpc('fn_admin_student_queries'));
      },

      updateStudentQueryStatus: async function (id, status) {
        return unwrap(await sb.rpc('fn_update_student_query_status', {
          p_query: id, p_status: status
        }));
      },

      listPending: async function () {
        var rows = unwrap(await sb.from('submissions')
          .select('*,profiles(full_name,roll_no),questions(title,difficulty,topic,codesheets(publish_date))')
          .eq('status', 'pending').order('created_at'));
        return rows.map(function (s) {
          return Object.assign({}, s, {
            student_name: (s.profiles || {}).full_name, roll_no: (s.profiles || {}).roll_no,
            question_title: (s.questions || {}).title, difficulty: (s.questions || {}).difficulty,
            topic: (s.questions || {}).topic,
            publish_date: ((s.questions || {}).codesheets || {}).publish_date
          });
        });
      },

      reviewSubmission: async function (id, decision, award) {
        return unwrap(await sb.rpc('fn_review_submission', {
          p_submission: id, p_decision: decision, p_award: decision === 'approved' ? award : null
        }));
      },

      correctScore: async function (studentId, newTotal, reason) {
        return unwrap(await sb.rpc('fn_correct_score', {
          p_student: studentId, p_new_total: Number(newTotal), p_reason: reason
        }));
      },

      closeMonth: async function (month) {
        return unwrap(await sb.rpc('fn_close_month', { p_month: normalizeMonthDate(month) }));
      },

      listMonths: async function () {
        var closed = unwrap(await sb.from('monthly_rank_history').select('month'));
        var sheets = unwrap(await sb.from('codesheets').select('publish_date'));
        var set = {};
        closed.forEach(function (r) { set[r.month.slice(0, 7)] = true; });
        var active = {};
        sheets.forEach(function (r) { active[r.publish_date.slice(0, 7)] = true; });
        return { closed: Object.keys(set).sort().reverse(), available: Object.keys(active).sort().reverse() };
      },

      listAudit: async function (limit) {
        return unwrap(await sb.from('audit_logs').select('*').order('created_at', { ascending: false }).limit(limit || 40));
      },

      adminStats: async function () {
        async function count(table, apply) {
          var q = sb.from(table).select('*', { count: 'exact', head: true });
          if (apply) q = apply(q);
          var res = await q;
          return res.count || 0;
        }
        var today = CS.dates.istToday();
        var totalParticipants = await count('session_participants');
        var totalRatings = await count('session_ratings');
        return {
          students: await count('profiles', function (q) { return q.eq('role', 'student'); }),
          sessions: await count('sessions'),
          upcoming: await count('sessions', function (q) { return q.gte('starts_at', new Date().toISOString()); }),
          pending: await count('submissions', function (q) { return q.eq('status', 'pending'); }),
          today_submissions: await count('submissions', function (q) { return q.gte('created_at', today + 'T00:00:00+05:30'); }),
          week_submissions: await count('submissions', function (q) {
            return q.gte('created_at', CS.dates.addDays(today, -7) + 'T00:00:00+05:30');
          }),
          sheets: await count('codesheets'),
          unrated_participants: Math.max(0, totalParticipants - totalRatings)
        };
      },

      inviteStudent: async function (email, fullName) {
        var sess = unwrap(await sb.auth.getSession());
        var token = sess && sess.session ? sess.session.access_token : '';
        var res = await fetch('/api/invite-student', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + token },
          body: JSON.stringify({ email: email, fullName: fullName })
        });
        var body = await res.json().catch(function () { return {}; });
        if (!res.ok) throw new Error(body.error || 'Invite failed');
        return body;
      }
    };
  }

  /* ---------------------------------------------------------------- router */
  function ready() {
    if (backend) return Promise.resolve(backend);
    if (CS.config.isDemo) {
      if (!CS.DemoBackend) {
        throw new Error('[Coderspace] Demo mode was requested but this build has no demo backend.');
      }
      backend = CS.DemoBackend.create();
      return Promise.resolve(backend);
    }
    return CS.getSupabase().then(function (sb) {
      backend = createSupabaseBackend(sb);
      return backend;
    });
  }

  var METHODS = ['init', 'getSession', 'signIn', 'signUp', 'resetPassword', 'signOut', 'getMe',
    'listStudents', 'getLeaderboard', 'getStudentBundle', 'getCalendar', 'listSessions',
    'createSession', 'updateSession', 'deleteSession', 'markAttendance', 'rateParticipant',
    'getSessionBoard',
    'listCodesheets', 'getSheet', 'createCodesheet', 'submitAnswer', 'createStudentQuery',
    'listMyQueries', 'listAdminQueries', 'updateStudentQueryStatus', 'listPending',
    'reviewSubmission', 'correctScore', 'closeMonth', 'listMonths', 'listAudit', 'adminStats',
    'inviteStudent'];

  var API = { mode: CS.config.isDemo ? 'demo' : 'supabase' };
  METHODS.forEach(function (name) {
    API[name] = function () {
      var args = Array.prototype.slice.call(arguments);
      return ready().then(function (b) {
        if (typeof b[name] !== 'function') throw new Error('Not available: ' + name);
        return b[name].apply(b, args);
      });
    };
  });
  /* demo-only extras, harmless to call in supabase mode (they no-op) */
  API.switchRole = function (role, password) { return ready().then(function (b) { return b.switchRole ? b.switchRole(role, password) : null; }); };
  API.resetDemo = function () { return ready().then(function (b) { return b.resetDemo ? b.resetDemo() : null; }); };

  API.rankFor = rankFor;
  API.nextRank = nextRank;
  CS.api = API;
})(window);
