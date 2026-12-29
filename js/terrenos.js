// Terrenos à venda e construção com blocos. Dono e blocos ficam no Firebase (todos veem; ver nuvem.js);
// sem internet, cai para o modo antigo (só no navegador). O saldo M$ é sempre do navegador.
//  - Lotes: espaços vazios de verdade atrás das calçadas (sem prédio, sem muro, fora das praças),
//    12 × 24 m, de frente para a rua; estacas nos cantos e placa VENDE-SE com o preço.
//  - B compra (se tiver saldo M$); C entra/sai do modo construção dentro do SEU terreno;
//    1–8 escolhem o bloco; clique esquerdo coloca, direito tira (no celular: botão Colocar/Tirar).
//  - Blocos de 1 m em grade alinhada com o lote; texturas desenhadas aqui (nada de outro jogo).
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { scene, camera, cv, flat, $ } from './cena.js';
import { ruas, predios } from './cidade.js';
import { bloqueado, definirBloqueioExtra } from './mundo.js';
import { substituidoPorMarco } from './marcos.js';
import { comerciosRemovidos, prediosOcultos } from './predios.js';
import { ocultosMarcos } from './marcos.js';
import { ESPECIAIS, comoLote } from './especiais-dados.js';
import { noCampo } from './campos.js';
import { altura } from './relevo.js';
import { LX0, LZ0, LX1, LZ1 } from './geo.js';
import { porModo, TAXA } from './config.js';
import { notificar } from './sino.js';
import { telaTex, texCache } from './canvastex.js';
import { lerJogador, gravarJogador } from './nuvem.js';
import { nuvem, conectarNuvem, aoTrocarConta, ouvirLotes, ouvirBlocos, tomarLote, porBloco, tirarBloco, subirBlocos, agora, pagarLote, esvaziarLote } from './nuvem.js';

const W=12, D=24, ALT=20;                          // largura (frente), fundo, altura máxima em blocos
const COM_CALCADA=new Set(['primary','secondary','tertiary','residential','unclassified','living_street']);
const CALCADA=2.6, GUIA=0.3;
const CHAVE='matelandia3d.mundo';
const SALDO_INICIAL=5000;      // só para quem começa agora (quem já joga mantém o saldo): terreno + negócio pedem trabalho

/* ───────── blocos ───────── */
function tex(pinta){ const cv=document.createElement('canvas'); cv.width=cv.height=64; const k=cv.getContext('2d'); pinta(k); const t=new THREE.CanvasTexture(cv); t.colorSpace=THREE.SRGBColorSpace; t.magFilter=THREE.NearestFilter; t.minFilter=THREE.NearestMipmapLinearFilter; return t; }
const ruido=(k,c,n=300,a=.12)=>{ for(let i=0;i<n;i++){ k.fillStyle=`rgba(${c},${Math.random()*a})`; k.fillRect(Math.random()*64|0,Math.random()*64|0,2,2); } };
export const BLOCOS=[
  { nome:'Tijolo',   t:tex(k=>{ k.fillStyle='#a8513a'; k.fillRect(0,0,64,64); k.fillStyle='#d8cfc0'; for(let y=0;y<64;y+=16){ k.fillRect(0,y,64,2); const o=(y/16)%2?16:0; for(let x=o;x<64;x+=32) k.fillRect(x,y,2,16); } ruido(k,'0,0,0'); }) },
  { nome:'Reboco',   t:tex(k=>{ k.fillStyle='#ece5d6'; k.fillRect(0,0,64,64); ruido(k,'120,110,90',500,.1); }) },
  { nome:'Madeira',  t:tex(k=>{ k.fillStyle='#9a6a3e'; k.fillRect(0,0,64,64); k.fillStyle='rgba(60,35,15,.5)'; for(let x=0;x<64;x+=16) k.fillRect(x,0,2,64); for(let i=0;i<30;i++){ k.fillStyle='rgba(60,35,15,.25)'; k.fillRect(Math.random()*64|0,Math.random()*64|0,1,8); } }) },
  { nome:'Telha',    t:tex(k=>{ k.fillStyle='#b5582f'; k.fillRect(0,0,64,64); for(let y=0;y<64;y+=12){ k.fillStyle='rgba(80,25,10,.45)'; k.fillRect(0,y+9,64,3); for(let x=(y/12)%2?8:0;x<64;x+=16){ k.fillStyle='rgba(255,200,160,.18)'; k.fillRect(x,y,8,9); } } }) },
  { nome:'Vidro',    t:tex(k=>{ k.fillStyle='rgba(150,200,230,.45)'; k.fillRect(0,0,64,64); k.fillStyle='#e8eef2'; k.fillRect(0,0,64,3); k.fillRect(0,61,64,3); k.fillRect(0,0,3,64); k.fillRect(61,0,3,64); k.fillStyle='rgba(255,255,255,.5)'; k.fillRect(10,10,6,24); }), vidro:true },
  { nome:'Concreto', t:tex(k=>{ k.fillStyle='#9ea2a4'; k.fillRect(0,0,64,64); ruido(k,'40,40,40',600,.12); k.fillStyle='rgba(60,60,60,.35)'; k.fillRect(0,31,64,2); }) },
  { nome:'Pedra',    t:tex(k=>{ k.fillStyle='#7d7a74'; k.fillRect(0,0,64,64); for(let i=0;i<14;i++){ k.fillStyle=`rgb(${110+Math.random()*50|0},${105+Math.random()*45|0},${95+Math.random()*40|0})`; k.beginPath(); k.ellipse(Math.random()*64,Math.random()*64,6+Math.random()*8,5+Math.random()*6,Math.random()*3,0,7); k.fill(); } }) },
  { nome:'Grama',    t:tex(k=>{ k.fillStyle='#5f8f3a'; k.fillRect(0,0,64,64); for(let i=0;i<250;i++){ k.fillStyle=Math.random()<.5?'#4f7d2f':'#78a84b'; k.fillRect(Math.random()*64|0,Math.random()*64|0,1,3); } }) },
  // peças finas: forma própria; porta e piso deixam passar; porta e janela viram de frente para a câmera
  { nome:'Porta', forma:'porta', passa:true, tecla:'9', t:tex(k=>{ k.fillStyle='#7a4f2c'; k.fillRect(0,0,64,64); k.strokeStyle='#5a3618'; k.lineWidth=3; k.strokeRect(10,6,44,22); k.strokeRect(10,36,44,22);
      k.fillStyle='#e2c26a'; k.beginPath(); k.arc(50,34,3.5,0,7); k.fill(); ruido(k,'40,20,5',150,.15); }) },
  { nome:'Janela', forma:'janela', tecla:'0', vidro:true, t:tex(k=>{ k.clearRect(0,0,64,64); k.fillStyle='rgba(140,190,225,.5)'; k.fillRect(0,0,64,64);
      k.fillStyle='#f3f1ea'; k.fillRect(0,0,64,6); k.fillRect(0,58,64,6); k.fillRect(0,0,6,64); k.fillRect(58,0,6,64); k.fillRect(30,0,4,64); k.fillRect(0,30,64,4);
      k.fillStyle='rgba(255,255,255,.55)'; k.fillRect(10,10,5,16); k.fillRect(40,38,5,14); }) },
  { nome:'Piso', forma:'piso', passa:true, tecla:'p', t:tex(k=>{ k.fillStyle='#d9cdb4'; k.fillRect(0,0,64,64); k.fillStyle='#b8aa8e'; for(let x=0;x<64;x+=32){ k.fillRect(x,0,2,64); k.fillRect(0,x,64,2); } ruido(k,'90,80,60',200,.1); }) },
  { nome:'Taco', forma:'piso', passa:true, t:tex(k=>{ k.fillStyle='#a8743f'; k.fillRect(0,0,64,64); for(let y=0;y<64;y+=8){ k.fillStyle=(y/8)%2?'rgba(70,45,20,.35)':'rgba(110,45,20,.35)'; k.fillRect(((y/8)%2)*16,y,64,8); k.fillStyle='rgba(50,30,10,.5)'; k.fillRect(0,y,64,1); } }) },
];
const geoBloco=new THREE.BoxGeometry(1,1,1);
// geometria de cada forma, centrada na célula (o chão da célula é y = -0,5)
const GEO={ bloco:geoBloco, porta:new THREE.BoxGeometry(0.92,2,0.09).translate(0,0.5,0), janela:new THREE.BoxGeometry(1,1,0.12), piso:new THREE.BoxGeometry(1,0.08,1).translate(0,-0.46,0) };
const ESCALA_FANTASMA={ bloco:[1,1,1,0], porta:[0.92,2,0.12,0.5], janela:[1,1,0.14,0], piso:[1,0.1,1,-0.45] };
const forma=tp=>BLOCOS[tp].forma||'bloco';
const mats=BLOCOS.map(b=>new THREE.MeshLambertMaterial({map:b.t, transparent:!!b.vidro, opacity:b.vidro?0.85:1, side:b.forma?THREE.DoubleSide:THREE.FrontSide}));
// valor guardado: tipo + 100 se a peça está girada 90°
const tipoDe=v=>v%100, giroDe=v=>v>=100?1:0;

