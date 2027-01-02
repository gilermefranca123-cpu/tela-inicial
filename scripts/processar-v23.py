#!/usr/bin/env python3
"""v23: contorno branco fora + andar de costas alternando + rolagem.

Daniel na v22: "ainda os novos personagens estão com contorno branco
e alguns personagens estão com a animação andar pra trás bugadas as
pernas não mexem direito" + aba de configurações sem rolar.

Causa do contorno: os pixels semitransparentes da borda das folhas
novas guardam a cor do fundo branco (média ~210 nos novos contra
~55 nos 8 originais). Em fundo escuro isso vira franja branca
pontilhada em volta da figura. Correção sem redesenhar: a cor da
borda semitransparente passa a ser a cor opaca mais próxima da
própria figura (cabelo claro continua claro, pele continua pele,
roupa clara continua clara) e o alfa da franja é apertado um pouco.
Transparente longe da figura fica preto, para a redução no aparelho
não misturar branco na borda.

Causa das pernas: nas folhas novas as células 9 e 11 do andar de
costas levantam a MESMA perna (10 e 12 parados/passagem), então a
perna nunca alterna. Correção no molde dos 8: a célula 11 mantém
tronco/cabelo/roupa dela e recebe as pernas da célula 9 espelhadas
abaixo da barra da roupa (costura com transição suave), e a 12
recebe a passagem da 10 espelhada. Quem já alternava fica como
está. Ant bug mantido: folha única 6x6/34 poses, só o selecionado
carrega, mapa imagem única, arte versionada ?v=23.

Uso:
  processar-v23.py            # client/assets -> artes-v23/folhas+previas
  processar-v23.py --integrar # artes-v23/folhas -> client/assets
"""
import hashlib, json, shutil, sys
from pathlib import Path
import numpy as np
from PIL import Image, ImageDraw
from scipy import ndimage

ROOT = Path(__file__).resolve().parent.parent
ASSETS = ROOT / 'client' / 'assets'
V23 = ROOT / 'artes-v23'
CW, CH = 410, 380
SLUGS = ['gregory', 'jinx', 'bartolomeu', 'ekko', 'miracula', 'valeria',
         'serena', 'dante', 'valentina', 'rafaela', 'yasmin', 'giovanna',
         'larissa', 'helena', 'alice', 'sofia', 'manuela', 'clara',
         'teresa', 'aurora', 'isabela', 'bruno', 'rafael', 'diego',
         'andre', 'lucas', 'pedro', 'thiago', 'felipe', 'gustavo',
         'enzo', 'caio', 'rex', 'tiobag', 'kn']

# Andar de costas (células 9,10,11,12), auditoria visual célula a
# célula dos 27 novos + conferência dos 8 (que já alternam e ficam).
# 'espelho11': pernas da 11 = espelho das pernas da 9, e pernas da
#   12 = espelho da passagem da 10. Valor = altura da costura como
#   fração da figura (abaixo das mãos/barra da roupa).
# 'espelho11+s12': idem, e a 12 recebe o espelho da passagem da 10
#   (a 12 repetia a 10 ou estava aberta demais). 's12': só a 12.
# 'estreitar': 10/12 em pé de pernas abertas demais; estreitar as
#   pernas dessas células em vez de espelhar a passagem.
# Quem não está aqui já alternava (isabela, gustavo, rex de quatro
# patas) e fica como está. Auditoria: 23 dos 27 levantavam a mesma
# perna nas células 9 e 11.
PERNAS = {
    # M11 mantendo 10/12 (passagem/parado simétrico já serve)
    'valentina': ('espelho11', 0.57), 'yasmin': ('espelho11', 0.85),
    'larissa': ('espelho11', 0.54), 'manuela': ('espelho11', 0.58),
    'clara': ('espelho11', 0.76), 'teresa': ('espelho11', 0.83),
    'aurora': ('espelho11', 0.59), 'thiago': ('espelho11', 0.72),
    'enzo': ('espelho11', 0.58),
    # M11 + pernas da 12 = espelho da passagem da 10
    'rafaela': ('espelho11+s12', 0.58), 'helena': ('espelho11+s12', 0.71),
    'alice': ('espelho11+s12', 0.58), 'sofia': ('espelho11+s12', 0.58),
    'bruno': ('espelho11+s12', 0.58), 'rafael': ('espelho11+s12', 0.58),
    'andre': ('espelho11+s12', 0.58), 'lucas': ('espelho11+s12', 0.58),
    'pedro': ('espelho11+s12', 0.58), 'felipe': ('espelho11+s12', 0.58),
    'tiobag': ('espelho11+s12', 0.68), 'kn': ('espelho11+s12', 0.58),
    # M11 + estreitar 10/12 abertas demais
    'giovanna': ('espelho11+estreitar', 0.59),
    'caio': ('espelho11+estreitar', 0.58),
    # 9/11 já alternam; só a 12 repetia a 10
    'diego': ('s12', 0.58),
    # isabela, gustavo e rex já alternam: mantidos
}


