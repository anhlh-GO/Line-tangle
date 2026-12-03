# Line Tangle – Prompt thanh tiến trình kiểu Len

Bản Len hiện chạy bằng art có sẵn (dây thừng hồng + cuộn len hồng của bộ Themes). Muốn art riêng đẹp hơn thì làm 3 ảnh dưới đây rồi gửi lại.

| Ảnh | Khổ ChatGPT | File cuối | Ghi chú |
|---|---|---|---|
| Rãnh nền | 1536 × 1024 | `assets/art/Gameplay/Progress_Yarn_Track.png` (~952 × 44 khi hiển thị) | Rãnh vải đan, giữa đều để kéo giãn |
| Dây len (phần đầy) | 1536 × 1024 | `assets/art/Gameplay/Progress_Yarn_Fill.png` → ô lặp 512 × 128 | Lặp liền trái–phải, game lặp chứ không kéo giãn |
| Cuộn len ở đầu | 1024 × 1024 | `assets/art/Gameplay/Progress_Yarn_Ball.png` → 256 × 256 | Lăn theo tiến độ |

## Prompt 1 – Rãnh nền
```
Game UI asset: an EMPTY horizontal progress bar groove for a cozy knitting-themed casual mobile puzzle game.
Canvas 1536x1024, TRANSPARENT background (PNG with alpha). The bar is centred, perfectly straight and horizontal, 1400 px long and 180 px tall, with fully rounded pill ends.
- looks like a soft channel in cream knitted fabric (#F1E3CD): fine calm stockinette texture, a gentle inner shadow along the top edge, a thin lighter rim along the bottom edge
- the middle section must be uniform (no seams, no objects) so it can be stretched horizontally
- no stripes, no text, no icons, no drop shadow outside the bar, nothing else on the canvas
```

## Prompt 2 – Dây len (phần đầy, ô lặp)
```
Game texture asset: one seamless horizontal strand of chunky twisted wool yarn used as the FILL of a progress bar.
Canvas 1536x1024, TRANSPARENT background. The strand runs perfectly straight and horizontal across the FULL width, centred vertically; the strand band is 384 px tall and the yarn fills almost all of it (about 340 px thick).
- candy pink yarn (#EC86B6 with lighter #F6B3D2 plies), 2-ply twist with clear diagonal plies, soft visible fibres, matte
- exactly 6 twists across the width, evenly spaced, so the left edge joins the right edge seamlessly (tileable horizontally)
- soft shading for roundness (lighter top, darker bottom edge), light from the upper left
- no knots, no ends, no shadow outside the strand, no text
```

## Prompt 3 – Cuộn len ở đầu thanh
```
Game sprite: a small round ball of wound pink wool yarn, seen from the front, for the tip of a progress bar.
Canvas 1024x1024, TRANSPARENT background. The ball is a perfect circle 760 px in diameter, exactly centred, with a soft contact shadow just below it inside the canvas.
- candy pink yarn (#EC86B6) wrapped in several crossing directions, visible fibres, matte, one short loose strand end on the left that leads into the bar
- light from the upper left, gentle highlight at 10 o'clock
- nothing else on the canvas, no text, no needles
```

Gửi 3 ảnh về đây: tôi đưa về đúng size và thay vào skin `progress.track.yarn`, `progress.fill.yarn`, `pbar.ball` trong `js/ui-map.js`.
