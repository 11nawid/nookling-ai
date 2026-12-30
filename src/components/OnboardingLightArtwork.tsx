import {useEffect,useRef} from 'react';

// The original Nookling wordmark is a texture mask; light, mist and lens
// streaks are calculated afresh on the GPU. No video or image of the effect.
const fragment=`
precision highp float;
uniform sampler2D logo, landscape;
uniform vec2 landscapeFit;
uniform float landscapeReady;
uniform vec2 size, pointer, burst;
uniform float time, influence, age;
float hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y);}
float fbm(vec2 p){return .54*noise(p)+.28*noise(p*2.07+7.)+.12*noise(p*4.15-3.)+.06*noise(p*8.4);}
float mask(vec2 uv){return texture2D(logo,clamp(uv,0.,1.)).a*step(0.,uv.x)*step(uv.x,1.)*step(0.,uv.y)*step(uv.y,1.);}
void main(){
 vec2 uv=gl_FragCoord.xy/size;
 float aspect=size.x/size.y;
 vec2 p=vec2((uv.x-.5)*aspect,uv.y-.5);
 // Keep the source fixed. Only the atmosphere and reflections are interactive.
 vec2 coords=vec2(max(aspect,1.05),1.);
 vec2 lamp=vec2(aspect<.8?1.07:1.045,aspect<.8?.66:.51);
 vec2 d=(uv-lamp)*coords;
 float r=length(d);
 // The luminous source extends vertically beyond the circular atmospheric falloff.
 float coreR=length(d*vec2(1.,aspect<.8?.75:.41));
 vec2 mouseDelta=(uv-pointer)*coords;
 float local=influence*exp(-dot(mouseDelta,mouseDelta)*5.2);
 float nearLamp=influence*exp(-length((pointer-lamp)*coords)*2.6);
 // The deformation fades to zero at the source, so rays remain attached to it.
 float anchored=smoothstep(.035,.4,r);
 float bend=local*anchored*(mouseDelta.y*.30+sin(mouseDelta.x*7.+time*.65)*.06);
 vec2 field=d+vec2(local*anchored*mouseDelta.x*.04,bend);
 float theta=atan(field.y,field.x);
 float mist=fbm(vec2(p.x*2.4+time*.055,p.y*5.8-time*.025)+vec2(local*mouseDelta.y*.55,local*mouseDelta.x*.85));
 float streaks=fbm(vec2(theta*12.+sin(r*2.8-time*.22)*.80,time*.09+r*.74));
 float cone=pow(max(0.,1.-abs(field.y)/(abs(field.x)*.52+.19)),1.7);
 float wave=exp(-abs(length((uv-burst)*vec2(aspect,1.))-age*.42)*15.)*exp(-age*1.45)*step(0.,age);
 float breath=.89+.10*sin(time*.8);
 float glow=exp(-r*2.7)*breath*(1.+nearLamp*.52);
 float scatter=exp(-r*1.35)*(.15+.85*cone)*(.40+.85*streaks)*(.52+mist*.95)*(1.+local*.85+nearLamp*.35);
 // The same canopy as the next chapter, graded into moonlit navy. The leaf
 // texture sways gently with the atmosphere, not with the fixed light source.
 vec2 leafWind=vec2(sin(uv.y*12.+time*.65)*.0024+local*mouseDelta.y*.006,cos(uv.x*11.+time*.48)*.0016+local*mouseDelta.x*.003);
 vec2 sceneUV=clamp((uv-.5)*landscapeFit+.5+leafWind,vec2(.001),vec2(.999));
 vec3 scene=texture2D(landscape,sceneUV).rgb;
 float gray=dot(scene,vec3(.23,.62,.15));
 vec3 moonlit=mix(scene,vec3(gray),.64)*vec3(.155,.225,.335);
 // A little brighter at the canopy and edges; dark enough behind the wordmark.
 float scenicWeight=(.66+.25*smoothstep(.54,.99,uv.y))*(.72+.28*anchored);
 scenicWeight*=.52+.48*smoothstep(.015,.29,uv.y);
 vec3 col=vec3(.007,.011,.020)+vec3(.035,.060,.115)*mist*max(0.,1.-r*.46)+moonlit*scenicWeight*landscapeReady;
 col+=vec3(.18,.29,.57)*scatter*.59;
 col+=vec3(.32,.56,.94)*glow*.65;
 col+=vec3(.16,.27,.52)*local*exp(-r*.85)*(.20+mist*.60);
 col+=vec3(.58,.78,1.)*exp(-coreR*coreR*24.)*(.53+nearLamp*.12);
 col+=vec3(.80,.91,1.)*exp(-coreR*coreR*65.)*.94;
 float beam=exp(-abs(field.y+.075*anchored*sin(field.x*2.6+time*.22))*12.)*exp(-abs(field.x)*1.6)*(.5+mist*.55)*(1.+local*.68);
 col+=vec3(.25,.38,.70)*beam*.24;
 float fanned=exp(-r*1.8)*pow(cone,.8)*pow(streaks,2.1);
 col+=vec3(.28,.45,.84)*fanned*(.27+local*.35);
 float flare=exp(-abs(d.y)*115.)*exp(-abs(d.x)*1.7);
 col+=vec3(.42,.67,1.)*flare*.085;
 col+=vec3(.14,.32,.57)*wave*.23;
 // Preserve the exact geometry of the supplied brand mark, including eye cutouts.
 float markW=clamp(.42/aspect*1.36,.32,.57);
 float markH=markW*aspect*(350./1294.);
 vec2 mt=(uv-vec2(.5,.875))/vec2(markW,markH)+.5;
 float a=mask(mt);
 vec2 px=vec2(.002,.006);
 float halo=(mask(mt+vec2(px.x,0.))+mask(mt-vec2(px.x,0.))+mask(mt+vec2(0.,px.y))+mask(mt-vec2(0.,px.y)))*.25;

 float lit=clamp(.16+exp(-r*2.4)*1.10+scatter*.26+wave*.22+local*.17,0.,1.);
 float reflection=exp(-abs(mt.y-.56+.12*sin(mt.x*3.+time*.24))*4.8)*.10;
 vec3 metal=mix(vec3(.085,.115,.18),vec3(.95,.97,1.),lit)+reflection;
 float rim=max(0.,a-mask(mt+vec2(.0015,.0048)));
 col+=vec3(.22,.41,.85)*max(0.,halo-a)*lit*.38;
 col=mix(col,metal,a)+rim*vec3(.16,.23,.34)*lit;
 col+=vec3(.31,.49,.87)*beam*glow*.13;
 float vignette=1.-.39*smoothstep(.42,.83,length((uv-.5)*vec2(.92,1.)));
 col*=vignette;
 col+= (hash(gl_FragCoord.xy+floor(time*12.))-.5)*.008;
 gl_FragColor=vec4(clamp(col,0.,1.),1.);
}`;

