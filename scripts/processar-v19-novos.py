#!/usr/bin/env python3
"""Acabamento das folhas v19 (Gustavo, Enzo, Caio, Rex): 9x7=63 poses.

Base: scripts/processar-casaco-vinho.py (tira fundo branco e contorno
branco/halo protegendo pele/mãos). Cada pose bruta é separada por
componente, mapeada para a célula 410x380 da grade 9x7 (folha final
3690x2660 transparente) e normalizada:

- humanos: altura de referência pela pose parada de frente (célula 0);
  cada pose mantém a escala relativa que tinha na bruta (agachado mais
  baixo, pulo um pouco maior), pés na mesma base (y=368) exceto pulos,
  que ficam com os pés levantados na mesma proporção da bruta;
- Rex: idem, referência = parado de lado (célula 2), patas na base.

Correções de mapeamento (defeitos da geração, sem redesenhar):
- Caio: linha 2 veio com 2 frames de lado no meio do andar de frente;
  são substituídos pelos frames de frente vizinhos espelhados.
- Rex: bruta veio 10 colunas x 7; por linha descartamos a duplicata
  (deitado de lado repetido / frame extra de ciclo) e o pouso de
  frente (L5) reaproveita o pulo de frente descendo da L4.

Saída em artes-v19/<slug>-sheet.webp, artes-v19/thumbs/<slug>.webp e
artes-v19/previas/<slug>.png (folha sobre fundo escuro). Sem integrar.
"""
import glob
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
CELL_W, CELL_H, COLS, ROWS = 410, 380, 9, 7
SHEET_W, SHEET_H = CELL_W * COLS, CELL_H * ROWS
BASE_Y = 368          # base dos pés/patas dentro da célula
REF_H_HUMAN = 340     # altura da pose parada de frente
REF_H_DOG = 250       # altura do parado de lado (cachorro é mais baixo)

# Índices de pulo (pés levantados): última coluna das linhas 2-4 e as
# três últimas das linhas 5-7.
JUMPS = {17, 26, 35, 42, 43, 44, 51, 52, 53, 60, 61, 62}

SOURCES = {
    'gustavo': 'brutas/gustavo/*.webp',
    'enzo': 'brutas/enzo/*.webp',
    'caio': 'brutas/caio2/*.webp',
    'rex': 'brutas/rex3/*.webp',
}


def extract_poses(raw_path):
    """Separa as figuras da bruta; devolve lista de linhas (listas de
    imagens RGBA recortadas), ordenadas por y (linha) e x (coluna).
    Componentes pequenos (mão/pata destacada) vão para a pose cuja
    caixa contém/está mais perto do centro deles."""
    raw = Image.open(raw_path).convert('RGB')
    rgba = proc.cut_white_background(np.asarray(raw))
    # Gustavo tem cabelo/barba grisalhos: defringe suave extra já foi
    # aplicado dentro do cut; não descascar mais para não comer o grisalho.
    mask = rgba[..., 3] > 10
    labels, n = ndimage.label(mask, np.ones((3, 3)))
    sizes = np.bincount(labels.ravel())
    objects = ndimage.find_objects(labels)
    big = [i for i in range(1, n + 1) if sizes[i] >= 800]
    poses = []  # [labels set, slice]
    for i in big:
        poses.append([[i], objects[i - 1]])
    for i in range(1, n + 1):
        if not 60 <= sizes[i] < 800:
            continue
        ys, xs = objects[i - 1]
        cx, cy = (xs.start + xs.stop) / 2, (ys.start + ys.stop) / 2
        best, best_d = None, 1e18
        for pose in poses:
            pys, pxs = pose[1]
            dx = max(pxs.start - cx, 0, cx - pxs.stop)
            dy = max(pys.start - cy, 0, cy - pys.stop)
            d = dx * dx + dy * dy
            if d < best_d:
                best, best_d = pose, d
        if best is not None and best_d < 60 ** 2:
            best[0].append(i)
            pys, pxs = best[1]
            best[1] = (slice(min(pys.start, ys.start),
                             max(pys.stop, ys.stop)),
                       slice(min(pxs.start, xs.start),
                             max(pxs.stop, xs.stop)))
    imgs = []
    for pose_labels, (ys, xs) in poses:
        pose = rgba[ys, xs].copy()
        pose[..., 3] = np.where(np.isin(labels[ys, xs], pose_labels),
                                pose[..., 3], 0)
        img = Image.fromarray(pose, 'RGBA')
        img = img.crop(img.getchannel('A').getbbox())
        imgs.append(((ys.start + ys.stop) / 2, (xs.start + xs.stop) / 2,
                     img))
    imgs.sort(key=lambda t: t[0])
    rows = []
    for cy, cx, img in imgs:
        if rows and abs(cy - np.mean([r[0] for r in rows[-1]])) \
                < raw.height / 14:
            rows[-1].append((cy, cx, img))
        else:
            rows.append([(cy, cx, img)])
    return [[img for _, _, img in sorted(r, key=lambda t: t[1])]
            for r in rows]


