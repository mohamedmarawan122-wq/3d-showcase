import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js';
const canvas=document.getElementById('gl');
let renderer;
try{renderer=new THREE.WebGLRenderer({canvas,antialias:true,alpha:false,powerPreference:'high-performance'})}
catch(e){document.getElementById('err').hidden=false;throw e}
const DPR=Math.min(devicePixelRatio||1,2);
renderer.setPixelRatio(DPR);renderer.setClearColor(0x05060a,1);
const scene=new THREE.Scene();
const camera=new THREE.PerspectiveCamera(50,1,.1,100);
const group=new THREE.Group();scene.add(group);
const small=Math.min(innerWidth,innerHeight)<700;
const NT=small?220:420, NS=110, NP=small?14000:30000;

const COMMON=`
uniform float uTime;uniform float uReveal;uniform vec2 uMouse;uniform float uPulseT;
vec3 curve(float t,float id){
  float a=id*43.9823;
  float s=fract(id*13.37)*.5+.5;
  float x=(t-.55)*9.0;
  vec3 c=vec3(x,sin(t*2.6+uTime*.4)*.7,cos(t*2.2+uTime*.35)*.7);
  float rho=.1+pow(t,2.6)*2.7*s+.04*sin(uTime+id*40.);
  float th=a+t*5.0+uTime*.25*(.5+s);
  vec3 o=vec3(0.,cos(th),sin(th))*rho;
  o.x-=pow(t,4.)*2.2*s;
  vec3 p=c+o;
  p.xy+=uMouse*pow(t,2.)*1.6;
  float since=uTime-uPulseT;
  if(since>0.&&since<3.){p+=normalize(o+vec3(.001))*sin(t*18.-since*10.)*exp(-since*1.4)*.35*t;}
  return p;
}`;
const threadMat=new THREE.ShaderMaterial({
  transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,
  uniforms:{uTime:{value:0},uReveal:{value:0},uMouse:{value:new THREE.Vector2()},uPulseT:{value:-10}},
  vertexShader:COMMON+`
  attribute float aT;attribute float aId;varying float vT;varying float vId;
  void main(){float tt=min(aT,uReveal);vT=aT;vId=aId;
    vec4 mv=modelViewMatrix*vec4(curve(tt,aId),1.);gl_Position=projectionMatrix*mv;}`,
  fragmentShader:`varying float vT;varying float vId;
  void main(){vec3 w=vec3(.88,.93,1.);vec3 o=vec3(1.,.42,.05);
    float k=smoothstep(.86,1.,vT);vec3 c=mix(w,o,k)*(.55+.9*k);
    float a=.2+.5*vT;gl_FragColor=vec4(c,a);}`
});
{
  const pos=new Float32Array(NT*NS*2*3),aT=new Float32Array(NT*NS*2),aId=new Float32Array(NT*NS*2);
  let k=0;
  for(let i=0;i<NT;i++)for(let j=0;j<NS;j++){
    for(let e=0;e<2;e++){aT[k]=(j+e)/NS;aId[k]=i/NT+.0013;k++}
  }
  const g=new THREE.BufferGeometry();
  g.setAttribute('position',new THREE.BufferAttribute(pos,3));
  g.setAttribute('aT',new THREE.BufferAttribute(aT,1));
  g.setAttribute('aId',new THREE.BufferAttribute(aId,1));
  const l=new THREE.LineSegments(g,threadMat);l.frustumCulled=false;group.add(l);
}
// glowing tips
const tipMat=new THREE.ShaderMaterial({
  transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,
  uniforms:{uTime:threadMat.uniforms.uTime,uReveal:threadMat.uniforms.uReveal,uMouse:threadMat.uniforms.uMouse,uPulseT:threadMat.uniforms.uPulseT,uPR:{value:DPR}},
  vertexShader:COMMON+`uniform float uPR;attribute float aId;varying float vF;
  void main(){float tt=min(1.,uReveal);vec4 mv=modelViewMatrix*vec4(curve(tt,aId),1.);
    vF=smoothstep(.2,1.,uReveal);gl_PointSize=(150.+170.*fract(aId*91.))*uPR/(-mv.z);gl_Position=projectionMatrix*mv;}`,
  fragmentShader:`varying float vF;void main(){vec2 p=gl_PointCoord-.5;float d=length(p);
    float g=exp(-d*d*28.)*(1.-smoothstep(.45,.5,d));gl_FragColor=vec4(vec3(1.,.5,.12)*g*1.4,g*vF);}`
});
{
  const aId=new Float32Array(NT),pos=new Float32Array(NT*3);
  for(let i=0;i<NT;i++)aId[i]=i/NT+.0013;
  const g=new THREE.BufferGeometry();
  g.setAttribute('position',new THREE.BufferAttribute(pos,3));
  g.setAttribute('aId',new THREE.BufferAttribute(aId,1));
  const p=new THREE.Points(g,tipMat);p.frustumCulled=false;group.add(p);
}
// particle burst field
const partMat=new THREE.ShaderMaterial({
  transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,
  uniforms:{uTime:threadMat.uniforms.uTime,uPR:{value:DPR},uMW:{value:new THREE.Vector3(99,99,0)},uPulseT:threadMat.uniforms.uPulseT},
  vertexShader:`uniform float uTime;uniform float uPR;uniform vec3 uMW;uniform float uPulseT;
  attribute vec3 aS;varying float vA;varying float vH;
  void main(){
    vec3 d=normalize(aS*2.-1.+vec3(.0001));
    float R=2.2+aS.x*7.5;
    float e=1.-pow(1.-clamp(uTime/2.6,0.,1.),4.);
    float ang=uTime*(.06+aS.y*.12)*(aS.z>.5?1.:-1.);
    float ca=cos(ang),sa=sin(ang);
    vec3 p=d*R*e;
    p=vec3(p.x*ca-p.z*sa,p.y+sin(uTime*.5+aS.x*20.)*.15,p.x*sa+p.z*ca);
    float since=uTime-uPulseT;
    if(since>0.&&since<3.){float r=length(p);p+=normalize(p)*sin(r*2.-since*9.)*exp(-since*1.3)*.6;}
    vec3 dm=p-uMW;float md=length(dm.xy);
    if(md<1.6){p.xy+=normalize(dm.xy+.0001)*(1.6-md)*.9;}
    vec4 mv=modelViewMatrix*vec4(p,1.);
    gl_Position=projectionMatrix*mv;
    float burst=1.-clamp(uTime/2.6,0.,1.);
    gl_PointSize=(1.2+aS.z*2.6+burst*3.)*uPR*(14./(-mv.z));
    vA=.25+.55*aS.y+burst*.5;vH=step(.93,aS.x*aS.y+aS.z*.1)+step(.975,aS.z);
  }`,
  fragmentShader:`varying float vA;varying float vH;void main(){vec2 p=gl_PointCoord-.5;float d=length(p);if(d>.5)discard;
    float g=smoothstep(.5,0.,d);vec3 c=mix(vec3(.65,.78,1.),vec3(1.,.5,.15),clamp(vH,0.,1.));gl_FragColor=vec4(c*g,g*vA);}`
});
{
  const aS=new Float32Array(NP*3),pos=new Float32Array(NP*3);
  for(let i=0;i<NP*3;i++)aS[i]=Math.random();
  const g=new THREE.BufferGeometry();
  g.setAttribute('position',new THREE.BufferAttribute(pos,3));
  g.setAttribute('aS',new THREE.BufferAttribute(aS,3));
  const p=new THREE.Points(g,partMat);p.frustumCulled=false;scene.add(p);
}
// input
const m=new THREE.Vector2(),mt=new THREE.Vector2();
function setM(x,y){mt.set(x/innerWidth*2-1,-(y/innerHeight*2-1))}
addEventListener('pointermove',e=>setM(e.clientX,e.clientY),{passive:true});
addEventListener('pointerdown',e=>{setM(e.clientX,e.clientY);threadMat.uniforms.uPulseT.value=clock.getElapsedTime();},{passive:true});
let portrait=false;
function resize(){
  const w=innerWidth,h=innerHeight;renderer.setSize(w,h,false);
  camera.aspect=w/h;portrait=w/h<.9;
  group.rotation.z=portrait?Math.PI/2:0;group.position.set(portrait?0:1.1,portrait?-1.2:1.0,0);
  camera.updateProjectionMatrix();
}
addEventListener('resize',resize);resize();
const clock=new THREE.Clock();
const ray=new THREE.Vector3();
function frame(){
  const t=clock.getElapsedTime();
  threadMat.uniforms.uTime.value=t;
  const rv=1.-Math.pow(1.-Math.min(1,Math.max(0,(t-.15)/2.4)),3.);
  threadMat.uniforms.uReveal.value=rv;
  m.lerp(mt,.06);
  // in portrait group rotated 90deg: map mouse into group space
  if(portrait)threadMat.uniforms.uMouse.value.set(m.y*1.0,-m.x*1.0);else threadMat.uniforms.uMouse.value.set(m.x,m.y);
  group.rotation.y=m.x*.35;
  group.rotation.x=(portrait?0:-m.y*.2);
  const zEnd=portrait?15:9.5;
  const k=1.-Math.pow(1.-Math.min(1,t/2.8),3.);
  camera.position.set(Math.sin(t*.15)*.6,Math.cos(t*.12)*.3,THREE.MathUtils.lerp(3.2,zEnd,k));
  camera.lookAt(0,0,0);
  ray.set(m.x,m.y,.5).unproject(camera).sub(camera.position).normalize();
  const dist=-camera.position.z/ray.z;
  partMat.uniforms.uMW.value.copy(camera.position).addScaledVector(ray,dist);
  renderer.render(scene,camera);
  requestAnimationFrame(frame);
}
frame();
window.__fps=()=>new Promise(r=>{let n=0,t0=performance.now();(function f(){n++;if(performance.now()-t0<2000)requestAnimationFrame(f);else r(n/2)})()});
