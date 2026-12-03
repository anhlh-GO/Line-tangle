#!/usr/bin/env python3
"""Fit an image from ChatGPT (any size) to an existing game asset's exact size and placement.

  python3 tools/fit_asset.py <new.png> <asset path under assets/art>  [-o out.png] [--dry]

Example:
  python3 tools/fit_asset.py ~/Downloads/coins_gpt.png Victory/Victory_Coins.png

What it does (strategy comes from tools/asset_spec.json, see docs/Asset-Size-Spec.md):
  contain-bbox  icons/objects: trim the new art's transparent margin, scale it to fit INSIDE the old art's
                opaque box (keeps aspect), centre it there; canvas = old file size
  stretch-bbox  9-slice frames / stretched plates: trim, then stretch to exactly the old opaque box
  stretch-full  yarn tiles: resize the whole image to the exact file size (no trim)
  cover-full    backgrounds: scale to cover the file size and crop the centre
The old file is backed up to work/art_backup/<time>/ before it is overwritten.
"""
import argparse, json, os, shutil, sys, time
from PIL import Image

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
ART = os.path.join(ROOT, 'assets', 'art')


def trim(im):
    bb = im.getchannel('A').point(lambda v: 255 if v > 8 else 0).getbbox()
    return im.crop(bb) if bb else im


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument('src'); ap.add_argument('asset')
    ap.add_argument('-o', '--out', help='write here instead of replacing the asset')
    ap.add_argument('--dry', action='store_true', help='check only, write nothing')
    ap.add_argument('--mode', choices=['contain-bbox', 'stretch-bbox', 'stretch-full', 'cover-full'], help='override strategy')
    a = ap.parse_args()

    spec = json.load(open(os.path.join(ROOT, 'tools', 'asset_spec.json'), encoding='utf-8'))
    key = a.asset.replace('\\', '/').split('assets/art/')[-1]
    if not key.endswith('.png'): key += '.png'
    if key not in spec:
        near = [k for k in spec if os.path.basename(k) == os.path.basename(key)]
        if len(near) == 1: key = near[0]
        else: sys.exit(f'Không thấy "{a.asset}" trong tools/asset_spec.json. Xem tên trong docs/Asset-Size-Spec.md.')
    e = spec[key]
    W, H = e['w'], e['h']
    x0, y0, x1, y1 = e['bbox']
    mode = a.mode or e['fit_tool']
    if e['mode'] in ('unused', 'livetext'):
        print(f'Chú ý: {key} hiện game KHÔNG dùng ({e["mode"]}), thay vào sẽ không thấy khác.')

    im = Image.open(a.src).convert('RGBA')
    warn = []
    corners = [im.getpixel(p)[3] for p in ((0, 0), (im.width - 1, 0), (0, im.height - 1), (im.width - 1, im.height - 1))]
    if mode != 'cover-full' and min(corners) > 200:
        warn.append('Ảnh KHÔNG có nền trong suốt (4 góc đều đặc). Bảo ChatGPT xuất lại PNG nền trong suốt.')

    if mode == 'stretch-full':
        if abs((im.width / im.height) / (W / H) - 1) > 0.08:
            im = trim(im)   # GPT canvas is never 4:1: drop the transparent band around the strip first
            if abs((im.width / im.height) / (W / H) - 1) > 0.08:
                warn.append(f'Tỉ lệ {im.width / im.height:.2f} khác {W / H:.2f}: tile sẽ bị méo. Cắt ảnh đúng tỉ lệ {W}:{H} trước.')
        out = im.resize((W, H), Image.LANCZOS)
    elif mode == 'cover-full':
        k = max(W / im.width, H / im.height)
        r = im.resize((round(im.width * k), round(im.height * k)), Image.LANCZOS)
        l, t = (r.width - W) // 2, (r.height - H) // 2
        out = r.crop((l, t, l + W, t + H))
    else:
        art = trim(im)
        bw, bh = x1 - x0, y1 - y0
        ra, rb = art.width / art.height, bw / bh
        if abs(ra / rb - 1) > 0.08:
            warn.append(f'Tỉ lệ hình mới {ra:.2f} khác vùng vẽ cũ {rb:.2f} ({bw}×{bh}). '
                        + ('Hình sẽ bị kéo méo.' if mode == 'stretch-bbox' else 'Hình sẽ nhỏ hơn vùng cũ.'))
        out = Image.new('RGBA', (W, H), (0, 0, 0, 0))
        if mode == 'stretch-bbox':
            out.paste(art.resize((bw, bh), Image.LANCZOS), (x0, y0))
        else:
            k = min(bw / art.width, bh / art.height)
            nw, nh = max(1, round(art.width * k)), max(1, round(art.height * k))
            out.paste(art.resize((nw, nh), Image.LANCZOS), (x0 + (bw - nw) // 2, y0 + (bh - nh) // 2))

    for w in warn: print('CẢNH BÁO:', w)
    print(f'{key}: {im.width}×{im.height} -> {W}×{H} ({mode}, vùng vẽ {x0},{y0} → {x1},{y1})')
    if a.dry: return
    dst = a.out or os.path.join(ART, key)
    if not a.out:
        bak = os.path.join(ROOT, 'work', 'art_backup', time.strftime('%Y%m%d-%H%M%S'), key)
        os.makedirs(os.path.dirname(bak), exist_ok=True); shutil.copy2(dst, bak)
        print('Sao lưu ảnh cũ:', os.path.relpath(bak, ROOT))
    out.save(dst, optimize=True)
    print('Đã ghi:', os.path.relpath(dst, ROOT) if dst.startswith(ROOT) else dst)


if __name__ == '__main__':
    main()
