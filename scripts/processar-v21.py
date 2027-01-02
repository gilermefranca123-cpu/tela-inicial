#!/usr/bin/env python3
"""v21: folhas novas regeneradas no molde exato da v18 (8 personagens).

Daniel: animações igual à antiga versão de 8 personagens. A v20 montou
os novos reaproveitando células da folha de 63 poses (espelhos, pose
parada no meio do ciclo, alturas desencontradas) e continuou bugado.
Na v21 cada personagem novo tem folha própria desenhada pose a pose no
mesmo molde das folhas aprovadas dos 8 (6x6, 34 poses, célula 410x380),
e este script ancora cada pose na altura/base/centro da célula
correspondente da folha aprovada do Gregory — mesmo tamanho, mesma
base no chão, sem pulo de escala entre frames. Ant bug: folha única,
só o selecionado carrega, mapa imagem única.

Uso:
  processar-v21.py <slug> [...]   # artes-v21/brutas/<slug>-bruta.* -> folhas/
  processar-v21.py --integrar     # folhas/ -> client/assets + assets.json
"""
import hashlib, json, shutil, sys
from collections import deque
from pathlib import Path
from PIL import Image, ImageDraw

ROOT = Path(__file__).resolve().parent.parent
ASSETS = ROOT / 'client' / 'assets'
V21 = ROOT / 'artes-v21'
CW, CH = 410, 380
SLUGS = ['gregory', 'jinx', 'bartolomeu', 'ekko', 'miracula', 'valeria',
         'serena', 'dante', 'valentina', 'rafaela', 'yasmin', 'giovanna',
         'larissa', 'helena', 'alice', 'sofia', 'manuela', 'clara',
         'teresa', 'aurora', 'isabela', 'bruno', 'rafael', 'diego',
         'andre', 'lucas', 'pedro', 'thiago', 'felipe', 'gustavo',
         'enzo', 'caio', 'rex', 'tiobag', 'kn']
NOVOS = SLUGS[8:]


