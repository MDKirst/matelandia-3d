# E-mails do jogo (avisos)

Quem recebe: só jogador com conta Google que **marcou a caixa** na tela inicial
("Quero receber por e-mail novidades do jogo e recados dos moradores"). Sem a caixa, o e-mail nem vai para o banco.

Como funciona:

1. A caixa grava `avisos/{uid}` = e-mail, 1º nome, `ok`, token de saída `k` e um resumo do jogo
   (amizade com os moradores, último morador com quem conversou, segredos achados, peças do plano, quando jogou).
   O resumo sai do navegador a cada 2 min enquanto a caixa estiver marcada (`js/avisos.js`).
2. Todo e-mail tem o link `sair-avisos.html?u=…&k=…`, que grava `avisosSair/{uid}` = k (a regra só aceita o k certo).
3. A tarefa agendada **avisos-matelandia** (todo dia 18h) roda `node tools/avisos/lista.mjs`, que devolve só quem
   está na vez (não recebeu nas últimas 47 h), escreve o e-mail na voz do morador e manda pelo Gmail do Maicon.
   Depois roda `--marcar uid…`. O estado fica em `tools/avisos/estado.json` (fora do git).

Uma vez só (Maicon):

- Console Firebase → ⚙ Configurações do projeto → Contas de serviço → **Gerar nova chave privada** →
  salvar como `C:\Users\maico\.segredos\matelandia-sa.json` (fora do repositório; nunca commitar).
- Publicar no console (aba Regras) os nós `avisos` e `avisosSair` de `tools/regras-firebase.json`.

Teste sem jogador real: `node tools/avisos/lista.mjs --teste seu@email` (dados inventados).
