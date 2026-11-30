// 29/11: tela inicial simplificada + barra de carregamento + tutorial; PC, celular em pé e deitado; falha simulada.
// uso: node onboarding.mjs   (servidor em localhost:8737)   fotos em tools/teste/fotos/onb-*.png
import { chromium } from 'playwright-core';
import { readdirSync } from 'node:fs'; import { join, dirname } from 'node:path'; import { fileURLToPath } from 'node:url';
const fotos=join(dirname(fileURLToPath(import.meta.url)),'fotos');
const base=join(process.env.LOCALAPPDATA,'ms-playwright'), pasta=readdirSync(base).filter(n=>/^chromium-\d+$/.test(n)).sort().pop();
const nav=await chromium.launch({ executablePath:join(base,pasta,'chrome-win64','chrome.exe'), headless:true, args:['--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist'] });
const erros=[]; const ok=(c,m)=>console.log(c?'✔':'✘', m);
async function pagina(opts, url='http://localhost:8737/?sala=teste-auto'){
  const ctx=await nav.newContext(opts), pg=await ctx.newPage(); pg.setDefaultTimeout(180000);
  pg.on('pageerror',e=>erros.push(e.message)); pg.on('console',m=>{ if(m.type()==='error'&&!/404|carregamento: .*teste/.test(m.text())) erros.push(m.text().slice(0,200)); });
  await pg.goto(url,{waitUntil:'domcontentloaded',timeout:120000}); return { ctx, pg };
}
// sem estouro horizontal e textos dentro da tela
const medir=pg=>pg.evaluate(()=>{ const fora=[...document.querySelectorAll('#home .lado *')].filter(e=>{ const r=e.getBoundingClientRect(); return r.width&&(r.right>innerWidth+1||r.left<-1); }).map(e=>e.id||e.className||e.tagName);
  const fs=[...document.querySelectorAll('#home .opcoes small,#home .carrega,#home .ctrl,#home .ctrlToque')].filter(e=>e.offsetParent).map(e=>parseFloat(getComputedStyle(e).fontSize));
  return { fora:fora.slice(0,5), menorFonte:Math.min(...fs), rolaX:document.documentElement.scrollWidth>innerWidth,
    ctrl:getComputedStyle(document.querySelector('#home .ctrl')).display, toque:getComputedStyle(document.querySelector('#home .ctrlToque')).display,
    links:[...document.querySelectorAll('#home a.manual')].map(a=>a.getAttribute('href')) }; });