/* ───────── estado salvo ───────── */
let salvo={ saldo:SALDO_INICIAL, terrenos:{} };   // terrenos: id → { blocos:[[i,j,k,tipo],...] }
try{ const s=JSON.parse(localStorage.getItem(CHAVE)); if(s&&typeof s.saldo==='number') salvo=s; }catch(e){}
let tSalvar=null;
function salvar(){ clearTimeout(tSalvar); tSalvar=setTimeout(()=>{ try{ localStorage.setItem(CHAVE,JSON.stringify(salvo)); }catch(e){ console.warn('não salvou',e); } },400);
  if(contaPronta){ clearTimeout(tConta); tConta=setTimeout(()=>gravarJogador(pacote()),1500); } }
// dinheiro na CONTA (Firebase jogadores/{uid}): vale em qualquer aparelho com a mesma conta.
// Conta sem nada salvo (primeira vez): sobe o que está neste navegador; conta com saldo: ela manda.
let contaPronta=false, tConta=null;
const pacote=()=>({ saldo:Math.max(0,Math.round(salvo.saldo)), negocios:salvo.negocios||{}, t:Date.now() });
async function carregarConta(){
  contaPronta=false; const d=await lerJogador(); if(!nuvem.ok) return;
  if(d&&typeof d.saldo==='number'){ salvo.saldo=d.saldo; salvo.negocios=d.negocios||{}; try{ localStorage.setItem(CHAVE,JSON.stringify(salvo)); }catch(e){} hudSaldo(); }
  else gravarJogador(pacote());
  contaPronta=true; setTimeout(cobrarTaxas,3000);
}
const fmt=v=>'M$ '+v.toLocaleString('pt-BR');
function hudSaldo(){ $('saldo').textContent='💰 '+fmt(salvo.saldo); }
// dinheiro ganho fora daqui (entregas)
export function ganhar(v){ salvo.saldo=Math.max(0,salvo.saldo+Math.round(v)); salvar(); hudSaldo(); }
export { fmt };

