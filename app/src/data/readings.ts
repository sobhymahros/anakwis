/**
 * The four home readings, their normal ranges and their validation.
 *
 * One place decides what counts as a normal reading, what counts as out of
 * range, and what text is allowed in. The home tiles, the entry sheet, the
 * report and the follower screen all read from here, so a range is never
 * written twice and can never disagree with itself.
 */

export type ReadingKind = 'pressure' | 'sugar' | 'pulse' | 'oxygen';

export type ReadingDef = {
  kind: ReadingKind;
  label: string;
  unit: string;
  hint: string;
  icon: 'heart' | 'drop' | 'pulse' | 'oxygen';
  color: string;
  /** what the normal range is, in words, for the person typing */
  normal: string;
  /** the hardware limits: anything outside is a typo, not a reading */
  min: number;
  max: number;
};

export const READING_DEFS: Record<ReadingKind, ReadingDef> = {
  pressure: {
    kind: 'pressure',
    label: 'الضغط',
    unit: 'مم زئبق',
    hint: 'مثال: 120/80',
    icon: 'heart',
    color: '#D2503C',
    normal: 'الطبيعي من 110/75 لـ 120/80',
    min: 40,
    max: 300,
  },
  sugar: {
    kind: 'sugar',
    label: 'السكر',
    unit: 'mg/dL',
    hint: 'مثال: 95',
    icon: 'drop',
    color: '#C77A18',
    normal: 'الطبيعي من 70 لـ 100',
    min: 20,
    max: 600,
  },
  pulse: {
    kind: 'pulse',
    label: 'النبض',
    unit: 'في الدقيقة',
    hint: 'مثال: 76',
    icon: 'pulse',
    color: '#B8452F',
    normal: 'الطبيعي من 70 لـ 90',
    min: 20,
    max: 250,
  },
  oxygen: {
    kind: 'oxygen',
    label: 'الأكسجين',
    unit: '%',
    hint: 'مثال: 97',
    icon: 'oxygen',
    color: '#2C6E9B',
    normal: 'الطبيعي من 90 لـ 100',
    min: 50,
    max: 100,
  },
};

export const READING_ORDER: ReadingKind[] = ['pressure', 'sugar', 'pulse', 'oxygen'];

export type Parsed =
  | { ok: true; value: string; outOfRange: boolean }
  | { ok: false; error: string };

/** Reads what the person typed. Never guesses, never rounds. */
export function parseReading(kind: ReadingKind, raw: string): Parsed {
  const text = (raw || '').trim().replace(/[٠-٩]/g, (d) => String('٠١٢٣٤٥٦٧٨٩'.indexOf(d))).replace(/\s+/g, '');
  if (!text) return { ok: false, error: 'اكتب القراءة الأول' };

  if (kind === 'pressure') {
    const m = /^(\d{2,3})\/(\d{2,3})$/.exec(text);
    if (!m) return { ok: false, error: 'اكتب الضغط بالشكل ده: 120/80' };
    const sys = Number(m[1]);
    const dia = Number(m[2]);
    if (sys < READING_DEFS.pressure.min || sys > READING_DEFS.pressure.max)
      return { ok: false, error: `الرقم الأول لازم يكون بين ${READING_DEFS.pressure.min} و ${READING_DEFS.pressure.max}` };
    if (dia < 40 || dia > 200) return { ok: false, error: 'الرقم التاني لازم يكون بين 40 و 200' };
    if (dia >= sys) return { ok: false, error: 'الرقم التاني لازم يكون أقل من الأول' };
    const value = `${sys}/${dia}`;
    return { ok: true, value, outOfRange: sys < 110 || sys > 120 || dia < 75 || dia > 80 };
  }

  if (!/^\d{1,3}(\.\d)?$/.test(text)) return { ok: false, error: 'اكتب رقم بس، من غير حروف' };
  const n = Number(text);
  const def = READING_DEFS[kind];
  if (!Number.isFinite(n)) return { ok: false, error: 'اكتب رقم صحيح' };
  if (n < def.min || n > def.max) return { ok: false, error: `الرقم لازم يكون بين ${def.min} و ${def.max}` };

  const value = String(n);
  const outOfRange =
    kind === 'sugar' ? n < 70 || n > 100 : kind === 'pulse' ? n < 70 || n > 90 : n < 90 || n > 100;
  return { ok: true, value, outOfRange };
}

/** True when a saved reading is outside the normal range, computed from the stored value. */
export function readingIsOut(kind: ReadingKind, value: string): boolean {
  const parsed = parseReading(kind, value);
  return parsed.ok ? parsed.outOfRange : false;
}

export function readingLabel(kind: ReadingKind): string {
  return READING_DEFS[kind].label;
}

export function kindOf(r: { kind?: ReadingKind; label?: string }): ReadingKind {
  if (r.kind) return r.kind;
  const label = r.label || '';
  if (label.includes('ضغط')) return 'pressure';
  if (label.includes('سكر')) return 'sugar';
  if (label.includes('نبض')) return 'pulse';
  return 'oxygen';
}
