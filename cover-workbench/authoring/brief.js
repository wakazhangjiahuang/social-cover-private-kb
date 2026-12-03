const platforms={xiaohongshu:"小红书",douyin:"抖音",wechat:"微信视频号"};
const route = {
  xhs: ["小红书 · 主动搜索","xiaohongshu","KB-09","用受众实际会搜的问题，正文给出可检查的方法。"],
  xhsFeed:["小红书 · 推荐流","xiaohongshu","KB-09","主标题先让读者认出自己的处境，副标题写出具体所得。"],
  dy: ["抖音 · 推荐流","douyin","KB-08","首帧接住封面问题，再给出做法。"],
  dySearch:["抖音 · 搜索","douyin","KB-08","把对象和问题写成可检索的自然表达。"],
  wx: ["微信视频号 · 分享预览","wechat","KB-10","观众在转发卡片上也能看懂对象和使用场景。"],
  wxFeed:["微信视频号 · 推荐","wechat","KB-10","标题给出可转述的专业判断或共同问题。"],
  dyProfile:["抖音 · 主页","douyin","KB-08","主页小图保留可扫读的主题身份。"],
  dyShare:["抖音 · 分享","douyin","KB-08","让接收者看懂主题和对象。"],
  wxFriends:["微信视频号 · 好友推荐","wechat","KB-10","标题便于向同伴转述。"],
  wxProfile:["微信视频号 · 主页","wechat","KB-10","对陌生访客明确主题。"],
  xhsProfile:["小红书 · 主页","xiaohongshu","KB-09","缩略图保留选题身份。"],
  xhsShare:["小红书 · 分享","xiaohongshu","KB-09","转发预览能识别适用场景。"]
};
const stageRule={solution:"给可执行的比较条件。",ready:"给一步可以立即做的办法。"};
const proof = {none:"未登记证据",draft:"流程稿 · 待验证",demo:"登记了可复现演示",case:"登记了可核案例",data:"登记了可核原始数据"};
const brief = $("brief");
const sample = {...embedded.demo, route:"xhs",awareness:"",product:"小店新品上架审核",goal:"save",marketing:"M03",format:"F-T02"};
const briefState={files:[],fileNo:0,matched:[],taskId:"",accounts:readAccounts()};
const flowStatus=()=>{
  state.stale=true;
  refreshA();
  invalidateDecision();
};
function readAccounts(){
  try{const value=JSON.parse(localStorage.getItem("social-cover/accounts-v2")||"[]");if(Array.isArray(value))return value;}catch{}
  return [];
}
function saveAccounts(){
  try{localStorage.setItem("social-cover/accounts-v2",JSON.stringify(briefState.accounts));return true;}
  catch{say("当前浏览器限制本地存储，档案仅在本次会话中可用。");return false;}
}
function newId(prefix){
  const id=crypto.randomUUID?.().slice(0,8)??Math.random().toString(36).slice(2,10);
  return prefix+"-"+id.toUpperCase();
}
function initBrief(){
  for(const [id,item] of Object.entries(route))$("route").append(new Option(item[0],id));
  initPlanning();
  renderAccountSelect();
}
const accountFor=id=>briefState.accounts.find(account=>account.id===id);
function renderAccountSelect(selected=brief.elements.account.value){
  $("account-select").replaceChildren(new Option("不关联账号",""),...briefState.accounts.map(account=>new Option(account.name+" · "+platforms[account.platform],account.id)));
  $("account-select").value=accountFor(selected)?.id||"";
  accountHint();
}
function accountHint(){
  const account=accountFor(brief.elements.account.value);
  $("account-context").textContent=account?[account.id,account.position||"已选用档案","本机记录"].join(" · "):"可关联本机账号档案";
}
function applyAccount(){
  const account=accountFor(brief.elements.account.value);
  if(account){
    const current=brief.elements.route.value;
    if(route[current]?.[1]!==account.platform)brief.elements.route.value=Object.keys(route).find(key=>route[key][1]===account.platform);
    if(account.audience)brief.elements.audience.value=account.audience.slice(0,80);
  }
  accountHint();flowStatus();
}
const accountForm=$("account-form");
function accountDialog(){
  const current=brief.elements.account.value;
  $("account-pick").replaceChildren(new Option("新建档案",""),...briefState.accounts.map(account=>new Option(account.name+" · "+platforms[account.platform],account.id)));
  $("account-pick").value=current;
  editAccount(current);
  $("account-dialog").showModal();
}
function editAccount(id){
  const profile=accountFor(id);
  accountForm.reset();
  for(const input of accountForm.elements)if(input.name&&profile?.[input.name])input.value=profile[input.name];
}
function normalizeAccount(record){
  if(!record||typeof record!=="object"||!Object.hasOwn(platforms,record.platform)||typeof record.name!=="string"||!record.name.trim())return null;
  const limits={name:70,url:500,audience:150,position:130,constraints:150};
  const fields=Object.fromEntries(Object.entries(limits).map(([key,max])=>[key,typeof record[key]==="string"?record[key].trim().slice(0,max):""]));
  return {...fields,id:typeof record.id==="string"&&/^[A-Za-z\d_-]{1,120}$/.test(record.id)?record.id:newId("AC"),platform:record.platform};
}
function upsertAccount(profile){
  const n=briefState.accounts.findIndex(account=>account.id===profile.id);
  if(n>=0)briefState.accounts[n]=profile;
  else briefState.accounts.push(profile);
}
async function importAccount(event){
  const file=event.target.files[0];event.target.value="";
  if(!file)return;
  try{
    if(file.size>6*1024*1024)throw Error("档案 JSON 超过 6 MB。");
    const value=JSON.parse(await file.text());
    const list=Array.isArray(value)?value:Array.isArray(value.accounts)?value.accounts:[value];
    const records=list.slice(0,150).map(normalizeAccount).filter(Boolean);
    if(!records.length)throw Error("未找到有名称和平台的账号档案。");
    records.forEach(upsertAccount);
    const persisted=saveAccounts();
    renderAccountSelect(records[0].id);applyAccount();$("account-dialog").close();
    if(persisted)say("已导入 "+records.length+" 个账号档案。");
  }catch(error){say(error instanceof SyntaxError?"无法读取档案 JSON。":error.message);}
}
function readBrief(){
  const entries=Object.fromEntries([...new FormData(brief)].map(([key,value])=>[key,value.trim()]));
  return {...entries,id:briefState.taskId,platform:route[entries.route]?.[1],accountSnapshot:accountFor(entries.account)||null};
}
function prepareBrief(){
  briefState.taskId||=newId("CV");
  $("task-id").textContent=briefState.taskId;
  accountHint();
  refreshA();
}
function example(){
  invalidateDecision();
  brief.reset();
  for(const field of brief.elements)if(field.name&&Object.hasOwn(sample,field.name))field.value=sample[field.name];
  prepareBrief();
  setProposals();
}
const attachmentRoles=["正文原稿","证据材料","账号资料","视觉参考"];
const supportedFiles=/\.(txt|md|csv|json|pdf|docx|xlsx|pptx|png|jpe?g|webp)$/i;
const textFile=/\.(txt|md|csv|json)$/i;
async function intake(files){
  let invalid=0,added=0;
  for(const file of files){
    if(briefState.files.length>=30||!supportedFiles.test(file.name)||file.size>20*1024*1024){invalid++;continue;}
    if(briefState.files.some(f=>f.file.name===file.name&&f.file.size===file.size&&f.file.lastModified===file.lastModified)){invalid++;continue;}
    const item={id:"F"+String(++briefState.fileNo).padStart(2,"0"),file,role:"正文原稿",pointer:"",excerpt:"",kind:textFile.test(file.name)?"text":"binary"};
    briefState.files.push(item);added++;
  }
  if(added){renderFiles();flowStatus();}
  say(added?"已加入 "+added+" 份原始资料"+(invalid?"，跳过 "+invalid+" 份。":"。"):"没有加入新资料。请检查格式、重复文件和 20 MB 上限。");
}
function renderFiles(){
  const box=$("attachment-list");box.replaceChildren();
  for(const item of briefState.files){
    const row=make("div","","attachment");
    const head=make("div","","attachment-head"),name=make("div");
    name.append(make("strong",item.id+" · "+item.file.name),make("small",item.kind==="text"?"可提取文本，确认摘录后参与匹配":"原件已加入，可手填摘要与原文定位"));
    const remove=make("button","移除","link-btn");remove.type="button";
    remove.addEventListener("click",()=>{briefState.files=briefState.files.filter(f=>f!==item);renderFiles();flowStatus();});
    head.append(name,remove);row.append(head);
    const fields=make("div","","fields");
    const role=make("select");role.replaceChildren(...attachmentRoles.map(val=>new Option(val,val)));role.value=item.role;
    const pointer=make("input");pointer.placeholder="如 第 3 页 / 第一段";pointer.maxLength=80;pointer.value=item.pointer;
    const excerpt=make("textarea");excerpt.rows=2;excerpt.maxLength=850;excerpt.value=item.excerpt;excerpt.placeholder="只填本轮要引用的部分";
    for (const [input,key] of [[role,"role"],[pointer,"pointer"],[excerpt,"excerpt"]])input.addEventListener("input",()=>{item[key]=input.value;flowStatus();});
    const excerptField=fieldFor("用于匹配的摘录",excerpt);excerptField.classList.add("full");
    fields.append(fieldFor("用途",role),fieldFor("原文定位",pointer),excerptField);
    row.append(fields);
    if(item.kind==="text"){
      const use=make("button","读取文本首段","link-btn");use.type="button";
      use.addEventListener("click",async()=>{
        try{
          excerpt.value=(await item.file.slice(0,12000).text()).trim().slice(0,850);
          item.excerpt=excerpt.value;
          flowStatus();
        }catch{say("无法读取该文本。可手动粘贴摘要。");}
      });
      row.append(use);
    }
    box.append(row);
  }
}
function matchKnowledge(meta){
  const rows=[], seen=new Set();
  function add(id,title,note){
    if(seen.has(id))return;
    seen.add(id);rows.push({id,title,note});
  }

  add(route[meta.route][2],route[meta.route][0],route[meta.route][3]);
  const domain=execution.domains.find(d=>d.domain_id===$("decision-domain").value);
  if(domain)add(domain.asset_id,domain.label,domain.decision+" 核对 "+domain.source_pointer+" · "+domain.sha256.slice(0,12));
  if(meta.awareness)add("KB-02/P03","用户认知阶段",stageRule[meta.awareness]);
  add("KB-03/01","主副标题的分工","主标题回答为什么点开，副标题补对象、方法、范围或证据。");
  add("KB-03/03","证据兑现","标注原件和兑现位置。流程稿写流程，结果声明需有原件和口径。");
  add("KB-03/06","内容切入点","按客户卡点、选择标准或可见证据形成差异化的入口。");
  if(meta.subject===sample.subject)add("KB-03/10","小店自主上新演练","用一件商品查缺项与终审人。");
  if(meta.accountSnapshot)add(meta.accountSnapshot.id,meta.accountSnapshot.name,meta.accountSnapshot.position||meta.accountSnapshot.audience||"已绑定档案");
  for(const item of briefState.files){
    const use=item.excerpt.trim()&&item.role!=="视觉参考";
    add(item.id,item.file.name,(use?"已加入匹配："+item.excerpt.trim().slice(0,180):"未用于标题匹配")+ (item.pointer.trim()?" · "+item.pointer.trim():""));
  }
  return rows;
}
function drawMatches(){
  const box=$("matches");box.replaceChildren();
  for(const row of briefState.matched){
    const card=make("div","","match-card");
    card.append(make("strong",row.id+" · "+row.title),make("p",row.note));box.append(card);
  }
}
function eligibleSources(){
  return briefState.files.filter(f=>f.excerpt.trim()&&f.role!=="视觉参考");
}
function setProposals(){
  const meta=metaSnapshot();
  state.stale=false;state.proposals=[];
  $("candidate-list").replaceChildren(make("p","本轮资料已整理。点击“导出 Skill 送审简报”，由 Skill 分析原文并返回经复审的三组主副标题。","help"));
  $("plan-context").replaceChildren(make("p",meta.audience+" · "+meta.subject,"help"));
  briefState.matched=matchKnowledge(meta);drawMatches();refreshA();
}
function drawProposals(){
  const list=$("candidate-list");list.replaceChildren();
  state.proposals.forEach((item,index)=>{
    const card=make("div","","proposal-card");
    const button=make("button","","candidate");button.type="button";button.dataset.index=index;
    button.setAttribute("aria-pressed",String(state.selected===index));
    const summary=item.name+" · "+(item.risk?"有风险":"待审读");
    button.append(make("span",summary,"mechanism"),make("b",item.main),make("small",item.sub));
    card.append(button,scoreCard(item));
    list.append(card);
  });
}
function metaSnapshot(){
  const m=readBrief();
  return {...m,evidenceRefs:eligibleSources().filter(f=>f.role==="证据材料"&&f.pointer.trim()).map(f=>f.id)};
}
function refreshA(){
  const ready=state.proposals.length>0;
  const meta=metaSnapshot();
  $("proof-chip").textContent=proof[meta.proof];
  const error=validateEvidence(meta,$("draft-main").value,$("draft-sub").value);
  const selected=state.proposals[state.selected];
  const altered=selected&&($("draft-main").value!==selected.main||$("draft-sub").value!==selected.sub);
  $("candidate-note").textContent=ready&&state.stale?"简报或资料已修改，重新生成候选后可确认。":error||(altered?"当前文案已手动改动。候选评分保留原案，确认前请复核证据和利他价值。":selected?.note)||"填写受众、问题和内容价值后生成候选。也可以直接填写主副标题。";
  $("confirm-copy").disabled=(ready&&state.stale)||!$("draft-main").value.trim()||Boolean(error);
  $("export-title-handoff").disabled=$("confirm-copy").disabled;
  $("copy-revision").textContent=state.confirmed?"已确认 v"+state.confirmed.rev+" · 在审读区管理":"规则草稿可用于版式检查";
}
function selectProposal(index){
  const row=state.proposals[index];
  if(!row)return;
  state.selected=index;
  $("draft-main").value=row.main;$("draft-sub").value=row.sub;
  drawProposals();refreshA();
}
function confirm(){
  const title=$("draft-main").value.trim(),subtitle=$("draft-sub").value.trim(),meta=metaSnapshot();
  if((state.proposals.length&&state.stale)||!title)return;
  if(meta.accountSnapshot&&meta.accountSnapshot.platform!==meta.platform){say("目标账号与入口平台不一致。");return;}
  if(validateEvidence(meta,title,subtitle))return;
  if(state.production&&state.production!=="draft"){say("当前为正式任务。回确认板修订，或在封面页明确开始一项草稿。");return;}
  $("b-main").value=title;$("b-sub").value=subtitle;$("b-platform").value=meta.platform;
  state.production="draft";state.basis={title,subtitle,meta,rule:selectedRule(title,subtitle),source:"标题策划草稿"};
  show("b");
}

function selectedRule(title,subtitle){
  const item=state.proposals[state.selected];
  return item&&title===item.main&&subtitle===item.sub?item.id:"manual";
}
