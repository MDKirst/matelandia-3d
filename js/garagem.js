// Garagem (28/11, pedido do Maicon): o veículo que você deixa dentro de um terreno seu fica guardado
// (tipo, cores, dano e onde parou) e aparece lá de novo na próxima vez que abrir o jogo.
// Vale para os carros/motos estacionados da cidade e para os carros pegos na rua (de uma peça só:
// carreta e cavalo mecânico com reboque não cabem). Cavalo montado e bike de criança não entram.
// Fica salvo neste navegador (matelandia3d.garagem); até 3 veículos por terreno.
import * as veic from './veiculos.js';
import { meuLoteEm, lotesMeus, avisarTerreno } from './terrenos.js';
import { moldeDoTransito } from './transito.js';

const CHAVE='matelandia3d.garagem', MAX_POR_LOTE=3;
let lista=[];                                                // {gid, lote, origem:'frota'|'rua', id, x, z, h, cores:[hex], dano, quebrado}
try{ const s=JSON.parse(localStorage.getItem(CHAVE)); if(Array.isArray(s)) lista=s.filter(e=>e&&e.gid&&e.lote&&e.id); }catch(e){}
const gravar=()=>{ try{ localStorage.setItem(CHAVE,JSON.stringify(lista)); }catch(e){ console.warn('garagem não salvou',e); } };
const cabe=c=>!!c&&!c.montaria&&c.tipo.id!=='bike'&&(!c.arqRua||!!moldeDoTransito(c.arqRua,true));

// main.js chama logo depois de descer do veículo
export function aoDescer(c){
  if(!c||c.montaria||c.tipo.id==='bike') return;
  const p=c.obj.position, l=meuLoteEm(p.x,p.z), i=c.gid?lista.findIndex(e=>e.gid===c.gid):-1;
  if(!l){ if(i>=0){ lista.splice(i,1); gravar(); c.garagem=false; if(c.arqRua) c.solto=true; } return; }   // tirou da garagem e largou fora
  if(!cabe(c)){ avisarTerreno('Esse veículo não cabe na garagem'); return; }
  if(i<0&&lista.filter(e=>e.lote===l.id).length>=MAX_POR_LOTE){ avisarTerreno(`🏠 Garagem cheia: cabem ${MAX_POR_LOTE} veículos por terreno`); return; }
  const e=i>=0?lista[i]:{ gid:Date.now().toString(36)+Math.random().toString(36).slice(2,6) };
  Object.assign(e,{ lote:l.id, origem:c.arqRua?'rua':'frota', id:c.arqRua||c.tipo.id, x:+p.x.toFixed(2), z:+p.z.toFixed(2), h:+c.h.toFixed(3),
    cores:c.mats.map(([,cor])=>cor.getHex()), dano:Math.round(c.dano||0), quebrado:!!c.quebrado });
  if(i<0){ lista.push(e); avisarTerreno(`🏠 Guardado na sua garagem (${c.tipo.nome}): fica aqui quando você voltar`); }
  c.gid=e.gid; c.garagem=true; c.solto=false;                // guardado não some nem conta como carro largado
  gravar();
}

function colocar(e){
  let c=null;
  if(e.origem==='frota'){ c=veic.frota.find(o=>!o.arqRua&&o.tipo.id===e.id&&!o.gid); if(!c) return false;
    c.obj.position.set(e.x,0,e.z); c.h=e.h; c.obj.rotation.y=e.h; c.v=0; }
  else { const obj=moldeDoTransito(e.id); if(!obj) return false; c=veic.adotar({obj, arq:e.id, x:e.x, z:e.z, h:e.h}); }
  c.gid=e.gid; c.garagem=true; c.solto=false;
  if(Array.isArray(e.cores)&&e.cores.length===c.mats.length) c.mats.forEach(([,cor],k)=>cor.setHex(e.cores[k]));
  c.dano=Math.max(0,Math.min(100,e.dano||0)); c.quebrado=!!e.quebrado; c.queima=0;
  const k=c.quebrado?0:1-0.55*c.dano/100;
  for(const [m,cor] of c.mats){ if(c.quebrado) m.color.setRGB(0.18,0.17,0.16); else m.color.copy(cor).multiplyScalar(k); }
  return true;
}

// main.js chama depois de carregar veículos e trânsito. Com conta online, o dono do terreno chega
// um pouco depois: tenta de novo por até 2 minutos. Terreno que deixou de ser seu: o veículo sai da lista.
export function restaurarGaragem(){
  let pend=[...lista], t0=performance.now();
  const passo=()=>{
    const meus=new Set(lotesMeus().map(l=>l.id));
    pend=pend.filter(e=>{ if(!meus.has(e.lote)) return true; if(!colocar(e)) console.warn('garagem: não achei',e.id); return false; });
    if(pend.length&&performance.now()-t0<120000) return setTimeout(passo,2000);
    if(pend.length){ const fora=new Set(pend.map(e=>e.gid)); lista=lista.filter(e=>!fora.has(e.gid)); gravar(); }
  };
  passo();
}
export const garagemSalva=()=>lista.map(e=>({...e}));
