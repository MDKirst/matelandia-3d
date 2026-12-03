// Briga de trânsito (03/12, pedido do Maicon: "uma batida gera briga de trânsito entre os npc, inclusive porrada").
// De tempos em tempos, perto do jogador, um motorista do trânsito pega o celular, não freia e dá um encostão no carro
// da frente (ou numa moto de bonde). Os carros param no meio da rua, os motoristas descem, discutem, trocam socos,
// alguém cai, aparece um curioso filmando e depois cada um volta para o seu carro. Moto envolvida: o bonde todo desce.
// O jogador pode separar (um soco em qualquer um encerra a briga) e a viatura da patrulha perto acaba com a festa.
import * as THREE from 'three';
import { clone as clonarEsqueleto } from 'three/addons/utils/SkeletonUtils.js';
import { scene } from './cena.js';
import { carros, distrair } from './transito.js';
import { carregarModelo, PESSOAS, falar } from './pedestres.js';
import { caixasMotos } from './motoqueiros.js';
import { poseGolpe } from './luta.js';
import { bloqueado } from './mundo.js';
import { somPancada, somBatida } from './som.js';

// ligada/intervalo: teste e ajuste · prox: segundos até a próxima tentativa
export const BRIGA={ ligada:true, intervalo:[110,220], prox:70, ativas:[] };
const DUR_SOCO=0.45, sorte=()=>Math.random(), sorteia=l=>l[(sorte()*l.length)|0];

const FALA={
  culpado:['Foi mal, tava vendo o zap!','Você freou do nada, chefe!','Calma, é só um arranhãozinho!','Eu tava cantando, não vi!','Seu carro que veio de ré!','O sol bateu no meu olho!'],
  vitima:['Você não viu um carro DESSE tamanho?!','Acabei de sair do lava-jato!','Tava no celular, né?!','Paguei a última parcela ontem!','Vou chamar meu primo advogado!','Desce desse carro agora!'],
  briga:['Segura que é tua!','Vem, vem!','Isso é pelo para-choque!','Não no rosto! Não no rosto!','Ai, minha unha!','Chama a minha mãe!','Tô treinando na academia, viu?','Para de puxar minha camisa!'],
  apanhou:['Ai!','Ui!','Essa doeu!','Meu dente!','Golpe baixo!'],
  perdeu:['Tá bom, tá bom, o seguro paga!','Amanhã eu te pego… no grupo do bairro!','Ai, minha coluna…','Vou contar pra minha mãe!'],
  ganhou:['E aprende a frear!','Isso que dá dirigir no zap!','Ninguém mexe no meu carro!'],
  curioso:['Isso vai pro grupo da família!','Já tô gravando!','Bate! Bate! … não, para!','Eita, Matelândia tá pegando fogo!','Vou mandar pro jornal da cidade!','Alguém chama o Jefferson!'],
  separou:['Ei! Quem te chamou?!','Tá bom, paramos! Não precisa bater!','Opa, você é da polícia?','Foi ele que começou!'],
  policia:['Polícia! Disfarça, disfarça!','Era só um abraço, seu guarda!','A gente tava dançando, juro!'],
  bonde:['Bateu na moto do bonde?!','Ninguém encosta na nossa máquina!','Desce que a conversa é com o bonde todo!'],
  sozinho:['Era só o retrovisor!','Gente, calma, eu tenho seguro!','Ai meu Deus, são quatro!'],
};

