// Tela inicial: título, escolha do personagem (prévia 3D girando) e o botão JOGAR.
// A cidade carrega por trás enquanto a câmera sobrevoa o centro. Esc ou ☰ Menu voltam aqui.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { $ } from './cena.js';
import { usarPersonagem } from './avatar.js';
import { semRelevo } from './relevo.js';
import { LEVE } from './config.js';
import { nuvem, conectarNuvem, aoTrocarConta, entrarGoogle, sairGoogle, souAdmin, lerPersonagemInfo, baixarPersonagem } from './nuvem.js';
import { estadoAvisos, ligarAvisos } from './avisos.js';

// Maicon + os da Quaternius (assets/pessoas) + os pilotos do Couro & Asfalto
export const PERSONAGENS = [
  { id:'maicon', nome:'Maicon', papel:'o criador', arq:'assets/maicon-animado.glb', admin:true },
  ...[['male-casual','Lucas','casual'],['female-casual','Ana','casual'],['male-shirt','Pedro','camisa'],['female-dress','Clara','vestido'],
     ['male-long-sleeve','João','manga longa'],['female-tank-top','Júlia','regata'],['male-suit','Dr. Paulo','terno'],['female-alternative','Bia','alternativa'],
     ['male-casual-2-24','Rafa','casual'],['female-casual-2-24','Luana','casual'],['male-worker-24','Seu Antônio','trabalhador'],['female-worker-24','Dona Cida','trabalhadora'],
     ['male-farmer-24','Seu Valdir','agricultor'],['female-formal-24','Helena','social'],['male-casual-hoodie-24','Theo','moletom'],['female-suit-24','Marta','executiva'],
     ['male-beach-24','Kauã','praia'],['male-suit-24','Ricardo','executivo'],['male-punk-24','Dudu','punk'],['female-jeans','Paula','jeans']]
    .map(([id,nome,papel])=>({ id, nome, papel, arq:`assets/pessoas/${id}.glb` })),
  // pilotos do Couro & Asfalto (IA + Mixamo), pedido do Maicon em 16/11
  { id:'valdir', nome:'Seu Valdir', papel:'agricultor', arq:'assets/pessoas/valdir.glb' },   // IA (FLUX → TRELLIS.2) + Mixamo, 16/11
  { id:'valdir2', nome:'Seu Valdir 2', papel:'agricultor', arq:'assets/pessoas/valdir2.glb' },
  { id:'policial', nome:'Policial', papel:'polícia militar', arq:'assets/pessoas/policial.glb' },
  { id:'fortao', nome:'Fortão', papel:'lutador', arq:'assets/pessoas/fortao.glb' },   // IA + Mixamo com socos de verdade (19/11)
  ...[['piloto-estradeiro','Estradeiro','motociclista'],['piloto-gladius','Gladius','motociclista'],['piloto-ludwick','Ludwick','motociclista']]
    .map(([id,nome,papel])=>({ id, nome, papel, arq:`assets/pessoas/${id}.glb` })),
];

