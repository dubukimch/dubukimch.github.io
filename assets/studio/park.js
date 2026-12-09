/* The landmark links and the camera share a projection, including after rotation and zoom. */
(() => {
  "use strict";
  const map=document.querySelector(".park-map"), canvas=map.querySelector("canvas"), pins=[...map.querySelectorAll(".landmark")];
  const reduce=matchMedia("(prefers-reduced-motion: reduce)"), small=matchMedia("(orientation: portrait)");
  const phases=[...document.querySelectorAll(".phase-selector button")];
  const clock=document.querySelector("[data-clock]");
  const climate=window.CityClock;
  let hour=14, displayedMinute=-1, displayedPhase="", printsReady=false;
  const lots=pins.map(pin=>{
    const lot=document.createElement("a");lot.href=pin.href;lot.tabIndex=-1;lot.ariaHidden="true";lot.className="lot";
    map.insertBefore(lot,map.querySelector(".landmarks"));
    lot.addEventListener("pointerenter",()=>pin.classList.add("over-lot"));
    lot.addEventListener("pointerleave",()=>pin.classList.remove("over-lot"));
    return lot;
  });
  function outline(points){
    points.sort((a,b)=>a[0]-b[0]||a[1]-b[1]);
    const half=arr=>{const out=[];for(const p of arr){while(out.length>1){const [a,b]=out.slice(-2);
      if((b[0]-a[0])*(p[1]-a[1])>(b[1]-a[1])*(p[0]-a[0]))break;out.pop()}out.push(p)}out.pop();return out};
    return half(points).concat(half(points.reverse()));
  }
  const peaks=[
    [[-2.25,5.7,-1.98],[-.87,4.75,-1.98],[1.9,3,-1.4],[-3,3.2,1.1]],
    [[-2.1,2.9,.1],[-1,3.42,-.1],[2.7,3.42,-.1]],
    [[-3.2,3.7,-.6],[-2.1,5.7,-.6],[-.72,6.2,-.6],[.7,5.7,-.6],[1.8,3.7,-.6],[2,2.7,1.4]],
    [[-2.4,4,-1.1],[2.4,4,-1.1],[2.9,1.85,1.4]]
  ];
  const rims=[[4.4,3.4],[3.95,3.15],[4.25,3.5],[3.7,3.05]];
  // Local points of interest: the works entrance, greenhouse, wheel hub and cinema screen.
  const entrances = [
    {point:[.89,1.16,1.44], paper:"#c83b27"},
    {point:[.85,1.68,1.31], paper:"#f4f3ec"},
    {point:[-.72,3.65,-.05], paper:"#eeeae1"},
    {point:[0,2.67,-.885], paper:"#19131c"}
  ];
  const entryDuration=620;
  const entryTint=.66;
  const dot=(p,q)=>p[0]*q[0]+p[1]*q[1]+p[2]*q[2], clamp=(n,a,b)=>Math.max(a,Math.min(b,n));
  let engine=null;
  try{engine=window.ParkArt.engine(canvas,request)}catch{ /* Rendered city views provide the same destinations. */ }
  let positions,parts=[],props=[],mobile=null,width=1,height=1,density=1,sceneVisible=true,frame=0,last=0,elapsed=0;
  let aim=0,yaw=0,dragYaw=0,pointerY=0,zoom=1,scale=1,scroll=0,pause=reduce.matches,drag=null;
  let entry=null;
  const more=map.querySelector("[data-zoom='in']"),less=map.querySelector("[data-zoom='out']"),motion=map.querySelector("[data-motion]");
  const mast=document.querySelector(".mast");
  const reset=()=>{width=map.clientWidth;height=map.clientHeight;density=Math.min(devicePixelRatio||1,1.65);
    if(entry){
      if(width!==entry.width||height!==entry.height)finishEntry();
      return;
    }
    if(canvas.width!==Math.round(width*density)||canvas.height!==Math.round(height*density)){canvas.width=Math.round(width*density);canvas.height=Math.round(height*density)}
    if(mobile!==small.matches){
      mobile=small.matches;positions=window.ParkModel.layout(mobile);zoom=scale=1;dragYaw=yaw=aim=pointerY=0;
      if(engine){
        engine.release(parts);
        const model=window.ParkModel.make(mobile),base=engine.upload(model.mesh),buffers=new Map();
        parts=[base];props=[];
        for(const {mesh,...entry} of model.moving){
          if(!buffers.has(mesh))buffers.set(mesh,engine.upload(mesh));
          const count=entry.kind==="seats"?14:1;
          for(let index=0;index<count;index++){
            const part={...buffers.get(mesh)};
            props.push({...entry,part,index});parts.push(part);
          }
        }
        engine.bake([base]);
      }
    }
    controls();draw(performance.now());request();
  };
  function moveModels(activity){
    const angle=elapsed*.110;
    for(const {kind,part,center,index,radius,minActivity=0,sample} of props){
      if(kind==="wheel"){part.move=center;part.spin=angle;}
      else if(kind==="seats"){const a=angle+index*Math.PI*2/14;part.move=[center[0]+radius*Math.cos(a),center[1]+radius*Math.sin(a),center[2]]}
      else if(sample){
        const arrival=Math.min(.085,1-minActivity);
        part.opacity=minActivity===0?1:clamp((activity-minActivity)/arrival,0,1);
        part.visible=part.opacity>.01;
        if(part.visible){
          const pose=sample(elapsed);part.move=pose.move;part.yaw=pose.yaw;
        }
      }
    }
  }
  function installPrints(){
    if(printsReady)return;
    const template=document.querySelector("#city-prints");
    template.after(template.content.cloneNode(true));
    printsReady=true;
  }
  function showTime(){
    const minute=Math.floor(hour*60);
    if(minute!==displayedMinute){
      displayedMinute=minute;
      const stamp=String(Math.floor(minute/60)).padStart(2,"0")+":"+String(minute%60).padStart(2,"0");
      clock.textContent=stamp;clock.dateTime=stamp;
    }
    const phase=climate.phase(hour);
    if(phase===displayedPhase)return;
    displayedPhase=phase;document.body.dataset.time=phase;
    for(const button of phases)button.setAttribute("aria-pressed",String(button.dataset.phase===phase));
  }
  function camera(){
    const angle=window.ParkModel.bearing+yaw,elevation=(mobile?.64:.60)+pointerY*.015+scroll*.032;
    const ca=Math.cos(angle),sa=Math.sin(angle),ce=Math.cos(elevation),se=Math.sin(elevation);
    // Leave space for the sign under the last building and the controls below it.
    const lastSignY=mobile?12.34:7.5;
    const controlClearance=Math.max(height/(mobile?60:40),(height/2-83)/lastSignY);
    const fit=Math.min(width/(mobile?18.6:35.3),height/(mobile?29.5:20),controlClearance);
    // The fallback plates have overscan beyond the live camera on all four sides.
    const pixels=(engine?fit:Math.max(fit,width/(mobile?36:76),height/(mobile?60:40)))*scale;
    return {right:[ca,0,-sa],up:[-sa*se,ce,-ca*se],eye:[sa*ce,se,ca*ce],scale:[2*pixels/width,2*pixels/height],offset:[0,-(mobile?1.04:1.32)*2*pixels/height],pixels}
  }
  function finishEntry(){
    if(!entry||entry.navigating)return;
    entry.navigating=true;
    cancelAnimationFrame(entry.frame);
    clearTimeout(entry.deadline);
    map.style.setProperty("--entry-cover",String(entryTint));
    location.assign(entry.url);
  }
  function clearEntry(){
    if(!entry)return;
    cancelAnimationFrame(entry.frame);
    clearTimeout(entry.deadline);
    entry=null;
    map.classList.remove("city-entering");
    document.body.classList.remove("city-leaving");
    for(const property of ["--entry-paper","--entry-cover","--entry-depth","--entry-transform"]){
      map.style.removeProperty(property);
    }
    last=0;
    reset();
  }
  function paintEntry(now){
    if(!entry||entry.navigating)return;
    const progress=clamp((now-entry.started)/entryDuration,0,1);
    // Early travel is legible; the final approach accelerates into the landmark.
    const travel=.24*progress+.76*progress**2.5;
    const magnification=1+(entry.magnification-1)*travel;
    const [shiftX,shiftY]=entry.shift.map(value=>value*travel);
    const c=entry.camera;
    if(engine){
      engine.paint(parts,{
        ...c,
        scale:c.scale.map(value=>value*magnification),
        offset:[c.offset[0]*magnification+shiftX,c.offset[1]*magnification+shiftY]
      },elapsed,entry.light);
    }else{
      const x=shiftX*entry.width/2,y=-shiftY*entry.height/2;
      map.style.setProperty("--entry-transform",`translate(${x}px,${y}px) scale(${magnification})`);
    }
    const cover=clamp((progress-.60)/.40,0,1);
    map.style.setProperty("--entry-cover",String(entryTint*cover*cover*(3-2*cover)));
    map.style.setProperty("--entry-depth",String(2.8*progress*(1-progress)));
    if(progress<1)entry.frame=requestAnimationFrame(paintEntry);
    else finishEntry();
  }
  function enterDistrict(event){
    if(event.defaultPrevented||event.button!==0||event.metaKey||event.ctrlKey||event.shiftKey||event.altKey)return;
    const link=event.target.closest("a[href]");
    if(!link||link.hasAttribute("download")||(link.target&&link.target!=="_self"))return;
    if(entry){event.preventDefault();return;}
    const index=pins.findIndex(pin=>pin.href===link.href);
    if(index<0||reduce.matches)return;
    const destination=entrances[index],c=camera();
    const point=destination.point.map((value,axis)=>value+positions[index][axis]);
    const center=[dot(point,c.right)*c.scale[0]+c.offset[0],dot(point,c.up)*c.scale[1]+c.offset[1]];
    const magnification=mobile?3.8:4.4;
    // Pan as the view grows so an off-center focus never reveals the plate's edges.
    const shift=center.map(value=>clamp(-value*magnification,1-magnification,magnification-1));
    event.preventDefault();
    entry={
      camera:c,light:climate.sample(hour),url:link.href,width,height,shift,magnification,
      started:performance.now(),deadline:setTimeout(finishEntry,entryDuration+150)
    };
    map.style.setProperty("--entry-paper",destination.paper);
    map.classList.add("city-entering");
    document.body.classList.add("city-leaving");
    entry.frame=requestAnimationFrame(paintEntry);
  }
  map.addEventListener("click",enterDistrict);
  mast.addEventListener("click",enterDistrict);
  window.addEventListener("pageshow",clearEntry);
  document.addEventListener("keydown",event=>{
    if(event.key==="Escape"&&entry&&!entry.navigating)clearEntry();
  });
  let lastProjection="";
  function draw(){
    const c=camera();
    const projection=[width,height,...c.right,...c.up,c.pixels].map(n=>n.toFixed(4)).join("/");
    if(lastProjection!==projection)pins.forEach((pin,i)=>{
      const pos=positions[i],point=[pos[0],.48,pos[2]+(i===2?3.55:3.1)];
      const [w,d]=rims[i],corners=[[-w+.6,.5,-d],[w-.6,.5,-d],[w,.5,-d+.6],[w,.5,d-.6],[w-.6,.5,d],[-w+.6,.5,d],[-w,.5,d-.6],[-w,.5,-d+.6]];
      const hull=outline(corners.concat(peaks[i]).map(([x,y,z])=>{
        const p=[pos[0]+x,y,pos[2]+z];return [(1+dot(p,c.right)*c.scale[0])*width/2,(1-dot(p,c.up)*c.scale[1]-c.offset[1])*height/2];
      }));
      lots[i].style.clipPath="polygon("+hull.map(p=>p.map(n=>n.toFixed(1)+"px").join(" ")).join(",")+")";
      const x=(1+dot(point,c.right)*c.scale[0]+c.offset[0])*width/2;
      const y=(1-dot(point,c.up)*c.scale[1]-c.offset[1])*height/2+Math.min(14,c.pixels*.28);
      pin.style.left=x.toFixed(1)+"px";pin.style.top=y.toFixed(1)+"px";
      pin.style.setProperty("--hit-h",Math.max(45,c.pixels*(i===2?6.6:4.9)).toFixed(1)+"px");
      pin.style.setProperty("--hit-w",Math.max(65,c.pixels*5.4).toFixed(1)+"px");
    });
    lastProjection=projection;
    showTime();
    if(engine){
      const sky=climate.sample(hour);
      moveModels(sky.activity);engine.paint(parts,c,elapsed,sky);map.classList.add("illustrated");
    }else installPrints();
  }
  function tick(now){
    frame=0;if(entry||!sceneVisible||document.hidden)return;
    const delta=last?Math.max(0,(now-last)/1000):0;last=now;
    if(!pause){
      hour=(hour+delta*24/climate.dayLength)%24;
      elapsed+=delta;
    }
    const target=engine?(dragYaw+(pause?0:aim)):0;
    yaw+=(target-yaw)*.16;scale+=(zoom-scale)*.2;
    draw();
    if(!pause||Math.abs(target-yaw)>.001||Math.abs(zoom-scale)>.001)request();
  }
  function request(){
    if(entry||frame||!sceneVisible||document.hidden)return;
    // A printed view only has to advance the clock, not paint traffic at frame rate.
    frame=engine?requestAnimationFrame(tick):setTimeout(()=>tick(performance.now()),200);
  }
  function controls(){
    more.disabled=zoom>=1.24;less.disabled=zoom<=.84;
    motion.setAttribute("aria-pressed",String(!pause));motion.setAttribute("aria-label",pause?"지도 모션 재생":"지도 모션 일시 정지");motion.title=motion.getAttribute("aria-label");
  }
  document.querySelector(".day-clock").hidden=false;
  for(const button of phases)button.addEventListener("click",()=>{
    hour=Number(button.dataset.hour); last=0; draw();request();
  });
  motion.addEventListener("click",()=>{pause=!pause;last=0;if(pause)aim=pointerY=0;controls();request()});
  reduce.addEventListener("change",()=>{pause=reduce.matches;last=0;aim=pointerY=0;controls();if(pause&&entry)finishEntry();request()});
  map.classList.add("clock-ready");
  if(engine){
    map.classList.add("map-ready");
    [more,less].forEach(button=>button.addEventListener("click",()=>{zoom=clamp(Math.round((zoom+(button===more?.1:-.1))*100)/100,.84,1.24);if(pause)scale=zoom;controls();request()}));
    map.addEventListener("pointermove",e=>{
      const box=map.getBoundingClientRect();
      if(drag&&drag.id===e.pointerId)dragYaw=clamp(drag.start+(e.clientX-drag.x)*.00115,-.38,.38);
      else if(e.pointerType==="mouse"&&!pause){aim=((e.clientX-box.left)/width-.5)*.105;pointerY=(e.clientY-box.top)/height-.5}
      request();
    });
    map.addEventListener("pointerleave",()=>{aim=pointerY=0;request()});
    canvas.addEventListener("pointerdown",e=>{if(e.button!==0)return;drag={id:e.pointerId,x:e.clientX,start:dragYaw};canvas.setPointerCapture(e.pointerId);map.classList.add("dragging")});
    function release(){drag=null;map.classList.remove("dragging")}
    canvas.addEventListener("pointerup",release);canvas.addEventListener("pointercancel",release);
    window.addEventListener("scroll",()=>{scroll=pause?0:clamp(-map.getBoundingClientRect().top/height,0,1);request()},{passive:true});
    canvas.addEventListener("webglcontextlost",e=>{e.preventDefault();engine=null;map.classList.remove("map-ready","illustrated");yaw=dragYaw=aim=pointerY=scroll=0;scale=zoom=1;draw()});
  }
  new IntersectionObserver(([e])=>{sceneVisible=e.isIntersecting;last=0;if(sceneVisible)request()}).observe(map);
  document.addEventListener("visibilitychange",()=>{last=0;if(!document.hidden)request()});
  new ResizeObserver(reset).observe(map);
  small.addEventListener("change",reset);
  reset();
})();
