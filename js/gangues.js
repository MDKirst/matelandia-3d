// Gangues da noite (pedido do Maicon em 16/11): duas gangues rivais, os Corvos na Vila Nova e os Tubarões
// na Vila Pasa (do outro lado da BR-277, posição pelo mapa da prefeitura). Das 19h às 5h ficam reunidas numa esquina do bairro. Jogador a pé que entra no território
// é abordado e interrogado (1–4 ou clique); conforme a resposta, deixam passar, dão um prazo para sair ou
// sacam a arma e atiram. Quem mora no bairro (tem casa lá) passa direto. O tiro tira energia como a briga:
// desmaiou, acorda no hospital (main.js). Dá para revidar no soco e no chute (3 golpes derrubam um).
// 19/11 (pedido do Maicon): cada gangue tem um QG (casa do bairro com bandeira, não está à venda), à noite fecha a
// rua da esquina com barricada (o "ponto" da gangue; o trânsito para e ninguém passa) e de vez em quando a PM dá
// uma batida: chegam duas viaturas, os PMs descem e há troca de tiro. Se a PM derruba todos, o ponto acaba naquela
// noite. Nada de droga na tela: o jogo é jogado por alunos, o "ponto" é só a barricada com a turma.
// 07/12 (pedido do Maicon): o QG virou o barzinho da gangue no bairro — toldo na cor dela, letreiro, sinuca, mesas de
// plástico e engradados de refri na calçada. À noite a turma se reúne em volta da sinuca (não mais na esquina) e a
// barricada fecha a rua na frente do bar. Sem bebida alcoólica na tela (público com alunos).
import * as THREE from 'three';
import { clone as clonarEsqueleto } from 'three/addons/utils/SkeletonUtils.js';
import { scene, $ } from './cena.js';
import { toXZ } from './geo.js';
import { ruas } from './cidade.js';
import { bloqueado, pontoLivre } from './mundo.js';
import { horaJogo } from './ceu.js';
import { carregarModelo, falar } from './pedestres.js';
import { poseGolpe } from './luta.js';
import { somarBloqueio, ruaMaisProxima } from './mundo.js';
import { moldesPolicia } from './policia.js';
import { naMira, desenharTiro, bocaDaArma } from './tiro.js';
import { casas, acharPorta } from './casas.js';
import { nuvem } from './nuvem.js';
import { somTiro, somPancada } from './som.js';
import { multGolpe } from './academia.js';
import { iniciarMotoqueiros, atualizarMotoqueiros, golpearMotoqueiro } from './motoqueiros.js';
import { iniciarMotoboys, atualizarMotoboys } from './motoboys.js';
import { golpearBriga } from './brigas.js';

const GANGUES=[
  { id:'corvos',   nome:'Corvos',   bairro:'Vila Nova',  ll:[-25.2422,-53.9916], cor:0xb91c1c, ic:'🐦‍⬛',
    modelos:['male-casual-hoodie-24','male-punk-24','male-casual-2-24','male-shirt'] },
  { id:'tubaroes', nome:'Tubarões', bairro:'Vila Pasa', ll:[-25.2445,-53.9717], cor:0x1d4ed8, ic:'🦈',
    modelos:['male-long-sleeve','male-beach-24','male-casual','male-worker-24'] },
];
const RAIO=140, PERTO=260, VIDA=3, PRAZO=20;
const noite=()=>{ const h=horaJogo(); return h>=19||h<5; };
const sorte=()=>Math.random(), sorteia=l=>l[(sorte()*l.length)|0];
const dist=(a,b,x,z)=>Math.hypot(a-x,b-z);

// esquina de encontro: o vértice de rua (com nome) mais perto do centro do bairro
function esquina(c){
  let m=null, md=1e9;
  for(const r of ruas){ if(r.pe||!r.nome||r.tipo.startsWith('motorway')) continue; for(const p of r.pts){ const d=dist(p[0],p[1],c[0],c[1]); if(d<md){ md=d; m=p; } } }
  return m?pontoLivre(m[0]+4,m[1]+4):c;
}

