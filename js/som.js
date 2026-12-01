// Sons gerados na hora com a Web Audio API (nenhum arquivo de áudio): sirene da polícia,
// batida, explosão e pancada do atropelamento. O navegador só libera áudio depois de um clique
// ou tecla, então o contexto nasce no primeiro gesto (o clique em JOGAR já serve). M liga/desliga.
let ctx=null, mestre=null, ruido=null, ligado=true;
try{ ligado=localStorage.getItem('matelandia3d.som')!=='0'; }catch(e){}

// Celular (28/11, Maicon: "e o som no celular"): o iPhone só libera o áudio no FIM do toque (touchend/click),
// cala o Web Audio na chave de silencioso e deixa o contexto "interrupted" depois que o app vai para segundo plano.
// Por isso: destrava em vários eventos, toca um som mudo dentro do gesto, pede sessão de "playback"
// (Safari 16.4+; nos antigos, um <audio> mudo em loop faz o mesmo papel) e retoma ao voltar para o jogo.
let mudo=null;
function sessaoPlayback(){
  try{ if(navigator.audioSession){ navigator.audioSession.type='playback'; return; } }catch(e){}
  if(mudo||!/iP(hone|ad|od)|Macintosh.*Mobile/.test(navigator.userAgent)) return;
  const n=4410, b=new DataView(new ArrayBuffer(44+n*2)), w=(o,s)=>[...s].forEach((c,i)=>b.setUint8(o+i,c.charCodeAt(0)));   // WAV de 0,1 s em silêncio
  w(0,'RIFF'); b.setUint32(4,36+n*2,true); w(8,'WAVEfmt '); b.setUint32(16,16,true); b.setUint16(20,1,true); b.setUint16(22,1,true); b.setUint32(24,44100,true); b.setUint32(28,88200,true); b.setUint16(32,2,true); b.setUint16(34,16,true); w(36,'data'); b.setUint32(40,n*2,true);
  mudo=new Audio(URL.createObjectURL(new Blob([b.buffer],{type:'audio/wav'}))); mudo.loop=true; mudo.setAttribute('playsinline',''); mudo.play().catch(()=>{ mudo=null; });
}
function iniciar(){
  sessaoPlayback();
  if(ctx){ if(ctx.state!=='running') ctx.resume().catch(()=>{}); return; }
  const AC=window.AudioContext||window.webkitAudioContext; if(!AC) return;
  ctx=new AC(); mestre=ctx.createGain(); mestre.gain.value=ligado?0.8:0; mestre.connect(ctx.destination);
  // 2 s de ruído branco, reaproveitado por todos os sons
  ruido=ctx.createBuffer(1,ctx.sampleRate*2,ctx.sampleRate); const d=ruido.getChannelData(0); for(let i=0;i<d.length;i++) d[i]=Math.random()*2-1;
  const s=ctx.createBufferSource(); s.buffer=ctx.createBuffer(1,1,22050); s.connect(ctx.destination); s.start(0);   // som mudo dentro do gesto: destrava o iPhone
  if(ctx.state!=='running') ctx.resume().catch(()=>{});
}
for(const ev of ['pointerdown','pointerup','touchend','click','keydown']) addEventListener(ev,iniciar,{capture:true,passive:true});
document.addEventListener('visibilitychange',()=>{ if(document.hidden){ mudo?.pause(); return; } mudo?.play().catch(()=>{}); if(ctx&&ctx.state!=='running') ctx.resume().catch(()=>{}); });
export const estadoSom=()=>ctx?ctx.state:'sem áudio';
export const contextoSom=()=>ctx&&ctx.state==='running'?{ctx,saida:mestre}:null;   // para quem gera som fora daqui (sinal da escola)

export function alternarSom(){ ligado=!ligado; try{ localStorage.setItem('matelandia3d.som',ligado?'1':'0'); }catch(e){} if(mestre) mestre.gain.value=ligado?0.8:0; const b=document.getElementById('somBtn'); if(b) b.textContent=ligado?'🔊 Som (Y)':'🔇 Som (Y)'; return ligado; }
export const somLigado=()=>ligado;

// rajada de ruído filtrado com volume que cai: base de batida, explosão e pancada
function rajada(t0, dur, vol, filtro, freq, q=0.7){
  const s=ctx.createBufferSource(); s.buffer=ruido; s.playbackRate.value=0.7+Math.random()*0.6;
  const f=ctx.createBiquadFilter(); f.type=filtro; f.frequency.value=freq; f.Q.value=q;
  const g=ctx.createGain(); g.gain.setValueAtTime(vol,t0); g.gain.exponentialRampToValueAtTime(0.001,t0+dur);
  s.connect(f).connect(g).connect(mestre); s.start(t0,Math.random()*1.5); s.stop(t0+dur+0.05);
}
// tom grave que despenca (o "tum" do impacto)
function baque(t0, f0, f1, dur, vol){
  const o=ctx.createOscillator(); o.type='sine'; o.frequency.setValueAtTime(f0,t0); o.frequency.exponentialRampToValueAtTime(f1,t0+dur);
  const g=ctx.createGain(); g.gain.setValueAtTime(vol,t0); g.gain.exponentialRampToValueAtTime(0.001,t0+dur);
  o.connect(g).connect(mestre); o.start(t0); o.stop(t0+dur+0.05);
}

