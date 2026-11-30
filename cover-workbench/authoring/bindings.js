document.addEventListener("click",event=>{
  const go=event.target.closest("[data-go]");
  if(go)show(go.dataset.go);
  const close=event.target.closest("[data-close]");
  if(close)$(close.dataset.close).close();
});
brief.addEventListener("submit",event=>{
  event.preventDefault();
  const meta=readBrief();
  if(!["audience","subject","method"].every(key=>meta[key])){
    say("请填写受众、问题与观众能带走的内容。");return;
  }
  if(meta.accountSnapshot&&meta.accountSnapshot.platform!==meta.platform){say("目标账号与入口平台不一致，请调整后再生成。");return;}
  setProposals();
  if(matchMedia("(max-width:760px)").matches)$("candidate-list").scrollIntoView({block:"start"});
});
brief.addEventListener("input",flowStatus);
$("account-select").addEventListener("change",applyAccount);
$("manage-account").addEventListener("click",accountDialog);
$("account-pick").addEventListener("change",event=>editAccount(event.target.value));
$("import-account").addEventListener("change",importAccount);
accountForm.addEventListener("submit",event=>{
  event.preventDefault();
  const profile=normalizeAccount({...Object.fromEntries(new FormData(accountForm)),id:$("account-pick").value});
  if(!profile){say("请填写账号名称。");return;}
  upsertAccount(profile);const persisted=saveAccounts();
  renderAccountSelect(profile.id);applyAccount();$("account-dialog").close();
  if(persisted)say("已保存本机档案并绑定本次任务。");
});
$("load-example").addEventListener("click",example);
$("brief-files").addEventListener("change",event=>{intake([...event.target.files]);event.target.value="";});
bindDrop($("brief-drop"),intake);
$("candidate-list").addEventListener("click",event=>{
  const item=event.target.closest("[data-index]");if(item)selectProposal(Number(item.dataset.index));
});
$("draft-main").addEventListener("input",refreshA);
$("draft-sub").addEventListener("input",refreshA);
$("confirm-copy").addEventListener("click",confirm);
$("style-search").addEventListener("input",renderStyleLibrary);
$("style-filter").addEventListener("change",event=>{state.filter=event.target.value;renderStyleLibrary();});
$("style-library").addEventListener("click",event=>{
  const button=event.target.closest("button");if(!button)return;
  if(button.dataset.style)selectStyle(button.dataset.style);
  if(button.dataset.detail)openStyle(button.dataset.detail);
});
$("style-detail-select").addEventListener("click",()=>selectStyle(currentStyle));
$("style-dialog").addEventListener("close",()=>$("style-detail-image").removeAttribute("src"));
$("ratio").addEventListener("change",event=>{state.ratio=event.target.value;});
for(const id of ["upload-b","upload-replace"]){
  $(id).addEventListener("change",event=>{setOriginal(event.target.files[0]);event.target.value="";});
}
bindDrop($("source-drop"),files=>setOriginal(files[0]));
$("clear-source").addEventListener("click",()=>{sourceRequest++;state.asset=null;renderB();});
$("zoom-source").addEventListener("click",()=>zoom());
$("zoom-edit").addEventListener("click",()=>{$("zoom-dialog").close();openCover(state.zoomId);});
$("load-cover-example").addEventListener("click",addSample);
$("use-approved").addEventListener("click",useApproved);
for(const id of ["b-main","b-sub","b-platform"])$(id).addEventListener("input",updateBControls);
$("generate-cover").addEventListener("click",()=>generate(false));
$("local-cover").addEventListener("click",()=>generate(true));
$("load-editor-sample").addEventListener("click",ensureEditorSample);
$("import-recipe").addEventListener("change",importRecipe);
$("result-grid").addEventListener("click",async event=>{
  const button=event.target.closest("button");if(!button)return;
  if(button.dataset.zoom)zoom(button.dataset.zoom);
  if(button.dataset.retry&&!state.busy&&state.api.configured){
    const job=state.failed.get(button.dataset.retry);if(job)await runJobs([job]);
  }
});
$("c-filters").addEventListener("input",drawCList);
$("c-result-list").addEventListener("click",event=>{
  const item=event.target.closest("[data-result]");if(item)openCover(item.dataset.result);
});
$("toggle-safe-c").addEventListener("click",event=>{
  state.boundaries.c=!state.boundaries.c;
  event.currentTarget.setAttribute("aria-pressed",String(state.boundaries.c));paintC();
});
$("layers").addEventListener("click",event=>{
  const item=event.target.closest("[data-layer]");if(item){state.layer=item.dataset.layer;renderC();}
});
$("undo-edit").addEventListener("click",undo);
$("fix-overlap").addEventListener("click",()=>{
  if(repairedPosition===null)return;
  remember();state.cover.layers.sub.y=repairedPosition;markEdited();saveResult(state.cover);
  renderC();drawCList();say("已移开副标题。");
});
$("show-recipe").addEventListener("click",showRecipe);
$("download-recipe").addEventListener("click",()=>download(json(recipePayload(true)),state.cover.resultId+"-v"+state.cover.coverNo+".json"));
$("export-png").addEventListener("click",savePng);
$("show-image-edit").addEventListener("click",()=>{
  $("apply-image-edit").disabled=!state.api.configured;
  $("image-api-note").textContent=state.api.configured?"将这张无字画面与修改要求提交生图服务。":"可下载无字画面和编辑指令，也可回填已修改的图片。";
  $("image-dialog").showModal();
});
$("apply-image-edit").addEventListener("click",applyGPT);
$("download-image-source").addEventListener("click",()=>{
  const src=state.cover.layers.graphic.asset.image;
  download(src,state.cover.resultId+"-subject."+mimeExtension(src));
});
$("download-image-request").addEventListener("click",()=>{
  const text=$("image-instruction").value.trim(),current=state.cover;
  if(!text){$("image-instruction").focus();return;}
  download(json({version:"cover-image-edit-preview/2",resultId:current.resultId,versionNumber:current.coverNo,
    image:current.resultId+"-subject."+mimeExtension(current.layers.graphic.asset.image),
    prompt:text+"\n保持画面比例，保留未指定的部分，输出不带文字、水印或标识的图片。"}),current.resultId+"-image-edit.json");
});
$("upload-c").addEventListener("change",manualReturn);
for(const style of [...configs,...legacyStyles])$("c-style").append(new Option(style.name,style.id));
for(const tag of [...new Set(configs.flatMap(style=>style.tags))].sort((a,b)=>a.localeCompare(b,"zh")))$("style-filter").append(new Option(tag,tag));
initBrief();prepareBrief();state.restore=restoreResults();
show(location.hash==="#editor"?"c":"a",false);
document.fonts.ready.then(()=>{
  if(state.tab==="b")drawBatch();
  if(state.tab==="c"&&state.cover){drawCList();paintC();}
});
