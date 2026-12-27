import { Platform } from 'react-native';
import type { Med, Choice, Reading } from '../data/sample';
import { interactionCards, CHOICE_LABEL, daysLeft } from '../data/sample';
import { clockLabel, dateLabel } from '../dates';
import type { EmergencyEvent } from '../store';

export type ReportInput = {
  meds: Med[];
  choices: Record<string, Choice>;
  readings?: Reading[];
  events?: EmergencyEvent[];
  /** exactly what the user typed; the PDF never invents a name */
  patientName?: string;
};

function esc(v: string) {
  return v
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

/** The printable report: one A4 page, Arabic RTL, only the data the user entered. */
export function reportHtml({ meds, choices, readings, events, patientName }: ReportInput): string {
  const name = (patientName ?? '').trim();
  const title = name ? `تقرير ${esc(name)}` : 'تقرير المريض';
  const madeAt = `${dateLabel()} · ${clockLabel()}`;

  const rows = meds
    .map(
      (m) => `<tr><td>${esc(m.name)}</td><td>${esc(m.when)}</td><td>${m.perDose} x ${m.perDay}</td><td>${m.remaining}</td><td>${daysLeft(m)}</td><td>${m.taken ? 'اتاخد' : 'لسه'}</td></tr>`,
    )
    .join('');

  const read = (readings ?? [])
    .map((r) => `<tr><td>${esc(r.label)}</td><td>${esc(r.value)}${r.unit ? ' ' + esc(r.unit) : ''}</td><td>${esc(r.at)}</td></tr>`)
    .join('');

  const warns = interactionCards(meds)
    .map((c) => {
      const choice = choices[c.medId];
      return `<li>${esc(c.text)} — <strong>${choice ? esc(CHOICE_LABEL[choice]) : 'لسه ما اختارش'}</strong></li>`;
    })
    .join('');

  const eventRows = (events ?? [])
    .slice(-30)
    .reverse()
    .map((e) => {
      const d = new Date(e.at);
      const what = e.kind === 'sos' ? 'ضغط «الحقوني»' : 'قال إنه تعبان';
      return `<tr><td>${esc(what)}</td><td>${esc(dateLabel(d))} · ${esc(clockLabel(d))}</td><td>${e.calledAt ? 'اتصل بحد' : 'ما اتصلش'}</td></tr>`;
    })
    .join('');

  const medsBlock = meds.length
    ? `<table><thead><tr><th>الدوا</th><th>المواعيد</th><th>الجرعة</th><th>فاضل</th><th>أيام</th><th>الحالة</th></tr></thead><tbody>${rows}</tbody></table>`
    : '<p class="none">مفيش أدوية مسجلة.</p>';

  const readBlock = read
    ? `<table><thead><tr><th>القياس</th><th>القيمة</th><th>الوقت</th></tr></thead><tbody>${read}</tbody></table>`
    : '<p class="none">مفيش قراءات مسجلة.</p>';

  return `<!doctype html><html lang="ar" dir="rtl"><head><meta charset="utf-8">
<style>
  @page { size: A4; margin: 18mm 14mm; }
  body { font-family: "Cairo", "Segoe UI", Tahoma, sans-serif; color: #16232C; }
  h1 { font-size: 22px; margin: 0 0 4px; }
  .sub { color: #6B7A80; font-size: 12px; margin-bottom: 18px; }
  h2 { font-size: 15px; color: #0F7A55; margin: 20px 0 8px; }
  table { width: 100%; border-collapse: collapse; font-size: 12px; }
  th, td { border-bottom: 1px solid #E3E7E0; padding: 7px 6px; text-align: right; }
  th { background: #F4F5F0; font-weight: 700; }
  ul { padding-inline-start: 18px; font-size: 12px; }
  .none { font-size: 12px; color: #6B7A80; margin: 6px 0 0; }
  .foot { margin-top: 26px; font-size: 11px; color: #6B7A80; }
</style></head><body>
  <h1>${title}</h1>
  <div class="sub">${esc(madeAt)} · بيانات من التطبيق على الموبايل</div>
  <h2>الأدوية</h2>
  ${medsBlock}
  <h2>القراءات</h2>
  ${readBlock}
  ${warns ? `<h2>تنبيهات التعارض</h2><ul>${warns}</ul>` : ''}
  ${eventRows ? `<h2>أحداث الطوارئ</h2><table><thead><tr><th>الحدث</th><th>الوقت</th><th>المكالمة</th></tr></thead><tbody>${eventRows}</tbody></table>` : ''}
  <div class="foot">التقرير ده ملخص من بيانات المستخدم، ومش تشخيص ولا بديل عن رأي الدكتور.</div>
</body></html>`;
}

/** A short plain-text version of the report: the browser cannot attach a file to WhatsApp. */
export function reportSummary({ meds, choices, readings, events, patientName }: ReportInput): string {
  const name = (patientName ?? '').trim();
  const lines: string[] = [
    name ? `تقرير ${name}` : 'تقرير المريض',
    `${dateLabel()} · ${clockLabel()}`,
    '',
    `الأدوية: ${meds.length}`,
  ];
  for (const m of meds) {
    lines.push(`- ${m.name} · ${m.perDose} × ${m.perDay} · ${m.when}`);
  }
  lines.push(`القراءات: ${(readings ?? []).length}`);
  for (const r of readings ?? []) {
    lines.push(`- ${r.label}: ${r.value}${r.unit ? ' ' + r.unit : ''} · ${r.at}`);
  }
  const warns = interactionCards(meds);
  if (warns.length) {
    lines.push(`تنبيهات تعارض: ${warns.length}`);
    for (const c of warns) {
      const choice = choices[c.medId];
      lines.push(`- ${c.text} (${choice ? CHOICE_LABEL[choice] : 'لسه ما اختارش'})`);
    }
  }
  if ((events ?? []).length) lines.push(`أحداث طوارئ: ${(events ?? []).length}`);
  lines.push('', 'التقرير ده ملخص من بيانات المستخدم، ومش تشخيص ولا بديل عن رأي الدكتور.');
  return lines.join('\n');
}

/**
 * Sends the report to WhatsApp.
 * On a phone the PDF is generated and handed to the share sheet with WhatsApp in the list,
 * because a file cannot be attached to a WhatsApp intent directly. In a browser there is no
 * file to attach, so WhatsApp opens with the text summary.
 */
export async function shareReportToWhatsApp(input: ReportInput): Promise<'shared' | 'opened' | 'failed'> {
  if (Platform.OS === 'web') {
    try {
      if (typeof window === 'undefined') return 'failed';
      const w = window.open(`https://wa.me/?text=${encodeURIComponent(reportSummary(input))}`, '_blank');
      return w ? 'opened' : 'failed';
    } catch {
      return 'failed';
    }
  }
  try {
    const print = require('expo-print');
    const sharing = require('expo-sharing');
    const { uri } = await print.printToFileAsync({ html: reportHtml(input) });
    if (!(await sharing.isAvailableAsync())) return 'failed';
    await sharing.shareAsync(uri, {
      mimeType: 'application/pdf',
      dialogTitle: 'ابعت التقرير على واتساب',
      UTI: 'com.adobe.pdf',
    });
    return 'shared';
  } catch {
    return 'failed';
  }
}

/** Opens the system print/save-as-PDF sheet on a phone, the print dialog in a browser. */
export async function exportReport(input: ReportInput): Promise<'saved' | 'printed' | 'failed'> {
  const html = reportHtml(input);
  if (Platform.OS === 'web') {
    try {
      const w = typeof window !== 'undefined' ? window.open('', '_blank') : null;
      if (!w) return 'failed';
      w.document.write(html);
      w.document.close();
      w.focus();
      w.print();
      return 'printed';
    } catch {
      return 'failed';
    }
  }
  try {
    const print = require('expo-print');
    const sharing = require('expo-sharing');
    const { uri } = await print.printToFileAsync({ html });
    if (await sharing.isAvailableAsync()) {
      await sharing.shareAsync(uri, { mimeType: 'application/pdf', dialogTitle: 'تقرير أنا كويس', UTI: 'com.adobe.pdf' });
    }
    return 'saved';
  } catch {
    return 'failed';
  }
}
