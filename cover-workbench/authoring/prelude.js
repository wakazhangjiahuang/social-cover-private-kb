"use strict";
const $ = id => document.getElementById(id);
const all = (query, root = document) => [...root.querySelectorAll(query)];
const make = (tag, value, className) => {
  const node = document.createElement(tag);
  if (value) node.textContent = value;
  if (className) node.className = className;
  return node;
};
const copy = value => structuredClone(value);
const clamp = (value, low, high) => Math.min(Math.max(value, low), high);
const configs = [
  {id:"A01", name:"上题下人物", tag:"知识", kind:"arch", palette:["#e9eee4","#acc5a9","#182f25","#284535"], main:[8,13,84,10.1], sub:[8,37,84,4.1], image:[21,46,66]},
  {id:"B01", name:"左文右人物", tag:"决策", kind:"split", palette:["#f4e9da","#d7a370","#30271d","#504130"], main:[7,18,54,9.0], sub:[7,50,50,3.85], image:[41,38,59]},
  {id:"C05", name:"圆窗围合", tag:"知识", kind:"round", palette:["#233a32","#97ae8d","#ffffff","#f0f6ec"], main:[8,11,84,9.7], sub:[8,34,84,4.0], image:[19,47,66]},
  {id:"A07", name:"顶部栏目下大图", tag:"决策", kind:"card", palette:["#f4e8df","#c68878","#4c2e2b","#533a32"], main:[8,11,84,9.3], sub:[8,34,84,4.1], image:[19,48,65]}
];
const sizes = {"3:4":[1080,1440],"4:5":[1080,1350],"1:1":[1080,1080],"9:16":[1080,1920]};
const legacyStyles=configs.splice(0);
const placements={
  top:{kind:"arch",main:[8,13,84,9.2],sub:[8,33,84,3.9],image:[17,44,69]},
  left:{kind:"split",main:[7,16,49,8.8],sub:[7,48,47,3.7],image:[43,32,56]},
  bottom:{kind:"bottom",main:[8,63,84,9.2],sub:[8,83,84,3.8],image:[18,3,63]}
};
const creamColour=hex=>{
  const rgb=hex.slice(1).match(/../g).map(ch=>parseInt(ch,16)/255);
  return rgb[0]*.2126+rgb[1]*.7152+rgb[2]*.0722>.52?"#1e2430":"#f9fbf7";
};
for(const row of sourceCatalog.entries){
  const {bg,fg,accent,layout}=row.metadata;
  const contrast=creamColour(bg);
  const fallbackText=layout==="top"&&row.id==="background-big-text"?contrast:fg;
  configs.push({...row,...placements[layout],referenceImage:row.image,palette:[bg,accent,fallbackText,fallbackText]});
}