let pronto=false;
export async function iniciarGangues(){
  iniciarMotoqueiros(falar, carregarModelo).catch(e=>console.warn('motoqueiros',e));   // 4 bondes de moto (motoqueiros.js)
  iniciarMotoboys(falar, carregarModelo).catch(e=>console.warn('motoboys',e));         // entregadores de lanche (motoboys.js)
  for(const g of GANGUES){
    g.c=toXZ(g.ll[0],g.ll[1]); g.ponto=esquina(g.c); g.membros=[]; g.estado='calmo'; g.liberado=0; g.queimado=0; g.prazo=0; g.aviso=0;
    g.moldes=(await Promise.all(g.modelos.map(carregarModelo))).filter(Boolean);
    g.barr=barricada(g); g.proxBatida=batidaEm();
  }
  somarBloqueio((x,z)=>{ for(const g of GANGUES) for(const [bx,bz,r] of g.qgBloq||[]) if((x-bx)**2+(z-bz)**2<r*r) return true; return false; });   // sinuca e mesas do bar
  somarBloqueio((x,z)=>{ for(const g of GANGUES) if(g.barr?.grupo.visible) for(const b of g.barr.pontos) if((x-b[0])**2+(z-b[1])**2<0.7*0.7) return true; return false; });
  pronto=true;
}
// bandana na testa e pistola na mão direita (só aparece quando saca)
function vestir(g,m,i){
  const obj=clonarEsqueleto(m.cena), e=1.78/m.altura; obj.scale.multiplyScalar(e); obj.rotation.order='YXZ';
  obj.traverse(o=>{ if(o.isMesh) o.frustumCulled=false; });
  const corpo=new THREE.Group(); corpo.add(obj); scene.add(corpo);
  const band=new THREE.Mesh(new THREE.CylinderGeometry(0.17,0.18,0.09,14,1,true),new THREE.MeshLambertMaterial({color:g.cor,side:THREE.DoubleSide}));
  let cabeca=null, mao=null; obj.traverse(o=>{ if(!o.isBone) return; if(!cabeca&&/head/i.test(o.name)) cabeca=o; if(!mao&&/(right.?hand|hand\.?r|hand_r|lowerarm\.?r|rightforearm)$/i.test(o.name)) mao=o; });
  const arma=new THREE.Group(); { const pr=new THREE.MeshLambertMaterial({color:0x111111});
    const cano=new THREE.Mesh(new THREE.BoxGeometry(0.04,0.05,0.2),pr); cano.position.set(0,0.02,0.07); arma.add(cano);
    const cabo=new THREE.Mesh(new THREE.BoxGeometry(0.035,0.11,0.05),pr); cabo.position.set(0,-0.04,0); cabo.rotation.x=0.25; arma.add(cabo); }
  arma.scale.setScalar(1.6); arma.visible=false; scene.add(arma); scene.add(band);
  const mixer=new THREE.AnimationMixer(obj), acoes={}; for(const [n,c] of Object.entries(m.anims)) acoes[n]=mixer.clipAction(c);
  const [x,z]=lugarNaRoda(g,i);
  return { g, obj:corpo, modelo:obj, pe:-m.base*e, x, z, y:0, rumo:0, mixer, acoes, atual:null, cabeca, mao, band, arma, vida:VIDA, caido:0, cd:1+sorte()*2, casa:[x,z] };
}
function animar(p,nome,vel=1){ const a=p.acoes[nome]||p.acoes.parado; if(!a) return; a.timeScale=vel; if(a===p.atual) return; if(p.atual) p.atual.fadeOut(0.25); a.reset().fadeIn(0.25).play(); p.atual=a; }
function sumir(g){ for(const p of g.membros){ scene.remove(p.obj); scene.remove(p.band); scene.remove(p.arma); } g.membros=[]; g.estado='calmo'; fimBatida(g); }
function nascer(g){ if(g.membros.length||!g.moldes.length||g.presos) return; g.membros=g.moldes.map((m,i)=>vestir(g,m,i)); g.estado='calmo'; }

/* ───────── tiro: clarão na arma + risco até o alvo ───────── */
const riscos=[];
const matRisco=new THREE.LineBasicMaterial({color:0xffe08a,transparent:true,opacity:0.9});
const clarao=new THREE.MeshBasicMaterial({color:0xffd166});
function atirar(p,x,y,z){
  const de=new THREE.Vector3(); p.arma.getWorldPosition(de);
  const L=new THREE.Line(new THREE.BufferGeometry().setFromPoints([de,new THREE.Vector3(x,y,z)]),matRisco); scene.add(L);
  const f=new THREE.Mesh(new THREE.SphereGeometry(0.09,6,4),clarao); f.position.copy(de); scene.add(f);
  riscos.push({o:[L,f],t:0.07});
}

