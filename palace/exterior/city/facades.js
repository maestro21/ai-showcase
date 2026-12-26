// The Kremlin and the real buildings: one mesh with the facade sheet of the modern houses, one plain mesh for all the rest. The invented houses are in houses.js.
import * as THREE from 'three';
import {FLOOR} from './houses.js';import {MERLON,THICK,WALL,wallSides,crowned} from './kremlin.js';
import {PLAIN_HEAD,PLAIN_COLOUR,PLAIN_ROUGH,PLAIN_LAMP} from './house-shader.js';
// Width of a window column and height of a floor in metres. The outlines and heights of these buildings are real, their windows are only a pattern that shows the scale. Churches, the Mausoleum, the Manege and the towers stay plain
const WINDOWS={'grand-kremlin-palace':[3.6,5.2],arsenal:[6.4,7],senate:[3.6,5],armoury:[3.8,6],apartments:[3.6,5],'stables-building':[3.6,5],'poteshny-palace':[3,3.7],'poteshny-north-wing':[3,4],'patriarch-palace':[4,4.5],gum:[4.2,5],'pashkov-house':[3.8,5],'lenin-library':[3.4,6.5],'historical-museum':[3.2,5.5],udarnik:[4.6,5]};
class Mesh3{constructor(){this.p=[];this.n=[];this.u=[];this.c=[];this.k=[];this.i=[]}
 quad(a,b,c,d,n,uv,col,kind){const o=this.p.length/3;this.p.push(...a,...b,...c,...d);for(let j=0;j<4;j++){this.n.push(...n);this.c.push(...col);this.k.push(...kind)}this.u.push(...uv);this.i.push(o,o+1,o+2,o,o+2,o+3)}
 tri(a,b,c,col,kind){const q=new THREE.Vector3(...b).sub(new THREE.Vector3(...a)).cross(new THREE.Vector3(...c).sub(new THREE.Vector3(...a))).normalize(),o=this.p.length/3;this.p.push(...a,...b,...c);for(let j=0;j<3;j++){this.n.push(q.x,q.y,q.z);this.c.push(...col);this.k.push(...kind)}this.u.push(0,0,0,0,0,0);this.i.push(o,o+1,o+2)}
 geometry(){const g=new THREE.BufferGeometry(),f=(a,n)=>new THREE.Float32BufferAttribute(a,n);g.setAttribute('position',f(this.p,3));g.setAttribute('normal',f(this.n,3));g.setAttribute('uv',f(this.u,2));g.setAttribute('color',f(this.c,3));g.setIndex(this.i);g.userData={own:g.attributes.color,kind:f(this.k,3)};return g}}
const rgb=h=>{const c=new THREE.Color(typeof h==='string'?'#'+h:h);return[c.r,c.g,c.b]},no=[0,0,0,0,0,0,0,0];
export const signed=r=>r.reduce((s,p,i)=>{const q=r[(i+1)%r.length];return s+p[0]*q[1]-q[0]*p[1]},0)/2;
// walls of a closed outline seen from outside; hole = courtyard. floors > 0: rows of the facade sheet
function walls(m,ring,y0,h,col,kind,{hole=false,floors=0,brick=false,windows=null}={}){const r=(signed(ring)>0)!==hole?[...ring].reverse():ring;let along=10;
 for(let i=0;i<r.length;i++){const a=r[i],b=r[(i+1)%r.length],L=Math.hypot(b[0]-a[0],b[1]-a[1]);if(L<.05)continue;const s0=along;along+=L;const n=[-(b[1]-a[1])/L,0,(b[0]-a[0])/L],q=(lo,hi,v0,v1)=>{const u=Math.max(1,Math.round(L/(FLOOR*h/(floors*FLOOR||h))))/2;m.quad([a[0],lo,a[1]],[b[0],lo,b[1]],[b[0],hi,b[1]],[a[0],hi,a[1]],n,floors?[0,v0,u,v0,u,v1,0,v1]:no,col,kind)};
  if(!floors&&windows&&L>2.4&&h>2.6){const c=3000+Math.max(1,Math.round(L/windows[0])),f=Math.max(1,Math.round(h/windows[1]));m.quad([a[0],y0,a[1]],[b[0],y0,b[1]],[b[0],y0+h,b[1]],[a[0],y0+h,a[1]],n,[3000,0,c,0,c,f,3000,f],col,kind);continue}
  if(!floors){if(!brick)q(y0,y0+h);else m.quad([a[0],y0,a[1]],[b[0],y0,b[1]],[b[0],y0+h,b[1]],[a[0],y0+h,a[1]],n,[s0,y0+10,s0+L,y0+10,s0+L,y0+h+10,s0,y0+h+10],col,kind);continue}
  const f=h/floors;q(y0,y0+f,0,.25);let k=1;for(;k+2<floors;k+=2)q(y0+k*f,y0+(k+2)*f,.25,.75);if(k<floors-1){q(y0+k*f,y0+(k+1)*f,.25,.5);k++}if(floors>1)q(y0+(floors-1)*f,y0+h,.75,1)}}
