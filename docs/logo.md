# Logo

`tools/dev/logo.mjs` builds the chiken logo from fixed ratios. It writes two files: the tab icon (`src/screen/favicon.svg`) and the logo on the screen (`src/screen/components/Logo.tsx`). To change it, change the ratios and run the script; do not rewrite coordinates by hand.

```sh
node tools/dev/logo.mjs src/screen/favicon.svg
```

## Meaning

The large white dot is a problem, the blue dot on the left an insight, and the orange dot on the right an action; the insight and the action are tied to the problem. It draws the shape of chiken as it is: in the map, the problem sits at the center, with insights linked as help and actions as the next things to do. The colors come from the area colors of the map (the first, blue, and the second, orange).

## Ratios

| Item | How it is decided | Value (on a 64 base) |
| :- | :- | :- |
| Corner radius of the base | side × 0.2237 (the same ratio as iOS icons) | 14.3 |
| Width that holds the mark | side ÷ φ | 39.6 |
| Radius of the small dots (insight, action) | Large enough to keep 1px or more when shrunk to 16px | 5.5 |
| Radius of the large dot (problem) | small dot × φ | 8.9 |
| Horizontal position of the small dots | Touching both ends of the width that holds the mark | 17.7 and 46.3 |
| Depth of the large dot | gap between the small dots ÷ φ | 17.7 |
| Vertical position | The height of the mark centered on the base, then raised 0.5 for the visual weight | small dots 20.9, large dot 38.6 |
| Line width | Thick enough to keep a little under 1px when shrunk to 16px | 3.5 |

φ is the golden ratio (1.618…). The ratios are used only for the size of the mark and the relations between the dots, and were decided by shrinking to 16px, 32px and 180px and checking that the dots and lines stay distinct without blurring.

## Light and dark

- The tab icon swaps the base and the white dot to follow the OS setting (`prefers-color-scheme`). The rounded base does not disappear whether the browser tab is dark or light
- The logo on the screen follows the color switch of the screen (light, dark), painting the base in the text color (`--ink`) and the problem dot and lines in the surface color (`--surface`). In dark mode it becomes dark dots on a light base, and does not disappear into the dark surface of the top bar
- The blue and orange dots keep the same colors on either base (bright enough to be told apart on both a light and a dark base)

## Where it is used

- The tab icon of the exported HTML (`src/export/app.ts` embeds it as a data URI)
- The left end of the top bar of the screen. Clicking it goes back to the home
