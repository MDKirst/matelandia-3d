// Teste: 2 jogadores (contextos separados = uids diferentes) na sala teste-mapa-*; um se vê no outro,
// com nome e cor no minimapa e no mapa grande. Uso: node tools/teste/online-mapa.mjs [porta] [semDireto]
// semDireto=1 bloqueia o WebRTC (simula rede da escola): só o Firebase pode juntar os dois.
import { chromium } from 'playwright-core';
import { mkdirSync, readdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
const aqui=dirname(fileURLToPath(import.meta.url)), fotos=join(aqui,'fotos'); mkdirSync(fotos,{recursive:true});
const porta=process.argv[2]||8737, semDireto=process.argv[3]==='1';
const base=join(process.env.LOCALAPPDATA,'ms-playwright'), pasta=readdirSync(base).filter(n=>/^chromium-\d+$/.test(n)).sort().pop();
const nav=await chromium.launch({ executablePath:join(base,pasta,'chrome-win64','chrome.exe'), headless:true, args:['--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist'] });
const sala='teste-mapa-'+Date.now().toString(36);
async function jogador(nome, lat, lon){
  const ctx=await nav.newContext({ viewport:{ width:1280, height:720 } });
  if(semDireto) await ctx.addInitScript(()=>{ window.RTCPeerConnection=function(){ throw new Error('sem webrtc'); }; });
  const pg=await ctx.newPage(); pg.on('pageerror',e=>console.log(nome,'ERRO JS',e.message));
  pg.on('console',m=>{ if(/presença|online|nuvem/i.test(m.text())) console.log(nome,'›',m.text().slice(0,160)); });
  await pg.goto(`http://localhost:${porta}/?hora=12&sala=${sala}`);
  await pg.waitForFunction(()=>document.getElementById('jogar')?.textContent==='JOGAR',null,{timeout:300000});
  await pg.evaluate(([n,la,lo])=>{ document.getElementById('nomeJog').value=n; document.getElementById('onlineJog').checked=true; document.getElementById('jogar').click();
    setTimeout(async()=>{ const g=await import('/js/geo.js'); const [x,z]=g.toXZ(la,lo); __jogo.jogador.position.set(x,0,z); },3000); },[nome,lat,lon]);
  return pg;
}
const A=await jogador('Ana',-25.2398,-53.9810), B=await jogador('Beto',-25.2400,-53.9814);
const ver=pg=>pg.evaluate(async()=>{ const o=await import('/js/online.js'); return { txt:document.getElementById('online').textContent, outros:o.posicoesJogadores().map(([x,z,n,c])=>[Math.round(x),Math.round(z),n,c]), fb:[...o.online.outros.values()].map(q=>q.fb) }; });
let ok=false;
for(let i=0;i<40&&!ok;i++){ await A.waitForTimeout(3000); const a=await ver(A), b=await ver(B); console.log(i, 'Ana vê', JSON.stringify(a), '| Beto vê', JSON.stringify(b)); ok=a.outros.length&&b.outros.length; }
const pB=await B.evaluate(()=>[Math.round(__jogo.jogador.position.x),Math.round(__jogo.jogador.position.z)]); console.log('Beto está em', pB);
await A.screenshot({ path:join(fotos,'online-minimapa.png') });
await A.keyboard.press('KeyM'); await A.waitForTimeout(1500); await A.screenshot({ path:join(fotos,'online-mapa.png') });
console.log(ok?'OK: os dois se veem':'FALHOU: não se viram');
await nav.close();