def mold_bboxes(slug='gregory'):
    im = Image.open(ASSETS / f'{slug}-sheet.webp').convert('RGBA')
    out = []
    for i in range(34):
        c = im.crop(((i % 6) * CW, (i // 6) * CH,
                     (i % 6 + 1) * CW, (i // 6 + 1) * CH))
        out.append(c.getchannel('A').getbbox())
    return out


def remove_white_bg(im):
    """Flood fill do fundo claro a partir das bordas + defringe mínimo.

    Só apaga pixel quase branco conectado à borda; cabelo claro, boné
    bege e pele não são tocados (defringe só acima de 242)."""
    im = im.convert('RGBA')
    w, h = im.size
    px = im.load()
    seen = bytearray(w * h)
    q = deque()
    for x in range(w):
        q.append((x, 0)); q.append((x, h - 1))
    for y in range(h):
        q.append((0, y)); q.append((w - 1, y))
    while q:
        x, y = q.popleft()
        if x < 0 or y < 0 or x >= w or y >= h or seen[y * w + x]:
            continue
        r, g, b, a = px[x, y]
        if r < 238 or g < 238 or b < 238:
            continue
        seen[y * w + x] = 1
        px[x, y] = (r, g, b, 0)
        q.extend(((x + 1, y), (x - 1, y), (x, y + 1), (x, y - 1)))
    for y in range(h):
        for x in range(w):
            r, g, b, a = px[x, y]
            if a and r > 242 and g > 242 and b > 242:
                px[x, y] = (r, g, b, 0)
    return im


def largest_component(cell):
    """Mantém só o maior componente opaco (tira respingo de célula vizinha)."""
    w, h = cell.size
    alpha = cell.getchannel('A')
    px = alpha.load()
    seen = bytearray(w * h)
    best = []
    for sy in range(h):
        for sx in range(w):
            if px[sx, sy] < 40 or seen[sy * w + sx]:
                continue
            comp = []
            q = deque([(sx, sy)])
            seen[sy * w + sx] = 1
            while q:
                x, y = q.popleft()
                comp.append((x, y))
                for nx, ny in ((x+1, y), (x-1, y), (x, y+1), (x, y-1)):
                    if 0 <= nx < w and 0 <= ny < h and not seen[ny*w+nx] \
                            and px[nx, ny] >= 40:
                        seen[ny * w + nx] = 1
                        q.append((nx, ny))
            if len(comp) > len(best):
                best = comp
    if not best:
        return cell
    keep = set(best)
    out = Image.new('RGBA', (w, h), (0, 0, 0, 0))
    src, dst = cell.load(), out.load()
    for x, y in best:
        dst[x, y] = src[x, y]
    return out


def anchor(cell, mold_bb):
    """Figura na altura/base/centro da célula molde (Gregory v18)."""
    bb = cell.getchannel('A').getbbox()
    if not bb or not mold_bb:
        return cell
    fig = cell.crop(bb)
    target_h = mold_bb[3] - mold_bb[1]
    k = target_h / fig.height
    if fig.width * k > CW - 6:
        k = (CW - 6) / fig.width
    fig = fig.resize((max(1, round(fig.width * k)),
                      max(1, round(fig.height * k))), Image.LANCZOS)
    cx = (mold_bb[0] + mold_bb[2]) // 2
    out = Image.new('RGBA', (CW, CH), (0, 0, 0, 0))
    out.alpha_composite(fig, (cx - fig.width // 2, mold_bb[3] - fig.height))
    return out


def thumb_from_sheet(sheet):
    cell = sheet.crop((0, 0, CW, CH))
    bb = cell.getchannel('A').getbbox()
    fig = cell.crop(bb)
    k = min(140 / fig.width, 182 / fig.height)
    fig = fig.resize((round(fig.width * k), round(fig.height * k)),
                     Image.LANCZOS)
    out = Image.new('RGBA', (150, 190), (0, 0, 0, 0))
    out.alpha_composite(fig, ((150 - fig.width) // 2, 190 - 4 - fig.height))
    return out


def preview(sheet, dest):
    bg = Image.new('RGBA', sheet.size, (38, 38, 52, 255))
    bg.alpha_composite(sheet)
    d = ImageDraw.Draw(bg)
    for i in range(36):
        d.text(((i % 6) * CW + 6, (i // 6) * CH + 4), str(i),
               fill=(255, 255, 0, 255))
    bg.convert('RGB').save(dest)


def process(slug):
    raw = None
    for ext in ('webp', 'png', 'jpg', 'jpeg'):
        p = V21 / 'brutas' / f'{slug}-bruta.{ext}'
        if p.exists():
            raw = p
            break
    if raw is None:
        print(slug, 'SEM BRUTA')
        return False
    im = remove_white_bg(Image.open(raw))
    w, h = im.size
    mold = mold_bboxes('rex' if slug == 'rex' else 'gregory')
    sheet = Image.new('RGBA', (6 * CW, 6 * CH), (0, 0, 0, 0))
    heights = []
    for i in range(34):
        cell = im.crop(((i % 6) * w // 6, (i // 6) * h // 6,
                        (i % 6 + 1) * w // 6, (i // 6 + 1) * h // 6))
        cell = cell.resize((CW, CH), Image.LANCZOS)
        cell = largest_component(cell)
        cell = anchor(cell, mold[i])
        sheet.alpha_composite(cell, ((i % 6) * CW, (i // 6) * CH))
        bb = cell.getchannel('A').getbbox()
        heights.append(bb[3] - bb[1] if bb else 0)
    (V21 / 'folhas').mkdir(parents=True, exist_ok=True)
    (V21 / 'previas').mkdir(parents=True, exist_ok=True)
    sheet.save(V21 / 'folhas' / f'{slug}-sheet.webp',
               'WEBP', quality=92, method=6)
    thumb_from_sheet(sheet).save(V21 / 'folhas' / f'{slug}-thumb.webp',
                                 'WEBP', quality=92, method=6)
    preview(sheet, V21 / 'previas' / f'{slug}.png')
    empty = [i for i, hh in enumerate(heights) if hh == 0]
    print(slug, 'ok alturas', heights, 'vazias', empty)
    return not empty


def integrate():
    entries = []
    for n, slug in enumerate(SLUGS, 1):
        dest = ASSETS / f'{slug}-sheet.webp'
        if slug in NOVOS:
            shutil.copyfile(V21 / 'folhas' / f'{slug}-sheet.webp', dest)
            shutil.copyfile(V21 / 'folhas' / f'{slug}-thumb.webp',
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
        'versao': 5,
        'descricao': ('Arte do jogo Tela Inicial (versão baixável) v21: '
                      '35 personagens padrão sem modificações, uma folha '
                      '6x6 de 34 poses por personagem no molde exato das '
                      'folhas aprovadas dos 8 originais (v18, ant bug), '
                      'mapa da casa em imagem única e geometria exata.'),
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
    print('assets.json v21 ok', len(entries))


if __name__ == '__main__':
    if sys.argv[1:] == ['--integrar']:
        integrate()
    else:
        ok = [process(s) for s in sys.argv[1:]]
        sys.exit(0 if all(ok) else 1)
