// UI MAP: the one editable place that binds every UI slot to its artwork and reference rectangle.
//
// Coordinates are design pixels on a 1080 x 1920 portrait canvas. rect = [left, top, width, height] relative to the
// slot's parent ('screen' = the 1080-wide content column). anchor (screen-level slots only): 'top' follows the safe top,
// 'bottom' the safe bottom, 'center' the safe centre, 'fill' stretches between anchors. Children use their parent's frame.
//
// Swapping art: point a skin at a new PNG (any resolution; 1x or 2x) and reload. The slot keeps its size, so text,
// hit areas, badges and neighbours never move. Example:
//   skins['button.green'].sprite = 'Shared/My_New_Green_Button'      // assets/art/Shared/My_New_Green_Button.png
//   skins['icon.hint'].sprite    = 'Gameplay/My_New_Bulb'
// At runtime (console) the same works without reloading: UIKit.setSprite('button.green', 'Shared/My_New_Green_Button')
//
// fit: 'face' (compact action face drawn in code: rounded rectangle with straight sides, flat top/bottom, the slot's
//      corner radius, a 3-unit upper-left highlight and a 5-unit lower bevel; give the skin a 'sprite' + 'slice' to use art),
//      'slice' (nine-slice; slice = [top, right, bottom, left] as FRACTIONS of the sprite, so 1x/2x files share insets),
//      'contain' (icons, hearts, nodes: proportional), 'stretch', 'cover' (backgrounds only).
// fallback: drawn when the PNG is missing, so the slot still reads correctly until art arrives.
window.UIMAP = {
  ref: [1080, 1920],
  font: 'BalooDa',
  color: { cream: '#FFF3E4', navy: '#18345C', brown: '#785F50', teal: '#00AFA9', green: '#36BE13', coral: '#E95650', white: '#FFFDF7', plum: '#5A2343', gold: '#FFC21A' },
  type: { title: 56, titleMin: 46, cta: 50, body: 42, secondary: 34, small: 30, badge: 34 },

  skins: {
    // compact action faces (radius comes from the slot: 20 prices, 22 popup actions, 24 Home CTA / square tiles)
    'face.green':       { fit: 'face', top: '#74DE32', bottom: '#36BE13', edge: '#1F8A08', bevel: '#23930A', fallback: { bg: '#36BE13', radius: '22px' } },
    'face.coral':       { fit: 'face', top: '#FF8F85', bottom: '#E95650', edge: '#B4302B', bevel: '#C23A35', fallback: { bg: '#E95650', radius: '22px' } },
    'face.orange':      { fit: 'face', top: '#FFB84A', bottom: '#F58A14', edge: '#C25E05', bevel: '#D36C0A', fallback: { bg: '#F58A14', radius: '22px' } },
    'face.cream':       { fit: 'face', top: '#FFFBF4', bottom: '#F6E5CF', edge: '#D6B98F', bevel: '#E2C8A3', fallback: { bg: '#FFF3E4', radius: '22px' } },
    // Home 'Level N' button: bright lime upper face, deeper green 12-unit lower edge
    'face.lime':        { fit: 'face', top: '#B8F23E', mid: '#8EE02A', bottom: '#5CC817', edge: '#2B7F07', bevel: '#3A960C', depth: 12, fallback: { bg: '#7AD622', radius: '34px' } },
    // Settings popup (blue): faces with a thick ivory rim and a deep lower bevel; panel + plaque are css layers (give them a sprite to use art)
    'set.green':        { fit: 'face', top: '#9BF04A', mid: '#62D226', bottom: '#3BB514', edge: '#2A8A0C', bevel: '#2B8E0D', depth: 16, rim: 12, fallback: { bg: '#4CC21A', radius: '40px' } },
    'set.coral':        { fit: 'face', top: '#FF8A7C', mid: '#F65A4E', bottom: '#E3423A', edge: '#AE2822', bevel: '#B92D27', depth: 16, rim: 12, fallback: { bg: '#E95650', radius: '40px' } },
    'set.panelRim':     { fit: 'css', css: { background: 'linear-gradient(#FFF9EE, #EDD9BC)', borderRadius: '78px', boxShadow: '0 14px 0 rgba(120,80,40,.35), 0 20px 40px rgba(0,0,0,.35)' } },
    'set.panelFace':    { fit: 'css', css: { background: 'linear-gradient(#2E8DFF, #1A6FE6 45%, #1460D6)', borderRadius: '60px', boxShadow: 'inset 0 0 0 10px #0E4FB8, inset 0 18px 0 10px rgba(255,255,255,.10)' } },
    'set.plaqueRim':    { fit: 'css', css: { background: 'linear-gradient(#FFF9EE, #E9D3B2)', borderRadius: '48px', boxShadow: '0 8px 0 rgba(10,40,110,.45)' } },
    'set.plaqueFace':   { fit: 'css', css: { background: 'linear-gradient(#3C7BFF, #1F55E0 55%, #1440BE)', borderRadius: '38px', boxShadow: 'inset 0 -12px 0 #0F35A0, inset 0 8px 0 rgba(255,255,255,.22)' } },
    // Level Complete overlay (Tangle_Art_Level_Complete_Assets); decorations ignore input
    'vic.rays':         { sprite: 'Victory/Victory_Gold_Rays', fit: 'contain', fallback: { bg: 'radial-gradient(closest-side, rgba(255,214,90,.6), transparent)' } },
    'vic.pennant':      { sprite: 'Victory/Victory_Corner_Pennant', fit: 'contain', fallback: { bg: '#1F55E0' } },
    'vic.bunting':      { sprite: 'Victory/Victory_Side_Bunting', fit: 'contain', fallback: {} },
    'vic.header':       { sprite: 'Victory/Victory_Header_EN', fit: 'contain', fallback: { text: 'LEVEL COMPLETE!' } },
    'vic.coins':        { sprite: 'Victory/Victory_Coins', fit: 'contain', fallback: { text: '🪙' } },
    'vic.continue':     { sprite: 'Victory/Victory_Continue_EN', fit: 'contain', fallback: { bg: '#4CC21A', radius: '70px', text: 'Continue' } },
    'face.teal':        { fit: 'face', top: '#3AD8D1', bottom: '#00AFA9', edge: '#007F7A', bevel: '#008C87', fallback: { bg: '#00AFA9', radius: '24px' } },
    'face.grey':        { fit: 'face', top: '#D0D0D0', bottom: '#AFAFAF', edge: '#868686', bevel: '#929292', fallback: { bg: '#AFAFAF', radius: '24px' } },
    // backgrounds (edge threads only on Home / Shop)
    'bg.home':          { sprite: 'Home/Background_Thread_Full', fit: 'cover', fallback: { bg: '#FBEBDD' } },
    'bg.game':          { sprite: 'Gameplay/Background_Cream_Full', fit: 'cover', fallback: { bg: '#FAEBDE' } },
    // faces
    'button.green':     { sprite: 'Shared/Bottom_Green_Button_Blank', fit: 'slice', slice: [0.45, 0.17, 0.47, 0.17], fallback: { bg: 'linear-gradient(#6EDB2E,#36BE13 55%,#23930A)', radius: '60px' } },
    'button.coral':     { sprite: 'Settings/Bottom_Quit_Button_Blank', fit: 'slice', slice: [0.42, 0.18, 0.47, 0.18], fallback: { bg: 'linear-gradient(#F78A80,#E95650 55%,#C23A35)', radius: '60px' } },
    'button.cream':     { sprite: 'Shared/Top_Level_Coin_Wallet_Blank', fit: 'slice', slice: [0.43, 0.16, 0.46, 0.16], fallback: { bg: 'linear-gradient(#FFF8EE,#F3E1C8)', radius: '60px' } },
    'pill.cream':       { sprite: 'Shared/Top_Level_Coin_Wallet_Blank', fit: 'slice', slice: [0.43, 0.16, 0.46, 0.16], fallback: { bg: 'linear-gradient(#FFF8EE,#F3E1C8)', radius: '50px' } },
    'button.plus':      { sprite: 'Shared/Top_Plus_Button', fit: 'contain', fallback: { bg: '#36BE13', radius: '50%' } },
    'button.close':     { sprite: 'Shared/Top_Right_Red_Close_Button_Blank', fit: 'contain', fallback: { bg: '#E95650', radius: '50%' } },
    'glyph.close':      { sprite: 'Shared/Close_X_Icon', fit: 'contain', fallback: { text: '✕', color: '#FFF3E4' } },
    'button.round':     { sprite: 'Gameplay/Top_Right_Settings_Button_Blank', fit: 'contain', fallback: { bg: '#FFF3E4', radius: '50%' } },
    'glyph.gear':       { sprite: 'Gameplay/Top_Right_Settings_Icon', fit: 'contain', fallback: { text: '⚙', color: '#18345C' } },
    'modal.body':       { sprite: 'Settings/Center_Modal_Background', fit: 'slice', slice: [0.19, 0.21, 0.2, 0.21], fallback: { bg: '#FFF3E4', radius: '70px' } },
    'modal.ribbon':     { sprite: 'Settings/Top_Title_Ribbon_Blank', fit: 'slice', slice: [0, 0.2, 0, 0.2], fallback: { bg: '#00AFA9', radius: '0 0 40px 40px' } },
    'tile.on':          { sprite: 'Settings/Middle_On_Button_Blank', fit: 'stretch', fallback: { bg: '#36BE13', radius: '36px' } },
    'tile.off':         { sprite: 'Settings/Middle_Off_Button_Blank', fit: 'stretch', fallback: { bg: '#E95650', radius: '36px' } },
    'tile.slash':       { sprite: 'Settings/Toggle_Off_Slash', fit: 'contain', fallback: { bg: 'linear-gradient(135deg,transparent 46%,#E95650 46% 54%,transparent 54%)' } },
    'row.ads':          { sprite: 'Settings/Middle_ADS_Row_Blank', fit: 'slice', slice: [0.3, 0.17, 0.3, 0.17], fallback: { bg: '#FCE7CF', radius: '40px' } },
    'toggle.on':        { sprite: 'Settings/Middle_ADS_On_Track', fit: 'slice', slice: [0.45, 0.25, 0.45, 0.25], fallback: { bg: '#36BE13', radius: '50px' } },
    'toggle.off':       { sprite: 'Settings/Middle_ADS_Off_Track', fit: 'slice', slice: [0.45, 0.25, 0.45, 0.25], fallback: { bg: '#A9A9A9', radius: '50px' } },
    'toggle.knob':      { sprite: 'Settings/Middle_ADS_Toggle_Knob', fit: 'contain', fallback: { bg: '#FFFFFF', radius: '50%' } },
    'nav.tray':         { sprite: 'Navigation/Bottom_Tray_Blank', fit: 'slice', slice: [0.35, 0.12, 0.35, 0.12], fallback: { bg: '#FFF3E4', radius: '40px 40px 0 0' } },
    // selected tab: gutters trimmed (opaque box 576 x 424), art corner radius ~120 px drawn at 26 units
    'nav.selected':     { sprite: 'Navigation/Selected_Tab_Blank', fit: 'slice', trim: [10, 10, 586, 434], slice: [0.295, 0.21, 0.295, 0.21], k: 26 / 120,
                          fallback: { bg: 'linear-gradient(#3FE6DE,#00AFA9)', radius: '26px 26px 0 0' } },
    // Coming Soon: flat grey that fills the whole column edge to edge (square corners, no cream showing anywhere)
    'nav.disabledFull': { fit: 'css', css: { background: 'linear-gradient(#C9C9C9, #ABABAB 78%, #969696)', boxShadow: 'inset 0 4px 0 rgba(255,255,255,.35)' } },
    'nav.disabled':     { sprite: 'Navigation/Disabled_Tab_Blank', fit: 'slice', slice: [0.3, 0.23, 0.3, 0.23], fallback: { bg: '#A9A9A9', radius: '36px' } },
    'shop.header':      { sprite: 'Shop/Top_Header_Blank', fit: 'slice', slice: [0, 0.12, 0, 0.12], fallback: { bg: 'linear-gradient(#FF6A5E,#E23B33)', radius: '0 0 30px 30px' } },
    // awning: keep the scallop shape; one cream end lobe + repeated (red, cream) lobe pairs + red/cream end lobes
    'shop.awning':      { sprite: 'Shop/Top_Awning', fit: 'lobes', lobes: [0.1240, 0.3385, 0.7675], stretch: 1.3, fallback: { bg: 'repeating-linear-gradient(90deg,#E95650 0 60px,#FFF3E4 60px 120px)' } },
    'shop.offer':       { sprite: 'Shop/Center_Ad_Free_Card_Blank', fit: 'slice', slice: [0.714, 0.233, 0.253, 0.233], fallback: { bg: 'linear-gradient(#8A1DF0 0 66%,#FCE2C6 66%)', radius: '48px' } },
    'shop.boosterRow':  { sprite: 'Shop/Center_Booster_Row_Blank', fit: 'slice', slice: [0.3, 0.14, 0.3, 0.14], fallback: { bg: '#5B1696', radius: '30px' } },
    // Shop-only price face: the glossy green sprite, 3-sliced so its rounded ends survive (~40 radius at 94 high)
    'shop.priceFace':   { sprite: 'Shared/Bottom_Green_Button_Blank', fit: 'slice', slice: [0, 0.165, 0, 0.165], fallback: { bg: 'linear-gradient(#7BE23A,#36BE13 60%,#23930A)', radius: '40px' } },
    'shop.rewardInset': { sprite: 'Shop/Center_Booster_Row_Blank', fit: 'slice', slice: [0.3, 0.14, 0.3, 0.14], fallback: { bg: '#5B1696', radius: '34px' } },
    // Ad-Free Deal banner (1020 x 624): cream frame, violet field (18,18,984,388), peach footer; drawn so the exact
    // field rectangle holds at any width. Set 'sprite' (fit 'stretch') on any of these to use art instead.
    'shop.offerFrame':  { fit: 'css', css: { background: 'linear-gradient(#FFFDF8,#FFF1DE)', borderRadius: '52px', boxShadow: 'inset 0 3px 0 rgba(255,255,255,.95), inset 0 0 0 2px #F1D9B8, 0 10px 14px rgba(120,70,20,.22)' } },
    'shop.offerField':  { fit: 'css', css: { background: 'radial-gradient(120% 90% at 30% 20%, #A44CFF 0%, #8424EE 45%, #6512CF 100%)', borderRadius: '36px 36px 0 0', boxShadow: 'inset 0 2px 0 rgba(255,255,255,.25), inset 0 -3px 0 rgba(40,0,90,.25)' } },
    'shop.offerFooter': { fit: 'css', css: { background: 'linear-gradient(#FFE3C6,#FAD2AC)', borderRadius: '0 0 36px 36px' } },
    'shop.offerInset':  { fit: 'css', css: { background: 'linear-gradient(rgba(60,8,120,.62),rgba(48,4,104,.7))', borderRadius: '34px', boxShadow: 'inset 0 0 0 3px rgba(196,160,255,.75)' } },
    'shop.card':        { sprite: 'Shop/Center_Coin_Card_Blank', fit: 'slice', slice: [0.22, 0.22, 0.22, 0.22], fallback: { bg: '#FFF3E4', radius: '44px' } },
    'booster.tile':     { sprite: 'Gameplay/Bottom_Booster_Button_Blank', fit: 'stretch', fallback: { bg: '#FFF3E4', radius: '44px' } },
    'badge':            { sprite: 'Gameplay/Bottom_Booster_Badge_Blank', fit: 'contain', fallback: { bg: '#E95650', radius: '50%' } },
    // progress bar: chunky pill drawn in css (sand groove + candy-pink striped fill that slowly slides); give a skin a sprite to use art
    'progress.track':   { fit: 'css', css: { background: 'linear-gradient(#E3CFAF, #EFE0C6 60%, #F4E8D3)', borderRadius: '22px',
                          boxShadow: 'inset 0 4px 5px rgba(130,90,40,.28), inset 0 -2px 0 rgba(255,255,255,.6), 0 2px 0 rgba(255,255,255,.7)' } },
    'progress.fill':    { fit: 'css', css: { background: 'linear-gradient(rgba(255,255,255,.42), rgba(255,255,255,.08) 45%, rgba(0,0,0,0) 60%, rgba(120,20,50,.14)), repeating-linear-gradient(-45deg, #F07795 0 17px, #DC4C72 17px 34px)',
                          backgroundSize: '100% 100%, 48.08px 48.08px',   // stripes tile in a square = one diagonal period, so the seam never shows (any width, while sliding)
                          borderRadius: '22px', boxShadow: 'inset 0 -3px 0 rgba(150,30,60,.3), inset 0 2px 0 rgba(255,255,255,.35)', animation: 'pstripe 1.2s linear infinite' } },
    // yarn progress bar (dev option): knitted groove, a pink twisted-rope fill (seamless row 8 of Themes/rope-strip) and a pink
    // yarn ball riding the tip (cell 8 of Themes/ball-rope). Same css keys as the normal skins so a live swap leaves nothing behind.
    'progress.track.yarn': { fit: 'css', css: { background: '#F1E3CD url(assets/art/Materials/Yarn/Yarn_Board_Knit.png) 0 0 / 150px 150px repeat', borderRadius: '22px',
                          boxShadow: 'inset 0 4px 6px rgba(120,80,40,.32), inset 0 -2px 0 rgba(255,255,255,.55), 0 2px 0 rgba(255,255,255,.7)' } },
    'progress.fill.yarn':  { fit: 'css', css: { background: 'url(assets/art/Themes/rope-strip.webp) 0 -352px repeat-x', backgroundSize: '369.2px 440px',
                          borderRadius: '22px', boxShadow: 'none', animation: 'none' } },
    // rope progress bar (dev option): the user's pink twisted-rope picture, cut to a seamless 3-twist tile (457 x 128, Gameplay/Progress_Yarn_Fill)
    'progress.fill.rope':  { fit: 'css', css: { background: 'url(assets/art/Gameplay/Progress_Yarn_Fill.png) 0 50% repeat-x', backgroundSize: '157.1px 44px',
                          borderRadius: '22px', boxShadow: 'none', animation: 'none' } },
    'pbar.ball':           { fit: 'css', css: { background: 'url(assets/art/Themes/ball-rope.webp) -448px 0 / 560px 56px no-repeat' } },
    'home.dailyPlate':  { sprite: 'Home/Left_Daily_Label_Blank', fit: 'slice', slice: [0.45, 0.25, 0.45, 0.25], fallback: { bg: '#FFF3E4', radius: '36px' } },
    'home.noAdsPlate':  { sprite: 'Home/Right_No_Ads_Badge_Blank', fit: 'slice', slice: [0.45, 0.3, 0.45, 0.3], fallback: { bg: '#E23B33', radius: '36px' } },
    // level nodes: ONE enamel-piece construction (uikit disk(): ivory rim, darker base showing ~5% along the bottom, domed face
    // lit from the upper left). Replace a state's face with art by adding sprite: 'Home/...' (the number stays a live label).
    'node.current':     { fit: 'disk', upper: '#78D93B', mid: '#39B82C', shade: '#2A9A24', base: '#218322', rim: 0.058, rimTop: '#FFFFF9', rimBot: '#F1E3CC',
                          gloss: 0.42, glint: 0.9, numShadow: 'rgba(20,80,15,.45)', fallback: { bg: 'radial-gradient(circle at 35% 30%,#78D93B,#218322)', radius: '50%' } },
    'node.done':        { fit: 'disk', upper: '#7FD3FF', mid: '#1E8EF2', shade: '#156BD8', base: '#0D46A6', rim: 0.042,
                          gloss: 0.3, numShadow: 'rgba(8,45,120,.45)', fallback: { bg: 'radial-gradient(circle at 35% 30%,#7FD3FF,#0D46A6)', radius: '50%' } },
    'node.future':      { fit: 'disk', upper: '#E4E8EC', mid: '#B4BCC4', shade: '#98A1AA', base: '#5F6B78', rim: 0.046, domeShade: 'rgba(0,0,0,.10)',
                          gloss: 0.16, numShadow: 'rgba(40,50,62,.5)', fallback: { bg: 'radial-gradient(circle at 35% 30%,#E4E8EC,#5F6B78)', radius: '50%' } },
    // Hard / Super Hard levels on the map (current + upcoming; finished levels stay blue): red and purple enamel
    'node.hard':        { fit: 'disk', upper: '#FF8A78', mid: '#E9443A', shade: '#CC2F28', base: '#9C1D18', rim: 0.05, rimTop: '#FFFFF9', rimBot: '#F1E3CC',
                          gloss: 0.36, glint: 0.8, numShadow: 'rgba(110,15,10,.5)', fallback: { bg: 'radial-gradient(circle at 35% 30%,#FF8A78,#9C1D18)', radius: '50%' } },
    'node.superhard':   { fit: 'disk', upper: '#C99BFF', mid: '#9146E8', shade: '#7A30D4', base: '#4E1A9A', rim: 0.05, rimTop: '#FFFFF9', rimBot: '#F1E3CC',
                          gloss: 0.36, glint: 0.8, numShadow: 'rgba(50,10,110,.5)', fallback: { bg: 'radial-gradient(circle at 35% 30%,#C99BFF,#4E1A9A)', radius: '50%' } },
    // icons
    'icon.coin':        { sprite: 'Shared/Top_Coin_Icon', fit: 'contain', fallback: { bg: '#FFC21A', radius: '50%' } },
    'icon.heart':       { sprite: 'Gameplay/Top_Heart_Full', fit: 'contain', fallback: { text: '♥', color: '#E3262B' } },
    'icon.heartEmpty':  { sprite: 'Gameplay/Top_Heart_Empty', fit: 'contain', fallback: { text: '♥', color: '#F7B9C5' } },
    // Quit? / Retry? popups (art: docs/Heart-Theme-Prompts.md, "Tim vỡ"); until the PNG exists the emoji stands in
    'icon.heartBroken': { sprite: 'Gameplay/Hearts/Heart_Broken', fit: 'contain', fallback: { text: '💔', color: '#E3262B' } },
    'icon.hint':        { sprite: 'Gameplay/Bottom_Left_Hint_Icon', fit: 'contain', fallback: { text: '💡' } },
    'icon.cut':         { sprite: 'Gameplay/Bottom_Right_Cut_Icon', fit: 'contain', fallback: { text: '✂' } },
    'icon.daily':       { sprite: 'Home/Left_Daily_Challenge_Icon', fit: 'contain', fallback: { text: '★', color: '#E23B33' } },
    'icon.tvNoAds':     { sprite: 'Home/Right_No_Ads_TV_Icon_AD', fit: 'contain', fallback: { bg: '#8A1DF0', radius: '24px' } },
    'icon.music':       { sprite: 'Settings/Top_Left_Music_Icon', fit: 'contain', fallback: { text: '♪', color: '#FFFFFF' } },
    'icon.sound':       { sprite: 'Settings/Top_Center_Sound_Icon', fit: 'contain', fallback: { text: '🔊' } },
    'icon.vibe':        { sprite: 'Settings/Top_Right_Vibration_Icon', fit: 'contain', fallback: { text: '📳' } },
    'icon.restart':     { sprite: 'Settings/Bottom_Restart_Arrow_Icon', fit: 'contain', fallback: { text: '↻', color: '#FFFFFF' } },
    'icon.navShop':     { sprite: 'Navigation/Left_Shop_Icon', fit: 'contain', fallback: { text: '🛒' } },
    'icon.navHome':     { sprite: 'Navigation/Center_Home_Icon', fit: 'contain', fallback: { text: '⌂', color: '#E95650' } },
    'icon.navLock':     { sprite: 'Navigation/Right_Lock_Icon', fit: 'contain', fallback: { text: '🔒' } },
    'pack.100':         { sprite: 'Shop/Pack_100_Coin_Icon', fit: 'contain' },
    'pack.300':         { sprite: 'Shop/Pack_300_Coin_Icon', fit: 'contain' },
    'pack.1000':        { sprite: 'Shop/Pack_1000_Coin_Icon', fit: 'contain' },
    'pack.2000':        { sprite: 'Shop/Pack_2000_Coin_Icon', fit: 'contain' },
    'pack.5000':        { sprite: 'Shop/Pack_5000_Coin_Bag_Icon', fit: 'contain' },
    'pack.10000':       { sprite: 'Shop/Pack_10000_Coin_Chest_Icon', fit: 'contain' },
  },

  // slot: [parent, rect, anchor | null, skin | null]   (text slots carry font size / colour in the 5th field)
  slots: {
    // ---- shared: bottom navigation (Home + Shop) ----
    'nav.row':             ['screen', [0, 1756, 1080, 164], 'bottom'],     // interactive row; y=0 = visible top of the ivory tray
    'nav.tray':            ['nav.row', [-40, -7, 1160, 211], null, 'nav.tray'],  // art has a 7-unit soft rim above the cream; + safe bottom
    'nav.slot':            ['nav.row', ['x = W*i/3 .. W*(i+1)/3', 0, 360, 164]],  // three equal columns, independent full-slot hits
    'nav.face':            ['nav.slot', [0, -30, 360, 194], null, 'nav.selected', { radius: 26 }],  // active only: edge to edge, 30 above the rim
    'nav.icon':            ['nav.slot', [135, 22, 90, 76]],                // active: icon + label lifted 22 together
    'nav.label':           ['nav.slot', [8, 100, 344, 44], null, null, { size: 36 }],  // navy inactive, white active; Coming Soon 30
    'nav.soon':            ['nav.slot', [0, 0, 360, 164], null, 'nav.disabledFull'],   // grey fills the whole column, level with the bar; disabled
    // ---- shared: modal (all rects local to the 840 x H root, centred on the safe area) ----
    'modal.root':          ['screen', [120, 0, 840, 0], 'center'],
    'modal.body':          ['modal.root', [12, 78, 816, -90]],          // height = H - 90
    'modal.ribbon':        ['modal.root', [136, 8, 568, 132], null, 'modal.ribbon'],
    'modal.title':         ['modal.root', [158, 27, 524, 82], null, null, { size: 56 }],
    'modal.ribbonWide':    ['modal.root', [84, 8, 656, 132], null, 'modal.ribbon'],
    'modal.titleWide':     ['modal.root', [108, 27, 608, 82], null, null, { size: 56 }],
    'modal.close':         ['modal.root', [728, 42, 104, 104], null, 'button.close'],
    'modal.closeX':        ['modal.root', [753, 67, 54, 54], null, 'glyph.close'],
    'modal.cta':           ['modal.root', ['x=420', 'y', 'W', 'H'], null, 'face.green', { radius: 22 }],  // per-screen W x H, label inset 20, size 42
    'modal.cta.coin':      ['modal.cta', [0, 0, 48, 48], null, 'icon.coin', { gap: 12 }],
    // ---- 01 Home ----
    'home.lives':          ['screen', [104, 28, 330, 100], 'top', 'pill.cream'],
    'home.coins':          ['screen', [650, 28, 330, 100], 'top', 'pill.cream'],
    'pill.icon':           ['pill', [12, 9, 82, 82]],
    'pill.value':          ['pill', [100, 16, 200, 68], null, null, { size: 46 }],
    'pill.plus':           ['pill', [310, 14, 72, 72], null, 'button.plus'],
    'home.daily':          ['screen', [14, 240, 200, 196], 'top'],          // labels 37 units = 13.4 px at a 390 px phone
    'home.noAds':          ['screen', [866, 240, 200, 196], 'top'],
    'activity.icon':       ['activity', [32, -32, 136, 128]],
    'activity.plate':      ['activity', [0, 88, 200, 100]],
    'activity.caption':    ['activity', [6, 96, 188, 84], null, null, { size: 37 }],
    'home.node':           ['screen', [540, 0, 0, 0], 'band'],          // centres x=540, y=282/552/824/1096/1366 (band 128..CTA top)
    'home.cta':            ['screen', [250, 1468, 580, 176], 'bottom', 'face.lime', { radius: 52, size: 48 }],  // big Play: label on the 164 raised face (+12 lower edge)
    // ---- 03/04 Shop (rebuilt to the approved demo; js/main.js > buildShop reads these) ----
    'shop.header':         ['screen', [-18, 0, 1116, 132], 'top', 'shop.header'],      // 132-high fascia, art bleeds past both edges
    'shop.awning':         ['screen', [-12, 52, 1104, 184], 'top', 'shop.awning'],    // awning bar tucked under the fascia; scallops hang 132..216
    'shop.wallet':         ['shop.header', [44, 24, 300, 84], null, 'pill.cream'],
    'shop.title':          ['shop.header', [372, 16, 372, 96], null, null, { size: 66 }],  // centred on screen x=540
    'shop.close':          ['shop.header', [972, 18, 96, 96], null, 'button.close'],
    'shop.viewport':       ['screen', [0, 216, 1080, 1540], 'fill'],    // between awning and tray (tray 164 + safe bottom)
    'shop.offer':          ['shop.content', [30, 20, 1020, 624], null, 'shop.offerFrame'],  // height = width * 624 / 1020
    'shop.offer.field':    ['shop.offer', [18, 18, 984, 388], null, 'shop.offerField'],
    'shop.offer.footer':   ['shop.offer', [18, 406, 984, 200], null, 'shop.offerFooter'],
    'shop.offer.tv':       ['shop.offer', [68, 55, 370, 320], null, 'icon.tvNoAds'],      // visible art centred; coins bundle: TV (76,48,300,292) + coins (270,258,188,116)
    'shop.offer.rewards':  ['shop.offer', [505, 40, 466, 344], null, 'shop.offerInset'],  // separator y=172; icon 86x92 at x=98; label x=196 w=250, 54 (min 48)
    'shop.offer.title':    ['shop.offer', [58, 438, 500, 136], null, null, { size: 58 }],
    'shop.offer.price':    ['shop.offer', [603, 443, 374, 126], null, 'shop.priceFace', { size: 62 }],  // centre (790,506), bottom 55 above the card edge
    'shop.card':           ['shop.content', [0, 0, 500, 'rowH'], null, 'shop.card'],  // x 30 / 550, rows from y=668, gap 22; rowH = clamp((V-760)/3, 410, 530)
    'shop.card.art':       ['shop.card', ['center', '6%', '<=58%', '42%']],  // fit by the art's opaque bounds
    'shop.card.qty':       ['shop.card', [0, '58%-30', 500, 60], null, null, { size: 52 }],
    'shop.card.price':     ['shop.card', ['center', 'h-120', 304, 94], null, 'shop.priceFace', { size: 46 }],  // hit 132 high
    // bottom navigation: shared 'nav.*' layer above the list (see top of file)
    // ---- 07 Gameplay ----
    'game.wallet':         ['screen', [86, 41, 260, 88], 'top', 'pill.cream'],   // wallet, level pill and gear share centre y=85 and height 88
    'game.level':          ['screen', [368, 41, 344, 88], 'top', 'pill.cream'],
    'game.settings':       ['screen', [944, 36, 98, 98], 'top', 'button.round'],
    'game.track':          ['screen', [64, 292, 952, 44], 'top', 'progress.track'],
    'game.fill':           ['screen', [64, 292, 952, 44], 'top', 'progress.fill'],
    'game.cutPrompt':      ['screen', [210, 350, 660, 72], 'top'],
    'game.board':          ['screen', [24, 432, 1032, 1100], 'fill'],   // whole puzzle (incl. endpoints) fitted with one uniform scale
    'game.cutBar':         ['screen', [150, 1544, 780, 84], 'bottom'],     // Cut mode prompt, directly above the booster row
    'game.hint':           ['screen', [332, 1644, 184, 184], 'bottom', 'face.cream', { radius: 24 }],
    'game.cut':            ['screen', [564, 1644, 184, 184], 'bottom', 'face.cream', { radius: 24 }],
    'booster.icon':        ['booster', [46, 16, 92, 92]],
    'booster.label':       ['booster', [8, 119, 168, 50], null, null, { size: 38 }],
    'booster.badge':       ['booster', [140, -12, 60, 60], null, 'badge', { size: 32 }],
  },
};
