// Vândalos nos comércios (03/12): ataque, roubo, renda menor, vidro quebrado na tela, resumo de quando o jogo
// estava fechado e conserto. Não grava nada no Firebase: desliga a nuvem e usa um terreno "meu" só no navegador.
// Uso: NODE_PATH=tools/teste/node_modules node tools/teste/vandalos.mjs [tipo=padaria]
import { chromium } from 'playwright-core';
import { readdirSync } from 'node:fs'; import { join } from 'node:path';
const tipo=process.argv[2]||'padaria';
const base=join(process.env.LOCALAPPDATA,'ms-playwright'), pasta=readdirSync(base).filter(n=>/^chromium-\d+$/.test(n)).sort().pop();
const nav=await chromium.launch({ executablePath:join(base,pasta,'chrome-win64','chrome.exe'), headless:true, args:['--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist'] });
const pg=await (await nav.newContext()).newPage({viewport:{width:640,height:360}}); const erros=[];
pg.on('pageerror',e=>erros.push(String(e).slice(0,300)));
await pg.goto(`http://localhost:${process.env.PORTA||8737}/?hora=12&sala=teste-vandalos`,{timeout:600000});
await pg.waitForFunction(()=>document.getElementById('jogar')?.textContent==='JOGAR',null,{timeout:600000});
const r=await pg.evaluate(async tipo=>{
  const espera=ms=>new Promise(o=>setTimeout(o,ms));
  const nv=await import('/js/nuvem.js'), t=await import('/js/terrenos.js'), N=await import('/js/negocios.js');
  for(let i=0;i<60&&!nv.nuvem.ok;i++) await espera(500);
  await espera(6000);                                                    // negócios lidos do banco
  nv.nuvem.ok=false;                                                     // daqui em diante nada vai para o banco
  const l=t.lotes.find(q=>!q.dono&&!q.negocio&&!q.especial&&(q.d||24)>=16);
  t.salvo.terrenos[l.id]={blocos:[]}; t.salvo.saldo=50000;
  t.salvo.negocios ??= {}; t.salvo.negocios[l.id]={ coleta:Date.now()-4*3.6e6 };
  l.negocio=tipo; N._teste.abrirNaTela(l);
  const T=N.TIPOS[tipo], out={ lote:l.id, tipo, vidrosTotal:N.nVidros(l) };
  out.caixaAntes=N._teste.caixa(l);
  const a=N._teste.atacar(l,Date.now()); out.ataque=a;
  out.caixaDepois=N._teste.caixa(l); out.fator=N._teste.fatorDano(l);
  out.esperado=Math.floor((out.caixaAntes-a.roubo)/10)*10;
  // vidro quebrado e cacos na tela
  let cacos=0, quebrados=0; l.grupo.traverse(o=>{ if(o.isInstancedMesh&&o.material.color?.getHex()===0xd6ecf7) cacos+=o.count; if(o.isMesh&&o.material.map&&o.material.side===2&&o.material.transparent&&!o.isInstancedMesh) quebrados++; });
  out.cacos=cacos; out.malhasVidroQuebrado=quebrados;
  // jogo fechado: ataque atrasado vira resumo
  const d=N._teste.vand.lotes[l.id]; d.prox=Date.now()-5*3.6e6; N._teste.salvarVand();
  N._teste.vigiarVandalos(); out.aviso=document.getElementById('aviso').textContent;
  out.depoisResumo={ vidros:d.vidros.length, porta:d.porta, prox_em_h:+((d.prox-Date.now())/3.6e6).toFixed(1) };
  // painel
  N._teste.abrirPainel(l); out.painel=document.getElementById('negInfo').textContent;
  out.botoes=[...document.querySelectorAll('#negAcoes button')].map(b=>b.textContent+(b.disabled?' [off]':''));
  document.getElementById('negocio').classList.remove('on');
  // conserto
  const custo=N._teste.custoConserto(l), saldo0=t.salvo.saldo, cx0=N._teste.caixa(l);
  out.conserto={ custo, ok:N._teste.consertar(l), gastou:saldo0-t.salvo.saldo, caixaAntes:cx0, caixaDepois:N._teste.caixa(l), fator:N._teste.fatorDano(l), vidros:d.vidros.length };
  let q2=0; l.grupo.traverse(o=>{ if(o.isInstancedMesh&&o.material.color?.getHex()===0xd6ecf7) q2++; }); out.conserto.cacosNaTela=q2;
  out.dica=(t.lotes.find(q=>q.id===l.id), N.nomeDoNegocio(l));
  return out; },tipo);
console.log(JSON.stringify(r,null,1)); if(erros.length) console.log('ERROS:\n'+erros.join('\n'));
const ok=r.ataque.vidros>=1&&r.caixaDepois<r.caixaAntes&&Math.abs(r.caixaDepois-r.esperado)<=10&&r.fator<1&&r.cacos>0&&/fora/.test(r.aviso)
  &&r.botoes.some(b=>b.startsWith('🔧'))&&r.conserto.ok&&r.conserto.gastou===r.conserto.custo&&Math.abs(r.conserto.caixaDepois-r.conserto.caixaAntes)<=10&&r.conserto.fator===1&&r.conserto.cacosNaTela===0&&!erros.length;
console.log(ok?'✔ tudo certo':'✘ FALHOU'); await nav.close(); process.exit(ok?0:1);
