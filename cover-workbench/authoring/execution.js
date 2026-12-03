const execution=embedded.execution;
const decisionRoute={
  xhs:["C","search"], xhsFeed:["C","recommendation"], dy:["A","recommendation"], dySearch:["A","search"],
  wx:["B","share"], wxFeed:["B","recommendation"], dyProfile:["A","profile"],dyShare:["A","share"],
  wxFriends:["B","friends"],wxProfile:["B","profile"],xhsProfile:["C","profile"],xhsShare:["C","share"]
};
const executionKey="social-cover/decision-v1";
let decisionSession={current:null,pending:null,records:{}};
try{
  const stored=JSON.parse(localStorage.getItem(executionKey)||"null");
  if(stored?.records)decisionSession=stored;
}catch{}
let reviewRows=[];
const gateLabels=["事实和授权","受众与当下决定","三组所得有差异","主副标题各有增量","正文及素材兑现","锁字和展示入口"];
const criterionLabels=["受众与选题","点击动机","回报和证据","主副互补与自然表达","入口与可读性"];
const browserPlatforms={A:"douyin",B:"wechat",C:"xiaohongshu"};
const currentDecision=()=>decisionSession.records[decisionSession.current]?.packet;
const currentRecord=()=>decisionSession.records[decisionSession.current];
const reviewForm=$("decision-form");
function persistDecision(){
  try{localStorage.setItem(executionKey,JSON.stringify(decisionSession));}
  catch{say("浏览器未保存确认记录，请导出交接 JSON。");}
}
function displayDecision(){
  const packet=currentDecision(),record=currentRecord();
  $("decision-status").textContent=packet?
    packet.task_id+" · v"+packet.revision+" · "+(record.invalid?"待重新审读":packet.decision_status==="approved"?"已确认":"已审读，待选稿"):
    "待审读 · "+execution.version+" · "+execution.ref.slice(0,12);
  $("decision-resume").hidden=!packet||record.invalid;
  $("decision-json").disabled=!packet||record.invalid;
  const row=execution.domains.find(d=>d.domain_id===$("decision-domain").value);
  $("decision-rule").textContent=row?[row.decision,row.evidence,row.reject].join(" "):"";
}
function invalidateDecision(){
  const record=currentRecord();
  if(!record||record.invalid||record.packet.phase_mode==="B")return;
  record.invalid=true;persistDecision();displayDecision();updateBControls();
}
function lookupPacket(p){
  if(!execution.domains.some(d=>d.domain_id===p.domain_id))throw Error("当前版本没有该赛道。");
  if(!Object.hasOwn(browserPlatforms,p.platform_mode))throw Error("该平台请交由 Skill 的 D–H 适配器。");
  const record=decisionSession.records[p.task_id];
  CoverDecision.acceptRevision(record?.packet,p);
  if(record?.invalid&&p.revision<=record.packet.revision)throw Error("当前修订已作废，须重新审读并提高修订号。");
}
async function storePacket(packet){
  lookupPacket(packet);
  const report=await CoverDecision.validate(packet,execution.ref);
  lookupPacket(packet);
  decisionSession.records[packet.task_id]={packet,invalid:false};
  decisionSession.current=packet.task_id;
  decisionSession.pending=null;persistDecision();
  displayDecision();return report;
}
function activateDecision(packet){
  if(packet.phase_mode==="A"){say("A 独立确认已保存，可下载文字凭证。");return;}
  const chosen=CoverDecision.chosen(packet),platform=browserPlatforms[packet.platform_mode];
  state.confirmed={rev:packet.revision,title:chosen.main,subtitle:chosen.sub,
    meta:{platform,subject:packet.task.topic,audience:packet.task.audience,proof:"none"},
    source:"封面确认凭证 "+packet.task_id,packet};
  state.production=packet.phase_mode;
  useApproved();$("visual-check").checked=false;show("b");
}
function formalCopyState(basis){
  const p=basis.packet,record=p&&decisionSession.records[p.task_id];
  if(!p||record?.invalid||!record||record.packet.revision!==p.revision||
    record.packet.approval?.sha256!==p.approval?.sha256)return "确认凭证缺失或已失效，请回标题策划。";
  const candidate=CoverDecision.chosen(p);
  if(basis.title!==candidate.main||basis.subtitle!==candidate.sub||browserPlatforms[p.platform_mode]!==basis.meta.platform)
    return "主副标题或平台已变更，须返回标题策划重审，或恢复确认原文。";
  return "";
}
async function verifyProduction(basis){
  const error=formalCopyState(basis);
  if(error)throw Error(error);
  await CoverDecision.validate(basis.packet,execution.ref);
}
function packetFromBrief(){
  const meta=metaSnapshot(),phase=$("decision-phase").value,known=currentDecision();
  const independent=phase==="B"&&known?.phase_mode!=="B";
  const task_id=!independent&&known?known.task_id:independent?newId("CV"):briefState.taskId;
  const [platform_mode,surface]=decisionRoute[meta.route];
  const data={format:CoverDecision.format,task_id,revision:!independent&&known?known.revision+1:1,
    phase_mode:phase,domain_id:$("decision-domain").value,platform_mode,surface,knowledge_ref:execution.ref,
    decision_status:"reviewed",task:{audience:meta.audience,decision:meta.method,topic:meta.subject,body:meta.body||""},
    assets:[],candidates:[]};
  if(!meta.audience||!meta.method||!meta.subject)throw Error("先完成标题策划的受众、问题和观看所得。");
  return data;
}
function reviewField(name,label,{value="",required=true,options,multiple=false}={}){
  const input=make(options?"select":multiple?"textarea":"input");
  input.name=name;input.required=required;
  if(options){
    input.append(new Option("请选择",""),...options.map(([id,title])=>new Option(title,id)));
  }
  if(multiple)input.rows=2;
  input.value=value;
  return fieldFor(label,input);
}
function editRows(){
  const independent=$("decision-phase").value==="B",box=$("decision-edits");
  box.replaceChildren();
  const candidates=independent?[{main:$("b-main").value||$("draft-main").value,sub:$("b-sub").value||$("draft-sub").value}]:
    Array.from({length:3},(_,i)=>state.proposals[i]||{});
  reviewRows=candidates.map((candidate,i)=>{
    const row=make("fieldset","","decision-row"),body=make("div","","fields");
    row.append(make("legend",independent?"已获明确批准的原样文案":"候选 "+(i+1)));
    const key=(id,label,value="",required=false,options)=>body.append(reviewField(id,label,{value,required,options}));
    key("main","主标题",candidate.main||"");key("sub","副标题",candidate.sub||"");
    key("angle","切入点");key("payoff","观众实际所得");key("mechanism","兑现方式");key("visual","主画面与证据关系");
    key("claim","主标题承诺");key("subClaim","副标题新增承诺（没有可空）");
    key("pointer","授权原件定位 · 文件或来源 / 页、段、时码");key("fulfilled","正文兑现位置与内容");
    key("scope","承诺边界","",false,[["method","方法、判断或明示模拟"],["fact","已核事实与原件"]]);
    key("budget","锁定超长时的版式例外");
    key("readback","审读复述 · 看到了什么与实际所得");
    for(const [n,label] of gateLabels.entries())key("gate"+n,label+" · 填通过依据，退回项留空");
    for(const [n,label] of criterionLabels.entries()){
      key("mark"+n,label+" · 0–4","",false,[0,1,2,3,4].map(i=>[String(i),String(i)]));
      key("why"+n,label+" · 文案或原件依据");
    }
    row.append(body);box.append(row);return row;
  });
}
async function makeReviewed(){
  const packet=packetFromBrief(),reviewer=$("decision-reviewer").value.trim();
  if(packet.phase_mode==="B"&&!$("decision-locked").checked)throw Error("独立 B 需声明用户已明确批准原样文字。");
  const rows=reviewRows.map(row=>Object.fromEntries([...row.querySelectorAll("[name]")].map(input=>[input.name,input.value])));
  for(const [i,data] of rows.entries()){
    if(!data.main.trim())continue;
    const id="A0"+(i+1),asset_id="source-"+id;
    const promise_map=[{layer:"main",claim:data.claim,scope:data.scope,asset_id,fulfilled_at:data.fulfilled}];
    if(data.subClaim.trim())promise_map.push({layer:"sub",claim:data.subClaim,scope:data.scope,asset_id,fulfilled_at:data.fulfilled});
    if(data.pointer.trim())packet.assets.push({id:asset_id,pointer:data.pointer,kind:data.scope==="fact"?"original":"body",
      rights:"authorized",status:data.scope==="fact"?"verified":"user_provided"});
    packet.candidates.push({candidate_id:id,main:data.main,sub:data.sub,angle:data.angle,payoff:data.payoff,
      mechanism:data.mechanism,visual:data.visual,promise_map,budget_exception:data.budget,review:{
        origin:"human-editor",reviewer,readback:data.readback,main:data.main,sub:data.sub,reviewed_at:new Date().toISOString(),
        gates:Object.fromEntries(CoverDecision.gates.map((name,n)=>[name,{status:data["gate"+n].trim()?"PASS":"PENDING",reason:data["gate"+n]}])),
        criteria:criterionLabels.map((_,n)=>({mark:data["mark"+n]===""?null:Number(data["mark"+n]),reason:data["why"+n]}))
      }});
  }
  if(!packet.candidates.length)throw Error("至少录入一组实际主副标题。");
  if($("decision-locked").checked)packet.locked_copy={main:packet.candidates[0].main,sub:packet.candidates[0].sub};
  packet.shortfall_reason=$("decision-shortfall").value.trim();
  packet.recommendation={candidate_id:$("decision-pick").value,reason:$("decision-why").value,
    alternative_condition:$("decision-alt").value,withdraw_if:$("decision-withdraw").value};
  packet.context_sha256=await CoverDecision.fingerprint(packet);
  for(const candidate of packet.candidates){
    candidate.review.context_sha256=packet.context_sha256;
    candidate.review.candidate_sha256=await CoverDecision.candidateFingerprint(candidate);
  }
  return packet;
}
async function showDecisionDialog(){
  const packet=currentDecision();
  if(!packet||currentRecord().invalid)return;
  if(packet.decision_status==="approved"){activateDecision(packet);return;}
  try{
    const report=await CoverDecision.validate(packet,execution.ref);
    const list=$("decision-results");list.replaceChildren();
    if(packet.recommendation?.reason)list.append(make("p",
      "首选 "+packet.recommendation.candidate_id+" · "+packet.recommendation.reason+
      "。备选适用条件："+packet.recommendation.alternative_condition+"。撤回条件："+packet.recommendation.withdraw_if+"。","help"));
    if(report.shortfall)list.append(make("p","通过 "+report.passed.length+" 组 · "+(packet.shortfall_reason||"待补不足原因"),"help"));
    for(const [i,row] of packet.candidates.entries()){
      const check=report.checked[i],box=make("div","","decision-card");
      box.append(make("strong",row.candidate_id+" · "+row.main),make("p",row.sub),
        make("p",row.payoff+" · "+row.mechanism,"help"),
        make("p",row.promise_map?.map(m=>m?.claim+" → "+m?.fulfilled_at).join(" / ")||"","help"),
        make("p",check.reasons.join(" / ")||"编辑比较 "+check.score+" / 100","help"));
      const select=make("button","确认 "+row.candidate_id,"primary");
      select.disabled=!report.ready||check.score===null;
      select.addEventListener("click",async()=>{
        select.disabled=true;
        try{
          if(currentDecision()!==packet||currentRecord().invalid)throw Error("当前任务已变更。");
          const approved=await CoverDecision.approve(packet,row.candidate_id,"user-web",execution.ref);
          await storePacket(approved);$("decision-dialog").close();activateDecision(approved);
        }catch(error){say(error.message);select.disabled=false;}
      });
      box.append(select);list.append(box);
    }
    if(!report.ready)list.append(make("p","待修订 · 先完成硬门、首选依据和不足说明。","help"));
    $("decision-dialog").showModal();
  }catch(error){say(error.message);}
}
async function importDecisionFile(event,allowLegacy=false){
  const file=event.target.files[0];event.target.value="";
  if(!file)return;
  try{
    if(file.size>262144)throw Error("交接上限为 256 KB。");
    const value=JSON.parse(await file.text());
    if(allowLegacy&&value.format!==CoverDecision.format){
      await importReview({target:{files:[file],value:""}});return;
    }
    const expected=decisionSession.pending;
    if(expected&&(expected.task_id!==value.task_id||expected.revision!==value.revision||
       expected.scope!==CoverDecision.canonicalScope(value)))
      throw Error("回包任务、平台、入口、赛道或修订与送审记录不匹配。");
    await storePacket(value);
    if(value.decision_status==="reviewed"){
      $("candidate-list").replaceChildren(...value.candidates.map(c=>{
        const card=make("div","","proposal-card");
        card.append(make("b",c.main),make("p",c.sub),make("p",c.payoff,"help"));
        return card;
      }));
    }
    $("decision-domain").value=value.domain_id;displayDecision();show("a");
    void showDecisionDialog();
  }catch(error){say(error instanceof SyntaxError?"交接 JSON 无法解析。":error.message);}
}
function initExecution(){
  const domains=$("decision-domain");
  for(const row of execution.domains)domains.append(new Option(row.label,row.domain_id));
  domains.value=currentDecision()?.domain_id||"general";
  domains.addEventListener("change",()=>{invalidateDecision();displayDecision();});
  $("decision-phase").addEventListener("change",editRows);
  $("open-decision-form").addEventListener("click",()=>{editRows();reviewForm.hidden=!reviewForm.hidden;});
  $("start-independent-b").addEventListener("click",()=>{
    $("decision-phase").value="B";show("a");say("将已定稿文案填入封面页，再导出本轮 Skill 简报复核兑现。");
  });
  $("start-layout-draft").addEventListener("click",()=>{
    if(state.basis?.packet?.phase_mode==="A+B"&&state.production==="A+B"){
      say("当前为 A+B 任务。恢复原文或回标题策划提高修订。");return;
    }
    state.production="draft";state.basis=null;updateBControls();
  });
  reviewForm.addEventListener("submit",async event=>{
    event.preventDefault();
    try{const packet=await makeReviewed();await storePacket(packet);void showDecisionDialog();}
    catch(error){say(error.message);}
  });
  $("decision-request").addEventListener("click",async()=>{
    try{
      const packet=packetFromBrief(),meta=metaSnapshot();
      packet.decision_status="draft";
      packet.source_notes={body:meta.body,evidence:eligibleSources().map(f=>({id:f.id,role:f.role,pointer:f.pointer,excerpt:f.excerpt}))};
      packet.draft_copy={main:$("draft-main").value,sub:$("draft-sub").value};
      if(packet.phase_mode==="B")packet.locked_copy={main:$("b-main").value||packet.draft_copy.main,sub:$("b-sub").value||packet.draft_copy.sub};
      decisionSession.pending={task_id:packet.task_id,revision:packet.revision,scope:CoverDecision.canonicalScope(packet)};
      persistDecision();
      download(json(packet),packet.task_id+"-v"+packet.revision+"-review-request.json");
    }catch(error){say(error.message);}
  });
  $("decision-resume").addEventListener("click",showDecisionDialog);
  $("decision-json").addEventListener("click",()=>{
    const p=currentDecision();if(p&&!currentRecord().invalid)download(json(p),p.task_id+"-v"+p.revision+".json");
  });
  $("decision-import").addEventListener("change",e=>void importDecisionFile(e));
  $("discard-pending").addEventListener("click",()=>{
    decisionSession.pending=null;persistDecision();say("已取消本机待回传任务。");
  });
  $("visual-check").addEventListener("change",updateBControls);
  displayDecision();
}