function createRenderer(canvas:HTMLCanvasElement,image:HTMLImageElement,scenery:HTMLImageElement){
 const gl=canvas.getContext('webgl',{alpha:false,antialias:false,depth:false,powerPreference:'low-power',preserveDrawingBuffer:true});if(!gl)return null;
 function compile(kind:number,source:string){const sh=gl!.createShader(kind)!;gl!.shaderSource(sh,source);gl!.compileShader(sh);if(!gl!.getShaderParameter(sh,gl!.COMPILE_STATUS)){gl!.deleteShader(sh);return null;}return sh;}
 const v=compile(gl.VERTEX_SHADER,'attribute vec2 position;void main(){gl_Position=vec4(position,0.,1.);}');const f=compile(gl.FRAGMENT_SHADER,fragment);
 if(!v||!f){if(v)gl.deleteShader(v);if(f)gl.deleteShader(f);return null;}
 const program=gl.createProgram()!;gl.attachShader(program,v);gl.attachShader(program,f);gl.linkProgram(program);gl.deleteShader(v);gl.deleteShader(f);
 if(!gl.getProgramParameter(program,gl.LINK_STATUS)){gl.deleteProgram(program);return null;}
 gl.useProgram(program);const buffer=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,buffer);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,1,-1,-1,1,1,1]),gl.STATIC_DRAW);const a=gl.getAttribLocation(program,'position');gl.enableVertexAttribArray(a);gl.vertexAttribPointer(a,2,gl.FLOAT,false,0,0);
 const tex=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,tex);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,true);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,image);
 gl.uniform1i(gl.getUniformLocation(program,'logo'),0);
 const sceneryTexture=gl.createTexture();gl.activeTexture(gl.TEXTURE1);gl.bindTexture(gl.TEXTURE_2D,sceneryTexture);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,1,1,0,gl.RGBA,gl.UNSIGNED_BYTE,new Uint8Array([0,0,0,255]));gl.uniform1i(gl.getUniformLocation(program,'landscape'),1);gl.activeTexture(gl.TEXTURE0);
 const u=Object.fromEntries(['size','pointer','burst','time','influence','age','landscapeFit','landscapeReady'].map(k=>[k,gl.getUniformLocation(program,k)]));
 let sceneryUploaded=false;
 return {draw(w:number,h:number,t:number,x:number,y:number,amount:number,bx:number,by:number,age:number){if(gl.isContextLost())return false;const s=Math.min(1,850/w,680/h);const cw=Math.max(1,Math.round(w*s)),ch=Math.max(1,Math.round(h*s));if(canvas.width!==cw||canvas.height!==ch){canvas.width=cw;canvas.height=ch;}gl.viewport(0,0,cw,ch);if(!sceneryUploaded&&scenery.complete&&scenery.naturalWidth){gl.activeTexture(gl.TEXTURE1);gl.bindTexture(gl.TEXTURE_2D,sceneryTexture);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,scenery);gl.activeTexture(gl.TEXTURE0);sceneryUploaded=true;}const cover=sceneryUploaded?Math.max(w/scenery.naturalWidth,h/scenery.naturalHeight):1;gl.uniform2f(u.landscapeFit,sceneryUploaded?w/(scenery.naturalWidth*cover):1,sceneryUploaded?h/(scenery.naturalHeight*cover):1);gl.uniform1f(u.landscapeReady,sceneryUploaded?1:0);gl.uniform2f(u.size,cw,ch);gl.uniform2f(u.pointer,x,y);gl.uniform2f(u.burst,bx,by);gl.uniform1f(u.time,t);gl.uniform1f(u.influence,amount);gl.uniform1f(u.age,age);gl.drawArrays(gl.TRIANGLE_STRIP,0,4);return true;},dispose(){gl.deleteTexture(sceneryTexture);gl.deleteTexture(tex);gl.deleteBuffer(buffer);gl.deleteProgram(program);}};
}

