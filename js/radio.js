// Rádio do carro (28/11, pedido do Maicon). R dentro de um carro troca a estação; a última opção desliga.
// A música é gerada na hora em som.js (musicaRadio). Moto, bike e cavalo não têm rádio.
// A estação escolhida fica guardada no navegador e volta ao entrar em qualquer carro.
import { $ } from './cena.js';
import { RADIOS, musicaRadio } from './som.js';
import * as veic from './veiculos.js';

let est=-1;                                                                     // -1 = desligado
try{ const g=localStorage.getItem('matelandia3d.radio'), v=g==null?NaN:+g; if(Number.isInteger(v)&&v>=-1&&v<RADIOS.length) est=v; }catch(e){}
export const temRadio=c=>!!c&&!c.tipo.moto&&!c.montaria;
const digitando=()=>{ const a=document.activeElement; return a&&(a.tagName==='INPUT'||a.tagName==='TEXTAREA'||a.isContentEditable); };

export function trocarRadio(){
  est=est+1>=RADIOS.length?-1:est+1;
  try{ localStorage.setItem('matelandia3d.radio',String(est)); }catch(e){}
  const a=$('aviso'); if(a){ a.textContent=est<0?'📻 Rádio desligado (R)':`📻 ${RADIOS[est].nome} (R troca)`; a.style.opacity=1; clearTimeout(trocarRadio.t); trocarRadio.t=setTimeout(()=>a.style.opacity=0,1800); }
}
addEventListener('keydown',e=>{ if(e.code==='KeyR'&&!e.repeat&&!digitando()&&temRadio(veic.dirigindo)) trocarRadio(); });
$('radioBtn')?.addEventListener('click',e=>{ trocarRadio(); e.currentTarget.blur(); });

// nome para o velocímetro ('' sem rádio)
export const nomeRadio=()=>temRadio(veic.dirigindo)&&est>=0?RADIOS[est].nome:'';
// todo quadro (main.js): toca só dentro de um carro com o rádio ligado
export function tocarRadio(){ musicaRadio(temRadio(veic.dirigindo)&&est>=0?est:null); }
