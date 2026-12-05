// First-person stage (Three.js): the player's own fists and weapons, floating in without arms, strike the heavy bag on the beat.
// In menu mode the same room is seen from a slow third-person camera and Nova, a lit card of her painted poses, hits the bag.
// World in metres: the bag hangs over the origin, the eye stands at punching distance in front of it (+z).
// Every strike reads anticipation → impact → aftermath: the striking hand or weapon coils and warms as its note
// comes, lands on the input frame with a hit-stop, flash, shock and camera kick, then leaves dust, embers or a
// cooling scar. Each weapon draws its own shapes: knuckle rails (fists), a squash dome and sweat (gloves), a whip
// ribbon and crack (nunchaku), a wake and splinters (staff), a crescent and a burnt cut (bokken).
import * as THREE from './vendor/three/three.module.min.js';
import { EffectComposer } from './vendor/three/EffectComposer.js';
import { RenderPass } from './vendor/three/RenderPass.js';
import { UnrealBloomPass } from './vendor/three/UnrealBloomPass.js';
import { ShaderPass } from './vendor/three/ShaderPass.js';
import { OutputPass } from './vendor/three/OutputPass.js';
import { RoomEnvironment } from './vendor/three/RoomEnvironment.js';
import { paint, glowTexture, starTexture, leatherMaps, glyph, banner, coinFace, FIRE, BEAM_V, BEAM_F, POINT_V, POINT_F } from './stage3d.mjs';
import { COMBO_COLORS, MOVES } from './scene.mjs';
import { HERO_REACH, GUARD_FRONT } from './scene-layout.mjs';
import { HERO_SPRITES } from './sprites/hero-manifest.mjs';

const FX=1;// effects layer: left out of the opaque depth pre-pass that softens them
const R=.19,H=1.15,TOP=1.85,PIVOT=2.85,HIT_Y=1.3,EYE=new THREE.Vector3(0,1.52,1.35);
const clamp=(v,a=0,b=1)=>Math.min(b,Math.max(a,v)),ease=k=>k*k*(3-2*k),out3=k=>1-(1-k)**3;
const V=()=>new THREE.Vector3(),ZERO=new THREE.Vector3(),UP=new THREE.Vector3(0,1,0),ZAX=new THREE.Vector3(0,0,1),XAX=new THREE.Vector3(1,0,0);
const _a=V(),_b=V(),_c=V(),_d=V(),_e=V(),_f=V(),_dir=V(),_q=new THREE.Quaternion(),_q2=new THREE.Quaternion(),_m=new THREE.Matrix4(),_s=V(),_col=new THREE.Color();
const FOE_SMOKE=new THREE.Color('#2a1838');
const DUST={jar:new THREE.Color('#c49270'),fists:new THREE.Color('#b9a184'),gloves:new THREE.Color('#e8e2dc'),staff:new THREE.Color('#a48d73')};
export const ARCH={punch:'jab',auto:'jab',cross:'cross',hook:'hook',backfist:'hook',uppercut:'upper',leapPunch:'upper',kick:'heavy',roundhouse:'heavy',meiaLua:'heavy',axeKick:'heavy',cartwheel:'heavy'};
function mulberry(seed){return()=>{seed=seed+0x6D2B79F5|0;let t=Math.imul(seed^seed>>>15,1|seed);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296;};}

// Poses: p = [x, y] in screen units (-1..1) at a depth in metres; d = where the striking face points; u = back of the hand / spine.
// A strike: who strikes, where it lands (angle around the bag in degrees, height from chest), its approach d and up u at
// contact, a bulge for the smear arc, then the wind-up and the follow-through (a pose, or a shift along d from contact).
const FIST_GUARD={L:{p:[-.42,-.58,.42],d:[.12,.55,-1],u:[-1,.15,0]},R:{p:[.46,-.64,.38],d:[-.12,.55,-1],u:[1,.15,0]}};
const JAB={who:'L',at:[-14,.05],d:'aim',u:[0,1,0],wind:{p:[-.3,-.44,.34],d:[.06,.5,-1],u:[-1,.4,0]},follow:{shift:-.1},push:[.9,0,-.4,0]};
const CROSS={who:'R',at:[11,.04],d:'aim',u:[0,1,0],wind:{p:[.38,-.5,.3],d:[-.06,.5,-1],u:[1,.4,0]},follow:{shift:-.12},push:[1.4,0,.5,0]};
const HOOK={who:'R',at:[38,.03],d:[-1,0,-.45],u:[0,1,0],arc:[.2,0,-.12],wind:{p:[1,-.32,.5],d:[-.5,.2,-1],u:[0,1,0]},follow:{p:[-.4,-.28,.68],d:[-1,-.1,-.1],u:[0,1,0]},push:[.5,-1.4,2.2,0]};
const UPPER={who:'R',at:[6,-.16],d:[0,1,-.45],u:[0,0,-1],arc:[0,-.15,.05],wind:{p:[.26,-1.05,.42],d:[0,.25,-1],u:[0,-1,0]},follow:{p:[.12,.3,.68],d:[0,1,-.15],u:[0,0,-1]},push:[.55,0,.4,1]};
const OVERHAND={who:'R',at:[6,.12],d:[-.15,-.5,-1],u:[0,1,0],arc:[.1,.2,0],wind:{p:[.62,.3,.38],d:[-.2,.2,-1],u:[1,.5,.3]},follow:{p:[-.15,-.75,.7],d:[-.3,-1,-.5],u:[0,0,-1]},push:[1.8,.6,-.5,0]};
const KITS={
  fists:{anchor:.05,dent:[1,.05],weight:1,guard:FIST_GUARD,
    strikes:{jab:JAB,cross:CROSS,hook:HOOK,upper:UPPER,heavy:{...OVERHAND,dent:1.6}},
    ribbon:{core:[4,2.3,1.1],rim:[.45,.12,.03],width:.03,life:200}},
  gloves:{anchor:.085,dent:[1.6,.085],weight:1.1,guard:{L:{p:[-.38,-.5,.44],d:[.1,.5,-1],u:[-1,.2,0]},R:{p:[.42,-.56,.42],d:[-.1,.5,-1],u:[1,.2,0]}},
    strikes:{jab:JAB,cross:CROSS,hook:HOOK,upper:UPPER,heavy:OVERHAND},
    ribbon:{core:[3.6,1.5,1.2],rim:[.5,.07,.05],width:.05,life:220}},
  nunchaku:{anchor:.05,dent:[.9,.05],weight:1,guard:{L:FIST_GUARD.L,N:{p:[.44,-.56,.4],d:[.15,.95,-.35],u:[0,0,1]}},
    strikes:{jab:JAB,
      cross:{who:'N',at:[8,.04],d:[-.5,-.3,-1],u:[0,1,0],anchor:.55,arc:[.25,.3,-.1],wind:{p:[.72,.38,.42],d:[.35,.7,.6],u:[0,0,1]},follow:{p:[-.5,-.75,.5],d:[-1,-.6,-.2],u:[0,1,0]},push:[1.2,.6,-.8,0]},
      hook:{who:'N',at:[30,.05],d:[-.75,0,-1],u:[0,1,0],anchor:.55,arc:[.3,0,-.2],wind:{p:[.95,-.15,.46],d:[.7,.15,-.5],u:[0,1,0]},follow:{p:[-.7,-.25,.45],d:[-1,0,.3],u:[0,1,0]},push:[.6,-1.5,2.4,0]},
      upper:{who:'N',at:[0,-.12],d:[0,.5,-1],u:[0,0,1],anchor:.55,arc:[0,-.3,0],wind:{p:[.35,-.95,.44],d:[.2,-1,-.3],u:[0,0,1]},follow:{p:[.15,.6,.5],d:[0,1,.25],u:[0,0,1]},push:[.6,0,.4,1]},
      heavy:{who:'N',at:[0,.16],d:[0,-.6,-1],u:[0,1,0],anchor:.55,arc:[0,.35,.1],wind:{p:[.3,.6,.42],d:[0,1,.55],u:[0,0,1]},follow:{p:[.05,-.8,.55],d:[0,-1,-.25],u:[0,0,-1]},push:[1.6,0,0,0]}},
    ribbon:{core:[4.2,3,1.5],rim:[.32,.1,.02],width:.018,life:260}},
  // Two-handed weapons: p is the hands' centre; grips sit along the shaft (local -z points to the tip).
  staff:{anchor:.85,dent:[1.2,.06],weight:1.15,grips:{L:-.32,R:.02},base:-.3,guard:{W:{p:[.12,-.78,.52],d:[-.25,.45,-1],u:[0,1,0]}},
    strikes:{jab:{who:'W',at:[-4,.02],d:'aim',u:[0,1,0],wind:{shift:-.2},follow:{shift:-.06},push:[1.5,0,0,0]},
      cross:{who:'W',at:[6,-.06],d:'aim',u:[0,1,0],wind:{shift:-.22},follow:{shift:-.06},push:[1.6,0,0,0]},
      hook:{who:'W',at:[34,0],d:[.4,.02,-1],u:[0,1,0],anchor:.72,wind:{p:[.5,-.62,.52],d:[1,.05,-.35],u:[0,1,0]},follow:{p:[-.3,-.62,.52],d:[-1,-.05,-.5],u:[0,1,0]},push:[.6,-1.8,2.8,0]},
      upper:{who:'W',at:[0,-.26],d:[0,.25,-1],u:[0,1,0],anchor:.72,wind:{p:[.08,-.85,.5],d:[0,-.6,-1],u:[0,1,0]},follow:{p:[.04,-.4,.52],d:[0,.85,-.55],u:[0,0,1]},push:[.8,0,0,1.2]},
      heavy:{who:'W',at:[0,.1],d:[0,-.2,-1],u:[0,1,0],anchor:.72,wind:{p:[.1,-.1,.5],d:[0,1,.25],u:[0,0,1]},follow:{p:[.02,-.8,.55],d:[0,-1,-.5],u:[0,0,-1]},push:[1.4,0,0,-.4]}},
    ribbon:{core:[3.2,1.9,.9],rim:[.36,.17,.06],life:260,swept:true}},
  bokken:{anchor:.62,dent:[.6,.04],weight:1,grips:{R:-.07,L:.09},base:-.3,guard:{W:{p:[.1,-.72,.5],d:[-.06,.62,-1],u:[0,1,.5]}},
    strikes:{jab:{who:'W',at:[0,.08],d:'aim',u:[0,1,0],anchor:.8,wind:{shift:-.2},follow:{shift:-.06},push:[1.1,0,0,0]},
      cross:{who:'W',at:[10,.06],d:[-.2,.4,-1],u:[.7,.7,0],wind:{p:[.5,.2,.5],d:[.3,1,.45],u:[0,0,1]},follow:{p:[-.4,-.85,.5],d:[-.6,-.55,-.6],u:[.5,.5,.6]},push:[.8,-.7,-.6,0],scar:[.6,.55,-.6,-.45]},
      hook:{who:'W',at:[32,.02],d:[.4,.02,-1],u:[1,0,.2],wind:{p:[.55,-.4,.5],d:[1,.1,-.25],u:[0,0,1]},follow:{p:[-.35,-.45,.5],d:[-1,-.05,-.3],u:[0,0,1]},push:[.5,-1.4,2,0],scar:[.8,0,-.8,0]},
      upper:{who:'W',at:[-6,-.12],d:[.1,.25,-1],u:[-.6,-.8,0],wind:{p:[-.4,-.9,.5],d:[-.6,-.7,-.5],u:[0,0,1]},follow:{p:[.4,.05,.5],d:[.6,.8,-.4],u:[0,0,1]},push:[.6,.8,.6,.8],scar:[-.6,-.5,.6,.55]},
      heavy:{who:'W',at:[0,.06],d:[0,-.12,-1],u:[0,1,0],wind:{p:[.05,.15,.48],d:[0,1,.35],u:[0,0,1]},follow:{p:[0,-.85,.52],d:[0,-.7,-.7],u:[0,0,-1]},push:[1.2,0,0,-.5],scar:[0,.8,0,-.8]}},
    ribbon:{core:[5,4,2.6],rim:[.22,.05,.02],life:300,swept:true}}
};
// Where each striker aims from, in camera space (fists low beside the eye, the weapon's hands at the centre).
const AIM={L:new THREE.Vector3(-.12,-.2,-.25),R:new THREE.Vector3(.12,-.2,-.25),W:new THREE.Vector3(0,-.45,-.1),N:new THREE.Vector3(.15,-.2,-.25)};
// A strike for the other side: x flips in every pose, and the bag swings and twists the other way.
const MIRRORS=new WeakMap(),flipX=a=>Array.isArray(a)?[-a[0],...a.slice(1)]:a,flipPose=s=>s&&s.shift==null?{...s,p:flipX(s.p),d:flipX(s.d),u:flipX(s.u)}:s;
function mirror(def){let m=MIRRORS.get(def);if(!m)MIRRORS.set(def,m={...def,who:{L:'R',R:'L'}[def.who]||def.who,at:[-def.at[0],def.at[1]],d:flipX(def.d),u:flipX(def.u),arc:flipX(def.arc),wind:flipPose(def.wind),follow:flipPose(def.follow),push:[def.push[0],-def.push[1],-def.push[2],def.push[3]],scar:def.scar&&[-def.scar[0],def.scar[1],-def.scar[2],def.scar[3]]});return m;}
const JAR_LEAD=1;// seconds a thrown jar flies before its note
const NOVA_M=.33;// menu: metres per sprite unit (Nova about 1.7 m tall)

// Procedural surfaces, drawn once.
function woodTexture(base,dark){return paint(64,512,g=>{g.fillStyle=base;g.fillRect(0,0,64,512);let s=11;const r=()=>(s=(s*16807)%2147483647)/2147483647;
  for(let i=0;i<60;i++){g.strokeStyle=`rgba(${dark},${.08+r()*.2})`;g.lineWidth=.6+r()*1.8;g.beginPath();const x=r()*64;g.moveTo(x,0);for(let y=0;y<=512;y+=32)g.lineTo(x+Math.sin(y/70+i)*2.5,y);g.stroke();}});}
function plankTexture(){const t=paint(512,512,g=>{let s=5;const r=()=>(s=(s*16807)%2147483647)/2147483647;
  for(let i=0;i<5;i++){const x=i*102.4,l=38+r()*14;g.fillStyle=`hsl(${22+r()*8} ${38+r()*10}% ${l*.42}%)`;g.fillRect(x,0,102.4,512);
    for(let k=0;k<26;k++){g.strokeStyle=`rgba(${r()<.5?'30,14,8':'255,214,170'},${.05+r()*.07})`;g.lineWidth=.8+r()*2;g.beginPath();const gx=x+r()*102;g.moveTo(gx,0);for(let y=0;y<=512;y+=64)g.lineTo(gx+Math.sin(y/90+k)*3,y);g.stroke();}
    const cut=r()*512;g.fillStyle='rgba(10,5,3,.65)';g.fillRect(x,cut,102.4,2);g.fillStyle='rgba(10,5,3,.7)';g.fillRect(x,0,2.5,512);}});
  t.wrapS=t.wrapT=THREE.RepeatWrapping;t.anisotropy=8;return t;}
const tapeTexture=()=>paint(128,64,g=>{g.fillStyle='#e9e2d2';g.fillRect(0,0,128,64);for(let x=-64;x<128;x+=14){g.fillStyle='rgba(120,100,80,.16)';g.beginPath();g.moveTo(x,0);g.lineTo(x+4,0);g.lineTo(x+36,64);g.lineTo(x+32,64);g.fill();}
  const r=mulberry(9);for(let i=0;i<300;i++){g.fillStyle=`rgba(90,70,50,${r()*.06})`;g.fillRect(r()*128,r()*64,2,1);}});
