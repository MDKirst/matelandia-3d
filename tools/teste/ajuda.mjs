// Lista de teclas: começa fechada (mesmo com a escolha antiga salva), abre/fecha no I e no ⌨, fecha ao tocar. Desktop e celular.
import { chromium } from 'playwright-core';
import { readdirSync } from 'node:fs'; import { join, dirname } from 'node:path'; import { fileURLToPath } from 'node:url';
const fotos=join(dirname(fileURLToPath(import.meta.url)),'fotos');
const base=join(process.env.LOCALAPPDATA,'ms-playwright'), pasta=readdirSync(base).filter(n=>/^chromium-\d+$/.test(n)).sort().pop();
const nav=await chromium.launch({ executablePath:join(base,pasta,'chrome-win64','chrome.exe'), headless:true, args:['--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist'] });
for(const [nome,opc] of [['pc',{viewport:{width:1280,height:720}}],['celular',{viewport:{width:390,height:844},isMobile:true,hasTouch:true}]]){
  const ctx=await nav.newContext(opc); await ctx.addInitScript(()=>{ try{ localStorage.setItem('matelandia3d.ajuda','1'); }catch(e){} });
  const pg=await ctx.newPage(); const erros=[]; pg.on('pageerror',e=>erros.push(e.message));
  await pg.goto('http://localhost:8737/?hora=12&sala=teste-auto',{timeout:180000});
  await pg.waitForFunction(()=>document.getElementById('jogar')?.textContent==='JOGAR',null,{timeout:180000});
  await pg.evaluate(async()=>{ const nv=await import('/js/nuvem.js'); nv.nuvem.ok=false; document.getElementById('onlineJog').checked=false; document.getElementById('jogar').click(); });
  await pg.waitForTimeout(3000);
  const vis=()=>pg.evaluate(()=>getComputedStyle(document.getElementById('help')).display!=='none');
  const r=[`início: ${await vis()}`];
  if(nome==='pc'){ await pg.keyboard.press('KeyI'); await pg.waitForTimeout(800); r.push(`I: ${await vis()}`); await pg.screenshot({path:join(fotos,'ajuda-pc.png')}); await pg.keyboard.press('KeyI'); await pg.waitForTimeout(800); r.push(`I de novo: ${await vis()}`); }
  r.push('botão ⌨ visível: '+await pg.evaluate(()=>{ const b=document.getElementById('ajudaBtn'); return getComputedStyle(b).display!=='none'&&b.offsetParent!==null; }));
  await pg.evaluate(()=>document.getElementById('ajudaBtn').click()); await pg.waitForTimeout(800); r.push(`⌨: ${await vis()}`);
  if(nome==='celular') await pg.screenshot({path:join(fotos,'ajuda-celular.png')});
  await pg.evaluate(()=>document.getElementById('help').click()); await pg.waitForTimeout(800); r.push(`tocou nela: ${await vis()}`);
  console.log(nome+': '+r.join(' · ')+(erros.length?' ERROS '+erros.join(';'):' · sem erros')); await ctx.close();
}
await nav.close();
