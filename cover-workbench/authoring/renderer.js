const images=new Map();
function getImage(src){
  if(!images.has(src)){const img=new Image();img.src=src;images.set(src,img);}
  return images.get(src);
}
function rounded(ctx,x,y,width,height,radius){
  ctx.beginPath();ctx.roundRect(x,y,width,height,radius);ctx.fill();
}
function chunks(text,ctx,width){
  const out=[];
  for(const paragraph of text.split("\n")){
    let line="";
    for(const ch of Array.from(paragraph)){
      if(line&&ctx.measureText(line+ch).width>width){out.push(line);line="";}
      line+=ch;
    }
    out.push(line);
  }
  return out;
}
function coverFont(weight,size){
  return weight+" "+size+'px "Cover Sans","Microsoft YaHei","PingFang SC","Noto Sans CJK SC",sans-serif';
}
function paintText(ctx,layer,width,height,weight){
  if(!layer.text)return null;
  const size=width*layer.size/100,x=width*layer.x/100,y=height*layer.y/100,lineSpace=size*1.16;
  ctx.font=coverFont(weight,size);
  ctx.textBaseline="top";
  ctx.fillStyle=layer.color;
  const lines=chunks(layer.text,ctx,width*layer.width/100);
  const right=x+Math.max(...lines.map(line=>ctx.measureText(line).width));
  lines.forEach((line,index)=>ctx.fillText(line,x,y+index*lineSpace));
  return {left:x,top:y,right,bottom:y+lines.length*lineSpace};
}
function paint(c,recipe,{small=false,guides=false,selected=""}={}){
  const [W,H]=sizes[recipe.ratio], w=small?240:W,h=small?Math.round(240*H/W):H;
  if(c.width!==w||c.height!==h){c.width=w;c.height=h;}
  const ctx=c.getContext("2d");
  ctx.clearRect(0,0,w,h);
  const palette=recipe.palette;
  ctx.fillStyle=palette.base;ctx.fillRect(0,0,w,h);
  ctx.fillStyle=palette.accent;
  if(!recipe.fullBleed&&recipe.kind==="arch"){rounded(ctx,w*.11,h*.445,w*.78,h*.69,w*.38);}
  if(!recipe.fullBleed&&recipe.kind==="round"){ctx.beginPath();ctx.ellipse(w*.53,h*.76,w*.37,w*.37,0,0,Math.PI*2);ctx.fill();}
  if(!recipe.fullBleed&&recipe.kind==="split"){rounded(ctx,w*.56,-h*.12,w*.54,h*1.23,w*.20);}
  if(!recipe.fullBleed&&recipe.kind==="bottom"){rounded(ctx,w*.06,h*.05,w*.88,h*.54,w*.055);}
  if(!recipe.fullBleed&&recipe.kind==="card"){rounded(ctx,w*.075,h*.459,w*.85,h*.46,w*.033);}
  if(!recipe.fullBleed){
  ctx.save();
  ctx.globalAlpha=.32;
  ctx.strokeStyle=recipe.kind==="round"?"#ffffff":"#193b2c";
  ctx.lineWidth=w*.0018;
  ctx.strokeRect(w*.046,h*.035,w*.908,h*.93);
  ctx.beginPath();
  ctx.moveTo(w*.075,h*.095);ctx.lineTo(w*.924,h*.095);
  ctx.moveTo(w*.075,h*.897);ctx.lineTo(w*.924,h*.897);
  ctx.stroke();
  ctx.restore();
  }
  const pictureBounds={};
  for(const [id,picture] of pictureLayers(recipe)){
    const bounds=pictureBox(picture,w,h,id==="graphic"&&recipe.fullBleed);
    if(!bounds)continue;
    const {img,left,top,right,bottom}=bounds;
    ctx.drawImage(img,left,top,right-left,bottom-top);
    pictureBounds[id]={left,top,right,bottom};
  }
  if(recipe.fullBleed){
    const split=recipe.kind==="split", bottom=recipe.kind==="bottom", reach=split?w*.70:h*.57;
    const wash=bottom?ctx.createLinearGradient(0,h,0,h-reach):ctx.createLinearGradient(0,0,split?reach:0,split?0:reach);
    wash.addColorStop(0,palette.base+"f2");wash.addColorStop(.69,palette.base+"d0");wash.addColorStop(1,palette.base+"00");
    ctx.fillStyle=wash;ctx.fillRect(0,0,w,h);
    const main=recipe.layers.main;
    ctx.fillStyle=palette.accent;ctx.fillRect(w*main.x/100,h*Math.max(4,main.y-4)/100,w*.065,h*.0027);
  }
  const box={
    main:paintText(ctx,recipe.layers.main,w,h,700),
    sub:paintText(ctx,recipe.layers.sub,w,h,400),
    ...pictureBounds
  };
  if(guides){
    ctx.strokeStyle=recipe.kind==="round"?"#fff":"#28684d";ctx.lineWidth=w*.002;
    ctx.setLineDash([w*.010,w*.006]);
    ctx.strokeRect(w*.045,h*.095,w*.91,h*.807);
    ctx.setLineDash([]);
  }
  if(selected&&box[selected]){
    const b=box[selected];
    ctx.lineWidth=w*.002;ctx.strokeStyle="#549378";ctx.setLineDash([w*.008,w*.004]);
    ctx.strokeRect(b.left-w*.006,b.top-w*.006,b.right-b.left+w*.012,b.bottom-b.top+w*.012);
    ctx.setLineDash([]);
  }
  return box;
}
function writeSpec(stage,ratio){
  const [w,h]=sizes[ratio];
  $("spec-"+stage).textContent=ratio+" · "+w+" × "+h;
  $("canvas-"+stage).parentElement.style.setProperty("--canvas-width",Math.min(380,Math.round(526*w/h))+"px");
}
function renderC(){
  const current=state.cover;
  if(!current)return;
  $("editor-origin").textContent=resultLabel(current);
  $("cover-version").textContent=current.resultId+" · v"+current.coverNo;
  $("inspector-title").textContent=layers[state.layer]||"画面素材";
  renderEditorMaterials();
  $("download-layer").textContent=isMedia(state.layer)?"下载当前素材":"下载主素材";
  const approval=current.approval;
  $("locked-c").textContent=approval.title+(approval.subtitle?"\n"+approval.subtitle:"");
  $("locked-c").title=approval.rev?"标题策划 · 文案 v"+approval.rev:"B 页独立文案";
  writeSpec("c",current.ratio);
  for(const button of all("#layers button"))button.setAttribute("aria-pressed",String(button.dataset.layer===state.layer||(button.dataset.layer==="graphic"&&isMedia(state.layer))));
  renderInspector();paintC();
}
let repairedPosition=null, editorLayoutBlocked=false;
function paintC(){
  const current=state.cover;
  const options={guides:state.boundaries.c,selected:state.layer};
  const boxes=paint($("canvas-c"),current,options);
  const [w,h]=sizes[current.ratio];
  const textBoxes=[boxes.main,boxes.sub].filter(Boolean);
  const outside=textBoxes.some(b=>b.left<w*.045||b.right>w*.955||b.top<h*.095||b.bottom>h*.902);
  const [a,b]=textBoxes;
  const overlap=Boolean(a&&b&&a.left<b.right&&b.left<a.right&&a.top<b.bottom&&b.top<a.bottom);
  const proposedY=overlap?Math.ceil(200*(a.bottom+h*.024)/h)/2:null;
  repairedPosition=overlap&&proposedY<=95&&proposedY/100*h+(b.bottom-b.top)<=h*.902?proposedY:null;
  $("fix-overlap").hidden=repairedPosition===null;
  const msg=$("layout-check");
  msg.textContent=outside?"文字靠近或超出排版边界":overlap?"主副标题有重叠":"文字位于排版边界内";
  msg.classList.toggle("warning",outside||overlap);
  const changed=current.layers.main.text!==current.approval.title||current.layers.sub.text!==current.approval.subtitle;
  const error=validateEvidence(current.approval.meta,current.layers.main.text,current.layers.sub.text);
  $("copy-variant").textContent=current.skillReview?current.skillReview.status+" · "+current.skillReview.note+(current.skillReview.suggested.main?" · 建议："+current.skillReview.suggested.main+" / "+current.skillReview.suggested.sub:""):error||(changed?"当前封面用了改写文案，请复核正文承诺。":"封面文字与确认版一致。");
  const formal=Boolean(current.approval.packet);
  editorLayoutBlocked=outside||overlap;
  $("editor-evidence").hidden=!formal;
  $("export-png").textContent=formal?"下载确认版 PNG":"下载草稿 PNG";
  $("export-image-qa").hidden=!current.exportQA||Boolean(formal&&formalCopyState(current.approval));
  const drift=formal&&formalCopyState({...current.approval,title:current.layers.main.text,subtitle:current.layers.sub.text});
  if(drift)$("copy-variant").textContent=drift;
  $("export-png").disabled=!current.layers.main.text.trim()||Boolean(formal?(drift||editorLayoutBlocked||!$("editor-proof").checked):error);
  $("undo-edit").disabled=!(historyFor(state.cover).length);
  $("canvas-c").classList.toggle("drag-ready",state.layer!=="palette");
}
function fieldFor(label,input,out){
  const box=make("label","","field");
  box.append(make("span",label));
  if(out){
    const row=make("span","","range-row");
    row.append(input,out); box.append(row);
  }else box.append(input);
  return box;
}
function renderInspector(){
  const id=state.layer;
  const target=id==="palette"?state.cover.palette:layerById(state.cover,id);
  const frame=$("inspector");frame.replaceChildren();
  let transaction=null;
  function control(key,label,type,min,max,step){
    const input=make(type==="textarea"?"textarea":"input");
    if(type!=="textarea") input.type=type;
    if(type==="textarea"){input.rows=3;input.maxLength=key==="text"&&id==="main"?90:120;}
    input.id="edit-"+key;
    let out=null;
    if(type==="range"){
      input.min=min;input.max=max;input.step=step;
      input.value=target[key];
      out=make("output",input.value+"%");out.htmlFor=input.id;
    }
    if(type!=="range")input.value=target[key];
    input.addEventListener("input",()=>{
      if(transaction!==key){remember();transaction=key;}
      target[key]=type==="range"?input.valueAsNumber:input.value;
      markEdited();
      if(out)out.textContent=input.value+"%";
      paintC();
    });
    input.addEventListener("change",()=>{transaction=null;saveResult(state.cover);drawCList();});
    input.addEventListener("blur",()=>transaction=null);
    frame.append(fieldFor(label,input,out));
  }
  if(id==="palette"){
    control("base","背景颜色","color");
    control("accent","装饰颜色","color");
    return;
  }
  if(isMedia(id))frame.append(make("p",target.asset.name+" · "+target.asset.source,"help"));
  if(id==="main"||id==="sub"){
    control("text",layers[id]+"文案","textarea");
    control("color","文字颜色","color");
    control("size","字号 · 占画布宽度","range",1.5,18,.1);
  }
  control("x","左右位置 X","range",isMedia(id)?-75:0,95,.5);
  control("y","上下位置 Y","range",isMedia(id)?-75:0,95,.5);
  control("width",isMedia(id)?"图片缩放":"文字框宽度","range",12,isMedia(id)?180:100,.5);
  frame.append(make("p","也可在画布上拖动当前选中图层。","help"));
}
let drag=null;
const editCanvas=$("canvas-c");
editCanvas.addEventListener("pointerdown", event=>{
  if(state.layer==="palette"||event.button!==0||!event.isPrimary)return;
  const rect=editCanvas.getBoundingClientRect();
  const layer=layerById(state.cover,state.layer);
  const boxes=paint(editCanvas,state.cover,{guides:state.boundaries.c,selected:state.layer});
  const box=boxes[state.layer];
  const x=(event.clientX-rect.left)*editCanvas.width/rect.width;
  const y=(event.clientY-rect.top)*editCanvas.height/rect.height;
  if(!box||x<box.left||x>box.right||y<box.top||y>box.bottom)return;
  editCanvas.setPointerCapture(event.pointerId);
  editCanvas.classList.add("dragging");
  drag={id:event.pointerId,layer,startX:event.clientX,startY:event.clientY,x:layer.x,y:layer.y,width:rect.width,height:rect.height,changed:false};
});
editCanvas.addEventListener("pointermove",event=>{
  if(!drag||drag.id!==event.pointerId)return;
  const dx=event.clientX-drag.startX,dy=event.clientY-drag.startY;
  if(!drag.changed&&Math.abs(dx)+Math.abs(dy)<2)return;
  if(!drag.changed){remember();drag.changed=true;}
  drag.layer.x=clamp(Math.round(2*(drag.x+100*dx/drag.width))/2,isMedia(state.layer)?-75:0,95);
  drag.layer.y=clamp(Math.round(2*(drag.y+100*dy/drag.height))/2,isMedia(state.layer)?-75:0,95);
  for (const key of ["x","y"]){
    const input=$("edit-"+key);
    input.value=drag.layer[key];
    document.querySelector('output[for="edit-'+key+'"]').textContent=input.value+"%";
  }
  markEdited();paintC();
});
function endDrag(){editCanvas.classList.remove("dragging");if(drag?.changed){saveResult(state.cover);drawCList();}drag=null;}
editCanvas.addEventListener("lostpointercapture",endDrag);
editCanvas.addEventListener("pointercancel",endDrag);
const json = value => new Blob([JSON.stringify(value,null,2)+"\n"],{type:"application/json"});
function download(blob, name){
  const uri=typeof blob==="string"?blob:URL.createObjectURL(blob);
  const link=make("a");
  link.href=uri;link.download=name;document.body.append(link);link.click();link.remove();
  if(typeof blob!=="string")setTimeout(()=>URL.revokeObjectURL(uri),1000);
}
function recipePayload(full){
  const current=copy(state.cover);
  const [width,height]=sizes[current.ratio];
  if(!full)for(const [,picture] of pictureLayers(current))picture.asset.image="（完整导出含图片字节）";
  delete current.transient;
  if(!full)delete current.pendingReview;
  return {...current,output:{width,height,format:"PNG"},positions:"percent",assetId:current.approval.meta.subject===sample.subject?embedded.demo.id:"custom-cover"};
}
function showRecipe(){
  $("recipe-display").textContent=JSON.stringify(recipePayload(false),null,2);$("recipe-dialog").showModal();
}
async function savePng(){
  const recipe=state.cover, packet=recipe.approval.packet;
  try{
    const titles={main:recipe.layers.main.text,sub:recipe.layers.sub.text};
    if(packet){
      await verifyProduction({...recipe.approval,title:titles.main,subtitle:titles.sub});
      if(! $("editor-proof").checked||editorLayoutBlocked)throw Error("先通过画面证据与排版检查。");
    }
    const off=make("canvas");paint(off,recipe);
    const blob=await new Promise(resolve=>off.toBlob(resolve,"image/png"));
    if(!blob)throw Error("PNG 导出失败，请重试。");
    const image=await createImageBitmap(blob);
    const dims=[image.width,image.height];image.close();
    if(dims[0]!==off.width||dims[1]!==off.height)throw Error("PNG 解码尺寸与配方不符。");
    if(recipe!==state.cover||titles.main!==recipe.layers.main.text||titles.sub!==recipe.layers.sub.text||
      packet&&(!$("editor-proof").checked||editorLayoutBlocked||formalCopyState(recipe.approval)))
      throw Error("导出期间封面或确认记录已改变。");
    const file=recipe.resultId+"-v"+recipe.coverNo+(packet?"":"-draft")+".png";
    const hash=Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256",await blob.arrayBuffer())),
      b=>b.toString(16).padStart(2,"0")).join("");
    recipe.exportQA={file,format:"PNG",width:dims[0],height:dims[1],sha256:hash,copy:titles,
      task_id:packet?.task_id??null,revision:packet?.revision??null,candidate_id:packet?.approval?.candidate_id??null,
      knowledge_ref:execution.ref,approval_sha256:packet?.approval?.sha256??null,
      platform_mode:packet?.platform_mode??null,surface:packet?.surface??null,
      checks:{decoded:"PASS",locked_copy:packet?"PASS":"NOT_RUN",layout:editorLayoutBlocked?"PENDING":"PASS",
        visual_review:packet?"USER_ATTESTED":"NOT_RUN",platform_preview:"NOT_RUN",performance:"NOT_RUN"}};
    if(recipe.kindSource!=="sample")saveResult(recipe);
    download(blob,file);paintC();
  }catch(error){say(error.message);}
}
$("editor-proof").addEventListener("change",paintC);
function mimeExtension(src){return src.startsWith("data:image/png")?"png":src.startsWith("data:image/webp")?"webp":"jpg";}
function readImage(file){
  return new Promise((resolve,reject)=>{
    if(!/^(image\/png|image\/jpeg|image\/webp)$/.test(file.type) || file.size>12*1024*1024){reject(new Error("请选择不超过 12 MB 的 PNG、JPG 或 WebP。"));return;}
    const reader=new FileReader();
    reader.onerror=()=>reject(new Error("图片读取失败。"));
    reader.onload=async()=>{
      try {
        const img=getImage(reader.result);
        await img.decode();
        if(img.naturalWidth*img.naturalHeight>40_000_000)throw Error("dimensions");
        resolve({name:file.name,source:"本机导入",image:reader.result,width:img.naturalWidth,height:img.naturalHeight});
      } catch {reject(new Error("文件无法解码为图片。"));}
    };
    reader.readAsDataURL(file);
  });
}
