// Segredos de Matelândia (03/12, pedido do Maicon): 7 easter eggs escondidos em 7 lugares da cidade.
// Só os moradores sabem onde estão — nenhum mapa, placa ou manual conta:
//  · cada morador (21) guarda o segredo de UM dos 7 lugares (3 moradores por segredo);
//  · na PRIMEIRA conversa (amizade 0→1) ele solta uma dica vaga (charada);
//  · com amizade ❤❤❤ ou mais, ele conta o lugar exato — mas só em troca de um FAVOR (conversa.js);
//  · feito o favor, o lugar vai pro GPS. Chegar perto pega o prêmio (dinheiro, força, carisma, energia…).
// Achar os 7 dá a conquista "Caçador de segredos" e um bônus. Tudo salvo no navegador (localStorage).
import * as THREE from 'three';
import { scene, $ } from './cena.js';
import { porLuz, luzExtra } from './ceu.js';
import { pontoLivre, bloqueado } from './mundo.js';
import { toXZ } from './geo.js';
import { trincheiras } from './aterro.js';
import { marcarDestino, gps, limparGPS } from './mapa.js';
import { ganhar as ganharM, fmt } from './terrenos.js';
import { ganhar as conquistar } from './conquistas.js';
import { vida } from './luta.js';
import { efeitoCorpo, somarForca } from './academia.js';
import { perdoar } from './policia.js';
import { somEntrega } from './som.js';

const CHAVE='matelandia3d.segredos', RAIO_PEGA=2.4, AMIZADE_CONTA=3, BONUS_TODOS=15000;

// quem: modelo do morador → dica (o que ele solta na primeira conversa)
const SEGREDOS=[
  { id:'matriz', nome:'Terço dourado da Matriz', ic:'📿', alvo:()=>[-610,156.5],
    lugar:'atrás da Igreja Matriz, nos fundos (do lado contrário da porta)',
    premio:'energia cheia e a polícia esquece o que você aprontou', dar:()=>{ vida.e=100; perdoar(); },
    quem:{ 'dona-maria':'Vou te contar uma coisa que só as vós sabem: tem um tesouro escondido onde a gente vai rezar. Onde exatamente… só conto pra neto de confiança.',
           'female-dress':'Minha Oma dizia: "quem chega na missa pelos fundos acha mais que sermão". Nunca entendi direito… ou entendi?',
           'male-shirt':'O padre me contou, faz tempo, de uma coisa dourada perto de onde o sino toca. Mais que isso, só pra amigo.' } },
  { id:'cemiterio', nome:'Moedas do vigia', ic:'🪙', alvo:()=>[-1227,478],                 // corredor entre as gavetas (conferido na tela)
    lugar:'no meio do Cemitério Municipal, entre os túmulos',
    premio:'M$ 4.000', dar:()=>ganharM(4000),
    quem:{ 'female-worker-24':'Varrendo, já achei de tudo. Mas tem um lugar onde todo mundo dorme pra sempre… e ali tem coisa brilhando no chão.',
           'male-suit-24':'Na ronda da madrugada eu vejo um brilho no lugar mais quieto da cidade. Não vou lá sozinho, não. Um dia te conto onde.',
           'female-alternative':'Minha música mais sombria fala de um tesouro no lugar mais silencioso de Matelândia. É baseada em fato real, sabia?' } },
  { id:'parque', nome:'Ninho dourado', ic:'🪺', alvo:()=>[-480,-80],
    lugar:'no mato do Parque Farroupilha, pro lado leste, longe da academia',
    premio:'+20 de força', dar:()=>somarForca(20),
    quem:{ 'female-tank-top':'Correndo no parque eu vi um passarinho dourado sumir no meio do mato. Onde? Isso é segredo de quem treina comigo.',
           'male-farmer-24':'Piá, no mato da cidade tem um ninho que não é de passarinho nenhum. Brilha igual ouro.',
           'male-beach-24':'Onde as árvores ficam fechadas, num parque da cidade, tem coisa escondida. Me contaram lá no clube.' } },
  { id:'trincheira', nome:'Encomenda perdida', ic:'📦', alvo:()=>trincheiras[0].C.slice(),
    lugar:'debaixo da BR-277, dentro da trincheira da Rua Assis Brasil',
    premio:'M$ 6.000', dar:()=>ganharM(6000),
    quem:{ 'male-casual-2-24':'Tem um lugar onde a cidade passa por BAIXO da estrada. Ali alguém esqueceu uma coisa valiosa.',
           'male-casual':'Um motoboy perdeu a encomenda mais cara da farmácia debaixo de uma ponte. Nunca acharam. Eu sei onde… mas é segredo.',
           'male-punk-24':'Mano, o melhor rolê de skate é embaixo da BR. E tem um segredo lá que ninguém conta.' } },
  { id:'campo', nome:'Bola de ouro do Aymoré', ic:'⚽', alvo:()=>[-1030,453.1],               // canto noroeste das linhas, dentro do alambrado (conferido na tela)
    lugar:'dentro do Campo do Aymoré, no canto do gramado onde fica a bandeirinha (lado noroeste, perto da Rua General Dutra)',
    premio:'+20 de carisma', dar:()=>efeitoCorpo({carisma:20}),
    quem:{ 'male-casual-hoodie-24':'Todo jogo tem um easter egg, mano. O nosso tem um num campo de futebol. Qual campo? Aí já é pedir demais.',
           'male-worker-24':'Quando reformei um campo, deixei uma coisa escondida perto da bandeirinha de escanteio. Não conto qual… ainda.',
           'female-casual-2-24':'Charada de professora: onde tem quatro cantos, duas traves e vinte e dois jogadores, tem tesouro.' } },
  { id:'praca', nome:"Disco d'Os Pixelados", ic:'💿', alvo:()=>[-57.5,8],
    lugar:'na Praça Municipal, atrás da concha acústica do palco',
    premio:'M$ 2.500 e +10 de carisma', dar:()=>{ ganharM(2500); efeitoCorpo({carisma:10}); },
    quem:{ 'female-jeans':'Fotografei um brilho numa praça, perto de onde tem show. Ninguém mais viu. Só na minha foto.',
           'female-casual':'Fofoca quentinha: alguém escondeu uma coisa na praça do centro, pertinho do palco. Quem? Ah, isso só conto pra amiga.',
           'male-long-sleeve':'Achei no código da cidade um objeto escondido numa praça. Te mostro onde quando a gente for mais próximo.' } },
  { id:'vilapasa', nome:'Cofre esquecido', ic:'💰', alvo:()=>{ const [x,z]=toXZ(-25.2445,-53.9717); return [x+25,z+25]; },
    lugar:'na Vila Pasa, do outro lado da BR (de noite é território dos Tubarões — cuidado!)',
    premio:'M$ 10.000', dar:()=>ganharM(10000),
    quem:{ 'male-suit':'Num processo antigo, um herdeiro esqueceu um cofre num bairro do outro lado da BR. Ninguém nunca foi buscar.',
           'female-suit-24':'Tem um bairro do outro lado da BR, onde de noite ninguém anda, com um cofre esquecido. Comissão zero, juro.',
           'female-formal-24':'No banco tem registro de um cofre que nunca voltou. Último endereço: um bairro do outro lado da rodovia.' } },
];
export const TOTAL=SEGREDOS.length;

