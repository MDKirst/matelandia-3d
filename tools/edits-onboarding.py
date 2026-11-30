# Edições do onboarding (29/11) aplicadas por texto exato — reusadas para montar o commit sem levar alterações
# de outra sessão que estão em aberto nos mesmos arquivos. uso: python tools/edits-onboarding.py [--head]
import subprocess, sys

def eds(s, lista, arq):
    for a, b in lista:
        assert s.count(a) == 1, (arq, a[:70], s.count(a))
        s = s.replace(a, b)
    return s

HOME_ANTES = '''    <div class="jogador"><input id="nomeJog" maxlength="16" placeholder="Seu nome no jogo" autocomplete="off">
      <label><input id="onlineJog" type="checkbox" checked> Jogar online (ver outros jogadores)</label>
      <label><input id="leveJog" type="checkbox"> Modo leve (celular fraco: menos gente e carros, imagem mais simples)</label>
      <div id="conta"></div></div>
    <button id="jogar" class="jogar" disabled>Carregando…</button>
    <div class="carrega" id="carrega"></div>
    <a class="manual" href="manual.html" target="_blank" rel="noopener">📖 Manual do jogador</a>
    <a class="manual" href="oficina.html" target="_blank" rel="noopener" style="margin-left:14px">🧍 Criar meu personagem</a>
    <div class="ctrl">
      <b>WASD</b> andar · <b>Shift</b> correr · <b>E</b> entrar no veículo<br>
      <b>T</b> conversar · <b>G</b> cumprimentar · <b>H</b> chamar para seguir · <b>X</b> assustar<br>
      <b>N</b> entregas · <b>O</b> trabalhos · <b>B</b> comprar terreno · <b>C</b> construir · <b>V</b> abrir negócio<br>
      <b>L</b> ir ao meu terreno · <b>P</b> foto · <b>J</b> soco (Ricardo: tiro) · <b>K</b> chute · <b>Z</b> dançar<br>
      <b>Mouse</b> girar a câmera · <b>Scroll</b> zoom · <b>M</b> mapa · <b>Y</b> som · <b>Esc</b> volta a esta tela<br>
      Celular: lado esquerdo anda, lado direito gira
    </div>'''
HOME_DEPOIS = '''    <div class="jogador"><label class="rotulo" for="nomeJog">Seu nome no jogo</label>
      <input id="nomeJog" maxlength="16" placeholder="Ex.: Maria" autocomplete="off"></div>
    <button id="jogar" class="jogar" disabled>Carregando…</button>
    <div class="carrega" id="carrega" role="status" aria-live="polite"></div>
    <div class="barraCarga" id="barraCarga" aria-hidden="true"><i></i></div>
    <div class="carregaAcoes" id="carregaAcoes"></div>
    <div class="opcoes">
      <label><input id="onlineJog" type="checkbox" checked><span><b>Jogar online</b><small>Você vê e encontra outros jogadores na cidade (precisa de internet).</small></span></label>
      <label><input id="leveJog" type="checkbox"><span><b>Modo leve</b><small>Para celular ou computador mais fraco: menos gente e carros, imagem mais simples. A página recarrega ao marcar.</small></span></label>
    </div>
    <div id="conta"></div>
    <div class="links"><a class="manual" href="manual.html" target="_blank" rel="noopener">📖 Manual do jogador</a>
      <a class="manual" href="oficina.html" target="_blank" rel="noopener">🧍 Criar meu personagem</a></div>
    <div class="ctrl">
      <b>WASD</b> ou <b>setas</b> andar · <b>Shift</b> correr · <b>E</b> entrar/sair do veículo<br>
      <b>Arrastar o mouse</b> girar a câmera · <b>M</b> mapa · <b>Esc</b> volta a esta tela<br>
      Todos os comandos: tecla <b>I</b> no jogo ou o Manual
    </div>
    <div class="ctrlToque">
      <b>Lado esquerdo</b> da tela: arraste para andar · <b>lado direito</b>: arraste para girar a câmera<br>
      Os botões da tela entram no veículo, pulam e lutam · todos os comandos no Manual
    </div>'''
