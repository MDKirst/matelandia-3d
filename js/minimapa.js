// Minimapa redondo (norte para cima)
import { $ } from './cena.js';
import { ruas, predios } from './cidade.js';

const mm=$('mini').getContext('2d'); const MMS=380, ESC=0.75; // px por metro

// rumo: direção da seta do jogador (0 = +Z, sul). veiculos: [{x,z,h,comp,larg}] estacionados;
// transito: [[x,z],...]
// alvo: [x,z] da entrega (fica na borda do mapa se estiver longe)
// jogadores: [[x,z,nome,cor]] dos outros jogadores online (bolinha na cor dele + nome; na borda se longe)
// terrenos: { meus, outros, livres } — os seus em laranja (com 🏠 na borda se longe), dos outros em cinza, à venda em verde
export function minimapa(px,pz,rumo,veiculos=[],transito=[],alvo=null,jogadores=[],terrenos=null,rota=null){
  const alc=MMS/2/ESC;
  mm.fillStyle='#22352a'; mm.fillRect(0,0,MMS,MMS);
  mm.save(); mm.translate(MMS/2,MMS/2); mm.scale(ESC,ESC); mm.translate(-px,-pz);
  if(terrenos){ const lote=(l,fill,stroke)=>{ const [x,z]=l.centro; if(Math.abs(x-px)>alc+20||Math.abs(z-pz)>alc+20) return;
      mm.beginPath(); l.cantos.forEach((q,i)=>i?mm.lineTo(q[0],q[1]):mm.moveTo(q[0],q[1])); mm.closePath(); mm.fillStyle=fill; mm.fill(); mm.strokeStyle=stroke; mm.lineWidth=2.5; mm.stroke(); };
    for(const l of terrenos.livres||[]) lote(l,'rgba(34,197,94,.55)','#bbf7d0');                   // à venda: verde (cor da placa VENDE-SE)
    for(const l of terrenos.outros) lote(l,'rgba(148,163,184,.45)','#cbd5e1');
    for(const l of terrenos.meus) lote(l,'rgba(249,115,22,.75)','#fff7ed');
    // postos e balada (17/11): ícone no lote; a balada à venda pisca até alguém comprar
    const pisca=Math.floor(performance.now()/450)%2===0;
    for(const l of terrenos.livres||[]) if(l.esp==='balada') lote(l,pisca?'rgba(217,70,239,.9)':'rgba(250,204,21,.85)','#fdf4ff');
    mm.font='22px system-ui'; mm.textAlign='center'; mm.textBaseline='middle';
    for(const l of [...(terrenos.livres||[]),...terrenos.outros,...terrenos.meus]) if(l.esp){ const [x,z]=l.centro; if(Math.abs(x-px)<alc+20&&Math.abs(z-pz)<alc+20) mm.fillText(l.esp==='posto'?'⛽':'🪩',x,z); }
    mm.textBaseline='alphabetic'; }
  mm.fillStyle='#8d8676';
  const cs=terrenos?.casas; if(cs){ for(const [lista,cor] of [[cs.outras,'#94a3b8'],[cs.minhas,'#F97316']]) for(const pts of lista){ mm.fillStyle=cor; mm.beginPath(); pts.forEach((q,i)=>i?mm.lineTo(q[0],q[1]):mm.moveTo(q[0],q[1])); mm.closePath(); mm.fill(); } mm.fillStyle='#8d8676'; }
  for(const p of predios){ const b=p.bb; if(b[2]<px-alc||b[0]>px+alc||b[3]<pz-alc||b[1]>pz+alc) continue;
    mm.beginPath(); p.pts.forEach((q,i)=>i?mm.lineTo(q[0],q[1]):mm.moveTo(q[0],q[1])); mm.fill(); }
  mm.lineCap='round'; mm.lineJoin='round';
  for(const r of ruas){ const b=r.bb; if(b[2]<px-alc||b[0]>px+alc||b[3]<pz-alc||b[1]>pz+alc) continue;
    mm.strokeStyle=r.pe?'#9aa58f':'#f1f5f9'; mm.lineWidth=Math.max(r.w,r.pe?2:5);
    mm.beginPath(); r.pts.forEach((q,i)=>i?mm.lineTo(q[0],q[1]):mm.moveTo(q[0],q[1])); mm.stroke(); }
  if(rota&&rota.length>1){ mm.strokeStyle='#a855f7'; mm.lineWidth=6; mm.beginPath(); rota.forEach((q,i)=>i?mm.lineTo(q[0],q[1]):mm.moveTo(q[0],q[1])); mm.stroke(); }   // rota do GPS
  mm.fillStyle='#64748b';
  for(const [x,z] of transito){ mm.beginPath(); mm.arc(x,z,3.2,0,Math.PI*2); mm.fill(); }
  mm.fillStyle='#38bdf8'; mm.strokeStyle='#0c4a6e'; mm.lineWidth=1.5;
  for(const v of veiculos){ mm.save(); mm.translate(v.x,v.z); mm.rotate(-v.h); mm.fillRect(-v.larg/2-1,-v.comp/2-1,v.larg+2,v.comp+2); mm.strokeRect(-v.larg/2-1,-v.comp/2-1,v.larg+2,v.comp+2); mm.restore(); }
  mm.restore();
  // outros jogadores: na cor de cada um, com o nome; longe = na borda, com a distância
  mm.font='bold 15px system-ui'; mm.textAlign='center'; mm.textBaseline='middle';
  for(const [x,z,nome,cor] of jogadores){ let dx=(x-px)*ESC, dz=(z-pz)*ESC; const d=Math.hypot(dx,dz), lim=MMS/2-14, longe=d>lim;
    if(longe){ dx*=lim/d; dz*=lim/d; }
    const sx=MMS/2+dx, sy=MMS/2+dz;
    mm.fillStyle=cor||'#22d3ee'; mm.strokeStyle='#0b1220'; mm.lineWidth=3; mm.beginPath(); mm.arc(sx,sy,longe?7:8,0,Math.PI*2); mm.fill(); mm.stroke();
    const txt=(nome||'Jogador')+(longe?` · ${Math.round(d/ESC)>=1000?(d/ESC/1000).toFixed(1).replace('.',',')+' km':Math.round(d/ESC)+' m'}`:'');
    const ty=sy+(sy>MMS-40?-20:20), tx=Math.max(60,Math.min(MMS-60,sx));
    mm.lineWidth=4; mm.strokeText(txt,tx,ty); mm.fillText(txt,tx,ty); }
  mm.textBaseline='alphabetic';
  // ícone em cada terreno seu (na borda do mapa quando longe): 🏡 casa, 🏠 casa de aluguel, 🏘️ kitnet, o do comércio, 📍 vazio (21/11)
  const marca=(x,z,ic)=>{ let dx=(x-px)*ESC, dz=(z-pz)*ESC; const d=Math.hypot(dx,dz), lim=MMS/2-18; if(d>lim){ dx*=lim/d; dz*=lim/d; }
    mm.fillStyle='#F97316'; mm.strokeStyle='#111'; mm.lineWidth=3; mm.beginPath(); mm.arc(MMS/2+dx,MMS/2+dz,13,0,Math.PI*2); mm.fill(); mm.stroke();
    mm.font='16px system-ui'; mm.textAlign='center'; mm.fillText(ic,MMS/2+dx,MMS/2+dz+6); };
  for(const pts of terrenos?.casas?.minhas||[]){ let x=0,z=0; for(const q of pts){ x+=q[0]; z+=q[1]; } marca(x/pts.length,z/pts.length,'🏡'); }   // casas compradas na rua
  for(const l of terrenos?.meus||[]){ let dx=(l.centro[0]-px)*ESC, dz=(l.centro[1]-pz)*ESC; const d=Math.hypot(dx,dz), lim=MMS/2-18; if(d>lim){ dx*=lim/d; dz*=lim/d; }
    mm.fillStyle='#F97316'; mm.strokeStyle='#111'; mm.lineWidth=3; mm.beginPath(); mm.arc(MMS/2+dx,MMS/2+dz,13,0,Math.PI*2); mm.fill(); mm.stroke();
    mm.font='16px system-ui'; mm.textAlign='center'; mm.fillText(l.ic||'📍',MMS/2+dx,MMS/2+dz+6); }
  mm.save(); mm.translate(MMS/2,MMS/2); mm.rotate(-rumo);
  mm.fillStyle='#F97316'; mm.strokeStyle='#111'; mm.lineWidth=3;
  mm.beginPath(); mm.moveTo(0,18); mm.lineTo(11,-12); mm.lineTo(0,-5); mm.lineTo(-11,-12); mm.closePath(); mm.fill(); mm.stroke(); mm.restore();
  if(alvo){ let dx=(alvo[0]-px)*ESC, dz=(alvo[1]-pz)*ESC; const d=Math.hypot(dx,dz), lim=MMS/2-16; if(d>lim){ dx*=lim/d; dz*=lim/d; }
    mm.fillStyle='#facc15'; mm.strokeStyle='#111'; mm.lineWidth=3; mm.beginPath(); mm.arc(MMS/2+dx,MMS/2+dz,12,0,Math.PI*2); mm.fill(); mm.stroke();
    mm.fillStyle='#111'; mm.font='bold 16px system-ui'; mm.textAlign='center'; mm.fillText('📦',MMS/2+dx,MMS/2+dz+6); }
  mm.fillStyle='#fff'; mm.font='bold 22px system-ui'; mm.textAlign='center'; mm.fillText('N',MMS/2,34);
}
