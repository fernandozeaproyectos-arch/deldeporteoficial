"""Solo lectura. python scripts/observar-directo.py > visibilidad.jsonl
Usa Playwright y Chromium ya instalados. Una muestra de las cuatro páginas.
No navega a TikTok, no contabiliza clics y no envía eventos de analítica.
"""
import datetime
import json
import shutil
import os
from zoneinfo import ZoneInfo
from playwright.sync_api import sync_playwright

base = "https://deldeporte.com"
paths = ["/", "/corresponsales", "/corresponsales/el-kelbys",
         "/proyectos/desde-madrid-con-el-kelbys"]


def route(req):
    r = req.request
    if (r.method == "GET" and r.url.startswith(base + "/")
            and r.resource_type in {"document", "script", "stylesheet", "fetch", "xhr"}):
        req.continue_()
    else:
        req.abort()


with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path=shutil.which("chromium"))
    ctx = browser.new_context(viewport={"width": 390, "height": 844}, is_mobile=True,
                              has_touch=True, service_workers="block",
                              ignore_https_errors=os.getenv("LOCAL_TEST_PROXY") == "1")
    ctx.route("**/*", route)
    pages = []
    for path in paths:
        t = ctx.new_page()
        try:
            response = t.goto(base + path, wait_until="domcontentloaded", timeout=30000)
            pages.append((path, t, response.status))
        except Exception as error:
            print(json.dumps(dict(path=path, error=str(error).splitlines()[0][:120])), flush=True)
    if pages:
        pages[0][1].wait_for_timeout(12500)
    for path, t, status in pages:
        cards = t.locator('article:has(a[href="/corresponsales/el-kelbys"])')
        links = cards.locator('a[href$="/live"]:visible').evaluate_all(
            "(xs)=>xs.map(x=>x.href).filter(h=>/^https:\\/\\/www\\.tiktok\\.com\\/@(elkelbys|deldeporte)\\/live$/.test(h))")
        print(json.dumps(dict(madrid=datetime.datetime.now(ZoneInfo("Europe/Madrid")).isoformat(),
                              path=path, status=status, links=links)), flush=True)
    browser.close()
