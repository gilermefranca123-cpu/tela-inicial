#!/usr/bin/env python3
"""Gera máscaras (v2: direção da pose + componente + pele protegida) de peça (cabelo/blusa/calça/sapato) das folhas base.

Caminho aprovado sem repintar rosto/cabelo: a arte de cada estilo já
vem desenhada (folha base); as variantes de cor são aplicadas ao
carregar, uma vez, só nos pixels da máscara daquela peça, compondo
uma folha única (ant bug). A máscara é gerada aqui, fora do jogo,
com zona por pose + cor da peça + proteção de rosto/pele, e pode ser
conferida visualmente antes de publicar.

Categorias no canal R: 60 cabelo, 120 blusa/casaco, 180 calça,
240 sapato. Uso: python3 scripts/gerar-mascaras.py
"""
import colorsys
import importlib.util
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw
from scipy import ndimage

ROOT = Path(__file__).resolve().parent.parent
ASSETS = ROOT / 'client' / 'assets'
CELL_W, CELL_H, COLS = 410, 380, 6

_spec = importlib.util.spec_from_file_location(
    'roupas', ROOT / 'scripts' / 'gerar-roupas-gregory.py')
roupas = importlib.util.module_from_spec(_spec)
_spec.loader.exec_module(roupas)


def hsv(rgb):
    """rgb float Nx3 (0..255) -> h (graus), s, v (0..1)."""
    a = rgb / 255.0
    mx, mn = a.max(axis=-1), a.min(axis=-1)
    d = mx - mn
    h = np.zeros_like(mx)
    nz = d > 1e-6
    r, g, b = a[..., 0], a[..., 1], a[..., 2]
    dd = np.maximum(d, 1e-6)
    h = np.where(nz & (mx == r), (60 * ((g - b) / dd) + 360) % 360, h)
    h = np.where(nz & (mx == g), 60 * ((b - r) / dd) + 120, h)
    h = np.where(nz & (mx == b), 60 * ((r - g) / dd) + 240, h)
    s = np.where(mx > 0, d / np.maximum(mx, 1e-6), 0)
    return h, s, mx


def rng(h, s, v, h0, h1, s0, s1, v0, v1):
    if h0 <= h1:
        hm = (h >= h0) & (h <= h1)
    else:
        hm = (h >= h0) | (h <= h1)
    return hm & (s >= s0) & (s <= s1) & (v >= v0) & (v <= v1)