const puffTexture=()=>paint(128,128,(g,w)=>{let s=3;const r=()=>(s=(s*16807)%2147483647)/2147483647;
  for(let i=0;i<14;i++){const a=r()*6.28,d=r()*20,x=64+Math.cos(a)*d,y=64+Math.sin(a)*d,rad=26+r()*22,c=g.createRadialGradient(x,y,0,x,y,rad);c.addColorStop(0,'rgba(255,255,255,.22)');c.addColorStop(1,'rgba(255,255,255,0)');g.fillStyle=c;g.fillRect(0,0,w,w);}},false);
/** A rounded box (superellipsoid): e near 1 is round, lower is boxier. */
function blob(sx,sy,sz,e=.5,ws=18,hs=12){const g=new THREE.SphereGeometry(1,ws,hs),p=g.attributes.position,f=v=>Math.sign(v)*Math.abs(v)**e;
  for(let i=0;i<p.count;i++)p.setXYZ(i,f(p.getX(i))*sx,f(p.getY(i))*sy,f(p.getZ(i))*sz);g.computeVertexNormals();return g;}
/** A cylinder whose axis runs along z, from z0 to z1. */
const rod=(r0,r1,z0,z1,seg=10,open=false)=>new THREE.CylinderGeometry(r1,r0,Math.abs(z1-z0),seg,1,open).rotateX(-Math.PI/2).translate(0,0,(z0+z1)/2);

const DEPTH_FADE=`#include <packing>
uniform sampler2D uDepth;uniform vec2 uRes;uniform float uNear,uFar,uHasDepth,uSoft;
float softGap(float viewZ){if(uHasDepth<.5)return 99.;float z=perspectiveDepthToViewZ(texture2D(uDepth,gl_FragCoord.xy/max(uRes,vec2(1.))).x,uNear,uFar);return viewZ-z;}`;
const PUFF_V=`attribute vec4 aPuff;attribute vec3 aTint;varying vec2 vUv;varying vec4 vPuff;varying vec3 vTint;varying float vViewZ;
void main(){vUv=uv;vPuff=aPuff;vTint=aTint;vec3 c=vec3(instanceMatrix[3]);float s=length(vec3(instanceMatrix[0]));
  vec4 mv=modelViewMatrix*vec4(c,1.);float r=aPuff.z;mv.xy+=mat2(cos(r),sin(r),-sin(r),cos(r))*position.xy*s;vViewZ=mv.z;gl_Position=projectionMatrix*mv;}`;
const PUFF_F=DEPTH_FADE+`
uniform sampler2D uMap;varying vec2 vUv;varying vec4 vPuff;varying vec3 vTint;varying float vViewZ;
void main(){float a=texture2D(uMap,vUv).a*vPuff.y*(1.-vPuff.x)*min(1.,vPuff.x*8.);float fade=clamp(softGap(vViewZ)/uSoft,0.,1.);
  float rim=(1.-fade)*step(.02,fade);a*=fade;if(a<.004)discard;gl_FragColor=vec4(vTint*(1.+rim*1.6),a);}`;
const SHELL_V=`varying vec3 vN,vV;varying float vViewZ;void main(){vec4 mv=modelViewMatrix*vec4(position,1.);vN=normalize(normalMatrix*normal);vV=normalize(-mv.xyz+vec3(1e-5));vViewZ=mv.z;gl_Position=projectionMatrix*mv;}`;
const SHELL_F=DEPTH_FADE+`
uniform vec3 uColor;uniform float uAlpha;varying vec3 vN,vV;varying float vViewZ;
void main(){float f=1.-abs(dot(normalize(vN+vec3(1e-5)),vV));f=f*f*f;float gap=softGap(vViewZ),fade=clamp(gap/uSoft,0.,1.),rim=clamp(1.-abs(gap)/(uSoft*.6),0.,1.)*step(-uSoft,gap);
  vec3 c=uColor*(f*1.2+.08)*fade+uColor*rim*1.8;gl_FragColor=vec4(c*uAlpha,1.);}`;
const RIBBON_V=`attribute float aAge,aSide;varying float vAge,vSide;void main(){vAge=aAge;vSide=aSide;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`;
// Dark rim, hot core: the trail reads as a shape before any bloom. Swept trails (blades, staves) burn at the outer edge.
const RIBBON_F=`uniform vec3 uCore,uRim;uniform float uSwept;varying float vAge,vSide;
void main(){float life=1.-clamp(vAge,0.,1.),edge=uSwept>.5?vSide:1.-abs(vSide*2.-1.);float core=smoothstep(.55,1.,edge)*life;
  float a=life*life*(.2+.8*edge);if(a<.003)discard;gl_FragColor=vec4(mix(uRim,uCore,core),a);}`;
