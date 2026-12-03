# Line Tangle – Prompt trái tim theo theme dây

Mỗi theme dây trong bảng dev (`?dev=1`) cần 2 ảnh trái tim ở hàng tim trên màn chơi:

| Ảnh | Khổ ChatGPT | File cuối | Ghi chú |
|---|---|---|---|
| Tim đầy | 1024 × 1024 | `assets/art/Gameplay/Hearts/<theme>_Heart_Full.png` (~536 × 476, hiển thị ~80 × 76) | Mạng còn |
| Tim rỗng | 1024 × 1024 | `assets/art/Gameplay/Hearts/<theme>_Heart_Empty.png` | Mạng đã mất, cùng dáng và cùng kích thước với tim đầy |

Theme **Phẳng (mặc định)** giữ nguyên tim đỏ bóng hiện có (`Gameplay/Top_Heart_Full` / `Top_Heart_Empty`).

**Quy tắc chung (đã có sẵn trong từng prompt):** nền trong suốt, tim nhìn thẳng, căn giữa, rộng khoảng 820 px. Hai ảnh của cùng một theme phải giống hệt nhau về dáng và kích thước, chỉ khác phần "đầy / rỗng", để khi đổi qua lại tim không bị nhảy. Ánh sáng từ góc trên bên trái. Phải đọc rõ ở cỡ nhỏ ~80 px nên dùng khối lớn và viền rõ, không chi tiết li ti.

---

## 1. Cuộn len (`yarn`)

**Tim đầy**
```
Game UI icon: a chunky heart shape made of tightly wound red wool yarn, like a heart-shaped ball of yarn, for a cozy knitting-themed casual mobile puzzle game.
Canvas 1024x1024, TRANSPARENT background (PNG with alpha). The heart faces the viewer, is exactly centred and about 820 px wide, with a soft contact shadow just below it inside the canvas.
- warm red yarn (#E3262B with lighter #F25A5E plies), thick strands wrapped in a few crossing directions that follow the heart's curves, visible soft fibres, matte, slightly fuzzy outline
- one short loose yarn end curling off the bottom-left lobe
- soft rounded volume, light from the upper left, gentle highlight on the left lobe
- must stay readable at 80 px: big clear strands, strong silhouette
- nothing else on the canvas, no text, no needles
```

**Tim rỗng**
```
Game UI icon: the EMPTY (lost life) version of a heart made of wound wool yarn, for a cozy knitting-themed casual mobile puzzle game.
Canvas 1024x1024, TRANSPARENT background (PNG with alpha). Exactly the same heart silhouette, size (about 820 px wide) and position as the full yarn heart: faces the viewer, centred, soft contact shadow below.
- only the heart OUTLINE is wound with a single loop of pale pink yarn (#F7B9C5), about 90 px thick; the inside is see-through except for a very faint loose cross-hatch of thin cream threads
- matte, soft fibres, light from the upper left
- nothing else on the canvas, no text
```

## 2. Cúc áo (`button`)

**Tim đầy**
```
Game UI icon: a heart-shaped sewing button for a cozy craft-themed casual mobile puzzle game.
Canvas 1024x1024, TRANSPARENT background (PNG with alpha). The heart faces the viewer, is exactly centred and about 820 px wide, with a soft contact shadow just below it inside the canvas.
- glossy red plastic button (#E3262B), a raised rim around the edge and a slightly dished centre
- four sewing holes in the middle in a square, tied with a cream thread cross stitch
- smooth rounded volume, light from the upper left, a crisp highlight on the left lobe
- must stay readable at 80 px: clear rim, big holes
- nothing else on the canvas, no text
```

**Tim rỗng**
```
Game UI icon: the EMPTY (lost life) version of a heart-shaped sewing button, for a cozy craft-themed casual mobile puzzle game.
Canvas 1024x1024, TRANSPARENT background (PNG with alpha). Exactly the same heart silhouette, size (about 820 px wide) and position as the full heart button: faces the viewer, centred, soft contact shadow below.
- the same button in pale matte pink-grey (#F2D3D8), no gloss, the four holes empty with no thread
- light from the upper left, very soft shading
- nothing else on the canvas, no text
```

