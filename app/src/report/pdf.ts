import { Platform } from 'react-native';
import type { Med, Choice, Reading } from '../data/sample';
import { interactionCards, CHOICE_LABEL } from '../data/sample';
import { clockLabel, dateLabel, weekdayLabel } from '../dates';
import { READING_DEFS, kindOf } from '../data/readings';
import { timeLabel } from '../alarm-time';
import type { Checkins, DoseEntry, EmergencyEvent, FoodEntry, Profile, ScanEntry } from '../store';

export type ReportInput = {
  meds: Med[];
  choices: Record<string, Choice>;
  readings?: Reading[];
  events?: EmergencyEvent[];
  food?: FoodEntry[];
  scans?: ScanEntry[];
  /** every dose the app recorded, so past days show what was taken and what was not */
  doses?: DoseEntry[];
  /** the check-in times and the sleep window the person set */
  checkins?: Checkins;
  patientName?: string;
  profile?: Profile;
  /** how many days back the report covers, counting today */
  periodDays: number;
};

function esc(v: string) {
  return String(v ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function since(days: number): number {
  const d = new Date();
  d.setHours(0, 0, 0, 0);
  d.setDate(d.getDate() - (Math.max(1, days) - 1));
  return d.getTime();
}

/** The printable report: A4, Arabic RTL, only what the user entered. */
/** One line per thing that happened, inside the day it happened in. */
type DayLines = { readings: string[]; food: string[]; drink: string[]; meds: string[] };

function minutesOf(hhmm: string): number {
  const [h, m] = hhmm.split(':').map(Number);
  return (h || 0) * 60 + (m || 0);
}

/** The printable report: A4, Arabic RTL, everything the person recorded, day by day. */
export function buildReportHtml(input: ReportInput): string {
  const {
    meds,
    choices,
    readings = [],
    events = [],
    food = [],
    scans = [],
    doses = [],
    checkins,
    patientName,
    profile,
    periodDays,
  } = input;

  const from = since(periodDays);
  const now = new Date();
  const todayKey = now.toDateString();
  const nowMinutes = now.getHours() * 60 + now.getMinutes();
  const inPeriod = <T extends { at: string }>(list: T[]) => list.filter((x) => Date.parse(x.at) >= from);

  const readingsIn = inPeriod(readings);
  const eventsIn = inPeriod(events);
  const foodIn = inPeriod(food);
  const scansIn = inPeriod(scans);
  const dosesIn = inPeriod(doses);
  const warns = interactionCards(meds);

  /** the day each logged dose belongs to, keyed day|medicine|slot */
  const logIndex = new Map<string, 'taken' | 'skipped'>();
  for (const d of dosesIn) {
    logIndex.set(`${new Date(d.at).toDateString()}|${d.medId}|${d.slot}`, d.status);
  }
  const logDays = new Set(dosesIn.map((d) => new Date(d.at).toDateString()));
  const firstLog = dosesIn.length
    ? dosesIn.map((d) => Date.parse(d.at)).reduce((a, b) => Math.min(a, b), Number.POSITIVE_INFINITY)
    : Number.POSITIVE_INFINITY;

  const name = patientName?.trim() || 'من غير اسم';
  const age = profile?.age?.trim();

  /* ---------------------------------------------------------- day by day */

  const days: Date[] = [];
  const cursor = new Date(from);
  cursor.setHours(0, 0, 0, 0);
  while (cursor.getTime() <= now.getTime() && days.length < 400) {
    days.push(new Date(cursor));
    cursor.setDate(cursor.getDate() + 1);
  }

  const perDay = new Map<string, DayLines>();
  for (const d of days) perDay.set(d.toDateString(), { readings: [], food: [], drink: [], meds: [] });

  for (const r of readingsIn) {
    const key = new Date(r.at).toDateString();
    const line = `${READING_DEFS[kindOf(r)].label}: ${r.value}${r.unit ? ` ${r.unit}` : ''} · ${clockLabel(new Date(r.at))}`;
    perDay.get(key)?.readings.push(line);
  }
  for (const f of foodIn) {
    const key = new Date(f.at).toDateString();
    const slot = f.slot ? `${timeLabel(f.slot)} — ` : '';
    const line = `${slot}${f.text} (${clockLabel(new Date(f.at))})`;
    if (f.kind === 'food') perDay.get(key)?.food.push(line);
    else perDay.get(key)?.drink.push(line);
  }

  /** ✓ taken · ✗ scheduled and not recorded · — nothing recorded that day */
  const doseMark = (med: Med, slot: string, day: Date): string => {
    const key = `${day.toDateString()}|${med.id}|${slot}`;
    const logged = logIndex.get(key);
    if (logged === 'taken') return 'اتاخد ✓';
    if (logged === 'skipped') return 'ما اتخدش ✗';
    const isToday = day.toDateString() === todayKey;
    if (day.getTime() < firstLog) return 'مفيش تسجيل';
    if (isToday && minutesOf(slot) > nowMinutes) return 'لسه';
    if (!isToday && !logDays.has(day.toDateString())) return 'مفيش تسجيل';
    return 'ما اتخدش ✗';
  };

  for (const d of days) {
    const lines = perDay.get(d.toDateString());
    if (!lines) continue;
    for (const m of meds) {
      const times = (m.times || []).filter(Boolean).sort();
      if (!times.length) continue;
      lines.meds.push(`<b>${esc(m.name)}</b>: ${times.map((t) => `${timeLabel(t)} ${doseMark(m, t, d)}`).join(' · ')}`);
    }
  }

  const sleepLine = checkins ? `${timeLabel(checkins.quietStart)} → ${timeLabel(checkins.quietEnd)}` : 'مش متسجل';

  const dayRows = days
    .slice()
    .reverse()
    .map((d) => {
      const lines = perDay.get(d.toDateString())!;
      const cell = (list: string[]) => (list.length ? list.map((l) => `<div>${l}</div>`).join('') : '<span class="none">—</span>');
      return `<tr>
        <td class="day">${esc(weekdayLabel(d))}<br/>${esc(dateLabel(d))}</td>
        <td>${cell(lines.readings)}</td>
        <td>${cell(lines.meds)}</td>
        <td>${cell(lines.food)}</td>
        <td>${cell(lines.drink)}</td>
        <td>${d.toDateString() === todayKey ? sleepLine : sleepLine}</td>
      </tr>`;
    })
    .join('');

  const takenCount = dosesIn.filter((d) => d.status === 'taken').length;
  const skippedCount = dosesIn.filter((d) => d.status === 'skipped').length;
  const foodCount = foodIn.filter((f) => f.kind === 'food').length;
  const drinkCount = foodIn.filter((f) => f.kind === 'drink').length;

  const medsHtml = meds.length
    ? meds
        .map((m) => {
          const choice = choices[m.id];
          const times = (m.times || []).map(timeLabel).join(' · ') || m.when || '—';
          return `<tr><td>${esc(m.name)}</td><td>${esc(times)}</td><td>${choice ? esc(CHOICE_LABEL[choice]) : '—'}</td></tr>`;
        })
        .join('')
    : '<tr><td colspan="3" class="none">مفيش أدوية مسجلة.</td></tr>';

  const scansHtml = scansIn.length
    ? scansIn
        .map((sc) => `<tr><td>${esc(sc.kind === 'scan' ? 'أشعة' : 'تحليل')}</td><td>${esc(sc.type || '—')}</td><td>${esc(sc.text || '—')}</td><td>${esc(dateLabel(new Date(sc.at)))}</td></tr>`)
        .join('')
    : '<tr><td colspan="4" class="none">مفيش أشعة ولا تحاليل مسجلة.</td></tr>';

  const eventsHtml = eventsIn.length
    ? `<ul>${eventsIn
        .map((e) => `<li>${e.kind === 'sos' ? 'ضغط «الحقوني»' : 'قال إنه تعبان'} — ${esc(dateLabel(new Date(e.at)))} ${esc(clockLabel(new Date(e.at)))} (${e.calledAt ? 'اتصل بحد' : 'ما اتصلش'})</li>`)
        .join('')}</ul>`
    : '<p class="none">مفيش أحداث.</p>';

  const warnsHtml = warns.length
    ? `<ul>${warns.map((w) => `<li>${esc(w.text)}</li>`).join('')}</ul>`
    : '<p class="none">مفيش تنبيهات تعارض.</p>';

  return `<!doctype html>
<html lang="ar" dir="rtl"><head><meta charset="utf-8" />
<style>
  @page { size: A4; margin: 12mm 10mm; }
  body { font-family: 'Cairo', 'Segoe UI', Tahoma, sans-serif; color: #16232C; font-size: 11pt; line-height: 1.6; }
  h1 { font-size: 19pt; margin: 0 0 2mm; color: #0F7A55; }
  .sub { color: #5A6B75; font-size: 10pt; margin-bottom: 5mm; }
  h2 { font-size: 12.5pt; color: #0F7A55; margin: 6mm 0 2mm; border-bottom: 1px solid #E3E7E0; padding-bottom: 1mm; }
  table { width: 100%; border-collapse: collapse; }
  th, td { border: 1px solid #E3E7E0; padding: 1.6mm 2mm; text-align: right; vertical-align: top; font-size: 9pt; }
  th { background: #F4F5F0; }
  .day { white-space: nowrap; font-weight: 700; }
  .none { color: #7A878F; }
  ul { margin: 0; padding-inline-start: 6mm; }
  .box { background: #F4F5F0; border-radius: 3mm; padding: 3mm 4mm; margin: 3mm 0; font-size: 10pt; }
  .k { color: #5A6B75; }
  .note { font-size: 9pt; color: #5A6B75; }
</style></head><body>
  <h1>تقرير ${esc(name)}</h1>
  <div class="sub">الفترة: آخر ${periodDays} يوم · من ${esc(dateLabel(new Date(from)))} لـ ${esc(dateLabel(now))} · اتطبع ${esc(dateLabel(now))}</div>
  <div class="box">
    <div><span class="k">الاسم:</span> ${esc(name)}</div>
    ${age ? `<div><span class="k">السن:</span> ${esc(age)}</div>` : ''}
    ${profile?.phone ? `<div><span class="k">الموبايل:</span> ${esc(profile.phone)}</div>` : ''}
    ${profile?.diseases ? `<div><span class="k">الأمراض:</span> ${esc(profile.diseases)}</div>` : ''}
    ${profile?.operations ? `<div><span class="k">العمليات:</span> ${esc(profile.operations)}</div>` : ''}
    ${profile?.notes ? `<div><span class="k">معلومات إضافية:</span> ${esc(profile.notes)}</div>` : ''}
  </div>

  <h2>ملخص الفترة</h2>
  <table><tbody>
    <tr><td class="day">القراءات</td><td>${readingsIn.length}</td><td class="day">جرعات اتاخدت</td><td>${takenCount}</td><td class="day">جرعات ما اتخدتش</td><td>${skippedCount}</td></tr>
    <tr><td class="day">الأكل</td><td>${foodCount}</td><td class="day">الشرب</td><td>${drinkCount}</td><td class="day">أشعة وتحاليل</td><td>${scansIn.length}</td></tr>
    <tr><td class="day">وقت النوم</td><td colspan="5">${esc(sleepLine)} — المواعيد اللي متظبطة في التطبيق</td></tr>
  </tbody></table>

  <h2>يوم بيوم</h2>
  <table>
    <thead><tr><th>اليوم</th><th>القراءات (ضغط · سكر · نبض · أكسجين)</th><th>الأدوية حسب مواعيدها</th><th>الأكل</th><th>الشرب</th><th>النوم</th></tr></thead>
    <tbody>${dayRows}</tbody>
  </table>
  <p class="note">✓ اتاخد · ✗ كان ميعاده ومالوش تسجيل · «مفيش تسجيل» معناها إن اليوم ده ما اتسجلش فيه حاجة في التطبيق.</p>

  <h2>الأدوية ومواعيدها</h2>
  <table><thead><tr><th>الدوا</th><th>المواعيد</th><th>قرار المريض</th></tr></thead><tbody>${medsHtml}</tbody></table>

  <h2>الأشعة والتحاليل</h2>
  <table><thead><tr><th>النوع</th><th>الاسم</th><th>اللي مكتوب</th><th>التاريخ</th></tr></thead><tbody>${scansHtml}</tbody></table>

  <h2>تنبيهات التعارض</h2>
  ${warnsHtml}

  <h2>أحداث «الحقوني» و«أنا تعبان»</h2>
  ${eventsHtml}
</body></html>`;
}

async function renderPdf(input: ReportInput): Promise<string | null> {
  try {
    // eslint-disable-next-line @typescript-eslint/no-var-requires
    const Print = require('expo-print');
    const { uri } = await Print.printToFileAsync({ html: buildReportHtml(input) });
    return uri as string;
  } catch {
    return null;
  }
}

export type ExportResult = 'shared' | 'saved' | 'failed';

/** «إرسال»: hand the PDF to the share sheet so it can go out on WhatsApp. */
export async function shareReport(input: ReportInput): Promise<ExportResult> {
  const uri = await renderPdf(input);
  if (!uri) return 'failed';
  try {
    // eslint-disable-next-line @typescript-eslint/no-var-requires
    const Sharing = require('expo-sharing');
    if (!(await Sharing.isAvailableAsync())) return 'failed';
    await Sharing.shareAsync(uri, { mimeType: 'application/pdf', dialogTitle: 'ابعت التقرير', UTI: 'com.adobe.pdf' });
    return 'shared';
  } catch {
    return 'failed';
  }
}

/** «تحميل»: write the PDF where the phone can keep it, through the system file picker. */
export async function downloadReport(input: ReportInput, fileName: string): Promise<{ ok: boolean; where?: string }> {
  const uri = await renderPdf(input);
  if (!uri) return { ok: false };
  try {
    // expo-file-system 58 moved the file helpers to its legacy entry point; the
    // top-level module no longer has documentDirectory or StorageAccessFramework,
    // so every save threw and the screen said «معرفناش نحفظ الملف»
    // eslint-disable-next-line @typescript-eslint/no-var-requires
    let FileSystem: any;
    try {
      FileSystem = require('expo-file-system/legacy');
    } catch {
      FileSystem = require('expo-file-system');
    }
    if (Platform.OS === 'android' && FileSystem.StorageAccessFramework) {
      const perm = await FileSystem.StorageAccessFramework.requestDirectoryPermissionsAsync();
      if (!perm.granted) return { ok: false };
      const target = await FileSystem.StorageAccessFramework.createFileAsync(perm.directoryUri, fileName, 'application/pdf');
      const base64 = await FileSystem.readAsStringAsync(uri, { encoding: FileSystem.EncodingType.Base64 });
      await FileSystem.writeAsStringAsync(target, base64, { encoding: FileSystem.EncodingType.Base64 });
      return { ok: true, where: 'المجلد اللي اخترته' };
    }
    const dest = `${FileSystem.documentDirectory}${fileName}`;
    await FileSystem.copyAsync({ from: uri, to: dest });
    return { ok: true, where: dest };
  } catch {
    return { ok: false };
  }
}
