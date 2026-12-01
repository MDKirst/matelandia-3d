// Cavalgar (28/11, Maicon: "subi no cavalo e ele age como uma moto"). Antes o cavalo montado usava a física
// da moto (inclinava para fora, empinava no W W em alta, fazia drift). Agora ele anda como cavalo, no estilo
// dos jogos de faroeste:
//  · andaduras: Parado → Passo → Trote → Galope. W anda a passo; Shift (com W) esporeia e sobe uma andadura;
//    soltando o W ele vai baixando sozinho até parar. S ou Espaço: para (do galope ele "senta" e escorrega);
//    parado, S dá ré devagar. No celular, o quanto o joystick vai para frente escolhe a andadura.
//  · fôlego: o galope cansa; sem fôlego ele cai para o trote e não aceita espora até descansar.
//  · vira no próprio eixo quando parado e faz curva mais aberta quanto mais rápido; deita PARA DENTRO da curva.
//  · não bate em parede: vê o obstáculo na frente e freia (do galope, relincha e para).
//  · W W parado ou a passo: empina nas patas de trás e relincha.
//  · o corpo sobe e desce no ritmo de cada andadura, com som de cascos.
import * as THREE from 'three';
import { colide, frente } from './veiculos.js';
import { tecla, toque, pedido } from './controles.js';
import { somCascos, somRelincho } from './som.js';

// 01/12 (Maicon): trote até 200 km/h (55,6 m/s); o galope acompanha (não pode ser mais lento que o trote) e acelera mais
export const ANDADURAS=[ { nome:'Parado', v:0 }, { nome:'Passo', v:1.8 }, { nome:'Trote', v:200/3.6 }, { nome:'Galope', v:200/3.6 } ];
const RE=-0.9, ESTIRAO=0.42;                 // ré (m/s) e duração da passada do galope (s)
const est={ g:0, folego:100, shiftAntes:false, giroV:0, empina:0, fase:0, queda:0, avisoT:0, freou:false };
let avisar=()=>{};
export function quandoAvisarCavalo(f){ avisar=f; }
export const cavalo=est;

export function montou(c){ Object.assign(est,{ g:0, giroV:0, empina:0, fase:0, queda:0, freou:false }); c.v=0; c.md=c.h; }

function esporear(){
  if(est.g>=3) return;
  if(est.g===2&&est.folego<25){ if(est.avisoT<=0){ avisar('🐎 Cansado! Deixe ele descansar a passo'); somRelincho(0.6); est.avisoT=3; } return; }
  est.g++; if(est.g===3) somRelincho(1);
}

