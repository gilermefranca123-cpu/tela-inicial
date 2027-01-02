#!/usr/bin/env python3
"""Processa as folhas v19 (mais frames) do Tela Inicial.

Formato v19: grade 9 colunas x 7 linhas = 63 poses, célula 410x380,
folha final 3690x2660 webp transparente, sem contorno branco, pés na
mesma linha de base (y=376 da célula, igual às folhas atuais) e
escala consistente com as folhas atuais (pose em pé ~362px de altura).

Ordem das poses (linha a linha):
  L1: parado frente, frente respirando, lado, lado respirando,
      costas, costas respirando, agachado frente, agachado lado,
      agachado costas
  L2: andando frente 8 frames + pulo frente subindo
  L3: andando lado 8 frames + pulo frente topo
  L4: andando costas 8 frames + pulo frente descendo
  L5: agachado andando frente 6 + pulo frente pousando
      + pulo lado subindo + pulo lado topo
  L6: agachado andando lado 6 + pulo lado descendo
      + pulo lado pousando + pulo costas subindo
  L7: agachado andando costas 6 + pulo costas topo
      + pulo costas descendo + pulo costas pousando

A arte bruta é gerada em fundo branco nessa grade e fica em
artes-v19/brutas/<slug>-bruta.* . Este script:
  1. tira o fundo branco e o contorno branco/halo na resolução
     nativa da bruta (mesma lógica aprovada de
     scripts/processar-casaco-vinho.py, que protege pele/mãos e
     cabelo claro, mas em float32 e sem ampliar a folha antes —
     vários lotes rodam em paralelo e a versão float64 na folha
     3690x2660 estourava a memória);
  2. separa as 63 figuras (componentes conexos atribuídos pela
     célula do centroide; pedaços soltos dentro da célula são
     anexados à figura dela);
  3. normaliza cada pose na célula: altura-alvo por grupo (em pé/
     andando/pulo 362, agachado ~258, pousando 320), preservando a
     variação relativa dentro do grupo (o sobe-desce do ciclo),
     centro horizontal da célula e pés na base y=376, com defringe
     leve por pose depois do redimensionamento;
  4. salva artes-v19/<slug>-sheet.webp, a miniatura da pose parado
     frente em artes-v19/thumbs/<slug>.webp (150x190, mesmo recorte
     das miniaturas atuais) e a prévia em fundo escuro
     artes-v19/previas/<slug>.png.

Uso: python3 scripts/processar-v19.py [slug ...]
     (sem slug: processa todas as brutas <slug>-bruta.* encontradas)
"""
import importlib.util
import sys
from pathlib import Path

import numpy as np
from PIL import Image
from scipy import ndimage

spec = importlib.util.spec_from_file_location(
    'proc', Path(__file__).resolve().parent / 'processar-casaco-vinho.py')
proc = importlib.util.module_from_spec(spec)
spec.loader.exec_module(proc)

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / 'artes-v19'
BRUTAS = OUT / 'brutas'
CELL_W, CELL_H, COLS, ROWS = 410, 380, 9, 7
SHEET_W, SHEET_H = CELL_W * COLS, CELL_H * ROWS  # 3690x2660
BASE_Y = 376  # linha dos pés dentro da célula (igual às folhas atuais)


def group_of(idx):
    """Grupo de altura-alvo da pose idx (0..62, linha a linha)."""
    row, col = divmod(idx, COLS)
    if row == 0:
        return 'agachado' if col >= 6 else 'empe'
    if row in (1, 2, 3):
        return 'empe'  # andando 8 + pulo (subindo/topo/descendo)
    if col < 6:
        return 'agachado'  # agachado andando 6
    landing = {(4, 6), (5, 7), (6, 8)}  # pousando frente/lado/costas
    return 'pousando' if (row, col) in landing else 'empe'


TARGET_H = {'empe': 362, 'agachado': 258, 'pousando': 320}