/* ───────── achar lotes vazios ───────── */
export const lotes=[];    // {id, A:[x,z], t:[tx,tz], n:[nx,nz], preco, grupo, chao, placa, meu, blocos:Map, ocupa:Set}
function paralela(pts,off){ const n=pts.length, q=[]; for(let i=0;i<n;i++){ const a=pts[Math.max(i-1,0)], c=pts[Math.min(i+1,n-1)]; let dx=c[0]-a[0], dz=c[1]-a[1]; const l=Math.hypot(dx,dz)||1; q.push([pts[i][0]+dz/l*off, pts[i][1]-dx/l*off]); } return q; }
function pertoDeRua(x,z,f){
  for(const r of ruas){ if(r.pe) continue; const b=r.bb; if(x<b[0]-30||x>b[2]+30||z<b[1]-30||z>b[3]+30) continue;
    for(let i=0;i<r.pts.length-1;i++){ const a=r.pts[i], c=r.pts[i+1], vx=c[0]-a[0], vz=c[1]-a[1]; let t=((x-a[0])*vx+(z-a[1])*vz)/(vx*vx+vz*vz||1); t=Math.max(0,Math.min(1,t));
      if(Math.hypot(x-a[0]-vx*t,z-a[1]-vz*t)<r.w/2+CALCADA+f) return true; } }
  return false;
}
function lotesVazios(){
  const cand=[];
  const vias=ruas.filter(r=>!r.pe&&COM_CALCADA.has(r.tipo)).sort((a,b)=>(a.pts[0][0]+a.pts[0][1])-(b.pts[0][0]+b.pts[0][1]));   // ordem fixa: mesmo id sempre
  for(const r of vias) for(const lado of [1,-1]){
    const q=paralela(r.pts, lado*(r.w/2+GUIA+CALCADA+0.6));
    for(let i=0;i<q.length-1;i++){
      const a=q[i], b=q[i+1], L=Math.hypot(b[0]-a[0],b[1]-a[1]); if(L<W+4) continue;
      const t=[(b[0]-a[0])/L,(b[1]-a[1])/L], n0=[-t[1],t[0]];
      // fundo do lote = lado que se afasta do eixo da rua
      const meio=[(a[0]+b[0])/2,(a[1]+b[1])/2], e0=r.pts[i], e1=r.pts[i+1]||e0, eixo=[(e0[0]+e1[0])/2,(e0[1]+e1[1])/2];
      const nn=((meio[0]-eixo[0])*n0[0]+(meio[1]-eixo[1])*n0[1])>=0?n0:[-n0[0],-n0[1]];
      for(let s=2; s+W<L-2; s+=W+2){
        let A=[a[0]+t[0]*s, a[1]+t[1]*s], tt=t;
        if(nn[0]*(-tt[1])+nn[1]*tt[0]<0){ A=[A[0]+tt[0]*W, A[1]+tt[1]*W]; tt=[-tt[0],-tt[1]]; }   // garante n = esquerda de t (casa com a rotação do grupo)
        const cx=A[0]+tt[0]*W/2+nn[0]*D/2, cz=A[1]+tt[1]*W/2+nn[1]*D/2;
        if(Math.hypot(cx,cz)>1100||cx<LX0+30||cx>LX1-30||cz<LZ0+30||cz>LZ1-30) continue;
        cand.push({A,t:tt,n:nn,cx,cz});
      }
    }
  }
  cand.sort((p,q)=>Math.hypot(p.cx,p.cz)-Math.hypot(q.cx,q.cz));     // primeiro os perto do centro
  // prédios de comércio que saíram (predios.js): para refazer os 70 terrenos de antes IGUAIS (os ids
  // são a posição e têm dono no banco), eles contam como prédio na primeira passada
  const removido=(x,z)=>comerciosRemovidos.some(p=>{ const b=p.bb; return x>=b[0]&&x<=b[2]&&z>=b[1]&&z<=b[3]&&dentroPoly(x,z,p.pts); });
  const oculto=(x,z)=>[...prediosOcultos,...ocultosMarcos].some(p=>{ const b=p.bb; return x>=b[0]&&x<=b[2]&&z>=b[1]&&z<=b[3]&&dentroPoly(x,z,p.pts); });   // saiu da tela, mas os terrenos contam como prédio
  const livreCom=(c,bloq,dd=D)=>{ for(let u=0.5;u<=W-0.5;u+=2.75) for(let v=0.5;v<=dd-0.5;v+=2.9){
      const x=c.A[0]+c.t[0]*u+c.n[0]*v, z=c.A[1]+c.t[1]*u+c.n[1]*v;
      if(bloq(x,z)||noCampo(x,z,3)||substituidoPorMarco(x,z,'muro',0)||(v>1&&pertoDeRua(x,z,0.2))) return false; }
    return true; };
  const tocaRemovido=c=>{ for(let u=0.5;u<=W-0.5;u+=2.75) for(let v=0.5;v<=D-0.5;v+=2.9) if(removido(c.A[0]+c.t[0]*u+c.n[0]*v, c.A[1]+c.t[1]*u+c.n[1]*v)) return true; return false; };
  const ok=[];
  for(const c of cand){
    if(ok.length>=70) break;
    if(ok.some(o=>Math.hypot(o.cx-c.cx,o.cz-c.cz)<16)) continue;
    if(livreCom(c,(x,z)=>bloqueado(x,z)||removido(x,z)||oculto(x,z))) ok.push(c);
  }
  // segunda passada: terrenos novos onde havia comércio (sem encostar nos de antes)
  const novos=[];
  for(const c of cand){
    if(novos.length>=LIMITE_NOVOS) break;
    if(ok.some(o=>Math.hypot(o.cx-c.cx,o.cz-c.cz)<16)||novos.some(o=>Math.hypot(o.cx-c.cx,o.cz-c.cz)<16)) continue;
    if(tocaRemovido(c)&&livreCom(c,(x,z)=>bloqueado(x,z)||oculto(x,z))) novos.push(c);
  }
  // terceira passada (21/11, pedido do Maicon): terrenos de outros tamanhos onde ainda há espaço —
  // pequeno 12×16 e grande 12×36 (lote fundo). Vêm DEPOIS: os ids dos terrenos de sempre não mudam.
  const todos=[...ok,...novos], extras=[];
  const dentroDe=(o,x,z,folga=1)=>{ const dx=x-o.A[0], dz=z-o.A[1], u=dx*o.t[0]+dz*o.t[1], v=dx*o.n[0]+dz*o.n[1]; return u>-folga&&u<W+folga&&v>-folga&&v<(o.d||D)+folga; };
  const encosta=(c,dd)=>{ for(let u=0;u<=W;u+=2) for(let v=0;v<=dd;v+=2){ const x=c.A[0]+c.t[0]*u+c.n[0]*v, z=c.A[1]+c.t[1]*u+c.n[1]*v;
      if([...todos,...extras].some(o=>dentroDe(o,x,z))) return true; } return false; };
  let nP=0, nG=0;
  for(const c of cand){
    if(nP>=LIMITE_PEQ&&nG>=LIMITE_GRA) break;
    const sorteio=Math.abs(Math.sin(c.cx*12.9898+c.cz*78.233)*43758.5453)%1;              // fixo pela posição
    for(const dd of sorteio<0.5?[36,16]:[16,36]){
      if(dd===36&&nG>=LIMITE_GRA||dd===16&&nP>=LIMITE_PEQ) continue;
      if(encosta(c,dd)||!livreCom(c,(x,z)=>bloqueado(x,z)||removido(x,z)||oculto(x,z),dd)) continue;
      const cx=c.A[0]+c.t[0]*W/2+c.n[0]*dd/2, cz=c.A[1]+c.t[1]*W/2+c.n[1]*dd/2;
      extras.push({ ...c, d:dd, cx, cz }); if(dd===36) nG++; else nP++; break; }
  }
  return [...ok,...novos,...extras];
}
const LIMITE_NOVOS=200, LIMITE_PEQ=40, LIMITE_GRA=30;
function dentroPoly(x,z,pts){ let c=false; for(let i=0,j=pts.length-1;i<pts.length;j=i++){ const a=pts[i],b=pts[j]; if((a[1]>z)!==(b[1]>z)&&x<(b[0]-a[0])*(z-a[1])/(b[1]-a[1])+a[0]) c=!c; } return c; }

