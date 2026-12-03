# Tangle Art — UI Assembly Guide

Hướng dẫn này mô tả cách bản HTML5 hiện tại ráp từng màn từ bộ art Tangle Art, kèm chữ, trạng thái và luật mà UI đang dùng. Cập nhật ngày 3/12/2026, theo nhánh HuyLPQ. Hướng dẫn gốc của bộ art (vị trí theo % màn hình, dùng cho Unity) giữ nguyên trong `docs/Art-Kit-Guide.md`.

## 0. Cách giao diện được dựng

| File | Vai trò |
|---|---|
| `js/ui-map.js` | `UIMAP`: bảng màu, mọi skin (ảnh hoặc khung vẽ bằng code) và mọi slot (vị trí + neo) của từng màn. Đổi art hay vị trí thì sửa ở đây. |
| `js/uikit.js` | `UIKit`: dựng phần tử từ slot, gắn skin, cắt 9 mảnh (nine-slice), vẽ nút (`face`), vẽ node level (`disk`), chữ tự thu nhỏ cho vừa ô, vùng bấm mở rộng. |
| `js/main.js` | Luồng game và từng màn: Home, Lives, Shop, Ad-Free, mua coin, màn chơi, Settings, booster, hết tim, thua, thắng. |
| `js/board.js` | Bàn chơi trên canvas: dây, bi, va chạm, Cut, tutorial lượt đầu, chất liệu dây (Phẳng / Cuộn len). |
| `js/matpanel.js` | Danh sách chọn chất liệu cho dev (chỉ hiện khi có `?dev=1` hoặc `?preview=1`). |
| `assets/art/` | Bộ PNG đã nâng 2x. `AdFree/` là bộ banner + popup Ad-Free kèm `Layout.json`. `Materials/Yarn/` là bộ PNG len. |

**Hệ toạ độ.** Mọi số đo là đơn vị thiết kế trên khung 1080 × 1920. Khung được phóng đều theo chiều rộng màn hình (ở máy rộng 390 px: 1 đơn vị ≈ 0,361 px, chữ cỡ 36 ≈ 13 px). Nền phủ kín màn, nội dung nằm trong cột rộng 1080 ở giữa. Trên PC, game hiện trong khung điện thoại dọc tỉ lệ 390 : 844.

**Neo (anchor) của slot.** `top` bám mép trên (cộng safe area trên), `bottom` bám mép dưới, `center` nằm giữa phần dư chiều cao, `fill` kéo giãn theo chiều cao. Màn dài hơn 9:16 thì phần dư được chia theo neo.

**Chữ.** Một font cho toàn game: Baloo Da, đậm 700 (đậm giả lập từ bản Regular). Chữ tự thu nhỏ khi dài hơn ô (mặc định không dưới 70% cỡ gốc) và được căn giữa theo nét chữ thật, không theo hộp chữ. Số không có dấu phẩy ngăn cách (2000, 1000).

**Đổi art.** Mỗi skin trong `UIMAP.skins` trỏ tới một PNG (`sprite`) và cách hiển thị (`fit`: `slice`, `contain`, `stretch`, `cover`, `lobes`). Skin không có `sprite` được vẽ bằng code (`face`, `disk`, `css`); muốn dùng ảnh thì thêm `sprite`. Thiếu PNG thì có màu dự phòng.

## 1. Home

| Slot | Vị trí (x, y, w, h) · neo | Thành phần | Ghi chú |
|---|---|---|---|
| `bg.home` | toàn màn | Nền sợi chỉ | `Home/Background_Thread_Full` |
| `home.lives` | 56, 28, 392, 100 · top | Ô tim | Tim đỏ có số tim. Đang hồi: dòng "Next life in" (cỡ 30) trên đồng hồ (cỡ 40). Đầy: "Full". Bấm mở popup Lives. |
| `home.coins` | 632, 28, 392, 100 · top | Ô coin | Bấm mở Shop, cuộn tới lưới gói coin. |
| `home.daily` | 14, 170, 200, 196 · top | Daily Challenge | Icon + nhãn 2 dòng cỡ 37 (≈ 13,4 px). Dấu tích khi đã chơi hôm nay. |
| `home.noAds` | 866, 170, 200, 196 · top | No Ads Offer | Mở thẳng popup Ad-Free. Ẩn khi đã mua. |
| node | x 540, y 282 / 552 / 824 / 1096 / 1366 | 5 node level | Vẽ bằng code (`disk`): viền ngà, đế lộ 5% ở đáy, mặt vòm. Xám = chưa mở, xanh lá = hiện tại (to 118%), xanh dương = đã qua. Số trắng cao ≈ 38% đường kính. |
| dây | qua tâm từng node | Dây vàng | Một đường thẳng đứng liền nằm sau node, đi qua tâm từng node, khuất sau nút chính. Chế độ dev chọn Cuộn len thì thành len vàng. |
| `home.cta` | 324, 1508, 432, 136 · bottom | Nút chính | Mặt lime, cạnh dưới xanh đậm 12. Chữ "Play Level {n}". Hết tim: "Get lives", mở popup Lives. |
| `nav.*` | xem mục 13 | Thanh dưới | Tab Home đang chọn. |

