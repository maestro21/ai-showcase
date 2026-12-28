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
let manifest,active,nonce=0,pending=false,readyTiles=0,boundaries,mapIndex,mapPlane=null,mapTexture=null,mapLoadVersion=0,baseEnabled=query.get("base")!=="off",overviewBox=null,overviewOriginal=null,museumCfg=null,museumNode=null,schoolCfg=null,schoolNode=null,schoolOverlay=null,schoolTexture=null,facadeEnabled=query.get("facade")!=="off",historicBorders=null,historicBorderEnabled=query.get("extent")!=="off";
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
  clear(base);paper=null;mapPlane=null;if(mapTexture){mapTexture.dispose();mapTexture=null;}const token=++mapLoadVersion;const dx=b[3]-b[0],dz=b[4]-b[1],origin=point((b[0]+b[3])/2,(b[1]+b[4])/2,Math.min(-1,b[2]-.1));
  const plane=new THREE.Mesh(new THREE.PlaneGeometry(dx+100,dz+100),new THREE.MeshLambertMaterial({color:"#c8ceca",side:THREE.DoubleSide}));
  plane.rotation.x=-Math.PI/2;plane.position.copy(origin);base.add(plane);
  const tile=mapIndex?.tiles.find(t=>t.id===active.id);if(tile){const [w,s,e,n]=tile.extent;mapPlane=new THREE.Mesh(new THREE.PlaneGeometry(e-w,n-s),new THREE.MeshBasicMaterial({color:0xffffff,side:THREE.DoubleSide}));mapPlane.rotation.x=-Math.PI/2;mapPlane.position.copy(point((w+e)/2,(s+n)/2,origin.y+.04));mapPlane.visible=false;base.add(mapPlane);const local=mapPlane;new THREE.TextureLoader().load(moduleUrl("../"+tile.file),tex=>{if(token!==mapLoadVersion){tex.dispose();return;}mapTexture=tex;tex.colorSpace=THREE.SRGBColorSpace;local.material.map=tex;local.material.needsUpdate=true;local.visible=baseEnabled;document.body.dataset.baseReady="true";ask();},undefined,()=>{document.body.dataset.baseReady="false";});}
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
  const my=++nonce;active=next;readyTiles=0;if(chosen&&chosen.district!==id)chosen=null;document.body.dataset.ready="false";document.body.dataset.baseReady="false";document.body.dataset.schoolVisible="false";document.body.dataset.facadeReady="false";schoolNode=null;museumNode=null;document.body.dataset.museumVisible="false";schoolOverlay=null;if(schoolTexture){schoolTexture.dispose();schoolTexture=null;}clear(group);ground(next.bounds);refreshMarkers();applyTime();ui();fit();syncUrl();q("#quarter").disabled=id!=="vecpilseta";q("#bar").style.width="0%";
  const [e,n]=[(next.bounds[0]+next.bounds[3])/2,(next.bounds[1]+next.bounds[4])/2];
  const tiles=[...next.tiles].sort((a,b)=>Math.hypot((a.bounds[0]+a.bounds[3])/2-e,(a.bounds[1]+a.bounds[4])/2-n)-Math.hypot((b.bounds[0]+b.bounds[3])/2-e,(b.bounds[1]+b.bounds[4])/2-n));
  status(text[lang].loading+" 0 / "+tiles.length);
  try{
    if(id==="centrs"&&!museumCfg){museumCfg=await (await fetch(moduleUrl("../data/facades/museum.json"))).json();if(my!==nonce)return;} if(id==="centrs"&&!schoolCfg){schoolCfg=await (await fetch(moduleUrl("../data/facades/school.json"))).json();if(my!==nonce)return;}
    // Bounded parallelism: at most two local GLB requests; other districts not loaded.
    for(let i=0;i<tiles.length;i+=2){
      if(my!==nonce)return;
      const models=await Promise.all(tiles.slice(i,i+2).map(t=>loader.loadAsync(moduleUrl(id==="centrs"&&schoolCfg?.replaceTile===t.file?"../"+schoolCfg.context.file:id==="centrs"&&museumCfg?.replaceTile===t.file?"../"+museumCfg.context.file:"../data/georiga/"+t.file))));
      if(my!==nonce){for(const model of models)clear(model.scene);return;}
      for(const model of models){model.scene.traverse(o=>{if(o.isMesh){const m=o.material;o.material=paint[m.name]??paint.wall;m.dispose();}});group.add(model.scene);readyTiles++;}
      status(text[lang].loading+" "+readyTiles+" / "+tiles.length);
      q("#bar").style.width=(100*readyTiles/tiles.length)+"%";ask();await new Promise(r=>setTimeout(r,0));
    }
    if(id==="centrs"&&schoolCfg){await addSchool(my);if(my!==nonce)return;} if(id==="centrs"&&museumCfg){const model=await loader.loadAsync(moduleUrl("../"+museumCfg.measured.file));if(my!==nonce){clear(model.scene);return;} museumNode=model.scene;museumNode.traverse(o=>{if(o.isMesh){const m=o.material;o.material=paint[m.name]??paint.wall;m.dispose();}});group.add(museumNode);}
    status(text[lang].ready+" · "+readyTiles+" / "+tiles.length);document.body.dataset.ready="true";document.body.dataset.district=id;document.body.dataset.tiles=String(readyTiles);if(chosen&&query.has("site")&&!document.body.dataset.initialSite){document.body.dataset.initialSite="true";focusSite(chosen);}applyTime();ask();
  }catch(error){if(my===nonce){status(text[lang].error+": "+error.message);document.body.dataset.error=error.message;}console.error(error);}
}

