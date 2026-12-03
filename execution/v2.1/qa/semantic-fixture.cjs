const D=require("../decision.cjs");
async function review(p){
 p.author_id="fixture-author";p.task.body="模拟正文提供选片、按营销用途分片、重组字幕节奏和画面的步骤。";
 for(const a of p.assets)a.excerpt=p.task.body;
 for(const c of p.candidates){
  c.customer_question=c.payoff;c.selection_reason=c.angle;c.objection="模拟反证";c.response="按模拟正文限定承诺";
  c.promise_map=["main","sub"].filter(k=>c[k]).map(layer=>({
   ...c.promise_map[0],layer,quote:c[layer],source_quote:p.task.body,answer_quote:p.task.body
  }));
 }
 p.context_sha256=await D.fingerprint(p);
 for(const c of p.candidates){
  c.review.context_sha256=p.context_sha256;c.review.candidate_sha256=await D.candidateFingerprint(c);
 }
 p.semantic_review={reviewer_id:"fixture-reviewer",blind_first:true,reviewed_at:new Date().toISOString(),
  context_sha256:p.context_sha256,board_sha256:await D.boardFingerprint(p),
  items:p.candidates.map(c=>({candidate_id:c.candidate_id,audience_readback:p.task.audience,payoff_readback:c.payoff,
   sub_delta:c.sub,claim_boundary:"模拟方法",reason:"测试回执",task_fit:"PASS",fulfillment:"PASS",complementary:"PASS"})),pairs:[]};
 for(let i=0;i<p.candidates.length;i++)for(let j=i+1;j<p.candidates.length;j++)
  p.semantic_review.pairs.push({left:p.candidates[i].candidate_id,right:p.candidates[j].candidate_id,distinct:"PASS",
    different_answer:p.candidates[i].payoff+"/"+p.candidates[j].payoff,reason:"模拟差异判定"});
 return p;
}
module.exports=review;
