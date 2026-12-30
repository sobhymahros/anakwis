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


def keyboard_shown():
    return "mInputShown=true" in adb("shell", "dumpsys", "input_method", timeout=60)


def hide_keyboard():
    """Back closes the keyboard, but on a screen with no keyboard it navigates
    away, so only press it when the keyboard is actually up."""
    if keyboard_shown():
        adb("shell", "input", "keyevent", "4")
        time.sleep(0.8)


def type_index(index, value, tries=4):
    """Type into the index-th text field on screen, and prove the text landed.

    A field on a sheet that is still animating in swallows the first tap, and the
    walk used to carry on as if it had typed: a medicine saved with no name is
    what that looked like from the outside. React Native puts the placeholder
    inside the input, so the fields are counted in order, and after each attempt
    the field is read back."""
    sig = tuple(t for t in screen_texts() if t)[:10]
    for attempt in range(tries):
        if attempt and tuple(t for t in screen_texts() if t)[:10] != sig:
            # the screen moved on under us; typing again would write into whatever
            # is there now, which is how a reading ended up in the name field
            log(f"[type] screen changed before field {index} could be filled; stopping")
            hide_keyboard()
            return False
        fields = edit_fields()
        if len(fields) <= index:
            log(f"[MISS] no text field at index {index} (found {len(fields)})")
            time.sleep(1.5)
            continue
        tap_node(fields[index], 1.0)
        clear_field()
        adb("shell", "input", "text", value.replace(" ", "%s"))
        time.sleep(1.0)
        after = edit_fields()
        got = (after[index]["text"] if len(after) > index else "") or ""
        if value.split("/")[0].split(" ")[0].lower()[:4] in got.lower():
            log(f"[type] field {index} = {got!r}")
            hide_keyboard()
            return True
        log(f"[retry] field {index} reads {got!r} after typing {value!r} (attempt {attempt + 1})")
        time.sleep(1.2)
    hide_keyboard()
    return False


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
    hide_keyboard()
    return True


def grant_perms():
    """The walk keeps getting stuck behind the Android runtime prompts: the app is
    not debuggable, but adb can still grant its declared runtime permissions, and
    appops covers exact alarms. pm clear resets these, so call it after every clear."""
    for args in (
        ["shell", "pm", "grant", PKG, "android.permission.POST_NOTIFICATIONS"],
        ["shell", "pm", "grant", PKG, "android.permission.CAMERA"],
        ["shell", "appops", "set", PKG, "SCHEDULE_EXACT_ALARM", "allow"],
        ["shell", "appops", "set", PKG, "USE_EXACT_ALARM", "allow"],
    ):
        adb(*args)
    time.sleep(0.5)


def dismiss_dialogs(rounds=4):
    """System dialogs (notification permission, exact alarms, the SAF folder picker)
    sit above the app and swallow every later tap. Answer them instead of walking
    into them, and record what was answered."""
    for _ in range(rounds):
        texts = screen_texts()
        joined = " ".join(texts)
        if "choose another folder" in joined.lower() or "Can’t use" in joined or "Can't use" in joined:
            # Android refuses the root and Download itself. Make a folder of our
            # own inside Download and hand the app that one.
            mk = next((x for x in nodes() if "CREATE NEW FOLDER" in label(x) or "New folder" in label(x)), None)
            if mk is not None:
                log("[dialog] creating a folder for the report")
                tap_node(mk, 1.8)
                adb("shell", "input", "text", "qa-report")
                time.sleep(0.8)
                ok = next((x for x in nodes() if label(x) in ("OK", "CREATE", "Create", "SAVE", "Save")), None)
                if ok is not None:
                    tap_node(ok, 2.0)
                continue
            n = next((x for x in nodes() if label(x) in ("Download", "Downloads", "التنزيلات")), None)
            if n is not None:
                log("[dialog] opening Download in the folder picker")
                tap_node(n, 1.6)
                continue
        hit = None
        for cand in ("Allow", "ALLOW", "While using the app", "USE THIS FOLDER", "Use this folder", "SAVE", "Save"):
            if cand in texts:
                hit = cand
                break
        if not hit:
            return False
        log(f"[dialog] answering {hit!r}")
        tap(hit, exact=True, scroll=False)
        time.sleep(1.2)
    return True


