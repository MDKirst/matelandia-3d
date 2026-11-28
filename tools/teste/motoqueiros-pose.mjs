// Bando na moto: força o bonde a nascer longe do jogador e confere que nenhum piloto fica parado na origem
// do mapa em pose T (bug de 28/11: longe de 120 m o piloto não ia para a moto).
import { chromium } from 'playwright-core';
import { readdirSync } from 'node:fs'; import { join } from 'node:path';
const base=join(process.env.LOCALAPPDATA,'ms-playwright'), pasta=readdirSync(base).filter(n=>/^chromium-\d+$/.test(n)).sort().pop();
const nav=await chromium.launch({ executablePath:join(base,pasta,'chrome-win64','chrome.exe'), headless:true, args:['--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist'] });
const pg=await nav.newPage({viewport:{width:640,height:360}}); const erros=[]; pg.on('pageerror',e=>erros.push(e.message));
await pg.goto('http://localhost:8737/?hora=12&sala=teste-auto',{timeout:180000});
await pg.waitForFunction(()=>!!document.getElementById('jogar'),null,{timeout:180000});
await pg.evaluate(async()=>{ const T=await import('three'); const add=T.Object3D.prototype.add;
  T.Object3D.prototype.add=function(...os){ const st=new Error().stack||''; for(const o of os) if(o&&o.userData&&!o.userData.__moto&&/motoqueiros\.js/.test(st)) o.userData.__moto=true; return add.apply(this,os); }; });
await pg.waitForFunction(()=>document.getElementById('jogar')?.textContent==='JOGAR',null,{timeout:180000});
await pg.evaluate(async()=>{ const nv=await import('/js/nuvem.js'); nv.nuvem.ok=false; document.getElementById('onlineJog').checked=false; document.getElementById('jogar').click(); });
await pg.waitForTimeout(3000);
// leva o jogador para o centro de cada território até um bonde nascer (sorteio forçado)
const r=await pg.evaluate(async()=>{ const THREE=await import('three'), {scene}=await import('/js/cena.js'); const rnd=Math.random; Math.random=()=>0.0005;
  await new Promise(ok=>setTimeout(ok,6000)); Math.random=rnd; await new Promise(ok=>setTimeout(ok,3000));
  const p=__jogo.jogador.position, out=[], a=new THREE.Vector3(), b=new THREE.Vector3(), w=new THREE.Vector3();
  for(const o of scene.children){ if(!o.userData.__moto||!o.visible) continue; let braco=null;
    o.traverse(q=>{ if(q.isBone&&/LeftArm$/.test(q.name)){ const f=q.children.find(c=>c.isBone); if(f){ q.getWorldPosition(a); f.getWorldPosition(b); braco=Math.asin(Math.abs(b.sub(a).normalize().y))*57.3; } } });
    o.getWorldPosition(w); out.push({piloto:braco!=null, pos:[+w.x.toFixed(1),+w.z.toFixed(1)], distJog:+w.distanceTo(p).toFixed(0), braco:braco==null?null:+braco.toFixed(0)}); }
  return out; });
console.log(JSON.stringify(r)); console.log(erros.join('\n')||'sem erros'); await nav.close();
