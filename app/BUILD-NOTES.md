# Anakois build notes (EAS)

## Native Android build (working)
- Expo account: anakois (pearly1605sobhy10@gmail.com). EAS project: @anakois/anakois, projectId 3d373fc0-c275-4893-bf2a-eab6947c4d22
- Keystore: created and stored on Expo servers by EAS (SHA-256 8f2c964687f863cf06cfbe464c176b2853abf4514d99f7f9c2e2df99c006910a). Needed for every future update.
- Command: `EAS_NO_VCS=1 eas build -p android --profile preview --non-interactive`
- Successful build: 50c2dd72-bc9a-45e1-be69-c4d7cc66350c -> /workspace/anakois-eas-1.0.0.apk (71 MB, com.anakois.app, versionCode 1, minSdk 24, targetSdk 36)
- Artifact URL: https://expo.dev/artifacts/eas/f55m1UdN7RznJRv5IfESm3NKe7jWASaCMhoMgv7_b50.apk

## Failures hit and the real fixes
1. Bundle JavaScript failed: react-native-svg imports `buffer` -> added dependency `buffer`.
2. Run gradlew failed: `react-native-safe-area-context:compileReleaseKotlin` -> `Unresolved reference 'uiImplementation'` because 5.6.2 is incompatible with RN 0.88. Fixed by `npx expo install --fix` (expo-font 58.0.12, safe-area-context 5.11.1, svg 15.16.0) and removing the invalid `android.edgeToEdgeEnabled` key from app.json.
3. Local Gradle builds of the native project are not viable in this sandbox: every command is capped (~100 s) and background jobs are killed, so :expo-modules-core:compileDebugKotlin never finishes. Use EAS.

## Still not real in this build
- Medicine alarm does not ring when the app is closed: no expo-notifications.
- No local persistence between launches: no storage layer.
- No on-device test has been run from here (no emulator available).

## Access token
EAS access token lives only in /tmp (ephemeral). If lost, create a new one at expo.dev Settings -> Access tokens while signed in, or use the vault login "Expo (anakois)".

## v1.1.0 (storage + scheduled medicine alarm)
- Build 3869a17a-c972-4fdd-915a-fb605d390c86 -> /workspace/anakois-1.1.0-eas.apk (74.6 MB, versionCode 2, versionName 1.1.0, same signing key as 1.0.0)
- Artifact: https://expo.dev/artifacts/eas/Se1Lpp8NvglWqEWXmEiGKfJ8i2Wny3ImK-L4KjsIBR0.apk
- src/store.ts: AsyncStorage blob 'anakois:state:v1' (meds, choices, readings), loaded before first paint.
- src/alarm.ts: daily repeating notifications per med time, Android channel 'meds' importance MAX, sound + vibration, ALARM audio usage; permissions POST_NOTIFICATIONS, SCHEDULE_EXACT_ALARM, RECEIVE_BOOT_COMPLETED, VIBRATE, USE_FULL_SCREEN_INTENT. expo-notifications ships a BOOT_COMPLETED receiver, so alarms are restored after a restart.
- Tapping a notification opens the alarm screen for that medicine (getLastNotificationResponseAsync + response listener).
- Still not a true alarm clock: no full-screen intent on the lockscreen (expo-notifications does not set one for local notifications) and DND bypass needs the user to grant Do Not Disturb access.

## Play materials (priority 1)
- Signed AAB: /workspace/anakois-1.1.0.aab (50.5 MB, versionCode 2, versionName 1.1.0), artifact https://expo.dev/artifacts/eas/CxzvZ2sMpVPAId_ApZT-JZjovch6W4pXwS3ik2euK4o.aab, build 1dfc6a2c-f075-4b9a-970e-6729865519b7
- Upload key SHA-256: 8F:2C:96:46:87:F8:63:CF:06:CF:BE:46:4C:17:6B:28:53:AB:F4:51:4D:99:F7:F9:C2:E2:DF:99:C0:06:91:0A (same as the APK key)
- Privacy policy live: https://anakois.pages.dev/privacy.html (source: play/privacy-policy.html, deployed in site zip v3 with index/manifest/sw/robots/sitemap/icons)
- Assets: play/icon-512.png, play/feature-graphic-1024x500.png, play/screenshots/{welcome,home,follower,report,alarm}.png (804x1429)
- Drafts: play/store-listing.md, play/data-safety.md, play/content-rating.md, play/play-checklist.md
- Screenshots were rendered from the same RN screens via the web build with headless Chrome at 360x640 @3x, not captured on a physical phone.

