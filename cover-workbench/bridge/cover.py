#!/usr/bin/env python3
"""Verify a portable cover project and exchange it with the installed Skill."""
import argparse
import base64
import hashlib
import json
import re
import subprocess
import sys
from pathlib import Path

FORMAT = "social-cover-workbench/1"
ID = re.compile(r"[A-Za-z0-9_-]{1,80}")
MODE_NAMES = {"A":"A_DOUYIN","B":"B_WECHAT_CHANNELS","C":"C_XIAOHONGSHU","D":"D_XIANYU",
              "E":"E_TAOBAO_TMALL","F":"F_DOUYIN_MALL","G":"G_DOUYIN_LIVE","H":"H_TAOBAO_LIVE"}
OUTPUT = {"3:4":(1080,1440),"4:5":(1080,1350),"1:1":(1080,1080),"9:16":(1080,1920),"16:9":(1920,1080)}
PATCH_KEYS = {"main","sub","extra","cta"}


def sha(data):
    return hashlib.sha256(data).hexdigest()


def load(path):
    if path.stat().st_size>11*1024**2:
        raise ValueError("Input file exceeds maximum size")
    return json.loads(path.read_text(encoding="utf-8"))


def write(path,value):
    with path.open("x",encoding="utf-8") as file:
        json.dump(value,file,ensure_ascii=False,indent=2)


def validate(packet):
    if packet.get("format")!=FORMAT or not ID.fullmatch(packet["id"]) or packet["direction"]!="workbench-request":
        raise ValueError("Only a versioned workbench request is accepted")
    draft=packet["draft"]
    if draft["mode"] not in MODE_NAMES or draft["ratio"] not in OUTPUT:
        raise ValueError("Platform or ratio is outside the workbench contract")
    if not all(isinstance(draft[k],str) and draft[k].strip() for k in ("main","audience","decision","body")):
        raise ValueError("Cover title, audience, decision and body are required")
    return draft


def original(draft):
    image=draft.get("image")
    if not image:
        return None,None
    header,contents=image["data"].split(",",1)
    types={"data:image/png;base64":"png","data:image/jpeg;base64":"jpg","data:image/webp;base64":"webp"}
    if header not in types or not ID.fullmatch(image["id"]):
        raise ValueError("Original image format is invalid")
    data=base64.b64decode(contents,validate=True)
    if len(data)>7*1024**2 or sha(data)!=image["sha256"]:
        raise ValueError("Original image exceeds the size limit or digest mismatches")
    return types[header],data


def prepare(packet,work):
    draft=validate(packet)
    ext,bytes_=original(draft)
    work.mkdir(parents=True,exist_ok=False)
    if bytes_ is not None:
        name="original."+ext
        (work/name).write_bytes(bytes_)
        source=[name]
    else:
        source=[]
    name="source-notes.md";source.append(name)
    (work/name).write_text(
        "受众　"+draft["audience"]+"\n客户决定　"+draft["decision"]+
        "\n证据状态　"+draft["proof"]+"\n来源　"+draft["reference"]+"\n兑现位置　"+draft["bodyLocation"]+
        "\n\n正文　"+draft["body"],encoding="utf-8")
    width,height=OUTPUT[draft["ratio"]]
    task={
        "task_mode":"title_only","platform_modes":[MODE_NAMES[draft["mode"]]],"source_materials":source,
        "audience":draft["audience"],"shared_task":draft["decision"],
        "locked_copy":{key:draft[field] for key,field,lock in [("main","main","lockMain"),("subtitle","sub","lockSub")] if draft[lock]},
        "text_scope":["cover_main_title","cover_subtitle"],
        "output":{"count":1,"ratio":draft["ratio"],"width":width,"height":height,"format":"PNG"},
    }
    write(work/"task-input.json",task)
    write(work/"bound-request.json",{"request":packet["id"],"sha256":sha(json.dumps(packet,sort_keys=True,ensure_ascii=False).encode())})
    context_lines=packet["prompt"].splitlines()[1:]
    context_lines=[line.replace("输出：","当前画布规格：",1) if line.startswith("输出：") else line for line in context_lines]
    instructions=[
        "本次阶段为封面文案审读，交付修订文本与审读记录。","",*context_lines,"",
        *["定向参考 "+item["id"]+" · "+item["rule"] for item in packet.get("knowledgeRefs",[])],
        "请沿用当前意图、展示入口、原件和 V5.1／本平台文本合同。保持锁定字段逐字不变。",
        "从对应证据找发布可兑现的看点，比较适用的实质不同切入点。发布标题、正文不进入封面文案。",
        "产出仅包含本次授权的主副标题、可选补充文案或 CTA。根据本版本执行相应独立审读。",
        "回传稿须保留原包任务 ID。审核状态作为记录保存，外部效果需另验证。",
    ]
    (work/"request.txt").write_text("\n".join(instructions),encoding="utf-8")


