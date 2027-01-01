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
- `client/assets/` — arte dos personagens aprovada pelo Daniel,
  personagem por personagem, nas folhas de contato das 16 combinações
  cabelo x blusa (`artes-aprovacao/<personagem>/`, integradas por
  `scripts/integrar-artes-aprovadas.py`): 128 folhas de poses desenhadas
  prontas (8 personagens x 4 cabelos x 4 blusas, 34 poses cada,
  sha256 em `assets.json`), mapa da casa em imagem única
  pré-renderizada (`casa.webp`, sala+corredor+cozinha),
  geometria/colisores em `assets.json`, miniaturas das 128 combinações
  em `assets/thumbs/` e máscaras de calça/sapato em `assets/masks/`.
  Ant bug: animar é só mover o background-position de um elemento, só
  o personagem selecionado (e quem está na sala) carrega a folha,
  câmera só desliza a imagem do mapa, carregamento real conferindo
  as 34 poses antes de entrar.
- Personagens e modificações: 8 personagens (Gregory, Jinx,
  Bartolomeu, Ekko, Miracula + Valéria, Serena e Dante, nomes
  provisórios dos novos), todos com cabelo, blusa, calça e sapato em
  4 opções cada (a 1ª é a original), com prévia ao selecionar,
  salvamento por personagem no aparelho e outro jogador vendo a
  modificação no online. Cabelo x blusa são as folhas desenhadas
  aprovadas — nenhuma sai por máscara/repintura, que tingia rosto e
  cabelo. Calça/sapato seguem o caminho atual: cor aplicada ao
  carregar, uma vez, só nos pixels da máscara daquela peça naquela
  folha (`scripts/gerar-mascaras.py`: direção da pose, componente,
  pele/rosto/cabelo protegidos, barra do casaco longo fora da calça),
  compondo uma folha única — 2.048 combinações cobertas sem camadas
  no jogo.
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
