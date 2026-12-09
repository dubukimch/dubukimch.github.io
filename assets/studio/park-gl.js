/* Orthographic city miniature: sun shadows, window illumination and projected pools of street light. */
(() => {
  "use strict";
  const sub = (a,b) => a.map((v,i)=>v-b[i]);
  const cross = (a,b) => [a[1]*b[2]-a[2]*b[1], a[2]*b[0]-a[0]*b[2], a[0]*b[1]-a[1]*b[0]];
  const unit = a => {const length=Math.hypot(...a)||1;return a.map(v=>v/length)};
  const rgb = hex => [1,3,5].map(i=>parseInt(hex.slice(i,i+2),16)/255);
  class Mesh {
    constructor(){this.data=[];this.pools=[];this.origin=[0,0,0];this.angle=0}
    place(x,y,z,angle=0){this.origin=[x,y,z];this.angle=angle}
    point(x,y,z){const c=Math.cos(this.angle),s=Math.sin(this.angle);return [this.origin[0]+c*x+s*z,this.origin[1]+y,this.origin[2]-s*x+c*z]}
    tri(a,b,c,color){
      const n=unit(cross(sub(b,a),sub(c,a))),base=color.color ?? color;
      const shade=typeof base==="string"?rgb(base):base;
      // Positive channels emit light, negative channels select a painted material.
      const channel=color.glow||-(color.finish||0);
      for(const p of [a,b,c])this.data.push(...p,...n,...shade,channel,color.strength??1);
    }
    quad(a,b,c,d,color){this.tri(a,b,c,color);this.tri(a,c,d,color)}
    // Profile vertices run clockwise, looking down. Horizontal tops always face the light.
    slab(loop,bottom,top,side,cap=side){
      const center=loop.reduce((a,p)=>[a[0]+p[0]/loop.length,a[1]+p[1]/loop.length],[0,0]);
      const head=this.point(center[0],top,center[1]);
      loop.forEach((p,i)=>{const q=loop[(i+1)%loop.length],a=this.point(p[0],top,p[1]),b=this.point(q[0],top,q[1]);
        this.tri(head,b,a,cap);this.quad(a,b,this.point(q[0],bottom,q[1]),this.point(p[0],bottom,p[1]),side);});
    }
    box(x,y,z,w,h,d,color,top=color){
      this.slab([[x-w/2,z-d/2],[x+w/2,z-d/2],[x+w/2,z+d/2],[x-w/2,z+d/2]],y,y+h,color,top)
    }
    tube(a,b,r,color,n=10,rEnd=r){
      const p=this.point(...a),q=this.point(...b),v=unit(sub(q,p)),u=unit(cross(v,Math.abs(v[1])>.85?[1,0,0]:[0,1,0])),w=cross(v,u);
      const ring=(t,rad,k)=>{const a=k/n*Math.PI*2;return t.map((x,i)=>x+rad*(Math.cos(a)*u[i]+Math.sin(a)*w[i]))};
      for(let i=0;i<n;i++){const pa=ring(p,r,i),pb=ring(p,r,i+1),qa=ring(q,rEnd,i),qb=ring(q,rEnd,i+1);this.quad(pa,pb,qb,qa,color);this.tri(q,qa,qb,color);this.tri(p,pb,pa,color)}
    }
    ball(x,y,z,rx,ry,rz,color,n=10,levels=6){
      const pt=(i,j)=>{const a=2*Math.PI*i/n,b=Math.PI*j/levels-Math.PI/2;return this.point(x+rx*Math.cos(a)*Math.cos(b),y+ry*Math.sin(b),z+rz*Math.sin(a)*Math.cos(b))};
      for(let j=0;j<levels;j++)for(let i=0;i<n;i++)this.quad(pt(i,j),pt(i,j+1),pt(i+1,j+1),pt(i+1,j),color);
    }
    lightPool(x,y,z,rx,rz){
      const center=this.point(x,y,z),edge=t=>this.point(x+rx*Math.cos(t),y,z+rz*Math.sin(t));
      // The final attribute stores proximity to the lamp's axis. It is interpolated over the road.
      const emit=(p,weight)=>this.pools.push(...p,0,1,0,1,.64,.27,4,weight);
      for(let i=0;i<16;i++){
        emit(center,1);emit(edge((i+1)*Math.PI/8),0);emit(edge(i*Math.PI/8),0);
      }
    }
  }
  const vertex = `
    attribute vec3 position, normal, pigment;
    attribute vec2 material;
    uniform vec3 right, up, eye, move;
    uniform vec2 scale, offset;
    uniform vec4 rotation;
    varying vec3 tone, norm, world;
    varying vec2 surface;
    vec3 posed(vec3 p) {
      vec3 rolled = vec3(rotation.x*p.x-rotation.y*p.y, rotation.y*p.x+rotation.x*p.y,p.z);
      return vec3(rotation.z*rolled.x+rotation.w*rolled.z,rolled.y,-rotation.w*rolled.x+rotation.z*rolled.z);
    }
    void main(){
      world=posed(position)+move; norm=posed(normal); tone=pigment; surface=material;
      gl_Position=vec4(dot(world,right)*scale.x+offset.x,dot(world,up)*scale.y+offset.y,-dot(world,eye)/80.,1.);
    }`;

  const shadowFS = `precision highp float;
    void main(){float v=gl_FragCoord.z*255.;gl_FragColor=vec4(floor(v)/255.,fract(v),0.,1.);}`;

  const colorFS = `precision highp float;
    varying vec3 tone, norm, world;
    varying vec2 surface;
    uniform sampler2D shadeMap, surfaceAtlas;
    uniform vec3 sun, eye, shadowSun, shadowRight, shadowUp, ambient, direct, air;
    uniform float opacity, night, texel;
    float shadow(vec2 uv, float depth){
      vec2 sampleDepth=texture2D(shadeMap,uv).rg;
      return step(depth,sampleDepth.r+sampleDepth.g/255.);
    }
    vec3 paintedSurface(vec3 base, vec3 n){
      if(surface.x>-.5)return base;
      float index=-surface.x-1.;
      vec2 tile=vec2(mod(index,2.),floor(index*.5));
      vec3 axis=abs(n);
      vec2 plane=axis.y>.62 ? world.xz : (axis.x>axis.z ? world.zy : world.xy);
      float repeatScale=index<.5 ? .41 : (index<1.5 ? .58 : (index<2.5 ? .46 : .70));
      // Mirror across each repeat to filter continuously, including in the distance.
      vec2 mirrored=1.-abs(mod(plane*repeatScale,2.)-1.);
      vec2 uv=tile*.5+mix(vec2(.004),vec2(.496),mirrored);
      float value=dot(texture2D(surfaceAtlas,uv).rgb,vec3(.2126,.7152,.0722));
      float relief=clamp((value-128./255.)*2.,-.36,.36);
      return base*(1.+relief*(index<.5 ? .83 : .64));
    }
    void main(){
      if(opacity<.999) {
        float threshold=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));
        if(opacity<=threshold)discard;
      }
      if(surface.x>3.5 && surface.x<4.5){
        float falloff=smoothstep(.02,1.,surface.y);
        gl_FragColor=vec4(tone*(.15*falloff+.29*falloff*falloff*falloff)*night,1.);
        return;
      }
      vec3 n=normalize(norm);
      vec2 uv=vec2(dot(world,shadowRight),dot(world,shadowUp))/72.+.5;
      float facing=max(0.,dot(n,sun));
      float depth=.5-dot(world,shadowSun)/160.-.00040-.00085*(1.-max(0.,dot(n,shadowSun)));
      float d=mix(1.94,1.18,shadowSun.y)*texel;
      float light=.20*(shadow(uv,depth)+shadow(uv+vec2(d,d),depth)+shadow(uv+vec2(-d,d),depth)
                      +shadow(uv+vec2(d,-d),depth)+shadow(uv-vec2(d,d),depth));
      if(any(lessThan(uv,vec2(0.)))||any(greaterThan(uv,vec2(1.))))light=1.;
      float skyView=.79+.21*max(0.,n.y);
      float contact=(1.-abs(n.y))*(1.-smoothstep(.58,1.54,world.y));
      vec3 lit=paintedSurface(tone,n)*(ambient*(skyView-.075*contact)+direct*facing*mix(.13,1.,light));
      if(surface.x>.5){
        vec3 emission=vec3(1.,.70,.32);
        if(surface.x>1.5)emission=vec3(1.,.86,.60);
        if(surface.x>2.5)emission=vec3(1.,.16,.055);
        if(surface.x>4.5)emission=vec3(.72,.91,1.);
        // Tiny variations in room temperatures leave broad lit facades legible.
        float warmth=.94+.06*sin(world.x*.90+world.z*.7);
        float levels=clamp(night*surface.y,0.,1.);
        bool glass=surface.x<1.5||surface.x>4.5;
        if(glass){
          float glint=pow(max(dot(n,normalize(sun+eye)),0.),12.);
          lit+=direct*glint*light*.22*(1.-night);
        }
        lit=mix(lit,emission*warmth,levels);
      }
      float haze=mix(.21,.13,night)*smoothstep(10.,41.,-dot(world,eye));
      gl_FragColor=vec4(mix(lit,air,haze),1.);
    }`;

  const daylight={
    sun:unit([-.54,.99,.49]), ambient:[.63,.67,.72], direct:[.53,.48,.41],
    night:0, sky:[.77,.84,.86]
  };
  function engine(canvas,onMaterialReady){
    const gl=canvas.getContext("webgl",{antialias:true,alpha:false,powerPreference:"low-power",preserveDrawingBuffer:false});
    if(!gl)return null;
    function program(fragment){
      const pr=gl.createProgram();
      for(const [type,source] of [[gl.VERTEX_SHADER,vertex],[gl.FRAGMENT_SHADER,fragment]]){
        const s=gl.createShader(type);gl.shaderSource(s,source);gl.compileShader(s);
        if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(s));
        gl.attachShader(pr,s);gl.deleteShader(s);
      }
      gl.linkProgram(pr);
      if(!gl.getProgramParameter(pr,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(pr));
      const uniforms={};
      for(const key of ["right","up","eye","move","scale","offset","rotation","sun","shadowSun","shadowRight",
                         "shadowUp","ambient","direct","air","opacity","night","texel","shadeMap","surfaceAtlas"]){
        uniforms[key]=gl.getUniformLocation(pr,key);
      }
      return {pr,uniforms,attrs:["position","normal","pigment","material"].map(k=>gl.getAttribLocation(pr,k))};
    }
    const lighting=program(colorFS),depth=program(shadowFS);
    const size=Math.min(canvas.clientWidth<700?1024:2048,gl.getParameter(gl.MAX_TEXTURE_SIZE));
    const shadowTex=gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D,shadowTex);
    gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,size,size,0,gl.RGBA,gl.UNSIGNED_BYTE,null);
    for(const dir of [gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T])gl.texParameteri(gl.TEXTURE_2D,dir,gl.CLAMP_TO_EDGE);
    for(const filter of [gl.TEXTURE_MIN_FILTER,gl.TEXTURE_MAG_FILTER])gl.texParameteri(gl.TEXTURE_2D,filter,gl.NEAREST);
    const buffer=gl.createFramebuffer();gl.bindFramebuffer(gl.FRAMEBUFFER,buffer);
    gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,shadowTex,0);
    const rb=gl.createRenderbuffer();gl.bindRenderbuffer(gl.RENDERBUFFER,rb);
    gl.renderbufferStorage(gl.RENDERBUFFER,gl.DEPTH_COMPONENT16,size,size);
    gl.framebufferRenderbuffer(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,gl.RENDERBUFFER,rb);
    if(gl.checkFramebufferStatus(gl.FRAMEBUFFER)!==gl.FRAMEBUFFER_COMPLETE)return null;
    const atlas=gl.createTexture();
    gl.activeTexture(gl.TEXTURE1);gl.bindTexture(gl.TEXTURE_2D,atlas);
    gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,1,1,0,gl.RGBA,gl.UNSIGNED_BYTE,new Uint8Array([128,128,128,255]));
    for(const dir of [gl.TEXTURE_WRAP_S,gl.TEXTURE_WRAP_T])gl.texParameteri(gl.TEXTURE_2D,dir,gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);
    gl.activeTexture(gl.TEXTURE0);
    const artwork=new Image();
    artwork.onload=()=>{
      if(gl.isContextLost() || artwork.width!==artwork.height || artwork.width>gl.getParameter(gl.MAX_TEXTURE_SIZE))return;
      gl.activeTexture(gl.TEXTURE1);
      try{
        gl.bindTexture(gl.TEXTURE_2D,atlas);
        gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,artwork);
        if((artwork.width&(artwork.width-1))===0){
          gl.generateMipmap(gl.TEXTURE_2D);
          gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);
        }
        canvas.dataset.materials="ready";
      }catch{
        // The neutral pixel keeps the original pigments when image uploads are unavailable.
        return;
      }finally{gl.activeTexture(gl.TEXTURE0)}
      onMaterialReady?.();
    };
    artwork.src="/assets/studio/city-materials.webp";
    function uploadBuffer(data){
      const b=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,b);
      gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(data),gl.STATIC_DRAW);
      return b;
    }
    function upload(mesh){
      return {b:uploadBuffer(mesh.data),count:mesh.data.length/11,move:[0,0,0],spin:0,yaw:0,
              pool:mesh.pools.length?uploadBuffer(mesh.pools):null,poolCount:mesh.pools.length/11};
    }
    function draw(p,parts,pools=false){
      let bound=null;
      for(const part of parts){
        const b=pools?part.pool:part.b,alpha=part.opacity??1;
        if(!b||part.visible===false||alpha<=.002)continue;
        if(bound!==b){
          bound=b;gl.bindBuffer(gl.ARRAY_BUFFER,b);
          p.attrs.forEach((v,i)=>{
            if(v<0)return;
            gl.enableVertexAttribArray(v);gl.vertexAttribPointer(v,i===3?2:3,gl.FLOAT,false,44,i*12);
          });
        }
        const spin=part.spin||0,yaw=part.yaw||0,u=p.uniforms;
        gl.uniform3fv(u.move,part.move);
        gl.uniform4f(u.rotation,Math.cos(spin),Math.sin(spin),Math.cos(yaw),Math.sin(yaw));
        gl.uniform1f(u.opacity,alpha);
        gl.drawArrays(gl.TRIANGLES,0,pools?part.poolCount:part.count);
      }
    }
    function view(p,right,up,eye,scale,offset){
      gl.useProgram(p.pr);
      const u=p.uniforms;gl.uniform3fv(u.right,right);gl.uniform3fv(u.up,up);gl.uniform3fv(u.eye,eye);
      gl.uniform2fv(u.scale,scale);gl.uniform2fv(u.offset,offset);
    }
    let casters=[],shadowSun=null,shadowRight,shadowUp;
    function bakeSun(sun){
      // Reuse nearby directions as the sun moves. Vehicles never leave cached shadows behind.
      if(shadowSun && sun[0]*shadowSun[0]+sun[1]*shadowSun[1]+sun[2]*shadowSun[2]>.9994)return;
      shadowSun=[...sun];
      shadowRight=unit(cross(Math.abs(sun[1])>.999?[1,0,0]:[0,1,0],sun));
      shadowUp=cross(sun,shadowRight);
      gl.bindTexture(gl.TEXTURE_2D,null);gl.bindFramebuffer(gl.FRAMEBUFFER,buffer);
      gl.viewport(0,0,size,size);gl.clearColor(1,1,1,1);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
      view(depth,shadowRight,shadowUp,sun,[2/72,2/72],[0,0]);draw(depth,casters);
      gl.bindFramebuffer(gl.FRAMEBUFFER,null);
    }
    gl.enable(gl.DEPTH_TEST);
    return {
      upload,
      release(parts){
        const buffers=new Set();
        for(const part of parts){buffers.add(part.b);if(part.pool)buffers.add(part.pool)}
        for(const b of buffers)gl.deleteBuffer(b);
        casters=[];shadowSun=null;
      },
      bake(parts){casters=parts;shadowSun=null},
      paint(parts,c,t,sky=daylight){
        bakeSun(sky.sun);
        gl.viewport(0,0,canvas.width,canvas.height);gl.clearColor(...sky.sky,1);
        gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
        view(lighting,c.right,c.up,c.eye,c.scale,c.offset);
        const u=lighting.uniforms;
        gl.uniform3fv(u.sun,sky.sun);gl.uniform3fv(u.ambient,sky.ambient);gl.uniform3fv(u.direct,sky.direct);
        gl.uniform3fv(u.air,sky.sky);gl.uniform1f(u.night,sky.night);gl.uniform1f(u.texel,1/size);
        gl.uniform3fv(u.shadowSun,shadowSun);gl.uniform3fv(u.shadowRight,shadowRight);gl.uniform3fv(u.shadowUp,shadowUp);
        gl.uniform1i(u.surfaceAtlas,1);
        gl.bindTexture(gl.TEXTURE_2D,shadowTex);gl.uniform1i(u.shadeMap,0);draw(lighting,parts);
        if(sky.night>.002){
          gl.enable(gl.BLEND);gl.blendFunc(gl.ONE,gl.ONE);gl.depthMask(false);
          draw(lighting,parts,true);
          gl.depthMask(true);gl.disable(gl.BLEND);
        }
      }
    };
  }
  window.ParkArt={Mesh,engine};
})();