function cap(m,outer,holes,y,col,kind){const o=signed(outer)>0?outer:[...outer].reverse(),H=holes.map(h=>signed(h)<0?h:[...h].reverse()),all=[...o,...H.flat()];for(const [a,b,c] of THREE.ShapeUtils.triangulateShape(o.map(p=>new THREE.Vector2(...p)),H.map(h=>h.map(p=>new THREE.Vector2(...p)))))
 {const P=[all[a],all[b],all[c]].map(p=>[p[0],y,p[1]]),up=(P[1][0]-P[0][0])*(P[2][2]-P[0][2])-(P[1][2]-P[0][2])*(P[2][0]-P[0][0])<0;m.tri(P[0],up?P[1]:P[2],up?P[2]:P[1],col,kind)}}
const frame=(x,z,a)=>{const c=Math.cos(a),s=Math.sin(a);return(u,v)=>[x+u*c+v*s,z-u*s+v*c]},rect=(at,u0,u1,v0,v1)=>[at(u0,v0),at(u1,v0),at(u1,v1),at(u0,v1)];
function block(m,ring,y0,h,col,kind,bottom=false,brick=false){walls(m,ring,y0,h,col,kind,{brick});cap(m,ring,[],y0+h,col,kind);if(bottom){const r=signed(ring)>0?ring:[...ring].reverse(),P=r.map(p=>[p[0],y0,p[1]]);m.tri(P[0],P[1],P[2],col,kind);m.tri(P[0],P[2],P[3],col,kind)}}
function spire(m,at,w,y0,y1,col,kind){const r=rect(at,-w/2,w/2,-w/2,w/2),q=signed(r)>0?[...r].reverse():r,top=[...at(0,0)];q.forEach((p,i)=>{const n=q[(i+1)%4];m.tri([p[0],y0,p[1]],[n[0],y0,n[1]],[top[0],y1,top[1]],col,kind)})}
// two horns with a notch between them, seen from outside; the inner side looks the same. Its uv lies 1000 m off, so the checks can count them
function merlon(m,at,u,v,y,col,kind){const w=MERLON.wide/2,d=MERLON.deep/2,H=MERLON.high,p=[[-w,0],[w,0],[w,H],[0,H-MERLON.notch],[-w,H]],P=([a,b],e)=>{const [x,z]=at(u+a,v+e*d);return[x,y+b,z]},put=(a,b,c,e)=>{const q=e>0?[a,b,c]:[a,c,b],o=m.p.length/3;m.tri(...q.map(k=>P(p[k],e)),col,kind);q.forEach((k,i)=>{m.u[(o+i)*2]=u+p[k][0]+1000;m.u[(o+i)*2+1]=p[k][1]+10})};
 for(const e of [-1,1]){put(0,1,3,e);put(1,2,3,e);put(0,3,4,e)}for(const [a,b] of [[1,2],[2,3],[3,4],[4,0]]){const A=P(p[a],1),B=P(p[a],-1),C=P(p[b],-1),D=P(p[b],1);m.tri(A,B,C,col,kind);m.tri(A,C,D,col,kind)}}
// a star of red glass on a pole; it faces the Palace, in truth it turns with the wind. q: see crowned() in kremlin.js
function star(m,{x,z,y,foot,radius:R},y0,kind){const l=Math.hypot(x,z),n=[-x/l,-z/l],s=[-n[1],n[0]],glass=rgb(0xb01018),o=Array.from({length:10},(_,i)=>{const a=i*Math.PI/5,r=i%2?R*.382:R;return[x+s[0]*Math.sin(a)*r,y0+y+Math.cos(a)*r,z+s[1]*Math.sin(a)*r]});
 for(const e of [-1,1]){const c=[x+n[0]*THICK/2*e,y0+y,z+n[1]*THICK/2*e];o.forEach((p,i)=>{const q=o[(i+1)%10],a=m.p.length/3;m.tri(...(e<0?[c,p,q]:[c,q,p]),glass,kind);for(let k=0;k<6;k++)m.u[a*2+k]=-10})}
 block(m,rect(frame(x,z,0),-.09,.09,-.09,.09),y0+foot,y-R*.3-foot,rgb(0x8a7a4a),kind)}