// impacto em m/s: mais rápido = mais alto e com vidro quebrando
export function somBatida(impacto){
  if(!ctx) return; const t=ctx.currentTime, k=Math.min(1,impacto/20);
  baque(t,120,38,0.35,0.6*k+0.2);
  rajada(t,0.25+0.25*k,0.55*k+0.15,'lowpass',900+1500*k);         // lataria
  rajada(t+0.02,0.18,0.35*k,'bandpass',2600,1.2);                 // chiado metálico
  if(impacto>10) for(let i=0;i<5;i++) rajada(t+0.05+i*0.035+Math.random()*0.03,0.12,0.25*k,'highpass',4500+Math.random()*2500,0.9);  // vidro
}
export function somExplosao(){
  if(!ctx) return; const t=ctx.currentTime;
  baque(t,90,22,1.4,0.75); rajada(t,1.6,0.6,'lowpass',700); rajada(t,0.6,0.3,'bandpass',1800,0.8);
}
export function somTiro(dist=10){                                      // estampido seco, mais baixo de longe
  if(!ctx) return; const t=ctx.currentTime, k=Math.max(0.12,1-dist/90);
  baque(t,170,55,0.14,0.85*k); rajada(t,0.2,0.75*k,'highpass',1100); rajada(t+0.02,0.35,0.25*k,'lowpass',500);
}
// latido: dois "au" curtos (tom que cai, passado por um filtro de voz) + sopro; husky mais grave. 20/11
export function somLatido(dist=5, grave=false){
  if(!ctx) return; const t=ctx.currentTime, k=Math.max(0.1,1-dist/40), f0=grave?520:700;
  for(const d of [0,0.22]){ const t0=t+d+Math.random()*0.03;
    const o=ctx.createOscillator(); o.type='sawtooth'; o.frequency.setValueAtTime(f0,t0); o.frequency.exponentialRampToValueAtTime(f0*0.55,t0+0.12);
    const f=ctx.createBiquadFilter(); f.type='bandpass'; f.frequency.value=grave?900:1200; f.Q.value=1.4;
    const g=ctx.createGain(); g.gain.setValueAtTime(0.0001,t0); g.gain.exponentialRampToValueAtTime(0.45*k,t0+0.015); g.gain.exponentialRampToValueAtTime(0.001,t0+0.16);
    o.connect(f).connect(g).connect(mestre); o.start(t0); o.stop(t0+0.2);
    rajada(t0,0.1,0.15*k,'bandpass',1500,1); }
}
export function somPancada(){
  if(!ctx) return; const t=ctx.currentTime; baque(t,95,45,0.22,0.8); rajada(t,0.12,0.35,'lowpass',600);
}

// plim de coleta (2 notas) e de entrega paga (3 notas subindo)
export function somEntrega(pago){
  if(!ctx) return; const t=ctx.currentTime, notas=pago?[659,784,1047]:[784,1047];
  notas.forEach((f,i)=>{ const o=ctx.createOscillator(); o.type='triangle'; o.frequency.value=f;
    const g=ctx.createGain(), t0=t+i*0.11; g.gain.setValueAtTime(0.0001,t0); g.gain.exponentialRampToValueAtTime(0.35,t0+0.02); g.gain.exponentialRampToValueAtTime(0.001,t0+0.35);
    o.connect(g).connect(mestre); o.start(t0); o.stop(t0+0.4); });
}

// sirene: um oscilador só, sobe e desce (lamento); volume pela distância da viatura mais perto
let sirene=null;
export function somSirene(dist){
  if(!ctx) return;
  if(dist==null||dist>320){ if(sirene){ const s=sirene; sirene=null; s.g.gain.setTargetAtTime(0,ctx.currentTime,0.3); setTimeout(()=>{ s.o.stop(); s.lfo.stop(); },1500); } return; }
  if(!sirene){
    const o=ctx.createOscillator(); o.type='sawtooth'; o.frequency.value=950;
    const lfo=ctx.createOscillator(); lfo.type='sine'; lfo.frequency.value=0.33;                // um ciclo a cada 3 s
    const prof=ctx.createGain(); prof.gain.value=380; lfo.connect(prof).connect(o.frequency);   // 570 a 1330 Hz
    const f=ctx.createBiquadFilter(); f.type='lowpass'; f.frequency.value=2200;
    const g=ctx.createGain(); g.gain.value=0;
    o.connect(f).connect(g).connect(mestre); o.start(); lfo.start();
    sirene={o,lfo,f,g};
  }
  const vol=0.32*Math.max(0,1-dist/320)**1.6;
  sirene.g.gain.setTargetAtTime(vol,ctx.currentTime,0.15);
  sirene.f.frequency.setTargetAtTime(900+2400*Math.max(0,1-dist/200),ctx.currentTime,0.2);       // longe soa abafada
}

/* ───────── sons do mundo (contínuos), atualizados a cada quadro por somMundo() ─────────
   - motor do veículo que eu dirijo: dente de serra + quadrada grave, rotação sobe e "troca marcha"
   - trânsito: ronco + chiado de pneu, volume pela soma dos carros perto, tom pelo mais perto
   - gente: murmúrio (ruído na faixa da voz com sílabas aleatórias), volume pelo nº de pedestres perto
   - cidade: chiado grave de fundo + passarinho e buzina ao longe de vez em quando
   - passos do jogador a pé */
