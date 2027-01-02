#!/usr/bin/env python3
"""Processa as folhas v19 (9x7, 63 poses) de Miracula, Valeria, Serena e Dante.

Arte bruta gerada em fundo branco em artes-v19/brutas/<slug>/.
Saida: artes-v19/<slug>-sheet.webp (3690x2660, celula 410x380, transparente),
artes-v19/thumbs/<slug>.webp (parado frente) e artes-v19/previas/<slug>.png
(fundo escuro com grade, para conferir contorno branco/alinhamento).

Acabamento no formato simples (ant bug): folha unica, cada pose recortada
uma vez, mesma escala para todas, pes na mesma base da celula (pulo sobe
um pouco), sem camadas de desenho.

Correcoes de orientacao da geracao (conferidas no olho, 2027-01-01):
- Miracula e Dante: a linha do andar de frente veio de lado (duplicada);
  usa as poses de andar de frente da folha atual aprovada (+ espelhadas)
  para fechar os 8 frames.
- Dante: agachado andando de frente veio de costas; usa as poses
  agachadas de frente da folha atual (+ espelhadas).
- Valeria: 1 frame de costas na linha do agachado de frente; troca por
  frame de frente espelhado da mesma linha.
- Serena: linha 5 embaralhada; remonta agachado de frente com os frames
  de frente da linha (+ espelhados), pouso = agachado parado de frente,
  e os pulos de lado deslocam uma celula.
- Frames de costas/lado fora de orientacao no meio de ciclo e o frame
  "respirando" que veio andando sao trocados por espelhados/parado.

Uso: python3 scripts/processar-artes-v19-grupo2.py [slug ...]
"""
import glob
import sys
from pathlib import Path

import numpy as np
from PIL import Image
from scipy import ndimage

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / 'artes-v19'
CELL_W, CELL_H, COLS, ROWS = 410, 380, 9, 7
SHEET_W, SHEET_H = CELL_W * COLS, CELL_H * ROWS
IDLE_H = 358          # altura do parado (folha atual: ~361-368)
BASELINE = 374        # pes na celula
# Quanto o pe sobe nas fases do pulo (pouso = no chao).
JUMP_RAISE = {}
for _i in (17, 43, 53):      # subindo (frente/lado/costas)
    JUMP_RAISE[_i] = 30
for _i in (26, 44, 60):      # topo
    JUMP_RAISE[_i] = 45
for _i in (35, 51, 61):      # descendo
    JUMP_RAISE[_i] = 22
# 42, 52, 62 = pousando (base normal)

SLUGS = ['miracula', 'valeria', 'serena', 'dante']


def _skin_mask(rgb):
    # Pele clara e quente (R > G > B); o halo e neutro.
    return (rgb[..., 0] > rgb[..., 1] + 8) & (rgb[..., 1] > rgb[..., 2] + 5) \
        & (rgb[..., 0] - rgb[..., 2] > 25) & (rgb.min(axis=2) > 60)


def defringe(rgba, thresh=100, iters=4, sat_max=55):
    """Tira contorno branco/halo sem comer pele nem cabelo prateado.

    Descascamos so a borda clara e neutra, poucas camadas; bolsao interno
    so sai se for branco quase puro (a mecha branca/prateado e cinza
    sombreado e fica). A faixa semitransparente e recolorida com a cor
    do interior para nao recriar franja clara em fundo escuro.
    """
    a = rgba.astype(np.float64)
    rgb, alpha = a[..., :3], a[..., 3]
    mn = rgb.min(axis=2)
    sat = rgb.max(axis=2) - mn
    skin = _skin_mask(rgb)

    bright = (alpha > 10) & (mn > 232) & (sat < 35) & ~skin
    labels, _ = ndimage.label(bright, np.ones((3, 3)))
    if labels.max():
        sizes = np.bincount(labels.ravel())
        pockets = [i for i in range(1, len(sizes)) if sizes[i] >= 15]
        if pockets:
            alpha = np.where(np.isin(labels, pockets), 0.0, alpha)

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

    out = np.dstack([rgb, alpha])
    out[alpha <= 10] = 0
    return np.clip(out, 0, 255).astype(np.uint8)


