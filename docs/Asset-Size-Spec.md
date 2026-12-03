# Tangle Art – Quy định kích thước ảnh (Asset Size Spec)

File này sinh tự động bởi `python3 tools/asset_spec.py` từ ảnh đang có trong `assets/art`. Chỉ cần chạy lại khi thêm ảnh mới hoặc đổi tên ảnh.

## Cách thay một ảnh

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

## Bảng kích thước

Vùng vẽ = hình chữ nhật có pixel không trong suốt, dạng `x,y → x2,y2`. Phần ngoài vùng vẽ là lề trong suốt.


### AdFree/01_Shop_Banner

| File | Kích thước file | Tỉ lệ | Vùng vẽ | Khổ ChatGPT | Cách dùng | Viền 9 mảnh (trên, phải, dưới, trái) | Ghi chú |
|---|---|---|---|---|---|---|---|
| `AdFree/01_Shop_Banner/01_Full_Card_Frame_Blank.png` | **1330×712** | 1.87 | 0,0 → 1330,710 | 1536×1024 | Kéo giãn |  | Lớp Ad-Free, hiện 665×356 đơn vị |
| `AdFree/01_Shop_Banner/02_Full_Inner_Violet_Field_Blank.png` | **1286×656** | 1.96 | 0,0 → 1286,656 | 1536×1024 | Kéo giãn |  | Lớp Ad-Free, hiện 643×328 đơn vị |
| `AdFree/01_Shop_Banner/03_Bottom_Orange_Footer_Blank.png` | **1290×198** | 6.52 | 0,0 → 1290,198 | 1536×1024 | Kéo giãn |  | Lớp Ad-Free, hiện 645×99 đơn vị |
| `AdFree/01_Shop_Banner/04_Center_Chest_Tile_Blank.png` | **374×392** | 0.95 | 0,2 → 374,390 | 1024×1024 | Kéo giãn |  | Lớp Ad-Free, hiện 187×196 đơn vị |
| `AdFree/01_Shop_Banner/05_Right_Top_Hint_Tile_Blank.png` | **422×182** | 2.32 | 0,2 → 422,180 | 1536×1024 | Kéo giãn |  | Lớp Ad-Free, hiện 211×91 đơn vị |
| `AdFree/01_Shop_Banner/06_Right_Bottom_Cut_Tile_Blank.png` | **422×184** | 2.29 | 0,2 → 422,182 | 1536×1024 | Kéo giãn |  | Lớp Ad-Free, hiện 211×92 đơn vị |
| `AdFree/01_Shop_Banner/07_Left_No_Ads_Glow_Halo.png` | **640×640** | 1.00 | 61,61 → 579,579 | 1024×1024 | Kéo giãn |  | Lớp Ad-Free, hiện 247×216 đơn vị |
| `AdFree/01_Shop_Banner/08_Left_No_Ads_Glow_Rays.png` | **640×640** | 1.00 | 13,13 → 627,627 | 1024×1024 | Kéo giãn |  | Lớp Ad-Free, hiện 245×216 đơn vị |
| `AdFree/01_Shop_Banner/09_Left_No_Ads_TV_Icon.png` | **414×458** | 0.90 | 6,5 → 409,452 | 1024×1024 | Icon/vật thể |  | Lớp Ad-Free, hiện 156×145 đơn vị |
| `AdFree/01_Shop_Banner/10_Center_Reward_Coin_Chest_Icon.png` | **425×427** | 1.00 | 6,5 → 420,422 | 1024×1024 | Icon/vật thể |  | Lớp Ad-Free, hiện 138×136 đơn vị |
| `AdFree/01_Shop_Banner/11_Center_Reward_Coin_Amount_Text.png` | **128×52** | 2.46 | 11,8 → 119,43 | 1536×1024 | Chữ (không dùng) |  | Lớp Ad-Free, hiện 128×52 đơn vị |
| `AdFree/01_Shop_Banner/12_Right_Top_Hint_Icon.png` | **279×397** | 0.70 | 5,6 → 274,392 | 1024×1536 | Icon/vật thể |  | Lớp Ad-Free, hiện 55×69 đơn vị |
| `AdFree/01_Shop_Banner/13_Right_Top_Hint_Text.png` | **86×44** | 1.95 | 9,8 → 76,37 | 1536×1024 | Chữ (không dùng) |  | Lớp Ad-Free, hiện 86×44 đơn vị |
| `AdFree/01_Shop_Banner/14_Right_Top_Hint_Quantity_Text.png` | **59×44** | 1.34 | 8,9 → 50,37 | 1536×1024 | Chữ (không dùng) |  | Lớp Ad-Free, hiện 59×44 đơn vị |
| `AdFree/01_Shop_Banner/15_Right_Bottom_Cut_Icon.png` | **408×459** | 0.89 | 5,6 → 402,453 | 1024×1024 | Icon/vật thể |  | Lớp Ad-Free, hiện 67×71 đơn vị |
| `AdFree/01_Shop_Banner/16_Right_Bottom_Cut_Text.png` | **75×45** | 1.67 | 6,8 → 67,36 | 1536×1024 | Chữ (không dùng) |  | Lớp Ad-Free, hiện 75×45 đơn vị |
| `AdFree/01_Shop_Banner/17_Right_Bottom_Cut_Quantity_Text.png` | **60×45** | 1.33 | 9,8 → 51,36 | 1536×1024 | Chữ (không dùng) |  | Lớp Ad-Free, hiện 60×45 đơn vị |
| `AdFree/01_Shop_Banner/18_Bottom_Left_Deal_Title_Text.png` | **336×61** | 5.51 | 11,8 → 321,49 | 1536×1024 | Chữ (không dùng) |  | Lớp Ad-Free, hiện 336×61 đơn vị |
| `AdFree/01_Shop_Banner/19_Bottom_Right_Price_Button_Blank.png` | **488×168** | 2.90 | 0,0 → 488,166 | 1536×1024 | Kéo giãn |  | Lớp Ad-Free, hiện 244×84 đơn vị |
| `AdFree/01_Shop_Banner/20_Bottom_Right_Price_Text.png` | **156×54** | 2.89 | 9,7 → 149,49 | 1536×1024 | Chữ (không dùng) |  | Lớp Ad-Free, hiện 156×54 đơn vị |

