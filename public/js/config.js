/* ==========================================================================
   config.js — the one place that decides where the data comes from.

   Two lines to fill in: SUPABASE_URL and SUPABASE_ANON_KEY.
   With both filled the site talks to your real Supabase project.
   With either missing it fails loudly at boot and shows nothing else.

   ALLOW_DEMO is true in the development copy and false in the deploy bundle.
   Demo mode cannot be turned on from a URL in a build that ships without it:
   the demo dataset and demo backend are not in that build at all.
   ========================================================================== */

window.CS = window.CS || {};

/* a fatal boot error replaces the page, so a half-configured site never
   shows a fake club or an empty leaderboard */
window.CS.bootFatal = function (detail) {
  var box = document.createElement('div');
  box.setAttribute('role', 'alert');
  box.style.cssText = [
    'position:fixed', 'inset:0', 'z-index:99999', 'display:grid', 'place-items:center',
    'padding:24px', 'background:#0A0A0B', 'color:#F5F5F7',
    'font:15px/1.6 ui-sans-serif,-apple-system,Segoe UI,Roboto,Arial,sans-serif'
  ].join(';');
  box.innerHTML =
    '<div style="max-width:560px;border:1px solid #35353C;border-radius:16px;padding:28px;background:#141416">' +
    '<div style="font-size:11px;letter-spacing:.14em;text-transform:uppercase;color:#9A9AA2;margin-bottom:10px">Coderspace</div>' +
    '<h1 style="margin:0 0 10px;font-size:24px;letter-spacing:-.03em">This site is not connected yet</h1>' +
    '<p style="margin:0 0 14px;color:#C9C9D1">The site refused to start because the Supabase URL and anon key are missing. ' +
    'It will not fall back to demo data.</p>' +
    '<pre style="margin:0 0 14px;padding:12px;border-radius:10px;background:#0F0F11;color:#D5DBE5;font-size:12.5px;overflow:auto">' +
    'js/config.js\n  SUPABASE_URL:       https://YOUR-PROJECT.supabase.co\n  SUPABASE_ANON_KEY:  your-anon-public-key' +
    '</pre>' +
    '<p style="margin:0;color:#9A9AA2;font-size:13px">' + (detail || '') + '</p>' +
    '</div>';
  var mount = function () { document.body.innerHTML = ''; document.body.appendChild(box); };
  if (document.body) mount(); else document.addEventListener('DOMContentLoaded', mount);
};

window.CS.config = {
  /* ---- Supabase -------------------------------------------------------- */
  SUPABASE_URL: '',          // e.g. 'https://abcdefghijkl.supabase.co'
  SUPABASE_ANON_KEY: '',     // the anon / public key from Settings -> API

  /* ---- demo ------------------------------------------------------------ */
  ALLOW_DEMO: true,          // the deploy bundle sets this to false

  /* ---- site ------------------------------------------------------------ */
  CLUB_NAME: 'Coderspace',
  COLLEGE_NAME: 'Coding Club',
  EMAIL_DOMAIN: '',          // e.g. 'nitp.ac.in' — empty means any email is allowed
  TIMEZONE: 'Asia/Kolkata',

  /* ---- behaviour ------------------------------------------------------- */
  DEMO_SEED: 20261224,       // change for a different demo dataset
  DEMO_USER_EMAIL: 'meera.menon@college.edu',
  DEMO_ADMIN_EMAIL: 'arjun.mehta@college.edu',
  DEMO_STUDENT_PASSWORD: 'Joinmyquad',
  DEMO_ADMIN_PASSWORD: 'Code_quad',
  POINTS_PER_SOLVE: 3,
  POINTS_PER_ATTEMPT: 1,
  DAILY_CAP: 30
};

(function () {
  var cfg = window.CS.config;
  var q = new URLSearchParams(location.search);
  var want = q.get('demo');
  var configured = !!(cfg.SUPABASE_URL && cfg.SUPABASE_ANON_KEY);

  cfg.demoAvailable = cfg.ALLOW_DEMO === true;
  cfg.isDemo = cfg.demoAvailable && (want === '1' || (want !== '0' && !configured));

  if (!cfg.isDemo && !configured) {
    var msg = 'Set both values, save, reload. Nothing else runs until they are set.';
    window.CS.bootFatal(msg);
    throw new Error('[Coderspace] Supabase URL or anon key is missing in js/config.js. Refusing to start.');
  }
})();