const guardado=()=>{ try{ return localStorage.getItem('matelandia3d.personagem'); }catch(e){ return null; } };
const guardar=id=>{ try{ localStorage.setItem('matelandia3d.personagem',id); }catch(e){} };
// O Maicon é só do admin: fica fora da lista até o navegador provar o código (link ?admin=código, uma vez;
// depois fica lembrado). No código do jogo vai só o hash, não o código.
const ADMIN_HASH='1199dc852d953fb37c6da26901d59eceeafd6a96adf67a6261c6037cfa176191';
let lista=PERSONAGENS.filter(p=>!p.admin);
let idx=Math.max(0,lista.findIndex(p=>p.id===guardado()));
async function liberarAdmin(){
  try{
    const url=new URL(location.href), daUrl=url.searchParams.get('admin'), cod=daUrl||localStorage.getItem('matelandia3d.admin');
    if(!cod) return;
    if(daUrl){ url.searchParams.delete('admin'); history.replaceState(null,'',url); }      // o código não fica na barra de endereço
    const h=await crypto.subtle.digest('SHA-256',new TextEncoder().encode('matelandia3d:'+cod));
    if([...new Uint8Array(h)].map(b=>b.toString(16).padStart(2,'0')).join('')!==ADMIN_HASH){ localStorage.removeItem('matelandia3d.admin'); return; }
    localStorage.setItem('matelandia3d.admin',cod);
    const era=lista[idx].id, salvo=guardado();
    lista=[...lista.filter(p=>p.proprio),...PERSONAGENS]; idx=Math.max(0,lista.findIndex(p=>p.id===(daUrl||!salvo||salvo==='maicon'?'maicon':era))); mostrar();
  }catch(e){}
}
// conta Google do criador: o Maicon aparece e já vem escolhido (sem precisar do link com código)
let maiconPosto=false;
function contaAdmin(){
  if(!souAdmin()||maiconPosto) return; maiconPosto=true;
  lista=[...lista.filter(p=>p.proprio),...PERSONAGENS]; idx=Math.max(0,lista.findIndex(p=>p.id==='maicon')); guardar('maicon'); mostrar();
}
export const home={ aberta:true };
window.__matelandiaHome=true;   // a reserva do index.html (sem módulos, 40 s) não precisa avisar
// modo leve: marcado = ?leve=1, desmarcado = ?leve=0 (recarrega a página com a escolha)
{ const c=$('leveJog'); if(c){ c.checked=LEVE; c.addEventListener('change',()=>{ const u=new URL(location.href); u.searchParams.set('leve',c.checked?'1':'0'); location.href=u.toString(); }); } }
// nome e online lembrados no navegador
try{ $('nomeJog').value=localStorage.getItem('matelandia3d.nome')||''; $('onlineJog').checked=localStorage.getItem('matelandia3d.online')!=='0'; }catch(e){}