# Paletas por personagem: predicados HSV de cada peça na arte original.
def palettes():
    dark = lambda h, s, v, vmax=0.42, smax=0.45: (v <= vmax) & (s <= smax)
    return {
        'gregory': {
            'hair': lambda h, s, v: dark(h, s, v, 0.5, 0.4) | ((s <= 0.28) & (v >= 0.45)),
            'top-colete': lambda h, s, v: dark(h, s, v, 0.42, 0.42),
            'top-vinho': lambda h, s, v: rng(h, s, v, 325, 12, 0.22, 1, 0.08, 0.75),
            'top-verde': lambda h, s, v: rng(h, s, v, 42, 175, 0.07, 1, 0.06, 0.85),
            'pants': lambda h, s, v: dark(h, s, v, 0.45, 0.5),
            'shoes': lambda h, s, v: dark(h, s, v, 0.5, 0.55),
        },
        'jinx': {
            'hair': lambda h, s, v: rng(h, s, v, 5, 40, 0.18, 1, 0.1, 1),
            'top': lambda h, s, v: dark(h, s, v, 0.42, 0.55),
            'pants': lambda h, s, v: dark(h, s, v, 0.38, 0.55),
            'shoes': lambda h, s, v: dark(h, s, v, 0.45, 0.6),
        },
        'bartolomeu': {
            'hair': lambda h, s, v: ((s <= 0.32) & (v >= 0.32)) |
                                    rng(h, s, v, 12, 45, 0.15, 0.7, 0.08, 0.5),
            'top': lambda h, s, v: rng(h, s, v, 132, 218, 0.14, 1, 0.08, 0.9),
            'pants': lambda h, s, v: rng(h, s, v, 8, 44, 0.12, 1, 0.08, 0.92),
            'shoes': lambda h, s, v: rng(h, s, v, 8, 48, 0.08, 1, 0.04, 0.92),
        },
        'ekko': {
            'hair': lambda h, s, v: rng(h, s, v, 20, 70, 0.08, 1, 0.1, 1),
            'top': lambda h, s, v: rng(h, s, v, 240, 330, 0.15, 1, 0.1, 0.7),
            'pants': lambda h, s, v: rng(h, s, v, 190, 260, 0.08, 1, 0.05, 0.8) | dark(h, s, v, 0.42, 0.5),
            'shoes': lambda h, s, v: (s <= 0.48) & (v <= 0.95),
        },
        'miracula': {
            'hair': lambda h, s, v: (s <= 0.26) & (v >= 0.26),
            'top': lambda h, s, v: rng(h, s, v, 70, 185, 0.07, 1, 0.03, 0.85),
            'pants': lambda h, s, v: dark(h, s, v, 0.48, 0.5),
            'shoes': lambda h, s, v: dark(h, s, v, 0.5, 0.55),
        },
        'valeria': {
            'hair': lambda h, s, v: dark(h, s, v, 0.32, 0.45),
            'top': lambda h, s, v: rng(h, s, v, 328, 10, 0.28, 1, 0.1, 0.85),
            'pants': lambda h, s, v: dark(h, s, v, 0.38, 0.55),
            'shoes': lambda h, s, v: dark(h, s, v, 0.45, 0.6),
        },
        'serena': {
            'hair': lambda h, s, v: dark(h, s, v, 0.3, 0.28) |
                                    ((s <= 0.3) & (v >= 0.55)),
            'top': lambda h, s, v: rng(h, s, v, 150, 205, 0.18, 1, 0.1, 0.85),
            'pants': lambda h, s, v: dark(h, s, v, 0.38, 0.55),
            'shoes': lambda h, s, v: dark(h, s, v, 0.45, 0.6),
        },
        'dante': {
            'hair': lambda h, s, v: dark(h, s, v, 0.34, 0.45),
            'top': lambda h, s, v: rng(h, s, v, 10, 40, 0.32, 1, 0.08, 0.68),
            'pants': lambda h, s, v: dark(h, s, v, 0.38, 0.55),
            'shoes': lambda h, s, v: dark(h, s, v, 0.48, 0.6),
        },
    }


# Folhas base que ganham máscara: (personagem, chave da blusa, folha,
# miniatura, cabelo p/ zona protegida do Gregory ou None)
SHEETS = []
for hair in (1, 2, 3):
    SHEETS.append(('gregory', 'top-colete',
                   {1: 'character-sheet.webp', 2: 'character-hair2-sheet.webp',
                    3: 'character-hair3-sheet.webp'}[hair],
                   f'gregory-{["preso", "curto", "solto"][hair - 1]}.webp',
                   f'cabelo-{hair}'))
    SHEETS.append(('gregory', 'top-vinho',
                   f'character-hair{hair}-casaco-vinho-sheet.webp',
                   f'gregory-{["preso", "curto", "solto"][hair - 1]}-casaco-vinho.webp',
                   None))
    SHEETS.append(('gregory', 'top-verde',
                   f'character-hair{hair}-casaco-verde-sheet.webp',
                   f'gregory-{["preso", "curto", "solto"][hair - 1]}-casaco-verde.webp',
                   None))
SHEETS.append(('gregory', 'top-colete', 'character-hair4-sheet.webp',
               'gregory-tranca.webp', 'cabelo-3'))
SHEETS.append(('gregory', 'top-vinho', 'character-hair4-casaco-vinho-sheet.webp',
               'gregory-tranca-casaco-vinho.webp', None))
SHEETS.append(('gregory', 'top-verde', 'character-hair4-casaco-verde-sheet.webp',
               'gregory-tranca-casaco-verde.webp', None))
