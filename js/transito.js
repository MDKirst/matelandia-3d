// Trânsito de fundo: os mesmos veículos feitos por IA 3D (assets/veiculos) rodando pelas ruas do OSM,
// mão direita, respeitando mão única. Em cruzamento escolhem uma rua ao acaso; rua sem
// saída = meia-volta. Param se tiver algo na frente. Só existem perto do jogador.
import * as THREE from 'three';
import { porModo } from './config.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { scene } from './cena.js';
import { ruas } from './cidade.js';
import { lombadas, alturaLombada } from './detalhes.js';
import { fumaca, fogo } from './efeitos.js';
import { perfil, altoNaRua } from './aterro.js';
import { luzFreio } from './luzfreio.js';
import { rodasCarro, girarRodasCarro } from './rodas.js';

// só modelos gerados por IA 3D, já em metros e com a frente em -Z; peso = chance de sair.
// suv/picape/cavalo: TRELLIS deste projeto. Os demais vieram do Couro & Asfalto (imagem do Gemini →
// Stable Fast 3D / TRELLIS, preparados lá); os modelados no Blender ficaram de fora.
// partes: peças em fila (z = centro da peça); so: tipos de via onde pode andar; tinta: aceita cor sorteada
const BR = new Set(['motorway','motorway_link','trunk','trunk_link']);
const MODELOS = [
  {partes:[{arq:'hatch'}], peso:5}, {partes:[{arq:'sedan'}], peso:5},
  {partes:[{arq:'suv'}], peso:3}, {partes:[{arq:'suv2'}], peso:3},
  {partes:[{arq:'picape'}], peso:3, tinta:true}, {partes:[{arq:'picape2'}], peso:3, tinta:true},
  {partes:[{arq:'onibus'}], peso:1}, {partes:[{arq:'ambulancia'}], peso:1},
  {partes:[{arq:'caminhonete-policia'}], peso:0, claro:1.8, policia:true},          // viaturas: só nas vagas da patrulha (PATRULHA)
  {partes:[{arq:'viatura-suv'}], peso:0, policia:true},
  {partes:[{arq:'cavalo'}], peso:1, so:BR},
  {partes:[{arq:'cavalinho',z:-5.5},{arq:'reboque-graneleiro',z:2.2}], peso:2, so:BR},   // carreta graneleira
];
// tinta por cima da textura (multiplica: pega bem na picape branca, quase nada no SUV preto)
const TINTAS = [0xffffff,0xffffff,0xd9443b,0x3b6fd9,0xb9bec4,0x3a3f45,0x2f8f5b,0xe0b54a];
import { horaJogo, fatorCarros } from './ceu.js';
const QTD = porModo(18,9), RAIO_NASCE = porModo([90, 320],[70, 240]), RAIO_SOME = porModo(420,300);   // leve (celular): metade dos carros, mais perto
// patrulha (pedido do Maicon em 16/11): as primeiras vagas do trânsito são sempre viaturas do Couro & Asfalto,
// rodando devagar pela cidade com o giroflex piscando; continuam de madrugada (o limite da hora nunca corta essas)
const PATRULHA = ['viatura-suv','caminhonete-policia','viatura-suv'];
const TIPOS_OK = new Set(['motorway','motorway_link','trunk','trunk_link','primary','primary_link','secondary','secondary_link',
  'tertiary','tertiary_link','residential','unclassified','living_street']);

const loader = new GLTFLoader(); loader.setMeshoptDecoder(MeshoptDecoder);
const moldes = {};
export const carros = [];   // {obj, r, i, dir, s, v, vAlvo}
let nos = null;             // chave de vértice → [{r,i}]  (ruas que se cruzam no mesmo nó do OSM)
const chave = p=>Math.round(p[0]*10)+'_'+Math.round(p[1]*10);

function montarGrafo(){
  nos = new Map();
  for(const r of ruas){ if(!TIPOS_OK.has(r.tipo)) continue;
    r.pts.forEach((p,i)=>{ const k=chave(p); if(!nos.has(k)) nos.set(k,[]); nos.get(k).push({r,i}); }); }
}
const pode = (r,dir)=>!r.mao||r.mao===dir;

// posição na faixa: centro do trecho + deslocamento para a direita (mão única: no meio)
function pose(c){
  const a=c.r.pts[c.i], b=c.r.pts[c.i+c.dir], dx=b[0]-a[0], dz=b[1]-a[1], L=Math.hypot(dx,dz)||1e-6, t=Math.min(1,c.s/L);
  const ux=dx/L, uz=dz/L, off=(c.r.mao?0:Math.min(c.r.w/4,2.2))+(c.desv||0);   // desv: desvio lateral (passar por carro estacionado)
  return { x:a[0]+dx*t-uz*off, z:a[1]+dz*t+ux*off, ux, uz, L };
}

