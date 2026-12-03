#!/usr/bin/env python3
"""Build the art size spec from the PNGs in assets/art.

Writes:
  docs/Asset-Size-Spec.md   human-readable table (give this to ChatGPT / the artist)
  tools/asset_spec.json     machine spec read by tools/fit_asset.py

Run it again only after you ADD or RENAME art (replacing a file at the same size changes nothing):
  python3 tools/asset_spec.py
"""
import json, os, re, sys
from PIL import Image

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
ART = os.path.join(ROOT, 'assets', 'art')

# ChatGPT / gpt-image canvases
CANVASES = [(1024, 1024), (1536, 1024), (1024, 1536)]

MODE_VI = {
    'contain': 'Icon/vật thể', 'slice': 'Khung 9 mảnh', 'stretch': 'Kéo giãn', 'cover': 'Ảnh nền',
    'lobes': 'Mái hiên (múi lặp)', 'tile': 'Tile lặp', 'yarnball': 'Đầu mút (cuộn len / cúc)',
    'unused': 'Chưa dùng', 'livetext': 'Chữ (không dùng)',
}


def alpha_bbox(im):
    im = im.convert('RGBA')
    a = im.getchannel('A').point(lambda v: 255 if v > 8 else 0)
    return list(a.getbbox() or (0, 0, im.width, im.height))


def best_canvas(w, h):
    r = w / h
    return min(CANVASES, key=lambda c: abs((c[0] / c[1]) / r - 1))


def skins_from_uimap():
    src = open(os.path.join(ROOT, 'js', 'ui-map.js'), encoding='utf-8').read()
    out = {}
    for m in re.finditer(r"'([\w.]+)':\s*\{\s*sprite:\s*'([^']+)',\s*fit:\s*'(\w+)'(.*)", src):
        key, sprite, fit, rest = m.groups()
        sl = re.search(r"slice:\s*\[([^\]]+)\]", rest)
        tr = re.search(r"trim:\s*\[([^\]]+)\]", rest)
        out.setdefault(sprite + '.png', []).append({
            'skin': key, 'fit': fit,
            'slice': [float(x) for x in sl.group(1).split(',')] if sl else None,
            'trim': [int(x) for x in tr.group(1).split(',')] if tr else None})
    return out


def main():
    skins = skins_from_uimap()
    layout = json.load(open(os.path.join(ART, 'AdFree', 'Layout.json'), encoding='utf-8'))
    adf = {}
    for name, L in layout['layouts'].items():
        for l in L['layers_in_draw_order']:
            adf[f'AdFree/{name}/{l["file"]}'] = l
    yarn = {'Materials/Yarn/Yarn_Strand_Tile.png': 'tile', 'Materials/Yarn/Yarn_Cord_Gold_Tile.png': 'tile',
            'Materials/Yarn/Yarn_Ball_Wraps.png': 'yarnball', 'Materials/Yarn/Yarn_Ball_Shading.png': 'yarnball',
            'Materials/Button/Button_Strand.png': 'tile', 'Materials/Button/Button_Base.png': 'yarnball', 'Materials/Button/Button_Thread_X.png': 'yarnball',
            'Materials/Yarn/Yarn_Board_Knit.png': 'cover', 'Materials/Button/Button_Board_Linen.png': 'cover'}

    spec = {}
    for d, _, fs in os.walk(ART):
        for f in fs:
            if not f.endswith('.png'):
                continue
            p = os.path.relpath(os.path.join(d, f), ART).replace(os.sep, '/')
            im = Image.open(os.path.join(d, f))
            w, h = im.size
            e = {'w': w, 'h': h, 'bbox': alpha_bbox(im), 'alpha': im.mode in ('RGBA', 'LA', 'P')}
            if p in yarn:
                e['mode'] = yarn[p]
            elif p in adf:
                l = adf[p]
                e['mode'] = 'livetext' if l.get('role') == 'text' else l.get('fit', 'stretch')
                e['note'] = f'Lớp Ad-Free, hiện {l["w"]}×{l["h"]} đơn vị'
            elif p in skins:
                s = skins[p][0]
                e['mode'] = s['fit']
                e['skins'] = [x['skin'] for x in skins[p]]
                if s['slice']:
                    bw = (s['trim'][2] - s['trim'][0]) if s['trim'] else w
                    bh = (s['trim'][3] - s['trim'][1]) if s['trim'] else h
                    t, r, b, l = s['slice']
                    e['slice_px'] = [round(t * bh), round(r * bw), round(b * bh), round(l * bw)]
                if s['trim']:
                    e['trim'] = s['trim']
            else:
                e['mode'] = 'unused'
            # fit_asset strategy: pixel-exact canvases keep the whole image; the rest map art into the old opaque box
            e['fit_tool'] = {'tile': 'stretch-full', 'yarnball': 'contain-bbox', 'cover': 'cover-full',
                             'slice': 'stretch-bbox', 'stretch': 'stretch-bbox', 'lobes': 'stretch-bbox'}.get(e['mode'], 'contain-bbox')
            spec[p] = e

    spec = dict(sorted(spec.items()))
    json.dump(spec, open(os.path.join(ROOT, 'tools', 'asset_spec.json'), 'w', encoding='utf-8'), indent=1, ensure_ascii=False)
    open(os.path.join(ROOT, 'docs', 'Asset-Size-Spec.md'), 'w', encoding='utf-8').write(render(spec))
    print(f'{len(spec)} assets -> docs/Asset-Size-Spec.md, tools/asset_spec.json')