## 3. Rope Buttons (`ropebtn`)

**Tim đầy**
```
Game UI icon: a heart shape formed by a thick twisted cotton rope coiled into a heart, with a small frosted red button sewn at its centre, for a cozy craft-themed casual mobile puzzle game.
Canvas 1024x1024, TRANSPARENT background (PNG with alpha). The heart faces the viewer, is exactly centred and about 820 px wide, with a soft contact shadow just below it inside the canvas.
- the rope is red (#D9363A) with clear diagonal twists, matte natural fibres, it outlines the heart and spirals inward to fill it
- a frosted, semi-matte red button with four holes in the middle, about 200 px wide
- light from the upper left, soft rounded shading
- must stay readable at 80 px: strong outline, few big twists
- nothing else on the canvas, no text
```

**Tim rỗng**
```
Game UI icon: the EMPTY (lost life) version of a heart made of coiled twisted rope, for a cozy craft-themed casual mobile puzzle game.
Canvas 1024x1024, TRANSPARENT background (PNG with alpha). Exactly the same heart silhouette, size (about 820 px wide) and position as the full rope heart: faces the viewer, centred, soft contact shadow below.
- only ONE loop of beige natural rope (#E6D3B8) tracing the heart outline, the inside see-through; no button
- matte, clear twists, light from the upper left
- nothing else on the canvas, no text
```

## 4. Rope Yarn (`ropeyarn`)

**Tim đầy**
```
Game UI icon: a heart shape made of thick twisted rope wrapped tightly with red wool yarn, like a heart-shaped yarn ball on a rope frame, for a cozy knitting-themed casual mobile puzzle game.
Canvas 1024x1024, TRANSPARENT background (PNG with alpha). The heart faces the viewer, is exactly centred and about 820 px wide, with a soft contact shadow just below it inside the canvas.
- a beige twisted rope (#D8BE98) forms the heart outline; the inside is filled with chunky red yarn (#E3262B) wound in crossing bands, soft fibres, matte
- light from the upper left, soft rounded shading
- must stay readable at 80 px: big shapes, clear outline
- nothing else on the canvas, no text, no needles
```

**Tim rỗng**
```
Game UI icon: the EMPTY (lost life) version of a heart made of a twisted rope frame, for a cozy knitting-themed casual mobile puzzle game.
Canvas 1024x1024, TRANSPARENT background (PNG with alpha). Exactly the same heart silhouette, size (about 820 px wide) and position as the full rope-yarn heart: faces the viewer, centred, soft contact shadow below.
- only the beige twisted rope outline (#E6D3B8), no yarn inside, the inside see-through
- matte, light from the upper left
- nothing else on the canvas, no text
```

## 5. Star Knit (`starknit`)

**Tim đầy**
```
Game UI icon: a puffy heart made of knitted red cotton fabric, like a small stuffed knitted heart, with a little knitted star button sewn on the left lobe, for a cozy knitting-themed casual mobile puzzle game.
Canvas 1024x1024, TRANSPARENT background (PNG with alpha). The heart faces the viewer, is exactly centred and about 820 px wide, with a soft contact shadow just below it inside the canvas.
- red stockinette knit (#E3262B), clearly visible V-shaped knit stitches following the heart's curves, a neat ribbed edge
- a small cream knitted star (#FFF3DC) on the upper left lobe
- soft stuffed volume, matte, light from the upper left
- must stay readable at 80 px: large stitches, strong silhouette
- nothing else on the canvas, no text
```

**Tim rỗng**
```
Game UI icon: the EMPTY (lost life) version of a puffy knitted heart, for a cozy knitting-themed casual mobile puzzle game.
Canvas 1024x1024, TRANSPARENT background (PNG with alpha). Exactly the same heart silhouette, size (about 820 px wide) and position as the full knitted heart: faces the viewer, centred, soft contact shadow below.
- the same knitted heart but deflated and flat, in pale washed-out pink-cream knit (#F3DCD6), no star
- matte, very soft shading, light from the upper left
- nothing else on the canvas, no text
```

## 6. Buttons (`buttons`)