function colocar(c, px, pz){
  // escolhe um trecho de rua a uma distância boa do jogador
  const ok=ruas.filter(r=>TIPOS_OK.has(r.tipo)&&r.pts.length>1&&(!c.so||c.so.has(r.tipo)));
  if(!ok.length){ c.obj.visible=false; c.r=null; return false; }
  for(let t=0;t<40;t++){
    const r=ok[Math.random()*ok.length|0], i=Math.random()*(r.pts.length-1)|0, p=r.pts[i], d=Math.hypot(p[0]-px,p[1]-pz);
    if(d<RAIO_NASCE[0]||d>RAIO_NASCE[1]) continue;
    let dir=Math.random()<0.5?1:-1; if(!pode(r,dir)) dir=-dir;
    c.r=r; c.dir=dir; c.i=dir===1?i:i+1; c.s=0; c.v=c.vAlvo=0; c.obj.visible=true; c.quebrado=0; c.forte=false; return true;
  }
  c.obj.visible=false; c.r=null; return false;
}

// chegou no fim do trecho: segue na mesma rua ou vira em outra que passa pelo mesmo nó
function proximo(c){
  const j=c.i+c.dir;
  if(j+c.dir>=0 && j+c.dir<c.r.pts.length && Math.random()<0.75){ c.i=j; return; }
  const op=[];
  for(const {r,i} of nos.get(chave(c.r.pts[j]))||[]){
    if(r===c.r&&i===j){ if(j+c.dir>=0&&j+c.dir<r.pts.length) op.push({r,i,dir:c.dir}); continue; }
    if(c.so&&!c.so.has(r.tipo)) continue;                    // carreta não entra na cidade
    for(const dir of [1,-1]) if(i+dir>=0&&i+dir<r.pts.length&&pode(r,dir)) op.push({r,i,dir});
  }
  if(op.length){ const o=op[Math.random()*op.length|0]; c.r=o.r; c.i=o.i; c.dir=o.dir; return; }
  if(pode(c.r,-c.dir)){ c.i=j; c.dir=-c.dir; return; }   // sem saída: meia-volta
  c.r=null;                                                  // mão única sem saída: some e renasce
}

export async function iniciarTransito(px,pz){
  montarGrafo();
  const arquivos=[...new Set(MODELOS.flatMap(m=>m.partes.map(p=>p.arq)))], cenas={};
  await Promise.all(arquivos.map(a=>new Promise(ok=>loader.load(`assets/veiculos/${a}.glb`, g=>{ cenas[a]=g.scene; ok(); }, undefined, e=>{ console.warn('veículo',a,e); ok(); }))));
  MODELOS.forEach((m,i)=>{
    if(!m.partes.every(p=>cenas[p.arq])) return;
    const grupo=new THREE.Group(); for(const p of m.partes){ const o=cenas[p.arq].clone(); o.position.z=p.z||0; grupo.add(o); }
    const box=new THREE.Box3().setFromObject(grupo), tam=box.getSize(new THREE.Vector3()), cz=(box.min.z+box.max.z)/2;
    for(const o of grupo.children) o.position.z-=cz;                                   // centro no meio do conjunto
    if(m.claro) grupo.traverse(o=>{ if(o.isMesh){ o.material=o.material.clone(); o.material.color.multiplyScalar(m.claro); } });
    rodasCarro(grupo);                                                               // pivôs das rodas (os clones já nascem com eles)
    moldes[i]={cena:grupo, meio:tam.z/2, larg:tam.x/2, m};
  });
  const sorteio=Object.keys(moldes).flatMap(i=>Array(moldes[i].m.peso).fill(i)); if(!sorteio.length) return;
  const civis=Object.keys(moldes).filter(i=>!moldes[i].m.policia), dePolicia=a=>Object.keys(moldes).find(i=>moldes[i].m.partes[0].arq===a);
  // passo sem divisor comum com o tamanho da lista: percorre todos os modelos antes de repetir
  const mdc=(a,b)=>b?mdc(b,a%b):a; let passo=7; while(mdc(passo,sorteio.length)!==1) passo++;
  for(let k=0;k<QTD;k++){
    const kc=k-PATRULHA.length, pol=k<PATRULHA.length?dePolicia(PATRULHA[k]):null;
    const md=moldes[pol??(kc<civis.length?civis[kc]:sorteio[(kc*passo+3)%sorteio.length])], obj=md.cena.clone(); obj.rotation.order='YXZ'; // patrulha, um de cada civil, depois pelo peso
    const tinta=TINTAS[k%TINTAS.length];
    if(md.m.tinta&&tinta!==0xffffff) obj.traverse(o=>{ if(o.isMesh){ o.material=o.material.clone(); o.material.color.setHex(tinta); } });
    scene.add(obj);
    const c={obj, r:null, i:0, dir:1, s:0, v:0, vAlvo:0, vCruz:11+Math.random()*6, meio:md.meio, larg:md.larg, so:md.m.so, arq:md.m.partes[0].arq, policia:!!md.m.policia};
    if(md.m.policia){ c.vCruz=10+Math.random()*3; const b=new THREE.Box3().setFromObject(obj);   // giroflex no teto (pisca no atualizarTransito)
      c.giro=[0xff2a2a,0x2a5bff].map((cor,i)=>{ const m=new THREE.Mesh(new THREE.BoxGeometry(0.42,0.15,0.28),new THREE.MeshBasicMaterial({color:cor})); m.position.set(i?0.3:-0.3,b.max.y+0.05,0.15); obj.add(m); return m; }); }
    c.rodas=rodasCarro(obj);
    if(!md.m.so) c.freioLuz=luzFreio(obj);                     // carreta/cavalo mecânico: conjunto em peças, fica sem
    colocar(c,px,pz); carros.push(c);
  }
}

