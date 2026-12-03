// Lista quem recebe hoje o e-mail do jogo (tarefa agendada "avisos-matelandia", ver LEIA-ME.md).
//   node tools/avisos/lista.mjs                 → JSON { novidades, destinatarios:[…] } (só quem está na vez)
//   node tools/avisos/lista.mjs --marcar u1 u2  → grava que u1, u2 receberam agora
//   node tools/avisos/lista.mjs --teste email   → 1 destinatário FALSO (dados inventados) p/ testar o e-mail
// Lê avisos/ e avisosSair/ do Firebase com a conta de serviço (sem dependências: JWT assinado com o crypto do Node).
// Recebe só quem marcou a caixa no jogo (ok), não clicou em "sair" e não recebeu nas últimas 47 h.
import fs from 'node:fs'; import path from 'node:path'; import crypto from 'node:crypto'; import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const AQUI=path.dirname(fileURLToPath(import.meta.url)), RAIZ=path.resolve(AQUI,'../..');
const CHAVE=process.env.MATELANDIA_SA||'C:/Users/maico/.segredos/matelandia-sa.json';
const BANCO='https://matelandia-3d-default-rtdb.firebaseio.com';
const SITE='https://mdkirst.github.io/matelandia-3d/';
const ESTADO=path.join(AQUI,'estado.json');            // fora do git (.gitignore)
const INTERVALO=47*3600e3;                              // "a cada 2 dias" com folga para o horário da tarefa

const lerEstado=()=>{ try{ return JSON.parse(fs.readFileSync(ESTADO,'utf8')); }catch(e){ return { enviado:{} }; } };
const gravarEstado=e=>fs.writeFileSync(ESTADO,JSON.stringify(e,null,1));

