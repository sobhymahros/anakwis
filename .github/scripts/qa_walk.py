#!/usr/bin/env python3
"""Walks the published 1.5.5 APK the way a real user would, on a booted emulator.

Every step screenshots the screen and writes the full visible text to the log, so a
missing control is recorded as a finding rather than a silent miss. Nothing is fixed
or sent from here; this only observes.
"""
import os
import re
import subprocess
import sys
import time
import xml.etree.ElementTree as ET

PKG = "com.anakois.app"
ACT = ".MainActivity"
OUT = "qa"
LOG = []


def adb(*args, timeout=180):
    try:
        r = subprocess.run(["adb"] + list(args), capture_output=True, text=True, timeout=timeout)
        return r.stdout
    except subprocess.TimeoutExpired:
        return ""


def log(msg):
    print(msg, flush=True)
    LOG.append(msg)


def shot(name):
    path = os.path.join(OUT, f"{name}.png")
    with open(path, "wb") as f:
        subprocess.run(["adb", "exec-out", "screencap", "-p"], stdout=f, timeout=120)
    log(f"[shot] {name}")


def nodes():
    adb("shell", "uiautomator", "dump", "/sdcard/ui.xml", timeout=90)
    xml = adb("shell", "cat", "/sdcard/ui.xml", timeout=60)
    try:
        root = ET.fromstring(xml)
    except Exception:
        return []
    out = []
    for n in root.iter("node"):
        m = re.match(r"\[(\d+),(\d+)\]\[(\d+),(\d+)\]", n.get("bounds") or "")
        if not m:
            continue
        x1, y1, x2, y2 = map(int, m.groups())
        out.append({
            "text": (n.get("text") or "").strip(),
            "desc": (n.get("content-desc") or "").strip(),
            "cls": n.get("class") or "",
            "clickable": n.get("clickable") == "true",
            "enabled": n.get("enabled") == "true",
            "cx": (x1 + x2) // 2, "cy": (y1 + y2) // 2,
            "w": x2 - x1, "h": y2 - y1,
        })
    return out


def label(n):
    return (n["text"] + " " + n["desc"]).strip()


def screen_texts():
    return [label(n) for n in nodes() if label(n)]


def find(needle, exact=False):
    for n in nodes():
        t = label(n)
        if not t:
            continue
        if (t == needle) if exact else (needle in t):
            return n
    return None


def tap_node(n, wait=1.4):
    adb("shell", "input", "tap", str(n["cx"]), str(n["cy"]))
    time.sleep(wait)


