// Pedestres: personagens da Quaternius (CC0, assets/pessoas, preparados por tools/otimizar-pessoa.mjs).
// Andam pelas calçadas seguindo as ruas do OSM; na esquina viram, atravessam ou voltam; param na
// frente das lojas olhando a vitrine; nas praças ficam em grupinhos conversando. Fogem do carro
// que vem rápido e acenam para o jogador a pé. Só existem perto da câmera (somem longe e renascem).
import * as THREE from 'three';
import { porModo } from './config.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { clone as clonarEsqueleto } from 'three/addons/utils/SkeletonUtils.js';
import { scene } from './cena.js';
import { toXZ } from './geo.js';
import { ruas } from './cidade.js';
import { bloqueado } from './mundo.js';
import { horaJogo, fatorPessoas, posteEm } from './ceu.js';
import { sortearPersona } from './personas.js';
import { ehComercio } from './comercio.js';
import { grupoDe, movimento, peso, nomeGrupo, perfil, PRACA, saudacao, FALA_LUGAR } from './rotina.js';
import { abrirMorador, atualizarMoradores, abrirCulto } from './moradores.js';
import { comentarioRapido } from './conversa.js';
import { multGolpe, elogio } from './academia.js';
import { ALCANCE, naMira } from './tiro.js';
import { iniciarCaes, atualizarCaes } from './caes.js';
import { iniciarAnimais, atualizarAnimais } from './animais.js';
import { iniciarSocorro, chamarSocorro, atualizarSocorro } from './socorro.js';
import { iniciarEscola, atualizarEscola } from './escola.js';
import { iniciarProfessor, atualizarProfessor, professorPerto, interagirProfessor } from './professor.js';
import { iniciarFluxos, atualizarFluxos } from './fluxos.js';
import { arvores } from './marcos.js';
import { atualizarEngracadas } from './engracadas.js';

export const PESSOAS = ['male-casual','female-casual','male-shirt','female-dress','male-long-sleeve','female-tank-top','male-suit','female-alternative',
  'male-casual-2-24','female-casual-2-24','male-worker-24','female-worker-24','male-farmer-24','female-formal-24','male-casual-hoodie-24','female-suit-24','male-beach-24','male-suit-24','male-punk-24','female-jeans','dona-maria'];
// quem anda diferente do resto (feitos por IA + Mixamo): vel = fator da velocidade, passo = quanto acelerar o clipe 'andar'
// para o pé não patinar (Dona Maria: caminhada curtinha do Mixamo, ~0,25 m/s no clipe original)
const RITMO = { 'dona-maria': { vel:0.4, passo:4.3 } };
const ritmo = p=>RITMO[p.modelo?.nome]||{vel:1,passo:1};
const COM_CALCADA = new Set(['primary','secondary','tertiary','residential','unclassified','living_street','primary_link','secondary_link','tertiary_link']);
const QTD = porModo(34,14), RAIO_NASCE = [25, 140], RAIO_SOME = 190, RAIO_ANIMA = porModo(90,45);   // leve (celular): menos gente, animação só de perto
// praças (centro e raio aproximados, em metros locais): grupinhos conversando
const PRACAS = [ {c:[-55,-34], r:22}, {c:[-585,158], r:28} ];

const loader = new GLTFLoader(); loader.setMeshoptDecoder(MeshoptDecoder);
const moldes = [];            // {cena, anims:{nome:clip}, altura}
const gente = [];             // pessoas vivas
let lojas = [], centros = [], vias = [], nos = null, pontos = [];   // pontos: lugares reais com a calçada da frente (rotina)
const chave = p=>Math.round(p[0]*10)+'_'+Math.round(p[1]*10);
const sorte = ()=>Math.random();

export function carregarModelo(nome){
  return new Promise(ok=>loader.load(`assets/pessoas/${nome}.glb`, g=>{
    g.scene.updateMatrixWorld(true);
    const box=new THREE.Box3().setFromObject(g.scene, true);   // true: mede com o esqueleto aplicado (a malha crua vem em outra escala)
    const anims={}; for(const a of g.animations) anims[a.name]=a;
    ok({nome, cena:g.scene, anims, altura:box.max.y-box.min.y||1.8, base:box.min.y});
  }, undefined, ()=>ok(null)));
}

function montarCaminhos(){
  vias = ruas.filter(r=>!r.pe&&COM_CALCADA.has(r.tipo)&&r.pts.length>1);
  nos = new Map();
  for(const r of vias) r.pts.forEach((p,i)=>{ const k=chave(p); if(!nos.has(k)) nos.set(k,[]); nos.get(k).push({r,i}); });
}

// ponto na calçada: eixo da rua + deslocamento para o lado escolhido (meio da calçada)
function naCalcada(p){
  const a=p.r.pts[p.i], b=p.r.pts[p.i+p.dir], dx=b[0]-a[0], dz=b[1]-a[1], L=Math.hypot(dx,dz)||1e-6, t=Math.min(1,p.s/L);
  const ux=dx/L, uz=dz/L, off=p.lado*(p.r.w/2+0.3+1.3);
  return { x:a[0]+dx*t-uz*off, z:a[1]+dz*t+ux*off, ux, uz, L };
}

function vestir(p, m){
  const obj=clonarEsqueleto(m.cena), alt=1.58+Math.random()*0.3, e=alt/m.altura;
  obj.scale.multiplyScalar(e); p.pe=-m.base*e;   // pés no chão
  p.persona=sortearPersona(); p.panfleto=false;   // jeito do bot (personas.js)
  obj.rotation.order='YXZ'; p.y=0; p.queda=0;      // YXZ: deita para trás no próprio eixo obj.traverse(o=>{ if(o.isMesh){ o.frustumCulled=false; } });
  scene.add(obj);
  p.obj=obj; p.mixer=new THREE.AnimationMixer(obj); p.acoes={}; p.atual=null; p.modelo=m;
  for(const [n,c] of Object.entries(m.anims)) p.acoes[n]=p.mixer.clipAction(c);
  congelar(p);   // já nasce na pose 'parado': longe do jogador a animação não roda, e os modelos Mixamo ficariam em pose T
}
function animar(p, nome, vel=1){
  const a=p.acoes[nome]||p.acoes.parado; if(!a) return;
  a.timeScale=vel;
  if(a===p.atual) return;
  if(p.atual) p.atual.fadeOut(0.3);
  a.reset().fadeIn(0.3).play(); p.atual=a;
}