def cut_white_background(rgb):
    """Fundo branco -> transparente, borda sem halo, cabelo claro intacto."""
    a = rgb.astype(np.float64)
    near_white = (a.min(axis=2) > 232) & ((a.max(axis=2) - a.min(axis=2)) < 28)
    labels, _ = ndimage.label(near_white, np.ones((3, 3)))
    border = set(np.unique(np.concatenate(
        [labels[0, :], labels[-1, :], labels[:, 0], labels[:, -1]]))) - {0}
    sizes = np.bincount(labels.ravel())
    means = ndimage.mean(a.min(axis=2), labels, range(1, len(sizes)))
    pockets = {i for i in range(1, len(sizes))
               if sizes[i] >= 15 and means[i - 1] >= 232}
    background = np.isin(labels, list(border | pockets))

    alpha = np.where(background, 0.0, 255.0)
    near_bg = ndimage.binary_dilation(background, iterations=3) & ~background
    edge_alpha = np.clip((245.0 - a.min(axis=2)) / 90.0, 0.0, 1.0) * 255.0
    alpha = np.where(near_bg, np.minimum(alpha, edge_alpha), alpha)

    out = np.dstack([a, alpha]).astype(np.uint8)
    out[alpha == 0] = 0
    return defringe(out)


def resize_rgba(img, size):
    """Redimensiona com alfa pre-multiplicado (sem halo do fundo)."""
    a = np.asarray(img).astype(np.float64)
    frac = a[..., 3:4] / 255.0
    premul = np.dstack([a[..., :3] * frac, a[..., 3]])
    resized = Image.fromarray(np.clip(premul, 0, 255).astype(np.uint8),
                              'RGBA').resize(size, Image.LANCZOS)
    b = np.asarray(resized).astype(np.float64)
    frac = np.maximum(b[..., 3:4] / 255.0, 0.001)
    out = np.dstack([np.clip(b[..., :3] / frac, 0, 255), b[..., 3]])
    out[b[..., 3] <= 10] = 0
    return Image.fromarray(np.clip(out, 0, 255).astype(np.uint8), 'RGBA')