/* ───────── prévia 3D ───────── */
const cv=$('prev'), r=new THREE.WebGLRenderer({canvas:cv, antialias:true, alpha:true});
r.setPixelRatio(Math.min(devicePixelRatio,2)); r.outputColorSpace=THREE.SRGBColorSpace;
const cena=new THREE.Scene(), cam=new THREE.PerspectiveCamera(30,cv.width/cv.height,0.1,50);
cena.add(new THREE.HemisphereLight(0xffffff,0x445566,2.2)); const sol=new THREE.DirectionalLight(0xfff1dd,2); sol.position.set(2,4,3); cena.add(sol);
const chao=new THREE.Mesh(new THREE.CircleGeometry(0.75,48).rotateX(-Math.PI/2),semRelevo(new THREE.MeshBasicMaterial({color:0xF97316,transparent:true,opacity:.25}))); chao.frustumCulled=false; cena.add(chao);
cam.position.set(0,1.05,4.6); cam.lookAt(0,0.9,0);
const loader=new GLTFLoader(); loader.setMeshoptDecoder(MeshoptDecoder);
const cache={}, arquivos={}; let atual=null, mixer=null, giro=0, pedido=0;
function mostrar(){
  const p=lista[idx], meu=++pedido;
  $('nomePers').replaceChildren(p.nome, Object.assign(document.createElement('small'),{textContent:p.papel}));
  const usar=g=>{
    if(meu!==pedido) return;
    if(atual) cena.remove(atual);
    atual=g.scene; atual.updateMatrixWorld(true);
    atual.traverse(m=>{ m.frustumCulled=false; if(m.material) for(const x of [].concat(m.material)){ semRelevo(x); x.needsUpdate=true; } });   // a prévia fica fora do relevo (o relevo subia o boneco e o teste de câmera o descartava)
    const b=new THREE.Box3().setFromObject(atual,true), e=1.8/((b.max.y-b.min.y)||1.8);
    atual.scale.setScalar(atual.scale.x*e); atual.updateMatrixWorld(true);
    const b2=new THREE.Box3().setFromObject(atual,true), c=b2.getCenter(new THREE.Vector3());
    atual.position.set(atual.position.x-c.x,atual.position.y-b2.min.y,atual.position.z-c.z);
    cena.add(atual);
    mixer=new THREE.AnimationMixer(atual);
    const clip=g.animations.find(a=>/^(parado|idle)$/i.test(a.name))||g.animations.find(a=>/idle|parad/i.test(a.name))||g.animations[0];
    if(clip) mixer.clipAction(clip).play();
  };
  if(cache[p.id]) usar(cache[p.id]);
  else baixar(p).then(buf=>loader.parse(buf.slice(0),'',g=>{ cache[p.id]=g; usar(g); },()=>{})).catch(()=>{});
}
// guarda o arquivo: a prévia usa, e o jogo reaproveita ao clicar em JOGAR
function baixar(p){ return arquivos[p.id] ??= (p.proprio
  ? baixarPersonagem(p.uid,p.info).then(b=>{ if(!b) throw new Error('personagem próprio indisponível'); return b; })
  : fetch(p.arq).then(r=>{ if(!r.ok) throw new Error('HTTP '+r.status); return r.arrayBuffer(); }));
}
// Personagem próprio (feito na Oficina, conta Google): entra no começo da lista só para o dono.
// Online vai como 'u:<uid>'; os outros só veem depois que o admin aprova (online.js).
let proprioUid=null;
async function personagemProprio(){
  const uid=nuvem.conta?nuvem.uid:null;
  if(uid===proprioUid) return; proprioUid=uid;
  const tira=()=>{ const era=lista[idx]; lista=lista.filter(p=>!p.proprio); idx=Math.max(0,lista.indexOf(era)); };
  tira();
  const info=uid?await lerPersonagemInfo(uid):null;
  if(proprioUid!==uid){ return; }
  if(!info){ mostrar(); return; }
  const p={ id:'eu', proprio:true, uid, info, nome:info.nome,
    papel:info.status==='aprovado'?'seu personagem':info.status==='recusado'?'seu personagem (recusado: só você vê)':'seu personagem (os outros veem depois da aprovação)' };
  delete arquivos.eu; delete cache.eu;
  lista=[p,...lista]; idx=guardado()==='eu'?0:idx+1; mostrar();
}
const relogio=new THREE.Clock();
(function quadro(){ requestAnimationFrame(quadro); if(!home.aberta) return; const dt=Math.min(relogio.getDelta(),0.05); giro+=dt*0.6; if(atual) atual.rotation.y=giro; if(mixer) mixer.update(dt); r.render(cena,cam); })();