// lugar para nascer: sorteio pelo movimento da hora (ao quadrado: o horário de pico pesa bem mais),
// dentro do anel de nascimento e sem lotar a porta
function escolherLugar(px,pz,h){
  let soma=0; const cand=[];
  for(const l of pontos){ const d=Math.hypot(l.sx-px,l.sz-pz); if(d<RAIO_NASCE[0]||d>RAIO_NASCE[1]) continue;
    const w=movimento(l,h)**2*peso(l); if(w<0.01) continue;
    if(gente.filter(o=>o.lugar===l&&o.obj).length>=2+peso(l)*2) continue;
    cand.push([l,w]); soma+=w; }
  if(soma<0.05) return null;
  let r=sorte()*soma; for(const [l,w] of cand){ r-=w; if(r<=0) return l; } return null;
}
// liga cada lugar ao trecho de rua mais perto (calçada da frente, lado e direção da rua)
function prenderLugares(lugares){
  pontos=[]; let id=0;
  for(const l of lugares){ const [x,z]=toXZ(l.lat,l.lon); let melhor=null, md=30;
    for(const r of vias){ if(r.mao) continue;
      for(let i=0;i<r.pts.length-1;i++){ const a=r.pts[i], b=r.pts[i+1], dx=b[0]-a[0], dz=b[1]-a[1], L2=dx*dx+dz*dz||1e-6;
        if(Math.min(a[0],b[0])-md>x||Math.max(a[0],b[0])+md<x||Math.min(a[1],b[1])-md>z||Math.max(a[1],b[1])+md<z) continue;
        const t=Math.max(0,Math.min(1,((x-a[0])*dx+(z-a[1])*dz)/L2)), qx=a[0]+dx*t, qz=a[1]+dz*t, d=Math.hypot(x-qx,z-qz);
        if(d<md){ md=d; melhor={r,i,t0:t,qx,qz,dx,dz}; } } }
    if(!melhor) continue;
    const {r,i,t0,qx,qz,dx,dz}=melhor, L=Math.hypot(dx,dz)||1, ux=dx/L, uz=dz/L, lado=Math.sign(-uz*(x-qx)+ux*(z-qz))||1;
    const nx=-uz*lado, nz=ux*lado, off=r.w/2+0.3+1.3;
    pontos.push({id:id++, n:l.n, g:grupoDe(l), r, i, t0, lado, ux, uz, nx, nz, sx:qx+nx*off, sz:qz+nz*off});
  }
}

/* ───────── Culto do NPC (01/12, pedido do Maicon) ───────── */
// Algumas rodinhas são do Culto do NPC: cochicham sobre fugir do jogo; quando o jogador chega, disfarçam
// (falam do tempo, olham pro lado). Se ele insistir com T, negam, ficam nervosos e na 3ª vez contam
// tudo e pedem ajuda (moradores.js abrirCulto). Mais comuns de noite e na praça.
const cultos=new Map();   // id → { insistiu, disfarce (s até poder disfarçar de novo), cochicho, perto }
let cultoId=0;
const CULTO_COCHICHO=['…meia-noite, na Prefeitura…','…ele não pode desconfiar…','…o dia aqui dura 48 minutos, gente!','…quantas peças já temos?','…a cuca não tem código…','…do outro lado tem 24 horas…'];
const CULTO_ALERTA=['Shhh! Vem vindo alguém!','Disfarça, disfarça!','Psiu! Muda de assunto!'];
const CULTO_DISFARCE=['…e o tempo, hein? Vai chover.','Pois é, o preço do tomate!','Bonito o pôr do sol hoje, né?','Viu o jogo ontem? Que jogo! Digo… futebol.','Nada não, tá tudo normal aqui.','Ah, oi! A gente tava falando de… receita de cuca.'];
const CULTO_NEGA=['Culto? Que culto? Aqui é só conversa de vizinho.','Não tem nada aqui não, pode seguir.','Ihh, que pergunta estranha. Hehe.'];
const CULTO_NERVOSO=['(olha pros lados) Não insiste, por favor…','Você não devia estar perguntando isso…','Fala baixo! … Quer dizer, falar o quê? Não tem nada!'];
function entrarCulto(p,h,praca=false){
  const noite=h>=19||h<5;
  const viz=gente.find(o=>o!==p&&o.obj&&o.culto&&o.modo==='conversa'&&Math.hypot(o.x-p.x,o.z-p.z)<8);
  if(viz){ p.culto=viz.culto; p.t=Math.max(p.t,viz.t); return; }
  if(sorte()<(noite?0.3:0.1)*(praca?1.5:1)){ p.culto=++cultoId; cultos.set(p.culto,{ insistiu:0, disfarce:0, cochicho:2+sorte()*4, perto:false }); p.t+=20; }
}
// a cada quadro, para quem está em rodinha do culto
function vidaCulto(p, dJog, jog, dt){
  const c=cultos.get(p.culto); if(!c) return;
  const membros=gente.filter(o=>o.obj&&o.culto===p.culto&&(o.modo==='conversa'||o.modo==='papo'));
  if(membros[0]!==p) return;                                         // o primeiro da rodinha cuida do grupo
  c.disfarce-=dt; c.cochicho-=dt;
  const perto=dJog<9&&!jog.dirigindo;
  if(perto&&!c.perto){                                               // chegou: um avisa, outro disfarça, todo mundo olha pro lado
    falar(p,sorteia(CULTO_ALERTA),2);
    const o=membros[1]; if(o) setTimeout(()=>{ if(o.obj) falar(o,sorteia(CULTO_DISFARCE),3); },1400);
    for(const o of membros) if(o.modo==='conversa') o.rumo+=Math.PI*(0.5+sorte()*0.5);
    c.disfarce=7;
  } else if(perto&&c.disfarce<=0){ falar(sorteia(membros),sorteia(CULTO_DISFARCE),3); c.disfarce=7+sorte()*5; }
  else if(!perto&&dJog<30&&c.cochicho<=0){ falar(sorteia(membros),sorteia(CULTO_COCHICHO),2.5); c.cochicho=6+sorte()*6; }   // de longe dá pra "ouvir" o cochicho
  c.perto=perto;
  if(!membros.length) cultos.delete(p.culto);
}
// T num integrante: nega, fica nervoso, e na 3ª conta tudo
function insistirCulto(p){
  const c=cultos.get(p.culto); if(!c) return false;
  for(const o of gente) if(o.culto===p.culto) o.t=Math.max(o.t||0,40);   // não some no meio da conversa
  c.insistiu++;
  if(c.insistiu===1){ falar(p,sorteia(CULTO_NEGA),3.5); return true; }
  if(c.insistiu===2){ falar(p,sorteia(CULTO_NERVOSO),3.5); return true; }
  return abrirCulto(p,falar);
}

