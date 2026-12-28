#!/usr/bin/env python3
"""Walks the app on a booted emulator, screenshotting each screen.

Finds things to tap by their visible Arabic text through uiautomator, so it
does not depend on pixel coordinates.
"""
import re
import subprocess
import sys
import time
import xml.etree.ElementTree as ET

SHOTS = []


def adb(*args, timeout=120):
    r = subprocess.run(["adb"] + list(args), capture_output=True, text=True, timeout=timeout)
    return r.stdout


def shot(name):
    path = f"{name}.png"
    with open(path, "wb") as f:
        subprocess.run(["adb", "exec-out", "screencap", "-p"], stdout=f, timeout=120)
    SHOTS.append(path)
    print(f"[shot] {path}")


def dump():
    adb("shell", "uiautomator", "dump", "/sdcard/ui.xml")
    return adb("shell", "cat", "/sdcard/ui.xml")


def nodes(xml):
    try:
        root = ET.fromstring(xml)
    except Exception:
        return []
    out = []
    for n in root.iter("node"):
        t = (n.get("text") or "") + " " + (n.get("content-desc") or "")
        b = n.get("bounds") or ""
        m = re.match(r"\[(\d+),(\d+)\]\[(\d+),(\d+)\]", b)
        if m and t.strip():
            x1, y1, x2, y2 = map(int, m.groups())
            out.append({"text": t.strip(), "cx": (x1 + x2) // 2, "cy": (y1 + y2) // 2,
                        "cls": n.get("class")})
    return out


def tap_text(needle, wait=1.5, exact=False):
    for _ in range(3):
        for n in nodes(dump()):
            hit = (n["text"] == needle) if exact else (needle in n["text"])
            if hit:
                print(f"[tap] {needle!r} -> {n['text']!r} at {n['cx']},{n['cy']}")
                adb("shell", "input", "tap", str(n["cx"]), str(n["cy"]))
                time.sleep(wait)
                return True
        time.sleep(1.0)
    print(f"[miss] could not find {needle!r}")
    return False


def main():
    adb("shell", "wm", "size")
    shot("01-welcome")

    tap_text("ده ليا أنا")
    time.sleep(1.0)
    shot("02-name")

    field = next((n for n in nodes(dump()) if "EditText" in (n["cls"] or "")), None)
    if field:
        adb("shell", "input", "tap", str(field["cx"]), str(field["cy"]))
        time.sleep(0.8)
        adb("shell", "input", "text", "Sobhy")
        time.sleep(1.0)
    shot("03-name-typed")
    # the keyboard covers the button: put it away before looking for it
    adb("shell", "input", "keyevent", "4")
    time.sleep(1.2)
    tap_text("كمّل")
    time.sleep(2.0)
    shot("04-home")

    tap_text("أنا كويس")
    shot("05-after-checkin")
    tap_text("الحقوني")
    time.sleep(1.0)
    shot("06-sos")
    adb("shell", "input", "keyevent", "4")
    time.sleep(1.5)

    tap_text("أنا تعبان")
    time.sleep(1.0)
    shot("07-unwell")
    adb("shell", "input", "keyevent", "4")
    time.sleep(1.5)

    tap_text("تقرير")
    time.sleep(1.5)
    shot("08-report")
    adb("shell", "input", "keyevent", "4")
    time.sleep(1.5)

    tap_text("التحاليل")
    time.sleep(1.0)
    shot("09-labs")
    adb("shell", "input", "keyevent", "4")
    time.sleep(1.5)

    tap_text("ضيف أول دوا")
    time.sleep(1.5)
    shot("10-add-med")
    adb("shell", "input", "keyevent", "4")
    time.sleep(1.5)

    tap_text("سجّل قراءة")
    time.sleep(1.0)
    shot("11-reading-sheet")
    adb("shell", "input", "keyevent", "4")
    time.sleep(1.0)

    tap_text("سجّل أكل أو شرب")
    time.sleep(1.0)
    shot("12-food-sheet")
    adb("shell", "input", "keyevent", "4")
    time.sleep(1.0)

    tap_text("جرّب المنبّه")
    time.sleep(1.5)
    shot("13-test-alarm")

    with open("logcat.txt", "w") as f:
        f.write(adb("logcat", "-d"))

    print("SHOTS:", SHOTS)
    return 0


if __name__ == "__main__":
    sys.exit(main())
