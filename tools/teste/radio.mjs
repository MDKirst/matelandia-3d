// Rádio do carro: grava 8 s de cada estação (WAV em fotos/), troca com R dentro de um carro e confere o velocímetro.
import { chromium } from 'playwright-core';
import { readdirSync, writeFileSync } from 'node:fs'; import { join, dirname } from 'node:path'; import { fileURLToPath } from 'node:url';
const fotos=join(dirname(fileURLToPath(import.meta.url)),'fotos');
const base=join(process.env.LOCALAPPDATA,'ms-playwright'), pasta=readdirSync(base).filter(n=>/^chromium-\d+$/.test(n)).sort().pop();
const nav=await chromium.launch({ executablePath:join(base,pasta,'chrome-win64','chrome.exe'), headless:true, args:['--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist','--autoplay-policy=no-user-gesture-required'] });
const pg=await nav.newPage({viewport:{width:640,height:360}}); const erros=[];
pg.on('pageerror',e=>erros.push('PAGEERROR '+e.message)); pg.on('console',m=>{ if(m.type()==='error') erros.push(m.text().slice(0,200)); });
await pg.goto('http://localhost:8737/?hora=12&sala=teste-auto',{timeout:180000});
await pg.waitForFunction(()=>document.getElementById('jogar')?.textContent==='JOGAR',null,{timeout:120000});
for(let i=0;i<4;i++){ const r=await pg.evaluate(async i=>{ const s=await import('/js/som.js'); const {pico,wav}=await s.gravarSom('radio'+i,8); return {pico,wav:Array.from(wav)}; },i);
  writeFileSync(join(fotos,`radio${i}.wav`),Buffer.from(r.wav)); console.log('rádio',i,'pico',r.pico.toFixed(2)); }
await pg.evaluate(async()=>{ localStorage.removeItem('matelandia3d.radio'); const nv=await import('/js/nuvem.js'); nv.nuvem.ok=false; document.getElementById('onlineJog').checked=false; document.getElementById('jogar').click(); });
await pg.waitForTimeout(2500);
await pg.evaluate(async()=>{ const v=await import('/js/veiculos.js'); v.entrar(v.frota.find(c=>!c.tipo.moto)); });
for(let i=0;i<5;i++){ await pg.keyboard.press('r'); await pg.waitForTimeout(2500);
  console.log(await pg.evaluate(()=>document.getElementById('aviso').textContent+' | velo: '+document.getElementById('velo').textContent)); }
const cam=await pg.evaluate(()=>document.getElementById('aviso').textContent); await pg.keyboard.press('t'); await pg.waitForTimeout(1500);
console.log('T no carro:',await pg.evaluate(()=>document.getElementById('aviso').textContent));
console.log(erros.length?erros.join('\n'):'sem erros'); await nav.close();
