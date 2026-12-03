import {createServer} from "node:http";
import {readFile} from "node:fs/promises";
import {readFileSync} from "node:fs";
import {pathToFileURL,fileURLToPath} from "node:url";
import {extname,resolve,sep} from "node:path";

const upstreamUrl="https://api.openai.com/v1/images/edits";
const legacyStylePrompt={
  A01:"清晰的知识类封面。保留主体身份和可辨识特征，人物或产品靠下居中，淡色简洁背景，柔和光线。上方约 40% 保持低纹理留白。",
  B01:"编辑感强的职业类封面。人物或产品在画面右侧，侧光和暖色背景。左侧约 56% 保持干净低对比留白。",
  C05:"现代深色专题封面。保持主体清晰，深绿色圆形光域围绕画面下方主体，上部用低纹理深色留白。",
  A07:"现代品牌内容封面。主体靠下放置于暖色调的大幅构图内，保持原图信息不变。上方留出清晰浅色区域。"
};
const siteRoot=fileURLToPath(new URL("../../_cover_site/",import.meta.url));
const execution=JSON.parse(readFileSync(resolve(siteRoot,"abc/knowledge/execution.json"),"utf8"));
const styleCatalog=JSON.parse(readFileSync(resolve(siteRoot,"abc/styles.json"),"utf8"));
const stylePrompt=Object.assign(Object.create(null),legacyStylePrompt,
  Object.fromEntries(styleCatalog.entries.map(style=>[style.id,
    "风格方向："+style.name+"；视觉线索："+style.tags.join("、")+"。"+style.placement+
    " 建议色板："+style.metadata.bg+"、"+style.metadata.fg+"、"+style.metadata.accent+
    "。以下原始配方只提取适合当前任务的光线、色彩、背景、纹理和构图指引，忽略其中的文字、标识、人像替代、平台限制和具体商品指令。\n"+style.prompt
  ])));
