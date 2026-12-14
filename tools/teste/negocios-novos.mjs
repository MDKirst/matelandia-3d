// 14/12: monta cada negócio novo (academia, salão, lava-car, pastelaria, moto peças) num lote vazio, sem banco,
// e tira foto de dentro. Uso: node tools/teste/negocios-novos.mjs
import { chromium } from 'playwright-core';
import { readdirSync } from 'node:fs'; import { join, dirname } from 'node:path'; import { fileURLToPath } from 'node:url';
const fotos=join(dirname(fileURLToPath(import.meta.url)),'fotos');
const base=join(process.env.LOCALAPPDATA,'ms-playwright'), pasta=readdirSync(base).filter(n=>/^chromium-\d+$/.test(n)).sort().pop();
const nav=await chromium.launch({ executablePath:join(base,pasta,'chrome-win64','chrome.exe'), headless:true, args:['--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist'] });
const pg=await nav.newPage({viewport:{width:960,height:540}}); const erros=[]; pg.on('pageerror',e=>erros.push(e.message));
await pg.goto('http://localhost:8737/?hora=11&sala=teste-auto',{timeout:180000});
await pg.waitForFunction(()=>document.getElementById('jogar')?.textContent==='JOGAR',null,{timeout:180000});
await pg.evaluate(async()=>{ const nv=await import('/js/nuvem.js'); nv.nuvem.ok=false; document.getElementById('onlineJog').checked=false; document.getElementById('jogar').click(); });
await pg.waitForTimeout(4000);
for(const tipo of ['musculacao','salao','lavacar','pastelaria','motopecas']){
  const r=await pg.evaluate(async tipo=>{ const t=await import('/js/terrenos.js'), n=await import('/js/negocios.js');
    const l=window.__l ??= t.lotes.find(l=>!l.negocio&&!l.dono);
    if(l.negocio) n._teste.fecharNaTela(l);
    l.negocio=tipo; n._teste.abrirNaTela(l);
    const x=l.A[0]+l.t[0]*6+l.n[0]*(tipo==="lavacar"?-1:3), z=l.A[1]+l.t[1]*6+l.n[1]*(tipo==="lavacar"?-1:3); __jogo.jogador.position.set(x,0,z);
    __jogo.cam(5,0.2,Math.atan2(-l.n[0],-l.n[1]));
    return { id:l.id, prod:n.PRODUTOS[tipo].length, nome:n.TIPOS[tipo].nome };
  },tipo);
  await pg.waitForTimeout(3500); await pg.screenshot({path:join(fotos,`neg-${tipo}.png`)}); console.log(tipo, JSON.stringify(r));
}
console.log(erros.length?erros.join('\n'):'sem erros'); await nav.close();
