/**
 * The sounds the app can play, and where each one came from.
 *
 * Every file here is allowed for commercial use, and the source and licence of
 * each one is written next to it so «عن التطبيق» can show it and so nobody has
 * to guess later. The two recordings are from Wikimedia Commons; the two short
 * tones were generated for this app and are its own work.
 *
 * A section's sound is chosen by the person in the prayer section's settings.
 * The built-in sounds are compiled into the app (res/raw), which is what lets
 * them ring while the app is closed. A file the person picks from his phone is
 * played inside the app; Android only lets a notification ring with a sound
 * that ships inside the APK, and the app says so on the screen.
 */

export type SoundId = 'adhan' | 'bell' | 'chime' | 'soft' | 'alarm';

/** The parts of the app that can have their own sound. */
export type SoundSection = 'islamic' | 'christian' | 'meds' | 'food';

export type SoundDef = {
  id: SoundId;
  label: string;
  /** the file name inside res/raw, which is what a notification channel asks for */
  raw: string;
  /** the same sound rung three times with a short gap, for every alert the app
   *  must not let anyone sleep through (medicine, food, water, «أنا كويس») */
  raw3: string;
  /** the bundled file, for playing it in the app */
  asset: number;
  /** shown in «عن التطبيق» */
  credit: string;
  /** what the sound is for, in one line */
  note: string;
};

/* The requires have to be literal paths, so the bundler can see the files. */
const ASSETS: Record<SoundId, number> = {
  adhan: require('../../assets/sounds/adhan.mp3'),
  bell: require('../../assets/sounds/bell.mp3'),
  chime: require('../../assets/sounds/chime.mp3'),
  soft: require('../../assets/sounds/soft.mp3'),
  alarm: require('../../assets/alarm.mp3'),
};

export const SOUNDS: Record<SoundId, SoundDef> = {
  adhan: {
    id: 'adhan',
    label: 'أذان',
    raw: 'adhan.mp3',
    raw3: 'adhan.mp3',
    asset: ASSETS.adhan,
    credit:
      'الأذان: تسجيل بصوت القارئ Aaqib Azeez، من Wikimedia Commons، برخصة CC0 (ملك عام). https://commons.wikimedia.org/wiki/File:The_Adhan_-_Muslim_Call_to_Prayer_-_Aaqib_Azeez.mp3',
    note: 'أذان كامل، ٨٦ ثانية',
  },
  bell: {
    id: 'bell',
    label: 'جرس كنيسة',
    raw: 'bell.mp3',
    raw3: 'bell3.mp3',
    asset: ASSETS.bell,
    credit:
      'أجراس الكنيسة: تسجيل «Church bells - Leverkusen, 2007» من Wikimedia Commons، ملك عام (Public domain). https://commons.wikimedia.org/wiki/File:Church_bells_-_Leverkusen,_2007.oga',
    note: 'أجراس، ٤٨ ثانية',
  },
  chime: {
    id: 'chime',
    label: 'تنبيه',
    raw: 'chime.mp3',
    raw3: 'chime3.mp3',
    asset: ASSETS.chime,
    credit: 'نغمة «تنبيه»: من عمل التطبيق نفسه، بلا أي حقوق على أحد.',
    note: 'نغمة قصيرة واضحة',
  },
  soft: {
    id: 'soft',
    label: 'نغمة هادية',
    raw: 'soft.mp3',
    raw3: 'soft3.mp3',
    asset: ASSETS.soft,
    credit: 'نغمة «هادية»: من عمل التطبيق نفسه، بلا أي حقوق على أحد.',
    note: 'نغمة أقصر وأهدى',
  },
  alarm: {
    id: 'alarm',
    label: 'جرس المنبّه',
    raw: 'alarm.mp3',
    raw3: 'alarm3.mp3',
    asset: ASSETS.alarm,
    credit: 'جرس المنبّه: من عمل التطبيق نفسه، بلا أي حقوق على أحد.',
    note: 'الجرس الحالي بتاع الدوا',
  },
};

export const SOUND_ORDER: SoundId[] = ['adhan', 'bell', 'chime', 'soft', 'alarm'];

/** Which sounds each section may choose from. */
export const SECTION_SOUNDS: Record<SoundSection, SoundId[]> = {
  islamic: ['adhan', 'bell', 'chime', 'soft'],
  christian: ['bell', 'adhan', 'chime', 'soft'],
  meds: ['alarm', 'chime', 'bell', 'soft'],
  food: ['soft', 'chime', 'alarm', 'bell'],
};

export const SECTION_LABEL: Record<SoundSection, string> = {
  islamic: 'مواقيت الصلاة الإسلامية',
  christian: 'مواقيت الصلاة المسيحية',
  meds: 'الأدوية',
  food: 'الأكل والشرب',
};

export const DEFAULT_SOUNDS: Record<SoundSection, SoundId> = {
  islamic: 'adhan',
  christian: 'bell',
  meds: 'alarm',
  food: 'soft',
};

/** A file the person picked from his own phone. */
export type CustomSound = { uri: string; name: string };

export function soundOf(id: string | undefined, section: SoundSection): SoundDef {
  const fallback = DEFAULT_SOUNDS[section];
  const def = id && (SOUNDS as Record<string, SoundDef>)[id];
  return def ?? SOUNDS[fallback];
}

/** The file a notification channel rings with. Every alert rings three times:
 *  medicine, food, water and the «إنت كويس؟» question. The prayer times keep the
 *  single sound the person chose for them. */
export function alertRaw(id: string | undefined, section: SoundSection): string {
  return soundOf(id, section).raw3;
}

/** The channel id a section's notifications use. A new sound needs a new
 *  channel: Android keeps the sound a channel was created with and never
 *  changes it, so the id carries the sound's name. */
export function channelFor(section: SoundSection, id: string | undefined, quiet: boolean): string {
  const base = section === 'meds' && (!id || id === 'alarm') ? 'meds-alarm' : `anakois-${section}-${soundOf(id, section).id}`;
  // -r3: the three-ring version. Android freezes a channel's sound the first
  // time it is created, so the id has to change whenever the ringing changes.
  return quiet ? `${base}-r3-vib` : `${base}-r3`;
}