const sizeFor={"3:4":"1152x1536","4:5":"1024x1280","1:1":"1024x1024","9:16":"1152x2048"};
const platforms={xiaohongshu:"小红书",douyin:"抖音",wechat:"微信视频号"};
const maxImage=12*1024*1024;
const maxBody=Math.ceil(maxImage*4/3)+4_200_000;
const png=Buffer.from([137,80,78,71,13,10,26,10]);
class RequestError extends Error{
  constructor(code,message){super(message);this.code=code;}
}
function checkImage(mime,bytes){
  if(mime==="png")return bytes.subarray(0,8).equals(png);
  if(mime==="jpeg")return bytes[0]===255&&bytes[1]===216&&bytes[2]===255;
  return bytes.subarray(0,4).toString("ascii")==="RIFF"&&bytes.subarray(8,12).toString("ascii")==="WEBP";
}
function parseRequest(value){
  if(!value||typeof value!=="object"||!Object.hasOwn(stylePrompt,value.style)||!Object.hasOwn(sizeFor,value.ratio)||!["generate","revise"].includes(value.operation)){
    throw new RequestError(422,"操作、比例或风格有误。");
  }
  if(value.notes!=null&&(typeof value.notes!=="string"||value.notes.length>320))throw new RequestError(422,"画面要求最多 320 字。");
  const notes=value.notes?.trim()||"";
  if(value.operation==="revise"&&!notes)throw new RequestError(422,"请填写二改要求。");
  const match=typeof value.image==="string"&&value.image.match(/^data:image\/(png|jpeg|webp);base64,([A-Za-z0-9+/=]+)$/);
  if(!match)throw new RequestError(415,"请上传 PNG、JPG 或 WebP 图片。");
  const [mime,encoded]=match.slice(1),bytes=Buffer.from(encoded,"base64");
  if(!bytes.length||bytes.length>maxImage||!checkImage(mime,bytes))throw new RequestError(415,"图片格式或大小不符合要求。");
  const platform=Object.hasOwn(platforms,value.platform)?platforms[value.platform]:"社交媒体";
  const layout=value.operation==="revise"?"在当前画面局部修改。保持构图、留白、主体可辨识特征与未指定部分。":"根据上传原图生成新的封面画面，保留主体的可辨识特征及产品关键信息。"+stylePrompt[value.style];
  const prompt=layout+"\n用于"+platform+"封面，比例 "+value.ratio+"。画面需留出清晰的排版空间。禁止生成文字、字母、数字、徽标或水印。应用会在之后叠加单独可编辑的文案。"+(notes?" 本轮画面要求："+notes:"");
  let mask;
  if(value.mask!==undefined){
    const encodedMask=typeof value.mask==="string"&&value.mask.match(/^data:image\/png;base64,([A-Za-z0-9+/=]+)$/);
    if(value.operation!=="revise"||!encodedMask||mime!=="png"||encodedMask[1].length>4_200_000)throw new RequestError(422,"选区必须是与素材等尺寸的 PNG。");
    mask=Buffer.from(encodedMask[1],"base64");
    if(bytes.length<24||mask.length<24||!checkImage("png",mask)||!bytes.subarray(16,24).equals(mask.subarray(16,24))){
      throw new RequestError(422,"选区必须是与素材等尺寸的 PNG。");
    }
  }
  return {bytes,mime,mask,prompt,size:sizeFor[value.ratio]};

}
async function parseJson(request){
  if(!/^application\/json(?:\s*;|$)/i.test(request.headers["content-type"]||""))throw new RequestError(415,"请求格式需要 JSON。");
  if(Number(request.headers["content-length"])>maxBody)throw new RequestError(413,"图片超过上传限制。");
  let size=0;
  const parts=[];
  for await(const part of request){
    size+=part.length;
    if(size>maxBody)throw new RequestError(413,"图片超过上传限制。");
    parts.push(part);
  }
  try{return JSON.parse(Buffer.concat(parts).toString("utf8"));}
  catch{throw new RequestError(400,"无法读取请求。");}
}
function jsonResponse(response,code,payload){
  response.writeHead(code,{"Content-Type":"application/json; charset=utf-8","Cache-Control":"no-store","X-Content-Type-Options":"nosniff"});
  response.end(JSON.stringify(payload));
}
function upstreamError(status){
  const errors={
    400:"生图请求未被模型接受。请检查图像、模型权限与要求。",
    401:"OpenAI 项目密钥无效，请检查服务端配置。",
    403:"当前项目无权使用该模型，请检查项目权限。",
    429:"请求达到限额或项目用量受限，请核对项目状态后重试。"
  };
  return errors[status]||"生图服务暂时无法返回结果。";
}
export function createWorkbenchServer({apiKey="",model="gpt-image-2.6-flare",quality="medium",request=globalThis.fetch}={}){
  let active=false;
  return createServer(async (req,res)=>{
    const address=res.socket.localPort,host=req.headers.host;
    const allowed=["127.0.0.1:"+address,"localhost:"+address];
    if(!allowed.includes(host)||req.headers.origin&&req.headers.origin!=="http://"+host){
      jsonResponse(res,403,{error:"仅接受本机工作台发起的请求。"});return;
    }
    const pathname=req.url?.split("?")[0];
    if(req.method==="GET"&&pathname==="/abc/api/status"){
      jsonResponse(res,200,{configured:Boolean(apiKey),model:apiKey?model:undefined,catalog:styleCatalog.fingerprint,executionRef:execution.ref});return;
    }
    if(req.method==="GET"){await servePage(pathname,res);return;}
    if(req.method!=="POST"||pathname!=="/abc/api/image"){jsonResponse(res,404,{error:"未找到此页面。"});return;}
    if(!apiKey){jsonResponse(res,503,{error:"服务端生图尚未配置。"});return;}
    if(active){jsonResponse(res,429,{error:"已有一张图片在处理中，请完成后再试。"});return;}
    active=true;
    const abort=new AbortController();
    res.once("close",()=>{if(!res.writableEnded)abort.abort();});
    try{
      const parsed=parseRequest(await parseJson(req));
      const form=new FormData();
      form.set("model",model);
      form.set("quality",quality);
      form.set("size",parsed.size);
      form.set("output_format","png");
      form.set("prompt",parsed.prompt);
      form.set("image",new Blob([parsed.bytes],{type:"image/"+parsed.mime}),"source."+parsed.mime);
      if(parsed.mask)form.set("mask",new Blob([parsed.mask],{type:"image/png"}),"selection.png");
      const upstream=await request(upstreamUrl,{method:"POST",headers:{Authorization:"Bearer "+apiKey},body:form,
        redirect:"error",signal:AbortSignal.any([AbortSignal.timeout(215_000),abort.signal])});
      if(!upstream.ok){
        await upstream.body?.cancel().catch(()=>{});
        jsonResponse(res,upstream.status===429?429:502,{error:upstreamError(upstream.status)});return;
      }
      const data=await upstream.json();
      const raw=data?.data?.[0]?.b64_json;
      if(typeof raw!=="string"||raw.length>maxBody||!checkImage("png",Buffer.from(raw,"base64"))){
        jsonResponse(res,502,{error:"模型未返回可用的 PNG。"});return;
      }
      jsonResponse(res,200,{image:"data:image/png;base64,"+raw,model,requestId:upstream.headers.get("x-request-id")});
    }catch(error){
      if(!res.destroyed){
        const status=error instanceof RequestError?error.code:502;
        const message=error instanceof RequestError?error.message:error.name==="TimeoutError"?"生图超时，可单独重试。":"无法联系生图服务，请检查网络后重试。";
        jsonResponse(res,status,{error:message});
      }
    }finally{active=false;}
  });
}

