#!/usr/bin/env python3
"""Arte v19 (parte: Lucas, Pedro, Thiago, Felipe) — folha 9x7 = 63 poses.

Base: scripts/processar-casaco-vinho.py (tira fundo branco/contorno,
separa figuras) + pontes/mãos de scripts/processar-dante-aprovacao.py.
Normaliza cada pose na célula 410x380: altura-alvo por tipo de pose,
pés na mesma base (y+377), centro da célula. Saída em artes-v19/
(folha 3690x2660 webp transparente, thumbs/, previas/), sem integrar.

Pedro v1: linha 2 colunas 7-8 vieram pulando em vez de andando;
são substituídas por espelhos das colunas 3 e 5 do andar de frente
(ciclo de andar espelhado é o passo oposto). A v2 veio com 8 linhas.
Thiago usa a v2 (v1: agachado andando de frente saiu de lado).
"""
import glob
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
OUT = ROOT / 'artes-v19'
CW, CH, COLS, ROWS = 410, 380, 9, 7
SW, SH = CW * COLS, CH * ROWS
RCW, RCH = 2464 / COLS, 1776 / ROWS  # célula na bruta
BASE = 377  # pés: y da célula + BASE

SOURCES = {
    'lucas': 'brutas/lucas',
    'pedro': 'brutas/pedro',
    'thiago': 'brutas/thiago-v2',
    'felipe': 'brutas/felipe',
}
NAMES = {'lucas': 'Lucas', 'pedro': 'Pedro', 'thiago': 'Thiago',
         'felipe': 'Felipe'}
# idx destino -> idx origem espelhado (conserto de pose errada na bruta)
REPAIRS = {'pedro': {15: 11, 16: 13}}

CROUCH = ({6, 7, 8} | set(range(36, 42)) | set(range(45, 51))
          | set(range(54, 60)))
LANDING = {42, 62}  # pousando frente/costas; o de lado (52) é agachado
JUMP = {17, 26, 35, 43, 44, 51, 53, 60, 61}


def target_height(idx):
    if idx in CROUCH:
        return 270
    if idx in LANDING:
        return 335
    if idx in JUMP:
        return 345  # pulo encolhe o corpo; forçar 360 inflava a cabeça
    if idx == 52:
        return 270
    return 360  # parado e andando


