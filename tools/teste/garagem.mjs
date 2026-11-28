// Garagem: compra um terreno, deixa nele um carro da cidade (batido) e um da rua, recarrega e confere que voltaram.
import { chromium } from 'playwright-core';
import { readdirSync } from 'node:fs'; import { join, dirname } from 'node:path'; import { fileURLToPath } from 'node:url';
const fotos=join(dirname(fileURLToPath(import.meta.url)),'fotos');
const base=join(process.env.LOCALAPPDATA,'ms-playwright'), pasta=readdirSync(base).filter(n=>/^chromium-\d+$/.test(n)).sort().pop();
const nav=await chromium.launch({ executablePath:join(base,pasta,'chrome-win64','chrome.exe'), headless:true, args:['--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist'] });
const ctx=await nav.newContext({viewport:{width:640,height:360}}); const pg=await ctx.newPage(); const erros=[];
pg.on('pageerror',e=>erros.push('PAGEERROR '+e.message)); pg.on('console',m=>{ if(m.type()==='error'&&!/404/.test(m.text())||/garagem/.test(m.text())) erros.push(m.text().slice(0,200)); });
async function abrir(){
  await pg.goto('http://localhost:8737/?hora=12&sala=teste-auto',{timeout:180000});
  await pg.waitForFunction(()=>document.getElementById('jogar')?.textContent==='JOGAR',null,{timeout:180000});
  await pg.evaluate(async()=>{ const nv=await import('/js/nuvem.js'); nv.nuvem.ok=false; document.getElementById('onlineJog').checked=false; document.getElementById('jogar').click(); });
  await pg.waitForTimeout(4000);
}
const centro='const l=T.lotes.find(l=>!l.dono)||T.lotes[0], cx=l.A[0]+l.t[0]*l.w/2+l.n[0]*l.d/2, cz=l.A[1]+l.t[1]*l.w/2+l.n[1]*l.d/2;';
await abrir();
await pg.evaluate(()=>{ localStorage.removeItem('matelandia3d.garagem'); });
const lote=await pg.evaluate(async c=>{ const T=await import('/js/terrenos.js'); eval(c+'window.__t={id:l.id,cx,cz,t:l.t,w:l.w};'); T.ganhar(1e7); await T.comprar(__t.cx,__t.cz); return {...__t, meu:T.lotesMeus().some(x=>x.id===__t.id)}; },centro);
console.log('terreno',lote.id,'meu?',lote.meu);
// 1) hatch da cidade, batido (dano 60)
async function deixar(prep){ await pg.evaluate(prep,lote); await pg.waitForTimeout(400); await pg.keyboard.press('e'); await pg.waitForTimeout(3000);
  return pg.evaluate(async()=>{ const v=await import('/js/veiculos.js'); return { dirigindo:!!v.dirigindo, aviso:document.getElementById('aviso').textContent }; }); }
console.log('hatch:',await deixar(async L=>{ const v=await import('/js/veiculos.js'); const c=v.frota.find(c=>c.tipo.id==='hatch');
  c.obj.position.set(L.cx-L.t[0]*2,0,L.cz-L.t[1]*2); c.dano=60; v.entrar(c); }));
// 2) carro da rua (primeiro de uma peça só, não viatura)
console.log('rua:',await deixar(async L=>{ const v=await import('/js/veiculos.js'), tr=await import('/js/transito.js');
  const t=tr.carros.find(c=>!c.policia&&tr.moldeDoTransito(c.arq,true)); const r=tr.tirarDoTransito(t); const c=v.adotar(r);
  c.obj.position.set(L.cx+L.t[0]*2,0,L.cz+L.t[1]*2); window.__arq=r.arq; v.entrar(c); }));
const salvo=await pg.evaluate(()=>JSON.parse(localStorage.getItem('matelandia3d.garagem')));
console.log('salvo:',JSON.stringify(salvo.map(e=>({origem:e.origem,id:e.id,x:e.x,z:e.z,dano:e.dano,cores:e.cores.length}))));
await abrir();
const volta=await pg.evaluate(async()=>{ const v=await import('/js/veiculos.js'); const g=JSON.parse(localStorage.getItem('matelandia3d.garagem'));
  return g.map(e=>{ const c=v.frota.find(c=>c.gid===e.gid); return c?`${e.id}: em ${c.obj.position.x.toFixed(1)},${c.obj.position.z.toFixed(1)} (salvo ${e.x},${e.z}) dano ${c.dano} solto ${c.solto}`:`${e.id}: NÃO VOLTOU`; }); });
console.log('depois de recarregar:\n '+volta.join('\n '));
await pg.evaluate(L=>{ __jogo.jogador.position.set(L.cx+L.t[0]*6,0,L.cz+L.t[1]*6); __jogo.cam(14,0.5,0.8); },lote); await pg.waitForTimeout(3000);
await pg.screenshot({path:join(fotos,'garagem.png')});
console.log(erros.length?erros.join('\n'):'sem erros'); await nav.close();