// Final grade (linear light): an optical shock ring, chromatic split on crits, vignette, combo edge, Flow warmth, beat, combo break, flash, grain.
const GRADE={uniforms:{tDiffuse:{value:null},uAspect:{value:1},uEdge:{value:new THREE.Vector4()},uBreak:{value:0},uFlash:{value:0},uFlow:{value:0},uBeat:{value:new THREE.Vector4()},uTime:{value:0},uSplit:{value:0},uShock:{value:new THREE.Vector4()}},
  vertexShader:`varying vec2 vUv;void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
  fragmentShader:`varying vec2 vUv;uniform sampler2D tDiffuse;uniform float uAspect,uBreak,uFlash,uFlow,uTime,uSplit;uniform vec4 uEdge,uBeat,uShock;
  void main(){
    vec2 uv=vUv;
    if(uShock.w>0.){vec2 q=(vUv-uShock.xy)*vec2(uAspect,1.);float r=length(q),s=(r-uShock.z)/.04,band=exp(-s*s);uv-=q/(r+1e-4)*band*uShock.w*.022/vec2(uAspect,1.);}
    vec2 d=uv-.5;vec4 c=texture2D(tDiffuse,uv);
    if(uSplit>0.){c.r=texture2D(tDiffuse,uv+d*uSplit).r;c.b=texture2D(tDiffuse,uv-d*uSplit).b;}
    vec2 p=d*vec2(uAspect,1.);float r=length(p)/length(vec2(uAspect,1.)*.5);
    c.rgb*=1.-smoothstep(.45,1.15,r)*.45;
    c.rgb=mix(c.rgb,uEdge.rgb,smoothstep(.5,1.,r)*uEdge.a);
    c.rgb+=vec3(1.,.62,.3)*uFlow*(1.-smoothstep(0.,.8,r));
    c.rgb=mix(c.rgb,uBeat.rgb,uBeat.a);
    c.rgb=mix(c.rgb,vec3(.69,.06,.045),smoothstep(.42,1.,r)*uBreak);
    c.rgb=mix(c.rgb,vec3(1.,.97,.9),uFlash);
    c.rgb+=(fract(sin(dot(vUv*1000.+uTime,vec2(12.9898,78.233)))*43758.5453)-.5)*.016;
    gl_FragColor=c;
  }`};

/** A pooled trail: two points per sample (a swept edge, or both sides of a tube), aged out in the shader. */
class Ribbon{
  constructor(n,uniforms){
    this.n=n;this.samples=Array.from({length:n},()=>({a:V(),b:V(),t:-1e9}));this.head=0;this.count=0;
    const g=new THREE.BufferGeometry();this.pos=new Float32Array(n*6);this.age=new Float32Array(n*2);const side=new Float32Array(n*2),idx=[];
    for(let i=0;i<n;i++){side[i*2+1]=1;if(i<n-1)idx.push(i*2,i*2+1,i*2+2,i*2+1,i*2+3,i*2+2);}
    g.setAttribute('position',new THREE.BufferAttribute(this.pos,3).setUsage(THREE.DynamicDrawUsage));g.setAttribute('aAge',new THREE.BufferAttribute(this.age,1).setUsage(THREE.DynamicDrawUsage));
    g.setAttribute('aSide',new THREE.BufferAttribute(side,1));g.setIndex(idx);
    this.uniforms=uniforms;this.mesh=new THREE.Mesh(g,new THREE.ShaderMaterial({vertexShader:RIBBON_V,fragmentShader:RIBBON_F,uniforms,transparent:true,depthWrite:false,side:THREE.DoubleSide}));
    this.mesh.frustumCulled=false;this.mesh.layers.set(FX);this.mesh.renderOrder=15;
  }
  push(a,b,t){const s=this.samples[this.head];s.a.copy(a);s.b.copy(b);s.t=t;this.head=(this.head+1)%this.n;this.count=Math.min(this.n,this.count+1);}
  clear(){this.count=0;}
  update(now,life){
    let k=0;const n=this.n;
    for(let i=this.count;i>0;i--){const s=this.samples[(this.head-i+n*2)%n],age=(now-s.t)/life;if(age>=1)continue;
      s.a.toArray(this.pos,k*6);s.b.toArray(this.pos,k*6+3);this.age[k*2]=this.age[k*2+1]=Math.max(0,age);k++;}
    this.mesh.visible=k>1;const g=this.mesh.geometry;g.setDrawRange(0,Math.max(0,k-1)*6);g.attributes.position.needsUpdate=g.attributes.aAge.needsUpdate=true;
  }
}

export class FpsStage{
  constructor(overlay,scene,{menu=false}={}){
    this.scene=scene;this.menu=menu;this.canvas=document.createElement('canvas');this.canvas.className='stage-gl';this.canvas.setAttribute('aria-hidden','true');this.canvas.style.pointerEvents='none';overlay.before(this.canvas);
    const r=this.renderer=new THREE.WebGLRenderer({canvas:this.canvas,antialias:false,powerPreference:'high-performance'});
    r.toneMapping=THREE.NeutralToneMapping;r.shadowMap.enabled=true;r.shadowMap.type=THREE.PCFSoftShadowMap;r.info.autoReset=false;
    this.canvas.addEventListener('webglcontextlost',event=>{event.preventDefault();if(scene.fps===this)scene.fps=null;this.canvas.remove();});
    const w=this.world=new THREE.Scene();w.background=new THREE.Color('#120c10');w.fog=new THREE.FogExp2('#160e12',.07);
    w.environment=new THREE.PMREMGenerator(r).fromScene(new RoomEnvironment(),.04).texture;w.environmentIntensity=.3;
    this.camera=new THREE.PerspectiveCamera(55,1,.05,40);this.camera.layers.enable(FX);w.add(this.camera);
    this.vm=new THREE.Group();this.camera.add(this.vm);
    this.tex={glow:glowTexture(),star:starTexture(),puff:puffTexture()};
    this.depthRT=new THREE.WebGLRenderTarget(2,2,{depthTexture:new THREE.DepthTexture(2,2)});this.depthMat=new THREE.MeshBasicMaterial();
    this.soft={uDepth:{value:this.depthRT.depthTexture},uRes:{value:new THREE.Vector2(1,1)},uNear:{value:.05},uFar:{value:40},uHasDepth:{value:0},uSoft:{value:.1}};
    this.venues=new Map();this.floats=[];this.hits=0;this.holdUntil=0;this.flashAt=-1e4;this.breakAt=-1e4;this.shock={at:-1e4};this.trauma=0;this.fovKick=0;this.cur=0;this.ej=null;this.last=null;
    this.sw={ax:0,vx:0,az:0,vz:0,tw:0,vt:0,ly:0,vl:0};this.impulses=[];this.rnd=mulberry(7);
    this.buildLights();this.buildRoom();this.buildBag();this.buildHands();this.buildWeapons();this.buildEffects();if(!menu){this.buildJars();this.buildFoe();}this.vm.visible=!menu;if(menu)this.buildNova();
    this.composer=new EffectComposer(r,new THREE.WebGLRenderTarget(2,2,{type:THREE.HalfFloatType,samples:4}));this.composer.addPass(new RenderPass(w,this.camera));
    // Selective bloom: only HDR cores (flashes, trail cores, lantern paper, fire tips) pass the threshold.
    this.bloom=new UnrealBloomPass(new THREE.Vector2(256,256),.4,.3,1.05);this.composer.addPass(this.bloom);
    this.grade=new ShaderPass(GRADE);this.composer.addPass(this.grade);this.composer.addPass(new OutputPass());
    this.setWeapon('fists');
  }
  buildLights(){
    const w=this.world;
    this.hemi=new THREE.HemisphereLight('#ffe2c4','#2a1a20',.85);w.add(this.hemi);
    // Key from above and behind the eye: it lights the leather and throws the fists' shadows onto it as they come in.
    this.key=new THREE.SpotLight('#ffcf9e',2.6,0,.62,.7,0);this.key.position.set(.55,3.3,2.6);this.key.target.position.set(0,1.1,0);this.key.castShadow=true;
    this.key.shadow.bias=-.0002;this.key.shadow.normalBias=.02;this.key.shadow.camera.near=1;this.key.shadow.camera.far=9;w.add(this.key,this.key.target);
    this.rim=new THREE.DirectionalLight('#8fd6ff',1.1);this.rim.position.set(-2.6,2.2,.2);this.rim.target.position.set(0,1.2,0);w.add(this.rim,this.rim.target);
    this.impactLight=new THREE.PointLight('#ffd59a',0,1.8,0);this.fireLight=new THREE.PointLight('#ff6a2a',0,4.2,0);this.fireLight.position.set(0,.5,-1.3);w.add(this.impactLight,this.fireLight);
  }
  buildRoom(){
    const w=this.world,plane=new THREE.PlaneGeometry(1,1);
    // The venue painting hangs far back as a matte painting; the near floor, posts, lanterns and banners are real.
    this.backdrop=new THREE.Mesh(plane,new THREE.MeshBasicMaterial({color:'#fff',fog:false}));this.backdrop.renderOrder=-10;w.add(this.backdrop);
    const planks=plankTexture();planks.repeat.set(9,10);
    const floorMat=new THREE.MeshStandardMaterial({map:planks,roughness:.62,metalness:0,transparent:true});
    floorMat.onBeforeCompile=sh=>{sh.vertexShader=sh.vertexShader.replace('#include <common>','#include <common>\nvarying vec3 vW;').replace('#include <worldpos_vertex>','#include <worldpos_vertex>\nvW=(modelMatrix*vec4(transformed,1.)).xyz;');
      sh.fragmentShader=sh.fragmentShader.replace('#include <common>','#include <common>\nvarying vec3 vW;').replace('#include <alphatest_fragment>','diffuseColor.a*=1.-smoothstep(2.4,5.8,length(vW.xz-vec2(0.,-.4)));\n#include <alphatest_fragment>');};
    floorMat.customProgramCacheKey=()=>'pb-floor';
    this.floor=new THREE.Mesh(plane,floorMat);this.floor.rotation.x=-Math.PI/2;this.floor.scale.set(9,10,1);this.floor.position.set(0,0,-2.5);this.floor.receiveShadow=true;this.floor.renderOrder=-5;w.add(this.floor);
    const post=new THREE.MeshStandardMaterial({map:woodTexture('#3a1d16','12,5,4'),roughness:.5,metalness:0}),postGeo=new THREE.BoxGeometry(.2,4.4,.2);
    this.posts=[-1,1].map(s=>{const m=new THREE.Mesh(postGeo,post);m.position.set(s*1.28,2.2,-.62);m.castShadow=m.receiveShadow=true;w.add(m);return m;});
    const cloth=new THREE.PlaneGeometry(1,1,1,6);
    this.banners=['心','技','体'].map((char,i)=>{const m=new THREE.Mesh(cloth,new THREE.MeshStandardMaterial({map:banner(char),alphaTest:.5,side:THREE.DoubleSide,roughness:.95}));
      m.scale.set(.3,.52,1);m.position.set(...[[-1.28,1.95,-.5],[1.28,1.95,-.5],[2.2,2.15,-2.6]][i]);w.add(m);return m;});
    // Paper lanterns with their light cones (additive, so they stay out of the depth pre-pass).
    const body=new THREE.LatheGeometry([[0,-.5],[.3,-.47],[.46,-.3],[.5,0],[.46,.3],[.3,.47],[0,.5]].map(([x,y])=>new THREE.Vector2(x,y)),24);
    const paper=new THREE.MeshStandardMaterial({color:'#ffb070',emissive:'#ff7a30',emissiveIntensity:2.4,roughness:.9}),lacquer=new THREE.MeshStandardMaterial({color:'#1a0d0e',roughness:.35,metalness:.2});
    const cap=new THREE.CylinderGeometry(.3,.3,.08,16),rib=new THREE.TorusGeometry(1,.012,6,24),cord=new THREE.CylinderGeometry(.012,.012,1,6),beamGeo=new THREE.CylinderGeometry(.1,1,1,24,1,true);
    this.lanterns=[[-.92,2.45,-1.45],[1.02,2.55,-1.9]].map(([x,y,z],i)=>{const g=new THREE.Group();g.add(new THREE.Mesh(body,paper));
      for(const cy of [-.52,.52]){const c=new THREE.Mesh(cap,lacquer);c.position.y=cy;g.add(c);}
      for(const ry of [-.3,-.12,.06,.24]){const m=new THREE.Mesh(rib,lacquer),k=Math.sqrt(Math.max(0,1-(ry/.5)**2))*.5+.006;m.scale.setScalar(k);m.rotation.x=Math.PI/2;m.position.y=ry;g.add(m);}
      const c=new THREE.Mesh(cord,lacquer);c.position.y=2.2;c.scale.y=3.4;g.add(c);g.scale.setScalar(.34);g.position.set(x,y,z);w.add(g);
      const light=new THREE.PointLight('#ffa860',.9,3.4,0);light.position.set(x,y-.05,z);w.add(light);
      const beam=new THREE.Mesh(beamGeo,new THREE.ShaderMaterial({vertexShader:BEAM_V,fragmentShader:BEAM_F,uniforms:{uColor:{value:new THREE.Color('#ffb560')},uPower:{value:0},uTime:{value:0}},transparent:true,depthWrite:false,blending:THREE.AdditiveBlending}));
      beam.position.set(x,y/2-.1,z);beam.scale.set(.75,y-.2,.75);beam.layers.set(FX);beam.renderOrder=2;w.add(beam);g.userData={light,beam,phase:i*2};return g;});
    // Fire bed behind the bag: it rises with the combo and backlights the leather.
    this.fires=[0,7.3].map((seed,i)=>{const m=new THREE.Mesh(plane,new THREE.ShaderMaterial({vertexShader:`varying vec2 vUv;void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,fragmentShader:FIRE,
      uniforms:{uTime:{value:0},uHeat:{value:0},uHot:{value:0},uSeed:{value:seed},uAspect:{value:4},uGlow:{value:i?0:1}},transparent:true,depthWrite:false,blending:THREE.AdditiveBlending}));m.layers.set(FX);m.renderOrder=20;w.add(m);return m;});
    // Dust in the lamp light and embers off the fire, one point cloud.
    const max=160,geo=new THREE.BufferGeometry();
    geo.setAttribute('position',new THREE.BufferAttribute(new Float32Array(max*3),3).setUsage(THREE.DynamicDrawUsage));
    geo.setAttribute('aColor',new THREE.BufferAttribute(new Float32Array(max*4),4).setUsage(THREE.DynamicDrawUsage));
    geo.setAttribute('aSize',new THREE.BufferAttribute(new Float32Array(max),1).setUsage(THREE.DynamicDrawUsage));
    this.points=new THREE.Points(geo,new THREE.ShaderMaterial({vertexShader:POINT_V,fragmentShader:POINT_F,uniforms:{uScale:{value:1}},transparent:true,depthWrite:false,blending:THREE.AdditiveBlending}));
    this.points.frustumCulled=false;this.points.layers.set(FX);this.points.renderOrder=14;this.points.userData.max=max;w.add(this.points);
  }
  buildBag(){
    const L=leatherMaps('#3b4752','rgba(214,186,150,.55)'),Rd=leatherMaps('#73453b','rgba(242,206,145,.6)');
    // Shared bag uniforms: the dent where a blow lands, the heat it leaves, and the bokken's burnt cut.
    this.bagU={uDent:{value:new THREE.Vector4()},uDentR:{value:.06},uGlow:{value:new THREE.Vector4()},uScarA:{value:new THREE.Vector4(0,0,0,99)},uScarB:{value:new THREE.Vector4()}};
    const leather=(maps,opts)=>{const m=new THREE.MeshStandardMaterial({map:maps.map,normalMap:maps.normal,normalScale:new THREE.Vector2(.9,.9),roughness:.56,...opts});
      m.onBeforeCompile=sh=>{Object.assign(sh.uniforms,this.bagU);
        sh.vertexShader=sh.vertexShader.replace('#include <common>','#include <common>\nuniform vec4 uDent;uniform float uDentR;varying vec3 vLocal;')
          .replace('#include <begin_vertex>','#include <begin_vertex>\n{vec3 dp=position-uDent.xyz;transformed-=normal*uDent.w*exp(-dot(dp,dp)/(uDentR*uDentR));}vLocal=position;');
        sh.fragmentShader=sh.fragmentShader.replace('#include <common>','#include <common>\nuniform vec4 uGlow,uScarA,uScarB;varying vec3 vLocal;')
          .replace('#include <emissivemap_fragment>',`#include <emissivemap_fragment>
{vec3 g=vLocal-uGlow.xyz;totalEmissiveRadiance+=vec3(1.,.45,.18)*uGlow.w*exp(-dot(g,g)/.0035);
vec3 ab=uScarB.xyz-uScarA.xyz;float h=clamp(dot(vLocal-uScarA.xyz,ab)/max(dot(ab,ab),1e-6),0.,1.),d=length(vLocal-uScarA.xyz-ab*h),age=uScarA.w;
float line=(1.-smoothstep(.001,.006,d))*uScarB.w*(1.-smoothstep(2.6,4.,age));
vec3 hot=mix(vec3(7.,5.,3.),mix(vec3(3.2,.75,.12),vec3(0.),smoothstep(.3,1.5,age)),smoothstep(0.,.3,age));
totalEmissiveRadiance+=hot*line;diffuseColor.rgb*=1.-.6*line;}`);};
      m.customProgramCacheKey=()=>'pb-bag';return m;};
    this.mats={plain:{leather:leather(L,{}),band:new THREE.MeshStandardMaterial({color:'#b45f46',roughness:.55}),metal:new THREE.MeshStandardMaterial({color:'#a9a39a',metalness:.9,roughness:.32}),decal:new THREE.MeshStandardMaterial({map:glyph('心','#d9bf98'),transparent:true,roughness:.7,polygonOffset:true,polygonOffsetFactor:-2})},
      reinforced:{leather:leather(Rd,{roughness:.5}),band:new THREE.MeshStandardMaterial({color:'#e0b46e',metalness:.85,roughness:.3}),metal:new THREE.MeshStandardMaterial({color:'#f2ce91',metalness:.95,roughness:.25}),decal:new THREE.MeshStandardMaterial({map:glyph('力','#f2ce91'),transparent:true,roughness:.6,polygonOffset:true,polygonOffsetFactor:-2})}};
    const profile=[[0,-1],[.3,-1],[.44,-.992],[.49,-.976],[.5,-.95],[.506,-.75],[.506,-.5],[.5,-.25],[.5,-.06],[.48,-.022],[.42,-.006],[0,0]];
    const body=new THREE.LatheGeometry(profile.map(([x,y])=>new THREE.Vector2(x*2*R,y*H)),48),band=new THREE.CylinderGeometry(R*1.035,R*1.035,.035,48,1,true),rim=new THREE.TorusGeometry(R*.84,.009,8,40);
    const decal=new THREE.CylinderGeometry(R*1.012,R*1.012,.24,16,1,true,-.62,1.24),rivet=new THREE.SphereGeometry(.0075,8,6),ring=new THREE.TorusGeometry(.022,.005,8,16),link=new THREE.TorusGeometry(.016,.0045,6,12);
    // Chain links along a straight run, every other one turned a quarter.
    const runs=[[V().set(0,0,0),V().set(0,-.6,0)]];for(let c=0;c<4;c++){const a=(c+.5)/4*Math.PI*2;runs.push([V().set(0,-.62,0),V().set(Math.sin(a)*R*.8,TOP-PIVOT+.03,Math.cos(a)*R*.8)]);}
    const links=[];for(const [a,b] of runs){const n=Math.round(a.distanceTo(b)/.028),q=new THREE.Quaternion().setFromUnitVectors(UP,_a.subVectors(b,a).normalize());
      for(let i=0;i<n;i++)links.push(new THREE.Matrix4().compose(V().lerpVectors(a,b,(i+.5)/n),q.clone().multiply(new THREE.Quaternion().setFromAxisAngle(UP,i%2?Math.PI/2:0)),V().set(1,1.6,1)));}
    this.bags=[0,1].map(()=>{
      const swing=new THREE.Group(),hang=new THREE.Group(),part=(name,mesh,parent=hang)=>{mesh.castShadow=true;mesh.receiveShadow=true;parent.add(mesh);hang[name]=mesh;return mesh;};
      swing.position.set(0,PIVOT,0);hang.position.y=TOP-PIVOT;swing.add(hang);
      part('body',new THREE.Mesh(body));part('bandTop',new THREE.Mesh(band)).position.y=-H*.15;part('bandLow',new THREE.Mesh(band)).position.y=-H*.73;
      part('rim',new THREE.Mesh(rim)).rotation.x=Math.PI/2;part('decal',new THREE.Mesh(decal)).position.y=-H*.42;hang.decal.castShadow=false;
      const rivets=part('rivets',new THREE.InstancedMesh(rivet,undefined,24));for(let i=0;i<24;i++){const a=(i%12)/12*Math.PI*2+.26,y=i<12?-H*.15:-H*.73;rivets.setMatrixAt(i,_m.makeTranslation(Math.sin(a)*R*1.05,y,Math.cos(a)*R*1.05));}
      const rings=part('rings',new THREE.InstancedMesh(ring,undefined,4));for(let i=0;i<4;i++){const a=(i+.5)/4*Math.PI*2;rings.setMatrixAt(i,_m.compose(V().set(Math.sin(a)*R*.8,.02,Math.cos(a)*R*.8),new THREE.Quaternion().setFromAxisAngle(UP,a),V().set(1,1,1)));}
      const chain=new THREE.InstancedMesh(link,this.mats.plain.metal,links.length);links.forEach((m,i)=>chain.setMatrixAt(i,m));chain.castShadow=true;swing.add(chain);
      const swivel=new THREE.Mesh(new THREE.CylinderGeometry(.02,.026,.05,12),this.mats.plain.metal);swivel.position.y=-.62;swing.add(swivel);
      this.world.add(swing);return {swing,hang};});
    for(const b of this.bags)this.styleBag(b,false);this.bags[1].swing.visible=false;
  }
  styleBag(bag,reinforced){const s=this.mats[reinforced?'reinforced':'plain'],h=bag.hang;h.body.material=s.leather;h.bandTop.material=h.bandLow.material=s.band;h.rivets.material=h.rim.material=h.rings.material=s.metal;h.decal.material=s.decal;}
  buildHands(){
    const tape=tapeTexture(),wood=woodTexture('#2a1710','8,3,2');
    const skin={color:'#e8b496',roughness:.55,metalness:0,emissive:'#3a1008',emissiveIntensity:.12};
    this.mat={skin:new THREE.MeshStandardMaterial(skin),
      brass:new THREE.MeshStandardMaterial({color:'#b98a3e',metalness:1,roughness:.32}),cuff:new THREE.MeshStandardMaterial({color:'#ece6da',roughness:.55}),wood};
    this.hands={};
    for(const side of ['L','R']){
      const sg=side==='L'?-1:1,tapeMat=new THREE.MeshStandardMaterial({map:tape,roughness:.85,emissive:'#ff6a1a',emissiveIntensity:0}),gloveMat=new THREE.MeshPhysicalMaterial({color:'#a8121b',roughness:.34,clearcoat:.8,clearcoatRoughness:.22,emissive:'#ff4a10',emissiveIntensity:0});
      const hand=new THREE.Group(),wrap=new THREE.Group(),glove=new THREE.Group(),skin=this.mat.skin;
      // Wrapped fist: taped back of the hand and wrist, bare knuckles and folded fingers in front.
      wrap.add(new THREE.Mesh(blob(.045,.04,.04,.55),tapeMat));
      const fingers=new THREE.Mesh(blob(.043,.028,.022,.6),skin);fingers.position.set(0,-.012,-.034);wrap.add(fingers);
      for(let i=0;i<4;i++){const k=new THREE.Mesh(blob(.0105,.011,.012,.8,10,8),skin);k.position.set((i-1.5)*.021,.014,-.04);wrap.add(k);}
      const thumb=new THREE.Mesh(blob(.012,.011,.03,.7,10,8),skin);thumb.position.set(-sg*.03,-.022,-.022);thumb.rotation.y=sg*.5;wrap.add(thumb);
      const wrist=new THREE.Mesh(rod(.033,.036,.02,.1,14),tapeMat);wrap.add(wrist);
      // Boxing glove: a padded red mitt, thumb, laced white cuff.
      glove.add(new THREE.Mesh(blob(.072,.066,.085,.62,22,14),gloveMat));const gthumb=new THREE.Mesh(blob(.026,.03,.05,.7,12,8),gloveMat);gthumb.position.set(-sg*.064,-.012,-.012);glove.add(gthumb);
      const gcuff=new THREE.Mesh(rod(.056,.05,.06,.16,18),this.mat.cuff);glove.add(gcuff);
      hand.add(wrap,glove);if(side==='L')for(let i=0;i<3;i++){const b=new THREE.Mesh(new THREE.TorusGeometry(.037,.0045,8,20),this.mat.brass);b.position.z=.085+i*.012;b.rotation.x=.15*i;wrap.add(b);}
      this.vm.add(hand);hand.traverse(o=>{if(o.isMesh)o.castShadow=true;});
      this.hands[side]={hand,wrap,glove,tapeMat,gloveMat};
    }
    this.vm.traverse(o=>{if(o.isMesh)o.frustumCulled=false;});
  }
  buildWeapons(){
    const oak=new THREE.MeshStandardMaterial({map:woodTexture('#b07a45','60,30,12'),roughness:.55,emissive:'#ff6a1a',emissiveIntensity:0}),redOak=new THREE.MeshStandardMaterial({map:woodTexture('#8a4b2a','40,16,8'),roughness:.38,emissive:'#ff6a1a',emissiveIntensity:0});
    const black=new THREE.MeshStandardMaterial({color:'#1b1414',roughness:.24,metalness:.1,emissive:'#ff6a1a',emissiveIntensity:0}),brass=this.mat.brass,grip=new THREE.MeshStandardMaterial({color:'#2b211c',roughness:.8});
    // Staff (bō): 1.8 m of oak, front end at z = -1, leather grips where the hands sit.
    const staff=new THREE.Group();staff.add(new THREE.Mesh(rod(.017,.017,-.85,.75,12),oak));for(const z of [-.32,.02])staff.add(Object.assign(new THREE.Mesh(rod(.019,.019,z-.07,z+.07,12),grip)));
    for(const z of [-.85,.75])staff.add(Object.assign(new THREE.Mesh(rod(.0175,.0175,z-.03,z+.03,12),black)));
    // Bokken: curved oak blade, black guard, wrapped handle.
    const bladeGeo=new THREE.BoxGeometry(.016,.032,.74,1,1,16),p=bladeGeo.attributes.position;
    for(let i=0;i<p.count;i++){const z=p.getZ(i),t=(z+.37)/.74,tip=clamp((.12-t)/.12);p.setX(i,p.getX(i)*(1-tip*.5));p.setY(i,p.getY(i)*(1-tip*.75)-tip*tip*.012+.02*(1-(2*t-1)**2));}
    bladeGeo.translate(0,0,-.49);bladeGeo.computeVertexNormals();
    const bokken=new THREE.Group();bokken.add(new THREE.Mesh(bladeGeo,redOak),new THREE.Mesh(rod(.016,.017,-.12,.15,12),grip));const tsuba=new THREE.Mesh(rod(.042,.042,-.128,-.116,20),black);bokken.add(tsuba);
    // Nunchaku: two black lacquered octagonal sticks with brass ferrules and a short chain.
    const stick=()=>{const g=new THREE.Group();g.add(new THREE.Mesh(rod(.016,.0185,-.15,.15,8),black),new THREE.Mesh(rod(.019,.019,-.15,-.13,8),brass));return g;};
    const handle=stick(),free=stick(),chain=new THREE.InstancedMesh(new THREE.TorusGeometry(.009,.0028,6,10),this.mats.plain.metal,7);chain.frustumCulled=false;
    for(const g of [staff,bokken,handle,free])g.traverse(o=>{if(o.isMesh){o.castShadow=true;o.frustumCulled=false;}});chain.castShadow=true;
    this.vm.add(staff,bokken,handle,free,chain);
    this.weapons={staff,bokken,handle,free,chain,glowMats:{staff:oak,bokken:redOak,nunchaku:black}};
    this.nun={A:V(),B:V(),Ap:V(),Bp:V(),top:V(),ready:false};
  }
  buildEffects(){
    const w=this.world,add=THREE.AdditiveBlending;
    const sparks=this.sparkMesh=new THREE.InstancedMesh(new THREE.OctahedronGeometry(1,0).scale(1,.16,.16),new THREE.MeshBasicMaterial({color:'#fff',blending:add,transparent:true,depthWrite:false,fog:false}),260);
    sparks.setColorAt(0,_col.set(0));sparks.frustumCulled=false;sparks.layers.set(FX);sparks.renderOrder=16;w.add(sparks);
    this.sparks=Array.from({length:260},()=>({alive:false,p:V(),v:V(),dir:V(),color:new THREE.Color()}));this.sparkNext=0;
    const puffGeo=new THREE.PlaneGeometry(1,1);puffGeo.setAttribute('aPuff',new THREE.InstancedBufferAttribute(new Float32Array(72*4),4).setUsage(THREE.DynamicDrawUsage));puffGeo.setAttribute('aTint',new THREE.InstancedBufferAttribute(new Float32Array(72*3),3).setUsage(THREE.DynamicDrawUsage));
    this.puffMesh=new THREE.InstancedMesh(puffGeo,new THREE.ShaderMaterial({vertexShader:PUFF_V,fragmentShader:PUFF_F,uniforms:{...this.soft,uMap:{value:this.tex.puff}},transparent:true,depthWrite:false}),72);
    this.puffMesh.frustumCulled=false;this.puffMesh.layers.set(FX);this.puffMesh.renderOrder=13;w.add(this.puffMesh);
    this.puffs=Array.from({length:72},()=>({alive:false,p:V(),v:V(),color:new THREE.Color()}));this.puffNext=0;
    const shellGeo=new THREE.SphereGeometry(1,28,10,0,Math.PI*2,0,Math.PI/2).rotateX(Math.PI/2);
    this.shells=[0,1,2].map(()=>{const m=new THREE.Mesh(shellGeo,new THREE.ShaderMaterial({vertexShader:SHELL_V,fragmentShader:SHELL_F,uniforms:{...this.soft,uColor:{value:new THREE.Color()},uAlpha:{value:0}},transparent:true,depthWrite:false,blending:add,side:THREE.DoubleSide}));
      m.layers.set(FX);m.renderOrder=12;m.visible=false;m.userData={alive:false,p:V(),n:V()};w.add(m);return m;});this.shellNext=0;
    const chips=this.chipMesh=new THREE.InstancedMesh(new THREE.BoxGeometry(1,1,1),new THREE.MeshStandardMaterial({color:'#fff',roughness:.7}),64);chips.setColorAt(0,_col.set('#a8703c'));chips.frustumCulled=false;chips.castShadow=true;w.add(chips);
    this.chips=Array.from({length:64},()=>({alive:false,p:V(),v:V(),axis:V(),color:new THREE.Color()}));this.chipNext=0;
    const face=coinFace(),gold=new THREE.MeshStandardMaterial({color:'#ffcc3c',metalness:1,roughness:.28,emissive:'#5a3600',emissiveIntensity:.5});
    this.coinMesh=new THREE.InstancedMesh(new THREE.CylinderGeometry(.016,.016,.004,24).rotateX(Math.PI/2),[gold,new THREE.MeshStandardMaterial({map:face,metalness:.85,roughness:.3,emissive:'#3a2600',emissiveMap:face,emissiveIntensity:.6}),gold],40);
    this.coinMesh.frustumCulled=false;this.coinMesh.castShadow=true;w.add(this.coinMesh);this.coins=Array.from({length:40},()=>({alive:false,p:V(),v:V()}));this.coinNext=0;
    this.flares=Array.from({length:6},(_,i)=>{const s=new THREE.Sprite(new THREE.SpriteMaterial({map:i<4?this.tex.glow:this.tex.star,blending:add,transparent:true,depthWrite:false,fog:false}));s.layers.set(FX);s.renderOrder=18;s.visible=false;s.userData={alive:false,p:V(),color:new THREE.Color()};w.add(s);return s;});
    this.glint=new THREE.Sprite(new THREE.SpriteMaterial({map:this.tex.star,blending:add,transparent:true,depthWrite:false,fog:false,color:new THREE.Color(3,1.4,.5)}));this.glint.layers.set(FX);this.glint.renderOrder=19;this.glint.visible=false;w.add(this.glint);
    this.ribbonU={uCore:{value:new THREE.Color()},uRim:{value:new THREE.Color()},uSwept:{value:0}};
    this.ribbons=[0,1].map(()=>{const r=new Ribbon(48,{uCore:{value:new THREE.Color()},uRim:{value:new THREE.Color()},uSwept:{value:0}});w.add(r.mesh);return r;});
  }
  // ----- Menu: Nova -----------------------------------------------------------------------------------------------------
  /** Nova as a lit card of her painted poses, standing on the bag's left (-x) and facing it; she casts a real shadow. */
  buildNova(){
    this.nova=new THREE.Mesh(new THREE.PlaneGeometry(1,1),new THREE.MeshStandardMaterial({alphaTest:.5,side:THREE.DoubleSide,roughness:.75}));
    this.nova.customDepthMaterial=new THREE.MeshDepthMaterial({depthPacking:THREE.RGBADepthPacking,alphaTest:.5});
    this.nova.castShadow=true;this.nova.visible=false;this.world.add(this.nova);this.novaTex=new Map();
  }
  /** Feet position (world x) for a pose: contact poses put the fist or foot tip on the leather, the others stand at guard. */
  novaFoot(id){const s=HERO_SPRITES[id],reach=HERO_REACH[id];return reach?-(R+(reach[0]-s.anchor[0])/s.unit*NOVA_M)+.02:-(R+(GUARD_FRONT+.2)*NOVA_M);}
  /** A strike def for Nova's move: from the left side, at the height her pose reaches, the bag swinging away from her. */
  novaStrike(spec){const s=HERO_SPRITES[spec.pose]||HERO_SPRITES.jab,reach=HERO_REACH[spec.pose]||HERO_REACH.jab,y=(s.anchor[1]-reach[1])/s.unit*NOVA_M;
    return {who:'L',at:[-90,clamp(y,TOP-H+.08,TOP-.08)-HIT_Y],d:'aim',u:[0,1,0],follow:{shift:-.1},push:[0,spec.push*.9,0,spec.lift||0]};}
  posNova(now,o){
    const st=this.strike,spec=st&&(MOVES[st.move]||MOVES.punch),t=st?now-st.at:Infinity,guard=this.novaFoot('idle');let id='idle',x=guard,k;
    if(st&&t<st.hold+st.extend){id=spec.pose;x=this.novaFoot(id);}
    else if(st&&(k=(t-st.hold-st.extend)/st.recover)<1){id=spec.back||'idle';x=this.novaFoot(spec.pose)+(guard-this.novaFoot(spec.pose))*ease(k);}
    else if(o.preparation>0&&MOVES[o.upcomingMove]?.prep)id=MOVES[o.upcomingMove].prep;
    else if(o.dance&&this.scene.motion)id=Math.floor(o.musicalBeat||0)%2?'dance-left':'dance-right';
    const img=this.scene.poses?.[id],W=img?.naturalWidth||img?.width,H=img?.naturalHeight||img?.height;if(!W)return;// keep the last pose until this one loads
    let tex=this.novaTex.get(id);if(!tex){tex=new THREE.Texture(img);tex.colorSpace=THREE.SRGBColorSpace;tex.anisotropy=4;tex.needsUpdate=true;this.novaTex.set(id,tex);}
    const m=this.nova,s=HERO_SPRITES[id],u=NOVA_M/s.unit;if(m.material.map!==tex){if(!m.material.map)m.material.needsUpdate=m.customDepthMaterial.needsUpdate=true;m.material.map=m.customDepthMaterial.map=tex;}
    m.scale.set(W*u,H*u,1);m.position.set(x+(W/2-s.anchor[0])*u,(s.anchor[1]-H/2)*u,0);m.visible=true;
  }
  setWeapon(id){
    this.weaponId=KITS[id]?id:'fists';this.kit=KITS[this.weaponId];this.strike=null;this.strikes={};this.last=null;this.nun.ready=false;
    const k=this.weaponId,wp=this.weapons;
    for(const side of ['L','R']){const h=this.hands[side];h.wrap.visible=k!=='gloves';h.glove.visible=k==='gloves';}
    wp.staff.visible=k==='staff';wp.bokken.visible=k==='bokken';wp.handle.visible=wp.free.visible=wp.chain.visible=k==='nunchaku';
    const rb=this.kit.ribbon;for(const r of this.ribbons){r.clear();r.uniforms.uCore.value.setRGB(...rb.core);r.uniforms.uRim.value.setRGB(...rb.rim);r.uniforms.uSwept.value=rb.swept?1:0;}
  }
  resize(width,height,mobile){
    if(!width||!height)return;
    this.w=width;this.h=height;this.mobile=mobile;const dpr=Math.min(devicePixelRatio||1,mobile?1.5:2);this.dpr=dpr;
    this.renderer.setPixelRatio(dpr);this.renderer.setSize(width,height,false);this.composer.setPixelRatio(dpr);this.composer.setSize(width,height);
    this.depthRT.setSize(Math.round(width*dpr/2),Math.round(height*dpr/2));this.soft.uRes.value.set(Math.round(width*dpr),Math.round(height*dpr));
    // Soft particles sample an opaque depth pre-pass on wide screens; phones skip it (hard edges, one pass less).
    this.soft.uHasDepth.value=mobile?0:1;
    this.key.shadow.mapSize.setScalar(mobile?1024:2048);this.key.shadow.map?.dispose();this.key.shadow.map=null;
    const aspect=width/height;this.aspect=aspect;
    // Portrait screens open the vertical view so the bag and both hands still fit across.
    this.baseFov=clamp(2*Math.atan(Math.tan(28*Math.PI/180)/aspect)*180/Math.PI,55,76);this.camera.aspect=aspect;this.camera.fov=this.baseFov;this.camera.updateProjectionMatrix();
    // Menu: Nova and the bag sit left of the buttons on wide screens, in the top half on phones.
    if(this.menu)this.camera.setViewOffset(width,height,width*(aspect>1?.2:-.2),height*(aspect>1?.02:.2),width,height);
    this.tanV=Math.tan(this.baseFov*Math.PI/360);this.vmScale=clamp(aspect/1.1,.62,1);// narrow screens: smaller hands, the bag stays readablethis.vm.scale.setScalar(1);
    this.points.material.uniforms.uScale.value=height*dpr/2/this.tanV;this.grade.uniforms.uAspect.value=aspect;
  }
  screen(out,[x,y,d]){return out.set(x*this.tanV*this.aspect*d,y*this.tanV*d,-d);}
  /** Rotation whose -z faces d and whose +y leans toward u. */
  orient(q,d,u){_e.copy(d).normalize();_f.copy(u).normalize();if(Math.abs(_e.dot(_f))>.985)_f.set(0,0,1);_m.lookAt(ZERO,_e,_f);return q.setFromRotationMatrix(_m);}
  /** A point on the bag's surface (angle around it, height from chest) in world space, with its outward normal. */
  bagPoint([deg,dy],out,normal){
    const a=deg*Math.PI/180,bag=this.bags[this.ej?1-this.ej.flyer:this.cur].hang;
    bag.updateWorldMatrix(true,false);out.set(Math.sin(a)*R,HIT_Y-TOP+dy,Math.cos(a)*R);bag.localToWorld(out);
    if(normal)normal.set(Math.sin(a),0,Math.cos(a)).transformDirection(bag.matrixWorld);return out;
  }
  /** The pose (camera space) a striker takes at contact for strike def; contact is the camera-space point. */
  hitPose(def,contact,pose){
    const anchor=def.anchor??this.kit.anchor;
    // contact may be a shared scratch vector: the direction gets its own
    if(def.d==='aim')_dir.subVectors(contact,AIM[def.who]).normalize();else this.toVec(_dir,def.d).normalize();
    this.orient(pose.q,_dir,this.toVec(_c,def.u));pose.p.copy(contact).addScaledVector(_dir,-anchor);pose.dir=pose.dir||V();pose.dir.copy(_dir);return pose;
  }
  toVec(out,a){return out.set(a[0],a[1],a[2]);}
  poseOf(spec,pose,hit){
    if(spec.shift!=null){pose.p.copy(hit.p).addScaledVector(hit.dir,spec.shift);pose.q.copy(hit.q);return pose;}
    this.screen(pose.p,spec.p);this.orient(pose.q,this.toVec(_c,spec.d),this.toVec(_b,spec.u));return pose;
  }
  /** The strike for a note's hand: a fist strikes from its own side (the left one mirrors right-hand blows), a two-handed weapon swings from it. */
  strikeDef(arch,side){
    const s=this.kit.strikes,def=s[arch]||s.jab;
    if(side!=='L'&&side!=='R')return def;
    if(def.who==='W')return side==='L'?mirror(def):def;
    if(side==='R')return def.who==='L'?s.cross:def;
    return def.who==='L'?def:this.weaponId==='nunchaku'||arch==='cross'?s.jab:mirror(def);
  }
  hit({move='punch',now=performance.now(),grade='good',critical=false,combo=0,interval=.5,light=false,damage='',side=null,target=null,foe=null}={}){
    // A thrown jar is met with a straight blow where it flies; everything else lands on the bag.
    const jar=target!=null&&this.jars?.find(j=>j.index===target&&!j.broken&&j.mesh.visible),shadow=!jar&&foe&&this.foe?.root.visible?foe:null;
    const sc=this.scene,motion=sc.motion,intense=sc.intense,spec=MOVES[move]||MOVES.punch,arch=jar||shadow==='parry'?'cross':ARCH[move]||'jab',def=this.menu?this.novaStrike(spec):this.strikeDef(arch,side),perfect=grade==='perfect';
    const k=clamp(interval*850/(spec.extend+spec.recover+spec.hold[1]),.55,1.25),hold=light?18:spec.hold[perfect?1:0]+(critical?30:0);
    const power=(perfect?1.15:1)*(critical?1.35:1)*(light?.45:1)*(.8+.4*(sc.energy??.5));
    this.rnd=mulberry(++this.hits*9973);
    const bag=this.bags[this.ej?1-this.ej.flyer:this.cur].hang;let p,n,local=null;
    if(jar){p=jar.mesh.position.clone();n=V().subVectors(this.camera.position,p).normalize();}
    else if(shadow){p=shadow==='parry'?this.foe.arms[side==='L'?'L':'R'].fist.position.clone():this.foe.upper.localToWorld(V().set(Math.sin(def.at[0]*Math.PI/180)*.2,.3+def.at[1],.13));n=V().subVectors(this.camera.position,p).normalize();}
    else{p=this.bagPoint(def.at,V(),V());n=V().set(Math.sin(def.at[0]*Math.PI/180),0,Math.cos(def.at[0]*Math.PI/180)).transformDirection(bag.matrixWorld);local=bag.worldToLocal(p.clone());}
    const prev=this.last?.[def.who];
    // One slot per striker, so both fists of a double fly at once.
    const st=this.strike=this.strikes[def.who]={def,arch,move,who:def.who,at:now,hold,extend:spec.extend*k,recover:spec.recover*k*this.kit.weight,local,fixed:jar||shadow?this.camera.worldToLocal(p.clone()):null,from:prev?{p:prev.p.clone(),q:prev.q.clone()}:null,hit:{p:V(),q:new THREE.Quaternion(),dir:V()},follow:{p:V(),q:new THREE.Quaternion()},smeared:false,power,critical,light};
    this.hitPose(def,this.camera.worldToLocal(p.clone()),st.hit);// the effects need the approach axis now
    if(jar){this.smash(jar,p,V().copy(n).negate(),now,power,critical);if(!light&&motion&&intense&&!this.menu)this.trauma=Math.min(1,this.trauma+.2);}
    else if(shadow)this.foeStruck(shadow,p,n,now,hold,power,critical,light,target);
    else{
      this.holdUntil=now+hold;
      if(motion)this.impulses.push({at:now+hold,push:def.push,power:power*(this.weaponId==='gloves'?1.15:this.weaponId==='staff'?1.25:1)});
      const [dentK,dentR]=this.kit.dent;this.dent={at:now,local:local.clone(),amount:motion?.022*power*(def.dent??dentK):0,r:dentR};this.heat={at:now,local:local.clone(),power:power*(critical?2.4:perfect?1.4:.9)};
      if(def.scar&&!light){const [x0,y0,x1,y1]=def.scar,t=_a.set(Math.cos(def.at[0]*Math.PI/180),0,-Math.sin(def.at[0]*Math.PI/180));
        this.scar={at:now,a:local.clone().addScaledVector(t,x0*.075).add(_b.set(0,y0*.075,0)),b:local.clone().addScaledVector(t,x1*.075).add(_b.set(0,y1*.075,0)),power:Math.min(1,.6+.3*power)};}
      if(!light&&motion&&intense&&!this.menu){this.trauma=Math.min(1,this.trauma+(critical?.55:perfect?.32:.24)*(arch==='heavy'?1.3:1));this.fovKick=critical?3:arch==='heavy'?2:1.2;}
      if(critical){if(motion&&intense)this.shock={at:now,p:p.clone(),power:1};}
      else if(arch==='heavy'&&!light&&motion&&intense)this.shock={at:now,p:p.clone(),power:.55};
    }
    if(critical)this.flashAt=now;
    if(damage){this.floats.push({text:String(damage),p:p.clone().addScaledVector(n,.12).add(_a.set(0,.08,0)),time:now,color:critical?'#ffe4a4':'#fff2de',large:critical});this.floats=this.floats.slice(-12);}
    const tier=combo>=64?4:combo>=32?3:combo>=16?2:combo>=8?1:0;
    if(!jar)this.effect({p,n,power,critical,perfect,light,tier,now,hold,arch,def});
  }
  // ----- Thrown jars ------------------------------------------------------------------------------------------------
  buildJars(){
    // A turned clay jar: terracotta, speckled, a cream glaze band on the shoulder, dark inside the lip.
    const pts=[[0,-.1],[.05,-.1],[.075,-.07],[.085,-.02],[.078,.03],[.055,.068],[.036,.082],[.042,.1],[.034,.104],[.03,.09]].map(([x,y])=>new THREE.Vector2(x,y));
    const map=paint(64,128,g=>{const r=mulberry(21);g.fillStyle='#a5532f';g.fillRect(0,0,64,128);for(let i=0;i<260;i++){g.fillStyle=`rgba(${r()<.5?'60,25,12':'230,170,120'},${.15+r()*.25})`;g.fillRect(r()*64,r()*128,1+r()*1.5,1+r()*1.5);}
      g.fillStyle='#e6d3a8';g.fillRect(0,40,64,22);g.fillStyle='#7a2a18';g.fillRect(0,37,64,3);g.fillRect(0,62,64,3);g.fillRect(0,50,64,2);g.fillStyle='#2e170e';g.fillRect(0,0,64,13);});
    const geo=new THREE.LatheGeometry(pts,22),mat=new THREE.MeshStandardMaterial({map,roughness:.72});
    this.jars=Array.from({length:8},()=>{const mesh=new THREE.Mesh(geo,mat);mesh.scale.setScalar(1.25);mesh.castShadow=true;mesh.visible=false;this.world.add(mesh);return {mesh,index:-1,broken:false,passed:false};});
  }
  /** Each thrown note's jar flies in from its side of the room and reaches punching distance on the note; a missed one flies past the head. */
  posJars(o){
    const list=o.throws,t=o.songTime,reach=this.aspect>1?.3:.12;
    for(const j of this.jars)if(j.index>=0&&!list?.some(note=>note.index===j.index)){j.index=-1;j.mesh.visible=false;}
    for(const note of list||[]){
      const j=this.jars.find(x=>x.index===note.index)||this.jars.find(x=>x.index<0);if(!j)continue;
      if(j.index!==note.index)Object.assign(j,{index:note.index,broken:false,passed:false});
      const k=1-(note.time-t)/JAR_LEAD,s=note.side==='L'?-1:1;
      j.mesh.visible=!j.broken&&k>0&&k<1.45;if(!j.mesh.visible)continue;
      // In flight: an arc from the side of the room to arm's length (about 90 cm from the eye); missed, it whizzes past the shoulder.
      _b.set(reach*s,1.42,.45);if(k<=1)j.mesh.position.lerpVectors(_a.set(1.75*s,1.1,-1.5),_b,k).y+=.8*k*(1-k);else j.mesh.position.copy(_b).add(_a.set(1.4*s,-.3,2.2).multiplyScalar(k-1));
      j.mesh.rotation.set(k*4.2,k*2.6*s,k*1.4);
      if(!j.passed&&k>1.2){j.passed=true;if(this.scene.motion&&this.scene.intense){this.trauma=Math.min(1,this.trauma+.5);this.fovKick=2;}}
    }
  }
  /** The jar bursts where the fist meets it: terracotta shards, a clay cloud, hot sparks. */
  smash(j,p,dir,now,power,critical){
    j.broken=true;j.mesh.visible=false;if(!this.scene.motion)return;
    const many=this.scene.intense?1:.4,born=now+15,v=V(),q=V(),count=x=>Math.max(1,Math.round(x*many));
    this.flare(p,.24*(critical?1.4:1),.1,new THREE.Color(3.2,2.2,1.4),{born:now,light:3*power});
    for(let i=0;i<count(16);i++){this.cone(q,dir,Math.PI/2.2);this.chip(p,v.copy(q).multiplyScalar(1.2+this.rnd()*2.2).add(_b.set(0,.7,0)),1.1+this.rnd()*.5,born,true);}
    for(let i=0;i<count(6);i++){this.cone(q,dir,Math.PI/2);this.puff(_a.copy(p).addScaledVector(q,.03),v.copy(q).multiplyScalar(.35+this.rnd()*.35),.8+this.rnd()*.4,.06,.28,DUST.jar,.5,born);}
    for(let i=0;i<count(8);i++){this.cone(q,dir,Math.PI/2.4);this.spark(p,v.copy(q).multiplyScalar(2+this.rnd()*2.5),.16,.03,new THREE.Color(2.6,1.3,.5),{g:3,drag:3,born});}
  }
  // ----- The Shadow, the final's opponent ----------------------------------------------------------------------------
  buildFoe(){
    // A faceless fighter of dark capsules standing where the bag hangs: violet rim light, glowing eyes, a smoke tail
    // instead of legs, and two-bone arms that guard, wind up and throw the punches the player parries.
    const rim=this.foeRim={value:new THREE.Color(.9,.3,1.6)};
    const skin=()=>{const m=new THREE.MeshStandardMaterial({color:'#1a1224',roughness:.8,transparent:true});
      m.onBeforeCompile=sh=>{sh.uniforms.uRim=rim;sh.fragmentShader=sh.fragmentShader.replace('#include <common>','#include <common>\nuniform vec3 uRim;')
        .replace('#include <emissivemap_fragment>','#include <emissivemap_fragment>\ntotalEmissiveRadiance+=uRim*pow(max(.0001,1.-clamp(dot(normal,normalize(vViewPosition+vec3(1e-5))),0.,1.)),4.5);');};
      m.customProgramCacheKey=()=>'pb-foe';return m;};
    const body=skin(),eye=new THREE.MeshBasicMaterial({color:new THREE.Color(3,1.4,5),transparent:true,fog:false}),root=new THREE.Group(),upper=new THREE.Group();
    const mesh=(geo,mat,parent,x=0,y=0,z=0)=>{const m=new THREE.Mesh(geo,mat);m.position.set(x,y,z);m.castShadow=true;parent.add(m);return m;};
    mesh(new THREE.LatheGeometry([[.02,.2],[.07,.45],[.13,.75],[.16,.95],[.14,1.02]].map(([x,y])=>new THREE.Vector2(x,y)),20),body,root);
    upper.position.y=.95;root.add(upper);
    mesh(new THREE.CapsuleGeometry(.15,.3,6,16),body,upper,0,.3,0).scale.set(1.3,1,.75);
    mesh(new THREE.SphereGeometry(.1,20,14),body,upper,0,.68,.01).scale.set(.95,1.12,1);
    const eyeGeo=new THREE.SphereGeometry(.013,8,6);for(const s of [-1,1])mesh(eyeGeo,eye,upper,s*.038,.69,.092).scale.set(1.5,.6,.5);
    const ua=new THREE.CapsuleGeometry(.05,.28,4,10),fa=new THREE.CapsuleGeometry(.043,.28,4,10),fg=new THREE.SphereGeometry(.062,14,10),arms={};
    for(const s of ['L','R'])arms[s]={upper:mesh(ua,body,this.world),fore:mesh(fa,body,this.world),fist:mesh(fg,skin(),this.world),guard:V()};
    root.visible=false;for(const a of Object.values(arms))a.upper.visible=a.fore.visible=a.fist.visible=false;this.world.add(root);
    this.foe={root,upper,arms,eye,mats:[body,eye,arms.L.fist.material,arms.R.fist.material],k:0,want:0,on:false,parried:new Map(),landed:new Set(),recoil:null,downAt:-1e4,flashAt:-1e4,wispAt:0,v:[V(),V(),V(),V(),V(),V()]};
  }
  /** Where the attacking fist is, `a` seconds after its note, if nothing stops it: guard, wind-up, thrust to the parry point, then on into the face. */
  foeFist(a,sx,guard,out){
    const cock=_e.set(sx*.3,1.6,-.08),P=_f.set(sx*.2,1.42,.55);
    if(a<-.5)return out.copy(guard);
    if(a<-.18)return out.lerpVectors(guard,cock,ease((a+.5)/.32));
    if(a<0){const k=(a+.18)/.18;return out.lerpVectors(cock,P,k*k);}
    if(a<.15)return out.lerpVectors(P,_e.set(sx*.06,1.5,1.02),out3(a/.15));
    return out.lerpVectors(_e.set(sx*.06,1.5,1.02),guard,ease(clamp((a-.15)/.45)));
  }
  /** Two-bone arm (28 cm + 28 cm) from shoulder S to fist T: the elbow bends down and out. */
  reach(arm,S,T,sx){
    const f=this.foe.v,L=.28,d=f[0].subVectors(T,S),len=clamp(d.length(),.08,L*2-.002);d.normalize();
    const bend=f[1].set(sx*.6,-1,-.2).normalize();bend.addScaledVector(d,-bend.dot(d));if(bend.lengthSq()<1e-6)bend.set(sx,0,0);bend.normalize();
    const E=f[2].copy(S).addScaledVector(d,len/2).addScaledVector(bend,Math.sqrt(L*L-len*len/4)),H=f[3].copy(S).addScaledVector(d,len);
    for(const [m,a,b] of [[arm.upper,S,E],[arm.fore,E,H]]){m.position.addVectors(a,b).multiplyScalar(.5);m.quaternion.setFromUnitVectors(UP,f[4].subVectors(b,a).normalize());}
    arm.fist.position.copy(H);
  }
  posFoe(now,dt,o){
    const f=this.foe,sc=this.scene,motion=sc.motion,t=motion?now/1000:0;
    // It rises in a burst of smoke; beaten (the bag's life is its life) it dissolves and regrows; it leaves with the final.
    // Beaten, it is gone for a breath, unless one of its attacks is coming: then it only staggers in smoke.
    f.on=!!o.foe;const busy=o.attacks?.some(n=>n.time-o.songTime<.8&&n.time-o.songTime>-.2),want=f.on&&(now-f.downAt>380||busy)?1:0;
    if(want!==f.want){f.want=want;if(motion&&(want||!f.on&&f.k>.3))this.foeSmoke(now,!want);}
    f.k=motion?clamp(f.k+(want?dt*3.5:-dt*6)):want;
    const vis=f.k>.01;f.root.visible=vis;for(const a of Object.values(f.arms))a.upper.visible=a.fore.visible=a.fist.visible=vis;
    if(!vis){f.parried.clear();f.landed.clear();return;}
    for(const m of f.mats)m.opacity=f.k;
    // Body: idle sway, lean and lunge with its punches, recoil from the player's.
    let push=0,twist=0,warn=0;
    const attack={};for(const s of ['L','R']){const note=o.attacks?.find(n=>n.side===s&&o.songTime-n.time>-.5&&o.songTime-n.time<.62);if(!note)continue;
      const a=o.songTime-note.time,pa=f.parried.get(note.index),sx=s==='L'?-1:1;attack[s]={note,a,pa};
      const p=pa!=null&&a>=pa?-.6*Math.exp(-(a-pa)*6):a<-.18?-.4*ease(clamp((a+.5)/.32)):a<0?((a+.18)/.18)**2:a<.15?1+.7*out3(a/.15):1.7*(1-ease(clamp((a-.15)/.45)));
      if(Math.abs(p)>Math.abs(push)){push=p;twist=-sx*p*.3;}
      warn=Math.max(warn,pa!=null&&a>=pa?0:a<-.18?ease(clamp((a+.5)/.32)):a<0?1:1-clamp(a/.08));
      if(pa==null&&a>=.15&&!f.landed.has(note.index)){f.landed.add(note.index);// unparried: it lands on the player
        if(motion&&sc.intense){this.trauma=Math.min(1,this.trauma+.6);this.fovKick=2.5;}sc.breakAt=now;}}
    const rc=f.recoil,rt=rc?(now-rc.at)/1000:9,r=rt>=0&&rt<1?Math.exp(-rt*9)*Math.min(1,rt*40)*rc.power:0;
    f.root.position.set(0,(motion?Math.sin(t*2.2)*.012:0)-(1-f.k)*.25,push*.18-r*.06);
    f.upper.rotation.set(push*.22-r*.25,twist+(rc?rc.x*r*.3:0),motion?Math.sin(t*1.3)*.04:0);
    f.root.updateMatrixWorld(true);
    const glow=1+warn*1.5+Math.max(0,1-(now-f.flashAt)/150)*2;f.eye.color.setRGB(3*glow,1.4*glow,5*glow);
    this.foeRim.value.setRGB(.9,.3,1.6).multiplyScalar(1+Math.max(0,1-(now-f.flashAt)/180)*1.6);
    for(const s of ['L','R']){const sx=s==='L'?-1:1,arm=f.arms[s],at=attack[s],g=arm.guard.set(sx*.14,1.47+(motion?Math.sin(t*2.1+(sx>0?1.3:0))*.015:0),.26),T=f.v[5];
      if(!at)T.copy(g);
      else if(at.pa!=null&&at.a>=at.pa){// parried: knocked up and out, then back to guard
        this.foeFist(at.pa,sx,g,T);const k=(at.a-at.pa)/.14;
        if(k<1)T.lerp(_d.set(sx*.5,1.72,.25),out3(k));else T.set(sx*.5,1.72,.25).lerp(g,ease(clamp((k-1)*.14/.36)));}
      else this.foeFist(at.a,sx,g,T);
      const w=at&&!(at.pa!=null&&at.a>=at.pa)?(at.a<-.18?ease(clamp((at.a+.5)/.32)):at.a<0?1:1-clamp(at.a/.08)):0;
      arm.fist.material.emissive.setRGB(1.2*w,.35*w,2*w);
      this.reach(arm,f.upper.localToWorld(_c.set(sx*.23,.5,0)),T,sx);}
    // Dark wisps trail off its tail.
    if(motion&&now-f.wispAt>90){f.wispAt=now;const a=this.rnd()*6.28;
      this.puff(_a.set(Math.cos(a)*.1,.2+this.rnd()*.3,Math.sin(a)*.1+f.root.position.z),_b.set(Math.cos(a)*.12,.18,Math.sin(a)*.12),1.1,.06,.24,FOE_SMOKE,.45*f.k,now);}
  }
  /** Smoke burst as it rises or dissolves. */
  foeSmoke(now,dissolve){
    const many=this.scene.intense?1:.4,v=V();
    for(let i=0;i<Math.round((dissolve?22:14)*many);i++){const a=this.rnd()*6.28,h=.15+this.rnd()*1.5;
      this.puff(_a.set(Math.cos(a)*.18,h,Math.sin(a)*.12),v.set(Math.cos(a)*.45,.25+this.rnd()*.3,Math.sin(a)*.3),.8+this.rnd()*.5,.1,.38,FOE_SMOKE,.7,now+this.rnd()*120);}
    if(dissolve)this.flare(_a.set(0,1.25,.1),.9,.4,new THREE.Color(1.6,.6,2.6),{born:now,light:2});
  }
  /** A blow on the Shadow: a parry knocks its fist away, a hit rocks its body. */
  foeStruck(kind,p,n,now,hold,power,critical,light,target){
    const f=this.foe,sc=this.scene,fx=sc.motion&&sc.intense&&!light;f.flashAt=now;
    if(kind==='parry'){f.parried.set(target,this.songTime??0);if(fx)this.trauma=Math.min(1,this.trauma+.25);}
    else{f.recoil={at:now+hold,x:p.x>0?1:-1,power:light?.35:Math.min(1.4,power)};if(fx){this.trauma=Math.min(1,this.trauma+(critical?.5:.26));this.fovKick=critical?3:1.2;}}
    if(!sc.motion)return;
    this.flare(p,kind==='parry'?.16:.12,.1,new THREE.Color(2.2,1.2,3.6),{born:now});
    const v=V(),q=V();for(let i=0;i<Math.max(1,Math.round((kind==='parry'?8:5)*(sc.intense?1:.35)*(light?.4:1)));i++){this.cone(q,n,Math.PI/2.2);this.puff(_a.copy(p).addScaledVector(q,.03),v.copy(q).multiplyScalar(.3+this.rnd()*.4),.7+this.rnd()*.4,.05,.22,FOE_SMOKE,.55,now+hold*.6);}
  }
  // ----- Effects ---------------------------------------------------------------------------------------------------
  spark(p,v,life,len,color,{g=0,drag=0,born=0,dir=null,width=1}={}){const s=this.sparks[this.sparkNext];this.sparkNext=(this.sparkNext+1)%this.sparks.length;
    Object.assign(s,{alive:true,life,len,g,drag,born,width});s.p.copy(p);s.v.copy(v);s.color.copy(color);if(dir)s.dir.copy(dir).normalize();else s.dir.copy(v).normalize();return s;}
  puff(p,v,life,s0,s1,color,alpha,born){const s=this.puffs[this.puffNext];this.puffNext=(this.puffNext+1)%this.puffs.length;Object.assign(s,{alive:true,life,s0,s1,alpha,born,rot:this.rnd()*6.28,spin:(this.rnd()-.5)*1.5});s.p.copy(p);s.v.copy(v);s.color.copy(color);}
  shellAt(p,n,s0,s1,life,color,born){const m=this.shells[this.shellNext];this.shellNext=(this.shellNext+1)%3;Object.assign(m.userData,{alive:true,life,s0,s1,born});m.userData.p.copy(p);m.userData.n.copy(n);m.material.uniforms.uColor.value.copy(color);}
  chip(p,v,life,born,shard=false){const c=this.chips[this.chipNext];this.chipNext=(this.chipNext+1)%this.chips.length;Object.assign(c,{alive:true,life,born,size:shard?.02+this.rnd()*.025:.012+this.rnd()*.02,shard,spin:8+this.rnd()*14});c.p.copy(p);c.v.copy(v);c.axis.set(this.rnd()-.5,this.rnd()-.5,this.rnd()-.5).normalize();c.color.setHSL(shard?.04+this.rnd()*.02:.07+this.rnd()*.03,shard?.55:.5,shard?.3+this.rnd()*.12:.3+this.rnd()*.15);}
  coin(p,v,born){const c=this.coins[this.coinNext];this.coinNext=(this.coinNext+1)%this.coins.length;Object.assign(c,{alive:true,born,life:1.1+this.rnd()*.4,spin:7+this.rnd()*9});c.p.copy(p);c.v.copy(v);}
  flare(p,size,life,color,{star=false,born=0,light=0}={}){const pool=star?this.flares.slice(4):this.flares.slice(0,4),s=pool.find(f=>!f.userData.alive)||pool.reduce((a,b)=>a.userData.born<b.userData.born?a:b);
    Object.assign(s.userData,{alive:true,size,life,born,light});s.userData.p.copy(p);s.userData.color.copy(color);s.material.rotation=this.rnd()*.6-.3;}
  /** Random direction in a cone around axis (half-angle in radians). */
  cone(out,axis,half){const a=this.rnd()*Math.PI*2,c=1-this.rnd()*(1-Math.cos(half)),s=Math.sqrt(1-c*c);_q.setFromUnitVectors(ZAX,axis);return out.set(Math.cos(a)*s,Math.sin(a)*s,c).applyQuaternion(_q);}
  /** The impact of one strike, per weapon: a distinct silhouette, then its own aftermath. */
  effect({p,n,power,critical,perfect,light,tier,now,hold,arch,def}){
    const sc=this.scene;if(!sc.motion)return;// reduced motion: the dent, flash and HUD carry the hit
    const many=sc.intense?1:.35,tint=_col.set(COMBO_COLORS[tier]),hot=new THREE.Color(critical?'#fff3d8':'#ffd2a0').multiplyScalar(critical?5:3.4),warm=new THREE.Color('#ff8a3a').multiplyScalar(2.2).lerp(tint.clone().multiplyScalar(2.4),tier?.45:0);
    const born=now+hold*.6,v=V(),q=V(),k=this.weaponId,big=critical?1.5:perfect?1.15:1,count=x=>Math.max(1,Math.round(x*many*big*(light?.35:1)));
    this.flare(_a.copy(p).addScaledVector(n,.03),(k==='gloves'?.32:.22)*big*(light?.5:1),critical?.16:.09,hot,{born:now,light:light?0:(critical?7:4)*power});
    if(critical)this.flare(_a.copy(p).addScaledVector(n,.05),.42,.14,new THREE.Color(4,3.4,2.4),{star:true,born:now});
    if(k==='fists'||(k==='nunchaku'&&def.who==='L')){
      // Knuckle rails: four short streaks fanning out of the contact inside a 60° cone, then leather dust.
      for(let i=0;i<count(arch==='heavy'?7:4);i++){this.cone(q,n,Math.PI/6);this.spark(_a.copy(p).addScaledVector(q,.02),v.copy(q).multiplyScalar(.6),.11,.09+this.rnd()*.07,hot,{born:now,dir:q,drag:6});}
      for(let i=0;i<count(8);i++){this.cone(q,n,Math.PI/2.6);this.spark(p,v.copy(q).multiplyScalar(1.6+this.rnd()*2.4),.18+this.rnd()*.2,.03,warm,{g:4,drag:3,born});}
      for(let i=0;i<count(arch==='heavy'?7:4);i++){this.cone(q,n,Math.PI/2.2);this.puff(_a.copy(p).addScaledVector(q,.03),v.copy(q).multiplyScalar(.25+this.rnd()*.3).add(_b.set(0,-.05,0)),.7+this.rnd()*.5,.05,.2+this.rnd()*.1,DUST.fists,.55,born);}
    }else if(k==='gloves'){
      // Squash dome: a flattened shell blooming out of the leather, rimmed where it meets it; sweat flies, mist hangs.
      this.shellAt(p,n,.05,(arch==='heavy'?.22:.16)*big,.18,new THREE.Color(2.2,1.1,.8).lerp(tint.clone().multiplyScalar(2),tier?.4:0),born-hold*.4);
      for(let i=0;i<count(14);i++){this.cone(q,n,Math.PI/2.3);this.spark(p,v.copy(q).multiplyScalar(1.2+this.rnd()*2.2).add(_b.set(0,.6,0)),.35+this.rnd()*.3,.022,new THREE.Color(1.6,1.8,2),{g:7,drag:1.2,born,width:1.6});}
      for(let i=0;i<count(3);i++){this.cone(q,n,Math.PI/3);this.puff(_a.copy(p).addScaledVector(q,.05),v.copy(q).multiplyScalar(.15),.6,.08,.26,DUST.gloves,.32,born);}
    }else if(k==='nunchaku'){
      // Whip crack: forked lightning rails from the tip, a star glint, hot sparks; the ribbon carries the arc.
      for(let b=0;b<count(5);b++){this.cone(q,n,Math.PI/2.4);_a.copy(p);for(let s=0;s<3;s++){const len=.05+this.rnd()*.05;_d.copy(q).add(_e.set(this.rnd()-.5,this.rnd()-.5,this.rnd()-.5).multiplyScalar(.9)).normalize();
        this.spark(_b.copy(_a).addScaledVector(_d,len/2),v.set(0,0,0),.07+s*.02,len,hot,{born:now,dir:_d,width:.7});_a.addScaledVector(_d,len);}}
      this.flare(_a.copy(p).addScaledVector(n,.04),.2*big,.12,new THREE.Color(3.6,2.6,1.4),{star:true,born:now});
      for(let i=0;i<count(10);i++){this.cone(q,n,Math.PI/2.2);this.spark(p,v.copy(q).multiplyScalar(2+this.rnd()*3),.2+this.rnd()*.25,.035,warm,{g:5,drag:2.5,born});}
    }else if(k==='staff'){
      // Shock rail along the shaft, oak splinters, a low dust cloud.
      const shaft=this.strike?.hit.dir?_d.copy(this.strike.hit.dir).transformDirection(this.camera.matrixWorld):_d.set(0,0,-1);
      this.spark(_a.copy(p).addScaledVector(shaft,-.18),v.set(0,0,0),.09,.42,hot,{born:now,dir:shaft,width:.8});
      for(let i=0;i<count(10);i++){this.cone(q,n,Math.PI/2.2);this.chip(p,v.copy(q).multiplyScalar(1.2+this.rnd()*2).add(_b.set(0,.9,0)),.9+this.rnd()*.4,born);}
      for(let i=0;i<count(5);i++){this.cone(q,n,Math.PI/2);this.puff(_a.copy(p).addScaledVector(q,.04),v.copy(q).multiplyScalar(.3),.8,.06,.24,DUST.staff,.5,born);}
      for(let i=0;i<count(6);i++){this.cone(q,n,Math.PI/3);this.spark(p,v.copy(q).multiplyScalar(1.5+this.rnd()*2),.16,.03,warm,{g:3,drag:3,born});}
    }else{
      // Bokken: the crescent is the swept ribbon; the cut burns into the leather and sheds embers as it cools.
      for(let i=0;i<count(8);i++){this.cone(q,n,Math.PI/2.5);this.spark(p,v.copy(q).multiplyScalar(1.4+this.rnd()*2.2),.18+this.rnd()*.2,.04,hot,{g:2,drag:3,born});}
      for(let i=0;i<count(10);i++){const t=this.rnd();_a.lerpVectors(this.scarWorld(0),this.scarWorld(1),t);this.spark(_a,v.set((this.rnd()-.5)*.3,-.1-this.rnd()*.3,(this.rnd()-.2)*.3),.8+this.rnd()*.7,.012,new THREE.Color(3,1,.25),{g:2.5,drag:1,born:born+t*200+this.rnd()*350});}
    }
    if(critical)for(let i=0;i<count(10);i++){this.cone(q,n,Math.PI/2);this.spark(p,v.copy(q).multiplyScalar(3+this.rnd()*3),.22,.05,hot,{g:2,drag:2,born});}
  }
  scarWorld(i){const s=this.scar,bag=this.bags[this.ej?1-this.ej.flyer:this.cur].hang;return s?bag.localToWorld((i?_f:_e).copy(i?s.b:s.a)):_e.set(0,HIT_Y,R);}
  celebrate(kind='victory',now=performance.now(),text=''){
    const sc=this.scene,bag=this.bags[this.cur].hang;bag.updateWorldMatrix(true,false);const c=bag.localToWorld(V().set(0,-H*.45,R*.6));
    if(text){this.floats.push({text,p:c.clone().add(_a.set(0,.35,.2)),time:now,color:'#ffd36b',large:true});this.floats=this.floats.slice(-12);}
    if(!sc.motion)return;const many=sc.intense?1:.3,v=V(),q=V();this.rnd=mulberry(now|0);
    if(kind==='victory'){if(text)for(let i=0;i<Math.round(10*many);i++)this.coin(c,v.set((this.rnd()-.5)*2.4,2+this.rnd()*1.4,.2+this.rnd()*.5),now);
      for(let i=0;i<Math.round(16*many);i++){this.cone(q,_a.set(0,.3,1).normalize(),Math.PI/2);this.spark(c,v.copy(q).multiplyScalar(1.5+this.rnd()*2.5),.4,.04,new THREE.Color('#f9bb7c').multiplyScalar(2.4),{g:3,drag:2,born:now});}return;}
    if(kind==='flow'){for(let i=0;i<Math.round(60*many);i++){const a=this.rnd()*6.28,r=.35+this.rnd()*.9;this.spark(v.set(Math.cos(a)*r,.05+this.rnd()*.4,Math.sin(a)*r*.7),_a.set(0,.8+this.rnd()*1.2,0),1.2+this.rnd()*.6,.03,new THREE.Color('#ffe2a0').multiplyScalar(2.6),{drag:.6,born:now+this.rnd()*300});}this.flowAt=now;return;}
    // Purchases and trophies: coins jump up in front of the eye.
    this.camera.updateMatrixWorld();const front=this.camera.localToWorld(V().set(0,-.3,-1.1));
    for(let i=0;i<Math.round(6*many);i++)this.coin(front,v.set((this.rnd()-.5)*1.2,1.3+this.rnd()*.8,-.2-this.rnd()*.4),now);
  }
  ejectBag(now=performance.now(),{reinforced=false,finisher=false}={}){
    if(this.foe?.root.visible){this.foe.downAt=now;if(this.scene.motion)this.foeSmoke(now,true);return;}// in the final the Shadow takes the bag's blows: beaten, it dissolves and regrows
    if(this.ej||!this.scene.motion||!this.scene.intense)return;
    const hold=finisher?120:70;this.ej={at:now+hold,reinforced,finisher,flyer:this.cur,spin:8+(finisher?4:0),v:V().set((this.rnd()-.5)*.8,3.4+(finisher?.8:0),-7-(finisher?1.6:0)),ax:this.sw.ax};
    this.holdUntil=Math.max(this.holdUntil,now+hold);if(finisher){this.flashAt=now+hold;this.shock={at:now+hold,p:this.bagPoint([0,0],V()),power:1.2};}
  }
  // ----- Per frame ---------------------------------------------------------------------------------------------------
  stepBag(dt,now){
    const s=this.sw,motion=this.scene.motion;
    for(const im of this.impulses)if(!im.applied&&im.at<=now){im.applied=true;const [x,z,t,l]=im.push,p=im.power*1.1;
      s.vx=(s.vx>0?s.vx:s.vx*-.25)+x*p;s.vz+=z*p;s.vt+=t*p;s.vl+=l*p*.9;}
    this.impulses=this.impulses.filter(im=>!im.applied);
    if(!motion){Object.assign(s,{ax:0,vx:0,az:0,vz:0,tw:0,vt:0,ly:0,vl:0});return;}
    if(now<this.holdUntil)return;// hit-stop: the bag hangs still for the hold
    for(let left=dt;left>0;left-=.008){const h=Math.min(.008,left);
      s.vx+=(-24*s.ax-1.8*s.vx)*h;s.ax+=s.vx*h;s.vz+=(-24*s.az-1.8*s.vz)*h;s.az+=s.vz*h;s.vt+=(-12*s.tw-2.4*s.vt)*h;s.tw+=s.vt*h;s.vl+=(-160*s.ly-13*s.vl)*h;s.ly+=s.vl*h;
      if(s.ax>.42||s.ax<-.15){s.ax=s.ax>0?.42:-.15;s.vx*=-.35;}if(Math.abs(s.az)>.32){s.az=Math.sign(s.az)*.32;s.vz*=-.35;}if(s.ly<0||s.ly>.07){s.ly=clamp(s.ly,0,.07);s.vl*=-.3;}}
  }
  posBags(now,o){
    const ej=this.ej,et=ej?(now-ej.at)/1000:0,s=this.sw;
    for(let i=0;i<2;i++){const b=this.bags[i],flying=ej&&i===ej.flyer,current=ej?i===1-ej.flyer:i===this.cur;b.swing.visible=!!(current||flying&&et<.62)&&!(this.foe&&(this.foe.on||this.foe.k>0));// three skips only visible===false
      if(!b.swing.visible)continue;this.styleBag(b,flying?ej.reinforced:o.boss);
      if(flying&&et>0){b.swing.position.set(ej.v.x*et,PIVOT+ej.v.y*et-4.9*et*et,ej.v.z*et);b.swing.rotation.set(ej.ax+ej.spin*et,0,ej.v.x*et*.6);b.hang.rotation.y=0;b.hang.position.y=TOP-PIVOT;continue;}
      let drop=0;if(ej&&current){const p=clamp((et-.55)/.6);drop=1-(1+2.2*(p-1)**3+1.2*(p-1)**2);}
      b.swing.position.set(0,PIVOT+drop*2.6,0);b.swing.rotation.set(current&&!ej?s.ax:0,0,current&&!ej?s.az:0);b.hang.rotation.y=current&&!ej?s.tw:0;b.hang.position.y=TOP-PIVOT+(current&&!ej?s.ly:0);}
    if(ej){if(et>.45&&!ej.koAt&&et<.62){ej.koAt=now;const fb=this.bags[ej.flyer].hang;fb.updateWorldMatrix(true,false);this.flare(fb.localToWorld(V().set(0,-H/2,0)),ej.finisher?1.6:1.1,.45,new THREE.Color(ej.finisher?'#ffcd6e':'#fff0d7').multiplyScalar(2.4),{born:now});}
      if(et>=1.15&&(!ej.koAt||now-ej.koAt>=450)){this.cur=1-ej.flyer;this.ej=null;Object.assign(s,{ax:0,vx:.45,az:0,vz:0,tw:0,vt:0,ly:0,vl:0});}}
    // Leather: dent, impact heat, the cooling cut.
    const u=this.bagU,d=this.dent,t=d?(now-d.at)/1000:9;
    if(d&&t<.5){u.uDent.value.set(d.local.x,d.local.y-(TOP-PIVOT)*0,d.local.z,d.amount*(Math.exp(-t*15)+.35*Math.sin(t*36)*Math.exp(-t*8)));u.uDentR.value=d.r;}else u.uDent.value.w=0;
    const ht=this.heat?(now-this.heat.at)/1000:9;if(this.heat&&ht<.6)u.uGlow.value.set(this.heat.local.x,this.heat.local.y,this.heat.local.z,this.heat.power*.9*Math.exp(-ht*9));else u.uGlow.value.w=0;
    const sc=this.scar;if(sc){u.uScarA.value.set(sc.a.x,sc.a.y,sc.a.z,(now-sc.at)/1000);u.uScarB.value.set(sc.b.x,sc.b.y,sc.b.z,sc.power);if(now-sc.at>4200)this.scar=null;}else u.uScarB.value.w=0;
  }
  /** Rest pose of a striker: guard, coiling toward the wind-up of the next note. */
  restPose(who,next,prep,pose,now,o){
    const g=this.kit.guard[who];this.poseOf(g,pose,null);
    if(next&&next.who===who&&prep>0&&next.wind.shift==null){this.poseOf(next.wind,this.tmpPose,null);pose.p.lerp(this.tmpPose.p,prep);pose.q.slerp(this.tmpPose.q,prep);}
    else if(next&&next.who===who&&prep>0){const contact=this.contactCam(next.at,_d);this.hitPose(next,contact,this.tmpPose);this.tmpPose.p.addScaledVector(this.tmpPose.dir,next.wind.shift);pose.p.lerp(this.tmpPose.p,prep);pose.q.slerp(this.tmpPose.q,prep);}
    if(this.scene.motion){const t=now/1000,dance=o.dance&&o.energy>.28,beat=((o.musicalBeat%1)+1)%1;pose.p.y+=Math.sin(t*1.7+(who==='L'?0:1.3))*.004+(dance?-Math.sin(beat*Math.PI)*.012*(.4+o.energy):0);pose.p.x+=Math.sin(t*1.1+(who==='L'?2:0))*.003;}
    return pose;
  }
  contactCam(at,out){this.bagPoint(at,out);return this.camera.worldToLocal(out);}
  animate(now,o){
    const kit=this.kit,S=this.strikes,nextMove=o.preparation>0?ARCH[o.upcomingMove]||'jab':null,next=nextMove?this.strikeDef(nextMove,o.upcomingSide):null,prep=ease(clamp(o.preparation||0));
    this.poses??={};this.tmpPose??={p:V(),q:new THREE.Quaternion(),dir:V()};
    const who=Object.keys(kit.guard),poses={};
    for(const id of who){const pose=this.poses[id]??={p:V(),q:new THREE.Quaternion(),dir:V()};this.restPose(id,next,prep,pose,now,o);
      const st=S[id];if(st){const t=now-st.at,contact=st.fixed?_d.copy(st.fixed):this.camera.worldToLocal(this.bags[this.ej?1-this.ej.flyer:this.cur].hang.localToWorld(_d.copy(st.local)));
        this.hitPose(st.def,contact,st.hit);this.poseOf(st.def.follow,st.follow,st.hit);
        if(t<st.hold){pose.p.copy(st.hit.p).addScaledVector(st.hit.dir,.012*ease(Math.min(1,t/Math.max(1,st.hold))));pose.q.copy(st.hit.q);}
        else if(t<st.hold+st.extend){const k=ease((t-st.hold)/st.extend);pose.p.lerpVectors(st.hit.p,st.follow.p,k);pose.q.slerpQuaternions(st.hit.q,st.follow.q,k);}
        else if(t<st.hold+st.extend+st.recover){const k=ease((t-st.hold-st.extend)/st.recover),rest=_e.copy(pose.p),rq=_q2.copy(pose.q);pose.p.lerpVectors(st.follow.p,rest,k);pose.q.slerpQuaternions(st.follow.q,rq,k);}
        else{delete S[id];if(this.strike===st)this.strike=null;}}
      poses[id]=pose;}
    this.last??={};for(const id of who)(this.last[id]??={p:V(),q:new THREE.Quaternion()}).p.copy(poses[id].p),this.last[id].q.copy(poses[id].q);
    // Hands: free fists follow their pose; grips ride the weapon.
    const k=this.weaponId,wp=this.weapons,glowOf=s=>s&&now-s.at<120?1.4*(1-(now-s.at)/120):0,glow=Math.max(glowOf(S.L),glowOf(S.R),glowOf(S.W),glowOf(S.N));
    for(const side of ['L','R']){const h=this.hands[side];let pose=poses[side];
      if(!pose){const wpose=poses.W||poses.N;if(k==='nunchaku'&&side==='R'){h.hand.position.copy(wpose.p).add(_a.set(0,0,.075).applyQuaternion(wpose.q));h.hand.quaternion.copy(wpose.q).multiply(_q.setFromAxisAngle(UP,-Math.PI/2));}
        else{const g=kit.grips[side];h.hand.position.copy(wpose.p).add(_a.set(0,-.004,g).applyQuaternion(wpose.q));h.hand.quaternion.copy(wpose.q).multiply(_q.setFromAxisAngle(UP,-Math.PI/2));}}
      else{h.hand.position.copy(pose.p);h.hand.quaternion.copy(pose.q);}
      h.hand.scale.setScalar(this.vmScale);
      // Anticipation: the striking hand warms as its note comes, then flares on contact.
      const mine=(next?.who===side||(next?.who==='N'&&side==='R')||(next?.who==='W'))?prep*.5:0,on=Math.max(glowOf(S[side]),glowOf(S.W),side==='R'?glowOf(S.N):0);
      h.tapeMat.emissiveIntensity=h.gloveMat.emissiveIntensity=Math.min(1.4,mine+on);}
    if(poses.W){const w=k==='staff'?wp.staff:wp.bokken;w.position.copy(poses.W.p);w.quaternion.copy(poses.W.q);w.scale.setScalar(this.vmScale);}
    const gm=wp.glowMats[k];if(gm)gm.emissiveIntensity=Math.min(1.2,(next?prep*.45:0)+glow*.8);
    if(poses.N)this.nunchaku(poses.N,now,o);
    // Anticipation glint on the striking face.
    const tipPose=next&&prep>.25?poses[next.who==='N'?'N':next.who]:null;
    if(tipPose&&this.scene.motion){const anchor=next.anchor??kit.anchor;this.glint.visible=true;this.camera.localToWorld(this.glint.position.copy(tipPose.p).add(_a.set(0,0,-anchor).applyQuaternion(tipPose.q)));this.glint.scale.setScalar(.04+.06*prep);this.glint.material.opacity=(prep-.25)/.75*.7;this.glint.material.rotation=now/400;}
    else this.glint.visible=false;
    this.trail(now,poses);
  }
  /** Nunchaku: the handle rides the right hand; the free stick is a little verlet pendulum on its chain, snapped onto the bag at contact. */
  nunchaku(pose,now,o){
    const wp=this.weapons,n=this.nun,st=this.strikes.N,dt=1/60;
    wp.handle.position.copy(pose.p);wp.handle.quaternion.copy(pose.q);wp.handle.scale.setScalar(this.vmScale);n.top.copy(pose.p).add(_a.set(0,0,-.15).applyQuaternion(pose.q));
    _q.copy(this.camera.quaternion).invert();const g=_f.set(0,-9.8,0).applyQuaternion(_q).multiplyScalar(dt*dt);
    if(!n.ready){n.A.copy(n.top).add(_a.set(0,-.1,0));n.B.copy(n.A).add(_a.set(0,-.3,0));n.Ap.copy(n.A);n.Bp.copy(n.B);n.ready=true;}
    if(st&&st.who==='N'&&now-st.at<st.hold+8){const c=_d.copy(st.hit.p).addScaledVector(st.hit.dir,.55);n.B.copy(c);n.A.copy(c).addScaledVector(st.hit.dir,-.3);
      const tangent=_e.subVectors(st.follow.p,st.hit.p).normalize();n.Bp.copy(n.B).addScaledVector(tangent,-.12);n.Ap.copy(n.A).addScaledVector(tangent,-.07);}
    else if(this.scene.motion){for(const [P,Pp] of [[n.A,n.Ap],[n.B,n.Bp]]){_a.subVectors(P,Pp).multiplyScalar(.985);Pp.copy(P);P.add(_a).add(g);}
      for(let i=0;i<4;i++){_a.subVectors(n.A,n.top);const l=_a.length();if(l>.1)n.A.copy(n.top).addScaledVector(_a,.1/l);
        _a.subVectors(n.B,n.A);const m=_a.length()||1,fix=(m-.3)/m*.5;n.A.addScaledVector(_a,fix);n.B.addScaledVector(_a,-fix);this.pushOut(n.A);this.pushOut(n.B);}}
    else{n.A.copy(n.top).add(_a.set(0,-.1,0));n.B.copy(n.A).add(_a.set(0,-.3,0));}
    _a.subVectors(n.B,n.A).normalize();wp.free.position.addVectors(n.A,n.B).multiplyScalar(.5);wp.free.quaternion.setFromUnitVectors(ZAX,_b.copy(_a).negate());wp.free.scale.setScalar(this.vmScale);
    // Chain: links along a sagging curve from the handle to the free stick.
    const mid=_c.addVectors(n.top,n.A).multiplyScalar(.5).addScaledVector(_f.normalize(),.02);
    for(let i=0;i<7;i++){const t=(i+.5)/7,p=_d.copy(n.top).multiplyScalar((1-t)**2).addScaledVector(mid,2*t*(1-t)).addScaledVector(n.A,t*t);
      _e.copy(n.A).sub(n.top).normalize();_q.setFromUnitVectors(UP,_e);if(i%2)_q.multiply(_q2.setFromAxisAngle(UP,Math.PI/2));wp.chain.setMatrixAt(i,_m.compose(p,_q,_s.setScalar(this.vmScale)));}
    wp.chain.instanceMatrix.needsUpdate=true;
  }
  /** Keep a camera-space point outside the bag's leather. */
  pushOut(P){const bag=this.bags[this.ej?1-this.ej.flyer:this.cur].hang;_e.copy(P);this.camera.localToWorld(_e);bag.worldToLocal(_e);
    if(_e.y<0&&_e.y>-H){const r=Math.hypot(_e.x,_e.z);if(r<R+.02){const k=(R+.02)/(r||1);_e.x*=k;_e.z*=k;if(!r)_e.z=R+.02;bag.localToWorld(_e);this.camera.worldToLocal(_e);P.copy(_e);}}}
  /** Trails: the smear arc of the snap into contact, then the follow-through, sampled in world space. */
  trail(now,poses){
    const kit=this.kit,rb=kit.ribbon;
    for(const st of Object.values(this.strikes)){const r=this.ribbons[st.who==='L'?0:1];
    if(!st.light&&this.scene.motion&&this.scene.intense){
      const t=now-st.at,who=st.who==='N'?'N':st.who,anchor=st.def.anchor??kit.anchor,pose=poses[who];
      const edge=(pp,qq,out1,out2)=>{if(rb.swept){out1.copy(pp).add(_a.set(0,0,kit.base).applyQuaternion(qq));out2.copy(pp).add(_a.set(0,0,-anchor-.04).applyQuaternion(qq));}
        else{const tip=who==='N'?_c.copy(this.nun.B):_c.copy(pp).add(_a.set(0,0,-anchor).applyQuaternion(qq));const side=_b.set(0,1,0).applyQuaternion(qq).multiplyScalar(rb.width*this.vmScale);out1.copy(tip).sub(side);out2.copy(tip).add(side);}
        this.camera.localToWorld(out1);this.camera.localToWorld(out2);};
      if(!st.smeared){st.smeared=true;r.clear();const from=st.from||st.hit,arc=this.toVec(_f,st.def.arc||[0,0,0]);const P=V(),Q=new THREE.Quaternion(),A=V(),B=V();
        for(let i=0;i<=8;i++){const k=i/8;P.lerpVectors(from.p,st.hit.p,k).addScaledVector(arc,4*k*(1-k));Q.slerpQuaternions(from.q,st.hit.q,k);edge(P,Q,A,B);r.push(A,B,now-40+k*40);}}
      else if(t<st.hold+st.extend*1.1){const A=_d,B=_e;edge(pose.p,pose.q,A,B);r.push(A,B,now);}
    }}
    for(const rib of this.ribbons)rib.update(now,rb.life);
  }
  updateEffects(now,dt){
    const cam=this.camera;let n=0;
    for(const s of this.sparks){if(!s.alive)continue;const t=(now-s.born)/1000;if(t>s.life){s.alive=false;continue;}const tt=Math.max(0,t),k=tt/s.life,dragK=s.drag?(1-Math.exp(-s.drag*tt))/s.drag:tt;
      _a.copy(s.p).addScaledVector(s.v,dragK);_a.y-=.5*s.g*tt*tt;
      const vel=_b.copy(s.v).multiplyScalar(s.drag?Math.exp(-s.drag*tt):1);vel.y-=s.g*tt;const speed=vel.length(),dir=speed>.05?vel.divideScalar(speed):s.dir;
      const len=s.len*(t<0?.35:1)*(1-k*.6)*(speed>.05?clamp(.5+speed*.15,.5,1.6):1);_q.setFromUnitVectors(XAX,dir);
      this.sparkMesh.setMatrixAt(n,_m.compose(_a,_q,_s.set(len,len*s.width*.6+.004,len*s.width*.6+.004)));this.sparkMesh.setColorAt(n++,_col.copy(s.color).multiplyScalar((1-k)**1.4));}
    this.sparkMesh.count=n;this.sparkMesh.instanceMatrix.needsUpdate=true;if(this.sparkMesh.instanceColor)this.sparkMesh.instanceColor.needsUpdate=true;
    n=0;const pa=this.puffMesh.geometry.attributes.aPuff,ta=this.puffMesh.geometry.attributes.aTint;
    for(const s of this.puffs){if(!s.alive)continue;const t=(now-s.born)/1000;if(t>s.life){s.alive=false;continue;}const tt=Math.max(0,t),k=tt/s.life,size=s.s0+(s.s1-s.s0)*out3(k);
      _a.copy(s.p).addScaledVector(s.v,(1-Math.exp(-2.2*tt))/2.2);this.puffMesh.setMatrixAt(n,_m.compose(_a,_q.identity(),_s.setScalar(size)));pa.setXYZW(n,t<0?0:k,s.alpha,s.rot+s.spin*tt,0);ta.setXYZ(n,s.color.r,s.color.g,s.color.b);n++;}
    this.puffMesh.count=n;this.puffMesh.instanceMatrix.needsUpdate=pa.needsUpdate=ta.needsUpdate=true;
    for(const m of this.shells){const u=m.userData;if(!u.alive){m.visible=false;continue;}const t=(now-u.born)/1000;if(t>u.life){u.alive=false;m.visible=false;continue;}
      const k=Math.max(0,t)/u.life,s=u.s0+(u.s1-u.s0)*out3(k);m.visible=true;m.position.copy(u.p);m.quaternion.setFromUnitVectors(ZAX,u.n);m.scale.set(s,s,s*.22*(1-k*.5));m.material.uniforms.uAlpha.value=t<0?.4:(1-k)**1.5;}
    n=0;for(const c of this.chips){if(!c.alive)continue;const t=(now-c.born)/1000;if(t>c.life){c.alive=false;continue;}const tt=Math.max(0,t);
      _a.copy(c.p).addScaledVector(c.v,tt);_a.y-=4.9*tt*tt;if(_a.y<.01)_a.y=.01;_q.setFromAxisAngle(c.axis,tt*c.spin);this.chipMesh.setMatrixAt(n,_m.compose(_a,_q,c.shard?_s.set(c.size*1.6,c.size*.25,c.size*1.1):_s.set(c.size*2.2,c.size*.45,c.size*.45)));this.chipMesh.setColorAt(n++,c.color);}
    this.chipMesh.count=n;this.chipMesh.instanceMatrix.needsUpdate=true;if(this.chipMesh.instanceColor)this.chipMesh.instanceColor.needsUpdate=true;
    n=0;for(const c of this.coins){if(!c.alive)continue;const t=(now-c.born)/1000;if(t>c.life){c.alive=false;continue;}const tt=Math.max(0,t),k=Math.min(1,(1-t/c.life)*3);
      _a.copy(c.p).addScaledVector(c.v,tt);_a.y-=4.9*tt*tt;_q.setFromEuler(new THREE.Euler(.3,tt*c.spin,.2));this.coinMesh.setMatrixAt(n++,_m.compose(_a,_q,_s.setScalar(k)));}
    this.coinMesh.count=n;this.coinMesh.instanceMatrix.needsUpdate=true;
    let lit=null;
    for(const f of this.flares){const u=f.userData;if(!u.alive){f.visible=false;continue;}const t=(now-u.born)/1000;if(t>u.life){u.alive=false;f.visible=false;continue;}
      const k=Math.max(0,t)/u.life;f.visible=true;f.position.copy(u.p);f.scale.setScalar(u.size*(.6+.7*k));f.material.color.copy(u.color).multiplyScalar((1-k)**2);if(u.light&&(!lit||u.born>lit.born))lit=u;}
    if(lit&&this.scene.intense){const k=clamp((now-lit.born)/1000/Math.max(.25,lit.life*2.5));this.impactLight.position.copy(lit.p).addScaledVector(_a.subVectors(cam.position,lit.p).normalize(),.25);this.impactLight.color.copy(lit.color).multiplyScalar(.3);this.impactLight.intensity=lit.light*(1-k)**2;}
    else this.impactLight.intensity=0;
  }
  room(now,o){
    const live=o.motion?now/1000:0,pulse=o.playing&&o.motion?Math.max(0,1-o.beatPhase*4)*o.energy:0,cam=this.camera;
    const tex=this.venue(o.venueArt||(o.lit?'dojo-brasier.webp':'dojo-quiet.webp'));
    if(tex?.image){const iw=tex.image.width,ih=tex.image.height,dist=8.6,vh=2*this.tanV*dist,vw=vh*this.aspect,s=Math.max(vw/iw,vh/ih)*(this.menu?1.75:1.16),m=this.backdrop.material;if(m.map!==tex){if(!m.map)m.needsUpdate=true;m.map=tex;}
      this.backdrop.scale.set(iw*s,ih*s,1);this.backdrop.position.copy(EYE).add(_a.set(0,-.35,-dist));}
    this.backdrop.visible=!!tex?.image;this.backdrop.material.color.setScalar(o.boss?.62:.7).multiply(_col.setRGB(1,o.boss?.86:1,o.boss?.92:1));
    this.key.intensity=2.4+o.energy*.6+pulse*.5;this.hemi.intensity=.8+o.energy*.2;
    for(const g of this.lanterns){const {light,beam,phase}=g.userData;g.rotation.z=o.motion?Math.sin(live*.7+phase)*.04:0;g.children[0].material.emissiveIntensity=1.8+o.energy*.8+pulse*1.4;light.intensity=.7+o.energy*.4+pulse*.5;
      beam.visible=o.fx;beam.material.uniforms.uPower.value=.07+o.energy*.12+pulse*.12;beam.material.uniforms.uTime.value=live;}
    this.banners.forEach((m,i)=>{m.visible=i<o.tier;m.rotation.y=o.motion?Math.sin(live*.9+i)*.15:0;m.rotation.z=o.motion?Math.sin(live*1.3+i*1.7)*.03:0;});
    const heat=o.heat;this.fires.forEach((m,i)=>{const tall=(.18+.85*heat)*(i?1.1:1.3),z=i?-2.6:-1.7;m.visible=heat>.003;m.position.set(0,tall/2-.02,z);m.scale.set(i?6:4.6,tall,1);const u=m.material.uniforms;
      u.uTime.value=live+i*3;u.uHeat.value=Math.min(1,heat*4)*(i?.6:1)*(.6+.4*heat);u.uHot.value=heat>.85?1:0;u.uAspect.value=(i?6:4.6)/tall;});
    this.fireLight.intensity=heat*4;
    // Dust in the lamp light through the room's depth, plus embers off the fire bed.
    const a=this.points.geometry.attributes;let k=0;const put=(x,y,z,c,alpha,size)=>{if(k>=this.points.userData.max||alpha<=0)return;_col.set(c);a.position.setXYZ(k,x,y,z);a.aColor.setXYZW(k,_col.r*2.2,_col.g*2.2,_col.b*2.2,alpha);a.aSize.setX(k++,size);};
    if(o.fx){for(let i=0;i<80;i++){const show=i<30?1:clamp(o.energy*80-i*1.1);if(!show)continue;const p=(now/(17000+i*400)+i/80)%1;
        put(((i*.173)%1)*4.4-2.2+Math.sin(now/3200+i)*.08,p*2.9,-((i*.37)%1)*3.4+.4,i%4?'#ffca82':'#f29859',show*Math.sin(p*Math.PI)*(.3+(i%3)*.1)*(1+pulse*1.5),i%4?.006:.011);}
      if(heat>.05)for(let i=0;i<Math.round(60*heat);i++){const p=(now/(2600+(i%7)*300)+i*.137)%1;put(((i*.61)%1)*5-2.5+Math.sin(now/700+i)*.1,p*(1.4+heat),-1.6-((i*.29)%1)*1.2,heat>.85?'#bff6ff':i%2?'#ffd36b':'#ff7a3c',Math.sin(p*Math.PI)*.9,.007+(i%3)*.003);}}
    this.points.geometry.setDrawRange(0,k);for(const key of ['position','aColor','aSize'])a[key].needsUpdate=true;
  }
  venue(path){let t=this.venues.get(path);if(!t){t=new THREE.TextureLoader().load(new URL('./'+path,import.meta.url).href,()=>{this.current=t;});t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=8;this.venues.set(path,t);}if(t.image?.width)this.current=t;return this.current;}
  render(now,o){
    if(!this.w)return;
    const sc=this.scene,dt=clamp((now-(this.prev??now))/1000,0,.05);this.prev=now;this.renderer.info.reset();
    const fx=sc.motion&&sc.intense;o={...o,motion:sc.motion,fx,heat:o.heat??0};
    // Camera: eye at punching distance, chest of the bag at 45 % of the height, then breathing, trauma shake and FOV kick.
    const cam=this.camera;
    if(this.menu){const t=sc.motion?now/1000:0,a=Math.sin(t/9)*.16-.05,d=this.aspect>1?3.1:3.6;cam.position.set(-.45+Math.sin(a)*d,1.42+Math.sin(t/7)*.05,Math.cos(a)*d);cam.lookAt(-.45,1.02,0);}
    else{cam.position.copy(EYE);cam.lookAt(0,HIT_Y,0);cam.rotateX(-Math.atan(.1*this.tanV));}
    this.trauma=Math.max(0,this.trauma-dt*2.6);this.fovKick=Math.max(0,this.fovKick-dt*14);
    if(sc.motion){const t=now/1000;cam.position.y+=Math.sin(t*1.1)*.004;if(fx&&this.trauma>0){const s=this.trauma**2;cam.rotateX(Math.sin(t*47)*.011*s);cam.rotateY(Math.sin(t*39+1.3)*.009*s);cam.rotateZ(Math.sin(t*43+2.1)*.012*s);}}
    const fov=this.baseFov+(fx?this.fovKick:0);if(Math.abs(cam.fov-fov)>.01){cam.fov=fov;cam.updateProjectionMatrix();}
    cam.updateMatrixWorld();
    this.stepBag(dt,now);this.posBags(now,o);this.world.updateMatrixWorld();
    if(this.menu)this.posNova(now,o);else{this.songTime=o.songTime;this.posFoe(now,dt,o);this.posJars(o);this.animate(now,o);}
    this.updateEffects(now,dt);this.room(now,o);
    const g=this.grade.uniforms,b=(now-sc.breakAt)/350,f=(now-this.flashAt)/110,edge=o.comboLevel&&fx?Math.min(.5,.1*o.comboLevel*(1.25-o.beatPhase*.5)):0;
    const ec=_col.set(COMBO_COLORS[o.comboLevel]||COMBO_COLORS[0]);g.uEdge.value.set(ec.r,ec.g,ec.b,edge*.4);if(o.fever&&fx)g.uEdge.value.set(1,.72,.28,.16+(o.playing?Math.max(0,1-o.beatPhase*4)*.1:0));g.uFlow.value=o.flow?.05:0;
    g.uBeat.value.set(.92,.32,.07,o.playing&&o.beatPhase<.1&&sc.motion?(.1-o.beatPhase)*.1*(.3+o.energy):0);
    g.uBreak.value=fx&&b>=0&&b<1?.3*(1-b):0;g.uFlash.value=fx&&f>=0&&f<1?.12*(1-f):0;g.uSplit.value=g.uFlash.value*.06;g.uTime.value=sc.motion?now%1000:0;
    const sk=this.shock,stt=(now-sk.at)/1000;if(fx&&stt>=0&&stt<.32){_a.copy(sk.p).project(cam);g.uShock.value.set((_a.x+1)/2,(_a.y+1)/2,.03+stt*1.6,sk.power*(1-stt/.32)**1.5);}else g.uShock.value.w=0;
    this.bloom.strength=.38+(o.playing?Math.max(0,1-o.beatPhase*4)*o.energy*.12:0);
    // Opaque depth pre-pass (half resolution) for the soft particles; effect layers stay out of it.
    if(this.soft.uHasDepth.value){const r=this.renderer;cam.layers.set(0);this.world.overrideMaterial=this.depthMat;const bg=this.world.background;this.world.background=null;
      r.setRenderTarget(this.depthRT);r.clear();r.render(this.world,cam);r.setRenderTarget(null);this.world.overrideMaterial=null;this.world.background=bg;cam.layers.enableAll();}
    this.soft.uNear.value=cam.near;this.soft.uFar.value=cam.far;
    this.composer.render();
    this.drawFloats(now);
  }
  /** Coin and damage numbers on the 2D overlay, pinned to their 3D point. */
  drawFloats(now){
    const c=this.scene.ctx,sc=this.scene;c.clearRect(0,0,sc.width,sc.height);this.floats=this.floats.filter(f=>now-f.time<800);
    for(const f of this.floats){const p=(now-f.time)/800;if(p<0)continue;_a.copy(f.p);_a.y+=sc.motion?p*.12:0;_a.project(this.camera);
      c.save();c.globalAlpha=Math.min(1,(1-p)*3);c.fillStyle=f.color;c.shadowColor='#1a0f1c';c.shadowBlur=7;c.textAlign='center';c.font=`700 ${f.large?30:20}px "Space Grotesk",sans-serif`;c.fillText(f.text,(_a.x+1)/2*sc.width,(1-_a.y)/2*sc.height);c.restore();}
  }
  stats(){const i=this.renderer.info;return {calls:i.render.calls,triangles:i.render.triangles,geometries:i.memory.geometries,textures:i.memory.textures,programs:i.programs?.length,dpr:this.renderer.getPixelRatio(),shadowMap:this.key.shadow.mapSize.x,depthPrepass:!!this.soft.uHasDepth.value,weapon:this.weaponId,size:[this.w,this.h]};}
}