## 2. Popup Lives

Khung kem + ruy băng teal "Lives", cao 980. Số tim tối đa, thời gian hồi và giá lấy từ `MAX_LIVES = 5`, `REGEN_MS = 20 phút`, `REFILL_COST = 300`.

| Dòng | Nội dung |
|---|---|
| Tim | Icon tim với số tim hiện có. |
| Số tim | "{hiện có}/{tối đa} lives", ví dụ "4/5 lives". |
| Đồng hồ | "Next life in mm:ss". Đầy: "Lives are full". |
| Chờ miễn phí | "Free: all lives back in h:mm:ss" (cỡ 38). |
| Đủ coin | "or skip the wait" + nút "Refill to 5 · [coin] 300". |
| Thiếu coin | "Refill to 5 costs [coin] 300", "Need {n} more coin(s)" màu coral, nút "Get coins" (mở Shop; mua xong quay lại popup này với số dư mới). |
| Đầy tim | Nút refill bị mờ, bấm không trừ coin. |

## 3. Shop

| Phần | Vị trí · neo | Ghi chú |
|---|---|---|
| Header | -18, 0, 1116, 132 · top | Dải đỏ: ví coin (bấm cuộn tới gói coin), chữ "SHOP", nút X. |
| Mái hiên | -12, 52, 1104, 184 · top | Vỏ sò đỏ trắng lặp, nền ngọc lam phía sau. |
| Thanh thiếu coin | 170, 148, 740, 76 · top | Chỉ hiện khi Shop mở cho một khoản mua: "Need {n} more coins {lý do}". |
| Danh sách | 0, 216, 1080, 1540 · fill | Banner Ad-Free + lưới 6 gói. Hàng thẻ giãn theo chiều cao (410–530), dưới cùng chừa 80 để hàng cuối không bị tab nổi che. |
| Banner Ad-Free | 30, 20, rộng 1020 | Ráp từ `AdFree/01_Shop_Banner` theo `Layout.json` (canvas 687 × 376, một tỉ lệ). Nhãn "One-time offer" trên mép trên. Đã mua: nút giá thành "Owned". |
| Thẻ gói | 2 cột, x 30 / 550, rộng 500 | Hình gói, số coin, nút giá xanh 304 × 94. Gói rẻ nhất đủ bù phần thiếu được viền vàng + nhãn "Covers it". |

**Danh sách gói (một nguồn cho thẻ, popup và phần thưởng):** 100 coin $1.99 · 300 coin $4.99 · 1000 coin $14.99 · 2000 coin $29.99 · 5000 coin $54.99 · 10000 coin $99.99. Khi có cửa hàng thật, giá địa phương của store là chuẩn và SKU 300 cần sửa trong catalog của store.

**Shop mở từ màn chơi:** ẩn thanh dưới, bàn chơi dừng. Nếu mở cho hồi sinh / booster / refill thì hiện thanh thiếu coin và gói gợi ý. Mua đủ thì tự quay về popup gốc. Bấm X quay về popup gốc hoặc bàn chơi với nguyên level, tim và vị trí dây. Mua coin chỉ cộng ví, người chơi tự xác nhận khoản mua gốc.

## 4. Popup Ad-Free

Ráp từ `AdFree/02_Purchase_Popup` (canvas 760 × 920, phóng rộng 840). Mọi chữ là chữ thật, số lấy từ `OFFER` (gỡ quảng cáo, 2000 coin, 3 Hint, 3 Cut, $14.99).

- TV No Ads có quầng sáng thở 65% → 100% trong 2,4 giây; quầng và tia không nhận bấm.
- Dưới TV: "Removes forced ads / and banner ads."
- Hàng thưởng: "2000 coins", "Hint ×3", "Cut ×3"; ngay dưới là nút giá.
- Bản demo: dòng "Demo build: no real payment".
- Mua: gói được cộng đúng một lần dù bấm nhanh. Đã sở hữu: báo "Ads are already removed".
- Cửa hàng thật: project chưa có backend. Code đã có nhánh `STORE.real` hiện "Restore purchases"; Restore chỉ trả lại quyền gỡ quảng cáo, không cộng lại coin hay booster.

## 5. Popup mua coin

