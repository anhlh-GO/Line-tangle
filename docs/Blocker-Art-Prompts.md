# Line Tangle – Prompt art blocker: Băng và Khóa – Chìa

Gửi kèm ảnh chụp màn chơi để ChatGPT thấy cỡ dây và bi. Mọi ảnh: **nền trong suốt (PNG alpha)**, không chữ, không bóng đổ ra ngoài, ánh sáng từ góc trên bên trái.

## Vì sao băng dùng ô lặp (để dây dài ngắn nào cũng tan đều)
Băng không vẽ thành một tấm cố định. Game dán **một dải băng lặp liền trái–phải** dọc theo đường cong của dây (giống cách dán dây len), nên dây dài bao nhiêu cũng phủ kín. Mỗi lần gỡ được 1 dây khác thì đổi sang dải của nấc tiếp theo (mỏng hơn, nứt hơn, trong hơn). Hai đầu bi được phủ bằng một **cục băng tròn** riêng, cũng có 3 nấc. Vì vậy cần đủ 3 nấc cho cả dải và cục.

| File | Khổ ChatGPT | File cuối | Ghi chú |
|---|---|---|---|
| `Ice_Strip_3.png` / `_2` / `_1` | 1536 × 1024 | 512 × 128 (ô lặp) | Nấc 3 = băng dày nguyên vẹn → nấc 1 = sắp tan |
| `Ice_Cap_3.png` / `_2` / `_1` | 1024 × 1024 | 512 × 512, vòng tròn 440 giữa ảnh | Bọc bi đầu dây |
| `Ice_Shards.png` | 1536 × 1024 | 6 mảnh cắt riêng | Mảnh vỡ rơi xuống mỗi lần nứt |
| `Lock_Body.png` | 1024 × 1024 | 512 × 512 | Thân khóa xám trung tính, game nhuộm theo màu dây |
| `Lock_Shackle.png` | 1024 × 1024 | 512 × 512 | Quai khóa kim loại, không nhuộm, nhấc lên khi mở |
| `Key.png` | 1536 × 1024 | 512 × 256 | Chìa xám trung tính nằm ngang, game nhuộm theo màu dây |

---

## 1. Dải băng – nấc 3 (dày, nguyên vẹn)
```
Game texture asset: one seamless horizontal strip of clear ICE that will be wrapped over a rope in a casual mobile puzzle game.
Canvas 1536x1024, TRANSPARENT background (PNG with alpha). The strip runs perfectly straight and horizontal across the FULL width, centred vertically, 384 px tall.
- thick, chunky, slightly rounded ice crust like a frozen tube, pale icy blue (#CFEFFF) to white, glossy, SEMI-TRANSPARENT in the middle (about 45% opacity) so a coloured rope underneath stays visible, more opaque and whiter along the top and bottom edges
- a bright white specular highlight band along the top third, a few tiny frozen air bubbles, faint frost texture
- NO cracks at this stage
- the left edge must connect seamlessly to the right edge (tileable horizontally); no ends, no shadow outside the strip, no text
```

## 2. Dải băng – nấc 2 (nứt, mỏng hơn)
```
Same ice strip as before (attach it), same canvas, same seamless horizontal tiling, but stage 2 of 3 – partly broken:
- about 20% thinner (strip 300 px tall, still centred), slightly more transparent (about 35% opacity in the middle)
- several white crack lines across and along the ice, a few small chipped notches along the top and bottom edges
- keep the same colours, highlight and lighting; left and right edges must still join seamlessly
```

## 3. Dải băng – nấc 1 (sắp tan)
```
Same ice strip (attach stage 2), same canvas and seamless tiling, stage 1 of 3 – almost melted:
- much thinner (strip 220 px tall, centred), very transparent (about 20% opacity), wet and glossy
- many fine cracks, broken uneven edges with small gaps, a few water droplets
- same colours and lighting; left and right edges join seamlessly
```