def map_poses(slug, rows):
    """Devolve lista de 63 imagens na ordem da folha (ou imagem
    espelhada, marcada por tupla ('flip', img))."""
    print(slug, 'linhas brutas:', [len(r) for r in rows])
    if slug == 'rex':
        assert [len(r) for r in rows] == [10] * 7, 'Rex esperava 10x7'
        out = []
        out += rows[0][:8] + [rows[0][9]]            # tira deitado lado dup
        out += rows[1][:4] + rows[1][5:]             # 8 trote + pulo sobe
        out += rows[2][:4] + rows[2][5:]             # 8 lado + pulo topo
        out += rows[3][:4] + rows[3][5:]             # 8 costas + pulo desce
        # L5: 6 agachado frente (cols 3-8), pouso = pulo desce da L4,
        # pulo lado sobe/topo (cols 9-10)
        out += rows[4][2:8] + [rows[3][9], rows[4][8], rows[4][9]]
        out += rows[5][:3] + rows[5][4:]             # 6 lado + 3 pulos
        out += rows[6][:3] + rows[6][4:]             # 6 costas + 3 pulos
        return out
    assert [len(r) for r in rows] == [9] * 7, \
        f'{slug} esperava 9x7, veio {[len(r) for r in rows]}'
    out = [img for row in rows for img in row]
    if slug == 'caio':
        # L2 cols 4-5 vieram de lado: usa frente vizinhos espelhados
        out[12] = ('flip', out[11])
        out[13] = ('flip', out[10])
    return out


def build(slug):
    raw_path = sorted(glob.glob(str(OUT / SOURCES[slug])))[0]
    poses = map_poses(slug, extract_poses(raw_path))
    assert len(poses) == 63
    imgs = []
    for p in poses:
        if isinstance(p, tuple):
            imgs.append(p[1].transpose(Image.FLIP_LEFT_RIGHT))
        else:
            imgs.append(p)
    # Escala única por personagem a partir da pose de referência,
    # preservando a escala relativa das poses da bruta.
    if slug == 'rex':
        scale = REF_H_DOG / imgs[2].height
    else:
        scale = REF_H_HUMAN / imgs[0].height
    sheet = Image.new('RGBA', (SHEET_W, SHEET_H), (0, 0, 0, 0))
    for idx, img in enumerate(imgs):
        s = min(scale, (CELL_W - 6) / img.width, (CELL_H - 6) / img.height)
        size = (max(1, round(img.width * s)), max(1, round(img.height * s)))
        pose = proc.resize_rgba(img, size)
        ox, oy = (idx % COLS) * CELL_W, (idx // COLS) * CELL_H
        px = ox + (CELL_W - pose.width) // 2
        if idx in JUMPS:
            # Pés levantados: centro vertical um pouco acima do meio.
            py = oy + max(4, (CELL_H - pose.height) // 2 - 18)
        else:
            py = oy + BASE_Y - pose.height
        py = max(oy + 2, min(py, oy + CELL_H - pose.height - 2))
        sheet.alpha_composite(pose, (px, py))
    # Passada leve final contra halo (grisalho do Gustavo: suave).
    params = dict(thresh=185, iters=6, sat_max=45) if slug == 'gustavo' \
        else dict(thresh=70, iters=8, sat_max=70)
    sheet = Image.fromarray(proc.defringe(np.asarray(sheet), **params),
                            'RGBA')
    (OUT / 'thumbs').mkdir(parents=True, exist_ok=True)
    (OUT / 'previas').mkdir(parents=True, exist_ok=True)
    sheet.save(OUT / f'{slug}-sheet.webp', 'WEBP', quality=92, method=6)
    thumb = proc.resize_rgba(sheet.crop((55, 0, 355, CELL_H)), (150, 190))
    thumb.save(OUT / 'thumbs' / f'{slug}.webp', 'WEBP',
               quality=92, method=6)
    # Prévia: folha inteira sobre fundo escuro (conferir contorno).
    prev = Image.new('RGBA', sheet.size, (24, 22, 30, 255))
    prev.alpha_composite(sheet)
    prev.convert('RGB').resize((1845, 1330), Image.LANCZOS).save(
        OUT / 'previas' / f'{slug}.png')
    # Conferência: 63 células ocupadas, nada encostando na borda.
    a = np.asarray(sheet)[..., 3] > 10
    empty = []
    for idx in range(63):
        ox, oy = (idx % COLS) * CELL_W, (idx // COLS) * CELL_H
        if not a[oy:oy + CELL_H, ox:ox + CELL_W].any():
            empty.append(idx)
    print(slug, 'ok', sheet.size, 'células vazias:', empty)


if __name__ == '__main__':
    for slug in (sys.argv[1:] or list(SOURCES)):
        build(slug)
