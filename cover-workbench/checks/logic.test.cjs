const test=require("node:test");
const assert=require("node:assert/strict");
const fs=require("node:fs");
const vm=require("node:vm");
const logic=require("../src/logic.js");
const lib=vm.runInNewContext(fs.readFileSync("_cover_site/catalog.js","utf8")+"\nCOVER_LIBRARY");
test("Source IDs, counts and media paths are traceable",()=>{
 const layouts=lib.assets.filter(x=>x.kind==="layout");
 assert.equal(layouts.length,64);
 assert.equal(lib.assets.filter(x=>x.kind==="style").length,18);
 assert.equal(lib.assets.find(x=>x.id==="A01").status,"AI 合成构图示例");
 assert.equal(lib.assets.find(x=>x.id==="XHS-AC02").source.id,"XHS-AC02");
 for(const entry of lib.assets.filter(x=>x.image))assert(fs.existsSync("_cover_site/"+entry.image.path));
});
test("Workspace budgets only apply to A–C, and graphemes include joined emoji",()=>{
 const state={...logic.initial(),main:"甲".repeat(13),sub:"乙"};
 assert.equal(logic.count("A👩‍👩‍👧‍👦\n字"),3);
 assert(logic.checks(state).some(x=>x.label.includes("12／18")));
 assert(!logic.checks({...state,mode:"D"}).some(x=>x.label.includes("12／18")));
});
test("Draft material gates the evidence-first angle",()=>{
 const demo=logic.normalize({...logic.initial(),...lib.content.demo,ratio:"3:4"},lib);
 assert.equal(logic.candidates(demo,lib).filter(x=>!x.gaps.length).length,2);
 assert.equal(logic.candidates({...demo,proof:"observed"},lib).filter(x=>!x.gaps.length).length,3);
});
test("Transfer uses current copy and locked state, rejects unknown catalog IDs",()=>{
 const state=logic.normalize({...logic.initial(),sub:"当前副标题",lockMain:true,assetId:"A01",recipeId:"ZY-CVR-CHOICE",ratio:"4:5"},lib);
 const envelope=logic.packet(state,lib,"TEST-ID");
 assert.equal(logic.parse(envelope,lib).draft.sub,"当前副标题");
 assert.match(envelope.prompt,/1080×1350/);
 assert.throws(()=>logic.parse({...envelope,draft:{...state,assetId:"OTHER"}},lib));
});

require("../../execution/v2.1/qa/semantic-negative.test.cjs");
