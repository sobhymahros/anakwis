#!/usr/bin/env python3
"""Four short, independent walks of the same APK.

The one long walk kept dying on its own mechanics and took the four checks down
with it, so each check now runs in its own job, in its own emulator, from a fresh
install. MODE picks the check:

  persistence  add a medicine, force-stop, relaunch, is it still there
  pdf          open the report, set the period, render the PDF, keep the file
  join         patient makes an invitation, a second install claims it
  sos          «أنا تعبان» with a follower attached, and a scan entry

Every step writes the whole visible text to the log, so a missing control is a
finding rather than a silent miss. Nothing is sent from here.
"""
import os
import re
import subprocess
import sys
import time

import qa_walk as Q

MODE = (os.environ.get("MODE") or (sys.argv[1] if len(sys.argv) > 1 else "")).strip()
NAME = "Sobhy"
PHONE = "01000000001"
FOLLOWER = "Ahmed"
FOLLOWER_PHONE = "01000000022"


def sweep(steps=4):
    """uiautomator only reports what is on the screen, and the home screen scrolls:
    a medicine saved correctly sits below the three big buttons and looked absent.
    Read the whole screen, top to bottom, before calling something missing."""
    seen = []
    for _ in range(steps):
        seen += Q.screen_texts()
        Q.scroll_down()
    seen += Q.screen_texts()
    for _ in range(steps + 1):
        Q.scroll_up()
    Q.scroll_up()
    return seen


def expect_scrolled(name, needles):
    texts = Q.mark(name)
    seen = list(texts)
    shots = 0
    for _ in range(5):
        if any(needle in t for t in seen for needle in needles) and shots == 0:
            Q.shot(f"{name}-found")  # the capture that proves it, taken where it is visible
            shots += 1
        Q.scroll_down()
        seen += Q.screen_texts()
    seen += Q.screen_texts()
    if shots == 0 and any(needle in t for t in seen for needle in needles):
        Q.shot(f"{name}-found")
    for _ in range(6):
        Q.scroll_up()
    for needle in needles:
        Q.log(f"EXPECT-SCROLLED {needle!r}: {'YES' if any(needle in t for t in seen) else 'NO'}")
    return seen


def start_fresh():
    """A run starts from the app the user would get: no data, no permissions granted."""
    Q.adb("shell", "pm", "clear", Q.PKG)
    time.sleep(1)
    Q.grant_perms()
    Q.launch()


def patient_first_run(emergency=True):
    Q.mark("a1-first-launch", ["التطبيق ده لمين؟"])
    Q.tap("ده ليا أنا")
    Q.type_index(0, NAME)
    Q.type_index(1, PHONE)
    Q.tap("كمّل")
    Q.mark("a2-emergency")
    if emergency:
        Q.type_index(0, "Mama")
        Q.type_index(1, "01000000009")
        Q.tap("احفظ الرقم")
    else:
        Q.tap("بعدين — مش دلوقتي")
    return Q.mark("a3-home", ["أنا كويس"])


def follower_first_run():
    Q.tap("بجهّزه لحد من أهلي")
    Q.type_index(0, FOLLOWER)
    Q.tap("كمّل")
    return Q.mark("b1-join-screen", ["اربط حسابك بمريض", "الصق رسالة الواتساب هنا"])


def close_setup_sheet():
    """Saving the first medicine opens the alarm setup sheet over the home screen.
    It must be answered or it swallows every later tap."""
    texts = Q.screen_texts()
    if Q.has(texts, "خلّينا نجهّز المنبّه") or Q.has(texts, "اسمح"):
        Q.mark("a4-setup-sheet", ["اسمح"])
        Q.tap("اسمح")
        time.sleep(1.5)
        Q.dismiss_dialogs()
        Q.tap("أكمّل دلوقتي وهظبطه بعدين")
        Q.dismiss_dialogs()
        time.sleep(1.2)
        return True
    return False


def add_medicine(name="Concor"):
    Q.tap("ضيف أول دوا")
    time.sleep(2)  # the sheet slides in; a tap during the animation is swallowed
    Q.mark("a5-addmed", ["اسم الدوا"])
    typed = Q.type_index(0, name)
    Q.log(f"[medicine] name typed: {typed}")
    Q.mark("a5b-addmed-filled")
    Q.tap("احفظ الدوا")
    time.sleep(2.5)
    texts = Q.screen_texts()
    if Q.has(texts, "إضافة دوا"):
        Q.log("[medicine] STILL ON THE ADD SCREEN after saving: the save did not go through")
    close_setup_sheet()
    return expect_scrolled("a6-home-after-med", [name])


def add_reading(value="150/95"):
    Q.tap("الضغط")
    Q.mark("a7-reading-sheet", ["سجّل قراءة", "احفظ القراءة"])
    Q.type_index(0, value)
    Q.tap("احفظ القراءة")
    time.sleep(1.5)
    return Q.mark("a8-home-after-reading", [value])


