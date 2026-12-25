/**
 * api/_lib/guard.js
 * Verifies the caller's Supabase JWT and that their profile role is admin.
 * The service-role key is only ever read here, on the server.
 */

async function getUser(req) {
  const url = process.env.SUPABASE_URL;
  const anon = process.env.SUPABASE_ANON_KEY;
  const service = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !anon || !service) {
    const err = new Error('Server Supabase environment variables are not configured');
    err.status = 500;
    throw err;
  }

  const auth = req.headers.authorization || '';
  const token = auth.startsWith('Bearer ') ? auth.slice(7) : '';
  if (!token) {
    const err = new Error('Missing bearer token');
    err.status = 401;
    throw err;
  }

  const userRes = await fetch(`${url}/auth/v1/user`, {
    headers: { apikey: anon, Authorization: `Bearer ${token}` }
  });
  if (!userRes.ok) {
    const err = new Error('Invalid or expired session');
    err.status = 401;
    throw err;
  }
  const user = await userRes.json();

  const profileRes = await fetch(
    `${url}/rest/v1/profiles?select=id,email,full_name,role&id=eq.${encodeURIComponent(user.id)}`,
    { headers: { apikey: service, Authorization: `Bearer ${service}` } }
  );
  if (!profileRes.ok) {
    const err = new Error('Could not verify admin profile');
    err.status = 502;
    throw err;
  }
  const rows = await profileRes.json();
  const profile = Array.isArray(rows) ? rows[0] : null;
  if (!profile || profile.role !== 'admin') {
    const err = new Error('Only an admin can do that');
    err.status = 403;
    throw err;
  }
  return profile;
}

function allowedDomain(email) {
  const domain = (process.env.ALLOWED_EMAIL_DOMAIN || '').trim().toLowerCase();
  if (!domain) return true;
  return String(email).toLowerCase().trim().endsWith('@' + domain);
}

module.exports = { getUser, allowedDomain };