Tiêu đề "{n} Coins", một hình gói, dòng "Balance: [coin] {hiện có} → {sau khi mua}", dòng demo, nút "Buy · {giá}". Tiêu đề, hình, giá và số coin cộng đều theo cùng mã gói. Bấm nhanh chỉ cộng một lần.

## 6. Màn chơi

| Slot | Vị trí · neo | Thành phần |
|---|---|---|
| `game.wallet` | 38, 41, 270, 88 · top | Ví coin (mở Shop từ màn chơi). |
| `game.level` | 368, 41, 344, 88 · top | "LEVEL {n}", cùng cỡ chữ 42 và cùng đường giữa với ví và nút cài đặt. Level khó đổi màu chữ. |
| `game.settings` | 944, 36, 98, 98 · top | Nút cài đặt. |
| tim | x 440 / 540 / 640, y 184 | 3 tim của lượt chơi (khác tim Home). |
| `game.track` / `game.fill` | 72, 302, 936, 22 · top | Thanh tiến độ. |
| `game.cutPrompt` | 210, 350, 660, 72 · top | Lời nhắc chung (tutorial, level khó). |
| `game.board` | 24, 432, 1032, 1100 · fill | Bàn chơi: cả hình (kể cả bi đầu mút) được fit bằng một tỉ lệ, chừa 55 cho bi lớn nhất. |
| `game.cutBar` | 150, 1544, 780, 84 · bottom | Thanh "Tap a rope to cut" khi đang cắt. |
| `game.hint` / `game.cut` | 332 / 564, 1644, 184, 184 · bottom | Booster với badge số lượng ("+" khi hết). |

**Tutorial lượt đầu (level có `tut.type = 1`):** lời nhắc "Tap a ball to unwind" và một dây có đường thoát (theo luật di chuyển) sáng lên như Hint. Gỡ được một dây thì tắt, lưu vào `save.tut` để không hiện lại. Dây vừa bấm sáng lên 0,3 giây. Không còn icon bàn tay chỉ.

**Hint:** chọn một dây có đường thoát; dây đó được vẽ lên trên cùng với viền trắng ấm và quầng sáng vàng nhấp nháy. Cả thân dây lẫn hai quả bi đầu mút cùng sáng. Hint dùng được cả ở level 1 (khi đó thay cho gợi ý tutorial).

## 7. Cut mode

- Bật kéo: nhãn booster thành "Cancel cut", badge ẩn, thanh "Tap a rope to cut" (icon kéo) hiện trên hàng booster, mọi dây cắt được có đường nét đứt chạy dọc.
- Hint bị mờ và khóa trong lúc cắt ("Cancel the cut first").
- Chỉ trừ 1 Cut khi cắt thành công. Bật, bấm trượt hay hủy đều không trừ.
- Chỗ dây chồng nhau: chọn dây được vẽ trên cùng. Bấm lần hai trong 0,35 giây sau khi cắt bị bỏ qua.

## 8. Popup Settings

Bảng xanh 1008 × 1296 (336 × 432 px ở máy 360 px), viền ngà, bảng tên "Settings", nút X đỏ.

| Phần | Vị trí trên bảng | Ghi chú |
|---|---|---|
| Music / Sound / Vibration | 111 / 393 / 675, 246, 222 × 222 | Bật xanh, tắt đỏ + gạch chéo. Lưu trong `lt_audio`. |
| Hàng quảng cáo | 90, 534, 828 × 192 | Chưa mua: "Remove Ads ›" mở popup Ad-Free, đóng thì quay lại Settings. Đã mua: "Ads removed ✓" (không bấm). |
| Restart | 141, 786, 726 × 186 | Icon + chữ "Restart". Hỏi lại: "Cleared ropes come back and hearts reset to 3. No life is used." |
| Quit | 141, 1008, 726 × 186 | Hỏi lại: "This board's progress is lost. No life is used." |

X và Cancel quay về đúng bàn đang dừng. Theo luật hiện tại, Restart và Quit không trừ tim Home.

## 9. Popup mua booster

Icon, "Get 3 Hints" / "Get 3 Cuts", công dụng ("Shows a safe move" / "Removes one rope you choose"), "You have [coin] {số dư}". Số lượng và giá lấy từ `BOOST` (3 Hint 150 coin, 3 Cut 200 coin).

- Đủ coin: một nút "Buy 3 Hints · [coin] 150" và nút X, không có nút Shop.
- Thiếu: "Need {n} more coins" + "Get coins"; từ Shop quay lại thì popup mở lại và tính lại.
- Mua chỉ cộng vào kho, người chơi tự dùng.

## 10. Popup hết tim

