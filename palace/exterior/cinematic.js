import * as THREE from 'three';
import {OrbitControls} from 'three/addons/controls/OrbitControls.js';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {vec,setupMaterials,beautify,skyTexture,createSceneDress} from './scenic.js';
import {applyStone} from './stone-cladding.js';import {applyFacade} from './facade.js';import {applyFlutes} from './fluting.js';import {applyPortico} from './portico.js';import {stoneEntrance} from './entrance.js';import {createCity} from './city/city.js';import {flight} from './flight.js';import {loadFacades} from './city/facades.js';
import {MASSING,chosen,withEntrance} from './massing.js';import {BOX,follow} from './sun.js';import {pylonsOf,withPylons,reseat} from '../nav/editions.js';
import {buildPlan} from './square/plan.js';import {createSquare} from './square/square.js';import {addVisitors} from './square/visitors.js';
import {createNavigator} from '../nav/controller.js';import {createHud,picture,uncover} from '../nav/hud.js';import {exteriorWorld,statueSolids,groundAt,GROUND} from '../nav/exterior-world.js';import {intoFoyer,toFoyer,handOver,jumpTo,findPlace,arrival,dropAddress,keep} from '../nav/places.js';
const $=s=>document.querySelector(s), status=$('#status');
const params=new URLSearchParams(location.search);
const clean=params.has('clean'), initial=params.get('mode')||'hero';
const outline=chosen(params),LIFT=MASSING[outline].floor-MASSING.current.floor; // outer sizes: the accepted model or the drawings of 1939
let dict={},lang=params.get('lang')||(navigator.language.startsWith('ru')?'ru':'en'),sources=false,entrance=null,city=null;const oldCity=params.get('city')==='old';
const t=k=>dict[k]??k;
window.__museum={ready:false,stage:'initializing',error:null,mode:initial};if(matchMedia('(pointer: coarse)').matches)document.body.classList.add('compact'); // a phone starts without the big panel
let nav,hud,world,D,E,accepted,cityData=null,leaving=false; // movement, see ../nav
const SUN={day:[-400,400,460],dusk:[-580,250,290],aim:115},touchy=matchMedia('(pointer: coarse)').matches;let square=null,life=!oldCity&&params.get('life')!=='off'; // the square with its people and traffic, see ./square
let renderer,controls,scene,camera,model,dress,sun,hemi,rim,quality='high',lightMode=params.get('light')==='dusk'?'dusk':'day',mode='hero',tour=false,tourStart=0;
const clock=performance.now(), frameTimes=[];let last=clock,frames=0;
function texts(){
 document.documentElement.lang=lang;document.title=t('title');document.querySelectorAll('[data-t]').forEach(e=>e.textContent=t(e.dataset.t));
 $('#tour').textContent=t(tour?'tour.stop':'tour.start');$('#quality').textContent=t('quality.'+quality);$('#outline').textContent=t('outline.'+outline);$('#outlineNote').hidden=outline!=='1939';$('#lang').textContent=lang==='ru'?'EN':'RU';$('#life').textContent=t(life?'life.on':'life.off');$('#life').hidden=oldCity;
 status.textContent=t(window.__museum.error?'status.error':window.__museum.ready?'status.ready':'status.loading')+(window.__museum.error?' '+window.__museum.error.slice(0,140):'');
 $('#start').href='../index.html?lang='+lang;$('#foyer').href='../interior/index.html?view=colonnade&lang='+lang;
}
async function setLang(l){lang=l==='ru'?'ru':'en';dict=await fetch(`./locales/${lang}.json`).then(r=>r.json());texts();await hud?.setLang(lang)}
function showSources(on){sources=on&&!!entrance;entrance?.showLevels(sources);city?.showKinds(sources);square?.showKinds(sources);$('#city-legend').hidden=!sources||!city;$('#sources').classList.toggle('active',sources);$('#legend').hidden=!sources;renderer.shadowMap.needsUpdate=true}
function ui(visible){$('#ui').classList.toggle('off',!visible);document.body.classList.toggle('clean',!visible)}
function applyLighting(){
 const day=lightMode==='day';
 const sky=skyTexture(lightMode);
 scene.background=sky;scene.environment=sky;
 scene.environmentIntensity=day?.53:.45;
 scene.fog.color.set(oldCity?(day?0xb7c7cf:0xd9baa1):(day?0xcbd8e1:0xd09775));
 sun.color.set(day?0xffe4c4:0xffc593);sun.intensity=day?2.8:3.1;
 sunAt=[0,0];placeSun();square?.setLight(lightMode);city?.setLight(lightMode);
 hemi.color.set(day?0xc2def8:0xb8c3f3);hemi.groundColor.set(day?0xc5ac86:0x9b806f);hemi.intensity=day?.88:.76;
 rim.color.set(day?0xa9cdec:0xb0c3ff);rim.intensity=day?.42:.42;
 renderer.toneMappingExposure=day?.96:.92;renderer.shadowMap.needsUpdate=true;
 window.__museum.light=lightMode;
}
const shots={
 hero:{pos:[405,168,655],target:[-92,190,37],fov:42},
 front:{pos:[0,158,690],target:[-46,187,0],fov:42},
 ground:{pos:[-88,2.1,292],target:[-6,58,110],fov:62},
 colonnade:{pos:[-34,8.7,176],target:[14,17,128],fov:58},
 column:{pos:[-14,8.7,151],target:[-21,14,137],fov:52},
 statue:touchy?{pos:[190,410+(MASSING[outline].statue?.base??315)-315,270],target:[0,375+(MASSING[outline].statue?.base??315)-315,10],fov:42}:{pos:[125,390+(MASSING[outline].statue?.base??315)-315,170],target:[0,366+(MASSING[outline].statue?.base??315)-315,0],fov:38},
 source:{pos:[-150,30,330],target:[0,32,120],fov:34},
 wing:{pos:[-205,14,205],target:[-80,24,140],fov:40}, above:{pos:[-190,170,330],target:[0,10,125],fov:40},
 top:{pos:[0,560,138],target:[0,0,137.9],fov:22},
 side:{pos:[330,40,140],target:[0,22,140],fov:36},
 inside:{pos:[0,8.7,90],target:[0,10,200],fov:62},
 steps:{pos:[0,1.7,262],target:[0,17,140],fov:62},
 hall:{pos:[-48,8.7,126],target:[40,13,126],fov:66},
 city:{pos:[620,640,-1050],target:[-60,60,60],fov:46}, river:{pos:[-256,3,360],target:[-30,150,80],fov:64},
 kremlin:{pos:[-620,150,1150],target:[-40,110,0],fov:42}, street:{pos:[420,2,-865],target:[0,150,0],fov:58},
 fly:{pos:[326,237,390],target:[0,162,0],fov:54},
 stop:{pos:[40.5,1.65,407.4],target:[-30,43,302],fov:64}, garden:{pos:[0,1.65,556],target:[0,60,300],fov:58}
};
const FLOOR=new Set(['colonnade','column','inside','hall']); // they stand on the main floor, it is higher in the outline of 1939
const AIR=new Set(['hero','front','statue','source','wing','above','top','side','city','kremlin','fly']); // nobody can stand there
// A preset only moves the visitor. Walk, Fly or Orbit stays as it was, and the view is free at once.
function preset(n){if(!shots[n])n='hero';mode=n;stopTour();const {pos:[x,y0,z],target:[tx,ty,tz],fov}=shots[n],up=FLOOR.has(n)?LIFT:0,y=y0+up,target=[tx,ty+up,tz];
 nav.teleport({x,y,z,target},{fov,air:AIR.has(n)});if(nav.mode==='orbit'){camera.fov=fov;camera.updateProjectionMatrix()}window.__museum.mode=n;mark(n)}
