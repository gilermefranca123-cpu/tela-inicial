#!/usr/bin/env python3
"""Acabamento v19: Helena, Alice, Sofia e Manuela (folha 9x7=63 poses).

Mesmo acabamento das folhas aprovadas (processar-casaco-vinho.py):
tira fundo branco + contorno branco (defringe, mais leve na Helena
de cabelo grisalho e na Alice de moletom cinza), separa as 63
figuras e recoloca cada pose na célula 410x380 com altura, centro
e pés da pose correspondente do guia 9x7 (artes-v19/brutas/
guia-9x7.png), para a animação não pular de tamanho.

Correções de ordem vindas da geração (conferidas no olho):
- Helena: andar de frente veio com 6 quadros + 3 pulos; quadros 7/8
  são o espelho dos quadros 3/4 do ciclo, e o pulo de frente do topo
  (linha 3) veio de costas, trocado pelo pulo de frente da linha 2.
- Alice/Sofia: andar de frente veio com 7 quadros + 2 pulos; quadro
  8 é o espelho do quadro 4. Agachada de frente (linha 1) e pouso de
  frente (linha 5) vieram de lado: reaproveita a agachada andando de
  frente (pouso um pouco acima da base).
- Manuela: agachada de frente veio na diagonal; reaproveita a
  agachada andando de frente.

Saída: artes-v19/<slug>-sheet.webp (3690x2660 transparente),
artes-v19/thumbs/<slug>.webp (150x190) e
artes-v19/previas/<slug>.png (folha inteira em fundo escuro).
Uso: python3 scripts/processar-v19-helena-alice-sofia-manuela.py [slug...]
"""
import importlib.util
import sys
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw, ImageFont
from scipy import ndimage

spec = importlib.util.spec_from_file_location(
    'proc', Path(__file__).resolve().parent / 'processar-casaco-vinho.py')
proc = importlib.util.module_from_spec(spec)
spec.loader.exec_module(proc)

ROOT = Path(__file__).resolve().parent.parent
BASE = ROOT / 'artes-v19'
CELL_W, CELL_H, COLS, ROWS = 410, 380, 9, 7
SHEET_W, SHEET_H = CELL_W * COLS, CELL_H * ROWS

# slug: (bruta, limiar do defringe, nome na prévia)
CHARS = {
    'helena': ('helena-bruta-2.webp', 165, 'Helena'),
    'alice': ('alice-bruta-2.webp', 150, 'Alice'),
    'sofia': ('sofia-bruta-2.webp', 110, 'Sofia'),
    'manuela': ('manuela-bruta-2.webp', 110, 'Manuela'),
}

# destino: (origem, espelhar, subir_px) — ver docstring.
FIXES = {
    'helena': {15: (11, True, 0), 16: (12, True, 0), 26: (16, False, 0)},
    'alice': {16: (12, True, 0), 6: (36, False, 0), 42: (36, False, 30)},
    'sofia': {16: (12, True, 0), 14: (10, True, 0), 6: (36, False, 0), 42: (36, False, 30)},
    'manuela': {6: (36, False, 0)},
}


def cut_white(rgb, thresh):
    """Fundo branco -> transparente + defringe com limiar próprio."""
    a = rgb.astype(np.float64)
    near_white = (a.min(axis=2) > 232) & ((a.max(axis=2) - a.min(axis=2)) < 28)
    labels, _ = ndimage.label(near_white, np.ones((3, 3)))
    border = set(np.unique(np.concatenate(
        [labels[0, :], labels[-1, :], labels[:, 0], labels[:, -1]]))) - {0}
    sizes = np.bincount(labels.ravel())
    means = ndimage.mean(a.min(axis=2), labels, range(1, len(sizes)))
    pockets = {i for i in range(1, len(sizes))
               if sizes[i] >= 25 and means[i - 1] >= 243}
    background = np.isin(labels, list(border | pockets))
    alpha = np.where(background, 0.0, 255.0)
    near_bg = ndimage.binary_dilation(background, iterations=3) & ~background
    edge_alpha = np.clip((245.0 - a.min(axis=2)) / 90.0, 0.0, 1.0) * 255.0
    alpha = np.where(near_bg, np.minimum(alpha, edge_alpha), alpha)
    out = np.dstack([a, alpha]).astype(np.uint8)
    out[alpha == 0] = 0
    return out  # defringe depois, pose a pose (folha inteira estoura a memória)


