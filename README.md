# Tela Inicial — versão baixável (etapa 2: arte final portada)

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
  ícones, `app.js` (menu, Jogar, Jogar online, 8 personagens com modificações,
  configurações, joystick/agachar/pular, pílula da sala com
  "conexão direta / direto parcial / conectando direto… / conexão reserva",
  outro personagem deslizando só entre posições reais, sem passar do ponto).
- `client/assets/` — arte final ORIGINAL exportada do jogo atual pelo
  builder do artefato (cópias byte a byte, sha256 em `assets.json`):
  folha de poses única de cada personagem/variante (Gregory
  Preso/Curto/Solto, Jinx, Bartolomeu, Ekko, Miracula; 34 poses),
  mapa da casa em imagem única pré-renderizada (`casa.webp`,
  sala+corredor+cozinha), geometria/colisores em `assets.json` e
  miniaturas de avatar/quadradinhos em `assets/thumbs/`. Ant bug:
  animar é só mover o background-position de um elemento, só o
  personagem selecionado (e quem está na sala) carrega a folha,
  câmera só desliza a imagem do mapa, carregamento real conferindo
  as 34 poses antes de entrar.
- Personagens e modificações: 8 personagens (Gregory, Jinx,
  Bartolomeu, Ekko, Miracula + Valéria, Serena e Dante, nomes
  provisórios dos novos), todos com cabelo, blusa, calça e sapato em
  4 opções cada (a 1ª é a original), com prévia ao selecionar,
  salvamento por personagem no aparelho e outro jogador vendo a
  modificação no online. Gregory ganhou o cabelo Trança e a 4ª opção
  de cada roupa. A arte de cada estilo já vem desenhada numa folha
  base (`scripts/processar-personagens.py` e
  `scripts/processar-casaco-vinho.py`, sem contorno branco); variante
  de cor é aplicada ao carregar, uma vez, só nos pixels da máscara
  daquela peça (`scripts/gerar-mascaras.py`, rosto/pele fora da
  máscara), compondo uma folha única — 2.048 combinações cobertas
  sem camadas no jogo. Casacos vinho/verde do Gregory (4 cabelos,
  Trança incluída) e calça/sapato já aprovados continuam nas
  folhas/sobreposições desenhadas; o Curto + Casaco verde é derivado
  da folha vinho só pelos pixels da máscara do casaco. Máscara v2
  (2026-12-31): direção da pose (frente/lado/costas), limpeza por
  componente, pele/rosto/mão protegidos e barra do casaco longo fora
  da calça/sapato — corrigiu rosto tingido, cabelo voltando à cor
  atrás, peça em pedaços e mancha na barra.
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
