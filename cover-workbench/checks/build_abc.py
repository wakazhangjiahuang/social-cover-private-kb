"""Publish the A–C authoring workspace alongside the original asset library."""
from hashlib import sha256
import json
from html import escape
from pathlib import Path
import re
import os
import shutil
from runpy import run_path
from subprocess import check_output, CalledProcessError, DEVNULL

from PIL import Image


FILES = ("prelude", "decision-core", "planning", "brief", "app", "renderer", "storage", "recipe", "library", "materials", "image-edit", "transport", "handoff", "execution", "bindings")
PLACEMENT = {
    "top": "标题区留在上部，主体偏下。",
    "left": "标题区留在左侧，主体放在画面右侧。",
    "bottom": "标题区留在下部，主体留在上部。",
}
CODE = "https://github.com/wakazhangjiahuang/social-cover-private-kb"


def read_json(path):
    return json.loads(path.read_bytes())


def js_value(value):
    return json.dumps(value, ensure_ascii=False).replace("<", "\\u003c")


def replace_once(source, token, replacement):
    if source.count(token) != 1:
        raise ValueError(f"Expected one {token} placeholder")
    return source.replace(token, replacement)


def build_authoring(root: Path, site: Path, styles: list, demo: dict):
    source = root / "cover-workbench/authoring"
    output = site / "abc"
    thumbs = output / "style-thumbs"
    thumbs.mkdir(parents=True, exist_ok=True)
    sync = read_json(root / "cover-workbench/data/sync.json")
    for path, digest in sync["entries"].items():
        if sha256((root / path).read_bytes()).hexdigest() != digest:
            raise ValueError(f"Knowledge checksum mismatch: {path}")
    revision = os.getenv("GITHUB_SHA", "")
    if not revision and (root / ".git").exists():
        try:
            revision = check_output(("git", "rev-parse", "HEAD"), cwd=root, text=True, stderr=DEVNULL).strip()
        except (OSError, CalledProcessError):
            pass
    revision = revision if re.fullmatch("[a-f0-9]{40}", revision) else None
    asset_ref = sync["source_ref"]
    manifests = [root / name for name in (
        "catalog/style-index.json", "styles/metadata.json", "styles/provenance.json"
    )]
    index, metadata, provenance = map(read_json, manifests)
    origins = {row["id"]: row for row in provenance["records"]}
    ids = {style["id"] for style in styles}
    if len(ids) != len(styles) or len(ids) != index["count"] or ids != metadata.keys() or ids != origins.keys():
        raise ValueError("Style IDs disagree across the index, editor metadata and provenance")
    digests = [sha256(path.read_bytes()).digest() for path in manifests]
    catalog = {
        "revision": revision or asset_ref,
        "indexSha256": digests[0].hex(),
        "fingerprint": sha256(b"".join(digests)).hexdigest(),
        "entries": [],
    }
    media = {}
    for style in styles:
        key = style["id"]
        if not re.fullmatch(r"[a-z0-9-]+", key):
            raise ValueError(f"Invalid style ID: {key}")
        image = style["image"]
        preset_path = style["preset_path"]
        if not re.fullmatch(r"styles/presets/[a-z0-9-]+\.json", preset_path):
            raise ValueError(f"Invalid preset path: {preset_path}")
        raw = (root / preset_path).read_bytes()
        if sha256(raw).hexdigest() != style["preset_sha256"]:
            raise ValueError(f"Preset checksum mismatch: {preset_path}")
        preset = json.loads(raw)
        hint = metadata[key]
        if preset.get("name") != style["name"] or not preset.get("prompt", "").strip():
            raise ValueError(f"Missing or misnamed preset: {key}")
        if origins[key]["source_image"]["sha256"] != image["sha256"]:
            raise ValueError(f"Provenance checksum mismatch: {key}")
        if not all(re.fullmatch(r"#[\da-fA-F]{6}", hint[color]) for color in ("bg", "fg", "accent")):
            raise ValueError(f"Invalid editor colors: {key}")
        with Image.open(site / image["path"]) as original:
            original.thumbnail((260, 340), Image.Resampling.LANCZOS)
            original.convert("RGB").save(thumbs / (key + ".webp"), "WEBP", quality=81)
        catalog["entries"].append({
            "id": key, "name": style["name"], "tags": style["tags"],
            "prompt": preset["prompt"], "presetPath": preset_path, "presetSha256": style["preset_sha256"],
            "image": image, "metadata": hint, "origin": origins[key],
            "reuseBoundary": style["reuse_boundary"],
            "placement": PLACEMENT[hint["layout"]],
            "source": f"{CODE}/blob/{asset_ref}/{preset_path}",
        })
        media[key] = {"thumb": f"./style-thumbs/{key}.webp", "original": "../" + image["path"]}
    with Image.open(root / "assets/photo1.png") as original:
        sample = original.convert("RGBA")
        sample.thumbnail((900, 1200), Image.Resampling.LANCZOS)
        sample.save(output / "sample.webp", "WEBP", quality=90)
    shutil.copyfile(root / "fonts/sans.otf", site / "fonts/sans.otf")

    css = "\n".join(
        f'@font-face{{font-family:"Cover Sans";src:url("../fonts/{file}") format("opentype");font-weight:{weight};font-display:swap}}'
        for file, weight in (("sans.otf", 400), ("sansBold.otf", 700))
    ) + "\n" + (source / "style.css").read_text(encoding="utf-8")
    (output / "style.css").write_text(css, encoding="utf-8")
    marketing, decision = decision_data(root)
    execution = run_path(str(root / "execution/v2.1/build_manifest.py"))["project"]()
    data = {"demo": demo, "subject": "./sample.webp", "staticPages": True,
            "marketing": marketing, "decision": decision, "knowledgeRef": asset_ref, "execution": execution}
    knowledge_dir = output / "knowledge"
    knowledge_dir.mkdir(exist_ok=True)
    put_knowledge_page(knowledge_dir, marketing, decision, execution)
    (knowledge_dir / "execution.json").write_text(js_value(execution), encoding="utf-8")
    js = "\n".join([f"const embedded={js_value(data)};const sourceCatalog={js_value(catalog)};const styleMedia={js_value(media)};",
                     (root / "execution/v2.1/decision.cjs").read_text(encoding="utf-8"),
                     *((source / (name + ".js")).read_text(encoding="utf-8") for name in FILES)])
    (output / "app.js").write_text(js, encoding="utf-8")
    (output / "styles.json").write_text(json.dumps(catalog,ensure_ascii=False),encoding="utf-8")
    html = (source / "page.html").read_text(encoding="utf-8")
    asset_version = (revision or asset_ref)[:12]
    html = replace_once(html, '<style>__CSS__</style>',
                        f'<link rel="stylesheet" href="./style.css?v={asset_version}"><meta name="cover-workbench-revision" content="{revision or "download-zip"}">')
    html = replace_once(html, '<script>const embedded=__DATA__;const sourceCatalog=__CATALOG__;const styleMedia=__STYLE_MEDIA__;\n__JS__\n</script>',
                        f'<script defer src="./app.js?v={asset_version}"></script>')
    (output / "index.html").write_text(html, encoding="utf-8")
    print(f"A–C authoring: {len(styles)} styles from {asset_version}")

