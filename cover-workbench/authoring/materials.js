const workspaceMaterials={items:[],selected:-1,drag:null,loading:false};
const mediaCanvas=$("b-media-canvas");
function activeMaterial(){return workspaceMaterials.items[workspaceMaterials.selected];}
function setMaterial(index){
  workspaceMaterials.selected=index;
  state.asset=activeMaterial()?.asset||null;
}
function seedMaterial(asset){
  if(workspaceMaterials.items.length)return;
  workspaceMaterials.items.push({asset,x:15,y:22,width:70,manual:false});
  setMaterial(0);
}
async function loadMaterials(files){
  if(workspaceMaterials.loading)return;
  workspaceMaterials.loading=true;updateBControls();
  $("visual-check").checked=false;
  const original=workspaceMaterials.items.length;
  const failures=[];
  let total=workspaceMaterials.items.reduce((sum,item)=>sum+item.asset.image.length,0);
  try{
    for(const file of files){
      if(workspaceMaterials.items.length>=6){failures.push("最多使用 6 张图片");break;}
      try{
        const asset=await readImage(file);
        if(total+asset.image.length>18_000_000){failures.push(file.name+" 超过配方体积限制");continue;}
        total+=asset.image.length;
        const i=workspaceMaterials.items.length;
        workspaceMaterials.items.push({asset,x:i?48-5*i:15,y:i?19+12*i:22,width:i?Math.max(22,51-5*i):70,manual:false});
      }catch(error){failures.push(file.name+"："+error.message);}
    }
    if(workspaceMaterials.items.length>original)setMaterial(workspaceMaterials.items.length-1);
    renderB();
    if(failures.length)say(failures.join("；"));
  }finally{workspaceMaterials.loading=false;updateBControls();}
}
function paintMedia(){
  const [w,h]=sizes[state.ratio];mediaCanvas.width=w;mediaCanvas.height=h;
  const ctx=mediaCanvas.getContext("2d");
  workspaceMaterials.items.forEach((entry,index)=>{
    const box=pictureBox(entry,w,h,false);
    if(!box)return;
    ctx.drawImage(box.img,box.left,box.top,box.right-box.left,box.bottom-box.top);
    if(index===workspaceMaterials.selected){
      ctx.save();ctx.strokeStyle="#3478ed";ctx.lineWidth=Math.max(5,w*.003);
      ctx.strokeRect(box.left,box.top,box.right-box.left,box.bottom-box.top);ctx.restore();
    }
  });
}
function renderMaterials(){
  const items=workspaceMaterials.items,entry=activeMaterial(),index=workspaceMaterials.selected;
  mediaCanvas.hidden=!items.length;$("source-empty").hidden=Boolean(items.length);
  $("media-controls").hidden=!items.length;$("clear-source").hidden=$("zoom-source").hidden=!entry;
  $("asset-name").textContent=entry?entry.asset.name:"尚未上传";
  $("image-dims").textContent=items.length?items.length+" 张素材 · "+state.ratio:"";
  const list=$("media-list");list.replaceChildren();
  items.forEach((item,i)=>{
    const button=make("button",(i+1)+" · "+item.asset.name,"quiet");
    button.type="button";button.dataset.mediaIndex=i;button.setAttribute("aria-pressed",String(i===index));list.append(button);
  });
  $("back-layer").disabled=index<=0;
  $("front-layer").disabled=index<0||index>=items.length-1;
  if(entry){$("media-scale").value=entry.width;paintMedia();}
}
function moveMaterial(step){
  const items=workspaceMaterials.items,index=workspaceMaterials.selected,target=index+step;
  if(index<0||target<0||target>=items.length)return;
  for(const item of items)item.manual=true;
  [items[index],items[target]]=[items[target],items[index]];
  setMaterial(target);renderMaterials();
}
function bindMaterials(){
  for(const id of ["upload-b","upload-replace"]){
    $(id).addEventListener("change",event=>{void loadMaterials([...event.target.files]);event.target.value="";});
  }
  bindDrop($("source-drop"),files=>void loadMaterials(files));
  $("media-list").addEventListener("click",event=>{
    const index=event.target.closest("[data-media-index]")?.dataset.mediaIndex;
    if(index!==undefined){setMaterial(Number(index));renderMaterials();}
  });
  $("clear-source").addEventListener("click",()=>{
    const index=workspaceMaterials.selected;
    if(index<0)return;
    $("visual-check").checked=false;
    workspaceMaterials.items.splice(index,1);setMaterial(Math.min(index,workspaceMaterials.items.length-1));renderMaterials();updateBControls();
  });
  $("back-layer").addEventListener("click",()=>moveMaterial(-1));
  $("front-layer").addEventListener("click",()=>moveMaterial(1));
  $("media-scale").addEventListener("input",event=>{
    const current=activeMaterial();if(!current)return;
    current.width=Number(event.target.value);current.manual=true;paintMedia();
  });
  mediaCanvas.addEventListener("pointerdown",event=>{
    const rect=mediaCanvas.getBoundingClientRect(),w=mediaCanvas.width,h=mediaCanvas.height;
    const x=(event.clientX-rect.left)/rect.width*w,y=(event.clientY-rect.top)/rect.height*h;
    const index=workspaceMaterials.items.findLastIndex(item=>{
      const b=pictureBox(item,w,h,false);
      return b&&x>=b.left&&x<=b.right&&y>=b.top&&y<=b.bottom;
    });
    if(index<0)return;
    setMaterial(index);renderMaterials();
    const item=activeMaterial();
    workspaceMaterials.drag={pointer:event.pointerId,item,x:item.x,y:item.y,cx:event.clientX,cy:event.clientY,w:rect.width,h:rect.height};
    mediaCanvas.setPointerCapture(event.pointerId);
  });
  mediaCanvas.addEventListener("pointermove",event=>{
    const drag=workspaceMaterials.drag;if(!drag||drag.pointer!==event.pointerId)return;
    drag.item.x=clamp(drag.x+100*(event.clientX-drag.cx)/drag.w,-75,95);
    drag.item.y=clamp(drag.y+100*(event.clientY-drag.cy)/drag.h,-75,95);
    drag.item.manual=true;paintMedia();
  });
  for(const name of ["pointerup","pointercancel","lostpointercapture"])mediaCanvas.addEventListener(name,()=>workspaceMaterials.drag=null);
}
function pictureBox(layer,w,h,bleed){
  const img=getImage(layer.asset.image);
  if(!img.complete||!img.naturalWidth)return null;
  const scale=bleed?Math.max(w/img.naturalWidth,h/img.naturalHeight):w/img.naturalWidth;
  const width=scale*img.naturalWidth*layer.width/100,height=scale*img.naturalHeight*layer.width/100;
  const left=w*layer.x/100+(bleed?(w-width)/2:0),top=h*layer.y/100+(bleed?(h-height)/2:0);
  return {img,left,top,right:left+width,bottom:top+height};
}
function pictureLayers(recipe){
  return [["graphic",recipe.layers.graphic],...(recipe.layers.media||[]).map((item,i)=>["media:"+i,item])];
}
function layerById(recipe,id){
  return id.startsWith("media:")?recipe.layers.media?.[Number(id.slice(6))]:recipe.layers[id];
}
function isMedia(id){return id==="graphic"||id.startsWith("media:");}
function renderEditorMaterials(){
  const strip=$("editor-media");strip.replaceChildren();
  const images=pictureLayers(state.cover);
  strip.hidden=images.length<2;
  for(const [id,image] of images){
    const button=make("button",image.asset.name,"quiet");button.dataset.mediaLayer=id;button.type="button";
    button.setAttribute("aria-pressed",String(id===state.layer));strip.append(button);
  }
}
function generatedLayout(job,asset,isLocal){
  const draft=makeRecipe(job.style,asset,job.ratio,job.basis,{sampleArt:isLocal,placement:job.placement});
  draft.design=job.design;
  if(isLocal){
    const [primary,...others]=job.materials;
    if(primary.manual)Object.assign(draft.layers.graphic,{x:primary.x,y:primary.y,width:primary.width});
    else if(job.variant)draft.layers.graphic.x=clamp(draft.layers.graphic.x+(job.variant%2?1:-1)*Math.min(16,4*job.variant),-75,95);
    if(others.length)draft.layers.media=others.map(({asset,x,y,width})=>({asset,x,y,width}));
  } else if(job.materials.length>1){
    draft.layers.media=job.materials.slice(1).map(({asset,x,y,width})=>({asset,x,y,width}));
  }
  return draft;
}