/* ───────── bonecos ───────── */
let moldes=null;
function carregarMoldes(){
  return moldes ??= (async()=>{ const nomes=[...PESSOAS].filter(n=>n!=='dona-maria').sort(()=>sorte()-0.5).slice(0,5), l=[];
    for(const n of nomes){ const m=await carregarModelo(n).catch(()=>null); if(m) l.push(m); } return l; })();
}
function boneco(lista,x,z){
  const m=lista[(sorte()*lista.length)|0]; if(!m) return null;
  const obj=clonarEsqueleto(m.cena), e=(1.65+sorte()*0.2)/m.altura; obj.scale.multiplyScalar(e);
  obj.traverse(o=>{ if(o.isMesh) o.frustumCulled=false; });
  const raiz=new THREE.Group(); raiz.add(obj); obj.position.y=-m.base*e; scene.add(raiz);
  const f={ raiz, obj:raiz, mixer:new THREE.AnimationMixer(obj), acoes:{}, atual:null, x, z, y:0, rumo:0, vida:3+((sorte()*3)|0), caido:0, cd:0.5+sorte(), soco:-1, fala:sorte()*2 };
  for(const [n,c] of Object.entries(m.anims)) f.acoes[n]=f.mixer.clipAction(c);
  raiz.position.set(x,0,z); return f;
}
function animar(f,nome,vel=1){ const a=f.acoes[nome]||f.acoes.parado; if(!a) return; a.timeScale=vel; if(a===f.atual) return; if(f.atual) f.atual.fadeOut(0.2); a.reset().fadeIn(0.2).play(); f.atual=a; }
function tirar(f){ scene.remove(f.raiz); f.mixer.stopAllAction(); f.obj=null; }
function olhar(f,x,z){ f.rumo=Math.atan2(x-f.x,z-f.z); }
// anda até (x,z); true quando chegou
function andar(f,x,z,vel,dt){
  const ax=x-f.x, az=z-f.z, d=Math.hypot(ax,az); if(d<0.3) return true;
  const k=Math.min(d,vel*dt), nx=f.x+ax/d*k, nz=f.z+az/d*k;
  if(!bloqueado(nx,nz)){ f.x=nx; f.z=nz; } else { f.x+=ax/d*k*0.3; f.z+=az/d*k*0.3; }
  olhar(f,x,z); animar(f,vel>2.5?'correr':'andar'); return false;
}

/* ───────── começo: quem bate em quem ───────── */
const ladoMotorista=(x,z,h,larg)=>[x-Math.cos(h)*(larg+0.7), z+Math.sin(h)*(larg+0.7)];   // porta da esquerda (frente = -sin,-cos)
function candidato(jog){
  // carro andando, perto do jogador (20–80 m), com um carro ou moto de bonde logo à frente, na mesma direção
  const motos=caixasMotos();
  for(const c of [...carros].sort(()=>sorte()-0.5)){
    if(!c.r||!c.obj.visible||c.policia||c.quebrado||c.briga>0||c.v<4||c.r.tipo.startsWith('motorway')) continue;
    const p=c.obj.position, dj=Math.hypot(p.x-jog.x,p.z-jog.z); if(dj<15||dj>110) continue;
    const h=c.obj.rotation.y, fx=-Math.sin(h), fz=-Math.cos(h);
    const naFrente=(x,z,hh)=>{ const dx=x-p.x, dz=z-p.z, f=dx*fx+dz*fz, l=Math.abs(-dx*fz+dz*fx); return f>3&&f<70&&l<1.8&&Math.cos(hh-h)>0.7; };
    const d=carros.find(d=>d!==c&&d.r&&d.obj.visible&&!d.policia&&!d.briga&&naFrente(d.obj.position.x,d.obj.position.z,d.obj.rotation.y));
    if(d) return { c, alvo:{ tipo:'carro', ref:d } };
    const m=motos.find(m=>!m.bonde.briga&&m.bonde.raiva<=0&&naFrente(m.x,m.z,m.h));
    if(m) return { c, alvo:{ tipo:'moto', ref:m.ref, bonde:m.bonde } };
  }
  return null;
}
// a batida em si: o distraído chegou colado no alvo
function encostou(c,alvo){
  const p=c.obj.position, h=c.obj.rotation.y, fx=-Math.sin(h), fz=-Math.cos(h);
  const [x,z,meio]=alvo.tipo==='carro'?[alvo.ref.obj.position.x,alvo.ref.obj.position.z,alvo.ref.meio]:[alvo.ref.x,alvo.ref.z,1.15];
  const f=(x-p.x)*fx+(z-p.z)*fz; return f<c.meio+meio+0.25&&Math.hypot(x-p.x,z-p.z)<c.meio+meio+2.5;
}

