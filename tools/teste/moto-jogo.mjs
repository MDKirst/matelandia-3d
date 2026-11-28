// Moto custom no jogo (rodas com pneu novo): sobe, anda 1 s e tira foto de trás; junta erros do console.
import { chromium } from 'playwright-core';
import { readdirSync } from 'node:fs'; import { join, dirname } from 'node:path'; import { fileURLToPath } from 'node:url';
const fotos=join(dirname(fileURLToPath(import.meta.url)),'fotos');
const base=join(process.env.LOCALAPPDATA,'ms-playwright'), pasta=readdirSync(base).filter(n=>/^chromium-\d+$/.test(n)).sort().pop();
const nav=await chromium.launch({ executablePath:join(base,pasta,'chrome-win64','chrome.exe'), headless:true, args:['--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist'] });
const pg=await nav.newPage({viewport:{width:900,height:500}}); const erros=[];
pg.on('pageerror',e=>erros.push('PAGEERROR '+e.message)); pg.on('console',m=>{ if(m.type()==='error'&&!/404/.test(m.text())||/veículo/.test(m.text())) erros.push(m.text().slice(0,200)); });
await pg.goto('http://localhost:8737/?hora=12&sala=teste-auto',{timeout:180000});
await pg.waitForFunction(()=>document.getElementById('jogar')?.textContent==='JOGAR',null,{timeout:180000});
await pg.evaluate(async()=>{ const nv=await import('/js/nuvem.js'); nv.nuvem.ok=false; document.getElementById('onlineJog').checked=false; document.getElementById('jogar').click(); });
await pg.waitForTimeout(3000);
console.log(await pg.evaluate(async()=>{ const v=await import('/js/veiculos.js'); const c=v.frota.find(c=>c.tipo.id==='chopper'); if(!c) return 'sem chopper';
  const mats=[]; c.obj.traverse(o=>{ if(o.isMesh) mats.push(o.material.name); });
  v.entrar(c); for(let i=0;i<60;i++) v.dirigir(1/60,1,0,false,null); const r=c.rodas.map(p=>p.rotation.x.toFixed(2));
  __jogo.jogador.position.copy(c.obj.position); __jogo.cam(4.5,0.25,c.h); return 'rodas giraram: '+r.join('/')+' · materiais: '+[...new Set(mats)].join(','); }));
await pg.waitForTimeout(3000); await pg.screenshot({path:join(fotos,'moto-jogo.png')});
console.log(erros.length?erros.join('\n'):'sem erros'); await nav.close();