async function addSchool(my){
 const model=await loader.loadAsync(moduleUrl("../"+schoolCfg.measured.file));if(my!==nonce){clear(model.scene);return;}
 schoolNode=model.scene;schoolNode.traverse(o=>{if(o.isMesh){const m=o.material;o.material=paint[m.name]??paint.wall;m.dispose();}});group.add(schoolNode);
 const g=new THREE.BufferGeometry(),o=schoolCfg.overlay;g.setAttribute("position",new THREE.Float32BufferAttribute(o.positions,3));g.setAttribute("uv",new THREE.Float32BufferAttribute(o.uv,2));g.setIndex(o.indices);g.computeVertexNormals();
 const tex=await new THREE.TextureLoader().loadAsync(moduleUrl("../"+schoolCfg.texture.file));if(my!==nonce){tex.dispose();g.dispose();return;}
 schoolTexture=tex;tex.colorSpace=THREE.SRGBColorSpace;schoolOverlay=new THREE.Mesh(g,new THREE.MeshBasicMaterial({map:tex,side:THREE.DoubleSide,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1}));schoolOverlay.name="Measured facade projection";group.add(schoolOverlay);document.body.dataset.facadeReady="true";updateSchool();ask();
}
function updateSchool(){
 const visible=!!schoolNode&&year>=schoolCfg.temporal.standingFrom;
 if(schoolNode)schoolNode.visible=visible;
 if(schoolOverlay)schoolOverlay.visible=visible&&facadeEnabled&&year>=2021&&year<=2026;
 document.body.dataset.schoolVisible=String(visible);document.body.dataset.facadeVisible=String(!!schoolOverlay?.visible);
}
function focusFacade(){
 if(!schoolCfg||active?.id!=="centrs")return;
 const [w,s,lo,e,n,hi]=schoolCfg.bounds,target=point((w+e)/2,(s+n)/2,(lo+hi)/2);
 // Aim from the actual road-side camera direction toward the geometric frontage.
 const dir=new THREE.Vector3(.64,.19,.77).normalize();camera.position.copy(target).addScaledVector(dir,102);
 controls.target.copy(target);controls.enableRotate=true;viewMode="3d";controls.update();ask();syncUrl();
}
function syncUrl(){
 if(!active)return;
 const url=new URL(location.href);url.searchParams.set("view",q("#overview-pane").hidden?viewMode:"overview");url.searchParams.set("base",baseEnabled?"on":"off");url.searchParams.set("facade",facadeEnabled?"on":"off");url.searchParams.set("extent",historicBorderEnabled?"on":"off");url.searchParams.set("district",active.id);url.searchParams.set("year",String(year));if(chosen)url.searchParams.set("site",chosen.id);else url.searchParams.delete("site");history.replaceState(null,"",url);q("#modehistory").href=makeUrl("history",chosen,year,active.id);document.body.dataset.year=String(year);document.body.dataset.view=q("#overview-pane").hidden?viewMode:"overview";document.body.dataset.site=chosen?.id??"";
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
 q("#site-label").textContent=objectText("objectLabel",lang);q("#base-label").textContent=objectText("baseMap",lang);q("#base-toggle").checked=baseEnabled;q("#historic-border-toggle").checked=historicBorderEnabled;q("#historic-border-label").textContent=objectText("extentLabel",lang);q("#map-source-label").textContent=objectText("baseSources",lang);q("#map-manifest-link").href=moduleUrl("../data/basemap/manifest.json");q("#map-osm-link").href=moduleUrl("../data/basemap/osm-city.json.gz");q("#map-riga-link").href=moduleUrl("../data/basemap/municipal-streets.kml.gz");q("#metrics-label").textContent=lang==="ru"?"GEO Riga LOD2":"GEO Riga LOD2";
 const sel=q("#site-select"),opts=[new Option(objectText("allSites",lang),"")];
 for(const item of objects.sites)opts.push(new Option(objectName(item,lang),item.id));
 sel.replaceChildren(...opts);sel.value=chosen?.id??"";
 q("#object-panel").replaceChildren(objectCard(chosen,year,lang));q("#facade-controls").hidden=chosen?.id!=="riga-site-realschule";q("#facade-toggle").checked=facadeEnabled;q("#facade-label").textContent=objectText("facadeLabel",lang);q("#facade-focus").textContent=objectText("facadeFocus",lang);q("#facade-note").textContent=objectText(year<1880?"schoolAbsent":year>=2021&&year<=2026?"facadeNote":"facadeHistorical",lang);q("#temporal-note").textContent=objectText("yearFilter",lang);
 const mode=year>2026?"futureMode":year<2021?"referenceMode":"modernMode";
 q("#temporal-banner").textContent=objectText(mode,lang)+(baseEnabled?" "+objectText("baseNote",lang):"")+(year===1864&&active?.id==="vecpilseta"?" "+objectText("historicMap",lang):"");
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
 if(mapPlane&&mapTexture)mapPlane.visible=baseEnabled;updateSchool();if(museumNode)museumNode.visible=year>=museumCfg.standingFrom;document.body.dataset.museumVisible=String(!!museumNode?.visible);document.body.dataset.historicalReference=String(ghost);refreshMarkers();updateObjectUI();renderOverviewClusters();ask();
}
function changeYear(value){year=Math.max(1700,Math.min(2030,Number(value)||2022));applyTime();syncUrl();}
function changeView(mode){viewMode=mode;q("#overview-pane").hidden=true;if(active){if(readyTiles===0)load(active.id);else{fit();applyTime();syncUrl();}} }
q("#city-year").oninput=()=>changeYear(q("#city-year").value);
for(const btn of document.querySelectorAll("[data-year]"))btn.onclick=()=>changeYear(btn.dataset.year);
q("#mode3d").onclick=()=>changeView("3d");q("#modemap").onclick=()=>changeView("map");
q("#site-select").onchange=()=>{q("#overview-pane").hidden=true;selectSite(q("#site-select").value,true);};q("#base-toggle").onchange=()=>{baseEnabled=q("#base-toggle").checked;applyTime();syncUrl();};q("#facade-toggle").onchange=()=>{facadeEnabled=q("#facade-toggle").checked;updateSchool();syncUrl();ask();};q("#facade-focus").onclick=()=>focusFacade();q("#historic-border-toggle").onchange=()=>{historicBorderEnabled=q("#historic-border-toggle").checked;renderOverviewClusters();syncUrl();};

