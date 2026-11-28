// Procura bonecos em pose T: braço (LeftArm → LeftForeArm) quase na horizontal. Lista os de perto do jogador
// logo depois do JOGAR e de novo alguns segundos depois. Uso: node tools/teste/pose-t.mjs [online=0|1]
import { chromium } from 'playwright-core';
import { readdirSync } from 'node:fs'; import { join, dirname } from 'node:path'; import { fileURLToPath } from 'node:url';
const fotos=join(dirname(fileURLToPath(import.meta.url)),'fotos');
const base=join(process.env.LOCALAPPDATA,'ms-playwright'), pasta=readdirSync(base).filter(n=>/^chromium-\d+$/.test(n)).sort().pop();
const nav=await chromium.launch({ executablePath:join(base,pasta,'chrome-win64','chrome.exe'), headless:true, args:['--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist'] });
const pg=await nav.newPage({viewport:{width:960,height:540}}); const erros=[]; pg.on('pageerror',e=>erros.push(e.message));
await pg.goto('http://localhost:8737/?hora=12&sala=teste-auto',{timeout:180000});
await pg.waitForFunction(()=>!!window.__jogo||document.getElementById('jogar'),null,{timeout:180000});
await pg.evaluate(async()=>{ const T=await import('three'); const add=T.Object3D.prototype.add;
  T.Object3D.prototype.add=function(...os){ for(const o of os) if(o&&!o.userData.__origem) o.userData.__origem=(new Error().stack||'').split('\n').slice(2,6).map(l=>l.replace(/.*\/js\//,'').replace(/\)$/,'')).join(' < '); return add.apply(this,os); }; });
await pg.waitForFunction(()=>document.getElementById('jogar')?.textContent==='JOGAR',null,{timeout:180000});
await pg.evaluate(async()=>{ const nv=await import('/js/nuvem.js'); nv.nuvem.ok=false; document.getElementById('onlineJog').checked=false; document.getElementById('jogar').click();
  window.__poseT=async(raio)=>{ const THREE=await import('three'); const {scene}=await import('/js/cena.js'); const p=__jogo.jogador.position, out=[];
    const a=new THREE.Vector3(), b=new THREE.Vector3(), w=new THREE.Vector3();
    scene.traverse(o=>{ if(!o.isBone||!/LeftArm$/i.test(o.name)) return; const f=o.children.find(c=>c.isBone); if(!f) return;
      o.getWorldPosition(a); f.getWorldPosition(b); const d=b.sub(a).normalize(); const ang=Math.asin(Math.abs(d.y))*57.3;
      let r=o; while(r.parent&&r.parent!==scene) r=r.parent; r.getWorldPosition(w); const dist=w.distanceTo(p);
      if(dist<raio) out.push({dist:+dist.toFixed(1), braco:+ang.toFixed(0), tPose:ang<20, raiz:r.name||r.type, origem:r.userData.__origem||'?', filhos:r.children.length, ud:Object.keys(r.userData||{}).join(','), visivel:r.visible, malhas:(()=>{ const n=[]; r.traverse(q=>{ if(q.isSkinnedMesh) n.push(q.name+'/'+(q.material?.name||'')); }); return n.slice(0,4).join(' '); })(), pai:o.parent?.name, dono:r===__jogo.jogador?'JOGADOR':''}); });
    return out.sort((x,y)=>x.dist-y.dist); }; });
for(const t of (process.argv[2]==='longo'?[500,3000,8000,10000,10000,10000]:[500,3000,8000])){ await pg.waitForTimeout(t); console.log('t+'+t, JSON.stringify((await pg.evaluate(()=>__poseT(40))).filter(x=>x.tPose||x.dist<6))); }
await pg.screenshot({path:join(fotos,'pose-t.png')});
console.log(erros.join('\n')||'sem erros'); await nav.close();
