"use strict";
const lib=COVER_LIBRARY;
const L=CoverLogic;
const $=id=>document.getElementById(id);
const byId=new Map(lib.assets.map(info=>[info.id,info]));
const keys=[...L.FIELDS,"mode","surface","ratio","position","fit","bg","fg","accent","proof","lockMain","lockSub"];
const visual=new Set(["main","sub","extra","cta","ratio","position","fit","bg","fg","accent"]);
const labels={subject:"任务短名",friction:"真实卡点",method:"可交付的方法",choice:"待比较的选项",criterion:"共同判断口径",observable:"可见差异",proof:"可观察原件及来源"};
let state=L.initial(), shown=16, renderVersion=0, drawPending=Promise.resolve(null);
let lastDraw=null, saveTimer=0, db;

function node(tag,value,cls){
  const result=document.createElement(tag);
  if(value!==undefined)result.textContent=value;
  if(cls)result.className=cls;
  return result;
}
function button(label,action,cls){
  const result=node("button",label,cls);result.type="button";result.onclick=action;
  return result;
}
function options(control,items,value){
  control.replaceChildren(...items.map(([id,label])=>new Option(label,id)));
  if(value!==undefined)control.value=value;
}
function href(label,to){
  const result=node("a",label);
  result.href=to;
  return result;
}
function repoLink(where){
  return "https://github.com/wakazhangjiahuang/social-cover-private-kb/blob/main/"
    +where.path.split("/").map(encodeURIComponent).join("/");
}
function note(text){$("actionStatus").textContent=text}
const uid=()=>crypto.randomUUID?.()||Date.now().toString(36)+"-"+Math.random().toString(36).slice(2);
function save(){
  clearTimeout(saveTimer);
  if(!db)return;
  saveTimer=setTimeout(()=>{
    const tx=db.transaction("draft","readwrite");
    tx.objectStore("draft").put(state,"current");
    tx.onabort=()=>note("存储不足，仍可下载当前交接。");
  },120);
}
async function openStore(){
  const connection=await new Promise((resolve,reject)=>{
    const req=indexedDB.open("social-cover-pages-drafts",1);
    req.onupgradeneeded=()=>req.result.createObjectStore("draft");
    req.onsuccess=()=>resolve(req.result);req.onerror=()=>reject(req.error);
  });
  return connection;
}
async function readDraft(){
  return new Promise((resolve,reject)=>{
    const req=db.transaction("draft").objectStore("draft").get("current");
    req.onsuccess=()=>resolve(req.result);req.onerror=()=>reject(req.error);
  });
}
function scheduleDraw(){
  const token=++renderVersion;
  lastDraw=null;
  $("savePNG").disabled=true;
  const draft=structuredClone(state);
  const offscreen=document.createElement("canvas");
  drawPending=CoverRenderer.draw(offscreen,draft).then(result=>{
    if(token!==renderVersion)return;
    const actual=$("canvas");
    actual.width=offscreen.width;actual.height=offscreen.height;
    actual.getContext("2d").drawImage(offscreen,0,0);
    lastDraw=result;
    $("canvas").dataset.thumbTitle=String(result.thumbTitle);
    $("canvas").dataset.thumbSubtitle=String(result.thumbSubtitle);
    $("canvasStatus").textContent=result.width+" × "+result.height+" · "+(result.overflow?"内容超出，请调整":"本地排版预览");
    $("savePNG").disabled=result.overflow||!state.main.trim();
  }).catch(error=>{
    if(token!==renderVersion)return;
    $("canvasStatus").textContent="预览失败 · "+error.message;
  });
}
function renderAngles(){
  $("angleCards").replaceChildren(...L.candidates(state,lib).map(card=>{
    const article=node("article");
    article.append(node("p",card.kind,"compact"),node("h3",card.name),node("p",card.promise));
    if(card.gaps.length)article.append(node("p","待补 "+card.gaps.map(key=>labels[key]).join("、"),"compact"));
    else{
      article.append(node("strong",card.title),node("p",card.subtitle));
      if(card.context)article.append(node("small",card.context));
      article.append(button("应用 "+card.name,()=>{
        if(!state.lockMain)state.main=card.title;
        if(!state.lockSub)state.sub=card.subtitle;
        state.recipeId=card.id;statusChanged();
      }));
    }
    article.append(node("small",card.refs.join(" · "),"asset-meta"));
    return article;
  }));
}
function report(){
  const budget="ABC".includes(state.mode);
  $("mainCount").textContent=L.count(state.main)+(budget?" / 12":"")+" 字素";
  $("subCount").textContent=L.count(state.sub)+(budget?" / 18":"")+" 字素";
  $("checks").replaceChildren(...L.checks(state).map(issue=>node("li",issue.label,issue.level)));
  $("checks").hidden=!$("checks").children.length;
  const route=lib.content.routes[state.mode];
  $("routeHint").textContent=route.hint;
  $("assetLabel").textContent=byId.get(state.assetId)?.id||"原创排版";
  $("clearImage").hidden=!state.image;
  $("fitField").hidden=!state.image;
  $("imageName").textContent=state.image?state.image.name+" · 上传原件":"";
  const receipt=$("receipt");
  receipt.replaceChildren();
  if(state.receipt){
    const labels={HOLD:"待核",FAIL:"未通过",TEXT_ONLY_TRIAL:"文本审读候选",TRIAL_RANKED:"编辑审读候选"};
    const text=node("p","Skill "+state.receipt.version+" · "+labels[state.receipt.status],"compact");
    receipt.append(text,node("small","实机发布与传播效果：未验证。"));
  }
  renderAngles();
}
function syncControls(){
  options($("surface"),lib.content.routes[state.mode].surfaces.map(entry=>[entry,entry]),state.surface);
  for(const key of keys){
    if($(key).type==="checkbox")$(key).checked=state[key];
    else $(key).value=state[key];
  }
  $("main").readOnly=state.lockMain;
  $("sub").readOnly=state.lockSub;
}
function statusChanged({resetReceipt=true}={}){
  if(resetReceipt)state.receipt=null;
  syncControls();report();scheduleDraw();save();
}
function useDemo(){
  const entry=lib.content.demo;
  const {main,sub}=state;
  state=L.normalize({...state,...entry,assetId:entry.id,recipeId:"",receipt:null,
    main:state.lockMain?main:entry.main,sub:state.lockSub?sub:entry.sub,
    bodyLocation:"正文：同一件商品资料的缺项与终审步骤",
    ratio:lib.content.routes[entry.mode].ratio},lib);
  statusChanged();
}
function useAsset(info){
  if(info.kind==="demo")useDemo();
  else if(info.kind==="case"){
    state.mode=info.mode;
    state.surface=lib.content.routes[info.mode].surfaces[0];
    state.ratio=lib.content.routes[info.mode].ratio;
    state.assetId=info.id;state.recipeId="";
    state.audience=info.audience;state.decision=info.title;
    if(!state.lockMain)state.main=info.main;
    if(!state.lockSub)state.sub=info.sub;
    state.body=info.body;state.proof="provided";state.reference=info.id+" · "+info.source.path;
    state.bodyLocation="正文对照。涉及用户项目、客户选择或上市须另查原件。";
    statusChanged();
  }else if(info.kind==="style"){
    for(const key of ["bg","fg","accent"]){
      if(/^#[a-f0-9]{6}$/i.test(info.palette?.[key]))state[key]=info.palette[key];
    }
    state.assetId=info.id;statusChanged();
  }else{
    state.assetId=info.id;
    state.position=info.group.includes("左右")?"left":"top";
    statusChanged();
  }
  location.hash="edit";
}
function openDialog(title,...children){
  $("dialogTitle").textContent=title;
  $("dialogBody").replaceChildren(...children);
  if(!$("dialog").open)$("dialog").showModal();
}
function showImage(info){
  const image=node("img",undefined,"preview-media");
  image.src=info.image.path;image.alt=info.title;
  const zoom=button("按原尺寸查看",()=>{
    const enlarged=image.classList.toggle("zoom");
    zoom.textContent=enlarged?"适合窗口":"按原尺寸查看";
  });
  const row=node("div",undefined,"actions");
  row.append(zoom,href("打开原图文件",info.image.path));
  openDialog(info.title,image,row,node("p",info.image.width+" × "+info.image.height+" · "+info.status,"compact"));
}
function showDetail(info){
  const wrapper=node("div",undefined,"asset-detail-grid");
  const copy=node("div");
  $("assetDetail").hidden=false;
  if(info.image){
    const image=node("img");
    image.alt=info.title;image.src=info.image.path;
    wrapper.append(image);
  }
  copy.append(node("h2",info.title),node("p",info.id+" · "+info.status,"compact"));
  if(info.image)copy.append(node("p",info.image.width+" × "+info.image.height+" · "+info.group+" · "+info.structures.join("、"),"compact"),node("p",info.description));
  if(info.kind==="case"){
    copy.append(node("p","主标题 "+info.main,"preserve"),node("p","副标题 "+info.sub,"preserve"));
    const context=node("details");
    context.append(node("summary","核对开头与正文"),node("p",info.early+"\n\n"+info.body,"preserve"));
    copy.append(context);
  }
  if(info.kind==="demo")copy.append(node("p",lib.content.demo.body,"preserve"));
  const actions=node("div",undefined,"actions");
  const original=href("查看来源",repoLink(info.source));original.target="_blank";original.rel="noopener";
  const verb={style:"试用编辑配色",layout:"采用结构参考",case:"带入标题和正文",demo:"开始本例"};
  actions.append(button(verb[info.kind],()=>useAsset(info),"primary"),original);
  if(info.image)actions.append(button("放大原图",()=>showImage(info)));
  if(location.protocol!=="file:")actions.append(button("复制条目链接",()=>{
    const url=new URL(location.href);
    url.hash="asset/"+encodeURIComponent(info.id);
    copyText(url.href,"资产链接");
  }));
  copy.append(actions);wrapper.append(copy);
  $("assetDetail").replaceChildren(wrapper);
}
function gallery(){
  const query=$("query").value.trim().toLowerCase();
  const kind=$("kind").value,mode=$("sourceMode").value,structure=$("structure").value;
  const chosen=lib.assets.filter(row=>(!kind||kind===row.kind||(kind==="case"&&row.kind==="demo"))&&(!mode||mode===row.mode)
    &&(!structure||row.structures.includes(structure))
    &&[row.id,row.title,row.group,...row.tags,...row.structures].join(" ").toLowerCase().includes(query));
  $("libraryCount").textContent=chosen.length+" / "+lib.assets.length+" 项";
  $("gallery").replaceChildren(...chosen.slice(0,shown).map(info=>{
    const card=node("article",undefined,"card");
    if(info.thumb){
      const image=node("img",undefined,"tile-img");image.loading="lazy";image.src=info.thumb;image.alt=info.title;
      card.append(image);
    }
    const tile=node("div",undefined,"tile");
    tile.append(node("h3",info.title),node("p",info.id+" · "+info.status,"compact"),
      button("查看 "+info.title,()=>{location.hash="asset/"+encodeURIComponent(info.id)}));
    card.append(tile);return card;
  }));
  if(chosen.length>shown)$("gallery").append(button("加载更多",()=>{shown+=20;gallery()}));
  if(!chosen.length)$("gallery").append(node("p","没有匹配的资产。","compact"));
}
function route(){
  const [name,value]=location.hash.slice(1).split("/");
  const page=name==="asset"||name==="library"?"library":name==="methods"?"methods":"edit";
  for(const id of ["edit","library","methods"])$(id).hidden=id!==page;
  document.querySelectorAll("[data-nav]").forEach(item=>{
    if(item.dataset.nav===page)item.setAttribute("aria-current","page");else item.removeAttribute("aria-current");
  });
  if(page==="library"){
    let id;
    try{id=decodeURIComponent(value||"")}catch{}
    if(name==="asset"&&byId.has(id))showDetail(byId.get(id));
    else $("assetDetail").hidden=true;
    gallery();
  }
  if(page==="methods"){
    $("methodCards").replaceChildren(...lib.content.sources.map(item=>{
      const card=node("article");
      card.append(node("h3",item.id),node("p",item.rule),node("strong",item.product),node("small",item.source));
      return card;
    }));
  }
  window.scrollTo({top:0,behavior:"instant"});
}
function download(blob,name){
  const url=URL.createObjectURL(blob),link=node("a");
  link.href=url;link.download=name;document.body.append(link);link.click();link.remove();
  setTimeout(()=>URL.revokeObjectURL(url),5000);
}
async function copyText(text,title){
  try{await navigator.clipboard.writeText(text);note("已复制"+title)}
  catch{
    const field=node("textarea");field.value=text;field.readOnly=true;field.rows=12;
    openDialog(title,field);field.focus();field.select();
  }
}
async function digest(buffer){
  if(!crypto.subtle)throw Error("浏览器当前环境无法校验原件，请在 HTTPS 或本机可信窗口使用。");
  return Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256",buffer)),x=>x.toString(16).padStart(2,"0")).join("");
}
async function loadImage(file){
  if(!file||!/^image\/(png|jpeg|webp)$/.test(file.type)||file.size>L.MEDIA_LIMIT)throw Error("选择 7 MiB 以内的 PNG、JPG 或 WebP。");
  const data=await new Promise((resolve,reject)=>{
    const reader=new FileReader();reader.onload=()=>resolve(reader.result);reader.onerror=()=>reject(reader.error);reader.readAsDataURL(file);
  });
  await CoverRenderer.imageOf(data);
  state.image={id:uid(),name:file.name,data,sha256:await digest(await file.arrayBuffer())};
  statusChanged();
}
async function verifyMedia(image){
  if(!image)return;
  await CoverRenderer.imageOf(image.data);
  const offset=image.data.indexOf(",");
  const bytes=Uint8Array.from(atob(image.data.slice(offset+1)),c=>c.charCodeAt(0));
  if(!image.sha256 || bytes.length>L.MEDIA_LIMIT||await digest(bytes)!==image.sha256)throw Error("原件校验不符");
}
async function importLegacyHTML(html){
  const match=/<script\b[^>]*\bid=["']scs-reopen-project["'][^>]*>([\s\S]*?)<\/script\s*>/i.exec(html);
  if(!match)throw Error("旧 HTML 缺少 V5 项目数据");
  const value=JSON.parse(match[1]);
  const draft=value?.d;
  if(value?.version!==1||!draft||typeof draft.title!=="string")throw Error("该旧 HTML 未保存 V5 项目");
  const mapped={...L.initial(),main:draft.title,sub:draft.subtitle,extra:draft.benefit,body:draft.content,
    audience:draft.audience,decision:draft.topic,reference:draft.proof,mode:draft.platform,ratio:draft.ratio,
    bg:draft.bg,fg:draft.fg,accent:draft.accent,lockMain:draft.copyLocked===true,lockSub:draft.copyLocked===true,
    position:[ "left","center" ].includes(draft.textPosition)?draft.textPosition:"top"};
  const source=draft.visualSrc||value.assets?.find(item=>item.id===draft.imageId)?.src;
  if(source?.startsWith("data:")){
    const bytes=Uint8Array.from(atob(source.slice(source.indexOf(",")+1)),c=>c.charCodeAt(0));
    mapped.image={id:uid(),data:source,name:"V5 项目内嵌原图",sha256:await digest(bytes)};
  }
  const result=L.normalize(mapped,lib);
  await verifyMedia(result.image);
  return result;
}
function wire(){
  options($("mode"),Object.entries(lib.content.routes).map(([key,value])=>[key,key+" · "+value.name]));
  options($("ratio"),Object.keys(L.RATIOS).map(key=>[key,key]));
  const prior=Object.entries(lib.content.routes).slice(0,3).map(([key,value])=>[key,value.name]);
  options($("sourceMode"),[["","全部原平台"],...prior]);
  const used=[...new Set(lib.assets.flatMap(x=>x.structures))].sort();
  options($("structure"),[["","全部结构"],...used.map(x=>[x,x])]);
  $("loadDemo").onclick=useDemo;
  for(const name of keys){
    $(name).addEventListener("input",event=>{
      const control=event.target;
      state[name]=control.type==="checkbox"?control.checked:control.value;
      state.receipt=null;
      if(name==="mode"){
        state.surface=lib.content.routes[state.mode].surfaces[0];
        state.ratio=lib.content.routes[state.mode].ratio;
        syncControls();
      }
      if(name==="lockMain")$("main").readOnly=state.lockMain;
      if(name==="lockSub")$("sub").readOnly=state.lockSub;
      report();
      if(visual.has(name)||name==="mode")scheduleDraw();
      save();
    });
  }
  for(const key of ["query","kind","sourceMode","structure"])$(key).oninput=()=>{shown=16;gallery()};
  $("phoneView").onclick=()=>{
    const active=$("phoneView").getAttribute("aria-pressed")!=="true";
    $("phoneView").setAttribute("aria-pressed",String(active));
    $("canvas").parentNode.classList.toggle("phone",active);
  };
  $("pickImage").onclick=()=>$("imageFile").click();
  $("imageFile").onchange=async event=>{
    try{await loadImage(event.target.files[0]);note("原件已绑定")}
    catch(error){note(error.message)}
    finally{event.target.value=""}
  };
  $("clearImage").onclick=()=>{state.image=null;statusChanged()};
  $("savePNG").onclick=async()=>{
    await drawPending;
    if(lastDraw?.overflow!==false||!state.main.trim())return;
    $("canvas").toBlob(blob=>{
      if(blob){download(blob,"封面-"+state.mode+".png");note("已导出当前画布 · "+lastDraw?.width+" × "+lastDraw?.height)}
    },"image/png");
  };
  $("copyPrompt").onclick=()=>copyText(L.prompt(state,lib),"当前指令");
  $("savePacket").onclick=()=>{
    const pack=L.packet(state,lib,uid());
    download(new Blob([JSON.stringify(pack,null,2)],{type:"application/json"}),"cover-"+pack.id+".json");
    note("已导出当前字段、资产 ID 和绑定原件。");
  };
  $("importButton").onclick=()=>$("importFile").click();
  $("importFile").onchange=async event=>{
    const file=event.target.files[0];
    if(!file)return;
    try{
      if(file.size>11*1024*1024)throw Error("交接包超出大小限制");
      const text=await file.text();
      const legacy=/\.html?$/i.test(file.name);
      if(legacy)state=await importLegacyHTML(text);
      else{
        const value=L.parse(JSON.parse(text),lib);
        await verifyMedia(value.draft.image);
        state=value.draft;
      }
      statusChanged({resetReceipt:false});
      location.hash="edit";note(legacy?"已恢复 V5 的标题、画幅及内嵌原图。画布采用新版排版。":"交接恢复成功");
    }catch(error){
      openDialog("无法导入",node("p",error.message));
    }finally{event.target.value=""}
  };
  window.addEventListener("hashchange",route);
}
async function boot(){
  wire();
  try{
    db=await openStore();
    const draft=await readDraft();
    if(draft)state=L.normalize(draft,lib);
    else useDemo();
  }catch{
    note("无法保存浏览器草稿，仍可导出。");
  }
  syncControls();report();scheduleDraw();route();
}
void boot();
