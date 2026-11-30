"""Publish the A–C authoring workspace alongside the original asset library."""
from hashlib import sha256
import json
from pathlib import Path
import re
import shutil
from subprocess import check_output

from PIL import Image


FILES = ("prelude", "brief", "app", "renderer", "storage", "recipe", "transport", "bindings")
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
    revision = check_output(("git", "rev-parse", "HEAD"), cwd=root, text=True).strip()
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
        "revision": revision,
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
            "source": f"{CODE}/blob/{revision}/{preset_path}",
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
    data = {"demo": demo, "subject": "./sample.webp", "staticPages": True}
    js = "\n".join([f"const embedded={js_value(data)};const sourceCatalog={js_value(catalog)};const styleMedia={js_value(media)};",
                     *((source / (name + ".js")).read_text(encoding="utf-8") for name in FILES)])
    (output / "app.js").write_text(js, encoding="utf-8")
    html = (source / "page.html").read_text(encoding="utf-8")
    asset_version = revision[:12]
    html = replace_once(html, '<style>__CSS__</style>',
                        f'<link rel="stylesheet" href="./style.css?v={asset_version}"><meta name="cover-workbench-revision" content="{revision}">')
    html = replace_once(html, '<script>const embedded=__DATA__;const sourceCatalog=__CATALOG__;const styleMedia=__STYLE_MEDIA__;\n__JS__\n</script>',
                        f'<script defer src="./app.js?v={asset_version}"></script>')
    (output / "index.html").write_text(html, encoding="utf-8")
    print(f"A–C authoring: {len(styles)} styles from {revision[:12]}")
