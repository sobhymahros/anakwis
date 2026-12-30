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


def best_match(needle, exact=False):
    """The shortest matching node wins, and a clickable one beats a plain label:
    «أنا كويس» must hit the button, not the sentence «آخر مرة قلت «أنا كويس»»."""
    hits = []
    for n in nodes():
        t = label(n)
        if not t:
            continue
        if (t == needle) if exact else (needle in t):
            hits.append(n)
    if not hits:
        return None
    hits.sort(key=lambda n: (0 if n["clickable"] else 1, 0 if label(n) == needle else 1, len(label(n))))
    return hits[0]


def tap(needle, wait=1.4, exact=False, scroll=True):
    n = best_match(needle, exact)
    if n is None and scroll:
        for _ in range(5):
            scroll_down()
            n = best_match(needle, exact)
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


def clear_field():
    """A field that already has text keeps it: select to the end and delete it all."""
    adb("shell", "input", "keyevent", "123")  # move to end
    for _ in range(30):
        adb("shell", "input", "keyevent", "67")  # delete
    time.sleep(0.3)


def edit_fields():
    return [x for x in nodes() if "EditText" in x["cls"]]


def type_index(index, value):
    """Type into the index-th text field on screen. React Native places the
    placeholder inside the input, so matching by text is unreliable: the fields
    are counted in order instead."""
    fields = edit_fields()
    if len(fields) <= index:
        log(f"[MISS] no text field at index {index} (found {len(fields)})")
        return False
    n = fields[index]
    tap_node(n, 0.9)
    clear_field()
    adb("shell", "input", "text", value.replace(" ", "%s"))
    time.sleep(0.8)
    # the keyboard covers the button underneath it; back closes the keyboard
    adb("shell", "input", "keyevent", "4")
    time.sleep(0.7)
    return True


def type_into(placeholder, value):
    fields = edit_fields()
    n = next((x for x in fields if placeholder in (x["text"] + " " + x["desc"])), None)
    if n is None:
        n = fields[0] if fields else None
    if n is None:
        log(f"[MISS] field {placeholder!r} not on screen")
        return False
    tap_node(n, 0.9)
    clear_field()
    adb("shell", "input", "text", value.replace(" ", "%s"))
    time.sleep(0.8)
    adb("shell", "input", "keyevent", "4")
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
    type_index(0, "Sobhy")
    type_index(1, "01000000001")
    tap("كمّل")
    mark("03-emergency", ["رقم الطوارئ", "احفظ الرقم", "بعدين"])
    type_index(0, "Mama")
    type_index(1, "01000000001")
    tap("احفظ الرقم")
    mark("03b-own-number-rejected", ["ده رقمك إنت"])
    type_index(1, "01000000009")
    tap("احفظ الرقم")
    mark("04-home", ["أنا كويس", "الحقوني", "الضغط", "السكر", "النبض", "الأكسجين", "الفحص اليومي"])

    tap("أنا كويس")
    mark("05-checkin-ok", ["اتسجلت حالًا"])

    # a reading outside the normal range must turn the tile red and blink
    tap("الضغط")
    mark("06-reading-sheet", ["سجّل قراءة", "احفظ القراءة"])
    type_into("مثال: 120/80", "150/95")
    tap("احفظ القراءة")
    mark("07-home-after-reading", ["150/95", "مش في الطبيعي", "وقّف التنبيه"])
    tap("وقّف التنبيه")
    mark("08-blink-stopped", ["150/95"])

    tap("سجّل أكل", scroll=True)
    mark("09-food-sheet", ["سجّل أكل", "احفظ"])
    type_into("مثال: فطار ورا الدوا", "fatar")
    tap("احفظ")
    mark("10-home-after-food", ["fatar"])

    tap("ضيف أول دوا", scroll=True)
    mark("11-addmed", ["اسم الدوا", "احفظ الدوا"])
    type_into("اسم الدوا زي ما هو مكتوب في الروشتة", "Concor")
    tap("احفظ الدوا")
    texts = mark("12-home-after-med", ["Concor"])

    if has(texts, "خلّينا نجهّز المنبّه") or has(texts, "اسمح"):
        mark("13-setup-sheet", ["الإشعارات", "اسمح"])
        tap("اسمح")
        mark("14-after-allow-tap", ["خلّينا نجهّز المنبّه"])
        tap("أكمّل دلوقتي وهظبطه بعدين")
        mark("15-home-after-setup", ["أنا كويس"])
    else:
        log("[note] no permission sheet appeared after saving the first medicine")

    tap("المتابعين", scroll=True)
    mark("16-followers", ["المتابعين", "ضيف متابع"])
    back()
    tap("بياناتي", scroll=True)
    mark("17-profile", ["بيانات المريض", "السن", "الأمراض", "العمليات"])
    back()
    tap("الأشعة والتحاليل", scroll=True)
    mark("18-scans", ["الأشعة والتحاليل", "ضيف أشعة أو تحليل"])
    back()
    tap("الفحص اليومي", scroll=True)
    mark("19-report", ["الفحص اليومي", "إرسال", "تحميل"])
    back()
    mark("20-home-from-report", ["أنا كويس"])

    tap("الحقوني", scroll=True)
    mark("21-sos", ["وقف الجرس", "اتصل بالإسعاف", "واتساب"])
    tap("وقف الجرس", scroll=True)
    mark("22-home-after-sos", ["أنا كويس"])

    tap("أنا تعبان", scroll=True)
    mark("23-unwell", ["رجعت كويس", "شغّل الجرس", "الإسعاف"])
    tap("رجعت كويس", scroll=True)
    mark("24-home-after-unwell", ["أنا كويس"])

    # ---------------------------------------------------------------- phase 3: data survives a restart
    launch()
    mark("25-relaunch", ["Sobhy", "Concor", "150/95"])

    # ---------------------------------------------------------------- phase 4: follower side
    adb("shell", "pm", "clear", PKG)
    time.sleep(1)
    launch()
    tap("بجهّزه لحد من أهلي")
    mark("26-follower-name", ["اسم مين اللي بتتابعه؟", "كمّل"])
    type_index(0, "Mama")
    tap("ابويا")
    tap("كمّل")
    mark("27-follower-join", ["اربط حسابك بمريض", "الصق رسالة الواتساب هنا", "كمّل"])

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
