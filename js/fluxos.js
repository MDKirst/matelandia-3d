// Rotina de cidade pequena (01/12, pedido do Maicon), no mesmo jeito do Colégio Euclides (escola.js):
//  · Igreja Matriz: missas nos horários de sempre (7h, 9h30 e 19h). Meia hora antes o sino toca e o povo vem
//    pelas calçadas e entra pela porta da frente; no fim da missa sai todo mundo junto.
//  · Postos de saúde (UBS): fila na porta antes das 7h; abre às 7h e a fila entra; movimento até 11h30,
//    fecha pro almoço, reabre 13h e fecha 17h.
//  · Casas: de manhã tem gente varrendo a calçada e saindo pro serviço, ao meio-dia chegando pro almoço,
//    no fim da tarde chimarrão na frente de casa e vizinho conversando no portão.
// Gente daqui é só enfeite (não entra no pedestres.js): anda, fala no balão e some ao entrar.
import * as THREE from 'three';
import { clone as clonarEsqueleto } from 'three/addons/utils/SkeletonUtils.js';
import { scene } from './cena.js';
import { horaJogo } from './ceu.js';
import { porModo } from './config.js';
import { rotaRuas } from './policia.js';
import { pontoNaRua } from './socorro.js';
import { LUGARES } from './publicos.js';
import { casas, acharPorta } from './casas.js';
import { somLigado } from './som.js';

const MODELOS=['male-shirt','female-dress','dona-maria','male-suit','female-formal-24','male-farmer-24','female-casual','male-casual','female-jeans','male-worker-24','female-casual-2-24','male-casual-2-24'];
const VEL=1.25, RAIO=300;
const sorte=()=>Math.random(), sorteia=l=>l[(sorte()*l.length)|0];
let moldes=[], falar=()=>{}, pronto=false, lugares=null;
const gente=[];

// Matriz: porta de vidro virada para o oeste (marcos.js: IGREJA c=[-636,156.5], r=17.5)
const MATRIZ={ nome:'Igreja Matriz', portao:[-662,156.5], dentro:[-653.4,156.5], centro:[-636,156.5], max:porModo(22,9), criancas:0.25,
  // [início, fim, 'entra'|'sai'|'fila', segundos entre um e outro]
  horarios:[[6.45,7.0,'entra',0.9],[7.95,8.35,'sai',0.5],[9.0,9.5,'entra',0.9],[10.45,10.85,'sai',0.5],[18.45,19.0,'entra',0.8],[19.95,20.35,'sai',0.45]],
  sino:[6.45,9.0,18.45],
  falas:{ entra:['A missa já vai começar!','Bença, padre!','Vamos que hoje é o padre novo.','Corre, que eu gosto de sentar na frente.','Trouxe o terço?'],
          sai:['Que sermão bonito hoje.','Vamos tomar um café lá em casa?','A festa da paróquia é mês que vem!','Fiquei com fome, bora na padaria?','Até domingo!'] } };
const UBS_HOR=[[6.2,7.0,'fila',1.4],[7.0,7.3,'abre',0],[7.3,10.8,'entra',6],[8.0,11.4,'sai',6],[13.0,16.3,'entra',7],[13.5,16.9,'sai',7]];
const UBS_FALAS={ fila:['Cheguei às seis pra pegar ficha.','Hoje tem médico, né?','A fila já tá grande!','Vim medir a pressão.'],
  entra:['Consulta marcada.','Vim buscar o remédio do mês.','Vou tomar a vacina.'], sai:['Ufa, foi rápido hoje.','A doutora é muito atenciosa.','Agora é repouso.'] };

export async function iniciarFluxos(fala, carregarModelo){
  falar=fala;
  moldes=(await Promise.all(MODELOS.map(n=>carregarModelo(n).catch(()=>null)))).filter(Boolean);
  pronto=moldes.length>0;
}
// UBS só depois que publicos.js montou os prédios (L.placa = porta + direção pra fora)
function montarLugares(){
  const l=[MATRIZ];
  const pub=window.__publicos; if(!pub) return null;
  for(const L of LUGARES){ if(!/^UBS/.test(L.nome)||pub[L.nome]!=='ok'||!L.placa) continue;
    const [px,pz,nx,nz]=L.placa;
    l.push({ nome:L.nome, portao:[px+nx*2.2,pz+nz*2.2], dentro:[px-nx*1.2,pz-nz*1.2], centro:[px,pz], ux:-nz, uz:nx, max:porModo(10,5), criancas:0.1, horarios:UBS_HOR, falas:UBS_FALAS, ubs:true }); }
  for(const L of l){ L.atual=null; L.prox=0; L.fila=[]; }
  return l;
}

