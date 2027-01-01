#!/usr/bin/env python3
"""Revisão visual da integração: compõe calça/sapato de contraste
(mesma conta do cliente) em todas as combinações aprovadas e monta
folhas de contato por personagem para conferir tingimento de
rosto/cabelo/casaco, peça em pedaços e barra de casaco manchada.

Uso: python3 scripts/revisar-integracao.py [pasta-saida]
"""
import colorsys
import sys
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw

ROOT = Path(__file__).resolve().parent.parent
ASSETS = ROOT / 'client' / 'assets'
OUT = Path(sys.argv[1]) if len(sys.argv) > 1 else Path('/tmp/revisao-integracao')
CELL_W, CELL_H, COLS = 410, 380, 6
POSES = [0, 6, 10, 13, 17, 21, 26, 29, 32]  # frente/lado/costas/agachado/pulo
POSE_NAMES = ['frente', 'lado', 'costas', 'agach-frente', 'agach-lado',
              'agach-costas', 'pulo-frente', 'pulo-lado', 'pulo-costas']
# Cor alvo igual ao cliente (app.js): [matiz, saturação, escala, soma, teto]
C = {'vinho': (348, 0.42, 0.95, 0.01, 0.62),
     'azul': (212, 0.4, 0.82, 0.01, 0.5),
     'cinza': (220, 0.06, 1.2, 0.04, 0.62)}
# Cor diagnóstica forte (não é opção do jogo): magenta na calça e
# ciano no sapato denunciam máscara vazando ou em pedaços em qualquer
# pose/combinação, mesmo sobre calça preta.
DIAG_PANTS = (300, 0.85, 0.35, 0.38, 0.62)
DIAG_SHOES = (190, 0.9, 0.35, 0.38, 0.62)
CONTRAST = {slug: (DIAG_PANTS, DIAG_SHOES) for slug in
            ['gregory', 'jinx', 'bartolomeu', 'ekko', 'miracula',
             'valeria', 'serena', 'dante']}
SLUGS = ['gregory', 'jinx', 'bartolomeu', 'ekko', 'miracula',
         'valeria', 'serena', 'dante']


def recolor(rgba, mask, transforms):
    a = rgba.astype(np.float64)
    rgb, alpha = a[..., :3], a[..., 3]
    mx, mn = rgb.max(axis=2), rgb.min(axis=2)
    light = (mx + mn) / 2 / 255.0
    out = rgb.copy()
    for cat, (hue, sat, scale, add, cap) in transforms.items():
        sel = (mask == cat) & (alpha > 20)
        if not sel.any():
            continue
        l = np.minimum(cap, light[sel] * scale + add)
        # HSL -> RGB vetorizado (mesma conta do applyMaskColors)
        q = np.where(l < 0.5, l * (1 + sat), l + sat - l * sat)
        p = 2 * l - q
        h = hue / 360.0
        def hue2rgb(t):
            t = np.mod(t, 1.0)
            return np.select(
                [t < 1 / 6, t < 1 / 2, t < 2 / 3],
                [p + (q - p) * 6 * t, q, p + (q - p) * (2 / 3 - t) * 6],
                default=p)
        out[sel, 0] = hue2rgb(h + 1 / 3) * 255
        out[sel, 1] = hue2rgb(h) * 255
        out[sel, 2] = hue2rgb(h - 1 / 3) * 255
    return np.dstack([out, alpha]).astype(np.uint8)


def compose(slug, hair_i, top_i):
    base = f'{slug}-cabelo-{hair_i}-blusa-{top_i}'
    sheet = Image.open(ASSETS / f'{base}-sheet.webp').convert('RGBA')
    mask = np.asarray(Image.open(ASSETS / 'masks' / f'{base}-mask.webp')
                      .convert('RGBA'))[..., 0]
    pants, shoes = CONTRAST[slug]
    return Image.fromarray(recolor(np.asarray(sheet), mask,
                                   {180: pants, 240: shoes}), 'RGBA')


def contact(slug, hairs, out_name):
    cw, ch, label_w, head_h = 205, 190, 150, 22
    rows = [(h, t) for h in hairs for t in range(1, 5)]
    img = Image.new('RGB', (label_w + cw * len(POSES),
                            head_h + ch * len(rows)), (24, 28, 38))
    draw = ImageDraw.Draw(img)
    for j, name in enumerate(POSE_NAMES):
        draw.text((label_w + j * cw + 6, 5), name, fill=(220, 225, 235))
    for i, (h, t) in enumerate(rows):
        sheet = compose(slug, h, t)
        draw.text((6, head_h + i * ch + 8), f'{slug}\ncabelo-{h} blusa-{t}',
                  fill=(220, 225, 235))
        for j, idx in enumerate(POSES):
            ox, oy = (idx % COLS) * CELL_W, (idx // COLS) * CELL_H
            cell = sheet.crop((ox, oy, ox + CELL_W, oy + CELL_H)) \
                .resize((cw, ch), Image.LANCZOS)
            img.paste(cell, (label_w + j * cw, head_h + i * ch), cell)
    img.save(OUT / out_name)
    print(out_name, img.size, flush=True)


def thumbs(slug):
    cw, ch = 150, 190
    img = Image.new('RGB', (cw * 4, ch * 4 + 22), (24, 28, 38))
    draw = ImageDraw.Draw(img)
    draw.text((6, 5), f'{slug} miniaturas calca/sapato contraste',
              fill=(220, 225, 235))
    pants, shoes = CONTRAST[slug]
    for h in range(1, 5):
        for t in range(1, 5):
            base = f'{slug}-cabelo-{h}-blusa-{t}'
            thumb = Image.open(ASSETS / 'thumbs' / f'{base}.webp').convert('RGBA')
            mask = np.asarray(Image.open(
                ASSETS / 'masks' / 'thumbs' / f'{base}-mask.webp')
                .convert('RGBA'))[..., 0]
            comp = Image.fromarray(recolor(np.asarray(thumb), mask,
                                           {180: pants, 240: shoes}), 'RGBA')
            img.paste(comp, ((t - 1) * cw, 22 + (h - 1) * ch), comp)
    img.save(OUT / f'{slug}-miniaturas.png')
    print(f'{slug}-miniaturas.png', flush=True)


if __name__ == '__main__':
    OUT.mkdir(parents=True, exist_ok=True)
    only = sys.argv[2:] or SLUGS
    for slug in only:
        contact(slug, [1, 2], f'{slug}-cabelo12.png')
        contact(slug, [3, 4], f'{slug}-cabelo34.png')
        thumbs(slug)
