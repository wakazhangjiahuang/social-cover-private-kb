(function(root){
  "use strict";
  const {RATIOS,graphemes}=CoverLogic;
  const font='"CoverSans","Noto Sans CJK SC","Microsoft YaHei","PingFang SC",sans-serif';
  let fontReady;
  function lines(ctx,value,maxWidth){
    // Follow the V5 Canvas renderer's measured wrapping, with graphemes kept intact.
    return value.split("\n").flatMap(part=>{
      const result=[];
      let row="";
      for(const glyph of graphemes(part)){
        if(row&&ctx.measureText(row+glyph).width>maxWidth){result.push(row);row=glyph}
        else row+=glyph;
      }
      if(row)result.push(row);
      return result;
    });
  }
  function box(ctx,image,x,y,w,h,fit){
    const factor=(fit==="cover"?Math.max:Math.min)(w/image.naturalWidth,h/image.naturalHeight);
    const width=image.naturalWidth*factor,height=image.naturalHeight*factor;
    ctx.save();
    ctx.beginPath();ctx.rect(x,y,w,h);ctx.clip();
    ctx.drawImage(image,x+(w-width)/2,y+(h-height)/2,width,height);
    ctx.restore();
  }
  function imageOf(data){
    return new Promise((resolve,reject)=>{
      const image=new Image();
      image.onload=()=>resolve(image);
      image.onerror=()=>reject(Error("原图无法解码"));
      image.src=data;
    });
  }
  function paintText(ctx,value,x,y,maxWidth,fs,color,align="left"){
    ctx.font="700 "+fs+"px "+font;
    ctx.fillStyle=color;
    ctx.textAlign=align;
    const rows=lines(ctx,value,maxWidth);
    rows.forEach((row,index)=>ctx.fillText(row,x,y+index*fs*1.25));
    return y+rows.length*fs*1.25;
  }
  async function draw(canvas,state){
    fontReady??=document.fonts?.load("bold 40px CoverSans").catch(()=>[]);
    await fontReady;
    const [w,h]=RATIOS[state.ratio];
    canvas.width=w; canvas.height=h;
    const c=canvas.getContext("2d");
    c.fillStyle=state.bg;c.fillRect(0,0,w,h);
    const margin=Math.min(w,h)*.083;
    const usableW=w-margin*2;
    const accent=state.accent;
    const textLeft=state.position!=="center";
    const leftMode=state.position==="left";
    const side=leftMode&&w>=h;
    const x=textLeft?margin:w/2;
    const y=state.position==="center"&&!state.image?h*.27:margin+(leftMode?h*.145:h*.065);
    const align=textLeft?"left":"center";
    const unit=Math.min(w,h);
    const mainSize=Math.round(w*(state.image?.083:.099));
    const subSize=Math.round(w*(state.image?.047:.050));
    const titleWidth=side?usableW*.50:leftMode?usableW*.78:usableW;
    let cursor=y;
    c.textBaseline="top";
    c.fillStyle=accent;
    const barWidth=unit*.1;
    c.fillRect(textLeft?margin:(w-barWidth)/2,margin,barWidth,unit*.013);
    cursor=paintText(c,state.main,x,cursor,titleWidth,mainSize,state.fg,align);
    if(state.sub)cursor=paintText(c,state.sub,x,cursor+unit*.026,titleWidth,subSize,accent,align);
    if(state.extra)cursor=paintText(c,state.extra,x,cursor+unit*.032,titleWidth,unit*.024,state.fg,align);
    if(state.cta)cursor=paintText(c,state.cta,x,cursor+unit*.034,titleWidth,unit*.027,accent,align);
    let missingImage=false;
    if(state.image){
      const image=await imageOf(state.image.data);
      const start=side?margin:Math.max(cursor+margin*.52,h*.47);
      const left=side?w*.56:margin;
      const right=w-margin;
      const height=h-margin-start;
      if(height>unit*.12){
        c.fillStyle=state.fg;c.globalAlpha=.09;
        c.fillRect(left,start,right-left,height);c.globalAlpha=1;
        box(c,image,left,start,right-left,height,state.fit);
      }else missingImage=true;
    }else{
      c.fillStyle=accent;c.globalAlpha=.18;
      c.fillRect(margin,h-margin,w-margin*2,unit*.006);
      c.globalAlpha=1;
    }
    return {overflow:cursor>h-margin||missingImage,width:w,height:h,
      thumbTitle:Math.round(mainSize*180/w),thumbSubtitle:Math.round(subSize*180/w)};
  }
  root.CoverRenderer={draw,imageOf};
})(globalThis);