def defringe32(rgba, thresh=90, iters=8, sat_max=60):
    """Igual ao defringe aprovado, em float32 (memória)."""
    a = rgba.astype(np.float32)
    rgb, alpha = a[..., :3], a[..., 3]
    mn = rgb.min(axis=2)
    sat = rgb.max(axis=2) - mn
    skin = (rgb[..., 0] > rgb[..., 1] + 8) & (rgb[..., 1] > rgb[..., 2] + 5) \
        & (rgb[..., 0] - rgb[..., 2] > 25) & (mn > 60)
    bright = (alpha > 10) & (mn > 205) & (sat < 45) & ~skin
    labels, _ = ndimage.label(bright, np.ones((3, 3)))
    if labels.max():
        sizes = np.bincount(labels.ravel())
        pockets = [i for i in range(1, len(sizes)) if sizes[i] >= 35]
        if pockets:
            alpha = np.where(np.isin(labels, pockets), 0.0, alpha)
    del labels, bright
    for _ in range(iters):
        mask = alpha > 10
        edge = mask & ~ndimage.binary_erosion(mask)
        peel = edge & (mn > thresh) & (sat < sat_max) & ~skin
        if not peel.any():
            break
        alpha = np.where(peel, 0.0, alpha)
    interior = ndimage.binary_erosion(alpha > 200, iterations=1)
    if interior.any():
        _, inds = ndimage.distance_transform_edt(~interior,
                                                 return_indices=True)
        band = (alpha > 10) & (alpha < 250)
        rgb = np.where(band[..., None], rgb[inds[0], inds[1]], rgb)
        del inds
    out = np.dstack([rgb, alpha])
    out[alpha <= 10] = 0
    return np.clip(out, 0, 255).astype(np.uint8)


def cut_white_background32(rgb):
    """Igual ao corte aprovado, em float32 (memória)."""
    a = rgb.astype(np.float32)
    near_white = (a.min(axis=2) > 232) & ((a.max(axis=2) - a.min(axis=2)) < 28)
    labels, _ = ndimage.label(near_white, np.ones((3, 3)))
    border = set(np.unique(np.concatenate(
        [labels[0, :], labels[-1, :], labels[:, 0], labels[:, -1]]))) - {0}
    sizes = np.bincount(labels.ravel())
    means = ndimage.mean(a.min(axis=2), labels, range(1, len(sizes)))
    pockets = {i for i in range(1, len(sizes))
               if sizes[i] >= 25 and means[i - 1] >= 243}
    background = np.isin(labels, list(border | pockets))
    del labels
    alpha = np.where(background, 0.0, 255.0).astype(np.float32)
    near_bg = ndimage.binary_dilation(background, iterations=3) & ~background
    edge_alpha = np.clip((245.0 - a.min(axis=2)) / 90.0, 0.0, 1.0) * 255.0
    alpha = np.where(near_bg, np.minimum(alpha, edge_alpha), alpha)
    out = np.dstack([a, alpha]).astype(np.uint8)
    out[alpha == 0] = 0
    return defringe32(out)


# A geração às vezes faz 10 colunas numa linha (um frame a mais do
# ciclo, duplicado). Depois de conferir a bruta no olho, registra-se
# aqui qual índice da linha sai para voltar às 9 poses da ordem v19.
# Sem registro, sai o frame do meio do ciclo da linha (aviso no log).
DROP_EXTRA = {
    # Bartolomeu: linhas 1-4 com 10 (L1: 3º parado lado; L2-L4:
    # frame do meio do andar), linhas 5-7 já com 9.
    'bartolomeu': {0: 4, 1: 4, 2: 4, 3: 4},
    # Ekko: 10 em todas (L1: 2º agachado lado; L2-L4: meio do andar;
    # L5-L7: meio do agachado andando).
    'ekko': {0: 8, 1: 4, 2: 4, 3: 4, 4: 3, 5: 3, 6: 3},
}
DROP_DEFAULT = {0: 4, 1: 4, 2: 4, 3: 4, 4: 3, 5: 3, 6: 3}