def poses_from_raw(slug):
    """63 poses da arte bruta, na ordem da grade (centroide -> celula)."""
    raw_path = sorted(glob.glob(str(OUT / 'brutas' / slug / '*.webp')))[0]
    raw = Image.open(raw_path).convert('RGB')
    rgba = cut_white_background(np.asarray(raw))
    mask = rgba[..., 3] > 10
    labels, _ = ndimage.label(mask, np.ones((3, 3)))
    sizes = np.bincount(labels.ravel())
    cw, ch = raw.width / COLS, raw.height / ROWS
    poses = {}
    for label, sl in enumerate(ndimage.find_objects(labels), start=1):
        if sizes[label] < 500:
            continue
        ys, xs = sl
        cx, cy = (xs.start + xs.stop) / 2, (ys.start + ys.stop) / 2
        idx = int(cy // ch) * COLS + int(cx // cw)
        assert idx not in poses, f'{slug}: duas figuras na celula {idx}'
        pose = rgba[ys, xs].copy()
        pose[..., 3] = np.where(labels[ys, xs] == label, pose[..., 3], 0)
        img = Image.fromarray(pose, 'RGBA')
        poses[idx] = img.crop(img.getchannel('A').getbbox())
    assert sorted(poses) == list(range(63)), \
        f'{slug}: esperava 63 poses, achei {sorted(poses)}'
    return poses


def poses_from_current_sheet(slug):
    """Poses da folha atual aprovada (6x6), para os frames que faltaram."""
    sheet = Image.open(
        ROOT / 'client' / 'assets' / f'{slug}-cabelo-1-blusa-1-sheet.webp'
    ).convert('RGBA')
    poses = {}
    for idx in range(34):
        ox, oy = (idx % 6) * CELL_W, (idx // 6) * CELL_H
        cell = sheet.crop((ox, oy, ox + CELL_W, oy + CELL_H))
        bb = cell.getchannel('A').getbbox()
        if bb:
            poses[idx] = cell.crop(bb)
    return poses


# destino -> (fonte, indice, espelhar, esticar_vertical)
def overrides(slug):
    ov = {}
    if slug in ('miracula', 'dante'):
        # Andar de frente (9-16): folha atual, frames 1-4 + espelhados.
        for k, src in enumerate([1, 2, 3, 4, 1, 2, 3, 4]):
            ov[9 + k] = ('old', src, k >= 4, 1.0)
    if slug == 'miracula':
        ov[24] = ('new', 20, True, 1.0)   # costas andando, veio 3/4 lado
        ov[25] = ('new', 22, True, 1.0)
    if slug == 'valeria':
        ov[1] = ('new', 0, False, 1.015)  # respirando veio andando
        ov[36] = ('new', 38, True, 1.0)   # agachado frente, veio de costas
    if slug == 'serena':
        ov[1] = ('new', 0, False, 1.015)
        ov[10] = ('new', 12, True, 1.0)   # frente andando, veio 3/4 lado
        ov[11] = ('new', 13, True, 1.0)
        ov[20] = ('new', 18, True, 1.0)   # costas andando, veio de lado
        ov[21] = ('new', 22, True, 1.0)
        for k, (src, flip) in enumerate([(39, False), (40, True),
                                         (41, False), (39, True),
                                         (40, False), (41, True)]):
            ov[36 + k] = ('new', src, flip, 1.0)
        ov[42] = ('new', 6, False, 1.0)   # pouso frente = agachado parado
        ov[43] = ('new', 42, False, 1.0)  # pulo lado subindo (deslocado)
        ov[44] = ('new', 43, False, 1.0)  # pulo lado topo (deslocado)
    if slug == 'dante':
        ov[1] = ('new', 0, False, 1.015)
        # Agachado andando de frente (36-41): folha atual 14-16 + espelhados.
        for k, src in enumerate([14, 15, 16, 14, 15, 16]):
            ov[36 + k] = ('old', src, k >= 3, 1.0)
    return ov


def build(slug):
    new = poses_from_raw(slug)
    old = poses_from_current_sheet(slug)
    ov = overrides(slug)
    scale_new = IDLE_H / new[0].height
    scale_old = IDLE_H / old[0].height

    sheet = Image.new('RGBA', (SHEET_W, SHEET_H), (0, 0, 0, 0))
    for idx in range(63):
        fonte, src, flip, vstretch = ov.get(idx, ('new', idx, False, 1.0))
        pose = (new if fonte == 'new' else old)[src]
        if flip:
            pose = pose.transpose(Image.FLIP_LEFT_RIGHT)
        scale = scale_new if fonte == 'new' else scale_old
        w = max(1, round(pose.width * scale))
        h = max(1, round(pose.height * scale * vstretch))
        # So encolhe o minimo para caber na celula (pulos largos/altos).
        fit = min(1.0, (CELL_W - 12) / w, (CELL_H - 10) / h)
        if fit < 1.0:
            w, h = max(1, round(w * fit)), max(1, round(h * fit))
        pose = resize_rgba(pose, (w, h))

        ox, oy = (idx % COLS) * CELL_W, (idx // COLS) * CELL_H
        px = ox + round((CELL_W - w) / 2)
        py = oy + BASELINE - JUMP_RAISE.get(idx, 0) - h
        py = max(oy + 4, py)
        assert ox <= px and px + w <= ox + CELL_W, f'{slug} pose {idx} larga'
        assert oy <= py and py + h <= oy + CELL_H, f'{slug} pose {idx} alta'
        sheet.alpha_composite(pose, (px, py))

    # Passada leve final: o redimensionamento nao pode recriar halo.
    sheet = Image.fromarray(
        defringe(np.asarray(sheet), thresh=80, iters=3, sat_max=60), 'RGBA')

    (OUT / 'thumbs').mkdir(parents=True, exist_ok=True)
    (OUT / 'previas').mkdir(parents=True, exist_ok=True)
    sheet.save(OUT / f'{slug}-sheet.webp', 'WEBP', quality=92, method=6)

    thumb = resize_rgba(sheet.crop((55, 0, 355, CELL_H)), (150, 190))
    thumb.save(OUT / 'thumbs' / f'{slug}.webp', 'WEBP', quality=92, method=6)

    # Previa em fundo escuro com grade (conferir contorno e alinhamento).
    prev = Image.new('RGBA', (SHEET_W, SHEET_H), (20, 22, 28, 255))
    prev.alpha_composite(sheet)
    px = prev.load()
    for gx in range(0, SHEET_W, CELL_W):
        for y in range(SHEET_H):
            px[gx, y] = (70, 76, 90, 255)
    for gy in range(0, SHEET_H, CELL_H):
        for x in range(SHEET_W):
            px[x, gy] = (70, 76, 90, 255)
    prev.convert('RGB').resize((SHEET_W // 2, SHEET_H // 2),
                               Image.LANCZOS).save(OUT / 'previas' / f'{slug}.png')
    print(slug, '->', f'artes-v19/{slug}-sheet.webp',
          f'+ thumbs/{slug}.webp + previas/{slug}.png')


if __name__ == '__main__':
    for slug in (sys.argv[1:] or SLUGS):
        build(slug)