for char, base, alt, thumb, thumb_alt in [
        ('jinx', 'character2-sheet.webp', 'character2-hair2-sheet.webp',
         'jinx.webp', 'jinx-longo.webp'),
        ('bartolomeu', 'character3-sheet.webp', 'character3-hair2-sheet.webp',
         'bartolomeu.webp', 'bartolomeu-cabelo.webp'),
        ('ekko', 'character4-sheet.webp', 'character4-hair2-sheet.webp',
         'ekko.webp', 'ekko-preso.webp'),
        ('miracula', 'character5-sheet.webp', 'character5-hair2-sheet.webp',
         'miracula.webp', 'miracula-curto.webp'),
        ('valeria', 'character6-sheet.webp', 'character6-hair2-sheet.webp',
         'valeria.webp', 'valeria-curto.webp'),
        ('serena', 'character7-sheet.webp', 'character7-hair2-sheet.webp',
         'serena.webp', 'serena-preso.webp'),
        ('dante', 'character8-sheet.webp', 'character8-hair2-sheet.webp',
         'dante.webp', 'dante-solto.webp')]:
    SHEETS.append((char, 'top', base, thumb, None))
    SHEETS.append((char, 'top', alt, thumb_alt, None))


HAIR_FRAC = {
    'character2-sheet.webp': 0.32, 'character2-hair2-sheet.webp': 0.58,
    'character3-sheet.webp': 0.36, 'character3-hair2-sheet.webp': 0.36,
    'character4-sheet.webp': 0.32, 'character4-hair2-sheet.webp': 0.32,
    'character5-sheet.webp': 0.58, 'character5-hair2-sheet.webp': 0.36,
    'character6-sheet.webp': 0.55, 'character6-hair2-sheet.webp': 0.34,
    'character7-sheet.webp': 0.58, 'character7-hair2-sheet.webp': 0.42,
    'character8-sheet.webp': 0.36, 'character8-hair2-sheet.webp': 0.58,
}


def waist_boot(idx):
    if idx <= 8:
        return 0.47, 0.78
    if idx <= 12:
        return 0.455, 0.78
    if idx <= 16:
        return 0.595, 0.80
    if idx <= 20:
        return 0.575, 0.80
    if idx <= 24:
        return 0.615, 0.80
    return 0.55, 0.80


def direction(idx):
    if idx <= 4 or 13 <= idx <= 16 or 25 <= idx <= 27:
        return 'front'
    if idx <= 8 or 17 <= idx <= 20 or 28 <= idx <= 30:
        return 'side'
    return 'back'


# Personagens de casaco longo: a barra do casaco desce abaixo da
# cintura e NÃO é calça (era a mancha na barra de Jinx/Serena).
LONG_COAT = {'jinx', 'serena'}


def _clean(mask, allowed, min_size, fill_max=4000, core=None):
    """Mantém só componentes de verdade da peça e fecha buracos.

    Componente pequeno isolado (miçanga, olho, mão solta na cor da
    peça) sai; buraco interno pequeno (brilho/fold que a paleta não
    pegou) entra, sem invadir pele/cabelo/fundo (allowed).
    """
    if not mask.any():
        return mask
    labels, n = ndimage.label(mask, np.ones((3, 3)))
    if n:
        sizes = np.bincount(labels.ravel())
        keep = [i for i in range(1, n + 1) if sizes[i] >= min_size
                and (core is None or (labels[core] == i).any())]
        mask = np.isin(labels, keep) if keep else np.zeros_like(mask)
    if mask.any() and fill_max:
        holes = ndimage.binary_fill_holes(mask) & ~mask & allowed
        labels, n = ndimage.label(holes, np.ones((3, 3)))
        if n:
            sizes = np.bincount(labels.ravel())
            small = [i for i in range(1, n + 1) if sizes[i] <= fill_max]
            if small:
                mask = mask | np.isin(labels, small)
    # Fecha frestas de contorno/brilho dentro da peça, sem sair dela.
    closed = ndimage.binary_closing(mask, np.ones((3, 3)), iterations=2)
    return mask | (closed & allowed)



def _drop_skin_extremities(mask, skin_strong, x0, x1, y0, bh, bw):
    """Tira rosto/mão da máscara sem tirar o brilho da peça.

    Pele forte dentro da máscara: componente pequeno na ponta da
    silhueta (rosto em cima, mão nas laterais) sai; brilho de couro
    no meio do tronco/perna fica (era o remendo do Dante/Bartolomeu).
    """
    cand = mask & skin_strong
    if not cand.any():
        return mask
    labels, n = ndimage.label(cand, np.ones((3, 3)))
    drop = []
    for i in range(1, n + 1):
        comp = labels == i
        size = int(comp.sum())
        if size >= 1400:
            continue
        yy, xx = np.where(comp)
        cxm, cym = xx.mean(), yy.mean()
        if cxm < x0 + 0.12 * bw or cxm > x1 - 0.12 * bw or cym < y0 + 0.2 * bh:
            drop.append(i)
    if drop:
        mask = mask & ~np.isin(labels, drop)
    return mask