/* ───────── interrogatório ───────── */
let pergunta=null;   // { g, t }
function caixa(){
  let d=$('gangue'); if(d) return d;
  d=document.createElement('div'); d.id='gangue'; document.body.append(d);
  const st=document.createElement('style'); st.textContent=`
  #gangue{position:fixed;left:50%;bottom:120px;transform:translateX(-50%);z-index:11;display:none;width:min(520px,calc(100vw - 32px));
    background:rgba(12,14,18,.92);border:2px solid #b91c1c;border-radius:14px;padding:14px 16px;color:#f8fafc;font:14px system-ui,sans-serif}
  #gangue.on{display:block} #gangue b{display:block;font-size:16px;margin-bottom:4px} #gangue p{margin:0 0 10px;color:#e2e8f0}
  #gangue button{display:block;width:100%;text-align:left;margin-top:6px;padding:9px 12px;border-radius:10px;border:1px solid #475569;background:#1e293b;color:#f8fafc;font:600 14px system-ui,sans-serif;cursor:pointer}
  #gangue button:hover{background:#334155} #gangue small{color:#94a3b8}`; document.head.append(st);
  d.addEventListener('tecla',e=>{ const n=+String(e.detail).replace('Digit',''); if(n>=1&&n<=4) responder(n); });
  return d;
}
function abrirPergunta(g){
  const rival=GANGUES.find(o=>o!==g);
  pergunta={g,t:14}; const d=caixa(); d.replaceChildren(); d.style.borderColor='#'+new THREE.Color(g.cor).getHexString();
  const t=document.createElement('b'); t.textContent=`${g.ic} ${g.nome} · ${g.bairro}`;
  const q=document.createElement('p'); q.textContent=sorteia(['Ô, parceiro! Tu é de onde? Que que tá fazendo na quebrada a essa hora?','Para aí! Nunca te vi por aqui. Veio fazer o quê na '+g.bairro+'?','Chega mais. Tá perdido? Aqui é área dos '+g.nome+'.']);
  d.append(t,q);
  ['Moro aqui, tô indo pra casa.','Tô só de passagem, já tô saindo.',`Sou dos ${rival.nome}.`,'Não te devo satisfação.'].forEach((txt,i)=>{
    const b=document.createElement('button'); b.textContent=`${i+1}. ${txt}`; b.onclick=()=>{ responder(i+1); b.blur(); }; d.append(b); });
  const s=document.createElement('small'); s.textContent='Responda com 1, 2, 3 ou 4. Ficar calado ou correr também é resposta.'; d.append(s);
  d.classList.add('on'); falar(g.membros[0],'Para aí! Tu é de onde?',3);
}
function fecharPergunta(){ pergunta=null; $('gangue')?.classList.remove('on'); }
const moraEm=g=>casas.some(c=>c.dono&&c.dono===nuvem.uid&&dist(...(c.porta||[c.cx,c.cz]),g.c[0],g.c[1])<RAIO+30);
function responder(n){
  if(!pergunta) return; const g=pergunta.g, chefe=g.membros[0]; fecharPergunta();
  if(n===1){ if(moraEm(g)||sorte()<0.5){ liberar(g); falar(chefe,'Então vai direto pra casa. Boa noite, vizinho.',3.5); }
    else hostil(g,'Mentira! Nunca te vi aqui!'); }
  else if(n===2){ g.estado='prazo'; g.prazo=PRAZO; falar(chefe,`Então vaza! Tem ${PRAZO} segundos.`,3.5); }
  else if(n===3) hostil(g,`${GANGUES.find(o=>o!==g).nome} aqui? Perdeu! Os ${g.nome} não perdoam!`);
  else hostil(g,'Folgado! Vai aprender a respeitar!');
}
function liberar(g){ g.estado='liberado'; g.liberado=1; }
let avisar=()=>{};
function hostil(g,fala){
  g.estado='hostil'; g.queimado=1; g.tHostil=0; fecharPergunta();
  if(g.membros[0]) falar(g.membros[0],fala||'Pega ele!',3);
  for(const p of g.membros) if(!p.caido) p.cd=0.5+sorte()*0.8;
  avisar(`🔫 Os ${g.nome} sacaram as armas! Corre pra fora da ${g.bairro}!`);
}

// soco/chute do jogador num membro (até 1,8 m na frente). Devolve true se acertou.
export function golpearGangue(x,z,fx,fz,tipo){
  if(golpearMotoqueiro(x,z,fx,fz,tipo)) return true;
  if(golpearBriga(x,z,fx,fz,tipo)) return true;                     // separar briga de trânsito (brigas.js)
  for(const g of GANGUES) for(const p of g.membros){ if(p.caido) continue;
    const ax=p.x-x, az=p.z-z, d=Math.hypot(ax,az);
    if(tipo==='tiro'){ if(naMira(ax,az,fx,fz)<0) continue; } else if(d>1.8||(ax*fx+az*fz)/(d||1)<0.35) continue;
    p.vida-=tipo==='tiro'?2:(tipo==='chute'?1.5:1)*multGolpe();   // academia: força bate mais p.x+=fx*0.4; p.z+=fz*0.4;
    if(p.vida<=0){ p.caido=40; falar(p,'Ai!',1.5); }
    if(g.estado!=='hostil') hostil(g,'Bateu num dos nossos!');
    return true; }
  return false;
}
export const posicoesGangues=()=>GANGUES.flatMap(g=>g.membros.filter(p=>!p.caido).map(p=>[p.x,p.z]));
export const territorio=(x,z)=>noite()?GANGUES.find(g=>g.c&&dist(x,z,g.c[0],g.c[1])<RAIO)||null:null;