**Tim đầy**
```
Game UI icon: a heart cut from thick red felt with white embroidery cross stitches along its edge, for a cozy craft-themed casual mobile puzzle game.
Canvas 1024x1024, TRANSPARENT background (PNG with alpha). The heart faces the viewer, is exactly centred and about 820 px wide, with a soft contact shadow just below it inside the canvas.
- red wool felt (#D92B30), soft fuzzy surface, slightly padded
- a running stitch of white embroidery thread about 50 px inside the edge, and a small cream felt button with a cross stitch on the upper left lobe
- light from the upper left, soft shading
- must stay readable at 80 px: clear stitches, strong outline
- nothing else on the canvas, no text
```

**Tim rỗng**
```
Game UI icon: the EMPTY (lost life) version of a felt heart with embroidery, for a cozy craft-themed casual mobile puzzle game.
Canvas 1024x1024, TRANSPARENT background (PNG with alpha). Exactly the same heart silhouette, size (about 820 px wide) and position as the full felt heart: faces the viewer, centred, soft contact shadow below.
- the same felt heart in pale grey-pink felt (#EBD6D8), the white running stitch still around the edge, no button
- flat, matte, light from the upper left
- nothing else on the canvas, no text
```

## 7. Cozy (`cozy`)

**Tim đầy**
```
Game UI icon: a soft plush heart made of fluffy red chunky-knit wool, very cosy and squishy, for a cozy knitting-themed casual mobile puzzle game.
Canvas 1024x1024, TRANSPARENT background (PNG with alpha). The heart faces the viewer, is exactly centred and about 820 px wide, with a soft contact shadow just below it inside the canvas.
- warm red mohair-like wool (#E3343A), big chunky loops, a soft fuzzy halo around the outline
- a tiny round yarn ball in cream sitting at the bottom tip
- puffy rounded volume, matte, light from the upper left
- must stay readable at 80 px: strong silhouette, big loops
- nothing else on the canvas, no text, no needles
```

**Tim rỗng**
```
Game UI icon: the EMPTY (lost life) version of a plush chunky-knit wool heart, for a cozy knitting-themed casual mobile puzzle game.
Canvas 1024x1024, TRANSPARENT background (PNG with alpha). Exactly the same heart silhouette, size (about 820 px wide) and position as the full plush heart: faces the viewer, centred, soft contact shadow below.
- the same heart in pale cream-pink fluffy wool (#F4E1DA), slightly flatter, no yarn ball
- matte, very soft shading, light from the upper left
- nothing else on the canvas, no text
```

---

Gửi ảnh về đây kèm tên theme: tôi cắt về đúng khổ, đặt vào `assets/art/Gameplay/Hearts/` và nối vào game để hàng tim đổi theo theme dây đang chọn trong bảng dev.

---

## Tim vỡ (popup Quit? / Retry?)

Popup Quit? và Retry? hiện **1 trái tim vỡ** cùng số "-1" (game tự vẽ chữ "-1", đừng để ChatGPT vẽ chữ). Tim vỡ đổi theo theme tim đang chọn, giống hàng tim trên màn chơi.

| Theme | File cuối |
|---|---|
| Phẳng (mặc định) | `assets/art/Gameplay/Hearts/Heart_Broken.png` |
| Từng theme | `assets/art/Gameplay/Hearts/<theme>_broken.png` (vd. `yarn_broken.png`) |

Theme nào chưa có ảnh thì game dùng tạm tim vỡ mặc định, hoặc emoji 💔 nếu ảnh mặc định cũng chưa có.

**Mẹo để ra cùng kiểu với tim đã có:** khi gửi prompt cho ChatGPT, **đính kèm luôn ảnh tim đầy của theme đó** (`assets/art/Gameplay/Hearts/<theme>_full.png`). Dòng đầu prompt đã có câu *"Use the attached heart as the exact style reference."* Như vậy chất liệu, màu và ánh sáng sẽ khớp.

**Quy tắc chung (đã có sẵn trong từng prompt):** tim vỡ đôi theo đường zigzag dọc giữa, hai nửa tách ra khoảng 35 px và hơi nghiêng ra ngoài, nửa trái thấp hơn một chút. Tim rộng khoảng 820 px tính cả khe vỡ, nền trong suốt, không chữ, không số. Mỗi theme vỡ theo chất liệu của nó: len thì đứt sợi, cúc thì nứt nhựa, nỉ thì rách đường may, đồ đan thì tuột mũi.