async function comecar(c,alvo,jog){
  const lista=await carregarMoldes(); if(!lista.length){ soltar(c,alvo); return; }
  const p=c.obj.position, h=c.obj.rotation.y, perto=Math.hypot(p.x-jog.x,p.z-jog.z)<60;
  const B={ t:0, fase:'descer', c, alvo, lados:[[],[]], curioso:null, policia:0, fim:0 };
  // lado 0: o distraído · lado 1: a vítima (motorista do outro carro, ou o bonde inteiro)
  const [ax,az]=ladoMotorista(p.x,p.z,h,c.larg); const a=boneco(lista,ax,az); if(!a){ soltar(c,alvo); return; }
  a.casa=[ax,az]; a.lado=0; B.lados[0].push(a);
  if(alvo.tipo==='carro'){ const d=alvo.ref, q=d.obj.position, [bx,bz]=ladoMotorista(q.x,q.z,d.obj.rotation.y,d.larg);
    const b=boneco(lista,bx,bz); if(b){ b.casa=[bx,bz]; b.lado=1; b.idx=0.4; B.lados[1].push(b); } d.briga=999; d.v=0; }
  else { const bd=alvo.bonde; bd.briga=true;
    for(const m of bd.motos){ m.corpo.visible=false; const b=boneco(lista,m.x+Math.cos(m.h)*0.9,m.z-Math.sin(m.h)*0.9); if(!b) continue; b.casa=[b.x,b.z]; b.lado=1; b.moto=m; b.idx=B.lados[1].length*0.9; B.lados[1].push(b); } }
  if(!B.lados[1].length){ desfazer(B); return; }
  c.briga=999;
  if(perto) somBatida(4);
  // ponto do bate-boca: entre os dois veículos, na rua
  const t=B.lados[1][0]; B.meio=[(a.x+t.x)/2,(a.z+t.z)/2];
  falar(t, sorteia(alvo.tipo==='carro'?FALA.vitima:FALA.bonde), 3.2);
  // curioso: aparece na calçada com o celular
  const cx=B.meio[0]+Math.cos(h)*5.5, cz=B.meio[1]-Math.sin(h)*5.5;
  if(sorte()<0.8){ const k=boneco(lista,cx,cz); if(k){ k.casa=[cx,cz]; B.curioso=k; k.fala=3+sorte()*2; } }
  BRIGA.ativas.push(B);
}

/* ───────── andamento ───────── */
function socar(f,alvo,B,jog){
  f.soco=0; olhar(f,alvo.x,alvo.z);
  f.acertar=alvo;
}
function golpeChega(f,B,jog){
  const a=f.acertar; f.acertar=null; if(!a||a.caido>0) return;
  if(Math.hypot(a.x-f.x,a.z-f.z)>1.6) return;
  const d=Math.hypot(a.x-f.x,a.z-f.z)||1; a.x+=(a.x-f.x)/d*0.35; a.z+=(a.z-f.z)/d*0.35;   // tranco
  a.vida--; if(Math.hypot(a.x-jog.x,a.z-jog.z)<30) somPancada();
  if(a.vida<=0){ a.caido=3.5; a.vida=2; a.quedas=(a.quedas||0)+1; falar(a,sorteia(FALA.apanhou),2); }
  else if(sorte()<0.35) falar(a,sorteia(FALA.apanhou),1.6);
}
function inimigoMaisPerto(f,B){ let m=null, md=1e9; for(const o of B.lados[1-f.lado]){ if(o.caido>0) continue; const d=Math.hypot(o.x-f.x,o.z-f.z); if(d<md){ md=d; m=o; } } return m; }
const todos=B=>[...B.lados[0],...B.lados[1]];

