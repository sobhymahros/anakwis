#!/usr/bin/env bash
# Runs inside the emulator job once the emulator is booted.
set -x
mkdir -p qa
APK_URL="https://github.com/sobhymahros/anakwis/releases/download/build-10/anakois-1.6.0-keystore.apk"
curl -sSL --retry 3 -o qa/anakois-1.5.5.apk "$APK_URL"
ls -l qa/anakois-1.5.5.apk
sha256sum qa/anakois-1.5.5.apk
adb install -r qa/anakois-1.5.5.apk
adb shell settings put global window_animation_scale 0
adb shell settings put global transition_animation_scale 0
adb shell settings put global animator_duration_scale 0
adb shell svc power stayon true
adb shell input keyevent 82 || true
python3 .github/scripts/qa_walk.py 2>&1 | tee qa/console.txt || true
adb logcat -d > qa/logcat.txt || true
adb shell dumpsys package com.anakois.app > qa/package.txt || true
ls -la qa || true
