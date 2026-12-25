/* ==========================================================================
   demo-data.js — deterministic demo dataset for Coderspace.
   Same seed + same day = same club, so every page agrees with every other.
   The rows mirror 01_schema.sql exactly; supabase/04_demo_data.sql is
   generated from this file by scripts/gen-demo-sql.mjs.
   ========================================================================== */
(function (root) {
  'use strict';

  var CS = (root.CS = root.CS || {});

  /* ---------------------------------------------------------------- random */
  function mulberry32(a) {
    return function () {
      a |= 0; a = (a + 0x6D2B79F5) | 0;
      var t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  /* ----------------------------------------------------------------- dates */
  var IST_FMT = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Kolkata', year: 'numeric', month: '2-digit', day: '2-digit'
  });

  function istToday() { return IST_FMT.format(new Date()); }

  function toDate(key) { var p = key.split('-'); return new Date(Date.UTC(+p[0], +p[1] - 1, +p[2])); }
  function toKey(d) { return d.toISOString().slice(0, 10); }
  function addDays(key, n) { var d = toDate(key); d.setUTCDate(d.getUTCDate() + n); return toKey(d); }
  function monthStart(key) { return key.slice(0, 8) + '01'; }
  function istStamp(key, hh, mm) {
    var h = String(hh).padStart(2, '0'), m = String(mm).padStart(2, '0');
    return key + 'T' + h + ':' + m + ':00+05:30';
  }

  /* ----------------------------------------------------------------- names */
  var FIRST = ['Aarav', 'Ishita', 'Rohan', 'Ananya', 'Kabir', 'Meera', 'Aditya', 'Sneha', 'Vikram', 'Priya',
    'Arjun', 'Nisha', 'Rahul', 'Tanya', 'Karan', 'Divya', 'Siddharth', 'Pooja', 'Nikhil', 'Riya',
    'Harsh', 'Kavya', 'Manav', 'Shruti', 'Aman', 'Neha', 'Yash', 'Aisha', 'Dev', 'Simran', 'Varun', 'Ira'];
  var LAST = ['Kumar', 'Raj', 'Sharma', 'Verma', 'Iyer', 'Nair', 'Patel', 'Singh', 'Gupta', 'Bose',
    'Mehta', 'Reddy', 'Chauhan', 'Joshi', 'Das', 'Kulkarni', 'Menon', 'Sethi', 'Bhatt', 'Rao'];

  /* -------------------------------------------------------------- problems */
  var POOL = [
    ['Two Sum', 'easy', 'Arrays', 'two-sum'],
    ['Valid Parentheses', 'easy', 'Stacks', 'valid-parentheses'],
    ['Merge Two Sorted Lists', 'easy', 'Linked List', 'merge-two-sorted-lists'],
    ['Best Time to Buy and Sell Stock', 'easy', 'Arrays', 'best-time-to-buy-and-sell-stock'],
    ['Binary Search', 'easy', 'Searching', 'binary-search'],
    ['Contains Duplicate', 'easy', 'Hashing', 'contains-duplicate'],
    ['Longest Substring Without Repeating Characters', 'medium', 'Sliding Window', 'longest-substring-without-repeating-characters'],
    ['Product of Array Except Self', 'medium', 'Arrays', 'product-of-array-except-self'],
    ['Valid Anagram', 'easy', 'Hashing', 'valid-anagram'],
    ['Climbing Stairs', 'easy', 'DP', 'climbing-stairs'],
    ['Maximum Subarray', 'medium', 'DP', 'maximum-subarray'],
    ['Reverse Linked List', 'easy', 'Linked List', 'reverse-linked-list'],
    ['Group Anagrams', 'medium', 'Hashing', 'group-anagrams'],
    ['Top K Frequent Elements', 'medium', 'Heaps', 'top-k-frequent-elements'],
    ['Valid Palindrome', 'easy', 'Two Pointers', 'valid-palindrome'],
    ['3Sum', 'medium', 'Two Pointers', '3sum'],
    ['Container With Most Water', 'medium', 'Two Pointers', 'container-with-most-water'],
    ['Merge Intervals', 'medium', 'Sorting', 'merge-intervals'],
    ['Kth Largest Element in an Array', 'medium', 'Heaps', 'kth-largest-element-in-an-array'],
    ['Course Schedule', 'medium', 'Graphs', 'course-schedule'],
    ['Number of Islands', 'medium', 'Graphs', 'number-of-islands'],
    ['Clone Graph', 'medium', 'Graphs', 'clone-graph'],
    ['Word Ladder', 'hard', 'Graphs', 'word-ladder'],
    ['Trapping Rain Water', 'hard', 'Two Pointers', 'trapping-rain-water'],
    ['Median of Two Sorted Arrays', 'hard', 'Binary Search', 'median-of-two-sorted-arrays'],
    ['Longest Increasing Subsequence', 'medium', 'DP', 'longest-increasing-subsequence'],
    ['Coin Change', 'medium', 'DP', 'coin-change'],
    ['Word Break', 'medium', 'DP', 'word-break'],
    ['Implement Trie', 'medium', 'Tries', 'implement-trie-prefix-tree'],
    ['Min Stack', 'medium', 'Stacks', 'min-stack'],
    ['Daily Temperatures', 'medium', 'Stacks', 'daily-temperatures'],
    ['Subsets', 'medium', 'Backtracking', 'subsets'],
    ['Permutations', 'medium', 'Backtracking', 'permutations'],
    ['Combination Sum', 'medium', 'Backtracking', 'combination-sum'],
    ['Rotate Image', 'medium', 'Matrix', 'rotate-image'],
    ['Spiral Matrix', 'medium', 'Matrix', 'spiral-matrix'],
    ['Set Matrix Zeroes', 'medium', 'Matrix', 'set-matrix-zeroes'],
    ['LRU Cache', 'medium', 'Design', 'lru-cache'],
    ['Serialize and Deserialize Binary Tree', 'hard', 'Trees', 'serialize-and-deserialize-binary-tree'],
    ['Lowest Common Ancestor of a Binary Tree', 'medium', 'Trees', 'lowest-common-ancestor-of-a-binary-tree']
  ];

  var THEMES = ['Arrays & Hashing', 'Two Pointers', 'Sliding Window', 'Stacks', 'Binary Search',
    'Linked Lists', 'Trees', 'Tries', 'Heaps', 'Backtracking', 'Graphs', 'DP', 'Greedy', 'Bit Manipulation'];

  /* ------------------------------------------------------------ rank bands */
  var RANKS = ['Elite', 'S', 'S', 'A', 'A', 'A', 'A', 'A', 'B', 'B', 'B', 'B', 'B', 'B', 'B', 'B', 'B',
    'C', 'C', 'C', 'C', 'C', 'C', 'C', 'C', 'C', 'C', 'C', 'C', 'C', 'C', 'C'];

  /* target all-time score, current streak, best streak, star quality */
  var PLAN = [
    { total: 7420, cur: 118, best: 143, q: 0.82 },  // Elite
    { total: 4180, cur: 62, best: 78, q: 0.69 },    // S
    { total: 3720, cur: 41, best: 55, q: 0.66 },
    { total: 2480, cur: 28, best: 39, q: 0.57 },    // A
    { total: 2210, cur: 22, best: 33, q: 0.55 },
    { total: 1980, cur: 34, best: 47, q: 0.58 },    // <- demo student lives here
    { total: 1740, cur: 17, best: 26, q: 0.52 },
    { total: 1590, cur: 14, best: 21, q: 0.50 },
    { total: 1310, cur: 12, best: 18, q: 0.46 },    // B
    { total: 1180, cur: 10, best: 15, q: 0.44 },
    { total: 1040, cur: 9, best: 14, q: 0.43 },
    { total: 930, cur: 7, best: 12, q: 0.42 },
    { total: 820, cur: 6, best: 11, q: 0.40 },
    { total: 740, cur: 5, best: 9, q: 0.39 },
    { total: 660, cur: 4, best: 8, q: 0.37 },
    { total: 590, cur: 3, best: 6, q: 0.35 },
    { total: 530, cur: 2, best: 5, q: 0.33 },
    { total: 470, cur: 3, best: 4, q: 0.28 },       // C
    { total: 430, cur: 2, best: 3, q: 0.26 },
    { total: 390, cur: 1, best: 3, q: 0.25 },
    { total: 350, cur: 2, best: 2, q: 0.23 },
    { total: 315, cur: 1, best: 2, q: 0.22 },
    { total: 285, cur: 1, best: 1, q: 0.20 },
    { total: 255, cur: 2, best: 2, q: 0.19 },
    { total: 225, cur: 1, best: 1, q: 0.18 },
    { total: 200, cur: 1, best: 1, q: 0.17 },
    { total: 180, cur: 0, best: 1, q: 0.16 },
    { total: 165, cur: 0, best: 1, q: 0.15 },
    { total: 150, cur: 0, best: 1, q: 0.14 },
    { total: 135, cur: 0, best: 0, q: 0.12 },
    { total: 120, cur: 0, best: 0, q: 0.10 },
    { total: 105, cur: 0, best: 0, q: 0.08 }
  ];

  var BADGE_DEFS = [
    { code: 'bronze', name: 'Bronze', required_days: 10, bonus_points: 20, color_hex: '#CD7F32' },
    { code: 'silver', name: 'Silver', required_days: 25, bonus_points: 50, color_hex: '#C0C0C0' },
    { code: 'gold', name: 'Gold', required_days: 50, bonus_points: 100, color_hex: '#FFD700' },
    { code: 'diamond', name: 'Diamond', required_days: 100, bonus_points: 250, color_hex: '#4FC3F7' }
  ];

  /* ------------------------------------------------------------------ build */
  function build(opts) {
    opts = opts || {};
    var seed = opts.seed || 20261224;
    var rnd = mulberry32(seed);
    var today = opts.today || istToday();
    var HISTORY = opts.historyDays || 400;   // days of codesheets
    var STUDENTS = Math.min(opts.students || 32, PLAN.length);
    var SCALE = Math.min(1, HISTORY / 400);  // a shorter history means smaller scores and streaks

    var NOW = (function () {
      var f = new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Kolkata', hour: '2-digit', minute: '2-digit', hour12: false });
      var parts = f.format(new Date()).split(':');
      return { h: Number(parts[0]) % 24, m: Number(parts[1]) };
    })();
    function subStamp(day) {
      var hh = 17 + Math.floor(rnd() * 6);
      var mm = Math.floor(rnd() * 59);
      if (day === today) {
        if (hh > NOW.h) { hh = NOW.h; mm = Math.max(0, NOW.m - 3); }
        else if (hh === NOW.h) { mm = Math.min(mm, Math.max(0, NOW.m - 3)); }
      }
      return istStamp(day, hh, mm);
    }

    var uid = (function () {
      var n = 0;
      return function () {
        n += 1;
        var hex = (0x100000000 + n).toString(16).slice(-8);
        var r = Math.floor(rnd() * 0xffffffff).toString(16).padStart(8, '0');
        var r2 = Math.floor(rnd() * 0xffff).toString(16).padStart(4, '0');
        return hex + '-' + r.slice(0, 4) + '-4' + r.slice(4, 7) + '-a' + r2.slice(0, 3) + '-' + r2 + r.slice(0, 8);
      };
    })();

    var store = {
      profiles: [], sessions: [], session_participants: [], session_ratings: [],
      codesheets: [], questions: [], submissions: [], streaks: [], badges: BADGE_DEFS.slice(),
      student_badges: [], monthly_rank_history: [], score_adjustments: [], audit_logs: [],
      student_queries: [],
      rank_history: [],
      meta: { today: today, generated_at: new Date().toISOString(), history_days: HISTORY }
    };

    /* ---------------------------------------------------------- 1. people */
    var usedNames = {};
    for (var i = 0; i < STUDENTS; i++) {
      var first = FIRST[i % FIRST.length];
      var last = LAST[(i * 7 + Math.floor(i / 3)) % LAST.length];
      var name = first + ' ' + last;
      while (usedNames[name]) { last = LAST[(LAST.indexOf(last) + 1) % LAST.length]; name = first + ' ' + last; }
      usedNames[name] = true;
      var email = (first + '.' + last).toLowerCase() + '@college.edu';
      store.profiles.push({
        id: uid(), email: email, full_name: name,
        roll_no: '23CS' + String(101 + i * 3), avatar_url: null,
        role: 'student', current_rank: 'C',
        created_at: istStamp(addDays(today, -HISTORY - 30 + i), 10, 12)
      });
    }
    /* two admins: the club lead and a moderator */
    var adminA = {
      id: uid(), email: 'arjun.mehta@college.edu', full_name: 'Arjun Mehta',
      roll_no: '23CS090', avatar_url: null, role: 'admin', current_rank: 'A',
      created_at: istStamp(addDays(today, -HISTORY - 40), 9, 0)
    };
    var adminB = {
      id: uid(), email: 'neha.kulkarni@college.edu', full_name: 'Neha Kulkarni',
      roll_no: '22CS014', avatar_url: null, role: 'admin', current_rank: 'B',
      created_at: istStamp(addDays(today, -HISTORY - 38), 9, 30)
    };
    store.profiles.push(adminA, adminB);
    var students = store.profiles.filter(function (p) { return p.role === 'student'; });

    /* -------------------------------------------------- 2. sessions + stars */
    var sessionTitles = [
      ['Monthly Session · Arrays and Strings', 'Warm-up problems on arrays, prefix sums and two pointers, then a timed mini-contest.'],
      ['Monthly Session · Recursion and Backtracking', 'Recursion trees, pruning and three backtracking problems solved live.'],
      ['Monthly Session · Graph Algorithms', 'BFS, DFS, topological sort and a walkthrough of Number of Islands.'],
      ['Monthly Session · Dynamic Programming I', 'Memoisation to tabulation, with Coin Change and LCS.'],
      ['Monthly Session · Contest Practice', 'A 90-minute mock contest followed by editorial discussion.'],
      ['Monthly Session · Trees and Heaps', 'Traversals, LCA and priority queues with live coding.'],
      ['Monthly Session · Greedy and Sorting', 'Exchange argument, interval scheduling and sorting tricks.'],
      ['Monthly Session · Dynamic Programming II', 'Knapsack family, LIS and space optimisation.'],
      ['Monthly Session · Bit Manipulation', 'Masks, subsets and XOR tricks.'],
      ['Monthly Session · Interview Round', 'Mock interviews in pairs with a shared rubric.'],
      ['Monthly Session · Strings and Hashing', 'Rolling hash, anagrams and frequency maps.'],
      ['Monthly Session · Two Pointers Deep Dive', 'Sliding window patterns and the 3Sum family.'],
      ['Monthly Session · Stacks and Queues', 'Monotonic stacks and the daily temperatures pattern.'],
      ['Monthly Session · Contest Debrief', 'Reviewing the last Codeforces Div 3 with the club.'],
      ['Monthly Session · Open Problem Solving', 'Bring one unsolved problem, leave with an approach.']
    ];
    var venues = ['CS Lab 2, Block C', 'Seminar Hall, 2nd Floor', 'Library Discussion Room', 'CS Lab 1, Block B'];
    function addMonths(key, n) {
      var pp = key.split('-');
      var y = +pp[0], mm = +pp[1] - 1 + n;
      y += Math.floor(mm / 12);
      mm = ((mm % 12) + 12) % 12;
      return y + '-' + String(mm + 1).padStart(2, '0') + '-01';
    }

    var sessions = [];
    for (var s = 0; s < 15; s++) {
      var day = addDays(addMonths(monthStart(today), -s), 11);
      if (day > today) day = addDays(addMonths(monthStart(today), -s - 1), 11);
      var online = s % 3 === 1;
      sessions.push({
        id: uid(),
        title: sessionTitles[s % sessionTitles.length][0],
        description: sessionTitles[s % sessionTitles.length][1],
        mode: online ? 'online' : 'offline',
        starts_at: istStamp(day, 18, 30),
        ends_at: istStamp(day, 20, 30),
        venue: online ? null : venues[s % venues.length],
        meeting_url: online ? 'https://meet.google.com/cdc-' + ['kqy', 'mrt', 'xzp', 'vbn'][s % 4] + '-' + ['abc', 'def', 'ghi', 'jkl'][s % 4] : null,
        is_published: true,
        created_by: adminA.id,
        created_at: istStamp(addDays(day, -6), 11, 0)
      });
    }
    /* two upcoming */
    sessions.push({
      id: uid(), title: 'Monthly Session · Number Theory',
      description: 'GCD, modular arithmetic and sieve based problems. Bring a laptop for the live round.',
      mode: 'offline', starts_at: istStamp(addDays(today, 5), 18, 30), ends_at: istStamp(addDays(today, 5), 20, 30),
      venue: 'CS Lab 2, Block C', meeting_url: null, is_published: true,
      created_by: adminA.id, created_at: istStamp(addDays(today, -3), 12, 0)
    });
    sessions.push({
      id: uid(), title: 'Monthly Session · Mock Contest #7',
      description: 'Two hours, four problems, live leaderboard. Open to all years.',
      mode: 'online', starts_at: istStamp(addDays(today, 19), 19, 0), ends_at: istStamp(addDays(today, 19), 21, 0),
      venue: null, meeting_url: 'https://meet.google.com/cdc-mock-007', is_published: true,
      created_by: adminB.id, created_at: istStamp(addDays(today, -1), 16, 40)
    });
    store.sessions = sessions;
    var past = sessions.filter(function (x) { return new Date(x.starts_at) < new Date(); });

    /* ratings: attendance and stars per student, tuned to the planned quality */
    var ratingIndex = {}; // studentId -> [{session_id, stars}]
    students.forEach(function (st, idx) {
      var plan = PLAN[idx];
      var pAtt = Math.min(0.95, 0.18 + plan.q * 0.78);
      var base = 1 + plan.q * 4;
      var rows = [];
      past.forEach(function (sess, si) {
        if (rnd() > pAtt) return;
        var jitter = (rnd() - 0.5) * 1.5;
        var stars = Math.max(1, Math.min(5, Math.round(base + jitter)));
        rows.push({ session_id: sess.id, student_id: st.id, stars: stars, day: sess.starts_at.slice(0, 10) });
      });
      /* make sure every student has at least two sessions on record */
      while (rows.length < 2) {
        var extra = past[Math.floor(rnd() * past.length)];
        if (!rows.some(function (r) { return r.session_id === extra.id; })) {
          rows.push({ session_id: extra.id, student_id: st.id, stars: Math.max(1, Math.round(base)), day: extra.starts_at.slice(0, 10) });
        }
      }
      ratingIndex[st.id] = rows;
    });

    /* nudge ratings until the average clears the rank requirement */
    var REQ = { Elite: 4.0, S: 3.5, A: 3.0, B: 2.5, C: 0 };
    students.forEach(function (st, idx) {
      var need = REQ[RANKS[idx]];
      var rows = ratingIndex[st.id];
      var guard = 0;
      while (need > 0 && guard < 60) {
        var sum = rows.reduce(function (a, r) { return a + r.stars; }, 0);
        if (sum / rows.length >= need + 0.12) break;
        var up = rows.filter(function (r) { return r.stars < 5; });
        if (!up.length) break;
        up[Math.floor(rnd() * up.length)].stars += 1;
        guard++;
      }
      rows.forEach(function (r) {
        store.session_participants.push({
          id: uid(), session_id: r.session_id, student_id: st.id, attended: true,
          marked_by: adminA.id, created_at: istStamp(r.day, 18, 10)
        });
        store.session_ratings.push({
          id: uid(), session_id: r.session_id, student_id: st.id, stars: r.stars, note: null,
          rated_by: adminA.id, created_at: istStamp(addDays(r.day, 1), 10, 0)
        });
      });
    });

    /* ------------------------------------------------- 3. codesheets + Qs */
    var sheetDays = [];
    for (var d = HISTORY - 1; d >= 0; d--) {
      var key = addDays(today, -d);
      var dow = toDate(key).getUTCDay();
      if (dow === 0 && rnd() < 0.55) continue;          // Sundays mostly off
      if (rnd() < 0.10) continue;                        // the odd skipped day
      sheetDays.push(key);
    }
    if (sheetDays[sheetDays.length - 1] !== today) sheetDays.push(today);
    var dayNum = 1;
    var sheetByDay = {};
    sheetDays.forEach(function (day, di) {
      var theme = THEMES[Math.floor(rnd() * THEMES.length)];
      var count = di >= sheetDays.length - 6 ? 10 : (8 + Math.floor(rnd() * 3));
      var sheet = {
        id: uid(), title: 'Day ' + (dayNum++) + ' · ' + theme, publish_date: day,
        is_published: true, created_by: adminA.id, created_at: istStamp(day, 6, 15)
      };
      store.codesheets.push(sheet);
      sheetByDay[day] = { sheet: sheet, questions: [] };
      var picks = POOL.slice().sort(function () { return rnd() - 0.5; }).slice(0, count);
      picks.forEach(function (p, qi) {
        var q = {
          id: uid(), codesheet_id: sheet.id, title: p[0], description: 'Solve ' + p[0] + ' and paste your code or a link to your accepted solution.',
          difficulty: p[1], topic: p[2], problem_link: 'https://leetcode.com/problems/' + p[3] + '/',
          deadline_at: istStamp(addDays(day, 1), 0, 0), position: qi + 1, created_at: sheet.created_at
        };
        store.questions.push(q);
        sheetByDay[day].questions.push(q);
      });
    });

    /* ----------------------------------------- 4. submissions + streaks */
    function badgesFor(best) {
      return BADGE_DEFS.filter(function (b) { return b.required_days <= best; });
    }

    var sessionById = {};
    sessions.forEach(function (x) { sessionById[x.id] = x; });

    students.forEach(function (st, idx) {
      var plan = PLAN[idx];
      var target = Math.round(plan.total * SCALE);
      var planCur = Math.max(0, Math.round(plan.cur * SCALE));
      var planBest = Math.max(planCur, Math.round(plan.best * SCALE));
      var rows = ratingIndex[st.id];
      var starPoints = rows.reduce(function (a, r) { return a + r.stars; }, 0) * 10;
      var badges = badgesFor(planBest);
      var bonus = badges.reduce(function (a, b) { return a + b.bonus_points; }, 0);
      var adjustment = idx === 5 ? 15 : 0;
      var sheetPoints = Math.max(0, target - starPoints - bonus - adjustment);

      /* which sheet days form the planned streak runs */
      var lastIdx = sheetDays.length - 1;
      var startedToday = planCur > 0 && (idx % 3 !== 2 || idx === 5);
      var endIdx = startedToday ? lastIdx : lastIdx - 1;
      var covered = {};
      for (var k = 0; k < planCur && endIdx - k >= 0; k++) covered[endIdx - k] = true;
      if (planBest > planCur) {
        var bestEnd = endIdx - planCur - 2;
        for (var m2 = 0; m2 < planBest && bestEnd - m2 >= 0; m2++) covered[bestEnd - m2] = true;
      }
      var coveredIdx = Object.keys(covered).map(Number).sort(function (a, b) { return a - b; });

      /* active days: the streak runs plus isolated extra days, sized to the points */
      var targetDays = Math.max(8, Math.round(sheetPoints / 12));
      targetDays = Math.min(sheetDays.length, Math.max(targetDays, coveredIdx.length));
      var blocked = {};
      coveredIdx.forEach(function (i) { blocked[i - 1] = 1; blocked[i] = 1; blocked[i + 1] = 1; });
      var candidates = [];
      for (var ci = 0; ci < sheetDays.length; ci++) if (!blocked[ci]) candidates.push(ci);
      for (var si = candidates.length - 1; si > 0; si--) {
        var sj = Math.floor(rnd() * (si + 1));
        var tmpc = candidates[si]; candidates[si] = candidates[sj]; candidates[sj] = tmpc;
      }
      var chosen = {};
      var extra = [];
      for (var c2 = 0; c2 < candidates.length && coveredIdx.length + extra.length < targetDays; c2++) {
        var dayIdx = candidates[c2];
        if (chosen[dayIdx] || chosen[dayIdx - 1] || chosen[dayIdx + 1]) continue;
        chosen[dayIdx] = 1;
        extra.push(dayIdx);
      }
      var activeIdx = coveredIdx.concat(extra).sort(function (a, b) { return a - b; });

      /* spread the points evenly over those days (max 8 answers a day) */
      var dayPoints = activeIdx.map(function () { return 0; });
      var left = sheetPoints;
      var guard = 0;
      while (left > 0 && guard < 60000) {
        guard++;
        var progressed = false;
        for (var pi = 0; pi < activeIdx.length && left > 0; pi++) {
          if (dayPoints[pi] >= 24) continue;
          var add = (left >= 3 && rnd() < 0.86) ? 3 : 1;
          if (add > left) add = left;
          dayPoints[pi] += add;
          left -= add;
          progressed = true;
        }
        if (!progressed) break;
      }
      /* a streak day must carry at least one answer */
      coveredIdx.forEach(function (ci2) {
        var pos = activeIdx.indexOf(ci2);
        if (pos >= 0 && dayPoints[pos] === 0) {
          var richest = dayPoints.indexOf(Math.max.apply(null, dayPoints));
          if (dayPoints[richest] > 1) { dayPoints[richest] -= 1; dayPoints[pos] = 1; }
        }
      });

      var usedQ = {};
      function addSub(day, status, award, points) {
        var bucket = sheetByDay[day];
        if (!bucket) return false;
        var free = bucket.questions.filter(function (q) { return !usedQ[q.id]; });
        if (!free.length) return false;
        var q = free[Math.floor(rnd() * free.length)];
        usedQ[q.id] = true;
        store.submissions.push({
          id: uid(), question_id: q.id, student_id: st.id,
          answer_text: award === 'attempt'
            ? '// partial approach\n// ' + q.topic.toLowerCase() + ' idea, brute force passes 8/12 cases'
            : '// ' + q.topic.toLowerCase() + ' solution\n// time O(n), space O(1)\nfunction solve(input) {\n  // accepted on the judge\n}',
          solution_url: rnd() < 0.35 ? 'https://github.com/' + st.email.split('@')[0] + '/codespace/blob/main/' +
            q.title.toLowerCase().replace(/[^a-z0-9]+/g, '-') + '.js' : null,
          status: status, award: award, points: points,
          reviewed_by: status === 'pending' ? null : adminA.id,
          reviewed_at: status === 'pending' ? null : subStamp(day),
          created_at: subStamp(day)
        });
        return true;
      }

      activeIdx.forEach(function (dayIdx2, pos) {
        var day = sheetDays[dayIdx2];
        var pLeft = dayPoints[pos];
        var spin = 0;
        while (pLeft > 0 && spin < 12) {
          spin++;
          if (pLeft >= 3) { if (addSub(day, 'approved', 'solved', 3)) pLeft -= 3; else break; }
          else { if (addSub(day, 'approved', 'attempt', 1)) pLeft -= 1; else break; }
        }
      });

      /* a few pending and rejected rows on the most recent sheets */
      var recent = sheetDays.slice(-4);
      var pendingCount = idx % 4 === 0 ? 2 : (idx % 3 === 0 ? 1 : 0);
      for (var p2 = 0; p2 < pendingCount; p2++) addSub(recent[recent.length - 1], 'pending', null, 0);
      if (idx % 5 === 0) addSub(recent[recent.length - 2], 'rejected', null, 0);

      badges.forEach(function (b) {
        store.student_badges.push({
          student_id: st.id, badge_code: b.code,
          awarded_at: istStamp(addDays(today, -Math.max(1, planBest - b.required_days)), 23, 58)
        });
      });

      if (adjustment) {
        store.score_adjustments.push({
          id: uid(), student_id: st.id, previous_score: target - adjustment, new_score: target,
          delta: adjustment, reason: 'Session 3 stars missed during review, corrected by hand',
          admin_id: adminA.id, created_at: istStamp(addDays(today, -12), 15, 20)
        });
      }
    });

    /* a few rank moves so the history is not empty on day one */
    (function seedRankHistory() {
      var moves = [
        [5, 'C', 'B', 96, 'Passed 500 points and a 2.5 average'],
        [5, 'B', 'A', 21, 'Session stars and codesheets crossed 1,500'],
        [0, 'S', 'Elite', 12, 'Passed 7,000 points with a 4.0 average'],
        [1, 'A', 'S', 18, 'Passed 3,500 points and a 3.5 average'],
        [8, 'C', 'B', 34, 'Passed 500 points and a 2.5 average']
      ];
      moves.forEach(function (m) {
        var st = students[m[0]];
        if (!st) return;
        store.rank_history.push({
          id: 'rh-seed-' + m[0] + m[1],
          student_id: st.id, from_rank: m[1], to_rank: m[2], reason: m[4],
          total_score: 0, avg_stars: 0,
          created_at: istStamp(addDays(today, -m[3]), 21, 40)
        });
      });
    })();

    /* ------------------------------------- 5. a closed month + current ranks */
    function totalsFor(studentId, monthKey) {
      var star = 0, count = 0, pts = 0;
      store.session_ratings.forEach(function (r) {
        if (r.student_id !== studentId) return;
        var sess = sessionById[r.session_id];
        if (!monthKey || (sess && sess.starts_at.slice(0, 7) === monthKey)) { star += r.stars; count += 1; }
      });
      store.submissions.forEach(function (x) {
        if (x.student_id !== studentId || x.status !== 'approved') return;
        if (!monthKey || x.created_at.slice(0, 7) === monthKey) pts += x.points;
      });
      var bonus = store.student_badges.filter(function (b) { return b.student_id === studentId; })
        .reduce(function (a, b) {
          var def = BADGE_DEFS.filter(function (d) { return d.code === b.badge_code; })[0];
          return a + (def ? def.bonus_points : 0);
        }, 0);
      var adj = store.score_adjustments.filter(function (a) { return a.student_id === studentId; })
        .reduce(function (a, x) { return a + x.delta; }, 0);
      return { star: star, count: count, pts: pts, bonus: bonus, adj: adj };
    }
    function rankOf(total, avg) {
      if (total >= 7000 && avg >= 4.0) return 'Elite';
      if (total >= 3500 && avg >= 3.5) return 'S';
      if (total >= 1500 && avg >= 3.0) return 'A';
      if (total >= 500 && avg >= 2.5) return 'B';
      return 'C';
    }

    var prevMonth = addMonths(monthStart(today), -1).slice(0, 7);
    students.forEach(function (st) {
      var all = totalsFor(st.id, null);
      var allTotal = all.star * 10 + all.pts + all.bonus + all.adj;
      var allAvg = all.count ? all.star / all.count : 0;
      st.current_rank = rankOf(allTotal, allAvg);

      var m = totalsFor(st.id, prevMonth);
      var mTotal = m.star * 10 + m.pts + m.bonus + m.adj;
      var mAvg = m.count ? m.star / m.count : 0;
      store.monthly_rank_history.push({
        id: uid(), student_id: st.id, month: prevMonth + '-01',
        total_score: mTotal, avg_stars: Math.round(mAvg * 100) / 100,
        rank: rankOf(mTotal, mAvg), created_at: istStamp(monthStart(today), 9, 5)
      });
    });

    /* the demo student's own day: two pending answers waiting on review */
    var demo = students[5];
    var todayBucket = sheetByDay[today];
    if (todayBucket) {
      var mine = store.submissions.filter(function (x) { return x.student_id === demo.id; })
        .map(function (x) { return x.question_id; });
      var freeToday = todayBucket.questions.filter(function (q) { return mine.indexOf(q.id) === -1; });
      freeToday.slice(0, 2).forEach(function (q, i) {
        store.submissions.push({
          id: uid(), question_id: q.id, student_id: demo.id,
          answer_text: '// ' + q.topic.toLowerCase() + '\n// working through the edge cases now\nfunction solve(input) {\n  return input;\n}',
          solution_url: null, status: 'pending', award: null, points: 0,
          reviewed_by: null, reviewed_at: null,
          created_at: subStamp(today)
        });
      });
    }

    /* one pending session rating is impossible by design; leave the last
       session unrated for the most recent participants so the admin flow has work */
    var latestPast = past[past.length - 1];
    if (latestPast) {
      var waiting = students.filter(function (st) {
        return !store.session_participants.some(function (p) {
          return p.session_id === latestPast.id && p.student_id === st.id;
        });
      }).slice(0, 4);
      waiting.forEach(function (st) {
        store.session_participants.push({
          id: uid(), session_id: latestPast.id, student_id: st.id, attended: true,
          marked_by: adminB.id, created_at: istStamp(latestPast.starts_at.slice(0, 10), 18, 5)
        });
      });
    }

    /* a small audit trail so the admin log is not empty */
    store.audit_logs.push({
      id: 1, actor_id: adminA.id, actor_name: adminA.full_name, action: 'review_submission',
      entity: 'submissions', entity_id: store.submissions[0] ? store.submissions[0].id : null,
      before: { status: 'pending', points: 0 }, after: { status: 'approved', points: 3 },
      created_at: istStamp(addDays(today, -1), 22, 41)
    });
    store.audit_logs.push({
      id: 2, actor_id: adminB.id, actor_name: adminB.full_name, action: 'create_session',
      entity: 'sessions', entity_id: sessions[sessions.length - 1].id,
      before: null, after: { title: sessions[sessions.length - 1].title },
      created_at: istStamp(addDays(today, -1), 16, 40)
    });
    store.audit_logs.push({
      id: 3, actor_id: adminA.id, actor_name: adminA.full_name, action: 'correct_score',
      entity: 'profiles', entity_id: students[5].id,
      before: { total_score: 2085 }, after: { total_score: 2100, reason: 'Session 3 stars missed during review' },
      created_at: istStamp(addDays(today, -12), 15, 20)
    });

    return store;
  }

  var api = { build: build, istToday: istToday, addDays: addDays, istStamp: istStamp, PLAN: PLAN, RANKS: RANKS };
  CS.demoData = api;
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);
