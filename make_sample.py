"""生成预览用示例数据（虚构作者与内容）。运行一次即可。"""
import json
from pathlib import Path

from PIL import Image, ImageDraw

D = Path(__file__).parent / "sample"
D.mkdir(exist_ok=True)


def gradient(w, h, c1, c2):
    img = Image.new("RGB", (w, h))
    px = img.load()
    for y in range(h):
        for x in range(w):
            t = (x / w + y / h) / 2
            px[x, y] = tuple(int(c1[i] + (c2[i] - c1[i]) * t) for i in range(3))
    return img


av = gradient(400, 400, (255, 140, 60), (220, 60, 90))
ImageDraw.Draw(av).ellipse((120, 90, 280, 250), fill=(255, 230, 200))
ImageDraw.Draw(av).ellipse((70, 270, 330, 520), fill=(255, 230, 200))
av.save(D / "avatar.jpg", quality=90)

p1 = gradient(800, 500, (30, 60, 120), (90, 170, 220))
ImageDraw.Draw(p1).ellipse((520, 60, 680, 220), fill=(255, 220, 120))
ImageDraw.Draw(p1).polygon([(0, 500), (260, 220), (520, 500)], fill=(20, 40, 70))
p1.save(D / "photo1.jpg", quality=88)

p2 = gradient(800, 800, (240, 240, 230), (200, 210, 190))
d = ImageDraw.Draw(p2)
for i in range(6):
    d.rectangle((80, 100 + i * 100, 80 + 600 - i * 70, 160 + i * 100), fill=(60 + i * 25, 120, 90))
p2.save(D / "photo2.jpg", quality=88)

text = """关于「长期主义」，我想写点这一年里真正改变我做事方式的东西。不是鸡汤，是几条我反复验证过的笨办法。

1. 先写下来，再动手。
每次开始一个新项目，我都会先用 30 分钟写一页纸：要解决什么问题、怎么判断解决了、最可能在哪里翻车。写不清楚的，说明我还没想清楚。这一页纸后来救了我很多次。

2. 把「完成」定义得非常具体。
「把网站做好」不是目标，「首页加载时间降到 1.5 秒以内，并且移动端跳出率下降 10%」才是。目标越具体，越不容易自我欺骗。

3. 每周留一个下午不干活。
只看、只想、只整理。很多关键判断都是在这个下午出现的，而不是在忙碌的会议里。

4. 少做一点，做完一点。
同时推进五件事的结果，往往是五件事都做到 80%。而 80% 的东西几乎没有价值。我现在的规则是：手上最多两件事，一件没收尾，就不开新的。

5. 和比自己厉害的人保持联系。
不是为了拿资源，而是为了校准。@longterm_lab 这类社区给了我很多反馈，有时候一句「你这个方向不对」能省下三个月。

6. 记录失败，比记录成功更有用。
我有一个文档专门记「这次哪里判断错了」。翻回去看，会发现错误高度重复：低估时间、高估别人的兴趣、忽视维护成本。

最后，长期主义不是「慢」，而是「不浪费」。每一步都算数，才能真正走得远。

完整的复盘模板我放在这里了：https://example.com/notes/long-term-template-2026 ，欢迎自取 🙌

#长期主义 #个人成长"""

tweet = {
    "id": "1990000000000000000",
    "url": "https://x.com/lin_writes/status/1990000000000000000",
    "text": text,
    "created_timestamp": 1763375400,
    "author": {
        "name": "林间写字的人",
        "screen_name": "lin_writes",
        "avatar_url": "",
        "verification": {"verified": True, "type": "individual"},
    },
    "replies": 386,
    "retweets": 2417,
    "likes": 18342,
    "bookmarks": 9120,
    "views": 1286000,
    "is_note_tweet": True,
    "replying_to": None,
    "media": {"photos": [
        {"file": "photo1.jpg", "width": 800, "height": 500},
        {"file": "photo2.jpg", "width": 800, "height": 800},
    ]},
}
(D / "tweet.json").write_text(json.dumps(tweet, ensure_ascii=False, indent=2), encoding="utf-8")

q_av = gradient(400, 400, (40, 120, 210), (20, 60, 140))
ImageDraw.Draw(q_av).rectangle((120, 120, 280, 280), fill=(220, 240, 255))
q_av.save(D / "quote_avatar.jpg", quality=90)

quote_tweet = {
    "id": "1990000000000000001",
    "url": "https://x.com/lin_writes/status/1990000000000000001",
    "text": "非常同意最后一句：把「完成」定义成具体指标，能直接过滤掉八成伪需求。\n\n我们团队上个月也做了同样的复盘，最有效的是在立项表里加一栏「怎么证伪」。",
    "created_timestamp": 1763400000,
    "author": {
        "name": "陈野",
        "screen_name": "chenye_dev",
        "avatar_url": "",
        "verification": {"verified": True, "type": "business"},
    },
    "replies": 29,
    "retweets": 184,
    "likes": 1520,
    "bookmarks": 412,
    "views": 68400,
    "is_note_tweet": False,
    "replying_to": None,
    "media": {"photos": []},
    "quote": {
        "id": "1990000000000000000",
        "url": "https://x.com/lin_writes/status/1990000000000000000",
        "text": "关于「长期主义」，我想写点这一年里真正改变我做事方式的东西。\n\n2. 把「完成」定义得非常具体：\n「首页加载时间降到 1.5 秒以内，并且移动端跳出率下降 10%」才是目标。\n\n#长期主义 @longterm_lab",
        "created_timestamp": 1763375400,
        "author": {
            "name": "林间写字的人",
            "screen_name": "lin_writes",
            "avatar_file": "quote_avatar.jpg",
            "verification": {"verified": True, "type": "individual"},
        },
        "media": {"photos": [
            {"file": "photo1.jpg", "width": 800, "height": 500},
        ]},
    },
}
(D / "quote_tweet.json").write_text(json.dumps(quote_tweet, ensure_ascii=False, indent=2), encoding="utf-8")
print("ok")
