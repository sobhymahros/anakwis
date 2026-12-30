/**
 * Shared types, the interaction table, Arabic counting helpers and the design's
 * static copy. There is no sample patient, no sample medicines and no sample
 * readings here: the app starts empty and only shows what the user enters.
 */

export type Med = {
  id: string;
  name: string;
  when: string;
  taken: boolean;
  /** pills left in the box */
  remaining: number;
  /** pills per dose (usually 1) */
  perDose: number;
  /** doses per day, from the medicine schedule */
  perDay: number;
  /** daily dose times, 24h "HH:MM" — used only to schedule the phone alarm */
  times?: string[];
  /** optional photo of the box, local file uri */
  photo?: string;
};

export type Reading = {
  /** stable id, so two readings of the same kind never overwrite each other in a list */
  id: string;
  /** which of the four home tiles this belongs to */
  kind: 'pressure' | 'sugar' | 'pulse' | 'oxygen';
  label: string;
  value: string;
  unit?: string;
  at: string;
  /** a photo of the measuring device, if the person took one */
  photo?: string;
};

/**
 * Interaction table. One real pair for now — omeprazole lowers the effect of clopidogrel.
 * The full list is the 30-pair pharmacist-reviewed table from docs/interactions-spec.md;
 * nothing external is integrated.
 */
export type Interaction = { id: string; a: string; b: string; aName?: string[]; bName?: string[] };

export const INTERACTIONS: Interaction[] = [
  {
    id: 'ome-clop',
    a: 'omeprazole',
    b: 'clopidogrel',
    aName: ['أوميبرازول', 'اوميبرازول', 'omeprazole'],
    bName: ['كلوبيدوجريل', 'كلوبيدوجرل', 'clopidogrel'],
  },
];

/** A medicine matches an interaction entry by its id or by the name typed on the add screen. */
function matches(m: Med, id: string, names?: string[]): boolean {
  if (m.id === id || m.id.startsWith(`${id}-`)) return true;
  const name = m.name.toLowerCase();
  return (names ?? []).some((n) => name.includes(n.toLowerCase()));
}

/** What the patient chose after seeing the warning. The medicine is never removed. */
export type Choice = 'continuing' | 'willAsk';

export const CHOICE_LABEL: Record<Choice, string> = {
  continuing: 'هيكمّل الدوا',
  willAsk: 'هيستشير الدكتور',
};

/**
 * One card per interaction, attached to the medicine that came later in the list —
 * that is the one that was just added, so the warning appears right after adding it.
 */
export function interactionCards(all: Med[]): { medId: string; other: string; text: string }[] {
  const out: { medId: string; other: string; text: string }[] = [];
  for (const i of INTERACTIONS) {
    const ia = all.findIndex((m) => matches(m, i.a, i.aName));
    const ib = all.findIndex((m) => matches(m, i.b, i.bName));
    if (ia < 0 || ib < 0) continue;
    const later = ia > ib ? all[ia] : all[ib];
    const other = ia > ib ? all[ib] : all[ia];
    out.push({
      medId: later.id,
      other: other.name,
      text: `الدوا ده بيتعارض مع ${other.name}. راجع الدكتور قبل ما تكمّل.`,
    });
  }
  return out;
}

/** A box is "running out" when what is left covers a week or less. */
export const RUNNING_OUT_DAYS = 7;

export function daysLeft(m: Med): number {
  const perDay = Math.max(1, m.perDose * m.perDay);
  return Math.floor(m.remaining / perDay);
}

/** Arabic counting: 1 قرص، 2 قرصين، 3-10 أقراص، 11+ قرص */
export function doseLabel(perDose: number): string {
  if (perDose === 1) return 'قرص واحد';
  if (perDose === 2) return 'قرصين';
  return `${perDose} أقراص`;
}

export function pillsLabel(n: number): string {
  if (n === 1) return 'قرص واحد';
  if (n === 2) return 'قرصين';
  if (n >= 3 && n <= 10) return `${n} أقراص`;
  return `${n} قرص`;
}

/** 1 يوم، 2 يومين، 3-10 أيام، 11+ يوم */
export function daysLabel(n: number): string {
  if (n === 1) return 'يوم واحد';
  if (n === 2) return 'يومين';
  if (n >= 3 && n <= 10) return `${n} أيام`;
  return `${n} يوم`;
}

export function isRunningOut(m: Med): boolean {
  return daysLeft(m) <= RUNNING_OUT_DAYS;
}

/** First screen: the design's r7-01 «البداية» role question. */
export const welcome = {
  app: 'أنا كويس',
  tagline: 'متابعة الدوا والقراءات، والأهل مطمنين عليك',
  steps: '3 خطوات: دورك، دواك، رقم الطوارئ',
  question: 'التطبيق ده لمين؟',
  patient: { title: 'ده ليا أنا', sub: 'أنا اللي هستخدمه' },
  follower: { title: 'بجهّزه لحد من أهلي', sub: 'لابويا أو أمي، وأنا اللي هتابعه' },
  hint: 'مش محتاج تعرف حاجة، هنمشي خطوة خطوة',
};

/** The alarm screen's fixed copy (design r4-01). The medicine itself comes from the user's list. */
export const medAlarm = {
  title: 'وقت الدوا',
  voice: 'بنقولهالك بصوت عالي كمان، مش على الشاشة بس',
  notDismissable: 'التنبيه مش بيتقفل غير لما تقول أخدته ولا لأ',
};
