// 🛵 Motoboys entregadores (14/12, pedido do Maicon: "os motoboy entregador de lanche fazendo as correrias").
// Moto urbana de IA (urbana.glb) com o baú de entrega nas costas e o piloto de capacete. Cada um faz o ciclo:
// vai até uma lanchonete/pizzaria/pastelaria (de jogador, se tiver perto; senão um ponto de rua), espera o
// pedido, leva até a porta de uma casa, chama o cliente e volta para a próxima. Andam rápido, costurando:
// com carro na frente esperam pouco e passam pelo corredor. Só existem perto do jogador.
// Atropelado pelo jogador: cai, o lanche voa e ele reclama; levanta depois de alguns segundos.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { clone as clonarEsqueleto } from 'three/addons/utils/SkeletonUtils.js';
import { scene, $ } from './cena.js';
import { porModo } from './config.js';
import { rotaRuas } from './policia.js';
import { pontoNaRua } from './socorro.js';
import { prepararRodas, girarRodas, sentar, URBANA } from './moto.js';
import * as veic from './veiculos.js';
import { caixasVeiculos, empurrarFora, veiculoNaFrente } from './colisao.js';
import { lotes } from './terrenos.js';
import { casas } from './casas.js';
import { telaTex } from './canvastex.js';

const QTD=porModo(5,3), VEL=15, RAIO_NASCE=[80,220], RAIO_SOME=380, LADO=1.6;
const COMIDA=new Set(['lanchonete','pizzaria','pastelaria','padaria','acougue','sorveteria','bar']);
const PILOTOS=['male-casual-2-24','male-worker-24','male-punk-24','male-farmer-24'];
const CORES_MOTO=[0xdc2626,0x111827,0x1d4ed8,0xf5f5f4,0x15803d];
const FALA_PEGA=['Saindo o pedido?','Fala, chefe! Cadê o lanche?','Tô atrasado, bora!','Mais um pra conta!'];
const FALA_ENTREGA=['Ô de casa! Entrega!','Seu lanche chegou!','Pedido na porta!','Boa noite, entrega!','Tá quentinho ainda!'];
const FALA_CORRE=['Licença, licença!','Bi-bi!','Tô na correria!','Sai da frente que o lanche esfria!'];
const FALA_CAIU=['Meu lanche!!','O cliente vai me matar!','Tá louco? Olha a entrega!','Perdi a corrida, pô!'];
const loader=new GLTFLoader(); loader.setMeshoptDecoder(MeshoptDecoder);
const sorte=()=>Math.random(), sorteia=l=>l[(sorte()*l.length)|0];
let pronto=false, falar=()=>{}, moldeMoto=null, moldes=[], texBau=null;
export const motoboys=[];
let tAviso=0; function avisar(t){ const a=$('aviso'); if(!a) return; a.textContent=t; a.style.opacity=1; clearTimeout(tAviso); tAviso=setTimeout(()=>a.style.opacity=0,3500); }

function texturaBau(){
  const [cv,k]=telaTex(256,256);
  k.fillStyle='#dc2626'; k.fillRect(0,0,256,256); k.fillStyle='#facc15'; k.fillRect(0,170,256,44);
  k.textAlign='center'; k.textBaseline='middle'; k.font='110px "Segoe UI Emoji","Apple Color Emoji","Noto Color Emoji",sans-serif'; k.fillText('🍔',128,92);
  k.fillStyle='#111'; k.font='900 34px system-ui,sans-serif'; k.fillText('ENTREGA',128,192);
  const t=new THREE.CanvasTexture(cv); t.colorSpace=THREE.SRGBColorSpace; return t;
}

export async function iniciarMotoboys(fala, carregarModelo){
  falar=fala;
  const [m,...p]=await Promise.all([new Promise(ok=>loader.load('assets/veiculos/urbana.glb',g=>ok(g.scene),undefined,()=>ok(null))), ...PILOTOS.map(n=>carregarModelo(n).catch(()=>null))]);
  moldeMoto=m; moldes=p.filter(Boolean); if(!moldeMoto||!moldes.length) return;
  texBau=texturaBau();
  for(let i=0;i<QTD;i++) motoboys.push(montar(i));
  pronto=true;
}

