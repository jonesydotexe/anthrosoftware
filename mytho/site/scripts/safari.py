"""Exercise the integrated portfolio in the installed macOS Safari browser."""
import subprocess
import time
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
import json
from pathlib import Path
from threading import Thread

from selenium import webdriver
from selenium.common.exceptions import SessionNotCreatedException
from selenium.webdriver.common.by import By
from selenium.webdriver.safari.service import Service
from selenium.webdriver.support.ui import Select, WebDriverWait

ROOT = Path(__file__).resolve().parents[2]


def start_safari():
    """Retry only the observed Safari launch timeout, before any validation."""
    for attempt in (1, 2):
        service = Service("/usr/bin/safaridriver")
        try:
            return webdriver.Safari(service=service)
        except SessionNotCreatedException as exc:
            service.stop()
            if attempt == 2 or "timed out while connecting to a Safari instance" not in exc.msg:
                raise
            print("::warning::Safari startup timed out. Retrying once with a fresh driver.", flush=True)
            subprocess.run(["/usr/bin/open", "-a", "Safari", "about:blank"], check=True, timeout=15)
            time.sleep(5)


def verify(browser, url):
    caps = browser.capabilities
    print(caps["browserName"], caps["browserVersion"], caps["platformName"], flush=True)
    assert caps["browserName"].lower() == "safari"
    wait = WebDriverWait(browser, 15)

    def find(css):
        return browser.find_element(By.CSS_SELECTOR, css)

    def visit(section):
        find(f'nav a[href="#{section}"]').click()
        wait.until(lambda _: find("#" + section).is_displayed() and
                   find("nav a[aria-current]").get_attribute("href").endswith("#" + section))
        assert browser.execute_script("return document.documentElement.scrollWidth <= innerWidth")

    browser.get(url)
    print(browser.execute_script("return [navigator.userAgent, innerWidth, innerHeight]"))
    domains = json.loads((ROOT.parent / "core/taxonomy.json").read_text())["domains"]
    expected = [[item["name"] for item in d["categories"]] for d in domains]
    for theme in ("dark", "light"):
        if theme == "light":
            visit("options")
            find("#theme").click()
            assert find("#theme").get_attribute("aria-pressed") == "true"
        visit("development")
        assert browser.execute_script(
            "return getComputedStyle(document.documentElement).colorScheme") == theme
        rows = browser.find_elements(By.CSS_SELECTOR, "#development .project")
        assert [[label.text for label in row.find_elements(By.CSS_SELECTOR, ".tools-subheader span")]
                for row in rows] == expected
        print(theme, "matrix passed", flush=True)
    visit("devsecops")
    wait.until(lambda _: browser.find_elements(By.CSS_SELECTOR, "#audit-records > details"))
    find("#audit-records > details > summary").click()
    assert find("#audit-records > details").get_property("open")
    visit("changelog")
    Select(find("#change-project")).select_by_value("nlhe.poker")
    assert browser.find_elements(By.CSS_SELECTOR, "#change-records details")
    Select(find("#change-category")).select_by_value("security")
    assert not browser.find_elements(By.CSS_SELECTOR, "#change-records details")
    print("Safari navigation, audit disclosure and changelog filters passed")


if __name__ == "__main__":
    handler = partial(SimpleHTTPRequestHandler, directory=str(ROOT))
    with ThreadingHTTPServer(("127.0.0.1", 0), handler) as server:
        Thread(target=server.serve_forever, daemon=True).start()
        try:
            with start_safari() as driver:
                verify(driver, f"http://127.0.0.1:{server.server_port}/site/")
        finally:
            server.shutdown()
