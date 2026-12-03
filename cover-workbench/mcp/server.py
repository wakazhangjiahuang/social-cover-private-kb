"""Local read-only MCP for the Social Cover Workbench."""
import hashlib
import json
from pathlib import Path
import re
import subprocess
import sys
from typing import Literal
from runpy import run_path

from mcp.server.fastmcp import FastMCP

ROOT = Path(__file__).resolve().parents[2]
sys.path[:0] = [str(ROOT / "tools"), str(ROOT / "cover-workbench/checks")]
import retrieve
from build_abc import decision_data

SYNC = json.loads((ROOT / "cover-workbench/data/sync.json").read_text(encoding="utf-8"))
SERVER = FastMCP("social-cover-workbench", instructions=(
    "Use cover_status to identify the snapshot. For A–C use cover_plan for rule-assisted drafts and cover_execution_knowledge for current evidence rules. "
    "For A–H consult the pinned Skill locator. A shortlist is not a verified campaign outcome."
))
Platform = Literal["A", "B", "C", "D", "E", "F", "G", "H"]
Route = Literal["xhs", "xhsFeed", "dy", "dySearch", "wx", "wxFeed",
                "dyProfile", "dyShare", "wxFriends", "wxProfile", "xhsProfile", "xhsShare"]


def execution_index():
    return run_path(str(ROOT / "execution/v2.1/build_manifest.py"))["project"]()


def verify(relative, digest):
    path = ROOT / relative
    if not path.resolve().is_relative_to(ROOT) or not path.is_file():
        raise ValueError(f"Missing file in repository: {relative}")
    if hashlib.sha256(path.read_bytes()).hexdigest() != digest:
        raise ValueError(f"Checksum mismatch: {relative}")


def check(*paths):
    for path in paths or tuple(SYNC["entries"]):
        verify(path, SYNC["entries"][path])


@SERVER.tool()
def cover_status() -> dict:
    """Verify local knowledge hashes and return workbench and fixed Skill locator URLs."""
    check()
    locator = json.loads((ROOT / SYNC["skill_locator"]).read_text(encoding="utf-8"))
    prefix = "https://github.com/" + locator["repository"]
    return {"homepage": SYNC["homepage"], "knowledge_ref": SYNC["source_ref"],
            "verified_index_files": len(SYNC["entries"]),
            "execution_ref": execution_index()["ref"],
            "skill_locator": prefix + "/blob/" + SYNC["source_ref"] + "/" + SYNC["skill_locator"],
            "skill_base": locator["base_snapshot"], "skill_overlay": locator["overlay"]}


@SERVER.tool()
def cover_execution_knowledge(domain: str, platform: Platform, surface: str) -> dict:
    """Return the selected execution track and version used by Skill and Pages."""
    if domain not in {row["domain_id"] for row in execution_index()["domains"]}:
        raise ValueError("Unknown execution track")
    result = subprocess.run(["node", str(ROOT / "execution/v2.1/decision-cli.cjs"),
                             "retrieve", domain, platform, surface],
                            capture_output=True, text=True, timeout=10)
    if result.returncode:
        raise ValueError(result.stderr.strip())
    return json.loads(result.stdout)


@SERVER.tool()
def cover_search(kind: Literal["style", "structure", "layout", "component", "title", "hook", "formula", "marketing"],
                 id: str = "", query: str = "", structure: str = "",
                 platform: Platform | None = None, limit: int = 6) -> dict:
    """Search stable asset IDs or keywords. Title and hook candidates are reference only."""
    if not 1 <= limit <= 24 or len(query) > 200:
        raise ValueError("limit must be 1–24; query must be at most 200 characters")
    key = id.strip() or None
    if kind == "style":
        check("catalog/style-index.json")
        result = retrieve.styles(id=key, query=query, include_prompt=False, limit=limit)
        for row in result["records"]:
            verify(row["preset_path"], row["preset_sha256"])
            verify(row["image"]["path"], row["image"]["sha256"])
            row["source_preset"] = retrieve.read(row["preset_path"])
        return result
    if kind == "layout":
        check("catalog/layout-index.json")
        result = retrieve.layouts(id=key, query=query, structure=structure or None,
                                  platform=platform if platform in retrieve.MODES else None, limit=limit)
        for row in result["records"]:
            verify(row["image"]["path"], row["image"]["sha256"])
        return {**result, "requested_platform": platform, "platform_rule_verified": False}
    if kind in {"structure", "marketing"}:
        path = ("catalog/layout-family-taxonomy.json" if kind == "structure"
                else "cover-workbench/data/marketing-title.json")
        check(path)
        source = retrieve.read(path)
        rows = (source["families"] if kind == "structure" else [
            {"id": code, "name": name, "category": group, "rule": rule, "reference": ref}
            for values in source["catalog"].values() for code, name, group, rule, ref in values
        ])
        selected = [row for row in rows if (not key or row["id"] == key) and retrieve.matches(row, query)]
        return {"kind": kind, "total": len(selected), "source_path": path, "records": selected[:limit]}
    path, _ = retrieve.RECORDS[kind]
    check(path)
    result = retrieve.records(kind, id=key, query=query, limit=limit)
    if kind in {"title", "hook"}:
        result["scope"] = "REFERENCE_ONLY: check applicability and campaign evidence before use"
    return result