CSS_ANTES = '''  #home .manual{display:inline-block;margin-top:12px;color:#fcd34d;font-weight:700;font-size:14px;text-decoration:none}'''
CSS_DEPOIS = '''  #home .manual{display:inline-block;margin-top:12px;color:#fcd34d;font-weight:700;font-size:14px;text-decoration:none;padding:4px 0}
  #home .links{display:flex;flex-wrap:wrap;gap:0 16px}
  #home .rotulo{font-size:12px;letter-spacing:1px;text-transform:uppercase;color:#94a3b8}
  #home .opcoes{display:flex;flex-direction:column;gap:8px;margin-top:16px;max-width:360px}
  #home .opcoes label{display:flex;gap:9px;align-items:flex-start;font-size:14px;color:#e2e8f0;cursor:pointer}
  #home .opcoes input{margin-top:3px;width:18px;height:18px;flex:none;accent-color:#F97316}
  #home .opcoes small{display:block;color:#94a3b8;font-size:12px;line-height:1.4}
  #home .ctrlToque{display:none;margin-top:16px;font-size:13px;color:#94a3b8;line-height:1.6}
  #home .ctrlToque b{color:#e2e8f0}
  @media (pointer:coarse){#home .ctrl{display:none} #home .ctrlToque{display:block}}
  #home .barraCarga{height:6px;max-width:320px;border-radius:3px;background:rgba(255,255,255,.1);overflow:hidden;margin-top:6px}
  #home .barraCarga i{display:block;height:100%;width:0;background:#F97316;border-radius:3px;transition:width .4s}
  #home .barraCarga.ativa i{background:linear-gradient(90deg,#F97316,#fcd34d,#F97316);background-size:200% 100%;animation:carga 1.2s linear infinite}
  #home .barraCarga.pronta{display:none}
  #home .carrega:empty{min-height:0}
  #home .barraCarga.erro i{background:#ef4444;animation:none}
  @keyframes carga{to{background-position:-200% 0}}
  #home .carregaAcoes{display:flex;flex-wrap:wrap;gap:8px;margin-top:8px}
  #home .carregaAcoes:empty{display:none}
  #home .carregaAcoes button{font-size:14px;padding:9px 14px;border-radius:9px}'''
# .carrega: mensagem de status maior e com quebra (antes 12px numa linha só)
CSS2_ANTES = '''  #home .carrega{margin-top:10px;font-size:12px;color:#fcd34d;min-height:16px}'''
CSS2_DEPOIS = '''  #home .carrega{margin-top:10px;font-size:13px;color:#fcd34d;min-height:18px;max-width:360px;line-height:1.45}
  #home .carrega.erro{color:#fca5a5}'''
# celular (tela estreita): a tela inicial rola, a prévia fica menor e o texto não encosta na borda
CSS3_ANTES = '''    #prev{width:200px;height:240px} #home .ctrl{display:none} #home .sub{margin:8px 0 14px}}'''
CSS3_DEPOIS = '''    #prev{width:200px;height:240px} #home .ctrl{display:none} #home .ctrlToque{display:block} #home .sub{margin:8px 0 14px}
    #home .lado{max-width:100%;width:100%} #home h1{font-size:44px} #home .jogar{width:100%;max-width:320px}}
  @media (max-height:520px) and (orientation:landscape){#home{align-items:flex-start;overflow:auto} #prev{width:170px;height:200px}
    #home h1{font-size:40px} #home .sub{margin:6px 0 10px;font-size:13px} #home .opcoes{margin-top:10px}}'''
MANUAL = [('''    <tr><td><kbd>J</kbd> / <kbd>K</kbd></td><td>Soco / chute</td></tr>''',
           '''    <tr><td><kbd>J</kbd> / <kbd>K</kbd></td><td>Soco / chute</td></tr>
    <tr><td><kbd>Z</kbd></td><td>Dançar (apertando de novo troca a dança; andar para). No celular: botão 💃</td></tr>''')]

INDEX = [(HOME_ANTES, HOME_DEPOIS), (CSS_ANTES, CSS_DEPOIS), (CSS2_ANTES, CSS2_DEPOIS), (CSS3_ANTES, CSS3_DEPOIS)]
ARQS = {'index.html': INDEX, 'manual.html': MANUAL}
EXTRA = {}   # preenchido abaixo por partes posteriores (tutorial)

if __name__ == '__main__':
    import importlib.util, os
    head = '--head' in sys.argv
    # partes posteriores em edits-onboarding-2.py (mesmo formato), se existir
    p2 = os.path.join(os.path.dirname(__file__), 'edits-onboarding-2.py')
    if os.path.exists(p2):
        spec = importlib.util.spec_from_file_location('e2', p2); m = importlib.util.module_from_spec(spec); spec.loader.exec_module(m)
        for k, v in m.ARQS.items(): ARQS.setdefault(k, []).extend(v)
    for arq, lista in ARQS.items():
        if head:
            s = subprocess.run(['git', 'show', 'HEAD:' + arq], capture_output=True).stdout.decode('utf-8')
            novo = eds(s, lista, arq).encode('utf-8')
            h = subprocess.run(['git', 'hash-object', '-w', '--stdin'], input=novo, capture_output=True).stdout.decode().strip()
            mode = subprocess.run(['git', 'ls-files', '-s', arq], capture_output=True).stdout.decode().split()[0]
            subprocess.run(['git', 'update-index', '--cacheinfo', f'{mode},{h},{arq}'], check=True)
        else:
            s = open(arq, encoding='utf-8').read()
            open(arq, 'w', encoding='utf-8', newline='').write(eds(s, lista, arq))
        print('ok', arq, 'HEAD+edições no índice' if head else 'pasta')