let marked=null;const mark=n=>{if(n!==marked){marked=n;document.querySelectorAll('[data-mode]').forEach(x=>x.classList.toggle('active',x.dataset.mode===n))}};
function stopTour(){if(!tour)return;tour=false;$('#tour').classList.remove('active');$('#tour').textContent=t('tour.start');const q=orbit.pose();nav.teleport(q,{air:true,fov:camera.fov})}
const orbit={ // the old way to look: around a point
 enter(p,target){camera.position.set(p.x,p.y,p.z);const d=Math.min(1500,Math.max(20,Math.hypot(p.x,p.z))),c=Math.cos(p.pitch);if(target)controls.target.fromArray(target);else controls.target.set(p.x-Math.sin(p.yaw)*c*d,p.y+Math.sin(p.pitch)*d,p.z-Math.cos(p.yaw)*c*d);controls.enabled=true;controls.update()},
 leave(){controls.enabled=false},enable(on){controls.enabled=on},
 pose(){const e=new THREE.Euler().setFromQuaternion(camera.quaternion,'YXZ'),p=camera.position;return{x:p.x,y:p.y,z:p.z,yaw:e.y,pitch:e.x}}};
const shot=()=>{nav.apply(camera);renderer.render(scene,camera);return picture(renderer.domElement)};
function go(id){const q=findPlace(id);if(q.exterior)return preset(q.exterior);leaving=true;jumpTo('interior',q.interior,nav.wanted==='orbit'?'walk':nav.wanted,lang,shot(),hud.t('say.toFoyer'))}
async function createNav(){
 hud=await createHud({modes:['walk','fly','orbit'],go,language:()=>setLang(lang==='ru'?'en':'ru'),start:l=>'../index.html?lang='+l,panel:()=>document.body.classList.remove('compact')});
 nav=createNavigator({canvas:renderer.domElement,stick:hud.stick,knob:hud.knob,world,modes:['walk','fly','orbit'],start:'fly',fov:{walk:62,fly:54},orbit,
  speeds:{walk:{steps:[1.4,2.2,4,7,12],start:2},fly:{steps:[3,8,20,45,90,180],start:3}},
  on:{...hud.on,touch(type){hud.on.touch(type);if(type==='touch')document.body.classList.add('compact')},act(){if(tour)stopTour();mark('')},step(to,from){if(leaving||!intoFoyer(from,to,D,E))return false;leaving=true;handOver('interior',{...toFoyer(nav.pose,E),mode:nav.wanted},lang,shot(),hud.t('say.toFoyer'));return true}}});
 hud.attach(nav);await hud.setLang(lang);
 const at=arrival('exterior',params),as=params.get('nav');if(as)nav.begin(as);if(at){nav.begin(at.mode);nav.teleport(at);mode='';mark('')}else preset(initial);if(at||as)dropAddress();
 addEventListener('pagehide',()=>{if(!leaving)keep('exterior',nav.pose)});addEventListener('pageshow',e=>{if(e.persisted)leaving=false}); // back again from the browser's own memory
}
// what stands in the middle of the picture, with its year
function lookedAt(){
 const d=camera.getWorldDirection(forward),o=camera.position,down=d.y<-1e-4?(GROUND-o.y)/d.y:Infinity,near=world.look(o,d),live=square?.hit(o,d,Math.min(down,near?near.t:3000)),hit=live?{solid:live,t:live.t}:near;if(!hit&&down>3000)return hud.label('');
 if(!hit||down<hit.t){const x=o.x+d.x*down,z=o.z+d.z*down,k=square?.under(x,z)??groundAt(cityData,x,z);return k==='ground'?hud.label(''):hud.label(k,hud.t('what.'+k),hud.t('note.'+k))}
 const {what,ref,id}=hit.solid;if(what==='vehicle')return hud.label(ref.id,hud.t('vehicle.'+ref.id),hud.t('note.vehicle').replace('{year}',ref.from));if(what==='flag')return hud.label('flag'+ref.state,hud.t(ref.state?'what.flag':'what.redFlag'),hud.t('note.flag'));if(what==='real')return hud.label(id,`${ref[lang]}, ${ref.from}`,hud.t(ref.certainty==='documented'?'note.later':'note.real'));
 hud.label(what+(ref?.id||''),hud.t('what.'+what),what==='bridge'&&ref.builtAs?hud.t('note.bridgeBuilt').replace('{year}',ref.builtAs):hud.t('note.'+what));
}
function cinematic(now){
 // 27-second physical orbit from foreground plaza to raised statue and wide skyline.
 const t=((now-tourStart)/27000)%1;
 const f=flight(t,params.get('flight')==='old'?'old':'new');camera.position.copy(f.position);controls.target.copy(f.target);camera.fov=f.fov;camera.updateProjectionMatrix();
}
function updateQuality(){
 const high=quality==='high';renderer.setPixelRatio(high?Math.min(window.devicePixelRatio,1.35):.75);
 renderer.shadowMap.enabled=high;renderer.shadowMap.needsUpdate=true;
 $('#quality').textContent=t('quality.'+quality);window.__museum.quality=quality;
}
async function initialize(){
 await setLang(lang);$('#lang').onclick=()=>setLang(lang==='ru'?'en':'ru');$('#sources').onclick=()=>showSources(!sources);
 renderer=new THREE.WebGLRenderer({antialias:true,stencil:true,powerPreference:'high-performance'});
 renderer.setSize(innerWidth,innerHeight);
 renderer.outputColorSpace=THREE.SRGBColorSpace;renderer.toneMapping=THREE.ACESFilmicToneMapping;
 renderer.shadowMap.enabled=true;renderer.shadowMap.type=THREE.PCFShadowMap;
 renderer.shadowMap.autoUpdate=false;
 $('#viewer').appendChild(renderer.domElement);
 scene=new THREE.Scene();scene.fog=new THREE.FogExp2(0xa9bbc3,oldCity?.00065:.00042);
 camera=new THREE.PerspectiveCamera(42,innerWidth/innerHeight,.18,oldCity?5200:28000);
 hemi=new THREE.HemisphereLight(0xc2def8,0xc5ac86,1);scene.add(hemi);
 sun=new THREE.DirectionalLight(0xffe6c6,2.4);sun.castShadow=true;sun.shadow.mapSize.set(touchy?2048:3072,touchy?2048:3072);
 Object.assign(sun.shadow.camera,BOX);sun.shadow.camera.near=30;sun.shadow.camera.far=1250;
 sun.shadow.bias=-.00015;sun.shadow.normalBias=.25;sun.shadow.intensity=.84;scene.add(sun,sun.target);
 rim=new THREE.DirectionalLight(0xa9cdec,.42);rim.position.set(340,360,-450);scene.add(rim);
 setupMaterials();dress=createSceneDress(scene);if(!oldCity)scene.remove(dress.group);applyLighting();updateQuality();
 controls=new OrbitControls(camera,renderer.domElement);controls.minDistance=2;controls.maxDistance=2000;controls.maxPolarAngle=Math.PI*.96;controls.enableDamping=true;controls.dampingFactor=.085;
 controls.enabled=false;const get=u=>fetch(u).then(r=>r.json());[D,E,cityData]=await Promise.all([get('../dimensions.json'),get('../entrance-dimensions.json'),oldCity?null:get('./city/city.json')]);E=withEntrance(E,outline);accepted=D;D=withPylons(D,pylonsOf(params));
 world=exteriorWorld({D,E,city:cityData,massing:MASSING[outline],entrance:params.get('entrance')!=='current'});await createNav();$('#foyer').onclick=e=>{e.preventDefault();go('foyer')};if(lightMode==='dusk')$('#sun').classList.add('active');if(clean){ui(false);document.body.classList.add('capture');}
 document.querySelectorAll('[data-mode]').forEach(b=>b.onclick=()=>preset(b.dataset.mode));$('#hide').onclick=()=>document.body.classList.contains('touch')?document.body.classList.add('compact'):ui(false);$('#show').onclick=()=>ui(true);
 $('#sun').onclick=()=>{lightMode=lightMode==='day'?'dusk':'day';applyLighting();$('#sun').classList.toggle('active',lightMode==='dusk');};
 $('#tour').onclick=()=>{if(tour){stopTour();window.__museum.mode=mode;return}if(nav.mode==='orbit')nav.setMode('fly');tour=true;tourStart=performance.now();mark('');$('#tour').classList.add('active');$('#tour').textContent=t('tour.stop');window.__museum.mode='tour';};
 $('#outline').onclick=()=>{leaving=true;handOver('exterior',nav.pose,lang,shot(),hud.t('say.outline'),{massing:outline==='1939'?'current':'1939'})};
 $('#life').onclick=async()=>{life=!life;texts();if(square)square.visible=life;else await bringLife();renderer.shadowMap.needsUpdate=true};
 $('#quality').onclick=()=>{quality=quality==='high'?'eco':'high';updateQuality()};
 addEventListener('keydown',e=>{if(e.code==='KeyH'&&!nav.paused)ui($('#ui').classList.contains('off'))});document.querySelectorAll('footer button').forEach(b=>b.addEventListener('click',()=>b.blur()));
 addEventListener('resize',()=>{camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix();renderer.setSize(innerWidth,innerHeight)});
 if(!oldCity){window.__museum.stage='loading_city';const data=cityData,looks=await loadFacades('../textures/facades/',Math.min(8,renderer.capabilities.getMaxAnisotropy()));city=createCity(data,dress.materials,looks);city.setLight(lightMode);scene.add(city.group);window.__city={data,stats:city.stats}}
 const lively=life?bringLife():null;window.__museum.stage='loading_glb';
 const gltf=await new GLTFLoader().loadAsync('./palace-cinematic.glb');model=gltf.scene;const study=outline==='1939'?await import('./massing-1939.js'):null;study?.massing1939(model);world.add(statueSolids(triangles(model,/^statue(?!-pedestal)/)));beautify(model);applyPortico(model,dress.materials.window,params.get('portico')||'wide');await applyStone(model,dress.materials,{plinth:true}).then(()=>{applyFacade(model,dress.materials,{trim:'grey'});applyFlutes(model,dress.materials.pilaster,{pick:study?.ribbed})}).catch(e=>console.warn('stone textures not loaded',e));if(params.get('entrance')!=='current')entrance=await stoneEntrance(model,scene,dress.materials,E,D);window.__entrance=entrance;if(params.get('look')==='levels')showSources(true);if(params.has('cut')){renderer.clippingPlanes=[new THREE.Plane(params.get('cut')==='top'?vec(0,-1,0):vec(-1,0,0),params.get('cut')==='top'?19:0)];}window.__bench={renderer,scene,camera};window.__preset=preset;window.__nav=nav;scene.add(model);
 let box=new THREE.Box3().setFromObject(model),meshes=0,tris=0;model.traverse(x=>{if(x.isMesh){meshes++;let g=x.geometry;tris+=(g.index?g.index.count:g.attributes.position.count)/3}});
 renderer.shadowMap.needsUpdate=true;await lively;nav.apply(camera);liven(0);await renderer.compileAsync(scene,camera);renderer.render(scene,camera); // the shaders are built side by side, that takes half the time
 window.__museum={ready:true,stage:'ready',mode,cameraY:camera.position.y,bounds:{min:box.min.toArray(),max:box.max.toArray()},meshes,triangles:tris,instances:dress.instanceCount,batches:dress.batchCount,three:THREE.REVISION,quality,light:lightMode,firstRenderMs:Math.round(performance.now()-clock)};
 texts();
 requestAnimationFrame(animate);requestAnimationFrame(()=>requestAnimationFrame(uncover));
}
// The square with its people and traffic is made once, when it is needed for the first time.
async function bringLife(){
 square=createSquare({plan:buildPlan(cityData,MASSING[outline].floor),water:dress.materials.river,world,suns:Object.fromEntries(['day','dusk'].map(k=>[k,vec(SUN[k][0],SUN[k][1]-SUN.aim,SUN[k][2])]))});world.add(square.solids);square.setLight(lightMode);square.showKinds(sources);scene.add(square.group);window.__square=square;
 await addVisitors(square,{city:cityData,world,lift:LIFT,small:touchy,seat:people=>reseat(people,accepted,pylonsOf(params),E.values.foyerZ.v)}).catch(e=>console.warn('people not loaded',e));square.visible=life;renderer.shadowMap.needsUpdate=true;
}
// who comes near a visitor on the ground waits or steps aside; in the air and in Orbit nobody takes notice
function guest(){return nav.mode==='orbit'||tour?null:{x:nav.pose.x,y:nav.pose.y-1.7,z:nav.pose.z,wide:nav.mode==='fly'?.6:.35}}
function liven(dt){if(square)square.update(dt,camera,renderer.domElement.height,renderer.domElement.width,guest())}
// corners of the triangles of some parts in metres, nine numbers for each triangle
function triangles(root,names){const out=[],v=vec(0,0,0);root.updateMatrixWorld(true);root.traverse(m=>{if(!m.isMesh||!names.test(m.name))return;const p=m.geometry.attributes.position,i=m.geometry.index;for(let k=0,n=(i||p).count;k<n;k++){v.fromBufferAttribute(p,i?i.getX(k):k).applyMatrix4(m.matrixWorld);out.push(v.x,v.y,v.z)}});return out}
const forward=vec(0,0,0),side=vec(0,0,0),move=vec(0,0,0),up=vec(0,1,0),PAN=[['KeyW',1,0,0],['KeyS',-1,0,0],['KeyD',0,1,0],['KeyA',0,-1,0],['ArrowUp',1,0,0],['ArrowDown',-1,0,0],['ArrowRight',0,1,0],['ArrowLeft',0,-1,0],['KeyE',0,0,1],['KeyQ',0,0,-1]];
// The depth has a limited number of steps, so far away two close surfaces flicker. High in the air, with nothing around, the nearest visible distance moves out and the flicker is gone.
// the shadows go with a visitor who leaves the surroundings of the Palace
let sunAt=[0,0];const placeSun=()=>{const [x,y,z]=SUN[lightMode];sun.position.set(x+sunAt[0],y,z+sunAt[1]);sun.target.position.set(sunAt[0],SUN.aim,sunAt[1])};
function shade(){const p=nav.mode==='orbit'?controls.target:camera.position,[x,y,z]=SUN[lightMode],to=!oldCity&&city?follow([x,y-SUN.aim,z],SUN.aim,sunAt,[p.x,GROUND,p.z],sun.shadow.mapSize.x):sunAt;if(to!==sunAt){sunAt=to;placeSun();renderer.shadowMap.needsUpdate=true}}
function lens(){const p=camera.position,near=p.y>60&&!world.touch(p.x,p.z,p.y-8,p.y+8,8)?3:.18;if(near!==camera.near){camera.near=near;camera.updateProjectionMatrix()}}
function animate(now){requestAnimationFrame(animate);const elapsed=now-last,lastDt=Math.min(.05,elapsed/1000);last=now;
 if(leaving)return;if(square){const hull=nav.hull;world.setExtra(p=>square.solidsNear(p,hull))}nav.update(lastDt);if(leaving)return;if(tour)cinematic(now);else if(nav.mode!=='orbit')nav.apply(camera);
 else{camera.getWorldDirection(forward);forward.y=0;forward.normalize();side.crossVectors(forward,up).normalize();move.set(0,0,0);for(const [k,f,r,u] of PAN)if(nav.key(k)){move.addScaledVector(forward,f).addScaledVector(side,r);move.y+=u}
  if(move.lengthSq()){move.normalize().multiplyScalar(lastDt*64);camera.position.add(move);controls.target.add(move);if(camera.position.y<1.6){controls.target.y+=1.6-camera.position.y;camera.position.y=1.6}}
  controls.update();if(camera.position.y<1.6){camera.position.y=1.6;camera.lookAt(controls.target)}} // never below the ground
 dress.waterMap.offset.set((now*.000012)%1,(now*.000019)%1);
 lens();shade();liven(lastDt);renderer.render(scene,camera);if(frames%8===0&&!clean){hud.where(camera.position.y);if(tour||nav.mode==='orbit')hud.label('');else lookedAt()}window.__museum.cameraY=camera.position.y;window.__museum.renderedMode=tour?'tour':mode;window.__museum.renderedLight=lightMode;frames++;if(frames>6&&elapsed>0&&elapsed<2000){frameTimes.push(elapsed);if(frameTimes.length>60)frameTimes.shift();}
 if(frames%12===0){const arr=frameTimes.slice().sort((a,b)=>a-b),mid=arr[Math.floor(arr.length/2)]||0;window.__museum.render={calls:renderer.info.render.calls,triangles:renderer.info.render.triangles,textures:renderer.info.memory.textures,geometries:renderer.info.memory.geometries,medianFrameMs:Math.round(mid*10)/10,samples:arr.length};}
}
initialize().catch(e=>{window.__museum.error=String(e);texts();window.__museum.stage='error';console.error(e)});
