// 03/12: barra do topo no celular — força/carisma dentro da barra, sem cobrir o nome da rua; mede sobreposições.
// uso: NODE_PATH=tools/teste/node_modules node tools/teste/hud-cel.mjs
import { chromium } from 'playwright-core';
import { readdirSync } from 'node:fs'; import { join, dirname } from 'node:path'; import { fileURLToPath } from 'node:url';
const fotos=join(dirname(fileURLToPath(import.meta.url)),'fotos');
const base=join(process.env.LOCALAPPDATA,'ms-playwright'), pasta=readdirSync(base).filter(n=>/^chromium-\d+$/.test(n)).sort().pop();
const nav=await chromium.launch({ executablePath:join(base,pasta,'chrome-win64','chrome.exe'), headless:true, args:['--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist'] });
const ctx=await nav.newContext({ viewport:{width:414,height:896}, isMobile:true, hasTouch:true });
const pg=await ctx.newPage();
await pg.goto('http://localhost:8737/?sala=teste-hud&hora=11',{waitUntil:'domcontentloaded',timeout:180000});
await pg.waitForFunction(()=>document.getElementById('jogar')?.textContent==='JOGAR',null,{timeout:500000});
await pg.evaluate(async()=>{ const nv=await import('/js/nuvem.js'); nv.nuvem.ok=false; const o=document.getElementById('onlineJog'); if(o) o.checked=false; document.getElementById('jogar').click(); });
await pg.waitForFunction(()=>document.getElementById('corpo')&&document.getElementById('street')?.textContent.trim(),null,{timeout:300000});
await pg.evaluate(()=>document.querySelector('[id*=tutorial] button')?.click());
const medir=()=>pg.evaluate(()=>{ const r=id=>{ const e=document.getElementById(id); if(!e||getComputedStyle(e).display==='none'||getComputedStyle(e).visibility==='hidden') return null; const b=e.getBoundingClientRect(); return b.width?[Math.round(b.left),Math.round(b.top),Math.round(b.right),Math.round(b.bottom)]:null; };
  const out={ top:r('top'), corpo:r('corpo'), online:r('online'), street:r('street'), mini:r('mini'), gps:r('gps') };
  const cruza=(a,b)=>a&&b&&a[0]<b[2]&&b[0]<a[2]&&a[1]<b[3]&&b[1]<a[3];
  out.corpoDentro=!!(out.top&&out.corpo&&out.corpo[1]>=out.top[1]&&out.corpo[3]<=out.top[3]);
  out.cruza=['street','mini','gps'].filter(k=>cruza(out.top,out[k])).concat(cruza(out.street,out.gps)?['street×gps']:[]);
  return out; });
const ok=(c,t)=>console.log(c?'✔':'✘',t);
let m=await medir(); ok(m.corpoDentro&&!m.cruza.length,'retrato offline '+JSON.stringify(m));
await pg.screenshot({path:join(fotos,'hud-cel-retrato.png'),timeout:300000});
// com texto de online e GPS ligado
await pg.evaluate(async()=>{ document.getElementById('online').textContent='🟢 Online · sala teste-hud · 3 jogadores'; const Mp=await import('/js/mapa.js'); Mp.marcarDestino(0,0,'Segredo: teste',100,100); document.getElementById('gps').style.display=''; });
await pg.waitForTimeout(1500);
m=await medir(); ok(m.corpoDentro&&!m.cruza.length,'retrato online+GPS '+JSON.stringify(m));
await pg.screenshot({path:join(fotos,'hud-cel-online.png'),timeout:300000});
// deitado
await pg.setViewportSize({width:896,height:414}); await pg.waitForTimeout(1500);
m=await medir(); ok(m.corpoDentro&&!m.cruza.length,'deitado '+JSON.stringify(m));
await pg.screenshot({path:join(fotos,'hud-cel-deitado.png'),timeout:300000});
await nav.close();
