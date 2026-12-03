const test=require("node:test"),assert=require("node:assert/strict");
const {createHash}=require("node:crypto"),fs=require("node:fs"),path=require("node:path");
const D=require("../decision.cjs");
const {fixture}=require("./decision.test.cjs");
const briefs=require("./briefs.json");
const ref=createHash("sha256").update(fs.readFileSync(path.join(__dirname,"../manifest.json"))).digest("hex");
test("Missing subtitle mapping cannot be scored or approved",async()=>{
 const p=await fixture(briefs[1]);
 p.candidates[0].promise_map=p.candidates[0].promise_map.filter(m=>m.layer!=="sub");
 p.candidates[0].review.candidate_sha256=await D.candidateFingerprint(p.candidates[0]);
 p.semantic_review.board_sha256=await D.boardFingerprint(p);
 assert.equal((await D.validate(p,ref)).ready,false);
 await assert.rejects(D.approve(p,"T1","user-web",ref));
});
test("Changed body, missing source, unreviewed board and author self-review block",async()=>{
 for(const mutate of [
  p=>p.task.body="只有下载，没有选片方法",
  p=>p.assets[0].excerpt="文件名",
  p=>delete p.semantic_review,
  p=>p.semantic_review.reviewer_id=p.author_id,
  p=>p.semantic_review.items[0].fulfillment="BLOCKED",
  p=>p.semantic_review.items[0].complementary="BLOCKED",
  p=>p.semantic_review.pairs[0].distinct="BLOCKED"
 ]){
  const p=await fixture(briefs[1]);mutate(p);
  p.context_sha256=await D.fingerprint(p);
  for(const c of p.candidates)c.review.context_sha256=p.context_sha256;
  if(p.semantic_review)p.semantic_review.context_sha256=p.context_sha256;
  assert.equal((await D.validate(p,ref)).ready,false);
 }
});