function encerrar(B,motivo,jog){
  if(B.fase==='voltar') return; B.fase='voltar'; B.t=0;
  const ls=todos(B);
  if(motivo==='policia'){ falar(ls[0],sorteia(FALA.policia),3); }
  else if(motivo==='separou'){ falar(ls[(sorte()*ls.length)|0],sorteia(FALA.separou),3); }
  else { const q=l=>l.reduce((s,f)=>s+(f.quedas||0),0), perdeu=q(B.lados[0])>=q(B.lados[1])?0:1;
    falar(B.lados[perdeu][0],sorteia(FALA.perdeu),3.2); const g=B.lados[1-perdeu][0]; setTimeout(()=>g.obj&&falar(g,sorteia(FALA.ganhou),2.8),1400); }
}
function soltar(c,alvo){ c.briga=0; c.distraido=0; if(alvo.tipo==='carro') alvo.ref.briga=0; else alvo.bonde.briga=false; }
function desfazer(B){
  for(const f of todos(B)){ tirar(f); if(f.moto) f.moto.corpo.visible=f.moto.obj.visible; }
  if(B.curioso) tirar(B.curioso);
  B.c.briga=0; B.c.distraido=0;
  if(B.alvo.tipo==='carro') B.alvo.ref.briga=0; else B.alvo.bonde.briga=false;
}

function passo(B,dt,jog){
  B.t+=dt;
  const ls=todos(B);
  // a viatura da patrulha chegou perto: todo mundo disfarça e vai embora
  if(B.fase==='brigar'&&!B.policia&&carros.some(c=>c.policia&&c.r&&c.obj.visible&&Math.hypot(c.obj.position.x-B.meio[0],c.obj.position.z-B.meio[1])<35)){ B.policia=1; encerrar(B,'policia',jog); }
  for(const f of ls){
    if(f.caido>0){ f.caido-=dt; animar(f,'parado'); continue; }
    if(B.fase==='descer'){ if(andar(f,B.meio[0]+(f.lado?0.9:-0.9)*Math.cos(f.idx||0),B.meio[1]+(f.lado?0.9:-0.9)*Math.sin(f.idx||0),1.6,dt)){ const o=inimigoMaisPerto(f,B); if(o) olhar(f,o.x,o.z); animar(f,'parado'); } }
    else if(B.fase==='discutir'){ const o=inimigoMaisPerto(f,B); if(o) olhar(f,o.x,o.z); animar(f, f.acoes.acenar&&(B.t+f.cd)%2.4<1.1?'acenar':f.acoes.mexer?'mexer':'parado');
      f.fala-=dt; if(f.fala<=0){ f.fala=2.2+sorte()*2.5; falar(f,sorteia(f.lado===0?FALA.culpado:B.alvo.tipo==='moto'?FALA.bonde:FALA.vitima),2.4); } }
    else if(B.fase==='brigar'){
      const o=inimigoMaisPerto(f,B); if(!o){ animar(f,'parado'); continue; }
      const d=Math.hypot(o.x-f.x,o.z-f.z);
      if(f.soco>=0){ f.soco+=dt; if(f.acertar&&f.soco>DUR_SOCO*0.5) golpeChega(f,B,jog); if(f.soco>DUR_SOCO) f.soco=-1; animar(f,'parado'); continue; }
      if(d>1.05){ andar(f,o.x,o.z,2.2,dt); continue; }
      olhar(f,o.x,o.z); animar(f,'parado'); f.cd-=dt;
      if(f.cd<=0){ f.cd=0.7+sorte()*1.1; socar(f,o,B,jog); }
      f.fala-=dt; if(f.fala<=0){ f.fala=3+sorte()*4; if(sorte()<0.5) falar(f,sorteia(B.alvo.tipo==='moto'&&f.lado===0?FALA.sozinho:FALA.briga),2.2); }
    }
    else if(B.fase==='voltar'){ if(andar(f,f.casa[0],f.casa[1],1.8,dt)&&!f.chegou){ f.chegou=true; f.raiz.visible=false; if(f.moto) f.moto.corpo.visible=f.moto.obj.visible; } }
  }
  // curioso filmando: de frente para a confusão, braço "gravando" e comentando
  const k=B.curioso; if(k){ olhar(k,B.meio[0],B.meio[1]); animar(k,k.acoes.acenar&&B.fase==='brigar'&&(B.t%5)<1.2?'acenar':'parado');
    k.fala-=dt; if(k.fala<=0&&B.fase!=='voltar'){ k.fala=4+sorte()*4; falar(k,sorteia(FALA.curioso),2.6); } }
  // fases
  if(B.fase==='descer'&&B.t>3.5){ B.fase='discutir'; B.t=0; ls.forEach((f,i)=>f.idx=i*1.3); }
  else if(B.fase==='discutir'&&B.t>5+sorte()*0.1){ B.fase='brigar'; B.t=0; B.dur=13+sorte()*9; }
  else if(B.fase==='brigar'){ const lado0=B.lados[0].reduce((s,f)=>s+(f.quedas||0),0), lado1=B.lados[1].reduce((s,f)=>s+(f.quedas||0),0);
    if(B.t>B.dur||lado0>=2||lado1>=2+B.lados[1].length-1) encerrar(B,'fim',jog); }
  else if(B.fase==='voltar'&&(ls.every(f=>f.chegou)||B.t>14)) B.fim=1;
  // desenho
  for(const f of [...ls,...(k?[k]:[])]){ if(!f.obj) continue;
    f.raiz.position.set(f.x,f.caido>0?0.15:0,f.z); f.raiz.rotation.set(f.caido>0?-Math.PI/2*Math.min(1,(3.5-f.caido)*4):0,f.rumo,0,'YXZ');
    const dj=Math.hypot(f.x-jog.x,f.z-jog.z); if(dj<120) f.mixer.update(dt);
    if(f.soco>=0&&f.caido<=0) poseGolpe(f.raiz,'soco',f.soco/DUR_SOCO,Math.sin(f.rumo),Math.cos(f.rumo)); }
}