// nasce numa calçada perto do jogador (mais gente onde há comércio) ou numa praça
function nascer(p, px, pz){
  if(p.obj){ scene.remove(p.obj); p.mixer.stopAllAction(); p.obj=null; }
  p.morto=false; p.ferido=false; p.grave=false; p.levado=false; p.solto=false; p.carregado=false; p.chamou=false; p.agradece=false;
  const m=moldes[(Math.random()*moldes.length)|0]; if(!m) return false;
  p.lugar=null; p.culto=null; const h=horaJogo();
  // lugar movimentado nesta hora (escola na saída, padaria cedo, bar à noite…): rodinha na porta ou saindo de dentro
  if(sorte()<0.5){ const l=escolherLugar(px,pz,h);
    if(l){ vestir(p,m); p.lugar=l;
      if(sorte()<0.55){ const a=(sorte()-0.5)*7, f=0.4+sorte()*0.9;
        p.modo='conversa'; p.x=l.sx+l.ux*a+l.nx*f; p.z=l.sz+l.uz*a+l.nz*f; p.rumo=sorte()*Math.PI*2; p.t=10+sorte()*25; p.r=null; entrarCulto(p,h); return true; }
      const Lseg=Math.hypot(l.r.pts[l.i+1][0]-l.r.pts[l.i][0],l.r.pts[l.i+1][1]-l.r.pts[l.i][1]), dir=sorte()<0.5?1:-1;
      Object.assign(p,{modo:'voltar', r:l.r, dir, i:dir===1?l.i:l.i+1, s:(dir===1?l.t0:1-l.t0)*Lseg, lado:l.lado, vel:(1.1+sorte()*0.5)*p.persona.vel*ritmo(p).vel, t:0, espera:0, visto:new Set(['L'+l.id])});
      p.x=l.sx+l.nx*2.4; p.z=l.sz+l.nz*2.4; p.rumo=Math.atan2(-l.nx,-l.nz); return true; } }
  // praça perto: grupinho (mais gente no fim da tarde)
  const pr=PRACAS.find(q=>Math.hypot(q.c[0]-px,q.c[1]-pz)<RAIO_NASCE[1]);
  if(pr&&sorte()<0.1+0.4*perfil(h,PRACA)&&gente.filter(o=>o.obj&&o.lugar?.praca).length<8){
    const a=sorte()*Math.PI*2, d=sorte()*pr.r, cx=pr.c[0]+Math.cos(a)*d, cz=pr.c[1]+Math.sin(a)*d;
    vestir(p,m); p.modo='conversa'; p.x=cx; p.z=cz; p.rumo=sorte()*Math.PI*2; p.t=8+sorte()*25; p.r=null; p.lugar={praca:true}; entrarCulto(p,h,true); return true;
  }
  for(let t=0;t<120;t++){
    const r=vias[(Math.random()*vias.length)|0], i=(Math.random()*(r.pts.length-1))|0, a=r.pts[i], b=r.pts[i+1], t0=Math.random();
    const q=[a[0]+(b[0]-a[0])*t0, a[1]+(b[1]-a[1])*t0], d=Math.hypot(q[0]-px,q[1]-pz);   // ponto no meio do trecho, não só no vértice
    if(d<RAIO_NASCE[0]||d>RAIO_NASCE[1]) continue;
    // rua sem comércio por perto aceita menos gente
    const comercio=centros.some(l=>Math.abs(l[0]-q[0])<60&&Math.abs(l[1]-q[1])<60);
    if(!comercio&&sorte()<0.55) continue;
    const dir=sorte()<0.5?1:-1;
    const Lseg=Math.hypot(b[0]-a[0],b[1]-a[1]);
    vestir(p,m); Object.assign(p,{modo:'andar', r, dir, i:dir===1?i:i+1, s:(dir===1?t0:1-t0)*Lseg, lado:sorte()<0.5?1:-1, vel:(1.1+sorte()*0.5)*p.persona.vel*ritmo(p).vel, t:0, espera:0, visto:new Set()}); ladoCerto(p);
    const c=naCalcada(p); p.x=c.x; p.z=c.z; p.rumo=Math.atan2(c.ux,c.uz); return true;
  }
  return false;
}

// rua de mão única (avenida de pista dupla): só a calçada de fora (direita de quem segue a mão);
// a de dentro dá no canteiro central
const ladoCerto=p=>{ if(p.r.mao) p.lado=p.dir*p.r.mao; };
// meia-volta no meio do trecho
function meiaVolta(p){ const L=naCalcada(p).L; p.i=p.i+p.dir; p.dir=-p.dir; p.s=Math.max(0,L-p.s); if(p.r.mao) ladoCerto(p); else p.lado=-p.lado; }
// ponto dentro de algum veículo (caixa girada com folga): [x,z,ry,meio,larg]
const emVeiculo=(x,z,vs,f=0.5)=>vs.some(([vx,vz,ry,meio,larg])=>{ const dx=x-vx, dz=z-vz; if(Math.abs(dx)>12||Math.abs(dz)>12) return false;
  const fx=-Math.sin(ry), fz=-Math.cos(ry); return Math.abs(dx*fx+dz*fz)<meio+f && Math.abs(-dx*fz+dz*fx)<larg+f; });

// fim do trecho: segue a rua, vira na esquina (pode atravessar) ou volta
function esquina(p){
  const j=p.i+p.dir;
  if(j+p.dir>=0&&j+p.dir<p.r.pts.length&&sorte()<0.8){ p.i=j; return; }
  const op=[];
  for(const {r,i} of nos.get(chave(p.r.pts[j]))||[]){ if(r===p.r) continue; for(const dir of [1,-1]) if(i+dir>=0&&i+dir<r.pts.length) op.push({r,i,dir}); }
  if(op.length&&sorte()<0.85){ const o=op[(sorte()*op.length)|0]; p.r=o.r; p.i=o.i; p.dir=o.dir; if(sorte()<0.3) p.lado=-p.lado; ladoCerto(p); return; }  // atravessa às vezes
  p.i=j; p.dir=-p.dir; p.lado=-p.lado; ladoCerto(p);                                                     // volta pela mesma calçada
}