/* ───────── gente ───────── */
function calcada(pts){
  const out=[]; for(let i=0;i<pts.length;i++){ const a=pts[Math.max(0,i-1)], b=pts[Math.min(pts.length-1,i+1)], dx=b[0]-a[0], dz=b[1]-a[1], L=Math.hypot(dx,dz)||1;
    out.push([pts[i][0]-dz/L*3.2, pts[i][1]+dx/L*3.2]); } return out;
}
function novaPessoa(x,z,{crianca=false, cam=null, parado=null, obj:extra=null, vida=90}={}){
  if(!moldes.length) return null;
  const m=sorteia(moldes), obj=clonarEsqueleto(m.cena), alt=crianca?1.1+sorte()*0.35:1.55+sorte()*0.3, e=alt/m.altura;
  obj.scale.multiplyScalar(e); obj.traverse(o=>{ if(o.isMesh) o.frustumCulled=false; });
  const corpo=new THREE.Group(); corpo.add(obj); obj.position.y=-m.base*e; if(extra) corpo.add(extra);
  const mixer=new THREE.AnimationMixer(obj), acoes={}; for(const [n,c] of Object.entries(m.anims)) acoes[n]=mixer.clipAction(c);
  const g={ obj:corpo, mixer, acoes, atual:null, x, z, cam, i:1, vel:VEL*(crianca?1.1:0.8+sorte()*0.35), parado, vida, fala:3+sorte()*10, rumo:sorte()*Math.PI*2 };
  animar(g, cam?'andar':(parado?.anim||'parado')); mixer.update(0);       // update(0): longe não anima e o Mixamo ficaria em pose T
  scene.add(corpo); gente.push(g); return g;
}
function animar(g,nome){ const a=g.acoes[nome]||g.acoes.parado||Object.values(g.acoes)[0]; if(!a||a===g.atual) return; g.atual?.fadeOut(0.3); a.reset().fadeIn(0.3).play(); g.atual=a; }
function tirar(k){ const g=gente[k]; scene.remove(g.obj); g.mixer.stopAllAction(); gente.splice(k,1); }

// caminho de quem chega: rua → calçada → porta → dentro (some). De quem sai: o contrário.
function caminho(L, entra){
  const ponto=pontoNaRua(...L.portao,50,130)||[L.portao[0]+60,L.portao[1]];
  const rua=calcada(entra?rotaRuas(ponto[0],ponto[1],...L.portao):rotaRuas(...L.portao,ponto[0],ponto[1]));
  return entra?[ponto,...rua,L.portao,L.dentro]:[L.dentro,L.portao,...rua,ponto];
}
// fila do posto: um atrás do outro pela calçada, a partir da porta
const lugarFila=(L,n)=>[L.portao[0]+L.ux*(1.2+n*0.85), L.portao[1]+L.uz*(1.2+n*0.85)];

/* ───────── sino da Matriz (WebAudio próprio, respeita o liga/desliga do som) ───────── */
let actx=null;
function sino(dist){
  if(!somLigado()||dist>320) return;
  try{ const AC=window.AudioContext||window.webkitAudioContext; actx??=new AC(); if(actx.state!=='running'){ actx.resume().catch(()=>{}); return; }
    const vol=0.16*Math.max(0.15,1-dist/320), t0=actx.currentTime;
    for(let k=0;k<3;k++){ const t=t0+k*1.6;                                   // dlém… dlém… dlém
      for(const [f,a,d] of [[392,1,3.2],[784,0.45,2],[988,0.25,1.4],[523,0.3,2.6]]){
        const o=actx.createOscillator(), g=actx.createGain(); o.type='sine'; o.frequency.value=f;
        g.gain.setValueAtTime(0.0001,t); g.gain.exponentialRampToValueAtTime(vol*a,t+0.02); g.gain.exponentialRampToValueAtTime(0.0001,t+d);
        o.connect(g).connect(actx.destination); o.start(t); o.stop(t+d+0.1); } } }catch(e){}
}

