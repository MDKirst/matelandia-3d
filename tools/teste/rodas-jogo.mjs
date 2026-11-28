// Rodas recortadas no jogo: o SUV/picape da cidade giram as rodas ao andar e esterçam; o trânsito também.
import { chromium } from 'playwright-core';
import { readdirSync } from 'node:fs'; import { join, dirname } from 'node:path'; import { fileURLToPath } from 'node:url';
const fotos=join(dirname(fileURLToPath(import.meta.url)),'fotos');
const base=join(process.env.LOCALAPPDATA,'ms-playwright'), pasta=readdirSync(base).filter(n=>/^chromium-\d+$/.test(n)).sort().pop();
const nav=await chromium.launch({ executablePath:join(base,pasta,'chrome-win64','chrome.exe'), headless:true, args:['--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist'] });
const pg=await nav.newPage({viewport:{width:640,height:360}}); const erros=[];
pg.on('pageerror',e=>erros.push('PAGEERROR '+e.message)); pg.on('console',m=>{ if(m.type()==='error'&&!/404/.test(m.text())) erros.push(m.text().slice(0,200)); });
await pg.goto('http://localhost:8737/?hora=12&sala=teste-auto',{timeout:180000});
await pg.waitForFunction(()=>document.getElementById('jogar')?.textContent==='JOGAR',null,{timeout:180000});
await pg.evaluate(async()=>{ const nv=await import('/js/nuvem.js'); nv.nuvem.ok=false; document.getElementById('onlineJog').checked=false; document.getElementById('jogar').click(); });
await pg.waitForTimeout(3000);
console.log(await pg.evaluate(async()=>{
  const v=await import('/js/veiculos.js'), tr=await import('/js/transito.js'), out=[];
  out.push('frota com rodas: '+v.frota.filter(c=>c.rodasCarro).map(c=>c.tipo.id).join(','));
  const comRodas=tr.carros.filter(c=>c.rodas); out.push(`trânsito com rodas: ${comRodas.length}/${tr.carros.length} (${[...new Set(comRodas.map(c=>c.arq))].join(',')})`);
  const c=v.frota.find(c=>c.tipo.id==='suv'); const p0=c.obj.position.clone(), h0=c.h; v.entrar(c);
  for(let i=0;i<60;i++){ v.dirigir(1/60,1,0.8,false,null); v.rodarCarro(c,1/60); }
  out.push('SUV: v='+c.v.toFixed(1)+' rodas x='+c.rodasCarro.pivos.map(p=>p.rotation.x.toFixed(2)).join('/')+' esterço y='+c.rodasCarro.pivos.map(p=>p.rotation.y.toFixed(2)).join('/'));
  v.sair(); c.obj.position.copy(p0); c.h=h0; c.obj.rotation.y=h0;
  const t=comRodas.find(c=>c.v>1); out.push('trânsito andando: '+(t?t.arq+' x='+t.rodas.pivos[0].rotation.x.toFixed(2):'nenhum andando agora'));
  __jogo.jogador.position.set(c.obj.position.x+3.5,0,c.obj.position.z+2); __jogo.cam(6,0.15,1.2);
  for(const p of c.rodasCarro.pivos){ if(p.userData.frente) p.rotation.y=0.35; }
  return out.join('\n'); }));
await pg.waitForTimeout(2500); await pg.screenshot({path:join(fotos,'rodas-jogo-suv.png')});
await pg.waitForTimeout(15000);
console.log(await pg.evaluate(async()=>{ const tr=await import('/js/transito.js'); return 'trânsito depois de 15 s: '+tr.carros.filter(c=>c.rodas).map(c=>`${c.arq} v=${c.v.toFixed(1)} giro=${c.rodas.pivos[0].rotation.x.toFixed(1)}`).join(' · '); }));
console.log(erros.length?erros.join('\n'):'sem erros'); await nav.close();