## v1.2.3 — real full-screen alarm (Notifee)
- Build ba87b152-6850-430c-bbff-97ac2eeaac3a -> /workspace/anakois-1.2.3-eas.apk (74.4 MB, versionCode 6, versionName 1.2.3)
- Artifact: https://expo.dev/artifacts/eas/mF1MQ08-xjK3S__ui4q1V__ZrRKK7E1nNvtz9hYz1E8.apk
- src/alarm.ts uses @notifee/react-native: channel 'meds-alarm' (importance HIGH, sound 'alarm', loopSound, bypassDnd), displayNotification/createTriggerNotification with AndroidCategory.ALARM + fullScreenAction + ongoing + actions «أخدته»/«مش هاخده دلوقتي», daily RepeatFrequency with alarmManager.allowWhileIdle.
- plugins/withAlarm.js: USE_EXACT_ALARM, USE_FULL_SCREEN_INTENT, SCHEDULE_EXACT_ALARM, POST_NOTIFICATIONS, RECEIVE_BOOT_COMPLETED, VIBRATE, WAKE_LOCK, FOREGROUND_SERVICE; MainActivity showWhenLocked + turnScreenOn; copies assets/alarm.wav to res/raw/alarm.wav plus res/raw/keep.xml (tools:keep="@raw/alarm").
- src/components/AlarmSetup.tsx: in-app Arabic sheet with the three permissions (notifications, alarms & reminders, battery optimisation) and a «جرّب المنبّه بعد 10 ثواني» test trigger.
- Back button is blocked on the alarm screen and the setup sheet (BackHandler returns true).
- Gotcha: AGP renames resource paths in the APK (res/raw/alarm.wav becomes res/_f.wav), so verify the .wav by size (255820) and the name "alarm" in resources.arsc, not by path.
- Hermes stores strings as UTF-16LE; check bundle strings with utf-16-le encoding, not plain grep.
- Alarm headline changed from the design literal «وقت دوا المعدة» to «وقت الدوا» at the user's request.

