// Sanity check of the reading parser against text ML Kit typically returns for
// these three devices. This tests the parse, not the recogniser: the recogniser
// runs on the phone. Run with: node server/ocr-parse-test.mjs
function repair(text) {
  return text
    .replace(/[OoQ]/g, '0')
    .replace(/[lI|]/g, '1')
    .replace(/[Ss]/g, '5')
    .replace(/[Bb]/g, '8')
    .replace(/[،,؛;:]/g, '/')
    .replace(/[^\d/.\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}
const numbersIn = (t) => (t.match(/\d{2,3}(?:\.\d)?/g) || []).filter((n) => n.replace('.', '').length >= 2);

function pressurePairs(text) {
  const out = [];
  for (const d of text.match(/\d{2,3}\s*[/\\]\s*\d{2,3}/g) || []) {
    const [a, b] = d.match(/\d+/g) || [];
    if (a && b) out.push(`${Number(a)}/${Number(b)}`);
  }
  const nums = numbersIn(text);
  for (let i = 0; i < nums.length; i++)
    for (let j = i + 1; j < Math.min(nums.length, i + 3); j++) {
      const a = Number(nums[i]);
      const b = Number(nums[j]);
      if (a >= 70 && a <= 240 && b >= 40 && b <= 140 && b < a) out.push(j === i + 1 ? `${a}/${b}` : `${a}/${b}~`);
    }
  return out;
}

const ok = (kind, v) => {
  if (kind === 'pressure') {
    v = v.replace('~', '');
    const m = /^(\d{2,3})\/(\d{2,3})$/.exec(v);
    if (!m) return false;
    const s = +m[1], d = +m[2];
    return s >= 40 && s <= 300 && d >= 40 && d <= 200 && d < s;
  }
  const n = Number(v);
  const lim = { sugar: [20, 600], pulse: [20, 250], oxygen: [50, 100] }[kind];
  return Number.isFinite(n) && n >= lim[0] && n <= lim[1];
};

const score = (kind, c) => {
  if (!ok(kind, c)) return -1;
  if (kind === 'pressure') {
    const far = c.endsWith('~');
    const [s, d] = c.replace('~', '').split('/').map(Number);
    return 100 - (Math.abs(s - 120) + Math.abs(d - 80)) + (d < s ? 10 : 0) + (far ? -8 : 6);
  }
  const n = Number(c);
  const ideal = kind === 'sugar' ? 95 : kind === 'pulse' ? 78 : 96;
  return 100 - Math.abs(n - ideal);
};

const best = (kind, list) => {
  const ranked = [...new Set(list)].map((c) => ({ c, s: score(kind, c) })).filter((x) => x.s >= 0).sort((a, b) => b.s - a.s);
  return ranked.length ? ranked[0].c.replace('~', '') : null;
};

const cases = [
  // blood pressure monitor: two big numbers, slash often lost, O/0 confusion
  ['pressure', 'SYS 138\nDIA 88\nPULSE 76', '138/88'],
  ['pressure', '13O/8O', '130/80'],
  ['pressure', '12O\n8O\nPULSE 72', '120/80'],
  ['pressure', 'ERROR\nE 3', null],
  // glucose meter
  ['sugar', 'mg/dL 146', '146'],
  ['sugar', '1O5 mg/dL 12:30', '105'],
  ['sugar', 'HI', null],
  // pulse oximeter
  ['oxygen', 'SpO2 97%\nPR 74', '97'],
  ['oxygen', 'SpO2 9O % PR 7O', '90'],
  ['oxygen', 'no finger', null],
];

let fails = 0;
for (const [kind, text, expected] of cases) {
  const cleaned = repair(text);
  const cands = kind === 'pressure' ? pressurePairs(cleaned) : numbersIn(cleaned);
  const got = best(kind, cands);
  const pass = got === expected;
  if (!pass) fails++;
  console.log(`${pass ? 'ok  ' : 'FAIL'} ${kind.padEnd(9)} ${JSON.stringify(text).slice(0, 34).padEnd(36)} -> ${got} (expected ${expected})`);
}
console.log(fails === 0 ? '\nALL PASS' : `\n${fails} FAILED`);
process.exit(fails ? 1 : 0);
