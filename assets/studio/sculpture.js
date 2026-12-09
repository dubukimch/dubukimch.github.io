/* Draw the exhibition's live signal field as a folded sheet of filaments. */
(() => {
  const stage = document.querySelector('.overture');
  if (!stage) return;
  const canvas = stage.querySelector('canvas');
  const gl = canvas.getContext('webgl', { antialias: true, alpha: true, powerPreference: 'low-power' });
  if (!gl) return;
  const vertex = `
    attribute vec2 uv;
    uniform float time, scroll, aspect, variant;
    uniform vec2 mouse;
    varying vec2 material;
    varying vec3 normal;
    varying float depth;
    vec3 sheet(float u,float v) {
      float t=time*.3, bend=3.85*u+.56+sin(t)*.17+scroll*.48;
      float twist=3.20*u+.84+.28*cos(2.7*v+t*.7)+.32*variant;
      float pleat=sin(v*7.+u*4.-t)*.045;
      vec3 p=vec3(1.58*u+.25*v*sin(twist)+.10*cos(3.*v+u*2.),
        .52*sin(bend)+v*.68*cos(twist)+pleat+.15*u,
        .40*cos(bend)+.76*v*sin(twist)+.15*sin(3.3*v+u*2.+t*.55));
      p.y+=.12*variant*sin(u*5.+v*1.4-t);
      p.xy+=vec2(mouse.x*.08,mouse.y*.095)*p.z;
      float wave=exp(-3.*length(p.xy-vec2(mouse.x*1.3,mouse.y*.78)));
      p.z+=wave*.21;
      float ang=-.22+mouse.x*.10+.07*sin(t*.44);
      p.xy=mat2(cos(ang),sin(ang),-sin(ang),cos(ang))*p.xy;
      return p;
    }
    void main() {
      vec3 p=sheet(uv.x,uv.y);
      normal=normalize(cross(sheet(uv.x+.002,uv.y)-p,sheet(uv.x,uv.y+.002)-p));
      material=uv;depth=p.z;
      float lens=3.8/(3.8-p.z*.52);
      float scale=min(1.16,aspect*.78);
      gl_Position=vec4(p.x*lens*scale/aspect,p.y*lens*scale,-p.z*.4,1.);
    }`;
  const derivatives = gl.getExtension('OES_standard_derivatives');
  const fragment = (derivatives ? '#extension GL_OES_standard_derivatives : enable\n#define FILTER_THREADS\n' : '') + `
    precision highp float;
    uniform vec3 base, light;
    uniform float time;
    varying vec2 material;
    varying vec3 normal;
    varying float depth;
    void main() {
      vec3 n=normalize(normal);float u=material.x,v=material.y;
      float facing=abs(n.z),rim=pow(1.-facing,1.4);
      float metal=.42+.5*abs(dot(n,normalize(vec3(-.47,.58,.82))));
      float phase=v*302.+2.1*sin(u*3.+v*.55);
      float thread=.5+.5*cos(phase);
      #ifdef FILTER_THREADS
        thread=mix(thread,.5,smoothstep(.82,3.65,fwidth(phase)));
      #endif
      float broad=.5+.5*sin(v*10.+u*4.5+.24*sin(time*.3));
      float lit=metal*(.49+.33*broad)+rim*.63;
      vec3 reflection=reflect(vec3(0.,0.,-1.),n);
      float softbox=exp(-pow((reflection.x*.64+reflection.y*.75-.08)*2.45,2.));
      float glint=exp(-pow((reflection.y-.49+reflection.x*.20)*8.,2.));
      vec3 pigment=mix(base,light,clamp(rim*.32+broad*.16+softbox*.54,0.,1.));
      vec3 silk=base*(.085+.17*broad)+pigment*softbox*.22+light*glint*.11;
      vec3 color=silk + pigment*lit*(.20+.78*thread)+light*.13*glint*thread;
      color+=light*smoothstep(.982,1.,abs(v))*.6;
      color*=.65+.35*smoothstep(-.6,.6,depth);
      float edge=1.-smoothstep(.50,1.,abs(u));
      gl_FragColor=vec4(color, .68+.32*edge);
    }`;
  function shader(type, source) {
    const result = gl.createShader(type);
    gl.shaderSource(result, source); gl.compileShader(result);
    return result;
  }
  const program = gl.createProgram();
  gl.attachShader(program, shader(gl.VERTEX_SHADER,vertex));
  gl.attachShader(program, shader(gl.FRAGMENT_SHADER,fragment));
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program,gl.LINK_STATUS)) return;
  gl.useProgram(program);
  const columns=176, rows=70, vertices=[], indices=[];
  for (let j=0;j<=rows;j++) {
    for (let i=0;i<=columns;i++) {
      vertices.push(i/columns*2-1,j/rows*2-1);
      if (j===rows || i===columns) continue;
      const a=j*(columns+1)+i,b=a+columns+1;
      indices.push(a,a+1,b,b,a+1,b+1);
    }
  }
  gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(vertices),gl.STATIC_DRAW);
  const uv=gl.getAttribLocation(program,'uv');gl.enableVertexAttribArray(uv);gl.vertexAttribPointer(uv,2,gl.FLOAT,false,0,0);
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,gl.createBuffer());
  gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,new Uint16Array(indices),gl.STATIC_DRAW);
  const un=Object.fromEntries(['time','mouse','scroll','base','light','variant','aspect'].map(name=>[name,gl.getUniformLocation(program,name)]));
  const palettes=[[[1,.22,.053],[1,.84,.54]],[[.10,.53,.64],[.75,1,.80]],[[.55,.18,.90],[1,.73,.87]]];
  const color=[...palettes[0][0]], highlight=[...palettes[0][1]];
  const reduce=matchMedia('(prefers-reduced-motion: reduce)');
  const button=stage.querySelector('.motion-switch');
  let paused=reduce.matches, visible=true, index=0, morph=0;
  let dx=0,dy=0,px=0,py=0,time=1,last=0,frame=0,scroll=0,failed=false;
  function render(blend=1) {
    if (failed || document.hidden || !visible) return;
    const width=Math.max(1,Math.round(canvas.clientWidth*Math.min(devicePixelRatio,1.3)));
    const height=Math.max(1,Math.round(canvas.clientHeight*Math.min(devicePixelRatio,1.3)));
    if (canvas.width!==width || canvas.height!==height){canvas.width=width;canvas.height=height;}
    px+=(dx-px)*blend;py+=(dy-py)*blend;morph+=(index-morph)*blend;
    color.forEach((_,j)=>{color[j]+=(palettes[index][0][j]-color[j])*blend;highlight[j]+=(palettes[index][1][j]-highlight[j])*blend;});
    gl.viewport(0,0,width,height);gl.enable(gl.DEPTH_TEST);
    gl.clearColor(0,0,0,0);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
    gl.uniform2f(un.mouse,px,py);gl.uniform1f(un.time,time);gl.uniform1f(un.aspect,width/height);
    gl.uniform1f(un.scroll,scroll);gl.uniform1f(un.variant,morph);
    gl.uniform3fv(un.base,color);gl.uniform3fv(un.light,highlight);
    gl.drawElements(gl.TRIANGLES,indices.length,gl.UNSIGNED_SHORT,0);
    canvas.classList.add('painted');
  }
  function loop(now) {
    if(now-last>=32){time+=last?Math.min((now-last)/1000,.09):0;last=now;render(.11);}
    frame=requestAnimationFrame(loop);
  }
  function sync(){
    cancelAnimationFrame(frame); last=0;
    if (failed) return;
    stage.toggleAttribute('data-still',paused);
    button.setAttribute('aria-label',paused?'메인 모션 재생':'메인 모션 일시 정지');
    button.dataset.paused=String(paused);
    if (visible && !document.hidden){render();if(!paused) frame=requestAnimationFrame(loop);}
  }
  stage.addEventListener('signalchange',event=>{index=event.detail; if(paused)render();});
  stage.addEventListener('pointermove',e=>{
    if (paused || e.pointerType==='touch') return;
    const r=stage.getBoundingClientRect();dx=(e.clientX-r.left)/r.width*2-1;dy=1-(e.clientY-r.top)/r.height*2;
    stage.style.setProperty('--mx',dx.toFixed(3));stage.style.setProperty('--my',dy.toFixed(3));
  });
  stage.addEventListener('pointerleave',()=>{dx=dy=0;stage.style.removeProperty('--mx');stage.style.removeProperty('--my');});
  window.addEventListener('scroll',()=>{if(visible && !paused)scroll=Math.min(1,Math.max(0,-stage.getBoundingClientRect().top/stage.offsetHeight));},{passive:true});
  reduce.addEventListener('change',()=>{paused=reduce.matches;sync();});
  button.addEventListener('click',()=>{paused=!paused;sync();}); button.hidden=false;
  document.addEventListener('visibilitychange',sync);
  canvas.addEventListener('webglcontextlost',event=>{event.preventDefault();failed=true;cancelAnimationFrame(frame);canvas.classList.remove('painted');button.hidden=true;});
  new ResizeObserver(()=>render()).observe(canvas);
  new IntersectionObserver(entries=>{visible=entries[0].isIntersecting;sync();}).observe(stage);
  sync();
})();
