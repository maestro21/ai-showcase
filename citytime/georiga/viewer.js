import * as THREE from "../vendor/three/three.module.js";
import { GLTFLoader } from "../vendor/three/GLTFLoader.js";
import { OrbitControls } from "../vendor/three/OrbitControls.js";
import {loadObjects,objectState,objectCard,name as objectName,text as objectText,makeUrl} from "../object-photos.js";
const q=s=>document.querySelector(s);
const moduleUrl=(path)=>new URL(path,import.meta.url).href;
const query=new URLSearchParams(location.search);
let objects,chosen=null,year=Math.max(1700,Math.min(2030,Number(query.get("year"))||2022)),viewMode=query.get("view")==="map"?"map":"3d",paper=null,paperTexture=null;
const text={ru:await (await fetch(moduleUrl("i18n/ru.json"))).json(),en:await (await fetch(moduleUrl("i18n/en.json"))).json()};
let lang=new URLSearchParams(location.search).get("lang")??localStorage.getItem("citytime.lang")??(navigator.language?.toLowerCase().startsWith("ru")?"ru":"en");if(!["ru","en"].includes(lang))lang="en";
let manifest,active,nonce=0,pending=false,readyTiles=0,boundaries;
const renderer=new THREE.WebGLRenderer({antialias:true,powerPreference:"low-power"});
renderer.setClearColor(0xe4ebed);
renderer.setPixelRatio(Math.min(window.devicePixelRatio,1.5));
const scene=new THREE.Scene(),camera=new THREE.PerspectiveCamera(42,1,1,25000);
scene.add(new THREE.HemisphereLight("#f0f8ff","#a39684",2.05));
const sun=new THREE.DirectionalLight("#fff1da",2.5);
sun.position.set(-600,1050,760);scene.add(sun);
const controls=new OrbitControls(camera,renderer.domElement);
Object.assign(controls,{minDistance:35,maxDistance:12000,maxPolarAngle:1.52,screenSpacePanning:false});
const group=new THREE.Group(),base=new THREE.Group();scene.add(base,group);
renderer.domElement.setAttribute("role","img");renderer.domElement.setAttribute("aria-label","GEO Riga LOD2 3D");
q("#scene").append(renderer.domElement);
const loader=new GLTFLoader();
const paint={wall:new THREE.MeshLambertMaterial({color:"#dfd7c6",side:THREE.DoubleSide,flatShading:true}),roof:new THREE.MeshLambertMaterial({color:"#a16b52",side:THREE.DoubleSide,flatShading:true})};
const fmt=n=>n.toLocaleString(lang==="ru"?"ru-RU":"en-US");
function draw(){pending=false;renderer.render(scene,camera);const c=controls.target.clone().project(camera),n=controls.target.clone().add(new THREE.Vector3(0,0,-100)).project(camera),r=renderer.domElement.getBoundingClientRect();const angle=Math.atan2((n.x-c.x)*r.width,(n.y-c.y)*r.height)*180/Math.PI;q("#north-arrow").style.transform="rotate("+angle+"deg)";drawMarkers();document.body.dataset.drawCalls=String(renderer.info.render.calls);document.body.dataset.renderTriangles=String(renderer.info.render.triangles);}
function ask(){if(!pending){pending=true;requestAnimationFrame(draw);}}
function clear(g){for(const node of [...g.children]){node.traverse(o=>{if(o.geometry)o.geometry.dispose();if(o.material&&!Object.values(paint).includes(o.material))o.material.dispose();});g.remove(node);}}
function resize(){const s=q("#scene");if(!s.clientWidth||!s.clientHeight)return;renderer.setSize(s.clientWidth,s.clientHeight);camera.aspect=s.clientWidth/s.clientHeight;camera.updateProjectionMatrix();ask();}
function point(e,n,z){return new THREE.Vector3(e-manifest.origin[0],z,manifest.origin[1]-n)}
function fit(b=active.bounds){const center=point((b[0]+b[3])/2,(b[1]+b[4])/2,(Math.max(0,b[5]))*.12), reach=Math.max(b[3]-b[0],b[4]-b[1],240),v=THREE.MathUtils.degToRad(camera.fov/2),h=Math.atan(Math.tan(v)*camera.aspect),d=reach*.72/Math.tan(Math.min(h,v));camera.position.copy(center).addScaledVector(viewMode==="map"?new THREE.Vector3(0,1,.0001):new THREE.Vector3(.58,.88,.62).normalize(),d);controls.enableRotate=viewMode!=="map";controls.target.copy(center);controls.update();ask();}
function ground(b){
  clear(base);paper=null;const dx=b[3]-b[0],dz=b[4]-b[1],origin=point((b[0]+b[3])/2,(b[1]+b[4])/2,Math.min(-1,b[2]-.1));
  const plane=new THREE.Mesh(new THREE.PlaneGeometry(dx+100,dz+100),new THREE.MeshLambertMaterial({color:"#c8ceca",side:THREE.DoubleSide}));
  plane.rotation.x=-Math.PI/2;plane.position.copy(origin);base.add(plane);
  if(active.id==="vecpilseta"){
    const pts=[[-125,125],[125,125],[125,-125],[-125,-125],[-125,125]].map(([x,z])=>new THREE.Vector3(x,16,z));
    const square=new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts),new THREE.LineDashedMaterial({color:0x257d72,dashSize:7,gapSize:5,transparent:true,opacity:.9}));
    square.computeLineDistances();base.add(square);
  }
}
function status(s){q("#status").textContent=s;}
function ui(){
  document.documentElement.lang=lang;
  for(const n of document.querySelectorAll("[data-label]"))n.textContent=text[lang][n.dataset.label];
  q("#lang").textContent=lang==="ru"?"EN":"RU";
  if(!manifest)return;updateObjectUI();
  q("#catalog").textContent=manifest.available+" / "+manifest.totalDistricts+" "+text[lang].districts+" · "+text[lang].formats; q("#districts").parentElement.hidden=manifest.available===manifest.totalDistricts;
  const list=q("#districts");list.replaceChildren(...manifest.districts.filter(d=>!d.available).map(d=>{const el=document.createElement("li");el.textContent=d.name+" ("+fmt(Math.round(d.resource.bytes/1024/1024*10)/10)+" MiB)";return el;}));
  if(active){q("#district-title").textContent=active.name;for(const path of document.querySelectorAll("#district-map path"))path.classList.toggle("selected",path.dataset.id===active.id);q("#metrics").replaceChildren(...[
    [fmt(active.sourceObjects),text[lang].meshes],[fmt(active.triangles),text[lang].triangles],[fmt(active.tiles.length),text[lang].tiles],[(active.bytes/1048576).toFixed(1)+" MiB",text[lang].size]
  ].map(([n,l])=>{const el=document.createElement("div");el.className="metric";const a=document.createElement("strong");a.textContent=n;el.append(a,l);return el;}));}
}
async function load(id){
  const next=manifest.districts.find(d=>d.id===id&&d.available);if(!next)return;
  const my=++nonce;active=next;readyTiles=0;if(chosen&&chosen.district!==id)chosen=null;document.body.dataset.ready="false";clear(group);ground(next.bounds);refreshMarkers();applyTime();ui();fit();syncUrl();q("#quarter").disabled=id!=="vecpilseta";q("#bar").style.width="0%";
  const [e,n]=[(next.bounds[0]+next.bounds[3])/2,(next.bounds[1]+next.bounds[4])/2];
  const tiles=[...next.tiles].sort((a,b)=>Math.hypot((a.bounds[0]+a.bounds[3])/2-e,(a.bounds[1]+a.bounds[4])/2-n)-Math.hypot((b.bounds[0]+b.bounds[3])/2-e,(b.bounds[1]+b.bounds[4])/2-n));
  status(text[lang].loading+" 0 / "+tiles.length);
  try{
    // Bounded parallelism: at most two local GLB requests; other districts not loaded.
    for(let i=0;i<tiles.length;i+=2){
      if(my!==nonce)return;
      const models=await Promise.all(tiles.slice(i,i+2).map(t=>loader.loadAsync(moduleUrl("../data/georiga/"+t.file))));
      if(my!==nonce){for(const model of models)clear(model.scene);return;}
      for(const model of models){model.scene.traverse(o=>{if(o.isMesh){const m=o.material;o.material=paint[m.name]??paint.wall;m.dispose();}});group.add(model.scene);readyTiles++;}
      status(text[lang].loading+" "+readyTiles+" / "+tiles.length);
      q("#bar").style.width=(100*readyTiles/tiles.length)+"%";ask();await new Promise(r=>setTimeout(r,0));
    }
    status(text[lang].ready+" · "+readyTiles+" / "+tiles.length);document.body.dataset.ready="true";document.body.dataset.district=id;document.body.dataset.tiles=String(readyTiles);if(chosen&&query.has("site")&&!document.body.dataset.initialSite){document.body.dataset.initialSite="true";focusSite(chosen);}applyTime();ask();
  }catch(error){if(my===nonce){status(text[lang].error+": "+error.message);document.body.dataset.error=error.message;}console.error(error);}
}

