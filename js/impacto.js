// Sensação de impacto (13/12, auditoria com a skill game-feel): soco/chute que acerta, levar pancada e batida
// de carro só tocavam som. Agora:
//  · tremida da câmera por "trauma" (0–1, cai sozinho): o deslocamento é trauma², então pancada leve quase não
//    mexe e batida forte sacode. Só a câmera treme (nada no mundo se mexe), em tempo real, com senos suaves;
//  · parada de impacto (hit-stop): por ~0,05 s o jogo anda a 5% da velocidade. A mais nova manda; nunca passa de 0,15 s.
// Botão 📳 no menu ☰ desliga a tremida (fica salvo no navegador).
import { camera, $ } from './cena.js';

const CHAVE='matelandia3d.tremida';
let ligada=true; try{ ligada=localStorage.getItem(CHAVE)!=='0'; }catch(_){}
let trauma=0, t=0, paradaAte=0, nTremer=0, nParar=0;

export function tremer(q){ trauma=Math.min(1,trauma+q); nTremer++; }
export function parar(seg=0.05){ nParar++; paradaAte=Math.max(paradaAte,performance.now()+Math.min(0.15,seg)*1000); }
// fator do tempo da simulação neste quadro (1 = normal)
export const ritmoTempo=()=>performance.now()<paradaAte?0.05:1;

// chamado depois de a câmera estar posicionada (main.js), com o dt real do quadro
export function aplicarTremida(dtReal){
  if(trauma<=0) return;
  trauma=Math.max(0,trauma-1.6*dtReal); t+=dtReal*30;
  if(!ligada) return;
  const k=trauma*trauma;
  camera.position.x+=0.35*k*Math.sin(t*1.7); camera.position.y+=0.25*k*Math.sin(t*2.3); camera.position.z+=0.35*k*Math.sin(t*1.3);
  camera.rotateZ(0.05*k*Math.sin(t*1.1));
}

function rotulo(b){ b.textContent=(ligada?'📳':'📴')+' Tremida'; }
const b=$('tremidaBtn');
if(b){ rotulo(b); b.addEventListener('click',e=>{ ligada=!ligada; try{ localStorage.setItem(CHAVE,ligada?'1':'0'); }catch(_){} rotulo(b);
  const a=$('aviso'); if(a){ a.textContent=ligada?'📳 Tremida da câmera ligada':'📴 Tremida da câmera desligada'; a.style.opacity=1; clearTimeout(a._t); a._t=setTimeout(()=>a.style.opacity=0,1800); }
  e.currentTarget.blur(); }); }

// para testes (no console: import("/js/impacto.js"))
export const _testeImpacto={ get trauma(){ return trauma; }, get tremidas(){ return nTremer; }, get paradas(){ return nParar; } };