let mundo=null;
function voz(tipo, freq){ const o=ctx.createOscillator(); o.type=tipo; o.frequency.value=freq; o.start(); return o; }
function fonteRuido(){ const s=ctx.createBufferSource(); s.buffer=ruido; s.loop=true; s.playbackRate.value=0.9+Math.random()*0.2; s.start(0,Math.random()*1.5); return s; }
function filtro(tipo,freq,q=0.7){ const f=ctx.createBiquadFilter(); f.type=tipo; f.frequency.value=freq; f.Q.value=q; return f; }
function ganho(v=0){ const g=ctx.createGain(); g.gain.value=v; return g; }
function montarMundo(){
  const m={};
  // motor do jogador
  m.mA=voz('sawtooth',40); m.mB=voz('square',20); m.mF=filtro('lowpass',400,2); m.mG=ganho();
  const gb=ganho(0.5); m.mA.connect(m.mF); m.mB.connect(gb).connect(m.mF); m.mF.connect(m.mG).connect(mestre);
  // trânsito em volta
  m.tA=voz('sawtooth',55); m.tF=filtro('lowpass',260,1.5); m.tG=ganho(); m.tA.connect(m.tF).connect(m.tG).connect(mestre);
  m.pS=fonteRuido(); m.pF=filtro('bandpass',700,0.6); m.pG=ganho(); m.pS.connect(m.pF).connect(m.pG).connect(mestre);
  // murmúrio de gente: 2 faixas de voz, cada uma com "sílabas" (ganho que pula) próprias
  m.gente=[[480,1.2],[1100,1.4]].map(([f,q])=>{ const s=fonteRuido(), bp=filtro('bandpass',f,q), sil=ganho(), g=ganho(); s.connect(bp).connect(sil).connect(g).connect(mestre); return {bp,sil,g,f,prox:0}; });
  // fundo da cidade
  m.cS=fonteRuido(); m.cF=filtro('lowpass',320,0.5); m.cG=ganho(); m.cS.connect(m.cF).connect(m.cG).connect(mestre);
  // chiado de pneu do meu carro (drift): ruído agudo e estreito
  m.dS=fonteRuido(); m.dF=filtro('bandpass',1800,5); m.dG=ganho(); m.dS.connect(m.dF).connect(m.dG).connect(mestre);
  m.proxEvento=ctx.currentTime+4; m.passo=0;
  return m;
}
const alvo=(p,v,tau=0.12)=>p.setTargetAtTime(v,ctx.currentTime,tau);
function passarinho(t0,vol){ const n=2+((Math.random()*4)|0), f0=2600+Math.random()*1800;
  for(let i=0;i<n;i++){ const t=t0+i*(0.09+Math.random()*0.06), o=ctx.createOscillator(); o.type='sine';
    o.frequency.setValueAtTime(f0,t); o.frequency.exponentialRampToValueAtTime(f0*(1.3+Math.random()*0.4),t+0.06);
    const g=ctx.createGain(); g.gain.setValueAtTime(0.0001,t); g.gain.exponentialRampToValueAtTime(vol,t+0.01); g.gain.exponentialRampToValueAtTime(0.0001,t+0.08);
    o.connect(g).connect(mestre); o.start(t); o.stop(t+0.1); } }
// grilo: trinados curtos e agudos em 2-3 rajadas (noite)
function grilo(t0,vol){ const f=4200+Math.random()*700, rajadas=2+((Math.random()*2)|0);
  for(let r=0;r<rajadas;r++) for(let i=0;i<4;i++){ const t=t0+r*0.32+i*0.035, o=ctx.createOscillator(); o.type='sine'; o.frequency.value=f;
    const g=ctx.createGain(); g.gain.setValueAtTime(0.0001,t); g.gain.exponentialRampToValueAtTime(vol,t+0.006); g.gain.exponentialRampToValueAtTime(0.0001,t+0.028);
    o.connect(g).connect(mestre); o.start(t); o.stop(t+0.04); } }
function buzinaLonge(t0,vol){ const d=0.18+Math.random()*0.35, f=filtro('lowpass',1200);
  const g=ctx.createGain(); g.gain.setValueAtTime(0.0001,t0); g.gain.exponentialRampToValueAtTime(vol,t0+0.03); g.gain.setValueAtTime(vol,t0+d); g.gain.exponentialRampToValueAtTime(0.0001,t0+d+0.08);
  f.connect(g).connect(mestre);
  for(const fr of [392,494]){ const o=ctx.createOscillator(); o.type='square'; o.frequency.value=fr; o.connect(f); o.start(t0); o.stop(t0+d+0.1); } }
function pisada(t,vol){ const s=ctx.createBufferSource(); s.buffer=ruido; const f=filtro('lowpass',650), g=ctx.createGain();
  g.gain.setValueAtTime(vol,t); g.gain.exponentialRampToValueAtTime(0.001,t+0.07); s.connect(f).connect(g).connect(mestre); s.start(t,Math.random()*1.5); s.stop(t+0.09); }