# Quando nenhuma geração sozinha acerta todas as direções, compõe-se
# a folha com as linhas boas de duas brutas do mesmo personagem
# (mesmo visual/escala) e/ou repete-se um frame vizinho no lugar de
# um frame virado para a direção errada — direção errada no meio do
# ciclo parece bug no jogo; frame repetido só pausa um instante.
# Registrado depois de conferir as brutas no olho.
COMPOSITE = {
    # Gregory: a 1ª bruta acertou agachado/costas mas o andar de
    # frente saiu de perfil; a 2ª acertou o andar de frente mas
    # embaralhou as direções do agachado. Linhas 1-3 e o pulo frente
    # descendo (35) da 2ª; andar de costas (27-34) e linhas 5-7 da 1ª.
    'gregory': ('gregory-bruta-descartada.webp',
                set(range(27, 35)) | set(range(36, 63))),
}
COPIES = {
    # Gregory: andar frente frames 12-13 saíram de perfil nas duas
    # brutas -> repete os vizinhos de frente; pulo lado topo (44)
    # saiu de costas nas duas -> repete o pulo lado subindo (43).
    'gregory': {12: 11, 13: 14, 44: 43},
    # Jinx: andar frente frames 12-13 virados 3/4 -> repete vizinhos.
    'jinx': {12: 11, 13: 14},
}


def extract_poses(rgba, slug):
    """63 imagens RGBA recortadas, na ordem v19 linha a linha.

    Agrupa as figuras em 7 linhas pelo centroide vertical e ordena
    cada linha da esquerda para a direita — não presume que a bruta
    caiu exatamente na grade 9x7 (a geração desloca e às vezes faz
    10 colunas; ver DROP_EXTRA).
    """
    h, w = rgba.shape[:2]
    cell_h = h / ROWS
    mask = rgba[..., 3] > 10
    labels, _ = ndimage.label(mask, np.ones((3, 3)))
    sizes = np.bincount(labels.ravel())
    slices = ndimage.find_objects(labels)

    def centroid(label):
        sl = slices[label - 1]
        ys, xs = np.nonzero(labels[sl] == label)
        return xs.mean() + sl[1].start, ys.mean() + sl[0].start

    big, small = [], []
    for label in range(1, len(sizes)):
        if sizes[label] < 40:
            continue  # poeira da geração
        entry = (label, centroid(label))
        (big if sizes[label] >= 1000 else small).append(entry)

    # Pedaço solto (mão/cabelo destacado) vai para a figura mais perto.
    pieces = {label: [label] for label, _ in big}
    for label, (cx, cy) in small:
        nearest = min(big, key=lambda e: (e[1][0] - cx) ** 2
                      + (e[1][1] - cy) ** 2)
        if (nearest[1][0] - cx) ** 2 + (nearest[1][1] - cy) ** 2 < 200 ** 2:
            pieces[nearest[0]].append(label)

    rows = []
    for label, (cx, cy) in sorted(big, key=lambda e: e[1][1]):
        if rows and cy - rows[-1][-1][1][1] < 0.45 * cell_h:
            rows[-1].append((label, (cx, cy)))
        else:
            rows.append([(label, (cx, cy))])
    if len(rows) != ROWS:
        raise SystemExit(f'esperava {ROWS} linhas de figuras, '
                         f'achei {len(rows)} — arte bruta inválida')

    poses = []
    for r, row in enumerate(rows):
        row.sort(key=lambda e: e[1][0])
        if len(row) == COLS + 1:
            drop = DROP_EXTRA.get(slug, {}).get(r)
            if drop is None:
                drop = DROP_DEFAULT[r]
                print(f'  aviso: linha {r + 1} com 10 figuras e sem '
                      f'registro em DROP_EXTRA[{slug!r}]; removendo o '
                      f'índice {drop} — conferir no olho')
            else:
                print(f'  linha {r + 1}: 10 figuras, removendo o '
                      f'frame extra de índice {drop}')
            row = row[:drop] + row[drop + 1:]
        if len(row) != COLS:
            raise SystemExit(f'linha {r + 1} com {len(row)} figuras, '
                             f'esperava {COLS} — arte bruta inválida')
        for label, _ in row:
            ids = pieces[label]
            y0 = min(slices[i - 1][0].start for i in ids)
            y1 = max(slices[i - 1][0].stop for i in ids)
            x0 = min(slices[i - 1][1].start for i in ids)
            x1 = max(slices[i - 1][1].stop for i in ids)
            pose = rgba[y0:y1, x0:x1].copy()
            pose[..., 3] = np.where(np.isin(labels[y0:y1, x0:x1], ids),
                                    pose[..., 3], 0)
            img = Image.fromarray(pose, 'RGBA')
            bbox = img.getchannel('A').getbbox()
            if bbox is None:
                raise SystemExit('pose vazia — arte bruta inválida')
            poses.append(img.crop(bbox))
    return poses