def mask_cell(cell, idx, pal, top_key, protect_hair, char='?', sheet_name=''):
    a = np.asarray(cell).astype(np.float64)
    rgb, alpha = a[..., :3], a[..., 3]
    H, W = alpha.shape
    h, s, v = hsv(rgb)
    ys, xs = np.mgrid[0:H, 0:W]
    opaque = alpha > 20
    if not opaque.any():
        return np.zeros((H, W), np.uint8)
    rows = np.where(opaque.any(axis=1))[0]
    cols = np.where(opaque.any(axis=0))[0]
    y0, y1, x0, x1 = rows[0], rows[-1] + 1, cols[0], cols[-1] + 1
    bh, bw = y1 - y0, x1 - x0
    cx = (x0 + x1) / 2
    wf, bf = waist_boot(idx)
    waist, boot = y0 + wf * bh, y0 + bf * bh
    neck = y0 + 0.20 * bh
    dirn = direction(idx)
    long_coat = char in LONG_COAT
    hem_frac = 0.94 if 13 <= idx <= 24 else 0.84 if idx >= 25 else 0.76
    hem = y0 + hem_frac * bh if long_coat else waist + 0.06 * bh

    # --- pele: nunca entra em peça nenhuma ---
    # Pele tem matiz quente e r>g>b. Jaqueta/calça marrom têm cor
    # parecida, então a proteção forte é por componente mais abaixo;
    # aqui só o que é pele com certeza (mais clara que o couro).
    skin_all = rng(h, s, v, 5, 48, 0.14, 0.9, 0.14, 1) & \
        (rgb[..., 0] > rgb[..., 1]) & (rgb[..., 1] >= rgb[..., 2] - 6)
    skin_strong = skin_all & (v >= 0.42) & (s <= 0.68)
    if char in ('dante', 'bartolomeu', 'valeria'):
        # Pele mais escura / couro marrom: limiar mais baixo, e a
        # limpeza por componente tira o resto do rosto/mão.
        skin_strong = skin_all & (v >= 0.36) & (s <= 0.72) & \
            ((rgb[..., 0] - rgb[..., 2]) >= 28)
    # Rosto: elipse na cabeça. De frente/costas a cabeça é no centro;
    # de lado/pulo ela fica na ponta direita da silhueta.
    if dirn == 'side':
        face_cx = x1 - 0.13 * bw
        face_cy = y0 + (0.23 if 13 <= idx <= 24 else 0.15) * bh
    else:
        face_cx, face_cy = cx, y0 + 0.15 * bh
    face = (((xs - face_cx) / max(14, 0.115 * bw)) ** 2 +
            ((ys - face_cy) / max(13, 0.075 * bh)) ** 2) < 1
    if dirn == 'back':
        face = np.zeros((H, W), bool)  # costas: gola/capuz não é rosto
    skin = skin_strong | (face & skin_all)
    def ellipse(ex, ey, rx, ry):
        return (((xs - ex) / max(10, rx)) ** 2 + ((ys - ey) / max(10, ry)) ** 2) < 1
    if dirn == 'side':
        hand_zone = ellipse(x0 + 0.13 * bw, y0 + 0.17 * bh, 0.2 * bw, 0.11 * bh) | \
            ellipse(cx + 0.18 * bw, waist + 0.04 * bh, 0.12 * bw, 0.07 * bh)
    else:
        hand_zone = ellipse(x0 + 0.07 * bw, waist + 0.09 * bh, 0.13 * bw, 0.1 * bh) | \
            ellipse(x1 - 0.07 * bw, waist + 0.09 * bh, 0.13 * bw, 0.1 * bh)
    neck_zone = ellipse(face_cx, y0 + 0.24 * bh, 0.09 * bw, 0.07 * bh) \
        if dirn != 'back' else np.zeros((H, W), bool)
    skin_zone = (hand_zone | neck_zone) & skin_all
    protect = np.zeros((H, W), bool)
    if protect_hair:
        m = Image.new('L', (W, H), 0)
        poly = roupas.PROTECT[protect_hair][roupas._group(idx)]
        ImageDraw.Draw(m).polygon(
            [(x * W / CELL_W, y * H / CELL_H) for x, y in poly], fill=255)
        protect = np.asarray(m) > 0

    # --- cabelo ---
    hair_limit = y0 + HAIR_FRAC.get(sheet_name, 0.58) * bh
    if 'casaco' in sheet_name:
        # Folha de casaco desenhado: cabelo não é recolorido, e a
        # máscara dele não pode roubar casaco/calça (verde-musgo
        # entrava no predicado de cabelo e a calça ficava em pedaços).
        hair_limit = y0 + 0.34 * bh
    hair_min = y0 + (0.185 * bh if sheet_name == 'character3-sheet.webp' else 0)
    hair_skin = face & skin_all & (s < (0.52 if char == 'ekko' else 0.4))
    hair = opaque & ~hair_skin & \
        (ys >= hair_min) & (ys < hair_limit) & pal['hair'](h, s, v)
    if char != 'gregory' and dirn == 'front':
        # De frente, abaixo do pescoço o centro do tronco é blusa;
        # mechas longas ficam nas laterais. De costas o centro É o
        # cabelo longo (era o cabelo voltando à cor original atrás).
        hair = hair & ~((ys > neck) & (np.abs(xs - cx) < 0.2 * bw))
    if char == 'gregory' and protect_hair:
        hair = hair & protect
    hair = _clean(hair, opaque & ~hair_skin & ~skin_zone, min_size=60, fill_max=2500,
                  core=ys < neck + 0.04 * bh)

    # --- blusa/casaco ---
    top_pred = pal[top_key](h, s, v)
    if top_key == 'top-colete':
        # Camisa creme do Gregory: clara e pouco saturada, matiz
        # amarelado — diferente da pele (mais saturada/avermelhada).
        top_pred = top_pred | rng(h, s, v, 28, 68, 0.04, 0.32, 0.45, 1)
    if char == 'dante':
        # Camiseta creme não é jaqueta.
        top_pred = top_pred & ~rng(h, s, v, 28, 60, 0.05, 0.45, 0.5, 1)
    torso = (ys > neck * 0.72) & (ys < waist + 10)
    # Mangas descem abaixo da cintura nas laterais (frente/costas) e
    # no braço estendido (lado/pulo, metade de cima da silhueta).
    sleeves = (ys >= waist) & (ys < waist + 0.17 * bh) & \
        ((np.abs(xs - cx) > 0.24 * bw) | (dirn == 'side'))
    coat_tail = np.zeros((H, W), bool)
    if long_coat:
        if dirn == 'back':
            coat_tail = (ys >= waist) & (ys < hem)
        elif dirn == 'front':
            coat_tail = (ys >= waist) & (ys < hem) & (np.abs(xs - cx) > 0.2 * bw)
        else:  # lado: a barra fica atrás (metade esquerda)
            coat_tail = (ys >= waist) & (ys < hem) & (xs < cx + 0.1 * bw)
    top_zone = torso | sleeves | coat_tail
    if char == 'gregory' and top_key == 'top-colete':
        top_zone = ((ys > neck * 0.72) & (ys < waist - 2)) | \
            ((ys >= waist - 2) & (ys < waist + 0.07 * bh) &
             (np.abs(xs - cx) > 0.3 * bw) & (dirn != 'side'))
    top = opaque & ~face & ~skin_zone & ~hair & ~protect & top_zone & top_pred
    # Componente grande = peça; rosto/mão/miçanga isolados saem.
    top = _clean(top, opaque & ~face & ~skin_zone & ~hair & ~protect & top_zone,
                 min_size=500, fill_max=6000)
    top = _drop_skin_extremities(top, skin_strong, x0, x1, y0, bh, bw)
    # Rosto/mão que encostou na peça (pulo de lado): fora da elipse do
    # rosto e da pele forte, mesmo se o componente ligou.
    top = top & ~face

    # --- calça ---
    pants_zone = (ys >= waist - 6) & (ys < boot + 4)
    if long_coat:
        # Abaixo da cintura, o casaco cobre: calça só aparece entre as
        # abas (frente, centro), abaixo da barra (costas) ou na perna
        # da frente (lado). Barra do casaco nunca é calça.
        if dirn == 'back':
            pants_zone &= ys >= hem - 8
        elif dirn == 'front':
            pants_zone &= (np.abs(xs - cx) < 0.24 * bw) | (ys >= hem - 8)
        else:
            pants_zone &= (xs > cx - 0.05 * bw) | (ys >= hem - 8)
    pants = opaque & ~face & ~skin_zone & ~hair & ~top & pants_zone & pal['pants'](h, s, v)
    pants = _clean(pants, opaque & ~face & ~skin_zone & ~hair & ~top & pants_zone,
                   min_size=400, fill_max=5000)
    pants = _drop_skin_extremities(pants, skin_strong, x0, x1, y0, bh, bw)
    pants = pants & ~face
    if char == 'bartolomeu' and dirn == 'side' and idx <= 12:
        # Mão escura na ponta direita, cor da calça marrom: fora.
        pants = pants & ~ellipse(x1 - 0.05 * bw, waist + 0.05 * bh,
                                 0.08 * bw, 0.08 * bh)

    # --- sapato ---
    shoes_zone = ys >= (hem - 10 if long_coat else boot - 8)
    if long_coat:
        # Ponta/barra do casaco longo desce até a bota nas laterais e
        # atrás: sapato só na faixa da bota (centro de frente/costas,
        # perna da frente de lado), senão a barra tinge de sapato.
        if dirn == 'side':
            shoes_zone &= (xs > cx - 0.1 * bw) | (ys >= boot)
        else:
            shoes_zone &= np.abs(xs - cx) < 0.26 * bw
    shoes = opaque & ~skin & ~pants & shoes_zone & pal['shoes'](h, s, v)
    shoes = _clean(shoes, opaque & ~skin & shoes_zone,
                   min_size=120, fill_max=2500)
    shoes = _drop_skin_extremities(shoes, skin_strong, x0, x1, y0, bh, bw)

    out = np.zeros((H, W), np.uint8)
    out[hair] = 60
    out[top] = 120
    out[pants] = 180
    out[shoes] = 240
    return out


