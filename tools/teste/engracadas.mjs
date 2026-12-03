// 03/12: situações engraçadas (js/engracadas.js) + caixa da classificação 16 anos na tela inicial.
// Roda cada cena "na mão" (headless anda a ~1 fps): elenco, falas ditas, fim sem interrupção e atores soltos.
// uso: NODE_PATH=tools/teste/node_modules node tools/teste/engracadas.mjs [foto=1]
import { chromium } from 'playwright-core';
import { readdirSync, mkdirSync } from 'node:fs'; import { join, dirname } from 'node:path'; import { fileURLToPath } from 'node:url';
const fotos=join(dirname(fileURLToPath(import.meta.url)),'fotos'); mkdirSync(fotos,{recursive:true});
const base=join(process.env.LOCALAPPDATA,'ms-playwright'), pasta=readdirSync(base).filter(n=>/^chromium-\d+$/.test(n)).sort().pop();
const nav=await chromium.launch({ executablePath:join(base,pasta,'chrome-win64','chrome.exe'), headless:true, args:['--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist'] });
const pg=await (await nav.newContext({ viewport:{width:1280,height:720} })).newPage();
const erros=[]; pg.on('pageerror',e=>erros.push(e.message)); pg.on('console',m=>{ if(m.type()==='error'&&!/favicon|404/.test(m.text())) erros.push(m.text().slice(0,200)); });
const ok=(c,t)=>{ console.log(c?'✔':'✘',t); if(!c) process.exitCode=1; };
await pg.goto('http://localhost:8737/?sala=teste-engracadas&hora=11',{waitUntil:'domcontentloaded',timeout:180000});
const home=await pg.evaluate(()=>({ caixa:!!document.getElementById('idadeJog'), txt:document.getElementById('idadeBox')?.innerText||'' }));
ok(home.caixa&&/16 anos/.test(home.txt),'caixa 16 anos na tela inicial: '+home.txt.replace(/\n/g,' | '));
if(process.argv[2]!=='0') await pg.screenshot({path:join(fotos,'home-16anos.png'),timeout:300000});
await pg.waitForFunction(()=>document.getElementById('jogar')?.textContent==='JOGAR',null,{timeout:500000});
await pg.evaluate(async()=>{ const nv=await import('/js/nuvem.js'); nv.nuvem.ok=false; const o=document.getElementById('onlineJog'); if(o) o.checked=false; document.getElementById('jogar').click(); });
await pg.waitForFunction(async()=>{ const P=await import('/js/pedestres.js'); return P.pedestresVivos().filter(p=>p.modelo).length>=8; },null,{timeout:300000});

const res=await pg.evaluate(async()=>{
  const E=await import('/js/engracadas.js'), P=await import('/js/pedestres.js'), A=await import('/js/avatar.js');
  E.engracadas.ligado=false;                                     // o laço do jogo não mexe enquanto eu rodo na mão
  const out=[];
  for(const nome of E.LISTA_CENAS){
    const q=A.jogador.position, gente=P.pedestresVivos().filter(p=>p.obj);
    // põe o "jogador" a 20 m de alguém para ter elenco por perto
    const alvo=gente[(Math.random()*gente.length)|0]; const jog={ x:alvo.x+20, z:alvo.z, dirigindo:false };
    E.engracadas.ligado=true;
    if(!E._testeCenas.comecarCena(nome,jog)){ out.push({nome, elenco:false}); E.engracadas.ligado=false; continue; }
    const s=E._testeCenas.atual, atores=[...s.atores];
    let t=0, maxT=0, ditas=0, total=0;
    while(E._testeCenas.atual===s&&t<70){ E.atualizarEngracadas(0.1, jog); t+=0.1; maxT=s.t; ditas=s.falas.filter(f=>f.dita).length; total=s.falas.length; }
    E.engracadas.ligado=false;
    out.push({ nome, elenco:true, atores:atores.length, fim:E._testeCenas.atual!==s, t:+maxT.toFixed(1), ditas, total, modos:atores.map(p=>p.modo) });
    await new Promise(r=>setTimeout(r,50));
  }
  return out; });
for(const r of res){
  if(!r.elenco){ console.log('…', r.nome, 'sem elenco por perto (sorteio), tenta de novo'); continue; }
  ok(r.fim&&r.ditas===r.total&&r.modos.every(m=>m!=='cena'),`${r.nome}: ${r.atores} ator(es), ${r.t} s, falas ${r.ditas}/${r.total}, depois: ${r.modos.join(',')}`);
}
ok(res.filter(r=>r.elenco).length>=8,'cenas com elenco: '+res.filter(r=>r.elenco).length+'/'+res.length);
// cena ao vivo para foto: liga e força começar já
if(process.argv[2]!=='0'){
  await pg.evaluate(async()=>{ const E=await import('/js/engracadas.js'), A=await import('/js/avatar.js'), P=await import('/js/pedestres.js');
    const g=P.pedestresVivos().filter(p=>p.obj); const a=g[0]; A.jogador.position.set(a.x+14,0,a.z);
    E.engracadas.ligado=true; E._testeCenas.comecarCena('futebol',{x:a.x+14,z:a.z,dirigindo:false}); });
  await pg.waitForTimeout(8000); await pg.screenshot({path:join(fotos,'cena-engracada.png'),timeout:300000});
}
ok(!erros.length,'sem erros no console '+erros.slice(0,5).join(' | '));
await nav.close();
