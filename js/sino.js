// 🔔 Sininho de notificações (pedido do Maicon, 03/12): o que aconteceu com as suas coisas fica guardado numa
// lista, com um contador vermelho de não lidas no botão da barra do topo. Abrir a lista marca tudo como lido.
// Qualquer módulo avisa com notificar(ic, texto). Guardado no navegador (matelandia3d.sino), até 40 avisos.
import { $ } from './cena.js';

const CHAVE='matelandia3d.sino', MAX=40;
const dados=(()=>{ try{ const d=JSON.parse(localStorage.getItem(CHAVE)); if(Array.isArray(d?.lista)) return d; }catch(e){} return { lista:[] }; })();
const salvar=()=>{ try{ localStorage.setItem(CHAVE,JSON.stringify(dados)); }catch(e){} };
const naoLidas=()=>dados.lista.filter(n=>!n.lido).length;

function quando(t){
  const s=(Date.now()-t)/1000;
  if(s<60) return 'agora'; if(s<3600) return `há ${Math.floor(s/60)} min`; if(s<86400) return `há ${Math.floor(s/3600)} h`;
  return new Date(t).toLocaleString('pt-BR',{ day:'2-digit', month:'2-digit', hour:'2-digit', minute:'2-digit' });
}
function contador(){
  const n=naoLidas(), c=$('sinoNum'), b=$('sinoBtn'); if(!c||!b) return;
  c.textContent=n>9?'9+':n||''; b.classList.toggle('tem',n>0);
  b.setAttribute('aria-label',n?`Notificações: ${n} não ${n>1?'lidas':'lida'}`:'Notificações');
}
function desenhar(){
  const l=$('sinoLista'); l.replaceChildren();
  if(!dados.lista.length){ const v=document.createElement('div'); v.className='vazio'; v.textContent='Nada por aqui ainda. Quando algo acontecer com os seus comércios, aparece aqui.'; l.append(v); return; }
  for(const n of dados.lista){
    const d=document.createElement('div'); d.className='nota'+(n.lido?'':' nova');
    const ic=document.createElement('i'); ic.textContent=n.ic||'🔔';
    const tx=document.createElement('div'); const b=document.createElement('b'); b.textContent=n.txt; const s=document.createElement('span'); s.textContent=quando(n.t);
    tx.append(b,s); d.append(ic,tx); l.append(d); }
}
export function abrirSino(){ desenhar(); $('sino').classList.add('on'); for(const n of dados.lista) n.lido=true; salvar(); contador(); }
export function fecharSino(){ $('sino').classList.remove('on'); desenhar(); }
// novo aviso no topo da lista. t = quando aconteceu (padrão: agora)
export function notificar(ic, txt, t=Date.now()){
  dados.lista.unshift({ ic, txt:String(txt).slice(0,220), t, lido:false });
  dados.lista.sort((a,b)=>b.t-a.t); dados.lista.length=Math.min(dados.lista.length,MAX);
  salvar(); contador();
  if($('sino')?.classList.contains('on')) abrirSino();                  // lista aberta: entra já como lida
  const b=$('sinoBtn'); if(b){ b.classList.remove('toca'); void b.offsetWidth; b.classList.add('toca'); }   // balança o sininho
}

$('sinoBtn').addEventListener('click',e=>{ e.currentTarget.blur(); $('sino').classList.contains('on')?fecharSino():abrirSino(); });
$('sinoFechar').addEventListener('click',fecharSino);
$('sinoLimpar').addEventListener('click',()=>{ dados.lista.length=0; salvar(); contador(); desenhar(); });
$('sino').addEventListener('click',e=>{ if(e.target.id==='sino') fecharSino(); });
contador();
export const _testeSino={ dados, naoLidas };