/* ───────── casas: rotina de cidade pequena ───────── */
const CASA_MAX=porModo(8,3);
let casaProx=0;
const CASA_FALAS={
  varrer:['Bom dia! Esse vento só traz folha pra minha calçada.','Calçada limpa é cartão de visita!','Bom dia, vizinho!'],
  servico:['Tô atrasado pro serviço!','Bom dia! Hoje o dia é longo.','Tchau, mãe! Volto pro almoço.'],
  almoco:['Hora do almoço! Hoje tem feijão.','Cheirinho de comida da janela da vizinha…','Vim almoçar em casa, que é melhor.'],
  chimarrao:['Aceita um chimarrão?','A água tá no ponto!','Fim de tarde é sagrado: chimarrão na calçada.','Senta aí e prosa um pouco!'],
  portao:['…e o filho da Cida passou no vestibular!','Vai chover amanhã, a perna tá doendo.','Viu que abriram uma loja nova?','Boa noite! Já vai fechando o portão.'],
};
function vassoura(){ const g=new THREE.Group(), m=new THREE.MeshLambertMaterial({color:0x8b5a2b});
  const c=new THREE.Mesh(new THREE.CylinderGeometry(0.02,0.02,1.25,6),m); c.position.set(0.3,0.75,0.35); c.rotation.x=0.5; g.add(c);
  const p=new THREE.Mesh(new THREE.BoxGeometry(0.3,0.12,0.08),new THREE.MeshLambertMaterial({color:0xd6b25e})); p.position.set(0.3,0.1,0.65); g.add(p); return g; }
function cuia(){ const g=new THREE.Group();
  const c=new THREE.Mesh(new THREE.SphereGeometry(0.07,8,6),new THREE.MeshLambertMaterial({color:0x6b8e23})); c.position.set(0.22,1.05,0.25); g.add(c);
  const b=new THREE.Mesh(new THREE.CylinderGeometry(0.006,0.006,0.2,4),new THREE.MeshLambertMaterial({color:0xc0c0c0})); b.position.set(0.22,1.15,0.25); g.add(b);
  const t=new THREE.Mesh(new THREE.CylinderGeometry(0.06,0.06,0.3,8),new THREE.MeshLambertMaterial({color:0xe5e7eb})); t.position.set(-0.25,0.95,0.15); g.add(t);   // garrafa térmica
  return g; }
function cenaDeCasa(h, jog){
  // o que acontece nesta hora (peso de cada cena)
  const op=[]; if(h>=6&&h<9) op.push(['varrer',3],['servico',2]); if(h>=11.3&&h<12.8) op.push(['almoco',3]);
  if(h>=16.5&&h<20.5) op.push(['chimarrao',3],['portao',2]); if(h>=20.5&&h<22) op.push(['portao',1]);
  if(!op.length) return;
  const cand=[]; for(const c of casas){ if(c.dono||c.qg) continue; const d=Math.hypot(c.cx-jog.x,c.cz-jog.z); if(d>40&&d<120) cand.push(c); }
  if(!cand.length) return;
  const c=sorteia(cand); c.porta??=acharPorta(c); if(!c.porta) return;
  if(gente.some(g=>g.casa===c)) return;
  let soma=op.reduce((s,o)=>s+o[1],0), r=sorte()*soma, tipo=op[0][0]; for(const [t,w] of op){ r-=w; if(r<=0){ tipo=t; break; } }
  const [px,pz]=c.porta, ox=px-c.cx, oz=pz-c.cz, L=Math.hypot(ox,oz)||1, fx=ox/L, fz=oz/L;   // fx,fz: da casa pra rua
  const rumoRua=Math.atan2(fx,fz), fora=[px+fx*1.8,pz+fz*1.8];
  if(tipo==='varrer'){ const g=novaPessoa(...fora,{parado:{anim:'mexer'},obj:vassoura(),vida:70+sorte()*40}); if(g){ g.casa=c; g.tipo=tipo; g.rumo=rumoRua+Math.PI/2; } }
  else if(tipo==='chimarrao'){ const g=novaPessoa(...fora,{parado:{anim:'parado'},obj:cuia(),vida:90+sorte()*60}); if(g){ g.casa=c; g.tipo=tipo; g.rumo=rumoRua; }
    if(sorte()<0.5){ const v=novaPessoa(fora[0]+fz*1.3,fora[1]-fx*1.3,{parado:{anim:'parado'},vida:80+sorte()*50}); if(v){ v.casa=c; v.tipo='portao'; v.rumo=rumoRua-Math.PI/2; } } }
  else if(tipo==='portao'){ for(const s of [1,-1]){ const g=novaPessoa(fora[0]+fz*0.7*s,fora[1]-fx*0.7*s,{parado:{anim:'parado'},vida:60+sorte()*50}); if(g){ g.casa=c; g.tipo='portao'; g.rumo=rumoRua-s*Math.PI/2; } } }
  else { const rua=pontoNaRua(px,pz,25,60)||[px+fx*30,pz+fz*30];        // servico: sai de casa · almoco: chega em casa
    const cam=tipo==='servico'?[c.porta,fora,rua]:[rua,fora,c.porta];
    const g=novaPessoa(cam[0][0],cam[0][1],{cam,vida:120}); if(g){ g.casa=c; g.tipo=tipo; } }
}

