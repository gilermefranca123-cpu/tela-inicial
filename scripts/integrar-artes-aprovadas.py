#!/usr/bin/env python3
"""Integra as artes aprovadas dos 8 personagens no cliente.

Daniel aprovou, personagem por personagem, a folha de contato das 16
combinações cabelo x blusa desenhadas prontas (artes-aprovacao/<slug>/,
folhas-aprovadas/). Este script só liga essa arte no app, sem redesenhar
nem repintar cabelo/blusa:

1. copia cada folha aprovada para client/assets/ com nome sistemático
   <slug>-cabelo-<1-4>-blusa-<1-4>-sheet.webp (a ordem é a das opções
   do app: cabelo 1-4 x blusa 1-4, a 1ª de cada é a original);
2. copia as miniaturas aprovadas para client/assets/thumbs/ com o mesmo
   nome sistemático; as que faltam (Gregory, só 3 vieram aprovadas) são
   recortadas da pose parada da própria folha aprovada, como as demais;
3. gera a máscara de calça/sapato de cada folha (só categorias 180/240),
   pelo caminho atual (scripts/gerar-mascaras.py: direção da pose,
   componente, pele/rosto/cabelo protegidos, barra de casaco longo fora
   da calça), com predicado de cabelo/blusa da cor desenhada naquela
   folha para a calça/sapato nunca tingir cabelo, rosto ou casaco.

Cabelo e blusa NÃO têm máscara: a folha desenhada já é a combinação.
No jogo, calça/sapato compõem uma folha única ao carregar (ant bug).

Uso: python3 scripts/integrar-artes-aprovadas.py [slug ...]
(sem slug, integra os 8; com slugs, só eles — dá para rodar em paralelo)
"""
import hashlib
import importlib.util
import json
import shutil
from pathlib import Path

import numpy as np
from PIL import Image
from scipy import ndimage

ROOT = Path(__file__).resolve().parent.parent
ASSETS = ROOT / 'client' / 'assets'
APPROVED = ROOT / 'artes-aprovacao'
CELL_W, CELL_H, COLS = 410, 380, 6


def _load(name, rel):
    spec = importlib.util.spec_from_file_location(name, ROOT / rel)
    mod = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(mod)
    return mod


gm = _load('gerar_mascaras', 'scripts/gerar-mascaras.py')
proc = _load('processar_casaco', 'scripts/processar-casaco-vinho.py')
rng, palettes = gm.rng, gm.palettes()


def dark(vmax=0.42, smax=0.55):
    return lambda h, s, v: (v <= vmax) & (s <= smax)


# Predicado da cor desenhada da blusa, para ela ficar fora da calça.
TOP_PRED = {
    'vinho': lambda h, s, v: rng(h, s, v, 325, 12, 0.2, 1, 0.06, 0.85),
    'vinha': lambda h, s, v: rng(h, s, v, 325, 12, 0.2, 1, 0.06, 0.85),
    'verde': lambda h, s, v: rng(h, s, v, 42, 175, 0.07, 1, 0.06, 0.9),
    'azul': lambda h, s, v: rng(h, s, v, 185, 260, 0.12, 1, 0.05, 0.9),
    'preto': dark(), 'preta': dark(),
    'marrom': lambda h, s, v: rng(h, s, v, 8, 44, 0.15, 1, 0.08, 0.85),
    'roxa': lambda h, s, v: rng(h, s, v, 235, 330, 0.12, 1, 0.08, 0.8),
    'roxo': lambda h, s, v: rng(h, s, v, 235, 330, 0.12, 1, 0.08, 0.8),
    'verde-azulada': lambda h, s, v: rng(h, s, v, 132, 218, 0.12, 1, 0.08, 0.9),
    'verde-azulado': lambda h, s, v: rng(h, s, v, 150, 205, 0.15, 1, 0.08, 0.9),
}

