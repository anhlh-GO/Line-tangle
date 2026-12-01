# Tangle Art — UI Assembly Guide

Mở các ảnh trong folder `Screens` để đối chiếu. Các file PNG trong `Assets` là nền, nút, icon và hình minh họa. `Text` chứa chữ riêng. Sprite có thể co giãn theo kích thước màn hình, text động nên dùng TextMeshPro trong Unity.

Quy ước vị trí: (X%, Y%) là tâm của cụm UI tính từ góc trên trái của màn hình. W% là chiều rộng tương đối. Các tỷ lệ dưới đây là gần đúng theo mockup, có thể tinh chỉnh theo vùng safe area thực tế. Layer nền nằm dưới cùng, kế tiếp là panel/nút, icon và chữ; badge nằm trên nút. Dùng anchor theo mép tương ứng để thích ứng với nhiều tỷ lệ mobile.

## 1. Home — Screens/Home.png

| Vị trí (X,Y) | W% | Thành phần | Assets / Text |
|---|---:|---|---|
| Full screen | 100 | Background | Home/Background_Thread_Theme |
| (27,4) | 40 | Lives + timer | Shared/Top_Level_Coin_Wallet_Blank + Gameplay/Top_Heart_Full + Shared/Top_Plus_Button + Text/Home/Top_Heart_Count, Top_Heart_Timer |
| (72,4) | 40 | Coin wallet | Shared/Top_Level_Coin_Wallet_Blank + Shared/Top_Coin_Icon + Shared/Top_Plus_Button + Text/Shared/Top_Coin_Amount |
| (13,16) | 18 | Daily Challenge | Home/Left_Daily_Challenge_Icon + Home/Left_Daily_Label_Blank + Text/Home/Left_Daily_Challenge |
| (87,16) | 18 | No Ads offer | Home/Right_No_Ads_TV_Icon + Home/Right_No_Ads_Badge_Blank + Text/Home/No_Ads_TV_Letters, Right_No_Ads_Offer |
| (50,43) | 26 | Golden progression rope | Home/Center_Golden_Cord_Segment; lặp và nối các đoạn phía sau node |
| (50,14) | 25 | Level 103 | Home/Center_Node_Future_Gray + Text/Home/Center_Node_Number_103 |
| (50,30) | 25 | Level 102 | Home/Center_Node_Future_Gray + Text/Home/Center_Node_Number_102 |
| (50,46) | 30 | Level 101 | Home/Center_Node_Current_Green + Text/Home/Center_Node_Number_101 |
| (50,61) | 24 | Level 100 | Home/Center_Node_Completed_Blue + Text/Home/Center_Node_Number_100 |
| (50,73) | 24 | Level 99 | Home/Center_Node_Completed_Blue + Text/Home/Center_Node_Number_99 |
| (50,83) | 74 | Level button | Shared/Bottom_Green_Button_Blank + Text/Home/Bottom_Level_101 |
| (50,95) | 98 | Navigation | Xem mục Navigation |

Node xanh dương: đã hoàn thành; xanh lá: hiện tại; xám: chưa mở. Số level đặt chính giữa node. Daily Challenge và No Ads nằm sát hai mép, dây tiến trình ở giữa.

## 2. Gameplay — Screens/Gameplay.png

| Vị trí (X,Y) | W% | Thành phần | Assets / Text |
|---|---:|---|---|
| Full screen | 100 | Background | Gameplay/Background_Plain_Cream |
| (17,6) | 27 | Coin wallet | Shared/Top_Level_Coin_Wallet_Blank + Shared/Top_Coin_Icon + Shared/Top_Plus_Button + Text/Shared/Top_Coin_Amount |
| (51,6) | 32 | Level label | Shared/Top_Level_Coin_Wallet_Blank + Text/Gameplay/Top_Center_Level_2 |
| (92,6) | 10 | Settings | Gameplay/Top_Right_Settings_Button_Blank + Gameplay/Top_Right_Settings_Icon |
| (40,14), (50,14), (60,14) | 8 mỗi tim | Hearts | Gameplay/Top_Heart_Full, Gameplay/Top_Heart_Empty |
| (50,20) | 87 | Progress track | Gameplay/Top_Progress_Track_Blank |
| Trái của track | động | Progress fill | Gameplay/Top_Progress_Fill_Orange; fill 0–100%, căn trái |
| (60,34) | 46 | Puzzle example | Gameplay/Center_Red_Gameplay_Cord |
| (36,89) | 22 | Hint button | Gameplay/Bottom_Booster_Button_Blank + Gameplay/Bottom_Left_Hint_Icon + Text/Gameplay/Bottom_Left_Hint |
| (62,89) | 22 | Cut button | Gameplay/Bottom_Booster_Button_Blank + Gameplay/Bottom_Right_Cut_Icon + Text/Gameplay/Bottom_Right_Cut |
| Góc trên phải nút Hint | 6 | Stock badge | Gameplay/Bottom_Booster_Badge_Blank + Text/Gameplay/Hint_Badge |
| Góc trên phải nút Cut | 6 | Stock badge | Gameplay/Bottom_Booster_Badge_Blank + Text/Gameplay/Cut_Badge |

Coin nằm góc trái, Level ở giữa và Settings ở góc phải. Hint và Cut nằm dưới cùng. Gameplay thực tế dùng các dây và viên bi từ level data.

## 3. Settings Popup — Screens/Settings_Open.png