def cell_of(sheet, i):
    return sheet.crop(((i % 6) * CW, (i // 6) * CH,
                       (i % 6 + 1) * CW, (i // 6 + 1) * CH))


def put_cell(sheet, i, cell):
    sheet.paste(cell, ((i % 6) * CW, (i // 6) * CH))


def mirror_legs(dst, src, frac):
    """dst mantém a parte de cima; abaixo da costura entram as
    pernas de src espelhadas no eixo da figura, base alinhada."""
    d = np.array(dst).astype(np.float32)
    s = np.array(src).astype(np.float32)
    bb = dst.getchannel('A').getbbox()
    bs = src.getchannel('A').getbbox()
    cx = int(((bb[0] + bb[2]) / 2 + (bs[0] + bs[2]) / 2) / 2)
    seam = int(bb[1] + frac * (bb[3] - bb[1]))
    mir = np.zeros_like(s)
    xs = np.arange(CW)
    mx = 2 * cx - xs
    ok = (mx >= 0) & (mx < CW)
    mir[:, ok] = s[:, mx[ok]]
    dy = bb[3] - bs[3]
    if dy > 0:
        mir = np.vstack([np.zeros((dy, CW, 4), np.float32), mir[:-dy]])
    elif dy < 0:
        mir = np.vstack([mir[-dy:], np.zeros((-dy, CW, 4), np.float32)])
    out = d.copy()
    feather = 14
    for y in range(max(0, seam - feather), CH):
        t = 1.0 if y >= seam + feather else (y - (seam - feather)) / (2 * feather)
        dp, mp = d[y].copy(), mir[y].copy()
        dp[:, :3] *= dp[:, 3:4] / 255
        mp[:, :3] *= mp[:, 3:4] / 255
        blend = dp * (1 - t) + mp * t
        a = blend[:, 3:4]
        rgb = np.where(a > 1, blend[:, :3] * 255 / np.maximum(a, 1), 0)
        out[y] = np.hstack([np.clip(rgb, 0, 255), a])
    return Image.fromarray(out.astype(np.uint8), 'RGBA')


def narrow_legs(cell, frac, k=0.58):
    """Estreita as pernas abaixo da costura em torno do eixo."""
    bb = cell.getchannel('A').getbbox()
    seam = int(bb[1] + frac * (bb[3] - bb[1]))
    cx = (bb[0] + bb[2]) / 2
    lower = cell.crop((0, seam, CW, CH))
    w = max(1, round(CW * k))
    lower = lower.resize((w, CH - seam), Image.LANCZOS)
    out = cell.copy()
    out.paste(Image.new('RGBA', (CW, CH - seam), (0, 0, 0, 0)), (0, seam))
    out.alpha_composite(lower, (round(cx - w / 2), seam))
    return out


def defringe(im, forte=False):
    """Tira o contorno branco sem comer cabelo/mãos/pele/roupa clara.

    Pixel semitransparente perto da figura recebe a cor opaca mais
    próxima da própria figura; transparente longe fica preto; o
    alfa da franja é apertado. Nos novos (forte), antes disso sai
    1px de borda clara dessaturada — a franja opaca que sobrava —
    conferido ampliado: cabelo, mãos e roupa clara inteiros."""
    a = np.array(im.convert('RGBA')).astype(np.float32)
    if forte:
        alpha0, rgb0 = a[:, :, 3], a[:, :, :3]
        op = alpha0 > 20
        edge = np.zeros_like(op)
        edge[1:, :] |= op[1:, :] & ~op[:-1, :]
        edge[:-1, :] |= op[:-1, :] & ~op[1:, :]
        edge[:, 1:] |= op[:, 1:] & ~op[:, :-1]
        edge[:, :-1] |= op[:, :-1] & ~op[:, 1:]
        lum = rgb0.mean(2)
        sat = rgb0.max(2) - rgb0.min(2)
        a[edge & (lum > 175) & (sat < 85), 3] = 0
    alpha, rgb = a[:, :, 3], a[:, :, :3].copy()
    opaque = alpha >= 245
    dist, idx = ndimage.distance_transform_edt(~opaque, return_indices=True)
    near = rgb[idx[0], idx[1]]
    m = (alpha < 245) & (dist <= 8)
    rgb[m] = near[m]
    rgb[dist > 8] = 0
    alpha = np.clip((alpha - (35 if forte else 25)) / (220 if forte else 230), 0, 1) * 255
    return Image.fromarray(
        np.dstack([rgb, alpha]).astype(np.uint8), 'RGBA')


def fringe_score(im):
    """Pixels de borda claros e dessaturados (contorno branco)."""
    a = np.array(im.convert('RGBA')).astype(int)
    alpha, rgb = a[:, :, 3], a[:, :, :3]
    op = alpha > 20
    edge = np.zeros_like(op)
    edge[1:, :] |= op[1:, :] & ~op[:-1, :]
    edge[:-1, :] |= op[:-1, :] & ~op[1:, :]
    edge[:, 1:] |= op[:, 1:] & ~op[:, :-1]
    edge[:, :-1] |= op[:, :-1] & ~op[:, 1:]
    lum = rgb.mean(2)
    sat = rgb.max(2) - rgb.min(2)
    return int((edge & (lum > 210) & (sat < 60)).sum())


def preview(sheet, dest):
    bg = Image.new('RGBA', sheet.size, (32, 32, 44, 255))
    bg.alpha_composite(sheet)
    d = ImageDraw.Draw(bg)
    for i in range(36):
        d.text(((i % 6) * CW + 6, (i // 6) * CH + 4), str(i),
               fill=(255, 255, 0, 255))
    bg.convert('RGB').save(dest)


def save_webp(im, dest):
    im.save(dest, 'WEBP', quality=92, alpha_quality=100,
            method=6, exact=True)


def process(slug):
    src = ASSETS / f'{slug}-sheet.webp'
    sheet = Image.open(src).convert('RGBA')
    antes = fringe_score(sheet)
    if slug in PERNAS:
        modo, frac = PERNAS[slug]
        c9, c10, c11, c12 = (cell_of(sheet, i) for i in (9, 10, 11, 12))
        if modo.startswith('espelho11'):
            put_cell(sheet, 11, mirror_legs(c11, c9, frac))
        if 'estreitar' in modo:
            put_cell(sheet, 10, narrow_legs(c10, frac))
            put_cell(sheet, 12, narrow_legs(c12, frac))
        elif 's12' in modo:
            put_cell(sheet, 12, mirror_legs(c12, c10, frac))
    sheet = defringe(sheet, forte=slug not in SLUGS[:8])
    thumb = defringe(Image.open(ASSETS / 'thumbs' / f'{slug}.webp'),
                     forte=slug not in SLUGS[:8])
    (V23 / 'folhas').mkdir(parents=True, exist_ok=True)
    (V23 / 'previas').mkdir(parents=True, exist_ok=True)
    save_webp(sheet, V23 / 'folhas' / f'{slug}-sheet.webp')
    save_webp(thumb, V23 / 'folhas' / f'{slug}-thumb.webp')
    preview(sheet, V23 / 'previas' / f'{slug}.png')
    # conferência depois da gravação (webp pode reintroduzir franja)
    relida = Image.open(V23 / 'folhas' / f'{slug}-sheet.webp')
    print(f'{slug}: contorno {antes} -> {fringe_score(relida)}'
          f' pernas={PERNAS.get(slug, "mantidas")}')
    return True


def integrate():
    entries = []
    for n, slug in enumerate(SLUGS, 1):
        dest = ASSETS / f'{slug}-sheet.webp'
        shutil.copyfile(V23 / 'folhas' / f'{slug}-sheet.webp', dest)
        shutil.copyfile(V23 / 'folhas' / f'{slug}-thumb.webp',
                        ASSETS / 'thumbs' / f'{slug}.webp')
        data = dest.read_bytes()
        entries.append({
            'personagemId': f'personagem-{n}', 'personagem': slug,
            'arquivo': dest.name, 'bytes': len(data),
            'sha256': hashlib.sha256(data).hexdigest()})
        print(n, slug, len(data))
    casa = ASSETS / 'casa.webp'
    old = json.loads((ASSETS / 'assets.json').read_text())
    meta = {
        'versao': 6,
        'descricao': ('Arte do jogo Tela Inicial (versão baixável) v23: '
                      '35 personagens padrão sem modificações, uma folha '
                      '6x6 de 34 poses por personagem no molde exato das '
                      'folhas aprovadas dos 8 originais (v18, ant bug), '
                      'sem contorno branco (borda semitransparente com a '
                      'cor da própria figura) e andar de costas com as '
                      'pernas alternando; mapa da casa em imagem única e '
                      'geometria exata.'),
        'folhasDePoses': entries,
        'poses': 34,
        'mapa': {**old.get('mapa', {}),
                 'arquivo': 'casa.webp', 'bytes': casa.stat().st_size,
                 'sha256': hashlib.sha256(casa.read_bytes()).hexdigest()},
        'folha': {'colunas': 6, 'linhas': 6, 'poses': 34,
                  'celulaLargura': CW, 'celulaAltura': CH,
                  'largura': 6 * CW, 'altura': 6 * CH},
    }
    (ASSETS / 'assets.json').write_text(
        json.dumps(meta, ensure_ascii=False, indent=1))
    print('assets.json v23 ok', len(entries))


if __name__ == '__main__':
    if sys.argv[1:] == ['--integrar']:
        integrate()
    else:
        slugs = sys.argv[1:] or SLUGS
        ok = [process(s) for s in slugs]
        sys.exit(0 if all(ok) else 1)
