// Física do carro sem depender do fps: chama veiculos.dirigir() com dt fixo.
import { chromium } from 'playwright-core';
import { readdirSync } from 'node:fs'; import { join } from 'node:path';
const base=join(process.env.LOCALAPPDATA,'ms-playwright'), pasta=readdirSync(base).filter(n=>/^chromium-\d+$/.test(n)).sort().pop();
const nav=await chromium.launch({ executablePath:join(base,pasta,'chrome-win64','chrome.exe'), headless:true, args:['--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist'] });
const pg=await nav.newPage({viewport:{width:400,height:240}}); const erros=[];
pg.on('pageerror',e=>erros.push('PAGEERROR '+e.message)); pg.on('console',m=>{ if(m.type()==='error') erros.push(m.text().slice(0,200)); });
pg.on('response',r=>{ if(r.status()>=400) erros.push(r.status()+' '+r.url()); });
const porta=process.argv[2]||'8737';
await pg.goto(`http://localhost:${porta}/?hora=12&sala=teste-auto`,{timeout:180000});
await pg.waitForFunction(()=>document.getElementById('jogar')?.textContent==='JOGAR',null,{timeout:120000});
await pg.evaluate(async()=>{ const nv=await import('/js/nuvem.js'); nv.nuvem.ok=false; document.getElementById('onlineJog').checked=false; document.getElementById('jogar').click(); });
await pg.waitForTimeout(2500);
const r=await pg.evaluate(async()=>{
  const v=await import('/js/veiculos.js'); const out=[]; let fps=0; const t0=performance.now(); await new Promise(ok=>{ const f=()=>{ fps++; performance.now()-t0<1000?requestAnimationFrame(f):ok(); }; requestAnimationFrame(f); }); out.push('fps '+fps);
  for(const c of v.frota.filter(c=>!c.tipo.moto)){
    const p0=c.obj.position.clone(), h0=c.h; v.entrar(c); let bates=0;
    for(let i=0;i<120;i++) if(v.dirigir(1/60,1,0,false,null)) bates++;
    const vel=c.v; for(let i=0;i<40;i++) v.dirigir(1/60,1,1,true,null);
    out.push(`${c.tipo.id}: 2s acel v=${vel.toFixed(1)} bateu ${bates}x; drift v=${c.v.toFixed(1)} deriva=${(c.deriva||0).toFixed(2)} desloc=${c.obj.position.distanceTo(p0).toFixed(1)}m`);
    v.sair(); c.obj.position.copy(p0); c.h=h0; c.obj.rotation.y=h0; c.v=0;
  }
  return out; });
console.log(r.join('\n')); console.log(erros.length?erros.join('\n'):'sem erros'); await nav.close();
