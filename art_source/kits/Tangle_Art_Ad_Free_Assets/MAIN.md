# Ad-Free Deal · hướng dẫn ráp PNG

Bộ này gồm 20 lớp cho banner Shop và 22 lớp cho popup mua. Mỗi thư mục có đủ hình để ráp riêng. Hai ảnh trong `Previews` là bản ráp thử từ chính các PNG trong bộ. Bốn icon được dựng lại theo mockup để xuất alpha sạch. Các tấm nền và mặt nút trống có thể thay độc lập.

## Cách ráp

1. Chọn thư mục theo màn. Xếp các file theo số đầu tên, số nhỏ ở dưới và số lớn ở trên.
2. Đặt các lớp theo bảng bên dưới. X, Y tính bằng pixel thiết kế từ góc trên trái của khung. W, H là kích thước ô hiển thị. Phóng cả khung đồng đều theo chiều rộng màn hình.
3. `contain` giữ tỷ lệ và căn giữa trong ô. `stretch` phủ hết ô. Nếu engine dùng pivot tâm, chuyển sang tâm bằng (X + W/2, Y + H/2).
4. Halo và Rays nằm sau TV. Có thể đổi opacity cả hai theo chu kỳ 2,4 giây, còn TV và chữ đứng yên. Bóng đèn, kéo, rương và TV đều là hình riêng.
5. Giá, lượng coin, chữ coins và mỗi badge ×3 là các PNG riêng. Khi lấy giá hoặc phần thưởng động từ catalog, thay đúng lớp chữ bằng text trong engine, giữ vị trí đã khai báo. Giá mẫu $14.99, nhận 2.000 coin, 3 Hint và 3 Cut.
6. Khi mở popup, dùng overlay tối toàn màn hình phía dưới panel. Vùng bấm giá và nút X đặt trên control tương ứng.

## Hình tham chiếu trong ZIP

- `Previews/01_Shop_Banner.png`
- `Previews/02_Purchase_Popup.png`

`Layout.json` có tên file, z-order theo thứ tự mảng, kích thước PNG, cách scale và nội dung text.

## 01_Shop_Banner

Khung thiết kế 687 × 376.

| PNG | X | Y | W | H | Cách hiển thị |
| --- | ---: | ---: | ---: | ---: | --- |
| 01_Full_Card_Frame_Blank.png | 9 | 9 | 665 | 356 | stretch |
| 02_Full_Inner_Violet_Field_Blank.png | 20 | 20 | 643 | 328 | stretch |
| 03_Bottom_Orange_Footer_Blank.png | 19 | 247 | 645 | 99 | stretch |
| 04_Center_Chest_Tile_Blank.png | 245 | 38 | 187 | 196 | stretch |
| 05_Right_Top_Hint_Tile_Blank.png | 441 | 41 | 211 | 91 | stretch |
| 06_Right_Bottom_Cut_Tile_Blank.png | 441 | 135 | 211 | 92 | stretch |
| 07_Left_No_Ads_Glow_Halo.png | 14 | 30 | 247 | 216 | stretch |
| 08_Left_No_Ads_Glow_Rays.png | 15 | 31 | 245 | 216 | stretch |
| 09_Left_No_Ads_TV_Icon.png | 58 | 60 | 156 | 145 | contain |
| 10_Center_Reward_Coin_Chest_Icon.png | 269 | 53 | 138 | 136 | contain |
| 11_Center_Reward_Coin_Amount_Text.png | 273 | 185 | 128 | 52 | contain |
| 12_Right_Top_Hint_Icon.png | 456 | 55 | 55 | 69 | contain |
| 13_Right_Top_Hint_Text.png | 513 | 67 | 86 | 44 | contain |
| 14_Right_Top_Hint_Quantity_Text.png | 589 | 67 | 59 | 44 | contain |
| 15_Right_Bottom_Cut_Icon.png | 453 | 141 | 67 | 71 | contain |
| 16_Right_Bottom_Cut_Text.png | 522 | 156 | 75 | 45 | contain |
| 17_Right_Bottom_Cut_Quantity_Text.png | 588 | 156 | 60 | 45 | contain |
| 18_Bottom_Left_Deal_Title_Text.png | 44 | 262 | 336 | 61 | contain |
| 19_Bottom_Right_Price_Button_Blank.png | 411 | 251 | 244 | 84 | stretch |
| 20_Bottom_Right_Price_Text.png | 457 | 266 | 156 | 54 | contain |

## 02_Purchase_Popup

Khung thiết kế 760 × 920.

| PNG | X | Y | W | H | Cách hiển thị |
| --- | ---: | ---: | ---: | ---: | --- |
| 01_Center_Cream_Panel_Blank.png | 16 | 89 | 710 | 814 | stretch |
| 02_Top_Title_Ribbon_Blank.png | 75 | 11 | 601 | 132 | stretch |
| 03_Top_Center_Deal_Title_Text.png | 192 | 36 | 380 | 67 | contain |
| 04_Top_Right_Close_Button_Blank.png | 644 | 53 | 106 | 104 | contain |
| 05_Top_Right_Close_X_Icon.png | 673 | 76 | 50 | 53 | contain |
| 06_Upper_Center_No_Ads_Glow_Halo.png | 183 | 120 | 377 | 239 | stretch |
| 07_Upper_Center_No_Ads_Glow_Rays.png | 180 | 120 | 382 | 240 | stretch |
| 08_Upper_Center_No_Ads_TV_Icon.png | 264 | 149 | 210 | 202 | contain |
| 09_Center_No_Ads_Benefit_Line_1_Text.png | 169 | 351 | 412 | 55 | contain |
| 10_Center_No_Ads_Benefit_Line_2_Text.png | 202 | 398 | 343 | 52 | contain |
| 11_Rewards_Left_Coin_Chest_Icon.png | 96 | 464 | 151 | 138 | contain |
| 12_Rewards_Middle_Hint_Icon.png | 337 | 489 | 81 | 101 | contain |
| 13_Rewards_Right_Cut_Icon.png | 520 | 471 | 112 | 124 | contain |
| 14_Rewards_Left_Coin_Amount_Text.png | 74 | 596 | 107 | 53 | contain |
| 15_Rewards_Left_Coin_Unit_Text.png | 172 | 596 | 104 | 53 | contain |
| 16_Rewards_Middle_Hint_Text.png | 317 | 600 | 83 | 47 | contain |
| 17_Rewards_Middle_Hint_Quantity_Text.png | 393 | 600 | 58 | 47 | contain |
| 18_Rewards_Right_Cut_Text.png | 518 | 597 | 78 | 51 | contain |
| 19_Rewards_Right_Cut_Quantity_Text.png | 587 | 597 | 60 | 51 | contain |
| 20_Bottom_Demo_Notice_Text.png | 145 | 667 | 454 | 52 | contain |
| 21_Bottom_Center_Price_Button_Blank.png | 200 | 744 | 338 | 109 | stretch |
| 22_Bottom_Center_Price_Text.png | 266 | 764 | 209 | 66 | contain |