### AdFree/02_Purchase_Popup

| File | Kích thước file | Tỉ lệ | Vùng vẽ | Khổ ChatGPT | Cách dùng | Viền 9 mảnh (trên, phải, dưới, trái) | Ghi chú |
|---|---|---|---|---|---|---|---|
| `AdFree/02_Purchase_Popup/01_Center_Cream_Panel_Blank.png` | **1420×1628** | 0.87 | 0,0 → 1420,1626 | 1024×1024 | Kéo giãn |  | Lớp Ad-Free, hiện 710×814 đơn vị |
| `AdFree/02_Purchase_Popup/02_Top_Title_Ribbon_Blank.png` | **438×141** | 3.11 | 6,6 → 432,135 | 1536×1024 | Kéo giãn |  | Lớp Ad-Free, hiện 601×132 đơn vị |
| `AdFree/02_Purchase_Popup/03_Top_Center_Deal_Title_Text.png` | **380×67** | 5.67 | 9,10 → 371,57 | 1536×1024 | Chữ (không dùng) |  | Lớp Ad-Free, hiện 380×67 đơn vị |
| `AdFree/02_Purchase_Popup/04_Top_Right_Close_Button_Blank.png` | **249×251** | 0.99 | 6,6 → 243,245 | 1024×1024 | Icon/vật thể |  | Lớp Ad-Free, hiện 106×104 đơn vị |
| `AdFree/02_Purchase_Popup/05_Top_Right_Close_X_Icon.png` | **175×174** | 1.01 | 3,4 → 171,170 | 1024×1024 | Icon/vật thể |  | Lớp Ad-Free, hiện 50×53 đơn vị |
| `AdFree/02_Purchase_Popup/06_Upper_Center_No_Ads_Glow_Halo.png` | **640×640** | 1.00 | 61,61 → 579,579 | 1024×1024 | Kéo giãn |  | Lớp Ad-Free, hiện 377×239 đơn vị |
| `AdFree/02_Purchase_Popup/07_Upper_Center_No_Ads_Glow_Rays.png` | **640×640** | 1.00 | 13,13 → 627,627 | 1024×1024 | Kéo giãn |  | Lớp Ad-Free, hiện 382×240 đơn vị |
| `AdFree/02_Purchase_Popup/08_Upper_Center_No_Ads_TV_Icon.png` | **414×458** | 0.90 | 6,5 → 409,452 | 1024×1024 | Icon/vật thể |  | Lớp Ad-Free, hiện 210×202 đơn vị |
| `AdFree/02_Purchase_Popup/09_Center_No_Ads_Benefit_Line_1_Text.png` | **412×55** | 7.49 | 9,12 → 402,43 | 1536×1024 | Chữ (không dùng) |  | Lớp Ad-Free, hiện 412×55 đơn vị |
| `AdFree/02_Purchase_Popup/10_Center_No_Ads_Benefit_Line_2_Text.png` | **343×52** | 6.60 | 12,9 → 330,40 | 1536×1024 | Chữ (không dùng) |  | Lớp Ad-Free, hiện 343×52 đơn vị |
| `AdFree/02_Purchase_Popup/11_Rewards_Left_Coin_Chest_Icon.png` | **425×427** | 1.00 | 6,5 → 420,422 | 1024×1024 | Icon/vật thể |  | Lớp Ad-Free, hiện 151×138 đơn vị |
| `AdFree/02_Purchase_Popup/12_Rewards_Middle_Hint_Icon.png` | **279×397** | 0.70 | 5,6 → 274,392 | 1024×1536 | Icon/vật thể |  | Lớp Ad-Free, hiện 81×101 đơn vị |
| `AdFree/02_Purchase_Popup/13_Rewards_Right_Cut_Icon.png` | **408×459** | 0.89 | 5,6 → 402,453 | 1024×1024 | Icon/vật thể |  | Lớp Ad-Free, hiện 112×124 đơn vị |
| `AdFree/02_Purchase_Popup/14_Rewards_Left_Coin_Amount_Text.png` | **107×53** | 2.02 | 10,12 → 97,42 | 1536×1024 | Chữ (không dùng) |  | Lớp Ad-Free, hiện 107×53 đơn vị |
| `AdFree/02_Purchase_Popup/15_Rewards_Left_Coin_Unit_Text.png` | **104×53** | 1.96 | 8,10 → 93,37 | 1536×1024 | Chữ (không dùng) |  | Lớp Ad-Free, hiện 104×53 đơn vị |
| `AdFree/02_Purchase_Popup/16_Rewards_Middle_Hint_Text.png` | **83×47** | 1.77 | 9,6 → 77,33 | 1536×1024 | Chữ (không dùng) |  | Lớp Ad-Free, hiện 83×47 đơn vị |
| `AdFree/02_Purchase_Popup/17_Rewards_Middle_Hint_Quantity_Text.png` | **58×47** | 1.23 | 10,8 → 49,33 | 1536×1024 | Chữ (không dùng) |  | Lớp Ad-Free, hiện 58×47 đơn vị |
| `AdFree/02_Purchase_Popup/18_Rewards_Right_Cut_Text.png` | **78×51** | 1.53 | 12,11 → 68,36 | 1536×1024 | Chữ (không dùng) |  | Lớp Ad-Free, hiện 78×51 đơn vị |
| `AdFree/02_Purchase_Popup/19_Rewards_Right_Cut_Quantity_Text.png` | **60×51** | 1.18 | 9,11 → 49,36 | 1536×1024 | Chữ (không dùng) |  | Lớp Ad-Free, hiện 60×51 đơn vị |
| `AdFree/02_Purchase_Popup/20_Bottom_Demo_Notice_Text.png` | **454×52** | 8.73 | 13,10 → 443,40 | 1536×1024 | Chữ (không dùng) |  | Lớp Ad-Free, hiện 454×52 đơn vị |
| `AdFree/02_Purchase_Popup/21_Bottom_Center_Price_Button_Blank.png` | **676×218** | 3.10 | 0,0 → 676,216 | 1536×1024 | Kéo giãn |  | Lớp Ad-Free, hiện 338×109 đơn vị |
| `AdFree/02_Purchase_Popup/22_Bottom_Center_Price_Text.png` | **209×66** | 3.17 | 22,7 → 193,58 | 1536×1024 | Chữ (không dùng) |  | Lớp Ad-Free, hiện 209×66 đơn vị |