### 0. Phẳng – mặc định (`Heart_Broken.png`)
```
Game UI icon: a BROKEN glossy red heart, for a cozy casual mobile puzzle game (same style as a classic glossy "life" heart icon).
Canvas 1024x1024, TRANSPARENT background (PNG with alpha). Heart centred, about 760 px wide, facing the viewer.
- vivid candy red (#E3262B to #B5121B), thick dark-red outline (#7A0F14), plump rounded cartoon shape
- cracked straight down the middle with a sharp zigzag split (3–4 zigzags); the two halves pulled slightly apart (about 30 px gap) and tilted outward a few degrees, the left half a little lower than the right
- glossy white highlight on the upper left of each half, soft darker shading at the bottom, light from the upper left
- a few tiny red crumbs falling from the crack
- flat 2D mobile-game sticker style, crisp clean edges, no drop shadow on the background
- nothing else on the canvas: no text, no numbers, no "-1", no sparkles, no background
```

### 1. Cuộn len (`yarn_broken.png`)
```
Use the attached heart as the exact style reference.
Game UI icon: a BROKEN heart-shaped ball of red wool yarn, for a cozy knitting-themed casual mobile puzzle game.
Canvas 1024x1024, TRANSPARENT background (PNG with alpha). Centred, facing the viewer, about 820 px wide including the gap, soft contact shadow below each half.
- the same heart as the reference: thick red wool strands (#E3262B, lighter #F25A5E plies) wound in crossing bands that follow the heart's curves, soft fibres, matte, slightly fuzzy outline
- split in two down the middle along a jagged zigzag line; the halves pulled about 35 px apart and tilted outward a few degrees, the left half slightly lower
- along the split the yarn is torn: a few cut strand ends and loose frayed fibres stick out of each edge, and 2-3 thin red threads still stretch across the gap
- light from the upper left, gentle highlight on the left lobe
- must stay readable at 160 px: big clear strands, strong silhouette, an obvious gap
- nothing else on the canvas: no text, no numbers, no needles
```

### 2. Cúc áo (`button_broken.png`)
```
Use the attached heart as the exact style reference.
Game UI icon: a BROKEN heart-shaped glossy red sewing button, for a cozy craft-themed casual mobile puzzle game.
Canvas 1024x1024, TRANSPARENT background (PNG with alpha). Centred, facing the viewer, about 820 px wide including the gap, soft contact shadow below each half.
- the same button as the reference: glossy red plastic (#E3262B), a raised rounded rim and a dished centre, four sewing holes laced with a cream twisted cord in an X
- cracked in two down the middle along a sharp zigzag, like snapped plastic; the halves pulled about 35 px apart and tilted outward, the left half slightly lower
- clean sharp crack edges showing a slightly darker red inside; the cream cord is snapped, with a frayed end hanging from a hole on each half
- two or three small red plastic chips falling below the crack
- crisp glossy highlight on the upper left of each half, light from the upper left
- nothing else on the canvas: no text, no numbers
```

### 3. Rope Buttons (`ropebtn_broken.png`)
```
Use the attached heart as the exact style reference.
Game UI icon: a BROKEN heart made of thick red twisted cotton rope coiled into a heart, with a red four-hole button at its centre, for a cozy craft-themed casual mobile puzzle game.
Canvas 1024x1024, TRANSPARENT background (PNG with alpha). Centred, facing the viewer, about 820 px wide including the gap, soft contact shadow below each half.
- the same heart as the reference: red rope (#D9363A) with clear diagonal twists, matte natural fibres, coiled from the outline inward
- split in two down the middle along a zigzag; the halves pulled about 35 px apart and tilted outward, the left half slightly lower
- the cut rope ends at the split are frayed into fluffy tufts; the centre button is cracked in half, one half on each side
- light from the upper left, soft rounded shading
- must stay readable at 160 px: strong outline, few big twists, an obvious gap
- nothing else on the canvas: no text, no numbers
```

