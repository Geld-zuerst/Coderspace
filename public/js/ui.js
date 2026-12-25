/* ==========================================================================
   ui.js — icons, formatting, theme, nav, toast, modal, small render helpers.
   ========================================================================== */
(function (root) {
  'use strict';
  var CS = (root.CS = root.CS || {});
  var ui = {};

  /* ------------------------------------------------------------------ icons */
  var ICONS = {
    trophy: '<path d="M8 21h8M12 17v4M7 4h10v4a5 5 0 0 1-10 0zM7 5H4v2a3 3 0 0 0 3 3M17 5h3v2a3 3 0 0 1-3 3"/>',
    calendar: '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M8 3v4M16 3v4M3 11h18"/>',
    code: '<path d="m9 18-6-6 6-6M15 6l6 6-6 6"/>',
    user: '<circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/>',
    shield: '<path d="M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6z"/><path d="m9 12 2 2 4-4"/>',
    sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>',
    moon: '<path d="M21 13a8.5 8.5 0 0 1-10-10 8.5 8.5 0 1 0 10 10z"/>',
    flame: '<path d="M12 3s5 4.5 5 9a5 5 0 0 1-10 0c0-2 1-3.5 2-4.5 0 2 1 3 2 3 0-3 1-5.5 1-7.5z"/>',
    star: '<path d="m12 3 2.9 5.9 6.1.9-4.5 4.3 1.1 6.1L12 17.4 6.4 20.2l1.1-6.1L3 9.8l6.1-.9z"/>',
    search: '<circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/>',
    plus: '<path d="M12 5v14M5 12h14"/>',
    check: '<path d="m4 12 5 5L20 6"/>',
    x: '<path d="M6 6l12 12M18 6 6 18"/>',
    clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
    pin: '<path d="M12 21s7-6 7-11a7 7 0 1 0-14 0c0 5 7 11 7 11z"/><circle cx="12" cy="10" r="2.5"/>',
    video: '<rect x="3" y="6" width="13" height="12" rx="2"/><path d="m16 11 5-3v8l-5-3z"/>',
    link: '<path d="M10 13a5 5 0 0 0 7 0l3-3a5 5 0 0 0-7-7l-1 1"/><path d="M14 11a5 5 0 0 0-7 0l-3 3a5 5 0 0 0 7 7l1-1"/>',
    chevron: '<path d="m9 6 6 6-6 6"/>',
    down: '<path d="m6 9 6 6 6-6"/>',
    external: '<path d="M14 4h6v6M20 4l-9 9"/><path d="M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5"/>',
    users: '<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20a6.5 6.5 0 0 1 13 0M16 5.5a3.5 3.5 0 0 1 0 7M17.5 20a6 6 0 0 0-2-4.5"/>',
    file: '<path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z"/><path d="M14 3v5h5M9 13h6M9 17h4"/>',
    logout: '<path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4M16 17l5-5-5-5M21 12H9"/>',
    refresh: '<path d="M3 12a9 9 0 0 1 15.5-6.4L21 8M21 3v5h-5M21 12a9 9 0 0 1-15.5 6.4L3 16M3 21v-5h5"/>',
    zap: '<path d="M13 2 4 14h7l-1 8 9-12h-7z"/>',
    award: '<circle cx="12" cy="9" r="5"/><path d="m8.5 13.5-1.5 8 5-2.5 5 2.5-1.5-8"/>',
    alert: '<path d="M12 4 2.5 20h19z"/><path d="M12 10v4M12 17.5v.5"/>',
    info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v5M12 8v.5"/>',
    edit: '<path d="M4 20h4l10-10-4-4L4 16z"/><path d="m14 6 4 4"/>',
    trash: '<path d="M4 7h16M9 7V5h6v2M6 7l1 13h10l1-13"/>',
    send: '<path d="m4 12 16-8-6 16-3-6z"/>',
    chart: '<path d="M4 20V10M10 20V4M16 20v-7M22 20H2"/>',
    grid: '<rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/>',
    lock: '<rect x="4" y="10" width="16" height="11" rx="2"/><path d="M8 10V7a4 4 0 0 1 8 0v3"/>',
    crown: '<path d="M3 17h18l-1.5-9-4.5 4L12 5 9 12 4.5 8z"/>',
    mail: '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="m3 7 9 6 9-6"/>',
    eye: '<path d="M2 12s3.5-6 10-6 10 6 10 6-3.5 6-10 6-10-6-10-6z"/><circle cx="12" cy="12" r="2.5"/>'
  };

  ui.icon = function (name, cls) {
    var d = ICONS[name] || '';
    return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" ' +
      'stroke-linecap="round" stroke-linejoin="round" class="' + (cls || '') + '" aria-hidden="true">' + d + '</svg>';
  };

  /* ------------------------------------------------------------- formatting */
  var MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
  var MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  var DOW = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

  ui.fmt = {
    num: function (n) { return Number(n || 0).toLocaleString('en-IN'); },
    date: function (stamp) {
      var d = /^\d{4}-\d{2}-\d{2}$/.test(String(stamp))
        ? new Date(stamp + 'T00:00:00+05:30')
        : new Date(stamp);
      if (isNaN(d.getTime())) return String(stamp || '');
      return d.getDate() + ' ' + MON[d.getMonth()] + ' ' + d.getFullYear();
    },
    dateShort: function (stamp) {
      var d = /^\d{4}-\d{2}-\d{2}$/.test(String(stamp))
        ? new Date(stamp + 'T00:00:00+05:30')
        : new Date(stamp);
      if (isNaN(d.getTime())) return String(stamp || '');
      return d.getDate() + ' ' + MON[d.getMonth()];
    },
    time: function (stamp) {
      var d = new Date(stamp);
      var h = d.getHours(), m = d.getMinutes();
      var ap = h >= 12 ? 'PM' : 'AM';
      h = h % 12 || 12;
      return h + ':' + String(m).padStart(2, '0') + ' ' + ap;
    },
    weekday: function (stamp) { return DOW[new Date(stamp).getDay()]; },
    month: function (key) {
      var p = String(key || '').split('-');
      var m = MONTHS[Number(p[1]) - 1];
      return m && p[0] ? m + ' ' + p[0] : String(key || '');
    },
    monthShort: function (key) {
      var p = String(key || '').split('-');
      var m = MON[Number(p[1]) - 1];
      return m && p[0] ? m + ' ' + p[0].slice(2) : String(key || '');
    },
    relative: function (stamp) {
      var diff = (new Date(stamp).getTime() - Date.now()) / 1000;
      var abs = Math.abs(diff);
      var units = [[31536000, 'year'], [2592000, 'month'], [604800, 'week'], [86400, 'day'], [3600, 'hour'], [60, 'minute']];
      for (var i = 0; i < units.length; i++) {
        if (abs >= units[i][0]) {
          var n = Math.round(abs / units[i][0]);
          return diff > 0 ? 'in ' + n + ' ' + units[i][1] + (n > 1 ? 's' : '') : n + ' ' + units[i][1] + (n > 1 ? 's' : '') + ' ago';
        }
      }
      return diff > 0 ? 'in a moment' : 'just now';
    },
    initials: function (name) {
      return String(name || '?').trim().split(/\s+/).slice(0, 2).map(function (w) { return w[0]; }).join('').toUpperCase();
    },
    istToday: function () { return CS.dates.istToday(); }
  };

  ui.safeUrl = function (url) {
    var s = String(url || '').trim();
    if (!s) return '';
    try {
      var u = new URL(s, location.origin);
      return (u.protocol === 'https:' || u.protocol === 'http:') ? u.href : '';
    } catch (e) {
      return '';
    }
  };

  /* -------------------------------------------------------------- fragments */
  var AV_COLORS = ['#94A3B8', '#3B82F6', '#A855F7', '#22C55E', '#64748B', '#EC4899', '#06B6D4', '#EF4444'];
  ui.avatar = function (profile, size) {
    var name = (profile && profile.full_name) || '?';
    var cls = 'avatar' + (size ? ' avatar-' + size : '');
    var safeAvatar = profile && profile.avatar_url ? ui.safeUrl(profile.avatar_url) : '';
    if (safeAvatar) {
      return '<span class="' + cls + '"><img src="' + ui.esc(safeAvatar) + '" alt="' + ui.esc(name) + '"></span>';
    }
    var tone = AV_COLORS[(name.charCodeAt(0) + name.length) % AV_COLORS.length];
    return '<span class="' + cls + '" style="background:color-mix(in srgb,' + tone + ' 18%,var(--surface-raised));' +
      'border-color:color-mix(in srgb,' + tone + ' 34%,var(--border));color:' + tone + '">' +
      ui.esc(ui.fmt.initials(name)) + '</span>';
  };

  ui.RANK_NAME = { C: 'C Coder', B: 'B Coder', A: 'A Coder', S: 'S Coder', Elite: 'Elite Coder' };
  ui.rankSlug = function (rank) { return 'assets/ranks/' + String(rank || 'C').toLowerCase() + '.svg'; };

  ui.rankChip = function (rank, large) {
    var r = ui.RANK_NAME[rank] ? rank : 'C';
    var cls = 'rank-chip rank-' + r.toLowerCase() + (large ? ' rank-chip-lg' : '');
    return '<span class="' + cls + '"><img src="' + ui.rankSlug(r) + '" alt="">' + ui.RANK_NAME[r] + '</span>';
  };

  ui.stars = function (n, max) {
    var out = '<span class="stars">';
    for (var i = 1; i <= (max || 5); i++) {
      out += '<svg viewBox="0 0 24 24" fill="' + (i <= n ? 'currentColor' : 'none') + '" stroke="currentColor" ' +
        'stroke-width="1.5" class="' + (i <= n ? '' : 'off') + '"><path d="m12 3 2.9 5.9 6.1.9-4.5 4.3 1.1 6.1L12 17.4 6.4 20.2l1.1-6.1L3 9.8l6.1-.9z"/></svg>';
    }
    return out + '</span>';
  };

  ui.esc = function (s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  };

  ui.empty = function (title, body, iconName) {
    return '<div class="empty"><div class="empty-icon">' + ui.icon(iconName || 'info') + '</div>' +
      '<h3>' + ui.esc(title) + '</h3><p>' + ui.esc(body) + '</p></div>';
  };

  ui.skeletonRows = function (n) {
    var out = '';
    for (var i = 0; i < n; i++) out += '<div class="skeleton skel-row"></div>';
    return out;
  };

  /* ---------------------------------------------------------------- theme */
  ui.theme = {
    get: function () { return localStorage.getItem('cs.theme') || 'dark'; },
    set: function (t) {
      document.documentElement.setAttribute('data-theme', t);
      localStorage.setItem('cs.theme', t);
      var btn = document.getElementById('theme-toggle');
      if (btn) btn.innerHTML = t === 'dark' ? ui.icon('sun') : ui.icon('moon');
      document.dispatchEvent(new CustomEvent('cs:theme', { detail: t }));
    },
    toggle: function () { ui.theme.set(ui.theme.get() === 'dark' ? 'light' : 'dark'); },
    init: function () {
      var q = new URLSearchParams(location.search);
      var forced = q.get('theme');
      ui.theme.set(forced === 'light' ? 'light' : forced === 'dark' ? 'dark' : ui.theme.get());
    }
  };

  /* ----------------------------------------------------------------- toast */
  ui.toast = function (message, opts) {
    opts = opts || {};
    var host = document.querySelector('.toast-host');
    if (!host) {
      host = document.createElement('div');
      host.className = 'toast-host';
      document.body.appendChild(host);
    }
    var t = document.createElement('div');
    t.className = 'toast ' + (opts.type || '');
    t.innerHTML = '<span class="dot"></span><div><strong>' + ui.esc(opts.title || (opts.type === 'error' ? 'Something went wrong' : 'Done')) +
      '</strong><span>' + ui.esc(message) + '</span></div>';
    host.appendChild(t);
    setTimeout(function () {
      t.classList.add('leaving');
      setTimeout(function () { t.remove(); }, 200);
    }, opts.timeout || 4200);
  };

  /* ----------------------------------------------------------------- modal */
  ui.modal = function (opts) {
    var backdrop = document.createElement('div');
    backdrop.className = 'modal-backdrop';
    backdrop.innerHTML =
      '<div class="modal ' + (opts.wide ? 'modal-lg' : '') + '" role="dialog" aria-modal="true">' +
        '<div class="modal-head"><div><h3>' + ui.esc(opts.title || '') + '</h3>' +
          (opts.subtitle ? '<p>' + ui.esc(opts.subtitle) + '</p>' : '') + '</div>' +
          '<button class="icon-btn" data-close aria-label="Close">' + ui.icon('x') + '</button></div>' +
        '<div class="modal-body">' + (opts.body || '') + '</div>' +
        (opts.footer === null ? '' : '<div class="modal-foot">' + (opts.footer ||
          '<button class="btn" data-close>Cancel</button><button class="btn btn-primary" data-ok>' +
          ui.esc(opts.okLabel || 'Save') + '</button>') + '</div>') +
      '</div>';
    document.body.appendChild(backdrop);
    var close = function () {
      if (!backdrop.isConnected) return;
      backdrop.remove();
      document.removeEventListener('keydown', onKey);
      if (opts.onClose) opts.onClose();
    };
    function onKey(e) { if (e.key === 'Escape') close(); }
    document.addEventListener('keydown', onKey);
    backdrop.addEventListener('click', function (e) {
      if (e.target === backdrop || e.target.closest('[data-close]')) close();
    });
    var ok = backdrop.querySelector('[data-ok]');
    if (ok && opts.onOk) {
      ok.addEventListener('click', function () {
        var result = opts.onOk(backdrop, ok);
        if (result === false) return;
        if (result && typeof result.then === 'function') {
          result.then(function (val) {
            if (val !== false) close();
          }, function () {
            /* keep modal open on rejection; caller displays toast/error */
          });
          return;
        }
        close();
      });
    }
    if (opts.onMount) opts.onMount(backdrop, close);
    return { el: backdrop, close: close };
  };

  ui.confirm = function (title, body, okLabel) {
    return new Promise(function (resolve) {
      var settled = false;
      var finish = function (val) {
        if (settled) return;
        settled = true;
        resolve(val);
      };
      ui.modal({
        title: title, body: '<p class="lead">' + ui.esc(body) + '</p>', okLabel: okLabel || 'Confirm',
        onOk: function () { finish(true); },
        onClose: function () { finish(false); }
      });
    });
  };

  /* --------------------------------------------------------------- count up */
  ui.countUp = function (node, to, opts) {
    opts = opts || {};
    var dur = opts.duration || 900;
    var start = performance.now();
    var from = opts.from || 0;
    var fmt = opts.format || ui.fmt.num;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      node.textContent = fmt(to);
      return;
    }
    function frame(t) {
      var p = Math.min(1, (t - start) / dur);
      var eased = 1 - Math.pow(1 - p, 3);
      node.textContent = fmt(Math.round(from + (to - from) * eased));
      if (p < 1) requestAnimationFrame(frame);
    }
    requestAnimationFrame(frame);
  };

  /* ------------------------------------------------------------------- nav */
  var NAV_ITEMS = [
    { key: 'leaderboard', label: 'Leaderboard', href: 'leaderboard.html', icon: 'trophy' },
    { key: 'sessions', label: 'Sessions', href: 'sessions.html', icon: 'calendar' },
    { key: 'codesheet', label: 'Codesheet', href: 'codesheet.html', icon: 'code' },
    { key: 'query', label: 'Query', href: 'query.html', icon: 'mail' },
    { key: 'profile', label: 'Profile', href: 'profile.html', icon: 'user' },
    { key: 'admin', label: 'Admin', href: 'admin.html', icon: 'shield', adminOnly: true }
  ];

  ui.renderShell = function (active, me) {
    var items = NAV_ITEMS.filter(function (i) { return !i.adminOnly || (me && me.role === 'admin'); });
    var links = items.map(function (i) {
      return '<a class="nav-link" href="' + i.href + '"' + (i.key === active ? ' aria-current="page"' : '') + '>' +
        ui.icon(i.icon) + '<span>' + i.label + '</span></a>';
    }).join('');

    var nav = document.getElementById('nav-root');
    if (nav) {
      nav.innerHTML =
        '<a class="brand" href="leaderboard.html"><img class="brand-mark" src="assets/logo.svg" alt="">' +
          '<span>Coderspace<small>Coding Club</small></span></a>' +
        '<nav class="nav-links">' + links + '</nav>' +
        '<div class="nav-right">' +
          (CS.config.isDemo ? '<button class="chip chip-accent" id="demo-chip" data-tip="Demo data — no Supabase needed">' +
            ui.icon('zap') + 'Demo</button>' : '') +
          '<button class="icon-btn" id="theme-toggle" aria-label="Switch theme">' +
            (ui.theme.get() === 'dark' ? ui.icon('sun') : ui.icon('moon')) + '</button>' +
          '<a class="nav-user" href="profile.html" title="' + ui.esc(me ? me.full_name : '') + '">' +
            ui.avatar(me, 'sm') + '<span class="nav-user-meta"><b>' + ui.esc((me ? me.full_name : '').split(' ')[0]) +
            '</b><span>' + ui.esc(me ? me.role : '') + '</span></span></a>' +
          '<button class="icon-btn" id="signout-btn" aria-label="Sign out" title="Sign out">' +
            ui.icon('logout') + '</button>' +
        '</div>';
      document.getElementById('theme-toggle').addEventListener('click', ui.theme.toggle);
      document.getElementById('signout-btn').addEventListener('click', ui.signOut);
      var demo = document.getElementById('demo-chip');
      if (demo) demo.addEventListener('click', ui.demoPanel);
    }

    var tabbar = document.getElementById('tab-root');
    if (tabbar) {
      tabbar.className = 'tabbar';
      tabbar.innerHTML = items.map(function (i) {
        return '<a href="' + i.href + '"' + (i.key === active ? ' aria-current="page"' : '') + '>' +
          ui.icon(i.icon) + '<span>' + i.label + '</span></a>';
      }).join('');
    }

    var footer = document.getElementById('site-footer');
    if (!footer) {
      footer = document.createElement('footer');
      footer.id = 'site-footer';
      footer.className = 'site-footer';
      footer.innerHTML =
        '<div class="container">' +
          '<div class="site-footer-main">' +
            '<div class="site-footer-brand">' +
              '<a class="brand" href="leaderboard.html"><img class="brand-mark" src="assets/logo.svg" alt="">' +
                '<span>Coding Club</span></a>' +
              '<p>QUAD AI</p>' +
            '</div>' +
            '<nav class="site-footer-group" aria-label="Explore">' +
              '<h2>Explore</h2>' +
              '<a href="leaderboard.html">Leaderboard</a>' +
              '<a href="profile.html">Profile</a>' +
            '</nav>' +
            '<div class="site-footer-group">' +
              '<h2>Contact</h2>' +
              '<a href="https://www.instagram.com/" target="_blank" rel="noopener noreferrer">Instagram</a>' +
              '<a href="https://www.linkedin.com/" target="_blank" rel="noopener noreferrer">LinkedIn</a>' +
              '<a href="mailto:info@iitg.ac.in">Email</a>' +
            '</div>' +
          '</div>' +
          '<div class="site-footer-bottom">' +
            '<span>&copy; ' + new Date().getFullYear() + ' Coding Club · QUAD AI</span>' +
            '<a href="mailto:info@iitg.ac.in">Contact us</a>' +
          '</div>' +
        '</div>';
      if (tabbar && tabbar.parentNode) tabbar.parentNode.insertBefore(footer, tabbar);
      else document.body.appendChild(footer);
    }
  };

  ui.demoPanel = function () {
    CS.api.getMe().then(function (me) {
      var body =
        '<div class="auth-banner">' + ui.icon('zap') +
          '<div>You are looking at a fully seeded demo club: 32 students, 15 past sessions, a year of codesheets and a closed month. Everything you click is saved in this browser only.</div></div>' +
        '<div class="field"><label>Signed in as</label>' +
          '<div class="row" style="gap:10px">' + ui.avatar(me.profile) +
          '<div><b>' + ui.esc(me.profile.full_name) + '</b><div class="muted" style="font-size:12px">' +
          ui.esc(me.profile.email) + ' · ' + ui.esc(me.role) + '</div></div></div></div>' +
        '<div class="field"><label>Switch role</label><div class="row">' +
          '<button class="btn btn-sm' + (me.role === 'student' ? ' btn-primary' : '') + '" data-as="student">Student view</button>' +
          '<button class="btn btn-sm' + (me.role === 'admin' ? ' btn-primary' : '') + '" data-as="admin">Admin view</button>' +
        '</div><p class="hint">Admin unlocks the dashboard, star assignment and the review queue.</p></div>' +
        '<div class="field"><label>Demo data</label><button class="btn btn-sm btn-outline" data-reset>' +
          ui.icon('refresh') + 'Reset demo data</button></div>';
      var m = ui.modal({
        title: 'Demo mode', subtitle: 'No Supabase project needed', body: body, footer: null
      });
      m.el.querySelectorAll('[data-as]').forEach(function (b) {
        b.addEventListener('click', function () {
          var target = b.getAttribute('data-as');
          if (target === 'admin' && me.role !== 'admin') {
            m.close();
            ui.modal({
              title: 'Admin password required',
              subtitle: 'Enter the admin password to switch views.',
              body: '<div class="field"><label for="switch-admin-pwd">Password</label>' +
                '<input class="input" id="switch-admin-pwd" type="password" autocomplete="current-password" placeholder="Enter admin password"></div>',
              okLabel: 'Switch to admin',
              onOk: function (el, ok) {
                var pwd = el.querySelector('#switch-admin-pwd').value;
                if (!pwd) { ui.toast('Enter the admin password.', { type: 'error' }); return false; }
                ok.classList.add('is-loading');
                return CS.api.switchRole('admin', pwd).then(function () {
                  location.reload();
                }).catch(function (err) {
                  ok.classList.remove('is-loading');
                  ui.toast(err.message, { type: 'error' });
                  return false;
                });
              },
              onMount: function (el) {
                var inp = el.querySelector('#switch-admin-pwd');
                if (inp) {
                  inp.focus();
                  inp.addEventListener('keydown', function (e) {
                    if (e.key === 'Enter') el.querySelector('[data-ok]').click();
                  });
                }
              }
            });
            return;
          }
          CS.api.switchRole(target).then(function () {
            location.reload();
          }).catch(function (err) {
            ui.toast(err.message, { type: 'error' });
          });
        });
      });
      var reset = m.el.querySelector('[data-reset]');
      if (reset) reset.addEventListener('click', function () {
        CS.api.resetDemo().then(function () {
          m.close();
          ui.toast('Demo data reset', { title: 'Fresh club', type: 'success' });
          setTimeout(function () { location.reload(); }, 600);
        });
      });
    });
  };

  /* ------------------------------------------------------------------ boot */
  ui.boot = function (opts) {
    opts = opts || {};
    ui.theme.init();
    return CS.auth.guard({ admin: opts.admin, public: opts.public }).then(function (me) {
      if (!me) return { me: null, profile: null, role: null };
      ui.renderShell(opts.active, me.profile);
      return { me: me, profile: me.profile, role: me.role };
    });
  };

  ui.signOut = function () { CS.auth.signOut(); };

  ui.cursor = {
    init: function () {
      var finePointer = window.matchMedia('(hover: hover) and (pointer: fine)');
      var reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
      if (!finePointer.matches) return;

      var cursor = document.createElement('div');
      cursor.className = 'minimal-cursor';
      cursor.setAttribute('aria-hidden', 'true');
      var outerRing = document.createElement('span');
      outerRing.className = 'minimal-cursor-ring minimal-cursor-outer';
      var innerRing = document.createElement('span');
      innerRing.className = 'minimal-cursor-ring minimal-cursor-inner';
      var cursorDot = document.createElement('span');
      cursorDot.className = 'minimal-cursor-dot';
      cursor.appendChild(outerRing);
      cursor.appendChild(innerRing);
      cursor.appendChild(cursorDot);
      document.body.appendChild(cursor);
      document.documentElement.classList.add('minimal-cursor-enabled');

      var targetX = -20;
      var targetY = -20;
      var currentX = -20;
      var currentY = -20;
      var visible = false;
      var frame = 0;

      var interactiveSelector = 'a, button, [role="button"], [role="tab"], input, select, textarea, label, summary, ' +
        '.card, .board-row, .session-card, .question-card, .podium-card, .badge-tile, .heat-cell, [data-goto], [tabindex]:not([tabindex="-1"])';

      function render() {
        if (reducedMotion.matches) {
          currentX = targetX;
          currentY = targetY;
        } else {
          currentX += (targetX - currentX) * 0.18;
          currentY += (targetY - currentY) * 0.18;
        }
        cursor.style.transform = 'translate3d(' + currentX + 'px,' + currentY + 'px,0)';

        if (!reducedMotion.matches &&
            (Math.abs(targetX - currentX) > 0.1 || Math.abs(targetY - currentY) > 0.1)) {
          frame = window.requestAnimationFrame(render);
        } else {
          frame = 0;
        }
      }

      function move(event) {
        targetX = event.clientX;
        targetY = event.clientY;
        if (!visible) {
          visible = true;
          cursor.classList.add('is-visible');
        }
        if (!frame) frame = window.requestAnimationFrame(render);
      }

      document.addEventListener('mousemove', move, { passive: true });
      document.addEventListener('mouseleave', function () {
        visible = false;
        cursor.classList.remove('is-visible');
      });
      document.addEventListener('mouseenter', function () {
        if (targetX >= 0 && targetY >= 0) cursor.classList.add('is-visible');
      });

      document.addEventListener('mouseover', function (event) {
        if (event.target && event.target.closest && event.target.closest(interactiveSelector)) {
          cursor.classList.add('is-hovering');
        }
      });
      document.addEventListener('mouseout', function (event) {
        var next = event.relatedTarget;
        var leftInteractive = event.target && event.target.closest && event.target.closest(interactiveSelector);
        var insideInteractive = next && next.closest && next.closest(interactiveSelector);
        if (leftInteractive && (!insideInteractive || leftInteractive !== insideInteractive)) {
          cursor.classList.remove('is-hovering');
        }
      });

      finePointer.addEventListener('change', function (event) {
        if (!event.matches) {
          cursor.remove();
          document.documentElement.classList.remove('minimal-cursor-enabled');
        }
      });
    }
  };

  ui.debounce = function (fn, wait) {
    var t;
    return function () {
      var args = arguments, self = this;
      clearTimeout(t);
      t = setTimeout(function () { fn.apply(self, args); }, wait || 180);
    };
  };

  ui.cursor.init();
  CS.ui = ui;
})(window);
