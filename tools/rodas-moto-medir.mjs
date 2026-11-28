// Mede as rodas separadas das motos (rodaD/rodaT): distância de cada vértice ao eixo (no plano y-z),
// em múltiplos do raio do pneu. Vértice longe do eixo = pedaço que não é pneu (para-lama, placa…) e gira junto.
// Uso: node tools/rodas-moto-medir.mjs assets/veiculos/chopper.glb [...]
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { dequantize } from '@gltf-transform/functions';
import { MeshoptDecoder } from 'meshoptimizer';
await MeshoptDecoder.ready;
const io=new NodeIO().registerExtensions([...ALL_EXTENSIONS]).registerDependencies({'meshopt.decoder':MeshoptDecoder});
for(const arq of process.argv.slice(2)){
  const doc=await io.read(arq); await doc.transform(dequantize());
  const ex=doc.getRoot().listScenes()[0].getExtras(), eixos=ex.eixos, ey=ex.eixoY, raios=[ex.raioD,ex.raioT];
  const out=[];
  ['rodaD','rodaT'].forEach((nome,k)=>{
    const no=doc.getRoot().listNodes().find(n=>n.getName()===nome); if(!no) return; const M=no.getWorldMatrix();
    const P=no.getMesh().listPrimitives()[0].getAttribute('POSITION'), t=[0,0,0], h=[0,0,0,0,0];
    for(let i=0;i<P.getCount();i++){ P.getElement(i,t); const y=M[1]*t[0]+M[5]*t[1]+M[9]*t[2]+M[13], z=M[2]*t[0]+M[6]*t[1]+M[10]*t[2]+M[14];
      const d=Math.hypot(y-ey[k],z-eixos[k])/raios[k]; h[d<0.9?0:d<1.05?1:d<1.2?2:d<1.5?3:4]++; }
    out.push(`${nome}: <0,9r ${h[0]} · 0,9–1,05r ${h[1]} · 1,05–1,2r ${h[2]} · 1,2–1,5r ${h[3]} · >1,5r ${h[4]}`);
  });
  console.log(arq.split('/').pop(), '|', out.join(' | '));
}