// e: { home, motor:{v,vmax,quebrado}|null, ape:'parado'|'andar'|'correr', carros:[[dist,v]], pessoas:[dist] }
export function somMundo(dt, e){
  if(!ctx||ctx.state!=='running') return;
  mundo ??= montarMundo(); const m=mundo, t=ctx.currentTime;
  // motor
  if(e.motor&&!e.motor.quebrado){ const f=Math.min(1,Math.abs(e.motor.v)/e.motor.vmax), marcha=Math.min(4,(f*5)|0), giro=f*5-marcha;
    const rpm=e.motor.v<0?0.35:(marcha===0?giro*0.9:0.35+giro*0.65);               // 0..1 dentro da marcha
    const hz=34+rpm*70+marcha*6;
    alvo(m.mA.frequency,hz,0.06); alvo(m.mB.frequency,hz/2,0.06); alvo(m.mF.frequency,300+rpm*900,0.08); alvo(m.mG.gain,0.09+rpm*0.07,0.1); }
  else alvo(m.mG.gain,0,0.25);
  { const d=e.motor&&!e.motor.quebrado?Math.min(1,Math.max(0,(e.motor.deriva||0)-0.15)*1.6)*Math.min(1,Math.abs(e.motor.v)/10):0;   // pneu cantando no drift
    alvo(m.dG.gain,0.16*d,0.06); alvo(m.dF.frequency,1500+d*900+Math.random()*120,0.05); }
  // trânsito: soma de 1/d (até 60 m), tom e chiado pelo mais perto
  let soma=0, maisPerto=null; for(const [d,v] of e.carros){ if(d>60) continue; soma+=Math.max(0,1-d/60)**2*Math.min(1,0.25+Math.abs(v)/12); if(!maisPerto||d<maisPerto[0]) maisPerto=[d,v]; }
  soma=Math.min(1.2,soma); const vp=maisPerto?Math.abs(maisPerto[1]):0;
  alvo(m.tA.frequency,45+vp*3.5,0.2); alvo(m.tG.gain,0.11*soma,0.2); alvo(m.pG.gain,0.07*soma*Math.min(1,vp/8),0.2); alvo(m.pF.frequency,500+vp*40,0.2);
  // gente: até 12 pessoas a menos de 25 m
  let povo=0; for(const d of e.pessoas) if(d<25) povo+=1-d/25; povo=Math.min(1,povo/5);
  for(const g of m.gente){ alvo(g.g.gain,0.09*povo*(e.home?0:1),0.3);
    if(t>=g.prox){ g.prox=t+0.08+Math.random()*0.22; g.sil.gain.setTargetAtTime(Math.random()<0.3?0.05:0.4+Math.random()*0.6,t,0.03); g.bp.frequency.setTargetAtTime(g.f*(0.8+Math.random()*0.5),t,0.05); } }
  // fundo da cidade + eventos ao longe
  alvo(m.cG.gain,e.home?0.05:0.035,0.5);
  if(t>=m.proxEvento){ m.proxEvento=t+3+Math.random()*7; const nt=e.noite||0; if(Math.random()<0.7){ if(Math.random()<nt) grilo(t+0.05,0.02+Math.random()*0.02); else passarinho(t+0.05,0.03+Math.random()*0.03); } else if(Math.random()>nt*0.7) buzinaLonge(t+0.05,0.025+Math.random()*0.02); }
  // passos a pé
  if(!e.home&&!e.motor&&(e.ape==='andar'||e.ape==='correr')){ const ritmo=e.ape==='correr'?0.29:0.48; m.passo-=dt; if(m.passo<=0){ m.passo=ritmo; pisada(t,e.ape==='correr'?0.22:0.14); } }
  else m.passo=0;
}

// volumes atuais dos sons do mundo (para conferir pelo console)
export const niveisSom=()=>mundo&&{ estado:ctx.state, motor:+mundo.mG.gain.value.toFixed(3), motorHz:+mundo.mA.frequency.value.toFixed(1), transito:+mundo.tG.gain.value.toFixed(3), gente:+mundo.gente[0].g.gain.value.toFixed(3), cidade:+mundo.cG.gain.value.toFixed(3) };

