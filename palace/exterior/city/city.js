// The city around the Palace, built from city.json: streets, river, bridges, houses, Kremlin.
import * as THREE from 'three';
import {buildFacades,plainMaterial} from './facades.js';import {createHouses} from './house-mesh.js';
export const FLAT=-.1, KIND={today:0x7fa3b8,standing:0x2f6ea5,proposed:0xc2362b,infill:0xc9a227,estimate:0x8c62b5};
const V=(x,y)=>new THREE.Vector2(x,y);
function geometry(pos,idx,uvScale=8){const g=new THREE.BufferGeometry(),n=pos.length/3,uv=new Float32Array(n*2);for(let i=0;i<n;i++){uv[i*2]=pos[i*3]/uvScale;uv[i*2+1]=pos[i*3+2]/uvScale}
 g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));g.setAttribute('uv',new THREE.BufferAttribute(uv,2));if(idx)g.setIndex(idx);return g}
const up=g=>{const n=g.attributes.position.count,a=new Float32Array(n*3);for(let i=0;i<n;i++)a[i*3+1]=1;g.setAttribute('normal',new THREE.BufferAttribute(a,3));return g};
// flat polygons, facing up
export function plates(rings,y){const pos=[],idx=[];for(const r of rings){const o=pos.length/3;for(const [x,z] of r)pos.push(x,y,z);for(const [a,b,c] of THREE.ShapeUtils.triangulateShape(r.map(p=>V(...p)),[])){const [p,q,s]=[r[a],r[b],r[c]],up=(q[0]-p[0])*(s[1]-p[1])-(q[1]-p[1])*(s[0]-p[0])<0;idx.push(o+a,o+(up?b:c),o+(up?c:b))}}return up(geometry(pos,idx))}
// flat ribbons with mitred corners
export function ribbons(items,y){const pos=[],idx=[];for(const {p,w} of items){const o=pos.length/3,N=p.length,dir=i=>{const a=p[i],b=p[i+1],l=Math.hypot(b[0]-a[0],b[1]-a[1])||1;return[(b[0]-a[0])/l,(b[1]-a[1])/l]};
 for(let i=0;i<N;i++){const a=dir(Math.max(0,i-1)),b=dir(Math.min(N-2,i)),nx=-(a[1]+b[1]),nz=a[0]+b[0],l=Math.hypot(nx,nz)||1,k=Math.min(1.6,1/Math.max(.3,(nx*-b[1]+nz*b[0])/l))*w/2/l;pos.push(p[i][0]+nx*k,y,p[i][1]+nz*k,p[i][0]-nx*k,y,p[i][1]-nz*k);if(i<N-1){const q=o+i*2;for(const t of [[q,q+2,q+1],[q+1,q+2,q+3]])idx.push(t)}}}
 for(const t of idx){const [a,b,c]=t.map(i=>[pos[i*3],pos[i*3+2]]);if((b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0])>0)t.reverse()} // sharp turns fold the ribbon
 return up(geometry(pos,idx.flat()))}
function kremlinFloor(data){const K=data.kremlin,G=K.ground;if(!G)return null;const wall=[...K.wall,K.wall[0]],own=data.realBuildings.items.filter(b=>b.drawn&&inRing(...b.outer[0][0],K.wall)).flatMap(b=>b.outer.map(r=>({w:G.apron*2,p:[...r,r[0]]})));
 const list=[[plates(G.paved.map(q=>q.p),FLAT),0xb1ada2],[ribbons([...own,{w:G.wallGap*2,p:wall}],FLAT),0xa8a498],[ribbons(G.paths,FLAT),0xbdb49c]],pos=[],idx=[],col=[],c=new THREE.Color();
 for(const [g,hex] of list){const o=pos.length/3,p=g.attributes.position;c.set(hex);for(let i=0;i<p.count;i++){pos.push(p.getX(i),p.getY(i),p.getZ(i));col.push(c.r,c.g,c.b)}for(const i of g.index.array)idx.push(o+i)}
 const paving=up(geometry(pos,idx));paving.setAttribute('color',new THREE.Float32BufferAttribute(col,3));return{lawn:plates([K.wall],FLAT),paving}}
