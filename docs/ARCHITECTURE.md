# Matelândia 3D — Arquitetura

**Atualizado:** 2026-12-13 · voltar ao [GDD](GDD.md)

## Como roda
- `index.html` carrega three 0.160 por import map (jsDelivr) e `js/main.js` como módulo. Sem build: cada push na `main` publica no GitHub Pages. Todos os caminhos são relativos.
- Servidor local: `python tools/servidor.py` (porta 8737, sem cache).

## Módulos principais
| Arquivo | Papel |
|---|---|
| `js/cena.js` | renderer, cena, câmera (FOV 60, near 0,3), luz hemisférica + sol, resize, resolução adaptativa |
| `js/config.js` | `LEVE` (modo leve), limites do mapa, `ANDAR`/`CORRER` |
| `js/main.js` | carregamento em etapas e o loop `quadro()` (rAF, `dt` até 0,1 s; jogador/veículo em subpassos de 1/60 s): a pé, ao volante, câmera, HUD, render |
| `js/controles.js` | teclado, mouse, joystick virtual; escreve `tecla`, `cam`, `toque`, `pedido` |
| `js/avatar.js` | personagem do jogador (GLB + AnimationMixer), golpes e danças emprestados |
| `js/veiculos.js` | tipos, `dirigir()` (modelo de bicicleta + drift), `colide()` |
| `js/mundo.js` | colisão com prédios (grade de 40 m, ponto-no-polígono), rua mais próxima |
| `js/colisao.js` | caixas dos veículos que andam sozinhos |
| `js/ceu.js` | ciclo dia/noite: escurece a tela por multiplicação e soma uma cena só de luzes |
| `js/lod.js` | LOD de quem tem esqueleto (malha simplificada / some longe ou fora da tela) |
| `js/impacto.js` | tremida da câmera e parada de impacto |
| `js/relevo.js` | relevo por shader (sobe os vértices) |
| `js/nuvem.js` | Firebase (login anônimo/Google, lotes, blocos, casas, visitas) |
| `js/online.js` | Trystero: salas, posição, golpes, chat |

## Estado compartilhado
Objetos exportados e mutáveis (`tecla`, `pedido`, `cam`, `vida`, `veic.dirigindo`, `frota`), lidos e escritos pelo loop. Módulos conversam também por eventos `matelandia:*` no `window`.

## Dados
`dados/` (cidade, prédios, lugares, relevo) é gerado por scripts em `tools/`. Satélite vem online (Esri). Modelos em `assets/` (GLB com meshopt).