/* ───────── botões ───────── */
const trocar=d=>{ idx=(idx+d+lista.length)%lista.length; mostrar(); };
$('ant').onclick=()=>trocar(-1); $('prox').onclick=()=>trocar(1);
addEventListener('keydown',e=>{
  if(home.aberta){ const digita=document.activeElement?.id==='nomeJog'; if(!digita&&e.code==='ArrowLeft') trocar(-1); if(!digita&&e.code==='ArrowRight') trocar(1); if(e.code==='Enter'&&!$('jogar').disabled) jogar(); return; }
  if(e.code==='Escape') abrir();
});
$('menu').onclick=e=>{ e.currentTarget.blur(); abrir(); };
$('jogar').onclick=()=>jogar();
let escolhido=null;
// classificação indicativa 16 anos (03/12, pedido do Maicon): só entra quem marcar; fica lembrado no navegador
try{ $('idadeJog').checked=localStorage.getItem('matelandia3d.idade16')==='1'; }catch(e){}
$('idadeJog').onchange=e=>{ $('idadeBox').classList.remove('falta'); try{ localStorage.setItem('matelandia3d.idade16',e.target.checked?'1':'0'); }catch(_){} };
function jogar(){
  if(!home.aberta||$('jogar').disabled) return;                         // cidade ainda carregando ou já entrou: ignora clique repetido
  // testes automáticos (Playwright) não marcam a caixa
  if(!$('idadeJog').checked&&!navigator.webdriver){ const b=$('idadeBox'); b.classList.remove('falta'); void b.offsetWidth; b.classList.add('falta'); $('idadeJog').focus(); return; }
  const p=lista[idx]; guardar(p.id);
  const nome=$('nomeJog').value.trim(), on=$('onlineJog').checked;
  try{ localStorage.setItem('matelandia3d.nome',nome); localStorage.setItem('matelandia3d.online',on?'1':'0'); }catch(e){}
  dispatchEvent(new CustomEvent('matelandia:jogar',{detail:{personagem:p.proprio?'u:'+p.uid:p.id, nome:nome||p.nome, online:on}}));
  const chaveP=p.proprio?'u:'+p.uid+':'+p.info.t:p.id;
  if(escolhido!==chaveP){ escolhido=chaveP; baixar(p).then(buf=>usarPersonagem(p.arq||'proprio',buf.slice(0))).catch(()=>usarPersonagem(p.arq||'proprio')); }
  home.aberta=false; $('home').classList.add('fora'); document.body.classList.remove('em-home'); $('jogar').blur();
  setTimeout(()=>{ if(!home.aberta) $('home').style.display='none'; },400);   // some de vez depois do esmaecimento
}
function abrir(){ home.aberta=true; $('home').style.display=''; requestAnimationFrame(()=>$('home').classList.remove('fora')); document.body.classList.add('em-home'); relogio.getDelta(); }
// a cidade avisa quando dá para jogar
/* ───────── conta Google (opcional) ───────── */
function mostrarConta(){
  const c=$('conta'), g=nuvem.conta;
  if(!nuvem.ok){ c.style.display='none'; return; } c.style.display='';
  if(g){ const b=document.createElement('b'); b.textContent=g.nome||'conta Google';
    const s=Object.assign(document.createElement('button'),{className:'sair',textContent:'sair'}); s.onclick=sair;
    c.replaceChildren('✔ Entrou como ',b,' · ',s,caixaAvisos());
    if(!$('nomeJog').value.trim()&&g.nome) $('nomeJog').value=g.nome.split(' ')[0].slice(0,16);
  } else {
    const b=Object.assign(document.createElement('button'),{id:'google',className:'sec',textContent:'Entrar com Google'}); b.onclick=entrar;
    c.replaceChildren(b,Object.assign(document.createElement('span'),{textContent:'guarda seus terrenos em qualquer aparelho'}));
  }
}
// aceite dos e-mails (só conta Google; começa desmarcada; sem marcar, o e-mail não vai para o banco)
function caixaAvisos(){
  const l=Object.assign(document.createElement('label'),{className:'avisos'});
  const x=Object.assign(document.createElement('input'),{type:'checkbox',disabled:true});
  l.append(x,' Quero receber por e-mail novidades do jogo e recados dos moradores (no máximo a cada 2 dias). Dá para sair quando quiser.');
  estadoAvisos().then(v=>{ x.checked=v; x.disabled=false; });
  x.onchange=async()=>{ x.disabled=true; const quer=x.checked;
    if(!await ligarAvisos(quer)){ x.checked=!quer; alert('Não deu para salvar agora. Tente de novo mais tarde.'); }
    x.disabled=false; };
  return l;
}
async function entrar(){
  const b=$('google'); if(b){ b.disabled=true; b.textContent='Abrindo o Google…'; }
  const r=await entrarGoogle(async n=>confirm(`Essa conta Google já foi usada em outro aparelho e vai trazer os terrenos de lá.\n\n`+
    `${n===1?'O terreno':'Os '+n+' terrenos'} que você tem neste navegador como visitante ${n===1?'continua':'continuam'} no mapa, mas você não vai mais poder construir ${n===1?'nele':'neles'}.\n\nEntrar mesmo assim?`));
  if(r==='bloqueado') alert('O navegador bloqueou a janela do Google. Libere janelas pop-up para este site e tente de novo.');
  else if(r==='erro') alert('Não deu para entrar com o Google agora. Tente de novo mais tarde.');
  mostrarConta();
}
async function sair(){
  if(!confirm('Sair da conta Google?\n\nSeus terrenos continuam na sua conta e voltam quando você entrar de novo. Neste navegador você vira visitante.')) return;
  await sairGoogle(); mostrarConta();
}
$('conta').style.display='none';
aoTrocarConta(n=>{ mostrarConta(n); contaAdmin(); personagemProprio(); });
conectarNuvem().then(n=>{ mostrarConta(n); contaAdmin(); personagemProprio(); });

