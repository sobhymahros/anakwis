/**
 * Design tokens — taken verbatim from the «أنا كويس» design handoff (§1).
 * Nothing here is invented: every value is the value the design used.
 */
export const C = {
  bg: '#F4F5F0',
  card: '#FFFFFF',
  tileBg: '#F7F8F4',
  text: '#16232C',
  sub: '#6B7A80',
  onLight: '#3C4A52',
  green: '#0F7A55',
  greenTint: '#E7F4EC',
  greenTint2: '#E8F4EC',
  red: '#BE2116',
  redTint: '#FBEDEA',
  amber: '#8E5505',
  amberBg: '#FDF4E4',
  amberBorder: '#F0DFB8',
  amberInk: '#6B4708',
  alarm: '#C2410C',
  ledRed: '#DC2626',
  blue: '#2B6A8C',
  blueTint: '#E9F1F6',
  purple: '#6B4E9B',
  purpleTint: '#F3EEF9',
  wa: '#008069',
  divider: '#EDEFEA',
  checkOff: '#C7CFC8',
};

/** Cairo is a variable font (200–900); one family, weights do the work. */
export const FONT = 'Cairo';

export const shadow = {
  card: {
    shadowColor: '#16232C',
    shadowOpacity: 0.06,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 2 },
    elevation: 2,
  },
  green: {
    shadowColor: '#0F7A55',
    shadowOpacity: 0.28,
    shadowRadius: 20,
    shadowOffset: { width: 0, height: 8 },
    elevation: 6,
  },
  red: {
    shadowColor: '#BE2116',
    shadowOpacity: 0.24,
    shadowRadius: 20,
    shadowOffset: { width: 0, height: 8 },
    elevation: 6,
  },
  alarm: {
    shadowColor: '#C2410C',
    shadowOpacity: 0.24,
    shadowRadius: 20,
    shadowOffset: { width: 0, height: 8 },
    elevation: 6,
  },
} as const;

/** Type scale from the handoff. Sizes are the design's, in px. */
export const T = {
  bigButton: 38,
  alarmButton: 30,
  patientName: 26,
  screenTitle: 24,
  cardValue: 22,
  sectionTitle: 20,
  rowName: 19,
  headerSub: 18,
  followerName: 17,
  smallButton: 16,
  label: 15,
  secondary: 14,
  chip: 13.5,
  hint: 12.5,
  unit: 12,
} as const;
