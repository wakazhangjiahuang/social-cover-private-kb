"use strict";

const fs = require("node:fs");
const path = require("node:path");
const {createHash} = require("node:crypto");
const D = require("./decision.cjs");

async function main() {
  const [command, filename, id] = process.argv.slice(2);
  const root = __dirname;
  const manifest = fs.readFileSync(path.join(root,"manifest.json"));
  const ref = createHash("sha256").update(manifest).digest("hex");
  const registry = JSON.parse(manifest);
  function read(name) {
    const entry=registry.entries.find(row=>row.path===name&&row.default_retrieval);
    if(!entry)throw Error("知识条目不在执行清单。");
    const file=fs.readFileSync(path.join(root,name));
    if(createHash("sha256").update(file).digest("hex")!==entry.sha256)throw Error("知识条目校验失败："+name);
    return {entry,file};
  }
  if(command==="retrieve"){
    const {entry,file}=read("domains/"+filename+".json");
    if(!D.surfaces[id]?.includes(process.argv[5]))throw Error("平台与展示入口不匹配。");
    return {knowledge_ref:ref,platform_mode:id,surface:process.argv[5],records:[
      {asset_id:registry.id,sha256:ref,source_pointer:"manifest.json",used_for:"执行入口和优先级"},
      {...entry,used_for:"客户决定、证据上限与负例",data:JSON.parse(file)}
    ]};
  }
  if(!["stamp","deck","validate","approve"].includes(command)||!filename)throw Error("用法：retrieve <domain> <platform> <surface> | stamp/validate <packet.json> | approve <packet.json> <candidate_id>");
  const packet=JSON.parse(fs.readFileSync(filename,"utf8"));
  read("domains/"+packet.domain_id+".json");
  if(command==="deck"){
    return {task_id:packet.task_id,revision:packet.revision,
      context_sha256:packet.context_sha256,board_sha256:await D.boardFingerprint(packet),
      titles:packet.candidates.map(c=>({candidate_id:c.candidate_id,main:c.main,sub:c.sub}))
        .map(c=>({c,key:Math.random()})).sort((a,b)=>a.key-b.key).map(x=>x.c),
      instruction:"先复述实际所得与副标题增量，再单独打开原件核三关及成对答案差异。"};
  }
  if(command==="stamp"){
    if(packet.decision_status!=="reviewed"||packet.approval)throw Error("只可为待审任务计算当前上下文哈希。");
    packet.knowledge_ref=ref;
    packet.context_sha256=await D.fingerprint(packet);
    for(const candidate of packet.candidates){
      if(candidate.review)throw Error("请先计算待审上下文，再填写审读记录。");
      candidate.candidate_sha256=await D.candidateFingerprint(candidate);
    }
    packet.board_sha256=await D.boardFingerprint(packet);
    return packet;
  }
  if(command==="approve")return D.approve(packet,id,"user-skill",ref);
  return D.validate(packet,ref);
}
main().then(value=>console.log(JSON.stringify(value,null,2))).catch(error=>{
  console.error(error.message);process.exitCode=1;
});
