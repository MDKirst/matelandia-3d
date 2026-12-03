// 03/12: colisão entre veículos que andam sozinhos (motos dos bondes, viaturas, crianças de bike) e briga de trânsito.
// Uso: NODE_PATH=tools/teste/node_modules node tools/teste/briga-transito.mjs [foto 0|1]
// Headless roda o jogo a ~1 fps: a lógica é testada chamando atualizarX(dt) direto.
import { chromium } from 'playwright-core';
import { readdirSync } from 'node:fs'; import { join, dirname } from 'node:path'; import { fileURLToPath } from 'node:url';
const fotos=join(dirname(fileURLToPath(import.meta.url)),'fotos'), FOTO=process.argv[2]==='1';
const base=join(process.env.LOCALAPPDATA,'ms-playwright'), pasta=readdirSync(base).filter(n=>/^chromium-\d+$/.test(n)).sort().pop();
const nav=await chromium.launch({ executablePath:join(base,pasta,'chrome-win64','chrome.exe'), headless:true, args:['--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist'] });
const pg=await nav.newPage({viewport:{width:960,height:540}}); const erros=[];
pg.on('pageerror',e=>erros.push(e.message)); pg.on('console',m=>{ if(m.type()==='error') erros.push(m.text().slice(0,200)); });
await pg.goto('http://localhost:8737/?hora=11&sala=teste-auto',{timeout:600000});
await pg.waitForFunction(()=>document.getElementById('jogar')?.textContent==='JOGAR',null,{timeout:600000});
await pg.evaluate(async()=>{ const nv=await import('/js/nuvem.js'); nv.nuvem.ok=false; document.getElementById('onlineJog').checked=false; document.getElementById('jogar').click();
  const B=await import('/js/brigas.js'); B.BRIGA.ligada=false; });          // o loop do jogo não dispara briga sozinho durante o teste
await pg.waitForFunction(async()=>{ const T=await import('/js/transito.js'); return T.carros.filter(c=>c.r).length>3; },null,{timeout:600000,polling:1000});

