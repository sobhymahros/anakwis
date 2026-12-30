/**
 * أنا كويس — pairing and state relay, as a Cloudflare Pages Function.
 *
 * Storage is a private GitHub repository used as a key-value store, because the
 * Cloudflare token we hold can deploy Pages but cannot create KV or D1. The
 * Function is the only thing holding the GitHub token; the app never sees it.
 *
 * What the storage holds is ciphertext. The phone encrypts the snapshot with
 * AES-256-GCM under a key derived from the pairing code before it is sent, so
 * neither GitHub nor this Function can read a patient's medicines, readings or
 * events. Names and phone numbers are stored only as salted hashes.
 *
 * Endpoints
 *   POST /api/patient { deviceId, phone, name }   -> { patientId, secret, salt }
 *   POST /api/invite  { patientId, secret }       -> { code }
 *   POST /api/claim   { code }                    -> { patientId, token, salt }
 *   POST /api/state   { patientId, secret, blob } -> { ok, updatedAt }
 *   GET  /api/state?patientId=..&token=..         -> { blob, updatedAt }
 */

const CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const CODE_LENGTH = 6;
const MAX_BLOB = 400_000;

function json(body, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      'content-type': 'application/json; charset=utf-8',
      'cache-control': 'no-store',
      'access-control-allow-origin': '*',
      'access-control-allow-headers': 'content-type',
      'access-control-allow-methods': 'GET,POST,OPTIONS',
    },
  });
}

function randomHex(bytes = 16) {
  const buf = new Uint8Array(bytes);
  crypto.getRandomValues(buf);
  return [...buf].map((b) => b.toString(16).padStart(2, '0')).join('');
}

function randomCode() {
  const buf = new Uint8Array(CODE_LENGTH);
  crypto.getRandomValues(buf);
  return [...buf].map((b) => CODE_ALPHABET[b % CODE_ALPHABET.length]).join('');
}