export async function iniciarPedestres(lugares, px, pz){
  montarCaminhos();
  const validos=lugares.filter(l=>l.f==='osm'||(l.conf??0)>=0.5);
  centros = validos.map(l=>toXZ(l.lat,l.lon));                          // onde a cidade tem movimento (mais gente nasce perto)
  const publicos=validos.filter(l=>!ehComercio(l));                     // os comércios viraram terreno: vitrine e rotina só nos públicos
  lojas = publicos.map(l=>toXZ(l.lat,l.lon));
  prenderLugares(publicos);
  // carrega aos poucos: os 6 primeiros já povoam, o resto entra conforme chega
  // link de teste ?pessoa=dona-maria: a rua inteira só com esse modelo (para conferir um pedestre novo)
  const so=new URLSearchParams(location.search).get('pessoa');
  const fila=PESSOAS.includes(so)?[so]:[...PESSOAS].sort(()=>Math.random()-0.5);
  const primeiros=await Promise.all(fila.slice(0,6).map(carregarModelo)); moldes.push(...primeiros.filter(Boolean));
  (async()=>{ for(const n of fila.slice(6)){ const m=await carregarModelo(n); if(m) moldes.push(m); } })();
  for(let k=0;k<QTD;k++){ const p={}; nascer(p,px,pz); gente.push(p); }
  iniciarCaes(falar).catch(e=>console.warn('cachorros',e));   // cachorros nascem junto dos pedestres (caes.js)
  iniciarAnimais(falar).catch(e=>console.warn('gatos/cavalos',e));
  iniciarSocorro(falar, carregarModelo).catch(e=>console.warn('ambulância',e));
  iniciarEscola(falar, carregarModelo).catch(e=>console.warn('escola',e));
  iniciarProfessor(falar, carregarModelo).catch(e=>console.warn('professor',e));   // Prof. Gilsomar em volta do Colégio Euclides
  iniciarFluxos(falar, carregarModelo).catch(e=>console.warn('fluxos',e));        // missa na Matriz, fila do posto, rotina das casas         // alunos, ônibus e van do Colégio Euclides   // ambulância para atropelado (socorro.js)   // gatos na calçada e cavalos nos terrenos baldios (animais.js)
}

// passo com colisão (23/11): fugindo, voltando para a calçada ou arremessado pelo carro, o pedestre não
// atravessa parede, poste nem veículo — desliza num eixo ou para
function passo(p,dx,dz,veiculos){
  const livre=(x,z)=>!bloqueado(x,z)&&!posteEm(x,z)&&!emVeiculo(x,z,veiculos,0.15);
  const nx=p.x+dx, nz=p.z+dz;
  if(livre(nx,nz)){ p.x=nx; p.z=nz; return true; }
  if(livre(nx,p.z)){ p.x=nx; return true; }
  if(livre(p.x,nz)){ p.z=nz; return true; }
  return false;
}
// atropelado (25/11, pedido do Maicon): cai, fica deitado RETO no chão pedindo socorro e a ambulância
// vem (socorro.js). Acima de 18 km/h é grave: vai de maca para o hospital; abaixo, é atendido e levanta.
const GRAVE=5;
// deitado: para a animação na pose em pé (corpo reto) em vez de seguir andando/fazendo fade torto
function congelar(p){ p.mixer.stopAllAction(); const a=p.acoes.parado||Object.values(p.acoes)[0]; if(!a) return; a.reset().setEffectiveWeight(1).play(); p.atual=a; p.mixer.update(0); }
// a cabeça fica para trás (deita de costas): se ali tem parede, poste ou árvore, gira o corpo para um lado livre
const arvoreEm=(x,z)=>{ for(const a of arvores) if(Math.abs(a[0]-x)<1.2&&Math.abs(a[1]-z)<1.2&&Math.hypot(a[0]-x,a[1]-z)<0.6*(a[2]||1)) return true; return false; };
function ajeitar(p){
  const ok=r=>{ for(const k of [0.6,1.2,1.8]){ const x=p.x-Math.sin(r)*k, z=p.z-Math.cos(r)*k; if(bloqueado(x,z)||posteEm(x,z)||arvoreEm(x,z)) return false; } return true; };
  for(const d of [0,Math.PI/2,-Math.PI/2,Math.PI,Math.PI/4,-Math.PI/4]) if(ok(p.rumo+d)){ p.rumo+=d; return; }
}
const SOCORRO=['Socorro!','Fui atropelado!','Chama a ambulância!','Ai, minha perna…','Alguém me ajuda!'];
let veicAntes=null;   // posição do veículo do jogador no quadro anterior (batida varrida: PC lento não "pula" o pedestre)
// avisa quem quiser saber (a polícia) que alguém foi atropelado
let aoAtropelar=()=>{};
export function quandoAtropelar(f){ aoAtropelar=f; }

// jogador: {x,z, dirigindo, v (m/s), h, veic:{x,z,h,meio,larg,v}}; veiculos: [[x,z,ry,meio,larg]] (do jogador, estacionados e trânsito)
let ultVeic=[];   // veículos do último quadro (as cenas engraçadas andam com a mesma colisão)
// cenas engraçadas (engracadas.js): pedestre em modo 'cena' fica parado aqui e quem move é a cena
export const cenaPed={ gente, animar:(p,n,v)=>animar(p,n,v), andar:(p,dx,dz)=>passo(p,dx,dz,ultVeic),
  soltar(p,tipo,de){
    if(tipo==='tropeco'){ p.modo='caido'; p.t=2.2; p.queda=0; p.ferido=false; p.vx=Math.sin(p.rumo)*1.4; p.vz=Math.cos(p.rumo)*1.4; p.vy=1.6; congelar(p); return; }
    if(tipo==='fugir'&&de){ const ax=p.x-de.x, az=p.z-de.z, l=Math.hypot(ax,az)||1; p.modo='fugir'; p.fx=ax/l; p.fz=az/l; p.t=2.8; return; }
    p.modo=p.r?'voltar':'conversa'; p.t=p.r?0:15; } };
