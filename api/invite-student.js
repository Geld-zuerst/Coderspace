/**
 * api/invite-student.js
 * POST { email, fullName } with the admin's bearer token.
 * Creates the auth user with the service role and returns the new id.
 * Works as a Vercel or Netlify function; the site's api.js calls it at
 * /api/invite-student only when Supabase is configured.
 */

const { getUser, allowedDomain } = require('./_lib/guard');

module.exports = async function handler(req, res) {
  if (req.method !== 'POST') {
    res.status(405).json({ error: 'Use POST' });
    return;
  }

  let admin;
  try {
    admin = await getUser(req);
  } catch (err) {
    res.status(err.status || 401).json({ error: err.message });
    return;
  }

  const { email, fullName } = req.body || {};
  if (!email || String(email).indexOf('@') === -1) {
    res.status(400).json({ error: 'A valid email is required' });
    return;
  }
  if (!allowedDomain(email)) {
    res.status(400).json({ error: 'That email is outside the allowed college domain' });
    return;
  }

  const url = process.env.SUPABASE_URL;
  const service = process.env.SUPABASE_SERVICE_ROLE_KEY;
  const host = String(req.headers.host || 'localhost');
  const proto = /^(localhost|127\.0\.0\.1)(:\d+)?$/i.test(host) ? 'http' : 'https';
  const siteUrl = (process.env.SITE_URL || `${proto}://${host}`).replace(/\/+$/, '');

  if (!url || !service) {
    res.status(500).json({ error: 'Server Supabase environment variables are not configured' });
    return;
  }

  try {
    const invite = await fetch(`${url}/auth/v1/invite`, {
      method: 'POST',
      headers: {
        apikey: service,
        Authorization: `Bearer ${service}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        email: String(email).toLowerCase().trim(),
        data: { full_name: fullName || String(email).split('@')[0] },
        redirect_to: `${siteUrl}/index.html`
      })
    });

    const body = await invite.json();
    if (!invite.ok) {
      res.status(invite.status).json({ error: body.msg || body.error_description || 'Invite failed' });
      return;
    }

    // the profiles trigger creates the row; make sure the name is right
    if (fullName && body.id) {
      await fetch(`${url}/rest/v1/profiles?id=eq.${body.id}`, {
        method: 'PATCH',
        headers: {
          apikey: service,
          Authorization: `Bearer ${service}`,
          'Content-Type': 'application/json',
          Prefer: 'return=minimal'
        },
        body: JSON.stringify({ full_name: fullName })
      });
    }

    res.status(200).json({ ok: true, id: body.id, email: body.email, invited_by: admin.email });
  } catch (err) {
    res.status(500).json({ error: err.message || 'Invite failed' });
  }
};