/* ───────── placa ───────── */
const GEO_POSTES=mergeGeometries([-0.9,0.9].map(x=>new THREE.BoxGeometry(0.1,1.4,0.1).translate(x,0.7,0)),false), MAT_POSTE=new THREE.MeshLambertMaterial({color:0x6b4f36});
function placa(l1,l2,cor){
  const t=texCache('placa|'+l1+'|'+l2+'|'+cor,()=>{ const [c,k]=telaTex(512,256);
  k.fillStyle=cor; k.fillRect(0,0,512,256); k.strokeStyle='#fff'; k.lineWidth=12; k.strokeRect(8,8,496,240);
  k.fillStyle='#fff'; k.textAlign='center'; let fs=92; k.font=`900 ${fs}px system-ui,sans-serif`; while(k.measureText(l1).width>460&&fs>40){ fs-=4; k.font=`900 ${fs}px system-ui,sans-serif`; } k.fillText(l1,256,118);
  k.font='800 66px system-ui,sans-serif'; k.fillText(l2,256,206);
  const t=new THREE.CanvasTexture(c); t.colorSpace=THREE.SRGBColorSpace; return t; });
  const g=new THREE.Group();
  const quadro=new THREE.Mesh(new THREE.PlaneGeometry(2.4,1.2),new THREE.MeshBasicMaterial({map:t,side:THREE.DoubleSide})); quadro.position.y=1.9; g.add(quadro);
  g.add(new THREE.Mesh(GEO_POSTES,MAT_POSTE));   // os 2 postes numa malha, material único (eram 2 objetos e 2 materiais por placa)
  return g;
}
const matChao=new THREE.MeshBasicMaterial(flat({color:0x9c8a6a,transparent:true,opacity:0.35}));
const matEstaca=new THREE.MeshLambertMaterial({color:0xf97316});
const geoEstacas=new Map();   // peso (03/12): as 4 estacas do lote numa malha só (eram 4 objetos por lote)
function estacas(w,d){ const k=w+'x'+d; if(!geoEstacas.has(k)) geoEstacas.set(k,mergeGeometries([[0,0],[w,0],[0,d],[w,d]].map(([x,z])=>new THREE.BoxGeometry(0.12,0.9,0.12).translate(x,0.45,z)),false)); return geoEstacas.get(k); }

function montarLote(c,idx){
  const id=Math.round(c.cx)+'_'+Math.round(c.cz);
  const grupo=new THREE.Group(); grupo.position.set(c.A[0],0,c.A[1]); grupo.rotation.y=Math.atan2(-c.t[1],c.t[0]);   // local +x = frente (t), +z = fundo (n)
  // chão do lote (também é o alvo do raio da construção)
  const w=c.w||W, d=c.d||D;                                        // lote especial (posto, balada) tem tamanho próprio
  const chao=new THREE.Mesh(new THREE.PlaneGeometry(w,d,3,6).rotateX(-Math.PI/2).translate(w/2,0,d/2),matChao); chao.renderOrder=-6.6; grupo.add(chao);
  grupo.add(new THREE.Mesh(estacas(w,d),matEstaca));
  const l={id, A:c.A, t:c.t, n:c.n, preco:c.preco||Math.round((w*d*(22+((idx*37)%17)))/500)*500, w, d, especial:c.especial||null, grupo, chao, placa:null, blocos:new Map(), ocupa:new Set(), inst:[]};
  l.cx=c.cx; l.cz=c.cz;
  scene.add(grupo); trocarPlaca(l);
  // terreno já comprado neste navegador
  const s=salvo.terrenos[id]; if(s){ for(const [i,j,k,tp] of s.blocos||[]) l.blocos.set(i+','+j+','+k,tp); refazer(l); }
  lotes.push(l);
}
const meu=l=>nuvem.ok?l.dono===nuvem.uid:!!salvo.terrenos[l.id];
const meuNome=()=>{ try{ return (localStorage.getItem('matelandia3d.nome')||'').trim()||'Visitante'; }catch(e){ return 'Visitante'; } };
function trocarPlaca(l){
  if(l.placa) l.grupo.remove(l.placa);
  l.placa=null; if(meu(l)||l.dono) return;                         // comprado (por você ou outro): a placa sai
  l.placa=placa(l.especial?'À VENDA':`VENDE-SE ${l.w}×${l.d}`,fmt(l.preco),l.especial?'#a21caf':'#15803d');
  l.placa.position.set(l.w/2,0,0.8); l.placa.rotation.y=Math.PI;   // de frente para a rua
  l.grupo.add(l.placa);
}

