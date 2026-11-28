// Fotos das motos com a roda parada e virada meia volta (de lado e de trás). Uso: node … [motos...]
import { chromium } from 'playwright-core';
import { readdirSync } from 'node:fs'; import { join, dirname } from 'node:path'; import { fileURLToPath } from 'node:url';
const fotos=join(dirname(fileURLToPath(import.meta.url)),'fotos'), motos=process.argv.slice(2).length?process.argv.slice(2):['chopper'];
const base=join(process.env.LOCALAPPDATA,'ms-playwright'), pasta=readdirSync(base).filter(n=>/^chromium-\d+$/.test(n)).sort().pop();
const nav=await chromium.launch({ executablePath:join(base,pasta,'chrome-win64','chrome.exe'), headless:true, args:['--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist'] });
const pg=await nav.newPage({viewport:{width:900,height:500}}); pg.on('pageerror',e=>console.log('ERRO',e.message));
for(const m of motos){ await pg.goto(`http://localhost:8737/tools/teste/moto-roda-ver.html?arq=/${process.env.PASTA||'assets/veiculos'}/${m}.glb`); await pg.waitForFunction(()=>window.__ok,null,{timeout:120000});
  for(const [n,g,v] of [['lado0',0,'lado'],['lado180',Math.PI,'lado'],['tras180',Math.PI,'tras'],['tras0',0,'tras']]){ await pg.evaluate(a=>__pose(...a),[g,v]); await pg.screenshot({path:join(fotos,`moto-${m}-${n}${process.env.PASTA?'-novo':''}.png`)}); } console.log('ok',m); }
await nav.close();