def build_mask(char, top_key, sheet_name, thumb_name, protect_hair):
    pal = palettes()[char]
    sheet = Image.open(ASSETS / sheet_name).convert('RGBA')
    mask = np.zeros((sheet.height, sheet.width), np.uint8)
    for idx in range(34):
        ox, oy = (idx % COLS) * CELL_W, (idx // COLS) * CELL_H
        cell = sheet.crop((ox, oy, ox + CELL_W, oy + CELL_H))
        mask[oy:oy + CELL_H, ox:ox + CELL_W] = mask_cell(
            cell, idx, pal, top_key, protect_hair, char, sheet_name)
    rgba = np.zeros((sheet.height, sheet.width, 4), np.uint8)
    rgba[..., 0] = mask
    rgba[..., 3] = np.where(mask > 0, 255, 0)
    out_name = sheet_name.replace('-sheet.webp', '-mask.webp')
    Image.fromarray(rgba, 'RGBA').save(
        ASSETS / 'masks' / out_name, 'WEBP', lossless=True, method=6)
    # Miniatura da máscara: mesmo recorte da miniatura do personagem.
    thumb_mask = Image.fromarray(rgba, 'RGBA').crop((55, 0, 355, CELL_H)) \
        .resize((150, 190), Image.NEAREST)
    thumb_out = thumb_name.replace('.webp', '-mask.webp')
    thumb_mask.save(ASSETS / 'masks' / 'thumbs' / thumb_out,
                    'WEBP', lossless=True, method=6)
    counts = {int(k): int((mask == k).sum()) for k in (60, 120, 180, 240)}
    print(out_name, counts, flush=True)
    return out_name, thumb_out


if __name__ == '__main__':
    (ASSETS / 'masks' / 'thumbs').mkdir(parents=True, exist_ok=True)
    for spec in SHEETS:
        build_mask(*spec)