@SERVER.tool()
def cover_plan(audience: str, subject: str, method: str, route: Route = "xhs",
               goal: str = "click", secondary: str = "", marketing: str = "", format: str = "",
               product: str = "", awareness: str = "", friction: str = "", body: str = "",
               proof: Literal["none", "draft", "demo", "case", "data"] = "none",
               observable: str = "", evidence_id: str = "", evidence_pointer: str = "",
               next_action: str = "") -> dict:
    """Return A–C rule-assisted drafts. Send actual copy and evidence to editorial review before approval."""
    values = (audience, subject, method)
    if any(not field.strip() for field in values) or any(len(field) > maximum for field, maximum in zip(values, (80, 38, 70))):
        raise ValueError("audience, subject and method are required and must fit the brief field lengths")
    if any(len(field) > 600 for field in (product, friction, body, observable, evidence_id, evidence_pointer, next_action)):
        raise ValueError("Optional brief fields must be no longer than 600 characters")
    check()
    catalog, decision = decision_data(ROOT)
    supported = {"goal": {row[0] for row in catalog["goalOptions"]},
                 "marketing": {row[0] for row in catalog["catalog"]["types"]},
                 "format": {row[0] for row in catalog["catalog"]["formats"]}}
    for key, value in (("goal", goal), ("goal", secondary), ("marketing", marketing), ("format", format)):
        if value and value not in supported[key]:
            raise ValueError(f"Unknown {key} value")
    platform = "xiaohongshu" if route.startswith("xhs") else "douyin" if route.startswith("dy") else "wechat"
    evidence = {"id": evidence_id.strip(), "pointer": evidence_pointer.strip()} if evidence_id.strip() and evidence_pointer.strip() else None
    meta = {"audience": audience.strip(), "subject": subject.strip(), "method": method.strip(), "route": route,
            "platform": platform, "goal": goal, "secondary": secondary, "marketing": marketing, "format": format,
            "product": product, "awareness": awareness, "friction": friction, "body": body,
            "proof": proof, "evidenceRefs": [evidence["id"]] if evidence else [],
            "observable": observable, "nextAction": next_action}
    payload = {"meta": meta, "evidence": evidence, "marketing": catalog, "decision": decision}
    process = subprocess.run(["node", str(Path(__file__).with_name("plan.mjs"))],
                             input=json.dumps(payload), capture_output=True, text=True, check=True, timeout=10)
    result = json.loads(process.stdout)
    cards = [{key:value for key,value in row.items() if key not in {"score","scores"}} for row in result["cards"][:3]]
    return result | {"cards": cards, "knowledge_ref": execution_index()["ref"], "assessment": "SOURCE_ANALYSIS_REQUIRED"}


@SERVER.tool()
def cover_review_request(packet: dict) -> dict:
    """Validate a browser review packet and prepare a version-bound Skill text review."""
    if packet.get("format") == "social-cover-decision/2":
        knowledge = cover_execution_knowledge(packet.get("domain_id"), packet.get("platform_mode"), packet.get("surface"))
        if packet.get("decision_status") != "draft" or packet.get("knowledge_ref") != knowledge["knowledge_ref"]:
            raise ValueError("Expected a draft with the current execution reference")
        task = packet.get("task")
        if not isinstance(task, dict) or not all(isinstance(task.get(key), str) and task[key].strip()
                                             for key in ("audience","decision","topic")):
            raise ValueError("Missing audience, decision or topic")
        return {"packet": packet, "knowledge": knowledge, "source_status": "REVIEW_PENDING",
                "instruction": "按当前原件审读，保留本任务 ID、修订、平台、入口和客户任务。返回同一合同内的待确认板。"}
    if packet.get("format") != "social-cover-workbench-review/1" or packet.get("direction") != "request":
        raise ValueError("Expected a current workbench Skill review request")
    task, titles = packet.get("task"), packet.get("copy")
    if packet.get("knowledge_ref") != SYNC["source_ref"] or packet.get("platform_mode") not in {"A", "B", "C"}:
        raise ValueError("Knowledge snapshot or platform does not match this workbench")
    if not re.fullmatch(r"REVIEW-[A-Z0-9]{8}", str(packet.get("id", ""))):
        raise ValueError("Invalid request ID")
    if not isinstance(task, dict) or not isinstance(titles, dict) or any(
        not isinstance(value, str) or not value.strip() for value in (task.get("audience"), task.get("subject"), titles.get("main"))
    ) or not isinstance(titles.get("sub"), str):
        raise ValueError("Missing titles, audience or task")
    return {"task_mode": "title_only", "platform_mode": packet["platform_mode"], "surface": packet.get("surface"),
            "task": task, "copy": titles, "source_status": "REVIEW_PENDING",
            "instruction": "用当前平台适配器核对承诺、利他价值、原件、长度和可兑现位置。保留原案，必要时只给建议。返回值为文本审读。",
            "return_template": {"format": packet["format"], "direction": "result", "request_id": packet["id"],
                                "knowledge_ref": packet["knowledge_ref"], "platform_mode": packet["platform_mode"],
                                "reviewed": titles, "status": "NEEDS_REVIEW", "note": "请填写实际审读依据",
                                "suggested": {"main": "", "sub": ""}}}


if __name__ == "__main__":
    SERVER.run(transport="stdio")
