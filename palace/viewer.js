import * as THREE from 'three';
import {OrbitControls} from 'three/addons/controls/OrbitControls.js';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {setupMaterials,beautify,skyTexture,createSceneDress} from './scenic.js';
const $=s=>document.querySelector(s),buttons=[...document.querySelectorAll('[data-mode]')],keys=new Set(),mobile=matchMedia('(pointer:coarse)').matches||innerWidth<700;
const ve=(x,y,z)=>new THREE.Vector3(x,y,z),up=ve(0,1,0),look=ve(0,0,0),right=ve(0,0,0),move=ve(0,0,0);
let renderer,scene,camera,controls,sun,hemi,rim,mode='orbit',light='day',high=!mobile,dirty=true,yaw=0,pitch=0,drag=null,prev=performance.now(),camMove=0;
window.__showcase={ready:false,mode,high,mobile,error:null};
const selected=n=>{buttons.forEach(b=>b.classList.toggle('selected',b.dataset.mode===n));window.__showcase.mode=n};
const viewChanged=()=>{dirty=true};
function aim(){look.set(Math.sin(yaw)*Math.cos(pitch),Math.sin(pitch),-Math.cos(yaw)*Math.cos(pitch));camera.lookAt(camera.position.clone().add(look));dirty=true}
function preset(n){
 mode=n;keys.clear();drag=null;controls.enabled=n!=='walk';$('#walkpad').hidden=n!=='walk';selected(n);
 if(n==='orbit'){camera.position.set(465,222,654);controls.target.set(0,187,0);camera.fov=43;}
 if(n==='front'){camera.position.set(0,180,725);controls.target.set(0,192,0);camera.fov=43;}
 if(n==='statue'){camera.position.set(-70,405,171);controls.target.set(-8,367,0);camera.fov=47;}
 if(n==='walk'){camera.position.set(-78,2.1,194);camera.fov=72;yaw=.35;pitch=.21;aim();}
 if(n!=='walk')controls.update();
 camera.updateProjectionMatrix();$('#hint').textContent=n==='walk'?'Ведите пальцем для обзора, стрелки — прогулка.':'Проведите пальцем — вращение, двумя — приближение.';dirty=true;
}
function setLight(){
 const day=light==='day',sky=skyTexture(light);scene.background=sky;scene.environment=sky;
 scene.environmentIntensity=day?.50:.43;scene.fog.color.set(day?0xb7c7cf:0xd9baa1);
 sun.color.set(day?0xffe4c4:0xffc593);sun.intensity=day?2.8:3.1;sun.position.set(day?-400:-580,day?400:250,day?460:290);sun.target.position.set(0,115,0);
 hemi.color.set(day?0xc2def8:0xb8c3f3);hemi.groundColor.set(day?0xc5ac86:0x9b806f);hemi.intensity=day?.88:.76;
 rim.color.set(day?0xa9cdec:0xb0c3ff);rim.intensity=.42;renderer.toneMappingExposure=day?.96:.92;renderer.shadowMap.needsUpdate=true;
 $('#light').textContent=day?'☀ День':'☾ Закат';dirty=true;
}
function setQuality(){renderer.setPixelRatio(high?Math.min(window.devicePixelRatio,1.3):Math.min(window.devicePixelRatio,1));renderer.shadowMap.enabled=high;renderer.shadowMap.needsUpdate=true;$('#quality').textContent=high?'Высокое':'Эконом';window.__showcase.high=high;resize();dirty=true}
function resize(){camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix();renderer.setSize(innerWidth,innerHeight);dirty=true}
function ensureWalk(){camera.position.y=2.1;aim()}
function animate(now){requestAnimationFrame(animate);const dt=Math.min(.05,Math.max(0,(now-prev)/1000));prev=now;if(mode==='walk'&&keys.size){camera.getWorldDirection(look);look.y=0;look.normalize();right.crossVectors(look,up).normalize();move.set(0,0,0);if(keys.has('w'))move.add(look);if(keys.has('s'))move.sub(look);if(keys.has('a'))move.sub(right);if(keys.has('d'))move.add(right);if(move.lengthSq()){move.normalize().multiplyScalar(15*dt);let x=camera.position.x+move.x,z=camera.position.z+move.z;
 // Avoid clipping into the carved palace footprint in exterior walk mode.
 if(!(Math.abs(x)<119&&z>-100&&z<116)&&Math.abs(x)<1100&&Math.abs(z)<1100){camera.position.x=x;camera.position.z=z;camMove+=move.length();ensureWalk();}}}
 if(mode!=='walk'){controls.update();if(camera.position.y<1.6){camera.position.y=1.6;dirty=true;}}
 if(dirty){dirty=false;renderer.render(scene,camera);window.__showcase.render={calls:renderer.info.render.calls,triangles:renderer.info.render.triangles};window.__showcase.position=camera.position.toArray();window.__showcase.walkDistance=camMove;}
}
async function boot(){
 renderer=new THREE.WebGLRenderer({antialias:true,powerPreference:'high-performance'});renderer.setSize(innerWidth,innerHeight);renderer.outputColorSpace=THREE.SRGBColorSpace;renderer.toneMapping=THREE.ACESFilmicToneMapping;renderer.shadowMap.type=THREE.PCFShadowMap;renderer.shadowMap.autoUpdate=false;
 $('#viewer').appendChild(renderer.domElement);
 scene=new THREE.Scene();scene.fog=new THREE.FogExp2(0xa9bbc3,.00065);camera=new THREE.PerspectiveCamera(43,innerWidth/innerHeight,.18,4500);
 hemi=new THREE.HemisphereLight();scene.add(hemi);sun=new THREE.DirectionalLight();sun.castShadow=true;sun.shadow.mapSize.set(1024,1024);Object.assign(sun.shadow.camera,{left:-370,right:370,top:410,bottom:-335,near:30,far:1250});sun.shadow.bias=-.00015;sun.shadow.normalBias=.25;sun.shadow.intensity=.84;scene.add(sun,sun.target);rim=new THREE.DirectionalLight();rim.position.set(340,360,-450);scene.add(rim);
 setupMaterials();const dress=createSceneDress(scene);setLight();setQuality();
 controls=new OrbitControls(camera,renderer.domElement);controls.minDistance=5;controls.maxDistance=2000;controls.maxPolarAngle=Math.PI*.94;controls.enableDamping=true;controls.dampingFactor=.085;controls.addEventListener('change',viewChanged);
 preset('orbit');buttons.forEach(b=>b.onclick=()=>preset(b.dataset.mode));$('#reset').onclick=()=>preset(mode);$('#light').onclick=()=>{light=light==='day'?'dusk':'day';setLight()};$('#quality').onclick=()=>{high=!high;setQuality()};
 $('#info').onclick=()=>$('#details').hidden=!$('#details').hidden;$('#closeInfo').onclick=()=>$('#details').hidden=true;
 const c=renderer.domElement;c.addEventListener('pointerdown',e=>{if(mode!=='walk'||drag)return;drag={id:e.pointerId,x:e.clientX,y:e.clientY};c.setPointerCapture(e.pointerId)});
 c.addEventListener('pointermove',e=>{if(!drag||e.pointerId!==drag.id)return;yaw+=(e.clientX-drag.x)*.006;pitch=Math.max(-.8,Math.min(1.35,pitch-(e.clientY-drag.y)*.005));drag.x=e.clientX;drag.y=e.clientY;aim()});
 const end=e=>{if(drag?.id===e.pointerId)drag=null};c.addEventListener('pointerup',end);c.addEventListener('pointercancel',end);c.addEventListener('lostpointercapture',end);
 document.querySelectorAll('[data-move]').forEach(b=>{const k=b.dataset.move;b.onpointerdown=e=>{e.preventDefault();b.setPointerCapture(e.pointerId);keys.add(k);b.classList.add('held')};const clear=()=>{keys.delete(k);b.classList.remove('held')};b.onpointerup=clear;b.onpointercancel=clear;b.onlostpointercapture=clear});
 addEventListener('keydown',e=>{let k=e.key.toLowerCase();if(k.startsWith('arrow'))k=({arrowup:'w',arrowdown:'s',arrowleft:'a',arrowright:'d'})[k];if(mode==='walk'&&['w','a','s','d'].includes(k)){e.preventDefault();keys.add(k)}});addEventListener('keyup',e=>{let k=e.key.toLowerCase();if(k.startsWith('arrow'))k=({arrowup:'w',arrowdown:'s',arrowleft:'a',arrowright:'d'})[k];keys.delete(k)});
 addEventListener('blur',()=>keys.clear());addEventListener('resize',resize);
 const gltf=await new GLTFLoader().loadAsync('./palace-cinematic.glb');beautify(gltf.scene);scene.add(gltf.scene);const box=new THREE.Box3().setFromObject(gltf.scene);renderer.shadowMap.needsUpdate=true;renderer.render(scene,camera);$('#poster').classList.add('ready');
 Object.assign(window.__showcase,{ready:true,height:box.max.y,instances:dress.instanceCount,three:THREE.REVISION,position:camera.position.toArray(),walkDistance:0});requestAnimationFrame(animate);
}
boot().catch(e=>{window.__showcase.error=String(e);$('#loading').textContent='3D недоступно в браузере. Включите WebGL 2 или откройте ссылку в актуальном Chrome/Safari.';});
