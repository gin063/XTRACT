"""电脑端预览服务：静态文件 + /api/tweet 代理（绕开浏览器跨域，逻辑与 x-card.js 的 main() 对应）。

运行：python preview_server.py   然后打开 http://localhost:8765/preview.html
"""
import base64
import json
import re
import time
import urllib.request
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import parse_qs, urlparse

ROOT = Path(__file__).parent
UA = {"User-Agent": "Mozilla/5.0 XTRACT-preview"}


def fetch(url: str) -> bytes:
    with urllib.request.urlopen(urllib.request.Request(url, headers=UA), timeout=20) as r:
        return r.read()


def data_url(url: str) -> str:
    mime = "image/png" if re.search(r"\.png(\?|$)", url, re.I) else "image/jpeg"
    return f"data:{mime};base64,{base64.b64encode(fetch(url)).decode()}"


def load_sample(with_quote: bool = False) -> dict:
    name = "quote_tweet.json" if with_quote else "tweet.json"
    tweet = json.loads((ROOT / "sample" / name).read_text(encoding="utf-8"))
    local = lambda f: "data:image/jpeg;base64," + base64.b64encode((ROOT / "sample" / f).read_bytes()).decode()
    out = {
        "tweet": tweet,
        "avatar": local("avatar.jpg"),
        "photos": [{"src": local(p["file"]), "width": p["width"], "height": p["height"], "video": False}
                   for p in tweet.get("media", {}).get("photos", [])],
    }
    q = tweet.get("quote")
    if q and q.get("type") != "tombstone" and q.get("author"):
        out["quote"] = {
            "avatar": local(q["author"].get("avatar_file", "avatar.jpg")),
            "photos": [{"src": local(p["file"]), "width": p["width"], "height": p["height"], "video": False}
                       for p in q.get("media", {}).get("photos", [])],
        }
    return out


def sized_photo(url: str) -> str:
    return re.sub(r"\?.*$", "", url) + "?name=medium" if re.search(r"pbs\.twimg\.com/media/", url, re.I) else url


def extract_assets(t: dict, depth: int = 0) -> dict:
    av = (t.get("author") or {}).get("avatar_url") or ""
    avatar = data_url(re.sub(r"_(normal|bigger|200x200)\.", "_400x400.", av)) if av else ""
    media = t.get("media") or {}
    photos = []
    items = (media.get("all") or (media.get("photos", []) + media.get("videos", [])))[:4]
    for p in items:
        is_video = p.get("type") in ("video", "gif")
        src = p.get("thumbnail_url") if is_video else sized_photo(p["url"])
        if src:
            photos.append({"src": data_url(src), "width": p.get("width"), "height": p.get("height"), "video": is_video})
    cover_url = (((t.get("article") or {}).get("cover_media") or {}).get("media_info") or {}).get("original_img_url") or ""
    article_cover = ""
    if cover_url:
        try:
            article_cover = data_url(sized_photo(cover_url))
        except Exception:
            article_cover = ""
    article_media = {}
    if depth == 0 and isinstance((t.get("article") or {}).get("media_entities"), list):
        for me in t["article"]["media_entities"]:
            mid = str(me.get("media_id") or "")
            mi = me.get("media_info") or {}
            u = mi.get("original_img_url") or mi.get("preview_image_url") or ""
            if mid and u and mid not in article_media:
                try:
                    article_media[mid] = data_url(sized_photo(u))
                except Exception:
                    pass
    out = {"avatar": avatar, "photos": photos, "articleCover": article_cover, "articleMedia": article_media}
    q = t.get("quote")
    if depth < 2 and q and q.get("type") != "tombstone" and q.get("author"):
        out["quote"] = extract_assets(q, depth + 1)
    return out


def needs_translation(t: dict, lang: str) -> bool:
    if not t or not lang or (t.get("translation") or {}).get("text"):
        return False
    src = str(t.get("lang") or "").lower()
    if src in ("zxx", "qam", "qme", "qht", "qst", "art"):
        return False
    target_base = lang.lower().split("-")[0]
    if src and (src == lang.lower() or src.split("-")[0] == target_base):
        return False
    plain = re.sub(r"@\w+", "", re.sub(r"https?://\S+", "", str(t.get("text") or ""), flags=re.I)).strip()
    if len(plain) < 2:
        return False
    if target_base == "zh" and re.search(r"[\u4e00-\u9fff]", plain) and not re.search(r"[A-Za-z\u3040-\u30ff\uac00-\ud7af]", plain):
        return False
    return True


def fetch_tweet(user: str, tid: str, lang: str = "") -> dict:
    suffix = f"/{urllib.request.quote(lang)}" if lang else ""
    url = f"https://api.fxtwitter.com/{user}/status/{tid}{suffix}"
    out = json.loads(fetch(url))
    for _ in range(2):
        if out.get("code") != 200 or not needs_translation(out.get("tweet") or {}, lang):
            break
        time.sleep(0.45)
        try:
            retry = json.loads(fetch(url))
            if retry.get("code") == 200 and retry.get("tweet"):
                out = retry
        except Exception:
            pass
    return out


def enrich_quote(t: dict, lang: str = "", depth: int = 0) -> None:
    q = t.get("quote")
    if not q or q.get("type") == "tombstone" or not q.get("id") or not (q.get("author") or {}).get("screen_name") or depth >= 2:
        return
    if depth == 1 and not needs_translation(q, lang):
        return
    try:
        q_res = fetch_tweet(q["author"]["screen_name"], q["id"], lang)
        if q_res.get("code") == 200 and q_res.get("tweet"):
            if not (q_res["tweet"].get("translation") or {}).get("text") and (q.get("translation") or {}).get("text"):
                q_res["tweet"]["translation"] = q["translation"]
            t["quote"] = q_res["tweet"]
            if depth == 0:
                enrich_quote(t["quote"], lang, 1)
    except Exception:
        pass


def load_live(link: str, lang: str = "") -> dict:
    m = re.search(r"(?:(?:mobile\.)?(?:x|twitter))\.com/([^/?#]+)/status(?:es)?/(\d+)", link, re.I)
    if not m:
        raise ValueError("没找到 X 帖子链接")
    if lang.lower() in ("zh", "cn", "zh-hans"):
        lang = "zh-cn"
    res = fetch_tweet(m[1], m[2], lang)
    if res.get("code") != 200:
        raise ValueError(f"FxTwitter 返回 {res.get('code')}: {res.get('message')}")
    t = res["tweet"]
    enrich_quote(t, lang, 0)
    return {"tweet": t, **extract_assets(t, 0)}


class Handler(SimpleHTTPRequestHandler):
    def __init__(self, *a, **kw):
        super().__init__(*a, directory=str(ROOT), **kw)

    def do_GET(self):
        u = urlparse(self.path)
        if u.path != "/api/tweet":
            return super().do_GET()
        qs = parse_qs(u.query)
        link = qs.get("url", ["sample"])[0]
        lang = qs.get("lang", [""])[0].strip()
        try:
            payload = load_sample(link == "sample-quote") if link in ("sample", "sample-quote") else load_live(link, lang)
            body, code = json.dumps(payload), 200
        except Exception as e:  # 预览工具：把错误原样回给页面
            body, code = json.dumps({"error": str(e)}, ensure_ascii=False), 500
        data = body.encode()
        self.send_response(code)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(data)))
        self.end_headers()
        self.wfile.write(data)


if __name__ == "__main__":
    print("预览地址：http://localhost:8765/preview.html")
    ThreadingHTTPServer(("127.0.0.1", 8765), Handler).serve_forever()