## 4. Cục băng bọc bi – 3 nấc (làm 3 ảnh, mỗi lần đổi số nấc)
```
Game sprite: a round chunk of clear ice that encases a small ball, seen from the front.
Canvas 1024x1024, TRANSPARENT background. The ice chunk is a rounded, slightly faceted sphere 880 px across, exactly centred.
- pale icy blue to white, glossy, SEMI-TRANSPARENT in the centre (so the coloured ball inside shows through), more opaque and frosty at the rim, white highlight at the upper left
- STAGE 3: intact, no cracks
(for stage 2: 15% smaller, a few cracks, a chipped edge; for stage 1: 30% smaller, many cracks, very transparent, wet, about to break)
- nothing outside the chunk, no ball drawn inside (the game draws the ball), no text
```

## 5. Mảnh băng vỡ
```
Game sprite sheet: 6 small broken shards of clear ice, scattered on the canvas with generous empty space between them (each shard fully separate, no overlap).
Canvas 1536x1024, TRANSPARENT background. Each shard about 120–200 px, irregular sharp shapes, pale icy blue to white, glossy with a white edge highlight, semi-transparent.
- no shadow, no text, nothing else on the canvas
```

## 6. Thân khóa (nhuộm theo màu dây)
```
Game sprite: the BODY of a cute chunky padlock (without the shackle) for a casual mobile puzzle game, front view.
Canvas 1024x1024, TRANSPARENT background. The body is a rounded rectangle about 620 px wide and 520 px tall, centred slightly below the middle (its top edge at about 46% of the height).
- soft 3D cartoon style, glossy, thick rounded edges, a dark keyhole in the centre
- colour: NEUTRAL LIGHT GREY (#D8D8D8) only, no hue, because the game tints it to the rope colour; the keyhole stays dark grey
- light from the upper left, soft shading, no shackle, no text, nothing else on the canvas
```

## 7. Quai khóa (không nhuộm)
```
Game sprite: the SHACKLE of the same padlock only (the U-shaped metal loop), front view.
Canvas 1024x1024, TRANSPARENT background, same scale and position as the lock body: the two legs end at about 52% of the height, the top of the loop at about 12%, loop about 420 px wide, bar thickness about 70 px.
- polished silver metal, soft 3D cartoon style, white highlight on the upper left
- nothing else on the canvas, no body, no text
```

## 8. Chìa khóa (nhuộm theo màu dây)
```
Game sprite: a cute chunky cartoon KEY lying horizontally (round bow on the left, teeth on the right), front view.
Canvas 1536x1024, TRANSPARENT background. The key is centred, about 1300 px long and 560 px tall at the bow.
- soft 3D cartoon style, glossy, rounded edges, a round hole in the bow, two or three simple teeth
- colour: NEUTRAL LIGHT GREY (#D8D8D8) only, no hue (the game tints it to the rope colour)
- light from the upper left, no shadow outside the key, no text, nothing else
```

---

## Mẹo
- Làm nấc 3 trước, rồi gửi ảnh nấc 3 kèm prompt nấc 2 (và nấc 2 kèm prompt nấc 1) để 3 nấc cùng một kiểu băng.
- Băng phải **trong suốt một phần**: nếu ChatGPT tô đặc, bảo *"make the middle semi-transparent so the rope underneath is visible"*.
- Khóa và chìa phải **xám trung tính**; nếu bị tô màu, nhắc *"neutral grey only, no colour"*.
- Gửi ảnh về: tôi đưa về đúng size (`tools/fit_asset.py`) và đặt vào `assets/art/Blockers/`. Khi chưa có ảnh, game vẽ tạm băng / khóa / chìa bằng code.

---

## Luật và dữ liệu level (đã làm trong code)