function syncUrl(){
 if(!active)return;
 const url=new URL(location.href);url.searchParams.set("view",viewMode);url.searchParams.set("district",active.id);url.searchParams.set("year",String(year));if(chosen)url.searchParams.set("site",chosen.id);else url.searchParams.delete("site");history.replaceState(null,"",url);q("#modehistory").href=makeUrl("history",chosen,year,active.id);document.body.dataset.year=String(year);document.body.dataset.view=viewMode;document.body.dataset.site=chosen?.id??"";
}
function focusSite(site){
 const e=manifest.origin[0]+site.point[0],n=manifest.origin[1]+site.point[1],reach=115;fit([e-reach,n-reach,0,e+reach,n+reach,80]);
}
async function selectSite(id,focus=true){
 chosen=objects?.sites.find(s=>s.id===id)??null;if(chosen?.futureOnly&&year<2027)year=2030;
 if(chosen&&chosen.district!==active?.id){q("#district").value=chosen.district;await load(chosen.district);}
 if(focus&&chosen)focusSite(chosen);updateObjectUI();refreshMarkers();syncUrl();ask();
}
function updateObjectUI(){
 if(!objects)return;
 q("#year-label").textContent=objectText("viewYear",lang);q("#year-output").textContent=year;q("#city-year").value=String(year);
 q("#mode3d").textContent=objectText("view3d",lang);q("#modemap").textContent=objectText("viewMap",lang);q("#modehistory").textContent=objectText("viewHistory",lang);
 q("#mode3d").classList.toggle("active",viewMode==="3d");q("#modemap").classList.toggle("active",viewMode==="map");
 q("#site-label").textContent=objectText("objectLabel",lang);q("#metrics-label").textContent=lang==="ru"?"GEO Riga LOD2":"GEO Riga LOD2";
 const sel=q("#site-select"),opts=[new Option(objectText("allSites",lang),"")];
 for(const item of objects.sites)opts.push(new Option(objectName(item,lang),item.id));
 sel.replaceChildren(...opts);sel.value=chosen?.id??"";
 q("#object-panel").replaceChildren(objectCard(chosen,year,lang));q("#temporal-note").textContent=objectText("yearFilter",lang);
 const mode=year>2026?"futureMode":year<2021?"referenceMode":"modernMode";
 q("#temporal-banner").textContent=objectText(mode,lang)+(year===1864&&active?.id==="vecpilseta"?" "+objectText("historicMap",lang):"");
 q("#temporal-banner").classList.toggle("dim",year<2021||year>2026);

}
function refreshMarkers(){
 if(!objects||!active)return;
 const holder=q("#photo-markers");holder.replaceChildren();
 for(const site of objects.sites.filter(o=>o.district===active.id&&(!o.futureOnly||year>2026))){
  const dot=document.createElement("button"),state=objectState(site,year).state;dot.type="button";dot.dataset.site=site.id;dot.className="site-marker "+state;dot.classList.toggle("chosen",chosen?.id===site.id);dot.title=objectName(site,lang);dot.setAttribute("aria-label",objectName(site,lang));dot.textContent=chosen?.id===site.id?objectName(site,lang):"•";dot.onclick=()=>selectSite(site.id,true);holder.append(dot);
 }
}
function drawMarkers(){
 if(!objects||!active)return;
 const holder=q("#photo-markers"),w=holder.clientWidth,h=holder.clientHeight;
 for(const dot of holder.querySelectorAll("button[data-site]")){
  const site=objects.sites.find(s=>s.id===dot.dataset.site),p=new THREE.Vector3(site.point[0],14,-site.point[1]).project(camera),x=(p.x+1)*w/2,y=(1-p.y)*h/2;
  dot.hidden=p.z>1||x<-15||x>w+15||y<-15||y>h+15;dot.style.transform="translate("+x+"px,"+y+"px) translate(-50%,-50%)";
 }
}
function applyTime(){
 const ghost=year<2021||year>2026;
 paint.wall.color.set(ghost?"#90a5a9":"#dfd7c6");paint.roof.color.set(ghost?"#9fb5b8":"#a16b52");
 for(const m of Object.values(paint)){m.transparent=ghost;m.opacity=ghost?.40:1;m.needsUpdate=true;}
 if(paper)paper.visible=year===1864&&active?.id==="vecpilseta";
 if(!paper&&year===1864&&active?.id==="vecpilseta"){
  paperTexture ||= new THREE.TextureLoader().load(moduleUrl("../data/plan-1864.webp"),ask);
  paperTexture.colorSpace=THREE.SRGBColorSpace;
  paper=new THREE.Mesh(new THREE.PlaneGeometry(250,250),new THREE.MeshBasicMaterial({map:paperTexture,transparent:true,opacity:.93,depthWrite:false,side:THREE.DoubleSide}));
  paper.rotation.x=-Math.PI/2;paper.position.set(0,0.2,0);base.add(paper);
 }
 document.body.dataset.historicalReference=String(ghost);refreshMarkers();updateObjectUI();ask();
}
function changeYear(value){year=Math.max(1700,Math.min(2030,Number(value)||2022));applyTime();syncUrl();}
function changeView(mode){viewMode=mode;if(active){fit();applyTime();syncUrl();} }
q("#city-year").oninput=()=>changeYear(q("#city-year").value);
for(const btn of document.querySelectorAll("[data-year]"))btn.onclick=()=>changeYear(btn.dataset.year);
q("#mode3d").onclick=()=>changeView("3d");q("#modemap").onclick=()=>changeView("map");
q("#site-select").onchange=()=>selectSite(q("#site-select").value,true);