def finish(packet,work,skill,patch_path,review_path,output):
    draft=validate(packet)
    original(draft)
    bound=load(work/"bound-request.json")
    if bound["request"]!=packet["id"] or bound["sha256"]!=sha(json.dumps(packet,sort_keys=True,ensure_ascii=False).encode()):
        raise ValueError("Request differs from intake")
    metadata=(skill/"SKILL.md").read_text(encoding="utf-8")
    version=re.search(r'version:\s*"?([\d.]+)',metadata)
    if not version or not (skill/"tools/cover_review.py").is_file():
        raise ValueError("Installed version has no compatible native cover-review runtime")
    if draft["mode"] not in "ABC":
        raise ValueError("Installed legacy review supports modes A–C only; use the current A–H Skill for D–H")
    patch=load(patch_path)
    if not patch or set(patch)-PATCH_KEYS or any(not isinstance(x,str) or len(x)>180 for x in patch.values()):
        raise ValueError("Result edits may only change selected cover text")
    for field,locked in [("main","lockMain"),("sub","lockSub")]:
        if draft[locked] and field in patch and patch[field]!=draft[field]:
            raise ValueError("Locked text changed: "+field)
    result_draft={**draft,**patch}
    if not result_draft["main"].strip():
        raise ValueError("Main cover text is empty")
    review=load(review_path)
    if review.get("review_scope")!="text_only":
        raise ValueError("This bridge uses the native text-only review stage")
    if review.get("copy_pair")!={key:result_draft[key] for key in ("main","sub")}:
        raise ValueError("Review is bound to a different cover text pair")
    run=subprocess.run([sys.executable,str(skill/"tools/cover_review.py"),str(review_path)],
                       text=True,capture_output=True,check=False)
    receipt=json.loads(run.stdout)
    if receipt["status"] not in {"HOLD","FAIL","TEXT_ONLY_TRIAL","TRIAL_RANKED"}:
        raise ValueError("Native review failed: "+str(receipt))
    write(work/"native-review-result.json",receipt)
    result_draft["receipt"]={"type":"native-editorial-check","status":receipt["status"],
                             "version":version[1],"sha256":sha(run.stdout.encode())}
    write(output,{"format":FORMAT,"direction":"skill-result","version":packet["version"],"id":packet["id"],
                  "assetRefs":packet["assetRefs"],"assetSource":packet.get("assetSource"),"knowledgeRefs":packet.get("knowledgeRefs",[]),"draft":result_draft})
    print(json.dumps({"output":str(output),"review":receipt["status"],"skill":version[1]}))


def main():
    cli=argparse.ArgumentParser(description=__doc__)
    cli.add_argument("operation",choices=["intake","return"])
    cli.add_argument("request",type=Path)
    cli.add_argument("--work",type=Path,required=True)
    for name in ("skill","patch","review","out"):
        cli.add_argument("--"+name,type=Path)
    args=cli.parse_args()
    packet=load(args.request)
    if args.operation=="intake":
        prepare(packet,args.work)
    elif all((args.skill,args.patch,args.review,args.out)):
        finish(packet,args.work,args.skill,args.patch,args.review,args.out)
    else:
        cli.error("return requires --skill --patch --review --out")

if __name__=="__main__":
    try:
        main()
    except (ValueError,TypeError,AttributeError,KeyError,OSError) as error:
        print(error,file=sys.stderr);sys.exit(2)
