// Tutorial curto (29/11): na primeira vez que a pessoa joga, um cartão no alto ensina 3 passos — andar, entrar num
// veículo e abrir o mapa para achar um destino. Texto diferente no computador e no celular. Dá para pular (✕ ou
// "Pular"), e rever pelo botão "🎓 Tutorial" do menu ☰. Não trava nada: a pessoa joga livre o tempo todo.
// Guardado no navegador (matelandia3d.tutorial = 'feito'); main.js chama atualizarTutorial a cada quadro.
import { $ } from './cena.js';

const TOQUE=matchMedia('(pointer:coarse)').matches;
const PASSOS=[
  { id:'andar', titulo:'Ande pela cidade',
    pc:'Use <b>W A S D</b> ou as <b>setas</b> para andar. Segure <b>Shift</b> para correr. Arraste o mouse para girar a câmera.',
    toque:'Arraste o dedo no <b>lado esquerdo</b> da tela para andar. Arraste no <b>lado direito</b> para girar a câmera.' },
  { id:'veiculo', titulo:'Entre num veículo',
    pc:'Chegue perto de um carro, moto ou bicicleta (os estacionados e os da rua) e aperte <b>E</b>. Aperte <b>E</b> de novo para descer.',
    toque:'Chegue perto de um carro, moto ou bicicleta e toque no botão <b>Entrar</b> que aparece à direita.' },
  { id:'destino', titulo:'Escolha um destino',
    pc:'Aperte <b>M</b> para abrir o mapa e toque num lugar para ligar o GPS. Para ganhar dinheiro, aperte <b>O</b> (trabalhos) ou <b>N</b> no veículo (entregas).',
    toque:'Toque em <b>☰</b> no painel de cima e depois em <b>🗺️ Mapa</b>; escolha um lugar para ligar o GPS. Em <b>💼 Trabalho</b> você ganha dinheiro.' },
];
const CHAVE='matelandia3d.tutorial';
const lido=()=>{ try{ return localStorage.getItem(CHAVE); }catch(e){ return 'feito'; } };
const marcar=v=>{ try{ localStorage.setItem(CHAVE,v); }catch(e){} };
const tut={ ativo:false, i:0, andou:0, ult:null, fim:0, espera:0 };

function desenhar(){
  const el=$('tutorial'); if(!el) return;
  if(tut.fim){ el.querySelector('.tPasso').textContent='Tutorial concluído';
    el.querySelector('.tTitulo').textContent='Pronto! A cidade é sua 🎉';
    el.querySelector('.tTexto').innerHTML='Explore à vontade. A lista de comandos fica '+(TOQUE?'no <b>📖 Manual</b>':'na tecla <b>I</b>')+', e dá para rever este tutorial em <b>☰ → 🎓 Tutorial</b>.';
    el.querySelector('.tPular').style.display='none'; return; }
  const p=PASSOS[tut.i];
  el.querySelector('.tPasso').textContent=`Tutorial · passo ${tut.i+1} de ${PASSOS.length}`;
  el.querySelector('.tTitulo').textContent=p.titulo;
  el.querySelector('.tTexto').innerHTML=TOQUE?p.toque:p.pc;          // textos fixos deste arquivo (nada vindo de fora)
  el.querySelector('.tPular').style.display='';
}
// espera: segundos antes de aparecer (ao entrar no jogo, deixa sumir o aviso de conquista "Bem-vindo", que fica no mesmo lugar no celular deitado)
export function iniciarTutorial(espera=0){ tut.ativo=true; tut.i=0; tut.andou=0; tut.ult=null; tut.fim=0; tut.espera=espera; marcar('visto'); desenhar(); }
function fechar(concluiu){ tut.ativo=false; marcar('feito'); const el=$('tutorial'); if(el) el.style.display='none'; }
function avancar(){ tut.i++; tut.andou=0; if(tut.i>=PASSOS.length){ tut.fim=8; marcar('feito'); } desenhar(); }

// s: { x, z, dirigindo, mapa, homeAberta }
export function atualizarTutorial(dt,s){
  const el=$('tutorial'); if(!el) return;
  if(!tut.ativo||s.homeAberta){ el.style.display='none'; return; }
  if(tut.espera>0){ tut.espera-=dt; el.style.display='none'; tut.ult=[s.x,s.z]; return; }
  el.style.display='block';
  if(tut.fim){ tut.fim-=dt; if(tut.fim<=0) fechar(true); return; }
  const id=PASSOS[tut.i].id;
  if(id==='andar'){ if(tut.ult&&!s.dirigindo) tut.andou+=Math.min(3,Math.hypot(s.x-tut.ult[0],s.z-tut.ult[1])); tut.ult=[s.x,s.z]; if(tut.andou>8) avancar(); }
  else if(id==='veiculo'){ if(s.dirigindo) avancar(); }
  else if(id==='destino'){ if(s.mapa) avancar(); }
}

$('tutorial')?.querySelector('.tFechar')?.addEventListener('click',e=>{ fechar(false); e.currentTarget.blur(); });
$('tutorial')?.querySelector('.tPular')?.addEventListener('click',e=>{ fechar(false); e.currentTarget.blur(); });
$('tutBtn')?.addEventListener('click',e=>{ iniciarTutorial(); e.currentTarget.blur(); });
// primeira vez que entra no jogo (JOGAR): começa sozinho; quem já viu ou pulou não vê de novo
addEventListener('matelandia:jogar',()=>{ if(!tut.ativo&&!lido()) iniciarTutorial(6); });