/* ───────── a cada quadro ───────── */
export function atualizarFluxos(dt, jog){
  if(!pronto) return;
  lugares??=montarLugares(); if(!lugares) return;
  const h=horaJogo();
  for(const L of lugares){
    const dL=Math.hypot(jog.x-L.centro[0],jog.z-L.centro[1]);
    const ativos=dL<RAIO?L.horarios.filter(x=>h>=x[0]&&h<x[1]):[];           // no posto, entrar e sair se sobrepõem
    const chave=ativos.map(x=>x[0]).join();
    if(chave!==L.atual){ const antes=L.atual?.split(',')||[]; L.atual=chave;
      for(const x of ativos){ if(antes.includes(String(x[0]))) continue;                  // horário que acabou de começar
        if(L.sino?.includes(x[0])) sino(dL);
        if(x[2]==='abre'){ L.fila.forEach((g,k)=>{ g.cam=[[g.x,g.z],L.portao,L.dentro]; g.i=1; g.espera=k*1.1; g.parado=null; g.fila=false; }); L.fila=[]; } } }   // abriu: a fila entra
    const H=sorteia(ativos.filter(x=>x[2]!=='abre')); if(!H) continue;
    const vivos=gente.filter(g=>g.lugar===L).length;
    L.prox-=dt; if(L.prox>0||vivos>=L.max) continue;
    L.prox=H[3]*(0.6+sorte()*0.8)/Math.max(1,ativos.length-0.5);
    const crianca=sorte()<L.criancas;
    if(H[2]==='fila'){ if(L.fila.length>=porModo(9,5)) continue;
      const cam=caminho(L,true); cam.splice(-2,2,lugarFila(L,L.fila.length));             // vai até o fim da fila e fica
      const g=novaPessoa(cam[0][0],cam[0][1],{cam,crianca,vida:400}); if(g){ g.lugar=L; g.fila=true; L.fila.push(g); } }
    else { const cam=caminho(L,H[2]==='entra'); const g=novaPessoa(cam[0][0],cam[0][1],{cam,crianca,vida:200}); if(g){ g.lugar=L; g.tipo=H[2]; } }
  }
  casaProx-=dt;
  if(casaProx<=0){ casaProx=2.5+sorte()*3; if(gente.filter(g=>g.casa).length<CASA_MAX) cenaDeCasa(h,jog); }

  for(let k=gente.length-1;k>=0;k--){ const g=gente[k], dJ=Math.hypot(g.x-jog.x,g.z-jog.z);
    g.vida-=dt; if(dJ>RAIO+60||g.vida<=0&&dJ>25){ tirar(k); continue; }
    if(g.espera>0){ g.espera-=dt; animar(g,'parado'); }
    else if(g.cam){ const alvo=g.cam[g.i];
      if(!alvo){ tirar(k); continue; }
      const ax=alvo[0]-g.x, az=alvo[1]-g.z, d=Math.hypot(ax,az);
      if(d<0.5){ g.i++;
        if(g.i>=g.cam.length){
          if(g.fila){ g.cam=null; g.parado={anim:'parado'}; g.rumo=Math.atan2(g.lugar.portao[0]-g.x,g.lugar.portao[1]-g.z); animar(g,'parado'); }   // chegou no fim da fila
          else { tirar(k); continue; } } }                                                  // entrou / foi embora
      else { const p=Math.min(d,g.vel*dt); g.x+=ax/d*p; g.z+=az/d*p; g.rumo=Math.atan2(ax,az); animar(g,'andar'); } }
    else if(g.parado){ animar(g, g.parado.anim==='mexer'&&g.acoes.mexer?'mexer':'parado'); }
    g.obj.position.set(g.x,0,g.z); g.obj.rotation.y=g.rumo;
    if(dJ<55) g.mixer.update(dt);
    g.fala-=dt;
    if(g.fala<=0){ g.fala=9+sorte()*14;
      if(dJ<14&&sorte()<0.6){ const l=g.lugar?(g.lugar.falas[g.fila?'fila':g.tipo]||g.lugar.falas.entra):CASA_FALAS[g.tipo]; if(l) falar(g,sorteia(l),3); } }
  }
}
export const posicoesFluxos=()=>gente.map(g=>[g.x,g.z]);
export const _testeFluxos={ gente, lugares:()=>lugares, sino, cenaDeCasa, MATRIZ };
