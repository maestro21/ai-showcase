const base=new URL("./",import.meta.url);
let cache;
export async function loadObjects(){if(!cache){const response=await fetch(new URL("data/objects.json",base));if(!response.ok)throw Error("Objects HTTP "+response.status);cache=await response.json();}return cache;}
export function objectState(site,year){
 if(year>2026){const next=site.future?.find(p=>year>=p.from&&year<=p.to);if(next)return next;return {state:"scenario",note:null,source:site.source};}
 return site.periods.find(p=>year>=p.from&&year<=p.to)??{state:"unknown",source:site.source};
}
const l=(value,lang)=>typeof value==="string"?value:value?.[lang]??value?.en??"";
const labels=await (await fetch(new URL("data/object-ui.json",base))).json();
export const text=(key,lang)=>labels[lang]?.[key]??labels.en[key]??key;
export const name=(site,lang)=>l(site.name,lang);
export const makeUrl=(view,site,year,district)=>{const u=new URL("index.html",base);u.searchParams.set("view",view);if(site)u.searchParams.set("site",site.id);if(year)u.searchParams.set("year",String(year));if(district||site?.district)u.searchParams.set("district",district??site.district);if(view==="history"){const h=new URLSearchParams({year:(year>2026?"planned":String(year??2022)),view:"model",paper:(year===1864?"1":"0")});if(site?.structureId)h.set("house",site.structureId);u.hash=h.toString();}return u.href;};
function el(tag,cl,txt){const n=document.createElement(tag);if(cl)n.className=cl;if(txt!==undefined)n.textContent=txt;return n;}
function link(url,txt){const a=el("a",null,txt);a.href=url;a.target="_blank";a.rel="noopener noreferrer";return a;}
export function objectCard(site,year,lang,{links=true}={}){
 const box=el("section","object-card");
 if(!site){box.append(el("p","object-note",text("selectObject",lang)));return box;}
 const st=objectState(site,year),title=el("h3",null,name(site,lang));box.append(title);
 const status=el("p","object-state "+st.state,year+" · "+text(st.state,lang));box.append(status,el("p","object-address",site.address));
 if(site.areaMarker)box.append(el("p","object-note",text("locationBasis",lang)));
 if(st.note)box.append(el("p","object-note",l(st.note,lang)));else if(st.state==="scenario")box.append(el("p","object-note",text("futureNote",lang)));
 const source=el("p","object-note");source.append(link(st.source??site.source,text("siteSource",lang)));if(site.locationSource){source.append(document.createTextNode(" · "),link(site.locationSource,text("locationSource",lang)));}box.append(source);
 if(links){const row=el("div","object-links");const map=el("a",null,text("externalMap",lang));const [lon,lat]=site.lonlat;map.href="https://www.openstreetmap.org/?mlat="+lat+"&mlon="+lon+"#map=18/"+lat+"/"+lon;map.target="_blank";map.rel="noopener noreferrer";row.append(map);if(site.structureId){const a=el("a",null,text("historicalQuarter",lang));a.href=makeUrl("history",site,year);row.append(a)}box.append(row);}
 const list=el("div","object-images");box.append(el("h4",null,text("photoTitle",lang)),el("p","object-note",text("photoYear",lang)),list);
 const distance=p=>year<p.from?p.from-year:year>p.to?year-p.to:0;
 const sorted=[...site.photos].sort((a,b)=>distance(a)-distance(b)||a.from-b.from||Number(a.kind==="restored")-Number(b.kind==="restored"));
 for(const p of sorted){
   const f=el("figure"),caption=el("figcaption"),title=el("strong",null,l(p.title,lang)),date=el("span","object-date",(p.approximate?text("approxPrefix",lang):"")+(p.from===p.to?p.from:p.from+"–"+p.to));
   f.dataset.kind=p.kind;f.dataset.photo=p.id??"link";
   if(distance(p)===0)f.classList.add("photo-matches-year");
   if(p.file){const img=el("img");img.src=new URL(p.file,base).href;img.alt=l(p.title,lang);img.loading="lazy";img.width=p.width;img.height=p.height;const a=el("a");a.href=img.src;a.target="_blank";a.rel="noopener noreferrer";a.append(img);f.append(a);}
   caption.append(title,date,el("span","object-badge "+p.kind,text(p.kind,lang)));
   if(p.incarnation)caption.append(el("span","object-note",text("incarnation",lang)+": "+p.incarnation));
   if(p.warning)caption.append(el("p","object-note",l(p.warning,lang)));
   if(p.credit)caption.append(el("small",null,p.credit));
   if(p.license){const licence=el("small",null);licence.append(link(p.licenseUrl,p.license));caption.append(licence);}
   caption.append(link(p.source,text("originalSource",lang)));if(p.publishedSource)caption.append(link(p.publishedSource,text("publishedStudy",lang)));
   f.append(caption);list.append(f);
 }
 if(!site.photos.length)list.append(el("p","object-note",text("noPhotos",lang)));
 return box;
}