const SO=process.argv[3];   // 'gatilho' = só o teste 5
if(!SO){
// 1) funções de colisão
console.log('CAIXAS', JSON.stringify(await pg.evaluate(async()=>{
  const C=await import('/js/colisao.js');
  const b={x:0,z:0,h:0,meio:2.2,larg:0.9,ref:{},tipo:'transito'};
  const dentro=C.penetracao(0.3,1,0.7,b), fora=C.penetracao(3.5,0,0.7,b);
  const o={x:0.3,z:1}; C.empurrarFora(o,0.7,[b]);
  return { dentro:!!dentro, fora:!!fora, saiu:!C.penetracao(o.x,o.z,0.69,b), viaturaBate:!!C.veiculoBate(0,-4,0,2.3,1,[b]), viaturaLivre:!C.veiculoBate(0,-6,0,2.3,1,[b]) }; })));

// 2) moto de bonde: nasce, um carro do trânsito é posto em cima da trilha; nenhuma moto fica dentro dele
console.log('MOTOS', JSON.stringify(await pg.evaluate(async()=>{
  const M=await import('/js/motoqueiros.js'), T=await import('/js/transito.js'), C=await import('/js/colisao.js');
  const p=__jogo.jogador.position, jog={x:p.x,z:p.z,dirigindo:false};
  const b=M._testeMoto.BONDES[0]; let ok=false; for(let i=0;i<40&&!ok;i++) ok=M._testeMoto.nascerBonde(b,jog);
  if(!ok) return 'bonde não nasceu';
  for(let i=0;i<60;i++) M.atualizarMotoqueiros(0.05,jog);                  // anda um pouco e forma a fila
  const lider=b.motos[0], c=T.carros.find(c=>c.r&&!c.policia);
  c.briga=999; c.v=0; const fx=-Math.sin(lider.h), fz=-Math.cos(lider.h);
  c.obj.position.set(lider.x+fx*7,0,lider.z+fz*7); c.obj.rotation.y=lider.h;   // carro parado bem na frente do bonde
  let dentro=0, maxFundo=0;
  for(let i=0;i<200;i++){ M.atualizarMotoqueiros(0.05,jog);
    for(const m of b.motos){ const q=C.penetracao(m.x,m.z,0.5,{x:c.obj.position.x,z:c.obj.position.z,h:c.obj.rotation.y,meio:c.meio,larg:c.larg}); if(q){ dentro++; maxFundo=Math.max(maxFundo,q.fundo); } } }
  c.briga=0;
  return { motos:b.motos.length, quadrosDentro:dentro, maxFundo:+maxFundo.toFixed(2), liderV:+lider.v.toFixed(1) }; })));

// 3) briga carro × carro, forçada: fases, socos, alguém cai, todo mundo volta e os carros seguem
console.log('BRIGA', JSON.stringify(await pg.evaluate(async()=>{
  const B=await import('/js/brigas.js'), T=await import('/js/transito.js');
  const [c,d]=T.carros.filter(c=>c.r&&c.obj.visible&&!c.policia); if(!d) return 'sem carros';
  const p=__jogo.jogador.position; c.obj.position.set(p.x+30,0,p.z); c.obj.rotation.y=Math.PI/2; d.obj.position.set(p.x+25,0,p.z); d.obj.rotation.y=Math.PI/2;
  c.briga=d.briga=999; await B._testeBrigas.comecar(c,{tipo:'carro',ref:d},{x:p.x,z:p.z});
  const br=B.BRIGA.ativas[0]; if(!br) return 'não começou';
  const fases=new Set(), r={ lutadores:br.lados[0].length+br.lados[1].length, curioso:!!br.curioso, socos:0 };
  for(let t=0;t<70&&B.BRIGA.ativas.length;t+=0.1){ fases.add(br.fase); for(const f of [...br.lados[0],...br.lados[1]]) if(f.soco===0) r.socos++; B.atualizarBrigas(0.1,{x:p.x,z:p.z}); }
  r.fases=[...fases]; r.quedas=[...br.lados[0],...br.lados[1]].map(f=>f.quedas||0); r.acabou=!B.BRIGA.ativas.length; r.carrosSoltos=c.briga===0&&d.briga===0;
  return r; })));

// 4) briga moto × carro: o bonde todo desce
console.log('BONDE', JSON.stringify(await pg.evaluate(async()=>{
  const B=await import('/js/brigas.js'), T=await import('/js/transito.js'), M=await import('/js/motoqueiros.js');
  const b=M._testeMoto.BONDES[0]; if(!b.ativo) return 'bonde inativo';
  const c=T.carros.find(c=>c.r&&c.obj.visible&&!c.policia), m=b.motos[0], p=__jogo.jogador.position;
  c.briga=999; b.briga=true; await B._testeBrigas.comecar(c,{tipo:'moto',ref:m,bonde:b},{x:p.x,z:p.z});
  const br=B.BRIGA.ativas[0]; if(!br) return 'não começou';
  const r={ doBonde:br.lados[1].length, pilotosEscondidos:b.motos.every(m=>!m.corpo.visible) };
  for(let t=0;t<70&&B.BRIGA.ativas.length;t+=0.1) B.atualizarBrigas(0.1,{x:p.x,z:p.z});
  r.acabou=!B.BRIGA.ativas.length; r.bondeSolto=!b.briga; r.pilotosVoltaram=b.motos.every(m=>m.corpo.visible===m.obj.visible);
  return r; })));

}
// 5) gatilho natural: motorista distraído encosta no carro da frente e a briga começa sozinha
console.log('GATILHO', JSON.stringify(await pg.evaluate(async()=>{
  const B=await import('/js/brigas.js'), T=await import('/js/transito.js');
  const p=__jogo.jogador.position; let comecou=false, tentou=false, t=0;
  B.BRIGA.ligada=true; B.BRIGA.prox=0;
  for(;t<300&&!comecou;t+=0.05){ T.atualizarTransito(0.05,p.x,p.z,[]);
    const alvo=T.carros.find(c=>c.tentativa); if(alvo) tentou=true;
    const k=alvo||T.carros.find(c=>c.r&&c.obj.visible&&!c.policia);
    const jog=k?{x:k.obj.position.x+40,z:k.obj.position.z}:{x:p.x,z:p.z};   // "jogador" sempre a ~40 m de um carro
    B.atualizarBrigas(0.05,jog); comecou=B.BRIGA.ativas.length>0||T.carros.some(c=>c.briga>0&&!c.tentativa); }
  B.BRIGA.ligada=false;
  return { tentou, comecou, segundos:+t.toFixed(1) }; })));

if(FOTO){ await pg.evaluate(async()=>{ const B=await import('/js/brigas.js'), T=await import('/js/transito.js');
    const [c,d]=T.carros.filter(c=>c.r&&c.obj.visible&&!c.policia), p=__jogo.jogador.position;
    c.obj.position.set(p.x+8,0,p.z); c.obj.rotation.y=Math.PI/2; d.obj.position.set(p.x+3,0,p.z); d.obj.rotation.y=Math.PI/2; c.briga=d.briga=999;
    await B._testeBrigas.comecar(c,{tipo:'carro',ref:d},{x:p.x,z:p.z}); const br=B.BRIGA.ativas.at(-1);
    for(let t=0;t<10;t+=0.1) B.atualizarBrigas(0.1,{x:p.x,z:p.z}); __jogo.cam(9,0.35,-1.2); });
  await pg.waitForTimeout(6000); await pg.screenshot({path:join(fotos,'briga-transito.png'),timeout:300000}); }
console.log(erros.length?erros.join('\n'):'sem erros'); await nav.close();