const svgNS="http://www.w3.org/2000/svg";
async function mapOverview(){
  q("#overview-pane").hidden=false;syncUrl();
  if(boundaries){renderOverviewClusters();return;}
  const response=await fetch(moduleUrl("../data/georiga/boundaries.json"));if(!response.ok)throw Error("Boundaries HTTP "+response.status);boundaries=await response.json();
  const map=q("#district-map"),[w,s,e,n]=boundaries.extent,pad=300;
  const city=mapIndex.tiles.find(t=>t.id==="city"),[x0,y0,x1,y1]=city.extent;overviewOriginal=[x0-manifest.origin[0],manifest.origin[1]-y1,x1-x0,y1-y0];overviewBox=[...overviewOriginal];map.setAttribute("viewBox",overviewBox.join(" "));const image=document.createElementNS(svgNS,"image");for(const [k,val] of Object.entries({x:overviewBox[0],y:overviewBox[1],width:overviewBox[2],height:overviewBox[3],href:moduleUrl("../"+city.file),preserveAspectRatio:"none"}))image.setAttribute(k,val);map.append(image);
  for(const d of boundaries.districts){
    const path=document.createElementNS(svgNS,"path");path.dataset.id=d.id;path.setAttribute("d",d.rings.map(r=>"M"+r.map(p=>p.join(",")).join("L")+"Z").join(" "));path.setAttribute("fill-rule","evenodd");path.setAttribute("tabindex","0");path.setAttribute("role","button");path.setAttribute("aria-label",d.name);
    const title=document.createElementNS(svgNS,"title");title.textContent=d.name;path.append(title);
    const choose=()=>{if(manifest.districts.some(x=>x.id===d.id&&x.available)){q("#district").value=d.id;q("#overview-pane").hidden=true;viewMode="3d";load(d.id);}};
    path.addEventListener("click",choose);path.addEventListener("keydown",ev=>{if(ev.key==="Enter"||ev.key===" "){ev.preventDefault();choose();}});
    map.append(path);
  }
  renderOverviewClusters();ui();
}
function renderHistoricBoundary(){
 if(!historicBorders||!boundaries)return;const map=q("#district-map");map.querySelector("#historical-boundary-layer")?.remove();const g=document.createElementNS(svgNS,"g");g.id="historical-boundary-layer";g.style.pointerEvents="none";const status=q("#historic-boundary-status");status.hidden=!historicBorderEnabled;if(!historicBorderEnabled){document.body.dataset.boundaryYear="";return;}
 const pathOf=rings=>rings.map(r=>"M"+r.map(p=>p.join(",")).join("L")+"Z").join(" ");
 const modern=document.createElementNS(svgNS,"path");modern.setAttribute("d",pathOf(historicBorders.modern.rings));modern.classList.add("modern-admin-border");if(year<2026)modern.classList.add("reference");g.append(modern);
 const src=q("#historic-boundary-source"),note=q("#historic-boundary-text");
 if(year>=2026){note.textContent=objectText("boundaryModern",lang);src.href=historicBorders.modernSource;src.textContent=objectText("sourceLink",lang);document.body.dataset.boundaryYear="2026";}
 else{const state=[...historicBorders.states].reverse().find(s=>s.year<=year);if(state){const historic=document.createElementNS(svgNS,"path");historic.classList.add("historic-annexed-land");historic.setAttribute("fill-rule","evenodd");historic.setAttribute("d",state.polygons.map(pathOf).join(" "));g.insertBefore(historic,modern);note.textContent=(state.year===1600?objectText("seventeenth",lang):String(state.year))+" · "+objectText("boundarySchematic",lang);src.href=historicBorders.historicalSource;src.textContent=objectText("sourceLink",lang);document.body.dataset.boundaryYear=String(state.year);}}
 map.append(g);
}
function renderOverviewClusters(){
 if(!boundaries||!objects||!overviewBox)return;
 const map=q("#district-map");map.querySelector("#site-clusters")?.remove();renderHistoricBoundary();const g=document.createElementNS(svgNS,"g");g.id="site-clusters";
 const sites=objects.sites.filter(o=>(!o.futureOnly||year>2026)&&objectState(o,year).state!=="absent"),groups=new Map();
 for(const site of sites){if(!groups.has(site.district))groups.set(site.district,[]);groups.get(site.district).push(site);}
 const size=Math.max(110,overviewBox[2]*.013);
 for(const [id,list] of groups){const d=manifest.districts.find(x=>x.id===id),b=d.bounds;const x=(b[0]+b[3])/2-manifest.origin[0],y=manifest.origin[1]-(b[1]+b[4])/2;
  const item=document.createElementNS(svgNS,"g");item.classList.add("cluster");item.dataset.id=id;item.setAttribute("role","button");item.setAttribute("tabindex","0");item.setAttribute("aria-label",d.name+" "+list.length);
  const c=document.createElementNS(svgNS,"circle");for(const [k,val] of Object.entries({cx:x,cy:y,r:size,strokeWidth:size*.12}))c.setAttribute(k,val);
  const t=document.createElementNS(svgNS,"text");for(const [k,val] of Object.entries({x,y:y+size*.28,"font-size":size*.95,"text-anchor":"middle"}))t.setAttribute(k,val);t.textContent=list.length;
  const title=document.createElementNS(svgNS,"title");title.textContent=d.name+" · "+list.map(o=>objectName(o,lang)).join(", ");item.append(c,t,title);
  const choose=()=>{q("#overview-pane").hidden=true;viewMode="3d";q("#district").value=id;chosen=null;load(id);};
  item.onclick=choose;item.onkeydown=e=>{if(e.key==="Enter"||e.key===" "){e.preventDefault();choose();}};g.append(item);
 }map.append(g);
}
function zoomOverview(f){if(!overviewBox)return;const [x,y,w,h]=overviewBox,nw=Math.max(1800,Math.min(overviewOriginal[2],w*f)),nh=h*nw/w;overviewBox=[x+(w-nw)/2,y+(h-nh)/2,nw,nh];q("#district-map").setAttribute("viewBox",overviewBox.join(" "));renderOverviewClusters();}
q("#overview-plus").onclick=()=>zoomOverview(.65);q("#overview-minus").onclick=()=>zoomOverview(1.54);q("#overview-reset").onclick=()=>{overviewBox=[...overviewOriginal];q("#district-map").setAttribute("viewBox",overviewBox.join(" "));renderOverviewClusters();};
q("#district-map").addEventListener("wheel",e=>{e.preventDefault();zoomOverview(e.deltaY<0?.84:1.19);},{passive:false});
q("#overview").onclick=()=>mapOverview().catch(err=>{status(err.message);console.error(err)});
q("#overview-close").onclick=()=>{q("#overview-pane").hidden=true;if(active&&readyTiles===0)load(active.id);else syncUrl();};
controls.addEventListener("change",ask);new ResizeObserver(resize).observe(q("#scene"));
q("#fit").onclick=()=>active&&fit();
q("#quarter").onclick=()=>{if(active?.id==="vecpilseta")fit([manifest.origin[0]-125,manifest.origin[1]-125,0,manifest.origin[0]+125,manifest.origin[1]+125,50]);};
q("#lang").onclick=()=>{lang=lang==="ru"?"en":"ru";localStorage.setItem("citytime.lang",lang);ui();refreshMarkers();renderOverviewClusters();syncUrl();ask();if(active&&readyTiles===active.tiles.length)status(text[lang].ready+" · "+readyTiles+" / "+active.tiles.length)};
const ray=new THREE.Raycaster(),flat=new THREE.Plane(new THREE.Vector3(0,1,0),0),pointOnMap=new THREE.Vector3();
renderer.domElement.addEventListener("pointermove",e=>{const r=renderer.domElement.getBoundingClientRect();ray.setFromCamera(new THREE.Vector2((e.clientX-r.left)/r.width*2-1,-((e.clientY-r.top)/r.height)*2+1),camera);if(manifest&&ray.ray.intersectPlane(flat,pointOnMap))q("#pointer").textContent="E "+Math.round(pointOnMap.x+manifest.origin[0])+" / N "+Math.round(manifest.origin[1]-pointOnMap.z);});
let pointerStart=null;
renderer.domElement.addEventListener("pointerdown",e=>{pointerStart=[e.clientX,e.clientY];});
renderer.domElement.addEventListener("pointerup",e=>{if(!pointerStart||Math.hypot(e.clientX-pointerStart[0],e.clientY-pointerStart[1])>5||!active||!objects)return;const r=renderer.domElement.getBoundingClientRect();ray.setFromCamera(new THREE.Vector2((e.clientX-r.left)/r.width*2-1,-((e.clientY-r.top)/r.height)*2+1),camera);const hit=ray.intersectObjects(group.children,true)[0];if(!hit)return;const candidates=objects.sites.filter(s=>s.district===active.id&&!s.areaMarker&&!s.futureOnly).map(s=>[s,Math.hypot(s.point[0]-hit.point.x,s.point[1]+hit.point.z)]).sort((a,b)=>a[1]-b[1]);if(candidates[0]?.[1]<18)selectSite(candidates[0][0].id,false);});
try{
  const response=await fetch(moduleUrl("../data/georiga/manifest.json"));if(!response.ok)throw Error("HTTP "+response.status);manifest=await response.json();mapIndex=await (await fetch(moduleUrl("../data/basemap/manifest.json"))).json();historicBorders=await (await fetch(moduleUrl("../data/historic-boundaries.json"))).json();
  for(const d of manifest.districts.filter(d=>d.available)){const el=document.createElement("option");el.value=d.id;el.textContent=d.name;q("#district").append(el);}
  objects=await loadObjects();chosen=objects.sites.find(o=>o.id===query.get("site"))??null;if(chosen?.futureOnly&&year<2027)year=2030;const candidate=chosen?.district??query.get("district")??"vecpilseta";const district=manifest.districts.some(d=>d.id===candidate&&d.available)?candidate:"vecpilseta";q("#district").value=district;q("#district").onchange=()=>{q("#overview-pane").hidden=true;viewMode="3d";load(q("#district").value);};resize();ui();const startOverview=query.get("view")==="overview"||(!query.has("view")&&!query.has("site")&&!query.has("district")&&!location.pathname.includes("/georiga/"));if(startOverview){active=manifest.districts.find(d=>d.id===district);ui();await mapOverview();document.body.dataset.ready="true";document.body.dataset.district=active.id;status(text[lang].ready);}else await load(district);
}catch(error){status(error.message);document.body.dataset.error=error.message;console.error(error);}