const SO_FALHA=process.argv.includes('--so-falha');
// 1) PC: carregamento com barra, depois JOGAR e tutorial
if(!SO_FALHA){ const { ctx, pg }=await pagina({ viewport:{width:1280,height:720} });
  await pg.waitForTimeout(4000);
  const c=await pg.evaluate(()=>({ txt:document.getElementById('carrega').textContent, larg:document.querySelector('#barraCarga i').style.width, ativa:document.getElementById('barraCarga').classList.contains('ativa'), btn:document.getElementById('jogar').disabled }));
  ok(c.txt&&c.ativa&&c.btn, `carregando: "${c.txt}" barra ${c.larg} botão travado=${c.btn}`);
  await pg.screenshot({path:join(fotos,'onb-pc-carregando.png')});
  await pg.waitForFunction(()=>document.getElementById('jogar')?.textContent==='JOGAR',null,{timeout:400000});
  const m=await medir(pg); ok(!m.fora.length&&!m.rolaX, `PC sem nada fora da tela ${JSON.stringify(m)}`);
  ok(m.ctrl!=='none'&&m.toque==='none', 'PC mostra comandos de teclado, não os de toque');
  ok(m.links.includes('manual.html')&&m.links.includes('oficina.html'), 'links do manual e da oficina');
  await pg.screenshot({path:join(fotos,'onb-pc-home.png')});
  await pg.evaluate(()=>{ localStorage.removeItem('matelandia3d.tutorial'); document.getElementById('onlineJog').checked=false; });
  await pg.click('#jogar'); await pg.click('#jogar',{force:true}).catch(()=>{});      // clique duplo não pode quebrar
  await pg.waitForTimeout(1500);
  await pg.evaluate(async()=>{ const T=await import('/js/tutorial.js'); T.atualizarTutorial(7,{x:0,z:0,dirigindo:false,mapa:false,homeAberta:false}); T.atualizarTutorial(0.01,{x:0,z:0,dirigindo:false,mapa:false,homeAberta:false}); });
  const t=await pg.evaluate(()=>({ vis:getComputedStyle(document.getElementById('tutorial')).display, txt:document.querySelector('#tutorial .tTitulo').textContent, home:document.getElementById('home').classList.contains('fora') }));
  ok(t.vis==='block'&&t.home, `tutorial aparece: ${t.txt}`);
  await pg.screenshot({path:join(fotos,'onb-pc-tutorial1.png')});
  // passo 1: andar (move o jogador 12 m em passos)
  await pg.evaluate(async()=>{ const T=await import('/js/tutorial.js'); for(let i=0;i<8;i++) T.atualizarTutorial(0.1,{x:i*1.6,z:0,dirigindo:false,mapa:false,homeAberta:false}); });
  const t2=await pg.evaluate(()=>document.querySelector('#tutorial .tTitulo').textContent); ok(/veículo/.test(t2), 'andou → passo 2: '+t2);
  // passo 3 forçado: abre o mapa
  await pg.evaluate(()=>{ __jogo.veic.dirigindo=__jogo.veic.dirigindo||null; });
  await pg.evaluate(async()=>{ const T=await import('/js/tutorial.js'); T.atualizarTutorial(0.1,{x:0,z:0,dirigindo:true,mapa:false,homeAberta:false}); });
  const t3=await pg.evaluate(()=>document.querySelector('#tutorial .tTitulo').textContent); ok(/destino/.test(t3), 'entrou no veículo → passo 3: '+t3);
  await pg.keyboard.press('KeyM'); await pg.waitForTimeout(500);
  const abriuM=await pg.evaluate(()=>document.getElementById('mapa').classList.contains('on')); ok(abriuM,'tecla M abre o mapa');
  await pg.evaluate(async()=>{ const T=await import('/js/tutorial.js'); T.atualizarTutorial(0.1,{x:0,z:0,dirigindo:false,mapa:document.getElementById('mapa').classList.contains('on'),homeAberta:false}); });
  const t4=await pg.evaluate(()=>document.querySelector('#tutorial .tTitulo').textContent); ok(/Pronto/.test(t4), 'abriu o mapa → '+t4);
  await pg.keyboard.press('Escape'); await pg.waitForTimeout(300);
  // Esc volta ao menu (com o mapa fechado)
  const mapaAberto=await pg.evaluate(()=>document.getElementById('mapa').classList.contains('on'));
  await pg.keyboard.press('Escape');
  const volta=await pg.waitForFunction(()=>!document.getElementById('home').classList.contains('fora'),null,{timeout:30000}).then(()=>true,()=>false);
  ok(volta, `Esc volta à tela inicial (mapa estava aberto: ${mapaAberto})`);
  // rever pelo menu
  await pg.evaluate(()=>document.getElementById('jogar').click()); await pg.waitForTimeout(1500);
  await pg.evaluate(()=>document.getElementById('tutBtn').click()); await pg.waitForTimeout(600);
  const rev=await pg.evaluate(()=>document.querySelector('#tutorial .tPasso').textContent); ok(/passo 1/.test(rev), 'rever tutorial: '+rev);
  await pg.evaluate(()=>document.querySelector('#tutorial .tPular').click()); await pg.waitForTimeout(400);
  const pulou=await pg.evaluate(()=>getComputedStyle(document.getElementById('tutorial')).display); ok(pulou==='none', 'pular fecha o tutorial');
  await ctx.close(); }

