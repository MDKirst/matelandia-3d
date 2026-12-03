// Avisos por e-mail (03/12): caixa "Quero receber…" na tela inicial, só para quem entrou com o Google.
// Marcou → grava avisos/{uid} (e-mail, 1º nome, token de saída k) e, enquanto estiver marcada, um resumo
// do jogo tirado do navegador (com quais moradores a pessoa tem amizade, segredos, peças do plano).
// Esse resumo é o que deixa o e-mail falar "a Kelly perguntou de você". Os e-mails saem do Gmail do criador
// por uma tarefa agendada (tools/avisos/), no máximo a cada 2 dias, com link de sair (sair-avisos.html).
import { nuvem, lerAvisosNuvem, gravarAvisosNuvem, mudarAvisosNuvem } from './nuvem.js';

const CH_M='matelandia3d.moradores', CH_S='matelandia3d.segredos';
const ler=k=>{ try{ return JSON.parse(localStorage.getItem(k))||{}; }catch(e){ return {}; } };
const ID=/^[a-z0-9-]{1,32}$/;

// resumo pequeno (a regra limita os campos): até 8 moradores com amizade, o último com quem conversou
export function resumoJogo(){
  const m=ler(CH_M), s=ler(CH_S);
  const amizade={};
  Object.entries(m.amizade||{}).filter(([id,n])=>ID.test(id)&&n>0).sort((a,b)=>b[1]-a[1]).slice(0,8)
    .forEach(([id,n])=>amizade[id]=Math.max(0,Math.min(5,n|0)));
  const ult=Object.entries(m.ultima||{}).filter(([id])=>ID.test(id)).sort((a,b)=>b[1]-a[1])[0];
  const r={ amizade, segredos:Object.keys(s.achados||{}).length, pecas:Array.isArray(m.pecas)?m.pecas.length:0, final:!!m.final };
  if(ult) r.ultimo=ult[0];
  return r;
}

const novoK=()=>{ const b=crypto.getRandomValues(new Uint8Array(24)); return [...b].map(x=>'abcdefghijkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789'[x%56]).join(''); };
let ligado=false, ultimoEnvio='', ultimoVisto=0, timer=null;

// true = está recebendo (marcou e não saiu pelo link do e-mail)
export async function estadoAvisos(){
  const r=await lerAvisosNuvem(); ligado=!!(r?.av?.ok&&r.sair!==r.av.k);
  if(ligado) iniciarSync(); return ligado;
}
export async function ligarAvisos(on){
  if(!nuvem.conta) return false;
  if(on){
    const jogo={ ...resumoJogo(), visto:Date.now() };
    const nome=(nuvem.conta.nome||'').trim().split(/\s+/)[0].slice(0,24);
    if(!await gravarAvisosNuvem({ nome, ok:true, k:novoK(), t:Date.now(), jogo })) return false;
    ligado=true; ultimoEnvio=JSON.stringify(resumoJogo()); ultimoVisto=Date.now(); iniciarSync(); return true;
  }
  if(!await mudarAvisosNuvem({ ok:false, t:Date.now() })) return false;
  ligado=false; return true;
}
// manda o resumo só quando mudou (ou 30 min depois, para atualizar "jogou por último")
function sync(){
  if(!ligado||!nuvem.conta) return;
  const r=resumoJogo(), s=JSON.stringify(r), agora=Date.now();
  if(s===ultimoEnvio&&agora-ultimoVisto<30*60e3) return;
  ultimoEnvio=s; ultimoVisto=agora; mudarAvisosNuvem({ jogo:{ ...r, visto:agora } });
}
function iniciarSync(){
  if(timer) return;
  timer=setInterval(sync,120e3);
  addEventListener('pagehide',sync);
  document.addEventListener('visibilitychange',()=>{ if(document.hidden) sync(); });
}