export function atualizarPedestres(dt, jog, veiculos=[]){
  const {x:px, z:pz}=jog; ultVeic=veiculos;
  const hora=horaJogo(), limite=Math.round(QTD*fatorPessoas(hora));       // de madrugada a rua esvazia
  atualizarCaes(dt, jog, gente, fatorPessoas(hora));
  atualizarAnimais(dt, jog, gente, fatorPessoas(hora));
  atualizarSocorro(dt, jog);
  atualizarFluxos(dt, jog);                                                // missas, posto de saúde e casas (fluxos.js)
  atualizarEscola(dt, jog);
  atualizarProfessor(dt, jog);                                             // Prof. Gilsomar: voltas na quadra do colégio + histórias                                                // horários de aula do Colégio Euclides                                               // ambulância para quem foi atropelado
  const VA=veicAntes; veicAntes=jog.veic?[jog.veic.x,jog.veic.z]:null;
  atualizarMoradores(dt, jog);                                             // conversa aberta + final na Prefeitura
  for(const [k,p] of gente.entries()){
    if(!p.obj||Math.hypot(p.x-px,p.z-pz)>RAIO_SOME){
      if(k>=limite){ if(p.obj){ scene.remove(p.obj); p.mixer.stopAllAction(); p.obj=null; } continue; }   // sobra: não renasce
      nascer(p,px,pz); if(!p.obj) continue; }
    const dJog=Math.hypot(p.x-px,p.z-pz);
    // atropelado: o veículo do jogador encostou nele andando
    const V=jog.veic;
    if(V&&Math.abs(V.v)>2.2&&p.modo!=='caido'&&p.modo!=='levantar'){
      const fx=-Math.sin(V.h), fz=-Math.cos(V.h);
      // confere também no meio do caminho desde o quadro anterior (moto rápida em PC lento andava 2 m por quadro)
      const A=VA&&Math.hypot(V.x-VA[0],V.z-VA[1])<8?VA:[V.x,V.z], n=Math.max(1,Math.ceil(Math.hypot(V.x-A[0],V.z-A[1])/0.4));
      let bateu=false, dx=0, dz=0;
      for(let s=1;s<=n&&!bateu;s++){ const cx=A[0]+(V.x-A[0])*s/n, cz=A[1]+(V.z-A[1])*s/n; dx=p.x-cx; dz=p.z-cz;
        bateu=Math.abs(dx*fx+dz*fz)<V.meio+0.35&&Math.abs(-dx*fz+dz*fx)<V.larg+0.4; }
      if(bateu){
        const sv=Math.sign(V.v), lado=Math.sign(-dx*fz+dz*fx)||1, k=Math.abs(V.v);
        p.modo='caido'; p.t=2.2; p.queda=0; p.ferido=true; p.grave=k>=GRAVE; p.chamou=false;
        p.vx=fx*sv*k*0.55-fz*lado*1.5; p.vz=fz*sv*k*0.55+fx*lado*1.5; p.vy=2+k*0.18;
        p.rumo=Math.atan2(-fx*sv,-fz*sv);                 // de frente para o carro: cai de costas
        congelar(p); aoAtropelar(p.x,p.z,k,p.grave);
      }
    }
    if(p.modo==='caido'){
      if(p.levado){ nascer(p,px,pz); if(!p.obj) continue; }                       // a ambulância levou para o hospital
      else if(!p.carregado){
        if(!passo(p,p.vx*dt,p.vz*dt,veiculos)){ p.vx*=-0.3; p.vz*=-0.3; }        // bateu na parede: não atravessa
        p.y+=p.vy*dt; p.vy-=9.8*dt;
        if(p.y<=0){ p.y=0; p.vy=0; p.vx*=Math.max(0,1-6*dt); p.vz*=Math.max(0,1-6*dt); }
      }
      p.queda=Math.min(1,p.queda+dt*3); p.t-=dt;
      if(p.ferido){                                                                // deitado esperando a ambulância
        if(p.t<=0&&!p.chamou){ p.chamou=true; p.vx=p.vz=0; ajeitar(p); chamarSocorro(p); p.grito=0.5; }
        if(p.chamou&&!p.carregado&&(p.grito-=dt)<=0){ falar(p,sorteia(SOCORRO),2.5); p.grito=5+Math.random()*4; }
        if(p.solto){ p.ferido=false; p.solto=false; p.modo='levantar'; }
      } else if(p.t<=0) p.modo='levantar';
    } else if(p.modo==='levantar'){
      p.queda=Math.max(0,p.queda-dt*1.5);
      if(p.queda===0){
        if(p.agradece){ p.agradece=false; p.modo=p.r?'voltar':'conversa'; p.t=6; falar(p,sorteia(['Obrigado! Já tô melhor.','Ufa, foi só o susto!','Valeu, pessoal da ambulância!']),3); }
        else { const ax=p.x-px, az=p.z-pz, l=Math.hypot(ax,az)||1; p.modo='fugir'; p.fx=ax/l; p.fz=az/l; p.t=2.5; } }
    }
    // carro vindo rápido perto: sai correndo para o lado de fora
    else if(jog.dirigindo&&Math.abs(jog.v)>3&&dJog<9&&p.modo!=='fugir'){
      const ax=p.x-px, az=p.z-pz, l=Math.hypot(ax,az)||1; p.modo='fugir'; p.fx=ax/l; p.fz=az/l; p.t=1.6; }
    if(p.modo==='fugir'){
      if(!passo(p,p.fx*4.5*dt,p.fz*4.5*dt,veiculos)){ const g=Math.PI/2*(sorte()<0.5?1:-1), c=Math.cos(g), s=Math.sin(g); [p.fx,p.fz]=[p.fx*c-p.fz*s,p.fx*s+p.fz*c]; }
      p.rumo=Math.atan2(p.fx,p.fz); animar(p,'correr'); p.t-=dt;
      if(p.t<=0) p.modo=p.r?'voltar':'conversa', p.t=p.r?0:6;
    } else if(p.modo==='voltar'){                       // volta para a calçada depois do susto
      const c=naCalcada(p), ax=c.x-p.x, az=c.z-p.z, l=Math.hypot(ax,az);
      if(l<0.3) p.modo='andar'; else { if(!passo(p,ax/l*1.4*dt,az/l*1.4*dt,veiculos)) p.modo='andar'; /* preso atrás de algo: volta direto para a calçada */ p.rumo=Math.atan2(ax,az); animar(p,'andar',ritmo(p).passo); }
    } else if(p.modo==='andar'){
      // jogador a pé bem na frente: para e acena
      const fx=Math.sin(p.rumo), fz=Math.cos(p.rumo), fr=(px-p.x)*fx+(pz-p.z)*fz;
      if(!jog.dirigindo&&dJog<2.2&&fr>0){ animar(p, p.acoes.acenar?'acenar':'parado'); p.rumo=Math.atan2(px-p.x,pz-p.z); }
      else {
        // veículo no caminho (atravessando a rua ou carro na calçada): espera; travado 3 s, volta
        const sv={r:p.r,i:p.i,dir:p.dir,s:p.s,lado:p.lado};
        p.s+=p.vel*dt; let c=naCalcada(p), g=0;
        while(p.s>=c.L&&g++<6){ p.s-=c.L; esquina(p); c=naCalcada(p); }
        const frente=[c.x+c.ux*0.9, c.z+c.uz*0.9];
        if(emVeiculo(c.x,c.z,veiculos)||emVeiculo(frente[0],frente[1],veiculos)){
          Object.assign(p,sv); c=naCalcada(p); animar(p,'parado'); p.espera+=dt;
          if(p.espera>3){ p.espera=0; meiaVolta(p); c=naCalcada(p); }
        } else p.espera=0;
        p.x=c.x; p.z=c.z;
        const alvo=Math.atan2(c.ux,c.uz); let d=alvo-p.rumo; d=Math.atan2(Math.sin(d),Math.cos(d)); p.rumo+=d*Math.min(1,dt*6);
        if(!p.espera) animar(p,'andar',p.vel/1.3*ritmo(p).passo);
        // loja do lado da calçada: às vezes para olhando a vitrine
        for(const l of lojas){ if(Math.abs(l[0]-p.x)>7||Math.abs(l[1]-p.z)>7) continue; const k=l[0]+'_'+l[1]; if(p.visto.has(k)) continue; p.visto.add(k);
          if(sorte()<p.persona.vitrine){ p.modo='vitrine'; p.t=3+sorte()*7; p.rumo=Math.atan2(l[0]-p.x,l[1]-p.z); } break; }
        // lugar movimentado nesta hora: às vezes entra (some lá dentro e renasce longe)
        if(p.modo==='andar') for(const l of pontos){ if(Math.abs(l.sx-p.x)>3.5||Math.abs(l.sz-p.z)>3.5) continue; const k='L'+l.id; if(p.visto.has(k)) continue; p.visto.add(k);
          if(sorte()<movimento(l,hora)*0.5*p.persona.entrar){ p.modo='entrar'; p.lugar=l; p.t=5; } break; }
      }
    } else if(p.modo==='entrar'){
      const l=p.lugar, tx=l.sx+l.nx*3.5, tz=l.sz+l.nz*3.5, ax=tx-p.x, az=tz-p.z, d=Math.hypot(ax,az), nx=p.x+ax/(d||1)*1.2*dt, nz=p.z+az/(d||1)*1.2*dt;
      p.t-=dt;
      if(d<0.4||p.t<=0||bloqueado(nx,nz)){ nascer(p,px,pz); if(!p.obj) continue; }   // chegou na porta: entrou
      else { p.x=nx; p.z=nz; p.rumo=Math.atan2(ax,az); animar(p,'andar',ritmo(p).passo); }
    } else if(p.modo==='vitrine'){
      animar(p, p.acoes.mexer&&p.t%4<1.5?'mexer':'parado'); p.t-=dt; if(p.t<=0) p.modo='andar';
    } else if(p.modo==='turma'){                         // avacalhou: a turma vai atrás e bate
      const ax=px-p.x, az=pz-p.z, d=Math.hypot(ax,az)||1; p.t-=dt; p.cd-=dt;
      if(p.t<=0||d>70){ p.modo=p.r?'voltar':'conversa'; p.t=6; }
      else if(jog.dirigindo){ p.rumo=Math.atan2(ax,az); if(d>4){ const nx=p.x+ax/d*3.6*dt, nz=p.z+az/d*3.6*dt; if(!bloqueado(nx,nz)&&!emVeiculo(nx,nz,veiculos,0.3)){ p.x=nx; p.z=nz; } animar(p,'correr'); } else animar(p,'acenar'); }
      else if(d>1.15){ const nx=p.x+ax/d*4.4*dt, nz=p.z+az/d*4.4*dt;
        if(!bloqueado(nx,nz)&&!emVeiculo(nx,nz,veiculos,0.2)){ p.x=nx; p.z=nz; } else if(!bloqueado(nx,p.z)) p.x=nx; else if(!bloqueado(p.x,nz)) p.z=nz;
        p.rumo=Math.atan2(ax,az); animar(p,'correr'); }
      else { p.rumo=Math.atan2(ax,az); animar(p, p.acoes.mexer&&p.cd<0.5?'mexer':'parado');
        if(p.cd<=0){ p.cd=1.3+sorte()*0.9; if(aoBater(5+sorte()*4, ax/d, az/d)) acabouSurra(); } }
    } else if(p.modo==='papo'){                          // falando com o jogador: vira para ele e gesticula
      p.rumo=Math.atan2(px-p.x,pz-p.z); p.t-=dt;
      animar(p, p.gesto&&p.acoes.acenar&&p.t>p.tMax-2.2?'acenar':(p.acoes.mexer&&Math.floor(p.t)%3===0?'mexer':'parado'));
      if(p.t<=0){ p.modo=p.antes||'andar'; if(p.modo==='conversa') p.t=p.culto?40:10; }   // volta pra rodinha sem sumir na hora
    } else if(p.modo==='seguir'){                        // vai atrás do jogador
      const ax=px-p.x, az=pz-p.z, d=Math.hypot(ax,az);
      if(d>70){ p.modo=p.r?'voltar':'conversa'; p.t=8; }  // ficou para trás
      else if(d>2.4){ const sp=d>7?4.6:1.6, nx=p.x+ax/d*sp*dt, nz=p.z+az/d*sp*dt;
        if(!bloqueado(nx,nz)&&!emVeiculo(nx,nz,veiculos,0.2)){ p.x=nx; p.z=nz; } else if(!bloqueado(nx,p.z)) p.x=nx; else if(!bloqueado(p.x,nz)) p.z=nz;
        p.rumo=Math.atan2(ax,az); animar(p, d>7?'correr':'andar'); }
      else { p.rumo=Math.atan2(ax,az); animar(p,'parado'); }
    } else if(p.modo==='conversa'){
      // vira para o vizinho mais perto e alterna entre parado e gesto
      let viz=null, md=4; for(const o of gente){ if(o===p||o.modo!=='conversa'||!o.obj) continue; const d=Math.hypot(o.x-p.x,o.z-p.z); if(d<md){ md=d; viz=o; } }
      if(viz&&!(p.culto&&cultos.get(p.culto)?.perto)) p.rumo=Math.atan2(viz.x-p.x,viz.z-p.z);   // culto disfarçando: olha pro lado
      if(p.culto) vidaCulto(p,dJog,jog,dt);
      p.t-=dt; animar(p, (Math.floor(p.t/3)%3===0&&p.acoes.acenar)?'acenar':'parado');
      if(p.t<=0) nascer(p,px,pz);
    }
    if(!p.obj) continue;                              // renasceu sem achar lugar: tenta no próximo quadro
    p.obj.position.set(p.x,(p.pe||0)+p.y+(p.queda>0?0.12:0),p.z); p.obj.rotation.y=p.rumo; p.obj.rotation.x=-p.queda*Math.PI/2;
    if(dJog<RAIO_ANIMA&&p.modo!=='caido') p.mixer.update(dt);    // longe, congela a animação (economiza); deitado fica reto
  }
  atualizarEngracadas(dt, jog);                                            // situações engraçadas (engracadas.js)
}