# slug -> (tokens de cabelo na ordem das opções, tokens de blusa,
#          fração da altura até onde o cabelo desce por cabelo,
#          predicado de cabelo por opção ou None = paleta original)
CHARS = {
    'jinx': (['curto-cobre', 'longo-cobre', 'curto-preto', 'longo-preto'],
             ['preto', 'vinho', 'verde', 'azul'],
             [0.32, 0.58, 0.32, 0.58],
             [None, None, dark(0.42, 0.55), dark(0.42, 0.55)]),
    'bartolomeu': (['careca', 'curto-grisalho', 'barba-castanha', 'curto-castanho'],
                   ['verde', 'vinha', 'marrom', 'azul'],
                   [0.36, 0.36, 0.36, 0.36],
                   [None,
                    lambda h, s, v: (s <= 0.32) & (v >= 0.30),
                    lambda h, s, v: rng(h, s, v, 12, 45, 0.15, 0.7, 0.08, 0.55),
                    lambda h, s, v: rng(h, s, v, 12, 45, 0.15, 0.7, 0.08, 0.55)]),
    'ekko': (['baguncado-loiro', 'preso-loiro', 'baguncado-preto', 'preso-preto'],
             ['roxa', 'verde', 'vinha', 'azul'],
             [0.32, 0.32, 0.32, 0.32],
             [None, None, dark(0.4, 0.5), dark(0.4, 0.5)]),
    'miracula': (['longo-prateado', 'curto-prateado', 'longo-preto', 'curto-preto'],
                 ['verde', 'vinha', 'preta', 'azul'],
                 [0.58, 0.36, 0.58, 0.36],
                 [None, None, dark(0.42, 0.5), dark(0.42, 0.5)]),
    'valeria': (['trancas-pretas', 'curto-cacheado', 'trancas-vermelhas', 'curto-ruivo'],
                ['vinha', 'verde', 'azul', 'preta'],
                [0.55, 0.34, 0.55, 0.34],
                [None, None,
                 lambda h, s, v: rng(h, s, v, 335, 28, 0.25, 1, 0.08, 1),
                 lambda h, s, v: rng(h, s, v, 335, 28, 0.25, 1, 0.08, 1)]),
    'serena': (['solto-preto', 'preso-preto', 'solto-prateado', 'preso-prateado'],
               ['verde-azulado', 'vinho', 'roxo', 'preto'],
               [0.58, 0.42, 0.58, 0.42],
               [None, None,
                lambda h, s, v: (s <= 0.3) & (v >= 0.5),
                lambda h, s, v: (s <= 0.3) & (v >= 0.5)]),
    'dante': (['curto-preto', 'solto-preto', 'curto-grisalho', 'solto-grisalho'],
              ['marrom', 'preta', 'verde', 'vinha'],
              [0.36, 0.58, 0.36, 0.58],
              [None, None,
               lambda h, s, v: (s <= 0.32) & (v >= 0.3),
               lambda h, s, v: (s <= 0.32) & (v >= 0.3)]),
}
# Bartolomeu: a blusa 1 desenhada é a jaqueta verde-azulada (arquivo
# "...-verde-sheet"), não o verde genérico.
TOP_PRED_OVERRIDE = {('bartolomeu', 0): TOP_PRED['verde-azulada']}

# Gregory: folhas aprovadas com os nomes da época dos casacos desenhados.
GREGORY_SHEETS = [
    ['character-sheet.webp', 'character-hair1-casaco-vinho-sheet.webp',
     'character-hair1-casaco-verde-sheet.webp', 'character-hair1-casaco-azul-sheet.webp'],
    ['character-hair2-sheet.webp', 'character-hair2-casaco-vinho-sheet.webp',
     'character-hair2-casaco-verde-sheet.webp', 'character-hair2-casaco-azul-sheet.webp'],
    ['character-hair3-sheet.webp', 'character-hair3-casaco-vinho-sheet.webp',
     'character-hair3-casaco-verde-sheet.webp', 'character-hair3-casaco-azul-sheet.webp'],
    ['character-hair4-sheet.webp', 'character-hair4-casaco-vinho-sheet.webp',
     'character-hair4-casaco-verde-sheet.webp', 'character-hair4-casaco-azul-sheet.webp'],
]
GREGORY_TOPS = [None, 'vinho', 'verde', 'azul']  # blusa 1 = colete
GREGORY_FRAC = [0.34, 0.34, 0.58, 0.58]

