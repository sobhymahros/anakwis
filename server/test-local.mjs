// Same contract test for both backends: BASE points at wrangler dev or the live URL.
const BASE = process.env.BASE || 'http://127.0.0.1:8787';
let fails = 0;
async function call(path, body) {
  const res = await fetch(BASE + path, body
    ? { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) }
    : { method: 'GET' });
  const text = await res.text();
  let json; try { json = JSON.parse(text); } catch { json = { raw: text }; }
  return { status: res.status, json };
}
function check(name, cond, detail) {
  if (cond) console.log('ok   ', name);
  else { fails++; console.log('FAIL ', name, detail ? JSON.stringify(detail).slice(0, 300) : ''); }
}
const phone = '0100' + String(Date.now()).slice(-7);
const p = await call('/api/patient', { phone });
check('create patient', p.status === 200 && p.json.patientId && p.json.secret && p.json.salt, p);
const { patientId, secret, salt } = p.json || {};
const again = await call('/api/patient', { phone });
check('same phone, same patient', again.json.patientId === patientId, again.json);
const secret2 = again.json.secret;
const inv = await call('/api/invite', { patientId, secret: secret2 });
check('invite issues a code and token', inv.status === 200 && /^[A-Z2-9]{6}$/.test(inv.json.code) && inv.json.token, inv);
const badInv = await call('/api/invite', { patientId, secret: 'wrong' });
check('invite refuses a wrong secret', badInv.status === 403, badInv);
const claim = await call('/api/claim', { code: inv.json.code });
check('claim returns token and salt', claim.status === 200 && claim.json.token && claim.json.salt === salt, claim);
const claim2 = await call('/api/claim', { code: inv.json.code });
check('code is single use', claim2.status === 409, claim2);
const push = await call('/api/state', { patientId, secret: secret2, blob: 'CIPHER-1' });
check('push ciphertext', push.status === 200 && push.json.ok, push);
const pull = await call(`/api/state?patientId=${patientId}&token=${claim.json.token}`);
check('follower pulls ciphertext', pull.status === 200 && pull.json.blob === 'CIPHER-1', pull);
const pullBad = await call(`/api/state?patientId=${patientId}&token=nope`);
check('bad token refused', pullBad.status === 403, pullBad);
const rev = await call('/api/revoke', { patientId, secret: secret2, token: claim.json.token });
check('revoke works', rev.status === 200 && rev.json.ok, rev);
const pullRevoked = await call(`/api/state?patientId=${patientId}&token=${claim.json.token}`);
check('revoked token refused', pullRevoked.status === 403, pullRevoked);
console.log(fails === 0 ? '\nALL PASS' : `\n${fails} FAILED`);
process.exit(fails === 0 ? 0 : 1);
