"""Build the release manifest of executable cover knowledge."""
from hashlib import sha256
import json
from pathlib import Path

ROOT = Path(__file__).resolve().parent
VERSION = "2.1.1"
PUBLIC_DOMAIN_FIELDS = ("domain_id", "label", "decision", "evidence", "reject", "angles")
DOMAIN_IDS = ("commercial-illustration", "ai-video", "ai-product-development", "longshouqiao_starry_hot_spring", "general")
FILES = {
    "decision.cjs": ("SCS-DECISION-1", "contract", True, True),
    "decision-cli.cjs": ("SCS-CLI-1", "tooling", False, True),
    "title-workflow.md": ("SCS-TITLE-WORKFLOW-1", "execution", False, True),
    "README.md": ("SCS-WORKFLOW-21", "execution", False, True),
    **{f"domains/{name}.json": ("SCS-DOMAIN-"+name, "domain", True, True) for name in DOMAIN_IDS},
}

def current():
    entries = []
    for name, (entry_id, category, public, default) in FILES.items():
        entries.append({"asset_id": entry_id, "path":name, "category":category,
                        "version":VERSION, "sha256":sha256((ROOT/name).read_bytes()).hexdigest(),
                        "source_pointer":name, "default_retrieval":default,
                        "visibility":"public", "pages_projection":public})
    previous = json.loads((ROOT.parent.parent/"config/knowledge-locator-v2.0.json").read_bytes())
    refs = {
        "base": previous["base_snapshot"],
        "platform_and_four_level_copy": previous["overlay"],
        "copy_roles": {"ref":"10cf0a17d9960ad14a385175b09cca689ab73a04",
                       "path":"cover-copy/cover-copy-v5.1.md",
                       "sha256":sha256((ROOT.parent.parent/"cover-copy/cover-copy-v5.1.md").read_bytes()).hexdigest()},
    }
    return {"id":"SCS-EXEC-2.1.1","version":VERSION,"contract":"social-cover-decision/2",
            "entries":entries,"inherits":refs,
            "scopes":{
                "current":["execution/v2.1/manifest.json", "cover-copy/cover-copy-v5.1.md", "v2.0/platform-modes", "v2.0/copy-architecture"],
                "inspiration_only":["titles/candidates.json","hooks/candidates.json","formulas/core-formulas.json","cover-workbench/data/marketing-title.json"],
                "historical_only":["cover-copy/cover-copy-v4.md","cover-copy/cover-copy-v5.md","cover-copy/cover-copy-v6.md","workflow/knowledge.md","config/knowledge-locator.json"],
                "approved_expression_only":["cover-copy/illustration-title-cases-v4.json","cover-copy/illustration-note-alignment-v1.json","cover-copy/hot-spring-positive-cases-v2.json"],
                "visual_on_demand":["catalog","covers","styles"],
                "restricted_sources":"User-authorized input only. Never bundled, indexed or used as evidence by public Pages."
            }}

def digest(raw):
    return sha256(raw).hexdigest()

def project():
    raw=(ROOT/"manifest.json").read_bytes()
    registry=json.loads(raw)
    if registry!=current():
        raise ValueError("The execution manifest is stale or edited. Rebuild and verify it.")
    public_domains=[]
    for entry in registry["entries"]:
        if entry["category"]!="domain" or not entry["pages_projection"] or entry["visibility"]!="public":
            continue
        data=json.loads((ROOT/entry["path"]).read_bytes())
        public_domains.append({**{field:data[field] for field in PUBLIC_DOMAIN_FIELDS},
                               **{key:entry[key] for key in ("asset_id","sha256","source_pointer")}})
    return {"version":VERSION,"ref":digest(raw),"asset_id":registry["id"],"domains":public_domains}

if __name__=="__main__":
    (ROOT/"manifest.json").write_text(json.dumps(current(),ensure_ascii=False,indent=2)+"\n",encoding="utf-8")
