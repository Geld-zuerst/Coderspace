/* ==========================================================================
   supabase-client.js — one client for the whole app, loaded only when the
   site is configured with a real project.
   ========================================================================== */
(function (root) {
  'use strict';
  var CS = (root.CS = root.CS || {});

  CS.getSupabase = function () {
    if (CS._sbPromise) return CS._sbPromise;
    var cfg = CS.config;
    CS._sbPromise = new Promise(function (resolve, reject) {
      if (window.supabase && window.supabase.createClient) {
        return resolve(window.supabase.createClient(cfg.SUPABASE_URL, cfg.SUPABASE_ANON_KEY));
      }
      // the library ships with the site (js/vendor/supabase.js); the CDN is only a fallback
      var s = document.createElement('script');
      s.src = 'js/vendor/supabase.js';
      s.onload = function () {
        if (window.supabase) return resolve(window.supabase.createClient(cfg.SUPABASE_URL, cfg.SUPABASE_ANON_KEY));
        loadCdn();
      };
      s.onerror = loadCdn;
      document.head.appendChild(s);

      function loadCdn() {
        var c = document.createElement('script');
        c.src = 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.121.0/dist/umd/supabase.js';
        c.onload = function () {
          if (!window.supabase) return reject(new Error('Supabase library failed to load'));
          resolve(window.supabase.createClient(cfg.SUPABASE_URL, cfg.SUPABASE_ANON_KEY));
        };
        c.onerror = function () { reject(new Error('Could not load the Supabase library. Check your connection.')); };
        document.head.appendChild(c);
      }
    });
    return CS._sbPromise;
  };
})(window);
