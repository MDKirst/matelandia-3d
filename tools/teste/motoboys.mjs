// 14/12: motoboys entregadores. Confere que nascem perto do jogador, andam, trocam de fase (buscar → levar)
// e tira foto de um deles de perto. Uso: node tools/teste/motoboys.mjs
import { chromium } from 'playwright-core';
import { readdirSync } from 'node:fs'; import { join, dirname } from 'node:path'; import { fileURLToPath } from 'node:url';
const fotos=join(dirname(fileURLToPath(import.meta.url)),'fotos');
const base=join(process.env.LOCALAPPDATA,'ms-playwright'), pasta=readdirSync(base).filter(n=>/^chromium-\d+$/.test(n)).sort().pop();
const nav=await chromium.launch({ executablePath:join(base,pasta,'chrome-win64','chrome.exe'), headless:true, args:['--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist'] });
const pg=await nav.newPage({viewport:{width:960,height:540}}); const erros=[]; pg.on('pageerror',e=>erros.push(e.message));
await pg.goto('http://localhost:8737/?hora=19&sala=teste-auto',{timeout:180000});
await pg.waitForFunction(()=>document.getElementById('jogar')?.textContent==='JOGAR',null,{timeout:180000});
await pg.evaluate(async()=>{ const nv=await import('/js/nuvem.js'); nv.nuvem.ok=false; document.getElementById('onlineJog').checked=false; document.getElementById('jogar').click(); });
await pg.waitForTimeout(5000);
const foto=()=>pg.evaluate(async()=>{ const {motoboys}=await import('/js/motoboys.js'); return motoboys.map(m=>({ativo:m.ativo, fase:m.fase, x:+m.x.toFixed(1), z:+m.z.toFixed(1), v:+m.v.toFixed(1), parado:+m.parado.toFixed(1)})); });
const a=await foto(); console.log('início', JSON.stringify(a));
await pg.waitForTimeout(20000);
const b=await foto(); console.log('20 s depois', JSON.stringify(b));
// força um a nascer perto e acelera o tempo do teste: fase muda?
const mov=await pg.evaluate(async()=>{ const M=await import('/js/motoboys.js'); const m=M.motoboys[0]; const p=__jogo.jogador.position;
  if(!m.ativo) M._testeMotoboys.nascer(m,{x:p.x,z:p.z}); const x0=m.x, z0=m.z, f0=m.fase;
  m.fase='buscar'; m.alvo=[m.x+2,m.z+1]; m.rota=null;                 // destino logo ali: deve parar e trocar para 'levar'
  for(let i=0;i<60*15;i++) M.atualizarMotoboys(1/60,{x:p.x,z:p.z});
  return { andou:+Math.hypot(m.x-x0,m.z-z0).toFixed(1), faseAntes:'buscar', faseDepois:m.fase, alvo:m.alvo?.map(v=>+v.toFixed(0)) }; });
console.log('ciclo', JSON.stringify(mov));
await pg.evaluate(async()=>{ const M=await import('/js/motoboys.js'); const m=M.motoboys.find(m=>m.ativo); window.__mb=m; });
for(let i=0;i<3;i++){
  await pg.evaluate(()=>{ const m=window.__mb; __jogo.jogador.position.set(m.x+Math.sin(m.h)*5,0,m.z+Math.cos(m.h)*5); __jogo.cam(5,0.15,m.h+0.6); });
  await pg.waitForTimeout(1500); }
await pg.screenshot({path:join(fotos,'motoboy.png')});
console.log(erros.length?erros.join('\n'):'sem erros'); await nav.close();
