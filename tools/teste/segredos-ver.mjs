// 03/12: foto de cada ovo dos segredos com câmera própria (o jogo controla a câmera dele a cada quadro)
import { chromium } from 'playwright-core';
import { readdirSync, writeFileSync } from 'node:fs'; import { join, dirname } from 'node:path'; import { fileURLToPath } from 'node:url';
const fotos=join(dirname(fileURLToPath(import.meta.url)),'fotos');
const base=join(process.env.LOCALAPPDATA,'ms-playwright'), pasta=readdirSync(base).filter(n=>/^chromium-\d+$/.test(n)).sort().pop();
const nav=await chromium.launch({ executablePath:join(base,pasta,'chrome-win64','chrome.exe'), headless:true, args:['--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist'] });
const pg=await (await nav.newContext({ viewport:{width:960,height:540} })).newPage();
await pg.addInitScript(()=>localStorage.removeItem('matelandia3d.segredos'));
await pg.goto('http://localhost:8737/?sala=teste-segredos&hora=11',{waitUntil:'domcontentloaded',timeout:180000});
await pg.waitForFunction(()=>document.getElementById('jogar')?.textContent==='JOGAR',null,{timeout:500000});
await pg.evaluate(async()=>{ const nv=await import('/js/nuvem.js'); nv.nuvem.ok=false; const o=document.getElementById('onlineJog'); if(o) o.checked=false; document.getElementById('jogar').click(); });
await pg.waitForFunction(async()=>{ const S=await import('/js/segredos.js'); return Object.keys(S._testeSegredos.objs).length===7; },null,{timeout:300000});
const ids=await pg.evaluate(async()=>{ const S=await import('/js/segredos.js'); return Object.keys(S._testeSegredos.objs); });
for(const id of ids){
  const url=await pg.evaluate(async id=>{ const THREE=await import('three'), S=await import('/js/segredos.js'), C=await import('/js/cena.js');
    const o=S._testeSegredos.objs[id], p=o.g.position; const cam=new THREE.PerspectiveCamera(50,960/540,0.1,500);
    cam.position.set(p.x+2.2,1.6,p.z+2.2); cam.lookAt(p.x,0.5,p.z); cam.updateMatrixWorld();
    __jogo.jogador.position.set(p.x+30,0,p.z+30);
    C.renderer.render(C.scene,cam); return C.renderer.domElement.toDataURL('image/png'); },id);
  writeFileSync(join(fotos,`ovo-${id}.png`),Buffer.from(url.split(',')[1],'base64')); console.log('foto',id);
}
await nav.close();