### 4. Rope Yarn (`ropeyarn_broken.png`)
```
Use the attached heart as the exact style reference.
Game UI icon: a BROKEN heart with a beige twisted-rope frame filled with chunky red wool yarn, for a cozy knitting-themed casual mobile puzzle game.
Canvas 1024x1024, TRANSPARENT background (PNG with alpha). Centred, facing the viewer, about 820 px wide including the gap, soft contact shadow below each half.
- the same heart as the reference: beige twisted rope outline (#D8BE98), the inside filled with red yarn (#E3262B) wound in crossing bands, matte, soft fibres
- split in two down the middle along a zigzag; the halves pulled about 35 px apart and tilted outward, the left half slightly lower
- the rope frame is snapped at the top dip and the bottom tip, with frayed beige ends; the red yarn is torn along the split with loose strand ends and 2-3 red threads still stretching across the gap
- light from the upper left, soft rounded shading
- nothing else on the canvas: no text, no numbers, no needles
```

### 5. Star Knit (`starknit_broken.png`)
```
Use the attached heart as the exact style reference.
Game UI icon: a BROKEN puffy heart made of red knitted fabric with a cream knitted star on the upper left lobe, for a cozy knitting-themed casual mobile puzzle game.
Canvas 1024x1024, TRANSPARENT background (PNG with alpha). Centred, facing the viewer, about 820 px wide including the gap, soft contact shadow below each half.
- the same heart as the reference: red stockinette knit (#E3262B) with big clear V-shaped stitches, a neat ribbed edge, soft stuffed volume; the cream star (#FFF3DC) stays on the left half
- torn in two down the middle along a zigzag; the halves pulled about 35 px apart and tilted outward, the left half slightly lower
- along the tear the knitting is unravelling: open loops and a few wavy loose red yarn strands hang from each edge, one long strand still links the two halves
- matte, light from the upper left
- must stay readable at 160 px: large stitches, strong silhouette, an obvious gap
- nothing else on the canvas: no text, no numbers
```

### 6. Buttons (`buttons_broken.png`)
```
Use the attached heart as the exact style reference.
Game UI icon: a BROKEN heart cut from thick red felt, with a cream dashed running stitch along the edge and a small cream button on the upper left lobe, for a cozy craft-themed casual mobile puzzle game.
Canvas 1024x1024, TRANSPARENT background (PNG with alpha). Centred, facing the viewer, about 820 px wide including the gap, soft contact shadow below each half.
- the same heart as the reference: red wool felt (#D92B30) with a soft fuzzy texture, slightly padded, cream stitches (#F3E3C8) about 50 px inside the edge; the cream button with a red cross stitch stays on the left half
- torn in two down the middle along a ragged zigzag; the halves pulled about 35 px apart and tilted outward, the left half slightly lower
- the torn felt edges are fuzzy and uneven; the running stitch is broken at the tear, with short loose cream thread ends sticking out
- light from the upper left, soft shading
- nothing else on the canvas: no text, no numbers
```

### 7. Cozy (`cozy_broken.png`)
```
Use the attached heart as the exact style reference.
Game UI icon: a BROKEN soft plush heart made of fluffy red chunky-knit wool, with a small cream yarn ball at the bottom tip, for a cozy knitting-themed casual mobile puzzle game.
Canvas 1024x1024, TRANSPARENT background (PNG with alpha). Centred, facing the viewer, about 820 px wide including the gap, soft contact shadow below each half.
- the same heart as the reference: warm red chunky-knit wool (#E3343A) with big braided loops, a soft fuzzy halo, puffy volume
- pulled apart in two down the middle along a zigzag; the halves about 35 px apart and tilted outward, the left half slightly lower
- along the split the big knit loops are opened and stretched, with a few chunky red strands drooping across the gap; the cream yarn ball has rolled a little away below the gap
- matte, light from the upper left
- must stay readable at 160 px: strong silhouette, big loops, an obvious gap
- nothing else on the canvas: no text, no numbers, no needles
```

Gửi ảnh về đây kèm tên theme: tôi cắt về đúng khổ, đặt thành `assets/art/Gameplay/Hearts/<theme>_broken.png` (hoặc `Gameplay/Hearts/Heart_Broken.png` cho bản mặc định).
