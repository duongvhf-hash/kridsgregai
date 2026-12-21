(() => {
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  const vertex = `
    attribute vec3 position;
    attribute vec3 normal;
    uniform vec2 rotation;
    uniform float aspect;
    uniform float time;
    varying vec3 p;
    varying vec3 n;
    vec3 turn(vec3 v) {
      float a=rotation.x, b=rotation.y;
      v=vec3(cos(a)*v.x+sin(a)*v.z,v.y,-sin(a)*v.x+cos(a)*v.z);
      return vec3(v.x,cos(b)*v.y-sin(b)*v.z,sin(b)*v.y+cos(b)*v.z);
    }
    void main() {
      p=turn(position); n=normalize(turn(normal));
      float z=4.8-p.z;
      gl_Position=vec4(p.x*3.05/aspect,p.y*3.05,(z-4.8)*.9,z);
    }`;
  const fragment = `
    precision mediump float;
    varying vec3 p;
    varying vec3 n;
    uniform float time;
    uniform float tint;
    void main() {
      vec3 N=normalize(n), V=normalize(vec3(0.,0.,4.8)-p);
      vec3 R=reflect(-V,N);
      float fres=pow(1.-max(dot(N,V),0.),3.);
      float bands=sin(R.y*13.+R.x*4.)*.5+.5;
      float soft=pow(max(0.,dot(R,normalize(vec3(-.6,.85,.5)))),14.);
      float strip=pow(max(0.,1.-abs(R.y*.8+R.x*.3-.35)),18.);
      float strip2=pow(max(0.,1.-abs(R.y+R.x*.45+.55)),28.);
      vec3 cool=mix(vec3(.13,.20,.51),vec3(.43,.72,1.),bands*.7+fres*.3);
      vec3 warm=mix(vec3(.42,.26,.78),vec3(1.,.58,.65),clamp(R.x*.5+.5,0.,1.));
      vec3 c=mix(cool,warm,clamp(.35+.3*sin(R.x*4.+R.z*3.)+tint*.12,0.,1.));
      c*=.62+.38*max(dot(N,normalize(vec3(-.5,.8,1.))),0.);
      c+=vec3(.75,.86,1.)*soft*1.25+vec3(.8,.75,1.)*strip*.85;
      c+=vec3(1.,.65,.49)*strip2*.8+fres*vec3(.27,.25,.49);
      gl_FragColor=vec4(pow(clamp(c,0.,1.),vec3(.82)),1.);
    }`;
  const TAU=Math.PI*2;
  const sub=(a,b)=>a.map((v,i)=>v-b[i]);
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const unit=a=>{const l=Math.hypot(...a)||1;return a.map(v=>v/l);};
  function geometry(kind) {
    const N=192,M=48, pos=[], norm=[], idx=[];
    function center(t) {
      if(kind==="image") return [1.04*Math.cos(t),1.04*Math.sin(t),.22*Math.sin(3*t)];
      if(kind==="video") return [1.02*Math.cos(t),1.02*Math.sin(t),.44*Math.sin(2*t)];
      const r=1.0+.39*Math.cos(3*t);
      return [r*Math.cos(2*t),r*Math.sin(2*t),.39*Math.sin(3*t)];
    }
    for(let i=0;i<N;i++){
      const t=i/N*TAU,c=center(t),T=unit(sub(center(t+.001),center(t-.001)));
      const U=unit(cross(T,[0,0,1])), V=unit(cross(T,U));
      for(let j=0;j<M;j++){
        const a=j/M*TAU;
        const n=U.map((v,k)=>v*Math.cos(a)+V[k]*Math.sin(a));
        const rib=1+.018*Math.cos(18*a+3*t);
        const radius=(kind==="image" ? .30 : kind==="video" ? .25 : .23)*rib;
        pos.push(...c.map((v,k)=>v+n[k]*radius));
        const tangent=U.map((v,k)=>-v*Math.sin(a)+V[k]*Math.cos(a));
        norm.push(...unit(n.map((v,k)=>v+.12*Math.sin(18*a+3*t)*tangent[k])));
        const x=i*M+j,y=((i+1)%N)*M+j,z=((i+1)%N)*M+(j+1)%M,w=i*M+(j+1)%M;
        idx.push(x,y,w,y,z,w);
      }
    }
    return {pos:new Float32Array(pos),norm:new Float32Array(norm),idx:new Uint16Array(idx)};
  }
  function mount(host, kind, interactive) {
    if(!host || host.querySelector(".live-scene")) return;
    host._disposeScene?.();
    const canvas=document.createElement("canvas");
    canvas.className="live-scene"; canvas.setAttribute("aria-hidden","true");
    const gl=canvas.getContext("webgl",{alpha:true,antialias:true,powerPreference:"low-power"});
    if(!gl) return;
    function shader(type,src) {
      const s=gl.createShader(type); gl.shaderSource(s,src); gl.compileShader(s);
      if(!gl.getShaderParameter(s,gl.COMPILE_STATUS)) { gl.deleteShader(s); return null; }
      return s;
    }
    const vs=shader(gl.VERTEX_SHADER,vertex),fs=shader(gl.FRAGMENT_SHADER,fragment);
    if(!vs || !fs) return;
    const program=gl.createProgram(); gl.attachShader(program,vs); gl.attachShader(program,fs); gl.linkProgram(program);
    if(!gl.getProgramParameter(program,gl.LINK_STATUS)) return;
    gl.useProgram(program);
    const mesh=geometry(kind);
    function attribute(name,data) {
      const b=gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER,b); gl.bufferData(gl.ARRAY_BUFFER,data,gl.STATIC_DRAW);
      const loc=gl.getAttribLocation(program,name); gl.enableVertexAttribArray(loc); gl.vertexAttribPointer(loc,3,gl.FLOAT,false,0,0);
    }
    attribute("position",mesh.pos); attribute("normal",mesh.norm);
    const ib=gl.createBuffer(); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,ib); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,mesh.idx,gl.STATIC_DRAW);
    const rot=gl.getUniformLocation(program,"rotation"), aspect=gl.getUniformLocation(program,"aspect"), tint=gl.getUniformLocation(program,"tint");
    gl.enable(gl.DEPTH_TEST); gl.clearColor(0,0,0,0);
    let x=-.4,y=.55,tx=x,ty=y,visible=false,playing=!reduced.matches,drag=null,frame=0,last=0,lost=false;
    host.append(canvas); host.classList.add("live-ready");
    function resize() {
      const r=host.getBoundingClientRect();
      const low=document.documentElement.dataset.performance==="low";
      const d=Math.min(devicePixelRatio||1,low?1:1.6);
      canvas.width=Math.max(1,Math.round(r.width*d)); canvas.height=Math.max(1,Math.round(r.height*d));
      draw(0);
    }
    function draw(now) {
      if(lost) return;
      gl.viewport(0,0,canvas.width,canvas.height); gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
      gl.useProgram(program);
      gl.uniform2f(rot,x,y); gl.uniform1f(aspect,canvas.width/canvas.height); gl.uniform1f(tint,kind==="image"?1:0);
      gl.drawElements(gl.TRIANGLES,mesh.idx.length,gl.UNSIGNED_SHORT,0);
    }
    function tick(now) {
      frame=0;
      if(!canvas.isConnected) { observer.disconnect(); ro.disconnect(); gl.getExtension("WEBGL_lose_context")?.loseContext(); return; }
      if(!visible || document.hidden || lost) return;
      const low=document.documentElement.dataset.performance==="low" || document.documentElement.dataset.motion==="off" || reduced.matches;
      if(!last || now-last>=32) {
        const dt=Math.min(.06,(now-(last||now))/1000); last=now;
        if(playing && !low && !drag) tx+=dt*.22;
        x+=(tx-x)*.13; y+=(ty-y)*.13; draw(now);
      }
      if((playing&&!low)||Math.abs(tx-x)+Math.abs(ty-y)>.001) frame=requestAnimationFrame(tick);
    }
    function wake(){if(!frame && visible && !lost) {last=0;frame=requestAnimationFrame(tick);}}
    const observer=new IntersectionObserver(entries=>{visible=entries[0].isIntersecting;if(visible) wake(); else if(frame){cancelAnimationFrame(frame);frame=0;}});
    observer.observe(host);
    const ro=new ResizeObserver(resize); ro.observe(host); resize();
    const visibility=()=>{if(!document.hidden) wake();};
    const motion=()=>{playing=!reduced.matches;wake();};
    document.addEventListener("visibilitychange",visibility);
    reduced.addEventListener("change",motion);
    host._disposeScene=()=>{
      if(frame) cancelAnimationFrame(frame);
      observer.disconnect(); ro.disconnect();
      document.removeEventListener("visibilitychange",visibility); reduced.removeEventListener("change",motion);
      canvas.remove(); host.querySelector(".scene-controls")?.remove(); host.classList.remove("live-ready");
      gl.getExtension("WEBGL_lose_context")?.loseContext();
    };
    canvas.addEventListener("webglcontextlost",e=>{e.preventDefault();lost=true;host.classList.remove("live-ready");});
    canvas.addEventListener("webglcontextrestored",()=>{canvas.remove();host.classList.remove("live-ready");mount(host,kind,interactive);});
    if(interactive) {
      const scrollView=document.getElementById("homeScreen");
      let priorScroll=scrollView?.scrollTop || 0;
      scrollView?.addEventListener("scroll",()=>{
        const next=scrollView.scrollTop;
        if(playing && !reduced.matches && document.documentElement.dataset.performance!=="low") {
          tx+=(next-priorScroll)*.0025; wake();
        }
        priorScroll=next;
      },{passive:true});
      canvas.removeAttribute("aria-hidden"); canvas.tabIndex=0; canvas.setAttribute("role","img");
      canvas.setAttribute("aria-label","Interactive 3D sculpture. Use arrow keys to rotate.");
      canvas.addEventListener("keydown",e=>{
        if(!["ArrowLeft","ArrowRight","ArrowUp","ArrowDown"].includes(e.key))return;
        e.preventDefault();
        if(e.key==="ArrowLeft")tx-=.2; if(e.key==="ArrowRight")tx+=.2;
        if(e.key==="ArrowUp")ty-=.2; if(e.key==="ArrowDown")ty+=.2; wake();
      });
      canvas.addEventListener("pointerdown",e=>{drag=[e.clientX,e.clientY];canvas.setPointerCapture(e.pointerId);wake();});
      canvas.addEventListener("pointermove",e=>{
        if(!drag)return;
        tx+=(e.clientX-drag[0])*.009; ty+=(e.clientY-drag[1])*.009;
        drag=[e.clientX,e.clientY];wake();
      });
      const end=()=>{drag=null;wake();};
      canvas.addEventListener("pointerup",end);canvas.addEventListener("pointercancel",end);
      const controls=document.createElement("div"); controls.className="scene-controls";
      controls.innerHTML='<span>Drag to rotate</span><button type="button" aria-label="Pause 3D motion" title="Pause 3D motion">Ⅱ</button><button type="button" aria-label="Reset 3D view" title="Reset 3D view">↺</button>';
      host.append(controls);
      const [pause,reset]=controls.querySelectorAll("button");
      function sync(){pause.textContent=playing?"Ⅱ":"▶";pause.setAttribute("aria-label",playing?"Pause 3D motion":"Play 3D motion");}
      pause.onclick=()=>{playing=!playing;sync();wake();};
      reset.onclick=()=>{tx=-.4;ty=.55;wake();};
      sync();
    }
  }
  const hero=document.querySelector(".experience-hero .prism-art");
  if(hero) mount(hero,"language",true);
  const spotlight=document.querySelector(".exp-spotlight");
  if(spotlight) {
    const update=()=>{
      const art=spotlight.querySelector(".spot-art");
      if(art && !art.querySelector(".live-scene")) {
        const kind=spotlight.dataset.model==="llm" ? "language" : spotlight.dataset.model;
        mount(art,kind,false);
      }
    };
    new MutationObserver(update).observe(spotlight,{attributes:true,attributeFilter:["data-model"],childList:true,subtree:false});
    update();
  }
  const release=document.querySelector(".release-heading");
  if(release) {
    const art=document.createElement("div");
    art.className="release-scene"; art.setAttribute("aria-hidden","true");
    release.append(art); mount(art,"video",false);
  }
})();