/* ───────── blocos do lote: uma InstancedMesh por tipo ───────── */
const M4=new THREE.Matrix4(), V3=new THREE.Vector3(), QY=new THREE.Quaternion(), EY=new THREE.Vector3(0,1,0), UM=new THREE.Vector3(1,1,1);
function refazer(l){
  for(const m of l.inst) l.grupo.remove(m); l.inst=[];
  const porTipo=BLOCOS.map(()=>[]); l.ocupa=new Set();
  for(const [k,v] of l.blocos){ const [i,j,y]=k.split(',').map(Number), tp=tipoDe(v); porTipo[tp].push([i,j,y,giroDe(v)]); if(y<=1&&!BLOCOS[tp].passa) l.ocupa.add(i+','+j); }
  porTipo.forEach((lista,tp)=>{ if(!lista.length) return;
    const im=new THREE.InstancedMesh(GEO[forma(tp)],mats[tp],lista.length); im.userData.tipo=tp; im.userData.celulas=lista;
    lista.forEach(([i,j,y,g],n)=>{ M4.compose(V3.set(i+0.5,y+0.5,j+0.5),QY.setFromAxisAngle(EY,g?Math.PI/2:0),UM); im.setMatrixAt(n,M4); });
    im.instanceMatrix.needsUpdate=true; l.grupo.add(im); l.inst.push(im); });
  if(meu(l)&&salvo.terrenos[l.id]){ salvo.terrenos[l.id].blocos=[...l.blocos].map(([k,tp])=>[...k.split(',').map(Number),tp]); salvar(); }
}
// bloco no chão/primeiro andar bloqueia passagem (pessoa, carro, polícia)
function bloqueiaBloco(x,z){
  for(const l of lotes){ if(!l.ocupa.size&&!l.ocupaNeg&&!l.ocupaEsp) continue;
    const dx=x-l.A[0], dz=z-l.A[1], u=dx*l.t[0]+dz*l.t[1], v=dx*l.n[0]+dz*l.n[1];
    if(u<0||v<0||u>=l.w||v>=l.d) continue;
    if(l.ocupaEsp?.(u,v)) return true;
    const cel=Math.floor(u)+','+Math.floor(v); if(l.ocupa.has(cel)||l.ocupaNeg?.has(cel)) return true; }
  return false;
}

/* ───────── compra, modo construção ───────── */
export const obra={ ativa:false, lote:null, tipo:0, tirar:false, giro:0 };
function loteEm(x,z,margem=0){
  for(const l of lotes){ const dx=x-l.A[0], dz=z-l.A[1], u=dx*l.t[0]+dz*l.t[1], v=dx*l.n[0]+dz*l.n[1];
    if(u>=-margem&&v>=-margem-3&&u<=l.w+margem&&v<=l.d+margem) return l; }
  return null;
}
let aviso=null;
// celular não tem teclado: o aviso fala do botão em vez da tecla
const TOQUE=matchMedia('(pointer:coarse)').matches;
const semTecla=t=>!TOQUE?t:t.replace(/ ?C para construir/,' Toque em 🧱 Construir').replace(/V para cuidar dele/,'toque em 🏪 Negócio')
  .replace(/\(B\)/,'(💰 Comprar terreno)').replace(/aperte B/,'toque em 💰 Comprar terreno').replace(/\(L leva até ele\)/,'(🏠 Meu terreno leva até ele)');
function avisar(t){ t=semTecla(t); const a=$('aviso'); a.textContent=t; a.style.opacity=1; clearTimeout(aviso); aviso=setTimeout(()=>a.style.opacity=0,2500); }
let comprando=false;
export async function comprar(x,z){
  const l=loteEm(x,z,1); if(!l) return false;
  if(meu(l)){ avisar('Este terreno já é seu'); return true; }
  if(l.dono){ avisar(`Terreno de ${l.donoNome||'outro jogador'}`); return true; }
  if(salvo.saldo<l.preco){ avisar(`Saldo insuficiente (${fmt(salvo.saldo)})`); return true; }
  if(comprando) return true;
  const naNuvem=nuvem.ok;
  if(naNuvem){ comprando=true; avisar('Comprando…'); const retomado=l.vencido, ate=agora()>=TAXA.inicio?Math.round(agora()+TAXA.periodo):0;
    const r=await tomarLote(l.id, meuNome(), ate);
    if(r==='ok'&&retomado) await esvaziarLote(l.id);              // era de quem não pagou a taxa: sai o que ficou lá
    comprando=false;
    if(r!=='ok'){ avisar('Alguém comprou antes de você!'); return true; }
    l.dono=nuvem.uid; l.donoNome=meuNome(); }
  salvo.saldo-=l.preco; salvo.terrenos[l.id]=naNuvem?{blocos:[],de:nuvem.uid}:{blocos:[],local:true}; salvar(); hudSaldo(); trocarPlaca(l);
  avisar('Terreno comprado! C para construir'); return true;
}
export function alternarObra(x,z){
  if(obra.ativa){ sairObra(); return; }
  const l=loteEm(x,z,0); if(!l||!meu(l)){ avisar(l?'Compre o terreno primeiro (B)':'Entre no seu terreno para construir'); return; }
  if(l.especial){ avisar('Aqui o prédio já vem pronto: V para cuidar do negócio'); return; }
  if(l.negocio){ avisar('Aqui funciona o seu negócio: V para cuidar dele'); return; }
  obra.ativa=true; obra.lote=l; $('barra').style.display='flex'; fantasma.visible=true; marcarBarra();
}
function sairObra(){ obra.ativa=false; obra.lote=null; $('barra').style.display='none'; fantasma.visible=false; }

// dica do que dá para fazer aqui (no seu terreno com taxa atrasada, avisa junto)
export function dicaTerreno(x,z){
  const t=dicaBase(x,z); if(!t||obra.ativa) return t;
  const l=loteEm(x,z,1); if(!l||!meu(l)||!nuvem.ok||agora()<=pagoAte(l)) return t;
  return `${t} · ⚠️ taxa atrasada (${fmt(semanasDevidas(l)*taxaDe(l))}): perde em ${diasPara(l)} dia${diasPara(l)>1?'s':''}`;
}
function dicaBase(x,z){
  const l=loteEm(x,z,1); if(!l) { if(obra.ativa) sairObra(); return ''; }
  if(obra.ativa) return 'Clique: colocar · Direito: tirar · 1–8 blocos · 9 porta · 0 janela · P piso · C: sair · V: negócio';
  if(l.especial&&ganchos.especial) return ganchos.especial(l);
  const neg=ganchos.dica?.(l); if(neg) return neg;
  if(!meu(l)&&l.dono) return `Terreno de ${l.donoNome||'outro jogador'}`;
  const tam=l.d<20?'pequeno':l.d>30?'grande':'médio';
  return meu(l)?'C construir · V construir casa ou negócio':`B comprar terreno ${tam} ${l.w}×${l.d} m (${fmt(l.preco)}) · taxa ${fmt(taxaDe(l))}/semana · saldo ${fmt(salvo.saldo)}`;
}