// Grava um som num WAV (sem tocar): renderiza num OfflineAudioContext. Usado para conferir os sons.
// nome: 'batida' | 'explosao' | 'pancada' | 'sirene'
export async function gravarSom(nome, seg=2){
  const real=[ctx,mestre,ruido,sirene], off=new OfflineAudioContext(1,44100*seg,44100);
  ctx=off; mestre=off.createGain(); mestre.gain.value=0.8; mestre.connect(off.destination); sirene=null;
  ruido=off.createBuffer(1,off.sampleRate*2,off.sampleRate); { const d=ruido.getChannelData(0); for(let i=0;i<d.length;i++) d[i]=Math.random()*2-1; }
  if(nome.startsWith('radio')){ rad=null; musicaRadio(+nome.slice(5),0); rad.prox=0; rad.g.gain.value=0.3; musicaRadio(+nome.slice(5),seg); rad=null; }
  else if(nome==='balada'){ bal=null; musicaBalada(0,true,0); bal.passo=512; bal.prox=0; bal.g.gain.value=0.34; musicaBalada(0,true,seg); bal=null; }
  else if(nome==='batida') somBatida(15); else if(nome==='explosao') somExplosao(); else if(nome==='pancada') somPancada(); else somSirene(30);
  const buf=await off.startRendering(); [ctx,mestre,ruido,sirene]=real;
  const d=buf.getChannelData(0); let pico=0; for(const v of d) pico=Math.max(pico,Math.abs(v));
  // WAV 16 bits
  const n=d.length, dv=new DataView(new ArrayBuffer(44+n*2)), w=(o,s)=>[...s].forEach((c,i)=>dv.setUint8(o+i,c.charCodeAt(0)));
  w(0,'RIFF'); dv.setUint32(4,36+n*2,true); w(8,'WAVEfmt '); dv.setUint32(16,16,true); dv.setUint16(20,1,true); dv.setUint16(22,1,true);
  dv.setUint32(24,44100,true); dv.setUint32(28,88200,true); dv.setUint16(32,2,true); dv.setUint16(34,16,true); w(36,'data'); dv.setUint32(40,n*2,true);
  const g=pico>0.98?0.98/pico:1; for(let i=0;i<n;i++) dv.setInt16(44+i*2,Math.max(-1,Math.min(1,d[i]*g))*32767,true);
  return { pico, wav:new Uint8Array(dv.buffer) };
}

// música ambiente baixinha dentro dos comércios: acordes suaves, baixo e arpejo (gerados na hora).
// Cada tipo de loja tem andamento e tom próprios. tipo=null: some devagar e para de tocar.
const PROG=[[60,64,67,71],[57,60,64,67],[62,65,69,72],[55,59,62,65]];      // Cmaj7 · Am7 · Dm7 · G7 (MIDI)
const ESTILO={ padaria:[76,0], lanchonete:[92,2], mercado:[84,-3], roupas:[100,5], farmacia:[70,-5], oficina:[96,-2], bar:[104,3], balada:[124,-2] };
const hz=m=>440*2**((m-69)/12);
let mus=null;
function notaMus(f,t0,dur,tipo,vol,ataque){
  const o=ctx.createOscillator(); o.type=tipo; o.frequency.value=f; const g=ctx.createGain();
  g.gain.setValueAtTime(0.0001,t0); g.gain.linearRampToValueAtTime(vol,t0+ataque+0.005); g.gain.exponentialRampToValueAtTime(0.0001,t0+dur);
  o.connect(g).connect(mus.f); o.start(t0); o.stop(t0+dur+0.05);
}
export function musicaLoja(tipo){
  if(!ctx||ctx.state!=='running') return;
  if(!mus){ mus={ g:ctx.createGain(), f:ctx.createBiquadFilter(), prox:0, passo:0, tipo:null, fora:-1e9 };
    mus.g.gain.value=0; mus.f.type='lowpass'; mus.f.frequency.value=2000; mus.f.connect(mus.g).connect(mestre); }
  const t=ctx.currentTime;
  if(tipo){ if(mus.fora!==0){ mus.g.gain.setTargetAtTime(0.06,t,0.8); } mus.fora=0; mus.tipo=tipo; }
  else { if(mus.fora===0) mus.g.gain.setTargetAtTime(0,t,0.5); if(mus.fora===0) mus.fora=t; if(t-mus.fora>3){ mus.prox=0; return; } }
  const [bpm,tr]=ESTILO[mus.tipo]||[84,0], c=60/bpm/2;                     // c = colcheia
  if(mus.prox<t) mus.prox=t+0.05;
  while(mus.prox<t+0.4){ const s=mus.passo, ac=PROG[Math.floor(s/8)%4], tt=mus.prox;
    if(s%8===0) for(const n of ac) notaMus(hz(n+tr),tt,c*8,'triangle',0.09,0.3);          // acorde
    if(s%4===0) notaMus(hz(ac[0]+tr-24),tt,c*3,'sine',0.3,0.01);                         // baixo
    if(Math.random()<0.8) notaMus(hz(ac[[0,2,1,3,2,1,3,2][s%8]]+tr+12),tt,c*0.9,'sine',0.11,0.005);   // arpejo
    mus.passo++; mus.prox+=c; }
}

// ───────── balada (25/11, pedido do Maicon: "coloca uma música na balada") ─────────
// Música eletrônica própria gerada na hora (124 BPM): bumbo 4x4, palma no 2 e 4, chimbal no contratempo,
// baixo com "sidechain", acordes de serra e um refrão de lead. Ciclo de 64 compassos: intro → sobe → drop → pausa.
// dist = metros até a porta (some aos 90 m); dentro = sem abafar.
const BAL={ bpm:124, prog:[[57,60,64],[53,57,60],[55,59,62],[52,55,59]], hook:[76,0,74,72,0,72,74,76, 0,79,0,76,74,0,72,0] };   // Am · F · G · Em
let bal=null, saidaMus=null;                                                            // saidaMus: filtro de saída (balada ou rádio do carro)
function batida(t,f0,f1,dur,vol){ const o=ctx.createOscillator(), g=ctx.createGain(); o.frequency.setValueAtTime(f0,t); o.frequency.exponentialRampToValueAtTime(f1,t+dur*0.6);
  g.gain.setValueAtTime(vol,t); g.gain.exponentialRampToValueAtTime(0.0001,t+dur); o.connect(g).connect(saidaMus||bal.f); o.start(t); o.stop(t+dur+0.02); }
