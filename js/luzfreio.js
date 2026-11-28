// Luz de freio (28/11, "vamos trabalhar nos carros"): dois pontos vermelhos na traseira que acendem
// na freada, de dia também (a cena de luzes do ceu.js só aparece à noite). Sprites baratos presos no veículo.
import * as THREE from 'three';
const tex=(()=>{ const c=document.createElement('canvas'); c.width=c.height=32; const k=c.getContext('2d');
  const g=k.createRadialGradient(16,16,0,16,16,16); g.addColorStop(0,'rgba(255,230,220,1)'); g.addColorStop(0.25,'rgba(255,40,25,1)'); g.addColorStop(1,'rgba(255,0,0,0)');
  k.fillStyle=g; k.fillRect(0,0,32,32); const t=new THREE.CanvasTexture(c); t.colorSpace=THREE.SRGBColorSpace; return t; })();
const mat=new THREE.SpriteMaterial({ map:tex, transparent:true, depthWrite:false, blending:THREE.AdditiveBlending, toneMapped:false });
// obj: o modelo (frente = −Z, então a traseira fica em +Z). Medidas no espaço do próprio modelo.
export function luzFreio(obj){
  const r=obj.rotation.y, pos=obj.position.clone(); obj.rotation.y=0; obj.position.set(0,0,0); obj.updateMatrixWorld(true);
  const b=new THREE.Box3().setFromObject(obj); obj.rotation.y=r; obj.position.copy(pos); obj.updateMatrixWorld(true);
  const s=obj.scale.x||1, larg=(b.max.x-b.min.x)/s, alt=(b.max.y-b.min.y)/s, z=b.max.z/s;
  const luzes=[-1,1].map(l=>{ const sp=new THREE.Sprite(mat); sp.scale.setScalar(0.55); sp.position.set(l*larg*0.36, b.min.y/s+alt*0.42, z-0.05); sp.visible=false; sp.renderOrder=3; obj.add(sp); return sp; });
  return on=>{ for(const sp of luzes) sp.visible=on; };
}
