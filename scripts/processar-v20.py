#!/usr/bin/env python3
"""v20: volta ao formato de animação aprovado na v18 (folha 6x6, 34 poses).

Causa do bug da v19: 63 poses geradas com frames repetidos/sem alternância
de pernas, trocando a cada ~0,087s — tremia/deslizava, diferente do ciclo
de 4 frames da v18. Correção (ant bug, folha única):
- 8 originais: folha padrão aprovada da v18, byte a byte.
- 25 novos: melhores células da folha 63 montadas nas 34 poses da v18,
  com espelho assado na folha para alternar a perna (frente/costas) e
  pose de passagem no andar de lado onde a folha só tinha passada aberta.
- TioBag (34º, da foto): folha gerada 6x6 processada igual.
"""
import hashlib, json, shutil
from collections import deque
from pathlib import Path
from PIL import Image, ImageOps

ROOT = Path(__file__).resolve().parent.parent
ASSETS = ROOT / 'client' / 'assets'
CW, CH = 410, 380
ORIGINAIS = ['gregory', 'jinx', 'bartolomeu', 'ekko', 'miracula',
             'valeria', 'serena', 'dante']
NOVOS = ['valentina', 'rafaela', 'yasmin', 'giovanna', 'larissa', 'helena',
         'alice', 'sofia', 'manuela', 'clara', 'teresa', 'aurora', 'isabela',
         'bruno', 'rafael', 'diego', 'andre', 'lucas', 'pedro', 'thiago',
         'felipe', 'gustavo', 'enzo', 'caio', 'rex']
# andar de lado já alterna passagem/passada nestes: manter candidatas
LADO_OK = {'helena', 'alice', 'sofia', 'manuela', 'lucas', 'pedro', 'felipe'}
# trocas da auditoria visual célula a célula (índice na folha 63)
TROCAS = {
    'valentina': {'jumpS': [43, 44, 52]},
    'rafaela': {'jumpS': [43, 44, 52], 'walkS3': 25},
    'yasmin': {'jumpS': [43, 44, 52], 'crouchB': [54, 55, 56], 'walkS3': 25},
    'larissa': {'jumpS': [43, 51, 52]},
    'helena': {'jumpS': [43, 44, 52], 'crouchS': [45, 48, 49]},
    'alice': {'jumpS': [43, 51, 52], 'jumpB': [53, 60, 62],
              'crouchS': [45, 48, 49], 'crouchF': [36, 38, 41],
              'crouchIdleB': 54},
    'sofia': {'jumpS': [43, 44, 52], 'crouchS': [45, 48, 49],
              'crouchIdleB': 54},
    'manuela': {'jumpS': [43, 44, 52], 'crouchS': [45, 48, 49]},
    'teresa': {'jumpS': [43, 52, 51], 'walkB2': 34},
    'bruno': {'jumpF': [17, 42, 35], 'jumpB': [53, 62, 61]},
    'rafael': {'jumpF': [17, 42, 35], 'jumpB': [53, 62, 61]},
    'diego': {'jumpF': [17, 42, 35], 'jumpB': [53, 62, 61]},
    'andre': {'jumpF': [17, 42, 35], 'jumpB': [53, 62, 61]},
    'caio': {'jumpF': [17, 26, 42]},
    'rex': {'idleF': 1},
    'thiago': {'walkF': [9, 11, 14, 15]},
}