const svgNS="http://www.w3.org/2000/svg";
async function mapOverview(){
  q("#overview-pane").hidden=false;
  if(boundaries)return;
  const response=await fetch(moduleUrl("../data/georiga/boundaries.json"));if(!response.ok)throw Error("Boundaries HTTP "+response.status);boundaries=await response.json();
  const map=q("#district-map"),[w,s,e,n]=boundaries.extent,pad=300;
  map.setAttribute("viewBox",[w-pad,s-pad,e-w+2*pad,n-s+2*pad].join(" "));
  for(const d of boundaries.districts){
    const path=document.createElementNS(svgNS,"path");path.dataset.id=d.id;path.setAttribute("d",d.rings.map(r=>"M"+r.map(p=>p.join(",")).join("L")+"Z").join(" "));path.setAttribute("fill-rule","evenodd");path.setAttribute("tabindex","0");path.setAttribute("role","button");path.setAttribute("aria-label",d.name);
    const title=document.createElementNS(svgNS,"title");title.textContent=d.name;path.append(title);
    const choose=()=>{if(manifest.districts.some(x=>x.id===d.id&&x.available)){q("#district").value=d.id;q("#overview-pane").hidden=true;load(d.id);}};
    path.addEventListener("click",choose);path.addEventListener("keydown",ev=>{if(ev.key==="Enter"||ev.key===" "){ev.preventDefault();choose();}});
    map.append(path);
  }
  ui();
}
q("#overview").onclick=()=>mapOverview().catch(err=>{status(err.message);console.error(err)});
q("#overview-close").onclick=()=>q("#overview-pane").hidden=true;
controls.addEventListener("change",ask);new ResizeObserver(resize).observe(q("#scene"));
q("#fit").onclick=()=>active&&fit();
q("#quarter").onclick=()=>{if(active?.id==="vecpilseta")fit([manifest.origin[0]-125,manifest.origin[1]-125,0,manifest.origin[0]+125,manifest.origin[1]+125,50]);};
q("#lang").onclick=()=>{lang=lang==="ru"?"en":"ru";localStorage.setItem("citytime.lang",lang);ui();refreshMarkers();syncUrl();ask();if(active&&readyTiles===active.tiles.length)status(text[lang].ready+" · "+readyTiles+" / "+active.tiles.length)};
const ray=new THREE.Raycaster(),flat=new THREE.Plane(new THREE.Vector3(0,1,0),0),pointOnMap=new THREE.Vector3();
renderer.domElement.addEventListener("pointermove",e=>{const r=renderer.domElement.getBoundingClientRect();ray.setFromCamera(new THREE.Vector2((e.clientX-r.left)/r.width*2-1,-((e.clientY-r.top)/r.height)*2+1),camera);if(manifest&&ray.ray.intersectPlane(flat,pointOnMap))q("#pointer").textContent="E "+Math.round(pointOnMap.x+manifest.origin[0])+" / N "+Math.round(manifest.origin[1]-pointOnMap.z);});
try{
  const response=await fetch(moduleUrl("../data/georiga/manifest.json"));if(!response.ok)throw Error("HTTP "+response.status);manifest=await response.json();
  for(const d of manifest.districts.filter(d=>d.available)){const el=document.createElement("option");el.value=d.id;el.textContent=d.name;q("#district").append(el);}
  objects=await loadObjects();chosen=objects.sites.find(o=>o.id===query.get("site"))??null;if(chosen?.futureOnly&&year<2027)year=2030;const candidate=chosen?.district??query.get("district")??"vecpilseta";const district=manifest.districts.some(d=>d.id===candidate&&d.available)?candidate:"vecpilseta";q("#district").value=district;q("#district").onchange=()=>load(q("#district").value);resize();ui();await load(district);
}catch(error){status(error.message);document.body.dataset.error=error.message;console.error(error);}