function chiado(t,tipo,freq,dur,vol){ const s=ctx.createBufferSource(); s.buffer=ruido; const f=ctx.createBiquadFilter(); f.type=tipo; f.frequency.value=freq; f.Q.value=tipo==='bandpass'?1.2:0.7;
  const g=ctx.createGain(); g.gain.setValueAtTime(vol,t); g.gain.exponentialRampToValueAtTime(0.0001,t+dur); s.connect(f).connect(g).connect(saidaMus||bal.f); s.start(t,Math.random()*1.5); s.stop(t+dur+0.02); }
function serra(t,m,dur,vol,ataque=0.01,tipo='sawtooth',detune=0){ const o=ctx.createOscillator(); o.type=tipo; o.frequency.value=hz(m); o.detune.value=detune; const g=ctx.createGain();
  g.gain.setValueAtTime(0.0001,t); g.gain.linearRampToValueAtTime(vol,t+ataque); g.gain.setValueAtTime(vol,t+dur*0.7); g.gain.exponentialRampToValueAtTime(0.0001,t+dur); o.connect(g).connect(saidaMus||bal.f); o.start(t); o.stop(t+dur+0.05); }
export function musicaBalada(dist, dentro, adiante=0.3){
  if(!ctx||(ctx.state!=='running'&&!(ctx instanceof OfflineAudioContext))) return;
  if(!bal){ bal={ g:ctx.createGain(), f:ctx.createBiquadFilter(), prox:0, passo:0 }; bal.g.gain.value=0; bal.f.type='lowpass'; bal.f.frequency.value=800; bal.f.connect(bal.g).connect(mestre); }
  const t=ctx.currentTime, longe=dist==null||dist>90;
  const vol=longe?0:dentro?0.34:0.26*Math.max(0.05,1-dist/90);
  bal.g.gain.setTargetAtTime(vol,t,0.4);
  bal.f.frequency.setTargetAtTime(dentro?9000:Math.max(350,1400-dist*12),t,0.3);           // de fora só passa o grave (som abafado pela parede)
  if(longe){ bal.prox=0; return; }
  saidaMus=bal.f;
  const sh=60/BAL.bpm/4;                                                                 // semicolcheia
  if(bal.prox<t) bal.prox=t+0.05;
  while(bal.prox<t+adiante){ const s=bal.passo, tt=bal.prox, bat=s%16, comp=Math.floor(s/16), parte=Math.floor(comp/16)%4, ac=BAL.prog[comp%4];
    const drop=parte===2, pausa=parte===3, sobe=parte===1;
    if(!pausa&&bat%4===0) batida(tt,150,45,0.32,0.9);                                     // bumbo
    if(pausa&&bat===0&&comp%2===0) batida(tt,120,40,0.5,0.5);
    if((drop||sobe)&&(bat===4||bat===12)) chiado(tt,'bandpass',1500,0.16,0.5);           // palma
    if(!pausa&&bat%4===2) chiado(tt,'highpass',8000,0.09,0.32);                          // chimbal aberto
    if(drop&&bat%2===1) chiado(tt,'highpass',10000,0.03,0.12);                           // chimbal fechado
    if(sobe&&comp%16>=12){ const k=(comp%16-12)*16+bat; if(bat%(comp%16>=14?1:2)===0) chiado(tt,'bandpass',1200+k*20,0.08,0.12+k*0.004); }   // virada subindo
    if(!pausa&&bat%4!==0) serra(tt,ac[0]-24+(bat%4===2?12:0),sh*1.6,drop?0.22:0.14,0.02,'sawtooth');   // baixo no contratempo (sidechain)
    if(bat===0) for(const [i,n] of ac.entries()) for(const d of [-9,9]) serra(tt,n+12,sh*(pausa?16:drop?3:14),drop?0.05:0.035,pausa?0.4:0.01,'sawtooth',d+i*2);   // acordes
    if(drop&&(bat===6||bat===10||bat===14)) for(const n of ac) serra(tt,n+12,sh*2,0.04,0.005,'sawtooth',7);
    if((drop||pausa)&&s%2===0){ const n=BAL.hook[(s/2)%16]; if(n) serra(tt,n-(pausa?12:0),sh*1.8,pausa?0.06:0.07,0.01,'square'); }   // refrão
    bal.passo++; bal.prox+=sh; }
}

// buzina do meu carro (H): duas notas juntas, dura enquanto segura (fim(): solta)
let minhaBuzina=null;
export function buzinar(liga, grave=false){
  if(!ctx||ctx.state!=='running') return;
  if(liga&&!minhaBuzina){ const f=filtro('lowpass',grave?900:1600), g=ganho(); g.gain.setTargetAtTime(0.16,ctx.currentTime,0.01); f.connect(g).connect(mestre);
    const os=(grave?[220,277]:[392,494]).map(fr=>{ const o=ctx.createOscillator(); o.type='square'; o.frequency.value=fr; o.connect(f); o.start(); return o; });
    minhaBuzina={g,os}; }
  else if(!liga&&minhaBuzina){ const b=minhaBuzina; minhaBuzina=null; b.g.gain.setTargetAtTime(0,ctx.currentTime,0.02); for(const o of b.os) o.stop(ctx.currentTime+0.12); }
}

