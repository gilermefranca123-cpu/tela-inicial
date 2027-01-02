// Layout do seletor de personagem v21: grade de 35 quadradinhos
// rolável dentro do painel, na paisagem do celular.
const fs = require('fs'); const assert = require('assert');
const css = fs.readFileSync(__dirname + '/../client/styles.css', 'utf8');
const html = fs.readFileSync(__dirname + '/../client/index.html', 'utf8');
const sw = fs.readFileSync(__dirname + '/../client/sw.js', 'utf8');
let n = 0; const ok = (c, m) => { assert(c, m); n++; };

// Sem largura mínima que estoure a tela; painel limitado e rolável.
ok(!/min-width:min\(560px/.test(css), 'sem min-width 560');
ok(/width:min\(96%,720px\)/.test(css) && /max-height:96%/.test(css), 'painel limitado à tela');
ok(/overflow-y:auto/.test(css) && /touch-action:pan-y/.test(css), 'rolagem vertical com toque');

// Grade dos 35: colunas automáticas, quadradinho com nome embaixo,
// miniatura sem bloquear o toque/rolagem.
ok(/\.slots\{display:grid;grid-template-columns:repeat\(auto-fill,minmax\(62px,1fr\)\)/.test(css),
  'grade automática de quadradinhos');
ok(/\.slot\{display:flex;flex-direction:column/.test(css), 'nome embaixo do quadradinho');
ok(/\.slot \.box\{width:50px;height:62px/.test(css), 'quadradinho compacto');
ok(/\.slot \.box img\{[^}]*pointer-events:none/.test(css), 'miniatura sem bloquear o toque');
ok(/\.slot\.sel \.box\{border-color:#4a90e2\}/.test(css), 'selecionado destacado');

// Conta de largura em paisagem típica: painel de até 720px (96% de
// 800 = 768, teto 720), padding 24 => 696 úteis; colunas de no
// mínimo 62px + respiro 6 => 10 colunas, 35 personagens em 4 linhas,
// o resto rola dentro do painel (max-height 96%).
const colunas = Math.floor((696 + 6) / (62 + 6));
ok(colunas >= 8, 'colunas na paisagem: ' + colunas);
ok(Math.ceil(35 / colunas) <= 5, 'linhas com rolagem: ' + Math.ceil(35 / colunas));

// v23 (bug do Daniel): configurações não rolava. Causas: filhos do
// painel flex encolhiam para caber (nada para rolar) e o
// touch-action:none de html/body matava o pan-y do painel.
ok(/#settingsPanel>\*\{flex:0 0 auto\}/.test(css.replace(/\s/g, '')) ||
   css.includes('#charPanel>*,#onlinePanel>*,#settingsPanel>*{flex:0 0 auto}'),
  'filhos do painel não encolhem: sobra conteúdo para rolar');
ok(!/html,body\{[^}]*touch-action:none/.test(css),
  'html/body sem touch-action:none (não mata a rolagem do painel)');
ok(/#game\{[^}]*touch-action:none/.test(css), 'jogo continua sem rolar');
ok(css.includes('#settingsPanel label,#settingsPanel input,#settingsPanel button'),
  'rolagem começando sobre slider/botão das configurações');
ok(/justify-content:flex-start/.test(css), 'painel começa do topo ao rolar');
ok(/#settingsPanel\{display:grid;grid-template-columns:1fr 1fr/.test(css),
  'configurações em 2 colunas: tudo visível sem rolar');
const app = require('fs').readFileSync(__dirname + '/../client/app.js', 'utf8');
ok(html.includes('id="settingsClose"') && app.includes("$('settingsClose').onclick"),
  'botão Fechar dentro das configurações');

// Sem o painel de modificações da versão anterior.
ok(!css.includes('.hairBox') && !css.includes('.hairBtn'), 'sem prévia de modificação');
ok(html.includes('styles.css?v=23') && html.includes('app.js?v=23')
  && sw.includes('tela-inicial-v23'), 'versão v23');
console.log('panel-layout: ' + n + ' verificações ok');
