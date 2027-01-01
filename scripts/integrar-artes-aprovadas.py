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
    'gregory': {3: 2}, 'jinx': {1: 2, 3: 2}, 'bartolomeu': {3: 1},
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