// buzina de um carro do trânsito perto (dist em metros): o motorista bravo
export function somBuzinaTransito(dist){
  if(!ctx||ctx.state!=='running') return; const v=0.14*Math.max(0,1-dist/60); if(v<0.01) return;
  const t=ctx.currentTime; buzinaLonge(t,v); buzinaLonge(t+0.42+Math.random()*0.1,v); }

// ───────── rádio do carro (28/11, pedido do Maicon) ─────────
// Quatro rádios de mentira, cada uma com música própria gerada na hora, no mesmo esquema da balada
// (agenda as notas um pouquinho adiante, em semicolcheias). Sai por um filtro de "alto-falante de carro".
// radio.js escolhe a estação (R no carro) e chama musicaRadio(i) todo quadro; i=null desliga devagar.
export const RADIOS=[
  { nome:'Paiol FM 97,3', bpm:92,  prog:[[55,59,62],[50,54,57],[52,55,59],[48,52,55]], hook:[74,0,74,76,74,0,71,0, 72,0,71,69,67,0,0,0] },   // sertanejo · G D Em C
  { nome:'Vaneirão 104',  bpm:140, prog:[[60,64,67],[65,69,72],[67,71,74],[60,64,67]], hook:[72,74,76,77,79,77,76,74, 72,76,79,76,74,71,72,0] }, // vaneira · C F G C
  { nome:'Estradeira Rock 89', bpm:128, prog:[[52,59,64],[48,55,60],[55,62,67],[50,57,62]], hook:[76,0,79,0,81,79,76,0, 74,0,76,74,71,0,0,0] }, // rock · Em C G D (quinta)
  { nome:'Batidão da Vila 150', bpm:130, prog:[[57,60,64],[57,60,64],[53,57,60],[55,59,62]], hook:[69,0,0,72,0,0,74,0, 72,0,69,0,67,0,69,0] }, // funk · Am Am F G
];
let rad=null;
export function musicaRadio(i, adiante=0.3){
  if(!ctx||(ctx.state!=='running'&&!(ctx instanceof OfflineAudioContext))) return;
  if(!rad){ rad={ g:ctx.createGain(), f:ctx.createBiquadFilter(), hp:ctx.createBiquadFilter(), prox:0, passo:0, est:null };
    rad.g.gain.value=0; rad.f.type='lowpass'; rad.f.frequency.value=5200; rad.hp.type='highpass'; rad.hp.frequency.value=110;
    rad.f.connect(rad.hp).connect(rad.g).connect(mestre); }
  const t=ctx.currentTime;
  if(i==null||!RADIOS[i]){ rad.g.gain.setTargetAtTime(0,t,0.25); rad.prox=0; rad.est=null; return; }
  if(rad.est!==i){ rad.est=i; rad.passo=0; rad.prox=t+0.3; saidaMus=rad.f; chiado(t,'bandpass',2500,0.28,0.25); }   // trocou: chiado de sintonia
  rad.g.gain.setTargetAtTime(0.3,t,0.3);
  const R=RADIOS[i], sh=60/R.bpm/4;
  if(rad.prox<t) rad.prox=t+0.05;
  saidaMus=rad.f;
  while(rad.prox<t+adiante){ const s=rad.passo, tt=rad.prox, b=s%16, comp=Math.floor(s/16), ac=R.prog[comp%4], parte=Math.floor(comp/8)%2, refrao=parte===1;
    if(i===0){            // sertanejo: bumbo e caixa no 2/4, violão em arpejo, baixo alternado, sanfona no refrão
      if(b===0||b===8||(refrao&&b===14)) batida(tt,120,50,0.25,0.7);
      if(b===4||b===12) chiado(tt,'bandpass',1900,0.12,0.38);
      if(b%2===1) chiado(tt,'highpass',7000,0.04,0.08);
      if(b===0||b===8) serra(tt,ac[b?2:0]-24,sh*3.5,0.2,0.01,'triangle');
      if(b%2===0) serra(tt,ac[[0,1,2,1,0,2,1,2][(b/2)%8]]+12,sh*2.2,0.07,0.003,'triangle');
      if(refrao&&s%2===0){ const n=R.hook[(s/2)%16]; if(n) for(const d of [-6,6]) serra(tt,n,sh*1.9,0.035,0.02,'square',d); }
    } else if(i===1){     // vaneira: baixo "um-pá" e acordeão nos contratempos, solo corrido
      if(b%8===0) batida(tt,110,50,0.2,0.6);
      if(b%4===0) serra(tt,ac[(b%8)?2:0]-24,sh*1.8,0.2,0.005,'triangle');
      if(b%4===2) for(const n of ac) serra(tt,n,sh*1.3,0.04,0.005,'square',4);
      if(b%4===2) chiado(tt,'highpass',6000,0.05,0.12);
      if(refrao){ const n=R.hook[s%16]; if(n) for(const d of [-7,7]) serra(tt,n,sh*0.95,0.03,0.004,'square',d); }
      else if(b===0) for(const n of ac) serra(tt,n+12,sh*12,0.02,0.15,'square',3);
    } else if(i===2){     // rock: bumbo/caixa, chimbal, guitarra em quinta abafada, solo no refrão
      if(b===0||b===6||b===8||(refrao&&b===10)) batida(tt,140,45,0.28,0.85);
      if(b===4||b===12){ chiado(tt,'bandpass',1600,0.18,0.5); chiado(tt,'highpass',3000,0.1,0.15); }
      if(b%2===0) chiado(tt,'highpass',9000,0.05,0.13);
      if(b%2===0) for(const n of [ac[0]-12,ac[1]-12]) for(const d of [-12,12]) serra(tt,n,sh*(refrao?1.9:1.1),0.045,0.004,'sawtooth',d);
      if(b%4===0) serra(tt,ac[0]-24,sh*1.8,0.16,0.005,'sawtooth');
      if(refrao&&s%2===0){ const n=R.hook[(s/2)%16]; if(n) serra(tt,n,sh*1.9,0.05,0.01,'sawtooth',5); }
    } else {              // funk: tamborzão, 808 que desliza, sintetizador no refrão
      if([0,3,7,10].includes(b)) batida(tt,160,42,0.3,0.9);
      if([6,11,14].includes(b)) batida(tt,260,140,0.12,0.35);
      if(b===4||b===12) chiado(tt,'bandpass',1400,0.14,0.5);
      if(b%2===1) chiado(tt,'highpass',9000,0.025,0.08);
      if(b===0||b===10) batida(tt,hz(ac[0]-24)*1.5,hz(ac[0]-24),sh*5,0.45);
      if(refrao&&s%2===0){ const n=R.hook[(s/2)%16]; if(n) serra(tt,n,sh*1.5,0.05,0.005,'square'); }
      else if(b===0&&comp%2===0) for(const n of ac) serra(tt,n+12,sh*4,0.03,0.01,'sawtooth',8);
    }
    rad.passo++; rad.prox+=sh; }
}