# Blusa de cor parecida com a calça (preta/verde/marrom/azul): a
# máscara gerada na própria folha rouba pedaço da calça no agachado/
# pulo e a calça fica em pedaços. Nesses casos a máscara vem da blusa
# irmã de maior contraste do mesmo cabelo (poses alinhadas nas folhas
# aprovadas; conferido na revisão visual com cor diagnóstica).
# slug -> {blusa destino (1-4): blusa fonte da máscara (1-4)}
MASK_SOURCE = {
    # Bartolomeu blusa 2 (vinha) e 3 (marrom): cor da jaqueta perto
    # da calça marrom, máscara vem da blusa 1 (verde-azulada).
    'gregory': {3: 2}, 'jinx': {1: 2, 3: 2}, 'bartolomeu': {2: 1, 3: 1},
    'ekko': {4: 1}, 'miracula': {3: 2}, 'valeria': {2: 1, 4: 1},
    'serena': {4: 2}, 'dante': {2: 1, 3: 1},
}


def sheet_name(slug, hair_i, top_i):
    return f'{slug}-cabelo-{hair_i + 1}-blusa-{top_i + 1}-sheet.webp'


def thumb_name(slug, hair_i, top_i):
    return f'{slug}-cabelo-{hair_i + 1}-blusa-{top_i + 1}.webp'


def make_thumb(sheet_path, out_path):
    """Miniatura da pose parada, mesmo recorte das aprovadas."""
    sheet = Image.open(sheet_path).convert('RGBA')
    crop = sheet.crop((55, 0, 355, CELL_H))
    proc.resize_rgba(crop, (150, 190)).save(out_path, 'WEBP', quality=92, method=6)