"Keep going?", "Keep your progress and refill 3 hearts", nút "Continue · [coin] 100" (hồi 3 tim trên cùng bàn). Thiếu coin: "Need {n} more coins to continue" + "Get coins"; đề nghị hồi sinh giữ nguyên qua Shop. Nút phụ "End attempt" kèm dòng "Uses 1 life · {a} → {b} lives on Home". Đây là chỗ duy nhất trừ tim Home, và chỉ trừ một lần.

## 11. Popup thua

"This attempt ended.", dòng tim "1 life used · {n} lives left". Chưa gỡ dây nào: "Look for a ball with a clear path"; gỡ một phần: "{k} of {tổng} ropes cleared". Còn tim: "Retry" (chính) + "Home". Hết tim: "No lives left. Get lives to try again." + "Get lives". Mở lại popup không trừ tim.

## 12. Màn thắng (Level Complete)

Lớp phủ toàn màn từ `assets/art/Victory/` (bộ `Tangle_Art_Level_Complete_Assets`), thay cho popup kem cũ. Bàn chơi vừa xong vẫn hiện mờ dưới nền tối 85%; nền này chặn bấm vào HUD và booster.

| Thành phần | Vị trí (tâm, khung 1080 × 1920) | Ảnh |
|---|---|---|
| Tia sáng sau tiêu đề | (540, 365), 730 × 730, mờ 63%, xoay chậm | `Victory_Gold_Rays` |
| Cờ hai góc | trên cùng, cách mép 30, 148 × 240 (bên phải lật ngang) | `Victory_Corner_Pennant` |
| Dây cờ hai bên | x 0 và 730, y 615, 350 × 155 (bên phải lật ngang) | `Victory_Side_Bunting` |
| Vương miện + ruy băng "LEVEL COMPLETE!" | (540, 395), 900 × 520, hiệu ứng bật ra | `Victory_Header_EN` |
| Coin thưởng | (540, 995), 252 × 174, nảy nhẹ; tia sáng 425 × 425 mờ 40% phía sau | `Victory_Coins` |
| Chữ thưởng | (540, 1220), trắng cỡ 92 bóng navy: "+{thưởng} Coins" | chữ thật |
| Nút Continue | (540, 1400), 550 × 154 | `Victory_Continue_EN` |

Trên máy dài hơn, các nhóm giữ tỉ lệ theo chiều cao vùng an toàn: ruy băng 25,5%, coin 51,8%, chữ 63,5%, nút 72,9%. Kết quả lượt chơi (tim, thời gian, số dây, thưởng) vẫn được chốt một lần; thưởng cộng đúng một lần, ví chạy lên bằng coin bay. Continue chạy ngay cả khi hiệu ứng chưa xong và chỉ sang đúng một level dù bấm nhanh hai lần (level Daily thì về Home).

## 13. Thanh dưới (Home và Shop)

Một thành phần dùng chung, theo màn đang hiện. Hàng bấm cao 164 ở `bottom`, 3 cột bằng nhau (360 mỗi cột).

- Tab đang chọn: khuôn teal 360 × 194 nhô 30 trên mép thanh, bo góc trên 26, icon và chữ nâng 22, chữ trắng; đổi tab chạy 150 ms.
- Tab thường: icon + chữ navy trên nền kem.
- Coming Soon: xám kín cả cột, ổ khóa, không bấm được.
- Nút Back của trình duyệt / điện thoại đóng Shop.

## 14. Chất liệu dây (dev)

- Chơi bình thường luôn dùng dây Phẳng. Danh sách "Chất liệu dây" chỉ hiện trên PC khi địa chỉ có `?dev=1` (hoặc `?preview=1`).
- Hai lựa chọn: Phẳng và Cuộn len. Trong chế độ dev, cả hai dùng cùng bộ màu (màu len), cùng độ dày và cùng cỡ đầu mút để so sánh chất liệu. Đổi chất liệu không tải lại level.
- Cuộn len dùng `Materials/Yarn/`: ô dây lặp 512 × 128 nhuộm theo màu dây và dán dọc đường cong theo quãng đường; cuộn len gồm lớp sợi (nhuộm, xoay khi lăn, to dần khi quấn) và lớp bóng sáng đứng yên. Dây vàng ở Home dùng `Yarn_Cord_Gold_Tile`.

## 15. Số liệu kinh tế (bản demo)

| Mục | Giá trị |
|---|---|
| Tim Home | Tối đa 5, hồi 1 tim / 20 phút, đầy ngay 300 coin |
| Tim trong lượt | 3; hồi sinh 3 tim giá 100 coin |
| Thưởng thắng | 20 / 30 / 40 coin theo độ khó; Daily 100 |
| Booster | 3 Hint 150 coin; 3 Cut 200 coin |
| Khởi đầu | 500 coin, 3 Hint, 2 Cut |
| Ad-Free Deal | $14.99: gỡ quảng cáo, 2000 coin, 3 Hint, 3 Cut (mua một lần) |
