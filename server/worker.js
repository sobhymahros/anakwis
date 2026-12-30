/**
 * أنا كويس — pairing and state relay on Cloudflare Workers + D1.
 *
 * This is the same HTTP contract as the Pages Function in server/pages: the app
 * talks to one shape and does not know which storage is behind it. Swap the base
 * URL and nothing in the app changes.
 *
 *   POST /api/patient { phone }                      -> { patientId, secret, salt }
 *   POST /api/invite  { patientId, secret }          -> { code, token }
 *   POST /api/claim   { code }                       -> { patientId, token, salt }
 *   POST /api/state   { patientId, secret, blob }    -> { ok, updatedAt }
 *   GET  /api/state?patientId=..&token=..            -> { blob, updatedAt }
 *   POST /api/revoke  { patientId, secret, token }   -> { ok, revoked }
 *   GET  /api/health                                 -> { ok }
 *
 * The blob is ciphertext: the phone encrypts before sending, so this database
 * never holds a readable medicine, reading or event. Phone numbers and device
 * secrets are stored only as SHA-256 hashes.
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
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
  return [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

const clean = (v, max = 200) => (typeof v === 'string' ? v.trim().slice(0, max) : '');
const phoneKey = (v) => String(v || '').replace(/[^\d+]/g, '');
const tokenKey = async (token) => (await sha256Hex(`anakois:token:${token}`)).slice(0, 40);
const secretKey = async (secret) => sha256Hex(`anakois:secret:${secret}`);

async function readBody(request) {
  try {
    return await request.json();
  } catch {
    return {};
  }
}

async function patientAuthorised(env, patientId, secret) {
  const row = await env.DB.prepare('SELECT id, secret_hash, salt FROM patients WHERE id = ?1').bind(patientId).first();
  if (!row) return null;
  if (row.secret_hash !== (await secretKey(clean(secret, 64)))) return null;
  return row;
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const path = url.pathname.replace(/\/+$/, '');
    if (request.method === 'OPTIONS') return json({ ok: true });

    try {
      if (path === '/api/health') return json({ ok: true, service: 'anakois-pairing', storage: 'd1' });

      if (path === '/api/patient' && request.method === 'POST') {
        const b = await readBody(request);
        const phone = phoneKey(b.phone);
        if (phone.length < 8) return json({ error: 'phone_required' }, 400);
        const phoneHash = await sha256Hex(`anakois:phone:${phone}`);
        const existing = await env.DB.prepare('SELECT id, salt FROM patients WHERE phone_hash = ?1').bind(phoneHash).first();
        if (existing) {
          const secret = randomHex(24);
          await env.DB.prepare('UPDATE patients SET secret_hash = ?1 WHERE id = ?2')
            .bind(await secretKey(secret), existing.id)
            .run();
          return json({ patientId: existing.id, secret, salt: existing.salt });
        }
        const patientId = randomHex(8);
        const secret = randomHex(24);
        const salt = randomHex(8);
        await env.DB.prepare('INSERT INTO patients (id, phone_hash, secret_hash, salt, created_at) VALUES (?1, ?2, ?3, ?4, ?5)')
          .bind(patientId, phoneHash, await secretKey(secret), salt, new Date().toISOString())
          .run();
        await env.DB.prepare('INSERT INTO snapshots (patient_id, blob, updated_at) VALUES (?1, ?2, ?3)')
          .bind(patientId, '', new Date().toISOString())
          .run();
        return json({ patientId, secret, salt });
      }

      if (path === '/api/invite' && request.method === 'POST') {
        const b = await readBody(request);
        const patientId = clean(b.patientId, 32);
        const row = await patientAuthorised(env, patientId, b.secret);
        if (!row) return json({ error: 'unauthorized' }, 403);
        for (let attempt = 0; attempt < 6; attempt++) {
          const code = randomCode();
          const taken = await env.DB.prepare('SELECT code FROM codes WHERE code = ?1').bind(code).first();
          if (taken) continue;
          const token = randomHex(24);
          await env.DB.prepare('INSERT INTO codes (code, patient_id, token, used, created_at) VALUES (?1, ?2, ?3, 0, ?4)')
            .bind(code, patientId, token, new Date().toISOString())
            .run();
          await env.DB.prepare('INSERT INTO tokens (token_hash, patient_id, revoked, created_at) VALUES (?1, ?2, 0, ?3)')
            .bind(await tokenKey(token), patientId, new Date().toISOString())
            .run();
          return json({ code, token });
        }
        return json({ error: 'could_not_issue_code' }, 500);
      }

      if (path === '/api/claim' && request.method === 'POST') {
        const b = await readBody(request);
        const code = clean(b.code, 12).toUpperCase();
        if (code.length !== CODE_LENGTH) return json({ error: 'code_invalid' }, 400);
        const rec = await env.DB.prepare('SELECT patient_id, token, used FROM codes WHERE code = ?1').bind(code).first();
        if (!rec) return json({ error: 'code_not_found' }, 404);
        if (rec.used) return json({ error: 'code_already_used' }, 409);
        const patient = await env.DB.prepare('SELECT id, salt FROM patients WHERE id = ?1').bind(rec.patient_id).first();
        if (!patient) return json({ error: 'patient_missing' }, 404);
        await env.DB.prepare('UPDATE codes SET used = 1 WHERE code = ?1').bind(code).run();
        return json({ patientId: patient.id, token: rec.token, salt: patient.salt });
      }

      if (path === '/api/state' && request.method === 'POST') {
        const b = await readBody(request);
        const patientId = clean(b.patientId, 32);
        const row = await patientAuthorised(env, patientId, b.secret);
        if (!row) return json({ error: 'unauthorized' }, 403);
        const blob = typeof b.blob === 'string' ? b.blob : '';
        if (!blob) return json({ error: 'blob_required' }, 400);
        if (blob.length > MAX_BLOB) return json({ error: 'blob_too_large' }, 413);
        const updatedAt = new Date().toISOString();
        await env.DB.prepare(
          'INSERT INTO snapshots (patient_id, blob, updated_at) VALUES (?1, ?2, ?3) ON CONFLICT(patient_id) DO UPDATE SET blob = ?2, updated_at = ?3',
        )
          .bind(patientId, blob, updatedAt)
          .run();
        return json({ ok: true, updatedAt });
      }

      if (path === '/api/state' && request.method === 'GET') {
        const patientId = clean(url.searchParams.get('patientId'), 32);
        const token = clean(url.searchParams.get('token'), 64);
        if (!token) return json({ error: 'unauthorized' }, 403);
        const allowed = await env.DB.prepare('SELECT patient_id FROM tokens WHERE token_hash = ?1 AND revoked = 0')
          .bind(await tokenKey(token))
          .first();
        if (!allowed || allowed.patient_id !== patientId) return json({ error: 'unauthorized' }, 403);
        const snap = await env.DB.prepare('SELECT blob, updated_at FROM snapshots WHERE patient_id = ?1').bind(patientId).first();
        if (!snap) return json({ error: 'not_found' }, 404);
        return json({ blob: snap.blob, updatedAt: snap.updated_at });
      }

      if (path === '/api/revoke' && request.method === 'POST') {
        const b = await readBody(request);
        const patientId = clean(b.patientId, 32);
        const row = await patientAuthorised(env, patientId, b.secret);
        if (!row) return json({ error: 'unauthorized' }, 403);
        const token = clean(b.token, 64);
        if (!token) return json({ error: 'token_required' }, 400);
        await env.DB.prepare('UPDATE tokens SET revoked = 1 WHERE token_hash = ?1 AND patient_id = ?2')
          .bind(await tokenKey(token), patientId)
          .run();
        return json({ ok: true, revoked: true });
      }

      return json({ error: 'not_found' }, 404);
    } catch (err) {
      return json({ error: 'server_error', detail: String(err && err.message ? err.message : err).slice(0, 200) }, 500);
    }
  },
};
