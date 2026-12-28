const expected="80c7af16e2c9026ec4a3fee52ba2bac4ffc7b31b743c4991eb9be72aa3921112";
const key="riga.gallery.link-check.v1",q=new URLSearchParams(location.hash.slice(1)),access=q.get("access");
let allowed=false;
try{
 if(access&&globalThis.crypto?.subtle){const bytes=await crypto.subtle.digest("SHA-256",new TextEncoder().encode(access));allowed=[...new Uint8Array(bytes)].map(v=>v.toString(16).padStart(2,"0")).join("")===expected;if(allowed){sessionStorage.setItem(key,expected);q.delete("access");history.replaceState(null,"",location.pathname+location.search+(q.size?"#"+q.toString():""));}}
 else allowed=sessionStorage.getItem(key)===expected;
}catch{}
if(allowed){document.documentElement.dataset.galleryOk="true";const script=document.createElement("script");script.src="app.js";document.body.append(script);}
