// Cavalo montado (cavalgar.js): andaduras, esporas, fôlego, parar soltando o W, girar parado, parede e empinar.
// A física é chamada direto com passo de 1/60 s (o navegador sem GPU roda a ~1 quadro/s).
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
await pg.waitForTimeout(4000);
const achou=await pg.evaluate(async()=>{ const am=await import('/js/animais.js'); const p=__jogo.jogador.position;
  for(let i=0;i<30;i++){ const b=am.cavaloPerto(p.x,p.z,1e6); if(b&&b.obj){ p.set(b.x+1.2,0,b.z+0.5); return true; } await new Promise(r=>setTimeout(r,1000)); } return false; });
console.log('achou cavalo:',achou);
for(let i=0;i<6;i++){ await pg.keyboard.press('e'); await pg.waitForTimeout(2500); if(await pg.evaluate(async()=>!!(await import('/js/veiculos.js')).dirigindo)) break; }
const r=await pg.evaluate(async()=>{
  const v=await import('/js/veiculos.js'), cv=await import('/js/cavalgar.js'), ctl=await import('/js/controles.js'); const c=v.dirigindo, T=ctl.tecla, out=[];
  if(!c||!c.montaria) return ['não montou: '+(c&&c.tipo.id)];
  window.__pararLoop=true;
  const passo=(s,f)=>{ for(let i=0;i<s*60;i++){ f?.(i); cv.cavalgar(1/60,c,null); } };
  const diz=n=>out.push(`${n}: ${cv.textoCavalo(c)} · ${(c.v*3.6).toFixed(0)} km/h · rumo ${c.h.toFixed(2)}`);
  // põe o cavalo no meio de uma rua larga e comprida, olhando ao longo dela
  let melhor=null; for(const r of __jogo.ruas){ if(r.pe||r.w<8) continue; for(let i=0;i<r.pts.length-1;i++){ const a=r.pts[i], b=r.pts[i+1], L=Math.hypot(b[0]-a[0],b[1]-a[1]); if(!melhor||L>melhor.L) melhor={a,b,L}; } }
  const {a,b,L}=melhor; c.obj.position.set(a[0]+(b[0]-a[0])*0.1,0,a[1]+(b[1]-a[1])*0.1); c.h=Math.atan2(-(b[0]-a[0]),-(b[1]-a[1])); c.obj.rotation.y=c.h; out.push('rua de '+L.toFixed(0)+' m');
  T.KeyW=true; passo(2); diz('W 2 s');
  T.ShiftLeft=true; passo(0.05); T.ShiftLeft=false; passo(2); diz('1 espora');
  T.ShiftLeft=true; passo(0.05); T.ShiftLeft=false; passo(3); diz('2 esporas');
  passo(12); diz('galope +12 s');
  T.KeyW=false; passo(4); diz('soltou o W 4 s');
  T.KeyA=true; const h0=c.h, x0=c.obj.position.x; passo(1); T.KeyA=false; out.push(`girou parado: ${(c.h-h0).toFixed(2)} rad, andou ${Math.abs(c.obj.position.x-x0).toFixed(2)} m`);
  ctl.pedido.empinar=performance.now()/1000; let maxRx=0; passo(1.6,()=>{ maxRx=Math.max(maxRx,c.obj.rotation.x); }); out.push('empinou: '+maxRx.toFixed(2)+' rad');
  // parede: põe de frente para um prédio a 25 m e galopa
  { const p=c.obj.position; let alvo=null; for(let ang=0;ang<6.28&&!alvo;ang+=0.1) for(let d=8;d<40;d+=1){ const x=p.x-Math.sin(ang)*d, z=p.z-Math.cos(ang)*d; if(v.colide(c,x,z,ang,null)){ alvo=ang; break; } } if(alvo!=null){ c.h=alvo; c.obj.rotation.y=alvo; out.push('virou para um prédio'); } }
  T.KeyW=true; T.ShiftLeft=true; passo(0.05); T.ShiftLeft=false; passo(0.1); T.ShiftLeft=true; passo(0.05); T.ShiftLeft=false;
  let bateu=0, vmax=0; for(let i=0;i<60*15;i++){ if(cv.cavalgar(1/60,c,null)) bateu++; vmax=Math.max(vmax,c.v); }
  T.KeyW=false; out.push(`15 s reto: vel máx ${(vmax*3.6).toFixed(0)} km/h, batidas ${bateu}, vel final ${(c.v*3.6).toFixed(0)} km/h`);
  return out; });
console.log(r.join('\n'));
await pg.evaluate(()=>{ __jogo.cam(6,0.25,0.9); }); await pg.waitForTimeout(2500); await pg.screenshot({path:join(fotos,'cavalo.png')});
console.log(erros.length?erros.join('\n'):'sem erros'); await nav.close();