// buzina do jogador (28/11): main.js preenche quando o H está apertado. Quem está até 35 m na frente
// encosta para a direita e acelera um pouco por 3 s, abrindo passagem.
export let aoBuzinarTransito=null; export const quandoTransitoBuzinar=f=>{ aoBuzinarTransito=f; };
export const buzinaJogador={ ativa:false, x:0, z:0, h:0 };
// outros: [[x,z,rf,rl]] obstáculos que o carro respeita (jogador, veículos estacionados); também desvia dos outros carros
export function atualizarTransito(dt, px, pz, outros){
  const limite=Math.max(PATRULHA.length,Math.round(QTD*fatorCarros(horaJogo())));        // menos carro de madrugada (a patrulha fica)
  { const t=performance.now()/1000, f=Math.floor(t*4)%2; for(const c of carros) if(c.giro){ c.giro[0].visible=f===0||Math.floor(t*8)%4===1; c.giro[1].visible=f===1||Math.floor(t*8)%4===3; } }
  for(const [k,c] of carros.entries()){
    if(!c.r || Math.hypot(c.obj.position.x-px,c.obj.position.z-pz)>RAIO_SOME){
      if(k>=limite){ c.r=null; c.obj.visible=false; continue; }   // sobra: só volta quando a hora pedir
      colocar(c,px,pz); if(!c.r) continue; }
    let P=pose(c);
    if(c.quebrado){                                          // batido pelo jogador: parado soltando fumaça (some quando ficar longe)
      c.quebrado=Math.max(0.001,c.quebrado-dt); c.v=0; c.acum=(c.acum||0)+dt*(c.quebrado>20?14:6);
      const fx=-Math.sin(c.obj.rotation.y), fz=-Math.cos(c.obj.rotation.y);
      while(c.acum>=1){ c.acum-=1; const x=c.obj.position.x+fx*c.meio*0.75, z=c.obj.position.z+fz*c.meio*0.75;
        if(c.forte&&Math.random()<0.35) fogo(x,1.1,z,0.9); else fumaca(x,1.3,z,c.forte?0.8:0.3); }
      continue; }
    if(c.briga>0){ c.v=0; c.freioLuz?.(true); continue; }   // briga de trânsito (brigas.js): carro parado no meio da rua, motorista lá fora
    if(c.distraido>0) c.distraido-=dt;                         // motorista no celular (brigas.js): não freia para carro nem moto
    // tem algo até 9 m à frente, na mesma faixa?
    let livre=true, querDesv=0;
    if(buzinaJogador.ativa){ const fx=-Math.sin(buzinaJogador.h), fz=-Math.cos(buzinaJogador.h), dx=P.x-buzinaJogador.x, dz=P.z-buzinaJogador.z,
        f=dx*fx+dz*fz, l=Math.abs(-dx*fz+dz*fx);
      if(f>2&&f<35&&l<4) c.abrindo=3; }
    if(c.abrindo>0){ c.abrindo-=dt; if(!c.r.mao) querDesv=Math.min(1.3,Math.max(0,c.r.w/2-Math.min(c.r.w/4,2.2)-c.larg-0.3)); }   // encosta no meio-fio
    // rf = meia-largura na frente/trás, rl = meia-largura de lado
    const freada=6+c.v*c.v/16;                                // mais rápido = olha mais longe para frear a tempo
    const testar=(x,z,rf,rl)=>{ const dx=x-P.x, dz=z-P.z, f=dx*P.ux+dz*P.uz, l=Math.abs(-dx*P.uz+dz*P.ux); if(f>0&&f<freada+rf&&l<1.3+rl) livre=false; };
    // 21/11: veículo ESTACIONADO na beira (o[4]=1) não trava a rua: o carro desvia para o meio e passa (estilo GTA)
    const desviar=(x,z,rf,rl)=>{ const dx=x-P.x, dz=z-P.z, f=dx*P.ux+dz*P.uz, ls=-dx*P.uz+dz*P.ux+(c.desv||0);
      if(f<-(rf+c.meio)||f>freada+8+rf) return true;                 // longe (atrás ou muito à frente)
      const lado=c.r.mao&&ls<0?-1:1, folga=rl+c.larg+0.3-lado*ls;    // quanto falta para passar raspando
      if(folga<=0) return true; if(folga>1.7||(!c.r.mao&&ls<0)) return false;   // não cabe (ou está na contramão): para
      if(Math.abs(querDesv)<folga) querDesv=-lado*folga; return true; };
    const alto=altoNaRua(c.r,P.x,P.z);                         // na BR alta (trincheira): ignora o que está embaixo e vice-versa
    for(const o of outros) if(!!o[5]===alto&&!(c.distraido>0&&o[6])&&!(o[4]&&desviar(o[0],o[1],o[2],o[3]))) testar(o[0],o[1],o[2],o[3]);   // o[6]: moto de bonde
    c.desv=(c.desv||0)+Math.max(-2*dt,Math.min(2*dt,querDesv-(c.desv||0)));
    if(!(c.distraido>0)) for(const d of carros) if(d!==c&&d.r&&d.obj.visible&&altoNaRua(d.r,d.obj.position.x,d.obj.position.z)===alto) testar(d.obj.position.x,d.obj.position.z,d.meio+c.meio-2.2,d.larg);
    const lim=(c.r.tipo.startsWith('motorway')?Math.max(c.vCruz,24):c.vCruz)*(c.abrindo>0?1.3:1)*(c.distraido>0?1.5:1);   // distraído: pé no fundo
    const lomb=lombadas.some(o=>{ const dx=o.x-P.x, dz=o.z-P.z, f=dx*P.ux+dz*P.uz; return f>-2&&f<16&&Math.abs(-dx*P.uz+dz*P.ux)<4; });
    c.vAlvo=livre?(lomb?Math.min(lim,3.5):lim):0;   // reduz antes do quebra-mola
    // preso há mais de 6 s (veículo estacionado na faixa, rua travada): longe do jogador some e
    // renasce em outro lugar; perto, espera (antes dava meia-volta pulando de faixa e podia cair
    // em cima do veículo do jogador)
    c.preso = c.v<0.3&&!livre ? (c.preso||0)+dt : 0;
    if(c.preso>6&&Math.hypot(P.x-px,P.z-pz)>45){ c.preso=0; c.r=null; continue; }
    if(c.bravo>0){ c.bravo-=dt; c.vAlvo=0; if(c.bravo>1.2&&!c.buzinou){ c.buzinou=true; aoBuzinarTransito?.(P.x,P.z); } }   // levou encostão: para, buzina e segue
    c.freioLuz?.(c.vAlvo<c.v-0.4||(c.v<0.3&&c.vAlvo<0.3));
    c.v += Math.sign(c.vAlvo-c.v)*Math.min(Math.abs(c.vAlvo-c.v), (c.vAlvo<c.v?9:3)*dt);
    const antes={r:c.r,i:c.i,dir:c.dir,s:c.s};
    c.s += c.v*dt;
    let guard=0;
    while(c.r && c.s>=P.L && guard++<8){ c.s-=P.L; proximo(c); if(c.r) P=pose(c); }
    if(!c.r) continue;
    P=pose(c);
    // trava final: o passo não pode terminar em cima de ninguém (curva, troca de rua, faixa)
    const ocupado=outros.some(o=>!!o[5]!==alto?false:o[4]?(Math.abs((o[0]-P.x)*P.ux+(o[1]-P.z)*P.uz)<o[2]+c.meio-0.3&&Math.abs(-(o[0]-P.x)*P.uz+(o[1]-P.z)*P.ux)<o[3]+c.larg-0.1)
                                      :Math.hypot(o[0]-P.x,o[1]-P.z)<Math.max(o[2],o[3])+c.meio-0.3) ||
      carros.some(d=>d!==c&&d.r&&d.obj.visible&&Math.hypot(d.obj.position.x-P.x,d.obj.position.z-P.z)<(c.meio+d.meio)*0.7&&Math.hypot(d.obj.position.x-c.obj.position.x,d.obj.position.z-c.obj.position.z)>=Math.hypot(d.obj.position.x-P.x,d.obj.position.z-P.z));
    if(ocupado){ Object.assign(c,antes); c.v=0; P=pose(c); }
    { const br=c.r.tipo.startsWith('motorway'), m=c.meio*0.8, h=br?perfil(P.x,P.z):0;     // BR em aterro perto das trincheiras: sobe e inclina na rampa
      c.obj.position.set(P.x,alturaLombada(P.x,P.z)+h,P.z); c.obj.rotation.order='YXZ';
      c.obj.rotation.x=br&&h>0?Math.atan2(perfil(P.x+P.ux*m,P.z+P.uz*m)-perfil(P.x-P.ux*m,P.z-P.uz*m),2*m):0; }
    // vira suave (os modelos olham para -Z)
    const alvo=Math.atan2(-P.ux,-P.uz); let d=alvo-c.obj.rotation.y; d=Math.atan2(Math.sin(d),Math.cos(d));
    c.obj.rotation.y += d*Math.min(1,dt*6);
    girarRodasCarro(c.rodas, c.v, dt, d*1.5);                                       // rodas recortadas (rodas.js): giram e esterçam na curva
  }
}