### Effects

| File | Kích thước file | Tỉ lệ | Vùng vẽ | Khổ ChatGPT | Cách dùng | Viền 9 mảnh (trên, phải, dưới, trái) | Ghi chú |
|---|---|---|---|---|---|---|---|
| `Effects/Star_Gloss.png` | **256×256** | 1.00 | 0,7 → 256,249 | 1024×1024 | Chưa dùng |  |  |
| `Effects/Star_Yarn.png` | **256×256** | 1.00 | 0,4 → 256,252 | 1024×1024 | Chưa dùng |  |  |

### Gameplay

| File | Kích thước file | Tỉ lệ | Vùng vẽ | Khổ ChatGPT | Cách dùng | Viền 9 mảnh (trên, phải, dưới, trái) | Ghi chú |
|---|---|---|---|---|---|---|---|
| `Gameplay/Background_Cream_Full.png` | **492×774** | 0.64 | 0,0 → 492,774 | 1024×1536 | Ảnh nền |  | nền đặc, không cần trong suốt |
| `Gameplay/Background_Plain_Cream.png` | **572×854** | 0.67 | 13,11 → 560,842 | 1024×1536 | Chưa dùng |  |  |
| `Gameplay/Bottom_Booster_Badge_Blank.png` | **286×296** | 0.97 | 7,9 → 279,292 | 1024×1024 | Icon/vật thể |  |  |
| `Gameplay/Bottom_Booster_Button_Blank.png` | **544×550** | 0.99 | 7,8 → 538,544 | 1024×1024 | Kéo giãn |  |  |
| `Gameplay/Bottom_Left_Hint_Icon.png` | **370×514** | 0.72 | 6,6 → 362,506 | 1024×1536 | Icon/vật thể |  |  |
| `Gameplay/Bottom_Right_Cut_Icon.png` | **486×528** | 0.92 | 8,8 → 480,522 | 1024×1024 | Icon/vật thể |  |  |
| `Gameplay/Center_Red_Gameplay_Cord.png` | **786×328** | 2.40 | 11,12 → 774,315 | 1536×1024 | Chưa dùng |  |  |
| `Gameplay/Top_Heart_Empty.png` | **526×456** | 1.15 | 11,11 → 514,444 | 1024×1024 | Icon/vật thể |  |  |
| `Gameplay/Top_Heart_Full.png` | **536×476** | 1.13 | 12,11 → 525,463 | 1024×1024 | Icon/vật thể |  |  |
| `Gameplay/Top_Progress_Fill_Orange.png` | **788×102** | 7.73 | 11,13 → 777,89 | 1536×1024 | Khung 9 mảnh | 46, 47, 46, 47 px |  |
| `Gameplay/Top_Progress_Track_Blank.png` | **784×100** | 7.84 | 11,12 → 771,89 | 1536×1024 | Khung 9 mảnh | 45, 47, 45, 47 px |  |
| `Gameplay/Top_Right_Settings_Button_Blank.png` | **408×414** | 0.99 | 4,6 → 400,406 | 1024×1024 | Icon/vật thể |  |  |
| `Gameplay/Top_Right_Settings_Icon.png` | **434×430** | 1.01 | 4,7 → 425,424 | 1024×1024 | Icon/vật thể |  |  |