def paste_clipboard():
    """KEYCODE_PASTE into the focused field. Typing the invite by hand is not what
    a follower does, and the app has a copy button that puts it on the clipboard."""
    adb("shell", "input", "keyevent", "279")
    time.sleep(1.0)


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

    # ================================================== phase A: the patient
    adb("shell", "pm", "clear", PKG)
    time.sleep(1)
    grant_perms()
    launch()
    mark("01-first-launch", ["التطبيق ده لمين؟"])
    tap("ده ليا أنا")
    type_index(0, "Sobhy")
    type_index(1, "01000000001")
    tap("كمّل")
    mark("02-emergency")
    type_index(0, "Mama")
    type_index(1, "01000000009")
    tap("احفظ الرقم")
    mark("03-home", ["أنا كويس", "الضغط"])

    # --- 3. a medicine, with its times under it
    tap("ضيف أول دوا")
    mark("04-addmed", ["اسم الدوا", "احفظ الدوا"])
    type_index(0, "Concor")
    tap("احفظ الدوا")
    texts = mark("05-home-after-med", ["Concor"])
    if has(texts, "خلّينا نجهّز المنبّه") or has(texts, "اسمح"):
        mark("06-setup-sheet", ["اسمح", "جرّب المنبّه"])
        tap("اسمح")
        time.sleep(1.5)
        dismiss_dialogs()
        mark("07-after-allow")
        tap("أكمّل دلوقتي وهظبطه بعدين")
        mark("08-home-after-setup", ["Concor"])

    # --- 2. a reading that must survive a restart
    tap("الضغط")
    mark("09-reading-sheet", ["سجّل قراءة", "صوّر جهاز القياس", "احفظ القراءة"])
    type_index(0, "150/95")
    tap("احفظ القراءة")
    mark("10-home-after-reading", ["150/95", "مش في الطبيعي"])

    # --- 1. an invitation for a follower
    tap("المتابعين")
    mark("11-followers-empty", ["المتابعين", "ضيف متابع"])
    tap("ضيف متابع")
    mark("12-add-follower-modal", ["متابع جديد"])
    type_index(0, "Ahmed")
    type_index(1, "01000000022")
    tap("ضيف")
    mark("13-follower-row", ["Ahmed", "اعمل دعوة"])
    tap("اعمل دعوة")
    time.sleep(4)
    texts = mark("14-invite-made", ["ابعت الدعوة على واتساب", "الكود"])
    invite = ""
    for t in texts:
        m = re.search(r"#([A-Z2-9]{6})\.([0-9a-f]{32,})", t)
        if m:
            invite = m.group(0)
            break
    log(f"[invite] {invite or 'NOT FOUND'}")
    back()
    mark("15-home-before-restart", ["أنا كويس"])

    # --- 2. does the data survive closing the app
    adb("shell", "am", "force-stop", PKG)
    time.sleep(2)
    launch()
    mark("16-after-restart", ["Sobhy", "Concor", "150/95"])

    # --- 4. the report renders a real PDF
    tap("تقرير")
    mark("17-report", ["إرسال", "تحميل"])
    tap("تحميل")
    time.sleep(4)
    dismiss_dialogs(rounds=6)
    time.sleep(2)
    mark("18-after-export")
    log(adb("shell", "ls", "-l", "/sdcard/Download"))
    back()
    mark("19-home", ["أنا كويس"])

    # ================================================== phase B: the follower
    adb("shell", "pm", "clear", PKG)
    time.sleep(1)
    grant_perms()
    launch()
    tap("بجهّزه لحد من أهلي")
    type_index(0, "Ahmed")
    tap("كمّل")
    mark("20-follower-join", ["اربط حسابك بمريض", "الصق رسالة الواتساب هنا"])
    if invite:
        type_index(0, invite)
        tap("كمّل")
        time.sleep(8)
        mark("21-follower-sees-patient", ["Sobhy", "150/95", "Concor"])
    else:
        log("[SKIP] no invite to paste")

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