**Băng** – thêm `"ice": 3` (1–3) vào một dây trong file level.
- Dây đóng băng không chạy được. Bấm vào: dây rung, báo "Frozen! Clear N more strands…", **không mất tim**.
- Mỗi lần gỡ xong **một dây khác** (kể cả gỡ bằng Cut) thì băng nứt 1 nấc: chớp trắng, mảnh băng nhỏ văng ra rồi rơi xuống. Hết nấc thì băng tan, dây chạy được.
- Hint không bao giờ chỉ vào dây đang đóng băng.

**Khóa – chìa** – thêm `"key": "<id dây bị khóa>"` vào dây mang chìa.
- Chìa nằm ở giữa dây mang chìa, ổ khóa nằm ở giữa dây bị khóa; khóa và chìa cùng **màu của dây mang chìa**, nên nhiều cặp vẫn phân biệt được.
- Bấm dây bị khóa: khóa lắc, báo "Locked! Clear the strand with the key first", không mất tim.
- Gỡ xong dây mang chìa: chìa bay vòng sang ổ khóa (0,7 s), khóa bật quai, nảy và mờ đi, có sao vàng; dây được mở.
- Dây bị khóa vẫn gỡ được bằng Cut (khi đó chìa không còn gì để mở).

**Thử nhanh:** thanh dev (`?dev=1`) → mục "Blocker": thêm băng 3 nấc cho 2 dây, thêm 1 cặp khóa – chìa (chìa luôn nằm trên một dây gỡ được ngay nên không kẹt), hoặc xóa blocker.

**Chưa làm:** solver `tools/solve.mjs` chưa hiểu luật blocker, nên level có blocker chưa được kiểm tự động là giải được.

---

## Ảnh cho popup "blocker mới" (Intro_Ice / Intro_Lock)

Popup hiện 1 lần ở level giới thiệu (L11 băng, L21 khóa): khung popup của game, không có nút X, ribbon ghi tên blocker, giữa là ảnh blocker trên nền tia sáng vàng, dưới là 1 dòng giải thích và nút **Got it**. Thử nhanh: thanh dev → mục Blocker → "Popup băng" / "Popup khóa".

| File | Khổ ChatGPT | File cuối | Ghi chú |
|---|---|---|---|
| `Intro_Ice.png` | 1536 × 1024 | 1200 × 600 (khung 2:1) | Đặt vào `assets/art/Blockers/`. Chưa có thì game ghép tạm từ ảnh băng trong gameplay |
| `Intro_Lock.png` | 1536 × 1024 | 1200 × 600 (khung 2:1) | Như trên |