/* ───────── estado salvo ───────── */
const dados=(()=>{ try{ const d=JSON.parse(localStorage.getItem(CHAVE)); if(d&&d.achados) return d; }catch(e){} return { dicas:{}, revelados:{}, achados:{} }; })();
const salvar=()=>{ try{ localStorage.setItem(CHAVE,JSON.stringify(dados)); }catch(e){} };
let tAviso=0;
function avisar(t,ms=6000){ const a=$('aviso'); if(!a) return; a.textContent=t; a.style.opacity=1; clearTimeout(tAviso); tAviso=setTimeout(()=>a.style.opacity=0,ms); }
const achados=()=>Object.keys(dados.achados).length;

/* ───────── perguntas dos moradores (moradores.js / conversa.js) ───────── */
const doMorador=id=>SEGREDOS.find(s=>s.quem[id]);
// estado do segredo que este morador guarda: null (não guarda) ou { nome, dica, lugar, revelado, achado }
export function segredoDe(id){
  const s=doMorador(id); if(!s) return null;
  return { id:s.id, nome:s.nome, ic:s.ic, dica:s.quem[id], lugar:s.lugar, premio:s.premio, revelado:!!dados.revelados[s.id], achado:!!dados.achados[s.id] };
}
export const AMIZADE_SEGREDO=AMIZADE_CONTA;
// primeira conversa: devolve a dica (e anota que o jogador já ouviu)
export function dicaPrimeira(id){ const s=doMorador(id); if(!s||dados.achados[s.id]) return null; dados.dicas[id]=Date.now(); salvar(); return s.quem[id]; }
// o morador contou (favor feito): marca no GPS
export function revelarSegredo(sid, quem, jog){
  const s=SEGREDOS.find(q=>q.id===sid); if(!s) return;
  dados.revelados[sid]=Date.now(); salvar(); montar();
  const [x,z]=posicao(s);
  if(!dados.achados[sid]) marcarDestino(x,z,`Segredo: ${s.nome}`,jog?.x??x,jog?.z??z);
  avisar(`🥚 ${quem} te contou o segredo: ${s.ic} ${s.nome} fica ${s.lugar}. Marcado no GPS!`,9000);
}
export function marcarDeNovo(sid, jog){ const s=SEGREDOS.find(q=>q.id===sid); if(!s||dados.achados[sid]) return; const [x,z]=posicao(s); marcarDestino(x,z,`Segredo: ${s.nome}`,jog?.x??x,jog?.z??z); }
export const resumoSegredos=()=>({ achados:achados(), total:TOTAL, revelados:Object.keys(dados.revelados).length });

