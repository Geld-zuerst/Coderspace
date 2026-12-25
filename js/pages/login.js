/* ==========================================================================
   pages/login.js
   ========================================================================== */
(function () {
  'use strict';
  var CS = window.CS;
  var ui = CS.ui;
  var cfg = CS.config;

  ui.theme.init();

  var mode = 'in';
  var form = document.getElementById('auth-form');
  var errorEl = document.getElementById('auth-error');
  var submit = document.getElementById('auth-submit');
  var nameField = document.getElementById('name-field');
  var title = document.getElementById('auth-title');
  var sub = document.getElementById('auth-sub');

  var demoBlock = document.getElementById('demo-block');
  if (demoBlock && !cfg.isDemo) demoBlock.hidden = true;
  if (cfg.EMAIL_DOMAIN) document.getElementById('domain-note').textContent = '@' + cfg.EMAIL_DOMAIN + ' only';

  /* already signed in? go straight through */
  CS.api.getSession().then(function (me) {
    if (me) location.replace(me.role === 'admin' ? 'admin.html' : 'leaderboard.html');
  });

  /* live numbers for the brand panel (only query publicly in demo mode, since anon is locked out in prod) */
  if (cfg.isDemo) {
    Promise.all([CS.api.getLeaderboard(null), CS.api.listSessions()]).then(function (res) {
      var rows = res[0] || [];
      var sessions = res[1] || [];
      var points = rows.reduce(function (a, r) { return a + r.total_score; }, 0);
      var stats = document.getElementById('auth-stats');
      stats.innerHTML =
        '<div class="auth-stat"><b>' + rows.length + '</b><span>Students</span></div>' +
        '<div class="auth-stat"><b>' + sessions.length + '</b><span>Sessions</span></div>' +
        '<div class="auth-stat"><b>' + ui.fmt.num(points) + '</b><span>Points awarded</span></div>';
    }).catch(function () {});
  } else {
    var stats = document.getElementById('auth-stats');
    if (stats) stats.hidden = true;
  }

  /* mode switch */
  document.getElementById('auth-tabs').addEventListener('click', function (e) {
    var btn = e.target.closest('[data-mode]');
    if (!btn) return;
    mode = btn.getAttribute('data-mode');
    this.querySelectorAll('button').forEach(function (b) {
      b.setAttribute('aria-selected', String(b === btn));
    });
    var up = mode === 'up';
    nameField.hidden = !up;
    title.textContent = up ? 'Create your account' : 'Welcome back';
    sub.textContent = up ? 'Use your college email. Your rank starts at C Coder.' : 'Sign in to see where you stand this month.';
    submit.textContent = up ? 'Create account' : 'Sign in';
    document.getElementById('password').autocomplete = up ? 'new-password' : 'current-password';
    hideError();
  });

  function showError(msg) {
    errorEl.textContent = msg;
    errorEl.hidden = false;
  }
  function hideError() { errorEl.hidden = true; }

  form.addEventListener('submit', function (e) {
    e.preventDefault();
    hideError();
    var email = document.getElementById('email').value.trim();
    var password = document.getElementById('password').value;
    var name = document.getElementById('name').value.trim();
    if (!email) return showError('Enter your college email.');
    if (!password || password.length < 6) return showError('Enter your password (at least 6 characters).');
    if (mode === 'up' && !name) return showError('Enter your full name.');

    submit.classList.add('is-loading');
    var work = mode === 'up' ? CS.auth.signUp(email, password, name) : CS.auth.signIn(email, password);
    work.then(function () {
      submit.classList.remove('is-loading');
    }).catch(function (err) {
      submit.classList.remove('is-loading');
      showError(err.message || 'Could not sign you in.');
    });
  });

  /* demo shortcuts: fill email and focus password so configured passwords are enforced */
  var demoStudent = document.getElementById('demo-student');
  var demoAdmin = document.getElementById('demo-admin');
  function prefillLogin(targetEmail) {
    if (mode !== 'in') {
      var signInTab = document.querySelector('#auth-tabs [data-mode="in"]');
      if (signInTab) signInTab.click();
    }
    hideError();
    document.getElementById('email').value = targetEmail;
    var pwd = document.getElementById('password');
    pwd.value = '';
    pwd.focus();
  }
  if (demoStudent) demoStudent.addEventListener('click', function () {
    prefillLogin(cfg.DEMO_USER_EMAIL);
  });
  if (demoAdmin) demoAdmin.addEventListener('click', function () {
    prefillLogin(cfg.DEMO_ADMIN_EMAIL);
  });

  /* password reset */
  document.getElementById('forgot-link').addEventListener('click', function (e) {
    e.preventDefault();
    ui.modal({
      title: 'Reset your password',
      subtitle: 'We will email you a secure link.',
      body: '<div class="field"><label for="reset-email">College email</label>' +
        '<input class="input" id="reset-email" type="email" placeholder="you@college.edu" value="' +
        ui.esc(document.getElementById('email').value) + '"></div>',
      okLabel: 'Send link',
      onOk: function (el, ok) {
        var email = el.querySelector('#reset-email').value.trim();
        if (!email) {
          ui.toast('Enter your college email first.', { type: 'error' });
          return false;
        }
        ok.classList.add('is-loading');
        return CS.auth.reset(email).then(function () {
          ok.classList.remove('is-loading');
          ui.toast(cfg.isDemo ? 'Demo mode: no email is sent, just sign in with any password.' : 'Check your inbox for the reset link.',
            { title: 'Reset requested', type: 'success' });
          return true;
        }).catch(function (err) {
          ok.classList.remove('is-loading');
          ui.toast(err.message, { type: 'error' });
          return false;
        });
      }
    });
  });
})();
