// Som no celular: iPhone simulado (toque, sem teclado). Toca em JOGAR com o dedo e confere que o áudio destravou,
// que o botão 🔊 do menu ☰ desliga/liga e que o áudio volta depois do app ir para segundo plano.
import { chromium } from 'playwright-core';
import { readdirSync } from 'node:fs'; import { join } from 'node:path';
const base=join(process.env.LOCALAPPDATA,'ms-playwright'), pasta=readdirSync(base).filter(n=>/^chromium-\d+$/.test(n)).sort().pop();
const nav=await chromium.launch({ executablePath:join(base,pasta,'chrome-win64','chrome.exe'), headless:true, args:['--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist'] });
const ctx=await nav.newContext({ viewport:{width:390,height:844}, isMobile:true, hasTouch:true,
  userAgent:'Mozilla/5.0 (iPhone; CPU iPhone OS 17_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Mobile/15E148 Safari/604.1' });
const pg=await ctx.newPage(); const erros=[]; pg.on('pageerror',e=>erros.push(e.message)); pg.on('console',m=>{ if(m.type()==='error'&&!/404/.test(m.text())) erros.push(m.text().slice(0,160)); });
await pg.goto('http://localhost:8737/?hora=12&sala=teste-auto',{timeout:180000});
await pg.waitForFunction(()=>document.getElementById('jogar')?.textContent==='JOGAR',null,{timeout:180000});
const estado=()=>pg.evaluate(async()=>{ const s=await import('/js/som.js'); const c=s.contextoSom(); return c?'rodando':'parado'; });
console.log('antes de tocar:', await estado());
await pg.evaluate(async()=>{ const nv=await import('/js/nuvem.js'); nv.nuvem.ok=false; document.getElementById('onlineJog').checked=false; });
const b=await pg.locator('#jogar').boundingBox(); await pg.touchscreen.tap(b.x+b.width/2,b.y+b.height/2); await pg.waitForTimeout(2500);
console.log('depois de tocar em JOGAR:', await estado(), '· home fechou:', await pg.evaluate(()=>!document.body.classList.contains('em-home')));
// menu ☰ → 🔊
await pg.evaluate(()=>document.getElementById('atalhoBtn').click()); await pg.waitForTimeout(300);
const sb=await pg.locator('#somBtn').boundingBox(); console.log('botão de som visível no ☰:', !!sb);
if(sb){ await pg.touchscreen.tap(sb.x+sb.width/2,sb.y+sb.height/2); await pg.waitForTimeout(400);
  console.log('tocou 🔊:', await pg.evaluate(async()=>{ const s=await import('/js/som.js'); return (s.somLigado()?'ligado':'desligado')+' · botão "'+document.getElementById('somBtn').textContent+'" · aviso "'+document.getElementById('aviso').textContent+'"'; }));
  await pg.evaluate(()=>{ document.getElementById('atalhoBtn').click(); document.getElementById('somBtn').click(); }); await pg.waitForTimeout(400);   // 2º toque por script (o navegador sem GPU demora a medir o botão)
  console.log('tocou de novo:', await pg.evaluate(async()=>(await import('/js/som.js')).somLigado()?'ligado':'desligado')); }
// segundo plano: o contexto é suspenso; ao voltar e tocar na tela, retoma
await pg.evaluate(async()=>{ const s=await import('/js/som.js'); await s.contextoSom()?.ctx.suspend(); });
console.log('suspenso (simula app em segundo plano):', await estado());
await pg.touchscreen.tap(200,500);
for(let i=0;i<8;i++){ await pg.waitForTimeout(1000); const e=await pg.evaluate(async()=>{ const s=await import('/js/som.js'); return s.estadoSom?.()||'?'; }); if(e==='running'){ console.log('depois de um toque na tela: rodando ('+(i+1)+' s)'); break; } if(i===7) console.log('depois de um toque na tela:', e); }
console.log(erros.join('\n')||'sem erros'); await nav.close();