## v1.3.0 — add-medicine screen + PDF report (local only, no account)
- Build cdd0b218-2b43-48a2-b9c1-fb6550467708 -> /workspace/anakois-1.3.0-eas.apk (74.7 MB, versionCode 7, versionName 1.3.0, same key, alarm unchanged from 1.2.3)
- Artifact: https://expo.dev/artifacts/eas/0o6w4R1fBe426u7qeWdSm2NNB5GdOU7UVGDrkQgIPHA.apk
- src/screens/AddMed.tsx: name, perDose, perDay, five preset dose times, pill count stepper, optional camera photo (native only). Saves into the same store, so the alarm reschedules and the interaction card appears automatically.
- src/report/pdf.ts: A4 Arabic RTL report (meds table, readings, interaction warnings + choices). Native: expo-print printToFileAsync + expo-sharing. Web: opens a new window and the print dialog.
- Web app deployed at https://anakois.pages.dev (same codebase via react-native-web, framed phone column on wide screens, GA tag kept, robots Allow + sitemap, noindex kept, privacy page at /privacy).
- Web limits vs the phone app: no alarm when the tab is closed, no lockscreen full-screen alarm, no camera, data lives in that browser's localStorage only (no sync), no back-button handling.
- Account/sync code (src/sync/*, src/screens/SignIn.tsx, docs/account-sync-spec.md) stays on the shelf behind ACCOUNT_ENABLED = false; never reachable in a shipped build.

## v1.3.3 — review fixes (versionCode 10)
- Build 63dc85d6-5f56-46d5-8bae-7f93955a0857 -> /workspace/anakois-1.3.3-eas.apk
- Artifact: https://expo.dev/artifacts/eas/U9NcPfvaCR69hY0ortYxpqpmlsUrHmZd5r90wMMoNXI.apk
- Alarm ids: `daily-med-<medId>-HH-MM` (padded, separated), TEST_ID `med-test`, SNOOZE_PREFIX `med-snooze-`; dismissAlarm cancels those and also scans displayed notifications by data.medId (format independent). scheduleMeds only cancels daily-* so test/snooze survive. Background button presses are queued in AsyncStorage and drained on app start.
- Alarm module adopted from the external 1.4.0 review after reading it; the rest of that rewrite (Setup screen, Reading/Food sheets, medicine edit/delete, dynamic KPIs, portable build script) was not adopted.
- USE_EXACT_ALARM and bare FOREGROUND_SERVICE removed from the manifest plugin (Play compliance); SCHEDULE_EXACT_ALARM + USE_FULL_SCREEN_INTENT kept, and the in-app sheet asks for "Alarms & reminders".
- Fixed: test alarms never deduct pills; real snooze; MedAlarm shows the medicine that rang; check-in buttons persist; readings from state; empty medicine list respected; interactions match by name + Arabic aliases; PDF esc escapes quotes; mock OTP throws outside dev; full-bleed 512 icon; screenshots re-shot 1080x1920.
- Still open: «الحقوني», «سجّل أكل/قراءة», follower «اتصل/ابعت/شوف كل حاجة», report «واتساب» are dead pending product decisions; no daily reset while the app stays open past midnight (needs AppState); GA vs privacy policy contradiction needs the owner's call.
- Verification: `npx tsc --noEmit` clean, bundle exports, manifest inspected in the built APK. No on-device run (no emulator here).

## Unreleased — empty start, medicine edit/delete, honest report, icon set
Owner decision (25 Dec): the app must open empty, a new user must never see the sample patient.
- `src/store.ts`: `defaultState()` now returns empty medicines and readings. `loadState()` falls back to empty lists, never to demo data. New `role` ('patient' | 'follower') and `patientName` fields.
- `src/data/sample.ts`: the seeded patient, medicines, readings and the fake report object are gone. Only types, the interaction table, Arabic counting helpers and the design's static copy remain. `src/sample.ts` (unused duplicate) deleted.
- Patient home: real date and greeting from `src/dates.ts`, no invented name, empty states for medicines, readings and food, no fake 44% progress bar, no fake "next question" time. Tapping a medicine row now opens edit instead of a silent alarm preview.
- `src/screens/AddMed.tsx`: edit mode (same id, updated fields), delete with a confirmation sheet (Modal), both wired in `App.tsx`.
- `src/alarm.ts`: `cancelMedTriggers(medId)` stops one medicine's reminders on delete. `scheduleMeds([])` schedules nothing and cancels the daily ones.
- `App.tsx`: scheduling is gated by role — the follower side calls `scheduleMeds([])` and never asks for alarm permissions; the permission sheet is suppressed there too.
- `src/report/pdf.ts`: the PDF prints only what the user entered. No name means «تقرير المريض»; no readings means «مفيش قراءات مسجلة»; the fixed page counts, KPIs and date range are gone; the generation line is real.
- `src/screens/Report.tsx`: patient-name field (what the PDF prints), real counts instead of fake KPIs, period chips kept with a line saying they do not filter yet.
- Icons: `tools-icons.py` generates the whole set from the welcome screen's logo (green #0F7A55 rounded square, white check). Launcher label stays «أنا كويس» (app.json `name`).
- Verification: `npx tsc --noEmit` clean; browser run on a clean profile (empty screens, edit, delete, empty report); Node harness against the real `src/alarm.ts` (empty list schedules nothing, one medicine schedules one alarm, delete cancels only its own, follower path leaves nothing). No device run.

## 1.4.0 — versionCode 11 (25 December 2026)
- Build `c61e9b8a-c605-4cda-ad71-4113d857409c` -> https://expo.dev/artifacts/eas/KTHsAK6vs6xsKLAHhxnG2XpyxA1pjkl6nSWzOuEGpjg.apk (74,764,426 bytes)
- Verified in the built APK: versionName 1.4.0, versionCode 11, package com.anakois.app, minSdk 24, targetSdk 36, launcher label «أنا كويس» in resources.arsc, launcher icon = green rounded square with the white check (res/sK.webp 192x192), and the new strings (`sos-siren`, «وقف الجرس», «رقم الطوارئ», «جرّب المنبّه», «3 خطوات»).
- Emergency work: `src/screens/Emergency.tsx` (contact, stored on the phone), `src/screens/Sos.tsx` (siren state and calm state), `startSiren`/`stopSiren` in `src/alarm.ts` on their own `sos-siren` channel, `events` in saved state, events section in the report and the PDF, honest subtitles on both buttons.
- Icons generated by `tools-icons.py`: `assets/icon.png` (1024), `assets/adaptive-icon.png` (foreground, 66% safe zone), `assets/android-icon-foreground.png` (512), `assets/android-icon-background.png` (512, #F4F5F0), `assets/android-icon-monochrome.png` (432), `play/icon-512.png` (no alpha), `site/icon-192/512/maskable-512`.
- Web: rebuilt and deployed to https://anakois.pages.dev twice on 25 December (empty-start build, then the emergency build). Live HTML is byte-identical to `site/index.html`.
- Verified: 24 browser checks on a clean profile (empty start, contact sheet, siren screen, unwell screen, delete confirmation, report events, test alarm), a Node harness against the real `src/alarm.ts` (scheduling, delete, follower gate, siren notification), `npx tsc --noEmit` clean.
- Not verified: the siren sound and the lock-screen behaviour on a real phone.

## 1.4.1 — versionCode 12 (25 December 2026)
- Build `1461e10d-2fb2-413d-ad77-ce72323d5088`.
- No invented data anywhere: `followerAlert` (the fixed «الحاج محمود» scenario, timeline, 128/82 reading and offline note) is deleted from `src/data/sample.ts`; the AddMed placeholder is generic; the follower screen is rebuilt from real data (`src/screens/Follower.tsx`) and says «لسه مفيش حاجة من <الاسم>» when nothing is recorded.
- New `src/screens/Name.tsx`: after choosing a role the app asks for the patient's own name, or for the follower, the name of the person being followed plus an optional relationship. Stored in `patientName` / `relation`. A role without a name lands on that screen at start.
- Web rebuilt and deployed to https://anakois.pages.dev (1,190,419 bytes, byte-identical to `site/index.html`).
- Verified: 18 browser checks on a clean profile (patient name flow, follower name + relation, calm empty follower state, follower with real data, role without name), plus a string scan of the bundle: zero occurrences of «الحاج محمود», «أملوديبين», «128/82», «بقاله ساعة», «مستنية النت», «21 ديسمبر». The only remaining drug names are the interaction table's matching keys (omeprazole / clopidogrel), which are never shown as the user's data.

## الحجم: نسخة 1.7.4 (build 22)

الـAPK كان 157 ميجا لأن النسخة كانت شايلة أربع معماريات مع بعض، وفيها مكتبة باركود مش مستخدمة، والأصوات WAV خام.

- `plugins/withArm64Only.js`: `reactNativeArchitectures=arm64-v8a` و `ndk.abiFilters "arm64-v8a"` — يشيل x86 و x86_64 (محاكيات) و armeabi-v7a (32-bit).
- `expo-camera` في `app.json` بـ `barcodeScannerEnabled: false`: يشيل `libbarhopper_v3.so` وموديلات الباركود (~5.5 ميجا). التطبيق مش بيستخدم قراءة باركود، الكاميرا للصور بس.
- الأصوات بقت MP3 (adhan 64k، bell 64k، chime/soft/alarm 96k) بدل WAV. أسماء الملفات الداخلية زي ما هي (`adhan`, `bell`, `chime`, `soft`, `alarm`) فقنوات الإشعارات القديمة على الموبايل بتفضل شغالة، و`SoundResolver` في expo-notifications بيدوّر على الاسم بدون الامتداد.