function montar(i){
  const obj=moldeMoto.clone(true); obj.userData={...moldeMoto.userData}; obj.rotation.order='YXZ';
  const cor=new THREE.Color(CORES_MOTO[i%CORES_MOTO.length]);
  obj.traverse(o=>{ if(o.isMesh){ o.material=o.material.clone(); if(o.material.name!=='pneu') o.material.color.lerp(cor,0.55); } });
  const rodas=prepararRodas(obj);
  // baú de entrega na garupa (frente da moto = −Z, então a garupa fica em +Z)
  const mb=new THREE.MeshLambertMaterial({map:texBau}), ml=new THREE.MeshLambertMaterial({color:0xb91c1c});
  const bau=new THREE.Mesh(new THREE.BoxGeometry(0.46,0.44,0.44),[ml,ml,ml,ml,mb,mb]);   // as faces de trás e da frente com a marca
  bau.position.set(0,URBANA.banco+0.42,URBANA.selim+0.5); obj.add(bau);
  const md=moldes[i%moldes.length], boneco=clonarEsqueleto(md.cena), e=1.75/md.altura;
  boneco.scale.multiplyScalar(e); boneco.position.y=-md.base*e;
  boneco.traverse(o=>{ if(o.isMesh){ o.frustumCulled=false; o.material=o.material.clone(); if(!/skin|eye|hair|brow|face/i.test(o.material.name)) o.material.color.lerp(new THREE.Color(0x1f2937),0.5); } });   // jaqueta escura
  const corpo=new THREE.Group(); corpo.add(boneco);
  // capacete: esfera presa no osso da cabeça (attach guarda a posição de mundo)
  boneco.updateMatrixWorld(true); let cab=null; boneco.traverse(o=>{ if(!cab&&o.isBone&&/head/i.test(o.name)&&!/top|end|nub/i.test(o.name)) cab=o; });
  if(cab){ const pos=cab.getWorldPosition(new THREE.Vector3());
    const cap=new THREE.Mesh(new THREE.SphereGeometry(0.155,16,12),new THREE.MeshLambertMaterial({color:cor})); cap.scale.set(1,1.05,1.12); cap.position.set(pos.x,pos.y+0.07,pos.z); cab.attach(cap);
    const vis=new THREE.Mesh(new THREE.SphereGeometry(0.157,16,8,-0.9,1.8,1.1,0.75),new THREE.MeshLambertMaterial({color:0x111827})); vis.position.copy(cap.position); vis.scale.copy(cap.scale); vis.quaternion.copy(cap.quaternion); cab.add(vis); }
  obj.visible=corpo.visible=false; scene.add(obj,corpo);
  return { obj, corpo, bau, ...rodas, x:0, z:0, y:0.5, h:0, v:0, inc:0, ativo:false, posada:false, fase:'buscar', alvo:null, rota:null, ri:0,
    espera:0, parado:0, caido:0, fala:4+sorte()*6, cor:CORES_MOTO[i%CORES_MOTO.length] };
}

// lanchonete de jogador (calçada em frente, como nas entregas do jogador) ou ponto de rua
function lojaDeComida(x,z){
  const L=lotes.filter(l=>l.negocio&&COMIDA.has(l.negocio)).map(l=>[l.A[0]+l.t[0]*6-l.n[0]*2, l.A[1]+l.t[1]*6-l.n[1]*2])
    .filter(p=>{ const d=Math.hypot(p[0]-x,p[1]-z); return d>40&&d<450; });
  if(L.length&&sorte()<0.8) return L[(sorte()*L.length)|0];
  return pontoNaRua(x,z,80,300);
}
function casaPraEntregar(x,z){
  for(let t=0;t<30&&casas.length;t++){ const c=casas[(sorte()*casas.length)|0], p=c.porta||[c.cx,c.cz], d=Math.hypot(p[0]-x,p[1]-z);
    if(d>60&&d<400) return p; }
  return pontoNaRua(x,z,80,300);
}
function nascer(m,jog){
  const q=pontoNaRua(jog.x,jog.z,RAIO_NASCE[0],RAIO_NASCE[1]); if(!q) return;
  Object.assign(m,{ x:q[0], z:q[1], v:0, h:sorte()*Math.PI*2, ativo:true, posada:false, caido:0, espera:0, parado:0, rota:null });
  m.fase=sorte()<0.5?'buscar':'levar'; m.alvo=m.fase==='buscar'?lojaDeComida(m.x,m.z):casaPraEntregar(m.x,m.z);
  m.bau.visible=true; m.obj.visible=m.corpo.visible=true;
}
function sumir(m){ m.ativo=false; m.obj.visible=m.corpo.visible=false; }

