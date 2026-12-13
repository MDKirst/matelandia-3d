// Gente de longe mais leve (03/12, pedido do Maicon: "seguindo a lógica do GTA, deixar o jogo mais leve").
// O teste de peso (tools/teste/peso-quem.mjs) mostrou ~230 pessoas animadas desenhadas ao mesmo tempo, ~11 mil
// triângulos cada (3,1 milhões no quadro), sendo que só ~25 estavam a menos de 40 m. Igual ao GTA:
//  · perto (até PERTO m): o modelo inteiro;
//  · meio (até LONGE m): a MESMA malha com menos triângulos (índice simplificado pelo meshoptimizer — os vértices,
//    o esqueleto e a animação são os mesmos, só troca a lista de triângulos);
//  · longe (além de LONGE): não desenha (visible=false só na malha com esqueleto — o three nem calcula os ossos;
//    a pessoa continua existindo e andando). Só devolve visible=true se fomos nós que escondemos.
// Vale para tudo que tem esqueleto na cena (pedestres, alunos, missa, polícia, bando de moto…), sem mexer em cada
// módulo. O jogador nunca é afetado; jogador online (userData.semSumir) fica simplificado de longe mas não some.
import * as THREE from 'three';
import { scene, camera } from './cena.js';
import { porModo, Q } from './config.js';

const PERTO=porModo(35,25), LONGE=porModo(120,75), RAZAO=0.15, MIN_TRI=400;
const DESLIGADO=Q.get('lod')==='0';                       // ?lod=0 desliga (comparar)
const lods=new WeakMap();                                 // geometria original → { meio } (null enquanto calcula)
let simp=null, lista=[], proxVarrer=0;
const V=new THREE.Vector3();

async function simplificador(){
  return simp ??= import('https://cdn.jsdelivr.net/npm/meshoptimizer@0.21.0/meshopt_simplifier.module.js')
    .then(async m=>{ await m.MeshoptSimplifier.ready; return m.MeshoptSimplifier; }).catch(e=>{ console.warn('lod: sem simplificador',e); return null; });
}
// cópia da geometria que divide os mesmos atributos (vértices na placa de vídeo uma vez só), com outro índice
function irma(g, indice, grupos){
  const n=new THREE.BufferGeometry();
  for(const [k,a] of Object.entries(g.attributes)) n.setAttribute(k,a);
  n.setIndex(indice); for(const gr of grupos) n.addGroup(gr.start,gr.count,gr.materialIndex);
  if(g.boundingSphere) n.boundingSphere=g.boundingSphere.clone(); if(g.boundingBox) n.boundingBox=g.boundingBox.clone();
  return n;
}
async function prepararLOD(g){
  lods.set(g,null);
  const S=await simplificador(); if(!S){ lods.delete(g); return; }
  const pos=g.attributes.position; if(!pos) return;
  let idx=g.index?g.index.array:null;
  if(!idx){ idx=new Uint32Array(pos.count); for(let i=0;i<idx.length;i++) idx[i]=i; }
  const pts=new Float32Array(pos.count*3);
  for(let i=0;i<pos.count;i++){ pts[i*3]=pos.getX(i); pts[i*3+1]=pos.getY(i); pts[i*3+2]=pos.getZ(i); }   // posição pode vir quantizada (GLB)
  const partes=g.groups.length?g.groups:[{start:0,count:idx.length,materialIndex:0}];
  const saida=[], grupos=[]; let ini=0;
  for(const gr of partes){
    const sub=new Uint32Array(idx.subarray(gr.start,gr.start+gr.count));
    const alvo=Math.max(MIN_TRI*3*gr.count/idx.length, sub.length*RAZAO)|0;
    let r=sub; try{ [r]=S.simplify(sub,pts,3,Math.max(3,alvo - alvo%3),0.05); }catch(e){}
    saida.push(r); grupos.push({start:ini,count:r.length,materialIndex:gr.materialIndex??0}); ini+=r.length;
  }
  const todo=new Uint32Array(ini); let o=0; for(const r of saida){ todo.set(r,o); o+=r.length; }
  const IA=pos.count<65536?new Uint16Array(todo):todo;
  const meio=irma(g,new THREE.BufferAttribute(IA,1),g.groups.length?grupos:[]);
  lods.set(g,{ meio, antes:idx.length/3|0, depois:ini/3|0 });
}

// de 1 em 1 s: acha quem tem esqueleto na cena (o resto do tempo só percorre esta lista)
function varrer(){
  const nova=[];
  scene.traverse(o=>{ if(!o.isSkinnedMesh) return;
    if(!o.userData.lod){ let jog=false, semSumir=false; for(let p=o;p;p=p.parent){ if(p.userData?.jogador) jog=true; if(p.userData?.semSumir) semSumir=true; }
      o.userData.lod={ original:o.geometry, jog, semSumir, nivel:0 }; }
    if(!o.userData.lod.jog) nova.push(o); });
  lista=nova;
}

// 13/12 (auditoria): quem tem esqueleto vem com frustumCulled=false (a caixa do modelo animado não é confiável),
// então era desenhado mesmo atrás da câmera. Aqui cada um é testado com uma esfera de 3,5 m em volta da malha
// (o teste de visão já sobe junto com o relevo, relevo.js): fora da tela não desenha, como longe.
const FR=new THREE.Frustum(), PV=new THREE.Matrix4(), ESF=new THREE.Sphere(new THREE.Vector3(),3.5);
export function atualizarLOD(){
  if(DESLIGADO) return;
  const agora=performance.now();
  if(agora>proxVarrer){ proxVarrer=agora+1000; varrer(); }
  camera.updateMatrixWorld(); PV.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse); FR.setFromProjectionMatrix(PV);
  const cx=camera.position.x, cz=camera.position.z;
  for(const m of lista){
    const L=m.userData.lod;
    if(m.geometry!==L.original&&m.geometry!==L.meio){ L.original=m.geometry; L.nivel=0; }   // alguém trocou a malha (troca de roupa)
    V.setFromMatrixPosition(m.matrixWorld);
    const d=Math.hypot(V.x-cx,V.z-cz);
    const nivel=d<PERTO?0:(d<LONGE||L.semSumir)?1:2;
    if(nivel!==L.nivel){
      if(nivel===0){ m.geometry=L.original; L.nivel=0; }
      else if(nivel===2) L.nivel=2;
      else { const lod=lods.get(L.original);
        if(lod===undefined) prepararLOD(L.original);
        else if(lod){ L.meio=lod.meio; m.geometry=lod.meio; L.nivel=1; } }      // ainda calculando: tenta no próximo quadro
    }
    const esconder=L.nivel===2||!FR.intersectsSphere(ESF.set(ESF.center.copy(V),3.5));
    if(esconder){ if(m.visible){ m.visible=false; L.oculto=true; } }
    else if(L.oculto){ m.visible=true; L.oculto=false; }                      // só devolve o que nós escondemos
  }
}

// para testes (no console: import("/js/lod.js"))
export const _testeLOD={ get lista(){ return lista; }, lods, PERTO, LONGE, varrer };
