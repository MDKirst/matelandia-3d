// 03/12: segredos — dica na 1ª conversa, favor em troca do lugar (❤❤❤), GPS, pegar o prêmio, fotos dos 7 ovos.
// uso: NODE_PATH=tools/teste/node_modules node tools/teste/segredos.mjs [fotos=1]
import { chromium } from 'playwright-core';
import { readdirSync, mkdirSync } from 'node:fs'; import { join, dirname } from 'node:path'; import { fileURLToPath } from 'node:url';
const fotos=join(dirname(fileURLToPath(import.meta.url)),'fotos'); mkdirSync(fotos,{recursive:true});
const FOTOS=process.argv[2]!=='0';
const base=join(process.env.LOCALAPPDATA,'ms-playwright'), pasta=readdirSync(base).filter(n=>/^chromium-\d+$/.test(n)).sort().pop();
const nav=await chromium.launch({ executablePath:join(base,pasta,'chrome-win64','chrome.exe'), headless:true, args:['--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist'] });
const CEL=!!process.env.CEL, W=CEL?414:1280, H=CEL?896:720, tag=CEL?'cel':'pc';   // CEL=1: iPhone (modo leve, toque)
const pg=await (await nav.newContext({ viewport:{width:W,height:H}, isMobile:CEL, hasTouch:CEL })).newPage();
const erros=[]; pg.on('pageerror',e=>erros.push(e.message)); pg.on('console',m=>{ if(m.type()==='error') erros.push(m.text().slice(0,200)); });
await pg.addInitScript(()=>{ if(!sessionStorage.getItem('limpo')){ for(const k of ['moradores','segredos','conversa']) localStorage.removeItem('matelandia3d.'+k); sessionStorage.setItem('limpo','1'); } });
await pg.goto('http://localhost:8737/?sala=teste-segredos&hora=11',{waitUntil:'domcontentloaded',timeout:180000});
for(let tent=0;;tent++){ try{
  await pg.waitForFunction(()=>document.getElementById('jogar')?.textContent==='JOGAR',null,{timeout:500000});
  await pg.evaluate(async()=>{ const nv=await import('/js/nuvem.js'); nv.nuvem.ok=false; const o=document.getElementById('onlineJog'); if(o) o.checked=false; document.getElementById('jogar').click(); }); break;
} catch(e){ if(tent>=2) throw e; console.log('recarregou:',e.message.slice(0,80)); } }
await pg.waitForFunction(async()=>{ const P=await import('/js/pedestres.js'); return P.pedestresVivos().some(p=>p.modelo); },null,{timeout:300000});
const ok=(c,t)=>console.log(c?'✔':'✘',t);
const texto=()=>pg.evaluate(()=>document.getElementById('papo')?.classList.contains('on')?document.getElementById('papo').innerText.replace(/\n+/g,' | '):'(fechado)');
const clicar=n=>pg.evaluate(n=>document.querySelectorAll('#papo button')[n]?.click(),n);
const clicarTxt=t=>pg.evaluate(t=>{ const b=[...document.querySelectorAll('#papo button')].find(b=>b.textContent.includes(t)); b?.click(); return !!b; },t);

// 1) cada morador guarda 1 segredo, 3 por segredo, todos os 21 cobertos; posições livres
const cob=await pg.evaluate(async()=>{ const S=await import('/js/segredos.js'), M=await import('/js/moradores.js'), W=await import('/js/mundo.js');
  const ids=Object.keys(M._teste.MORADORES); const por={};
  for(const s of S._testeSegredos.SEGREDOS){ por[s.id]=Object.keys(s.quem); }
  const sem=ids.filter(i=>!S.segredoDe(i)); const extra=Object.values(por).flat().filter(i=>!ids.includes(i));
  const pos=S._testeSegredos.SEGREDOS.map(s=>{ const [x,z]=S._testeSegredos.posicao(s); return { id:s.id, x:+x.toFixed(1), z:+z.toFixed(1), livre:!W.bloqueado(x,z) }; });
  return { sem, extra, tam:Object.values(por).map(l=>l.length), pos, objs:Object.keys(S._testeSegredos.objs).length }; });
