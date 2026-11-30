const editIntents={custom:"按描述修改",replace:"替换对象",remove:"移除对象",add:"添加元素",background:"更换背景",tone:"调整色调",extend:"扩图"};
const imageSession={picture:null,target:null,source:null,strokes:[],redo:[],drawing:null,ticket:0};
const maskCanvas=$("image-mask-canvas");
function drawStrokes(ctx,strokes,w,h,color){
  ctx.save();ctx.strokeStyle=color;ctx.fillStyle=color;ctx.lineCap="round";ctx.lineJoin="round";
  for(const stroke of strokes){
    const size=stroke.width*Math.min(w,h), [first,...following]=stroke.points;
    ctx.beginPath();ctx.arc(first[0]*w,first[1]*h,size/2,0,2*Math.PI);ctx.fill();
    ctx.beginPath();ctx.moveTo(first[0]*w,first[1]*h);ctx.lineWidth=size;
    for(const [x,y] of following)ctx.lineTo(x*w,y*h);
    ctx.stroke();
  }
  ctx.restore();
}
function paintMask(){
  const img=imageSession.picture;
  if(!img)return;
  const scale=Math.min(1,1024/Math.max(img.naturalWidth,img.naturalHeight));
  const w=Math.round(img.naturalWidth*scale),h=Math.round(img.naturalHeight*scale);
  maskCanvas.width=w;maskCanvas.height=h;
  const ctx=maskCanvas.getContext("2d");
  ctx.drawImage(img,0,0,w,h);
  ctx.save();
  ctx.globalAlpha=.58;
  drawStrokes(ctx,imageSession.strokes,w,h,"#4289ff");
  ctx.restore();
  $("mask-undo").disabled=$("mask-clear").disabled=!imageSession.strokes.length;
  $("mask-redo").disabled=!imageSession.redo.length;
}
function selectionPointer(event){
  const rect=maskCanvas.getBoundingClientRect();
  return [clamp((event.clientX-rect.left)/rect.width,0,1),clamp((event.clientY-rect.top)/rect.height,0,1)];
}
function activePictureId(){
  return isMedia(state.layer)&&layerById(state.cover,state.layer)?state.layer:"graphic";
}
async function openImageEdit(){
  const cover=state.cover;
  const ticket=++imageSession.ticket;
  const target=activePictureId();
  const picture=getImage(layerById(cover,target).asset.image);
  try{await picture.decode();}
  catch{say("这张素材未能打开。");return;}
  if(ticket!==imageSession.ticket||state.cover!==cover)return;
  Object.assign(imageSession,{picture,source:cover,target,strokes:[],redo:[],drawing:null});
  $("image-action").value="custom";$("image-ratio").value="";$("image-instruction").value="";
  $("apply-image-edit").disabled=!state.api.configured;
  $("image-api-note").textContent=state.api.configured?"服务会接收当前素材、选区和修改指令。":"当前可导出原素材与编辑请求，也可回填编辑好的图片。";
  paintMask();$("image-dialog").showModal();
}
function imageEditPayload(){
  const notes=$("image-instruction").value.trim();
  if(!notes){$("image-instruction").focus();return null;}
  const ratio=$("image-ratio").value||imageSession.source.ratio;
  const action=editIntents[$("image-action").value];
  const img=imageSession.picture;
  const dimensions=Math.min(1,1440/Math.max(img.naturalWidth,img.naturalHeight));
  const source=make("canvas");source.width=Math.round(img.naturalWidth*dimensions);source.height=Math.round(img.naturalHeight*dimensions);
  const ctx=source.getContext("2d");ctx.drawImage(img,0,0,source.width,source.height);
  const image=source.toDataURL("image/png");
  let mask;
  if(imageSession.strokes.length){
    ctx.globalCompositeOperation="source-over";ctx.fillStyle="#fff";
    ctx.fillRect(0,0,source.width,source.height);
    ctx.globalCompositeOperation="destination-out";
    drawStrokes(ctx,imageSession.strokes,source.width,source.height,"#000");
    mask=source.toDataURL("image/png");
  }
  return {operation:"revise",style:imageSession.source.style,ratio,notes:(action+"："+notes).slice(0,320),image,mask};
}
function downloadMedia(id,cover=state.cover){
  const picture=layerById(cover,id).asset;
  const filename=picture.name.replace(/\.[^.]+$/,"").replace(/[<>:"/\\|?*]/g,"_");
  download(picture.image,(filename||cover.resultId)+"."+mimeExtension(picture.image));
}
function bindImageEditing(){
  $("show-image-edit").addEventListener("click",openImageEdit);
  $("apply-image-edit").addEventListener("click",applyGPT);
  $("upload-c").addEventListener("change",manualReturn);
  $("download-layer").addEventListener("click",()=>downloadMedia(activePictureId()));
  $("download-image-source").addEventListener("click",()=>downloadMedia(imageSession.target,imageSession.source));
  $("download-image-request").addEventListener("click",()=>{
    const payload=imageEditPayload();if(!payload)return;
    download(json({version:"cover-image-edit/3",layer:imageSession.target,...payload}),imageSession.source.resultId+"-image-edit.json");
  });
  maskCanvas.addEventListener("pointerdown",event=>{
    if(event.button!==0||imageSession.drawing)return;
    const stroke={width:Number($("mask-size").value)/100,points:[selectionPointer(event)]};
    imageSession.strokes.push(stroke);imageSession.redo=[];
    imageSession.drawing={id:event.pointerId,stroke};maskCanvas.setPointerCapture(event.pointerId);
    paintMask();
  });
  maskCanvas.addEventListener("pointermove",event=>{
    const pen=imageSession.drawing;if(pen?.id!==event.pointerId)return;
    if(pen.stroke.points.length<1500){pen.stroke.points.push(selectionPointer(event));paintMask();}
  });
  for(const type of ["pointerup","pointercancel","lostpointercapture"])maskCanvas.addEventListener(type,()=>imageSession.drawing=null);
  $("mask-undo").addEventListener("click",()=>{if(imageSession.strokes.length)imageSession.redo.push(imageSession.strokes.pop());paintMask();});
  $("mask-redo").addEventListener("click",()=>{if(imageSession.redo.length)imageSession.strokes.push(imageSession.redo.pop());paintMask();});
  $("mask-clear").addEventListener("click",()=>{imageSession.strokes=[];imageSession.redo=[];paintMask();});
}
