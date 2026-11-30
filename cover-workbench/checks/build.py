"""Build the public Pages artifact from indexed files and explicit entry points."""
import hashlib
import json
import re
from pathlib import Path
import shutil
from PIL import Image

from build_abc import build_authoring

PROJECT = Path(__file__).resolve().parents[1]
ROOT = PROJECT.parent
SITE = ROOT / "_cover_site"
PHOTOS = re.compile(r"(covers/[a-z]+/[A-Za-z0-9_-]+\.png|thumbs/[A-Za-z0-9_-]+\.jpg|styles/images/[A-Za-z0-9_-]+\.(png|jpg|jpeg|webp))")
PUBLIC = ["START.html", "workbench/START.html", "fonts/OFL-and-copyright.txt", "fonts/sansBold.otf"]

def load(path):
    return json.loads((ROOT / path).read_text(encoding="utf-8"))

def source(record, path):
    return {"path":path, "id":record["id"]}

def copy(path):
    target = SITE / path
    target.parent.mkdir(parents=True, exist_ok=True)
    shutil.copyfile(ROOT / path,target)

def image(ref):
    path = ref["path"]
    if not PHOTOS.fullmatch(path):
        raise ValueError(f"Unapproved media path {path}")
    data = (ROOT / path).read_bytes()
    if hashlib.sha256(data).hexdigest() != ref["sha256"]:
        raise ValueError(f"Media hash mismatch {path}")
    if "width" in ref:
        with Image.open(ROOT / path) as img:
            assert img.size == (ref["width"],ref["height"]),path
            img.verify()
    copy(path)
    return {key:ref[key] for key in ("path","sha256","width","height") if key in ref}

def build():
    if SITE.exists():
        shutil.rmtree(SITE)
    SITE.mkdir()
    for path in PUBLIC:
        copy(path)
    plays=load("cover-workbench/data/playbooks.json")
    assert tuple(plays["routes"])==tuple("ABCDEFGH")
    assert len({rule["id"] for rule in plays["sources"]})==len(plays["sources"])
    rule_ids={rule["id"] for rule in plays["sources"]}
    for card in plays["recipes"]:
        assert set(re.findall(r"\{\{(\w+)\}\}",card["main"]+card["subtitle"])) <= set(card["requires"])
        assert set(card["refs"])<=rule_ids
    layouts=load("catalog/layout-index.json")["entries"]
    styles=load("catalog/style-index.json")["entries"]
    metadata=load("styles/metadata.json")
    assets=[]
    for item in layouts:
        assets.append({
            "id":item["id"],"title":item["name"],"kind":"layout","image":image(item["image"]),
            "thumb":image(item["thumbnail"])["path"],"mode":item["platform_mode"],
            "group":item["geometry_name"],"structures":item["structure_ids"],"tags":item["keywords"],
            "description":item["reuse_boundary"],"status":"AI 合成构图示例",
            "source":source(item,"catalog/layout-index.json")
        })
    for item in styles:
        hint=metadata.get(item["id"],{})
        assets.append({
            "id":item["id"],"title":item["name"],"kind":"style","image":image(item["image"]),
            "thumb":item["image"]["path"],"mode":"","group":"视觉风格","structures":[],"tags":item["tags"],
            "description":"参考图用于比较视觉语言。拾取配色使用编辑建议值。","status":"风格原图",
            "source":source(item,item["preset_path"]),"palette":{key:hint[key] for key in ("bg","fg","accent") if key in hint}
        })
    generated=load("cover-copy/illustration-note-alignment-v1.json")
    chosen={"XHS-AC02","XHS-AC04","DY-AC01","WX-AC02"}
    routes={"小红书":"C","抖音":"A","微信视频号":"B"}
    for item in generated["records"]:
        if item["id"] not in chosen:
            continue
        assets.append({
            "id":item["id"],"title":item["content_task"],"kind":"case","mode":routes[item["platform"]],
            "group":"封面与正文","structures":[],"tags":["商业插画",item["platform"]],
            "main":item["cover_main_title"],"sub":item["cover_subtitle"],"audience":item["audience"],
            "body":item["note_body"],"early":item["opening_0_3_locked"],"status":"原库脚本对照 · 用户素材",
            "source":source(item,"cover-copy/illustration-note-alignment-v1.json")
        })
    assets.append({"id":"ZY-CVR-LAUNCH","title":"一件新品怎么验上新","kind":"demo","mode":"C","group":"封面与正文","structures":[],"tags":["AI 系列产品","自主上新"],"status":"知识库演练 · 待录屏","source":{"path":"cover-workbench/data/playbooks.json","id":"ZY-CVR-LAUNCH"}})
    all_ids=[row["id"] for row in assets]+[r["id"] for r in plays["recipes"]]
    assert len(set(all_ids))==len(all_ids)
    index={"content":plays,"assets":assets}
    catalog=SITE/"catalog.js"
    catalog.write_text("const COVER_LIBRARY = "+json.dumps(index,ensure_ascii=False).replace("<","\\u003c")+";\n",encoding="utf-8")
    assert len(layouts)==64
    for path in sorted((PROJECT/"src").iterdir()):
        shutil.copyfile(path,SITE/path.name)
    build_authoring(ROOT, SITE, styles, plays["demo"])
    (SITE/".nojekyll").touch()
    print(f'Pages: {len(layouts)} layouts, {len(styles)} styles, {len(assets)-len(layouts)-len(styles)} cases, {len(plays["recipes"])} templates')

if __name__ == "__main__":
    build()
