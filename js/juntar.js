// Junta as peças paradas de um prédio montado em código numa malha por material (03/12, peso do jogo).
// Cada caixinha (prateleira, balcão, coluna da vitrine…) era um objeto separado = uma chamada de desenho.
// O teste de peso achou ~1.100 dessas no centro (de 1.745 chamadas no quadro). Juntando, o desenho é o mesmo
// e a placa de vídeo recebe poucas chamadas — como o GTA faz com o cenário.
// Não junta: o que tem esqueleto, InstancedMesh, o que estiver marcado userData.naoJuntar (e os filhos dele)
// e o que for guardado em `manter` (peças que o código mexe depois).
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const chaveMat=m=>[m.type,m.color?.getHex(),m.map?.uuid,m.transparent,m.opacity,m.side,m.depthWrite,m.depthTest,m.vertexColors,m.emissive?.getHex(),m.polygonOffset,m.alphaTest].join('|');
const chaveGeo=g=>(g.index?'i':'n')+Object.keys(g.attributes).sort().join(',');

export function juntarEstaticos(raiz, manter=new Set()){
  raiz.updateMatrixWorld(true);
  const inv=new THREE.Matrix4().copy(raiz.matrixWorld).invert();
  const grupos=new Map(); let antes=0;
  const visitar=o=>{
    if(o!==raiz&&(o.userData.naoJuntar||manter.has(o))) return;
    for(const f of [...o.children]) visitar(f);
    if(o===raiz||!o.isMesh||o.isSkinnedMesh||o.isInstancedMesh||Array.isArray(o.material)||!o.visible||o.morphTargetInfluences||o.children.length) return;
    const k=chaveMat(o.material)+'#'+chaveGeo(o.geometry)+'#'+o.renderOrder+'#'+o.layers.mask+'#'+o.frustumCulled;
    if(!grupos.has(k)) grupos.set(k,[]); grupos.get(k).push(o); antes++;
  };
  visitar(raiz);
  let depois=0;
  for(const lista of grupos.values()){
    if(lista.length<2){ depois+=lista.length; continue; }
    const geos=lista.map(o=>{ const g=o.geometry.clone(); g.applyMatrix4(new THREE.Matrix4().multiplyMatrices(inv,o.matrixWorld)); return g; });
    const g=mergeGeometries(geos,false); geos.forEach(x=>x.dispose());
    if(!g){ depois+=lista.length; continue; }
    const m=new THREE.Mesh(g,lista[0].material); m.renderOrder=lista[0].renderOrder; m.layers.mask=lista[0].layers.mask; m.frustumCulled=lista[0].frustumCulled;
    m.name='juntado'; raiz.add(m); depois++;
    for(const o of lista){ o.parent?.remove(o); }
  }
  // grupos que ficaram vazios saem também
  const vazios=[]; raiz.traverse(o=>{ if(o!==raiz&&o.isGroup&&!o.children.length&&!manter.has(o)&&!o.userData.naoJuntar) vazios.push(o); });
  for(const o of vazios) o.parent?.remove(o);
  return { antes, depois };
}