/* ───────── interação com o jogador ───────── */
const FALAS={
  oi:['Oi!','E aí, tudo certo?','Opa, beleza?','Olá, vizinho!','Fala, meu chapa!'],
  conversa:['Dizem que vai chover hoje.','Já passou na praça hoje?','O trânsito na Duque de Caxias tá puxado.','Tô indo no mercado.',
    'Que calor, hein!','Viu o jogo ontem?','Matelândia tá crescendo!','Cuidado com a polícia por aí…','Tô atrasado pro serviço!',
    'A festa da igreja é domingo.','Sabe onde fica a rodoviária?','Esse asfalto novo ficou bom.'],
  seguir:['Bora!','Tô indo junto.','Pode ir na frente.'],
  tchau:['Falou, até mais!','Tchau!','Até a próxima!'],
  susto:['Aaah!','Socorro!','Tá louco?!','Sai pra lá!'],
  cheio:['Já tem gente demais te seguindo!'],
};
const sorteia=l=>l[(Math.random()*l.length)|0];
// balões de fala: sprites com texto, presos acima da cabeça
const baloes=[];
export function falar(p,txt,seg=3.5){
  let b=baloes.find(b=>b.p===p)||baloes.find(b=>b.t<=0);
  if(!b){ const cv=document.createElement('canvas'); cv.width=512; cv.height=150; const tex=new THREE.CanvasTexture(cv); tex.colorSpace=THREE.SRGBColorSpace;
    const sp=new THREE.Sprite(new THREE.SpriteMaterial({map:tex,depthTest:false,transparent:true})); sp.renderOrder=20; scene.add(sp); b={sp,cv,tex,t:0,p:null}; baloes.push(b); }
  const k=b.cv.getContext('2d'); k.clearRect(0,0,512,150);
  k.fillStyle='rgba(255,255,255,.95)'; k.strokeStyle='#111'; k.lineWidth=5;
  k.beginPath(); k.roundRect(6,6,500,108,26); k.fill(); k.stroke();
  k.beginPath(); k.moveTo(230,112); k.lineTo(256,146); k.lineTo(282,112); k.fill();
  k.fillStyle='#111'; k.textAlign='center'; k.textBaseline='middle';
  let fs=46; k.font=`700 ${fs}px system-ui,sans-serif`; while(k.measureText(txt).width>470&&fs>22){ fs-=2; k.font=`700 ${fs}px system-ui,sans-serif`; }
  k.fillText(txt,256,61); b.tex.needsUpdate=true;
  b.sp.scale.set(2.6,0.76,1); b.sp.visible=true; b.p=p; b.t=seg;
}
export function atualizarBaloes(dt){
  for(const b of baloes){ if(b.t<=0) continue; b.t-=dt;
    if(b.t<=0||!b.p.obj){ b.sp.visible=false; b.t=0; continue; }
    b.sp.position.set(b.p.x,(b.p.y||0)+2.3,b.p.z); }
}

