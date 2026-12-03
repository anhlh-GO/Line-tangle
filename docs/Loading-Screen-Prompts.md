# Line Tangle – Prompt màn Loading (2 chất liệu)

Hai ảnh nền màn loading, một cho dây **Phẳng (mặc định)**, một cho dây **Len**. Game tự vẽ thanh tiến trình lên trên ảnh.

## Quy cách chung (đúng cho cả 2 ảnh)

| Mục | Giá trị |
|---|---|
| Khổ yêu cầu ChatGPT | **1024×1536 (dọc)** |
| File cuối trong game | `assets/art/Loading/Loading_Flat.png` và `assets/art/Loading/Loading_Yarn.png`, **1080×1920** (9:16) |
| Vùng an toàn | Màn 9:16 hẹp hơn ảnh 2:3, nên game sẽ cắt bớt 2 bên. Mọi thứ quan trọng (tên game, hình chính) phải nằm trong **864 px giữa** theo chiều ngang. Hai dải 80 px hai bên chỉ để nền. |
| Chừa chỗ thanh loading | Khoảng 72–84% chiều cao (từ trên xuống), rộng 60% ở giữa: để trống, nền phẳng, không có chi tiết. |
| Nền | Đặc, phủ kín ảnh (không trong suốt). |

Có ảnh rồi thì gửi lại đây. Tôi sẽ cắt về 1080×1920 và nối vào game: chọn Len thì hiện ảnh Len, còn lại hiện ảnh Phẳng.

---

## Prompt 1 – Loading Phẳng (mặc định)

```
Create a portrait loading screen illustration for a casual mobile puzzle game called "Line Tangle".
Canvas 1024x1536, vertical, full-bleed opaque background (no transparency, no border, no device frame, no UI mockup).

STYLE: bright, clean, glossy casual-game art. Soft cream background (#FAEBDE) with a very subtle warm radial glow in the centre and faint thin pastel line doodles in the corners. Friendly, cosy, premium.

HERO (centre, upper half, between 18% and 62% of the height): a cute teddy bear drawn ONLY with smooth glossy plastic cords (flat tube ropes, solid colours: red, pink, blue, purple, green, brown, yellow, orange), each cord ending in shiny round candy-like balls with a white specular highlight. The cords loop and cross each other like an untangle puzzle. Clean outlines, light from the upper left, soft drop shadow under the bear.

TITLE (top, between 6% and 16% of the height, centred): the words "Line Tangle" in a chunky rounded bold game font, white letters with a thick dark-navy outline (#16305C) and a soft 3D bottom bevel; the letters "Line" in warm orange-red and "Tangle" in teal, or white with coloured outline. Spell exactly: Line Tangle.

KEEP EMPTY: the band between 72% and 84% of the height, centre 60% width, must be plain background (a progress bar is drawn there by the game). Nothing important in the left and right 8% edges (they get cropped).

No other text, no logos, no watermark, no buttons, no loading bar.
```

## Prompt 2 – Loading Len (yarn)

```
Create a portrait loading screen illustration for a casual mobile puzzle game called "Line Tangle", WOOL YARN edition.
Canvas 1024x1536, vertical, full-bleed opaque background (no transparency, no border, no device frame, no UI mockup).

STYLE: warm, cosy, handmade knitting theme, soft 3D casual-game render. Background: cream knitted fabric (#F6E6D3) with a gentle chunky-knit texture, slightly blurred so it stays calm, warm radial light in the centre, a few small out-of-focus yarn balls and knitting needles in the bottom corners.

HERO (centre, upper half, between 18% and 62% of the height): the same cute teddy bear shape, but drawn with soft twisted WOOL YARN strands (visible fibres and twist, matte, slightly fuzzy) in red, pink, blue, purple, green, brown, mustard yellow and orange. Each strand ends in a small round yarn ball wound from the same yarn. Strands loop and cross like an untangle puzzle. Light from the upper left, soft contact shadow.

TITLE (top, between 6% and 16% of the height, centred): the words "Line Tangle" in a chunky rounded bold font that looks stitched / knitted from cream wool, with a dark brown outline (#5A3A22) and a soft 3D bevel. Spell exactly: Line Tangle.

KEEP EMPTY: the band between 72% and 84% of the height, centre 60% width, must be plain calm knitted background (a progress bar is drawn there by the game). Nothing important in the left and right 8% edges (they get cropped).

No other text, no logos, no watermark, no buttons, no loading bar.
```

---

## Mẹo khi làm với ChatGPT

- Gửi kèm `assets/icon.png` (con gấu bằng dây) làm tham chiếu hình dáng, và nói: *"keep the same teddy bear silhouette as the reference"*.
- Với ảnh Len, gửi thêm `assets/art/Materials/Yarn/Yarn_Strand_Tile.png` và `Yarn_Ball_Wraps.png` để sợi len giống trong game.
- Nếu chữ "Line Tangle" bị sai chính tả: bảo ChatGPT *"regenerate, same image, fix the title spelling to exactly 'Line Tangle'"*. Hoặc bỏ phần TITLE khỏi prompt, tôi sẽ để game tự vẽ tên game bằng font.
- Muốn 2 ảnh đồng bộ: làm ảnh Phẳng trước, sau đó gửi ảnh đó kèm Prompt 2 và thêm câu *"same composition and layout as the attached image, only change the material to wool yarn"*.
