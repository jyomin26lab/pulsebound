// Three.js stage: the WebGL backend of DojoScene. The scene's 2D choreography (contact, pendulum, strikes, particles)
// still decides where everything is, in canvas pixels; this stage gives it depth, light, shadows, materials, bloom and a
// real camera. The plane z = 0 maps exactly onto the 2D canvas, so contact and hitboxes stay pixel-true.
// Draw calls arrive in immediate mode (bag, image, effects…) and claim pooled meshes; render() hides the rest.
import * as THREE from './vendor/three/three.module.min.js';
import { EffectComposer } from './vendor/three/EffectComposer.js';
import { RenderPass } from './vendor/three/RenderPass.js';
import { UnrealBloomPass } from './vendor/three/UnrealBloomPass.js';
import { ShaderPass } from './vendor/three/ShaderPass.js';
import { OutputPass } from './vendor/three/OutputPass.js';
import { RoomEnvironment } from './vendor/three/RoomEnvironment.js';
import { COMBO_COLORS } from './scene.mjs';

const FOV=30,TAN=Math.tan(FOV*Math.PI/360);
const colors=new Map(),linear=hex=>new THREE.Color(hex),cached=hex=>colors.get(hex)||colors.set(hex,linear(hex)).get(hex);
const rand=(a,b)=>a+Math.random()*(b-a);

/** A small canvas drawn once and used as a texture. */
export function paint(w,h,draw,color=true){
  const c=document.createElement('canvas');c.width=w;c.height=h;draw(c.getContext('2d'),w,h);
  const t=new THREE.CanvasTexture(c);if(color)t.colorSpace=THREE.SRGBColorSpace;return t;
}
export const glowTexture=()=>paint(128,128,(g,w)=>{const r=g.createRadialGradient(w/2,w/2,0,w/2,w/2,w/2);r.addColorStop(0,'#fff');r.addColorStop(.25,'rgba(255,255,255,.55)');r.addColorStop(1,'rgba(255,255,255,0)');g.fillStyle=r;g.fillRect(0,0,w,w);});
export const ringTexture=()=>paint(256,256,(g,w)=>{const r=g.createRadialGradient(w/2,w/2,0,w/2,w/2,w/2);r.addColorStop(0,'rgba(255,255,255,0)');r.addColorStop(.62,'rgba(255,255,255,0)');r.addColorStop(.84,'rgba(255,255,255,1)');r.addColorStop(.9,'rgba(255,255,255,.55)');r.addColorStop(1,'rgba(255,255,255,0)');g.fillStyle=r;g.fillRect(0,0,w,w);});
export const starTexture=()=>paint(256,256,(g,w)=>{
  const c=w/2,r=w*.48,k=r*.13,glow=g.createRadialGradient(c,c,0,c,c,r*.5);glow.addColorStop(0,'rgba(255,255,255,.9)');glow.addColorStop(1,'rgba(255,255,255,0)');
  g.fillStyle=glow;g.fillRect(0,0,w,w);g.fillStyle='#fff';g.translate(c,c);g.beginPath();
  g.moveTo(-r,0);g.lineTo(-k,-k);g.lineTo(0,-r*.75);g.lineTo(k,-k);g.lineTo(r,0);g.lineTo(k,k);g.lineTo(0,r*.75);g.lineTo(-k,k);g.closePath();g.fill();
});
// Dark, slightly mottled leather in vertical panels with stitched seams. Colour map and a normal map from the same height field.
export function leatherMaps(base,seam){
  const W=512,H=256,col=document.createElement('canvas'),hc=document.createElement('canvas');col.width=hc.width=W;col.height=hc.height=H;
  const g=col.getContext('2d'),k=hc.getContext('2d');let seed=7;const r=()=>(seed=(seed*16807)%2147483647)/2147483647;
  g.fillStyle=base;g.fillRect(0,0,W,H);k.fillStyle='#808080';k.fillRect(0,0,W,H);
  for(let i=0;i<420;i++){const x=r()*W,y=r()*H,s=4+r()*26,l=r()<.5;g.fillStyle=l?'rgba(255,240,220,.035)':'rgba(0,0,0,.06)';g.beginPath();g.ellipse(x,y,s*1.6,s,0,0,7);g.fill();k.fillStyle=l?'rgba(255,255,255,.05)':'rgba(0,0,0,.05)';k.beginPath();k.ellipse(x,y,s*1.6,s,0,0,7);k.fill();}
  for(let i=0;i<9000;i++){const x=r()*W,y=r()*H,v=r()<.5?255:0;k.fillStyle=`rgba(${v},${v},${v},.18)`;k.fillRect(x,y,1,1);}
  // Seams half a panel off the front, so the front panel carries the mark whole.
  for(let s=0;s<6;s++){const x=(s+.5)*W/6;
    g.fillStyle='rgba(0,0,0,.45)';g.fillRect(x-1.5,0,3,H);g.fillStyle='rgba(255,230,200,.09)';g.fillRect(x+1.5,0,1,H);
    k.fillStyle='#202020';k.fillRect(x-2,0,4,H);
    for(let y=4;y<H;y+=9)for(const d of [-6,5]){g.fillStyle=seam;g.fillRect(x+d,y,1.6,5);k.fillStyle='#e8e8e8';k.fillRect(x+d,y,2,5);}
  }
  for(const y of [7,H-9]){g.fillStyle='rgba(0,0,0,.35)';g.fillRect(0,y-1,W,3);k.fillStyle='#303030';k.fillRect(0,y-1,W,3);for(let x=2;x<W;x+=8){g.fillStyle=seam;g.fillRect(x,y+4,5,1.4);}}
  const src=k.getImageData(0,0,W,H).data,out=k.createImageData(W,H),h=(x,y)=>src[(((y+H)%H)*W+((x+W)%W))*4]/255;
  for(let y=0;y<H;y++)for(let x=0;x<W;x++){const dx=(h(x+1,y)-h(x-1,y))*2.2,dy=(h(x,y+1)-h(x,y-1))*2.2,l=Math.hypot(dx,dy,1),i=(y*W+x)*4;
    out.data[i]=(-dx/l*.5+.5)*255;out.data[i+1]=(dy/l*.5+.5)*255;out.data[i+2]=(1/l*.5+.5)*255;out.data[i+3]=255;}
  k.putImageData(out,0,0);
  const map=new THREE.CanvasTexture(col),normal=new THREE.CanvasTexture(hc);map.colorSpace=THREE.SRGBColorSpace;
  for(const t of [map,normal]){t.wrapS=THREE.RepeatWrapping;t.anisotropy=4;}
  return {map,normal};
}
export const glyph=(char,color)=>paint(256,256,(g,w)=>{g.fillStyle=color;g.font='700 190px "Noto Serif JP","Yu Mincho",serif';g.textAlign='center';g.textBaseline='middle';g.shadowColor='rgba(0,0,0,.35)';g.shadowBlur=6;g.fillText(char,w/2,w*.54);});
export const banner=char=>paint(128,224,(g,w,h)=>{
  g.fillStyle='#4b1d22';g.beginPath();g.moveTo(0,0);g.lineTo(w,0);g.lineTo(w,h);g.lineTo(w/2,h*.85);g.lineTo(0,h);g.closePath();g.fill();
  g.strokeStyle='#dba46c';g.lineWidth=5;g.beginPath();g.moveTo(6,4);g.lineTo(w-6,4);g.lineTo(w-6,h-12);g.lineTo(w/2,h*.85-6);g.lineTo(6,h-12);g.closePath();g.stroke();
  for(let i=0;i<500;i++){g.fillStyle=`rgba(${Math.random()<.5?0:255},${Math.random()<.5?0:200},120,.05)`;g.fillRect(Math.random()*w,Math.random()*h,2,1);}
  g.fillStyle='#e8b97c';g.font='700 74px "Noto Serif JP","Yu Mincho",serif';g.textAlign='center';g.textBaseline='middle';g.fillText(char,w/2,h*.42);
});
export const coinFace=()=>paint(128,128,(g,w)=>{
  const c=w/2,disc=g.createRadialGradient(c*.7,c*.6,4,c,c,c);disc.addColorStop(0,'#fff3b0');disc.addColorStop(.6,'#ffcc3c');disc.addColorStop(1,'#b97a10');
  g.fillStyle=disc;g.fillRect(0,0,w,w);g.strokeStyle='#8a5a08';g.lineWidth=7;g.beginPath();g.arc(c,c,c-9,0,7);g.stroke();
  g.fillStyle='#8a5a08';g.beginPath();g.moveTo(c+6,c-38);g.lineTo(c-20,c+6);g.lineTo(c-2,c+6);g.lineTo(c-8,c+38);g.lineTo(c+20,c-6);g.lineTo(c+2,c-6);g.closePath();g.fill();
});