// jog: {x,z,dirigindo,caido} · bater(dano,fx,fz) → true se o jogador desmaiou · aviso(txt)
export function atualizarGangues(dt, jog, bater, aviso){
  atualizarMotoqueiros(dt, jog);
  atualizarMotoboys(dt, jog);
  if(!pronto) return; avisar=aviso;
  for(let i=riscos.length-1;i>=0;i--){ const r=riscos[i]; r.t-=dt; if(r.t<=0){ for(const o of r.o){ scene.remove(o); o.geometry.dispose(); } riscos.splice(i,1); } }
  const ehNoite=noite();
  for(const g of GANGUES){
    if(!g.qg&&casas.length) marcarQG(g);
    if(g.barr) g.barr.grupo.visible=ehNoite&&!g.presos&&g.membros.length>0;
    if(g.qgLuz) g.qgLuz.visible=ehNoite;                                // lâmpada do bar acesa à noite
    if(!ehNoite) g.presos=false;
    const dJ=dist(jog.x,jog.z,g.c[0],g.c[1]);
    if(!ehNoite||dJ>PERTO+80){ if(g.membros.length){ sumir(g); if(pergunta?.g===g) fecharPergunta(); } if(!ehNoite){ g.liberado=0; g.queimado=0; } continue; }
    if(dJ<PERTO) nascer(g); if(!g.membros.length) continue;
    const dentro=dJ<RAIO;
    if(g.batida){ atualizarBatida(g,dt,jog); for(const [i,p] of g.membros.entries()) mover(g,p,i,dt,jog,bater,dentro); continue; }
    if(g.estado!=='hostil'&&g.estado!=='perguntando'&&(g.proxBatida-=dt)<=0) comecarBatida(g,aviso);
    g.aviso-=dt; if(dentro&&g.aviso<=0&&g.estado!=='hostil'){ g.aviso=60; aviso(`${g.ic} Território dos ${g.nome} (${g.bairro}) · cuidado à noite`); }
    // decide o que fazer com quem chegou
    if(g.estado==='calmo'&&dentro&&!jog.dirigindo&&!jog.caido){
      if(moraEm(g)){ liberar(g); falar(g.membros[0],'Boa noite, vizinho!',2.5); }
      else if(g.queimado) hostil(g,'Voltou? Agora vai!');
      else if(!g.liberado){ g.estado='abordar'; g.tAbordar=0; }
    }
    if(g.estado==='abordar'&&(!dentro||jog.dirigindo)) g.estado='calmo';
    if(g.estado==='prazo'){ g.prazo-=dt; if(!dentro) liberar(g); else if(g.prazo<=0) hostil(g,'Avisei! Agora vai!'); }
    if(g.estado==='hostil'){ g.tHostil+=dt; if(jog.caido||dJ>RAIO+60){ g.estado='calmo'; if(jog.caido&&g.membros[0]) falar(g.membros[0],`Aqui é ${g.bairro}! Some daqui!`,3); } }
    if(pergunta?.g===g){ pergunta.t-=dt; const ch=g.membros[0];
      if(pergunta.t<=0) { fecharPergunta(); hostil(g,'Ficou mudo? Então vai!'); }
      else if(ch&&dist(jog.x,jog.z,ch.x,ch.z)>12){ fecharPergunta(); hostil(g,'Tá correndo por quê? Pega ele!'); } }
    for(const [i,p] of g.membros.entries()) mover(g,p,i,dt,jog,bater,dentro);
  }
}

function andarAte(p,tx,tz,vel,dt){
  const ax=tx-p.x, az=tz-p.z, d=Math.hypot(ax,az); if(d<0.05) return d;
  const nx=p.x+ax/d*vel*dt, nz=p.z+az/d*vel*dt;
  if(!bloqueado(nx,nz)){ p.x=nx; p.z=nz; } else if(!bloqueado(nx,p.z)) p.x=nx; else if(!bloqueado(p.x,nz)) p.z=nz;
  p.rumo=Math.atan2(ax,az); return d;
}
const V=new THREE.Vector3();
function mover(g,p,i,dt,jog,bater){
  let mirando=false;
  if(p.caido>0){ p.caido-=dt; animar(p,'parado'); p.modelo.rotation.x=-Math.PI/2; p.y=0.2; if(p.caido<=0){ p.vida=VIDA; p.modelo.rotation.x=0; p.y=0; } }
  else if(g.batida){                                    // batida da PM: corre para trás da barricada e atira (o tiro sai em atualizarBatida)
    const alvo=p.alvo; const d=andarAte(p,p.abrigo[0],p.abrigo[1],3.5,dt);
    animar(p,d>0.4?'correr':'parado'); if(alvo&&d<=0.4){ p.rumo=Math.atan2(alvo.x-p.x,alvo.z-p.z); mirando=true; }
  }
  else if(g.estado==='abordar'||pergunta?.g===g){
    // o chefe chega na frente, os outros cercam
    const ang=Math.atan2(p.x-jog.x,p.z-jog.z)+(i?(i-1.5)*0.9:0), r=i?2.6:1.6;
    const d=andarAte(p,jog.x+Math.sin(ang)*r,jog.z+Math.cos(ang)*r,i?4:3.2,dt);
    if(d>0.4) animar(p,d>4?'correr':'andar'); else { p.rumo=Math.atan2(jog.x-p.x,jog.z-p.z); animar(p,'parado'); }
    if(i===0&&!pergunta&&g.estado==='abordar'){ g.tAbordar=(g.tAbordar||0)+dt;   // chegou perto (ou travou no caminho): pergunta assim mesmo
      if(dist(p.x,p.z,jog.x,jog.z)<3.5||g.tAbordar>10){ g.estado='perguntando'; g.tAbordar=0; abrirPergunta(g); } }
  }
  else if(g.estado==='hostil'){
    const d=dist(p.x,p.z,jog.x,jog.z);
    if(d>9+i*1.5) { andarAte(p,jog.x,jog.z,4.6,dt); animar(p,'correr'); }
    else { p.rumo=Math.atan2(jog.x-p.x,jog.z-p.z); animar(p,'parado'); mirando=true;
      p.cd-=dt; if(p.cd<=0&&!jog.caido){ p.cd=1+sorte()*1.1; somTiro(d);
        const acerta=!jog.dirigindo&&sorte()<Math.max(0.25,0.8-d*0.04), ex=acerta?0:(sorte()-0.5)*3;
        atirar(p,jog.x+ex,(jog.y||0)+1.2,jog.z+ex);
        if(acerta){ const l=d||1; bater(7+sorte()*5,(jog.x-p.x)/l,(jog.z-p.z)/l); } } }
  }
  else { // calmo / liberado / prazo: de volta à esquina, em roda conversando
    const d=andarAte(p,p.casa[0],p.casa[1],1.4,dt);
    if(d>0.3) animar(p,'andar'); else { p.rumo=Math.atan2(g.ponto[0]-p.x,g.ponto[1]-p.z); animar(p, p.acoes.mexer&&(performance.now()/1000+i*1.3)%5<1.6?'mexer':'parado'); }
    if(g.estado==='prazo'&&i===0&&dist(p.x,p.z,jog.x,jog.z)<25){ p.rumo=Math.atan2(jog.x-p.x,jog.z-p.z); mirando=true; }
  }
  p.mixer.update(dt);
  p.obj.position.set(p.x,p.y+p.pe,p.z); p.obj.rotation.y=p.rumo; p.obj.updateMatrixWorld(true);
  if(mirando) poseGolpe(p.modelo,'soco',0.45,Math.sin(p.rumo),Math.cos(p.rumo));
  p.arma.visible=mirando||g.estado==='hostil'||!!g.batida;
  if(p.mao){ p.mao.getWorldPosition(V); const f=/lowerarm|forearm/i.test(p.mao.name)?0.3:0.05;   // antebraço: a arma vai na ponta (onde fica a mão)
    p.arma.position.set(V.x+Math.sin(p.rumo)*f,V.y,V.z+Math.cos(p.rumo)*f); p.arma.rotation.set(0,p.rumo,0); }
  if(p.cabeca){ p.cabeca.getWorldPosition(V); p.band.position.set(V.x,V.y+0.16,V.z); p.band.rotation.y=p.rumo; p.band.visible=!p.caido; }
}
// para o teste automático (tools/teste/gangue.mjs)
export const estadoGangues=()=>GANGUES.map(g=>({ id:g.id, estado:g.estado, membros:g.membros.length, chefe:g.membros[0]&&[g.membros[0].x|0,g.membros[0].z|0], tA:g.tAbordar, moldes:g.moldes?.length, c:g.c, ponto:g.ponto, pronto }));
export const _gangues=GANGUES;

