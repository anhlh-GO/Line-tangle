# Line Tangle – Home background prompts (Flat / Yarn)

Two Home backgrounds: one for the default **Flat** rope, one for **Yarn**. Ask ChatGPT for **1024 × 1536 (portrait)**; the file is then fitted to `assets/art/Home/Background_Thread_Full.png` (the game draws it with "cover", so the edges of very tall or very wide phones get cropped).

Safe zones (the game draws UI on top of these areas, so they must stay calm):

| Zone (of the image) | What the game puts there | Rule |
|---|---|---|
| Top 0–16% | Hearts + coins bar, Daily Challenge (top-left), No Ads (top-right) | Very low detail, no strong shapes |
| Centre column 30–70% wide, 14–86% high | 5 level nodes (green / blue / grey discs) joined by a gold vertical cord | Completely plain, flat background |
| Bottom 82–100% | Green "Play Level" button + bottom tab bar | Very low detail |
| Left 0–22% and right 78–100%, 18–80% high | Nothing | Decoration goes here only |

---

## Prompt 1 – Home background, Flat (default)

```
Create a portrait background illustration for the HOME / level-map screen of a casual mobile puzzle game called "Line Tangle" (untangle glossy ropes).
Canvas 1024x1536, vertical, full-bleed, opaque. No text, no logo, no UI, no buttons, no level nodes, no characters.

STYLE: clean, bright, premium casual-game art matching glossy plastic ropes with candy-like balls. Soft warm cream base (#FBEBDD) with a very gentle radial light in the centre and a faint vignette to slightly warmer peach at the edges. Subtle paper-soft texture, almost invisible.

DECORATION (only along the LEFT and RIGHT edges, between 18% and 80% of the height, never wider than 22% of the canvas on each side):
- a few smooth glossy tube ropes in soft pastel colours (coral, peach, lilac, mint, sky blue) that curl in from off-canvas, make one loose loop or knot, and leave the canvas again; each rope may end in a small shiny round ball with a white highlight
- light from the upper left, very soft contact shadows on the cream
- ropes partly cropped by the canvas edge so they feel like they continue beyond the screen
- keep them slightly desaturated so they never compete with the gameplay colours

KEEP PLAIN: the centre column (from 30% to 70% of the width, from 14% to 86% of the height) must be smooth empty cream with no shapes at all, because the game draws a vertical path of level buttons there. The top 16% and the bottom 18% must also stay calm and nearly empty (UI bars sit there).

AVOID: strong saturated green, royal blue or gold anywhere near the centre (those are the colours of the level buttons and the path), busy patterns, confetti, sparkles in the middle, borders, frames, watermarks.
```

## Prompt 2 – Home background, Yarn

```
Create a portrait background illustration for the HOME / level-map screen of a casual mobile puzzle game called "Line Tangle", WOOL YARN edition.
Canvas 1024x1536, vertical, full-bleed, opaque. No text, no logo, no UI, no buttons, no level nodes, no characters.

STYLE: warm, cosy, handmade knitting theme, soft 3D casual-game render. Base: a cream knitted fabric (#F6E6D3) with a fine, calm stockinette texture, slightly soft-focus so it reads as a gentle surface, warm radial light in the centre and a soft vignette towards warmer oatmeal at the edges.

DECORATION (only along the LEFT and RIGHT edges, between 18% and 80% of the height, never wider than 22% of the canvas on each side):
- loose strands of soft twisted wool yarn (visible fibres, matte, a little fuzzy) in muted coral, mustard, sage, dusty lilac and soft teal, drifting in from off-canvas, making one relaxed loop, and leaving again
- on the left edge one small yarn ball with a pair of wooden knitting needles, on the right edge one or two small yarn balls, all partly cropped by the canvas edge
- a few tiny wooden buttons or a short running stitch line as accents, very subtle
- light from the upper left, soft contact shadows on the fabric

KEEP PLAIN: the centre column (from 30% to 70% of the width, from 14% to 86% of the height) must be only the calm knitted fabric with no objects, because the game draws a vertical path of level buttons joined by a gold yarn cord there. The top 16% and the bottom 18% must also stay calm and nearly empty (UI bars sit there).

AVOID: bright saturated green, royal blue or gold near the centre, heavy cable-knit patterns, busy stitches in the middle, borders, frames, watermarks.
```

---

## Tips

- Attach the current Home screenshot so ChatGPT sees where the UI sits, and say: *"use this only to understand the layout; do not draw the UI"*.
- Make the Flat one first, then send it with Prompt 2 and add: *"same composition, only change the material to wool yarn"*.
- If something lands in the centre column, ask: *"regenerate, keep everything the same but remove every object from the centre 40% of the width"*.
- Send both images back here; they get fitted to size and wired so the Yarn background shows only when the Yarn rope is selected (dev build).