/* ───────── carregamento (29/11): barra, aviso de demora e erro com saída ─────────
   main.js chama progresso(texto, fração 0–1) a cada etapa, pronto() no fim e falhou(etapa, erro) se algo quebrar.
   Se uma etapa passa de DEMORA s sem avançar, aparece o aviso com "Tentar de novo" (recarrega a página: nada roda
   duas vezes) e, fora do modo leve, "Entrar em modo leve". */
const DEMORA=25;
const carga={ etapa:'', desde:performance.now(), fim:false, aviso:false };
function acoesCarga(lista){
  $('carregaAcoes').replaceChildren(...lista.map(([txt,fn,sec])=>{ const b=Object.assign(document.createElement('button'),{textContent:txt,className:sec?'sec':''}); b.onclick=()=>{ b.disabled=true; fn(); }; return b; }));
}
const recarregar=leve=>{ const u=new URL(location.href); if(leve!=null) u.searchParams.set('leve',leve?'1':'0'); location.href=u.toString(); };
const saidas=()=>[['↻ Tentar de novo',()=>recarregar()], ...(LEVE?[]:[['Entrar em modo leve',()=>recarregar(true),true]])];
export function progresso(txt,frac){
  if(carga.fim) return;
  carga.etapa=txt; carga.desde=performance.now();
  if(carga.aviso){ carga.aviso=false; acoesCarga([]); }
  $('carrega').classList.remove('erro'); $('carrega').textContent=txt;
  const bc=$('barraCarga'); bc.classList.add('ativa'); if(frac!=null) bc.firstElementChild.style.width=Math.round(Math.max(0.05,Math.min(1,frac))*100)+'%';
}
export function pronto(){
  carga.fim=true; const b=$('jogar'); b.disabled=false; b.textContent='JOGAR';
  $('carrega').textContent=''; acoesCarga([]); const bc=$('barraCarga'); bc.firstElementChild.style.width='100%'; bc.classList.remove('ativa'); bc.classList.add('pronta');
}
export function falhou(etapa,erro){
  if(carga.fim) return; carga.fim=true; console.error('carregamento:',etapa,erro);
  const c=$('carrega'); c.classList.add('erro');
  c.textContent=`Não foi possível terminar de carregar (${etapa.replace(/…$/,'').toLowerCase()}). Verifique a internet e tente de novo`+(LEVE?'.':', ou entre em modo leve.');
  const bc=$('barraCarga'); bc.classList.remove('ativa'); bc.classList.add('erro'); $('jogar').textContent='Não carregou';
  acoesCarga(saidas());
}
setInterval(()=>{                                             // etapa parada há muito tempo: avisa e oferece saída
  if(carga.fim||carga.aviso||performance.now()-carga.desde<DEMORA*1000) return;
  carga.aviso=true;
  const rede=/Sem resposta/.test($('status')?.textContent||'');
  $('carrega').textContent=`${carga.etapa} — está demorando mais que o normal. `+(rede?'O servidor de mapas não respondeu; o jogo segue tentando.':'A internet ou o aparelho podem estar lentos; você pode esperar mais um pouco.');
  acoesCarga(saidas());
},2000);
mostrar();
liberarAdmin();
