// 03/12: QUEM pesa — triângulos e chamadas por grupo de objeto (no centro) e as maiores texturas.
// uso: NODE_PATH=tools/teste/node_modules node tools/teste/peso-quem.mjs [leve=0|1]
import { chromium } from 'playwright-core';
import { readdirSync } from 'node:fs'; import { join } from 'node:path';
const base=join(process.env.LOCALAPPDATA,'ms-playwright'), pasta=readdirSync(base).filter(n=>/^chromium-\d+$/.test(n)).sort().pop();
const LEVE=process.argv[2]==='1';
const nav=await chromium.launch({ executablePath:join(base,pasta,'chrome-win64','chrome.exe'), headless:true, args:['--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist'] });
const ctx=await nav.newContext(LEVE?{ viewport:{width:414,height:896}, deviceScaleFactor:2, isMobile:true, hasTouch:true }:{ viewport:{width:1366,height:768} });
const pg=await ctx.newPage();
await pg.goto(`http://localhost:8737/?sala=teste-peso&hora=11&leve=${LEVE?1:0}`,{waitUntil:'domcontentloaded',timeout:180000});
await pg.waitForFunction(()=>document.getElementById('jogar')?.textContent==='JOGAR',null,{timeout:600000});
await pg.evaluate(async()=>{ const nv=await import('/js/nuvem.js'); nv.nuvem.ok=false; const o=document.getElementById('onlineJog'); if(o) o.checked=false; document.getElementById('jogar').click(); });
await pg.waitForFunction(async()=>{ const P=await import('/js/pedestres.js'); return P.pedestresVivos().length>0; },null,{timeout:300000});
await pg.evaluate(()=>{ __jogo.jogador.position.set(-55,0,-60); __jogo.cam(7,0.3,0); });
await pg.waitForTimeout(12000);
// conta o que o renderer realmente desenha: embrulha renderBufferDirect por 1 quadro
const r=await pg.evaluate(async()=>{ const C=await import('/js/cena.js'); const R=C.renderer;
  const rotulo=o=>{ const nomes=[]; let x=o; while(x&&!x.isScene){ if(x.name) nomes.push(x.name); x=x.parent; }
    const m=[].concat(o.material)[0]; const cor=m?.color?'#'+m.color.getHexString():''; const raiz=nomes[nomes.length-1]||'';
    return (o.isInstancedMesh?'[inst] ':o.isSkinnedMesh?'[anim] ':o.isSprite?'[sprite] ':'')+(raiz||o.type)+(nomes[0]&&nomes[0]!==raiz?' / '+nomes[0]:'')+(raiz?'':' '+(m?.type||'')+' '+cor); };
  const conta={}; const orig=R.renderBufferDirect.bind(R);
  R.renderBufferDirect=function(cam,scene,geo,mat,obj,grupo){ const k=rotulo(obj); const c=conta[k]??={chamadas:0,tri:0};
    c.chamadas++; const n=geo.index?geo.index.count:(geo.attributes.position?.count||0); const dr=geo.drawRange; const vis=Math.min(n, dr.count===Infinity?n:dr.count);
    c.tri+=(vis/3)*(obj.isInstancedMesh?obj.count:(geo.isInstancedBufferGeometry?geo.instanceCount:1)); return orig(cam,scene,geo,mat,obj,grupo); };
  await new Promise(res=>{ let q=0; const f=()=>{ if(++q>=2) res(); else requestAnimationFrame(f); }; requestAnimationFrame(f); });
  R.renderBufferDirect=orig;
  const tot=Object.values(conta).reduce((a,c)=>({ch:a.ch+c.chamadas,tri:a.tri+c.tri}),{ch:0,tri:0});
  const lista=Object.entries(conta).map(([k,c])=>[k,c.chamadas,Math.round(c.tri)]);
  // texturas maiores e de onde vêm
  const tex=new Map(); C.scene.traverse(o=>{ for(const m of [].concat(o.material||[])) for(const [campo,v] of Object.entries(m)) if(v&&v.isTexture){ const i=v.image; if(!i||!i.width) continue;
    const k=v.uuid; if(!tex.has(k)) tex.set(k,{ px:i.width+'×'+i.height, mb:i.width*i.height*4*1.33/1048576, onde:rotulo(o), campo, n:0 }); tex.get(k).n++; } });
  const porOnde={}; for(const t of tex.values()){ const k=t.onde.replace(/ \/ .*/,''); porOnde[k]??={mb:0,n:0,px:{}}; porOnde[k].mb+=t.mb; porOnde[k].n++; porOnde[k].px[t.px]=(porOnde[k].px[t.px]||0)+1; }
  return { tot, porTri:lista.sort((a,b)=>b[2]-a[2]).slice(0,25), porChamada:[...lista].sort((a,b)=>b[1]-a[1]).slice(0,15),
    texturas:Object.entries(porOnde).sort((a,b)=>b[1].mb-a[1].mb).slice(0,15).map(([k,v])=>[k,Math.round(v.mb),v.n,v.px]) }; });
console.log(JSON.stringify(r,null,1)); await nav.close();