def add_follower():
    Q.tap("المتابعين")
    Q.mark("a9-followers", ["ضيف متابع"])
    Q.tap("ضيف متابع")
    Q.mark("a10-follower-modal")
    Q.type_index(0, FOLLOWER)
    Q.type_index(1, FOLLOWER_PHONE)
    Q.tap("ضيف")
    time.sleep(1.5)
    return Q.mark("a11-follower-row", [FOLLOWER])


def make_invite():
    for attempt in range(3):
        Q.tap("اعمل دعوة")
        time.sleep(6)
        if any("الكود:" in t for t in Q.screen_texts()):
            break
        Q.log(f"[invite] no code after attempt {attempt + 1}; pressing again")
        Q.tap("اعمل دعوة")
        time.sleep(8)
    texts = Q.mark("a12-invite-made", ["واتساب", "الكود"])
    invite = ""
    for t in texts:
        m = re.search(r"#([A-Z2-9]{6})\.([0-9a-f]{32,})", t)
        if m:
            invite = m.group(0)
            break
    if not invite:
        for t in texts:
            if "واتساب" in t and len(t) > 40:
                invite = t
                break
    Q.log(f"[invite] {invite[:120] if invite else 'NOT FOUND'}")
    return invite


def pdf_files():
    return Q.adb("shell", "run-as", Q.PKG, "sh", "-c",
                 "find . -name '*.pdf' 2>/dev/null").strip()


def keep_pdfs(prefix="pulled"):
    """Copy every PDF the app rendered out of its private storage (needs a
    debuggable build) and note it in the log."""
    found = pdf_files()
    Q.log(f"[pdf] in app storage: {found or 'NONE'}")
    for path in found.replace("\r", "").split("\n"):
        path = path.strip()
        if not path:
            continue
        base = f"{prefix}-{os.path.basename(path)}"
        with open(os.path.join(Q.OUT, base), "wb") as f:
            subprocess.run(["adb", "exec-out", "run-as", Q.PKG, "cat", path],
                           stdout=f, timeout=180)
        Q.log(f"[pdf] kept {base}")
    return found


# ------------------------------------------------------------------ the walks

def walk_persistence():
    start_fresh()
    patient_first_run()
    add_medicine()
    expect_scrolled("p1-before-restart", [NAME, "Concor"])
    Q.adb("shell", "am", "force-stop", Q.PKG)
    time.sleep(3)
    Q.launch()
    expect_scrolled("p2-after-restart", [NAME, "Concor"])


def walk_pdf():
    start_fresh()
    patient_first_run()
    add_medicine()
    add_reading()
    Q.tap("تقرير")
    texts = Q.mark("r1-report", ["إرسال", "تحميل", "الفترة"])
    if Q.has(texts, "30 يوم"):
        Q.tap("30 يوم")
        Q.mark("r2-period", ["من"])
    Q.tap("إرسال")
    time.sleep(10)
    texts = Q.mark("r3-after-send")
    for t in texts:
        if "معرفناش" in t or "اختار واتساب" in t:
            Q.log(f"[report] note: {t}")
    Q.mark("r3b-share-sheet")
    # Android's print preview renders the actual PDF, so its pages are proof of
    # what the file contains even when the saved copy cannot be read back
    if any("Print" in t for t in Q.screen_texts()):
        Q.tap("Print", exact=True, scroll=False)
        time.sleep(10)
        Q.mark("r3c-print-preview")
        Q.shot("r3d-print-page")
        Q.back()
        time.sleep(2)
        Q.dismiss_dialogs(rounds=2)
    Q.dismiss_dialogs(rounds=2)
    Q.back()
    time.sleep(1.5)
    keep_pdfs("send")
    Q.tap("تحميل")
    time.sleep(8)
    Q.dismiss_dialogs(rounds=6)
    time.sleep(3)
    # the app reports the outcome in a line under the buttons, below the fold:
    # «الملف اتحفظ في …» on success, «معرفناش نحفظ الملف» when the render failed
    expect_scrolled("r4-after-download", ["اتحفظ", "معرفناش"])
    Q.log(Q.adb("shell", "ls", "-l", "/sdcard/Download"))
    keep_pdfs("download")


def walk_join():
    start_fresh()
    patient_first_run()
    add_medicine()
    add_follower()
    invite = make_invite()
    Q.mark("j1-invite", ["الكود"])
    # use the app's own copy button: the message goes on the clipboard and the
    # follower pastes it, which is exactly what the person will do
    Q.tap("انسخ الرسالة")
    time.sleep(1.0)
    # second install: the same app, wiped, this time as the follower
    Q.adb("shell", "pm", "clear", Q.PKG)
    time.sleep(1)
    Q.grant_perms()
    Q.launch()
    follower_first_run()
    if not invite:
        Q.log("[SKIP] no invite to paste")
        return
    # Typing here is hopeless in an emulator: the keyboard autocorrects a hex key
    # into junk ("...BB0 TO TO TRY"). Paste the whole message through the field's
    # own menu instead: no key events, no suggestions, exactly what a person does.
    fields = Q.edit_fields()
    if fields:
        Q.tap_node(fields[0], 1.2)
        pasted = Q.paste_from_menu()
        Q.log(f"[join] menu paste: {pasted}")
        time.sleep(1.5)
        after = Q.edit_fields()
        got = (after[0]["text"] if after else "") or ""
        Q.log(f"[join] field reads {got[:60]!r} ... {got[-24:]!r}")
        if invite.split(".")[-1] not in got:
            Q.log("[join] the menu paste did not land; typing the message")
            Q.type_index(0, invite)
    Q.hide_keyboard()
    Q.tap("كمّل", exact=True, scroll=True)
    time.sleep(28)  # the claim call has a 15s timeout; give it room before judging
    expect_scrolled("j2-follower-sees-patient", [NAME, "Concor"])