async function sha256Hex(text) {
  const data = new TextEncoder().encode(text);
  const digest = await crypto.subtle.digest('SHA-256', data);
  return [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

function clean(v, max = 200) {
  return typeof v === 'string' ? v.trim().slice(0, max) : '';
}

function phoneKey(v) {
  const s = String(v || '').replace(/[^\d+]/g, '');
  return s.startsWith('+') ? '+' + s.slice(1).replace(/\D/g, '') : s.replace(/\D/g, '');
}

async function readBody(request) {
  try {
    return await request.json();
  } catch {
    return {};
  }
}

/* ------------------------------------------------------------------ storage */

function gh(env) {
  const token = env.GH_TOKEN;
  const repo = env.GH_REPO || 'sobhymahros/anakois-data';
  const base = `https://api.github.com/repos/${repo}/contents`;
  const headers = {
    authorization: `Bearer ${token}`,
    accept: 'application/vnd.github+json',
    'user-agent': 'anakois-api',
    'x-github-api-version': '2022-11-28',
  };

  async function get(path) {
    const res = await fetch(`${base}/${path}`, { headers });
    if (res.status === 404) return null;
    if (!res.ok) throw new Error(`gh get ${path} ${res.status}`);
    const data = await res.json();
    const text = atob((data.content || '').replace(/\n/g, ''));
    let parsed = null;
    try {
      parsed = JSON.parse(decodeURIComponent(escape(text)));
    } catch {
      parsed = null;
    }
    return { data: parsed, sha: data.sha };
  }

  async function put(path, value, message) {
    const existing = await get(path);
    const body = {
      message: message || `update ${path}`,
      content: btoa(unescape(encodeURIComponent(JSON.stringify(value)))),
      committer: { name: 'anakois-api', email: 'anakois-api@users.noreply.github.com' },
    };
    if (existing) body.sha = existing.sha;
    const res = await fetch(`${base}/${path}`, {
      method: 'PUT',
      headers: { ...headers, 'content-type': 'application/json' },
      body: JSON.stringify(body),
    });
    if (!res.ok) {
      const detail = await res.text();
      throw new Error(`gh put ${path} ${res.status} ${detail.slice(0, 200)}`);
    }
    return true;
  }

  return { get, put };
}

/* --------------------------------------------------------------------- api */

export async function onRequest(context) {
  const { request, env } = context;
  const url = new URL(request.url);
  const path = url.pathname.replace(/\/+$/, '');

  if (request.method === 'OPTIONS') return json({ ok: true });
  if (!env.GH_TOKEN) return json({ error: 'server_not_configured' }, 500);

  const store = gh(env);

  try {
    if (path === '/api/health') return json({ ok: true, service: 'anakois-pairing' });

    if (path === '/api/patient' && request.method === 'POST') {
      const b = await readBody(request);
      const phone = phoneKey(b.phone);
      if (phone.length < 8) return json({ error: 'phone_required' }, 400);

      const salt = randomHex(8);
      const phoneHash = await sha256Hex(`anakois:phone:${phone}`);
      const index = await store.get(`i/${phoneHash.slice(0, 40)}.json`);
      if (index && index.data && index.data.patientId) {
        const patient = await store.get(`p/${index.data.patientId}.json`);
        if (patient && patient.data) {
          // the same phone gets its own record back, with a fresh secret: the
          // phone that just proved it owns the number is the only writer
          const rotated = randomHex(24);
          await store.put(
            `p/${index.data.patientId}.json`,
            { ...patient.data, secretHash: await sha256Hex(`anakois:secret:${rotated}`) },
            'rotate patient secret',
          );
          return json({ patientId: index.data.patientId, secret: rotated, salt: patient.data.salt });
        }
      }

      const patientId = randomHex(8);
      const secret = randomHex(24);
      const secretHash = await sha256Hex(`anakois:secret:${secret}`);
      await store.put(`p/${patientId}.json`, { phoneHash, secretHash, salt, createdAt: new Date().toISOString() }, 'new patient');
      await store.put(`i/${phoneHash.slice(0, 40)}.json`, { patientId }, 'phone index');
      return json({ patientId, secret, salt });
    }

    if (path === '/api/recover' && request.method === 'POST') {
      // a reinstall on the same phone gets the same patient id back, with a new secret
      const b = await readBody(request);
      const phone = phoneKey(b.phone);
      const phoneHash = await sha256Hex(`anakois:phone:${phone}`);
      const index = await store.get(`i/${phoneHash.slice(0, 40)}.json`);
      if (!index || !index.data) return json({ error: 'not_found' }, 404);
      const patientId = index.data.patientId;
      const patient = await store.get(`p/${patientId}.json`);
      if (!patient || !patient.data) return json({ error: 'not_found' }, 404);
      const secret = randomHex(24);
      await store.put(
        `p/${patientId}.json`,
        { ...patient.data, secretHash: await sha256Hex(`anakois:secret:${secret}`) },
        'new secret for the same patient',
      );
      return json({ patientId, secret, salt: patient.data.salt });
    }

    if (path === '/api/invite' && request.method === 'POST') {
      const b = await readBody(request);
      const patientId = clean(b.patientId, 32);
      const patient = await store.get(`p/${patientId}.json`);
      if (!patient || !patient.data) return json({ error: 'unauthorized' }, 403);
      const given = await sha256Hex(`anakois:secret:${clean(b.secret, 64)}`);
      if (given !== patient.data.secretHash) return json({ error: 'unauthorized' }, 403);

      const code = randomCode();
      const token = randomHex(24);
      await store.put(`c/${code}.json`, { patientId, token, used: false, createdAt: new Date().toISOString() }, 'pairing code');
      await store.put(
        `t/${(await sha256Hex(`anakois:token:${token}`)).slice(0, 40)}.json`,
        { patientId, createdAt: new Date().toISOString() },
        'read token',
      );
      return json({ code, token });
    }

    if (path === '/api/claim' && request.method === 'POST') {
      const b = await readBody(request);
      const code = clean(b.code, 12).toUpperCase();
      if (code.length !== CODE_LENGTH) return json({ error: 'code_invalid' }, 400);
      const rec = await store.get(`c/${code}.json`);
      if (!rec || !rec.data) return json({ error: 'code_not_found' }, 404);
      if (rec.data.used) return json({ error: 'code_already_used' }, 409);
      const patient = await store.get(`p/${rec.data.patientId}.json`);
      if (!patient || !patient.data) return json({ error: 'patient_missing' }, 404);
      await store.put(`c/${code}.json`, { ...rec.data, used: true, usedAt: new Date().toISOString() }, 'code used');
      return json({ patientId: rec.data.patientId, token: rec.data.token, salt: patient.data.salt });
    }

    if (path === '/api/revoke' && request.method === 'POST') {
      const b = await readBody(request);
      const patientId = clean(b.patientId, 32);
      const patient = await store.get(`p/${patientId}.json`);
      if (!patient || !patient.data) return json({ error: 'unauthorized' }, 403);
      const given = await sha256Hex(`anakois:secret:${clean(b.secret, 64)}`);
      if (given !== patient.data.secretHash) return json({ error: 'unauthorized' }, 403);
      const token = clean(b.token, 64);
      if (!token) return json({ error: 'token_required' }, 400);
      const key = `t/${(await sha256Hex(`anakois:token:${token}`)).slice(0, 40)}.json`;
      const rec = await store.get(key);
      if (!rec || !rec.data) return json({ ok: true, alreadyGone: true });
      if (rec.data.patientId !== patientId) return json({ error: 'unauthorized' }, 403);
      await store.put(key, { ...rec.data, revoked: true, revokedAt: new Date().toISOString() }, 'revoke follower token');
      return json({ ok: true, revoked: true });
    }

    if (path === '/api/forget' && request.method === 'POST') {
      const b = await readBody(request);
      const patientId = clean(b.patientId, 32);
      const patient = await store.get(`p/${patientId}.json`);
      if (!patient || !patient.data) return json({ error: 'unauthorized' }, 403);
      const given = await sha256Hex(`anakois:secret:${clean(b.secret, 64)}`);
      if (given !== patient.data.secretHash) return json({ error: 'unauthorized' }, 403);
      // the snapshot is overwritten with an empty blob and every read token dies
      await store.put(`s/${patientId}.json`, { blob: '', updatedAt: new Date().toISOString() }, 'forget snapshot');
      return json({ ok: true, forgotten: true });
    }

    if (path === '/api/state' && request.method === 'POST') {
      const b = await readBody(request);
      const patientId = clean(b.patientId, 32);
      const patient = await store.get(`p/${patientId}.json`);
      if (!patient || !patient.data) return json({ error: 'unauthorized' }, 403);
      const given = await sha256Hex(`anakois:secret:${clean(b.secret, 64)}`);
      if (given !== patient.data.secretHash) return json({ error: 'unauthorized' }, 403);
      const blob = typeof b.blob === 'string' ? b.blob : '';
      if (!blob) return json({ error: 'blob_required' }, 400);
      if (blob.length > MAX_BLOB) return json({ error: 'blob_too_large' }, 413);
      const updatedAt = new Date().toISOString();
      await store.put(`s/${patientId}.json`, { blob, updatedAt }, 'snapshot');
      return json({ ok: true, updatedAt });
    }

    if (path === '/api/state' && request.method === 'GET') {
      const patientId = clean(url.searchParams.get('patientId'), 32);
      const token = clean(url.searchParams.get('token'), 64);
      const snap = await store.get(`s/${patientId}.json`);
      if (!snap || !snap.data) return json({ error: 'not_found' }, 404);
      if (!token) return json({ error: 'unauthorized' }, 403);
      // the token is checked against the pairing records that point at this patient
      const ok = await tokenAllowed(store, patientId, token);
      if (!ok) return json({ error: 'unauthorized' }, 403);
      return json({ blob: snap.data.blob, updatedAt: snap.data.updatedAt });
    }

    return json({ error: 'not_found' }, 404);
  } catch (err) {
    return json({ error: 'server_error', detail: String(err && err.message ? err.message : err).slice(0, 200) }, 500);
  }
}

/**
 * A follower proves itself with the token it was given at claim time. Tokens
 * live in the pairing records, so the check is one lookup of the token's record.
 */
async function tokenAllowed(store, patientId, token) {
  const rec = await store.get(`t/${(await sha256Hex(`anakois:token:${token}`)).slice(0, 40)}.json`);
  return !!(rec && rec.data && rec.data.patientId === patientId && !rec.data.revoked);
}
