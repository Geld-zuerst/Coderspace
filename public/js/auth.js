/* ==========================================================================
   auth.js — sign in, sign out, password reset, session and admin guards.
   ========================================================================== */
(function (root) {
  'use strict';
  var CS = (root.CS = root.CS || {});

  function nextUrl(role) {
    var q = new URLSearchParams(location.search);
    var next = (q.get('next') || '').trim();
    // only allow safe relative local pages to prevent open redirects
    if (next && !/^[a-z]+:/i.test(next) && next.indexOf('//') !== 0 && next.indexOf('\\') === -1) {
      return next.replace(/^\/+/, '');
    }
    return role === 'admin' ? 'admin.html' : 'leaderboard.html';
  }

  function checkDomain(email) {
    var domain = (CS.config.EMAIL_DOMAIN || '').trim().toLowerCase();
    if (!domain) return true;
    return String(email).toLowerCase().trim().slice(-domain.length - 1) === '@' + domain;
  }

  var auth = {
    checkDomain: checkDomain,

    signIn: function (email, password) {
      if (!checkDomain(email)) {
        return Promise.reject(new Error('Use your college email (@' + CS.config.EMAIL_DOMAIN + ') to sign in.'));
      }
      return CS.api.signIn(email, password).then(function (me) {
        if (!me) throw new Error('Could not start a session. Check your email and password.');
        location.replace(nextUrl(me.role));
        return me;
      });
    },

    signUp: function (email, password, name) {
      if (!checkDomain(email)) {
        return Promise.reject(new Error('Use your college email (@' + CS.config.EMAIL_DOMAIN + ') to sign up.'));
      }
      return CS.api.signUp(email, password, name).then(function (me) {
        if (me) location.replace(nextUrl(me.role));
        return me;
      });
    },

    reset: function (email) {
      return CS.api.resetPassword(email);
    },

    signOut: function () {
      return CS.api.signOut().then(function () {
        if (CS.config.isDemo) localStorage.removeItem('coderspace.demo.as.v1');
        location.replace('index.html');
      });
    },

    /* resolves with the signed-in user, or redirects and never resolves */
    guard: function (opts) {
      opts = opts || {};
      return CS.api.getSession().then(function (me) {
        if (!me) {
          if (opts.public) return null;
          location.replace('index.html?next=' + encodeURIComponent(location.pathname.split('/').pop() + location.search));
          return new Promise(function () {});
        }
        if (opts.admin && me.role !== 'admin') {
          location.replace('leaderboard.html');
          return new Promise(function () {});
        }
        return me;
      });
    }
  };

  CS.auth = auth;
})(window);
