// Avaliação (sem mexer nos .glb): dá para recortar as rodas dos carros de IA pela posição dos vértices?
// Para cada carro acha os 4 pontos de roda (base do modelo, perto dos cantos) e mede, por roda:
//  · tri dentro: triângulos com os 3 vértices dentro do cilindro da roda (iriam para a peça que gira)
//  · tri cortados: triângulos que atravessam a borda (ficam serrilhados ou abrem buraco)
//  · folga: vértices no anel logo fora do pneu (entre pneu e para-lama). Pouca = roda solta fácil.
import { chromium } from 'playwright-core';
import { readdirSync, writeFileSync } from 'node:fs'; import { join, dirname } from 'node:path'; import { fileURLToPath } from 'node:url';
const fotos=join(dirname(fileURLToPath(import.meta.url)),'fotos');
const base=join(process.env.LOCALAPPDATA,'ms-playwright'), pasta=readdirSync(base).filter(n=>/^chromium-\d+$/.test(n)).sort().pop();
const nav=await chromium.launch({ executablePath:join(base,pasta,'chrome-win64','chrome.exe'), headless:true, args:['--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist'] });
const pg=await nav.newPage({viewport:{width:900,height:500}}); const erros=[];
pg.on('pageerror',e=>erros.push(e.message)); pg.on('console',m=>{ if(m.type()==='error') erros.push(m.text()); else if(m.type()==='log') console.log(m.text()); });
await pg.goto('http://localhost:8737/tools/teste/rodas-avaliar.html',{timeout:120000});
await pg.waitForFunction(()=>window.__fim,null,{timeout:600000});
const r=await pg.evaluate(()=>window.__fim);
writeFileSync(join(fotos,'rodas-avaliacao.json'),JSON.stringify(r,null,1));
for(const id of Object.keys(r)) await pg.evaluate(id=>window.__foto(id),id).then(async()=>{ await pg.waitForTimeout(300); await pg.screenshot({path:join(fotos,`rodas-${id}.png`)}); });
console.log(erros.join('\n')||'sem erros'); await nav.close();
