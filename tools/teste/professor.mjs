// 08/12: Prof. Gilsomar — rota em volta do Colégio Euclides, some à noite, conversa com histórias, foto.
// uso: NODE_PATH=tools/teste/node_modules node tools/teste/professor.mjs [largura altura]
import { chromium } from 'playwright-core';
import { readdirSync } from 'node:fs'; import { join, dirname } from 'node:path'; import { fileURLToPath } from 'node:url';
const fotos=join(dirname(fileURLToPath(import.meta.url)),'fotos');
const base=join(process.env.LOCALAPPDATA,'ms-playwright'), pasta=readdirSync(base).filter(n=>/^chromium-\d+$/.test(n)).sort().pop();
const W=+(process.argv[2]||1280), H=+(process.argv[3]||720), cel=W<600, tag=cel?'cel':'pc';
const nav=await chromium.launch({ executablePath:join(base,pasta,'chrome-win64','chrome.exe'), headless:true, args:['--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist'] });
const pg=await (await nav.newContext({ viewport:{width:W,height:H}, isMobile:cel, hasTouch:cel })).newPage();
const erros=[]; pg.on('pageerror',e=>erros.push(e.message)); pg.on('response',r=>{ if(r.status()>=400&&!r.url().includes('favicon')) erros.push(r.status()+' '+r.url()); }); pg.on('console',m=>{ if(m.type()==='error') erros.push(m.text().slice(0,200)); });
await pg.goto('http://localhost:8737/?sala=teste-professor&hora=10',{waitUntil:'domcontentloaded',timeout:180000});
for(let tent=0;;tent++){ try{
  await pg.waitForFunction(()=>document.getElementById('jogar')?.textContent==='JOGAR',null,{timeout:500000});
  await pg.evaluate(async()=>{ const nv=await import('/js/nuvem.js'); nv.nuvem.ok=false; const o=document.getElementById('onlineJog'); if(o) o.checked=false; document.getElementById('jogar').click(); }); break;
} catch(e){ if(tent>=2) throw e; console.log('recarregou:',e.message.slice(0,80)); } }
await pg.waitForFunction(async()=>{ const T=await import('/js/professor.js'); return !!T._testeProfessor.P; },null,{timeout:400000});
const r=await pg.evaluate(async()=>{ const T=await import('/js/professor.js'), P=await import('/js/pedestres.js'), t=T._testeProfessor, p=t.P;
  const rota=t.rota().map(c=>c.map(v=>+v.toFixed(1)));
  // anda 3 min de jogo com o jogador longe (300 m): fica perto do contorno?
  const longe={x:p.x+300,z:p.z}; let fora=0, maxd=0;
  const R=t.rota(), distSeg=(x,z)=>Math.min(...R.map((a,i)=>{ const b=R[(i+1)%4], dx=b[0]-a[0], dz=b[1]-a[1], L2=dx*dx+dz*dz, s=Math.max(0,Math.min(1,((x-a[0])*dx+(z-a[1])*dz)/L2)); return Math.hypot(x-a[0]-dx*s,z-a[1]-dz*s); }));
  const x0=p.x, z0=p.z;
  for(let i=0;i<180*30;i++){ T.atualizarProfessor(1/30,longe); const d=distSeg(p.x,p.z); maxd=Math.max(maxd,d); if(d>0.6) fora++; }
  const andou=Math.hypot(p.x-x0,p.z-z0);
  // conversa
  const jog={x:p.x+1.5,z:p.z}; const perto=P.pedestrePerto(jog.x,jog.z)===p;
  P.interagir('conversar',jog.x,jog.z); T.atualizarProfessor(0.1,jog);
  const txt1=document.getElementById('papo').innerText.replace(/\n+/g,' | ').slice(0,200);
  document.querySelectorAll('#papo button')[0].click(); const txt2=document.getElementById('papo').innerText.slice(0,80);
  const aberto=document.getElementById('papo').classList.contains('on');
  T.atualizarProfessor(0.1,{x:p.x+20,z:p.z}); const fechouLonge=!document.getElementById('papo').classList.contains('on');
  return { rota, maxd:+maxd.toFixed(2), fora, andou:+andou.toFixed(1), modelo:!!p.obj, perto, txt1, txt2, aberto, fechouLonge, lidas:JSON.parse(localStorage.getItem('matelandia3d.professor')) };
});
console.log(JSON.stringify(r,null,1));
// foto: jogador ao lado dele, conversa aberta
await pg.evaluate(async()=>{ const T=await import('/js/professor.js'), P=await import('/js/pedestres.js'), p=T._testeProfessor.P;
  p.modo='parado'; p.t=99; __jogo.jogador.position.set(p.x+2.2,0,p.z+0.5); __jogo.cam(5,0.25,Math.atan2(2.2,0.5)+Math.PI);
  T.atualizarProfessor(0.01,{x:p.x+2.2,z:p.z+0.5}); P.interagir("conversar",p.x+2.2,p.z+0.5); window.__d=()=>[p.aberto,Math.hypot(__jogo.jogador.position.x-p.x,__jogo.jogador.position.z-p.z).toFixed(1),document.getElementById("papo")?.className]; });
console.log("depois:",await pg.evaluate(()=>__d()));
await pg.waitForTimeout(4000); console.log("antes da foto:",await pg.evaluate(()=>__d()));
await pg.screenshot({path:join(fotos,`professor-${tag}.png`),timeout:300000});
const noite=await pg.evaluate(async()=>{ const T=await import('/js/professor.js'); document.getElementById('papo').classList.remove('on'); return 'ok'; });
await pg.evaluate(()=>localStorage.removeItem('matelandia3d.professor'));
console.log(erros.length?'ERROS\n'+[...new Set(erros)].join('\n'):'sem erros'); await nav.close();
