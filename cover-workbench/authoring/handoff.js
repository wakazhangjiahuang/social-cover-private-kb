let pendingReview;
const reviewFormat="social-cover-workbench-review/1";
const skillPlatforms={xiaohongshu:"C",douyin:"A",wechat:"B"};
function makeReviewRequest(copyInput,cover,reviewMode){
  const {title,subtitle,meta}=copyInput;
  const platform_mode=skillPlatforms[meta.platform];
  if(!title.trim()||!platform_mode||!meta.audience||!meta.subject){
    say("交接需要主标题、发布平台、受众和用户任务。请先在标题策划确认简报。");
    return;
  }
  const evidence=(copyInput.materials||[]).filter(row=>meta.evidenceRefs?.includes(row.id)&&row.pointer)
    .map(({id,name,pointer})=>({id,name,pointer}));
  const packet={format:reviewFormat,direction:"request",id:newId("REVIEW"),
    knowledge_ref:embedded.knowledgeRef,platform_mode,surface:meta.route||"",review_mode:reviewMode,
    task:{audience:meta.audience,subject:meta.subject,method:meta.method||"",product:meta.product||"",goal:meta.goal||"",
      proof:meta.proof||"none",body:meta.body||"",evidence},
    copy:{main:title,sub:subtitle},cover_id:cover?.resultId||null,cover_version:cover?.coverNo||null};
  pendingReview=packet;
  if(cover){
    cover.pendingReview=packet;
    saveResult(cover);
    $("recipe-dialog").close();
  }
  download(json(packet),packet.id+".json");
}
$("export-title-handoff").addEventListener("click",()=>{
  const meta=metaSnapshot();
  makeReviewRequest({title:$("draft-main").value.trim(),subtitle:$("draft-sub").value.trim(),meta,
    materials:briefState.files.map(({id,file,pointer})=>({id,name:file.name,pointer}))},null,"review");
});
$("export-editor-handoff").addEventListener("click",()=>{
  const cover=state.cover;
  if(!cover)return;
  makeReviewRequest({...cover.approval,title:cover.layers.main.text,subtitle:cover.layers.sub.text},cover,"review");
});
async function importReview(event){
  const file=event.target.files[0];event.target.value="";
  if(!file)return;
  try{
    if(file.size>262144)throw Error("审读结果文件过大。");
    const value=JSON.parse(await file.text());
    const cover=state.cover, request=cover?.pendingReview?.id===value.request_id?cover.pendingReview:pendingReview;
    if(!request||value.format!==reviewFormat||value.direction!=="result"||value.request_id!==request.id||
       value.knowledge_ref!==request.knowledge_ref||value.platform_mode!==request.platform_mode||
       value.reviewed?.main!==request.copy.main||value.reviewed?.sub!==request.copy.sub)throw Error("审读回传与本轮交接不匹配。");
    if(typeof value.note!=="string"||!["EDITORIAL_READY","BLOCKED","NEEDS_REVIEW"].includes(value.status))throw Error("审读回传缺少状态或说明。");
    if(!request.cover_id){
      show("a");
      $("skill-review-note").textContent=value.status+" · "+value.note.slice(0,2000);
      if(value.suggested?.main)$("skill-review-note").textContent+=" · 建议："+String(value.suggested.main).slice(0,90)+" / "+String(value.suggested.sub||"").slice(0,120);
    }else{
      if(!cover||cover.resultId!==request.cover_id||cover.coverNo!==request.cover_version||
         cover.layers.main.text!==request.copy.main||cover.layers.sub.text!==request.copy.sub)throw Error("当前封面已更换，请回到送审版本。");
      cover.skillReview={status:value.status,note:value.note.slice(0,2000),
        suggested:{main:String(value.suggested?.main||"").slice(0,90),sub:String(value.suggested?.sub||"").slice(0,120)}};
      saveResult(cover);show("c");document.querySelector(".baseline-box").open=true;
    }
    say("已载入审读意见。当前文案由你确认是否采用。");
  }catch(error){say(error instanceof SyntaxError?"审读结果格式无效。":error.message);}
}
for(const id of ["import-title-review","import-skill-result"])$(id).addEventListener("change",importReview);
