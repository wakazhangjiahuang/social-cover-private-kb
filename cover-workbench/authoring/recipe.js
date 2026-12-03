const colorPattern=/^#[a-f0-9]{6}$/i;
const imagePattern=/^data:image\/(?:png|jpeg|webp);base64,[A-Za-z0-9+/]+={0,2}$/;
const goodNumber=(value,min,max)=>Number.isFinite(value)&&value>=min&&value<=max;
const cleanString=(value,length)=>typeof value==="string"?value.slice(0,length):"";
function validPosition(layer,left,xMax,wide){
  return layer&&goodNumber(layer.x,left,xMax)&&goodNumber(layer.y,left,xMax)&&goodNumber(layer.width,12,wide);
}
function validText(layer,limit){
  return validPosition(layer,0,95,100)&&goodNumber(layer.size,1.5,18)&&colorPattern.test(layer.color)&&typeof layer.text==="string"&&layer.text.length<=limit;
}
async function importRecipe(event){
  const file=event.target.files[0];event.target.value="";
  if(!file)return;
  try{
    if(file.size>20*1024*1024)throw Error("配方超过 20 MB。");
    const from=JSON.parse(await file.text());
    if(from?.version!=="cover-preview/2"||!Object.hasOwn(sizes,from.ratio)||(!styleFor(from.style)&&(!/^MY-[A-Z0-9]{8}$/.test(from.style)||typeof from.styleName!=="string")))throw Error("只支持本工作台导出的配方格式。");
    const {main,sub,graphic}=from.layers||{},palette=from.palette||{};
    if(!validText(main,90)||!validText(sub,120)||!validPosition(graphic,-75,95,180)||
      !colorPattern.test(palette.base)||!colorPattern.test(palette.accent))throw Error("配方的图层位置、文字或配色无效。");
    const extras=from.layers.media??[];
    if(!Array.isArray(extras)||extras.length>5||extras.some(layer=>!validPosition(layer,-75,95,180)))throw Error("附加素材图层无效。");
    const materialData=await Promise.all([graphic,...extras].map(async layer=>{
      const image=layer.asset?.image;
      if(typeof image!=="string"||image.length>16_777_241||!imagePattern.test(image))throw Error("配方需要包含本机 PNG、JPG 或 WebP 图片。");
      const img=getImage(image);await img.decode();
      if(!img.naturalWidth||img.naturalWidth*img.naturalHeight>40_000_000)throw Error("配方图片尺寸无效。");
      return {x:layer.x,y:layer.y,width:layer.width,asset:{image,name:cleanString(layer.asset.name,160)||file.name,source:"配方随附图片"}};
    }));
    const approval=from.approval||{};
    const meta=approval.meta||{};
    const importedPlatform=Object.hasOwn(platforms,meta.platform)?meta.platform:"";
    const sourceProof=Object.hasOwn(proof,meta.proof)?meta.proof:undefined;
    const basis={title:cleanString(approval.title,90)||main.text,subtitle:cleanString(approval.subtitle,120),
      meta:{platform:importedPlatform,subject:cleanString(meta.subject,38),proof:sourceProof,
        ...Object.fromEntries(["product","goal","secondary","marketing","format","audience","method","nextAction","awareness"].map(key=>[key,cleanString(meta[key],90)])),evidenceRefs:Array.isArray(meta.evidenceRefs)?meta.evidenceRefs.filter(ref=>typeof ref==="string").slice(0,30):[],
        accountSnapshot:meta.accountSnapshot?{constraints:cleanString(meta.accountSnapshot.constraints,150)}:null},
      source:cleanString(approval.source,220)||"导入的配方"};
    if(approval.packet){
      const packet=approval.packet;
      lookupPacket(packet);
      await CoverDecision.validate(packet,execution.ref);
      if(packet.decision_status!=="approved"||packet.phase_mode==="A")throw Error("配方缺少对应的封面生产凭证。");
      const row=CoverDecision.chosen(packet);
      if(row.main!==main.text||row.sub!==sub.text||browserPlatforms[packet.platform_mode]!==importedPlatform)
        throw Error("配方文字或平台与封存记录不符。");
      await storePacket(packet);
      Object.assign(basis,{packet,rev:packet.revision,title:row.main,subtitle:row.sub});
    }
    const [primary,...others]=materialData;
    const recipe=makeRecipe(styleFor(from.style)?from.style:defaultStyles[0],primary.asset,from.ratio,basis,{sampleArt:from.fullBleed===false});
    recipe.style=from.style;recipe.styleName=cleanString(from.styleName,36)||recipe.styleName;
    if(["arch","round","split","bottom","card"].includes(from.kind))recipe.kind=from.kind;
    const shape=from.design;
    if(shape&&typeof shape==="object"){
      recipe.design={
        structure:libraryAsset("structures",shape.structure)?.id||null,
        layout:libraryAsset("layouts",shape.layout)?.id||null,
        derivedLayout:libraryAsset("layouts",shape.derivedLayout)?.id||null,
      };
    }
    recipe.palette={base:palette.base,accent:palette.accent};
    const restoreText=({text,x,y,width,size,color})=>({text,x,y,width,size,color});
    recipe.layers={main:restoreText(main),sub:restoreText(sub),graphic:primary};
    if(others.length)recipe.layers.media=others;
    const result=addResult(recipe,"imported","用户导入");
    for(const id of ["c-search","c-style","c-platform","c-status"])$(id).value="";
    openCover(result.resultId);
    say("配方已重新打开，可以继续精修。");
  }catch(error){say(error instanceof SyntaxError?"配方 JSON 无法读取。":error.message);}
}
