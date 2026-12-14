# Matelândia 3D no itch.io — passo a passo e texto da página

**NO AR desde 13/12/2026: https://mdkirst.itch.io/matelandia-3d** (pública, gratuita, canal `html`, versão 2026.12.13). Quadro 960×540, celular (paisagem) e tela cheia.
O GitHub Pages continua sendo o endereço principal; o itch é uma segunda vitrine com o mesmo jogo.

## 1. Gerar o pacote
```
python tools/empacotar_itch.py
```
Sai `itch/matelandia-3d-itch.zip` (~35 MB, 150 arquivos) a partir do **último commit**.
Ele confere sozinho os limites do itch (1.000 arquivos, 500 MB, 200 MB por arquivo).
Gere de novo sempre que publicar uma versão nova no GitHub.

## 2. Criar a página (itch.io/game/new)
| Campo | O que pôr |
|---|---|
| Title | Matelândia 3D |
| Project URL | `matelandia-3d` (fica `<seu-usuario>.itch.io/matelandia-3d`) |
| Short description | Ande, dirija e explore Matelândia-PR em 3D, com as ruas, os prédios e o satélite de verdade. |
| Classification | Games |
| Kind of project | **HTML** (senão vira download) |
| Pricing | **No payments** (ou "Donate", se quiser aceitar doação) |
| Uploads | enviar o `.zip` e marcar **This file will be played in the browser** |
| Embed options | 1280 × 720 · marcar **Mobile friendly** (orientação: Landscape) · marcar **Fullscreen button** · deixar **Automatically start on page load** desmarcado (o jogo pesa ~35 MB) |
| Genre | Simulation (ou Adventure) |
| Tags | `3d`, `open-world`, `brazil`, `city`, `driving`, `simulation`, `multiplayer`, `browser`, `threejs` |
| AI generation disclosure | **Sim**: alguns personagens (os pilotos) saíram de imagem gerada por IA → 3D; as conversas dos moradores podem ser respondidas por IA (Llama 3.3, Cloudflare Workers AI). Marcar *graphics* e *text* |
| Adult content | **Não** marcar. O próprio jogo pede 16+ na entrada (briga, perseguição policial, humor e linguagem leve) |
| Visibility | **Draft** até conferir tudo; depois **Public** (só a 1ª publicação aparece em "Most Recent") |

Capa (630 × 500) e 3 a 5 prints: use o botão 📷 (P) dentro do jogo.

## 3. Texto da página (colar em Description)

**Matelândia 3D** é a cidade de Matelândia, no oeste do Paraná, em 3D no navegador: as ruas, os prédios, o relevo e a imagem de satélite são os de verdade.

**O que dá para fazer**
- Andar a pé, de bicicleta, moto ou carro por toda a cidade, com GPS e mapa (M).
- Trabalhar: entregas, gari, panfletagem, jardinagem, leiturista e motorista de app.
- Comprar terreno, construir e abrir o seu negócio (padaria, mercado, oficina…); todos veem o que você construiu.
- Comprar uma casa, conquistar 18 desafios e jogar online vendo os amigos na mesma cidade.
- Dia e noite de 48 minutos, com moradores que seguem a rotina dos lugares.

**Controles**
- PC: WASD ou setas andam · Shift corre · mouse gira a câmera · E entra e sai do veículo · M mapa · P foto.
- Celular: lado esquerdo da tela anda, lado direito gira a câmera.
- Computador ou celular mais fraco: marque **Modo leve** na tela inicial.

**Classificação:** 16 anos (briga, perseguição policial, humor e linguagem leve).

**Privacidade:** não precisa de cadastro. Entrar com Google é opcional. No modo online a conexão é direta entre navegadores (os jogadores conectados veem o IP uns dos outros, como numa chamada de vídeo).

**Créditos:** imagens © Esri, Maxar, Earthstar Geographics · ruas e prédios © colaboradores do OpenStreetMap (ODbL) e Overture Maps Foundation · relevo AWS Terrain Tiles (SRTM/NASA) · pedestres Quaternius (CC0) · movimentos Mixamo · three.js e Trystero (MIT). Os nomes das lojas são fictícios.

Também em: https://mdkirst.github.io/matelandia-3d/

## 4. Depois de publicar, conferir
- Abrir a página numa janela anônima, clicar em Run game, marcar 16+ e JOGAR.
- Testar no celular deitado e o botão de tela cheia.

## O que muda no itch (testado num iframe em outro domínio e numa subpasta, como o itch serve)
- **Funciona igual:** carregamento, jogo offline, teclado e mouse dentro do quadro, terrenos compartilhados (Firebase anônimo), modo online (Trystero).
- **Conversa por IA dos moradores:** liberada em 13/12 (`https://html-classic.itch.zone` na lista `ORIGENS` de `tools/ia-papo/worker.js`, Worker publicado). Usa a mesma cota diária da IA do GitHub Pages.
- **Entrar com Google:** `html-classic.itch.zone` adicionado em 13/12 aos domínios autorizados do Firebase. Falta testar no itch de verdade: o login abre uma janela (popup) a partir do quadro do jogo.
- **Contador de visitas:** quem jogar pelo itch também conta.

## Opcional: enviar pelo butler (atualiza só o que mudou)
Para atualizar depois de mudar o jogo: `python tools/empacotar_itch.py` e então (butler já logado neste PC; o executável ficou numa pasta temporária, se sumir baixe de novo em itchio.itch.io/butler):
```
butler push itch/build <seu-usuario>/matelandia-3d:html --userversion 2026.12.13
```
O canal `html` tem que ser marcado uma vez como "played in the browser" na página.