const inRing=(x,z,r)=>{let c=false;for(let i=0,j=r.length-1;i<r.length;j=i++)if((r[i][1]>z)!==(r[j][1]>z)&&x<(r[j][0]-r[i][0])*(z-r[i][1])/(r[j][1]-r[i][1])+r[i][0])c=!c;return c};
const inDeck=(x,z,b)=>{const c=Math.cos(b.angle),s=Math.sin(b.angle),dx=x-b.x,dz=z-b.z;return Math.abs(dx*c-dz*s)<b.length/2&&Math.abs(dx*s+dz*c)<b.width/2+.5};
// vertical river walls that face the water, and a low parapet on top of them
export function banks(rings,box,level,decks){const wall=[],par=[],edge=(a,b)=>{for(let i=0;i<4;i++){const p=box[i],q=box[(i+1)%4],l=Math.hypot(q[0]-p[0],q[1]-p[1]),d=([x,z])=>Math.abs((q[0]-p[0])*(z-p[1])-(q[1]-p[1])*(x-p[0]))/l;if(d(a)<45&&d(b)<45&&Math.abs(d(a)-d(b))<2)return true}return false};
 const quad=(o,a,b,y0,y1)=>o.push(a[0],y0,a[1],b[0],y0,b[1],b[0],y1,b[1],a[0],y0,a[1],b[0],y1,b[1],a[0],y1,a[1]),top=(o,a,b,c,d,y)=>o.push(a[0],y,a[1],b[0],y,b[1],c[0],y,c[1],a[0],y,a[1],c[0],y,c[1],d[0],y,d[1]);
 for(const r of rings)for(let i=0;i<r.length;i++){let a=r[i],b=r[(i+1)%r.length];const L=Math.hypot(b[0]-a[0],b[1]-a[1]);if(L<.2||edge(a,b))continue;let nx=-(b[1]-a[1])/L,nz=(b[0]-a[0])/L;
  if(!inRing((a[0]+b[0])/2+nx*.3,(a[1]+b[1])/2+nz*.3,r)){[a,b]=[b,a];nx=-nx;nz=-nz} // n points to the water
  if(rings.some(q=>q!==r&&inRing((a[0]+b[0])/2-nx*.3,(a[1]+b[1])/2-nz*.3,q)))continue; // water on both sides: a seam, not a bank
  quad(wall,a,b,level,FLAT);const n=Math.max(1,Math.round(L/8)),at=(k,o)=>[a[0]+(b[0]-a[0])*k/n-nx*o,a[1]+(b[1]-a[1])*k/n-nz*o];
  for(let k=0;k<n;k++){const m=at(k+.5,.3);if(decks.some(d=>inDeck(...m,d)))continue;const p=at(k,0),q=at(k+1,0),P=at(k,.6),Q=at(k+1,.6);quad(par,p,q,FLAT,1);quad(par,Q,P,FLAT,1);top(par,p,q,Q,P,1)}}
 const make=p=>{const g=geometry(p),u=g.attributes.uv;for(let i=0;i<u.count;i++)u.setXY(i,(p[i*3]+p[i*3+2])/8,p[i*3+1]/8);g.computeVertexNormals();return g};return{wall:make(wall),parapet:make(par)}}
