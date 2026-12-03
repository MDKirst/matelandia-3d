// Situações engraçadas pela cidade (03/12, pedido do Maicon: "precisamos criar muitas situações engraçadas").
// De tempos em tempos, perto do jogador (10–40 m), alguns pedestres saem da rotina e encenam uma cena curta
// com balões de fala: a mãe correndo atrás do filho do pudim, a briga de futebol que acaba em tereré, o tropeço
// olhando o celular, o vendedor de pamonha, a serenata fora de hora, a fila que ninguém sabe para que é,
// o susto, o tio do pavê, a corrida das senhoras até a missa, o vídeo de dancinha que não gravou…
// Os atores são pedestres comuns (pedestres.js): ficam em modo 'cena' e, no fim, voltam para a calçada.
// Se o jogador atropelar ou chamar um ator para conversar, a cena acaba na hora.
import { cenaPed, falar } from './pedestres.js';

const sorte=()=>Math.random(), sorteia=l=>l[(sorte()*l.length)|0];
const PERTO=[10,40], ESPERA=[35,70];
let prox=20+sorte()*20, atual=null, ultima='';
export const engracadas={ ligado:!new URLSearchParams(location.search).has('semcenas') };

/* ───────── ajudantes ───────── */
// anda até (x,z); devolve true quando chegou
function ir(p,x,z,vel,dt,anim){
  const ax=x-p.x, az=z-p.z, d=Math.hypot(ax,az);
  if(d<0.35){ cenaPed.animar(p,'parado'); return true; }
  const k=Math.min(d,vel*dt); cenaPed.andar(p,ax/d*k,az/d*k); p.rumo=Math.atan2(ax,az);
  cenaPed.animar(p,anim||(vel>2.6?'correr':'andar')); return false;
}
const olhar=(p,q)=>{ p.rumo=Math.atan2(q.x-p.x,q.z-p.z); };
const gesto=(p,t)=>cenaPed.animar(p,p.acoes.mexer&&Math.floor(t*0.8)%2===0?'mexer':p.acoes.acenar&&Math.floor(t*0.8)%3===1?'acenar':'parado');
// roteiro de falas: [segundo, índice do ator, texto, duração]
function roteiro(s,dt){ for(const f of s.falas) if(!f.dita&&s.t>=f[0]){ f.dita=true; const p=s.atores[f[1]]; if(p&&p.modo==='cena') falar(p,f[2],f[3]||3); } }