### Home

| File | Kích thước file | Tỉ lệ | Vùng vẽ | Khổ ChatGPT | Cách dùng | Viền 9 mảnh (trên, phải, dưới, trái) | Ghi chú |
|---|---|---|---|---|---|---|---|
| `Home/Background_Thread_Full.png` | **490×510** | 0.96 | 0,0 → 490,510 | 1024×1024 | Ảnh nền |  | nền đặc, không cần trong suốt |
| `Home/Background_Thread_Theme.png` | **562×858** | 0.66 | 12,12 → 551,845 | 1024×1536 | Chưa dùng |  |  |
| `Home/Center_Golden_Cord_Segment.png` | **330×572** | 0.58 | 13,12 → 317,558 | 1024×1536 | Chưa dùng |  |  |
| `Home/Center_Node_Completed_Blue.png` | **504×502** | 1.00 | 13,13 → 492,490 | 1024×1024 | Chưa dùng |  |  |
| `Home/Center_Node_Current_Green.png` | **502×504** | 1.00 | 12,13 → 490,491 | 1024×1024 | Chưa dùng |  |  |
| `Home/Center_Node_Future_Gray.png` | **504×500** | 1.01 | 13,11 → 492,488 | 1024×1024 | Chưa dùng |  |  |
| `Home/Left_Daily_Challenge_Icon.png` | **422×530** | 0.80 | 14,14 → 409,516 | 1024×1536 | Icon/vật thể |  |  |
| `Home/Left_Daily_Label_Blank.png` | **786×350** | 2.25 | 13,12 → 773,339 | 1536×1024 | Khung 9 mảnh | 158, 196, 158, 196 px |  |
| `Home/Right_No_Ads_Badge_Blank.png` | **674×402** | 1.68 | 11,12 → 663,391 | 1536×1024 | Khung 9 mảnh | 181, 202, 181, 202 px |  |
| `Home/Right_No_Ads_TV_Icon.png` | **494×512** | 0.96 | 12,11 → 482,500 | 1024×1024 | Chưa dùng |  |  |
| `Home/Right_No_Ads_TV_Icon_AD.png` | **494×512** | 0.96 | 12,11 → 482,500 | 1024×1024 | Icon/vật thể |  |  |