export function createCity(data,mat,facades){
 const group=new THREE.Group();group.name='city: alternative history';const swaps=[],stats={triangles:0,meshes:0,instances:0};
 // Everything flat is painted in order without depth, so thin layers don't flicker far away. The river is a hole: stencil first, then water and walls behind it.
 const mk=(base,over)=>{const m=base.clone();Object.assign(m,over);return m},paint=(m,extra={})=>mk(m,{depthTest:false,depthWrite:false,...extra});
 const tint=(m,hex)=>{m.color.set(hex);return m};
 const add=(g,m,order,kind,shadow=false,count=0)=>{const o=count?new THREE.InstancedMesh(g,m,count):new THREE.Mesh(g,m);o.renderOrder=order;o.receiveShadow=true;o.castShadow=shadow;o.matrixAutoUpdate=false;o.userData.kind=kind;if(kind){const f=m.clone();f.map=f.bumpMap=f.normalMap=f.roughnessMap=null;f.color.set(KIND[kind]);f.roughness=.9;f.metalness=0;f.vertexColors=false;swaps.push([o,m,f])}group.add(o);
  const t=(g.index?g.index.count:g.attributes.position.count)/3*(count||1);stats.triangles+=t;stats.meshes++;stats.instances+=count;return o};
 const far=30000,field=tint(paint(mat.grass),0x75795f),soil=tint(paint(mat.walk),0xa39f92);
 add(plates([[[-far,-far],[far,-far],[far,far],[-far,far]]],FLAT),field,-30,null);add(plates([data.box],FLAT),soil,-29,null);
 add(ribbons(data.streetsToday.items,FLAT),tint(paint(mat.road),0x6c6d6b),-28,'today');
 add(plates([data.square.p],FLAT),tint(paint(mat.plaza),0xb1ada2),-27,'proposed');
 add(ribbons(data.streets1935.items,FLAT),tint(paint(mat.road),0x7d7b76),-26,'proposed');
 // Kremlin floor: lawns over the whole yard, then squares, paths and aprons on top of them as one mesh. Our own design, marked as invented
 const yard=kremlinFloor(data);if(yard){add(yard.lawn,tint(paint(mat.grass),0x8c9a66),-25.8,'infill');add(yard.paving,tint(paint(mat.plaza,{vertexColors:true}),0xffffff),-25.7,'infill')}
 const quay=[];for(const r of data.water.rings)quay.push({w:28,p:[...r,r[0]]});add(ribbons(quay,FLAT),tint(paint(mat.walk),0x99958a),-25,'today');
 add(plates(data.water.rings,FLAT),new THREE.MeshBasicMaterial({colorWrite:false,depthTest:false,depthWrite:false,stencilWrite:true,stencilRef:1,stencilZPass:THREE.ReplaceStencilOp}),-24,null).receiveShadow=false;
 const hole={depthTest:true,depthFunc:THREE.AlwaysDepth,depthWrite:true,stencilWrite:true,stencilRef:1,stencilFunc:THREE.EqualStencilFunc};
 // The ground writes its depth here, everywhere except the river
 const floor=add(plates([[[-far,-far],[far,-far],[far,far],[-far,far]]],FLAT),new THREE.MeshBasicMaterial({colorWrite:false,depthFunc:THREE.AlwaysDepth,stencilWrite:true,stencilRef:1,stencilFunc:THREE.NotEqualStencilFunc}),-23,null);floor.receiveShadow=false;
 const grow=data.water.rings;add(plates(grow,data.water.level),mk(mat.river,hole),-22,'today');
 const b=banks(data.water.rings,data.box,data.water.level,data.bridges.items);add(b.wall,mk(mat.granite,hole),-21,'today');add(b.parapet,mat.granite.clone(),0,'today');
 const full=new THREE.BoxGeometry(1,1,1),d=new THREE.Object3D(),put=(o,i,x,y,z,w,h,l,a=0)=>{d.position.set(x,y,z);d.scale.set(w,h,l);d.rotation.set(0,a,0);d.updateMatrix();o.setMatrixAt(i,d.matrix)};
 const done=o=>{o.instanceMatrix.needsUpdate=true;if(o.instanceColor)o.instanceColor.needsUpdate=true;o.computeBoundingSphere();return o};
 const dusk={value:0},built=createHouses(data,facades,dusk,FLAT,add); // the windows of some rooms are lit in the evening
 const K=data.bridges.items,decks=add(full,mk(mat.granite,{map:null,bumpMap:null}),0,'proposed',true,K.length*5);
 K.forEach((q,i)=>{const s=Math.sin(q.angle),co=Math.cos(q.angle),at=(u,v)=>[q.x+u*co+v*s,q.z-u*s+v*co];put(decks,i*5,q.x,-.5,q.z,q.length,1.4,q.width,q.angle);
  [-1,1].forEach((e,j)=>{const [x,z]=at(0,e*(q.width/2-.3));put(decks,i*5+1+j,x,.7,z,q.length,1,.6,q.angle);const [px,pz]=at(e*q.length/6,0);put(decks,i*5+3+j,px,(data.water.level-1.2)/2,pz,4,-data.water.level-1.2,q.width-4,q.angle)})});done(decks);
 const G=buildFacades(data,KIND,FLAT),looks={...facades,plain:plainMaterial(dusk)},own=[];
 for(const [k,g] of Object.entries(G)){if(!g.index.count)continue;const o=add(g,looks[k],0,null,true),flat=new THREE.MeshStandardMaterial({vertexColors:true,roughness:.9});o.userData.look=k;own.push([o,looks[k],flat])}
 let tints=null;return{group,stats,houses:built.all,showKinds(on){for(const [o,m,f] of own){o.material=on?f:m;o.geometry.setAttribute('color',o.geometry.userData[on?'kind':'own'])}for(const [o,m,f] of swaps){for(const k of ['depthTest','depthWrite','depthFunc','stencilWrite','stencilRef','stencilFunc','stencilZPass'])f[k]=m[k];o.material=on?f:m}const i=built.small.instanceColor;tints??=i.array.slice();if(on)i.array.fill(1);else i.array.set(tints);i.needsUpdate=true},
  // name: day or dusk
  setLight(name){dusk.value=name==='dusk'?1:0}};
}