/* ───────── taxa dos terrenos (28/12, pedido do Maicon) ─────────
   10% do preço por semana real, a partir de TAXA.inicio. O débito é automático com o jogo aberto (inclusive as
   semanas que passaram com ele fechado). Faltou saldo: fica devendo e o sininho avisa. Com 30 dias de atraso o
   terreno perde o dono para todos: a construção e o negócio somem e a placa VENDE-SE volta.
   lotes/{id}/ate = pago até (ms); terreno sem esse campo conta como pago até TAXA.inicio. */
const pagoAte=l=>l.ate||TAXA.inicio;
const venceu=l=>!!l.bruto&&agora()>pagoAte(l)+TAXA.tolerancia;
export const taxaDe=l=>Math.max(10,Math.round(l.preco*TAXA.parte/10)*10);
const semanasDevidas=l=>Math.max(0,Math.ceil((agora()-pagoAte(l))/TAXA.periodo));
const diasPara=l=>Math.max(1,Math.ceil((pagoAte(l)+TAXA.tolerancia-agora())/864e5));
const dataBR=t=>new Date(t).toLocaleDateString('pt-BR',{day:'2-digit',month:'2-digit'});
const CH_TAXA='matelandia3d.taxa';
let cobrando=false;
async function cobrarTaxas(){
  if(cobrando||!nuvem.ok||!contaPronta||!lotesLidos) return;
  const meus=lotes.filter(meu); if(!meus.length) return;
  let av={}; try{ av=JSON.parse(localStorage.getItem(CH_TAXA))||{}; }catch(e){}
  const guardar=()=>{ try{ localStorage.setItem(CH_TAXA,JSON.stringify(av)); }catch(e){} };
  if(agora()<TAXA.inicio){                                         // ainda não começou: explica uma vez
    if(!av.explicou){ av.explicou=1; guardar(); const s=meus.reduce((a,l)=>a+taxaDe(l),0);
      notificar('🏛️',`A partir de ${dataBR(TAXA.inicio)} cada terreno paga taxa toda semana. A sua soma ${fmt(s)}. Sai do saldo sozinha; com 30 dias de atraso o terreno volta à venda.`); }
    return; }
  const devidos=meus.filter(l=>semanasDevidas(l)>0).sort((a,b)=>pagoAte(a)-pagoAte(b)); if(!devidos.length) return;   // o mais atrasado primeiro
  cobrando=true; let pago=0, n=0; const uid=nuvem.uid;
  try{
    for(const l of devidos){
      const q=Math.min(semanasDevidas(l),Math.floor(salvo.saldo/taxaDe(l))); if(q<1) continue;
      const ate=Math.round(pagoAte(l)+q*TAXA.periodo), v=q*taxaDe(l);
      if(!await pagarLote(l.id,ate)) break;                          // sem confirmação do banco não debita
      if(uid!==nuvem.uid||!contaPronta) return;                      // trocou de conta no meio
      l.ate=ate; ganhar(-v); pago+=v; n++; }
    if(n) notificar('🏛️',`Taxa paga: ${fmt(pago)} (${n} terreno${n>1?'s':''}).`);
    const falta=devidos.filter(l=>meu(l)&&semanasDevidas(l)>0), hoje=dataBR(agora());
    if(falta.length&&av.dia!==hoje){ av.dia=hoje; guardar();        // no máximo um aviso de dívida por dia
      const tot=falta.reduce((a,l)=>a+semanasDevidas(l)*taxaDe(l),0), d=Math.min(...falta.map(diasPara));
      const txt=`Taxa atrasada: faltam ${fmt(tot)} em ${falta.length} terreno${falta.length>1?'s':''}. O primeiro volta à venda em ${d} dia${d>1?'s':''}.`;
      notificar('⚠️',txt); avisar(txt); }
  } finally{ cobrando=false; }
}
let lotesLidos=false;
// passa o que está no banco para o lote, já descontando quem perdeu o prazo
function aplicarDono(l){
  const d=l.bruto, antes=l.dono; l.ate=typeof d?.ate==='number'?d.ate:0; const v=venceu(l), mudou=v!==!!l.vencido; l.vencido=v;
  l.dono=v?null:d?.dono||null; l.donoNome=v?'':d?.nome||'';
  if(mudou&&l.blocosBanco){ l.blocos=v?new Map():l.blocosBanco; refazer(l); }
  if(mudou||antes!==l.dono||!l.placa) trocarPlaca(l);
  if(obra.ativa&&obra.lote===l&&!meu(l)) sairObra();
  return mudou;
}
function conferirPerdidos(){ if(comprando) return;
  const perdidos=lotes.filter(l=>{ const s=salvo.terrenos[l.id]; return s&&!s.local&&s.de===nuvem.uid&&!meu(l); });
  if(!perdidos.length) return;
  for(const l of perdidos){ delete salvo.terrenos[l.id]; if(salvo.negocios) delete salvo.negocios[l.id]; if(salvo.especiais) delete salvo.especiais[l.id]; }
  salvar(); const n=perdidos.length;
  notificar('🏛️',n>1?`Você perdeu ${n} terrenos por falta de pagamento da taxa.`:'Você perdeu um terreno por falta de pagamento da taxa.');
}
const marcarMeus=()=>{ if(comprando) return; for(const l of lotes) if(meu(l)){ const s=salvo.terrenos[l.id]??={blocos:[]}; s.de=nuvem.uid; delete s.local; } };