def fix_pants_mask(slug, cell, cell_mask, idx, pal, top_key):
    """Corrige a calça do Bartolomeu/Ekko (bug relatado pelo Daniel).

    A zona fixa de cintura/bota cortava a calça numa linha reta no
    agachado/pulo (cintura da calça acima da zona) e no tornozelo do
    Ekko (calça desce até o tênis), deixando pedaço na cor original.
    Aqui a máscara cresce a partir da calça já detectada só por
    pixels da cor da calça daquela folha, sem entrar em pele, rosto,
    cabelo ou casaco, e componentes soltos na manga/punho saem.
    """
    if slug not in ('bartolomeu', 'ekko'):
        return cell_mask
    a = np.asarray(cell).astype(np.float64)
    rgb, alpha = a[..., :3], a[..., 3]
    H, W = alpha.shape
    h, s, v = gm.hsv(rgb)
    ys, xs = np.mgrid[0:H, 0:W]
    opaque = alpha > 20
    rows = np.where(opaque.any(axis=1))[0]
    cols = np.where(opaque.any(axis=0))[0]
    y0, y1, x0, x1 = rows[0], rows[-1] + 1, cols[0], cols[-1] + 1
    bh, bw = y1 - y0, x1 - x0
    wf, bf = gm.waist_boot(idx)
    waist, boot = y0 + wf * bh, y0 + bf * bh
    dirn = gm.direction(idx)
    skin_all = rng(h, s, v, 5, 48, 0.14, 0.9, 0.14, 1) & \
        (rgb[..., 0] > rgb[..., 1]) & (rgb[..., 1] >= rgb[..., 2] - 6)
    if slug == 'bartolomeu':
        skin_strong = skin_all & (v >= 0.34) & (s <= 0.72) & \
            ((rgb[..., 0] - rgb[..., 2]) >= 24)
    else:
        skin_strong = skin_all & (v >= 0.42) & (s <= 0.68)
    top_pred = pal[top_key](h, s, v)
    pants = cell_mask == 180
    shoes = cell_mask == 240

    def drop_bad(p):
        # Pontinhos e punho/manga tingidos: componente pequeno ou
        # lateral de frente/costas que não encosta no centro da calça.
        labels, n = ndimage.label(p, np.ones((3, 3)))
        if not n:
            return p
        sizes = np.bincount(labels.ravel())
        drop = []
        for i in range(1, n + 1):
            comp = labels == i
            yy, xx = np.where(comp)
            lateral = dirn != 'side' and (
                xx.mean() < x0 + 0.17 * bw or xx.mean() > x1 - 0.17 * bw)
            central = ((xx > x0 + 0.33 * bw) & (xx < x1 - 0.33 * bw)).any()
            if sizes[i] < 250 or (lateral and not central
                                  and yy.max() < boot + 0.02 * bh):
                drop.append(i)
        return p & ~np.isin(labels, drop) if drop else p

    pants = drop_bad(pants)
    # Zonas de mão (mesmas elipses do gerar-mascaras): pele ali nunca
    # é calça, mesmo com a mão encostada na coxa.
    cx = (x0 + x1) / 2

    def ellipse(ex, ey, rx, ry):
        return (((xs - ex) / max(10, rx)) ** 2 +
                ((ys - ey) / max(10, ry)) ** 2) < 1
    if dirn == 'side':
        # Agachado de lado a mão desce até a coxa; em pé/pulo a zona
        # maior comeria camisa/coxa.
        cy, ry = (waist + 0.08 * bh, 0.12 * bh) if 13 <= idx <= 24 \
            else (waist + 0.04 * bh, 0.09 * bh)
        hand_zone = ellipse(x0 + 0.13 * bw, y0 + 0.17 * bh,
                            0.2 * bw, 0.11 * bh)
        if idx <= 24:  # no pulo a mão está longe da calça
            hand_zone |= ellipse(cx + 0.18 * bw, cy, 0.14 * bw, ry) | \
                ellipse(x0 + 0.08 * bw, waist + 0.05 * bh, 0.12 * bw, 0.1 * bh)
    elif idx > 24:
        hand_zone = np.zeros_like(opaque)
    else:
        hand_zone = ellipse(x0 + 0.07 * bw, waist + 0.09 * bh,
                            0.15 * bw, 0.12 * bh) | \
            ellipse(x1 - 0.07 * bw, waist + 0.09 * bh, 0.15 * bw, 0.12 * bh)
    hand_skin = rng(h, s, v, 5, 48, 0.05, 0.9, 0.18, 1) & \
        (rgb[..., 0] >= rgb[..., 1]) & (rgb[..., 1] >= rgb[..., 2] - 10)
    edge_hand = hand_skin & hand_zone
    pants = pants & ~edge_hand

    up = 0.05 if idx <= 12 else 0.16 if idx <= 24 else 0.14
    down = 0.13 if slug == 'ekko' else 0.03
    zone = (ys >= waist - up * bh) & (ys < boot + down * bh)
    if slug == 'bartolomeu':
        # Tecido marrom da calça; fora a camisa mostarda e a pele.
        cand = rng(h, s, v, 8, 46, 0.18, 1, 0.06, 0.92) & \
            ~rng(h, s, v, 44, 60, 0.45, 1, 0.4, 1) & \
            (rgb[..., 0] >= rgb[..., 1]) & (rgb[..., 1] >= rgb[..., 2] - 10) & \
            (rgb[..., 0] < 1.9 * rgb[..., 1] + 20)  # fora o vermelho vinha
    else:
        # Só o jeans azul: escuro genérico pegava barra de jaqueta e
        # camiseta. A sombra da calça é azulada e entra; o resto do
        # buraco fechado é preenchido mais abaixo.
        cand = rng(h, s, v, 190, 265, 0.10, 1, 0.04, 0.85)
    # Pele clara bloqueia o crescimento (mão do Bartolomeu tem a cor
    # da calça); o brilho da calça que ficar de fora é buraco fechado
    # e entra no preenchimento, menos nas zonas de mão.
    if slug == 'bartolomeu':
        # Só nas laterais: no centro, pele clara é brilho da calça
        # (pedaço marrom na coxa) e a mão já está na zona de mão.
        skin_block = skin_all & (v >= 0.30) & (s <= 0.70) & \
            ((rgb[..., 0] - rgb[..., 2]) >= 18) & \
            ((xs < x0 + 0.18 * bw) | (xs > x1 - 0.18 * bw))
    else:
        skin_block = skin_strong
    cand = opaque & zone & cand & ~skin_block & ~edge_hand & \
        ~top_pred & ~pants
    # A calça só toma do sapato a barra na cor forte da calça; sapato
    # azulado/marrom escuro continua sapato.
    if slug == 'ekko':
        strong = rng(h, s, v, 190, 265, 0.25, 1, 0.04, 0.85)
    else:
        strong = v >= 0.35
    cand = cand & ~(shoes & (ys >= boot) & ~strong)
    # Cresce encostando na calça (até 5px, para atravessar o contorno
    # escuro do cinto): não pula para manga, mão ou fundo.
    labels, n = ndimage.label(cand, np.ones((3, 3)))
    if n:
        near = ndimage.binary_dilation(pants, np.ones((3, 3)),
                                       iterations=5)
        keep = np.unique(labels[near & cand])
        keep = keep[keep > 0]
        if len(keep):
            pants = pants | np.isin(labels, keep)
    pants = drop_bad(pants)
    # Buraco fechado dentro da calça (pedaço na cor original no meio
    # da coxa) entra, sem invadir pele.
    holes = ndimage.binary_fill_holes(pants) & ~pants & opaque & \
        zone & ~edge_hand & ~top_pred
    pants |= holes
    pants = pants & ~edge_hand
    # Ponta da jaqueta na lateral, na cor da blusa, não é calça.
    pants = pants & ~(top_pred & (ys < waist + 0.08 * bh) &
                      ((xs < x0 + 0.38 * bw) | (xs > x1 - 0.38 * bw)))
    # A pintura não sobe além da calça (bug relatado pelo Daniel):
    # a zona da cintura cortava reto e pegava a camisa (mostarda do
    # Bartolomeu, cinza do Ekko), a barra do casaco e o cinto/bolsos
    # do Bartolomeu. Na faixa do topo, só fica pixel da cor real da
    # calça daquela folha (mais a fresta de contorno encostada nela);
    # o contorno da calça passa a seguir o desenho, não a linha reta.
    if slug == 'bartolomeu':
        # Calça marrom clara; fora camisa mostarda (clara e saturada),
        # cinto/bolsos de couro (escuros e saturados) e pele.
        strict = rng(h, s, v, 14, 44, 0.10, 0.58, 0.16, 0.72) & \
            (rgb[..., 0] >= rgb[..., 1]) & (rgb[..., 1] >= rgb[..., 2])
    else:
        # Jeans azul; fora camisa cinza (sem saturação) e jaqueta roxa.
        strict = rng(h, s, v, 190, 262, 0.16, 1, 0.04, 0.85) & \
            (rgb[..., 2] >= rgb[..., 1] + 4)
    strict = opaque & strict & ~edge_hand
    near_strict = ndimage.binary_dilation(strict, np.ones((3, 3)),
                                          iterations=2)
    top_band = ys < waist + 0.14 * bh
    pants = pants & ~(top_band & ~near_strict)
    # A barra da calça que a máscara antiga chamou de sapato volta
    # para a calça; o resto do sapato fica, com buracos fechados.
    shoes = shoes & ~pants
    shoe_holes = ndimage.binary_fill_holes(shoes) & ~shoes & opaque & \
        ~pants & ~skin_strong & (ys >= boot - 0.08 * bh)
    labels, n = ndimage.label(shoe_holes, np.ones((3, 3)))
    if n:
        sizes = np.bincount(labels.ravel())
        small = [i for i in range(1, n + 1) if sizes[i] <= 900]
        if small:
            shoes |= np.isin(labels, small)
    out = np.where((cell_mask == 180) | (cell_mask == 240), 0, cell_mask)
    out[pants] = 180
    out[shoes] = 240
    return out