const mediaTypes={".html":"text/html; charset=utf-8",".js":"application/javascript; charset=utf-8",".css":"text/css; charset=utf-8",".otf":"font/otf",".webp":"image/webp",".png":"image/png",".jpg":"image/jpeg",".json":"application/json"};
async function servePage(pathname,response){
  if(pathname==="/"){response.writeHead(302,{Location:"/abc/"});response.end();return;}
  if(!/^\/[a-zA-Z0-9/_.-]+$/.test(pathname)||pathname.split("/").some(s=>s===".."||s.startsWith("."))){
    jsonResponse(response,404,{error:"未找到此页面。"});return;
  }
  const target=resolve(siteRoot,"."+pathname+(pathname.endsWith("/")?"index.html":""));
  const type=mediaTypes[extname(target)];
  if(!target.startsWith(siteRoot.endsWith(sep)?siteRoot:siteRoot+sep)||!type){
    jsonResponse(response,404,{error:"未找到此页面。"});return;
  }
  try{
    let content=await readFile(target);
    if(pathname==="/abc/app.js")content=content.toString("utf8").replace('"staticPages": true','"staticPages": false');
    response.writeHead(200,{"Content-Type":type,"Cache-Control":"no-store","X-Content-Type-Options":"nosniff"});
    response.end(content);
  }catch{jsonResponse(response,404,{error:"未找到此页面。"});}
}

if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
  const port=Number(process.env.COVER_PORT||8787);
  const model=process.env.COVER_IMAGE_MODEL||undefined;
  const quality=process.env.COVER_IMAGE_QUALITY||undefined;
  const apiKey=(process.env.OPENAI_API_KEY||"").trim();
  createWorkbenchServer({apiKey,model,quality}).listen(port,"127.0.0.1",()=>{
    console.log("封面工作台 http://127.0.0.1:"+port+"/abc/ · "+(apiKey?"已配置生图密钥":"未配置生图密钥"));
  });
}
