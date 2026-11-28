// Rodas que giram nos carros (28/11, pedido do Maicon). Os .glb de suv, picape, caminhonete-policia e
// viatura-suv saem do tools/rodas-carro.mjs com as 4 rodas como peças separadas (rodaFE/FD/TE/TD) e o
// centro de cada uma em userData.rodas. Aqui cada roda ganha um pivô no centro: gira com a velocidade
// e as da frente viram com o volante. Os outros carros (malha única de 5 mil triângulos) ficam como eram.
import * as THREE from 'three';

// prepara (uma vez) e devolve {pivos, raio} do carro; null se o modelo não tem rodas separadas.
// Funciona também num clone de um carro já preparado (acha os pivôs pelo nome).
export function rodasCarro(obj){
  let raiz=null; obj.traverse(o=>{ if(!raiz&&Array.isArray(o.userData?.rodas)) raiz=o; });
  if(!raiz) return null;
  const pivos=[];
  for(const r of raiz.userData.rodas){
    let piv=raiz.getObjectByName('piv_'+r.nome);
    if(!piv){ const m=raiz.getObjectByName(r.nome); if(!m) continue;
      piv=new THREE.Group(); piv.name='piv_'+r.nome; piv.rotation.order='YXZ'; piv.position.set(0,r.y,r.z); raiz.add(piv);
      raiz.updateMatrixWorld(true); piv.updateMatrixWorld(true); piv.attach(m); }
    piv.userData.frente=!!r.frente; pivos.push(piv);
  }
  return pivos.length?{ pivos, raio:raiz.userData.rodas[0].r*(raiz.scale.x||1) }:null;
}
// v em m/s (positivo = para frente, -Z); esterco em rad (positivo = esquerda)
export function girarRodasCarro(rc, v, dt, esterco=0){
  if(!rc) return; const da=-v*dt/rc.raio, e=Math.max(-0.4,Math.min(0.4,esterco));
  for(const p of rc.pivos){ p.rotation.x+=da; if(p.userData.frente) p.rotation.y+=(e-p.rotation.y)*Math.min(1,dt*10); }
}