def guide_refs():
    """Altura/centro/pés de cada pose do guia 9x7 (fundo branco)."""
    g = np.asarray(Image.open(BASE / 'brutas' / 'guia-9x7.png')
                   .convert('RGB')).astype(int)
    mask = g.min(axis=2) < 235
    refs = []
    for idx in range(63):
        oy, ox = (idx // COLS) * CELL_H, (idx % COLS) * CELL_W
        cell = mask[oy:oy + CELL_H, ox:ox + CELL_W]
        ys, xs = np.where(cell)
        refs.append((xs.min(), ys.min(), xs.max() + 1, ys.max() + 1))
    return refs


def extract_poses(rgba):
    """Separa as 63 figuras; cada uma vai para a célula do seu centro."""
    mask = rgba[..., 3] > 10
    labels, _ = ndimage.label(mask, np.ones((3, 3)))
    sizes = np.bincount(labels.ravel())
    poses = {}
    for label, sl in enumerate(ndimage.find_objects(labels), start=1):
        if sizes[label] < 800:
            continue  # poeira da geração
        ys, xs = sl
        cx, cy = (xs.start + xs.stop) / 2, (ys.start + ys.stop) / 2
        idx = int(cy // CELL_H) * COLS + int(cx // CELL_W)
        assert idx not in poses, f'duas figuras na célula {idx}'
        pose = rgba[ys, xs].copy()
        pose[..., 3] = np.where(labels[ys, xs] == label, pose[..., 3], 0)
        img = Image.fromarray(pose, 'RGBA')
        poses[idx] = img.crop(img.getchannel('A').getbbox())
    assert sorted(poses) == list(range(63)), \
        f'esperava 63 poses, achei {sorted(poses)}'
    return poses


def build(slug):
    raw_name, thresh, title = CHARS[slug]
    raw = Image.open(BASE / 'brutas' / raw_name).convert('RGB')
    sx, sy = SHEET_W / raw.width, SHEET_H / raw.height
    rgba = cut_white(np.asarray(raw), thresh)
    del raw
    # Separa na grade da bruta: célula equivalente 410/sx x 380/sy.
    # Núcleo opaco separa figuras cujo halo se encosta (pulos vizinhos);
    # a franja de cada pose volta pelo rótulo opaco mais próximo.
    mask = rgba[..., 3] > 140
    labels, _ = ndimage.label(mask, np.ones((3, 3)))
    sizes = np.bincount(labels.ravel())
    poses = {}
    for label, sl in enumerate(ndimage.find_objects(labels), start=1):
        if sizes[label] < 300:
            continue
        ys, xs = sl
        cx, cy = (xs.start + xs.stop) / 2 * sx, (ys.start + ys.stop) / 2 * sy
        idx = int(cy // CELL_H) * COLS + int(cx // CELL_W)
        assert idx not in poses, f'duas figuras na célula {idx}'
        y0, y1 = max(0, ys.start - 8), min(rgba.shape[0], ys.stop + 8)
        x0, x1 = max(0, xs.start - 8), min(rgba.shape[1], xs.stop + 8)
        crop_labels = labels[y0:y1, x0:x1]
        _, inds = ndimage.distance_transform_edt(
            crop_labels == 0, return_indices=True)
        nearest = crop_labels[inds[0], inds[1]]
        pose = rgba[y0:y1, x0:x1].copy()
        pose[..., 3] = np.where(nearest == label, pose[..., 3], 0)
        pose = proc.defringe(pose, thresh=thresh, iters=8, sat_max=50)
        img = Image.fromarray(pose, 'RGBA')
        poses[idx] = img.crop(img.getchannel('A').getbbox())
    del rgba, labels, mask
    assert sorted(poses) == list(range(63)), \
        f'esperava 63 poses, achei {sorted(poses)}'
    original = dict(poses)
    raise_px = {}
    for dst, (src, mirror, up) in FIXES[slug].items():
        img = original[src]
        poses[dst] = img.transpose(Image.FLIP_LEFT_RIGHT) if mirror else img
        raise_px[dst] = up

    refs = guide_refs()
    sheet = Image.new('RGBA', (SHEET_W, SHEET_H), (0, 0, 0, 0))
    for idx in range(63):
        pose = poses[idx]
        ox, oy = (idx % COLS) * CELL_W, (idx // COLS) * CELL_H
        ref = refs[idx]
        w_eq, h_eq = pose.width * sx, pose.height * sy
        scale = min((ref[3] - ref[1]) / h_eq,
                    (CELL_W - 8) / w_eq, (CELL_H - 8) / h_eq)
        size = (max(1, round(w_eq * scale)), max(1, round(h_eq * scale)))
        pose = proc.resize_rgba(pose, size)
        pose = Image.fromarray(
            proc.defringe(np.asarray(pose), thresh=thresh - 10, iters=6,
                          sat_max=55), 'RGBA')
        bbox = pose.getchannel('A').getbbox()
        if bbox:
            pose = pose.crop(bbox)
        cx = ox + (ref[0] + ref[2]) / 2
        px = max(ox, min(round(cx - pose.width / 2), ox + CELL_W - pose.width))
        py = oy + ref[3] - pose.height - raise_px.get(idx, 0)
        py = max(oy, min(py, oy + CELL_H - pose.height))
        sheet.alpha_composite(pose, (px, py))

    (BASE / 'thumbs').mkdir(parents=True, exist_ok=True)
    (BASE / 'previas').mkdir(parents=True, exist_ok=True)
    sheet.save(BASE / f'{slug}-sheet.webp', 'WEBP', quality=92, method=4)
    thumb = proc.resize_rgba(sheet.crop((55, 0, 355, CELL_H)), (150, 190))
    thumb.save(BASE / 'thumbs' / f'{slug}.webp', 'WEBP', quality=92, method=4)

    # Prévia: folha inteira em fundo escuro (contorno branco aparece aqui).
    half = proc.resize_rgba(sheet, (SHEET_W // 2, SHEET_H // 2))
    prev = Image.new('RGB', (half.width, half.height + 64), (10, 10, 18))
    prev.paste(half, (0, 64), half)
    d = ImageDraw.Draw(prev)
    try:
        font = ImageFont.truetype(
            '/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf', 36)
    except OSError:
        font = ImageFont.load_default()
    d.text((18, 12), f'{title} — folha 9x7 (63 poses)', font=font,
           fill=(220, 232, 255))
    prev.save(BASE / 'previas' / f'{slug}.png')
    print(slug, 'ok', sheet.size)


if __name__ == '__main__':
    for slug in (sys.argv[1:] or list(CHARS)):
        build(slug)
