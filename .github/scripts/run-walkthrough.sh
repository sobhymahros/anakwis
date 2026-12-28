#!/usr/bin/env bash
# Runs inside the emulator job once the emulator is booted.
set -x
APK=$(find apk -name '*.apk' | head -1)
echo "APK=$APK"
adb install -r "$APK"
adb shell am start -W -n com.anakois.app/.MainActivity
sleep 8
python3 .github/scripts/walkthrough.py || true
ls -la ./*.png || true
