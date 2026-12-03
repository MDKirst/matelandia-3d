// 🔔 Sininho (03/12): contador, lista, marcar como lido, Esc fecha, ataque de vândalos entra no sininho.
// Tira foto da barra do topo com o contador (PC e celular). Não grava no Firebase.
// Uso: NODE_PATH=tools/teste/node_modules node tools/teste/sino.mjs [pasta-das-fotos]
import { chromium } from 'playwright-core';
import { readdirSync } from 'node:fs'; import { join } from 'node:path';
const fotos=process.argv[2]||'.';
const base=join(process.env.LOCALAPPDATA,'ms-playwright'), pasta=readdirSync(base).filter(n=>/^chromium-\d+$/.test(n)).sort().pop();
const nav=await chromium.launch({ executablePath:join(base,pasta,'chrome-win64','chrome.exe'), headless:true, args:['--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist'] });
const erros=[]; let ok=true;
for(const [nome,vp,cel] of [['pc',{width:1280,height:720},false],['celular',{width:390,height:844},true]]){
  const pg=await (await nav.newContext({ viewport:vp, isMobile:cel, hasTouch:cel })).newPage();
  pg.on('pageerror',e=>erros.push(nome+': '+String(e).slice(0,300)));
  await pg.goto(`http://localhost:${process.env.PORTA||8737}/?hora=12&sala=teste-sino`,{timeout:600000});
  await pg.waitForFunction(()=>document.getElementById('jogar')?.textContent==='JOGAR',null,{timeout:600000});
  await pg.evaluate(()=>{ const c=document.getElementById('idadeJog'); if(c&&!c.checked) c.click(); });
  await pg.click('#jogar'); await pg.waitForTimeout(3000);
  const r=await pg.evaluate(async()=>{
    const S=await import('/js/sino.js'), nv=await import('/js/nuvem.js'), t=await import('/js/terrenos.js'), N=await import('/js/negocios.js');
    const out={};
    S._testeSino.dados.lista.length=0;
    out.passos=[]; const num=()=>document.getElementById('sinoNum').textContent; out.passos.push(num()); S.notificar('🔔','Teste 1'); out.passos.push(num()); S.notificar('💰','Teste 2'); out.passos.push(num()); S.notificar('🧱','Teste 3'); out.passos.push(num(), document.querySelectorAll('#sinoNum').length, S.notificar.toString().length);
    out.contador=document.getElementById('sinoNum').textContent; out.naoLidas=S._testeSino.naoLidas(); out.on=document.getElementById('sino').className; out.visivel=getComputedStyle(document.getElementById('sinoBtn')).display!=='none';
    // ataque de vândalos (nuvem desligada: terreno "meu" só no navegador)
    nv.nuvem.ok=false; const l=t.lotes.find(q=>!q.dono&&!q.negocio&&!q.especial&&(q.d||24)>=16);
    t.salvo.terrenos[l.id]={blocos:[]}; t.salvo.negocios ??= {}; t.salvo.negocios[l.id]={coleta:Date.now()-3*3.6e6};
    l.negocio='mercado'; N._teste.abrirNaTela(l);
    const d=N._teste.vand.lotes[l.id] ??= { vidros:[], porta:false }; d.prox=Date.now()-1000; N._teste.vigiarVandalos();
    out.contadorDepoisAtaque=document.getElementById('sinoNum').textContent;
    out.ultimo=S._testeSino.dados.lista.find(n=>n.ic==='🧱'&&/Vândalos/.test(n.txt))?.txt;   // o ataque entra pela hora em que aconteceu (pode ficar abaixo dos avisos de teste)
    return out; });
  await pg.screenshot({ path:join(fotos,`sino-barra-${nome}.png`), clip:{x:0,y:0,width:Math.min(vp.width,520),height:cel?130:110} });
  await pg.click('#sinoBtn'); await pg.waitForTimeout(400);
  await pg.screenshot({ path:join(fotos,`sino-lista-${nome}.png`) });
  const r2=await pg.evaluate(()=>({ aberto:document.getElementById('sino').classList.contains('on'), itens:document.querySelectorAll('#sinoLista .nota').length, contador:document.getElementById('sinoNum').textContent }));
  await pg.keyboard.press('Escape'); await pg.waitForTimeout(200);
  r2.fechouEsc=await pg.evaluate(()=>!document.getElementById('sino').classList.contains('on'));
  const certo=r.contador==='3'&&r.visivel&&r.contadorDepoisAtaque==='4'&&/Vândalos atacaram/.test(r.ultimo||'')&&r2.aberto&&r2.itens===4&&r2.contador===''&&r2.fechouEsc;
  console.log(nome, JSON.stringify({...r,...r2}), certo?'✔':'✘'); ok&&=certo;
  await pg.context().close();
}
if(erros.length) console.log('ERROS:\n'+erros.join('\n'));
console.log(ok&&!erros.length?'✔ tudo certo':'✘ FALHOU'); await nav.close(); process.exit(ok&&!erros.length?0:1);