/* ───────── os objetos na cidade ───────── */
const pos={};                                   // id → [x,z] (livre de prédio, calculado uma vez)
function posicao(s){ if(!pos[s.id]){ const [x,z]=s.alvo(); pos[s.id]=s.id==='trincheira'?[x,z]:pontoLivre(x,z); } return pos[s.id]; }
const objs={};                                  // id → { g, luz, tirarLuz }
let montado=false, tempo=0;
const geoOvo=new THREE.SphereGeometry(0.26,18,14); geoOvo.scale(1,1.32,1);
const geoBrilho=new THREE.SphereGeometry(0.55,12,10);
const matOvo=new THREE.MeshStandardMaterial({ color:0xf5c542, emissive:0x8a5a00, emissiveIntensity:0.6, metalness:0.85, roughness:0.25 });
const matBase=new THREE.MeshLambertMaterial({ color:0x6b4f2a });
function montar(){
  montado=true;
  for(const s of SEGREDOS){
    if(dados.achados[s.id]||objs[s.id]) continue;
    const [x,z]=posicao(s);
    const g=new THREE.Group(); g.position.set(x,0,z);
    const base=new THREE.Mesh(new THREE.CylinderGeometry(0.3,0.36,0.12,14),matBase); base.position.y=0.06;
    const ovo=new THREE.Mesh(geoOvo,matOvo); ovo.position.y=0.55; ovo.name='ovo';
    g.add(base,ovo); scene.add(g);
    const luz=new THREE.Group(); luz.position.set(x,0,z);
    const b=luzExtra(geoBrilho,{cor:0xffc94a,forca:0.9}); b.position.y=0.55; luz.add(b);
    const tirarLuz=porLuz(luz);
    objs[s.id]={ g, ovo, luz, b, tirarLuz };
  }
}
function tirar(id){ const o=objs[id]; if(!o) return; scene.remove(o.g); o.tirarLuz(); delete objs[id]; }

function pegar(s){
  dados.achados[s.id]=Date.now(); salvar(); tirar(s.id);
  if(gps.nome===`Segredo: ${s.nome}`) limparGPS();
  try{ s.dar(); }catch(e){ console.warn('segredo',e); }
  try{ somEntrega(true); }catch(e){}
  const n=achados();
  conquistar('segredo');
  if(n>=TOTAL){ ganharM(BONUS_TODOS); conquistar('cacador');
    avisar(`🏆 Você achou os ${TOTAL} segredos de Matelândia! Bônus de ${fmt(BONUS_TODOS)}. Os moradores vão falar de você por muito tempo.`,10000); }
  else avisar(`${s.ic} Segredo achado: ${s.nome}! Você ganhou ${s.premio}. (${n} de ${TOTAL} · os moradores sabem onde estão os outros)`,8000);
  dispatchEvent(new CustomEvent('matelandia:segredo',{detail:{id:s.id,n}}));
}

// a cada quadro (moradores.js → atualizarMoradores)
export function atualizarSegredos(dt, jog){
  if(!montado) montar();
  tempo+=dt;
  for(const s of SEGREDOS){ const o=objs[s.id]; if(!o) continue;
    const d=Math.hypot(jog.x-o.g.position.x,jog.z-o.g.position.z);
    // colisões que entram depois da montagem (túmulos, casas): na primeira vez que o jogador chega perto, confere o lugar
    if(d<120&&!o.conferido){ o.conferido=true; const [x,z]=[o.g.position.x,o.g.position.z];
      if(s.id!=='trincheira'&&bloqueado(x,z)){ const [nx,nz]=pontoLivre(x,z); pos[s.id]=[nx,nz]; o.g.position.set(nx,0,nz); o.luz.position.set(nx,0,nz);
        if(gps.nome===`Segredo: ${s.nome}`&&gps.destino) gps.destino=[nx,nz]; } }
    if(d<90){ o.ovo.rotation.y=tempo*1.6; o.ovo.position.y=0.55+Math.sin(tempo*2.2)*0.08; o.b.position.y=o.ovo.position.y; }
    if(d<RAIO_PEGA) pegar(s);
  }
}

// para testes (tools/teste/segredos.mjs)
export const _testeSegredos={ dados, SEGREDOS, posicao, objs, pegar, salvar, montar };