### Materials

| File | Kích thước file | Tỉ lệ | Vùng vẽ | Khổ ChatGPT | Cách dùng | Viền 9 mảnh (trên, phải, dưới, trái) | Ghi chú |
|---|---|---|---|---|---|---|---|
| `Materials/Button/Button_Base.png` | **512×512** | 1.00 | 36,36 → 476,476 | 1024×1024 | Đầu mút (cuộn len / cúc) |  |  |
| `Materials/Button/Button_Board_Linen.png` | **1024×1024** | 1.00 | 0,0 → 1024,1024 | 1024×1024 | Ảnh nền |  | nền đặc, không cần trong suốt |
| `Materials/Button/Button_Strand.png` | **512×128** | 4.00 | 0,15 → 512,112 | 1536×1024 | Tile lặp |  |  |
| `Materials/Button/Button_Thread_X.png` | **512×512** | 1.00 | 198,202 → 318,321 | 1024×1024 | Đầu mút (cuộn len / cúc) |  |  |
| `Materials/Yarn/Yarn_Ball_Shading.png` | **512×512** | 1.00 | 37,38 → 475,475 | 1024×1024 | Đầu mút (cuộn len / cúc) |  |  |
| `Materials/Yarn/Yarn_Ball_Wraps.png` | **512×512** | 1.00 | 36,36 → 476,476 | 1024×1024 | Đầu mút (cuộn len / cúc) |  |  |
| `Materials/Yarn/Yarn_Board_Knit.png` | **1024×1024** | 1.00 | 0,0 → 1024,1024 | 1024×1024 | Ảnh nền |  | nền đặc, không cần trong suốt |
| `Materials/Yarn/Yarn_Cord_Gold_Tile.png` | **512×128** | 4.00 | 0,4 → 512,123 | 1536×1024 | Tile lặp |  |  |
| `Materials/Yarn/Yarn_Strand_Tile.png` | **512×128** | 4.00 | 0,5 → 512,122 | 1536×1024 | Tile lặp |  |  |

### Navigation

| File | Kích thước file | Tỉ lệ | Vùng vẽ | Khổ ChatGPT | Cách dùng | Viền 9 mảnh (trên, phải, dưới, trái) | Ghi chú |
|---|---|---|---|---|---|---|---|
| `Navigation/Bottom_Tray_Blank.png` | **845×252** | 3.35 | 4,4 → 842,248 | 1536×1024 | Khung 9 mảnh | 88, 101, 88, 101 px |  |
| `Navigation/Center_Home_Icon.png` | **558×466** | 1.20 | 12,11 → 546,454 | 1024×1024 | Icon/vật thể |  |  |
| `Navigation/Disabled_Tab_Blank.png` | **602×458** | 1.31 | 14,13 → 590,445 | 1536×1024 | Khung 9 mảnh | 137, 138, 137, 138 px |  |
| `Navigation/Left_Shop_Icon.png` | **580×476** | 1.22 | 12,13 → 568,464 | 1024×1024 | Icon/vật thể |  |  |
| `Navigation/Right_Lock_Icon.png` | **394×496** | 0.79 | 13,11 → 381,482 | 1024×1536 | Icon/vật thể |  |  |
| `Navigation/Selected_Tab_Blank.png` | **594×450** | 1.32 | 14,11 → 582,437 | 1536×1024 | Khung 9 mảnh | 125, 121, 125, 121 px | game cắt bỏ lề ngoài [10, 10, 586, 434] |