// 2) celular em pé e deitado: tela inicial
if(!SO_FALHA) for(const [nome,vp] of [['onb-cel-pe.png',{width:375,height:812}],['onb-cel-deitado.png',{width:812,height:375}]]){
  const { ctx, pg }=await pagina({ viewport:vp, deviceScaleFactor:2, isMobile:true, hasTouch:true }, 'http://localhost:8737/?sala=teste-auto&leve=1');
  await pg.waitForFunction(()=>document.getElementById('jogar')?.textContent==='JOGAR',null,{timeout:400000});
  const m=await medir(pg); ok(!m.fora.length&&!m.rolaX&&m.menorFonte>=12, `${nome}: nada fora, menor fonte ${m.menorFonte}px ${JSON.stringify(m.fora)}`);
  ok(m.ctrl==='none'&&m.toque!=='none', `${nome}: mostra comandos de toque`);
  const leve=await pg.evaluate(()=>document.getElementById('leveJog').checked); ok(leve, `${nome}: modo leve marcado com ?leve=1`);
  await pg.screenshot({path:join(fotos,nome),timeout:180000});
  await pg.evaluate(()=>{ localStorage.removeItem('matelandia3d.tutorial'); document.getElementById('onlineJog').checked=false; });
  await pg.evaluate(()=>document.getElementById('jogar').click()); await pg.waitForTimeout(2500);
  await pg.evaluate(async()=>{ const T=await import('/js/tutorial.js'); T.atualizarTutorial(7,{x:0,z:0,dirigindo:false,mapa:false,homeAberta:false}); T.atualizarTutorial(0.01,{x:0,z:0,dirigindo:false,mapa:false,homeAberta:false}); });
  const t=await pg.evaluate(()=>{ const r=document.getElementById('tutorial').getBoundingClientRect(); return { txt:document.querySelector('#tutorial .tTexto').textContent, r:[r.left,r.top,r.right,r.bottom].map(Math.round) }; });
  ok(/lado esquerdo/.test(t.txt)&&t.r[2]-t.r[0]>100&&t.r[0]>=0&&t.r[2]<=vp.width&&t.r[3]<=vp.height, `${nome}: tutorial de toque dentro da tela ${t.r}`);
  await pg.screenshot({path:join(fotos,nome.replace('.png','-jogo.png')),timeout:180000});
  await ctx.close(); }

// 3) falhas. a) arquivo do jogo não baixa (js/predios.js): a reserva do index.html avisa em 40 s
{ const ctx=await nav.newContext({ viewport:{width:1280,height:720} });
  await ctx.route(/\/js\/predios\.js/,r=>r.abort());
  const pg=await ctx.newPage();
  await pg.goto('http://localhost:8737/?sala=teste-auto',{waitUntil:'domcontentloaded',timeout:120000});
  await pg.waitForFunction(()=>document.getElementById('carregaAcoes').children.length,null,{timeout:90000}).catch(()=>{});
  const f=await pg.evaluate(()=>({ txt:document.getElementById('carrega').textContent, bts:[...document.querySelectorAll('#carregaAcoes button')].map(b=>b.textContent) }));
  ok(/não conseguiu baixar/.test(f.txt)&&f.bts.length, 'módulo não baixou → '+JSON.stringify(f));
  await pg.screenshot({path:join(fotos,'onb-falha-modulo.png')}); await ctx.close(); }
// b) uma etapa quebra no meio: falhou() mostra a etapa, "Tentar de novo" e "Entrar em modo leve" (no teste o carregamento
//    de verdade continua por trás; se ele terminar, o JOGAR é liberado)
{ const { ctx, pg }=await pagina({ viewport:{width:1280,height:720} });
  await pg.waitForFunction(()=>window.__matelandiaHome,null,{timeout:120000});
  await pg.evaluate(async()=>{ const H=await import('/js/home.js'); H.falhou('Levantando os prédios…',new Error('teste')); });
  await pg.waitForTimeout(500);
  const f=await pg.evaluate(()=>({ txt:document.getElementById('carrega').textContent, bts:[...document.querySelectorAll('#carregaAcoes button')].map(b=>b.textContent), jogar:document.getElementById('jogar').textContent }));
  ok(/levantando os prédios/.test(f.txt)&&f.bts.length===2, 'etapa quebrou → '+JSON.stringify(f));
  await pg.screenshot({path:join(fotos,'onb-falha-etapa.png')});
  await pg.waitForTimeout(240000);
  const depois=await pg.evaluate(()=>document.getElementById('jogar').textContent); ok(depois==='JOGAR', 'se o carregamento ainda termina, o JOGAR volta a funcionar: '+depois);
  await ctx.close(); }

console.log(erros.length?'ERROS\n'+[...new Set(erros)].join('\n'):'sem erros no console'); await nav.close();
