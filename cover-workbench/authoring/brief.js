const platforms={xiaohongshu:"小红书",douyin:"抖音",wechat:"微信视频号"};
const route = {
  xhs: ["小红书 · 主动搜索","xiaohongshu","KB-09","用受众实际会搜的问题，正文给出可检查的方法。"],
  xhsFeed:["小红书 · 推荐流","xiaohongshu","KB-09","主标题先让读者认出自己的处境，副标题写出具体所得。"],
  dy: ["抖音 · 推荐流","douyin","KB-08","首帧接住封面问题，再给出做法。"],
  dySearch:["抖音 · 搜索","douyin","KB-08","把对象和问题写成可检索的自然表达。"],
  wx: ["微信视频号 · 分享预览","wechat","KB-10","观众在转发卡片上也能看懂对象和使用场景。"],
  wxFeed:["微信视频号 · 推荐","wechat","KB-10","标题给出可转述的专业判断或共同问题。"]
};
const stageRule={solution:"给可执行的比较条件。",ready:"给一步可以立即做的办法。"};
const proof = {none:"未登记证据",draft:"流程稿 · 待验证",demo:"登记了可复现演示",case:"登记了可核案例",data:"登记了可核原始数据"};
const brief = $("brief");
const sample = {...embedded.demo, route:"xhs",awareness:""};
const briefState={files:[],fileNo:0,matched:[],taskId:"",accounts:readAccounts()};
const flowStatus=()=>{
  state.stale=true;
  refreshA();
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
function addQuestion(text){return text.replace(/[？?。！!]+$/u,"")+"？";}
function eligibleSources(){
  return briefState.files.filter(f=>f.excerpt.trim()&&f.role!=="视觉参考");
}
function setProposals(){
  const m=readBrief();
  const sources=eligibleSources();
  const evidence=sources.find(f=>f.role==="证据材料"&&f.pointer.trim());
  state.stale=false;
  const demo=m.subject===sample.subject&&m.friction===sample.friction;
  const topic=m.subject.replace(/[。？！?]+$/u,"");
  const method=m.method.replace(/[。？！?]+$/u,"");
  const observation=m.observable.replace(/[。？！?]+$/u,"");
  const question=/(?:怎么|如何|是否|哪个|哪一步|能不能|要不要|为什么|该不该|先做什么)/u.test(topic);
  const search=m.route==="xhs"||m.route==="dySearch";
  const share=m.platform==="wechat";
  const friction=m.friction||topic;
  const main=question?addQuestion(topic):addQuestion(topic+(search?"，先查哪一步":share?"，怎么判断":"，先解决什么"));
  const sub=search||m.audience.length>26?method:"给"+m.audience+"："+method;
  const compareTitle=question?addQuestion(topic):addQuestion(topic+"，先看什么条件");
  const decision={id:"ZY-CVR-CHOICE",name:"给一个判断标准",main:demo?"资料不齐，要先做封面吗？":compareTitle,
    sub:demo?"先看缺项是否影响产品表达":m.friction?"判断条件："+m.friction:method,
    note:m.friction?"适合正在决定下一步的"+m.audience+"。正文请给出「"+m.friction+"」的判断条件。":"适合比较方案的人。建议补一个明确判断条件，便于确认副标题。"};
  const problem={id:"ZY-CVR-FRICTION",name:"回应一个问题",main:demo&&m.route==="xhs"?"新品上架卡在哪？":main,sub,
    note:"面向"+m.audience+"，从「"+friction+"」切入，正文给出「"+method+"」。"};
  const action={id:"ZY-CVR-ACTION",name:"给一步做法",main:method.length<=32?method:(question?addQuestion(topic):"先试这一步："+topic),
    sub:"适合"+m.audience,note:"适合已经准备行动的人。检查正文是否可以直接照做。"};
  const result=m.awareness==="solution"?[decision,problem,action]:m.awareness==="ready"?[action,problem,decision]:[problem,decision,action];
  if(["demo","case","data"].includes(m.proof)&&observation&&evidence)result.push({
    id:"ZY-CVR-PROOF",name:"先看一项证据",main:"先看"+observation,sub:method,note:"引用 "+evidence.id+" · "+evidence.pointer+"。正文须展示对应原件。"
  });
  for(const item of result){
    const note=(m.body?" 兑现依据："+m.body.slice(0,110):"")+(m.accountSnapshot?.position?" 账号定位："+m.accountSnapshot.position:"")+(sources.length?" 资料："+sources.map(f=>f.id).join("、"):"");
    item.note+=note;
    item.main=item.main.slice(0,90);
    item.sub=item.sub.slice(0,120);
  }
  state.proposals=result.filter((item,i)=>result.findIndex(previous=>previous.main===item.main&&previous.sub===item.sub)===i);
  briefState.matched=matchKnowledge(m);
  drawMatches();selectProposal(0);
}
function drawProposals(){
  const list=$("candidate-list");list.replaceChildren();
  state.proposals.forEach((item,index)=>{
    const button=make("button","","candidate");button.type="button";button.dataset.index=index;
    button.setAttribute("aria-pressed",String(state.selected===index));
    button.append(make("span",item.name,"mechanism"), make("b",item.main||"手动填写主副标题"),make("small",item.sub));
    list.append(button);
  });
}
function validateEvidence(meta, main, sub){
  const text=main+" "+sub;
  const terms=(meta.accountSnapshot?.constraints||"").split(/[,，、;；\n]/).map(x=>x.trim()).filter(Boolean);
  const banned=terms.find(word=>text.toLowerCase().includes(word.toLowerCase()));
  if(banned)return "当前标题包含账号禁用词「"+banned+"」。";
  if(/(?:翻倍|零成本|100[%％]|百分百|必涨|包过|保证(?:能|涨|降|省|成功|转化|获客))/u.test(text))return "请去掉绝对或保证式承诺。";
  if(meta.proof&&meta.proof!=="data"&&/(?:提升|降低|节省|增长|缩短|降本|增效|转化率)\s*[约近逾超]?\s*\d+(?:\.\d+)?\s*(?:[%％]|倍|小时|天)/u.test(text))return "该数据承诺需要可核原件和对应口径。";
  if((meta.proof==="none"||meta.proof==="draft") && /(?:实测|实拍|客户案例|官方数据|真实现场)/u.test(text))return "当前证据状态无法支持这类表述，请先补对应材料。";
  if(meta.proof==="data"&&/(?:[0-9]+\s*[%％]|节省\s*\d)/u.test(text)&&!meta.evidenceRefs?.length)return "数据承诺需要先录入证据摘录和原文定位。";
  return "";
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
  $("candidate-note").textContent=ready&&state.stale?"简报或资料已修改，重新生成候选后可确认。":error||state.proposals[state.selected]?.note||"填写左侧三项后生成候选。也可以直接填写主副标题。";
  $("confirm-copy").disabled=(ready&&state.stale)||!$("draft-main").value.trim()||Boolean(error);
  $("copy-revision").textContent=state.confirmed?"已确认 v"+state.confirmed.rev+" · 可在 B 页恢复":"主副标题会同步到封面页";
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
  state.confirmed={rev:++state.rev,title,subtitle,meta,rule:state.proposals[state.selected]?.id||"manual",source:briefState.matched.length?"知演 V2.1 · "+briefState.matched.map(item=>item.id).join(" / "):"手填标题",
    materials:briefState.files.map(({id,file,role,pointer})=>({id,name:file.name,role,pointer}))};
  useApproved();show("b");
}