// pedestre mais perto do jogador que pode interagir (de pé)
export function pedestrePerto(x,z,r=3.6){
  const pr=professorPerto(x,z,r); if(pr) return pr;
  let m=null, md=r; for(const p of gente){ if(!p.obj||p.modo==='caido'||p.modo==='levantar') continue; const d=Math.hypot(p.x-x,p.z-z); if(d<md){ md=d; m=p; } } return m;
}
// acao: 'conversar' | 'cumprimentar' | 'seguir' | 'assustar'; devolve true se alguém respondeu
export function interagir(acao, jx, jz){
  const p=pedestrePerto(jx,jz); if(!p) return false;
  if(p.prof){ interagirProfessor(acao); return true; }
  const parar=(t,gesto)=>{ if(p.modo!=='papo'&&p.modo!=='seguir') p.antes=p.modo==='vitrine'||p.modo==='fugir'||p.modo==='voltar'||p.modo==='entrar'?'andar':p.modo; p.modo='papo'; p.t=p.tMax=t; p.gesto=gesto; };
  const h=horaJogo(), doLugar=p.lugar?FALA_LUGAR[p.lugar.praca?'praca':nomeGrupo(p.lugar)]:(h<5||h>=23?FALA_LUGAR.madrugada:null);
  if(acao==='conversar'&&p.culto&&cultos.has(p.culto)){ parar(6,false); insistirCulto(p); }
  else if(acao==='conversar'){ const seguia=p.modo==='seguir'; parar(5,false); if(!abrirMorador(p,falar)) falar(p,sorteia(doLugar&&sorte()<0.6?doLugar:sorte()<0.45?p.persona.falas:FALAS.conversa),4.5); if(seguia) p.antes='seguir'; }
  else if(acao==='cumprimentar'){ const seguia=p.modo==='seguir'; parar(3,true); const viu=comentarioRapido(p.modelo?.nome)||elogio(); falar(p,viu||sorteia(sorte()<0.6?saudacao(h):FALAS.oi),viu?4:2.5); if(seguia) p.antes='seguir'; }
  else if(acao==='seguir'){
    if(p.modo==='seguir'||(p.modo==='papo'&&p.antes==='seguir')){ p.modo=p.r?'voltar':'conversa'; p.t=8; falar(p,sorteia(FALAS.tchau)); }
    else if(gente.filter(o=>o.modo==='seguir'||(o.modo==='papo'&&o.antes==='seguir')).length>=3) falar(p,FALAS.cheio[0]);
    else if(sorte()>p.persona.segue) falar(p,sorteia(['Hoje não dá, tô ocupado.','Não, valeu.','Agora não posso.']));
    else { p.modo='seguir'; falar(p,sorteia(FALAS.seguir)); }
  }
  else if(acao==='assustar'){ const ax=p.x-jx, az=p.z-jz, l=Math.hypot(ax,az)||1; p.modo='fugir'; p.fx=ax/l; p.fz=az/l; p.t=3; falar(p,sorteia(FALAS.susto),2); }
  return true;
}
// soco/chute do jogador: acerta o pedestre logo à frente (até 1,8 m, num cone de ~70°)
// devolve null, 'acertou' ou 'nocaute' (caiu: a polícia fica sabendo)
// turma: quem avacalha (atropela, nocauteia, bate de novo) apanha. Junta até 4 que têm o jeito
// de brigar (persona.briga); os outros fogem. Acaba quando o jogador desmaia ou some.
let aoBater=()=>false, aoSurra=()=>{};
export function quandoTurmaBater(bater, surra){ aoBater=bater; aoSurra=surra; }
export function revolta(x,z){
  const perto=gente.filter(p=>p.obj&&p.modo!=='caido'&&p.modo!=='levantar'&&p.modo!=='turma'&&Math.hypot(p.x-x,p.z-z)<32)
    .sort((a,b)=>Math.hypot(a.x-x,a.z-z)-Math.hypot(b.x-x,b.z-z));
  let n=gente.filter(p=>p.modo==='turma').length;
  for(const p of perto){
    if(n<4&&sorte()<p.persona.briga){ p.modo='turma'; p.t=22; p.cd=0.6+sorte()*0.6; p.antes=null; n++;
      falar(p,sorteia(n===1?['Pega ele!','Ei! Volta aqui!']:['Covarde!','Vai apanhar!','Aqui ninguém mexe com a gente!','Chama a turma!']),2.5); }
    else if(Math.hypot(p.x-x,p.z-z)<16&&p.modo!=='seguir'){ const ax=p.x-x, az=p.z-z, l=Math.hypot(ax,az)||1; p.modo='fugir'; p.fx=ax/l; p.fz=az/l; p.t=3; }
  }
  return n;
}
function acabouSurra(){
  let primeiro=true;
  for(const p of gente) if(p.modo==='turma'){ p.modo=p.r?'voltar':'conversa'; p.t=8; if(primeiro){ falar(p,sorteia(['Aprendeu!','Isso é pra aprender!','Agora se comporta!']),3); primeiro=false; } }
  aoSurra();
}
export const turmaAtras=()=>gente.some(p=>p.modo==='turma');

