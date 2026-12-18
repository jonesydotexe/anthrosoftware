"""Exercise only the disposable API 34 emulator started by talkback.sh."""
import json
import os
from pathlib import Path
import re
import subprocess
import time

import grpc
from playwright.sync_api import sync_playwright, expect
from emulator_controller_pb2 import Touch, TouchEvent
from emulator_controller_pb2_grpc import EmulatorControllerStub


def shell(*args):
    return subprocess.check_output(["adb", "shell", *args], text=True, timeout=15)


def rotate(page, angle):
    shell("wm", "user-rotation", "lock", str(angle))
    page.wait_for_function("landscape => (innerWidth > innerHeight) === landscape",
                           arg=bool(angle), timeout=15000)
    page.wait_for_timeout(1000)
    dimensions = page.evaluate("[innerWidth, innerHeight, document.documentElement.scrollWidth]")
    print("Rotation", angle * 90, dimensions)
    assert dimensions[2] <= dimensions[0]
    expect(page.locator("#scroll-on")).to_be_visible()
    expect(page.locator("#scroll-on")).to_have_attribute("aria-pressed", "true")


def hear(label, action, expected, *, event="TYPE_VIEW_ACCESSIBILITY_FOCUSED"):
    # Only accept new reader fragments produced during this interaction.
    time.sleep(1)
    offset = speech.stat().st_size
    action()
    deadline = time.monotonic() + 12
    while time.monotonic() < deadline:
        time.sleep(.4)
        lines = speech.read_bytes()[offset:].decode(errors="replace").splitlines()
        phrases = [m[1] for line in lines
                   if event in line
                   and (m := re.search(r'Speaking fragment text="(.*?)", utteranceId=', line))]
        if any(re.search(expected, phrase, re.I) for phrase in phrases):
            print(label, phrases)
            return
    raise AssertionError((label, expected, phrases))


def contact(x, end, steps):
    for i in range(steps + 1):
        point = Touch(x=round(x + (end - x) * i / steps), y=1100,
                      identifier=1, pressure=0 if i == steps else 500)
        controller.sendTouch(TouchEvent(touches=[point]), timeout=3)
        time.sleep(.012)


def double_tap():
    contact(540, 540, 4)
    time.sleep(.08)
    contact(540, 540, 4)


def gestures(page):
    page.locator("#theme").focus()
    hear("Keyboard anchor", lambda: page.keyboard.press("Tab"), "^continuous$")
    hear("Swipe right", lambda: contact(280, 830, 10), "^discrete$")
    hear("Swipe left", lambda: contact(830, 280, 10), "^continuous$")
    expect(page.locator("#scroll-on")).to_have_attribute("aria-pressed", "false")
    double_tap()
    expect(page.locator("#scroll-on")).to_have_attribute("aria-pressed", "true")
    print("Double tap selected continuous")
    rotate(page, 1)
    rotate(page, 0)


def filters(page):
    page.evaluate("location.hash='changelog'")
    category = page.locator("#change-category")
    project = page.locator("#change-project")
    status = page.locator("#changelog [role=status]")
    changes = json.loads((Path(__file__).resolve().parents[1] / "portfolio/changelog.json").read_text())
    count = sum(entry["project"] == "nlhe.poker" for entry in changes)
    assert count > 0
    expect(status).to_have_text(f"{len(changes)} entries")
    time.sleep(3)
    missing = []
    for control, value, total in [(project, "nlhe.poker", count), (category, "security", 0),
                                  (category, "", count)]:
        control.focus()
        try:
            hear("Filter " + (value or "reset"), lambda: control.select_option(value),
                 rf"^{total} entries$", event="TYPE_ANNOUNCEMENT")
        except AssertionError as error:
            print("Missing count announcement", error)
            missing.append(total)
        expect(status).to_have_text(f"{total} entries")
    assert not missing, missing


if __name__ == "__main__":
    assert os.environ["TEST_DESKTOP"] == "github-hosted"
    assert os.environ["ANDROID_SERIAL"] == "emulator-5554"
    assert shell("getprop", "ro.kernel.qemu").strip() == "1"
    speech = Path(os.environ["RUNNER_TEMP"]) / "speech.log"
    failures = []
    with grpc.insecure_channel("127.0.0.1:8554") as channel, sync_playwright() as pw:
        controller = EmulatorControllerStub(channel)
        browser = pw.chromium.connect_over_cdp("http://127.0.0.1:9222")
        page = next(p for p in browser.contexts[0].pages if p.url.startswith("http://127.0.0.1:8787/site/"))
        page.bring_to_front()
        for test in (gestures, filters):
            try:
                test(page)
            except Exception as error:
                print(test.__name__, repr(error))
                failures.append(test.__name__)
            finally:
                shell("wm", "user-rotation", "lock", "0")
        assert not failures, failures