def put_knowledge_page(out, marketing, decision, execution):
    parts = ['<!doctype html><html lang="zh-CN"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>封面工作台知识与评分口径</title><link rel="stylesheet" href="../style.css"><main><p><a href="../">返回工作台</a></p><h1>知识与评分口径</h1><p>规则分用于同一任务内比较，发布效果需独立验证。依据、命中项和风险在各候选下展开。</p>']
    parts.append(f'<h2>当前执行知识 {escape(execution["version"])}</h2><p>Manifest SHA-256 <code>{escape(execution["ref"])}</code> · <a href="./execution.json">公开规则索引</a></p>')
    for row in execution["domains"]:
        parts.append(f'<details><summary>{escape(row["label"])}</summary><p>{escape(row["decision"])}</p><p>{escape(row["evidence"])}</p><p>{escape(row["reject"])}</p></details>')
    parts.append(f'<p><a href="{escape(marketing["source"], quote=True)}">营销策略工作台 · 知演 V2.1 原索引</a></p>')
    for key,title in [("goals","业务目标"),("types","营销类型"),("strategies","策略方法"),("formats","内容形式"),("psych","受众分析")]:
        parts.append(f"<details><summary>{title}</summary>")
        for id, name, _, rule, ref in marketing["catalog"][key]:
            parts.append(f"<p id='{escape(id)}'><strong>{escape(id+' · '+name)}</strong> {escape(rule+' · '+ref)}</p>")
        parts.append("</details>")
    parts.append("<details><summary>封面决策模块与视觉结构</summary>")
    for row in decision["components"]:
        parts.append(f"<p id='{escape(row['id'])}'><b>{escape(row['id']+' · '+row['name'])}</b> {escape(row['decision'])}</p>")
    for row in decision["structures"]:
        parts.append(f"<p id='{escape(row['id'])}'><b>{escape(row['id']+' · '+row['name'])}</b> {escape(row['purpose'])}</p>")
    parts.append('</details><p><a href="../../#library">浏览视觉风格、信息结构、构图实例</a></p>')
    parts.append(f'<p>标题和钩子为表达参考。原库中未经验证的候选不作为效果证据。</p><ul><li><a href="{CODE}/blob/main/titles/candidates.json">标题候选</a></li><li><a href="{CODE}/blob/main/hooks/candidates.json">钩子候选</a></li><li><a href="{CODE}/blob/main/formulas/core-formulas.json">封面表达公式</a></li><li><a href="{CODE}/blob/main/cover-components.json">决策模块及字段</a></li></ul></main></html>')
    (out / "index.html").write_text("\n".join(parts), encoding="utf-8")


def decision_data(root):
    marketing = read_json(root / "cover-workbench/data/marketing-title.json")
    structures = read_json(root / "catalog/layout-family-taxonomy.json")["families"]
    layouts = read_json(root / "catalog/layout-index.json")["entries"]
    components = read_json(root / "cover-components.json")["components"]
    formulas = read_json(root / "formulas/core-formulas.json")["formulas"]
    def angle(row):
        name = row["category"]
        if re.search("证据|案例|真实", name): return "proof"
        if re.search("对比|异议|决策|避坑", name): return "contrast"
        if re.search("步骤|清单|方法|教程|收益", name): return "action"
        if re.search("问题|痛点", name): return "problem"
        return "scene"
    titles = read_json(root / "titles/candidates.json")
    hooks = read_json(root / "hooks/candidates.json")["items"]
    patterns = [{"id":r["id"],"category":r["category"],"angle":angle(r),"modules":r.get("modules",[])} for r in [*titles,*hooks]]
    decision = {"structures":structures, "layouts":[{
        "id":row["id"], "name":row["name"], "geometry":row["geometry_family"],"family":row["geometry_name"],
        "structures":row["structure_ids"],"image":"../"+row["image"]["path"],"thumb":"../"+row["thumbnail"]["path"]
    } for row in layouts], "components":components, "formulas":formulas,"patterns":patterns}
    return marketing, decision
