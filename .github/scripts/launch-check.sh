#!/usr/bin/env bash
# Runs inside the Android emulator job, with the emulator already booted.
# Installs the APK, launches it, waits, and reports whether the process survived.
set -x

APK=$(find apk -name '*.apk' | head -1)
echo "APK=$APK"
if [ -z "$APK" ]; then echo "RESULT: no APK found"; exit 1; fi

adb install -r "$APK" || { echo "RESULT: install failed"; exit 1; }
adb logcat -c
adb shell am start -W -n com.anakois.app/.MainActivity
sleep 30

PID=$(adb shell pidof com.anakois.app | tr -d '\r')
if [ -z "$PID" ]; then
  echo "RESULT: PROCESS IS NOT RUNNING - the app died"
else
  echo "RESULT: process alive after 30s, pid $PID"
fi

echo "=== activity on top ==="
adb shell dumpsys activity activities | grep -E "mResumedActivity|topResumedActivity" | head -3

echo "=== crash log ==="
adb logcat -d | grep -E "FATAL EXCEPTION|AndroidRuntime|libc.*Fatal|ANR in com.anakois" | head -60

adb exec-out screencap -p > screen.png || true
ls -la screen.png

if [ -z "$PID" ]; then exit 1; fi