def build_mask(slug, hair_i, top_i, sheet_path, hair_pred, top_pred,
               top_key, protect_hair, hair_frac):
    pal = dict(palettes[slug])
    if hair_pred is not None:
        pal['hair'] = hair_pred
    pal[top_key] = top_pred
    name = sheet_name(slug, hair_i, top_i)
    gm.HAIR_FRAC[name] = hair_frac
    sheet = Image.open(sheet_path).convert('RGBA')
    assert sheet.size == (2460, 2280), (sheet_path, sheet.size)
    mask = np.zeros((sheet.height, sheet.width), np.uint8)
    for idx in range(34):
        ox, oy = (idx % COLS) * CELL_W, (idx // COLS) * CELL_H
        cell = sheet.crop((ox, oy, ox + CELL_W, oy + CELL_H))
        cell_mask = gm.mask_cell(cell, idx, pal, top_key, protect_hair,
                                 slug, name)
        cell_mask = fix_pants_mask(slug, cell, cell_mask, idx, pal, top_key)
        # Só calça/sapato: cabelo (60) e blusa (120) são arte desenhada.
        mask[oy:oy + CELL_H, ox:ox + CELL_W] = np.where(
            (cell_mask == 180) | (cell_mask == 240), cell_mask, 0)
    rgba = np.zeros((sheet.height, sheet.width, 4), np.uint8)
    rgba[..., 0] = mask
    rgba[..., 3] = np.where(mask > 0, 255, 0)
    out = ASSETS / 'masks' / name.replace('-sheet.webp', '-mask.webp')
    Image.fromarray(rgba, 'RGBA').save(out, 'WEBP', lossless=True, method=6)
    thumb_mask = Image.fromarray(rgba, 'RGBA').crop((55, 0, 355, CELL_H)) \
        .resize((150, 190), Image.NEAREST)
    thumb_out = ASSETS / 'masks' / 'thumbs' / \
        thumb_name(slug, hair_i, top_i).replace('.webp', '-mask.webp')
    thumb_mask.save(thumb_out, 'WEBP', lossless=True, method=6)
    counts = {int(k): int((mask == k).sum()) for k in (180, 240)}
    print(name, counts, flush=True)
    return counts


def integrate(slug, hair_i, top_i, src_sheet, src_thumb,
              hair_pred, top_pred, top_key, protect_hair, hair_frac):
    dst_sheet = ASSETS / sheet_name(slug, hair_i, top_i)
    shutil.copyfile(src_sheet, dst_sheet)
    dst_thumb = ASSETS / 'thumbs' / thumb_name(slug, hair_i, top_i)
    if src_thumb and Path(src_thumb).exists():
        shutil.copyfile(src_thumb, dst_thumb)
    else:
        make_thumb(dst_sheet, dst_thumb)
    return build_mask(slug, hair_i, top_i, dst_sheet, hair_pred, top_pred,
                      top_key, protect_hair, hair_frac)


def main(only=None):
    (ASSETS / 'thumbs').mkdir(parents=True, exist_ok=True)
    (ASSETS / 'masks' / 'thumbs').mkdir(parents=True, exist_ok=True)
    total = 0
    # Gregory (personagem 1)
    base = APPROVED / 'gregory' / 'folhas-aprovadas'
    for hair_i in range(4) if not only or 'gregory' in only else []:
        for top_i in range(4):
            src = base / GREGORY_SHEETS[hair_i][top_i]
            thumb = None
            if hair_i == 3 and top_i > 0:
                thumb = base / 'thumbs' / \
                    f'gregory-tranca-casaco-{GREGORY_TOPS[top_i]}.webp'
            top_key = 'top-colete' if top_i == 0 else 'top'
            top_pred = palettes['gregory']['top-colete'] if top_i == 0 \
                else TOP_PRED[GREGORY_TOPS[top_i]]
            integrate('gregory', hair_i, top_i, src, thumb, None, top_pred,
                      top_key, f'cabelo-{min(hair_i + 1, 3)}',
                      GREGORY_FRAC[hair_i])
            total += 1
    # Demais personagens
    for slug, (hairs, tops, fracs, hair_preds) in CHARS.items():
        if only and slug not in only:
            continue
        base = APPROVED / slug / 'folhas-aprovadas'
        for hair_i, hair in enumerate(hairs):
            for top_i, top in enumerate(tops):
                src = base / f'{slug}-{hair}-{top}-sheet.webp'
                thumb = base / 'thumbs' / f'{slug}-{hair}-{top}.webp'
                top_pred = TOP_PRED_OVERRIDE.get((slug, top_i), TOP_PRED[top])
                integrate(slug, hair_i, top_i, src, thumb,
                          hair_preds[hair_i], top_pred, 'top', None,
                          fracs[hair_i])
                total += 1
    for slug, mapping in MASK_SOURCE.items():
        if only and slug not in only:
            continue
        for hair_i in range(4):
            for dst_top, src_top in mapping.items():
                src = f'{slug}-cabelo-{hair_i + 1}-blusa-{src_top}'
                dst = f'{slug}-cabelo-{hair_i + 1}-blusa-{dst_top}'
                shutil.copyfile(ASSETS / 'masks' / f'{src}-mask.webp',
                                ASSETS / 'masks' / f'{dst}-mask.webp')
                shutil.copyfile(
                    ASSETS / 'masks' / 'thumbs' / f'{src}-mask.webp',
                    ASSETS / 'masks' / 'thumbs' / f'{dst}-mask.webp')
                print(f'máscara de {dst} vinda de {src} (contraste)')
    if not only:
        update_assets_json()
    print(f'{total} folhas integradas')


SLUGS = ['gregory', 'jinx', 'bartolomeu', 'ekko', 'miracula',
         'valeria', 'serena', 'dante']


def update_assets_json():
    """Manifesto: geometria/mapa como estavam; folhas = as 128 aprovadas."""
    path = ASSETS / 'assets.json'
    data = json.loads(path.read_text())
    folhas = []
    for i, slug in enumerate(SLUGS):
        for hair_i in range(4):
            for top_i in range(4):
                name = sheet_name(slug, hair_i, top_i)
                blob = (ASSETS / name).read_bytes()
                folhas.append({
                    'personagemId': f'personagem-{i + 1}', 'personagem': slug,
                    'cabeloId': f'cabelo-{hair_i + 1}',
                    'blusaId': f'blusa-{top_i + 1}', 'arquivo': name,
                    'bytes': len(blob),
                    'sha256': hashlib.sha256(blob).hexdigest(),
                    'larguraPx': 2460, 'alturaPx': 2280})
    data['versao'] = 2
    data['descricao'] = (
        'Arte do jogo Tela Inicial (versão baixável): 128 folhas de poses '
        'desenhadas aprovadas pelo Daniel (8 personagens x 4 cabelos x 4 '
        'blusas, conferir pelo sha256), mapa da casa em imagem única '
        'pré-renderizada e a geometria exata usada no jogo (poses, mundo, '
        'início, portas e colisores).')
    data['folhasDePoses'] = folhas
    path.write_text(json.dumps(data, ensure_ascii=False, indent=1) + '\n')
    print(f'assets.json atualizado: {len(folhas)} folhas')


if __name__ == '__main__':
    import sys
    main(sys.argv[1:] or None)
