#!/usr/bin/env python3
"""Walks the app on a booted emulator as a first-time user and screenshots every
screen it reaches. Taps are found by visible text, not pixel coordinates."""
import re
import subprocess
import sys
import time
import xml.etree.ElementTree as ET

LOG = []


def adb(*args, timeout=120):
    r = subprocess.run(["adb"] + list(args), capture_output=True, text=True, timeout=timeout)
    return r.stdout


def shot(name):
    with open(f"{name}.png", "wb") as f:
        subprocess.run(["adb", "exec-out", "screencap", "-p"], stdout=f, timeout=120)
    print(f"[shot] {name}")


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
        t = ((n.get("text") or "") + " " + (n.get("content-desc") or "")).strip()
        m = re.match(r"\[(\d+),(\d+)\]\[(\d+),(\d+)\]", n.get("bounds") or "")
        if m and t:
            x1, y1, x2, y2 = map(int, m.groups())
            out.append({"text": t, "cx": (x1 + x2) // 2, "cy": (y1 + y2) // 2, "cls": n.get("class")})
    return out


def hide_keyboard():
    adb("shell", "input", "keyevent", "4")
    time.sleep(0.8)


def tap_text(needle, wait=1.6, dismiss=True):
    """Find something by its text and tap it.

    Scrolls to the top first, then walks down a screen at a time, so a button
    that sits below the fold is found the way a person would find it.
    """
    if dismiss:
        hide_keyboard()
    for _ in range(3):
        adb("shell", "input", "swipe", "160", "250", "160", "520", "250")
        time.sleep(0.5)
    for attempt in range(6):
        for n in nodes(dump()):
            if needle in n["text"]:
                print(f"[tap] {needle!r} -> {n['text']!r} at {n['cx']},{n['cy']}")
                LOG.append(("tap", needle, n["text"]))
                adb("shell", "input", "tap", str(n["cx"]), str(n["cy"]))
                time.sleep(wait)
                return True
        adb("shell", "input", "swipe", "160", "500", "160", "280", "300")
        time.sleep(0.9)
    print(f"[MISS] {needle!r}")
    LOG.append(("miss", needle, ""))
    return False


def type_into_first_field(value):
    f = next((n for n in nodes(dump()) if "EditText" in (n["cls"] or "")), None)
    if not f:
        print("[MISS] no text field")
        return False
    adb("shell", "input", "tap", str(f["cx"]), str(f["cy"]))
    time.sleep(0.6)
    adb("shell", "input", "text", value)
    time.sleep(0.8)
    return True



def swipe_up(times=1):
    """The screens are taller than the screen; scroll before looking below the fold.
    The keyboard must be down first, or the swipes land on it instead of the form."""
    hide_keyboard()
    for _ in range(times):
        adb("shell", "input", "swipe", "160", "500", "160", "250", "300")
        time.sleep(1.0)


def main():
    shot("01-welcome")

    tap_text("ده ليا أنا", dismiss=False)
    shot("02-name")
    type_into_first_field("Sobhy")
    shot("03-name-typed")
    tap_text("كمّل")
    time.sleep(2)
    shot("04-emergency-step")

    # fill the first-run emergency number, then land on home
    type_into_first_field("Mona")
    hide_keyboard()
    fields = [n for n in nodes(dump()) if "EditText" in (n["cls"] or "")]
    if len(fields) >= 2:
        adb("shell", "input", "tap", str(fields[1]["cx"]), str(fields[1]["cy"]))
        time.sleep(0.6)
        adb("shell", "input", "text", "01000000000")
        time.sleep(0.8)
    shot("05-emergency-filled")
    tap_text("احفظ الرقم")
    time.sleep(1.8)
    shot("06-home")

    tap_text("أنا كويس", dismiss=False)
    shot("07-after-checkin")

    tap_text("أنا تعبان", dismiss=False)
    time.sleep(1.2)
    shot("08-unwell-with-contact")
    tap_text("رجعت كويس")
    time.sleep(1.2)

    tap_text("الحقوني", dismiss=False)
    time.sleep(1.2)
    shot("09-sos-with-contact")
    # the back gesture is blocked on this screen by design; its own button is the way out
    tap_text("وقف الجرس")
    time.sleep(1.5)
    shot("10-home-again")

    swipe_up(2)
    shot("10b-home-scrolled")
    tap_text("ضيف أول دوا", dismiss=False)
    shot("11-add-med-form")
    type_into_first_field("Aspirin")
    shot("12-add-med-typed")
    # the add-medicine form is taller than the screen; the save button is at the bottom
    shot("12b-add-med-bottom")
    tap_text("احفظ الدوا")
    time.sleep(2.5)
    shot("13-after-saving-med")

    # the alarm permission sheet is meant to appear here, on the first saved medicine
    tap_text("وهبطه بعدين")
    time.sleep(1.2)

    swipe_up(1)
    tap_text("سجّل أكل أو شرب")
    shot("14-food-sheet")
    tap_text("إلغاء")
    time.sleep(1.0)

    swipe_up(2)
    tap_text("تقرير")
    shot("15-report")
    tap_text("معاينة التقرير")
    shot("16-report-preview")
    adb("shell", "input", "keyevent", "4")
    time.sleep(1.2)
    adb("shell", "input", "keyevent", "4")
    time.sleep(1.5)

    shot("17-home-tiles")

    with open("logcat.txt", "w") as f:
        f.write(adb("logcat", "-d"))
    with open("walk-log.txt", "w") as f:
        for row in LOG:
            f.write(" ".join(str(x) for x in row) + "\n")
    print("DONE")
    return 0


if __name__ == "__main__":
    sys.exit(main())
