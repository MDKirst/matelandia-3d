# Matelândia 3D — Game Design Document

**Versão:** 0.2 · **Atualizado:** 2026-12-13 · [Features](#feature-index) · [Decisions](#decisions) · [Change log](#change-log) · [Arquitetura](ARCHITECTURE.md)

> Descreve o jogo **como ele é hoje**, lido do código. Não é um plano.

## Resumo
O jogador anda, dirige e vive em uma versão 3D da cidade real de Matelândia-PR, no navegador, sem instalar nada. Ganha M$ com entregas e trabalhos, compra terrenos e casas, constrói com blocos, abre um negócio e encontra os amigos no modo online. Não há fim: é um mundo aberto estilo GTA, com polícia, gangues à noite e um jornal que noticia o que os jogadores fazem.

| | |
|---|---|
| Gênero e câmera | Mundo aberto, 3ª pessoa orbital (câmera frontal opcional) |
| Público | Alunos (ensino médio) e moradores da cidade; casual |
| Plataformas e entrada | Navegador de PC (teclado + mouse) e celular (joystick virtual + botões); "modo leve" automático em tela de toque |
| Sessão | Livre; 1 dia do jogo = 48 min reais, igual para todos |
| Motor | three.js 0.160 por import map (jsDelivr), módulos ES sem build; GitHub Pages |
| Escopo | Projeto pessoal publicado em https://mdkirst.github.io/matelandia-3d/ |
| Referências | GTA (crime e estrelas de polícia, pegar qualquer carro, hospital ao desmaiar); Couro & Asfalto (motos e pilotos) |

## Pilares
1. **A cidade é a de verdade.** Ruas (OSM), prédios (Overture), relevo (SRTM) e lugares públicos com endereço real; lojas com nome fictício. Corta conteúdo que não existe em Matelândia.
2. **Abre e joga.** Sem cadastro, sem download, roda em celular. Decide pelo modo leve, assets comprimidos e dados locais.
3. **O que o jogador faz fica na cidade.** Terrenos, construções e negócios são compartilhados (Firebase); o jornal conta os fatos.
4. **Feito para alunos.** Sem namoro, sem álcool, sem violência gráfica; crime tem consequência (polícia, multa, detenção).

## Core loop
```
explorar a cidade → trabalho/entrega → M$ → terreno/casa/negócio → construir e mostrar aos amigos → explorar
```
- **Segundos:** andar/correr/pular, dirigir (drift, empinar), entrar em qualquer veículo, falar com pedestres, soco/chute.
- **Minutos:** entregas (N), trabalhos (O), perseguição policial, gangues à noite, balcão das lojas.
- **Sessão e entre sessões:** terrenos e construções na nuvem; dinheiro, conquistas e personagem no navegador.

## Controles (PC)
| Tecla | Ação |
|---|---|
| WASD / setas | andar (a pé) · acelerar/virar (no veículo) |
| Shift | correr · Espaço: pular (a pé) / freio de mão (veículo) |
| E / F | entrar e sair do veículo, usar balcão, entrar em casa |
| J / K | soco / chute (J atira com personagem armado) |
| T G H X | conversar, cumprimentar, chamar/dispensar, assustar pedestre |
| B C V | comprar terreno ou casa, construir, negócio |
| N O L | entrega, trabalhos, ir ao meu terreno |
| M P Z Y Q I | mapa/GPS, foto, dançar, som, atalhos, ajuda |
| Mouse arrastar / roda | girar a câmera / zoom (2,5–80 m) |

Celular: metade esquerda da tela = joystick (empurrar até a borda = correr); metade direita gira a câmera; botões contextuais (Entrar, Freio, Buzina, 👊, 🦶, ⤴️).

## Mapa
Retângulo de Matelândia (lat −25,2585 a −25,2212; lon −54,0010 a −53,9610), com muro laranja translúcido na borda. 285 ruas, 6.147 prédios, 268 terrenos à venda (lojas reais viraram terreno), lugares públicos (prefeitura, delegacia, PM, hospitais, escolas, parque), BR-277 em aterro. Satélite Esri carregado em ladrilhos perto do jogador.

## Feature index

| Feature | Status | Scope | Summary | Docs |
|---|---|---|---|---|
| Movimento a pé | implemented | MVP | Andar 4 m/s, correr 10 m/s, pulo ~1 m; colisão por anel de 9 pontos | — |
| Veículos | implemented | MVP | 12 tipos (carros, motos, cavalo mecânico, cavalo, bike); drift, empinar, dano, turbo | — |
| Câmera | implemented | MVP | Órbita atrás do avatar, recua em parede/poste, segue o veículo | — |
| Escolha de personagem | implemented | MVP | Maicon (só admin) + Quaternius + pilotos/moradores Mixamo | — |
| Dia e noite | implemented | MVP | Ciclo de 48 min; postes, janelas, faróis; menos gente de madrugada | — |
| Pedestres e moradores | implemented | MVP | Rotina pelos lugares reais, personas, conversa (IA opcional) | — |
| Trânsito | implemented | MVP | Carros pelas ruas, param para pedestre, buzinam | — |
| Entregas e trabalhos | implemented | MVP | Gari, panfletos, jardineiro, leiturista, app; pagam M$ | — |
| Terrenos e construção | implemented | MVP | Compra sem limite por jogador (desde 17/11), blocos, salvo no Firebase | — |
| Negócios | implemented | MVP | Padaria, mercado, oficina etc. com atendente e clientes; caixa | — |
| Casa própria | implemented | MVP | Qualquer casa à venda; interior com cama (energia) | — |
| Luta e energia | implemented | MVP | Soco/chute com tremida e parada de impacto, energia 100, desmaio → hospital (M$ 150) | — |
| Polícia | implemented | MVP | Estrelas por crime, perseguição, prisão (M$ 500, 15 s) | — |
| Gangues | implemented | MVP | Dois bairros, 19h–5h, barricadas e bar como QG | — |
| Modo online | implemented | MVP | Trystero (WebRTC), salas de 15, chat, posição/golpes | — |
| Mapa, GPS, minimapa | implemented | MVP | Rota pelas ruas, seta até o destino | — |
| Jornal, conquistas, foto | implemented | MVP | 29 conquistas; manchetes dos fatos | — |
| Modo leve | implemented | MVP | Pixel ratio 1,25, sem AA, neblina curta, menos NPCs; resolução adaptativa em todos os modos | — |

## Decisions

| ID | Date | Decision | Alternatives considered | Why | Affects |
|---|---|---|---|---|---|
| D-001 | 2026-11-11 | three.js sem build, por import map | bundler (Vite) | publicar direto no Pages | tudo |
| D-002 | 2026-11-12 | Construções no Firebase Realtime DB com login anônimo | só no navegador; Base44 | todos veem, só o dono mexe | terrenos |
| D-003 | 2026-11-12 | Online P2P com Trystero (relays Nostr) | servidor próprio | sem servidor nem conta | online |
| D-004 | 2026-11-17 | Modo leve automático em tela de toque | só configuração manual | celular fraco travava | render |
| D-005 | 2026-11-17 | Bancos e comércios que viraram terreno ficam terreno | recolocar fachadas reais | lotes já vendidos | mapa |

## Open questions
- **Riscos:** desempenho em celular fraco (medido no painel do PC, à noite: 3.932 → 682 chamadas de desenho e 128 → 62 ms por quadro depois das correções de 13/12; falta medir no celular); conteúdo de crime (tiro em pedestre, balada, gangues) frente ao pilar 4.

## Change log
**0.1 (2026-12-13):** primeiro GDD, descrevendo o jogo como está no commit `33716f0`.
**0.2 (2026-12-13):** 10 correções da auditoria (desempenho, física, câmera, animação, impacto), commits `abe40f0`…`9f27cb9`.