### Settings

| File | Kích thước file | Tỉ lệ | Vùng vẽ | Khổ ChatGPT | Cách dùng | Viền 9 mảnh (trên, phải, dưới, trái) | Ghi chú |
|---|---|---|---|---|---|---|---|
| `Settings/Bottom_Quit_Button_Blank.png` | **572×248** | 2.31 | 8,6 → 568,239 | 1536×1024 | Khung 9 mảnh | 104, 103, 117, 103 px |  |
| `Settings/Bottom_Restart_Arrow_Icon.png` | **438×414** | 1.06 | 6,4 → 431,407 | 1024×1024 | Icon/vật thể |  |  |
| `Settings/Center_Modal_Background.png` | **732×846** | 0.87 | 12,12 → 720,833 | 1024×1024 | Khung 9 mảnh | 161, 154, 169, 154 px |  |
| `Settings/Center_Popup_Panel_Blank.png` | **712×490** | 1.45 | 12,12 → 700,478 | 1536×1024 | Chưa dùng |  |  |
| `Settings/Middle_ADS_Off_Track.png` | **572×304** | 1.88 | 12,13 → 558,291 | 1536×1024 | Khung 9 mảnh | 137, 143, 137, 143 px |  |
| `Settings/Middle_ADS_On_Track.png` | **572×304** | 1.88 | 14,13 → 559,291 | 1536×1024 | Khung 9 mảnh | 137, 143, 137, 143 px |  |
| `Settings/Middle_ADS_Row_Blank.png` | **540×280** | 1.93 | 7,4 → 533,274 | 1536×1024 | Khung 9 mảnh | 84, 92, 84, 92 px |  |
| `Settings/Middle_ADS_Toggle_Knob.png` | **406×418** | 0.97 | 14,12 → 394,405 | 1024×1024 | Icon/vật thể |  |  |
| `Settings/Middle_Off_Button_Blank.png` | **496×490** | 1.01 | 12,12 → 484,478 | 1024×1024 | Kéo giãn |  |  |
| `Settings/Middle_On_Button_Blank.png` | **484×490** | 0.99 | 12,12 → 472,477 | 1024×1024 | Kéo giãn |  |  |
| `Settings/Toggle_Off_Slash.png` | **462×460** | 1.00 | 13,11 → 450,449 | 1024×1024 | Icon/vật thể |  |  |
| `Settings/Top_Center_Sound_Icon.png` | **468×396** | 1.18 | 14,13 → 454,382 | 1024×1024 | Icon/vật thể |  |  |
| `Settings/Top_Left_Music_Icon.png` | **398×432** | 0.92 | 12,13 → 384,419 | 1024×1024 | Icon/vật thể |  |  |
| `Settings/Top_Right_Vibration_Icon.png` | **488×446** | 1.09 | 14,12 → 474,431 | 1024×1024 | Icon/vật thể |  |  |
| `Settings/Top_Title_Ribbon_Blank.png` | **876×282** | 3.11 | 13,12 → 864,269 | 1536×1024 | Khung 9 mảnh | 0, 175, 0, 175 px |  |

### Shared

| File | Kích thước file | Tỉ lệ | Vùng vẽ | Khổ ChatGPT | Cách dùng | Viền 9 mảnh (trên, phải, dưới, trái) | Ghi chú |
|---|---|---|---|---|---|---|---|
| `Shared/Bottom_Green_Button_Blank.png` | **716×258** | 2.78 | 12,13 → 703,246 | 1536×1024 | Khung 9 mảnh | 116, 122, 121, 122 px |  |
| `Shared/Close_X_Icon.png` | **350×348** | 1.01 | 6,7 → 342,341 | 1024×1024 | Icon/vật thể |  |  |
| `Shared/Top_Coin_Icon.png` | **464×472** | 0.98 | 8,8 → 458,466 | 1024×1024 | Icon/vật thể |  |  |
| `Shared/Top_Level_Coin_Wallet_Blank.png` | **586×224** | 2.62 | 8,4 → 578,216 | 1536×1024 | Khung 9 mảnh | 96, 94, 103, 94 px |  |
| `Shared/Top_Plus_Button.png` | **478×484** | 0.99 | 14,13 → 467,471 | 1024×1024 | Icon/vật thể |  |  |
| `Shared/Top_Right_Red_Close_Button_Blank.png` | **498×502** | 0.99 | 12,13 → 486,490 | 1024×1024 | Icon/vật thể |  |  |

