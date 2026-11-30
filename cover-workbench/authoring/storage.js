let databasePromise;
const pendingWrites=new Map();
let announcedStorageError=false;
function database(){
  if(!databasePromise)databasePromise=new Promise((resolve,reject)=>{
    const request=indexedDB.open("social-cover-results-v2",1);
    request.onupgradeneeded=()=>request.result.createObjectStore("results",{keyPath:"resultId"});
    request.onsuccess=()=>resolve(request.result);
    request.onerror=()=>reject(request.error);
    request.onblocked=()=>reject(Error("数据库被占用"));
  });
  return databasePromise;
}
function storageProblem(){
  if(!announcedStorageError){
    announcedStorageError=true;
    say("浏览器未能保存本机结果，请导出想保留的封面和配方。");
  }
}
async function flushResult(item){
  const record=copy(item);
  try{
    const db=await database();
    await new Promise((resolve,reject)=>{
      const tx=db.transaction("results","readwrite");
      tx.objectStore("results").put(record);
      tx.oncomplete=resolve;
      tx.onabort=()=>reject(tx.error);
    });
  }catch{storageProblem();}
}
function saveResult(item,defer=false){
  clearTimeout(pendingWrites.get(item.resultId));
  pendingWrites.delete(item.resultId);
  if(!defer){void flushResult(item);return;}
  pendingWrites.set(item.resultId,setTimeout(()=>{
    pendingWrites.delete(item.resultId);void flushResult(item);
  },250));
}
async function restoreResults(){
  try{
    const db=await database();
    const entries=await new Promise((resolve,reject)=>{
      const request=db.transaction("results").objectStore("results").getAll();
      request.onsuccess=()=>resolve(request.result);request.onerror=()=>reject(request.error);
    });
    const seen=new Set(state.results.map(item=>item.resultId));
    const records=entries.filter(item=>!seen.has(item.resultId)&&(styleFor(item.style)||item.styleName)&&item.version==="cover-preview/2");
    if(!records.length)return;
    const readiness=await Promise.allSettled(records.map(item=>Promise.all(pictureLayers(item).map(([,layer])=>getImage(layer.asset.image).decode()))));
    const drawable=records.filter((item,index)=>readiness[index].status==="fulfilled");
    const currentIds=new Set(state.results.map(item=>item.resultId));
    state.results.push(...drawable.filter(item=>!currentIds.has(item.resultId)));
    if(!state.results.length)return;
    state.results.sort((a,b)=>b.createdAt-a.createdAt);
    state.outNo=Math.max(state.outNo,...state.results.map(item=>Number(item.resultId.match(/^C(\d+)/)?.[1])||0));
    if(!state.cover)state.cover=state.results[0];
    if(state.tab==="b")drawBatch();
    if(state.tab==="c"){drawCList();renderC();}
  }catch{storageProblem();}
}