/* ───────── mira: raio do mouse até o lote ───────── */
const ray=new THREE.Raycaster(), ndc=new THREE.Vector2();
const fantasma=new THREE.Mesh(geoBloco,new THREE.MeshBasicMaterial({color:0xffffff,transparent:true,opacity:0.35,depthWrite:false}));
fantasma.add(new THREE.LineSegments(new THREE.EdgesGeometry(geoBloco),new THREE.LineBasicMaterial({color:0xf97316})));
fantasma.visible=false;
let alvo=null;   // {lote, por:[i,j,k] (onde colocar), tira:[i,j,k] (o que tirar)}
function mirar(cx,cy){
  const l=obra.lote; if(!l) return;
  const r=cv.getBoundingClientRect(); ndc.set((cx-r.left)/r.width*2-1, -(cy-r.top)/r.height*2+1);
  ray.setFromCamera(ndc,camera); ray.ray.origin.y-=altura(l.cx,l.cz);   // relevo: o terreno é testado plano, a câmera está no alto do morro
  const hit=ray.intersectObjects([...l.inst,l.chao],false)[0];
  alvo=null; fantasma.visible=false; if(!hit) return;
  let por, tira=null;
  if(hit.object.isInstancedMesh){
    const c=hit.object.userData.celulas[hit.instanceId], f=hit.face.normal, n=c[3]?{x:f.z,y:f.y,z:-f.x}:f;   // peça girada: gira a normal junto
    tira=c.slice(0,3);
    if(BLOCOS[hit.object.userData.tipo].forma==='piso'&&n.y>0.5) por=c.slice(0,3);                         // em cima do piso: na mesma célula
    else por=[c[0]+Math.round(n.x),c[1]+Math.round(n.z),c[2]+Math.round(n.y)];
  }
  else { const p=l.grupo.worldToLocal(hit.point.clone()); por=[Math.floor(p.x),Math.floor(p.z),0]; }
  // porta e janela de frente para a câmera: olhando ao longo do fundo do lote, a peça fica de lado a lado
  const d0=l.grupo.worldToLocal(camera.position.clone()), d1=l.grupo.worldToLocal(hit.point.clone());
  obra.giro=Math.abs(d1.z-d0.z)>=Math.abs(d1.x-d0.x)?0:1;
  const dentro=c=>c[0]>=0&&c[1]>=0&&c[0]<Math.min(W,l.w)&&c[1]<Math.min(D,l.d)&&c[2]>=0&&c[2]<ALT;   // lote pequeno: só até o fundo dele
  if(!dentro(por)) por=null;
  alvo={por,tira};
  const mostra=obra.tirar?tira:por; if(!mostra) return;
  if(fantasma.parent!==l.grupo) l.grupo.add(fantasma);
  const fm=obra.tirar?'bloco':forma(obra.tipo), [sx,sy,sz,oy]=ESCALA_FANTASMA[fm], gira=fm==='porta'||fm==='janela'?obra.giro:0;
  fantasma.position.set(mostra[0]+0.5,mostra[2]+0.5+oy,mostra[1]+0.5); fantasma.scale.set(sx,sy,sz).multiplyScalar(obra.tirar?1.04:1); fantasma.rotation.y=gira?Math.PI/2:0;
  fantasma.material.color.setHex(obra.tirar?0xff4444:0xffffff); fantasma.visible=true;
}
function agir(tirar){
  const l=obra.lote; if(!l||!alvo) return;
  if(tirar){ if(alvo.tira){ const k=alvo.tira.join(','); l.blocos.delete(k); refazer(l); tirarBloco(l.id,k); } }
  else if(alvo.por){
    const [i,j,y]=alvo.por, k=alvo.por.join(','), fm=forma(obra.tipo);
    if(l.blocos.size>=6000) return avisar('Limite de blocos neste terreno');
    const abaixo=l.blocos.get(i+','+j+','+(y-1));
    if(abaixo!==undefined&&forma(tipoDe(abaixo))==='porta') return avisar('Aí é a parte de cima da porta');
    if(fm==='porta'&&(y+1>=ALT||l.blocos.has(i+','+j+','+(y+1)))) return avisar('A porta precisa de 2 de altura livres');
    if(l.blocos.has(k)&&forma(tipoDe(l.blocos.get(k)))!=='piso') return;                          // só o piso pode ser substituído
    const gira=(fm==='porta'||fm==='janela')&&obra.giro?100:0;
    l.blocos.set(k,obra.tipo+gira); refazer(l); porBloco(l.id,k,obra.tipo+gira); dispatchEvent(new Event('matelandia:bloco')); }
}
let ini=null;
cv.addEventListener('pointerdown',e=>{ ini={x:e.clientX,y:e.clientY,b:e.button}; });
cv.addEventListener('pointermove',e=>{ if(obra.ativa&&e.pointerType==='mouse') mirar(e.clientX,e.clientY); });
cv.addEventListener('pointerup',e=>{
  if(!obra.ativa||!ini) return; const m=Math.hypot(e.clientX-ini.x,e.clientY-ini.y), b=ini.b; ini=null;
  if(m>6) return;                                                   // foi arrasto de câmera, não clique
  mirar(e.clientX,e.clientY); agir(b===2||obra.tirar);
});
cv.addEventListener('contextmenu',e=>{ if(obra.ativa) e.preventDefault(); });
addEventListener('keydown',e=>{
  if(!obra.ativa) return;
  const n=parseInt(e.key); if(n>=1&&n<=8){ obra.tipo=n-1; obra.tirar=false; marcarBarra(); }
  const ex=BLOCOS.findIndex(b=>b.tecla&&b.tecla===e.key.toLowerCase()); if(ex>=0){ obra.tipo=ex; obra.tirar=false; marcarBarra(); }
  if(e.code==='Escape'){ sairObra(); e.stopImmediatePropagation(); }
},true);

/* ───────── barra de blocos ───────── */
function montarBarra(){
  const b=$('barra'); b.replaceChildren();
  BLOCOS.forEach((bl,i)=>{ const d=document.createElement('button'); d.className='bloco'; d.title=bl.nome;
    const img=document.createElement('canvas'); img.width=img.height=40; img.getContext('2d').drawImage(bl.t.image,0,0,40,40);
    const n=document.createElement('span'); n.textContent=i<8?i+1:(bl.tecla||'').toUpperCase(); d.append(img,n);
    d.onclick=ev=>{ obra.tipo=i; obra.tirar=false; marcarBarra(); ev.currentTarget.blur(); }; b.append(d); });
  const t=document.createElement('button'); t.id='tirar'; t.textContent='Tirar'; t.onclick=ev=>{ obra.tirar=!obra.tirar; marcarBarra(); ev.currentTarget.blur(); }; b.append(t);
}
function marcarBarra(){ [...$('barra').querySelectorAll('.bloco')].forEach((d,i)=>d.classList.toggle('sel',i===obra.tipo&&!obra.tirar)); $('tirar').classList.toggle('sel',obra.tirar); }

