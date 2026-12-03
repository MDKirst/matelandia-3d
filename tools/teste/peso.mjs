// 03/12: quanto o jogo pesa — download, memória, desenho (draw calls/triângulos) em 3 lugares e CPU por arquivo.
// uso: NODE_PATH=tools/teste/node_modules node tools/teste/peso.mjs [leve=0|1] [saida.json]
// O tempo de quadro do headless (SwiftShader, sem placa) NÃO vale como FPS real; contagens e CPU do JS valem.
import { chromium } from 'playwright-core';
import { readdirSync, writeFileSync } from 'node:fs'; import { join } from 'node:path';
const base=join(process.env.LOCALAPPDATA,'ms-playwright'), pasta=readdirSync(base).filter(n=>/^chromium-\d+$/.test(n)).sort().pop();
const LEVE=process.argv[2]==='1', SAIDA=process.argv[3];
const nav=await chromium.launch({ executablePath:join(base,pasta,'chrome-win64','chrome.exe'), headless:true, args:['--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist','--enable-precise-memory-info'] });
const ctx=await nav.newContext(LEVE?{ viewport:{width:414,height:896}, deviceScaleFactor:2, isMobile:true, hasTouch:true }:{ viewport:{width:1366,height:768} });
const pg=await ctx.newPage(); const erros=[]; pg.on('pageerror',e=>erros.push(e.message));
const cdp=await ctx.newCDPSession(pg); await cdp.send('Performance.enable'); await cdp.send('Network.enable');
// download por tipo
const req={}, rede={}; let fase='carga';
cdp.on('Network.responseReceived',e=>{ req[e.requestId]={url:e.response.url, tipo:e.type}; });
cdp.on('Network.loadingFinished',e=>{ const r=req[e.requestId]; if(!r) return; const u=r.url;
  const k=/\.glb/.test(u)?'modelos 3D (glb)':/arcgisonline|tile|\/MapServer\//i.test(u)?'satélite (fotos)':/\.js(\?|$)|jsdelivr|gstatic/.test(u)?'código (js)':/\.json/.test(u)?'dados (json)':/\.(png|jpe?g|webp)/.test(u)?'imagens':/\.(mp3|ogg|wav)/.test(u)?'som':'outros';
  rede[fase]??={}; const f=rede[fase]; f[k]??={n:0,mb:0}; f[k].n++; f[k].mb+=e.encodedDataLength/1048576; });
const heap=async()=>{ const m=(await cdp.send('Performance.getMetrics')).metrics; const g=n=>m.find(x=>x.name===n)?.value||0; return Math.round(g('JSHeapUsedSize')/1048576); };
const cena=()=>pg.evaluate(async()=>{ const C=await import('/js/cena.js'); const S=C.scene, r=C.renderer;
  const vistos=new Set(), tv=new Set(); let geo=0, tex=0, malhas=0, instancias=0, esqueletos=0, objetos=0, luzes=0; const porRaiz={};
  S.traverse(x=>{ objetos++; if(x.isLight) luzes++; if(x.isSkinnedMesh) esqueletos++;
    for(const m of [].concat(x.material||[])) for(const v of Object.values(m)) if(v&&v.isTexture&&!tv.has(v)){ tv.add(v); const i=v.image; if(i&&i.width) tex+=i.width*i.height*4*1.33; }
    if(!x.geometry) return; malhas++; if(x.isInstancedMesh) instancias+=x.count; const g=x.geometry; if(vistos.has(g)) return; vistos.add(g);
    let b=0; for(const a of Object.values(g.attributes)) b+=a.array.byteLength; if(g.index) b+=g.index.array.byteLength; geo+=b; });
  for(const c of S.children){ let n=0; c.traverse(x=>{ if(x.geometry) n++; }); const k=c.name||c.type; porRaiz[k]=(porRaiz[k]||0)+n; }
  return { objetos, malhas, instancias, esqueletosAnimados:esqueletos, luzes, geometriaMB:Math.round(geo/1048576), texturasMB:Math.round(tex/1048576), gpu:r.info.memory, tela:[r.domElement.width,r.domElement.height],
    maisMalhas:Object.entries(porRaiz).sort((a,b)=>b[1]-a[1]).slice(0,8) }; });
