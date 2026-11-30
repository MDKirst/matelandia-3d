// Danças do Mixamo (29/11, pedido do Maicon): pacote assets/pessoas/dancas.glb (tools/dancas-glb.mts), só giro dos ossos
// mixamorig*. Empresta a qualquer personagem do Mixamo: dançarinos da balada, o jogador (tecla Z / botão 💃) e quem
// está online. Os clipes se chamam "d:<nome>" (cabe nos 10 caracteres da animação enviada pela rede).
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';

const loader=new GLTFLoader(); loader.setMeshoptDecoder(MeshoptDecoder);
let pacote=null;
// nomes que aparecem na tela quando o jogador troca de dança
export const NOME_DANCA={ hiphop:'Hip hop', hiphop2:'Hip hop 2', uprock:'Uprock', rumba:'Rumba', palmas:'Palmas', vitoria:'Comemoração',
  salsa:'Salsa', twist:'Twist', swing:'Swing', robo:'Robô', onda:'Onda', shuffle:'Shuffle', boboca:'Dança boba',
  galinha:'Dança da galinha', macarena:'Macarena', break:'Breakdance', ymca:'YMCA', tut:'Tut', locking:'Locking', slide:'Slide',
  snake:'Cobrinha', passinho:'Passinho', carrinho:'Carrinho', ventre:'Dança do ventre', thriller:'Thriller', gangnam:'Cavalinho',
  charleston:'Charleston', charlest:'Charleston', bracos:'Braços', jazz:'Jazz', running:'Running man', moonwalk:'Moonwalk', afoxe:'Afoxé', kpop:'K-pop' };
export const nomeDanca=c=>NOME_DANCA[String(c).replace(/^d:/,'')]||String(c).replace(/^d:/,'');
export function carregarDancas(){
  pacote??=new Promise(ok=>loader.load('assets/pessoas/dancas.glb',g=>ok(g.animations.filter(c=>c.name.startsWith('d:'))),undefined,e=>{ console.warn('danças',e); ok([]); }));
  return pacote;
}
// devolve { 'd:samba': AnimationAction, … } só com os ossos que o boneco tem; [] se não for Mixamo
export async function emprestarDancas(obj, mixer){
  if(!obj.getObjectByName('mixamorigHips')) return {};
  const clips=await carregarDancas(), tem=new Set(); obj.traverse(o=>tem.add(o.name));
  const acoes={};
  for(const c of clips) acoes[c.name]=mixer.clipAction(new THREE.AnimationClip(c.name,c.duration,c.tracks.filter(t=>tem.has(t.name.split('.')[0]))));
  return acoes;
}