Hiện trên gameplay khi bấm gear. Modal overlay màu đen khoảng 60% opacity; panel và tất cả control ở layer trên overlay. Vị trí bên dưới tính theo toàn màn hình.

| Vị trí (X,Y) | W% | Thành phần | Assets / Text |
|---|---:|---|---|
| (50,53) | 78 | Modal panel | Settings/Center_Modal_Background hoặc Center_Popup_Panel_Blank |
| (50,26) | 55 | Title ribbon | Settings/Top_Title_Ribbon_Blank + Text/Settings/Top_Title |
| (84,27) | 10 | Close | Shared/Top_Right_Red_Close_Button_Blank + Shared/Close_X_Icon |
| (27,39) | 19 | Music ON | Settings/Middle_On_Button_Blank + Settings/Top_Left_Music_Icon |
| (50,39) | 19 | Sound ON | Settings/Middle_On_Button_Blank + Settings/Top_Center_Sound_Icon |
| (72,39) | 19 | Vibration OFF | Settings/Middle_Off_Button_Blank + Settings/Top_Right_Vibration_Icon + Settings/Toggle_Off_Slash |
| (50,52) | 68 | ADS row | Settings/Middle_ADS_Row_Blank |
| (26,52) | 13 | No Ads icon | Home/Right_No_Ads_TV_Icon + Text/Home/No_Ads_TV_Letters |
| (43,52) | 18 | ADS label | Text/Settings/Middle_ADS |
| (70,52) | 23 | ADS toggle | Settings/Middle_ADS_On_Track hoặc Middle_ADS_Off_Track + Middle_ADS_Toggle_Knob + Text/Settings/Middle_On hoặc Middle_Off |
| (50,63) | 64 | Restart | Shared/Bottom_Green_Button_Blank + Settings/Bottom_Restart_Arrow_Icon + Text/Settings/Bottom_Restart |
| (50,73) | 64 | Quit | Settings/Bottom_Quit_Button_Blank + Text/Settings/Bottom_Quit |

Toggle ON: nền xanh, icon trắng. OFF: nền đỏ, thêm slash. Close quay lại Gameplay, Restart bắt đầu lại level, Quit về Home. ADS mở lựa chọn No Ads theo logic monetization.

## 4. Shop — Screens/Shop.png

| Vị trí (X,Y) | W% | Thành phần | Assets / Text |
|---|---:|---|---|
| Full screen | 100 | Background | Home/Background_Thread_Theme |
| (50,3) | 97 | Shop header | Shop/Top_Header_Blank |
| (20,3) | 36 | Coin wallet | Shared/Top_Level_Coin_Wallet_Blank + Shared/Top_Coin_Icon + Shared/Top_Plus_Button + Text/Shared/Top_Coin_Amount |
| (57,3) | 30 | Shop title | Text/Shop/Top_Title |
| (90,3) | 12 | Close | Shared/Top_Right_Red_Close_Button_Blank + Shared/Close_X_Icon |
| (50,7) | 97 | Awning | Shop/Top_Awning |
| (50,20) | 95 | Premium offer panel | Shop/Center_Ad_Free_Card_Blank |
| (25,17) | 36 | No Ads + coins | Home/Right_No_Ads_TV_Icon + Text/Home/No_Ads_TV_Letters + Shop/Pack_1000_Coin_Icon |
| (72,14) và (72,20) | 45 | Hint/Cut rows | Shop/Center_Booster_Row_Blank + Gameplay/Bottom_Left_Hint_Icon hoặc Bottom_Right_Cut_Icon + Text/Shop/Center_Hint_Quantity hoặc Center_Cut_Quantity |
| (26,26) | 48 | Deal title | Text/Shop/Center_Ad_Free_Deal |
| (74,26) | 38 | Premium price | Shared/Bottom_Green_Button_Blank + Text/Shop/Center_Ad_Free_Price |
| (50,95) | 98 | Navigation | Xem mục Navigation |

Coin grid: hai cột, ba hàng, mỗi card rộng khoảng 45%. Tâm cột trái X=25%, cột phải X=74%. Tâm hàng Y=39%, 56%, 74%.

| Hàng | Trái | Phải |
|---|---|---|
| 1 | 100 | 300 |
| 2 | 1000 | 2000 |
| 3 | 5000 | 10000 |

Mỗi card dùng Shop/Center_Coin_Card_Blank, icon Pack_[số]_Coin_Icon (5000 dùng Coin_Bag_Icon, 10000 dùng Coin_Chest_Icon), Text/Shop/Pack_[số]_Quantity, Shared/Bottom_Green_Button_Blank và Text/Shop/Pack_[số]_Price. Icon ở trên, số coin ở giữa, button giá ở dưới.

## 5. Bottom Navigation (Home và Shop)

Cả ba tab trong Navigation/Bottom_Tray_Blank.

| Vị trí | Nền / icon / text |
|---|---|
| Trái, X=17%, Y=95% | Navigation/Left_Shop_Icon + Text/Navigation/Left_Shop hoặc Left_Shop_Selected |
| Giữa, X=50%, Y=95% | Navigation/Center_Home_Icon + Text/Navigation/Center_Home hoặc Center_Home_Selected |
| Phải, X=83%, Y=95% | Navigation/Disabled_Tab_Blank + Navigation/Right_Lock_Icon + Text/Navigation/Right_Coming_Soon |

Selected tab dùng Navigation/Selected_Tab_Blank và chữ trắng. Home chọn Home, Shop chọn Shop. Coming Soon màu xám, disabled. Gameplay không có Navigation.