def cells63(slug):
    im = Image.open(ROOT / 'artes-v19' / f'{slug}-sheet.webp').convert('RGBA')
    return [im.crop(((i % 9) * CW, (i // 9) * CH,
                     (i % 9 + 1) * CW, (i // 9 + 1) * CH)) for i in range(63)]


def scale_to_height(cell, target):
    """Escala a figura da célula para a altura alvo, pé no chão, centro x."""
    bb = cell.getchannel('A').getbbox()
    if not bb:
        return cell
    h = bb[3] - bb[1]
    if abs(h - target) <= 12:
        return cell
    fig = cell.crop(bb)
    k = target / h
    fig = fig.resize((max(1, round(fig.width * k)), target), Image.LANCZOS)
    if fig.width > CW - 8:
        k2 = (CW - 8) / fig.width
        fig = fig.resize((CW - 8, round(fig.height * k2)), Image.LANCZOS)
    out = Image.new('RGBA', (CW, CH), (0, 0, 0, 0))
    out.alpha_composite(fig, ((CW - fig.width) // 2, CH - 4 - fig.height))
    return out


def compose_new(slug):
    c = cells63(slug)
    t = TROCAS.get(slug, {})
    mir = ImageOps.mirror
    walkF = [c[i] for i in t.get('walkF', [9, 11, 13, 15])]
    if 'walkF' not in t:  # alterna a perna com espelho assado
        walkF = [c[9], c[0], mir(c[9]), c[0]]
    if slug in LADO_OK:
        walkS = [c[18], c[20], c[22], c[24]]
    elif slug == 'rex':
        walkS = [c[18], c[20], c[22], c[24]]
    else:  # passada aberta + passagem (parado de lado) = ciclo de andar
        walkS = [c[18], c[2], c[t.get('walkS3', 20)], c[2]]
    walkB = [c[27], c[4], mir(c[27]), c[4]]
    if 'walkB2' in t:
        walkB[2] = c[t['walkB2']]
    crouchF = [c[i] for i in t.get('crouchF', [36, 38, 40])]
    crouchF = [crouchF[0], crouchF[1], mir(crouchF[0])]
    crouchS = [c[i] for i in t.get('crouchS', [45, 47, 49])]
    crouchB = [c[i] for i in t.get('crouchB', [54, 56, 58])]
    crouchB = [crouchB[0], crouchB[1], mir(crouchB[0])]
    poses = [None] * 34
    poses[0] = c[t.get('idleF', 0)]
    poses[1:5] = walkF
    poses[5:9] = walkS
    poses[9:13] = walkB
    poses[13] = c[6]
    poses[14:17] = crouchF
    poses[17] = c[7]
    poses[18:21] = crouchS
    poses[21] = c[t.get('crouchIdleB', 8)]
    poses[22:25] = crouchB
    poses[25:28] = [c[i] for i in t.get('jumpF', [17, 26, 35])]
    poses[28:31] = [c[i] for i in t.get('jumpS', [43, 44, 51])]
    poses[31:34] = [c[i] for i in t.get('jumpB', [53, 60, 61])]
    # agachado ereto demais (quase em pé) volta à altura da v18 (~270)
    for i in list(range(13, 25)):
        bb = poses[i].getchannel('A').getbbox()
        if bb and bb[3] - bb[1] > 300:
            poses[i] = scale_to_height(poses[i], 278)
    return poses


def sheet_from_poses(poses):
    out = Image.new('RGBA', (6 * CW, 6 * CH), (0, 0, 0, 0))
    for i, p in enumerate(poses):
        out.alpha_composite(p, ((i % 6) * CW, (i // 6) * CH))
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


def remove_white_bg(im):
    """Flood fill do fundo branco a partir das bordas + defringe leve."""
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
        if r < 235 or g < 235 or b < 235:
            continue
        seen[y * w + x] = 1
        px[x, y] = (r, g, b, 0)
        q.extend(((x + 1, y), (x - 1, y), (x, y + 1), (x, y - 1)))
    # defringe: pixel claro encostado em transparente perde o halo branco
    alpha = im.getchannel('A')
    for y in range(h):
        for x in range(w):
            r, g, b, a = px[x, y]
            if a and r > 225 and g > 225 and b > 225:
                px[x, y] = (r, g, b, 0)
    return im


def compose_tiobag():
    src = sorted((ROOT / 'artes-v20').glob('media-generation-*.webp'))[-1]
    im = remove_white_bg(Image.open(src))
    w, h = im.size
    poses = []
    for i in range(34):
        cell = im.crop(((i % 6) * w // 6, (i // 6) * h // 6,
                        (i % 6 + 1) * w // 6, (i // 6 + 1) * h // 6))
        cell = cell.resize((CW, CH), Image.LANCZOS)
        target = 266 if 13 <= i <= 24 else 360
        poses.append(scale_to_height(cell, target))
    # alterna a perna frente/costas com espelho assado, como nos demais
    poses[3] = ImageOps.mirror(poses[1])
    poses[4] = ImageOps.mirror(poses[2])
    poses[11] = ImageOps.mirror(poses[9])
    poses[12] = ImageOps.mirror(poses[10])
    poses[16] = ImageOps.mirror(poses[14])
    poses[24] = ImageOps.mirror(poses[22])
    return poses


def main():
    backup = (ROOT.parent / 'backups' / 'tela-inicial-app' /
              'backup-2026-12-31' / 'app' / 'client' / 'assets')
    entries = []
    slugs = ORIGINAIS + NOVOS + ['tiobag']
    for n, slug in enumerate(slugs, 1):
        dest = ASSETS / f'{slug}-sheet.webp'
        if slug in ORIGINAIS:
            shutil.copyfile(backup / f'{slug}-cabelo-1-blusa-1-sheet.webp',
                            dest)
            sheet = Image.open(dest).convert('RGBA')
        else:
            poses = compose_tiobag() if slug == 'tiobag' else compose_new(slug)
            sheet = sheet_from_poses(poses)
            sheet.save(dest, 'WEBP', quality=92, method=6)
        thumb_from_sheet(sheet).save(ASSETS / 'thumbs' / f'{slug}.webp',
                                     'WEBP', quality=92, method=6)
        data = dest.read_bytes()
        entries.append({
            'personagemId': f'personagem-{n}', 'personagem': slug,
            'arquivo': dest.name, 'bytes': len(data),
            'sha256': hashlib.sha256(data).hexdigest()})
        print(n, slug, sheet.size, len(data))
    casa = ASSETS / 'casa.webp'
    meta = {
        'versao': 4,
        'descricao': ('Arte do jogo Tela Inicial (versão baixável) v20: '
                      '34 personagens padrão sem modificações, uma folha '
                      '6x6 de 34 poses por personagem (formato de animação '
                      'da v18, ant bug), mapa da casa em imagem única e '
                      'geometria exata.'),
        'folhasDePoses': entries,
        'poses': 34,
        'mapa': {'arquivo': 'casa.webp', 'bytes': casa.stat().st_size,
                 'sha256': hashlib.sha256(casa.read_bytes()).hexdigest()},
    }
    # preserva geometria/colisores do assets.json atual
    old = json.loads((ASSETS / 'assets.json').read_text())
    meta['mapa'] = {**old.get('mapa', {}), **meta['mapa']}
    meta['folha'] = {'colunas': 6, 'linhas': 6, 'poses': 34,
                     'celulaLargura': CW, 'celulaAltura': CH,
                     'largura': 6 * CW, 'altura': 6 * CH}
    (ASSETS / 'assets.json').write_text(
        json.dumps(meta, ensure_ascii=False, indent=1))
    print('assets.json ok', len(entries))


if __name__ == '__main__':
    main()
