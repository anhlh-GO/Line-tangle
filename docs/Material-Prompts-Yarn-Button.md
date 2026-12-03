# Line Tangle – Prompt chất liệu: Len (đầu cuộn len) và Cúc áo (chỉ khâu + cúc)

Mỗi chất liệu cần 3 nhóm ảnh, cùng quy cách với bộ Len hiện có (`assets/art/Materials/Yarn/`), để game nhuộm theo màu từng dây:

| Ảnh | Khổ yêu cầu ChatGPT | File cuối trong game | Ghi chú |
|---|---|---|---|
| Đoạn dây lặp (strand tile) | 1536 × 1024, dải dây nằm ngang giữa ảnh | 512 × 128 | Lặp liền mép trái–phải, thân dây dày 75% dải, màu xám trung tính |
| Đầu mút (ball / button) | 1024 × 1024 | 512 × 512, hình tròn 440 px giữa ảnh | Lớp màu (nhuộm) + lớp sáng tối / chỉ (không nhuộm) |
| Nền bàn chơi (tuỳ chọn) | 1024 × 1024 | ô lặp 1024 | Lặp liền 4 cạnh, rất nhạt |

Luật chung cho mọi prompt: nền trong suốt (trừ ảnh nền), không chữ, không bóng đổ ra ngoài, ánh sáng từ góc trên bên trái, **màu xám trung tính sáng (#D8D8D8) cho phần sẽ được nhuộm**.

---

## A. Len (đầu mút là cuộn len)

### A1. Đoạn dây len
```
Game texture asset: one seamless horizontal strand of twisted wool yarn for a casual mobile puzzle game.
Canvas 1536x1024, TRANSPARENT background (PNG with alpha). The strand runs perfectly straight and horizontal across the FULL width, centred vertically; the strand band is 384 px tall and the yarn body fills 75% of that band (about 288 px thick), the rest is soft fuzzy fibres.
- 2-ply twisted wool, clear diagonal twist, visible soft fibres and a little fuzz on the edges, matte (no plastic shine)
- exactly 12 twists across the width, evenly spaced, so the left edge connects seamlessly to the right edge (tileable horizontally)
- colour: neutral light grey (#D8D8D8) only, no hue at all, because the game tints it to each rope colour
- soft shading for roundness (lighter on top, darker at the bottom edge), light from the upper left
- no shadow outside the strand, no knots, no ends, no text
```

### A2. Cuộn len – lớp sợi (nhuộm, xoay khi lăn)
```
Game sprite: a small round ball of wound wool yarn, seen from the front, for a casual mobile puzzle game.
Canvas 1024x1024, TRANSPARENT background. The ball is a perfect circle 880 px in diameter, exactly centred.
- strands wrapped around the ball in several crossing directions, like a real yarn ball, with soft visible fibres; one short loose strand end tucked on the right side
- colour: neutral light grey (#D8D8D8) only, no hue (the game tints it)
- FLAT, EVEN lighting: no highlight, no shadow, no rim darkening (shading is a separate layer)
- nothing outside the circle, no text, no needles
```

### A3. Cuộn len – lớp sáng tối (không nhuộm, đứng yên)
```
Game sprite: a shading overlay for a round yarn ball.
Canvas 1024x1024, TRANSPARENT background. A circle 880 px in diameter, exactly centred, that contains ONLY light and shadow in greyscale with transparency:
- soft white highlight at about 10 o'clock (upper left), gentle core shadow towards the lower right, slightly darker rim
- no texture, no strands, no colour; the centre area mostly transparent so the yarn under it shows through
- nothing outside the circle
```
(Nếu ChatGPT không tách được 2 lớp: chỉ cần A2 có sẵn sáng tối, bỏ A3, game vẫn chạy.)

### A4. Nền vải đan (tuỳ chọn)
```
Seamless tileable texture, 1024x1024: soft cream knitted fabric (#F6E6D3), fine calm stockinette stitches, very low contrast, slightly soft focus, tileable on all four edges, no objects, no vignette, no text.
```

---

## B. Cúc áo (dây chỉ khâu + đầu mút là cúc)

### B1. Đoạn dây chỉ khâu
```
Game texture asset: one seamless horizontal strand that looks like a soft fabric cord / bias tape with stitched edges, for a casual mobile puzzle game.
Canvas 1536x1024, TRANSPARENT background. The strand runs perfectly straight and horizontal across the FULL width, centred vertically; the band is 384 px tall and the cord body fills 75% of it (about 288 px thick).
- flat-ish rounded cotton cord with a fine woven fabric texture
- a neat running-stitch (dashed) line along BOTH edges, slightly lighter than the cord, stitches evenly spaced
- the pattern repeats so the left edge connects seamlessly to the right edge (tileable horizontally)
- colour: neutral light grey (#D8D8D8) only, no hue (the game tints it)
- soft shading for volume, light from the upper left, slight satin sheen, no plastic gloss
- no shadow outside the strand, no knots, no ends, no text
```

### B2. Cúc áo – lớp thân cúc (nhuộm)
```
Game sprite: a round 4-hole sewing button, seen straight from the front, for a casual mobile puzzle game.
Canvas 1024x1024, TRANSPARENT background. The button is a perfect circle 880 px in diameter, exactly centred.
- slightly domed plastic button with a raised outer rim and a shallow inner dish
- four round holes in a square in the centre
- colour: neutral light grey (#D8D8D8) only, no hue (the game tints it)
- soft 3D shading: highlight on the upper-left rim, gentle shadow in the dish, light from the upper left
- NO thread in the holes (thread is a separate layer), nothing outside the circle, no text
```

### B3. Cúc áo – lớp chỉ (không nhuộm)
```
Game sprite overlay: white cotton thread sewn through the four holes of a button in an X (cross) pattern.
Canvas 1024x1024, TRANSPARENT background, everything else fully transparent. The four hole positions match a 4-hole button 880 px in diameter centred on the canvas (holes in a small square around the centre).
- two crossing thread stitches forming an X, slightly fuzzy cotton texture, soft shadow under the thread only
- thread colour: off-white (#FFF8EC)
- nothing else in the image
```

### B4. Nền vải lanh (tuỳ chọn)
```
Seamless tileable texture, 1024x1024: soft peach-cream linen fabric (#F8E6D8), fine visible weave, very low contrast, tileable on all four edges, no objects, no vignette, no text.
```

---

## Mẹo

- Gửi kèm ảnh tham chiếu (ảnh mẫu len / cúc) và câu: *"match this style, but follow the canvas and colour rules exactly"*.
- Luôn nhắc *"neutral grey only, no colour"* nếu ChatGPT tô màu: game cần ảnh xám để nhuộm ra 11 màu dây.
- Dây phải nằm **thẳng ngang, chạy hết chiều rộng**; nếu ra dây cong, bảo *"perfectly straight horizontal band, edge to edge"*.
- Gửi ảnh về đây: Len thay thẳng vào bộ hiện có; Cúc áo cần thêm một chất liệu mới trong code (đầu mút cúc không xoay, chỉ nhuộm).