// peso (13/12, auditoria): os 268 terrenos somavam ~4.100 malhas desenhadas o tempo todo, mesmo do outro lado
// da cidade (~70% das chamadas de desenho). Longe da câmera o grupo inteiro some; o lote continua existindo
// (dono, blocos, colisão e raio da obra não dependem de estar visível). A obra aberta nunca some.
const LOTE_VISTO=porModo(260,150);
export function lotesPerto(cx,cz){
  for(const l of lotes){ const r=LOTE_VISTO+Math.hypot(l.w,l.d)/2;
    const ve=l===obra.lote||(l.cx-cx)**2+(l.cz-cz)**2<r*r;
    if(l.grupo.visible!==ve) l.grupo.visible=ve; }
}
export function iniciarTerrenos(){
  definirBloqueioExtra(bloqueiaBloco);
  lotesVazios().forEach(montarLote);
  ESPECIAIS.forEach((e,i)=>montarLote(comoLote(e),i));   // DEPOIS dos comuns: os ids dos terrenos de sempre não mudam
  montarBarra(); hudSaldo();
  ligarNuvem().catch(e=>console.warn('mundo compartilhado:',e));
  return lotes.length;
}

/* ───────── mundo compartilhado ───────── */
async function ligarNuvem(){
  // o que estava só neste navegador (antes do Firebase): guarda para subir se o terreno ainda estiver livre
  const locais=new Map(Object.entries(salvo.terrenos).map(([id,t])=>[id,new Map((t.blocos||[]).map(([i,j,k,tp])=>[i+','+j+','+k,tp]))]));
  if(!await conectarNuvem()){ console.info('mundo compartilhado indisponível: construções só neste navegador'); return; }
  carregarConta();
  const porId=new Map(lotes.map(l=>[l.id,l]));
  let primeira=true;
  ouvirLotes(async donos=>{
    for(const l of lotes){ l.bruto=donos[l.id]||null; aplicarDono(l); }
    lotesLidos=true; conferirPerdidos(); dispatchEvent(new Event('matelandia:lotes'));
    if(!primeira){ marcarMeus(); return; } primeira=false;
    // migração: terrenos comprados antes, neste navegador
    // (só os comprados sem internet; os da nuvem que sumiram foram perdidos pela taxa, não voltam de graça)
    for(const [id,bl] of locais){ const l=porId.get(id); if(!l||!salvo.terrenos[id]?.local) continue;
      if(l.dono===nuvem.uid){ continue; }
      if(!l.dono&&!l.vencido&&await tomarLote(id, meuNome(), agora()>=TAXA.inicio?Math.round(agora()+TAXA.periodo):0)==='ok'){ l.dono=nuvem.uid; l.donoNome=meuNome(); trocarPlaca(l); subirBlocos(id, bl); continue; }
      delete salvo.terrenos[id]; ganhar(l.preco); avisar('Um terreno seu já tinha dono: dinheiro devolvido'); }
    marcarMeus(); salvar(); cobrarTaxas();
  });
  // o prazo também passa com o jogo aberto
  setInterval(()=>{ let m=false; for(const l of lotes) if(aplicarDono(l)) m=true; if(m){ conferirPerdidos(); dispatchEvent(new Event('matelandia:lotes')); } cobrarTaxas(); },60e3);
  // só aceita o que o jogo sabe desenhar: dado estragado no banco não pode travar o jogo de ninguém
  const valido=(k,v)=>{ if(!Number.isInteger(v)||v<0||tipoDe(v)>=BLOCOS.length||v>=100+BLOCOS.length) return false;
    const c=k.split(',').map(Number); return c.length===3&&c.every(Number.isInteger)&&c[0]>=0&&c[0]<W&&c[1]>=0&&c[1]<D&&c[2]>=0&&c[2]<ALT; };
  // entrou/saiu da conta Google: o dono muda de identidade → refaz placas e quem pode construir
  aoTrocarConta((n,mudou)=>{ if(!mudou) return; carregarConta();
    for(const l of lotes) trocarPlaca(l); marcarMeus();
    if(obra.ativa&&!meu(obra.lote)) sairObra(); salvar(); });
  for(const l of lotes) ouvirBlocos(l.id, m=>{ for(const [k,v] of m) if(!valido(k,v)) m.delete(k); if(m.size>6000) return; l.blocosBanco=m; l.blocos=l.vencido?new Map():m; refazer(l); });
}
export const lotesMeus=()=>lotes.filter(meu);
export const meuLoteEm=(x,z)=>{ const l=loteEm(x,z); return l&&meu(l)?l:null; };   // garagem.js
// para o minimapa e o "ir ao terreno": cantos do lote, centro e um ponto na calçada da frente
const desenhoLote=l=>{ const c=(u,v)=>[l.A[0]+l.t[0]*u+l.n[0]*v, l.A[1]+l.t[1]*u+l.n[1]*v];
  return { id:l.id, cantos:[c(0,0),c(l.w,0),c(l.w,l.d),c(0,l.d)], centro:c(l.w/2,l.d/2), frente:c(l.w/2,-1.5), esp:l.especial?.tipo||null, ic:ganchos.icone?.(l)||null }; };
export const terrenosNoMapa=()=>({ meus:lotes.filter(meu).map(desenhoLote), outros:lotes.filter(l=>l.dono&&!meu(l)).map(desenhoLote), livres:lotes.filter(l=>!l.dono&&!meu(l)).map(desenhoLote) });
export { avisar as avisarTerreno };
// para o negocios.js (sem import circular: ele registra a dica aqui)
export const ganchos={ dica:null, especial:null, acaoEspecial:null, icone:null };
// tira todos os blocos do terreno (para abrir um negócio no lugar)
export function limparBlocos(l){ if(!meu(l)) return; for(const k of [...l.blocos.keys()]) tirarBloco(l.id,k); l.blocos.clear(); refazer(l); }
export { sairObra };
export { meu, salvo, salvar, loteEm, W as LARG_LOTE, D as FUNDO_LOTE, meuNome };
