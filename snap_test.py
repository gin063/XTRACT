"""无头浏览器自测：打开预览页 → 调用与手机端相同的 __longshotSnap() → 存 PNG。

用法：python snap_test.py [输出路径] [帖子链接|sample] [light|dark] [语言代码]
前提：preview_server.py 已在运行。
"""
import base64
import sys

from playwright.sync_api import sync_playwright

out = sys.argv[1] if len(sys.argv) > 1 else "snap.png"
link = sys.argv[2] if len(sys.argv) > 2 else ""
theme = sys.argv[3] if len(sys.argv) > 3 else "light"
lang = sys.argv[4] if len(sys.argv) > 4 else ""

with sync_playwright() as p:
    b = p.chromium.launch(channel="chrome")  # 用本机 Chrome，不另下浏览器
    page = b.new_page()
    page.goto("http://127.0.0.1:8765/preview.html", timeout=30000)
    page.wait_for_function("document.getElementById('msg').textContent.includes('张图')", timeout=60000)
    if link or theme != "light" or lang:
        page.fill("#url", "" if link == "sample" else link)
        page.select_option("#theme", theme)
        page.select_option("#lang", lang)
        page.evaluate("document.getElementById('msg').textContent=''")
        page.click("#go")
        page.wait_for_function("document.getElementById('msg').textContent.includes('张图') || document.getElementById('msg').textContent.includes('出错')", timeout=60000)
    print(page.inner_text("#msg"))
    page.wait_for_function("document.getElementById('frame').contentWindow.__longshotSnap", timeout=10000)
    url = page.evaluate("document.getElementById('frame').contentWindow.__longshotSnap()")
    open(out, "wb").write(base64.b64decode(url.split(",")[1]))
    print("saved", out)
    b.close()