/* ───────── QG: o barzinho da gangue no bairro (não está à venda) ───────── */
// distância livre de um ponto até a beira da rua mais próxima (para a calçada do bar não invadir a rua)
function folgaRua(x,z){
  const r=ruaMaisProxima(x,z); if(!r) return 30; let md=1e9;
  for(let i=0;i<r.pts.length-1;i++){ const a=r.pts[i], c=r.pts[i+1], vx=c[0]-a[0], vz=c[1]-a[1];
    const t=Math.max(0,Math.min(1,((x-a[0])*vx+(z-a[1])*vz)/(vx*vx+vz*vz||1))); md=Math.min(md,Math.hypot(x-a[0]-vx*t,z-a[1]-vz*t)-(r.w||7)/2); }
  return md;
}
const placaBar=g=>{
  const cv=document.createElement('canvas'); cv.width=512; cv.height=128; const k=cv.getContext('2d'), cor='#'+new THREE.Color(g.cor).getHexString();
  k.fillStyle='rgba(10,10,14,.9)'; k.fillRect(0,0,512,128); k.strokeStyle=cor; k.lineWidth=10; k.strokeRect(5,5,502,118);
  k.fillStyle='#fff'; k.textAlign='center'; k.textBaseline='middle'; const tx=`${g.ic} Bar dos ${g.nome}`; let fs=54; do{ k.font=`800 ${fs}px system-ui,sans-serif`; }while(k.measureText(tx).width>470&&--fs>20); k.fillText(tx,256,56);   // nome comprido diminui a letra
  k.fillStyle=cor; k.font='700 24px system-ui,sans-serif'; k.fillText(`QG · ${g.bairro} · sinuca e refri`,256,104);
  const t=new THREE.CanvasTexture(cv); t.colorSpace=THREE.SRGBColorSpace;
  const s=new THREE.Sprite(new THREE.SpriteMaterial({map:t})); s.scale.set(4,1,1); return s;
};
function marcarQG(g){
  let m=null, md=150;
  for(const c of casas){ if(c.dono||c.qg) continue; const d=dist(c.cx,c.cz,g.ponto[0],g.ponto[1]); if(d>12&&d<md){ md=d; m=c; } }
  if(!m){ g.qg=true; return; }
  m.qg=`Bar dos ${g.nome} (QG da gangue)`; g.qg=m; const porta=m.porta??=acharPorta(m)||[m.cx,m.cz];
  // frente do bar: da casa para a porta (o eixo z local aponta para a rua)
  let ox=porta[0]-m.cx, oz=porta[1]-m.cz; const L=Math.hypot(ox,oz)||1; ox/=L; oz/=L; const lx=oz, lz=-ox;
  const fundo=Math.max(1.4,Math.min(3,folgaRua(porta[0],porta[1])-1.2));   // até onde a calçada do bar vai
  const grupo=new THREE.Group(); grupo.position.set(porta[0],0,porta[1]); grupo.rotation.y=Math.atan2(ox,oz);
  const mat=c=>new THREE.MeshLambertMaterial({color:c}), cx=(o,w,h,d,x,y,z,ry=0)=>{ const b=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),o); b.position.set(x,y,z); b.rotation.y=ry; grupo.add(b); return b; };
  // toldo listrado na cor da gangue + letreiro
  const cor=mat(g.cor), branco=mat(0xf1f5f9);
  for(let i=0;i<7;i++){ const b=cx(i%2?branco:cor,0.72,0.05,2.2,-2.52+i*0.72+0.36,2.75,0.9); b.rotation.x=0.22; }
  for(let i=0;i<7;i++) cx(i%2?branco:cor,0.72,0.3,0.04,-2.52+i*0.72+0.36,2.37,2.0);      // franja na frente do toldo
  const pl=placaBar(g); pl.position.set(0,3.55,-0.2); grupo.add(pl);
  // lâmpada (acende à noite)
  const luz=new THREE.Mesh(new THREE.SphereGeometry(0.11,10,8),new THREE.MeshBasicMaterial({color:0xffd58a})); luz.position.set(0,2.4,1.2); grupo.add(luz); g.qgLuz=luz;
  // bandeira no mastro, ao lado
  const mastro=new THREE.Mesh(new THREE.CylinderGeometry(0.05,0.06,5.5,8),mat(0x444444)); mastro.position.set(-3.3,2.75,0.2); grupo.add(mastro);
  const pano=new THREE.Mesh(new THREE.PlaneGeometry(1.6,1),new THREE.MeshLambertMaterial({color:g.cor,side:THREE.DoubleSide})); pano.position.set(-2.48,4.9,0.2); pano.rotation.y=Math.PI/2; grupo.add(pano);
  // sinuca no meio da calçada: a turma fica em volta dela
  const madeira=mat(0x5b3a1e), feltro=mat(0x166534);
  cx(madeira,2.3,0.16,1.3,0,0.78,fundo); cx(feltro,2.0,0.04,1.0,0,0.88,fundo);
  for(const [a,b] of [[-1,-1],[1,-1],[-1,1],[1,1]]) cx(madeira,0.14,0.72,0.14,a*0.98,0.36,fundo+b*0.5);
  cx(mat(0xd6b98c),0.04,0.04,1.5,0.6,0.92,fundo+0.2,0.5);                    // taco em cima da mesa
  const bolas=[0xfacc15,0xdc2626,0x2563eb,0x111111,0xffffff,0xf97316];
  bolas.forEach((c,i)=>{ const b=new THREE.Mesh(new THREE.SphereGeometry(0.05,8,6),new THREE.MeshLambertMaterial({color:c})); b.position.set(-0.6+i*0.24+(i%2)*0.05,0.95,fundo-0.25+(i%3)*0.22); grupo.add(b); });
  // mesas e cadeiras de plástico dos dois lados
  const plast=mat(0xf8fafc), bloq=[];
  for(const sx of [-1,1]){ const x=sx*3.5, z=Math.min(fundo,2.2);
    const tampo=new THREE.Mesh(new THREE.CylinderGeometry(0.48,0.48,0.04,16),plast); tampo.position.set(x,0.72,z); grupo.add(tampo);
    cx(plast,0.08,0.7,0.08,x,0.35,z);
    for(let a=0;a<4;a++){ const an=a*Math.PI/2+0.4, ax=x+Math.cos(an)*0.8, az=z+Math.sin(an)*0.8;
      cx(plast,0.42,0.05,0.42,ax,0.42,az,-an); cx(plast,0.42,0.45,0.05,ax+Math.cos(an)*0.2,0.66,az+Math.sin(an)*0.2,Math.PI/2-an); }
    const lata=[0xdc2626,0x16a34a,0xf97316]; for(let k=0;k<2;k++){ const c=new THREE.Mesh(new THREE.CylinderGeometry(0.035,0.035,0.12,8),mat(lata[(k+(sx>0))%3])); c.position.set(x-0.15+k*0.3,0.8,z); grupo.add(c); }
    bloq.push([x,z,1.05]); }
  // engradados de refri encostados na parede
  const eng=[mat(0xdc2626),mat(0x15803d),mat(0xca8a04)];
  for(let i=0;i<5;i++) cx(eng[i%3],0.5,0.28,0.36,i<3?2.3:2.85,0.14+(i<3?i:i-3)*0.29,0.35);   // pilha de 3 e pilha de 2
  scene.add(grupo); g.qgObj=grupo;
  // posições no mundo: sinuca e mesas viram obstáculo; o "ponto" da turma vai para a frente do bar
  const mundo=(x,z)=>[porta[0]+lx*x+ox*z, porta[1]+lz*x+oz*z];
  g.qgBloq=[[...mundo(0,fundo),1.0],[...mundo(-0.7,fundo),0.8],[...mundo(0.7,fundo),0.8],...bloq.map(([x,z,r])=>[...mundo(x,z),r])];
  g.ponto=mundo(0,fundo);
  if(g.barr) scene.remove(g.barr.grupo); g.barr=barricada(g);              // barricada fecha a rua na frente do bar
  g.membros.forEach((p,i)=>{ p.casa=lugarNaRoda(g,i); });
}
// lugar de cada membro em volta da sinuca (sem cair dentro de mesa/parede)
function lugarNaRoda(g,i){ return pontoLivre(g.ponto[0]+Math.cos(i*1.6)*2.2, g.ponto[1]+Math.sin(i*1.6)*2.2); }