def scroll_down(times=1):
    adb("shell", "input", "swipe", str(W // 2), str(int(H * 0.72)), str(W // 2), str(int(H * 0.38)), "320")
    time.sleep(0.9)


def scroll_up(times=1):
    adb("shell", "input", "swipe", str(W // 2), str(int(H * 0.38)), str(W // 2), str(int(H * 0.72)), "320")
    time.sleep(0.9)


def tap(needle, wait=1.4, exact=False, scroll=False):
    n = find(needle, exact)
    if n is None and scroll:
        for _ in range(4):
            scroll_down()
            n = find(needle, exact)
            if n:
                break
    if n is None:
        log(f"[MISS] tap {needle!r} not on screen")
        return False
    log(f"[tap] {needle!r} -> {label(n)[:70]!r} @ {n['cx']},{n['cy']}")
    tap_node(n, wait)
    return True


def long_press(needle, wait=1.6):
    n = find(needle)
    if n is None:
        log(f"[MISS] long-press {needle!r}")
        return False
    adb("shell", "input", "swipe", str(n["cx"]), str(n["cy"]), str(n["cx"]), str(n["cy"]), "900")
    time.sleep(wait)
    return True


def type_into(placeholder, value):
    n = find(placeholder)
    if n is None:
        n = next((x for x in nodes() if "EditText" in x["cls"]), None)
    if n is None:
        log(f"[MISS] field {placeholder!r} not on screen")
        return False
    tap_node(n, 0.7)
    adb("shell", "input", "text", value.replace(" ", "%s"))
    time.sleep(0.7)
    return True


def back(wait=1.3):
    adb("shell", "input", "keyevent", "4")
    time.sleep(wait)


def mark(name, expect=None):
    texts = screen_texts()
    shot(name)
    log(f"\n=== {name} ===")
    log("SCREEN: " + " | ".join(texts)[:1200])
    if expect:
        for e in ([expect] if isinstance(expect, str) else expect):
            log(f"EXPECT {e!r}: {'YES' if any(e in t for t in texts) else 'NO'}")
    return texts


def has(texts, needle):
    return any(needle in t for t in texts)


def launch(cold=True):
    if cold:
        adb("shell", "am", "force-stop", PKG)
        time.sleep(1)
    adb("shell", "am", "start", "-W", "-n", f"{PKG}/{ACT}")
    time.sleep(9)


def main():
    os.makedirs(OUT, exist_ok=True)
    global W, H
    size = adb("shell", "wm", "size")
    m = re.search(r"(\d+)x(\d+)", size)
    W, H = (int(m.group(1)), int(m.group(2))) if m else (1080, 2400)
    log(f"screen {W}x{H}")
    log(adb("shell", "dumpsys", "package", PKG).split("versionName")[-1][:120])

    # ---------------------------------------------------------------- phase 1: first run
    adb("shell", "pm", "clear", PKG)
    time.sleep(1)
    launch()
    mark("01-first-launch", ["التطبيق ده لمين؟", "ده ليا أنا", "بجهّزه لحد من أهلي"])

    tap("ده ليا أنا")
    mark("02-name", ["اسمك إيه؟", "رقم موبايلك", "كمّل"])
    type_into("اكتب اسمك", "Sobhy")
    type_into("01xxxxxxxxx", "01000000001")
    tap("كمّل")
    mark("03-emergency", ["رقم الطوارئ", "احفظ الرقم", "بعدين"])
    # the patient's own number must be refused here
    type_into("مثال: محمد ابني", "Mama")
    type_into("01xxxxxxxxx", "01000000001")
    tap("احفظ الرقم")
    mark("03b-own-number-rejected", ["ده رقمك إنت"])
    type_into("01xxxxxxxxx", "01000000009")
    tap("احفظ الرقم")
    mark("04-home", ["أنا كويس", "الحقوني", "الطوارئ"])

    # ---------------------------------------------------------------- phase 2: home controls
    tap("أنا كويس")
    mark("05-checkin-ok", ["اتسجلت حالًا"])

    tap("مواعيد الفحص", scroll=True)
    mark("06-checkin-sheet", ["مواعيد الفحص", "الفحص مقفول", "احفظ المواعيد"])
    tap("الفحص مقفول")
    mark("07-checkin-toggle-on", ["الفحص شغال"])
    tap("احفظ المواعيد")
    mark("08-home-after-checkins", ["مواعيد"])

    tap("سجّل قراءة", scroll=True)
    mark("09-reading-sheet", ["سجّل قراءة", "احفظ القراءة"])
    type_into("مثال: 120/80", "120/80")
    tap("احفظ القراءة")
    mark("10-home-after-reading", ["120/80"])

    tap("سجّل أكل أو شرب", scroll=True)
    mark("11-food-sheet", ["سجّل أكل أو شرب", "احفظ"])
    type_into("مثال: فطار ورا الدوا", "fatar")
    tap("احفظ")
    mark("12-home-after-food", ["fatar"])

    tap("ضيف أول دوا", scroll=True)
    mark("13-addmed", ["اسم الدوا", "احفظ الدوا"])
    type_into("اسم الدوا زي ما هو مكتوب في الروشتة", "Concor")
    tap("احفظ الدوا")
    texts = mark("14-home-after-med", ["Concor"])

    # the permission sheet explains itself once the first medicine exists
    if has(texts, "خلّينا نجهّز المنبّه"):
        mark("15-setup-sheet", ["الإشعارات", "المنبهات والتذكيرات", "توفير البطارية", "اسمح", "جرّب المنبّه"])
        tap("اسمح")            # notifications row
        mark("16-after-allow-tap", ["خلّينا نجهّز المنبّه"])
        tap("أكمّل دلوقتي وهظبطه بعدين")
        mark("17-home-after-setup", ["أنا كويس"])
    else:
        log("[note] no permission sheet appeared after saving the first medicine")

    tap("Concor", scroll=True)
    mark("18-edit-med", ["تعديل الدوا", "احفظ التعديل"])
    back()
    mark("19-home-after-edit-back", ["أنا كويس"])

    tap("تقرير", scroll=True)
    mark("20-report", ["التقرير", "حمّل التقرير PDF", "واتساب", "معاينة التقرير"])
    tap("معاينة التقرير", scroll=True)
    mark("21-report-preview", ["معاينة التقرير"])
    back()
    mark("22-home-from-report", ["أنا كويس"])

    tap("الحقوني", scroll=True)
    mark("23-sos", ["وقف الجرس", "اتصل بالإسعاف", "كلّم حد قريب منك"])
    tap("اتصل بالإسعاف", wait=3)
    mark("24-ambulance-dialer", ["123"])
    adb("shell", "input", "keyevent", "4")
    time.sleep(2)
    if not has(screen_texts(), "وقف الجرس"):
        adb("shell", "am", "start", "-W", "-n", f"{PKG}/{ACT}")
        time.sleep(4)
    tap("وقف الجرس", scroll=True)
    mark("25-home-after-sos", ["أنا كويس"])

    tap("أنا تعبان", scroll=True)
    mark("26-unwell", ["رجعت كويس", "شغّل الجرس", "الإسعاف"])
    tap("رجعت كويس", scroll=True)
    mark("27-home-after-unwell", ["أنا كويس"])

    tap("جرّب المنبّه", scroll=True)
    mark("28-setup-from-home", ["خلّينا نجهّز المنبّه", "جرّب المنبّه بعد 10 ثواني"])
    if find("أكمّل دلوقتي وهظبطه بعدين"):
        tap("أكمّل دلوقتي وهظبطه بعدين")
    mark("29-home-before-restart", ["أنا كويس"])

    # ---------------------------------------------------------------- phase 3: data survives a restart
    launch()
    mark("30-relaunch", ["Sobhy", "Concor", "120/80"])

    # ---------------------------------------------------------------- phase 4: follower side
    adb("shell", "pm", "clear", PKG)
    time.sleep(1)
    launch()
    tap("بجهّزه لحد من أهلي")
    mark("31-follower-name", ["اسم مين اللي بتتابعه؟", "كمّل"])
    type_into("اكتب اسمه", "Mama")
    tap("ابويا")
    tap("كمّل")
    mark("32-follower-emergency", ["رقم الطوارئ", "بعدين"])
    tap("بعدين")
    mark("33-follower-home", ["متابعة", "المريض"])

    log("\nDONE")
    with open(os.path.join(OUT, "walk-log.txt"), "w", encoding="utf-8") as f:
        f.write("\n".join(LOG))


if __name__ == "__main__":
    try:
        main()
    except Exception as exc:  # keep whatever was captured
        log(f"[FATAL] {exc!r}")
        with open(os.path.join(OUT, "walk-log.txt"), "w", encoding="utf-8") as f:
            f.write("\n".join(LOG))
        raise