function pilotar(m,dt){
  const [tx,tz]=m.alvo, dAlvo=Math.hypot(tx-m.x,tz-m.z);
  if(!m.rota){ m.rota=rotaRuas(m.x,m.z,tx,tz); m.ri=0; if(!m.rota.length) m.rota=[[tx,tz]]; }
  while(m.ri<m.rota.length&&Math.hypot(m.rota[m.ri][0]-m.x,m.rota[m.ri][1]-m.z)<4) m.ri++;
  let ax,az;
  if(m.ri>=m.rota.length||dAlvo<14){ ax=tx; az=tz; }
  else { // mão direita: mira um pouco à direita do eixo da rua (e mais ainda quando está costurando)
    const a=m.rota[Math.max(0,m.ri-1)], b=m.rota[m.ri], dx=b[0]-a[0], dz=b[1]-a[1], L=Math.hypot(dx,dz)||1, off=LADO+(m.costura||0);
    ax=b[0]-dz/L*off; az=b[1]+dx/L*off; }
  const dx=ax-m.x, dz=az-m.z, alvoH=Math.atan2(-dx,-dz); let dh=alvoH-m.h; dh=Math.atan2(Math.sin(dh),Math.cos(dh));
  m.h+=Math.max(-3*dt,Math.min(3*dt,dh));
  let vAlvo=Math.abs(dh)>0.7?6:Math.abs(dh)>0.3?10:VEL;
  if(dAlvo<20) vAlvo=Math.min(vAlvo,3+dAlvo*0.4);
  // correria: com carro na frente espera no máximo 1 s, depois abre para o corredor e passa
  const frente=veiculoNaFrente(m.x,m.z,m.h,2.5+m.v*0.6,0.7,caixasVeiculos(),c=>c.ref===m);
  if(frente){ m.espera+=dt; if(m.espera<1) vAlvo=Math.min(vAlvo,2); else { m.costura=-2.4; vAlvo=Math.min(vAlvo,8); if(m.fala<=0&&sorte()<0.02){ m.fala=6; falar(m,sorteia(FALA_CORRE),2); } } }
  else { m.espera=0; m.costura=(m.costura||0)*Math.max(0,1-dt*0.8); }
  m.v+=(vAlvo-m.v)*Math.min(1,dt*(vAlvo<m.v?4:1.8));
  m.x+=-Math.sin(m.h)*m.v*dt; m.z+=-Math.cos(m.h)*m.v*dt; m.inc=-dh*0.7;
  return dAlvo;
}

export function atualizarMotoboys(dt, jog){
  if(!pronto) return;
  const V=veic.dirigindo;
  for(const m of motoboys){
    if(!m.ativo){ if(sorte()<dt*0.5) nascer(m,jog); continue; }
    const dj=Math.hypot(m.x-jog.x,m.z-jog.z);
    if(dj>RAIO_SOME){ sumir(m); continue; }
    m.fala-=dt;
    if(m.caido>0){ m.caido-=dt; m.v=0; if(m.caido<=0){ m.bau.visible=true; m.rota=null; m.fase='buscar'; m.alvo=lojaDeComida(m.x,m.z); if(!m.alvo){ sumir(m); continue; } } }
    else if(m.parado>0){ m.v=Math.max(0,m.v-dt*8); m.parado-=dt;
      if(m.parado<=0){ m.rota=null;
        if(m.fase==='buscar'){ m.fase='levar'; m.alvo=casaPraEntregar(m.x,m.z); }
        else { m.fase='buscar'; m.alvo=lojaDeComida(m.x,m.z); }
        if(!m.alvo){ sumir(m); continue; } } }
    else {
      const d=pilotar(m,dt);
      if(d<3.5){ m.parado=m.fase==='buscar'?5+sorte()*4:4+sorte()*3; m.v=0;
        if(dj<40) falar(m,sorteia(m.fase==='buscar'?FALA_PEGA:FALA_ENTREGA),2.8); }
    }
    // atropelado pelo jogador (carro ou moto andando)
    if(V&&m.caido<=0&&Math.abs(V.v)>4&&Math.hypot(m.x-V.obj.position.x,m.z-V.obj.position.z)<(V.comp||3)/2+0.8){
      m.caido=7; m.v=0; m.bau.visible=false; falar(m,sorteia(FALA_CAIU),3); avisar('🛵 Você derrubou um motoboy! O lanche foi pro chão.'); }
    // ninguém atravessa carro nem viatura
    { const antes=m.bateu; m.bateu=empurrarFora(m,0.6,caixasVeiculos(),c=>c.ref===m); if(m.bateu&&!antes) m.v*=0.4; }
    m.obj.position.set(m.x,0,m.z); m.obj.rotation.y=m.h;
    m.obj.rotation.z=THREE.MathUtils.lerp(m.obj.rotation.z, m.caido>0?1.35:Math.max(-0.45,Math.min(0.45,m.inc||0)), Math.min(1,dt*5));
    if(dj<120) girarRodas(m,dt);
    sentar(m.corpo,m.obj,!m.posada,URBANA); m.posada=true;
  }
}
// para a colisão (colisao.js), o trânsito e os pedestres
export const caixasMotoboys=()=>motoboys.filter(m=>m.ativo).map(m=>({ x:m.x, z:m.z, h:m.h, meio:1.05, larg:0.42, ref:m, tipo:'motoboy', v:m.v }));
export const posicoesMotoboys=()=>motoboys.filter(m=>m.ativo).map(m=>[m.x,m.z]);
export const _testeMotoboys={ motoboys, nascer };
