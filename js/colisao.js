// Colisão entre veículos que andam sozinhos (03/12, pedido do Maicon: "vi umas motos passarem por dentro de uma viatura,
// ajuste todas colisões"). Cada veículo vira uma caixa no chão (centro, rumo, meio comprimento, meia largura):
// trânsito (inclusive as viaturas da patrulha), viaturas da perseguição, veículos soltos/do jogador e as motos dos bondes.
// Quem anda por conta própria (motos, crianças de bike, viaturas) pergunta aqui antes de entrar no espaço de outro.
import { carros } from './transito.js';
import { policia } from './policia.js';
import { frota } from './veiculos.js';
import { altoNaRua } from './aterro.js';
import { caixasMotos } from './motoqueiros.js';
import { caixasMotoboys } from './motoboys.js';

// caixa: { x, z, h, meio, larg, ref, tipo, v } · frente do veículo = (-sin h, -cos h), como no resto do jogo
let cache=[], tCache=-1;
export function caixasVeiculos(){
  const t=performance.now(); if(t-tCache<4) return cache;            // várias consultas no mesmo quadro: monta uma vez
  const L=[];
  for(const c of carros) if(c.r&&c.obj.visible&&!altoNaRua(c.r,c.obj.position.x,c.obj.position.z))   // na BR alta (trincheira) passa por cima
    L.push({ x:c.obj.position.x, z:c.obj.position.z, h:c.obj.rotation.y, meio:c.meio, larg:c.larg, ref:c, tipo:'transito', v:c.v||0 });
  for(const c of policia.carros) L.push({ x:c.x, z:c.z, h:c.h, meio:c.meio, larg:c.larg, ref:c, tipo:'policia', v:c.v||0 });
  for(const c of frota) if(c.obj.visible!==false) L.push({ x:c.obj.position.x, z:c.obj.position.z, h:c.h, meio:c.comp/2, larg:c.larg/2, ref:c, tipo:'frota', v:c.v||0 });
  for(const m of caixasMotos()) L.push(m);
  for(const m of caixasMotoboys()) L.push(m);
  cache=L; tCache=t; return L;
}

// o círculo (x,z,r) entra na caixa b? null = não; senão o menor empurrão para sair (px,pz)
export function penetracao(x,z,r,b){
  const fx=-Math.sin(b.h), fz=-Math.cos(b.h), ex=-fz, ez=fx;
  const dx=x-b.x, dz=z-b.z, f=dx*fx+dz*fz, l=dx*ex+dz*ez;
  const pf=b.meio+r-Math.abs(f), pl=b.larg+r-Math.abs(l);
  if(pf<=0||pl<=0) return null;
  return pf<pl ? { px:fx*Math.sign(f||1)*pf, pz:fz*Math.sign(f||1)*pf, fundo:pf } : { px:ex*Math.sign(l||1)*pl, pz:ez*Math.sign(l||1)*pl, fundo:pl };
}

// tira o ponto o={x,z} de dentro de qualquer caixa (menos as de pular(b)); devolve a caixa em que estava (ou null)
export function empurrarFora(o, r, caixas=caixasVeiculos(), pular=null){
  let bateu=null;
  for(let k=0;k<3;k++){ let mexeu=false;
    for(const b of caixas){ if(pular&&pular(b)) continue; const p=penetracao(o.x,o.z,r,b); if(!p) continue;
      o.x+=p.px; o.z+=p.pz; bateu=bateu||b; mexeu=true; }
    if(!mexeu) break; }
  return bateu;
}

// um veículo (caixa x,z,h,meio,larg) na nova posição encosta em outro? Três círculos ao longo do comprimento.
export function veiculoBate(x,z,h,meio,larg,caixas=caixasVeiculos(),pular=null){
  const fx=-Math.sin(h), fz=-Math.cos(h), passo=Math.max(0,meio-larg);
  for(const k of [-1,0,1]){ const cx=x+fx*k*passo, cz=z+fz*k*passo;
    for(const b of caixas){ if(pular&&pular(b)) continue; if(penetracao(cx,cz,larg*0.9,b)) return b; } }
  return null;
}

// tem veículo na frente (até "ate" metros, na faixa de "lado" metros)? devolve a caixa mais perto
export function veiculoNaFrente(x,z,h,ate,lado,caixas=caixasVeiculos(),pular=null){
  const fx=-Math.sin(h), fz=-Math.cos(h); let m=null, md=1e9;
  for(const b of caixas){ if(pular&&pular(b)) continue;
    const dx=b.x-x, dz=b.z-z, f=dx*fx+dz*fz, l=Math.abs(-dx*fz+dz*fx), raio=Math.max(b.meio,b.larg);
    if(f>-raio*0.5&&f-raio<ate&&l<lado+raio*0.8&&f<md){ md=f; m=b; } }
  return m;
}