def render(spec):
    o = []
    o.append('# Tangle Art – Quy định kích thước ảnh (Asset Size Spec)\n')
    o.append('File này sinh tự động bởi `python3 tools/asset_spec.py` từ ảnh đang có trong `assets/art`. '
             'Chỉ cần chạy lại khi thêm ảnh mới hoặc đổi tên ảnh.\n')
    o.append('''## Cách thay một ảnh

1. Tìm ảnh trong bảng dưới. Ghi lại **Kích thước file**, **Vùng vẽ** và cột **Cách dùng**.
2. Nhờ ChatGPT vẽ ảnh mới. Dùng mẫu prompt ở mục tiếp theo, điền đúng số đo của ảnh đó.
   - ChatGPT chỉ xuất được 3 khổ: 1024×1024, 1536×1024 và 1024×1536. Cột **Khổ ChatGPT** là khổ gần tỉ lệ nhất.
   - Vì vậy ảnh ChatGPT trả về sẽ **không bao giờ đúng từng pixel**. Đừng cố bắt nó vẽ đúng size.
3. Đưa ảnh về đúng size bằng lệnh:
   ```bash
   python3 tools/fit_asset.py anh_gpt.png Victory/Victory_Coins.png
   ```
   Lệnh này làm 4 việc:
   - Cắt nền trong suốt thừa quanh ảnh GPT.
   - Đặt hình vào đúng vùng vẽ của ảnh cũ, nên bóng, lề và vị trí giữ y như cũ.
   - Ghi đè ảnh trong `assets/art`. Ảnh cũ được sao lưu vào `work/art_backup/`.
   - Báo lỗi nếu ảnh không có nền trong suốt hoặc lệch tỉ lệ nhiều.
4. Mở game và tải lại không dùng cache (Ctrl+Shift+R).

## Mẫu prompt cho ChatGPT

```
Vẽ lại asset game "<TÊN FILE>" cho game mobile casual Tangle Art.
- Nền TRONG SUỐT (PNG có alpha). Không nền trắng, không nền caro, không khung, không bóng đổ ra mép ảnh.
- Hình chiếm đúng tỉ lệ <W>:<H> (rộng:cao) như ảnh tham chiếu, căn giữa, chừa lề trong suốt ~4% mỗi bên.
- Không có chữ trong ảnh (trừ khi bảng ghi "có chữ").
- Giữ phong cách: 3D bóng, viền dày, ánh sáng từ góc trên bên trái, màu tươi.
- Khổ ảnh: <KHỔ ChatGPT>.
<GHI CHÚ RIÊNG trong bảng, ví dụ độ dày viền cho khung 9 mảnh>
```

Luôn gửi kèm ảnh cũ làm tham chiếu để giữ tỉ lệ và phong cách.

## Cột "Cách dùng" nghĩa là gì

| Cách dùng | Ảnh được vẽ thế nào | Điều phải giữ |
|---|---|---|
| Icon/vật thể | Co vừa khung, giữ tỉ lệ | Tỉ lệ hình. Sai tỉ lệ thì hình nhỏ đi. |
| Khung 9 mảnh | 4 góc giữ nguyên, cạnh và giữa kéo giãn | **Độ dày viền và bo góc** (cột Viền 9 mảnh, đơn vị px trên ảnh). Phần giữa phải màu phẳng hoặc gradient đơn giản, không có họa tiết hay chữ, vì sẽ bị kéo giãn. |
| Kéo giãn | Kéo hết khung | Tỉ lệ khung phải đúng, nếu không hình bị méo. |
| Ảnh nền | Phủ kín màn, cắt phần thừa | Nền không cần trong suốt. Đặt chi tiết quan trọng ở giữa. |
| Tile lặp | Lặp liên tục theo chiều dây | Đúng 512×128, **mép trái nối liền mép phải**, thân dây dày 96 px nằm giữa (y = 64), màu xám trung tính vì game tự nhuộm. |
| Cuộn len | Xoay và nhuộm màu | Đúng 512×512, vòng tròn đường kính 440 px ở giữa. Lớp Wraps màu xám trung tính, lớp Shading chỉ có sáng tối. |
| Chưa dùng | Game không đọc file này | Thay cũng không thấy gì khác. |
| Chữ (không dùng) | Game tự vẽ chữ bằng font | Không cần vẽ. |

Những thứ **vẽ bằng code, không có ảnh**: nút Play xanh lá, tab xám Coming Soon, 5 nút tròn level, viền nổi của nút (`face.*`), popup Settings xanh, khung banner Ad-Free trong Shop. Muốn đổi thì sửa màu trong `js/ui-map.js`.
''')
    groups = {}
    for p, e in spec.items():
        groups.setdefault(p.split('/')[0] if not p.startswith('AdFree/') else '/'.join(p.split('/')[:2]), []).append((p, e))
    o.append('## Bảng kích thước\n')
    o.append('Vùng vẽ = hình chữ nhật có pixel không trong suốt, dạng `x,y → x2,y2`. Phần ngoài vùng vẽ là lề trong suốt.\n')
    for g, rows in groups.items():
        o.append(f'\n### {g}\n')
        o.append('| File | Kích thước file | Tỉ lệ | Vùng vẽ | Khổ ChatGPT | Cách dùng | Viền 9 mảnh (trên, phải, dưới, trái) | Ghi chú |')
        o.append('|---|---|---|---|---|---|---|---|')
        for p, e in rows:
            w, h = e['w'], e['h']
            x0, y0, x1, y1 = e['bbox']
            cw, ch = best_canvas(x1 - x0, y1 - y0)
            sp = ', '.join(str(v) for v in e['slice_px']) + ' px' if e.get('slice_px') else ''
            notes = []
            if e.get('trim'): notes.append(f'game cắt bỏ lề ngoài {e["trim"]}')
            if e.get('note'): notes.append(e['note'])
            if 'EN' in p.split('/')[-1] or p.endswith('Victory_Header_EN.png'): notes.append('có chữ tiếng Anh trong ảnh')
            if e['mode'] == 'cover': notes.append('nền đặc, không cần trong suốt')
            o.append(f'| `{p}` | **{w}×{h}** | {w / h:.2f} | {x0},{y0} → {x1},{y1} | {cw}×{ch} | {MODE_VI[e["mode"]]} | {sp} | {"; ".join(notes)} |')
    return '\n'.join(o) + '\n'


if __name__ == '__main__':
    sys.exit(main())