/* ───────── as cenas ───────── */
// n: quantos atores; ini(s) monta; passo(s,dt) anima e devolve true quando acabou
const CENAS={
  pudim:{ n:2, nome:'Mãe atrás do filho', ini(s){ const [a,b]=s.atores; s.c=[(a.x+b.x)/2,(a.z+b.z)/2]; s.ang=0;
      s.falas=[[0,0,'VOLTA AQUI, MENINO!',2.5],[2.5,1,'Não fui eu, mãe!',2.5],[5,0,'Você comeu o pudim INTEIRO!',3],[8,1,'Era pudim de dieta!',2.5],
        [11,0,'Pudim de dieta não existe!',3],[14.5,1,'Tá bom, eu lavo a louça…',3],[17,0,'E a do almoço também!',3]]; },
    passo(s,dt){ const [a,b]=s.atores, r=4.5;
      if(s.t<14){ s.ang+=dt*0.95; ir(b,s.c[0]+Math.cos(s.ang)*r,s.c[1]+Math.sin(s.ang)*r,4.2,dt,'correr'); ir(a,s.c[0]+Math.cos(s.ang-0.8)*r,s.c[1]+Math.sin(s.ang-0.8)*r,4.0,dt,'correr'); }
      else { olhar(a,b); olhar(b,a); gesto(a,s.t); cenaPed.animar(b,'parado'); }
      return s.t>20; } },
  futebol:{ n:2, nome:'Briga de futebol', ini(s){
      s.falas=[[0,0,'Meu time é o maior do Paraná!',3],[3,1,'Maior? Só se for em empate!',3],[6,0,'O teu só ganha no VAR!',3],[9,1,'E o teu ganha no par ou ímpar!',3],
        [12,0,'Respeita a história!',2.5],[14.5,1,'Que história? A da segunda divisão?',3.2],[18,0,'…',1.5],[19.5,0,'Bora tomar um tereré e ver o jogo junto?',3.5],[23,1,'Bora. Mas o controle é meu.',3]]; },
    passo(s,dt){ const [a,b]=s.atores; olhar(a,b); olhar(b,a); gesto(a,s.t); gesto(b,s.t+1.3); return s.t>26; } },
  tropeco:{ n:1, nome:'Tropeço no celular', ini(s){ const p=s.atores[0]; s.dir=p.rumo; s.falas=[[0,0,'Só mais um vídeo…',2.5],[2.6,0,'Hahaha olha esse gato!',2.4]]; },
    passo(s,dt){ const p=s.atores[0];
      if(s.t<5){ const vx=Math.sin(s.dir), vz=Math.cos(s.dir); cenaPed.andar(p,vx*0.9*dt,vz*0.9*dt); p.rumo=s.dir; cenaPed.animar(p,'andar',0.7); return false; }
      // tropeça: cai sozinho (o pedestres.js cuida da queda e de levantar)
      cenaPed.soltar(p,'tropeco'); setTimeout(()=>{ if(p.obj) falar(p,sorteia(['Ninguém viu! NINGUÉM VIU!','Foi o chão que mexeu!','Tô bem! Era de propósito!']),3); },1300);
      return true; } },
  pamonha:{ n:1, nome:'Vendedor de pamonha', ini(s){ s.dir=s.atores[0].rumo; s.prox=0;
      s.gritos=['Pamonha, pamonha, pamonha!','Pamonha fresquinha, é o puro creme do milho!','Olha a pamonha! Doce e salgada!','Pamonha quentinha pra você e pra sua família!','Curau também tem, freguesia!']; s.i=0; },
    passo(s,dt){ const p=s.atores[0]; s.prox-=dt;
      if(s.prox<=0){ falar(p,s.gritos[s.i++%s.gritos.length],3); s.prox=4; }
      const vx=Math.sin(s.dir), vz=Math.cos(s.dir);
      if(!cenaPed.andar(p,vx*0.8*dt,vz*0.8*dt)) s.dir+=Math.PI*(0.5+sorte()*0.5);
      p.rumo=s.dir; cenaPed.animar(p,'andar',0.6); return s.t>24; } },
  serenata:{ n:2, nome:'Serenata fora de hora', ini(s){
      s.falas=[[0,0,'🎵 Ô Marlene, abre a janelaaaa 🎵',3.5],[3.8,1,'Valdeci, são duas da tarde!',3],[7,0,'🎵 O amor não tem horáaario 🎵',3.5],
        [10.8,1,'Mas o meu chefe tem!',3],[14,0,'🎵 Marleeeene… 🎵',2.5],[16.8,1,'Vai embora, homem!',2.5],[19.5,0,'Amanhã eu volto com o violão.',3.2]]; },
    passo(s,dt){ const [a,b]=s.atores;
      if(s.t<19.5){ olhar(a,b); olhar(b,a); cenaPed.animar(a,a.acoes.acenar&&s.t%4<2?'acenar':'parado'); gesto(b,s.t); }
      else { const vx=-Math.sin(a.rumo), vz=-Math.cos(a.rumo); cenaPed.andar(a,vx*0.7*dt,vz*0.7*dt); cenaPed.animar(a,'andar',0.6); cenaPed.animar(b,'parado'); }
      return s.t>24; } },
  fila:{ n:3, nome:'Fila misteriosa', ini(s){ const a=s.atores[0]; s.c=[a.x,a.z]; s.d=sorte()*Math.PI*2; s.resp=0; s.falas=[]; },
    passo(s,dt){ const fx=Math.sin(s.d), fz=Math.cos(s.d);
      s.atores.forEach((p,i)=>{ if(ir(p,s.c[0]-fx*i*1.1,s.c[1]-fz*i*1.1,1.6,dt)) p.rumo=s.d; });
      const j=s.jog; if(j&&!j.dirigindo&&Math.hypot(j.x-s.c[0],j.z-s.c[1])<7&&s.resp<4&&s.t>(s.ult||0)+2.8){
        const R=[[2,'Não sei pra que é a fila, não.'],[1,'Vi a fila e entrei, ué.'],[0,'Dizem que é pastel de graça!'],[0,'Eu sou o primeiro e também não sei!']];
        const [i,txt]=R[s.resp++]; if(s.atores[i]) falar(s.atores[i],txt,3); s.ult=s.t; }
      if(s.t>36&&!s.fim){ s.fim=true; falar(s.atores[0],'Bom, já deu de fila por hoje.',3); }
      return s.t>40; } },
  susto:{ n:2, nome:'Susto', ini(s){ s.falas=[]; s.fase=0; },
    passo(s,dt){ const [a,b]=s.atores;
      if(s.fase===0){ cenaPed.animar(a,'parado'); olhar(a,b); if(ir(b,a.x+Math.sin(a.rumo)*1.2,a.z+Math.cos(a.rumo)*1.2,1.2,dt)||s.t>9){ s.fase=1; s.t1=s.t; falar(a,'BÚÚÚ!!!',2); } return false; }
      if(s.fase===1&&s.t>s.t1+0.6){ s.fase=2; falar(b,'AAAAAAAH!',2); soltarNoMeio(b,'fugir',a); setTimeout(()=>{ if(a.obj&&a.modo==='cena') falar(a,'Hahaha! Caiu direitinho!',3); },1600); }
      if(s.fase===2) gesto(a,s.t);
      return s.fase===2&&s.t>s.t1+6; } },
  pave:{ n:3, nome:'Tio do pavê', ini(s){
      s.falas=[[0,0,'E aí, pessoal… é pavê ou pacomê?',3.5],[3.6,1,'Lá vem…',2],[5.5,2,'Ninguém aguenta mais, tio!',3],[8.8,0,'Tá bom, tá bom…',2.2],
        [11,0,'E o pudim? É pudim ou pudimcomer?',3.5],[14.8,1,'Tchau, tio.',2],[15.8,2,'Fui!',1.6]]; },
    passo(s,dt){ const [t,a,b]=s.atores, c={x:(t.x+a.x+b.x)/3,z:(t.z+a.z+b.z)/3};
      if(s.t<14.8){ for(const p of s.atores){ olhar(p,c); } gesto(t,s.t); cenaPed.animar(a,'parado'); cenaPed.animar(b,'parado'); }
      else { for(const p of [a,b]){ const ax=p.x-t.x, az=p.z-t.z, l=Math.hypot(ax,az)||1; cenaPed.andar(p,ax/l*1.6*dt,az/l*1.6*dt); p.rumo=Math.atan2(ax,az); cenaPed.animar(p,'andar'); } gesto(t,s.t); }
      return s.t>20; } },
  missa:{ n:2, nome:'Corrida para a missa', ini(s){ const [a,b]=s.atores; s.dir=a.rumo; b.x=a.x+Math.cos(s.dir)*1.2; b.z=a.z-Math.sin(s.dir)*1.2;
      s.falas=[[0,0,'Hoje eu chego primeiro na missa!',3],[3.2,1,'Nem pensar, o banco da frente é meu!',3.2],[7,0,'Tô com a perna boa hoje, comadre!',3],[10.5,1,'E eu com o joelho novo!',3],[14,0,'Ai, minha coluna… espera!',3]]; },
    passo(s,dt){ const vx=Math.sin(s.dir), vz=Math.cos(s.dir);
      s.atores.forEach((p,i)=>{ const v=s.t<13?(i?1.9:2.0):(i?1.9:0.4); if(!cenaPed.andar(p,vx*v*dt,vz*v*dt)) s.dir+=Math.PI/2; p.rumo=s.dir; cenaPed.animar(p,v>1?'correr':'parado',v>1?0.55:1); });
      return s.t>18; } },
  dancinha:{ n:2, nome:'Vídeo de dancinha', ini(s){
      s.falas=[[0,1,'Gravando! 3, 2, 1… vai!',2.5],[7,1,'Ih… esqueci de apertar o botão.',3],[10.2,0,'DE NOVO?!',2],[12.5,1,'Vai, vai! Agora gravando de verdade!',3],[19.5,1,'Ficou ótimo! Só tava na câmera da frente…',3.5],[23.5,0,'Posta assim mesmo.',2.5]]; },
    passo(s,dt){ const [a,b]=s.atores; olhar(b,a); olhar(a,b); cenaPed.animar(b,'parado');
      const dancando=(s.t>2.5&&s.t<7)||(s.t>15&&s.t<19.5);
      if(dancando){ a.rumo+=Math.sin(s.t*6)*0.4; cenaPed.animar(a,a.acoes.mexer&&Math.floor(s.t*1.5)%2?'mexer':a.acoes.acenar?'acenar':'parado',1.6); } else gesto(a,s.t);
      return s.t>26; } },
  poste:{ n:1, nome:'Conversa com o poste', ini(s){
      s.falas=[[0,0,'Ô Jurema! Quanto tempo!',2.8],[3,0,'Tá mais magra, hein? Tá fazendo regime?',3.2],[6.6,0,'…Jurema?',2],[8.8,0,'Ih. Não é a Jurema. É um poste.',3.2],[12.3,0,'Desculpa, seu poste. Bom dia pro senhor.',3.2]]; },
    passo(s,dt){ gesto(s.atores[0],s.t); return s.t>16; } },
  fofoca:{ n:2, nome:'Fofoca', ini(s){
      s.falas=[[0,0,'Menina, você não sabe da maior!',3],[3.2,1,'Conta! Conta tudo!',2.4],[5.8,0,'O cachorro da vizinha… aprendeu a abrir a geladeira!',3.8],[9.8,1,'NÃO ACREDITO!',2.2],
        [12.2,0,'E comeu a torta da festa!',3],[15.4,1,'Por isso a festa foi cancelada!',3],[18.6,0,'Mas não fui eu que te contei, viu?',3.2]]; },
    passo(s,dt){ const [a,b]=s.atores; olhar(a,b); olhar(b,a); gesto(a,s.t); gesto(b,s.t+2); return s.t>22; } },
};
export const LISTA_CENAS=Object.keys(CENAS);