export function OnboardingLightArtwork(){
 const root=useRef<HTMLDivElement>(null),canvas=useRef<HTMLCanvasElement>(null);
 useEffect(()=>{
  const el=root.current,cv=canvas.current;if(!el||!cv)return;
  const image=new Image();image.src='/assets/brand/logo.svg';const scenery=new Image();scenery.src='/assets/scenery/gallery.webp';
  let renderer:ReturnType<typeof createRenderer>=null,disposed=false,visible=true,raf=0,last=0,start=performance.now(),width=1,height=1,active=false,x=.92,y=.48,tx=.92,ty=.48,amount=0,bx=.5,by=.5,clickTime=-100,dirty=true;
  const reduced=matchMedia('(prefers-reduced-motion: reduce)');
  const resize=()=>{width=Math.max(1,el.clientWidth);height=Math.max(1,el.clientHeight);dirty=true;};const ro=new ResizeObserver(resize);ro.observe(el);resize();
  const io=new IntersectionObserver(([entry])=>{visible=entry.isIntersecting;dirty=true;});io.observe(el);
  const ready=()=>{if(disposed||renderer)return;try{renderer=createRenderer(cv,image,scenery)}catch{renderer=null;}dirty=true;};image.onload=ready;scenery.onload=()=>{dirty=true;};if(image.complete&&image.naturalWidth)ready();
  const move=(e:PointerEvent)=>{const b=el.getBoundingClientRect();active=e.clientX>=b.left&&e.clientX<=b.right&&e.clientY>=b.top&&e.clientY<=b.bottom;if(active){tx=(e.clientX-b.left)/b.width;ty=1-(e.clientY-b.top)/b.height;}dirty=true;};
  const leave=()=>{active=false;dirty=true};const click=(e:PointerEvent)=>{move(e);if(active&&!(e.target as HTMLElement).closest('a,button,input,textarea,select,label')){bx=tx;by=ty;clickTime=(performance.now()-start)/1000;el.dataset.burst=String(Math.round(performance.now()));dirty=true;}};
  const motionChange=()=>{dirty=true;};reduced.addEventListener('change',motionChange);addEventListener('pointermove',move,{passive:true});addEventListener('pointerdown',click,{passive:true});document.addEventListener('pointerleave',leave);
  const frame=(now:number)=>{if(disposed)return;raf=requestAnimationFrame(frame);if(!visible||document.hidden||now-last<45)return;if(reduced.matches&&!dirty)return;last=now;dirty=false;const t=reduced.matches?0:(now-start)/1000;const k=reduced.matches?1:.10;x+=(tx-x)*k;y+=(ty-y)*k;amount+=((active?1:0)-amount)*k;const a=reduced.matches?0:amount;const ok=renderer?.draw(width,height,t,x,y,a,bx,by,reduced.matches?20:Math.min(20,t-clickTime))??false;cv.style.opacity=ok?'1':'0';el.dataset.renderer=ok?'webgl':'css';if(!ok){el.style.setProperty('--mist-x',`${x*100}%`);el.style.setProperty('--mist-y',`${(1-y)*100}%`);el.style.setProperty('--mist-strength',String(a*.32));}};
  raf=requestAnimationFrame(frame);return()=>{disposed=true;cancelAnimationFrame(raf);ro.disconnect();io.disconnect();renderer?.dispose();image.onload=null;scenery.onload=null;reduced.removeEventListener('change',motionChange);removeEventListener('pointermove',move);removeEventListener('pointerdown',click);document.removeEventListener('pointerleave',leave);};
 },[]);
 return <div className="logo-light-art" ref={root} aria-hidden="true"><div className="logo-light-fallback"><img src="/assets/brand/logo.svg" alt=""/></div><canvas ref={canvas}/></div>;
}
