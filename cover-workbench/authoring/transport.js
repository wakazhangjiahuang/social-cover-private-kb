const apiUrl=name=>new URL("api/"+name,location.href);
let pendingProbe;
async function checkService(){
  if(embedded.staticPages||location.protocol==="file:"){setService({configured:false,mode:"offline"});return;}
  if(pendingProbe)return pendingProbe;
  pendingProbe=(async()=>{
    try {
      const response=await fetch(apiUrl("status"),{signal:AbortSignal.timeout(3000),cache:"no-store"});
      if(!response.ok)throw Error();
      const status=await response.json();
      const sameCatalog=status.catalog===sourceCatalog.fingerprint&&status.executionRef===execution.ref;
      setService({configured:sameCatalog&&status.configured===true,mode:sameCatalog?"server":"mismatch"});
    }catch{setService({configured:false,mode:"offline"});}
    finally{pendingProbe=null;}
  })();
  return pendingProbe;
}
function setService(next){
  state.api=next;
  const badge=$("service-badge");
  badge.classList.toggle("live",next.configured);
  badge.lastElementChild.textContent=next.configured?"GPT 服务已配置":next.mode==="mismatch"?"风格库待同步":next.mode==="server"?"GPT 待配置":"本地排版";
  updateBControls();
}
async function imageCall(params){
  const response=await fetch(apiUrl("image"),{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(params),signal:AbortSignal.timeout(240_000)});
  const result=await response.json().catch(()=>({}));
  if(!response.ok)throw Error(result.error||"生图服务响应失败（"+response.status+"）。");
  if(typeof result.image!=="string"||!result.image.startsWith("data:image/png;base64,"))throw Error("服务未返回可用图片。");
  try{await getImage(result.image).decode();}catch{throw Error("返回图像无法解码。");}
  return result;
}
async function runJobs(jobs){
  state.busy=true;updateBControls();drawBatch();$("results-drawer").open=true;
  let complete=0, failed=0;
  try{
    for(const job of jobs){
      const style=styleFor(job.style);
      $("batch-status").textContent="正在生成 "+style.name+" · "+(complete+failed+1)+"/"+jobs.length;
      try{
        await verifyProduction(job.basis);
        const generated=await imageCall({operation:"generate",style:job.style,ratio:job.ratio,image:job.asset.image,notes:job.notes,platform:job.basis.meta.platform});
        const asset={name:style.name+" · GPT 画面",source:generated.model,image:generated.image};
        addResult(generatedLayout(job,asset,false),"gpt",generated.model,{requestId:generated.requestId||null,original:{name:job.asset.name,width:job.asset.width,height:job.asset.height}});
        state.failed.delete(job.id);complete++;
      }catch(error){
        const message=error.name==="TimeoutError"?"等待超时，可手动重试本张。":error.message;
        state.failed.set(job.id,{...job,error:message});failed++;
      }
      drawBatch();
      if(state.tab==="c")drawCList();
    }
    $("batch-status").textContent=complete+" 张成功"+(failed?"，"+failed+" 张可重试。":"。");
  }finally{state.busy=false;updateBControls();drawBatch();}
}
function generationCount(){
  const raw=$("generation-count").value;
  return raw?Number(raw):state.styles.size;
}
async function generate(forceLocal){
  if(state.busy)return;
  const basis=manualBasis(), materials=copy(workspaceMaterials.items),asset=materials[0]?.asset;
  const formal=Boolean(state.production&&state.production!=="draft");
  const productionProof=formal&&$("visual-check").checked;
  if(formal){
    try{
      if(!productionProof)throw Error("先检查素材授权及画面证据。");
      await verifyProduction(basis);
    }catch(error){say(error.message);return;}
  }
  const error=formal?"":validateEvidence(basis.meta,basis.title,basis.subtitle);
  if(formal&&materials.some(x=>x.asset.source==="封面库 assets/photo1.png")){
    say("示例原图只用于草稿，请替换为本轮有授权的素材。");return;
  }
  if(!asset){say("请先上传目标图片。");$("source-empty").scrollIntoView({block:"center"});return;}
  if(!basis.title){say("请先填写主标题。");$("b-main").focus();return;}
  if(error){say(error);return;}
  if(!state.styles.size){say("请至少选择一种风格。");return;}
  const count=generationCount();
  if(count<1||count>24||!Number.isInteger(count)){$("generation-count").reportValidity();say("生成数量请填 1–24 张。");return;}
  const list=[...state.styles];
  const captured=Array.from({length:count},(_,i)=>{
    const style=list[i%list.length], placement=chosenPlacement(styleFor(style));
    return {id:newId("J"),style,asset,materials,ratio:state.ratio,basis,variant:Math.floor(i/list.length),
      placement:placement.geometry,design:{structure:placement.structure,layout:placement.layout,derivedLayout:placement.derivedLayout},
      notes:[formal?CoverDecision.chosen(basis.packet).visual:"",$("visual-notes").value.trim()].filter(Boolean).join(" / ").slice(0,320)};
  });
  await checkService();
  if(state.busy)return;
  await document.fonts.ready;
  if(state.busy)return;
  if(formal&&(formalCopyState(manualBasis())||!$("visual-check").checked||
     manualBasis().packet?.approval?.sha256!==basis.packet.approval.sha256)){say("生成前发现凭证或素材复核已变更。");return;}
  if(!formal||!state.api.configured||forceLocal||list.some(id=>findCustom(id))){
    for(const job of captured){
      addResult(generatedLayout(job,job.asset,true),"local","原图与风格排版");
    }
    $("results-drawer").open=true;
    $("batch-status").textContent="已生成 "+captured.length+(formal?" 张确认版排版。":" 张本地排版草稿。")+"点图可放大或继续精修。";
    drawBatch();
    if(state.tab==="c"){drawCList();if(state.cover)renderC();}
    return;
  }
  await runJobs(captured);
}
function applyReturned(source,next,label,layerId="graphic"){
  const current=state.results.find(item=>item.resultId===source.resultId);
  if(current!==source){say("这张封面已更换版本。请对新版本重新操作。");return;}
  const history=historyFor(source);
  history.push(copy(source));if(history.length>12)history.shift();
  const updated=copy(source);
  updated.edited=true;updated.coverNo++;delete updated.exportQA;$("editor-proof").checked=false;
  layerById(updated,layerId).asset={...next,source:label};
  replaceResult(updated);
  if(state.tab==="c"){
    drawCList();if(state.cover?.resultId===source.resultId)renderC();
  }
  $("image-dialog").close();say("已替换画面，当前文字图层保留。");
}
async function applyGPT(){
  const button=$("apply-image-edit");if(button.disabled)return;
  const payload=imageEditPayload(), {source,target}=imageSession;
  if(!payload||!source)return;
  button.disabled=true;$("image-api-note").textContent="正在调整画面…";
  try{
    const next=await imageCall(payload);
    applyReturned(source,{name:"GPT 编辑画面.png",image:next.image},next.model,target);
  }catch(error){$("image-api-note").textContent=error.message;}
  finally{button.disabled=!state.api.configured;}
}
async function manualReturn(event){
  const file=event.target.files[0];event.target.value="";
  if(!file)return;
  const {source,target}=imageSession;
  try{const asset=await readImage(file);applyReturned(source,asset,"本机回填",target);}
  catch(error){$("image-api-note").textContent=error.message;}
}
