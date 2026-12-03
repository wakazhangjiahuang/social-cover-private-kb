const test=require("node:test");
const assert=require("node:assert/strict");
const fs=require("node:fs");
const path=require("node:path");
const {createHash}=require("node:crypto");
const {execFileSync}=require("node:child_process");
const D=require("../decision.cjs");
const briefs=require("./briefs.json");
const ref=createHash("sha256").update(fs.readFileSync(path.join(__dirname,"../manifest.json"))).digest("hex");
const date="2026-12-01T12:00:00.000Z";

async function seal(p){
  if(p.semantic_review){p.semantic_review.context_sha256=await D.fingerprint(p);
    p.semantic_review.board_sha256=await D.boardFingerprint(p);}
  p.context_sha256=await D.fingerprint(p);
  for(const row of p.candidates){
    row.review.context_sha256=p.context_sha256;
    row.review.candidate_sha256=await D.candidateFingerprint(row);
    row.review.main=row.main;row.review.sub=row.sub;
  }
}
async function fixture(b,phase="A+B"){
  const packet={format:D.format,phase_mode:phase,task_id:"TEST-"+b.domain,revision:1,domain_id:b.domain,
    platform_mode:b.platform,surface:b.surface,knowledge_ref:ref,
    task:{audience:b.audience,decision:b.decision,topic:b.topic},decision_status:"reviewed",
    assets:[{id:"TRAINING",pointer:"模拟正文",kind:"simulation",rights:"owned",status:"simulated"}],
    recommendation:{candidate_id:"T1",reason:b.rows[0][2],alternative_condition:b.rows[1][2],withdraw_if:b.rows[0][4]},
    candidates:(phase==="B"?b.rows.slice(0,1):b.rows).map(([main,sub,angle,payoff,where],i)=>({
      candidate_id:"T"+(i+1),main,sub,angle,payoff,mechanism:where,visual:b.visual,
      promise_map:[{layer:"main",claim:payoff,scope:"method",asset_id:"TRAINING",fulfilled_at:where}],
      review:{origin:"human-editor",reviewer:"TEST FIXTURE",readback:payoff,reviewed_at:date,
        gates:Object.fromEntries(D.gates.map(g=>[g,{status:"PASS",reason:"模拟核对："+where}])),
        criteria:D.weights.map(()=>({mark:3,reason:"模拟核对："+where}))}
    }))};
  if(phase==="B")packet.locked_copy={main:packet.candidates[0].main,sub:packet.candidates[0].sub};
  await require("./semantic-fixture.cjs")(packet);
  await seal(packet);
  return packet;
}

for(const b of briefs){
  test(b.domain+" matches its domain and all three phases",async()=>{
    const cli=path.join(__dirname,"../decision-cli.cjs");
    const kb=JSON.parse(execFileSync(process.execPath,[cli,"retrieve",b.domain,b.platform,b.surface],{encoding:"utf8"}));
    assert.equal(kb.knowledge_ref,ref);
    assert.equal(kb.records[1].data.domain_id,b.domain);
    assert.equal(Object.keys(kb.records[1].data).includes("reject"),true);
    for(const phase of ["A","A+B","B"]){
      const packet=await fixture(b,phase),report=await D.validate(packet,ref);
      assert.equal(report.ready,true);
      assert.equal(report.passed.length,phase==="B"?1:3);
      await D.validate(await D.approve(packet,"T1","user-web",ref),ref);
    }
  });
  test(b.domain+" rejects duplicate entry, unsupported fact and failed editorial gate",async()=>{
    const p=await fixture(b);
    const [a,c,f]=p.candidates;
    c.payoff=a.payoff;c.mechanism=a.mechanism;
    f.main=b.unsupported;f.promise_map[0].scope="fact";
    await seal(p);
    const r=await D.validate(p,ref);
    assert.deepEqual(r.passed,[]);
    assert.match(r.checked[1].reasons.join(),/重复/);
    assert.match(r.checked[2].reasons.join(),/原件/);
    assert.equal(r.ready,false);
    a.review.gates.copy_roles.status="BLOCKED";
    assert.equal((await D.validate(p,ref)).passed.includes("T1"),false);
  });
}
test("Stable proof rejects drift, stale revisions, expired material and a foreign ref",async()=>{
  const p=await fixture(briefs[0]),approved=await D.approve(p,"T1","user-web",ref);
  assert.equal((await D.validate(JSON.parse(JSON.stringify(approved)),ref)).ready,true);
  for(const key of ["main","sub","visual","mechanism"]){
    const changed=structuredClone(approved);changed.candidates[0][key]+="漂移";
    await assert.rejects(D.validate(changed,ref));
  }
  await assert.rejects(D.validate({...approved,surface:"profile"},ref),/已变更/);
  await assert.rejects(D.validate(approved,"f".repeat(64)),/版本/);
  assert.throws(()=>D.acceptRevision({...approved,revision:2},approved),/旧修订/);
  const edited=structuredClone(p);edited.candidates[0].payoff="另一个结果";
  await assert.rejects(D.validate(edited,ref),/候选/);
  p.assets[0].valid_until=date;await seal(p);
  assert.deepEqual((await D.validate(p,ref,{now:Date.parse(date)+1})).passed,[]);
});
test("Unicode budget, locked text exceptions and D–H adapters",async()=>{
  assert.equal(D.count("A👩‍👩‍👧‍👦\n字"),3);
  for(const mode of ["D","E","F","G","H"]){
    const p=await fixture(briefs[0],"B");
    p.platform_mode=mode;p.surface=D.surfaces[mode][0];
    p.candidates[0].main="中文".repeat(8);p.locked_copy.main=p.candidates[0].main;p.candidates[0].promise_map[0].quote=p.candidates[0].main;await seal(p);
    assert.equal((await D.validate(p,ref)).ready,true);
  }
  const p=await fixture(briefs[0],"B");
  p.candidates[0].main="中文".repeat(8);p.locked_copy.main=p.candidates[0].main;p.candidates[0].promise_map[0].quote=p.candidates[0].main;await seal(p);
  assert.equal((await D.validate(p,ref)).ready,false);
  p.candidates[0].budget_exception="原文锁定，安排两行。";await seal(p);
  assert.equal((await D.validate(p,ref)).ready,true);
});

module.exports={fixture};
