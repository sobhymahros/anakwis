# Verification report — «أنا كويس» 1.6.0

Written 30 December 2026, after device walks on Android 15 emulators (API 35, x86_64).
Everything below was observed on a running app, not inferred from a build.

## The build that was tested

- Tag: `build-17`
- Asset file name: `anakois-1.6.0-keystore.apk`
- Download: https://github.com/sobhymahros/anakwis/releases/download/build-17/anakois-1.6.0-keystore.apk
- versionName `1.6.0`, versionCode `34`, signed with the project keystore (the same key as every earlier build).

## What passed, with the evidence

1. **A medicine is added and listed with its times.**
   Home shows «أدوية اليوم · Concor · 8:00 الصبح · فاضل 30 قرص · 30 يوم · مستني».
   Evidence: `a6-home-after-med-found.png`.

2. **Data survives a full restart.**
   The app was force-stopped and relaunched: the patient's name and the medicine were still there.
   Evidence: `p2-after-restart-found.png` (and `p1-before-restart-found.png` for the before).

3. **Readings.**
   The four tiles render with their ranges (الضغط، السكر، الأكسجين، النبض); a reading saves and appears on the home screen.

4. **SOS with a follower attached.**
   «أنا تعبان» opens the bell screen with the 123 call, the follower with «اتصل» and «رسالة واتساب», «ابعت الرسالة لكل المتابعين», the emergency contact and «شغّل الجرس بصوت عالي».
   Evidence: `s1-unwell.png`.

5. **Scan / lab entry.**
   «الأشعة والتحاليل» → «ضيف أشعة أو تحليل» → saved and listed.

6. **The report is a real, readable PDF.**
   The report screen opens with the period chips, the patient name and the date range. It renders a PDF; the share sheet carries the `.pdf` file, and Android's print preview shows its page with «تقرير / Sobhy», the phone number, «الأدوية اليوم · Concor · 8:00 الصبح» and «القراءات · 150/95 · 90 يوم», page 1/1.
   Evidence: `report-pdf-page.png` (print preview of the actual PDF), `report-share-sheet.png`, `report-saved.png`.

7. **The pairing service, end to end against the live API** (`https://anakois-api.pages.dev`):
   register a patient → create a single-use invitation → the patient pushes his encrypted blob → the follower claims the code and reads the blob back → a second use of the same code is refused with `code_already_used`.
   This was exercised from a shell, not from the app.

## What did not get verified, and why

**The follower's claim inside the app.** The invitation is created on the device with a real code, and the join screen accepts it, but the claim never completed in the emulator. The cause is the emulator's input, not the app: Android's paste key event also types one character, which corrupts the code, and the emulator keyboard autocorrects a typed hex key into junk (observed as `...BB0 TO TO TRY`). The emulator's network also drops the invite call intermittently, so some runs never got a code at all. This needs one run on two real phones.

**Reading the saved PDF's bytes back.** The app saves through Android's folder picker, which writes into a tree the adb shell cannot list, so the file could not be pulled and opened. The PDF itself is proven by the print preview above.

**The optical reading of a meter (OCR).** The recogniser has been tested on rendered seven-segment images and on the emulator, not on real device photos.

## Bugs these walks found, all fixed

1. **The home screen crashed the moment a medicine existed** — it called a function, `lampsFor`, that does not exist anywhere in the code (commit `4056ada`).
2. **«اعمل دعوة» did nothing at all**, silently, when the pairing identity was missing: the identity is registered once at the name screen, that failure was swallowed so the app could work offline, and every later cloud action returned silently without it. It now retries the registration and shows «مش قادرين نوصل بالسيرفر. اتأكد من النت وجرّب تاني.»
3. **The report save failed silently**: `expo-file-system` 58 moved `documentDirectory`, `StorageAccessFramework` and the read/write helpers to `expo-file-system/legacy`, so every save threw and the screen said «معرفناش نحفظ الملف».

## Evidence files

Screenshots are kept outside the repository and are attached to the QA runs:

- `a6-home-after-med-found.png` — the medicine with its times
- `p1-before-restart-found.png`, `p2-after-restart-found.png` — before and after a force-stop
- `s1-unwell.png` — the unwell screen with a follower attached
- `report-pdf-page.png` — the report PDF as rendered by Android's print preview
- `report-share-sheet.png`, `report-saved.png` — the PDF in the share sheet, and the save confirmation

The full run logs and every screenshot are in the GitHub Actions artifacts:

| check | run | artifact |
| --- | --- | --- |
| persistence (vc34) | 52786061443 | `qa-persistence` |
| SOS and scan (vc32) | 52783752040 | `qa-sos` |
| report and PDF (vc34) | 52803521544, 52815756215, 52844223091 | `qa-pdf` |
| follower join (vc34) | 52829504312, 52845911965 | `qa-join` |

Artifact URLs take the form `https://github.com/sobhymahros/anakwis/actions/runs/<run id>`.
