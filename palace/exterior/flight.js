// The 27 second camera flight. Path 2 keeps the whole statue and the foot of the stairs in frame; the first path stays as ?flight=old.
import * as THREE from 'three';
const v=(...p)=>new THREE.Vector3(...p),curve=(...p)=>new THREE.CubicBezierCurve3(...p.map(q=>v(...q)));
const PATHS={old:curve([-134,22,380],[-420,135,380],[-150,420,620],[500,295,560]),new:curve([-150,24,500],[-470,150,440],[-170,430,700],[520,300,600])};
const TOP=415,FOOT=[0,0,200],MARGIN=7; // metres, metres, degrees above the statue and below the stairs
export function flight(t,which='new'){
 const e=t*t*(3-2*t),position=PATHS[which].getPoint(e);
 if(which==='old')return{position,target:v(-30+22*e,115+75*e,0),fov:51-10*e};
 const d=Math.hypot(position.x,position.z),up=Math.atan2(TOP-position.y,d),down=Math.atan2(FOOT[1]-position.y,Math.hypot(position.x-FOOT[0],position.z-FOOT[2]));
 return{position,target:v(0,position.y+d*Math.tan((up+down)/2),0),fov:THREE.MathUtils.radToDeg(up-down)+2*MARGIN};
}