/* ───────── barricada: fecha a rua da esquina (pneus e tambores de lado a lado) ───────── */
function barricada(g){
  const r=ruaMaisProxima(g.ponto[0],g.ponto[1]); if(!r) return null;
  let q=null, u=null, md=1e9;
  for(let i=0;i<r.pts.length-1;i++){ const a=r.pts[i], b=r.pts[i+1], vx=b[0]-a[0], vz=b[1]-a[1], L2=vx*vx+vz*vz||1;
    const t=Math.max(0,Math.min(1,((g.ponto[0]-a[0])*vx+(g.ponto[1]-a[1])*vz)/L2)), x=a[0]+vx*t, z=a[1]+vz*t, d=dist(x,z,g.ponto[0],g.ponto[1]);
    if(d<md){ md=d; q=[x,z]; const L=Math.sqrt(L2); u=[vx/L,vz/L]; } }
  const n=[-u[1],u[0]], w=Math.max(6,r.w||7), grupo=new THREE.Group(), pontos=[];
  const pneu=new THREE.MeshLambertMaterial({color:0x1a1a1a}), tambor=[new THREE.MeshLambertMaterial({color:0xc2410c}),new THREE.MeshLambertMaterial({color:0x334155})];
  const geoPneu=new THREE.TorusGeometry(0.36,0.14,8,14).rotateX(Math.PI/2), geoTambor=new THREE.CylinderGeometry(0.32,0.32,0.95,12);
  let i=0; for(let s=-w/2+0.5;s<=w/2-0.5+1e-6;s+=1.25,i++){
    const x=q[0]+n[0]*s, z=q[1]+n[1]*s; pontos.push([x,z]);
    if(i%2){ const m=new THREE.Mesh(geoTambor,tambor[(i>>1)%2]); m.position.set(x,0.48,z); m.rotation.z=(sorte()-0.5)*0.15; grupo.add(m); }
    else for(let k=0;k<3;k++){ const m=new THREE.Mesh(geoPneu,pneu); m.position.set(x+(sorte()-0.5)*0.08,0.14+k*0.27,z); grupo.add(m); } }
  grupo.visible=false; scene.add(grupo);
  return { grupo, pontos, q, u, n, w };
}
// para o trânsito parar antes dela: [x,z,rf,rl] como os outros obstáculos (main.js)
export const obstaculosGangues=()=>GANGUES.flatMap(g=>g.barr?.grupo.visible?g.barr.pontos.map(([x,z])=>[x,z,0.6,0.6]):[]);