/* ───────── escolher atores e rodar ───────── */
const livre=p=>p.obj&&!p.culto&&!p.ferido&&(p.modo==='andar'||p.modo==='conversa'||p.modo==='vitrine')&&p.y===0;
function escalar(nome,jog){
  const C=CENAS[nome], cand=cenaPed.gente.filter(p=>livre(p)&&Math.hypot(p.x-jog.x,p.z-jog.z)>PERTO[0]&&Math.hypot(p.x-jog.x,p.z-jog.z)<PERTO[1]);
  if(!cand.length) return null;
  const a=sorteia(cand), atores=[a];
  // o resto do elenco: quem já está perto do primeiro; senão, chega andando até ele
  const outros=cand.filter(o=>o!==a).sort((o,q)=>Math.hypot(o.x-a.x,o.z-a.z)-Math.hypot(q.x-a.x,q.z-a.z));
  for(const o of outros){ if(atores.length>=C.n) break; if(Math.hypot(o.x-a.x,o.z-a.z)<25) atores.push(o); }
  if(atores.length<C.n) return null;
  return atores;
}
export function comecarCena(nome,jog){
  if(atual) acabar();
  const atores=escalar(nome,jog); if(!atores) return false;
  const s={ nome, atores, t:0, falas:[], jog, juntando:true };
  for(const p of atores){ p.antesCena=p.modo; p.modo='cena'; }
  // quem é de fora chega perto do primeiro antes de começar (até 6 s)
  s.alvo=atores.map((p,i)=>i===0?[p.x,p.z]:[atores[0].x+Math.cos(i*2.1)*1.5,atores[0].z+Math.sin(i*2.1)*1.5]);
  atual=s; ultima=nome; return true;
}
function acabar(){
  const s=atual; atual=null; if(!s) return;
  for(const p of s.atores) if(p.modo==='cena') cenaPed.soltar(p);
}
export function atualizarEngracadas(dt,jog){
  if(!engracadas.ligado) return;
  if(!atual){ prox-=dt; if(prox<=0){ prox=ESPERA[0]+sorte()*(ESPERA[1]-ESPERA[0]);
      const opc=LISTA_CENAS.filter(n=>n!==ultima); for(let k=0;k<4&&!atual;k++) comecarCena(sorteia(opc),jog); }
    return; }
  const s=atual; s.jog=jog;
  if(s.atores.some(p=>p.modo!=='cena'&&!s.soltos?.has(p))){ acabar(); return; }   // atropelado, chamado para conversar…: acabou
  if(Math.hypot(s.atores[0].x-jog.x,s.atores[0].z-jog.z)>150){ acabar(); return; }   // jogador foi embora
  if(s.juntando){ let ok=true; s.atores.forEach((p,i)=>{ if(i&&!ir(p,s.alvo[i][0],s.alvo[i][1],1.6,dt)) ok=false; else if(!i) cenaPed.animar(p,'parado'); });
    s.tj=(s.tj||0)+dt; if(!ok&&s.tj<6) return; s.juntando=false; CENAS[s.nome].ini(s); }
  s.t+=dt; roteiro(s,dt);
  if(CENAS[s.nome].passo(s,dt)) acabar();
}
// cena que soltou um ator no meio (tropeço, susto): não conta como "interrompida"
function soltarNoMeio(p,tipo,de){ if(atual) (atual.soltos ??= new Set()).add(p); cenaPed.soltar(p,tipo,de); }
export const _testeCenas={ CENAS, get atual(){ return atual; }, comecarCena, acabar, forcar(t){ prox=t; } };