def walk_sos():
    start_fresh()
    patient_first_run()
    add_medicine()
    add_follower()
    Q.back()  # the follower list is a screen of its own; «أنا تعبان» lives on home
    time.sleep(1.2)
    Q.mark("s0-home", ["أنا تعبان"])
    Q.tap("أنا تعبان")
    time.sleep(2)
    Q.mark("s1-unwell", ["مكالمة", "واتساب", "الجرس"])
    Q.back()
    time.sleep(1)
    Q.tap("الأشعة والتحاليل")
    Q.mark("s2-scans", ["ضيف أشعة أو تحليل"])
    Q.tap("ضيف أشعة أو تحليل")
    Q.mark("s3-scan-modal", ["تحليل", "أشعة"])
    Q.type_index(0, "صورة دم كاملة")
    Q.tap("احفظ")
    time.sleep(2)
    Q.mark("s4-scan-saved", ["صورة دم كاملة"])


def walk_prayers():
    """The prayer section: off by default, turned on, both kinds, the sounds,
    and the alarms it leaves with Android."""
    start_fresh()
    patient_first_run(emergency=False)
    Q.mark("pr1-home", ["مواقيت الصلاة"])
    Q.tap("مواقيت الصلاة")
    time.sleep(1.5)
    Q.mark("pr2-prayers-off", ["فعّل مواقيت الصلاة"])
    Q.shot("pr2-prayers-off")

    Q.tap("فعّل مواقيت الصلاة")
    time.sleep(2)
    seen = sweep(2)
    for name in ["الفجر", "الظهر", "العصر", "المغرب", "العشاء"]:
        Q.log(f"ISLAMIC {name}: {'YES' if any(name in t for t in seen) else 'NO'}")
    Q.log("ISLAMIC-TIMES " + " | ".join(t for t in seen if ":" in t)[:300])
    Q.shot("pr3-islamic")

    Q.tap("مسيحي")
    time.sleep(2)
    seen = sweep(2)
    for name in ["باكر", "التالتة", "السادسة", "التاسعة", "الغروب", "النوم", "نصف الليل"]:
        Q.log(f"CHRISTIAN {name}: {'YES' if any(name in t for t in seen) else 'NO'}")
    Q.log("CHRISTIAN-TIMES " + " | ".join(t for t in seen if ":" in t)[:300])
    Q.shot("pr4-christian")

    Q.tap("غيّر")
    time.sleep(1.2)
    seen = sweep(1)
    for needle in ["اختار ملف من موبايلك", "جرس كنيسة", "اسمع"]:
        Q.log(f"SOUNDS {needle}: {'YES' if any(needle in t for t in seen) else 'NO'}")
    Q.shot("pr5-sounds")
    Q.tap("اقفل")

    Q.back()
    time.sleep(2)
    Q.mark("pr6-home-strip", ["مواقيت الصلاة"])
    Q.shot("pr6-home-strip")

    alarms = Q.adb("shell", "dumpsys", "alarm")
    Q.log("ALARMS anakois mentions: " + str(alarms.count("com.anakois.app")))
    notifs = Q.adb("shell", "dumpsys", "notification", "--noredact")
    Q.log("NOTIF records: " + str(notifs.count("com.anakois.app")))
    for line in alarms.splitlines():
        if "com.anakois.app" in line:
            Q.log("ALARM " + line.strip()[:160])
            break


WALKS = {
    "persistence": walk_persistence,
    "pdf": walk_pdf,
    "join": walk_join,
    "sos": walk_sos,
    "prayers": walk_prayers,
}


def main():
    os.makedirs(Q.OUT, exist_ok=True)
    size = Q.adb("shell", "wm", "size")
    m = re.search(r"(\d+)x(\d+)", size)
    Q.W, Q.H = (int(m.group(1)), int(m.group(2))) if m else (1080, 2400)
    Q.log(f"mode {MODE} on {Q.W}x{Q.H}")
    Q.log(Q.adb("shell", "dumpsys", "package", Q.PKG).split("versionName")[-1][:120])
    if MODE not in WALKS:
        Q.log(f"[FATAL] unknown mode {MODE!r}")
        sys.exit(2)
    WALKS[MODE]()
    Q.log("\nDONE")


if __name__ == "__main__":
    try:
        main()
    except Exception as exc:
        Q.log(f"[FATAL] {exc!r}")
        raise
    finally:
        with open(os.path.join(Q.OUT, f"walk-{MODE}.txt"), "w", encoding="utf-8") as f:
            f.write("\n".join(Q.LOG))