ok(!cob.sem.length&&!cob.extra.length&&cob.tam.every(n=>n===3),`21 moradores × 7 segredos (3 cada) ${JSON.stringify(cob.tam)} sem=${cob.sem} extra=${cob.extra}`);
ok(cob.pos.every(p=>p.livre),'posições livres '+JSON.stringify(cob.pos));
ok(cob.objs===7,'7 ovos montados na cidade: '+cob.objs);

// 2) primeira conversa → dica
const quem=await pg.evaluate(async()=>{ const M=await import('/js/moradores.js'), P=await import('/js/pedestres.js'); M._teste.raio=1e9;
  const p=P.pedestresVivos().find(p=>M._teste.MORADORES[p.modelo?.nome]); window.__p=p; return p.modelo.nome; });
console.log('morador:',quem);
await pg.evaluate(async()=>{ const M=await import('/js/moradores.js'), P=await import('/js/pedestres.js'); M._teste.abrirMorador(window.__p,P.falar); });
await clicar(0); await clicar(0);
const dica=await texto(); ok(/7 segredos/.test(dica),'dica na 1ª conversa: '+dica.slice(0,220));
if(FOTOS) await pg.screenshot({path:join(fotos,`segredos-dica-${tag}.png`),timeout:300000});
await clicar(0);

// 3) papo livre com amizade 1 → só repete a dica
const abrirLivre=n=>pg.evaluate(async n=>{ const M=await import('/js/moradores.js'), P=await import('/js/pedestres.js'); const id=window.__p.modelo.nome;
  M._teste.dados.amizade[id]=n; M._teste.dados.ultima[id]=Date.now(); return M._teste.abrirMorador(window.__p,P.falar); },n);
await abrirLivre(1); if(FOTOS) await pg.screenshot({path:join(fotos,`segredos-menu-${tag}.png`),timeout:300000}); ok(await clicarTxt('segredo'),'opção 🥚 no papo livre');
ok(/amigo de verdade/.test(await texto()),'amizade 1: só a dica');
// 4) amizade 3 → favor em troca
await pg.evaluate(()=>document.getElementById('papo').classList.remove('on'));
await abrirLivre(3); await clicarTxt('segredo'); const pedido=await texto();
ok(/uma mão lava a outra/.test(pedido),'amizade 3: pede favor → '+pedido.slice(0,200));
if(FOTOS) await pg.screenshot({path:join(fotos,`segredos-favor-${tag}.png`),timeout:300000});
await clicarTxt('Pode deixar');
const fav=await pg.evaluate(async()=>{ const C=await import('/js/conversa.js'); return C.favorAtual(); });
ok(fav&&fav.segredo&&fav.valor===0,'favor guardado com segredo '+JSON.stringify(fav));
const saldo0=await pg.evaluate(()=>document.getElementById('saldo').textContent);
// 5) entrega o favor → revela
await pg.evaluate(async f=>{ const C=await import('/js/conversa.js'); C.atualizarFavor({x:f.x,z:f.z}); },fav);
const rev=await pg.evaluate(async sid=>{ const S=await import('/js/segredos.js'), Mp=await import('/js/mapa.js'); return { rev:!!S._testeSegredos.dados.revelados[sid], gps:Mp.gps.nome, aviso:document.getElementById('aviso').textContent }; },fav.segredo);
ok(rev.rev&&/^Segredo:/.test(rev.gps),'revelado + GPS: '+rev.gps+' · '+rev.aviso);
if(FOTOS){ await pg.waitForTimeout(400); await pg.screenshot({path:join(fotos,`segredos-revelou-${tag}.png`),timeout:300000}); }
ok(saldo0===await pg.evaluate(()=>document.getElementById('saldo').textContent),'favor de segredo não paga M$');
// 6) chegar perto → pega prêmio
const peg=await pg.evaluate(async sid=>{ const S=await import('/js/segredos.js'), C=await import('/js/conquistas.js');
  const s=S._testeSegredos.SEGREDOS.find(q=>q.id===sid); const [x,z]=S._testeSegredos.posicao(s); const antes=document.getElementById('saldo').textContent;
  S.atualizarSegredos(0.016,{x,z}); return { achado:!!S._testeSegredos.dados.achados[sid], obj:!!S._testeSegredos.objs[sid], antes, depois:document.getElementById('saldo').textContent, aviso:document.getElementById('aviso').textContent, conq:C.tem('segredo') }; },fav.segredo);
