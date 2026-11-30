const marketing=embedded.marketing;
function initPlanning(){
  for(const [id,name] of marketing.goalOptions){
    $("business-goal").append(new Option(name,id));
    $("secondary-goal").append(new Option(name,id));
  }
  for(const [id,name] of marketing.catalog.types)$("marketing-type").append(new Option(name+" · "+id,id));
  for(const [id,name] of marketing.catalog.formats)$("content-format").append(new Option(name+" · "+id,id));
  $("marketing-origin").href=marketing.source;
}
const planningRules={
  scene:{name:"使用场景",formula:"story",strategy:"S03",components:["C02","C05"]},
  problem:{name:"卡点诊断",formula:"problem-solution",strategy:"S01",components:["C02","C05"]},
  contrast:{name:"决策条件",formula:"comparison",strategy:"S15",components:["C02","C05"]},
  action:{name:"操作与收藏",formula:"steps",strategy:"S07",components:["C05"]},
  proof:{name:"证据与信任",formula:"proof-result",strategy:"S09",components:["C05","C09"]}
};
const typePriorities={
  M01:"scene",M02:"contrast",M03:"action",M04:"contrast",M05:"problem",M06:"problem",M07:"scene",M08:"scene",
  M09:"action",M10:"action",M11:"proof",M12:"scene",M13:"contrast",M14:"proof",M15:"scene",M16:"contrast"
};
function planTitleCandidates(meta,evidence){
  const topic=trimTitle(meta.subject),method=trimTitle(meta.method),offer=trimTitle(meta.product);
  const audience=meta.audience.length<=22?meta.audience:"";
  const blocker=trimTitle(meta.friction)||topic;
  const observation=trimTitle(meta.observable);
  const before=trimTitle(meta.nextAction);
  const search=["xhs","dySearch"].includes(meta.route);
  const isShare=meta.platform==="wechat";
  const goal=marketing.goalOptions.find(row=>row[0]===meta.goal)||marketing.goalOptions[0];
  const extra=marketing.goalOptions.find(row=>row[0]===meta.secondary);
  const question=/(怎么|如何|是否|哪个|哪一步|能不能|要不要|为什么|该不该)/u.test(topic);
  const potentialQuote=method.length<=34?method:topic+"：可以先做这一步";
  const mapped={
    scene:{main:offer?offer+"适合谁？":audience?audience+"遇到"+blocker:topic+"的使用场景",
      sub:method, reason:"把受众和使用场景放到封面上，适合需求尚未明确的读者。"},
    problem:{main:question?addQuestion(topic):addQuestion(topic+(search?"，先查哪一步":isShare?"，怎么判断":"，卡在哪里")),
      sub:search||!audience?method:"给"+audience+"："+method, reason:"让读者先认出正在解决的问题，从正文获得具体办法。"},
    contrast:{main:addQuestion((offer||topic)+(meta.goal==="purchase"?"，下单前先确认什么":meta.goal==="consult"?"，咨询前先核对什么":"，怎么判断适不适合")),
      sub:meta.friction?"先核对"+blocker:method, reason:"给正在比较或准备咨询的人一个条件，降低错选风险。"},
    action:{main:search?topic+"自查："+potentialQuote:potentialQuote,
      sub:before?"下一步："+before:audience?"供"+audience+"使用":"围绕"+topic+"的操作参考",reason:"把可带走的工具、清单或动作放在前面，方便复用。"}
  };
  const canProve=Boolean(evidence&&observation&&["demo","case","data"].includes(meta.proof));
  if(canProve)mapped.proof={main:"核对"+observation,sub:method,reason:"用带出处的原件建立可信度。证据只支撑已经登记的观察范围。"};
  const type=marketing.catalog.types.find(row=>row[0]===meta.marketing);
  const format=marketing.catalog.formats.find(row=>row[0]===meta.format);
  const motivation=meta.awareness==="solution"?"contrast":meta.awareness==="ready"?"action":meta.awareness==="unaware"?"scene":"problem";
  const cards=Object.entries(mapped).map(([angle,raw])=>{
    const rules=planningRules[angle], main=raw.main.slice(0,90),sub=raw.sub.slice(0,120);
    const scope=angle==="proof"&&meta.proof==="case"?"S05":rules.strategy;
    const strategy=marketing.catalog.strategies.find(row=>row[0]===scope);
    const linked=embedded.decision.formulas.find(row=>row.id===rules.formula);
    const samples=embedded.decision.patterns.filter(row=>row.angle===angle).slice(0,2);
    const typeMatch=typePriorities[type?.[0]]===angle;
    const risk=validateEvidence(meta,main,sub);
    const routeMatch=search?main.includes(topic)||main.includes(offer)&&Boolean(offer):angle==="scene"||angle==="problem"||angle==="proof";
    const benefit=(main+sub).includes(method);
    const role=(main+sub).includes(meta.audience);
    const formatMatch=!format||format[0].startsWith("F-V")?["scene","problem","proof"].includes(angle):
      format[0].startsWith("F-T")?["action","contrast","proof"].includes(angle):["scene","contrast","action"].includes(angle);
    const shortMain=Array.from(main).length<=(meta.platform==="douyin"?19:24);
    const scores=[
      ["业务目标",goal[3][0]===angle?30:goal[3].includes(angle)?25:angle===extra?.[3][0]?22:typeMatch?20:14,30,"主目标「"+goal[1]+"」"+(goal[3].includes(angle)?"与此切入一致。":"需要由副标题补足。")],
      ["受众与动机",angle===motivation?20:role?17:12,20,role?"已经点明目标受众。":angle===motivation?"符合本轮判断阶段。":"需要画面帮助目标读者认出自己。"],
      ["可带走的价值",benefit?20:angle==="contrast"&&meta.friction?16:12,20,benefit?"明确复用任务简报中的实际所得。":"需要在正文核对条件或可操作所得。"],
      ["证据与兑现",risk?0:angle==="proof"?25:canProve?21:meta.body?18:15,25,risk|| (angle==="proof"?"绑定证据 "+evidence.id+" · "+evidence.pointer:canProve?"可与登记原件对照，仍应核对表述。":"按过程或判断条件表述，待核正文承诺。")],
      ["入口与内容形式",(routeMatch?2:1)+(shortMain?2:0)+(formatMatch?1:0),5,(routeMatch?"入口表达匹配。":"需检查入口关键词。")+(format&&!formatMatch?"该内容形式需要补核前段与标题的衔接。":"")+(shortMain?"":"主标题建议在小屏复核。")]
    ];
    const score=scores.reduce((sum,row)=>sum+row[1],0);
    const check=angle==="contrast"&&!meta.friction?"补一个明确判断条件。":angle==="proof"?"发布前核对原件权限、时间、口径与字幕。":"看封面的人能否复述对象和实际所得，再回正文检查兑现。";
    return {id:angle,name:rules.name,main,sub,note:raw.reason,score,scores,risk,check,strategy,formula:linked,components:rules.components,samples,typeMatch};
  });
  cards.sort((a,b)=>Boolean(a.risk)-Boolean(b.risk)||b.score-a.score||Number(b.typeMatch)-Number(a.typeMatch));
  return {cards,goal,extra,type,format,canProve,motivation};
}
function trimTitle(text){return String(text||"").replace(/[。？！?!]+$/u,"").trim();}
function showPlanSummary(meta,plan){
  const box=$("plan-context");box.replaceChildren();
  const facts=[
    ["理解",meta.audience+" · "+(meta.product||"产品或内容未填写")+" · "+meta.subject],
    ["分析",plan.goal[1]+(plan.extra?" / 辅助 "+plan.extra[1]:"")+" · "+(plan.type?.[1]||"营销类型未指定")+" · "+(plan.format?.[1]||"内容形式未指定")],
    ["策划",plan.canProve?"已满足证据型候选的最低录入条件。":"证据型方案待核，优先给问题、条件或步骤。"],
    ["选评",plan.cards[0]?.risk?"当前暂无可确认方案。":"首选「"+plan.cards[0]?.name+"」。规则分用于同轮比较，点击表现需要发布后验证。"]
  ];
  for(const [stage,value] of facts){const line=make("p");line.append(make("strong",stage+" · "),document.createTextNode(value));box.append(line);}
  if(plan.type)box.append(make("p",plan.type[0]+" · "+plan.type[3],"help"));
  if(plan.format)box.append(make("p",plan.format[0]+" · "+plan.format[3],"help"));
}
function scoreCard(row){
  const details=make("details","","score-details");
  details.append(make("summary","为什么这样评分"));
  for(const [label,value,max,note] of row.scores){
    const line=make("p");line.append(make("strong",label+" "+value+"/"+max+" · "),document.createTextNode(note));details.append(line);
  }
  for(const item of [
    (row.strategy?row.strategy[0]+" "+row.strategy[1]+" · "+row.strategy[3]:null),
    (row.formula?"公式 "+row.formula.name+" · "+row.formula.required_condition:null),
    (row.components.length?"决策模块 "+row.components.join("、"):null),
    (row.samples.length?"库内表达参考 "+row.samples.map(s=>s.id+" "+s.category).join(" / "):null),
    "验收 · "+row.check
  ].filter(Boolean))details.append(make("p",item,"help"));
  if(row.strategy){
    const link=make("a",row.strategy[0]+" · 查原判据");link.href="./knowledge/#"+row.strategy[0];details.append(link);
  }
  return details;
}