/* ───────── batida da PM no ponto ───────── */
const batidaEm=()=>50+sorte()*90;          // s de noite com a gangue na rua até a próxima batida
const ALCANCE_TROCA=40, DURA=45;
function comecarBatida(g,aviso){
  const M=moldesPolicia(); if(!M.pm||!M.carro||!g.barr){ g.proxBatida=batidaEm(); return; }
  if(pergunta?.g===g) fecharPergunta();
  const {q,u,n}=g.barr, lado=sorte()<0.5?1:-1, b={ t:0, carros:[], pms:[], fim:0 };
  g.batida=b; g.estado='batida';
  // abrigo da turma: atrás da barricada (do lado contrário ao das viaturas)
  for(const [i,p] of g.membros.entries()){ const s=(i-1.5)*1.6; p.abrigo=pontoLivre(q[0]-u[0]*lado*3+n[0]*s, q[1]-u[1]*lado*3+n[1]*s); p.cd=1+sorte()*2; }
  for(let k=0;k<2;k++){
    const d=17+k*8, mold=(k&&M.suv)||M.carro, obj=mold.clone(); obj.rotation.order='YXZ';
    const [x,z]=pontoLivre(q[0]+u[0]*lado*d+n[0]*(k?1.4:-1.4), q[1]+u[1]*lado*d+n[1]*(k?1.4:-1.4));
    obj.position.set(x,0,z); obj.rotation.y=Math.atan2(u[0]*lado,u[1]*lado);   // os modelos olham para -Z: a frente aponta para a barricada
    obj.updateMatrixWorld(true);
    const box=new THREE.Box3().setFromObject(obj), giro=[0xff2a2a,0x2a5bff].map((cor,i)=>{ const m=new THREE.Mesh(new THREE.BoxGeometry(0.42,0.15,0.28),new THREE.MeshBasicMaterial({color:cor}));
      m.position.set(i?0.3:-0.3,box.max.y+0.05,0); obj.add(m); return m; });
    scene.add(obj); b.carros.push({obj,giro});
    for(let j=0;j<2;j++) b.pms.push(novoPM(M.pm, x+n[0]*(j?1.6:-1.6), z+n[1]*(j?1.6:-1.6), q, u, lado));
  }
  aviso(`🚔 Batida da PM no ponto dos ${g.nome} (${g.bairro})! Fica longe do tiroteio`);
}
function novoPM(m,x,z,q,u,lado){
  const obj=clonarEsqueleto(m.cena), e=1.8/m.altura; obj.scale.multiplyScalar(e); obj.rotation.order='YXZ';
  obj.traverse(o=>{ if(o.isMesh){ o.frustumCulled=false; o.material=o.material.clone(); if(!/skin|eye|hair|brow/i.test(o.material.name)) o.material.color.setHex(0x1e2d4f); } });
  const corpo=new THREE.Group(); corpo.add(obj); scene.add(corpo);
  const mixer=new THREE.AnimationMixer(obj), acoes={}; for(const [n,c] of Object.entries(m.anims)) acoes[n]=mixer.clipAction(c);
  const [px,pz]=pontoLivre(x,z), d=9+sorte()*4, posto=pontoLivre(q[0]+u[0]*lado*d+(sorte()-0.5)*4, q[1]+u[1]*lado*d+(sorte()-0.5)*4);
  return { obj:corpo, modelo:obj, pe:-m.base*e, x:px, z:pz, y:0, rumo:0, mixer, acoes, atual:null, vida:VIDA, caido:0, cd:1.5+sorte()*1.5, posto, pm:true };
}
function maisPerto(p,lista){ let m=null, md=ALCANCE_TROCA; for(const o of lista){ if(o.caido) continue; const d=dist(p.x,p.z,o.x,o.z); if(d<md){ md=d; m=o; } } return m; }
function disparar(de, alvo, quem, jog){
  const dx=alvo.x-quem.x, dz=alvo.z-quem.z, d=Math.hypot(dx,dz)||1, fx=dx/d, fz=dz/d;
  desenharTiro(de,fx,fz,d+(sorte()<0.35?0:4)); somTiro(dist(jog.x,jog.z,quem.x,quem.z));
  if(sorte()<Math.max(0.15,0.45-d*0.01)){ alvo.vida-=1; if(alvo.vida<=0) alvo.caido=999; }
}
const DE=new THREE.Vector3();
function atualizarBatida(g,dt,jog){
  const b=g.batida; b.t+=dt;
  const pisca=(performance.now()/180|0)%2; for(const c of b.carros){ c.giro[0].visible=!!pisca; c.giro[1].visible=!pisca; }
  const vivos=g.membros.filter(p=>!p.caido), pmVivos=b.pms.filter(p=>!p.caido);
  if(!b.fim){
    if(!vivos.length){ b.fim=6; g.presos=true; avisar(`🚔 A PM desmontou o ponto dos ${g.nome}: acabou por esta noite`); }
    else if(!pmVivos.length||b.t>DURA){ b.fim=4; avisar(`A PM recuou da ${g.bairro}. Os ${g.nome} seguem na esquina`); }
  }
  // gangue atira na PM (a pistola deles é p.arma)
  for(const p of vivos){ p.alvo=maisPerto(p,b.pms); if(!p.alvo||b.fim) continue;
    if(dist(p.x,p.z,p.abrigo[0],p.abrigo[1])>0.6) continue;               // atira depois de chegar atrás da barricada
    if((p.cd-=dt)<=0){ p.cd=0.9+sorte()*1.3; p.arma.getWorldPosition(DE); disparar(DE.clone(),p.alvo,p,jog); } }
  // PMs: correm até o posto de tiro e atiram na turma
  for(const m of b.pms){
    if(m.caido){ m.modelo.rotation.x=-Math.PI/2; m.y=0.2; animarPM(m,'parado'); }
    else { const a=maisPerto(m,g.membros), d=andarAte(m,m.posto[0],m.posto[1],4.4,dt);
      if(d>0.4) animarPM(m,'correr'); else { animarPM(m,'parado'); if(a) m.rumo=Math.atan2(a.x-m.x,a.z-m.z); }
      if(a&&d<=0.4&&!b.fim&&(m.cd-=dt)<=0){ m.cd=0.8+sorte()*1.1; disparar(bocaDaArma(m.modelo,Math.sin(m.rumo),Math.cos(m.rumo)),a,m,jog); } }
    m.mixer.update(dt); m.obj.position.set(m.x,m.y+m.pe,m.z); m.obj.rotation.y=m.rumo; m.obj.updateMatrixWorld(true);
    if(!m.caido&&!b.fim) poseGolpe(m.modelo,'tiro',0.5,Math.sin(m.rumo),Math.cos(m.rumo));
  }
  if(b.fim&&(b.fim-=dt)<=0){
    const ganhou=g.presos; fimBatida(g); g.proxBatida=batidaEm();
    if(ganhou) sumir(g); else for(const p of g.membros) if(p.caido>5) p.caido=5;   // recuou: quem caiu levanta logo
  }
}
function animarPM(m,n){ const a=m.acoes[n]||m.acoes[{parado:'Idle',correr:'Run',andar:'Walk'}[n]]; if(!a||a===m.atual) return; if(m.atual) m.atual.fadeOut(0.2); a.reset().fadeIn(0.2).play(); m.atual=a; }
function fimBatida(g){
  const b=g.batida; if(!b) return; g.batida=null; if(g.estado==='batida') g.estado='calmo';
  for(const c of b.carros) scene.remove(c.obj); for(const m of b.pms) scene.remove(m.obj);
  for(const p of g.membros) p.alvo=null;
}
// para o teste: força uma batida já (a gangue precisa estar na rua)
export function forcarBatida(id){ const g=GANGUES.find(x=>x.id===id)||GANGUES[0]; if(g.membros.length&&!g.batida) comecarBatida(g,avisar); return !!g.batida; }
