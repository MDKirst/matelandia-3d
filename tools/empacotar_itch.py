"""Monta o pacote do itch.io (HTML5) a partir do último commit.

Uso (na pasta do jogo):  python tools/empacotar_itch.py
Gera:
  itch/matelandia-3d-itch.zip  -> para enviar pela página do itch (Upload files)
  itch/build/                  -> a mesma coisa em pasta, para o butler (butler push itch/build usuario/jogo:html)

Só entra o que o jogador usa (index.html na raiz, js/, assets/, dados/ e as páginas que o jogo abre).
Ficam de fora: tools/, docs/, README, jogar.bat e qualquer coisa não commitada (ia/, moradores/...).
Confere os limites do itch para HTML5: até 1.000 arquivos, 500 MB no total, 200 MB por arquivo, caminho até 240 letras.
"""
import io, os, shutil, subprocess, sys, zipfile

RAIZ = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SAIDA = os.path.join(RAIZ, 'itch')
ENTRA = ['index.html', 'manual.html', 'oficina.html', 'tutorial-personagem.html', 'sw-notificacao.js',
         'js', 'assets', 'dados']

def main():
    os.chdir(RAIZ)
    if subprocess.run(['git', 'diff', '--quiet', 'HEAD', '--', *ENTRA]).returncode != 0:
        print('Aviso: há mudanças não commitadas nesses arquivos; o pacote usa o ÚLTIMO COMMIT.')
    dados = subprocess.run(['git', 'archive', '--format=zip', 'HEAD', *ENTRA], capture_output=True, check=True).stdout
    z = zipfile.ZipFile(io.BytesIO(dados))
    arqs = [i for i in z.infolist() if not i.is_dir()]
    total = sum(i.file_size for i in arqs)
    maior = max(arqs, key=lambda i: i.file_size)
    longo = max(arqs, key=lambda i: len(i.filename))
    erros = []
    if 'index.html' not in z.namelist(): erros.append('index.html não está na raiz')
    if len(arqs) > 1000: erros.append(f'{len(arqs)} arquivos (limite 1.000)')
    if total > 500 * 2**20: erros.append(f'{total/2**20:.0f} MB (limite 500 MB)')
    if maior.file_size > 200 * 2**20: erros.append(f'{maior.filename} passa de 200 MB')
    if len(longo.filename) > 240: erros.append(f'caminho com mais de 240 letras: {longo.filename}')
    print(f'{len(arqs)} arquivos | {total/2**20:.1f} MB | maior: {maior.filename} ({maior.file_size/2**20:.1f} MB)')
    if erros:
        print('ERRO:', '; '.join(erros)); sys.exit(1)
    os.makedirs(SAIDA, exist_ok=True)
    caminho = os.path.join(SAIDA, 'matelandia-3d-itch.zip')
    with open(caminho, 'wb') as f: f.write(dados)
    pasta = os.path.join(SAIDA, 'build')
    shutil.rmtree(pasta, ignore_errors=True); z.extractall(pasta)
    print('Pronto:', os.path.relpath(caminho), f'({os.path.getsize(caminho)/2**20:.1f} MB) e', os.path.relpath(pasta) + os.sep)

if __name__ == '__main__':
    main()
