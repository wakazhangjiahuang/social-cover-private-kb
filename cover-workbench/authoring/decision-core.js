function addQuestion(text){return text.replace(/[？?。！!]+$/u,"")+"？";}
function validateEvidence(meta, main, sub){
  const text=main+" "+sub;
  const terms=(meta.accountSnapshot?.constraints||"").split(/[,，、;；\n]/).map(x=>x.trim()).filter(Boolean);
  const banned=terms.find(word=>text.toLowerCase().includes(word.toLowerCase()));
  if(banned)return "当前标题包含账号禁用词「"+banned+"」。";
  if(/(?:翻倍|零成本|100[%％]|百分百|必涨|包过|保证(?:能|涨|降|省|成功|转化|获客))/u.test(text))return "请去掉绝对或保证式承诺。";
  if(meta.proof&&meta.proof!=="data"&&/(?:提升|降低|节省|增长|缩短|降本|增效|转化率)\s*[约近逾超]?\s*\d+(?:\.\d+)?\s*(?:[%％]|倍|小时|天)/u.test(text))return "该数据承诺需要可核原件和对应口径。";
  if((meta.proof==="none"||meta.proof==="draft") && /(?:实测|实拍|客户案例|官方数据|真实现场)/u.test(text))return "当前证据状态无法支持这类表述，请先补对应材料。";
  if(meta.proof==="data"&&/(?:[0-9]+\s*[%％]|节省\s*\d)/u.test(text)&&!meta.evidenceRefs?.length)return "数据承诺需要先录入证据摘录和原文定位。";
  return "";
}
