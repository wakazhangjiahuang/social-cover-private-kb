const libraryStorage="social-cover/asset-folders/1";
const modes={
  styles:["视觉风格",configs],structures:["信息结构",embedded.decision.structures],
  layouts:["构图实例",embedded.decision.layouts]
};
const libraryState={tab:"styles",folder:"",task:null,structure:null,layout:null,custom:[],folders:[]};
try{
  const local=JSON.parse(localStorage.getItem(libraryStorage)||"{}");
  libraryState.folders=Array.isArray(local.folders)?local.folders:[];
  libraryState.custom=Array.isArray(local.custom)?local.custom:[];
}catch{}
function storeLibrary(){
  try{localStorage.setItem(libraryStorage,JSON.stringify({folders:libraryState.folders,custom:libraryState.custom}));return true;}
  catch{say("浏览器存储空间不足，本次设置未保存。");return false;}
}
function findCustom(id){return libraryState.custom.find(item=>item.id===id);}
function libraryAsset(type,id){return type==="styles"?styleFor(id):modes[type]?.[1].find(row=>row.id===id);}
function fillTags(){
  const filter=$("style-filter"), previous=filter.value;
  const tags=[...new Set([...configs,...libraryState.custom].flatMap(row=>row.tags))];
  filter.replaceChildren(new Option("全部标签",""),...tags.map(tag=>new Option(tag,tag)));
  filter.value=tags.includes(previous)?previous:"";
}
function showLibrary(){
  const mode=libraryState.tab, term=$("style-search").value.trim().toLowerCase();
  $("style-tag-field").hidden=mode!=="styles";$("folder-actions").hidden=mode!=="favorites";
  for(const button of all("[data-library]"))button.setAttribute("aria-pressed",String(button.dataset.library===mode));
  const folder=libraryState.folders.find(row=>row.id===libraryState.folder)||libraryState.folders[0];
  if(folder)libraryState.folder=folder.id;
  let rows=[];
  if(mode==="favorites"){
    $("folder-select").replaceChildren(...libraryState.folders.map(f=>new Option(f.name,f.id)));
    $("folder-select").value=folder?.id||"";
    $("rename-folder").disabled=!folder;
    rows=(folder?.items||[]).map(({type,id})=>({type,row:libraryAsset(type,id)})).filter(item=>item.row);
  }else{
    const source=mode==="styles"?[...configs,...libraryState.custom]:modes[mode][1];
    rows=source.map(row=>({type:mode,row})).filter(({row})=>mode!=="styles"||!state.filter||row.tags.includes(state.filter));
    if(mode==="layouts"&&libraryState.structure)rows=rows.filter(({row})=>row.structures.includes(libraryState.structure));
  }
  const filtered=rows.filter(({row})=>[row.id,row.name,row.family,...(row.tags||[])].filter(Boolean).join(" ").toLowerCase().includes(term));
  $("catalog-meta").textContent=filtered.length+" / "+rows.length+" 项"+(mode==="layouts"&&libraryState.structure?" · "+libraryAsset("structures",libraryState.structure).name:"");
  const node=$("style-library");node.replaceChildren();
  for(const {row,type} of filtered){
    const card=make("article","","style-entry"),button=make("button","","style-card");
    button.type="button";button.dataset.assetType=type;button.dataset.assetId=row.id;
    button.setAttribute("aria-pressed",String(isLibrarySelected(type,row.id)));
    const preview=type==="styles"?(styleMedia[row.id]?.thumb||row.preview):row.thumb;
    if(preview){const image=make("img");image.alt="";image.loading="lazy";image.src=preview;button.append(image);}
    button.append(make("strong",row.name),make("small",row.tags?.slice(1,3).join(" / ")||row.family||row.id));
    const actions=make("div","","asset-actions");
    const detail=make("button",type==="styles"?"看原件":"详情","link-btn");
    detail.type="button";detail.dataset.assetDetail=type;detail.dataset.assetId=row.id;
    const favorite=make("button","收藏","link-btn");
    favorite.type="button";favorite.dataset.favorite=type;favorite.dataset.assetId=row.id;
    favorite.setAttribute("aria-label","收藏"+row.name);
    actions.append(detail,favorite);
    if(mode==="favorites"){
      const remove=make("button","移出","link-btn");remove.type="button";remove.dataset.unfavorite=type;remove.dataset.assetId=row.id;actions.append(remove);
    }
    card.append(button,actions);node.append(card);
  }
  if(!filtered.length)node.append(make("p",mode==="favorites"?"当前文件夹没有匹配的收藏。":mode==="layouts"&&libraryState.structure?"此结构暂无构图实例。可清除结构或继续按风格排版。":"没有匹配项。","help"));
  const structure=libraryAsset("structures",libraryState.structure);
  const layout=libraryAsset("layouts",libraryState.layout);
  $("layout-selection").textContent=[structure?"结构："+structure.name:"",layout?"构图："+layout.name:""].filter(Boolean).join(" · ")||"由所选风格确定构图";
}
function isLibrarySelected(type,id){
  if(type==="styles")return state.styles.has(id);
  return (type==="structures"?libraryState.structure:libraryState.layout)===id;
}
function selectLibrary(type,id){
  if(type==="styles"){
    if(state.styles.has(id))state.styles.delete(id);else state.styles.add(id);
  }else if(type==="structures"){
    libraryState.structure=libraryState.structure===id?null:id;
    const layout=libraryAsset("layouts",libraryState.layout);
    if(libraryState.structure&&layout&&!layout.structures.includes(libraryState.structure))libraryState.layout=null;
  }else{
    libraryState.layout=libraryState.layout===id?null:id;
  }
  showLibrary();updateBControls();
}
let detailTarget;
function showLibraryDetail(type,id){
  const item=libraryAsset(type,id);
  if(type==="styles"&&!item.preview){openStyle(id);return;}
  detailTarget={type,id};
  $("catalog-title").textContent=item.name;
  const image=$("catalog-image");
  const preview=typeof item.image==="string"?item.image:item.preview;
  image.hidden=!preview;
  if(preview)image.src=preview;else image.removeAttribute("src");
  $("catalog-detail").textContent=item.purpose||item.family||"自定义参考图";
  $("catalog-limit").textContent=item.layout||(type==="layouts"?"结构 "+item.structures.join(" / ")+" · 选用后借鉴原实例的文字区布局，保留主素材。":"保存到当前浏览器。排版使用你选择的文字区和配色。");
  $("use-catalog").textContent=isLibrarySelected(type,id)?"取消选用":"选用";
  $("catalog-dialog").showModal();
}
function favoriteDialog(action,type,id){
  const select=$("favorite-folder");
  select.replaceChildren(new Option("新建文件夹",""),...libraryState.folders.map(f=>new Option(f.name,f.id)));
  select.value=action==="new"?"":libraryState.folder;
  select.disabled=action!=="add";
  $("folder-name").value=action==="rename"?libraryState.folders.find(f=>f.id===libraryState.folder)?.name||"":"";
  $("favorite-title").textContent=action==="add"?"保存收藏":action==="rename"?"重命名文件夹":"新建收藏夹";
  libraryState.task={action,type,id};
  $("favorite-dialog").showModal();
}
function saveFavorite(event){
  event.preventDefault();
  const task=libraryState.task, name=$("folder-name").value.trim();
  const targetId=task.action==="rename"?libraryState.folder:$("favorite-folder").value;
  const original=copy(libraryState.folders);
  let folder=libraryState.folders.find(row=>row.id===targetId);
  if(!folder){
    if(!name){say("请输入文件夹名称。");return;}
    folder={id:newId("F"),name,items:[]};libraryState.folders.push(folder);
  }else if(task.action==="rename"){
    if(!name){say("请输入新名称。");return;}
    folder.name=name;
  }
  if(task.action==="add"&&!folder.items.some(row=>row.type===task.type&&row.id===task.id))folder.items.push({type:task.type,id:task.id});
  if(!storeLibrary()){libraryState.folders=original;return;}
  libraryState.folder=folder.id;$("favorite-dialog").close();showLibrary();say("已保存到「"+folder.name+"」。");
}
async function saveCustomStyle(event){
  event.preventDefault();
  const data=new FormData(event.target), name=String(data.get("name")||"").trim(), tag=String(data.get("tag")||"").trim();
  if(!name)return;
  if(libraryState.custom.length>=24){say("浏览器风格库最多可保存 24 款个人风格。");return;}
  const button=event.submitter;button.disabled=true;
  try{
    const resource=await readImage(data.get("photo")),reference=getImage(resource.image);
    const canvas=make("canvas"), rate=Math.min(1,440/Math.max(reference.naturalWidth,reference.naturalHeight));
    canvas.width=Math.round(reference.naturalWidth*rate);canvas.height=Math.round(reference.naturalHeight*rate);
    canvas.getContext("2d").drawImage(reference,0,0,canvas.width,canvas.height);
    const id=newId("MY"), layout=data.get("layout");
    const item={id,name,tags:["自定义",tag].filter(Boolean),preview:canvas.toDataURL("image/webp",.82),...placements[layout],
      palette:[data.get("bg"),data.get("accent"),data.get("fg"),data.get("fg")]};
    libraryState.custom.push(item);
    if(!storeLibrary()){libraryState.custom.pop();return;}
    state.styles.add(id);libraryState.tab="styles";$("style-search").value="";state.filter="";fillTags();$("style-filter").value="";
    addStyleFilter(item);showLibrary();updateBControls();event.target.reset();$("custom-style-dialog").close();
  }catch(error){say(error.message);}
  finally{button.disabled=false;}
}
function addStyleFilter(item){$("c-style").append(new Option(item.name,item.id));}
function bindLibrary(){
  fillTags();
  for(const item of libraryState.custom)addStyleFilter(item);
  $("style-search").addEventListener("input",showLibrary);
  $("style-filter").addEventListener("change",event=>{state.filter=event.target.value;showLibrary();});
  $("library-tabs").addEventListener("click",event=>{
    const mode=event.target.closest("[data-library]")?.dataset.library;
    if(!mode)return;
    libraryState.tab=mode;$("style-search").value="";showLibrary();
  });
  $("style-library").addEventListener("click",event=>{
    const d=event.target.closest("button")?.dataset;if(!d)return;
    if(d.assetType)selectLibrary(d.assetType,d.assetId);
    if(d.assetDetail)showLibraryDetail(d.assetDetail,d.assetId);
    if(d.favorite)favoriteDialog("add",d.favorite,d.assetId);
    if(d.unfavorite){
      const folder=libraryState.folders.find(f=>f.id===libraryState.folder);
      const previous=folder.items;
      folder.items=previous.filter(row=>row.type!==d.unfavorite||row.id!==d.assetId);
      if(!storeLibrary())folder.items=previous;
      showLibrary();
    }
  });
  $("style-detail-select").addEventListener("click",()=>{selectLibrary("styles",currentStyle);$("style-detail-select").textContent=state.styles.has(currentStyle)?"取消选用":"选用风格";});
  $("style-dialog").addEventListener("close",()=>$("style-detail-image").removeAttribute("src"));
  $("use-catalog").addEventListener("click",()=>{selectLibrary(detailTarget.type,detailTarget.id);$("catalog-dialog").close();});
  $("folder-select").addEventListener("change",event=>{libraryState.folder=event.target.value;showLibrary();});
  $("new-folder").addEventListener("click",()=>favoriteDialog("new"));
  $("rename-folder").addEventListener("click",()=>favoriteDialog("rename"));
  $("favorite-form").addEventListener("submit",saveFavorite);
  $("new-style").addEventListener("click",()=>$("custom-style-dialog").showModal());
  $("custom-style-form").addEventListener("submit",saveCustomStyle);
}
const placementByFamily={A:"top",B:"left",C:"top",D:"bottom",E:"left",F:"top",G:"bottom",H:"left"};
function chosenPlacement(style){
  const layout=libraryAsset("layouts",libraryState.layout);
  const matching=layout||embedded.decision.layouts.find(row=>row.structures.includes(libraryState.structure));
  return {
    geometry:matching?placementForLayout(matching):style,
    structure:libraryState.structure,layout:libraryState.layout,derivedLayout:matching?.id||null
  };
}

function placementForLayout(item){
  const base=/下题|下方文字|底部标题/.test(item.name)?"bottom":/左字|左文|右侧主体|右图/.test(item.name)?"left":placementByFamily[item.geometry];
  const geometry=placements[base];
  if(/右题|右文|右字/.test(item.name)){
    const [,,w,s]=placements.left.main, [,,sw,ss]=placements.left.sub;
    return {...placements.left,main:[48,16,w-3,s],sub:[48,48,sw-2,ss],image:[0,32,48]};
  }
  return geometry;
}
