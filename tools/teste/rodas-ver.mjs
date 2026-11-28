import { chromium } from 'playwright-core';
import { readdirSync } from 'node:fs'; import { join, dirname } from 'node:path'; import { fileURLToPath } from 'node:url';
const fotos=join(dirname(fileURLToPath(import.meta.url)),'fotos'), pasta0=process.argv[2]||'assets/veiculos';
const base=join(process.env.LOCALAPPDATA,'ms-playwright'), pasta=readdirSync(base).filter(n=>/^chromium-\d+$/.test(n)).sort().pop();
const nav=await chromium.launch({ executablePath:join(base,pasta,'chrome-win64','chrome.exe'), headless:true, args:['--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist'] });
const pg=await nav.newPage({viewport:{width:900,height:500}}); pg.on('pageerror',e=>console.log('ERRO',e.message));
for(const c of ['suv','picape','caminhonete-policia','viatura-suv']){
  await pg.goto(`http://localhost:8737/tools/teste/rodas-ver.html?arq=/${pasta0}/${c}.glb`); await pg.waitForFunction(()=>window.__ok,null,{timeout:120000});
  console.log(c, JSON.stringify(await pg.evaluate(()=>__info.nomes)));
  for(const [nome,g,e,v] of [['lado0',0,0,'lado'],['lado60',1.05,0,'lado'],['frente',0.5,0.32,'frente']]){ await pg.evaluate(a=>__pose(...a),[g,e,v]); await pg.screenshot({path:join(fotos,`roda-${c}-${nome}.png`)}); }
}
await nav.close();
