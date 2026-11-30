const layers={main:"主标题",sub:"副标题",graphic:"画面图片",palette:"背景与点缀"};
const styleFor=id=>configs.find(style=>style.id===id)||legacyStyles.find(style=>style.id===id);
const defaultStyles=["professional-clean","multi-layer-layout"];
const state={
  tab:"a",proposals:[],confirmed:null,rev:0,stale:false,selected:0,ratio:"3:4",cover:null,
  styles:new Set(defaultStyles),filter:"",asset:null,basis:null,boundaries:{c:false},
  layer:"main",results:[],history:new Map(),failed:new Map(),busy:false,outNo:0,zoomId:null,
  api:{configured:false,mode:"offline"}
};
let toastTime;
function say(message){
  $("status").textContent=message;$("status").hidden=false;
  clearTimeout(toastTime);
  toastTime=setTimeout(()=>$("status").hidden=true,4000);
}
function show(tab,focus=true){
  state.tab=tab;
  for(const id of ["a","b","c"]){
    $("screen-"+id).hidden=id!==tab;
    const button=document.querySelector('.steps [data-go="'+id+'"]');
    button.toggleAttribute("aria-current",id===tab);
    if(id===tab) button.setAttribute("aria-current","page");
  }
  if(tab==="b"){renderB();checkService();}
  if(tab==="c"){drawCList();if(state.cover)renderC();else void ensureEditorSample();}
  if(focus){$("title-"+tab).focus({preventScroll:true});window.scrollTo(0,0);}
}
function useApproved(){
  const approved=state.confirmed;
  if(!approved)return;
  $("b-main").value=approved.title;$("b-sub").value=approved.subtitle;
  $("b-platform").value=approved.meta.platform||"";
  state.basis=approved;
  updateBControls();
}
function manualBasis(){
  const title=$("b-main").value.trim(),subtitle=$("b-sub").value.trim(),platform=$("b-platform").value;
  const approved=state.basis;
  const aligned=approved&&title===approved.title&&subtitle===approved.subtitle&&platform===approved.meta.platform;
  const context=approved?.meta?.platform===platform?approved.meta:null;
  const meta={platform,subject:context?.subject||"",proof:context?.proof||"none",evidenceRefs:context?.evidenceRefs||[],accountSnapshot:context?.accountSnapshot||null};
  return aligned?copy(approved):{title,subtitle,meta,source:"封面页录入",rev:null};
}
function updateBControls(){
  const basis=manualBasis(),size=state.styles.size,online=state.api.configured;
  $("approved-badge").textContent=basis.rev?"文案 v"+basis.rev:"独立创作";
  $("use-approved").hidden=!state.confirmed;
  $("generate-cover").disabled=state.busy;
  $("local-cover").disabled=state.busy;
  $("local-cover").hidden=!online;
  $("generate-cover").textContent=state.busy?"正在生成…":(online?"用 GPT 生成":"生成排版草稿")+(size?" · "+size+" 张":"");
  $("style-count").textContent="已选 "+size;
  $("visual-notes").disabled=!online;
  $("api-hint").textContent=state.api.mode==="mismatch"?"服务端风格库与界面不同步，目前可生成本地排版。":online?"GPT 接收原图、比例和画面要求。标题与副标题由工作台叠加。":"本地排版使用原图、风格配色和构图，支持精修和导出。配置服务后可用 GPT 生成新画面。";
}
let currentStyle;
function selectStyle(id){
  if(state.styles.has(id)){state.styles.delete(id);}
  else state.styles.add(id);
  for(const option of all("[data-style]",$("style-library")))option.setAttribute("aria-pressed",String(state.styles.has(option.dataset.style)));
  if(currentStyle)$("style-detail-select").textContent=state.styles.has(currentStyle)?"取消选用":"选用风格";
  updateBControls();
}
function openStyle(id){
  const style=styleFor(id);
  currentStyle=id;
  $("style-detail-title").textContent=style.name+" · 风格原件";
  $("style-detail-image").src=styleMedia[id].original;
  $("style-detail-meta").textContent=style.referenceImage.width+" × "+style.referenceImage.height+" · "+style.tags.join(" / ");
  $("style-detail-prompt").textContent=style.prompt;
  $("style-detail-source").href=style.source;
  $("style-detail-use").textContent=style.placement+" 可借鉴排版、配色和视觉语言。参考图仅用于审阅。";
  $("style-detail-select").textContent=state.styles.has(id)?"取消选用":"选用风格";
  $("style-dialog").showModal();
}
function renderStyleLibrary(){
  const term=$("style-search").value.trim().toLowerCase();
  const list=configs.filter(item=>(!state.filter||item.tags.includes(state.filter))&&[item.name,item.id,...item.tags].join(" ").toLowerCase().includes(term));
  const node=$("style-library");node.replaceChildren();
  $("catalog-meta").textContent=list.length+" / "+configs.length+" 款 · "+sourceCatalog.revision.slice(0,7);
  for(const style of list){
    const card=make("article","","style-entry"),button=make("button","","style-card");
    button.type="button";button.dataset.style=style.id;
    button.setAttribute("aria-pressed",String(state.styles.has(style.id)));
    const thumb=make("img");thumb.alt="";thumb.loading="lazy";thumb.src=styleMedia[style.id].thumb;
    button.append(thumb,make("strong",style.name),make("small",style.tags.slice(1,3).join(" / ")));
    const detail=make("button","看原件","link-btn style-open");
    detail.dataset.detail=style.id;detail.type="button";
    detail.setAttribute("aria-label","查看"+style.name+"原件");
    card.append(button,detail);node.append(card);
  }
  if(!list.length)node.append(make("p","没有匹配风格。","help"));
}
function renderB(){
  const image=$("original-image");image.hidden=!state.asset;
  $("source-empty").hidden=Boolean(state.asset);
  $("zoom-source").hidden=$("clear-source").hidden=!state.asset;
  if(state.asset)image.src=state.asset.image;else image.removeAttribute("src");
  $("asset-name").textContent=state.asset?.name||"尚未上传";
  $("image-dims").textContent=state.asset?.width?state.asset.width+" × "+state.asset.height:"";
  $("ratio").value=state.ratio;
  renderStyleLibrary();updateBControls();drawBatch();
}
function makeRecipe(styleId,asset,ratio,basis,{sampleArt=false}={}){
  const style=styleFor(styleId);
  const [x,y,w,s]=style.main,[u,v,a,b]=style.sub;
  const [base,accent,title,small]=style.palette;
  const [outW,outH]=sizes[ratio], fontSize=s*(ratio==="9:16"?.88:1), fontsizePx=fontSize*outW/100;
  const ctx=document.createElement("canvas").getContext("2d");ctx.font=coverFont(700,fontsizePx);
  const lines=chunks(basis.title,ctx,w*outW/100).length;
  const subY=clamp(Math.max(Math.min(v,y+14),y+lines*fontsizePx*116/outH+2.5),0,95);
  const [gx,gy,gw]=sampleArt?style.image:[0,0,100];
  return {version:"cover-preview/2",style:styleId,kind:style.kind,ratio,approval:basis,styleSource:style.source?{presetSha256:style.presetSha256,revision:sourceCatalog.revision,path:style.presetPath}:null,fullBleed:!sampleArt,palette:{base,accent},layers:{
    main:{text:basis.title,x,y,width:w,size:fontSize,color:title},sub:{text:basis.subtitle,x:u,y:subY,width:a,size:b,color:small},
    graphic:{x:gx,y:gy,width:gw,asset}
  }};
}
function historyFor(result){
  if(!state.history.has(result.resultId))state.history.set(result.resultId,[]);
  return state.history.get(result.resultId);
}
function remember(){
  const h=historyFor(state.cover);h.push(copy(state.cover));if(h.length>12)h.shift();
}
function markEdited(){state.cover.edited=true;$("editor-origin").textContent=resultLabel(state.cover);saveResult(state.cover,true);}
function replaceResult(recipe){
  const index=state.results.findIndex(item=>item.resultId===recipe.resultId);
  if(index<0)return;
  state.results[index]=recipe;saveResult(recipe);
  if(state.cover?.resultId===recipe.resultId)state.cover=recipe;
}
function undo(){
  const previous=historyFor(state.cover).pop();
  if(previous){replaceResult(previous);renderC();drawCList();say("已撤回这张封面的上一步修改。");}
}
function addResult(recipe,kind,sourceLabel,info={}){
  const result={...recipe,resultId:"C"+String(++state.outNo).padStart(3,"0")+"-"+newId("R").slice(2,6),coverNo:1,createdAt:Date.now(),kindSource:kind,sourceLabel,...info};
  state.results.unshift(result);if(kind!=="sample")saveResult(result);
  if(!state.cover)state.cover=result;
  return result;
}
let sampleTask;
async function exampleAsset(){
  const response=await fetch(embedded.subject);
  if(!response.ok)throw Error("示例图片暂时无法读取。");
  const image=await response.blob();
  const asset=await readImage(new File([image],"人物原图示例.webp",{type:image.type}));
  return {...asset,source:"封面库 assets/photo1.png"};
}
async function makeSampleResults(){
  if(!sampleTask)sampleTask=(async()=>{
    await state.restore;
    const asset=await exampleAsset();
    const basis={title:embedded.demo.main,subtitle:embedded.demo.sub,meta:{platform:"xiaohongshu",subject:embedded.demo.subject},source:"知演 V2.1 · 上新样例",rev:null};
    for(const id of defaultStyles){
      if(!state.results.some(r=>r.kindSource==="sample"&&r.style===id)){
        addResult(makeRecipe(id,asset,"3:4",basis,{sampleArt:true}),"sample","内置可编辑示例");
      }
    }
    return asset;
  })().catch(error=>{sampleTask=null;throw error;});
  return sampleTask;
}
async function ensureEditorSample(){
  try{
    await state.restore;
    if(state.tab!=="c")return;
    if(!state.results.length)await makeSampleResults();
    if(state.tab==="c"){drawCList();renderC();}
  }catch{say("示例图片加载失败。仍可导入配方或返回生成封面。");}
}
async function addSample(){
  $("load-cover-example").disabled=true;
  try{
    const asset=await makeSampleResults();
    if(!state.asset)state.asset=asset;
    if(!$("b-main").value.trim()){
      $("b-main").value=embedded.demo.main;$("b-sub").value=embedded.demo.sub;$("b-platform").value="xiaohongshu";
    }
    $("results-drawer").open=true;renderB();
    say("已载入本地排版示例。");
  }catch{say("示例图片加载失败。");}
  finally{$("load-cover-example").disabled=false;}
}
function resultLabel(item){
  const labels={sample:"可编辑示例",gpt:"GPT 生图",local:"本地排版",imported:"导入配方"};
  const label=labels[item.kindSource]||"历史封面";
  return item.edited?"已精修 · "+label:label;
}
function previewCanvas(item){
  const image=make("canvas");image.setAttribute("aria-hidden","true");paint(image,item,{small:true});return image;
}
function drawBatch(){
  $("batch-count").textContent=state.results.length+" 张";
  const grid=$("result-grid");grid.replaceChildren();
  for(const item of state.results){
    const card=make("div","","result-item");
    const button=make("button");button.type="button";button.dataset.zoom=item.resultId;
    button.setAttribute("aria-label","放大 "+item.resultId+" "+styleFor(item.style).name);
    button.append(previewCanvas(item),make("b",item.resultId+" · "+styleFor(item.style).name),make("small",resultLabel(item)));
    card.append(button);grid.append(card);
  }
  for(const [id,row] of state.failed){
    const card=make("div","","result-item error");
    const button=make("button","重试本张","link-btn");button.type="button";button.disabled=state.busy;button.dataset.retry=id;
    card.append(make("b",styleFor(row.style).name),make("small",row.error),button);grid.append(card);
  }
  if(grid.childElementCount===0)grid.append(make("p","暂无结果","help"));
}
function drawCList(){
  $("edit-empty").hidden=Boolean(state.results.length);
  $("edit-workspace").hidden=!state.results.length;
  if(!state.results.length)return;
  const platform=$("c-platform").value,style=$("c-style").value,status=$("c-status").value,term=$("c-search").value.trim().toLowerCase();
  const filtered=state.results.filter(r=>{
    const query=(r.resultId+" "+r.layers.main.text+" "+styleFor(r.style).name).toLowerCase();
    const statusOk=!status||(status==="edited"?r.edited:r.kindSource===(status==="generated"?"gpt":status));
    return statusOk&&(!style||style===r.style)&&(!platform||platform===(r.approval.meta.platform||"none"))&&query.includes(term);
  });
  $("filtered-count").textContent=filtered.length+" / "+state.results.length;
  const container=$("c-result-list");container.replaceChildren();
  for(const item of filtered){
    const button=make("button");button.type="button";button.dataset.result=item.resultId;
    button.setAttribute("aria-pressed",String(state.cover?.resultId===item.resultId));
    const details=make("span");
    details.append(make("b",item.layers.main.text||"未命名封面"),make("small",item.resultId+" · "+resultLabel(item)));
    button.append(previewCanvas(item),details);container.append(button);
  }
  if(!filtered.length)container.append(make("p","没有符合筛选条件的结果。","help"));
}
function openCover(id){
  const selected=state.results.find(item=>item.resultId===id);
  if(!selected)return;
  state.cover=selected;state.layer="main";show("c");
}
function zoom(id){
  const item=state.results.find(value=>value.resultId===id);
  state.zoomId=item?.resultId;
  $("zoom-title").textContent=item?item.resultId+" · "+styleFor(item.style).name:"上传原图";
  $("zoom-canvas").hidden=$("zoom-edit").hidden=!item;
  $("zoom-img").hidden=Boolean(item);
  if(item)paint($("zoom-canvas"),item);
  else if(state.asset)$("zoom-img").src=state.asset.image;
  else return;
  $("zoom-dialog").showModal();
}
const limitImage=12*1024*1024;
let sourceRequest=0;
async function setOriginal(file){
  if(!file)return;
  const ticket=++sourceRequest;
  try{
    if(file.size>limitImage)throw Error("原始图片需小于 12 MB。");
    const asset=await readImage(file);
    if(ticket===sourceRequest){state.asset=asset;if(state.tab==="b")renderB();}
  }catch(error){if(ticket===sourceRequest)say(error.message);}
}
function bindDrop(element,handler){
  element.addEventListener("dragover",event=>{if(event.dataTransfer.types.includes("Files")){event.preventDefault();element.dataset.drag="true";}});
  element.addEventListener("dragleave",event=>{if(!element.contains(event.relatedTarget))delete element.dataset.drag;});
  element.addEventListener("drop",event=>{event.preventDefault();delete element.dataset.drag;handler([...event.dataTransfer.files]);});
}
