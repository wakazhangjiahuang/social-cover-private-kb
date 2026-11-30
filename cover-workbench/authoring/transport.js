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
      const sameCatalog=status.catalog===sourceCatalog.fingerprint;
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
        const generated=await imageCall({operation:"generate",style:job.style,ratio:job.ratio,image:job.asset.image,notes:job.notes,platform:job.basis.meta.platform});
        const asset={name:style.name+" · GPT 画面",source:generated.model,image:generated.image};
        addResult(makeRecipe(style.id,asset,job.ratio,job.basis),"gpt",generated.model,{requestId:generated.requestId||null,original:{name:job.asset.name,width:job.asset.width,height:job.asset.height}});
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
async function generate(forceLocal){
  if(state.busy)return;
  const basis=manualBasis(), asset=state.asset;
  const error=validateEvidence(basis.meta,basis.title,basis.subtitle);
  if(!asset){say("请先上传目标图片。");$("source-empty").scrollIntoView({block:"center"});return;}
  if(!basis.title){say("请先填写主标题。");$("b-main").focus();return;}
  if(error){say(error);return;}
  if(!state.styles.size){say("请至少选择一种风格。");return;}
  const captured=[...state.styles].map(style=>({id:newId("J"),style,asset,ratio:state.ratio,basis,notes:$("visual-notes").value.trim()}));
  await checkService();
  if(state.busy)return;
  await document.fonts.ready;
  if(state.busy)return;
  if(!state.api.configured||forceLocal){
    for(const job of captured){
      addResult(makeRecipe(job.style,job.asset,job.ratio,job.basis,{sampleArt:true}),"local","原图与风格排版");
    }
    $("results-drawer").open=true;
    $("batch-status").textContent="已生成 "+captured.length+" 张本地排版草稿。点图可放大或继续精修。";
    drawBatch();
    if(state.tab==="c"){drawCList();if(state.cover)renderC();}
    return;
  }
  await runJobs(captured);
}
function applyReturned(source,next,label){
  const current=state.results.find(item=>item.resultId===source.resultId);
  if(current!==source){say("这张封面已更换版本。请对新版本重新操作。");return;}
  const history=historyFor(source);
  history.push(copy(source));if(history.length>12)history.shift();
  replaceResult({...source,edited:true,coverNo:source.coverNo+1,
    layers:{...source.layers,graphic:{...source.layers.graphic,asset:{...next,source:label}}}});
  if(state.tab==="c"){
    drawCList();if(state.cover?.resultId===source.resultId)renderC();
  }
  $("image-dialog").close();say("已替换画面，当前文字图层保留。");
}
async function applyGPT(){
  const notes=$("image-instruction").value.trim(),source=state.cover;
  if(!notes){$("image-instruction").focus();return;}
  const button=$("apply-image-edit");
  if(!source||button.disabled)return;
  button.disabled=true;$("image-api-note").textContent="正在调整画面…";
  try{
    const next=await imageCall({operation:"revise",style:source.style,ratio:source.ratio,image:source.layers.graphic.asset.image,notes});
    applyReturned(source,{name:"GPT 编辑画面",image:next.image},next.model);
  }catch(error){$("image-api-note").textContent=error.message;}
  finally{button.disabled=!state.api.configured;}
}
async function manualReturn(event){
  const file=event.target.files[0];event.target.value="";
  if(!file)return;
  const source=state.cover;
  try{const asset=await readImage(file);applyReturned(source,asset,"本机回填");}
  catch(error){$("image-api-note").textContent=error.message;}
}
