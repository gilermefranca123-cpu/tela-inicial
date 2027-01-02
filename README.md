# Tela Inicial — versão baixável (v23: 35 personagens padrão, 34 poses, sem contorno branco)

Servidor de jogo dedicado + pacote instalável (PWA), ao lado do jogo atual
(artefato `tela-inicial-2`, que não foi alterado).

## O que tem aqui

- `server/server.js` — servidor de salas: código de 5 caracteres (aceita colar
  a mensagem inteira), até 5 por sala, apresentação dos aparelhos para conexão
  direta WebRTC com STUN liberado, reserva pelo servidor em conexão permanente
  (WebSocket), heartbeat, sair/reentrar, sala cheia, sala vazia dura 1 hora.
  Também serve o pacote instalável e `/health`.
- `client/` — pacote instalável: `index.html`, `manifest.webmanifest`,
  `sw.js` (atualização simples ao abrir; offline abre a última versão),
  ícones, `app.js` (menu, Jogar, Jogar online, 35 personagens padrão
  sem modificações, configurações, joystick/agachar/pular, pílula da sala com
  "conexão direta / direto parcial / conectando direto… / conexão reserva",
  outro personagem deslizando só entre posições reais, sem passar do ponto).
- `client/assets/` — arte dos personagens v23: uma folha de poses por
  personagem (`<slug>-sheet.webp`, grade 6x6 = 34 poses, célula
  410x380) e uma miniatura por personagem (`thumbs/<slug>.webp`),
  mapa da casa em imagem única pré-renderizada (`casa.webp`,
  sala+corredor+cozinha) e geometria/colisores em `assets.json`.
  Ant bug: animar é só mover o background-position de um elemento,
  só o personagem selecionado (e quem está na sala) carrega a folha,
  as miniaturas dos 35 entram no precache, câmera só desliza a imagem
  do mapa, carregamento real conferindo as 34 poses antes de entrar.
  A arte v19 (63 poses) fica guardada em `artes-v19/`. A v20 voltou ao
  formato da v18 mas montou os novos de células reaproveitadas da folha
  de 63 e continuou bugada; na v21 cada personagem novo tem folha
  própria desenhada pose a pose no molde exato das folhas aprovadas
  dos 8 originais, ancorada na altura/base de cada célula do molde
  (`scripts/processar-v21.py`, brutas/folhas/prévias em `artes-v21/`).
  Musculosos (Bruno, Rafael, Diego, André) menos exagerados e TioBag
  no estilo/câmera dos outros, a pedido do Daniel.
  v22: endereço de toda arte leva `?v=22` (folha, miniatura, mapa,
  geometria) e o carregamento confere a folha 2460x2280. Na v21 a
  folha tinha o mesmo nome da v19 e o aparelho reaproveitou a folha
  velha 9x7 guardada no cache, desenhada como 6x6 (personagem
  duplicada/esticada com cabeças embaixo, foto do Daniel). Ao trocar
  arte numa publicação nova, subir a versão em index, sw, ASSET_V
  (app.js) e styles.css juntos — teste amarra as quatro.
  v23 (relato do Daniel na v22): contorno branco dos novos fora —
  a borda semitransparente guardava a cor do fundo branco; agora
  ela leva a cor da própria figura e sai 1px de franja clara nos
  novos, sem comer cabelo/mãos/pele/roupa clara. Andar de costas
  alternando a perna: 23 dos 27 novos levantavam a mesma perna nas
  células 9 e 11; a 11 recebeu as pernas da 9 espelhadas abaixo da
  barra da roupa e a 12 a passagem da 10 espelhada (isabela,
  gustavo e rex já alternavam; diego só a 12). Configurações
  sem precisar rolar: as 8 opções vão em 2 colunas e cabem
  inteiras na paisagem (deitada ou girada), com botão Fechar no
  painel; a rolagem continua de reserva, filhos do painel não
  encolhem mais no flex e o touch-action:none saiu de html/body
  (jogo e controles mantêm o deles). Arte `?v=23`
  (`scripts/processar-v23.py`, antes/folhas/prévias em `artes-v23/`).
- Personagens (v21): 35 no total, só o visual padrão — as
  modificações de cabelo/blusa/calça/sapato saíram. Gregory, Jinx,
  Bartolomeu, Ekko, Miracula, Valéria, Serena, Dante, Valentina,
  Rafaela, Yasmin, Giovanna, Larissa, Helena, Alice, Sofia, Manuela,
  Clara, Teresa, Aurora, Isabela, Bruno, Rafael, Diego, André,
  Lucas, Pedro, Thiago, Felipe, Gustavo, Enzo, Caio, Rex, TioBag
  e KN (TioBag e KN das fotos do Daniel; nomes dos 25 novos
  provisórios). Seletor com 35 quadradinhos roláveis e nome
  embaixo, avatar com a miniatura do selecionado, personagem salvo
  no aparelho (settings antigos com modificação são ignorados sem
  quebrar e o personagem salvo continua). Animação no formato
  aprovado da v18, ant bug: andando ciclo de 4 frames, agachado
  andando [a,b,c,b], pulo em 3 poses (subir/topo/descer), parado em
  pose única mantendo a direção. No online vai só o personagem (além de
  pose/espelho/pulo do movimento); o servidor valida
  `personagem-1`..`personagem-34` e ignora campos antigos de
  modificação de cliente velho.
- `test/` — testes locais (`npm test`): servidor/online e arte final.
- `Dockerfile` e `render.yaml` — prontos para hospedar.

## Rodar local

```sh
npm install
npm start        # http://localhost:8080
npm test
```

## Hospedagem (passo do Daniel, com guia — sem passar senha pra ninguém)

1. Criar conta num serviço de hospedagem de servidor pequeno
   (ex.: Render, plano gratuito pra começar; depois, se muita gente jogar,
   plano pago barato).
2. Criar um serviço web novo a partir deste projeto
   (`npm ci --omit=dev` para instalar, `npm start` para rodar;
   a porta vem da variável `PORT`, já tratada).
3. O serviço entrega um link `https://…`. Esse é o link do jogo:
   você e seus amigos abrem, instalam na tela inicial
   ("Adicionar à tela inicial" no navegador) e jogam.
4. Um cria a sala em "Jogar online", passa o código; o outro entra com o
   código (pode colar a mensagem inteira). A pílula mostra se foi
   "conexão direta" ou "conexão reserva".

Observações honestas: no plano gratuito alguns serviços "dormem" sem uso e a
primeira abertura demora um pouco; WebSocket e HTTPS precisam estar liberados
(no Render já vêm). TURN (reserva para rede que bloqueia tudo) não está
incluído nesta etapa; a reserva é o relay WebSocket do próprio servidor.

## O que falta (próximas etapas)

1. Hospedar (passo acima) e testar nos aparelhos do Daniel:
   dois aparelhos, redes diferentes, pílula em "conexão direta",
   andar/agachar/pular, trocar de app no meio.
2. Só depois decidir se a versão baixável vira a principal.
   O jogo atual continua como está, com backup diário.