ok(peg.achado&&!peg.obj&&peg.conq,'pegou: '+peg.aviso+` (${peg.antes} → ${peg.depois})`);
if(FOTOS) await pg.screenshot({path:join(fotos,`segredos-pegou-${tag}.png`),timeout:300000});
// 7) os outros 6 → caçador
const fim=await pg.evaluate(async()=>{ const S=await import('/js/segredos.js'), C=await import('/js/conquistas.js');
  for(const s of S._testeSegredos.SEGREDOS){ const [x,z]=S._testeSegredos.posicao(s); S.atualizarSegredos(0.016,{x,z}); }
  return { n:Object.keys(S._testeSegredos.dados.achados).length, cac:C.tem('cacador'), aviso:document.getElementById('aviso').textContent }; });
ok(fim.n===7&&fim.cac,'7 de 7 + conquista: '+fim.aviso);

// fotos dos ovos (de novo montados, sem achados)
if(FOTOS&&process.argv[3]){
  await pg.evaluate(async()=>{ const S=await import('/js/segredos.js'); const d=S._testeSegredos.dados; d.achados={}; S._testeSegredos.montar(); });
  await pg.evaluate(async()=>{ const S=await import('/js/segredos.js'); S.atualizarSegredos(0,{x:1e6,z:1e6}); for(const k of ['hint','ajuda','atalhos','papo']){ const e=document.getElementById(k); if(e) e.style.display='none'; } });
  const so=process.argv[3];
  for(const p of cob.pos){ if(so&&p.id!==so) continue;
    // jogador a 3 m do ovo; câmera atrás do jogador olhando pro ovo (testa os 2 sentidos do yaw)
    let melhor=null;
    tenta: for(const [dx,dz] of [[1,1],[-1,1],[1,-1],[-1,-1]]) for(const k of [0,1]){ const yaw=Math.atan2(dx,dz)+k*Math.PI;
      await pg.evaluate(([x,z,yaw])=>{ __jogo.jogador.position.set(x,0,z); __jogo.cam(6,0.45,yaw); },[p.x+dx*2.3,p.z+dz*2.3,yaw]);
      await pg.waitForTimeout(2200);
      const ndc=await pg.evaluate(async id=>{ const S=await import('/js/segredos.js'), C=await import('/js/cena.js'); const o=S._testeSegredos.objs[id]; if(!o) return null;
        const v=o.g.position.clone(); v.y=0.6; v.project(C.camera); return [+v.x.toFixed(2),+v.y.toFixed(2),+v.z.toFixed(3)]; },p.id);
      if(ndc&&ndc[2]<1&&Math.abs(ndc[0])<0.8&&Math.abs(ndc[1])<0.8){ melhor=[dx,dz,k,ndc]; break tenta; } }
    await pg.screenshot({path:join(fotos,`segredo-${p.id}.png`),timeout:300000}); console.log('foto',p.id,melhor);
  }
}
await pg.evaluate(()=>{ for(const k of ['moradores','segredos','conversa']) localStorage.removeItem('matelandia3d.'+k); });
console.log(erros.length?'ERROS\n'+[...new Set(erros)].join('\n'):'sem erros'); await nav.close();
