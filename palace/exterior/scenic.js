import * as THREE from 'three';
import { mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
export const vec=(x,y,z)=>new THREE.Vector3(x,y,z);
const rgb=h=>new THREE.Color(h);
function random(seed=74321){let x=seed;return()=>{x=(Math.imul(x,1664525)+1013904223)|0;return (x>>>0)/4294967296}}
const rnd=random(); const rr=(a,b)=>a+(b-a)*rnd();
const hash=(x,y)=>{let n=Math.imul(x,374761393)+Math.imul(y,668265263)|0;n=Math.imul(n^(n>>>13),1274126177);return ((n^(n>>>16))>>>0)/4294967295}
const sm=x=>x*x*(3-2*x); const mix=(a,b,t)=>a+(b-a)*t;
function vn(x,y){let i=Math.floor(x),j=Math.floor(y),u=sm(x-i),v=sm(y-j);return mix(mix(hash(i,j),hash(i+1,j),u),mix(hash(i,j+1),hash(i+1,j+1),u),v)}
function fbm(x,y){return .56*vn(x,y)+.26*vn(x*2.03+7,y*2.03-1)+.12*vn(x*4.15+13,y*4.15)+.06*vn(x*8.3+2,y*8.3-5)}
function texture(kind='stone',size=256){
 const c=document.createElement('canvas');c.width=c.height=size;let ctx=c.getContext('2d'),im=ctx.createImageData(size,size);
 for(let y=0;y<size;y++)for(let x=0;x<size;x++){
  let t=fbm(x/39,y/39),g=hash(x,y),m=255;
  if(kind==='stone'){let row=Math.floor(y/64),seam=y%64<1.6||(x+((row%2)*64))%128<1.4;m=(seam?184:218)+t*29+g*7;}
  if(kind==='granite'){m=163+t*70+g*19;}
  if(kind==='grass'){m=212+t*22+g*8;}
  if(kind==='paving'){let row=Math.floor(y/64),seam=y%64<2||(x+((row%2)*64))%64<2;m=(seam?147:205)+t*35+g*10;}
  if(kind==='water'){m=128+24*Math.sin(x*.13+y*.35+t*6)+16*Math.sin(x*.22-y*.42)+15*(g-.5)}
  let i=(y*size+x)*4;im.data[i]=im.data[i+1]=im.data[i+2]=Math.min(255,Math.max(0,m));im.data[i+3]=255;
 }
 ctx.putImageData(im,0,0);const map=new THREE.CanvasTexture(c);map.wrapS=map.wrapT=THREE.RepeatWrapping;map.colorSpace=kind==='water'?THREE.NoColorSpace:THREE.SRGBColorSpace;map.anisotropy=4;return map;
}
function dataClone(t){let x=t.clone();x.colorSpace=THREE.NoColorSpace;x.needsUpdate=true;return x}
const materials={};
function std(name,hex,rough=.8,metal=0,map=null,bump=null,scale=.12){const m=new THREE.MeshStandardMaterial({name,color:hex,roughness:rough,metalness:metal,map,bumpMap:bump,bumpScale:scale});materials[name]=m;return m}
let tex;
export function setupMaterials(){
 let stone=texture('stone'),granite=texture('granite'),grass=texture('grass'),paving=texture('paving'),water=texture('water');
 tex={stone,granite,grass,paving,water,stoneB:dataClone(stone),graniteB:dataClone(granite),pavingB:dataClone(paving)};
 std('limestone',0xe8ddc1,.87,0,stone,tex.stoneB,.11);std('pilaster',0xe9ddc9,.82,0,stone,tex.stoneB,.085);
 std('wall',0x6a665c,.85,0,stone,tex.stoneB,.07);std('window',0x243b45,.23,.55);
 materials.window.envMapIntensity=1.5;materials.window.polygonOffset=true;materials.window.polygonOffsetFactor=-1;materials.window.polygonOffsetUnits=-1;
 std('bronze-frame',0xb48345,.4,.7);std('granite',0x8c7c78,.84,.05,granite,tex.graniteB,.12);std('roof',0x807d72,.8,.18,granite,tex.graniteB,.05);
 std('statue',0xb5a188,.55,.49);std('statue-highlight',0xb8a489,.52,.49);
 std('plaza',0xa8a69e,.93,0,paving,tex.pavingB,.025);std('grass',0x576c43,.99,0,grass);
 std('road',0x57595b,.95,0,granite);std('walk',0x95948c,.93,0,paving);
 std('citywall',0xb9a58c,.96,0,stone,tex.stoneB,.05);std('cityroof',0x6c5a50,.91);std('citywindow',0x404c49,.45,.2);
 let f=document.createElement('canvas');f.width=512;f.height=256;let fc=f.getContext('2d');fc.fillStyle='#c9bbae';fc.fillRect(0,0,512,256);
 for(let y=0;y<5;y++)for(let x=0;x<10;x++){let px=x*51+14,py=y*51+12;fc.fillStyle='#a89d90';fc.fillRect(px-2,py-2,23,30);fc.fillStyle='#4b5553';fc.fillRect(px,py,19,26);fc.fillStyle='#827f70';fc.fillRect(px+8,py,2,26)}
 let ft=new THREE.CanvasTexture(f);ft.colorSpace=THREE.SRGBColorSpace;ft.anisotropy=4;std('citywallfar',0xb9a997,.95,0,ft);
 
 std('tree',0xb8c497,.92);std('trunk',0x604639,.95);
 std('lamp',0x4c4940,.45,.6);std('lampglass',0xffe6af,.3,.04);materials.lampglass.emissive.set(0xffbd66);materials.lampglass.emissiveIntensity=.08;
 std('human',0x6e6258,.94);std('skin',0xc2a087,.93);std('vehicle',0x33474a,.38,.28);std('tire',0x292a29,.96);
 return materials;
}
function planarUV(mesh,period=6){
 const g=mesh.geometry,p=g.attributes.position,n=g.attributes.normal;let uv=new Float32Array(p.count*2);
 for(let i=0;i<p.count;i++){let x=p.getX(i),y=p.getY(i),z=p.getZ(i),nx=Math.abs(n.getX(i)),ny=Math.abs(n.getY(i)),nz=Math.abs(n.getZ(i));
 if(ny>nx&&ny>nz){uv[i*2]=x/period;uv[i*2+1]=z/period;}else if(nx>nz){uv[i*2]=z/period;uv[i*2+1]=y/period;}else{uv[i*2]=x/period;uv[i*2+1]=y/period;}}
 g.setAttribute('uv',new THREE.BufferAttribute(uv,2));
}
export function beautify(model){
 model.traverse(o=>{if(!o.isMesh)return;let n=o.material.name;o.material=materials[n]||o.material;
  if(o.material.map)planarUV(o,n==='granite'?4:6);
  if(o.name.startsWith('statue')&&n.startsWith('statue')){let g=o.geometry;g.deleteAttribute('normal');g=mergeVertices(g,1e-4);g.computeVertexNormals();o.geometry.dispose();o.geometry=g;}
  o.castShadow=true;o.receiveShadow=true;
 });
}
let skyTex={};
export function skyTexture(mode='day'){
 if(skyTex[mode])return skyTex[mode];
 const W=1024,H=512,c=document.createElement('canvas');c.width=W;c.height=H;const ctx=c.getContext('2d'),im=ctx.createImageData(W,H);
 const dusk=mode==='dusk'; const top=dusk?[65,94,123]:[53,107,164],horizon=dusk?[208,151,117]:[203,216,225],ground=dusk?[96,85,78]:[137,141,129]; 
 for(let y=0;y<H;y++){
  const t=(.5-y/H)*2, elev=t*Math.PI/2, z=Math.sin(elev);
  for(let x=0;x<W;x++){
   const lon=(x/W)*Math.PI*2, dx=Math.cos(lon)*Math.cos(elev),dz=Math.sin(lon)*Math.cos(elev);
   let col=t>=0?horizon.map((v,k)=>mix(v,top[k],Math.pow(Math.max(0,z),.61))):horizon.map((v,k)=>mix(v,ground[k],Math.min(1,-z*2)));
   if(t>0.015){
    // Clouds on a virtual high plane: dimensional perspective, layered soft noise.
    const u=dx/(z+.17)*4,v=dz/(z+.17)*4;
    let f=fbm(u+13,v+8), f2=fbm(u*1.6+7,v*1.6-15);
    let coverage=sm(Math.min(1,Math.max(0,(f-.46)*4.3)))*sm(Math.min(1,t*13));
    let cloud=[244,241,230].map((q,i)=>mix(q,q*(dusk?.66:.69),Math.max(0,(f2-.28)*1.1)));
    if(dusk)cloud=[cloud[0],cloud[1]*.83,cloud[2]*.74];
    col=col.map((v,i)=>mix(v,cloud[i],coverage*.90));
   }
   const i=(y*W+x)*4;for(let k=0;k<3;k++)im.data[i+k]=Math.round(col[k]);im.data[i+3]=255;
  }
 }
 ctx.putImageData(im,0,0);let t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;t.mapping=THREE.EquirectangularReflectionMapping;skyTex[mode]=t;return t;
}
export function createSceneDress(scene){
 const group=new THREE.Group();group.name='Moscow-inspired contextual set, not survey';scene.add(group);
 const batches=new Map(), dummy=new THREE.Object3D(), mtx=new THREE.Matrix4();
 const boxg=new THREE.BoxGeometry(1,1,1),sphereg=new THREE.IcosahedronGeometry(1,1), trunkg=new THREE.CylinderGeometry(.65,1,1,6),cone=new THREE.ConeGeometry(1,1,4);
 function inst(geo,material,x,y,z,w,h,d,angle=0,col=null,shadow=true){
  let key=geo.uuid+material.uuid+shadow;if(!batches.has(key))batches.set(key,{geo,material,items:[],shadow});
  dummy.position.set(x,y,z);dummy.scale.set(w,h,d);dummy.rotation.set(0,angle,0);dummy.updateMatrix();
  batches.get(key).items.push([dummy.matrix.clone(),col]);
 }
 const b=(m,x,y,z,w,h,d,a=0,col=null,shadow=true)=>inst(boxg,materials[m],x,y,z,w,h,d,a,col,shadow);
 function ground(m,x,z,w,d,y=-.09){
  let geo=new THREE.PlaneGeometry(w,d);let uv=geo.attributes.uv;for(let i=0;i<uv.count;i++)uv.setXY(i,uv.getX(i)*w/6,uv.getY(i)*d/6);
  let o=new THREE.Mesh(geo,materials[m]);o.rotation.x=-Math.PI/2;o.position.set(x,y,z);o.receiveShadow=true;group.add(o);return o;
 }
 // Terrain strips below buildable land, with a physically separate river channel.
 // Plinth, monumental paving, road approach and green forecourts. Layout is artistic.
 ground('plaza',0,70,335,390,-.11);
 ground('plaza',0,305,108,130,-.10);
 ground('road',0,590,70,460,-.06);
 for(let s of [-1,1]){ground('walk',s*43,500,12,620,-.04);ground('walk',s*180,40,13,390,-.07);
  ground('plaza',s*141,38,34,170,-.06);
  // trim paving bands and garden borders.
  b('granite',s*165,.14,60,1.3,.28,310,0,null,false);
  b('granite',s*86,.14,260,1.2,.28,135,0,null,false);
 }
 // Meandering ribbon of the nearby river; approximate cultural landscape only.
 const riverX=z=>360+55*Math.sin(z*.0022)-.075*z;
 const strip=(mat,left,right,yy)=>{let p=[],uv=[],idx=[],N=90;for(let i=0;i<=N;i++){let z=-5100+i*10200/N,x=riverX(z);
  p.push(x+left,yy,z,x+right,yy,z);uv.push((x+left)/60,z/60,(x+right)/60,z/60);if(i<N){let j=i*2;idx.push(j,j+2,j+1,j+1,j+2,j+3)}}
  let geo=new THREE.BufferGeometry();geo.setAttribute('position',new THREE.Float32BufferAttribute(p,3));geo.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));geo.setIndex(idx);geo.computeVertexNormals();let o=new THREE.Mesh(geo,mat);o.receiveShadow=true;group.add(o);return o};
 const waterMat=std('river',0x496b77,.27,.25,null,tex.water,.12);waterMat.envMapIntensity=1.4;
 strip(materials.grass,-5100,-107,-.24);strip(materials.grass,107,5100,-.24);strip(waterMat,-84,84,-.27);strip(materials.granite,-94,-84,-.05);strip(materials.granite,84,94,-.05);strip(materials.walk,-107,-94,-.035);strip(materials.walk,94,107,-.035);
 for(let z of [-280,300]){let x=riverX(z);b('granite',x,-.01,z,220,1.1,28,0,null,true);b('road',x,.57,z,220,.10,20,0,null,false);b('granite',x,1.4,z-13.4,220,1.6,.7);b('granite',x,1.4,z+13.4,220,1.6,.7);}
 // Low-rise 1930s-inspired blocks, neither geographic survey nor exact historical buildings.
 const cityR=random(1939);
 function building(x,z,w,d,h,angle=0){
  let color=new THREE.Color().setRGB(.83+cityR()*.14,.83+cityR()*.13,.82+cityR()*.14);
  let close=Math.abs(x)<720&&Math.abs(z)<720;b(close?'citywall':'citywallfar',x,h/2,z,w,h,d,angle,color,false);b('cityroof',x,h+.55,z,w+1,.9,d+1,angle,null,false);
  if(cityR()>.48){b('cityroof',x,h+2.35,z,w*.82,3.8,d*.82,angle,new THREE.Color(rr(.6,1),rr(.6,1),rr(.6,1)),false);if(cityR()>.45)b('citywall',x-w*.25,h+4.8,z-d*.22,1.4,4.2,1.7,angle,null,false);}
  if(close){
   const rows=Math.floor(h/3.8),cols=Math.floor(w/4.7),dcols=Math.floor(d/4.7);
   for(let j=1;j<=rows;j++){let y=j*h/(rows+1);
    for(let i=0;i<cols;i++){let xx=x+(-.5+(i+.5)/cols)*w;b('citywindow',xx,y,z+d/2+.065,1.65,2.1,.14,0,null,false);b('citywindow',xx,y,z-d/2-.065,1.65,2.1,.14,0,null,false)}
    for(let i=0;i<dcols;i++){let zz=z+(-.5+(i+.5)/dcols)*d;b('citywindow',x+w/2+.065,y,zz,.14,2.1,1.65,0,null,false);b('citywindow',x-w/2-.065,y,zz,.14,2.1,1.65,0,null,false)}
   }
   b('walk',x,h-1.6,z,w+.45,.45,d+.45,0,null,false);
  }
 }
 // Compact staggered street blocks instead of detached toy buildings on grass.
 for(let z=-1400;z<=1450;z+=138)for(let x=-1430;x<=1510;x+=134){
  if(Math.abs(x)<240&&z>-255&&z<740)continue;
  if(Math.abs(x-riverX(z))<176)continue;
  if(Math.abs(x)<120&&z>260)continue;
  // paved street grid and individual courtyards in varied stone tones
  b('road',x,-.15,z,133,.18,137,0,null,false);
  b('walk',x,-.026,z,114,.14,118,0,null,false);
  b('grass',x,-.008,z,51,.1,54,0,null,false);
  let w=85+cityR()*14,d=28+cityR()*11,h=12+cityR()*24;
  building(x,z-37,w,d,h);
  building(x+5,z+36,85+cityR()*12,27+cityR()*12,11+cityR()*24);
  if(cityR()>.42)building(x+(cityR()>.5?43:-43),z+2,20,45,11+cityR()*19);
 }
 // Axial approach lined with trees and lighting; public square scale markers.
 function tree(x,z,size=1){
  let h=rr(5.5,9.5)*size;inst(trunkg,materials.trunk,x,h*.40,z,.24*size,h*.78,.24*size,0,null,true);
  let color=new THREE.Color();const offsets=[[0,.72,0,1.4],[.9,.65,.1,1.02],[-.8,.66,.3,.91],[.3,.67,-.8,1.08],[-.1,.9,.2,.86]];
  for(let [dx,dy,dz,r] of offsets){color.setHSL(rr(.20,.29),rr(.25,.43),rr(.34,.48));inst(sphereg,materials.tree,x+dx*size,h*dy,z+dz*size,h*.19*r,h*.23*r,h*.19*r,rr(0,6),color.clone(),true)}
 }
 function lamp(x,z){b('granite',x,.32,z,.9,.64,.9);inst(trunkg,materials.lamp,x,3.0,z,.095,5.5,.095,0,null,true);b('lamp',x,5.77,z,.36,.33,.36);b('lampglass',x,6.04,z,.37,.45,.37);inst(cone,materials.lamp,x,6.4,z,.3,.32,.3,Math.PI/4)}
 for(let s of [-1,1]){
  for(let z=150;z<500;z+=19){tree(s*(122+rr(-4,4)),z,1.13);if(z%38<19)lamp(s*63,z);}
  for(let z=-110;z<160;z+=16){tree(s*205,z,1.25);}
  for(let z=480;z<810;z+=22){tree(s*57,z,1.15);lamp(s*43,z)}
 }
 // Distant green rows soften city edges.
 for(let i=0;i<70;i++){let x=rr(-1000,1000),z=rr(-900,850);if(Math.abs(x)<250||Math.abs(x-riverX(z))<125)continue;tree(x,z,rr(1.0,1.7))}
 // Visitors and period-inspired stationary vehicles, for visibly readable scale.
 for(let i=0;i<90;i++){let x=rr(-95,95),z=rr(120,320);if(i%3===0){x=rr(-146,-85);z=rr(65,210)} let h=rr(1.54,1.85);
  let col=new THREE.Color().setHSL(rr(.03,.16),rr(.06,.3),rr(.33,.63));b('human',x,h*.41,z,.35,h*.77,.26,rr(0,6),col,false);inst(sphereg,materials.skin,x,h*.90,z,.14,.15,.13,0,null,false);}
 for(let i=0;i<16;i++){let x=rr(-20,25),z=rr(385,685);let col=new THREE.Color().setHSL(rr(.45,.65),.23,rr(.22,.6));b('vehicle',x,.73,z,1.9,1.03,4.6,0,col,true);b('vehicle',x,1.39,z-.25,1.58,.65,2.2,0,col,true);b('citywindow',x,1.46,z+.95,1.38,.43,.12,0,null,false);for(let dx of [-.9,.9])for(let dz of [-1.4,1.4])b('tire',x+dx,.41,z+dz,.26,.7,.72,0,null,false)}
 // Shared geometries/materials & instancing minimize calls.
 let count=0;for(let {geo,material,items,shadow} of batches.values()){let batch=new THREE.InstancedMesh(geo,material,items.length);for(let i=0;i<items.length;i++){batch.setMatrixAt(i,items[i][0]);if(items[i][1])batch.setColorAt(i,items[i][1]);}batch.instanceMatrix.needsUpdate=true;if(batch.instanceColor)batch.instanceColor.needsUpdate=true;batch.castShadow=shadow;batch.receiveShadow=true;batch.computeBoundingSphere();group.add(batch);count+=items.length;}
 return {group,waterMap:tex.water,instanceCount:count,batchCount:batches.size,materials};
}