def poses_by_cell(rgba):
    """Figura principal de cada célula + componentes pequenos (mãos
    separadas por punho claro) recolocados na pose da célula."""
    mask = rgba[..., 3] > 10
    labels, _ = ndimage.label(mask, np.ones((3, 3)))
    sizes = np.bincount(labels.ravel())
    objects = ndimage.find_objects(labels)
    found = {}
    for label, sl in enumerate(objects, start=1):
        if sizes[label] < 1000:
            continue
        ys, xs = sl
        cx, cy = (xs.start + xs.stop) / 2, (ys.start + ys.stop) / 2
        idx = int(cy // RCH) * COLS + int(cx // RCW)
        assert idx not in found, f'duas figuras na célula {idx}'
        found[idx] = [[label], sl]
    assert sorted(found) == list(range(63)), \
        f'esperava 63 poses, achei {len(found)}: {sorted(found)}'
    for label, sl in enumerate(objects, start=1):
        if not 60 <= sizes[label] < 1000:
            continue
        ys, xs = sl
        cx, cy = (xs.start + xs.stop) / 2, (ys.start + ys.stop) / 2
        idx = int(cy // RCH) * COLS + int(cx // RCW)
        if idx not in found:
            continue
        found[idx][0].append(label)
        main = found[idx][1]
        found[idx][1] = (
            slice(min(main[0].start, ys.start),
                  max(main[0].stop, ys.stop)),
            slice(min(main[1].start, xs.start),
                  max(main[1].stop, xs.stop)))
    return labels, found


def separate(rgba, slug):
    """Separa as 63 figuras, cortando pontes entre vizinhas que
    encostaram (corte na linha/coluna mais estreita perto da divisa)."""
    for _ in range(10):
        try:
            return poses_by_cell(rgba)
        except AssertionError:
            mask = rgba[..., 3] > 10
            lab, _ = ndimage.label(mask, np.ones((3, 3)))
            sizes = np.bincount(lab.ravel())
            cut_done = False
            for label, sl in enumerate(ndimage.find_objects(lab), start=1):
                if sizes[label] < 1000:
                    continue
                ys, xs = sl
                comp = lab[ys, xs] == label
                if ys.stop - ys.start > RCH + 27:
                    rows = comp.sum(axis=1)
                    lo = max(0, int((ys.start // RCH + 1) * RCH) - ys.start - 47)
                    hi = min(len(rows), lo + 94)
                    cut = lo + int(np.argmin(rows[lo:hi]))
                    print(slug, 'ponte vertical y=', ys.start + cut,
                          'px=', int(rows[cut]))
                    band = rgba[ys.start + cut - 1:ys.start + cut + 2,
                                xs.start:xs.stop]
                    band[comp[cut - 1:cut + 2], 3] = 0
                    cut_done = True
                    break
                if xs.stop - xs.start > RCW + 40:
                    cols = comp.sum(axis=0)
                    lo = max(0, int((xs.start // RCW + 1) * RCW) - xs.start - 47)
                    hi = min(len(cols), lo + 94)
                    cut = lo + int(np.argmin(cols[lo:hi]))
                    print(slug, 'ponte horizontal x=', xs.start + cut,
                          'px=', int(cols[cut]))
                    band = rgba[ys.start:ys.stop,
                                xs.start + cut - 1:xs.start + cut + 2]
                    band[comp[:, cut - 1:cut + 2], 3] = 0
                    cut_done = True
                    break
            if not cut_done:
                raise
    return poses_by_cell(rgba)


def build(slug):
    raw_path = sorted(glob.glob(str(OUT / SOURCES[slug] / '*.webp')))[0]
    raw = Image.open(raw_path).convert('RGB')  # tamanho da bruta; pose sobe sozinha
    rgba = proc.cut_white_background(np.asarray(raw))
    labels, found = separate(rgba, slug)

    poses = {}
    for idx in range(63):
        pose_labels, sl = found[idx]
        ys, xs = sl
        pose = rgba[ys, xs].copy()
        pose[..., 3] = np.where(np.isin(labels[ys, xs], pose_labels),
                                pose[..., 3], 0)
        img = Image.fromarray(pose, 'RGBA')
        poses[idx] = img.crop(img.getchannel('A').getbbox())
    for dst, src in REPAIRS.get(slug, {}).items():
        poses[dst] = poses[src].transpose(Image.FLIP_LEFT_RIGHT)
        print(slug, f'conserto: pose {dst} = espelho da {src}')

    print(slug, 'alturas brutas por linha:')
    for r in range(ROWS):
        print('  L%d' % (r + 1),
              [poses[r * COLS + c].height for c in range(COLS)])

    sheet = Image.new('RGBA', (SW, SH), (0, 0, 0, 0))
    for idx in range(63):
        img = poses[idx]
        scale = min(target_height(idx) / img.height,
                    (CW - 6) / img.width, (CH - 4) / img.height)
        size = (max(1, round(img.width * scale)),
                max(1, round(img.height * scale)))
        img = proc.resize_rgba(img, size)
        img = Image.fromarray(
            proc.defringe(np.asarray(img), thresh=70, iters=8, sat_max=70),
            'RGBA')
        ox, oy = (idx % COLS) * CW, (idx // COLS) * CH
        px = round(ox + CW / 2 - img.width / 2)
        py = oy + BASE - img.height
        px = max(ox, min(px, ox + CW - img.width))
        py = max(oy, min(py, oy + CH - img.height))
        sheet.alpha_composite(img, (px, py))
    (OUT / 'thumbs').mkdir(parents=True, exist_ok=True)
    (OUT / 'previas').mkdir(parents=True, exist_ok=True)
    sheet.save(OUT / f'{slug}-sheet.webp', 'WEBP', quality=92, method=6)
    thumb = proc.resize_rgba(sheet.crop((55, 0, 355, CH)), (150, 190))
    thumb.save(OUT / 'thumbs' / f'{slug}.webp', 'WEBP',
               quality=92, method=6)

    # Prévia: folha inteira em fundo escuro (contorno branco aparece).
    pw, ph, title_h = CW // 2, CH // 2, 64
    prev = Image.new('RGB', (pw * COLS, title_h + ph * ROWS), (10, 10, 18))
    d = ImageDraw.Draw(prev)
    font = ImageFont.truetype(
        '/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf', 40)
    d.text((16, 10), f'{NAMES[slug]} — v19, 63 poses (9x7)',
           fill=(220, 232, 255), font=font)
    small = sheet.resize((pw * COLS, ph * ROWS), Image.LANCZOS)
    prev.paste(small, (0, title_h), small)
    prev.save(OUT / 'previas' / f'{slug}.png')
    print(slug, 'ok', sheet.size)


if __name__ == '__main__':
    for slug in (sys.argv[1:] or list(SOURCES)):
        build(slug)