// panfletagem (trabalho): entrega para o pedestre perto que ainda não recebeu. Devolve 'ok', 'recusou' ou null
export function entregarPanfleto(x,z){
  let m=null, md=2.2; for(const p of gente){ if(!p.obj||p.panfleto||p.modo==='caido'||p.modo==='levantar'||p.modo==='turma') continue; const d=Math.hypot(p.x-x,p.z-z); if(d<md){ md=d; m=p; } }
  if(!m) return null; m.panfleto=true;
  if(sorte()<m.persona.recusa){ falar(m,sorteia(['Não, obrigado.','Tô com pressa!','Não quero papel!']),2); return 'recusou'; }
  falar(m,sorteia(['Obrigado!','Vou dar uma olhada!','Opa, valeu!','Interessante!']),2); return 'ok';
}
export function semPanfleto(x,z){ let m=null, md=1e9; for(const p of gente){ if(!p.obj||p.panfleto||p.modo==='caido'||p.modo==='turma') continue; const d=Math.hypot(p.x-x,p.z-z); if(d<md){ md=d; m=p; } } return m?[m.x,m.z]:null; }

const FALAS_DOR=['Ai!','Ui!','Tá maluco?!','Para com isso!','Socorro, polícia!','Aiii!'];
export function golpearPedestre(jx,jz,fx,fz,tipo){
  let alvo=null, md=tipo==='tiro'?ALCANCE:1.8;
  for(const p of gente){ if(!p.obj||p.modo==='caido'||p.modo==='levantar') continue;
    const dx=p.x-jx, dz=p.z-jz, d=Math.hypot(dx,dz); if(d>=md||d<0.01) continue;
    if(tipo==='tiro'?naMira(dx,dz,fx,fz)<0:(dx*fx+dz*fz)/d<0.35) continue; md=d; alvo=p; }
  if(!alvo) return null;
  const p=alvo; p.energia=(p.energia??100)-(tipo==='tiro'?55:tipo==='chute'?40:24)*multGolpe();   // academia: força bate mais
  if(p.energia<=0){
    p.energia=100; p.modo='caido'; p.t=6+Math.random()*3; p.queda=0; p.ferido=false;
    const k=tipo==='chute'?3.2:2.2; p.vx=fx*k; p.vz=fz*k; p.vy=1.2; p.rumo=Math.atan2(-fx,-fz);   // cai de costas
    congelar(p); return 'nocaute';
  }
  p.x+=fx*0.35; p.z+=fz*0.35;                                  // tranco
  p.modo='fugir'; p.fx=fx; p.fz=fz; p.t=2.5; falar(p,sorteia(FALAS_DOR),2);
  return 'acertou';
}
export const quantosSeguem=()=>gente.filter(o=>o.modo==='seguir'||(o.modo==='papo'&&o.antes==='seguir')).length;

// para o trânsito e para o minimapa
// de pé (o jogador a pé não atravessa; caído/morto dá para passar por cima)
export function pedestresDePe(){ return gente.filter(p=>p.obj&&p.modo!=='caido'&&p.modo!=='levantar').map(p=>[p.x,p.z]); }
export function posicoesPedestres(){ return gente.filter(p=>p.obj).map(p=>[p.x,p.z]); }
// para conferir no console: quantos em cada modo e em que tipo de lugar
export function estadoRotina(){ const c={}; for(const p of gente){ if(!p.obj) continue; const k=p.modo+(p.lugar?':'+(p.lugar.praca?'praca':nomeGrupo(p.lugar)):''); c[k]=(c[k]||0)+1; } return { lugares:pontos.length, ...c }; }
// teste (tools/teste/dona-maria.mjs): quem está na rua, por modelo
export const pedestresVivos=()=>gente.filter(p=>p.obj);
export const _testeCulto={ cultos, entrarCulto, vidaCulto, insistirCulto };
