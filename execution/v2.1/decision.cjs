"use strict";

const CoverDecision = (() => {
  const format = "social-cover-decision/2";
  const phases = ["A", "A+B", "B"];
  const surfaces = {
    A:["recommendation","search","profile","share"], B:["recommendation","friends","profile","share"],
    C:["recommendation","search","profile","share"], D:["listing","search","detail"],
    E:["listing","main_image","carousel","sku","detail"], F:["listing","search","main_image","product_video"],
    G:["live_preview","live_room","live_background","live_card"], H:["live_preview","live_room","store_event"]
  };
  const gates = ["facts_rights","audience_task","distinct_payoff","copy_roles","fulfillment","locked_surface"];
  const weights = [25,20,25,20,10];
  const allowedOrigins = ["human-editor","skill-editor"];
  const text = v => typeof v === "string" && v.trim().length > 0;
  const object = v => v !== null && typeof v === "object" && !Array.isArray(v);
  const visible = new Intl.Segmenter("zh",{granularity:"grapheme"});
  const count = v => [...visible.segment(v.replace(/[\r\n]/g,""))].length;
  const titleKey = v => v.normalize("NFKC").toLowerCase().replace(/[\p{P}\p{Z}\s]/gu,"");
  const date = v => typeof v === "string" && /^\d{4}-\d{2}-\d{2}T/.test(v) && Number.isFinite(Date.parse(v));
  const sha = v => typeof v === "string" && /^[a-f0-9]{64}$/.test(v);

  function canonical(value) {
    if(Array.isArray(value))return "["+value.map(canonical).join(",")+"]";
    if(object(value))return "{"+Object.keys(value).sort().map(k=>JSON.stringify(k)+":"+canonical(value[k])).join(",")+"}";
    return JSON.stringify(value);
  }
  async function hash(value) {
    const bytes = new TextEncoder().encode(canonical(value));
    return [...new Uint8Array(await globalThis.crypto.subtle.digest("SHA-256",bytes))]
      .map(byte=>byte.toString(16).padStart(2,"0")).join("");
  }
  function context(p, knowledgeRef) {
    if(!object(p)||p.format!==format||!phases.includes(p.phase_mode))throw Error("交接格式或生产阶段不支持。");
    if(!text(p.task_id)||!Number.isSafeInteger(p.revision)||p.revision<1)throw Error("缺任务 ID 或有效修订号。");
    if(!sha(knowledgeRef)||p.knowledge_ref!==knowledgeRef)throw Error("知识版本失配，须按当前合同复审。");
    if(!Object.hasOwn(surfaces,p.platform_mode)||!surfaces[p.platform_mode].includes(p.surface))throw Error("平台与展示入口不匹配。");
    if(!["commercial-illustration","ai-video","ai-product-development","longshouqiao_starry_hot_spring","general"].includes(p.domain_id)||!text(p.task?.audience)||!text(p.task?.decision)||!text(p.task?.topic))throw Error("缺赛道、受众、客户决定或选题。");
    if(!Array.isArray(p.assets)||!Array.isArray(p.candidates))throw Error("缺原件或候选列表。");
    const ids=new Set();
    for(const asset of p.assets){
      if(!text(asset?.id)||ids.has(asset.id)||!text(asset.pointer)||
        !["original","body","mockup","simulation","style"].includes(asset.kind)||
        !["authorized","owned","reference_only","unverified"].includes(asset.rights)||
        !["verified","user_provided","simulated","unknown"].includes(asset.status)||
        (asset.valid_until!==undefined&&!date(asset.valid_until)))throw Error("原件权利、来源定位、编号或有效期不完整。");
      ids.add(asset.id);
    }
    if(p.phase_mode==="B"&&!p.locked_copy)throw Error("独立 B 须接收用户锁稿。");
    if(p.locked_copy!==undefined&&(!text(p.locked_copy?.main)||typeof p.locked_copy.sub!=="string"))throw Error("锁定文案格式不完整。");
    if(p.candidates.length>(p.phase_mode==="B"?1:3))throw Error("确认板最多三组，独立 B 仅接一组已定稿。");
  }
  function checkCandidate(row,p,now) {
    const reasons=[];
    if(!text(row?.candidate_id)||!text(row.main)||typeof row.sub!=="string"||
      !text(row.angle)||!text(row.payoff)||!text(row.mechanism)||!text(row.visual))return ["缺主副标题、入口、所得、兑现机制或主画面要求。"];
    if(!Array.isArray(row.promise_map)||!row.promise_map.length) reasons.push("缺标题承诺与正文/素材的映射。");
    else {
      for(const promise of row.promise_map){
        const asset=p.assets.find(a=>a.id===promise?.asset_id);
        if(!asset||!text(promise.claim)||!text(promise.fulfilled_at)||
          !["main","sub"].includes(promise.layer)||!["method","fact"].includes(promise.scope)||
          !["owned","authorized"].includes(asset.rights)||asset.kind==="style"||asset.status==="unknown"||
          (["mockup","simulation"].includes(asset.kind)&&!(/示意|样机|模拟/.test(row.visual)))||
          (promise.scope==="fact"&&(asset.status!=="verified"||asset.kind!=="original"))||
          (asset.valid_until&&Date.parse(asset.valid_until)<=now)) reasons.push("标题承诺缺有效、可用于本轮且类型匹配的原件。");
      }
      if(!row.promise_map.some(x=>x?.layer==="main"))reasons.push("主标题须绑定兑现位置。");
    }
    if(p.locked_copy&&(row.main!==p.locked_copy.main||row.sub!==p.locked_copy.sub))reasons.push("文案与锁定原文不符。");
    if(["A","B","C"].includes(p.platform_mode)&&(count(row.main)>12||count(row.sub)>18)&&
      (!p.locked_copy||!text(row.budget_exception)))reasons.push("超出 12/18 字素预算，锁定稿需登记版式例外。");
    return reasons;
  }
  function assess(p,knowledgeRef,{now=Date.now()}={}) {
    context(p,knowledgeRef);
    if(!p.candidates.every(object))throw Error("候选格式错误。");
    const checked=p.candidates.map(row=>({id:row.candidate_id,reasons:checkCandidate(row,p,now),score:null}));
    for(let i=0;i<p.candidates.length;i++){
      const row=p.candidates[i], result=checked[i];
      if(result.reasons.length)continue;
      const earlier=p.candidates.slice(0,i).filter((_,index)=>checked[index].reasons.length===0);
      if(earlier.some(old=>old.candidate_id===row.candidate_id||
        titleKey(old.main)===titleKey(row.main)&&titleKey(old.sub)===titleKey(row.sub)||
        titleKey(old.payoff)===titleKey(row.payoff)&&titleKey(old.mechanism)===titleKey(row.mechanism))){
        result.reasons.push("与另一组重复，须比较真实所得和兑现方式。");continue;
      }
      const review=row.review;
      if(!object(review)||!allowedOrigins.includes(review.origin)||!text(review.reviewer)||
        !text(review.readback)||!date(review.reviewed_at)||review.main!==row.main||review.sub!==row.sub||
        review.context_sha256!==p.context_sha256){result.reasons.push("须对当前原样主副标题、入口和证据完成审读。");continue;}
      for(const gate of gates){
        if(review.gates?.[gate]?.status!=="PASS"||!text(review.gates[gate].reason))result.reasons.push("审读关未通过："+gate);
      }
      if(!Array.isArray(review.criteria)||review.criteria.length!==weights.length||
        !review.criteria.every(x=>Number.isInteger(x?.mark)&&x.mark>=0&&x.mark<=4&&text(x.reason)))result.reasons.push("编辑比较缺少逐项依据。");
      if(!result.reasons.length)result.score=review.criteria.reduce((sum,x,i)=>sum+x.mark*weights[i]/4,0);
    }
    const passed=checked.filter(r=>r.score!==null);
    const chosen=passed.some(r=>r.id===p.recommendation?.candidate_id);
    const recommended=chosen&&text(p.recommendation.reason)&&text(p.recommendation.alternative_condition)&&text(p.recommendation.withdraw_if);
    const shortfall=p.phase_mode!=="B"&&passed.length<3;
    return {checked,passed:passed.map(r=>r.id),recommended:recommended?p.recommendation.candidate_id:null,shortfall,
      ready:passed.length>0&&(p.phase_mode==="B"||(recommended&&(!shortfall||text(p.shortfall_reason))))};
  }
  function contextPayload(p) {
    return {task_id:p.task_id,revision:p.revision,phase_mode:p.phase_mode,domain_id:p.domain_id,
      platform_mode:p.platform_mode,surface:p.surface,task:p.task,assets:p.assets,knowledge_ref:p.knowledge_ref,
      locked_copy:p.locked_copy??null,author_id:p.author_id??null};
  }
  const fingerprint = p => hash(contextPayload(p));
  const canonicalScope = p => canonical([p.phase_mode,p.domain_id,p.platform_mode,p.surface,p.task]);
  const candidateFingerprint = ({review, candidate_sha256, ...candidate}) => hash(candidate);
  const boardFingerprint = p => hash(p.candidates.map(({review,candidate_sha256,...c})=>c));
  function grounded(p) {
    const issues=[];
    if(!text(p.author_id)||!text(p.task.body))issues.push("缺创作者与实际正文。");
    for(const c of p.candidates){
      for(const field of ["customer_question","selection_reason","objection","response"])
        if(!text(c[field]))issues.push(c.candidate_id+" 缺客户问题或自辩处置。");
      for(const layer of ["main","sub"]){
        if(!c[layer])continue;
        const maps=c.promise_map.filter(m=>m.layer===layer);
        if(!maps.length||!maps.some(m=>m.quote===c[layer]))issues.push(c.candidate_id+" 主副原文映射不完整。");
        for(const m of maps){
          const asset=p.assets.find(a=>a.id===m.asset_id);
          if(!text(m.answer_quote)||!p.task.body?.includes(m.answer_quote)||
             !text(m.source_quote)||!asset?.excerpt?.includes(m.source_quote))
            issues.push(c.candidate_id+" 缺可逐字核对的正文答案或原件摘录。");
        }
      }
    }
    return issues;
  }
  function semanticIssues(p) {
    const r=p.semantic_review,issues=grounded(p);
    if(!object(r)||!text(r.reviewer_id)||r.reviewer_id===p.author_id||r.blind_first!==true||
       !date(r.reviewed_at)||r.context_sha256!==p.context_sha256||
       !Array.isArray(r.items)||!Array.isArray(r.pairs))return [...issues,"缺独立上下文的盲读与来源复核记录。"];
    for(const c of p.candidates){
      const rows=r.items.filter(i=>i.candidate_id===c.candidate_id);
      const i=rows[0];
      if(rows.length!==1||!["audience_readback","payoff_readback","sub_delta","claim_boundary","reason"].every(k=>text(i?.[k]))||
         !["task_fit","fulfillment","complementary"].every(k=>i[k]==="PASS"))
        issues.push(c.candidate_id+" 独立审读未通过。");
    }
    for(let i=0;i<p.candidates.length;i++)for(let j=i+1;j<p.candidates.length;j++){
      const a=p.candidates[i].candidate_id,b=p.candidates[j].candidate_id;
      const rows=r.pairs.filter(x=>x.left===a&&x.right===b||x.left===b&&x.right===a);
      if(rows.length!==1||rows[0].distinct!=="PASS"||!text(rows[0].different_answer)||!text(rows[0].reason))
        issues.push(a+"/"+b+" 缺同任务下的实质答案差异。");
    }
    return issues;
  }
  const approvedPayload = p => ({
    ...contextPayload(p),author_id:p.author_id,semantic_review:p.semantic_review,context_sha256:p.context_sha256,candidates:p.candidates,
    recommendation:p.recommendation??null,shortfall_reason:p.shortfall_reason??null,decision_status:p.decision_status,
    approval:{candidate_id:p.approval.candidate_id,approval_origin:p.approval.approval_origin,approved_at:p.approval.approved_at}
  });
  async function validate(p,knowledgeRef,options) {
    const report=assess(p,knowledgeRef,options);
    if(await fingerprint(p)!==p.context_sha256)throw Error("任务条件、入口、素材、权利或修订已变更，须重新审读。");
    for(const [i,candidate] of p.candidates.entries()){
      if(report.checked[i].score!==null&&candidate.review.candidate_sha256!==await candidateFingerprint(candidate))
        throw Error("候选正文承诺或视觉证据已改变，须重新审读。");
    }
    const issues=semanticIssues(p);
    if(p.semantic_review?.board_sha256!==await boardFingerprint(p))issues.push("盲审回执对应的实际候选已经改变。");
    report.semantic_issues=issues;
    if(issues.length){report.ready=false;report.passed=[];report.recommended=null;
      for(const row of report.checked){row.score=null;row.reasons.push(...issues);}}
    if(p.decision_status==="reviewed")return report;
    if(p.decision_status!=="approved"||!report.ready||!object(p.approval)||
       !report.passed.includes(p.approval.candidate_id)||!["user-web","user-skill"].includes(p.approval.approval_origin)||
       !date(p.approval.approved_at)||await hash(approvedPayload(p))!==p.approval.sha256)throw Error("确认凭证缺失、已过期或内容已漂移。");
    return report;
  }
  async function approve(p,id,origin,knowledgeRef) {
    if(p.decision_status!=="reviewed")throw Error("仅当前待确认稿可生成凭证。");
    const report=await validate(p,knowledgeRef);
    if(!report.ready||!report.passed.includes(id)||!["user-web","user-skill"].includes(origin))throw Error("选稿未通过审读与放行检查。");
    const next={...p,decision_status:"approved",approval:{candidate_id:id,approval_origin:origin,approved_at:new Date().toISOString()}};
    next.approval.sha256=await hash(approvedPayload(next));
    return next;
  }
  function acceptRevision(previous,next) {
    if(!previous)return;
    if(next.revision<previous.revision||next.revision===previous.revision&&
      (next.context_sha256!==previous.context_sha256||
      previous.decision_status==="approved"&&next.approval?.sha256!==previous.approval.sha256))
      throw Error("收到旧修订或同一修订的冲突回包。请使用当前任务的新修订。");
  }
  function chosen(p) { return p.candidates.find(row=>row.candidate_id===p.approval.candidate_id); }
  return {format,surfaces,gates,weights,count,hash,fingerprint,candidateFingerprint,boardFingerprint,canonicalScope,assess,validate,approve,acceptRevision,chosen};
})();

if(typeof module!=="undefined"&&module.exports)module.exports=CoverDecision;
