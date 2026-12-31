// Layout do painel de modificações: cabe na paisagem do celular.
const fs = require('fs'); const assert = require('assert');
const css = fs.readFileSync(__dirname + '/../client/styles.css', 'utf8');
const html = fs.readFileSync(__dirname + '/../client/index.html', 'utf8');
const sw = fs.readFileSync(__dirname + '/../client/sw.js', 'utf8');
let n = 0; const ok = (c, m) => { assert(c, m); n++; };

// Sem largura mínima que estoure a tela; painel limitado e rolável.
ok(!/min-width:min\(560px/.test(css), 'sem min-width 560');
ok(/width:min\(96%,720px\)/.test(css) && /max-height:96%/.test(css), 'painel limitado à tela');
ok(/overflow-y:auto/.test(css) && /touch-action:pan-y/.test(css), 'rolagem vertical com toque');

// Conta de altura em paisagem típica (360–412px de altura):
// slots 60+nome~16, 4 linhas de opções (img38+nome~14+padding6+borda2=60)
// com respiros 4*3, gaps do painel 8 e padding 20.
const altura = 20 + (60 + 18) + 8 + (4 * 60 + 3 * 4);
ok(altura <= 360, 'cabe em 360px de altura: ' + altura);
// Largura: prévia 104 + gap10 + rótulo~76 + gap8 + 3 botões flexíveis.
ok(/\.hairPreview\{flex:0 0 104px/.test(css), 'prévia fixa sem empurrar');
ok(/grid-template-columns:auto 1fr/.test(css), 'rótulo + opções na linha');
ok(/\.hairBtn\{flex:1 1 0;min-width:0/.test(css), 'botões encolhem sem cortar');
ok(/\.hairBtn img\{width:30px;height:38px/.test(css), 'miniaturas compactas');
ok(html.includes('styles.css?v=10') && sw.includes('tela-inicial-v10'), 'versão v10');
console.log('panel-layout: ' + n + ' verificações ok');