// o jogador bateu num carro do trânsito: o mais perto do ponto quebra (forte = pega fogo)
export function baterNoCarro(x,z,impacto){
  let alvo=null, md=9; for(const c of carros){ if(!c.r||!c.obj.visible) continue; const d=Math.hypot(c.obj.position.x-x,c.obj.position.z-z); if(d<md){ md=d; alvo=c; } }
  if(!alvo) return null;
  if(impacto<9){ alvo.bravo=3; alvo.buzinou=false; alvo.v=0; return null; }   // encostão (até ~32 km/h): só fica bravo, buzina e segue
  alvo.quebrado=40; alvo.forte=alvo.forte||impacto>14; alvo.v=0;
  return alvo;
}

// brigas.js: o motorista "pega o celular" por seg segundos (não freia para carro nem moto) · c.briga>0 segura o carro parado
export function distrair(c, seg=12){ c.distraido=seg; }

// para o minimapa e para a colisão do veículo do jogador
export function posicoesTransito(){ return carros.filter(c=>c.r&&c.obj.visible).map(c=>[c.obj.position.x,c.obj.position.z,c.obj.rotation.y,c.meio,c.larg,altoNaRua(c.r,c.obj.position.x,c.obj.position.z)?1:0]); }   // 6º: na BR alta

