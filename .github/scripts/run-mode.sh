#!/usr/bin/env bash
# Runs inside the emulator job: one check, one fresh install, its own evidence.
set -x
MODE="${MODE:-persistence}"
APK="${APK:-qa/app.apk}"
mkdir -p qa
adb install -r "$APK"
adb shell settings put global window_animation_scale 0
adb shell settings put global transition_animation_scale 0
adb shell settings put global animator_duration_scale 0
adb shell svc power stayon true
adb shell input keyevent 82 || true
# the emulator keyboard autocorrects what the walk types (a hex key came back as
# "...BB0 TO TO TRY"), so turn the IMEs off; input text injects without one
for ime in $(adb shell ime list -s 2>/dev/null | tr -d '\r'); do adb shell ime disable "$ime" || true; done
adb shell ime list -s > "qa/imes-$MODE.txt" 2>&1 || true
# the app is not debuggable in the release build; granting here keeps the system
# prompt out of the walk, and pm clear inside the walk re-grants after wiping
adb shell pm grant com.anakois.app android.permission.POST_NOTIFICATIONS || true
adb shell pm grant com.anakois.app android.permission.CAMERA || true
adb shell appops set com.anakois.app SCHEDULE_EXACT_ALARM allow || true
# can the emulator reach the internet at all? the invite call needs it
# ICMP from adb shell is often blocked, so ping proves nothing either way:
# check a real TCP/HTTP round trip from inside the emulator instead
adb shell ping -c 1 -W 3 1.1.1.1 > "qa/net-$MODE.txt" 2>&1 || true
adb shell "toybox wget -q -O /dev/null https://anakois-api.pages.dev/api/health; echo wget_health_exit=$?" >> "qa/net-$MODE.txt" 2>&1 || true
adb shell "toybox wget -q -O - https://anakois-api.pages.dev/api/health | head -c 200; echo; echo wget_body_exit=$?" >> "qa/net-$MODE.txt" 2>&1 || true
adb shell getprop | grep -i dns >> "qa/net-$MODE.txt" 2>&1 || true
MODE="$MODE" python3 .github/scripts/walk_modes.py 2>&1 | tee "qa/console-$MODE.txt" || true
adb logcat -d > "qa/logcat-$MODE.txt" || true
adb shell ls -l /sdcard/Download > "qa/downloads-$MODE.txt" 2>&1 || true
adb shell ls -R /sdcard/Download > "qa/downloads-tree-$MODE.txt" 2>&1 || true
adb shell content query --uri content://media/external/downloads --projection _display_name:_data >> "qa/pdfs-$MODE.txt" 2>&1 || true
adb shell content query --uri content://media/external/file --projection _display_name:_data >> "qa/pdfs-$MODE.txt" 2>&1 || true
adb shell content query --uri content://media/external/file --projection _display_name:_data 2>/dev/null | grep -i pdf >> "qa/pdfs-$MODE.txt" 2>&1 || true
adb shell find /sdcard/Download -name "*.pdf" >> "qa/pdfs-$MODE.txt" 2>&1 || true
# the folder picker can create the folder outside Download, so search the whole card
adb shell find /sdcard -name "*.pdf" 2>/dev/null >> "qa/pdfs-$MODE.txt" || true
for f in $(adb shell find /sdcard -name "*.pdf" 2>/dev/null | tr -d '\r'); do
  adb pull "$f" "qa/$(basename "$f")" || true
done
adb shell run-as com.anakois.app sh -c 'find . -name "*.pdf"' > "qa/apppdf-$MODE.txt" 2>&1 || true
ls -la qa || true
