# /// script
# requires-python = ">=3.10"
# dependencies = ["playwright==1.66.1"]
# ///
"""Make the pictures for shared links and the icons: uv run share.py

Run it after build.py when the first scene, the headline or the icon changes, then build again.
It opens the built pages in Chromium. If Chromium is missing: uvx playwright@1.66.1 install chromium
"""
import functools
import http.server
import threading
from pathlib import Path

from playwright.sync_api import sync_playwright

HERE = Path(__file__).resolve().parent
PUBLIC, SHARE, ICON = HERE / "public", HERE / "src" / "share", HERE / "src" / "icon.svg"


class Quiet(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass


def main():
    SHARE.mkdir(exist_ok=True)
    server = http.server.ThreadingHTTPServer(("127.0.0.1", 0), functools.partial(Quiet, directory=PUBLIC))
    threading.Thread(target=server.serve_forever, daemon=True).start()
    address = f"http://127.0.0.1:{server.server_port}/"
    with sync_playwright() as p:
        browser = p.chromium.launch()
        for file in sorted((HERE / "languages").glob("*.json")):
            code = file.stem
            page = browser.new_page(viewport={"width": 1200, "height": 630}, reduced_motion="reduce")
            page.goto(address + ("#en" if code == "en" else code.lower() + "/"))
            page.add_style_tag(content=".languages{display:none}")
            page.evaluate("document.fonts.ready")
            page.wait_for_timeout(700)
            page.screenshot(path=SHARE / f"{code.lower()}.png")
            page.close()
        for size in (180, 512):
            page = browser.new_page(viewport={"width": size, "height": size})
            page.set_content(f"<style>*{{margin:0}}body{{background:#12372a}}svg{{display:block;width:100%}}</style>{ICON.read_text()}")
            page.screenshot(path=SHARE / f"icon-{size}.png")
            page.close()
        browser.close()
    server.shutdown()
    print("pictures in", SHARE)


if __name__ == "__main__":
    main()