// moradores e segredos tirados do próprio código do jogo (os módulos importam three/DOM, então só recorto o objeto)
function objeto(arq, inicio){
  const src=fs.readFileSync(path.join(RAIZ,arq),'utf8'), i=src.indexOf(inicio); if(i<0) throw new Error('não achei '+inicio);
  const a=src.indexOf(inicio.endsWith('[')?'[':'{',i); let d=0,j=a;
  for(;j<src.length;j++){ const c=src[j]; if(c==='{'||c==='[') d++; else if(c==='}'||c===']'){ if(!--d) break; } }
  return src.slice(a,j+1);
}
const MORADORES=new Function('return '+objeto('js/moradores.js','const MORADORES = {'))();
const SEGREDOS=[...objeto('js/segredos.js','const SEGREDOS=[').matchAll(/id:'([a-z-]+)', nome:(['"])(.+?)\2/g)].map(m=>({ id:m[1], nome:m[3] }));
const TOTAL_SEG=SEGREDOS.length||7;
const NIVEL=['ainda não conhece você','conhece você de vista','é seu conhecido','é seu amigo','confia em você','é seu amigo de verdade'];

async function token(){
  const sa=JSON.parse(fs.readFileSync(CHAVE,'utf8')), agora=Math.floor(Date.now()/1000);
  const b64=o=>Buffer.from(JSON.stringify(o)).toString('base64url');
  const corpo=b64({alg:'RS256',typ:'JWT'})+'.'+b64({ iss:sa.client_email, aud:'https://oauth2.googleapis.com/token', iat:agora, exp:agora+3000,
    scope:'https://www.googleapis.com/auth/firebase.database https://www.googleapis.com/auth/userinfo.email' });
  const jwt=corpo+'.'+crypto.createSign('RSA-SHA256').update(corpo).sign(sa.private_key,'base64url');
  const r=await fetch('https://oauth2.googleapis.com/token',{ method:'POST', headers:{'content-type':'application/x-www-form-urlencoded'},
    body:new URLSearchParams({ grant_type:'urn:ietf:params:oauth:grant-type:jwt-bearer', assertion:jwt }) });
  const j=await r.json(); if(!j.access_token) throw new Error('token: '+JSON.stringify(j)); return j.access_token;
}
async function ler(no, tk){ const r=await fetch(`${BANCO}/${no}.json?access_token=${tk}`); if(!r.ok) throw new Error(no+' '+r.status); return (await r.json())||{}; }

// commits do jogo desde uma data (assunto de cada um; a tarefa reescreve em linguagem de jogador)
function novidadesDesde(ms){
  try{
    const s=execFileSync('git',['-C',RAIZ,'log','origin/main',`--since=${new Date(ms).toISOString()}`,'--format=%cs|%s','-n','12'],{encoding:'utf8'});
    return s.trim().split('\n').filter(Boolean).map(l=>{ const [d,...r]=l.split('|'); return { data:d, assunto:r.join('|').slice(0,220) }; });
  }catch(e){ return []; }
}

// o morador que "manda o recado": o último com quem conversou, senão o de mais amizade, senão um que ainda não conhece
function recado(jogo, uid){
  const am=jogo?.amizade||{};
  let id=jogo?.ultimo&&MORADORES[jogo.ultimo]?jogo.ultimo:Object.entries(am).sort((a,b)=>b[1]-a[1])[0]?.[0];
  const conhece=!!id;
  if(!id){ const ids=Object.keys(MORADORES); id=ids[[...uid].reduce((a,c)=>a+c.charCodeAt(0),0)%ids.length]; }
  const m=MORADORES[id], n=am[id]||0;
  return { id, nome:m.nome, quem:m.quem, amizade:n, relacao:NIVEL[n], conhece,
    fala: n>=5 ? (m.depois||[])[0] : n>=3 ? m.prova : (m.cenas?.[Math.min(n,m.cenas.length-1)]?.[0]||''),
    sonho: m.porque,
    outros: Object.entries(am).filter(([k])=>k!==id&&MORADORES[k]).sort((a,b)=>b[1]-a[1]).slice(0,3).map(([k,v])=>({ nome:MORADORES[k].nome, quem:MORADORES[k].quem, amizade:v })) };
}

function montar(uid, av, enviadoEm){
  const jogo=av.jogo||{};
  return { uid, email:av.email, nome:av.nome||'', ultimoEnvio:enviadoEm||null,
    jogouPorUltimo: jogo.visto?new Date(jogo.visto).toISOString():null,
    morador: recado(jogo, uid),
    segredos:{ achados:jogo.segredos||0, total:TOTAL_SEG, faltam:TOTAL_SEG-(jogo.segredos||0) },
    plano:{ pecas:jogo.pecas||0, precisa:7, terminou:!!jogo.final },
    novidades: novidadesDesde(enviadoEm||Date.now()-7*86400e3),
    linkJogo: SITE, linkSair:`${SITE}sair-avisos.html?u=${encodeURIComponent(uid)}&k=${encodeURIComponent(av.k)}` };
}

const args=process.argv.slice(2);
if(args[0]==='--marcar'){
  const e=lerEstado(); for(const u of args.slice(1)) e.enviado[u]=Date.now(); gravarEstado(e);
  console.log(JSON.stringify({ marcados:args.slice(1).length }));
} else if(args[0]==='--teste'){
  const email=args[1]; if(!/^[^@\s]+@[^@\s]+$/.test(email||'')) throw new Error('use: --teste email');
  const av={ email, nome:'Teste', k:'TESTEtesteTESTEteste1234', jogo:{ amizade:{'female-casual':3,'male-casual':1}, ultimo:'female-casual', segredos:2, pecas:1, visto:Date.now()-3*86400e3 } };
  console.log(JSON.stringify({ teste:true, destinatarios:[montar('teste-nao-existe', av, null)] },null,1));
} else {
  const tk=await token(), [avisos,sair]=await Promise.all([ler('avisos',tk),ler('avisosSair',tk)]);
  const e=lerEstado(), agora=Date.now();
  const dest=Object.entries(avisos)
    .filter(([u,a])=>a?.ok===true&&a.email&&a.k&&sair[u]!==a.k&&!(agora-(e.enviado[u]||0)<INTERVALO))
    .map(([u,a])=>montar(u,a,e.enviado[u]));
  console.log(JSON.stringify({ inscritos:Object.values(avisos).filter(a=>a?.ok).length, destinatarios:dest },null,1));
}