const t0=Date.now();
await pg.goto(`http://localhost:8737/?sala=teste-peso&hora=11&leve=${LEVE?1:0}`,{waitUntil:'domcontentloaded',timeout:180000});
await pg.waitForFunction(()=>document.getElementById('jogar')?.textContent==='JOGAR',null,{timeout:600000});
const tCarga=Math.round((Date.now()-t0)/1000); fase='jogando';
await pg.evaluate(async()=>{ const nv=await import('/js/nuvem.js'); nv.nuvem.ok=false; const o=document.getElementById('onlineJog'); if(o) o.checked=false; document.getElementById('jogar').click(); });
await pg.waitForFunction(async()=>{ const P=await import('/js/pedestres.js'); return P.pedestresVivos().length>0; },null,{timeout:300000});
await pg.waitForTimeout(8000);
// desenho em 3 lugares (renderer.info do último quadro)
const LUGARES=[['Praça Municipal (centro)',-55,-60,0],['Colégio Euclides',-746,215,Math.PI],['BR-277 (borda)',518,290,0]];
const desenho={};
for(const [nome,x,z,yaw] of LUGARES){
  await pg.evaluate(([x,z,yaw])=>{ __jogo.jogador.position.set(x,0,z); __jogo.jogador.rotation.y=yaw; __jogo.cam(7,0.3,0); },[x,z,yaw]);
  await pg.waitForTimeout(9000);
  desenho[nome]=await pg.evaluate(async()=>{ const C=await import('/js/cena.js'); const i=C.renderer.info.render; return { drawCalls:i.calls, triangulos:i.triangles }; });
}
// CPU por arquivo: 25 s de jogo no centro
await pg.evaluate(()=>{ __jogo.jogador.position.set(-55,0,-60); });
await cdp.send('Profiler.enable'); await cdp.send('Profiler.setSamplingInterval',{interval:1000}); await cdp.send('Profiler.start');
const q0=await pg.evaluate(()=>window.__quadros=0);
await pg.evaluate(()=>{ const f=()=>{ window.__quadros++; requestAnimationFrame(f); }; requestAnimationFrame(f); });
await pg.waitForTimeout(25000);
const { profile }=await cdp.send('Profiler.stop'); const quadros=await pg.evaluate(()=>window.__quadros);
const dt=profile.timeDeltas, cont={}; for(const id of profile.samples) cont[id]=(cont[id]||0)+1;
const porArq={}, porFunc={}; const tick=(profile.endTime-profile.startTime)/1000/profile.samples.length;
for(const n of profile.nodes){ const c=cont[n.id]||0; if(!c) continue; const u=n.callFrame.url||'(nativo/gc/ocioso)';
  const arq=u.replace(/^.*\/(js|npm|gh)\//,'').replace(/^https?:\/\/[^/]+\//,'').replace(/\?.*$/,'')||u;
  const nome=/\(idle\)|\(program\)|\(garbage collector\)/.test(n.callFrame.functionName)?n.callFrame.functionName:arq;
  porArq[nome]=(porArq[nome]||0)+c*tick;
  if(u.includes('/js/')){ const k=arq+' · '+(n.callFrame.functionName||'(anônima)'); porFunc[k]=(porFunc[k]||0)+c*tick; } }
const total=Object.values(porArq).reduce((a,b)=>a+b,0);
const top=(o,n)=>Object.entries(o).sort((a,b)=>b[1]-a[1]).slice(0,n).map(([k,v])=>[k,+(v/total*100).toFixed(1)]);
const r={ modo:LEVE?'leve (celular)':'normal (PC)', carregarAteJogar_s:tCarga, quadrosEm25s_headless:quadros, heapJS_MB:await heap(), cena:await cena(), desenho,
  rede:Object.fromEntries(Object.entries(rede).map(([f,o])=>[f,Object.fromEntries(Object.entries(o).map(([k,v])=>[k,{n:v.n,mb:+v.mb.toFixed(1)}]))])),
  cpuPorArquivo_pct:top(porArq,18), cpuPorFuncaoDoJogo_pct:top(porFunc,20), erros:[...new Set(erros)] };
console.log(JSON.stringify(r,null,1)); if(SAIDA) writeFileSync(SAIDA,JSON.stringify(r,null,1));
await nav.close();