// soco/chute/tiro do jogador em alguém da briga: separa todo mundo (gangues.js chama junto com os outros golpes)
export function golpearBriga(x,z,fx,fz,tipo){
  for(const B of BRIGA.ativas){ if(B.fase==='voltar') continue;
    for(const f of todos(B)){ if(f.caido>0) continue; const ax=f.x-x, az=f.z-z, d=Math.hypot(ax,az);
      if(d>(tipo==='tiro'?25:2)||(ax*fx+az*fz)/(d||1)<0.4) continue;
      f.caido=3; f.quedas=(f.quedas||0)+1; falar(f,sorteia(FALA.apanhou),1.6); encerrar(B,'separou',{x,z}); return true; } }
  return false;
}

// jog: {x,z}
export function atualizarBrigas(dt, jog){
  // carro distraído: batida quando encostar; desiste depois do tempo (o motorista largou o celular)
  for(const c of carros){ if(!(c.distraido>0)||!c.tentativa) continue;
    if(!c.r||!c.obj.visible||c.quebrado){ c.distraido=0; c.tentativa=null; continue; }
    if(encostou(c,c.tentativa)){ const alvo=c.tentativa; c.tentativa=null; c.distraido=0; c.v=0; c.briga=999;
      if(alvo.tipo==='carro'){ alvo.ref.v=0; alvo.ref.briga=999; } else alvo.bonde.briga=true;
      comecar(c,alvo,jog); }
    else if(c.distraido<=dt) c.tentativa=null; }
  for(let i=BRIGA.ativas.length-1;i>=0;i--){ const B=BRIGA.ativas[i];
    if(Math.hypot(B.meio[0]-jog.x,B.meio[1]-jog.z)>260) B.fim=1;          // ficou para trás: acaba sem ninguém ver
    if(!B.fim) passo(B,dt,jog);
    if(B.fim){ desfazer(B); BRIGA.ativas.splice(i,1); } }
  if(!BRIGA.ligada||BRIGA.ativas.length||carros.some(c=>c.tentativa)) return;
  BRIGA.prox-=dt; if(BRIGA.prox>0) return;
  const k=candidato(jog);
  if(!k){ BRIGA.prox=6; return; }
  BRIGA.prox=BRIGA.intervalo[0]+sorte()*(BRIGA.intervalo[1]-BRIGA.intervalo[0]);
  k.c.tentativa=k.alvo; distrair(k.c,22);
}
export const _testeBrigas={ BRIGA, candidato, comecar, encerrar };
