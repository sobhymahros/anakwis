/**
 * Arabic date and time labels, computed from the device clock.
 * Nothing here is sample content: every value comes from a real Date.
 */

const DAYS = ['الأحد', 'الاثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت'];
const MONTHS = [
  'يناير',
  'فبراير',
  'مارس',
  'أبريل',
  'مايو',
  'يونيو',
  'يوليو',
  'أغسطس',
  'سبتمبر',
  'أكتوبر',
  'نوفمبر',
  'ديسمبر',
];

/** «الخميس 25 ديسمبر» */
export function todayLabel(d: Date = new Date()): string {
  return `${DAYS[d.getDay()]} ${d.getDate()} ${MONTHS[d.getMonth()]}`;
}

/** «الخميس» */
export function weekdayLabel(d: Date): string {
  return DAYS[d.getDay()];
}

/** «25 ديسمبر 2026» */
export function dateLabel(d: Date = new Date()): string {
  return `${d.getDate()} ${MONTHS[d.getMonth()]} ${d.getFullYear()}`;
}

/** «10:07 الصبح» — Western digits, Egyptian day parts. */
export function clockLabel(d: Date = new Date()): string {
  const h24 = d.getHours();
  const m = String(d.getMinutes()).padStart(2, '0');
  let h = h24 % 12;
  if (h === 0) h = 12;
  const part = h24 < 12 ? 'الصبح' : h24 < 17 ? 'بعد الظهر' : 'بالليل';
  return `${h}:${m} ${part}`;
}

/** «صباح الخير» before noon, «مساء الخير» after. */
export function greetingLabel(d: Date = new Date()): string {
  return d.getHours() < 12 ? 'صباح الخير' : 'مساء الخير';
}