// um passo do cavalo montado. obstaculo: o mesmo do carro (trânsito, criança, outro cavalo). Devolve a andadura atual.
export function cavalgar(dt, c, obstaculo){
  est.avisoT-=dt;
  let fwd=(tecla.KeyW||tecla.ArrowUp?1:0)-(tecla.KeyS||tecla.ArrowDown?1:0);
  let lado=(tecla.KeyA||tecla.ArrowLeft?1:0)-(tecla.KeyD||tecla.ArrowRight?1:0);
  const freia=fwd<0||tecla.Space||toque.freio, shift=!!(tecla.ShiftLeft||tecla.ShiftRight);
  if(toque.joy){                                                         // celular: o quanto empurra escolhe a andadura
    const m=-toque.joy.y; lado=-toque.joy.x; fwd=m>0.15?1:m<-0.4?-1:0;
    const quer=m>0.85?3:m>0.55?2:m>0.15?1:0;
    if(quer>est.g){ if(quer===3&&est.g<3) esporear(); else est.g=Math.min(quer,est.folego<25?2:quer); } else est.g=quer;
  } else {
    if(fwd>0){ if(est.g<1) est.g=1; if(shift&&!est.shiftAntes) esporear(); est.queda=0; }
    else if(est.g>0&&!freia){ est.queda+=dt; if(est.queda>0.7){ est.g--; est.queda=0; } }   // soltou: vai baixando
  }
  est.shiftAntes=shift;
  if(freia) est.g=0;

  // fôlego
  if(est.g===3&&c.v>7){ est.folego-=8*dt; if(est.folego<=0){ est.folego=0; est.g=2; avisar('🐎 Sem fôlego: caiu para o trote'); somRelincho(0.7); } }
  else est.folego=Math.min(100, est.folego+(est.g===2?1.5:est.g===1?7:12)*dt);

  // empinar: W W parado ou a passo
  if(pedido.empinar){ if(performance.now()/1000-pedido.empinar<2&&Math.abs(c.v)<3&&est.empina<=0){ est.empina=1.6; est.g=0; somRelincho(1.1); } pedido.empinar=0; }

  // velocidade alvo e aceleração (o cavalo ganha e perde embalo aos poucos)
  let alvo=est.empina>0?0:freia&&c.v<0.3&&fwd<0?RE:ANDADURAS[est.g].v;
  // vê o que tem na frente: freia antes de bater (do galope relincha)
  if(c.v>1.2){ const [fx,fz]=frente(c.h), p=c.obj.position, L=1.5+c.v*0.65;     // dá para parar antes (freada de 9 m/s²)
    if(colide(c,p.x+fx*L,p.z+fz*L,c.h,obstaculo)||colide(c,p.x+fx*L*0.5,p.z+fz*L*0.5,c.h,obstaculo)){ alvo=0; est.g=Math.min(est.g,1); est.vendo=true;
      if(c.v>6&&!est.freou){ est.freou=true; somRelincho(0.9); } } else { est.freou=false; est.vendo=false; } } else est.vendo=false;
  const acel=alvo>c.v?(est.g===3?13:est.g===2?9:2.4):est.vendo?9:(freia||alvo===0&&c.v>6?7:2.6);
  c.v+=Math.sign(alvo-c.v)*Math.min(Math.abs(alvo-c.v),acel*dt);

  // giro: parado vira no lugar; rápido, curva aberta. Tem inércia (peso do bicho)
  const va=Math.abs(c.v), giroMax=va<0.3?1.6:THREE.MathUtils.lerp(1.5,0.75,Math.min(1,va/11));
  est.giroV+=(lado*giroMax*(c.v<-0.1?-1:1)-est.giroV)*Math.min(1,dt*(va>7?2.5:4));
  if(est.empina>0) est.giroV*=0.9;
  const nh=c.h+est.giroV*dt, [fx,fz]=frente(nh), p=c.obj.position, nx=p.x+fx*c.v*dt, nz=p.z+fz*c.v*dt;
  let bateu=false;
  if(colide(c,nx,nz,nh,obstaculo)){ bateu=Math.abs(c.v)>4; c.v=0;              // cavalo não ricocheteia: para
    const comp=c.comp; c.comp=comp*0.5; const gira=!colide(c,p.x,p.z,nh,obstaculo); c.comp=comp;   // gira sobre as patas de trás: cabe perto do muro
    if(gira){ c.h=nh; c.obj.rotation.y=nh; } }
  else { p.set(nx,p.y,nz); c.h=nh; c.obj.rotation.y=nh; }
  c.md=c.h; c.deriva=0;

  // corpo: sobe e desce no ritmo da andadura, deita para DENTRO da curva, empina nas patas de trás
  const g=va<0.3?0:va<3?1:va<6.5?2:3;
  const passada=g===1?1.1:g===2?0.66:g===3?Math.max(0.2,ESTIRAO*11/Math.max(7,va)):1;   // perna não vira borrão a 200 km/h
  const fase0=est.fase; est.fase+=dt/passada*Math.PI*2;
  if(g>0) somCascos(g, fase0, est.fase);
  const amp=g===1?0.025:g===2?0.065:g===3?0.09:0;
  let y=Math.abs(Math.sin(est.fase))*amp, rx=g===3?Math.sin(est.fase)*0.05:0;
  if(est.empina>0){ est.empina-=dt; const k=Math.sin(Math.PI*Math.min(1,(1.6-est.empina)/1.6)), ang=0.6*k; rx+=ang; y+=c.comp*0.4*Math.sin(ang); }
  p.y=y; c.obj.rotation.x=rx;
  c.obj.rotation.z=THREE.MathUtils.lerp(c.obj.rotation.z, Math.max(-0.14,Math.min(0.14,est.giroV*va*0.018)), Math.min(1,dt*5));
  c.andadura=g===0&&Math.abs(est.giroV)>0.3?1:g;                              // girando parado: dá passinhos
  return bateu;
}
export const textoCavalo=c=>`${ANDADURAS[c.andadura||0].nome} · fôlego ${Math.round(est.folego)}%`;
