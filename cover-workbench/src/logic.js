(function (root) {
  "use strict";
  const FORMAT = "social-cover-workbench/1";
  const RATIOS = {"3:4":[1080,1440],"4:5":[1080,1350],"1:1":[1080,1080],"9:16":[1080,1920],"16:9":[1920,1080]};
  const MEDIA_LIMIT = 7 * 1024 * 1024;
  const FIELDS = ["audience","decision","subject","friction","method","choice","criterion","observable",
    "main","sub","extra","cta","publishTitle","body","reference","bodyLocation","budgetException"];
  const levels = new Set(["draft","provided","observed","comparison"]);
  const empty = Object.fromEntries(FIELDS.map(key=>[key,""]));
  const colors = ["bg","fg","accent"];
  const TEXT_LIMIT = 6000;
  const id = value=> typeof value==="string" && /^[a-zA-Z0-9_-]{1,80}$/.test(value);
  const text = (value,max=TEXT_LIMIT)=>typeof value==="string"?value.slice(0,max):"";
  const segmenter = typeof Intl.Segmenter==="function"?new Intl.Segmenter("zh",{granularity:"grapheme"}):null;
  const graphemes=value=>segmenter?[...segmenter.segment(value)].map(x=>x.segment):Array.from(value);
  const count=value=>graphemes(value.replace(/\r?\n/g,"")).length;
  function initial() {
    return {...empty,mode:"C",surface:"主动搜索",ratio:"3:4",position:"top",fit:"contain",
      bg:"#102720",fg:"#fff6db",accent:"#ffe089",proof:"draft",assetId:"",recipeId:"",
      lockMain:false,lockSub:false,image:null,receipt:null};
  }
  function normalize(value,lib) {
    const base=initial();
    const mode=typeof value.mode==="string"&&Object.hasOwn(lib.content.routes,value.mode)?value.mode:base.mode;
    const route=lib.content.routes[mode];
    const fields=Object.fromEntries(FIELDS.map(key=>[key,text(value[key])]));
    const image=value.image;
    if(image!=null && (!image || !id(image.id) || !/^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/]+=*$/.test(image.data||"")
        || image.data.length>Math.ceil(MEDIA_LIMIT*4/3)+100))throw Error("原件格式或大小无效");
    const assetId=lib.assets.some(asset=>asset.id===value.assetId)?value.assetId:"";
    const recipeId=lib.content.recipes.some(asset=>asset.id===value.recipeId)?value.recipeId:"";
    const options=Object.fromEntries(colors.map(key=>[key,/^#[a-f0-9]{6}$/i.test(value[key])?value[key]:base[key]]));
    const receipt=value.receipt&&value.receipt.type==="native-editorial-check"&&["HOLD","FAIL","TEXT_ONLY_TRIAL","TRIAL_RANKED"].includes(value.receipt.status)
      ?{type:value.receipt.type,status:value.receipt.status,version:text(value.receipt.version,32),sha256:text(value.receipt.sha256,64)}:null;
    return {...base,...fields,...options,mode,surface:route.surfaces.includes(value.surface)?value.surface:route.surfaces[0],
      ratio:Object.hasOwn(RATIOS,value.ratio)?value.ratio:route.ratio,position:["top","left","center"].includes(value.position)?value.position:"top",
      fit:value.fit==="cover"?"cover":"contain",proof:levels.has(value.proof)?value.proof:"draft",
      assetId,recipeId,lockMain:value.lockMain===true,lockSub:value.lockSub===true,
      image:image?{id:image.id,name:text(image.name,160),data:image.data,sha256:/^[a-f0-9]{64}$/i.test(image.sha256)?image.sha256:""}:null,
      receipt};
  }
  function checks(state) {
    const issues=[];
    const add=(level,label)=>issues.push({level,label});
    for(const [key,label] of [["audience","目标受众"],["decision","客户当前决定"],["main","封面主标题"],["body","内容兑现"]]){
      if(!state[key].trim())add("missing","补充"+label);
    }
    if(!state.reference.trim()||!state.bodyLocation.trim())add("watch","填写证据来源及封面承诺的兑现位置");
    const main=state.main.replace(/[\p{P}\p{Z}\s]/gu,"");
    const sub=state.sub.replace(/[\p{P}\p{Z}\s]/gu,"");
    if(main&&sub&&(main===sub||(sub.length>=4&&main.includes(sub))))add("watch","副标题内容已在主标题出现，核对是否补充了新信息");
    if(/^([ABC])$/.test(state.mode) && (count(state.main)>12||count(state.sub)>18)) {
      add("watch",state.budgetException.trim()?"已有超长保留理由，仍需核对实机裁切":"超出 12／18 工作室默认预算，可缩短或填写保留理由");
    }
    const claim=[state.main,state.sub,state.extra].join(" ");
    if(/\d+\s*[%％]|翻倍|暴涨|保证|必爆|入账|成交\d|第一名|稳赚/.test(claim)&&state.proof!=="comparison"){
      add("watch","出现数字收益、交易或保证表述，请核对适用范围及可复查的原始记录");
    }
    if(state.proof==="draft")add("watch","当前为原稿或演练。界面、结果和效果仍待实际取证");
    if(state.proof==="comparison"&&!state.reference.trim())add("watch","已选择对照结果，补来源、时段、条件与分母");
    return issues;
  }
  function candidates(state,lib) {
    return lib.content.recipes.map(recipe=>{
      const gaps=recipe.requires.filter(key=>!state[key].trim());
      if(recipe.level==="有原件"&&(!state.reference.trim()||!["observed","comparison"].includes(state.proof)))gaps.push("proof");
      const render=value=>value.replace(/\{\{(\w+)\}\}/g,(_,key)=>state[key].trim());
      return {...recipe,gaps,context:gaps.length?"":render(recipe.context||""),title:gaps.length?"":render(recipe.main),subtitle:gaps.length?"":render(recipe.subtitle)};
    });
  }
  function prompt(state,lib) {
    const route=lib.content.routes[state.mode];
    const [width,height]=RATIOS[state.ratio];
    const recipe=lib.content.recipes.find(card=>card.id===state.recipeId);
    const lines=[
      "任务｜仅优化该封面的主副标题与布局，先核查标题承诺，再输出单张封面。",
      "平台与入口："+route.name+" / "+state.surface,
      recipe?"选用的表达入口："+recipe.name+"｜"+recipe.promise+"｜参考 "+recipe.refs.join("、"):"",
      "目标受众："+(state.audience||"待补"),"客户决定："+(state.decision||"待补"),
      "主标题："+(state.main||"待补")+(state.lockMain?"（逐字锁定）":""),
      "副标题："+(state.sub||"留空")+(state.lockSub?"（逐字锁定）":""),
      state.extra?"补充文案："+state.extra:"",state.cta?"封面 CTA："+state.cta:"",
      state.publishTitle?"发布标题单列："+state.publishTitle:"",
      "承诺兑现："+(state.body||"待补")+"｜位置："+(state.bodyLocation||"待补"),
      "证据状态："+({draft:"原稿／待演示",provided:"用户提供／待核",observed:"可观察演示",comparison:"可复算对照"})[state.proof]+"｜来源："+(state.reference||"待补"),
      state.image?"随包原件："+state.image.name+"。仅按原件可见范围使用。":"未附背景原件，当前预览为排版草稿。",
      "输出：独立 PNG "+width+"×"+height+"（"+state.ratio+"，工作画布）。上线前在实际发布器核对裁切和规格。",
    ];
    return lines.filter(Boolean).join("\n");
  }
  function packet(state,lib,packetId) {
    const draft=normalize(state,lib);
    const recipe=lib.content.recipes.find(item=>item.id===draft.recipeId);
    const asset=lib.assets.find(item=>item.id===draft.assetId);
    const references=[...new Set([...(recipe?.refs||[]),...(asset?.id===lib.content.demo.id?lib.content.demo.refs:[])])];
    return {format:FORMAT,direction:"workbench-request",id:packetId,version:lib.content.version,
      draft,knowledgeRefs:lib.content.sources.filter(entry=>references.includes(entry.id)),assetSource:asset?.source||null,assetRefs:[draft.assetId,draft.recipeId].filter(Boolean),prompt:prompt(draft,lib)};
  }
  function parse(value,lib) {
    if(!value||value.format!==FORMAT||!["workbench-request","skill-result"].includes(value.direction)
        || !id(value.id)|| !value.draft || Array.isArray(value.draft))throw Error("交接包版本或结构无效");
    if(value.draft.assetId&&!lib.assets.some(x=>x.id===value.draft.assetId))throw Error("该包的参考资产 ID 未登记");
    if(value.draft.recipeId&&!lib.content.recipes.some(x=>x.id===value.draft.recipeId))throw Error("该包的表达模板 ID 未登记");
    return {...value,draft:normalize(value.draft,lib)};
  }
  root.CoverLogic={FORMAT,RATIOS,MEDIA_LIMIT,FIELDS,count,graphemes,initial,normalize,checks,candidates,prompt,packet,parse};
  if(typeof module!=="undefined")module.exports=root.CoverLogic;
})(globalThis);