export const FIRE=`varying vec2 vUv;uniform float uTime,uHeat,uHot,uSeed,uAspect,uGlow;
float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
// One row of flame tongues: each column is a teardrop that flickers in height and sways more toward its tip.
float row(float x,float y,float seed){
  float id=floor(x),c=fract(x)-.5,r=h(vec2(id,seed));
  float tall=(.4+.6*r)*(.5+.5*uHeat)*(.8+.2*sin(uTime*(6.+r*4.)+r*9.)),k=y/tall;
  if(k>=1.)return 0.;
  float sway=(n(vec2(id*3.7+seed,y*2.5-uTime*2.6))-.5)*.7*k,width=.46*sqrt(1.-k)*(1.-.35*k);
  return smoothstep(width,width*.35,abs(c+sway))*(1.-k*k);
}
void main(){
  float x=vUv.x*uAspect*.9,y=vUv.y;
  float f=max(row(x+uSeed,y,uSeed),.85*row(x*1.3+.5+uSeed,y*1.15,uSeed+3.));
  float heat=f*(1.-y*.6);
  vec3 col=mix(vec3(1.,.12,.02),vec3(1.,.45,.07),smoothstep(.15,.55,heat));
  col=mix(col,mix(vec3(1.,.82,.42),vec3(.6,.96,1.),uHot),smoothstep(.6,.95,heat));
  gl_FragColor=vec4(col*f*(.8+1.2*heat)*uHeat+vec3(1.,.3,.1)*pow(clamp(1.-y,0.,1.),3.)*.07*uGlow*uHeat,1.);
}`;
export const BEAM_V=`varying vec3 vN,vV;varying float vY;void main(){vY=uv.y;vec4 mv=modelViewMatrix*vec4(position,1.);vN=normalize(normalMatrix*normal);vV=normalize(-mv.xyz);gl_Position=projectionMatrix*mv;}`;
export const BEAM_F=`varying vec3 vN,vV;varying float vY;uniform vec3 uColor;uniform float uPower,uTime;
void main(){float edge=pow(abs(dot(vN,vV)),2.2),fall=pow(clamp(vY,0.,1.),1.4);float drift=.82+.18*sin(vY*18.-uTime*.6+vN.x*4.);gl_FragColor=vec4(uColor*edge*fall*drift*uPower,1.);}`;
export const POINT_V=`attribute float aSize;attribute vec4 aColor;varying vec4 vColor;uniform float uScale;
void main(){vColor=aColor;vec4 mv=modelViewMatrix*vec4(position,1.);gl_Position=projectionMatrix*mv;gl_PointSize=aSize*uScale/max(1.,-mv.z);}`;
export const POINT_F=`varying vec4 vColor;void main(){float d=length(gl_PointCoord-.5)*2.;if(d>1.)discard;float a=smoothstep(1.,0.,d);a=a*a*.45+smoothstep(.34,0.,d);gl_FragColor=vec4(vColor.rgb*a*vColor.a,1.);}`;
// Final grade: vignette, the combo edge, Flow warmth, the beat tint, the combo-break edge, the critical flash, a whisper of grain.
const GRADE={uniforms:{tDiffuse:{value:null},uAspect:{value:1},uEdge:{value:new THREE.Vector4()},uBreak:{value:0},uFlash:{value:0},uFlow:{value:0},uBeat:{value:new THREE.Vector4()},uTime:{value:0},uSplit:{value:0}},
  vertexShader:`varying vec2 vUv;void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
  fragmentShader:`varying vec2 vUv;uniform sampler2D tDiffuse;uniform float uAspect,uBreak,uFlash,uFlow,uTime,uSplit;uniform vec4 uEdge,uBeat;
  void main(){
    vec2 d=vUv-.5;vec4 c=texture2D(tDiffuse,vUv);
    if(uSplit>0.){c.r=texture2D(tDiffuse,vUv+d*uSplit).r;c.b=texture2D(tDiffuse,vUv-d*uSplit).b;}
    vec2 p=d*vec2(uAspect,1.);float r=length(p)/length(vec2(uAspect,1.)*.5);
    c.rgb*=1.-smoothstep(.45,1.15,r)*.42;
    c.rgb=mix(c.rgb,uEdge.rgb,smoothstep(.5,1.,r)*uEdge.a);
    c.rgb+=vec3(1.,.62,.3)*uFlow*(1.-smoothstep(0.,.75,length((vUv-vec2(.5,.3))*vec2(uAspect,1.))/uAspect));
    c.rgb=mix(c.rgb,uBeat.rgb,uBeat.a);
    c.rgb=mix(c.rgb,vec3(.69,.06,.045),smoothstep(.42,1.,r)*uBreak);
    c.rgb=mix(c.rgb,vec3(1.,.97,.9),uFlash);
    c.rgb+=(fract(sin(dot(vUv*1000.+uTime,vec2(12.9898,78.233)))*43758.5453)-.5)*.018;
    gl_FragColor=c;
  }`};

export class Stage3D{
  constructor(overlay,scene){
    this.scene=scene;this.canvas=document.createElement('canvas');this.canvas.className='stage-gl';this.canvas.setAttribute('aria-hidden','true');
    this.canvas.style.pointerEvents='none';overlay.before(this.canvas);
    const r=this.renderer=new THREE.WebGLRenderer({canvas:this.canvas,antialias:true,powerPreference:'high-performance'});
    r.toneMapping=THREE.NeutralToneMapping;r.shadowMap.enabled=true;r.shadowMap.type=THREE.PCFSoftShadowMap;r.info.autoReset=false;
    this.canvas.addEventListener('webglcontextlost',event=>{event.preventDefault();if(scene.gl===this)scene.gl=null;this.canvas.remove();});
    const world=this.world=new THREE.Scene();world.background=linear('#140d12');
    world.environment=new THREE.PMREMGenerator(r).fromScene(new RoomEnvironment(),.04).texture;world.environmentIntensity=.35;
    this.camera=new THREE.PerspectiveCamera(FOV,1,10,20000);
    this.P=new THREE.Matrix4();this.M=new THREE.Matrix4();this.T=new THREE.Matrix4();this.flipY=new THREE.Matrix4().makeScale(1,-1,1);this.v=new THREE.Vector3();
    this.textures=new Map();this.rimColor={value:new THREE.Color(.42,.5,.62)};this.floorFade={floor:{value:0},fade:{value:100}};this.mirror=new THREE.Matrix4();this.venues=new Map();this.frameNo=0;this.D=1000;
    this.tex={glow:glowTexture(),ring:ringTexture(),star:starTexture()};
    this.buildLights();this.buildRoom();this.buildBag();this.buildFighters();this.buildEffects();
    this.composer=new EffectComposer(r);this.composer.addPass(new RenderPass(world,this.camera));
    this.bloom=new UnrealBloomPass(new THREE.Vector2(256,256),.45,.35,.95);this.composer.addPass(this.bloom);
    this.grade=new ShaderPass(GRADE);this.composer.addPass(this.grade);this.composer.addPass(new OutputPass());
  }
  buildLights(){
    const w=this.world;
    this.hemi=new THREE.HemisphereLight('#ffe7cc','#2a1820',1.25);w.add(this.hemi);
    this.key=new THREE.SpotLight('#ffc792',2.4,0,.75,.85,0);w.add(this.key,this.key.target);
    this.back=new THREE.SpotLight('#ffb27a',1.4,0,.5,.8,0);this.back.castShadow=true;this.back.shadow.bias=-.0004;this.back.shadow.normalBias=1.5;w.add(this.back,this.back.target);
    this.rim=new THREE.DirectionalLight('#8fd6ff',1.7);w.add(this.rim,this.rim.target);
    this.impactLight=new THREE.PointLight('#ffd59a',0,0,0);this.fireLight=new THREE.PointLight('#ff6a2a',0,0,0);w.add(this.impactLight,this.fireLight);
  }
  buildRoom(){
    const w=this.world,plane=new THREE.PlaneGeometry(1,1);
    this.backdrop=new THREE.Mesh(plane,new THREE.MeshBasicMaterial({color:'#fff'}));this.backdrop.renderOrder=-10;w.add(this.backdrop);
    this.floor=new THREE.Mesh(plane,new THREE.ShadowMaterial({color:'#12060a',opacity:.5,depthWrite:false}));this.floor.rotation.x=-Math.PI/2;this.floor.receiveShadow=true;w.add(this.floor);
    const blobTex=paint(128,128,(g,s)=>{const r=g.createRadialGradient(s/2,s/2,0,s/2,s/2,s/2);r.addColorStop(0,'rgba(8,4,6,1)');r.addColorStop(.55,'rgba(8,4,6,.6)');r.addColorStop(1,'rgba(8,4,6,0)');g.fillStyle=r;g.fillRect(0,0,s,s);});
    this.blobs=[0,1,2].map(()=>{const m=new THREE.Mesh(plane,new THREE.MeshBasicMaterial({map:blobTex,transparent:true,depthWrite:false,color:'#000'}));m.rotation.x=-Math.PI/2;m.renderOrder=1;w.add(m);return m;});
    // Lantern beams: open cones of soft additive light, brightest at the lantern.
    const beamGeo=new THREE.CylinderGeometry(.1,1,1,32,1,true);
    this.beams=[.08,.89].map(x=>{const m=new THREE.Mesh(beamGeo,new THREE.ShaderMaterial({vertexShader:BEAM_V,fragmentShader:BEAM_F,uniforms:{uColor:{value:linear('#ffb560')},uPower:{value:0},uTime:{value:0}},transparent:true,depthWrite:false,blending:THREE.AdditiveBlending}));m.userData.x=x;m.renderOrder=2;w.add(m);return m;});
    // Paper lanterns: ribbed lathe body glowing from inside, lacquered caps, a cord to the ceiling.
    const body=new THREE.LatheGeometry([[0,-.5],[.3,-.47],[.46,-.3],[.5,0],[.46,.3],[.3,.47],[0,.5]].map(([x,y])=>new THREE.Vector2(x,y)),28);
    const paper=new THREE.MeshStandardMaterial({color:'#ffb070',emissive:'#ff7a30',emissiveIntensity:2.2,roughness:.9}),lacquer=new THREE.MeshStandardMaterial({color:'#1a0d0e',roughness:.35,metalness:.2});
    const cap=new THREE.CylinderGeometry(.3,.3,.08,20),rib=new THREE.TorusGeometry(1,.012,6,32),cord=new THREE.CylinderGeometry(.012,.012,1,6);
    this.lanterns=this.beams.map(()=>{const g=new THREE.Group(),b=new THREE.Mesh(body,paper);g.add(b);
      for(const y of [-.52,.52]){const c=new THREE.Mesh(cap,lacquer);c.position.y=y;g.add(c);}
      for(const y of [-.3,-.12,.06,.24]){const r=new THREE.Mesh(rib,lacquer),k=Math.sqrt(Math.max(0,1-(y/.5)**2))*.5+.006;r.scale.setScalar(k);r.rotation.x=Math.PI/2;r.position.y=y;g.add(r);}
      const c=new THREE.Mesh(cord,lacquer);c.position.y=1.5;c.scale.y=2;g.add(c);w.add(g);return g;});
    const cloth=new THREE.PlaneGeometry(1,1,1,6);
    this.banners=['心','技','体'].map(char=>{const m=new THREE.Mesh(cloth,new THREE.MeshStandardMaterial({map:banner(char),alphaTest:.5,side:THREE.DoubleSide,roughness:.95}));w.add(m);return m;});
    const fire=seed=>{const m=new THREE.Mesh(plane,new THREE.ShaderMaterial({vertexShader:`varying vec2 vUv;void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,fragmentShader:FIRE,
      uniforms:{uTime:{value:0},uHeat:{value:0},uHot:{value:0},uSeed:{value:seed},uAspect:{value:4},uGlow:{value:seed?0:1}},transparent:true,depthWrite:false,blending:THREE.AdditiveBlending}));m.renderOrder=20;w.add(m);return m;};
    this.fires=[fire(0),fire(7.3)];
  }
  buildBag(){
    const L=leatherMaps('#3b4752','rgba(214,186,150,.55)'),R=leatherMaps('#73453b','rgba(242,206,145,.6)');
    const leather=new THREE.MeshStandardMaterial({map:L.map,normalMap:L.normal,normalScale:new THREE.Vector2(.9,.9),roughness:.58,metalness:0});
    this.mats={
      plain:{leather,band:new THREE.MeshStandardMaterial({color:'#b45f46',roughness:.55}),metal:new THREE.MeshStandardMaterial({color:'#a9a39a',metalness:.9,roughness:.32}),decal:new THREE.MeshStandardMaterial({map:glyph('心','#d9bf98'),transparent:true,roughness:.7,polygonOffset:true,polygonOffsetFactor:-2})},
      reinforced:{leather:new THREE.MeshStandardMaterial({map:R.map,normalMap:R.normal,normalScale:new THREE.Vector2(.9,.9),roughness:.5}),band:new THREE.MeshStandardMaterial({color:'#e0b46e',metalness:.85,roughness:.3}),metal:new THREE.MeshStandardMaterial({color:'#f2ce91',metalness:.95,roughness:.25}),decal:new THREE.MeshStandardMaterial({map:glyph('力','#f2ce91'),transparent:true,roughness:.6,polygonOffset:true,polygonOffsetFactor:-2})}
    };
    this.kit={};
    this.bags=[0,1].map(()=>{
      const g=new THREE.Group();g.matrixAutoUpdate=false;
      const part=(name,mesh)=>{mesh.name=name;mesh.castShadow=true;g.add(mesh);g[name]=mesh;return mesh;};
      part('body',new THREE.Mesh(undefined,leather));part('bandTop',new THREE.Mesh());part('bandLow',new THREE.Mesh());
      part('rivets',new THREE.InstancedMesh(new THREE.SphereGeometry(1,8,6),undefined,24));part('rim',new THREE.Mesh());part('rings',new THREE.InstancedMesh(new THREE.TorusGeometry(1,.22,8,16),undefined,4));
      part('decal',new THREE.Mesh()).castShadow=false;this.world.add(g);
      g.mirror=new THREE.Mesh(undefined,this.reflection({map:leather.map,opacity:.32}));g.mirror.matrixAutoUpdate=false;this.world.add(g.mirror);return g;});
    this.ghostBags=[0,1,2,3,4].map(()=>{const m=new THREE.Mesh(undefined,new THREE.MeshStandardMaterial({map:L.map,transparent:true,depthWrite:false,roughness:.6}));m.matrixAutoUpdate=false;this.world.add(m);return m;});
    this.links=new THREE.InstancedMesh(new THREE.TorusGeometry(1,.28,6,14),this.mats.plain.metal,96);this.links.castShadow=true;this.links.frustumCulled=false;this.world.add(this.links);
    this.swivel=new THREE.Mesh(new THREE.CylinderGeometry(1,1.3,1,16),this.mats.plain.metal);this.swivel.matrixAutoUpdate=false;this.world.add(this.swivel);
  }
  // The bag is modelled in canvas pixels, top centre at the origin, so it is rebuilt only when its size changes.
  shapeBag(width,height){
    const key=Math.round(width)+'x'+Math.round(height);if(this.kit.key===key)return;
    for(const g of Object.values(this.kit))g?.dispose?.();
    const r=width/2,profile=[[0,-1],[.3,-1],[.44,-.992],[.49,-.976],[.5,-.95],[.506,-.75],[.506,-.5],[.5,-.25],[.5,-.06],[.48,-.022],[.42,-.006],[0,0]];
    const body=new THREE.LatheGeometry(profile.map(([x,y])=>new THREE.Vector2(x*width,y*height)),40,Math.PI);
    const band=new THREE.CylinderGeometry(r*1.035,r*1.035,9,40,1,true),rim=new THREE.TorusGeometry(r*.84,Math.max(1.2,width*.025),8,40);
    const decal=new THREE.CylinderGeometry(r*1.012,r*1.012,width*.62,16,1,true,-.62,1.24);
    this.kit={key,body,band,rim,decal};
    const m=new THREE.Matrix4(),q=new THREE.Quaternion(),s=new THREE.Vector3(),p=new THREE.Vector3();
    for(const g of this.bags){
      g.body.geometry=body;g.bandTop.geometry=band;g.bandLow.geometry=band;g.rim.geometry=rim;g.decal.geometry=decal;
      g.bandTop.position.y=-height*.15-4.5;g.bandLow.position.y=-height*.73-4.5;g.rim.rotation.x=Math.PI/2;g.rim.position.y=-1;
      g.decal.position.y=-height*.5;
      for(let i=0;i<24;i++){const a=(i%12)/12*Math.PI*2+.26,y=i<12?g.bandTop.position.y:g.bandLow.position.y;p.set(Math.sin(a)*r*1.05,y,Math.cos(a)*r*1.05);s.setScalar(Math.max(1,width*.022));g.rivets.setMatrixAt(i,m.compose(p,q.identity(),s));}
      for(let i=0;i<4;i++){const a=(i+.5)/4*Math.PI*2;p.set(Math.sin(a)*r*.8,5,Math.cos(a)*r*.8);q.setFromEuler(new THREE.Euler(0,a,0));s.setScalar(Math.max(2.5,width*.06));g.rings.setMatrixAt(i,m.compose(p,q,s));}
      g.rivets.instanceMatrix.needsUpdate=g.rings.instanceMatrix.needsUpdate=true;
    }
    for(const m of this.ghostBags)m.geometry=body;
    for(const g of this.bags)g.mirror.geometry=body;
  }
  /** Unlit, faded copy under the floor line: the polished-floor reflection. */
  reflection(options){
    const m=new THREE.MeshBasicMaterial({transparent:true,depthWrite:false,side:THREE.DoubleSide,...options}),u=this.floorFade;
    m.onBeforeCompile=sh=>{sh.uniforms.uFloor=u.floor;sh.uniforms.uFade=u.fade;
      sh.vertexShader=sh.vertexShader.replace('#include <common>','#include <common>\nvarying float vWY;').replace('#include <project_vertex>','#include <project_vertex>\nvWY=(modelMatrix*vec4(transformed,1.)).y;');
      sh.fragmentShader=sh.fragmentShader.replace('#include <common>','#include <common>\nvarying float vWY;uniform float uFloor,uFade;').replace('#include <alphatest_fragment>','diffuseColor.a*=smoothstep(uFloor-uFade,uFloor,vWY)*step(vWY,uFloor);\n#include <alphatest_fragment>');};
    m.customProgramCacheKey=()=>'pb-mirror';m.color.setScalar(.55);return m;
  }
  buildFighters(){
    const plane=new THREE.PlaneGeometry(1,1),blank=new THREE.Texture();
    this.sprites=[0,1,2,3,4,5].map(()=>{
      const m=new THREE.Mesh(plane,new THREE.MeshStandardMaterial({map:blank,emissiveMap:blank,emissive:'#fff',emissiveIntensity:.42,transparent:true,alphaTest:.04,side:THREE.DoubleSide,roughness:.92,metalness:0}));
      m.customDepthMaterial=new THREE.MeshDepthMaterial({map:blank,alphaTest:.5,depthPacking:THREE.RGBADepthPacking});m.matrixAutoUpdate=false;m.renderOrder=3;
      const rim=m.userData.rim={value:new THREE.Vector2()};
      m.material.onBeforeCompile=sh=>{sh.uniforms.uRimDir=rim;sh.uniforms.uRimColor=this.rimColor;
        sh.fragmentShader=sh.fragmentShader.replace('#include <common>','#include <common>\nuniform vec2 uRimDir;uniform vec3 uRimColor;')
          .replace('#include <emissivemap_fragment>','#include <emissivemap_fragment>\n#ifdef USE_MAP\n{float edge=clamp(diffuseColor.a-texture2D(map,vMapUv+uRimDir).a,0.,1.);totalEmissiveRadiance+=uRimColor*edge*diffuseColor.a;}\n#endif');};
      m.material.customProgramCacheKey=()=>'pb-rim';this.world.add(m);
      m.userData.mirror=new THREE.Mesh(plane,this.reflection({map:blank}));m.userData.mirror.matrixAutoUpdate=false;this.world.add(m.userData.mirror);return m;});
  }
  buildEffects(){
    const w=this.world,add=THREE.AdditiveBlending,plane=new THREE.PlaneGeometry(1,1);
    this.shards=new THREE.InstancedMesh(new THREE.OctahedronGeometry(1,0).scale(1.7,.42,.42),new THREE.MeshBasicMaterial({color:new THREE.Color(2.6,2.6,2.6),blending:add,transparent:true,depthWrite:false}),500);
    this.shards.frustumCulled=false;this.shards.renderOrder=12;this.shards.setColorAt(0,new THREE.Color());w.add(this.shards);
    const face=coinFace(),gold=new THREE.MeshStandardMaterial({color:'#ffcc3c',metalness:1,roughness:.28,emissive:'#5a3600',emissiveIntensity:.5});
    this.coins=new THREE.InstancedMesh(new THREE.CylinderGeometry(1,1,.2,24).rotateX(Math.PI/2),[gold,new THREE.MeshStandardMaterial({map:face,metalness:.85,roughness:.3,emissive:'#3a2600',emissiveMap:face,emissiveIntensity:.6}),gold],80);
    this.coins.frustumCulled=false;this.coins.castShadow=true;w.add(this.coins);
    const fx=(map,n,order)=>Array.from({length:n},()=>{const m=new THREE.Mesh(plane,new THREE.MeshBasicMaterial({map,blending:add,transparent:true,depthWrite:false}));m.renderOrder=order;w.add(m);return m;});
    this.rings=fx(this.tex.ring,8,11);this.stars=fx(this.tex.star,4,13);this.glows=fx(this.tex.glow,3,13);
    const max=480,geo=new THREE.BufferGeometry();
    geo.setAttribute('position',new THREE.BufferAttribute(new Float32Array(max*3),3).setUsage(THREE.DynamicDrawUsage));
    geo.setAttribute('aColor',new THREE.BufferAttribute(new Float32Array(max*4),4).setUsage(THREE.DynamicDrawUsage));
    geo.setAttribute('aSize',new THREE.BufferAttribute(new Float32Array(max),1).setUsage(THREE.DynamicDrawUsage));
    this.points=new THREE.Points(geo,new THREE.ShaderMaterial({vertexShader:POINT_V,fragmentShader:POINT_F,uniforms:{uScale:{value:1}},transparent:true,depthWrite:false,blending:add}));
    this.points.frustumCulled=false;this.points.renderOrder=14;this.points.userData.max=max;w.add(this.points);
  }
  resize(width,height,ratio,mobile){
    if(!width||!height)return;
    this.w=width;this.h=height;this.ratio=ratio;this.mobile=mobile;this.D=height/2/TAN;
    const dpr=Math.min(devicePixelRatio||1,mobile?1.5:2);
    this.renderer.setPixelRatio(dpr);this.renderer.setSize(width,height,false);this.composer.setPixelRatio(dpr);this.composer.setSize(width,height);
    this.back.shadow.camera.near=this.D*.3;this.back.shadow.camera.far=this.D*4;this.back.shadow.camera.updateProjectionMatrix();
    this.back.shadow.mapSize.setScalar(mobile?1024:2048);this.back.shadow.map?.dispose();this.back.shadow.map=null;
    this.camera.aspect=width/height;this.camera.far=this.D*4;this.camera.near=this.D*.05;this.camera.updateProjectionMatrix();
    this.P.makeTranslation(-width/2,height/2,0).multiply(this.flipY);
    this.points.material.uniforms.uScale.value=this.D*dpr;this.grade.uniforms.uAspect.value=width/height;
  }
  /** Screen pixel (x, y) at depth z (world units in front of the action plane) → world position. */
  at(x,y,z=0,out=this.v){const k=(this.D-z)/this.D;return out.set((x-this.w/2)*k,(this.h/2-y)*k,z);}
  // The 2D context's current transform, in canvas pixels.
  ctxMatrix(ctx){const m=ctx.getTransform(),r=this.ratio;return this.M.set(m.a/r,m.c/r,0,m.e/r,m.b/r,m.d/r,0,m.f/r,0,0,1,0,0,0,0,1);}
  frame(now,o){
    if(!this.w)return;
    this.now=now;this.o=o;this.used={sprites:0,bags:0,ghosts:0,blobs:0,links:0};this.pointCount=0;this.renderer.info.reset();
    const {w,h,D}=this,L=this.scene.layout,live=o.motion?now/1000:0,floorY=this.h/2-L.bottom;
    this.camera.position.set(0,0,D);this.camera.quaternion.identity();
    const c=o.camera;
    if(c&&(c.lens||c.lift||c.travel||c.rise||c.pitch||c.cant)){
      const cam=this.camera,F=new THREE.Vector3(c.x-w/2,h/2-c.y,0);
      cam.position.x-=.45*c.travel;cam.position.y+=.45*c.rise+c.lift;
      cam.position.sub(F).multiplyScalar(1/(1+c.lens)).add(F);
      const tilt=c.pitch*.065;cam.position.sub(F).applyAxisAngle(new THREE.Vector3(1,0,0),tilt).add(F);cam.rotateX(tilt);cam.rotateZ(-c.cant*1.3);
    }
    this.camera.updateMatrixWorld();
    // The venue painting hangs far back and a little oversized, so camera moves give it parallax without showing its edges.
    const tex=this.venue(o.venueArt||(o.lit?'dojo-brasier.webp':'dojo-quiet.webp'));
    if(tex?.image){const iw=tex.image.width,ih=tex.image.height,z=-D*.55,k=(D-z)/D,s=Math.max(w/iw,h/ih)*k*1.07;
      const mat=this.backdrop.material;if(mat.map!==tex){if(!mat.map)mat.needsUpdate=true;mat.map=tex;}
      this.backdrop.scale.set(iw*s,ih*s,1);this.backdrop.position.set(0,0,z);}
    this.backdrop.visible=!!tex?.image;
    const pulse=o.playing&&o.motion?Math.max(0,1-o.beatPhase*4)*o.energy:0;
    this.backdrop.material.color.setRGB(...(o.boss?[.86,.72,.8]:[.93,.9,.9]));
    this.floor.position.set(0,floorY,0);this.mirror.makeTranslation(0,floorY,0).multiply(new THREE.Matrix4().makeScale(1,-1,1)).multiply(new THREE.Matrix4().makeTranslation(0,-floorY,0));
    this.floorFade.floor.value=floorY;this.floorFade.fade.value=h*.3;this.floor.scale.set(w*6,D*3,1);
    // Lights: a warm key above and in front of Nova, a cool rim from behind the bag, both scaled to the stage.
    this.key.position.set(-w*.18,h*.95,D*.62);this.key.target.position.set(L.bagX-w/2-w*.1,floorY+h*.25,0);this.key.intensity=2.1+o.energy*.6+pulse*.5;
    this.back.position.set(-w*.25,h*2.1,-D*.5);this.back.target.position.set((L.heroX+L.bagX)/2-w/2,floorY,0);this.back.intensity=1.2+o.energy*.5;
    this.rim.position.set(w*.45,h*.35,-D*.9);this.rim.target.position.set(L.bagX-w/2,0,0);
    this.hemi.intensity=1.15+o.energy*.25;
    for(const b of this.beams){const x=b.userData.x,top=this.at(x*w,h*.08,-D*.12,new THREE.Vector3()),base=this.at(x*w,h*.9,-D*.12,new THREE.Vector3()),k=(D+D*.12)/D;
      b.visible=o.fx;b.position.set(top.x,(top.y+base.y)/2,-D*.12);b.scale.set(w*.105*k,top.y-base.y,w*.105*k);
      b.material.uniforms.uPower.value=.12+o.energy*.22+pulse*.22+Math.sin(live/1.8)*.015;b.material.uniforms.uTime.value=live;}
    this.lanterns.forEach((g,i)=>{const p=this.at(this.beams[i].userData.x*w,h*.06,-D*.12),s=Math.max(16,h*.075);g.position.copy(p);g.scale.setScalar(s);g.rotation.z=o.motion?Math.sin(live*.7+i*2)*.035:0;g.children[0].material.emissiveIntensity=1.8+o.energy*.8+pulse*1.4;});
    this.banners.forEach((m,i)=>{m.visible=i<o.tier;if(!m.visible)return;const p=this.at(w*(.17+i*.33),h*.18+34,-D*.08);m.position.copy(p);m.scale.set(36,62,1);m.rotation.set(0,o.motion?Math.sin(live*.9+i)*.18:0,o.motion?Math.sin(live*1.3+i*1.7)*.03:0);});
    // Fire bed: a bright front sheet over the floor line and a dimmer one deeper in the room.
    const heat=o.heat,top=h*(.07+.2*heat);
    this.fires.forEach((m,i)=>{const z=i?-D*.2:D*.08,k=(D-z)/D,tall=top*(i?1.1:1.45);m.visible=heat>.003;
      m.position.copy(this.at(w/2,h+6-tall/2,z));m.scale.set(w*k*1.04,tall*k,1);const u=m.material.uniforms;
      u.uTime.value=live+i*3;u.uHeat.value=Math.min(1,heat*4)*(i?.6:1)*(.6+.4*heat);u.uHot.value=heat>.85?1:0;u.uAspect.value=w/tall;});
    this.fireLight.position.set(L.bagX-w/2-w*.15,floorY+20,D*.1);this.fireLight.intensity=heat*5;this.fireLight.distance=h*1.4;
    // Dust in the lamp light, through the whole depth of the room: more motes as the song lifts.
    if(o.fx)for(let i=0;i<72;i++){const show=i<28?1:Math.min(1,Math.max(0,o.energy*80-i*1.1));if(!show)continue;
      const p=(now/(17000+i*400)+i/72)%1,z=(((i*.37)%1)-.55)*D*.9;
      this.point(w*((i*.173)%1)+Math.sin(now/3200+i)*15,h*(1-p),z,i%4?'#ffca82':'#f29859',show*Math.sin(p*Math.PI)*(.25+(i%3)*.1)*(1+pulse*1.5),(i%4?1.1:2.1)*5);}
    const g=this.grade.uniforms,b=(now-o.breakAt)/350,f=(now-o.flashAt)/110,edge=o.comboLevel&&o.fx?Math.min(.5,.1*o.comboLevel*(1.25-o.beatPhase*.5)):0;
    const ec=linear(COMBO_COLORS[o.comboLevel]);g.uEdge.value.set(ec.r,ec.g,ec.b,edge*.4);g.uFlow.value=o.flow?.05:0;
    g.uBeat.value.set(.92,.32,.07,o.playing&&o.beatPhase<.1&&o.motion?(.1-o.beatPhase)*.1*(.3+o.energy):0);
    g.uBreak.value=o.fx&&b>=0&&b<1?.3*(1-b):0;g.uFlash.value=o.fx&&f>=0&&f<1?.12*(1-f):0;g.uSplit.value=g.uFlash.value*.05;g.uTime.value=o.motion?now%1000:0;
    this.bloom.strength=.42+pulse*.18;
  }
  venue(path){
    let t=this.venues.get(path);
    if(!t){t=new THREE.TextureLoader().load(new URL('./'+path,import.meta.url).href,()=>{this.current=t;});t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=8;this.venues.set(path,t);}
    if(t.image?.width)this.current=t;
    return this.current;
  }
  texture(image){
    let e=this.textures.get(image);
    if(!e){if(!(image.naturalWidth||image.width))return null;const t=image instanceof HTMLCanvasElement?new THREE.CanvasTexture(image):new THREE.Texture(image);
      t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=4;t.needsUpdate=true;this.textures.set(image,e={t});}
    e.used=this.frameNo;return e.t;
  }
  /** ctx.drawImage, as a lit card standing a little in front of the bag (so a fist sinks into the leather, not behind it). */
  image(ctx,img,sx,sy,sw,sh,x,y,w,h){
    const m=this.sprites[this.used.sprites],t=m&&this.texture(img);if(!t)return;this.used.sprites++;
    const W=img.naturalWidth||img.width,H=img.naturalHeight||img.height;t.offset.set(sx/W,1-(sy+sh)/H);t.repeat.set(sw/W,sh/H);
    m.material.map=m.material.emissiveMap=m.customDepthMaterial.map=t;m.material.opacity=ctx.globalAlpha;m.castShadow=ctx.globalAlpha>.9;m.visible=true;
    const z=this.scene.layout.bagWidth*.62,k=(this.D-z)/this.D;
    m.matrix.makeScale(k,k,1).setPosition(0,0,z).multiply(this.P).multiply(this.ctxMatrix(ctx)).multiply(this.T.makeTranslation(x+w/2,y+h/2,0)).multiply(new THREE.Matrix4().makeScale(w,-h,1));
    m.userData.rim.value.set(Math.sign(ctx.getTransform().a)*3/W,2/H);
    const r=m.userData.mirror;r.visible=true;r.material.map=t;r.material.opacity=.3*ctx.globalAlpha;r.matrix.multiplyMatrices(this.mirror,m.matrix);
  }
  /** The heavy bag, under the 2D transform of DojoScene.bag (origin: top of the leather). Transparent copies are the motion blur. */
  bag(ctx,width,height,reinforced){
    this.shapeBag(width,height);
    const alpha=ctx.globalAlpha,world=new THREE.Matrix4().multiplyMatrices(this.P,this.ctxMatrix(ctx)).multiply(this.flipY);
    if(alpha<.99){const m=this.ghostBags[this.used.ghosts++];if(!m)return;m.visible=true;m.material.opacity=alpha;m.material.map=this.mats[reinforced?'reinforced':'plain'].leather.map;m.matrix.copy(world);return;}
    const g=this.bags[this.used.bags++];if(!g)return;g.visible=true;g.matrix.copy(world);g.mirror.matrix.multiplyMatrices(this.mirror,world);g.mirror.material.map=this.mats[reinforced?'reinforced':'plain'].leather.map;
    const s=this.mats[reinforced?'reinforced':'plain'];g.body.material=s.leather;g.bandTop.material=g.bandLow.material=s.band;g.rivets.material=g.rim.material=g.rings.material=s.metal;g.decal.material=s.decal;
  }
  /** Four chains from the swivel (origin) down to the rings on the bag's top, under DojoScene.bag's swing transform. */
  chains(ctx,length,width){
    const world=new THREE.Matrix4().multiplyMatrices(this.P,this.ctxMatrix(ctx)).multiply(this.flipY),link=Math.max(5,width*.1),m=new THREE.Matrix4(),q=new THREE.Quaternion(),s=new THREE.Vector3(link*.32,link*.55,link*.32),up=new THREE.Vector3(0,1,0);
    this.swivel.matrix.copy(world).multiply(m.makeScale(width*.06,10,width*.06));this.swivel.visible=true;
    const from=new THREE.Vector3(0,-8,0);
    for(let c=0;c<4;c++){const a=(c+.5)/4*Math.PI*2,to=new THREE.Vector3(Math.sin(a)*width*.4,5-length,Math.cos(a)*width*.4),dir=to.clone().sub(from),n=Math.max(2,Math.round(dir.length()/(link*.8)));
      q.setFromUnitVectors(up,dir.clone().normalize());
      for(let i=0;i<n&&this.used.links<96;i++){const p=from.clone().lerp(to,(i+.5)/n),turn=new THREE.Quaternion().setFromAxisAngle(up,i%2?Math.PI/2:0);
        this.links.setMatrixAt(this.used.links++,m.multiplyMatrices(world,new THREE.Matrix4().compose(p,q.clone().multiply(turn),s)));}}
  }
  /** Soft contact shadow on the floor under a fighter. */
  blob(ctx,x,y,radius,dark){
    const m=this.blobs[this.used.blobs++];if(!m)return;const t=ctx.getTransform(),r=this.ratio,px=(t.a*x+t.c*y+t.e)/r,py=(t.b*x+t.d*y+t.f)/r;
    m.visible=true;m.material.opacity=.8*dark;const z=this.scene.layout.bagWidth*.62,p=this.at(px,py,z);m.position.set(p.x,this.h/2-this.scene.layout.bottom+.5,z);m.scale.set(radius*2.2*Math.abs(t.a)/r,radius*.9,1);
  }
  point(x,y,z,color,alpha,size){
    if(this.pointCount>=this.points.userData.max||alpha<=0)return;const i=this.pointCount++,a=this.points.geometry.attributes,p=this.at(x,y,z),c=cached(color);
    a.position.setXYZ(i,p.x,p.y,p.z);a.aColor.setXYZW(i,c.r*2.2,c.g*2.2,c.b*2.2,alpha);a.aSize.setX(i,size);
  }
  /** Embers, Flow motes and leather dust (DojoScene.motes keeps their motion; z is their depth as a share of the camera distance). */
  embers(list,now){
    for(const e of list){const t=(now-e.at)/1000,k=t/e.life;this.point(e.x+Math.sin(t*2.6+e.sway)*e.wobble,e.y+e.vy*t,(e.z||0)*this.D,e.color,Math.sin(Math.PI*k)*.85,e.size*(1-k*.4)*(e.size>1.8?6:3.4));}
  }
  /** DojoScene.effects for one fighter: shards, coins, shock rings, contact stars and the knock-out glow, in 3D. */
  effects(actor,ctx,now){
    const t2=ctx.getTransform(),r=this.ratio,X=(x,y)=>(t2.a*x+t2.c*y+t2.e)/r,Y=(x,y)=>(t2.b*x+t2.d*y+t2.f)/r,flip=Math.sign(t2.a)||1;
    const m=new THREE.Matrix4(),q=new THREE.Quaternion(),s=new THREE.Vector3(),c=new THREE.Color(),unit=this.scene.layout.unit||40;
    let shards=this.used.shards||0,coins=this.used.coins||0;
    for(const p of actor.particles){const t=(now-p.time)/1000;if(t<0)continue;const fade=1-t/p.life;
      p.z??=rand(-.5,.5)*unit;p.vz??=rand(-.6,.9)*unit*3;p.axis??=new THREE.Vector3(rand(-1,1),rand(-1,1),rand(-1,1)).normalize();
      if(p.coin){if(coins>=80)continue;const x=p.x+p.vx*t,y=p.y+p.vy*t+620*t*t,pos=this.at(X(x,y),Y(x,y),p.z*.6+p.vz*t*.2),k=Math.min(1,fade*3)*p.size;
        this.coins.setMatrixAt(coins++,m.compose(pos,q.setFromEuler(new THREE.Euler(.3,t*p.spin,.2)),s.set(k,k,k)));continue;}
      if(shards>=500)continue;const x=p.x+p.vx*t,y=p.y+p.vy*t+90*t*t,pos=this.at(X(x,y),Y(x,y),p.z+p.vz*t);
      q.setFromAxisAngle(p.axis,p.angle+t*9);s.set(p.size*(.6+fade*.8),p.size*.9,p.size*.9);
      this.shards.setMatrixAt(shards,m.compose(pos,q,s));this.shards.setColorAt(shards++,c.set(p.color).multiplyScalar(fade));}
    this.used.shards=shards;this.used.coins=coins;
    let rings=this.used.rings||0,stars=this.used.stars||0,glows=this.used.glows||0,flare=null;
    for(const ring of actor.rings){const p=(now-ring.time)/340;if(p<0||!this.rings[rings])continue;const mesh=this.rings[rings++],rad=(10+p*70)*ring.size*1.25;
      mesh.visible=true;mesh.position.copy(this.at(X(ring.x,ring.y),Y(ring.x,ring.y),unit*.3));mesh.scale.set(rad*2,rad*2,1);mesh.rotation.set(0,.85*flip,0);
      mesh.material.color.set(ring.color).multiplyScalar(2.4*(1-p)**1.5);if(!flare||ring.time>flare.time)flare={...ring,p,x:X(ring.x,ring.y),y:Y(ring.x,ring.y)};}
    for(const st of actor.sparks){const p=(now-st.at)/130;if(p<0||!this.stars[stars])continue;const mesh=this.stars[stars++],rad=st.size*(.6+p*.8)*2;
      mesh.visible=true;mesh.position.copy(this.at(X(st.x,st.y),Y(st.x,st.y),unit*.5));mesh.scale.set(rad,rad,1);mesh.rotation.set(0,0,.2*flip);mesh.material.color.set(st.color).multiplyScalar(3*(1-p));}
    const ej=actor.ejection;if(ej?.koAt){const p=(now-ej.koAt)/450;if(p>=0&&p<1&&this.glows[glows]){const g=this.glows[glows++],rad=(ej.finisher?150:100)*(.5+p*.7)*2;
      g.visible=true;g.position.copy(this.at(X(ej.koX,ej.koY),Y(ej.koX,ej.koY),0));g.scale.set(rad,rad,1);g.material.color.set(ej.finisher?'#ffcd6e':'#fff0d7').multiplyScalar(2.2*(1-p)**2);}}
    this.used.rings=rings;this.used.stars=stars;this.used.glows=glows;
    // The newest shock lights the leather and Nova's arm for a few frames.
    if(flare&&(!this.flare||flare.time>=this.flare.time))this.flare=flare;
  }
  /** Where a canvas point of the action plane is on screen once the camera has moved (for the 2D text on top). */
  project(ctx,x,y){const t=ctx.getTransform(),r=this.ratio,v=this.v.set((t.a*x+t.c*y+t.e)/r-this.w/2,this.h/2-(t.b*x+t.d*y+t.f)/r,0).project(this.camera);return {x:(v.x+1)/2*this.w,y:(1-v.y)/2*this.h};}
  render(now){
    if(!this.w||!this.o)return;
    const u=this.used;
    this.bags.forEach((g,i)=>g.visible=g.mirror.visible=i<u.bags);this.ghostBags.forEach((m,i)=>m.visible=i<u.ghosts);this.sprites.forEach((m,i)=>m.visible=m.userData.mirror.visible=i<u.sprites);this.blobs.forEach((m,i)=>m.visible=i<u.blobs);
    this.swivel.visible=u.links>0;this.links.count=u.links;this.links.instanceMatrix.needsUpdate=true;
    this.shards.count=u.shards||0;this.shards.instanceMatrix.needsUpdate=true;if(this.shards.instanceColor)this.shards.instanceColor.needsUpdate=true;
    this.coins.count=u.coins||0;this.coins.instanceMatrix.needsUpdate=true;
    this.rings.forEach((m,i)=>m.visible=i<(u.rings||0));this.stars.forEach((m,i)=>m.visible=i<(u.stars||0));this.glows.forEach((m,i)=>m.visible=i<(u.glows||0));
    const a=this.points.geometry.attributes;this.points.geometry.setDrawRange(0,this.pointCount);for(const k of ['position','aColor','aSize'])a[k].needsUpdate=true;
    const f=this.flare,p=f?(now-f.time)/340:1;
    if(f&&p<1&&this.o.fx){this.impactLight.position.copy(this.at(f.x,f.y,(this.scene.layout.unit||40)*1.2));this.impactLight.color.set(f.color);this.impactLight.intensity=9*f.size*(1-p)**2;this.impactLight.distance=(this.scene.layout.unit||40)*6;}
    else this.impactLight.intensity=0;
    this.composer.render();
    // Canvas textures of past rivals are dropped once unused for ten seconds or so.
    if(++this.frameNo%600===0)for(const [img,e] of this.textures)if(img instanceof HTMLCanvasElement&&this.frameNo-e.used>600){e.t.dispose();this.textures.delete(img);}
  }
  /** Renderer diagnostics for QA. */
  stats(){const i=this.renderer.info;return {calls:i.render.calls,triangles:i.render.triangles,geometries:i.memory.geometries,textures:i.memory.textures,programs:i.programs?.length,
    dpr:this.renderer.getPixelRatio(),shadowMap:this.back.shadow.mapSize.x,shadowLights:1,passes:['render','bloom','grade','output'],size:[this.w,this.h]};}
}