// ───────── cavalo montado (28/11): cascos no ritmo da andadura e relincho ─────────
// casco: estalo curto (ruído filtrado) com um baque grave por baixo
function casco(t,vol){ const s=ctx.createBufferSource(); s.buffer=ruido; const f=filtro('bandpass',1500+Math.random()*700,1.6), g=ctx.createGain();
  g.gain.setValueAtTime(vol,t); g.gain.exponentialRampToValueAtTime(0.0001,t+0.06); s.connect(f).connect(g).connect(mestre); s.start(t,Math.random()*1.5); s.stop(t+0.08);
  const o=ctx.createOscillator(), g2=ctx.createGain(); o.frequency.setValueAtTime(140,t); o.frequency.exponentialRampToValueAtTime(60,t+0.07);
  g2.gain.setValueAtTime(vol*0.9,t); g2.gain.exponentialRampToValueAtTime(0.0001,t+0.09); o.connect(g2).connect(mestre); o.start(t); o.stop(t+0.1); }
// batidas de cada passada (fração da volta): passo = 4 patas espaçadas, trote = 2 (diagonais juntas), galope = 3 e um voo
const BATIDAS={ 1:[0,0.25,0.5,0.75], 2:[0,0.5], 3:[0,0.11,0.22] };
// g: andadura (1..3); fase0→fase1: quanto a passada andou neste quadro (radianos). Toca as batidas que caíram no meio.
export function somCascos(g, fase0, fase1){
  if(!ctx||ctx.state!=='running') return; const B=BATIDAS[g]; if(!B) return;
  const a=fase0/(Math.PI*2), b=fase1/(Math.PI*2), vol=g===3?0.2:g===2?0.15:0.11;
  for(let n=Math.floor(a);n<=Math.floor(b);n++) for(const k of B){ const x=n+k; if(x>a&&x<=b) casco(ctx.currentTime+0.01+Math.random()*0.015,vol); }
}
// relincho: duas serras que sobem, tremem (vibrato) e caem, com bufo no fim. forca 0..1+
export function somRelincho(forca=1){
  if(!ctx||ctx.state!=='running') return; const t=ctx.currentTime, d=0.8+0.4*Math.min(1,forca), v=0.13*Math.min(1.2,forca);
  const f=filtro('bandpass',1300,1.1), g=ganho(); g.gain.setValueAtTime(0.0001,t); g.gain.linearRampToValueAtTime(v,t+0.06); g.gain.setValueAtTime(v,t+d*0.6); g.gain.exponentialRampToValueAtTime(0.0001,t+d);
  f.connect(g).connect(mestre);
  const lfo=ctx.createOscillator(), lg=ctx.createGain(); lfo.frequency.value=11; lg.gain.value=60; lfo.connect(lg); lfo.start(t); lfo.stop(t+d);
  for(const det of [0,7]){ const o=ctx.createOscillator(); o.type='sawtooth'; o.detune.value=det*10;
    o.frequency.setValueAtTime(520,t); o.frequency.linearRampToValueAtTime(980,t+d*0.25); o.frequency.linearRampToValueAtTime(760,t+d*0.6); o.frequency.exponentialRampToValueAtTime(380,t+d);
    lg.connect(o.frequency); o.connect(f); o.start(t); o.stop(t+d+0.02); }
  rajada(t+d*0.92,0.25,0.06*forca,'lowpass',700);                                    // bufo
}