// one part of a real building: straight walls, then a simple roof
function part(m,q,y0,col,roof,kind,brick=false,windows=null){const rh=q.r?q.rh:0,lo=y0+(q.m||0),top=y0+q.h,eave=top-rh;for(const o of q.o){const holes=(q.i||[]).filter(h=>inside(h[0],o));if(eave-lo>.05){walls(m,o,lo,eave-lo,col,kind,{brick,windows});holes.forEach(h=>walls(m,h,lo,eave-lo,col,kind,{hole:true,windows}))}
  if(!rh||holes.length){cap(m,o,holes,eave,roof,kind);continue}
  if((q.r==='gabled'||q.r==='hipped')&&o.length===4){ridge(m,o,eave,top,q.r==='hipped'?.5:0,roof,col,kind);continue}
  if(q.r==='gabled'){cap(m,o,[],eave+rh/2,roof,kind);walls(m,o,eave,rh/2,col,kind);continue}
  const c=o.reduce((s,p)=>[s[0]+p[0]/o.length,s[1]+p[1]/o.length],[0,0]),r=signed(o)>0?[...o].reverse():o,prof=q.r==='onion'?[[1,0],[1.18,.28],[.55,.62],[0,1]]:q.r==='dome'?[[1,0],[.8,.55],[0,1]]:[[1,0],[0,1]];
  const foot=brick&&eave-y0<1; // a "roof" that starts at the ground is the sloped foot of a tower: brickwork
  for(let j=0;j+1<prof.length;j++){const [s,t]=prof[j],[S,T]=prof[j+1],at=(p,k)=>[c[0]+(p[0]-c[0])*k,c[1]+(p[1]-c[1])*k];r.forEach((p,i)=>{const n=r[(i+1)%r.length],A=at(p,s),B=at(n,s),C=at(n,S),D=at(p,S),y=eave+t*rh,Y=eave+T*rh;m.tri([A[0],y,A[1]],[B[0],y,B[1]],[C[0],Y,C[1]],foot?col:roof,kind);if(foot){const l=Math.hypot(B[0]-A[0],B[1]-A[1]),u=m.u.length-6;[10,y+10,10+l,y+10,10+l/2,Y+10].forEach((v,k)=>m.u[u+k]=v)}if(S>0)m.tri([A[0],y,A[1]],[C[0],Y,C[1]],[D[0],Y,D[1]],roof,kind)})}}}
// roof with a ridge along the longer side of four corners; hip = how far the ridge ends move in, in half widths
function ridge(m,o,y,Y,hip,roof,wall,kind){const r=signed(o)>0?[...o].reverse():[...o],L=(a,b)=>Math.hypot(b[0]-a[0],b[1]-a[1]);if(L(r[0],r[1])<L(r[1],r[2]))r.push(r.shift());const [a,b,c,d]=r,mid=(p,q)=>[(p[0]+q[0])/2,(p[1]+q[1])/2],E=mid(b,c),F=mid(d,a),l=L(E,F),k=Math.min(.49,hip*L(b,c)/l),P=[F[0]+(E[0]-F[0])*k,F[1]+(E[1]-F[1])*k],Q=[E[0]+(F[0]-E[0])*k,E[1]+(F[1]-E[1])*k],v=(p,h)=>[p[0],h,p[1]],w=hip?roof:wall;
 m.tri(v(a,y),v(b,y),v(Q,Y),roof,kind);m.tri(v(a,y),v(Q,Y),v(P,Y),roof,kind);m.tri(v(c,y),v(d,y),v(P,Y),roof,kind);m.tri(v(c,y),v(P,Y),v(Q,Y),roof,kind);m.tri(v(b,y),v(c,y),v(Q,Y),w,kind);m.tri(v(d,y),v(a,y),v(P,Y),w,kind)}
