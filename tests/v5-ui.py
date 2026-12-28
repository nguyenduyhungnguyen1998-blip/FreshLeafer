"""Run with Python Playwright and Chromium. Local loopback, synthetic camera only."""
from datetime import datetime, timezone
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from threading import Thread
from playwright.sync_api import sync_playwright


class Static(SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass


def run(browser, url):
    for width in [320, 390, 768, 1024, 1366]:
        p = browser.new_page(viewport=dict(width=width, height=844), timezone_id="America/Los_Angeles")
        p.set_default_timeout(5000)
        errors = []
        p.on("pageerror", lambda e: errors.append(str(e)))
        p.on("request", lambda r: errors.append(r.method) if r.method != "GET" or
             r.resource_type in ("fetch", "xhr") or not r.url.startswith(url) else None)
        p.clock.install(time=datetime(2026, 12, 31, 16, 58, 0, tzinfo=timezone.utc))
        p.goto(url + "v2/")
        p.click("#shelf")
        p.evaluate("document.fonts.ready")
        for zoom in (2, 1):
            p.evaluate("(z) => document.documentElement.style.zoom=z", zoom)
            top = "document.querySelector('#rows').getBoundingClientRect().top+scrollY"
            start = p.evaluate(top)
            for group in ("label", "storage", "unread", "saved"):
                selector = f"[data-group={group}]"
                p.click(selector)
                assert abs(p.evaluate(top)-start) < 1, (width, zoom, group)
                assert p.evaluate("document.documentElement.scrollWidth<=innerWidth")
                p.click(selector)
        p.evaluate("scrollTo(0,0)")
        toggle = p.locator("#chartToggle")
        if width < 700:
            assert not p.is_visible("#charts")
            toggle.press("Enter")
            assert toggle.get_attribute("aria-expanded") == "true"
        else:
            assert not toggle.is_visible()
            assert p.evaluate("""() => {
              const xs = q => [...document.querySelectorAll(q)].map(e => e.getBoundingClientRect().left);
              const head = xs('.columns span');
              return head.length===5 && xs('.sampleCard :is([role=rowheader],[role=cell])')
                .every((x,i)=>Math.abs(x-head[i%5])<1);
            }""")
        assert p.is_visible("#charts")
        assert p.locator(".bars b").all_text_contents() == list("1100001")
        assert p.locator(".legend b").all_text_contents() == ["2 gói", "2 gói", "1 gói"]
        p.click("[data-group=saved]")
        p.fill("#query", "MẪU-02")
        assert p.locator("[data-open]").count() == 1
        p.clock.fast_forward(121000)
        assert "01/01/2027" in p.inner_text("#charts")
        assert p.locator(".bars b").all_text_contents() == list("1000011")
        assert "1 đã qua hạn" in p.inner_text(".balance")
        assert p.evaluate("document.activeElement.id") == "query"
        assert p.input_value("#query") == "MẪU-02"
        assert p.locator("[data-open]").count() == 1
        p.select_option("#storage", "cool")
        assert p.is_visible("#empty") and p.inner_text(".donut b") == "5"
        p.press("#reset", "Enter")
        assert p.locator("[data-open]").count() == 5 and p.is_visible("#charts")
        p.click("#newPaper")
        p.fill("[name=name]", "Túi <b>cá</b> " + "x"*30)
        p.fill("[name=alias]", "Bữa cơm gia đình")
        p.select_option("[name=place]", "room")
        p.fill("[name=expiry]", "2027-01-01")
        p.click("#entry button")
        p.click("#commit")
        p.click("#back")
        assert p.inner_text(".donut b") == "6"
        assert p.locator(".bars b").all_text_contents() == list("2000011")
        assert "Bên ngoài tủ" in p.text_content(".legend")
        assert "<b>cá</b>" in p.inner_text("#rows")
        assert p.evaluate("document.documentElement.scrollWidth<=innerWidth")
        p.click("#help")
        p.click("#resetDemo")
        assert p.inner_text(".donut b") == "5"
        assert p.locator(".bars b").all_text_contents() == list("1100001")
        assert not p.locator('[data-open="MẪU-06"]').count()
        p.click('[data-open="MẪU-01"]')
        p.click("#read")
        p.click("#samplePhoto")
        p.press("#aim", "Enter")
        old = p.locator("canvas").element_handle()
        p.click("#again")
        p.set_input_files("#image", dict(name="bad.png", mimeType="image/png", buffer=b"bad"))
        p.get_by_text("Không mở được ảnh.", exact=False).first.wait_for()
        p.click("#abort")
        assert old.evaluate("e=>e.isConnected") and p.inner_text("#observed") == "Tím"
        p.press("#aim", "Escape")
        p.click("#read")
        p.click("#shoot")
        p.wait_for_selector("#snap:enabled")
        track = p.evaluate_handle("document.querySelector('video').srcObject.getVideoTracks()[0]")
        p.click("#snap")
        assert p.is_visible("#aim") and track.evaluate("t=>t.readyState") == "ended"
        assert not errors, errors
        assert p.evaluate("!localStorage.length && !sessionStorage.length")
        print(width, "PASS alignment, VN midnight, compound filters, empty, add/reset, keyboard, replace, virtual camera stop")
        p.close()


if __name__ == "__main__":
    handler = partial(Static, directory=str(Path(__file__).resolve().parents[1]))
    with ThreadingHTTPServer(("127.0.0.1", 0), handler) as server, sync_playwright() as pw:
        Thread(target=server.serve_forever, daemon=True).start()
        browser = pw.chromium.launch(args=["--use-fake-device-for-media-stream", "--use-fake-ui-for-media-stream"])
        try:
            run(browser, f"http://127.0.0.1:{server.server_port}/")
        finally:
            browser.close()
            server.shutdown()