// E perto de um carro da rua: o carro mais perto ao alcance (andando devagar ou parado), para o jogador pegar
export function carroDaRuaPerto(x,z){
  let m=null, md=1e9;
  for(const c of carros){ if(!c.r||!c.obj.visible||c.quebrado||c.v>8) continue;
    const d=Math.hypot(c.obj.position.x-x,c.obj.position.z-z)-Math.max(c.meio,c.larg); if(d<md){ md=d; m=c; } }
  return md<2.4?m:null;
}
// tira o carro da fila do trânsito e entrega uma cópia dele (o lugar dele na fila renasce longe)
// garagem.js: um carro igual ao do trânsito (só os de uma peça) para recolocar o que ficou guardado.
// so=true só diz se dá (sem clonar).
export function moldeDoTransito(arq, so=false){
  const md=Object.values(moldes).find(md=>md.m.partes.length===1&&md.m.partes[0].arq===arq); if(!md) return null; if(so) return true;
  const obj=md.cena.clone(); obj.rotation.order='YXZ'; return obj;
}
export function tirarDoTransito(c){
  const obj=c.obj.clone(); obj.children.filter(o=>o.isSprite).forEach(o=>obj.remove(o));   // luz de freio: o veículo dirigível cria a dele
  const r={ obj, arq:c.arq, policia:c.policia, x:c.obj.position.x, z:c.obj.position.z, h:c.obj.rotation.y };
  if(c.giro) obj.children.filter(o=>o.isMesh&&o.geometry.type==='BoxGeometry'&&o.material.isMeshBasicMaterial).forEach(o=>o.visible=true);
  c.r=null; c.obj.visible=false; c.v=0; return r;
}
