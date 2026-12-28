const query=new URLSearchParams(location.search);
const historical=query.get("view")==="history"||(!query.has("view")&&location.hash.includes("year="));
if(historical){await import("./app.js");}
else{
 const source=new URL("./georiga/index.html",import.meta.url),res=await fetch(source);
 if(!res.ok)throw Error("Hub "+res.status);
 const doc=new DOMParser().parseFromString(await res.text(),"text/html");
 for(const css of document.querySelectorAll('link[rel="stylesheet"]'))css.remove();
 for(const path of ["./georiga/style.css","./object-photos.css"]){const css=document.createElement("link");css.rel="stylesheet";css.href=new URL(path,import.meta.url);document.head.append(css);}
 document.body.replaceChildren(...doc.body.children);
 await import("./georiga/viewer.js");
}