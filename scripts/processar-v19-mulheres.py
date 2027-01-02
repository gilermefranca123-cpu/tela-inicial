#!/usr/bin/env python3
"""Acabamento das folhas v19 (personagens novos, grade 9x7 = 63 poses).

Mesmo acabamento aprovado das folhas anteriores
(scripts/processar-casaco-vinho.py): tira fundo branco e contorno
branco/halo protegendo pele/cabelo claro, separa as 63 poses e recoloca
cada uma na célula 410x380 da grade 9x7 (folha final 3690x2660), com
escala única por personagem (altura da pose parada ~360px, como nas
folhas atuais), centro da célula e pés na mesma base (y=377 da célula).

Entrada: artes-v19/brutas/<slug>-bruta-<n>.webp (fundo branco, grade 9x7)
Saída:   artes-v19/<slug>-sheet.webp
         artes-v19/thumbs/<slug>.webp (150x190, igual às atuais)
         artes-v19/previas/<slug>.png (folha em fundo escuro p/ revisão)

Correções de orientação feitas aqui (frame gerado virado p/ direção
errada é substituído por cópia de outro frame da mesma direção/ciclo,
para a animação não piscar de costas/frente no meio do ciclo):
- valentina: linha 3 frame 8 veio de frente -> cópia do frame 2 da
  mesma linha (andando de lado).
- rafaela: linha 4 frame 8 veio de frente -> cópia do frame 2 da
  mesma linha (andando de costas).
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
BASE = ROOT / 'artes-v19'
BRUTAS = BASE / 'brutas'
CELL_W, CELL_H, COLS, ROWS = 410, 380, 9, 7
SHEET_W, SHEET_H = CELL_W * COLS, CELL_H * ROWS  # 3690x2660
BASE_Y = 377          # pés na mesma base das folhas atuais
STAND_H = 360         # altura alvo da pose parada (atuais: ~364)

# slug -> (arquivo bruto escolhido, {pose alvo: pose fonte p/ cópia})
CHARACTERS = {
    'valentina': ('valentina-bruta-2.webp', {25: 19}),
    'rafaela': ('rafaela-bruta-1.webp', {34: 28}),
    'yasmin': ('yasmin-bruta-3.webp', {}),
    'giovanna': ('giovanna-bruta-2.webp', {}),
    'larissa': ('larissa-bruta-2.webp', {}),
}


def extract_poses(rgba):
    """Uma figura (maior componente) por célula; resto é poeira/marca.

    Trabalha no tamanho da arte bruta (não amplia a folha inteira):
    a grade 9x7 é proporcional, então o centroide cai na mesma célula.
    """
    raw_h, raw_w = rgba.shape[:2]
    cell_w, cell_h = raw_w / COLS, raw_h / ROWS
    mask = rgba[..., 3] > 10
    labels, _ = ndimage.label(mask, np.ones((3, 3)))
    sizes = np.bincount(labels.ravel())
    per_cell = {}
    for label, sl in enumerate(ndimage.find_objects(labels), start=1):
        if sizes[label] < 150:
            continue
        ys, xs = sl
        cx, cy = (xs.start + xs.stop) / 2, (ys.start + ys.stop) / 2
        idx = int(cy // cell_h) * COLS + int(cx // cell_w)
        if idx not in per_cell or sizes[label] > per_cell[idx][0]:
            per_cell[idx] = (sizes[label], label, sl)
    assert sorted(per_cell) == list(range(COLS * ROWS)), \
        f'esperava 63 poses, achei {sorted(per_cell)}'
    poses = {}
    for idx, (_size, label, sl) in per_cell.items():
        ys, xs = sl
        pose = rgba[ys, xs].copy()
        pose[..., 3] = np.where(labels[ys, xs] == label, pose[..., 3], 0)
        img = Image.fromarray(pose, 'RGBA')
        poses[idx] = img.crop(img.getchannel('A').getbbox())
    return poses


def build(slug, raw_name, fixes):
    raw = Image.open(BRUTAS / raw_name).convert('RGB')
    rgba = proc.cut_white_background(np.asarray(raw))
    poses = extract_poses(rgba)
    del rgba, raw
    for target, source in fixes.items():
        poses[target] = poses[source].copy()
        print(f'  {slug}: pose {target} substituída por cópia da {source}')

    # Escala única: mediana da altura das 6 poses paradas da linha 1.
    ref_h = float(np.median([poses[i].height for i in range(6)]))
    scale0 = STAND_H / ref_h
    sheet = Image.new('RGBA', (SHEET_W, SHEET_H), (0, 0, 0, 0))
    stats = []
    for idx in range(COLS * ROWS):
        pose = poses[idx]
        scale = min(scale0, (CELL_W - 8) / pose.width,
                    (CELL_H - 6) / pose.height)
        size = (max(1, round(pose.width * scale)),
                max(1, round(pose.height * scale)))
        pose = proc.resize_rgba(pose, size)
        # Passada leve por pose: o redimensionamento não recria halo.
        pose = Image.fromarray(
            proc.defringe(np.asarray(pose), thresh=70, iters=8, sat_max=70),
            'RGBA')
        ox, oy = (idx % COLS) * CELL_W, (idx // COLS) * CELL_H
        px = ox + round((CELL_W - pose.width) / 2)
        py = oy + BASE_Y - pose.height
        assert ox <= px and px + pose.width <= ox + CELL_W, idx
        assert oy <= py and py + pose.height <= oy + CELL_H, idx
        sheet.alpha_composite(pose, (px, py))
        stats.append((idx, pose.width, pose.height))

    BASE.mkdir(parents=True, exist_ok=True)
    (BASE / 'thumbs').mkdir(exist_ok=True)
    (BASE / 'previas').mkdir(exist_ok=True)
    sheet.save(BASE / f'{slug}-sheet.webp', 'WEBP', quality=92, method=6)
    thumb = proc.resize_rgba(sheet.crop((55, 0, 355, CELL_H)), (150, 190))
    thumb.save(BASE / 'thumbs' / f'{slug}.webp', 'WEBP',
               quality=92, method=6)
    dark = Image.new('RGBA', sheet.size, (10, 10, 18, 255))
    dark.alpha_composite(sheet)
    dark.convert('RGB').resize((SHEET_W // 2, SHEET_H // 2),
                                Image.LANCZOS).save(
        BASE / 'previas' / f'{slug}.png')
    hs = [h for _i, _w, h in stats]
    print(f'{slug}: ok folha {sheet.size} poses=63 '
          f'altura parada~{stats[0][2]} alturas min={min(hs)} max={max(hs)}')


if __name__ == '__main__':
    wanted = sys.argv[1:] or list(CHARACTERS)
    for slug in wanted:
        build(slug, *CHARACTERS[slug])
