# Verification report — «أنا كويس» 1.7.3

Written 31 December 2026, after device walks on Android emulators (API 35, x86_64).
Everything below was observed on a running app, not inferred from a build.

## The build

- Tag: `build-21`
- Asset file name: `anakois-1.7.3-keystore.apk`
- Download: https://github.com/sobhymahros/anakwis/releases/download/build-21/anakois-1.7.3-keystore.apk
- versionName `1.7.3`, versionCode `38`, signed with the project keystore — the same key as every earlier build, so it installs over 1.6.0 without uninstalling.
- Earlier builds from this work: `build-18` (1.7.0), `build-19` (1.7.1), `build-20` (1.7.2). `build-21` supersedes all of them.

## What this build adds: «مواقيت الصلاة»

An optional section, off until the person turns it on. Two ways to use it:

- **إسلامي** — the five prayers for Cairo, worked out inside the app: the sun's
  declination and the equation of time for that day, the Egyptian General
  Authority of Survey angles (Fajr 19.5°, Isha 17.5°) and the standard Asr
  shadow factor. No API, no key, no network. Every day's times are its own.
- **مسيحي** — the seven fixed hours: باكر ٦:٠٠، التالتة ٩:٠٠، السادسة ١٢:٠٠،
  التاسعة ٣:٠٠، الغروب ٥:٠٠، النوم ٧:٠٠، نصف الليل ٩:٠٠.

Also in it:

- a lamp per prayer, lit at its own time and out on its own when the next one
  arrives — the same idea as the medicine lamp — plus a strip on the home screen
  with the next prayer and how long is left;
- ±30 minutes on every time (2-minute steps), to match a local mosque;
- a sound per section, chosen at setup, with a «اسمع» button that plays it
  before it is saved;
- «اختار ملف من موبايلك» — the phone's own document picker, the file copied into
  the app's folder and played from there, offline;
- a quiet window 23:00–06:00: vibration only, except «الحقوني»;
- «عن التطبيق» — every sound's source and licence.

## What the emulator confirmed

Walk `qa-prayers` (workflow `qa-modes.yml`, mode `prayers`), fresh install of the
release APK, on API 35:

1. The section arrives **switched off**, its screen saying «قسم اختياري · مقفول»,
   with the on/off switch and the إسلامي/مسيحي choice.
2. Turning it on lists all five Islamic prayers with the day's times
   (`الفجر 3:18 الصبح` … `العشاء 4:28 بعد الظهر` on an emulator set to UTC — the
   same instants that read 5:18 … 6:28 on a phone set to Cairo).
3. The lamp of the prayer whose time has arrived is the lit one and carries
   «دلوقتي»; the ones already past are grey.
4. Switching to مسيحي lists the seven hours: 6:00 / 9:00 / 12:00 / 15:00 / 17:00 /
   19:00 / 21:00.
5. The sounds sheet opens with «جرس كنيسة», «اسمع» and «اختار ملف من موبايلك».
6. Back on the home screen the prayer strip shows the next prayer, the time left
   («بعد 1 ساعة و13 دقيقة») and a lamp for each of the seven.
7. The alarms really are on Android: `dumpsys alarm` carries 210 mentions of
   `com.anakois.app` after the section is turned on (the prayer alarms, plus the
   medicine, food, water and check-in alarms the app already had).

## The times themselves

The calculation was checked against an independent implementation (aladhan.com,
method 5 — the same Egyptian authority) for six dates across the year, including
two inside Egyptian summer time:

| date | worst difference |
| --- | --- |
| 31 Dec 2026 | +1 minute (العصر) |
| 1 Jan 2027 | 0 |
| 15 Mar 2027 | +1 minute (العصر) |
| 21 Jun 2027 | 0 |
| 15 Sep 2027 | −1 minute (العصر) |
| 21 Dec 2027 | 0 |

Nothing else in the app was touched: the medicine alarm, the check-ins, the food
and water reminders, the readings, the report and the pairing all keep their own
paths. The medicine channel is still `meds-alarm` with `alarm.wav` unless someone
picks another sound.

## Sound sources and licences

Every sound in the app is allowed for commercial use. «عن التطبيق» shows the same
text to the person using the phone.

| sound | source | licence |
| --- | --- | --- |
| أذان | «The Adhan — Muslim Call to Prayer — Aaqib Azeez», Wikimedia Commons | CC0 (public domain dedication) |
| جرس كنيسة | «Church bells — Leverkusen, 2007», Wikimedia Commons | Public domain |
| تنبيه (الأدوية) | generated for this app | the app's own work |
| نغمة هادية (الأكل والشرب) | generated for this app | the app's own work |
| جرس المنبّه | the app's existing alarm sound | the app's own work |

The two recordings were re-encoded to mono 22.05 kHz WAV and shipped in `res/raw`,
which is what Android needs to ring a notification while the app is closed.

## What could not be verified without his phone

1. **A real notification ringing with the adhan at the exact minute.** The alarms
   are scheduled and counted on the emulator, but the emulator runs with `-noaudio`
   and a frozen clock, so the ring itself is unproven. It needs one prayer time on
   his phone.
2. **Picking a file from his own storage.** The picker is the Android document
   chooser; the emulator has no music on it. The copy-into-the-app step and the
   playback of that file need one try on his phone.
3. **The quiet window vibrating.** Same reason: no audio, no vibration on the
   emulator.
4. **Sound with the app closed.** The channel and its raw sound are in the APK
   (checked in the built file: `adhan`, `bell`, `chime`, `soft`, `alarm` are all in
   `resources.arsc`, with the WAVs under `res/`), but hearing it with the app killed
   is a phone check.

## Two limits, stated plainly

1. **A file picked from the phone rings only while the app is open.** Android only
   lets a notification ring with a sound that ships inside the APK. The notification
   while the app is closed therefore rings with the built-in sound of that section.
   The app says this on the prayer screen itself.
2. **The medicine alarm keeps its own loud sound and is not silenced in the quiet
   window.** The quiet window covers the prayer times and the food and water
   reminders. A missed dose is a health risk, so the medicine alarm was left exactly
   as it was in 1.6.0 unless he asks otherwise.

## Evidence

- QA run: https://github.com/sobhymahros/anakwis/actions/runs/52934795578 (artifact `qa-prayers`)
- Build run: https://github.com/sobhymahros/anakwis/actions/runs/52932676873
- Screenshots: `pr1-home`, `pr2-prayers-off`, `pr3-islamic`, `pr4-christian`, `pr5-sounds`, `pr6-home-strip`