### Shop

| File | Kích thước file | Tỉ lệ | Vùng vẽ | Khổ ChatGPT | Cách dùng | Viền 9 mảnh (trên, phải, dưới, trái) | Ghi chú |
|---|---|---|---|---|---|---|---|
| `Shop/Center_Ad_Free_Card_Blank.png` | **860×616** | 1.40 | 12,14 → 848,604 | 1536×1024 | Khung 9 mảnh | 440, 200, 156, 200 px |  |
| `Shop/Center_Booster_Row_Blank.png` | **850×370** | 2.30 | 13,11 → 838,358 | 1536×1024 | Khung 9 mảnh | 111, 119, 111, 119 px |  |
| `Shop/Center_Coin_Card_Blank.png` | **656×662** | 0.99 | 12,11 → 645,648 | 1024×1024 | Khung 9 mảnh | 146, 144, 146, 144 px |  |
| `Shop/Pack_10000_Coin_Chest_Icon.png` | **524×508** | 1.03 | 12,13 → 512,496 | 1024×1024 | Icon/vật thể |  |  |
| `Shop/Pack_1000_Coin_Icon.png` | **498×348** | 1.43 | 12,13 → 486,335 | 1536×1024 | Icon/vật thể |  |  |
| `Shop/Pack_100_Coin_Icon.png` | **378×388** | 0.97 | 13,11 → 365,375 | 1024×1024 | Icon/vật thể |  |  |
| `Shop/Pack_2000_Coin_Icon.png` | **600×416** | 1.44 | 13,13 → 586,403 | 1536×1024 | Icon/vật thể |  |  |
| `Shop/Pack_300_Coin_Icon.png` | **458×316** | 1.45 | 12,12 → 447,302 | 1536×1024 | Icon/vật thể |  |  |
| `Shop/Pack_5000_Coin_Bag_Icon.png` | **524×510** | 1.03 | 12,13 → 511,497 | 1024×1024 | Icon/vật thể |  |  |
| `Shop/Top_Awning.png` | **832×202** | 4.12 | 12,13 → 820,189 | 1536×1024 | Mái hiên (múi lặp) |  |  |
| `Shop/Top_Header_Blank.png` | **860×246** | 3.50 | 12,11 → 848,235 | 1536×1024 | Khung 9 mảnh | 0, 103, 0, 103 px |  |

### Victory

| File | Kích thước file | Tỉ lệ | Vùng vẽ | Khổ ChatGPT | Cách dùng | Viền 9 mảnh (trên, phải, dưới, trái) | Ghi chú |
|---|---|---|---|---|---|---|---|
| `Victory/Victory_Coins.png` | **252×174** | 1.45 | 2,2 → 250,172 | 1536×1024 | Icon/vật thể |  |  |
| `Victory/Victory_Continue_Button.png` | **550×154** | 3.57 | 2,2 → 548,152 | 1536×1024 | Chưa dùng |  |  |
| `Victory/Victory_Continue_EN.png` | **550×154** | 3.57 | 2,2 → 548,152 | 1536×1024 | Icon/vật thể |  | có chữ tiếng Anh trong ảnh |
| `Victory/Victory_Corner_Pennant.png` | **148×240** | 0.62 | 2,2 → 146,238 | 1024×1536 | Icon/vật thể |  |  |
| `Victory/Victory_Crown.png` | **320×226** | 1.42 | 2,2 → 318,224 | 1536×1024 | Chưa dùng |  |  |
| `Victory/Victory_Gold_Rays.png` | **800×800** | 1.00 | 57,34 → 729,749 | 1024×1024 | Icon/vật thể |  |  |
| `Victory/Victory_Header_EN.png` | **900×520** | 1.73 | 12,19 → 887,512 | 1536×1024 | Icon/vật thể |  | có chữ tiếng Anh trong ảnh |
| `Victory/Victory_Ribbon.png` | **880×320** | 2.75 | 2,3 → 877,317 | 1536×1024 | Chưa dùng |  |  |
| `Victory/Victory_Side_Bunting.png` | **350×155** | 2.26 | 2,2 → 348,153 | 1536×1024 | Icon/vật thể |  |  |
