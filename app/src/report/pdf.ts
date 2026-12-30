import { Platform } from 'react-native';
import type { Med, Choice, Reading } from '../data/sample';
import { interactionCards, CHOICE_LABEL } from '../data/sample';
import { clockLabel, dateLabel } from '../dates';
import { READING_DEFS, kindOf } from '../data/readings';
import { timeLabel } from '../alarm-time';
import type { EmergencyEvent, FoodEntry, Profile, ScanEntry } from '../store';

export type ReportInput = {
  meds: Med[];
  choices: Record<string, Choice>;
  readings?: Reading[];
  events?: EmergencyEvent[];
  food?: FoodEntry[];
  scans?: ScanEntry[];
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
export function buildReportHtml(input: ReportInput): string {
  const { meds, choices, readings = [], events = [], food = [], scans = [], patientName, profile, periodDays } = input;
  const from = since(periodDays);
  const inPeriod = <T extends { at: string }>(list: T[]) => list.filter((x) => Date.parse(x.at) >= from);
  const readingsIn = inPeriod(readings);
  const eventsIn = inPeriod(events);
  const foodIn = inPeriod(food);
  const scansIn = inPeriod(scans);
  const warns = interactionCards(meds);

  const name = patientName?.trim() || 'من غير اسم';
  const age = profile?.age?.trim();

  const medsHtml = meds.length
    ? meds
        .map((m) => {
          const choice = choices[m.id];
          const times = (m.times || []).map(timeLabel).join(' · ') || m.when || '—';
          return `<tr><td>${esc(m.name)}</td><td>${esc(times)}</td><td>${choice ? esc(CHOICE_LABEL[choice]) : '—'}</td></tr>`;
        })
        .join('')
    : '<tr><td colspan="3" class="none">مفيش أدوية مسجلة.</td></tr>';

  const readingsHtml = readingsIn.length
    ? readingsIn
        .map((r) => {
          const kind = kindOf(r);
          return `<tr><td>${esc(READING_DEFS[kind].label)}</td><td>${esc(r.value)} ${esc(r.unit || '')}</td><td>${esc(dateLabel(new Date(r.at)))} ${esc(clockLabel(new Date(r.at)))}</td></tr>`;
        })
        .join('')
    : '<tr><td colspan="3" class="none">مفيش قراءات مسجلة.</td></tr>';

  const scansHtml = scansIn.length
    ? scansIn
        .map((sc) => `<tr><td>${esc(sc.kind === 'scan' ? 'أشعة' : 'تحليل')}</td><td>${esc(sc.type || '—')}</td><td>${esc(sc.text || '—')}</td></tr>`)
        .join('')
    : '<tr><td colspan="3" class="none">مفيش أشعة ولا تحاليل مسجلة.</td></tr>';

  const eventsHtml = eventsIn.length
    ? `<ul>${eventsIn
        .map((e) => `<li>${e.kind === 'sos' ? 'ضغط «الحقوني»' : 'قال إنه تعبان'} — ${esc(dateLabel(new Date(e.at)))} ${esc(clockLabel(new Date(e.at)))} (${e.calledAt ? 'اتصل بحد' : 'ما اتصلش'})</li>`)
        .join('')}</ul>`
    : '<p class="none">مفيش أحداث.</p>';

  const foodHtml = foodIn.length
    ? `<ul>${foodIn
        .slice(-40)
        .map((f) => `<li>${f.kind === 'food' ? 'أكل' : 'شرب'}: ${esc(f.text)} — ${esc(dateLabel(new Date(f.at)))} ${esc(clockLabel(new Date(f.at)))}</li>`)
        .join('')}</ul>`
    : '<p class="none">مفيش تسجيل.</p>';

  const warnsHtml = warns.length
    ? `<ul>${warns.map((w) => `<li>${esc(w.text)}</li>`).join('')}</ul>`
    : '<p class="none">مفيش تنبيهات تعارض.</p>';

  return `<!doctype html>
<html lang="ar" dir="rtl"><head><meta charset="utf-8" />
<style>
  @page { size: A4; margin: 16mm 14mm; }
  body { font-family: 'Cairo', 'Segoe UI', Tahoma, sans-serif; color: #16232C; font-size: 12pt; line-height: 1.7; }
  h1 { font-size: 20pt; margin: 0 0 2mm; color: #0F7A55; }
  .sub { color: #5A6B75; font-size: 10.5pt; margin-bottom: 6mm; }
  h2 { font-size: 13pt; color: #0F7A55; margin: 7mm 0 2mm; border-bottom: 1px solid #E3E7E0; padding-bottom: 1mm; }
  table { width: 100%; border-collapse: collapse; }
  th, td { border: 1px solid #E3E7E0; padding: 2mm 2.5mm; text-align: right; vertical-align: top; font-size: 10.5pt; }
  th { background: #F4F5F0; }
  .none { color: #7A878F; }
  ul { margin: 0; padding-inline-start: 6mm; }
  .box { background: #F4F5F0; border-radius: 3mm; padding: 3mm 4mm; margin: 3mm 0; font-size: 10.5pt; }
  .k { color: #5A6B75; }
</style></head><body>
  <h1>تقرير ${esc(name)}</h1>
  <div class="sub">الفترة: آخر ${periodDays} يوم · ${esc(dateLabel(new Date()))}</div>
  <div class="box">
    <div><span class="k">الاسم:</span> ${esc(name)}</div>
    ${age ? `<div><span class="k">السن:</span> ${esc(age)}</div>` : ''}
    ${profile?.phone ? `<div><span class="k">الموبايل:</span> ${esc(profile.phone)}</div>` : ''}
    ${profile?.diseases ? `<div><span class="k">الأمراض:</span> ${esc(profile.diseases)}</div>` : ''}
    ${profile?.operations ? `<div><span class="k">العمليات:</span> ${esc(profile.operations)}</div>` : ''}
    ${profile?.notes ? `<div><span class="k">معلومات إضافية:</span> ${esc(profile.notes)}</div>` : ''}
  </div>

  <h2>الأدوية ومواعيدها</h2>
  <table><thead><tr><th>الدوا</th><th>المواعيد</th><th>قرار المريض</th></tr></thead><tbody>${medsHtml}</tbody></table>

  <h2>الأشعة والتحاليل</h2>
  <table><thead><tr><th>النوع</th><th>الاسم</th><th>اللي مكتوب</th></tr></thead><tbody>${scansHtml}</tbody></table>

  <h2>القراءات</h2>
  <table><thead><tr><th>القراءة</th><th>القيمة</th><th>الوقت</th></tr></thead><tbody>${readingsHtml}</tbody></table>

  <h2>تنبيهات التعارض</h2>
  ${warnsHtml}

  <h2>أحداث «الحقوني» و«أنا تعبان»</h2>
  ${eventsHtml}

  <h2>الأكل والشرب</h2>
  ${foodHtml}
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
