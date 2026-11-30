# Parte 2 do onboarding (tutorial): mesmo formato do edits-onboarding.py, que carrega este arquivo.
ARQS = {'index.html': [
  ('''<b>E</b> entrar/sair do veículo · <b>Espaço</b> freio de mão (com volante virado: drift)''', '''<b>E</b> entrar/sair do veículo · <b>Espaço</b> pular (a pé) / freio de mão (com volante virado: drift)'''),
  ('''<script type="module" src="js/main.js"></script>''',
   '''<script>
/* reserva (29/11): se os módulos do jogo nem chegarem a rodar (internet caiu, rede bloqueia o CDN do three.js…),
   a tela inicial não fica presa em "Carregando…": depois de 40 s avisa e oferece tentar de novo / modo leve.
   home.js marca window.__matelandiaHome quando carrega. */
setTimeout(function(){
  if(window.__matelandiaHome) return;
  var c=document.getElementById('carrega'), a=document.getElementById('carregaAcoes'); if(!c||!a) return;
  c.className='carrega erro';
  c.textContent='O jogo não conseguiu baixar os arquivos dele. Verifique a internet (algumas redes de escola ou empresa bloqueiam o site cdn.jsdelivr.net) e tente de novo.';
  var b=document.createElement('button'); b.textContent='↻ Tentar de novo'; b.onclick=function(){ location.reload(); }; a.appendChild(b);
},40000);
</script>
<script type="module" src="js/main.js"></script>'''),
  ('''    <button id="jornalBtn" class="sec" aria-label="Jornal da cidade">📰 Jornal</button>''',
   '''    <button id="jornalBtn" class="sec" aria-label="Jornal da cidade">📰 Jornal</button>
    <button id="tutBtn" class="sec" title="Rever o tutorial do começo">🎓 Tutorial</button>'''),
  ('''<div id="guia"><div id="guiaTxt">''',
   '''<div id="tutorial" role="dialog" aria-label="Tutorial"><button class="tFechar" aria-label="Fechar o tutorial">✕</button>
  <div class="tPasso"></div><div class="tTitulo"></div><div class="tTexto"></div><button class="tPular sec">Pular tutorial</button></div>
<div id="guia"><div id="guiaTxt">'''),
  ('''  /* tela inicial */''',
   '''  /* tutorial (js/tutorial.js): cartão no alto, não bloqueia o jogo */
  #tutorial{position:fixed;top:12px;left:50%;transform:translateX(-50%);width:min(420px,calc(100vw - 24px));box-sizing:border-box;display:none;
    background:rgba(12,14,18,.9);border:1px solid rgba(249,115,22,.75);border-radius:14px;padding:12px 40px 12px 14px;z-index:6;box-shadow:0 6px 24px rgba(0,0,0,.5)}
  #tutorial .tPasso{font-size:11px;letter-spacing:1px;text-transform:uppercase;color:#fdba74}
  #tutorial .tTitulo{font-size:17px;font-weight:800;margin:2px 0 4px}
  #tutorial .tTexto{font-size:14px;line-height:1.45;color:#e2e8f0}
  #tutorial .tTexto b{color:#fcd34d}
  #tutorial .tFechar{position:absolute;top:4px;right:4px;width:40px;height:40px;padding:0;border-radius:50%;background:#334155;color:#e2e8f0;font-size:15px}
  #tutorial .tPular{margin-top:8px;font-size:12px;padding:7px 12px}
  body.em-home #tutorial{display:none!important}
  body.em-home #camBtn{display:none!important}   /* 🎥 do celular (camfrontal.js) aparecia por cima da tela inicial */
  @media (pointer:coarse) and (max-width:700px){#tutorial{top:auto;bottom:calc(50% + 34px)}}   /* em pé: acima do 🎥 (meio da tela, à direita) e abaixo do minimapa */
  @media (pointer:coarse) and (max-height:480px){#tutorial{top:8px;width:min(380px,calc(100vw - 300px));padding:8px 36px 8px 12px} #tutorial .tTitulo{font-size:15px} #tutorial .tTexto{font-size:12.5px}}
  /* tela inicial */'''),
]}