Ảnh nằm trên thẻ màu kem (#F6EBDD) có tia sáng vàng xoay phía sau, nên **nền trong suốt** và chừa lề.

### Prompt – Intro_Ice
```
Game illustration for a "new obstacle" popup in a cozy casual mobile puzzle game about untangling coloured ropes.
Canvas 1536x1024, TRANSPARENT background (PNG with alpha). Keep everything inside the central band: the art must fit a
1400 x 700 area centred on the canvas, with empty transparent margin all around.
- one short, thick, glossy candy-pink rope lying horizontally with a slight gentle curve, with a round shiny ball at each end
  (the ends of the rope), soft 3D cartoon style
- the whole rope AND both end balls are encased in clear chunky ICE: pale icy blue to white, glossy, semi-transparent so the
  pink rope is clearly visible inside, frosty white rim, bright highlight along the top, a few tiny bubbles, NO cracks
- a few small sparkles and 2-3 tiny snowflakes around it; light from the upper left
- no background, no shadow on the ground, no text, no frame
```

### Prompt – Intro_Lock
```
Game illustration for a "new obstacle" popup in a cozy casual mobile puzzle game about untangling coloured ropes.
Canvas 1536x1024, TRANSPARENT background (PNG with alpha). Keep everything inside the central band: the art must fit a
1400 x 700 area centred on the canvas, with empty transparent margin all around.
- on the left: a cute chunky cartoon padlock, glossy grass-green body (#5BBF4A) with a dark keyhole and a polished silver
  shackle, slightly tilted; a short green rope passes behind it (the lock sits on the middle of the rope)
- on the right: a matching chunky green cartoon key (round bow with a hole, two or three teeth), tilted up towards the lock,
  with a soft motion swoosh and 3 small sparkles between key and lock, as if it is flying in to open it
- soft 3D cartoon style, glossy, thick rounded edges, light from the upper left
- no background, no shadow on the ground, no text, no frame
```

Mẹo: muốn hai ảnh cùng một kiểu thì gen ảnh băng trước, rồi gửi kèm nó khi gen ảnh khóa ("same style and lighting as the attached image"). Gửi ảnh về đây, tôi cắt về 1200 × 600 và đặt vào đúng chỗ.

---

# Blocker mới: Mũi tên một chiều, Bom đếm lượt, Dây xích đôi

Cùng quy ước như trên: **nền trong suốt (PNG alpha)**, không chữ, ánh sáng góc trên trái, kiểu 3D hoạt hình bóng bẩy. Khi chưa có ảnh, game **vẽ tạm bằng code** (và popup intro vẽ tạm bằng `Board.introPic`), nên không có ảnh nào bị thiếu khi chạy. Có ảnh thì: đưa về đúng size (`tools/fit_asset.py`), đặt vào `assets/art/Blockers/`, thêm tên file vào danh sách tải trong `loadBlockerArt` (`js/board.js`), và với ảnh Intro thì đặt `img: 'Intro_X'` trong `NEWBLK` (`js/main.js`).

| File | Khổ ChatGPT | File cuối | Ghi chú |
|---|---|---|---|
| `Arrow_Badge.png` | 1024 × 1024 | 512 × 512, huy hiệu tròn 400 giữa ảnh | Mũi tên **chỉ sang phải**, game xoay theo dây. Không nhuộm |
| `Arrow_Chevron.png` | 1024 × 1024 | 128 × 128 | Dấu ">" trắng nhỏ, chỉ sang phải, rải dọc thân dây |
| `Bomb.png` | 1024 × 1024 | 512 × 512, thân bom tròn 400 giữa ảnh, hơi lệch xuống | **Không vẽ số** – game in số lượt lên thân bom |
| `Chain_Link.png` | 1536 × 1024 | 512 × 256 | Một mắt xích nằm ngang, nhìn chính diện (thấy lỗ) |
| `Intro_Arrow.png` / `Intro_Bomb.png` / `Intro_Chain.png` | 1536 × 1024 | 1200 × 600 (khung 2:1) | Ảnh popup "blocker mới", nền trong suốt |

## 9. Huy hiệu mũi tên
```
Game sprite: a round badge with a bold arrow, for a casual mobile puzzle game about untangling coloured ropes.
Canvas 1024x1024, TRANSPARENT background (PNG with alpha). The badge is a circle 800 px across, exactly centred.
- cream-white face (#FFF8EC) with a thick dark navy rim (#24345C), soft 3D cartoon style, glossy highlight at the upper left
- in the middle a chunky rounded arrow POINTING STRAIGHT RIGHT, bright sky blue (#2F9BFF) with a darker blue outline,
  arrow fills about 65% of the badge width
- nothing outside the badge, no shadow on the ground, no text
```

## 10. Dấu chevron trên thân dây
```
Game sprite: one small rounded chevron ">" mark, POINTING STRAIGHT RIGHT.
Canvas 1024x1024, TRANSPARENT background. The chevron is centred, about 560 px tall, stroke about 150 px thick with fully
rounded ends and corner, pure white with a thin soft dark-brown outline (#3C281E at 45% opacity) so it reads on any rope colour.
- flat, no gradient, no shadow outside, no text, nothing else on the canvas
```

## 11. Quả bom (game in số lên thân)
```
Game sprite: a cute round cartoon BOMB for a casual mobile puzzle game, front view.
Canvas 1024x1024, TRANSPARENT background. The round bomb body is 800 px across, centred horizontally, its centre about
60 px BELOW the middle of the canvas, so the fuse fits above it.
- glossy dark slate-blue body (#33364A to #1D1F2C), big soft white highlight at the upper left, a short grey metal cap on the
  upper right with a curly brown fuse and a small bright yellow-orange spark at its tip
- the CENTRE OF THE BODY MUST STAY PLAIN AND DARK (the game prints a big white number there) - no face, no skull, no text
- soft 3D cartoon style, nothing else on the canvas, no shadow on the ground
```

## 12. Mắt xích
```
Game sprite: ONE single chain link lying horizontally, seen face-on so the oval hole in the middle is visible.
Canvas 1536x1024, TRANSPARENT background. The link is an elongated rounded oval about 1300 px long and 620 px tall, centred,
metal thickness about 150 px.
- polished steel grey (#B4BCC8) with a darker grey edge (#434A58), bright white highlight along the top, soft 3D cartoon style
- the hole in the middle is fully transparent
- only one link, nothing else, no shadow outside, no text
```

## 13. Ảnh popup – Intro_Arrow
```
Game illustration for a "new obstacle" popup in a cozy casual mobile puzzle game about untangling coloured ropes.
Canvas 1536x1024, TRANSPARENT background (PNG with alpha). Keep everything inside the central band: the art must fit a
1400 x 700 area centred on the canvas, with empty transparent margin all around.
- one thick glossy sky-blue rope (#2F9BFF) lying horizontally with a gentle S-curve, a round shiny ball at each end
- small white chevron marks ">" along the rope, all pointing to the RIGHT, and in the middle of the rope a round cream badge
  with a dark navy rim holding a bold blue arrow pointing RIGHT
- a soft motion swoosh behind the right-hand ball, as if the rope can only slide that way; light from the upper left
- soft 3D cartoon style, no background, no shadow on the ground, no text, no frame
```

## 14. Ảnh popup – Intro_Bomb
```
Game illustration for a "new obstacle" popup in a cozy casual mobile puzzle game about untangling coloured ropes.
Canvas 1536x1024, TRANSPARENT background (PNG with alpha). Keep everything inside the central band: the art must fit a
1400 x 700 area centred on the canvas, with empty transparent margin all around.
- one thick glossy orange rope (#E88C08) lying horizontally with a gentle curve, a round shiny ball at each end
- sitting on the middle of the rope: a cute round cartoon bomb, glossy dark slate body, curly fuse with a bright spark,
  a big white number "3" printed on the bomb body
- 3-4 small orange sparks and a faint red glow around the bomb, light from the upper left
- soft 3D cartoon style, no background, no shadow on the ground, no other text, no frame
```

## 15. Ảnh popup – Intro_Chain
```
Game illustration for a "new obstacle" popup in a cozy casual mobile puzzle game about untangling coloured ropes.
Canvas 1536x1024, TRANSPARENT background (PNG with alpha). Keep everything inside the central band: the art must fit a
1400 x 700 area centred on the canvas, with empty transparent margin all around.
- two thick glossy ropes lying horizontally one above the other: a grass-green one (#1BAC00) on top and a purple one
  (#6800C7) below, gentle curves, a round shiny ball at each end of each rope
- a short steel chain of 4-5 grey links hangs between the middles of the two ropes, joining them
- a few small sparkles; light from the upper left
- soft 3D cartoon style, no background, no shadow on the ground, no text, no frame
```

## Luật và dữ liệu level (đã làm trong code)

**Mũi tên một chiều** – thêm `"arrow": 1` hoặc `-1` vào dây. `1` = bi ĐẦU chạy về bi CUỐI (giống bấm bi đầu), `-1` ngược lại.
- Trên dây có dấu ">" trắng dọc thân và huy hiệu mũi tên ở giữa, cùng chỉ hướng dây rút ra.
- Bấm bi sai đầu → dây lắc, báo "One way only! Follow the arrows", **không mất tim**.
- Bấm đúng đầu nhưng đường đang bị chặn → dây lắc, báo "The way out is blocked…", **không mất tim**.
- Hint chỉ gợi ý dây mũi tên theo đúng hướng mũi tên. Cut gỡ được bình thường.

**Bom đếm lượt** – thêm `"bomb": N` vào dây.
- Mỗi lượt bấm **rút dây thật** (bất kỳ dây nào) thì mọi quả bom còn trên bàn giảm 1. Bấm bị lắc (băng, khóa, mũi tên, xích) và Cut **không** tính lượt.
- Còn ≤ 2 thì bom đỏ lên và nhấp nháy. Về 0 mà dây chưa rút → nổ: **thua level luôn** (hết tim, popup "Boom!" thay cho "Out of hearts"). Chọn chơi tiếp thì được 3 tim và bom đếm lại từ N; bỏ thì mất 1 mạng như thua thường.
- Rút được dây (hoặc Cut dây đó) → gỡ bom, có sao vàng.
- Nếu đúng lượt về 0 chính dây bom đang chạy ra: rút xong thì gỡ bom; nếu dây đó va và bật lại thì nổ.
- Hint ưu tiên dây bom gỡ được ngay (số nhỏ nhất trước).
- Đã chốt (14/12/2026): bom nổ = thua level. Chỉnh trong `js/board.js`: `BOMB = { damage: Infinity, reset: true }` (`damage` = số tim mất, `reset` = đếm lại từ N sau khi chơi tiếp). Cut không tính lượt.

**Dây xích đôi** – thêm `"chain": "<id dây kia>"` vào MỘT trong hai dây.
- Xích vẽ giữa 2 điểm gần nhau nhất ở nửa giữa của 2 dây.
- Bấm 1 dây → cả 2 cùng rút (dây kia đi theo mũi tên của nó nếu có, không thì đầu nào trống). Chỉ rút khi **đường của cả 2 đều trống**; không thì cả 2 lắc, báo "Chained! Both strands need a clear path", **không mất tim**. Rút được thì xích đứt, mắt xích rơi xuống.
- Hint không chỉ vào cặp xích khi một dây còn kẹt; khi gợi ý cặp xích thì cả 2 dây cùng sáng.
- Cut 1 dây → xích đứt, dây còn lại thành dây thường.

**Bộ level (`node tools/blockerize.mjs`, chạy ~30 giây, solver hiểu cả 5 blocker):**
- Mỗi 10 level ra **1 blocker mới**: L11 Băng, L21 Khóa – chìa, L31 Mũi tên, L41 Bom, L51 Xích (level giới thiệu có popup + tip). **2 level ngay sau** chỉ có đúng blocker đó (12–13, 22–23, 32–33, 42–43, 52–53).
- Từ L11 **mọi level đều có blocker**, trộn các loại đã mở; loại mới nhất xuất hiện nhiều hơn trong 10 level của nó. Normal 1–2 loại, Hard 2 loại, Super Hard 2–3 loại và nhiều hơn mỗi loại.
- Level giới thiệu dùng bàn chọn tay (`PIN` trong tool): L11 level27, L21 new21, L31 level67, L41 level61, L51 level16.
- Bom: số lượt = số lượt sớm nhất rút được dây bom + 3 (Normal) / 2 (Hard) / 1 (Super Hard); level giới thiệu +2.

**Thử nhanh:** thanh dev (`?dev=1`) → mục "Blocker": "+ Mũi tên (2 dây)", "+ Bom 5 lượt", "+ Xích đôi" (luôn gắn lên dây gỡ được ngay nên không kẹt), và "Popup mũi tên / bom / xích".