// the rectangle around a long outline, along its longest wall
function longBox(o){let a=0,best=0;o.forEach((p,i)=>{const q=o[(i+1)%o.length],l=Math.hypot(q[0]-p[0],q[1]-p[1]);if(l>best){best=l;a=Math.atan2(-(q[1]-p[1]),q[0]-p[0])}});const c=Math.cos(a),s=Math.sin(a),U=o.map(p=>p[0]*c-p[1]*s),V=o.map(p=>p[0]*s+p[1]*c);return rect(frame(0,0,a),Math.min(...U),Math.max(...U),Math.min(...V),Math.max(...V))}
export function buildFacades(data,KIND,y0){const M={modern:new Mesh3,plain:new Mesh3},K=Object.fromEntries(Object.entries(KIND).map(([k,v])=>[k,rgb(v)])),P=M.plain;
 const flatRoof=rgb(0x77746e);
 for(const b of data.realBuildings.items){if(!b.drawn)continue;const kind=K.standing,col=b.look==='plain'?rgb(b.color):[1,1,1],m=M[b.look]||P,top=col.map(v=>v*.7);if(b.parts.length){b.parts.forEach(q=>part(P,q,y0,col,q.r==="onion"?rgb(0x4f7a6b):top,kind,false,WINDOWS[b.id]));continue}
  if(b.roof==="gable"){const o=longBox(b.outer[0]);walls(P,o,y0,b.eaves,col,kind);ridge(P,o,y0+b.eaves,y0+b.height,0,rgb(0x6f7a70),col,kind);continue}
  b.outer.forEach(o=>{walls(m,o,y0,b.height,col,kind,{floors:b.floors||0,windows:WINDOWS[b.id]});const holes=b.inner.filter(q=>inside(q[0],o));holes.forEach(q=>walls(m,q,y0,b.height,col,kind,{floors:b.floors||0,hole:true,windows:WINDOWS[b.id]}));cap(P,o,holes,y0+b.height,b.look==='plain'?col.map(v=>v*.7):flatRoof,kind)});}
 // The Kremlin: brick walls between the towers with merlons on the outer edge, brick towers, five stars. Sizes: kremlin.js
 const H=data.kremlin.wallHeight,red=rgb(0xa9604e),tw=rgb(0xb16957),gr=rgb(0x566a5a),E=K.estimate;
 for(const {x,z,l,a,out,merlons} of wallSides(data.kremlin)){const at=frame(x,z,a);block(P,rect(at,-l/2,l/2,-WALL/2,WALL/2),y0,H,red,E,false,true);for(let k=0;k<merlons;k++)merlon(P,at,-l/2+(k+.5)*l/merlons,out*MERLON.out,y0+H,red,E)}
 for(const q of data.kremlin.towers){const iv=q.id==="ivan-the-great",{parts,star:top}=crowned(q);if(q.parts.length>2)parts.forEach(p=>part(P,p,y0,iv?rgb(0xe0dacb):tw,p.r?(iv?rgb(0xc9a24a):gr):tw,E,!iv));
  else{const at=frame(q.x,q.z,q.a||0),w=q.w;block(P,rect(at,-w/2,w/2,-w/2,w/2),y0,q.h*.62,iv?rgb(0xe0dacb):tw,E,false,!iv);spire(P,at,w,y0+q.h*.62,y0+q.h,iv?rgb(0xc9a24a):gr,E)}
  if(top)star(P,top,y0,E)}
 return Object.fromEntries(Object.entries(M).map(([k,m])=>[k,m.geometry()]))}
function inside([x,z],r){let c=false;for(let i=0,j=r.length-1;i<r.length;j=i++)if((r[i][1]>z)!==(r[j][1]>z)&&x<(r[j][0]-r[i][0])*(z-r[i][1])/(r[j][1]-r[i][1])+r[i][0])c=!c;return c}
// the plain mesh: colours of its corners, brickwork and stars, see house-shader.js
export function plainMaterial(dusk){const m=new THREE.MeshStandardMaterial({vertexColors:true,roughness:.9});m.defines={...m.defines,USE_UV:''};
 m.onBeforeCompile=s=>{s.uniforms.dusk=dusk;s.fragmentShader=s.fragmentShader.replace('void main() {',PLAIN_HEAD+'\nvoid main() {').replace('#include <color_fragment>','#include <color_fragment>'+PLAIN_COLOUR).replace('#include <roughnessmap_fragment>','#include <roughnessmap_fragment>'+PLAIN_ROUGH).replace('#include <emissivemap_fragment>','#include <emissivemap_fragment>'+PLAIN_LAMP)};m.customProgramCacheKey=()=>'city-plain';return m}
export async function loadFacades(root,anisotropy){const L=new THREE.TextureLoader(),one=async(n,s)=>{const t=await L.loadAsync(`${root}${n}-${s}.jpg`);t.wrapS=THREE.RepeatWrapping;t.anisotropy=anisotropy;if(s==='color')t.colorSpace=THREE.SRGBColorSpace;return t};
 return Object.fromEntries(await Promise.all(['classic','modern','old'].map(async n=>{const [map,normalMap,roughnessMap]=await Promise.all(['color','normalgl','roughness'].map(s=>one(n,s)));return[n,new THREE.MeshStandardMaterial({map,normalMap,roughnessMap,roughness:1,vertexColors:true})]})))}