def build(slug):
    candidates = sorted(BRUTAS.glob(f'{slug}-bruta.*'))
    candidates = [p for p in candidates
                  if p.suffix.lower() in ('.webp', '.png', '.jpg', '.jpeg')]
    if not candidates:
        print(slug, 'SEM arte bruta em', BRUTAS)
        return False
    raw = Image.open(candidates[0]).convert('RGB')
    print(' ', candidates[0].name, raw.size)
    rgba = cut_white_background32(np.asarray(raw))
    del raw
    poses = extract_poses(rgba, slug)
    del rgba
    if slug in COMPOSITE:
        alt_name, indices = COMPOSITE[slug]
        alt = Image.open(BRUTAS / alt_name).convert('RGB')
        alt_poses = extract_poses(
            cut_white_background32(np.asarray(alt)), slug)
        for idx in sorted(indices):
            poses[idx] = alt_poses[idx]
        print(f'  composto: {len(indices)} poses de {alt_name}')
    for dest, src in COPIES.get(slug, {}).items():
        poses[dest] = poses[src].copy()
        print(f'  frame {dest} repete o frame {src} (direção errada '
              f'na geração)')

    scales = {}
    for group, target in TARGET_H.items():
        heights = [poses[i].height for i in range(63)
                   if group_of(i) == group]
        scales[group] = target / float(np.median(heights))
        print(f'  grupo {group}: {len(heights)} poses, mediana bruta '
              f'{np.median(heights):.0f}px, escala {scales[group]:.3f}')

    sheet = Image.new('RGBA', (SHEET_W, SHEET_H), (0, 0, 0, 0))
    for idx, pose in enumerate(poses):
        scale = min(scales[group_of(idx)],
                    (CELL_W - 6) / pose.width,
                    (CELL_H - 6) / pose.height)
        size = (max(1, round(pose.width * scale)),
                max(1, round(pose.height * scale)))
        pose = proc.resize_rgba(pose, size)
        # Defringe leve por pose: o upscale não pode recriar halo.
        pose = Image.fromarray(
            proc.defringe(np.asarray(pose), thresh=70, iters=6, sat_max=70),
            'RGBA')
        ox, oy = (idx % COLS) * CELL_W, (idx // COLS) * CELL_H
        px = ox + round((CELL_W - pose.width) / 2)
        py = oy + BASE_Y - pose.height
        py = max(oy, min(py, oy + CELL_H - pose.height))
        sheet.alpha_composite(pose, (px, py))

    OUT.mkdir(parents=True, exist_ok=True)
    (OUT / 'thumbs').mkdir(exist_ok=True)
    (OUT / 'previas').mkdir(exist_ok=True)
    sheet_path = OUT / f'{slug}-sheet.webp'
    sheet.save(sheet_path, 'WEBP', quality=92, method=6)
    thumb = proc.resize_rgba(sheet.crop((55, 0, 355, CELL_H)), (150, 190))
    thumb_path = OUT / 'thumbs' / f'{slug}.webp'
    thumb.save(thumb_path, 'WEBP', quality=92, method=6)
    preview = Image.new('RGBA', sheet.size, (32, 32, 40, 255))
    preview.alpha_composite(sheet)
    preview_path = OUT / 'previas' / f'{slug}.png'
    # Metade do tamanho: chega para conferir contorno/direção e não
    # pesa como o PNG da folha inteira.
    preview.convert('RGB').resize(
        (SHEET_W // 2, SHEET_H // 2), Image.LANCZOS).save(preview_path)
    for p in (sheet_path, thumb_path, preview_path):
        print(' ', p.relative_to(ROOT), p.stat().st_size, 'bytes')
    return True


if __name__ == '__main__':
    wanted = sys.argv[1:]
    if not wanted:
        wanted = sorted({p.name.split('-bruta.')[0]
                         for p in BRUTAS.glob('*-bruta.*')
                         if p.suffix.lower() in ('.webp', '.png',
                                                 '.jpg', '.jpeg')})
    for slug in wanted:
        print(slug)
        build(slug)
